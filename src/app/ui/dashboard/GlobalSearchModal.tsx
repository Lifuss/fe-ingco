'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog, VisuallyHidden } from 'radix-ui';
import { useDebounce } from 'use-debounce';
import clsx from 'clsx';
import {
  ArrowRight,
  Loader2,
  Package,
  PackageOpen,
  Search,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  useGlobalDashboardSearchQuery,
  type GlobalSearchOrder,
  type GlobalSearchProduct,
  type GlobalSearchUser,
} from '@/lib/appState/api/dashboardApi';

interface GlobalSearchModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type FlatSearchItem =
  | { kind: 'product'; id: string; href: string; data: GlobalSearchProduct }
  | { kind: 'order'; id: string; href: string; data: GlobalSearchOrder }
  | { kind: 'user'; id: string; href: string; data: GlobalSearchUser };

export default function GlobalSearchModal({ open, onOpenChange }: GlobalSearchModalProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [debouncedQuery] = useDebounce(query, 300);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const trimmedQuery = debouncedQuery.trim();
  const shouldFetch = open && trimmedQuery.length >= 2;

  const { data, isFetching, isError } = useGlobalDashboardSearchQuery(trimmedQuery, {
    skip: !shouldFetch,
  });

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setQuery('');
        setActiveIndex(0);
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange],
  );

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        (e.code === 'KeyK' || e.key.toLowerCase() === 'k')
      ) {
        e.preventDefault();
        handleOpenChange(!open);
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [open, handleOpenChange]);

  const flatItems = useMemo<FlatSearchItem[]>(() => {
    if (!shouldFetch || !data) return [];

    const items: FlatSearchItem[] = [];

    for (const product of data.products || []) {
      items.push({
        kind: 'product',
        id: `product-${product.id}`,
        href: `/dashboard/product/edit/${product.id}`,
        data: product,
      });
    }

    for (const order of data.orders || []) {
      items.push({
        kind: 'order',
        id: `order-${order.id}`,
        href: `/dashboard/orders?type=all&query=${encodeURIComponent(order.orderCode)}&openOrder=${order.id}`,
        data: order,
      });
    }

    for (const user of data.users || []) {
      const searchTarget = user.login || user.phone || user.email || '';
      items.push({
        kind: 'user',
        id: `user-${user.id}`,
        href: `/dashboard/users?query=${encodeURIComponent(searchTarget)}`,
        data: user,
      });
    }

    return items;
  }, [data, shouldFetch]);

  const safeActiveIndex = flatItems.length > 0 ? Math.min(activeIndex, flatItems.length - 1) : 0;

  useEffect(() => {
    if (!open || flatItems.length === 0) return;
    const activeEl = listRef.current?.querySelector<HTMLElement>(
      `[data-search-index="${safeActiveIndex}"]`,
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [safeActiveIndex, open, flatItems.length]);

  const navigateTo = useCallback(
    (href: string) => {
      handleOpenChange(false);
      router.push(href);
    },
    [handleOpenChange, router],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (flatItems.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (e.key === 'Enter') {
      const target = flatItems[safeActiveIndex];
      if (target) {
        e.preventDefault();
        navigateTo(target.href);
      }
    }
  };

  const productItems = flatItems.filter(
    (item): item is Extract<FlatSearchItem, { kind: 'product' }> => item.kind === 'product',
  );
  const orderItems = flatItems.filter(
    (item): item is Extract<FlatSearchItem, { kind: 'order' }> => item.kind === 'order',
  );
  const userItems = flatItems.filter(
    (item): item is Extract<FlatSearchItem, { kind: 'user' }> => item.kind === 'user',
  );

  const productOffset = 0;
  const orderOffset = productItems.length;
  const userOffset = productItems.length + orderItems.length;

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-neutral-950/50 backdrop-blur-xs" />
        <Dialog.Content
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
          className="fixed top-[10%] left-1/2 z-50 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl focus:outline-none"
        >
          <VisuallyHidden.Root>
            <Dialog.Title>Глобальний пошук по CRM</Dialog.Title>
            <Dialog.Description>
              Швидкий пошук товарів, замовлень та клієнтів за артикулом, номером замовлення, ТТН,
              телефоном або логіном.
            </Dialog.Description>
          </VisuallyHidden.Root>

          {/* Search Input Bar */}
          <div className="flex items-center gap-3 border-b border-neutral-200 px-4 py-3.5">
            <Search size={18} className="shrink-0 text-neutral-400" aria-hidden />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Пошук товарів, замовлень, ТТН або клієнтів..."
              aria-label="Глобальний пошук по CRM"
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent text-sm font-medium text-neutral-900 placeholder:font-normal placeholder:text-neutral-400 focus:outline-none"
            />
            {isFetching && (
              <Loader2 size={16} className="shrink-0 animate-spin text-blue-500" aria-hidden />
            )}
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveIndex(0);
                  inputRef.current?.focus();
                }}
                aria-label="Очистити пошук"
                className="cursor-pointer rounded-lg p-1 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
              >
                <X size={16} />
              </button>
            )}
            <button
              type="button"
              onClick={() => handleOpenChange(false)}
              className="cursor-pointer rounded-md border border-neutral-200 bg-neutral-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-neutral-500 hover:bg-neutral-200"
            >
              Esc
            </button>
          </div>

          {/* Results Area */}
          <div ref={listRef} className="max-h-[60vh] overflow-y-auto p-2">
            {trimmedQuery.length < 2 ? (
              <div className="px-4 py-10 text-center text-sm text-neutral-500">
                Введіть щонайменше 2 символи для пошуку товарів (артикул / назва), замовлень (номер
                / ТТН / телефон) або клієнтів.
              </div>
            ) : isError ? (
              <div className="px-4 py-10 text-center text-sm text-rose-600">
                Не вдалося виконати пошук. Спробуйте ще раз.
              </div>
            ) : isFetching && !data ? (
              <div className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-neutral-500">
                <Loader2 size={18} className="animate-spin text-blue-500" />
                <span>Пошук по CRM...</span>
              </div>
            ) : flatItems.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-neutral-500">
                За запитом «<span className="font-semibold text-neutral-800">{trimmedQuery}</span>»
                нічого не знайдено.
              </div>
            ) : (
              <div className="space-y-3 py-1">
                {productItems.length > 0 && (
                  <section aria-label="Товари">
                    <p className="px-3 py-1 text-[11px] font-bold tracking-wider text-neutral-400 uppercase">
                      Товари
                    </p>
                    <ul className="space-y-0.5">
                      {productItems.map((item, idx) => {
                        const globalIdx = productOffset + idx;
                        const isActive = safeActiveIndex === globalIdx;
                        const p = item.data;
                        const displayPrice = p.priceRetailRecommendation ?? p.price;

                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              data-search-index={globalIdx}
                              onMouseEnter={() => setActiveIndex(globalIdx)}
                              onClick={() => navigateTo(item.href)}
                              className={clsx(
                                'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors',
                                isActive ? 'bg-blue-50 text-blue-950' : 'hover:bg-neutral-50',
                              )}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <span
                                  className={clsx(
                                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                                    isActive
                                      ? 'bg-blue-100 text-blue-600'
                                      : 'bg-neutral-100 text-neutral-500',
                                  )}
                                >
                                  <Package size={16} />
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-semibold text-neutral-900">
                                    {p.name}
                                  </p>
                                  <p className="truncate text-xs text-neutral-500">
                                    Артикул: <span className="font-mono">{p.article}</span> ·
                                    Залишок: {p.countInStock} шт.
                                  </p>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <span className="text-xs font-bold text-neutral-700 tabular-nums">
                                  {Number(displayPrice).toLocaleString('uk-UA')} ₴
                                </span>
                                <ArrowRight
                                  size={14}
                                  className={clsx(
                                    'transition-opacity',
                                    isActive ? 'text-blue-600 opacity-100' : 'opacity-0',
                                  )}
                                />
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}

                {orderItems.length > 0 && (
                  <section aria-label="Замовлення">
                    <p className="px-3 py-1 text-[11px] font-bold tracking-wider text-neutral-400 uppercase">
                      Замовлення
                    </p>
                    <ul className="space-y-0.5">
                      {orderItems.map((item, idx) => {
                        const globalIdx = orderOffset + idx;
                        const isActive = safeActiveIndex === globalIdx;
                        const o = item.data;
                        const amountText =
                          o.totalPriceUah !== null && o.totalPriceUah > 0
                            ? `${Number(o.totalPriceUah).toLocaleString('uk-UA')} ₴`
                            : o.isB2b
                              ? `$${Number(o.totalPrice).toFixed(2)}`
                              : `${Number(o.totalPrice).toLocaleString('uk-UA')} ₴`;

                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              data-search-index={globalIdx}
                              onMouseEnter={() => setActiveIndex(globalIdx)}
                              onClick={() => navigateTo(item.href)}
                              className={clsx(
                                'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors',
                                isActive ? 'bg-blue-50 text-blue-950' : 'hover:bg-neutral-50',
                              )}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <span
                                  className={clsx(
                                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                                    isActive
                                      ? 'bg-blue-100 text-blue-600'
                                      : 'bg-neutral-100 text-neutral-500',
                                  )}
                                >
                                  <PackageOpen size={16} />
                                </span>
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-sm font-bold text-neutral-900 tabular-nums">
                                      № {o.orderCode}
                                    </span>
                                    <span
                                      className={clsx(
                                        'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                                        o.isB2b
                                          ? 'bg-indigo-50 text-indigo-700'
                                          : 'bg-amber-50 text-amber-700',
                                      )}
                                    >
                                      {o.isB2b ? 'Гурт' : 'Роздріб'}
                                    </span>
                                    <span className="text-xs font-medium text-neutral-500">
                                      {o.status}
                                    </span>
                                  </div>
                                  <p className="truncate text-xs text-neutral-500">
                                    {o.customerName}
                                    {o.customerPhone ? ` · ${o.customerPhone}` : ''}
                                  </p>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <span className="text-xs font-bold text-neutral-800 tabular-nums">
                                  {amountText}
                                </span>
                                <ArrowRight
                                  size={14}
                                  className={clsx(
                                    'transition-opacity',
                                    isActive ? 'text-blue-600 opacity-100' : 'opacity-0',
                                  )}
                                />
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}

                {userItems.length > 0 && (
                  <section aria-label="Клієнти">
                    <p className="px-3 py-1 text-[11px] font-bold tracking-wider text-neutral-400 uppercase">
                      Клієнти
                    </p>
                    <ul className="space-y-0.5">
                      {userItems.map((item, idx) => {
                        const globalIdx = userOffset + idx;
                        const isActive = safeActiveIndex === globalIdx;
                        const u = item.data;
                        const fullName =
                          `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.login;

                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              data-search-index={globalIdx}
                              onMouseEnter={() => setActiveIndex(globalIdx)}
                              onClick={() => navigateTo(item.href)}
                              className={clsx(
                                'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors',
                                isActive ? 'bg-blue-50 text-blue-950' : 'hover:bg-neutral-50',
                              )}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                <span
                                  className={clsx(
                                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                                    isActive
                                      ? 'bg-blue-100 text-blue-600'
                                      : 'bg-neutral-100 text-neutral-500',
                                  )}
                                >
                                  <UserIcon size={16} />
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate text-sm font-semibold text-neutral-900">
                                      {fullName}
                                    </span>
                                    <span
                                      className={clsx(
                                        'rounded-full px-1.5 py-0.5 text-[10px] font-bold',
                                        u.isB2b
                                          ? 'bg-blue-50 text-blue-700'
                                          : 'bg-neutral-100 text-neutral-600',
                                      )}
                                    >
                                      {u.isB2b ? 'B2B' : 'B2C'}
                                    </span>
                                  </div>
                                  <p className="truncate text-xs text-neutral-500">
                                    @{u.login}
                                    {u.phone ? ` · ${u.phone}` : ''}
                                    {u.email ? ` · ${u.email}` : ''}
                                  </p>
                                </div>
                              </div>
                              <ArrowRight
                                size={14}
                                className={clsx(
                                  'shrink-0 transition-opacity',
                                  isActive ? 'text-blue-600 opacity-100' : 'opacity-0',
                                )}
                              />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
              </div>
            )}
          </div>

          {/* Footer Hints */}
          <div className="flex items-center justify-between border-t border-neutral-100 bg-neutral-50 px-4 py-2 text-[11px] text-neutral-500">
            <div className="flex items-center gap-3">
              <span>↑↓ навігація</span>
              <span>Enter відкрити</span>
              <span>Esc закрити</span>
            </div>
            <span className="hidden sm:inline">INGCO CRM Пошук</span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
