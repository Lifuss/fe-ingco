import type { AxiosError } from 'axios';
import { baseApi } from './baseApi';
import { apiIngco, serializeAxiosError } from '../user/operation';
import type { ProductAttribute } from '@/lib/types';

export interface CreateAttributePayload {
  code: string;
  name: string;
  unit?: string;
  isMultiple?: boolean;
  options?: string[];
  categoryIds?: number[];
}

export interface UpdateAttributePayload {
  id: number;
  name?: string;
  unit?: string;
  isMultiple?: boolean;
  options?: string[];
  categoryIds?: number[];
}

export interface SyncAttributesResponse {
  total: number;
  created: number;
  updated: number;
}

export interface AttributeUsageProduct {
  id: number;
  name: string;
  article: string;
  slug: string;
}

export interface AttributeDeleteErrorData {
  message?: string;
  attributeName?: string;
  attributeCode?: string;
  usageCount?: number;
  products?: AttributeUsageProduct[];
}

export const attributesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAttributes: build.query<ProductAttribute[], void>({
      query: () => ({ url: '/attributes' }),
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: 'Attribute' as const, id })),
              { type: 'Attribute', id: 'LIST' },
            ]
          : [{ type: 'Attribute', id: 'LIST' }],
    }),

    createAttribute: build.mutation<ProductAttribute, CreateAttributePayload>({
      query: (data) => ({
        url: '/attributes',
        method: 'POST',
        data,
      }),
      invalidatesTags: [{ type: 'Attribute', id: 'LIST' }],
    }),

    updateAttribute: build.mutation<ProductAttribute, UpdateAttributePayload>({
      query: ({ id, ...data }) => ({
        url: `/attributes/${id}`,
        method: 'PATCH',
        data,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Attribute', id },
        { type: 'Attribute', id: 'LIST' },
      ],
    }),

    deleteAttribute: build.mutation<void, number>({
      async queryFn(id) {
        try {
          await apiIngco.delete(`/attributes/${id}`);
          return { data: undefined };
        } catch (error) {
          const err = error as AxiosError<AttributeDeleteErrorData>;
          const serialized = serializeAxiosError(error);
          const baseError =
            typeof serialized === 'object' && serialized !== null
              ? serialized
              : { message: serialized };
          return {
            error: {
              ...baseError,
              data: err.response?.data,
            },
          };
        }
      },
      invalidatesTags: (_res, err, id) =>
        err
          ? []
          : [
              { type: 'Attribute', id },
              { type: 'Attribute', id: 'LIST' },
            ],
    }),

    syncAttributes: build.mutation<SyncAttributesResponse, void>({
      query: () => ({
        url: '/attributes/sync',
        method: 'POST',
      }),
      invalidatesTags: [{ type: 'Attribute', id: 'LIST' }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAttributesQuery,
  useCreateAttributeMutation,
  useUpdateAttributeMutation,
  useDeleteAttributeMutation,
  useSyncAttributesMutation,
} = attributesApi;
