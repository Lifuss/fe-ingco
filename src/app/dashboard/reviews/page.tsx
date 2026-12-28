'use no memo';
'use client';

import React, { Suspense, useState, useEffect, useCallback, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { type ColumnDef } from '@tanstack/react-table';
import { Star, CheckCircle, Trash2, Eye, EyeOff, X } from 'lucide-react';
import { toast } from 'react-toastify';
import { baseApi } from '@/lib/appState/api/baseApi';
import { useAppDispatch } from '@/lib/hooks';
import { fetchAdminReviews, deleteReview, toggleApproveReview } from '@/lib/api/reviews';
import { Review } from '@/lib/types';
import SearchBar from '@/app/ui/search';
import Pagination, { parsePaginationLimit } from '@/app/ui/Pagination';
import ConfirmModal from '@/app/ui/modals/ConfirmModal';
import CrmDataTable from '@/app/ui/dashboard/CrmDataTable';
import { CrmPageHeader, CrmTableToolbar } from '@/app/ui/dashboard/CrmTableToolbar';
import StatusBadge from '@/app/ui/dashboard/StatusBadge';

function getFullImageUrl(path: string) {
  if (path.startsWith('http')) return path;
  const baseUrl = process.env.NEXT_PUBLIC_API || '';
  return `${baseUrl}${path}`;
}

function ReviewsDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();

  const rawPage = Number(searchParams?.get('page'));
  const pageParam = rawPage && rawPage >= 1 ? rawPage : 1;
  const limitParam = parsePaginationLimit(searchParams?.get('limit') ?? null, 20);
  const searchParam = searchParams?.get('query') || '';
  const ratingParam = searchParams?.get('rating') ? Number(searchParams?.get('rating')) : undefined;

  const [reviews, setReviews] = useState<Review[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isError, setIsError] = useState<boolean>(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const loadAdminReviews = useCallback(async () => {
    setIsLoading(true);
    setIsError(false);
    try {
      const res = await fetchAdminReviews({
        page: pageParam,
        limit: limitParam,
        search: searchParam,
        rating: ratingParam,
      });
      setReviews(res.data);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (error: unknown) {
      setIsError(true);
      const err = error as { message?: string };
      toast.error(err?.message || 'Не вдалося завантажити відгуки');
    } finally {
      setIsLoading(false);
    }
  }, [pageParam, limitParam, searchParam, ratingParam]);

  useEffect(() => {
    loadAdminReviews();
  }, [loadAdminReviews]);

  const updateFilters = useCallback(
    (newParams: Record<string, string | number | undefined>) => {
      const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
      Object.entries(newParams).forEach(([key, val]) => {
        if (val !== undefined && val !== '') {
          params.set(key, String(val));
        } else {
          params.delete(key);
        }
      });
      const qs = params.toString();
      router.push(qs ? `/dashboard/reviews?${qs}` : '/dashboard/reviews');
    },
    [router, searchParams],
  );

  const handleResetFilters = useCallback(() => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    params.delete('query');
    params.delete('rating');
    params.delete('page');
    const qs = params.toString();
    router.push(qs ? `/dashboard/reviews?${qs}` : '/dashboard/reviews');
  }, [router, searchParams]);

  const handleToggleApprove = useCallback(
    async (id: number) => {
      try {
        const updated = await toggleApproveReview(id);
        setReviews((prev) =>
          prev.map((r) => (r.id === id ? { ...r, isApproved: updated.isApproved } : r)),
        );
        dispatch(baseApi.util.invalidateTags(['DashboardStats']));
        toast.success(updated.isApproved ? 'Відгук зроблено видимим' : 'Відгук приховано з сайту');
      } catch (error: unknown) {
        const err = error as { message?: string };
        toast.error(err?.message || 'Помилка зміни статусу відгуку');
      }
    },
    [dispatch],
  );

  const handleConfirmDelete = async () => {
    if (deleteTargetId === null) return;
    const id = deleteTargetId;
    setDeletingId(id);
    try {
      await deleteReview(id);
      dispatch(baseApi.util.invalidateTags(['DashboardStats']));
      toast.success('Відгук успішно видалено');
      loadAdminReviews();
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast.error(err?.message || 'Не вдалося видалити відгук');
    } finally {
      setDeletingId(null);
      setDeleteTargetId(null);
    }
  };

  const hasActiveFilters = Boolean(searchParam || ratingParam);

  const columns = useMemo<ColumnDef<Review>[]>(
    () => [
      {
        header: 'Товар',
        id: 'product',
        meta: { align: 'left', widthClass: 'w-[220px] max-w-[240px]' },
        cell: ({ row }) => {
          const review = row.original;
          if (!review.product) {
            return <span className="text-neutral-400">Товар видалено</span>;
          }
          return (
            <Link
              href={`/${review.product.slug}`}
              target="_blank"
              className="group flex items-center gap-3"
            >
              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-neutral-200 bg-white p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getFullImageUrl(review.product.image)}
                  alt={review.product.name}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-semibold text-neutral-900 group-hover:text-blue-600">
                  {review.product.name}
                </span>
                <span className="text-[11px] text-neutral-400">арт. {review.product.article}</span>
              </div>
            </Link>
          );
        },
      },
      {
        header: 'Автор',
        id: 'author',
        meta: { align: 'left', widthClass: 'w-[180px]' },
        cell: ({ row }) => {
          const review = row.original;
          const userName = review.user
            ? `${review.user.firstName || ''} ${review.user.lastName || ''}`.trim() || 'Покупець'
            : 'Покупець';

          return (
            <div className="flex flex-col whitespace-nowrap">
              <span className="font-semibold text-neutral-900">{userName}</span>
              {review.user?.email && (
                <span className="text-[11px] text-neutral-400">{review.user.email}</span>
              )}
              {review.isVerifiedBuyer && (
                <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                  <CheckCircle size={10} /> Покупець
                </span>
              )}
            </div>
          );
        },
      },
      {
        header: 'Оцінка',
        id: 'rating',
        meta: { align: 'center', widthClass: 'w-[120px]' },
        cell: ({ row }) => {
          const rating = row.original.rating;
          return (
            <div className="inline-flex items-center justify-center gap-1 whitespace-nowrap">
              <span className="font-bold text-amber-500 tabular-nums">{rating}</span>
              <div className="flex">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    size={13}
                    className={s <= rating ? 'fill-amber-400 text-amber-400' : 'text-neutral-200'}
                  />
                ))}
              </div>
            </div>
          );
        },
      },
      {
        header: 'Текст відгуку',
        id: 'comment',
        meta: { align: 'left', widthClass: 'min-w-[240px] max-w-md' },
        cell: ({ row }) => {
          const review = row.original;
          return (
            <div className="flex flex-col gap-1.5">
              <p className="line-clamp-3 text-xs whitespace-pre-line text-neutral-800">
                {review.comment}
              </p>
              {review.pros && (
                <div className="text-[11px] text-emerald-700">
                  <span className="font-semibold">Переваги:</span> {review.pros}
                </div>
              )}
              {review.cons && (
                <div className="text-[11px] text-rose-700">
                  <span className="font-semibold">Недоліки:</span> {review.cons}
                </div>
              )}
              {review.images && review.images.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {review.images.map((img, i) => {
                    const src = getFullImageUrl(img);
                    return (
                      <button
                        key={`${review.id}-img-${i}`}
                        type="button"
                        onClick={() => setLightboxImg(src)}
                        className="h-10 w-10 cursor-pointer overflow-hidden rounded-md border border-neutral-200 bg-neutral-50 hover:ring-2 hover:ring-blue-500"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt="Фото відгуку" className="h-full w-full object-cover" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        },
      },
      {
        header: 'Статус',
        id: 'status',
        meta: { align: 'center', widthClass: 'w-[140px]' },
        cell: ({ row }) =>
          row.original.isApproved ? (
            <StatusBadge variant="success" icon={<Eye size={12} />}>
              Опубліковано
            </StatusBadge>
          ) : (
            <StatusBadge variant="neutral" icon={<EyeOff size={12} />}>
              Приховано
            </StatusBadge>
          ),
      },
      {
        header: 'Дії',
        id: 'actions',
        meta: { align: 'center', widthClass: 'w-[110px]' },
        cell: ({ row }) => {
          const review = row.original;
          return (
            <div className="flex items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => handleToggleApprove(review.id)}
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                  review.isApproved
                    ? 'border-neutral-200 bg-neutral-50 text-neutral-600 hover:bg-neutral-100'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                }`}
                title={review.isApproved ? 'Приховати відгук' : 'Опублікувати відгук'}
                aria-label={review.isApproved ? 'Приховати відгук' : 'Опублікувати відгук'}
              >
                {review.isApproved ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
              <button
                type="button"
                onClick={() => setDeleteTargetId(review.id)}
                disabled={deletingId === review.id}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-rose-200/70 bg-rose-50 text-rose-600 transition-colors hover:bg-rose-100 disabled:opacity-50"
                title="Видалити відгук"
                aria-label="Видалити відгук"
              >
                <Trash2 size={15} />
              </button>
            </div>
          );
        },
      },
    ],
    [deletingId, handleToggleApprove],
  );

  return (
    <div className="w-full max-w-full">
      <CrmPageHeader
        title="Модерація відгуків"
        description="Управління відгуками покупців та фотографіями товарів"
        count={total}
      />

      <CrmTableToolbar
        search={
          <SearchBar placeholder="Пошук по тексту, товару або автору..." variant="dashboard" />
        }
        filters={
          <select
            value={ratingParam || ''}
            onChange={(e) =>
              updateFilters({
                rating: e.target.value ? Number(e.target.value) : undefined,
                page: 1,
              })
            }
            aria-label="Фільтр за оцінкою"
            className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 shadow-xs transition-colors hover:border-neutral-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none sm:text-sm"
          >
            <option value="">Всі оцінки</option>
            <option value="5">5 зірок</option>
            <option value="4">4 зірки</option>
            <option value="3">3 зірки</option>
            <option value="2">2 зірки</option>
            <option value="1">1 зірка</option>
          </select>
        }
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
      />

      <CrmDataTable
        columns={columns}
        data={reviews}
        isLoading={isLoading && reviews.length === 0}
        isFetching={isLoading && reviews.length > 0}
        isError={isError}
        errorMessage="Не вдалося завантажити відгуки. Перевірте з’єднання та спробуйте ще раз."
        onRetry={loadAdminReviews}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        emptyTitle={hasActiveFilters ? 'Відгуків за фільтрами не знайдено' : 'Відгуків ще немає'}
        scrollTrigger={pageParam}
      />

      <div className="mt-5 w-full">
        <Pagination
          totalPages={totalPages}
          totalItems={total}
          currentLimit={limitParam}
          showLimitSelector
        />
      </div>

      {/* Lightbox photo view */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setLightboxImg(null)}
        >
          <div className="relative max-h-[90vh] max-w-[90vw]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setLightboxImg(null)}
              aria-label="Закрити перегляд фото"
              className="absolute -top-3 -right-3 cursor-pointer rounded-full bg-white p-2 text-neutral-800 shadow-lg hover:bg-neutral-100"
            >
              <X size={20} />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxImg}
              alt="Фото відгуку"
              className="max-h-[85vh] max-w-[85vw] rounded-xl object-contain shadow-2xl"
            />
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={handleConfirmDelete}
        type="danger"
        title="Видалення відгуку"
        message="Ви дійсно бажаєте видалити цей відгук остаточно? Цю дію неможливо скасувати."
        confirmText="Видалити"
        cancelText="Скасувати"
      />
    </div>
  );
}

export default function ReviewsDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="py-10 text-center font-medium text-neutral-500">Завантаження...</div>
      }
    >
      <ReviewsDashboardContent />
    </Suspense>
  );
}
