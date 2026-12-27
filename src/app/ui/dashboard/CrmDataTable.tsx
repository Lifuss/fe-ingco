'use no memo';
'use client';

import clsx from 'clsx';
import { useEffect, useRef, type ReactNode } from 'react';
import {
  type ColumnDef,
  type RowData,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import { AlertCircle, Inbox, RefreshCw, RotateCcw, SearchX } from 'lucide-react';

declare module '@tanstack/react-table' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowData, TValue> {
    align?: 'left' | 'center' | 'right';
    widthClass?: string;
    cellClassName?: string;
    headerClassName?: string;
    sticky?: boolean;
    truncate?: boolean;
  }
}

export interface CrmDataTableProps<T extends object> {
  columns: ColumnDef<T>[];
  data: T[];
  isLoading?: boolean;
  isFetching?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  onRowClick?: (row: T) => void;
  getRowId?: (originalRow: T, index: number) => string;
  scrollTrigger?: unknown;
  maxHeight?: string | null;
  skeletonRows?: number;
  className?: string;
}

export default function CrmDataTable<T extends object>({
  columns,
  data,
  isLoading = false,
  isFetching = false,
  isError = false,
  errorMessage = 'Не вдалося завантажити дані. Спробуйте ще раз.',
  onRetry,
  hasActiveFilters = false,
  onResetFilters,
  emptyTitle,
  emptyDescription,
  emptyAction,
  onRowClick,
  getRowId,
  scrollTrigger,
  maxHeight = 'max-h-[75vh]',
  skeletonRows = 6,
  className,
}: CrmDataTableProps<T>) {
  // TanStack Table's useReactTable returns unstable references incompatible with React Compiler.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable<T>({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (scrollTrigger !== undefined && containerRef.current) {
      containerRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [scrollTrigger]);

  const isScrollable = maxHeight !== null;
  const headerGroups = table.getHeaderGroups();
  const rows = table.getRowModel().rows;
  const showSkeleton = isLoading && data.length === 0;
  const showFetchingBar = isFetching && !showSkeleton;

  return (
    <div
      ref={containerRef}
      className={clsx(
        'relative w-full overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm',
        className,
      )}
    >
      {/* Subtle top progress indicator for background refetches */}
      {showFetchingBar && (
        <div
          className="absolute inset-x-0 top-0 z-30 h-0.5 overflow-hidden bg-blue-100"
          role="progressbar"
          aria-label="Оновлення даних"
        >
          <div className="h-full w-full animate-pulse bg-blue-500" />
        </div>
      )}

      {isError && !showSkeleton ? (
        <ErrorState message={errorMessage} onRetry={onRetry} />
      ) : !showSkeleton && rows.length === 0 ? (
        <EmptyState
          hasActiveFilters={hasActiveFilters}
          onResetFilters={onResetFilters}
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      ) : (
        <div
          className={clsx(
            'w-full',
            isScrollable ? 'overflow-auto' : 'overflow-x-auto',
            isScrollable && maxHeight,
          )}
        >
          <table className="w-full border-collapse text-sm text-neutral-800 tabular-nums">
            <thead>
              {headerGroups.map((headerGroup) => (
                <tr key={headerGroup.id} className="border-b border-neutral-200">
                  {headerGroup.headers.map((header) => {
                    const meta = header.column.columnDef.meta;
                    const alignClass = getAlignClass(meta?.align);

                    return (
                      <th
                        key={header.id}
                        colSpan={header.colSpan}
                        className={clsx(
                          'sticky top-0 z-10 border-b border-neutral-200 bg-neutral-50 px-4 py-3 text-[11px] font-semibold tracking-wider text-neutral-500 uppercase select-none',
                          alignClass,
                          meta?.widthClass,
                          meta?.sticky && 'left-0 z-20',
                          meta?.headerClassName,
                        )}
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>

            {showSkeleton ? (
              <LoadingSkeleton columns={table.getVisibleLeafColumns()} rowsCount={skeletonRows} />
            ) : (
              <tbody
                className={clsx(
                  'divide-y divide-neutral-100 transition-opacity duration-150',
                  showFetchingBar && 'opacity-60',
                )}
              >
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                    className={clsx(
                      'border-b border-neutral-100 bg-white transition-colors last:border-b-0 hover:bg-blue-50/40',
                      onRowClick && 'cursor-pointer',
                    )}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const meta = cell.column.columnDef.meta;
                      const alignClass = getAlignClass(meta?.align);
                      const content = flexRender(cell.column.columnDef.cell, cell.getContext());

                      return (
                        <td
                          key={cell.id}
                          className={clsx(
                            'px-4 py-3 align-middle text-neutral-700',
                            alignClass,
                            meta?.widthClass,
                            meta?.sticky && 'sticky left-0 z-10 bg-white',
                            meta?.cellClassName,
                          )}
                        >
                          {meta?.truncate ? <div className="truncate">{content}</div> : content}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            )}
          </table>
        </div>
      )}
    </div>
  );
}

function getAlignClass(align?: 'left' | 'center' | 'right') {
  if (align === 'right') return 'text-right';
  if (align === 'center') return 'text-center';
  return 'text-left';
}

function LoadingSkeleton({
  columns,
  rowsCount,
}: {
  columns: {
    id: string;
    columnDef: { meta?: { align?: 'left' | 'center' | 'right'; widthClass?: string } };
  }[];
  rowsCount: number;
}) {
  return (
    <tbody className="divide-y divide-neutral-100" aria-busy="true" aria-label="Завантаження даних">
      {Array.from({ length: rowsCount }, (_, rowIndex) => (
        <tr key={`skeleton-row-${rowIndex}`} className="bg-white">
          {columns.map((col, colIndex) => {
            const align = col.columnDef.meta?.align;
            const justifyClass =
              align === 'right'
                ? 'justify-end'
                : align === 'center'
                  ? 'justify-center'
                  : 'justify-start';
            const widthClass =
              (rowIndex + colIndex) % 3 === 0
                ? 'w-3/4'
                : (rowIndex + colIndex) % 3 === 1
                  ? 'w-1/2'
                  : 'w-2/3';

            return (
              <td
                key={`skeleton-cell-${rowIndex}-${col.id}`}
                className={clsx('px-4 py-3.5 align-middle', col.columnDef.meta?.widthClass)}
              >
                <div className={clsx('flex', justifyClass)}>
                  <div
                    className={clsx('h-4 animate-pulse rounded bg-neutral-200/70', widthClass)}
                  />
                </div>
              </td>
            );
          })}
        </tr>
      ))}
    </tbody>
  );
}

function EmptyState({
  hasActiveFilters,
  onResetFilters,
  title,
  description,
  action,
}: {
  hasActiveFilters: boolean;
  onResetFilters?: () => void;
  title?: string;
  description?: string;
  action?: ReactNode;
}) {
  const resolvedTitle =
    title || (hasActiveFilters ? 'За вашим запитом нічого не знайдено' : 'Записів поки немає');
  const resolvedDescription =
    description ||
    (hasActiveFilters
      ? 'Спробуйте змінити пошуковий запит або скинути активні фільтри.'
      : 'Додайте перший запис, щоб він з’явився у цьому списку.');

  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-neutral-100 text-neutral-400">
        {hasActiveFilters ? <SearchX size={24} /> : <Inbox size={24} />}
      </div>
      <h3 className="text-base font-semibold text-neutral-900">{resolvedTitle}</h3>
      <p className="mt-1 max-w-md text-sm text-neutral-500">{resolvedDescription}</p>
      {hasActiveFilters && onResetFilters ? (
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 shadow-xs transition-colors hover:bg-neutral-50 hover:text-neutral-900"
        >
          <RotateCcw size={14} />
          Скинути фільтри
        </button>
      ) : (
        action && <div className="mt-4">{action}</div>
      )}
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-500">
        <AlertCircle size={24} />
      </div>
      <h3 className="text-base font-semibold text-neutral-900">Помилка завантаження</h3>
      <p className="mt-1 max-w-md text-sm text-neutral-500">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700"
        >
          <RefreshCw size={14} />
          Спробувати ще раз
        </button>
      )}
    </div>
  );
}
