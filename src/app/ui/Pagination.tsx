'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { generatePagination } from '@/lib/utils';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export const DEFAULT_PAGINATION_LIMITS = [20, 50, 100] as const;

export function parsePaginationLimit(
  value: string | null,
  fallback = 20,
  allowed: readonly number[] = DEFAULT_PAGINATION_LIMITS,
): number {
  const parsed = Number(value);
  return allowed.includes(parsed) ? parsed : fallback;
}

export interface PaginationProps {
  totalPages: number;
  totalItems?: number;
  currentLimit?: number;
  currentPage?: number;
  limitOptions?: readonly number[];
  showLimitSelector?: boolean;
}

export default function Pagination({
  totalPages,
  totalItems,
  currentLimit,
  currentPage: explicitCurrentPage,
  limitOptions = DEFAULT_PAGINATION_LIMITS,
  showLimitSelector = false,
}: PaginationProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawPage = explicitCurrentPage ?? Number(searchParams?.get('page'));
  const parsedPage = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const currentPage = totalPages > 0 ? Math.min(parsedPage, totalPages) : parsedPage;

  const hasSummary =
    typeof totalItems === 'number' &&
    totalItems > 0 &&
    typeof currentLimit === 'number' &&
    currentLimit > 0;
  const hasLimitControl = Boolean(
    showLimitSelector && limitOptions.length > 0 && (totalItems === undefined || totalItems > 0),
  );
  const showPageButtons = totalPages > 1;

  if (!showPageButtons && !hasSummary && !hasLimitControl) {
    return null;
  }

  const createPageURL = (pageNumber: number | string) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    params.set('page', pageNumber.toString());
    return `${pathname}?${params.toString()}`;
  };

  const handleLimitChange = (newLimit: number) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    params.set('limit', String(newLimit));
    params.set('page', '1');
    router.push(`${pathname}?${params.toString()}`);
  };

  const allPages = showPageButtons ? generatePagination(currentPage, totalPages) : [];

  const pageControls = showPageButtons ? (
    <div className="inline-flex items-center">
      <PaginationArrow
        direction="left"
        href={createPageURL(currentPage - 1)}
        isDisabled={currentPage <= 1}
      />

      <div className="flex -space-x-px">
        {allPages.map((page, index) => {
          let position: 'first' | 'last' | 'single' | 'middle' | undefined;

          if (index === 0) position = 'first';
          if (index === allPages.length - 1) position = 'last';
          if (allPages.length === 1) position = 'single';
          if (page === '...') position = 'middle';

          const key = page === '...' ? `ellipsis-${index}` : `page-${page}`;

          return (
            <PaginationNumber
              key={key}
              href={createPageURL(page)}
              page={page}
              position={position}
              isActive={currentPage === page}
              isDashboard={pathname.includes('dashboard')}
            />
          );
        })}
      </div>

      <PaginationArrow
        direction="right"
        href={createPageURL(currentPage + 1)}
        isDisabled={currentPage >= totalPages}
      />
    </div>
  ) : null;

  // Preserve compact inline layout for storefront callers that only pass totalPages
  if (!hasSummary && !hasLimitControl) {
    return pageControls;
  }

  const startItem = hasSummary ? Math.min((currentPage - 1) * currentLimit + 1, totalItems) : 0;
  const endItem = hasSummary ? Math.min(currentPage * currentLimit, totalItems) : 0;
  const activeLimit = currentLimit || limitOptions[0];

  return (
    <div className="flex w-full flex-col items-center justify-between gap-3 sm:flex-row">
      <div className="text-xs font-medium text-neutral-500 tabular-nums">
        {hasSummary && (
          <span>
            Показано <span className="font-semibold text-neutral-800">{startItem}</span>–
            <span className="font-semibold text-neutral-800">{endItem}</span> із{' '}
            <span className="font-semibold text-neutral-800">
              {totalItems.toLocaleString('uk-UA')}
            </span>
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-4">
        {pageControls}

        {hasLimitControl && (
          <label className="flex items-center gap-2 text-xs font-medium text-neutral-500">
            <span>На сторінці:</span>
            <select
              value={activeLimit}
              onChange={(e) => handleLimitChange(Number(e.target.value))}
              aria-label="Кількість записів на сторінці"
              className="cursor-pointer rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-neutral-700 tabular-nums transition-colors hover:border-neutral-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
            >
              {limitOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </div>
  );
}

function PaginationNumber({
  page,
  href,
  isActive,
  position,
  isDashboard,
}: {
  page: number | string;
  href: string;
  position?: 'first' | 'last' | 'middle' | 'single';
  isActive: boolean;
  isDashboard: boolean;
}) {
  const className = clsx(
    'flex h-8 w-8 items-center justify-center border text-sm tabular-nums transition-colors md:h-9 md:w-9',
    {
      'rounded-l-lg': position === 'first' || position === 'single',
      'rounded-r-lg': position === 'last' || position === 'single',
      'border-blue-600 bg-blue-600 font-semibold text-white': isActive && isDashboard,
      'bg-orange-light border-orange-light font-semibold text-white': isActive && !isDashboard,
      'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50':
        !isActive && position !== 'middle',
      'border-neutral-200 bg-white text-neutral-400': position === 'middle',
    },
  );

  return isActive || position === 'middle' ? (
    <div className={className}>{page}</div>
  ) : (
    <Link href={href} className={className} aria-label={`Перейти на сторінку ${page}`}>
      {page}
    </Link>
  );
}

function PaginationArrow({
  href,
  direction,
  isDisabled,
}: {
  href: string;
  direction: 'left' | 'right';
  isDisabled?: boolean;
}) {
  const className = clsx(
    'flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 bg-white transition-colors md:h-9 md:w-9',
    {
      'pointer-events-none text-neutral-300': isDisabled,
      'text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900': !isDisabled,
      'mr-2': direction === 'left',
      'ml-2': direction === 'right',
    },
  );

  const icon = direction === 'left' ? <ArrowLeft size={16} /> : <ArrowRight size={16} />;

  return isDisabled ? (
    <div className={className} aria-disabled="true">
      {icon}
    </div>
  ) : (
    <Link
      className={className}
      href={href}
      aria-label={
        direction === 'left' ? 'Перейти на одну сторінку назад' : 'Перейти на одну сторінку вперед'
      }
    >
      {icon}
    </Link>
  );
}
