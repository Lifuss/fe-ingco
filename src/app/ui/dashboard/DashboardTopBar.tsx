'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronRight, Search } from 'lucide-react';
import { Fragment } from 'react';

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface DashboardTopBarProps {
  onOpenSearch: () => void;
}

const SEGMENT_LABELS: Record<string, string> = {
  orders: 'Замовлення',
  retailorders: 'Замовлення (роздріб)',
  categories: 'Категорії',
  attributes: 'Характеристики',
  users: 'Користувачі',
  support: 'Підтримка',
  reviews: 'Відгуки',
  integrations: 'Інтеграції',
  statistics: 'Статистика',
  product: 'Товари',
  sheets: 'Швидкий редактор',
  create: 'Створення',
  edit: 'Редагування',
};

function buildBreadcrumbs(pathname: string): BreadcrumbItem[] {
  const crumbs: BreadcrumbItem[] = [{ label: 'CRM', href: '/dashboard' }];

  if (!pathname || pathname === '/dashboard') {
    crumbs.push({ label: 'Товари' });
    return crumbs;
  }

  if (pathname.startsWith('/dashboard/product/edit/')) {
    const productId = pathname.replace('/dashboard/product/edit/', '').split('/')[0];
    crumbs.push({ label: 'Товари', href: '/dashboard' });
    crumbs.push({ label: productId ? `Редагування товару #${productId}` : 'Редагування товару' });
    return crumbs;
  }

  if (pathname === '/dashboard/product/create') {
    crumbs.push({ label: 'Товари', href: '/dashboard' });
    crumbs.push({ label: 'Створення товару' });
    return crumbs;
  }

  if (pathname === '/dashboard/product/sheets') {
    crumbs.push({ label: 'Товари', href: '/dashboard' });
    crumbs.push({ label: 'Швидкий редактор' });
    return crumbs;
  }

  if (pathname === '/dashboard/users/create') {
    crumbs.push({ label: 'Користувачі', href: '/dashboard/users' });
    crumbs.push({ label: 'Створення користувача' });
    return crumbs;
  }

  const relative = pathname.replace(/^\/dashboard\/?/, '');
  const segments = relative.split('/').filter(Boolean);

  segments.forEach((segment, idx) => {
    const isLast = idx === segments.length - 1;
    const label = SEGMENT_LABELS[segment] || segment;
    const href = !isLast ? `/dashboard/${segments.slice(0, idx + 1).join('/')}` : undefined;
    crumbs.push({ label, href });
  });

  return crumbs;
}

export default function DashboardTopBar({ onOpenSearch }: DashboardTopBarProps) {
  const pathname = usePathname() || '/dashboard';
  const breadcrumbs = buildBreadcrumbs(pathname);

  return (
    <div className="mb-5 flex items-center justify-between gap-3 border-b border-neutral-200/80 pb-3">
      <nav
        aria-label="Хлібні крихти"
        className="flex min-w-0 items-center gap-1.5 text-xs sm:text-sm"
      >
        {breadcrumbs.map((crumb, index) => {
          const isLast = index === breadcrumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              {index > 0 && (
                <ChevronRight size={14} className="shrink-0 text-neutral-400" aria-hidden />
              )}
              {crumb.href && !isLast ? (
                <Link
                  href={crumb.href}
                  className="truncate font-medium text-neutral-500 transition-colors hover:text-neutral-900"
                >
                  {crumb.label}
                </Link>
              ) : (
                <span className="truncate font-semibold text-neutral-800" aria-current="page">
                  {crumb.label}
                </span>
              )}
            </Fragment>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={onOpenSearch}
        className="hidden cursor-pointer items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-500 shadow-xs transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-800 md:flex md:w-64 lg:w-72"
        aria-label="Пошук по CRM (Ctrl+K)"
      >
        <span className="flex items-center gap-2 truncate">
          <Search size={14} className="shrink-0 text-neutral-400" />
          <span className="truncate">Пошук по CRM...</span>
        </span>
        <kbd className="shrink-0 rounded border border-neutral-200 bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-neutral-500">
          Ctrl+K
        </kbd>
      </button>
    </div>
  );
}
