'use no memo';
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import clsx from 'clsx';
import {
  Layers,
  Clock,
  CreditCard,
  PackageOpen,
  Truck,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
  Eye,
  ChevronDown,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'react-toastify';
import Pagination, { parsePaginationLimit } from '@/app/ui/Pagination';
import CrmDataTable from '@/app/ui/dashboard/CrmDataTable';
import StatusBadge from '@/app/ui/dashboard/StatusBadge';
import AdminOrderModal from '@/app/ui/modals/AdminOrderModal';
import ConfirmModal from '@/app/ui/modals/ConfirmModal';
import { Button } from '@/app/ui/buttons/button';
import {
  useGetDashboardOrdersQuery,
  useUpdateDashboardOrderMutation,
} from '@/lib/appState/api/dashboardApi';
import { useGetCurrencyRatesQuery } from '@/lib/appState/api/currencyApi';
import { selectUSDRate } from '@/lib/appState/main/selectors';
import { useAppSelector } from '@/lib/hooks';
import { Order, OrderStatusEnum } from '@/lib/types';
import { printOrderExcel } from '@/lib/utils';

type OrderTableRow = {
  numberCol: string;
  dateCol: string;
  loginCol: string;
  statusCol: string;
  commentCol: string;
  totalPrice: number;
  actionsCol: string;
};

export const orderStatusEnum = [
  'всі',
  'очікує підтвердження',
  'очікує оплати',
  'комплектується',
  'відправлено',
  'замовлення виконано',
  'замовлення скасовано',
] as const;

type StatusType = (typeof orderStatusEnum)[number];

const defaultOrderStats = {
  'очікує підтвердження': 0,
  'очікує оплати': 0,
  комплектується: 0,
  відправлено: 0,
  'замовлення виконано': 0,
  'замовлення скасовано': 0,
};

interface StatusDropdownState {
  order: Order;
  top: number;
  left: number;
  openUpward: boolean;
}

const DROPDOWN_ESTIMATED_HEIGHT = 230;
const DROPDOWN_WIDTH = 224;

const OrderTable = ({ isRetail = false }: { isRetail: boolean }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [openStatusDropdown, setOpenStatusDropdown] = useState<StatusDropdownState | null>(null);
  const [statusConfirm, setStatusConfirm] = useState<{
    isOpen: boolean;
    order: Order | null;
    newStatus: OrderStatusEnum | null;
  }>({
    isOpen: false,
    order: null,
    newStatus: null,
  });

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const rawPage = searchParams?.get('page');
  let page = rawPage ? parseInt(rawPage, 10) : 1;
  page = !page || page < 1 ? 1 : page;

  const limit = parsePaginationLimit(searchParams?.get('limit') ?? null, 20);
  const query = searchParams?.get('query') || '';
  const status = (searchParams?.get('status') as StatusType) || 'всі';

  const {
    data: ordersData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetDashboardOrdersQuery({
    page,
    q: query,
    limit,
    isRetail,
    status,
  });
  const [updateOrder] = useUpdateDashboardOrderMutation();

  const orders = useMemo(() => ordersData?.orders || [], [ordersData]);
  const totalPages = ordersData?.totalPages || 0;
  const totalItems = ordersData?.total;
  const orderStats = ordersData?.stats || defaultOrderStats;

  const hasActiveFilters = Boolean(query || (status && status !== 'всі'));

  const handleResetFilters = useCallback(() => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    params.delete('query');
    params.delete('status');
    params.delete('page');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }, [pathname, router, searchParams]);

  const fallbackUsdRate = useAppSelector(selectUSDRate);
  const { data: currencyData, refetch: refetchCurrency } = useGetCurrencyRatesQuery();
  const currentLiveUsdRate = currencyData?.USD || fallbackUsdRate;

  const openModal = useCallback(
    (id: string) => {
      const order = orders.find((order) => order.orderCode === id) ?? null;
      setSelectedOrder(order);
      setIsOpen(true);
    },
    [orders],
  );
  const closeModal = () => setIsOpen(false);

  useEffect(() => {
    if (!openStatusDropdown) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenStatusDropdown(null);
      }
    };
    const handleViewportChange = () => {
      setOpenStatusDropdown(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleViewportChange, true);
    window.addEventListener('resize', handleViewportChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleViewportChange, true);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, [openStatusDropdown]);

  const handleStatusChange = useCallback((order: Order, newStatus: OrderStatusEnum) => {
    if (order.status === newStatus) return;
    setOpenStatusDropdown(null);
    setStatusConfirm({
      isOpen: true,
      order,
      newStatus,
    });
  }, []);

  const executeStatusChange = useCallback(() => {
    if (!statusConfirm.order || !statusConfirm.newStatus) return;
    const { order, newStatus } = statusConfirm;

    updateOrder({
      orderId: order.id,
      data: { status: newStatus },
      isRetail,
    })
      .unwrap()
      .then(() => {
        toast.success(`Статус замовлення №${order.orderCode} змінено на "${newStatus}"`);
      })
      .catch((err: unknown) => {
        const errorMsg =
          (err as { message?: string; data?: { message?: string } })?.message ||
          (err as { data?: { message?: string } })?.data?.message ||
          'Не вдалося оновити статус замовлення';
        toast.error(errorMsg);
      });
  }, [statusConfirm, updateOrder, isRetail]);

  const handleExcelClick = async (e: React.MouseEvent, order: Order) => {
    e.stopPropagation();
    toast.info(`Формування Excel файлу для замовлення №${order.orderCode}...`);
    try {
      await printOrderExcel(order);
    } catch {
      toast.error(
        `Не вдалося згенерувати Excel-файл для замовлення №${order.orderCode}. Спробуйте ще раз`,
      );
    }
  };

  const handleFilterClick = (statusValue: StatusType) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    if (statusValue === 'всі') {
      params.delete('status');
    } else {
      params.set('status', statusValue);
    }
    params.set('page', '1');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const getStatusStyle = (st: OrderStatusEnum) => {
    switch (st) {
      case OrderStatusEnum.OrderCompleted:
        return 'bg-emerald-50 text-emerald-700 ring-emerald-600/20';
      case OrderStatusEnum.OrderCancelled:
        return 'bg-rose-50 text-rose-700 ring-rose-600/20';
      case OrderStatusEnum.PendingConfirmation:
        return 'bg-amber-50 text-amber-700 ring-amber-600/20';
      case OrderStatusEnum.PendingPayment:
        return 'bg-blue-50 text-blue-700 ring-blue-600/20';
      case OrderStatusEnum.BeingCompiled:
        return 'bg-cyan-50 text-cyan-700 ring-cyan-600/20';
      case OrderStatusEnum.Shipped:
        return 'bg-indigo-50 text-indigo-700 ring-indigo-600/20';
      default:
        return 'bg-neutral-100 text-neutral-600 ring-neutral-500/20';
    }
  };

  const data = useMemo<OrderTableRow[]>(() => {
    return orders.map((order) => {
      const orderRate =
        order.usdRate && Number(order.usdRate) > 1 ? Number(order.usdRate) : currentLiveUsdRate;

      let calculatedTotal = order.totalPrice;
      if (!isRetail) {
        if (
          order.products &&
          order.products.length > 0 &&
          order.products.some((p) => p.priceUah && Number(p.priceUah) > 0)
        ) {
          calculatedTotal = order.products.reduce((sum, p) => {
            const pUah =
              p.priceUah && Number(p.priceUah) > 0
                ? Number(p.priceUah) * (p.quantity || 0)
                : Math.ceil((p.price || 0) * orderRate) * (p.quantity || 0);
            return sum + pUah;
          }, 0);
        } else {
          calculatedTotal = Math.ceil(order.totalPrice * orderRate);
        }
      }

      return {
        numberCol: order.orderCode,
        dateCol: new Date(order.createdAt).toLocaleDateString('uk-UA'),
        loginCol: '',
        statusCol: order.status,
        commentCol: order.comment,
        totalPrice: calculatedTotal,
        actionsCol: '',
      };
    });
  }, [orders, currentLiveUsdRate, isRetail]);

  const columns = useMemo<ColumnDef<OrderTableRow>[]>(
    () => [
      {
        header: 'Номер',
        accessorKey: 'numberCol',
        meta: { align: 'left', widthClass: 'w-[130px] whitespace-nowrap' },
        cell: ({ row }) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openModal(row.original.numberCol);
            }}
            title="Детальніше"
            className="cursor-pointer font-bold text-neutral-900 tabular-nums transition-colors hover:text-blue-600 hover:underline focus-visible:text-blue-600 focus-visible:underline focus-visible:outline-none"
          >
            № {row.original.numberCol}
          </button>
        ),
      },
      {
        header: 'Дата',
        accessorKey: 'dateCol',
        meta: { align: 'left', widthClass: 'w-[120px] whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="font-semibold text-neutral-500 tabular-nums">
            {row.original.dateCol}
          </span>
        ),
      },
      {
        header: 'Клієнт',
        accessorKey: 'loginCol',
        meta: { align: 'left', widthClass: 'min-w-[200px]' },
        cell: ({ row }) => {
          const order = orders.find((o) => o.orderCode === row.original.numberCol);
          if (!order) return <span className="text-neutral-400">—</span>;

          let name = '';
          let subDetails = '';
          let phone = '';
          let email = '';

          if (order.user) {
            if ('userId' in order.user && order.user.userId) {
              const u = order.user.userId;
              name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || order.user.login;
              phone = u.phone || '';
              email = u.email || '';
              if (u.edrpou) {
                const codeLabel = u.edrpou.trim().length === 10 ? 'ІПН' : 'ЄДРПОУ';
                subDetails = `B2B · ${codeLabel}: ${u.edrpou}`;
              } else {
                subDetails = 'B2B Клієнт';
              }
            } else if ('firstName' in order.user) {
              const u = order.user;
              name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Користувач B2B';
              phone = u.phone || '';
              email = u.email || '';
              subDetails = 'B2B Клієнт';
            } else {
              name = order.user.login || 'Користувач B2B';
              subDetails = 'B2B Клієнт';
            }
          } else {
            name = `${order.guestFirstName || ''} ${order.guestLastName || ''}`.trim() || 'Гість';
            phone = order.guestPhone || '';
            email = order.guestEmail || '';
            subDetails = 'Роздрібний гість';
          }

          return (
            <div className="flex flex-col gap-0.5 text-xs text-neutral-800">
              <span className="font-bold text-neutral-900">{name}</span>
              {subDetails && (
                <span className="text-[10px] font-bold tracking-wider text-blue-600 uppercase">
                  {subDetails}
                </span>
              )}
              <div className="mt-0.5 flex flex-col text-[11px] font-medium text-neutral-400">
                {phone && <span>{phone}</span>}
                {email && <span>{email}</span>}
              </div>
            </div>
          );
        },
      },
      {
        header: 'Статус',
        accessorKey: 'statusCol',
        meta: { align: 'left', widthClass: 'w-[200px]' },
        cell: ({ row }) => {
          const order = orders.find((o) => o.orderCode === row.original.numberCol);
          if (!order) return <span className="text-neutral-700">{row.original.statusCol}</span>;

          const isMenuOpen = openStatusDropdown?.order.orderCode === order.orderCode;

          const handleStatusClick = (e: React.MouseEvent<HTMLButtonElement>) => {
            e.stopPropagation();
            if (isMenuOpen) {
              setOpenStatusDropdown(null);
              return;
            }
            const rect = e.currentTarget.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            const openUpward = spaceBelow < DROPDOWN_ESTIMATED_HEIGHT && rect.top > spaceBelow;
            const left = Math.min(Math.max(8, rect.left), window.innerWidth - DROPDOWN_WIDTH - 8);
            const top = openUpward ? rect.top - 6 : rect.bottom + 6;
            setOpenStatusDropdown({ order, top, left, openUpward });
          };

          return (
            <button
              type="button"
              onClick={handleStatusClick}
              aria-expanded={isMenuOpen}
              aria-haspopup="menu"
              className={clsx(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 transition-all ring-inset hover:brightness-95',
                getStatusStyle(order.status),
              )}
            >
              <span>{order.status}</span>
              <ChevronDown
                size={11}
                className={clsx('stroke-[3] transition-transform', isMenuOpen && 'rotate-180')}
              />
            </button>
          );
        },
      },
      {
        header: 'Коментар',
        accessorKey: 'commentCol',
        meta: { align: 'center', widthClass: 'w-[110px]' },
        cell: ({ row }) => (
          <StatusBadge variant={row.original.commentCol ? 'amber' : 'neutral'}>
            {row.original.commentCol ? 'Так' : 'Немає'}
          </StatusBadge>
        ),
      },
      {
        header: 'Сума зам. грн',
        accessorKey: 'totalPrice',
        meta: { align: 'right', widthClass: 'w-[150px] whitespace-nowrap' },
        cell: ({ row }) => {
          const order = orders.find((o) => o.orderCode === row.original.numberCol);
          const orderRate =
            order?.usdRate && Number(order.usdRate) > 1 ? Number(order.usdRate) : null;

          return (
            <div className="flex flex-col items-end tabular-nums">
              <span className="font-bold text-neutral-900">
                {row.original.totalPrice.toLocaleString('uk-UA')} ₴
              </span>
              {!isRetail && order && (
                <span className="text-[11px] font-medium text-neutral-400">
                  ${Number(order.totalPrice).toFixed(2)}
                  {orderRate ? ` · курс ${orderRate}` : ''}
                </span>
              )}
            </div>
          );
        },
      },
      {
        header: 'Дії',
        accessorKey: 'actionsCol',
        meta: { align: 'center', widthClass: 'w-[100px]' },
        cell: ({ row }) => {
          const order = orders.find((o) => o.orderCode === row.original.numberCol);
          if (!order) return null;

          return (
            <div className="flex items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={(e) => handleExcelClick(e, order)}
                title="Скачати Excel"
                aria-label={`Скачати Excel для замовлення №${order.orderCode}`}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-neutral-200/70 bg-neutral-50 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
              >
                <FileSpreadsheet size={16} />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openModal(order.orderCode);
                }}
                title="Детальніше"
                aria-label={`Детальніше про замовлення №${order.orderCode}`}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-neutral-200/70 bg-neutral-50 text-neutral-500 transition-colors hover:bg-neutral-100 hover:text-neutral-700"
              >
                <Eye size={16} />
              </button>
            </div>
          );
        },
      },
    ],
    [orders, openStatusDropdown, openModal, isRetail],
  );

  const statsList = useMemo(() => {
    const totalCount = Object.values(orderStats || {}).reduce((a, b) => a + b, 0);

    return [
      {
        id: 'всі',
        label: 'Всі замовлення',
        count: totalCount,
        color: 'border-blue-500 shadow-blue-50 text-blue-600',
        bg: 'bg-blue-50/50',
        icon: <Layers size={18} />,
        active: status === 'всі',
      },
      {
        id: 'очікує підтвердження',
        label: 'Очікує підтвердження',
        count: orderStats?.['очікує підтвердження'] || 0,
        color: 'border-amber-500 shadow-amber-50 text-amber-600',
        bg: 'bg-amber-50/50',
        icon: <Clock size={18} />,
        active: status === 'очікує підтвердження',
      },
      {
        id: 'очікує оплати',
        label: 'Очікує оплати',
        count: orderStats?.['очікує оплати'] || 0,
        color: 'border-blue-500 shadow-blue-50 text-blue-600',
        bg: 'bg-blue-50/50',
        icon: <CreditCard size={18} />,
        active: status === 'очікує оплати',
      },
      {
        id: 'комплектується',
        label: 'Комплектується',
        count: orderStats?.['комплектується'] || 0,
        color: 'border-cyan-500 shadow-cyan-50 text-cyan-600',
        bg: 'bg-cyan-50/50',
        icon: <PackageOpen size={18} />,
        active: status === 'комплектується',
      },
      {
        id: 'відправлено',
        label: 'Відправлено',
        count: orderStats?.['відправлено'] || 0,
        color: 'border-indigo-500 shadow-indigo-50 text-indigo-600',
        bg: 'bg-indigo-50/50',
        icon: <Truck size={18} />,
        active: status === 'відправлено',
      },
      {
        id: 'замовлення виконано',
        label: 'Виконано',
        count: orderStats?.['замовлення виконано'] || 0,
        color: 'border-emerald-500 shadow-emerald-50 text-emerald-600',
        bg: 'bg-emerald-50/50',
        icon: <CheckCircle2 size={18} />,
        active: status === 'замовлення виконано',
      },
      {
        id: 'замовлення скасовано',
        label: 'Скасовано',
        count: orderStats?.['замовлення скасовано'] || 0,
        color: 'border-rose-500 shadow-rose-50 text-rose-600',
        bg: 'bg-rose-50/50',
        icon: <XCircle size={18} />,
        active: status === 'замовлення скасовано',
      },
    ];
  }, [orderStats, status]);

  return (
    <div className="w-full">
      {!isRetail && !currencyData?.USD && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          <div>
            <span className="font-bold">Увага:</span> Не вдалося отримати актуальний курс від
            банківських API. Використовується резервний курс ({currentLiveUsdRate} ₴).
          </div>
          <Button
            type="button"
            className="h-7 shrink-0 px-3 text-xs text-white"
            onClick={() => refetchCurrency()}
          >
            Спробувати оновити курс
          </Button>
        </div>
      )}

      {/* Interactive Status Cards Row */}
      <div className="mb-5 grid grid-cols-2 gap-3 select-none sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
        {statsList.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => handleFilterClick(st.id as StatusType)}
            className={clsx(
              'flex cursor-pointer flex-col justify-between rounded-xl border p-4 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 active:scale-98',
              st.active
                ? [st.color, st.bg, 'border-2 shadow-sm ring-1 ring-neutral-100']
                : 'border-neutral-200 bg-white hover:shadow-sm',
            )}
          >
            <div className="flex w-full items-center justify-between gap-1.5 text-neutral-400">
              <span className="truncate text-[10px] font-bold tracking-wider uppercase">
                {st.label}
              </span>
              <span className={clsx(st.active ? st.color : 'text-neutral-400')}>{st.icon}</span>
            </div>
            <span
              className={clsx(
                'mt-2 text-xl font-extrabold tabular-nums',
                st.active ? 'text-neutral-900' : 'text-neutral-800',
              )}
            >
              {st.count}
            </span>
          </button>
        ))}
      </div>

      {hasActiveFilters && (
        <div className="mb-4 flex items-center justify-end">
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-600 transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900"
          >
            <RotateCcw size={13} />
            Скинути фільтри
          </button>
        </div>
      )}

      <CrmDataTable
        columns={columns}
        data={data}
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        errorMessage="Не вдалося завантажити замовлення. Спробуйте ще раз."
        onRetry={() => refetch()}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        emptyTitle={
          hasActiveFilters ? 'Замовлень за вибраними фільтрами не знайдено' : 'Замовлень ще немає'
        }
        scrollTrigger={page}
      />

      <div className="mt-5 w-full">
        <Pagination
          totalPages={totalPages}
          totalItems={totalItems}
          currentLimit={limit}
          showLimitSelector
        />
      </div>

      {openStatusDropdown &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={(e) => {
                e.stopPropagation();
                setOpenStatusDropdown(null);
              }}
            />
            <div
              role="menu"
              style={{ top: openStatusDropdown.top, left: openStatusDropdown.left }}
              className={clsx(
                'animate-fade-in fixed z-50 w-56 rounded-xl border border-neutral-200/80 bg-white p-1 shadow-lg',
                openStatusDropdown.openUpward && '-translate-y-full',
              )}
            >
              {Object.values(OrderStatusEnum).map((st) => (
                <button
                  key={st}
                  type="button"
                  role="menuitem"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleStatusChange(openStatusDropdown.order, st);
                  }}
                  className={clsx(
                    'block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-xs font-semibold text-neutral-700 transition-colors duration-150 hover:bg-neutral-50 hover:text-black',
                    openStatusDropdown.order.status === st && 'bg-blue-50 text-blue-600',
                  )}
                >
                  {st}
                </button>
              ))}
            </div>
          </>,
          document.body,
        )}

      <AdminOrderModal
        closeModal={closeModal}
        isOpen={isOpen}
        order={selectedOrder}
        isRetail={isRetail}
      />

      <ConfirmModal
        isOpen={statusConfirm.isOpen}
        onClose={() => setStatusConfirm({ isOpen: false, order: null, newStatus: null })}
        onConfirm={executeStatusChange}
        title="Зміна статусу замовлення"
        message={`Ви впевнені, що хочете змінити статус замовлення №${statusConfirm.order?.orderCode} на "${statusConfirm.newStatus}"?`}
        confirmText="Змінити статус"
        cancelText="Скасувати"
        type={statusConfirm.newStatus === 'замовлення скасовано' ? 'danger' : 'warning'}
      />
    </div>
  );
};

export default OrderTable;
