import { baseApi } from './baseApi';
import type { Review } from '@/lib/types';

export interface GetAdminReviewsParams {
  page?: number;
  limit?: number;
  rating?: number;
  search?: string;
  isApproved?: boolean;
}

export interface GetAdminReviewsResponse {
  data: Review[];
  total: number;
  totalPages: number;
  isTruncated?: boolean;
}

interface BackendAdminReviewsResponse {
  data: Review[];
  total: number;
  totalPages: number;
}

const MAX_FILTER_FETCH_PAGES = 10;
const FILTER_PAGE_BATCH_LIMIT = 100;

export const reviewsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAdminReviews: build.query<GetAdminReviewsResponse, GetAdminReviewsParams | void>({
      async queryFn(params, _queryApi, _extraOptions, baseQuery) {
        const page = Math.max(1, params?.page ?? 1);
        const limit = Math.max(1, params?.limit ?? 20);
        const rating = params?.rating;
        const search = params?.search?.trim() || undefined;
        const isApproved = params?.isApproved;

        // Backend GET /reviews/admin has forbidNonWhitelisted=true and rejects isApproved.
        // Use standard server pagination when no moderation filter is selected.
        if (typeof isApproved !== 'boolean') {
          const result = await baseQuery({
            url: '/reviews/admin',
            params: {
              page,
              limit,
              rating,
              search,
            },
          });

          if (result.error) {
            return { error: result.error };
          }

          const payload = result.data as BackendAdminReviewsResponse;
          return {
            data: {
              data: payload?.data ?? [],
              total: payload?.total ?? 0,
              totalPages: payload?.totalPages ?? 0,
              isTruncated: false,
            },
          };
        }

        // Client-side moderation status filtering over batched backend pages (capped safely)
        const accumulated: Review[] = [];
        let currentBatchPage = 1;
        let beTotalPages = 1;

        while (currentBatchPage <= beTotalPages && currentBatchPage <= MAX_FILTER_FETCH_PAGES) {
          const result = await baseQuery({
            url: '/reviews/admin',
            params: {
              page: currentBatchPage,
              limit: FILTER_PAGE_BATCH_LIMIT,
              rating,
              search,
            },
          });

          if (result.error) {
            return { error: result.error };
          }

          const payload = result.data as BackendAdminReviewsResponse;
          if (Array.isArray(payload?.data)) {
            accumulated.push(...payload.data);
          }
          beTotalPages = payload?.totalPages ?? 0;
          if (beTotalPages === 0) break;
          currentBatchPage += 1;
        }

        const filtered = accumulated.filter((review) => review.isApproved === isApproved);
        const total = filtered.length;
        const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
        const safePage = totalPages > 0 ? Math.min(page, totalPages) : 1;
        const start = (safePage - 1) * limit;

        return {
          data: {
            data: filtered.slice(start, start + limit),
            total,
            totalPages,
            isTruncated: beTotalPages > MAX_FILTER_FETCH_PAGES,
          },
        };
      },
      providesTags: (result) =>
        result
          ? [
              ...result.data.map(({ id }) => ({ type: 'Review' as const, id })),
              { type: 'Review', id: 'LIST' },
            ]
          : [{ type: 'Review', id: 'LIST' }],
    }),

    toggleApproveReview: build.mutation<Review, number>({
      query: (id) => ({
        url: `/reviews/${id}/approve`,
        method: 'PATCH',
      }),
      invalidatesTags: (_res, err, id) =>
        err
          ? []
          : [{ type: 'Review', id }, { type: 'Review', id: 'LIST' }, 'DashboardStats'],
    }),

    deleteReview: build.mutation<{ success: boolean }, number>({
      query: (id) => ({
        url: `/reviews/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, err, id) =>
        err
          ? []
          : [{ type: 'Review', id }, { type: 'Review', id: 'LIST' }, 'DashboardStats'],
    }),
  }),
  overrideExisting: false,
});

export const { useGetAdminReviewsQuery, useToggleApproveReviewMutation, useDeleteReviewMutation } =
  reviewsApi;
