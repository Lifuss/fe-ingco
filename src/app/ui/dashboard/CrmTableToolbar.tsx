import clsx from 'clsx';
import { RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';

export interface CrmPageHeaderProps {
  title: string;
  description?: string;
  count?: number;
  actions?: ReactNode;
  className?: string;
}

export function CrmPageHeader({
  title,
  description,
  count,
  actions,
  className,
}: CrmPageHeaderProps) {
  return (
    <div
      className={clsx(
        'mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">
            {title}
          </h1>
          {typeof count === 'number' && (
            <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-100 px-2.5 py-0.5 text-xs font-semibold text-neutral-600 tabular-nums">
              {count.toLocaleString('uk-UA')}
            </span>
          )}
        </div>
        {description && <p className="mt-1 text-sm text-neutral-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">{actions}</div>}
    </div>
  );
}

export interface CrmTableToolbarProps {
  search?: ReactNode;
  filters?: ReactNode;
  actions?: ReactNode;
  hasActiveFilters?: boolean;
  onResetFilters?: () => void;
  resetLabel?: string;
  className?: string;
}

export function CrmTableToolbar({
  search,
  filters,
  actions,
  hasActiveFilters = false,
  onResetFilters,
  resetLabel = 'Скинути фільтри',
  className,
}: CrmTableToolbarProps) {
  return (
    <div
      className={clsx(
        'mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {search && <div className="w-full sm:max-w-md">{search}</div>}
        {filters && <div className="flex flex-wrap items-center gap-2.5">{filters}</div>}
        {hasActiveFilters && onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-600 transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900"
          >
            <RotateCcw size={13} />
            {resetLabel}
          </button>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export default CrmTableToolbar;
