'use no memo';
'use client';

import React, { Suspense, useState, useCallback, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Modal from 'react-modal';
import { type ColumnDef } from '@tanstack/react-table';
import { Star, CheckCircle, Trash2, Eye, EyeOff, X, MessageSquareText } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  useDeleteReviewMutation,
  useGetAdminReviewsQuery,
  useToggleApproveReviewMutation,
} from '@/lib/appState/api/reviewsApi';
import { Review } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';
import SearchBar from '@/app/ui/search';
import Pagination, { parsePaginationLimit } from '@/app/ui/Pagination';
import ConfirmModal from '@/app/ui/modals/ConfirmModal';
import { customModalStyles } from '@/app/ui/modals/CategoryModal';
import CrmDataTable from '@/app/ui/dashboard/CrmDataTable';
import { CrmPageHeader, CrmTableToolbar } from '@/app/ui/dashboard/CrmTableToolbar';
import StatusBadge from '@/app/ui/dashboard/StatusBadge';

type ApprovedFilter = 'all' | 'true' | 'false';

const reviewDetailModalStyles: Modal.Styles = {
  ...customModalStyles,
  content: {
    ...customModalStyles.content,
    width: '95vw',
    maxWidth: '672px',
    padding: 0,
    overflow: 'hidden',
  },
};

function getFullImageUrl(path: string) {
  if (path.startsWith('http')) return path;
  const baseUrl = process.env.NEXT_PUBLIC_API || '';
  return `${baseUrl}${path}`;
}

function ReviewsDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawPage = Number(searchParams?.get('page'));
  const pageParam = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limitParam = parsePaginationLimit(searchParams?.get('limit') ?? null, 20);
  const searchParam = searchParams?.get('query') || '';
  const rawRating = searchParams?.get('rating') ? Number(searchParams?.get('rating')) : NaN;
  const ratingParam =
    Number.isInteger(rawRating) && rawRating >= 1 && rawRating <= 5 ? rawRating : undefined;
  const rawApproved = searchParams?.get('approved');
  const approvedParam: ApprovedFilter =
    rawApproved === 'true' || rawApproved === 'false' ? rawApproved : 'all';

  const isApprovedFilter =
    approvedParam === 'true' ? true : approvedParam === 'false' ? false : undefined;

  const {
    data: reviewsData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetAdminReviewsQuery({
    page: pageParam,
    limit: limitParam,
    search: searchParam || undefined,
    rating: ratingParam,
    isApproved: isApprovedFilter,
  });

  const [toggleApproveReview] = useToggleApproveReviewMutation();
  const [deleteReview, { isLoading: isDeletingReview }] = useDeleteReviewMutation();

  const reviews = useMemo(() => reviewsData?.data ?? [], [reviewsData]);
  const total = reviewsData?.total ?? 0;
  const totalPages = reviewsData?.totalPages ?? 0;
  const isTruncated = Boolean(reviewsData?.isTruncated);

  const [togglingIds, setTogglingIds] = useState<Record<number, boolean>>({});
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);
  const [detailReview, setDetailReview] = useState<Review | null>(null);

  useEffect(() => {
    if (!lightboxImg) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setLightboxImg(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [lightboxImg]);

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
    params.delete('approved');
    params.delete('page');
    const qs = params.toString();
    router.push(qs ? `/dashboard/reviews?${qs}` : '/dashboard/reviews');
  }, [router, searchParams]);

  const handleToggleApprove = useCallback(
    async (id: number) => {
      if (togglingIds[id]) return;
      setTogglingIds((prev) => ({ ...prev, [id]: true }));
      try {
        const updated = await toggleApproveReview(id).unwrap();
        setDetailReview((prev) =>
          prev && prev.id === id ? { ...prev, isApproved: updated.isApproved } : prev,
        );
        toast.success(updated.isApproved ? 'Відгук зроблено видимим' : 'Відгук приховано з сайту');
      } catch (error: unknown) {
        const err = error as { message?: string };
        toast.error(err?.message || 'Помилка зміни статусу відгуку');
      } finally {
        setTogglingIds((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
    },
    [toggleApproveReview, togglingIds],
  );

  const handleConfirmDelete = async () => {
    if (deleteTargetId === null || isDeletingReview) return;
    const id = deleteTargetId;
    setDeletingId(id);
    try {
      await deleteReview(id).unwrap();
      if (detailReview?.id === id) {
        setDetailReview(null);
      }
      toast.success('Відгук успішно видалено');
    } catch (error: unknown) {
      const err = error as { message?: string };
      toast.error(err?.message || 'Не вдалося видалити відгук');
    } finally {
      setDeletingId(null);
      setDeleteTargetId(null);
    }
  };

  const hasActiveFilters = Boolean(searchParam || ratingParam || approvedParam !== 'all');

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
          const hasLongContent =
            review.comment.length > 140 ||
            Boolean(review.pros) ||
            Boolean(review.cons) ||
            (review.images && review.images.length > 0);
          return (
            <div className="flex flex-col items-start gap-1.5">
              <p className="line-clamp-3 text-xs whitespace-pre-line text-neutral-800">
                {review.comment}
              </p>
              {review.pros && (
                <div className="line-clamp-1 text-[11px] text-emerald-700">
                  <span className="font-semibold">Переваги:</span> {review.pros}
                </div>
              )}
              {review.cons && (
                <div className="line-clamp-1 text-[11px] text-rose-700">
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
              <button
                type="button"
                onClick={() => setDetailReview(review)}
                className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-blue-600 transition-colors hover:text-blue-700 hover:underline"
              >
                <MessageSquareText size={12} />
                {hasLongContent ? 'Читати повністю' : 'Детальніше'}
              </button>
            </div>
          );
        },
      },
      {
        header: 'Дата',
        id: 'createdAt',
        meta: { align: 'left', widthClass: 'w-[140px] whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="text-xs font-semibold text-neutral-500 tabular-nums">
            {formatDateTime(row.original.createdAt)}
          </span>
        ),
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
                disabled={Boolean(togglingIds[review.id]) || deletingId === review.id}
                className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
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
                disabled={deletingId === review.id || Boolean(togglingIds[review.id])}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-rose-200/70 bg-rose-50 text-rose-600 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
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
    [deletingId, handleToggleApprove, togglingIds],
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
          <>
            <select
              value={approvedParam}
              onChange={(e) =>
                updateFilters({
                  approved: e.target.value === 'all' ? undefined : e.target.value,
                  page: 1,
                })
              }
              aria-label="Фільтр за статусом модерації"
              className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 shadow-xs transition-colors hover:border-neutral-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none sm:text-sm"
            >
              <option value="all">Усі статуси</option>
              <option value="true">Опубліковані</option>
              <option value="false">Приховані</option>
            </select>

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
          </>
        }
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
      />

      {isTruncated && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
          Для фільтрації за статусом модерації завантажено перші 1000 відгуків. Уточніть пошуковий
          запит або оцінку, якщо потрібного відгуку немає у списку.
        </div>
      )}

      <CrmDataTable
        columns={columns}
        data={reviews}
        isLoading={isLoading && reviews.length === 0}
        isFetching={isFetching && reviews.length > 0}
        isError={isError}
        errorMessage="Не вдалося завантажити відгуки. Перевірте з’єднання та спробуйте ще раз."
        onRetry={() => refetch()}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        emptyTitle={hasActiveFilters ? 'Відгуків за фільтрами не знайдено' : 'Відгуків ще немає'}
        getRowId={(row) => String(row.id)}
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

      {/* Full review detail modal */}
      <Modal
        isOpen={detailReview !== null}
        onRequestClose={() => {
          if (lightboxImg) {
            setLightboxImg(null);
            return;
          }
          setDetailReview(null);
        }}
        style={reviewDetailModalStyles}
        ariaHideApp={false}
      >
        {detailReview && (
          <div className="max-h-[90vh] overflow-y-auto bg-white p-5 font-sans text-neutral-800 sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-neutral-100 pb-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-lg font-bold text-neutral-900">Відгук #{detailReview.id}</h2>
                {detailReview.isApproved ? (
                  <StatusBadge variant="success" icon={<Eye size={12} />}>
                    Опубліковано
                  </StatusBadge>
                ) : (
                  <StatusBadge variant="neutral" icon={<EyeOff size={12} />}>
                    Приховано
                  </StatusBadge>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailReview(null)}
                aria-label="Закрити перегляд відгуку"
                className="shrink-0 cursor-pointer rounded-full p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
              >
                <X size={20} />
              </button>
            </div>

            <dl className="mb-5 grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-[120px_1fr]">
              <dt className="font-semibold text-neutral-500">Товар</dt>
              <dd className="font-semibold text-neutral-900">
                {detailReview.product ? (
                  <Link
                    href={`/${detailReview.product.slug}`}
                    target="_blank"
                    className="text-blue-600 hover:underline"
                  >
                    {detailReview.product.name} (арт. {detailReview.product.article})
                  </Link>
                ) : (
                  <span className="text-neutral-400">Товар видалено</span>
                )}
              </dd>

              <dt className="font-semibold text-neutral-500">Автор</dt>
              <dd className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-neutral-900">
                  {detailReview.user
                    ? `${detailReview.user.firstName || ''} ${detailReview.user.lastName || ''}`.trim() ||
                      'Покупець'
                    : 'Покупець'}
                </span>
                {detailReview.user?.email && (
                  <span className="text-xs text-neutral-500">({detailReview.user.email})</span>
                )}
                {detailReview.isVerifiedBuyer && (
                  <StatusBadge variant="success" icon={<CheckCircle size={10} />}>
                    Покупець
                  </StatusBadge>
                )}
              </dd>

              <dt className="font-semibold text-neutral-500">Дата</dt>
              <dd className="font-medium text-neutral-700 tabular-nums">
                {formatDateTime(detailReview.createdAt)}
              </dd>

              <dt className="font-semibold text-neutral-500">Оцінка</dt>
              <dd className="flex items-center gap-1.5">
                <span className="font-bold text-amber-500 tabular-nums">{detailReview.rating}</span>
                <div className="flex">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      size={14}
                      className={
                        s <= detailReview.rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-neutral-200'
                      }
                    />
                  ))}
                </div>
              </dd>

              <dt className="font-semibold text-neutral-500 sm:pt-2">Коментар</dt>
              <dd className="rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 text-sm leading-relaxed break-words whitespace-pre-wrap text-neutral-800">
                {detailReview.comment}
              </dd>

              {detailReview.pros && (
                <>
                  <dt className="font-semibold text-emerald-700">Переваги</dt>
                  <dd className="break-words whitespace-pre-wrap text-emerald-800">
                    {detailReview.pros}
                  </dd>
                </>
              )}

              {detailReview.cons && (
                <>
                  <dt className="font-semibold text-rose-700">Недоліки</dt>
                  <dd className="break-words whitespace-pre-wrap text-rose-800">
                    {detailReview.cons}
                  </dd>
                </>
              )}

              {detailReview.images && detailReview.images.length > 0 && (
                <>
                  <dt className="font-semibold text-neutral-500">Фото</dt>
                  <dd className="flex flex-wrap gap-2">
                    {detailReview.images.map((img, i) => {
                      const src = getFullImageUrl(img);
                      return (
                        <button
                          key={`modal-img-${detailReview.id}-${i}`}
                          type="button"
                          onClick={() => setLightboxImg(src)}
                          className="h-16 w-16 cursor-pointer overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50 hover:ring-2 hover:ring-blue-500"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={src}
                            alt="Фото відгуку"
                            className="h-full w-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </dd>
                </>
              )}
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-neutral-100 pt-4">
              <button
                type="button"
                onClick={() => setDeleteTargetId(detailReview.id)}
                disabled={deletingId === detailReview.id || Boolean(togglingIds[detailReview.id])}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 size={14} />
                Видалити
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDetailReview(null)}
                  className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 transition-colors hover:bg-neutral-50"
                >
                  Закрити
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleApprove(detailReview.id)}
                  disabled={Boolean(togglingIds[detailReview.id]) || deletingId === detailReview.id}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    detailReview.isApproved
                      ? 'bg-neutral-700 hover:bg-neutral-800'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {detailReview.isApproved ? <EyeOff size={14} /> : <Eye size={14} />}
                  {togglingIds[detailReview.id]
                    ? 'Збереження...'
                    : detailReview.isApproved
                      ? 'Приховати'
                      : 'Опублікувати'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Lightbox photo view */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-10000 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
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
