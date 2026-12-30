'use no memo';
'use client';

import { useCallback, useMemo, useState } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import { DropdownMenu } from 'radix-ui';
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
  Phone,
  Mail,
  Calendar,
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

type OrderTypeFilter = 'all' | 'retail' | 'b2b';
type PaymentStatusFilter = '' | 'PAID' | 'UNPAID';

type OrderTableRow = {
  order: Order;
  numberCol: string;
  dateCol: string;
  timeCol: string;
  declarationCol: string;
  paymentCol: string;
  statusCol: string;
  commentCol: string;
  totalPrice: number;
  rowIsRetail: boolean;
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

const ORDER_TYPE_TABS: { id: OrderTypeFilter; label: string }[] = [
  { id: 'all', label: 'Усі' },
  { id: 'retail', label: 'Роздріб (B2C)' },
  { id: 'b2b', label: 'Гурт (B2B)' },
];

const PAYMENT_METHOD_LABELS: Record<NonNullable<Order['paymentMethod']>, string> = {
  CARD: 'Картка',
  ENTERPRISE: 'Безготівка',
  CASH: 'Готівка',
};

const defaultOrderStats = {
  'очікує підтвердження': 0,
  'очікує оплати': 0,
  комплектується: 0,
  відправлено: 0,
  'замовлення виконано': 0,
  'замовлення скасовано': 0,
};

const OrderTable = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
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
  const query = searchParams?.get('query') || searchParams?.get('q') || '';
  const status = (searchParams?.get('status') as StatusType) || 'всі';

  const rawType = searchParams?.get('type');
  const orderType: OrderTypeFilter = rawType === 'retail' || rawType === 'b2b' ? rawType : 'all';

  const rawPaymentStatus = searchParams?.get('paymentStatus');
  const paymentStatus: PaymentStatusFilter =
    rawPaymentStatus === 'PAID' || rawPaymentStatus === 'UNPAID' ? rawPaymentStatus : '';

  const dateFrom = searchParams?.get('dateFrom') || '';
  const dateTo = searchParams?.get('dateTo') || '';
  const openOrderParam = searchParams?.get('openOrder') || '';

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
    type: orderType,
    status,
    ...(paymentStatus ? { paymentStatus } : {}),
    ...(dateFrom ? { dateFrom } : {}),
    ...(dateTo ? { dateTo } : {}),
  });
  const [updateOrder] = useUpdateDashboardOrderMutation();

  const orders = useMemo(() => ordersData?.orders || [], [ordersData]);
  const totalPages = ordersData?.totalPages || 0;
  const totalItems = ordersData?.total;
  const orderStats = ordersData?.stats || defaultOrderStats;

  const hasActiveFilters = Boolean(
    query || (status && status !== 'всі') || paymentStatus || dateFrom || dateTo,
  );

  const updateUrlParams = useCallback(
    (mutate: (params: URLSearchParams) => void, replace = false) => {
      const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
      mutate(params);
      const qs = params.toString();
      const target = qs ? `${pathname}?${qs}` : pathname;
      if (replace) {
        router.replace(target);
      } else {
        router.push(target);
      }
    },
    [pathname, router, searchParams],
  );

  const handleResetFilters = useCallback(() => {
    updateUrlParams((params) => {
      params.delete('query');
      params.delete('q');
      params.delete('status');
      params.delete('paymentStatus');
      params.delete('dateFrom');
      params.delete('dateTo');
      params.delete('page');
    });
  }, [updateUrlParams]);

  const fallbackUsdRate = useAppSelector(selectUSDRate);
  const { data: currencyData, refetch: refetchCurrency } = useGetCurrencyRatesQuery();
  const currentLiveUsdRate = currencyData?.USD || fallbackUsdRate;

  const urlMatchedOrder = useMemo(
    () => (openOrderParam ? (orders.find((o) => String(o.id) === openOrderParam) ?? null) : null),
    [openOrderParam, orders],
  );

  const activeModalOrder = selectedOrder ?? urlMatchedOrder;
  const isModalOpen = isOpen || Boolean(urlMatchedOrder);

  const openModal = useCallback((order: Order) => {
    setSelectedOrder(order);
    setIsOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsOpen(false);
    setSelectedOrder(null);
    if (searchParams?.has('openOrder')) {
      updateUrlParams((params) => {
        params.delete('openOrder');
      }, true);
    }
  }, [searchParams, updateUrlParams]);

  const handleStatusChange = useCallback((order: Order, newStatus: OrderStatusEnum) => {
    if (order.status === newStatus) return;
    setStatusConfirm({
      isOpen: true,
      order,
      newStatus,
    });
  }, []);

  const executeStatusChange = useCallback(() => {
    if (!statusConfirm.order || !statusConfirm.newStatus) return;
    const { order, newStatus } = statusConfirm;
    const rowIsRetail = typeof order.isB2b === 'boolean' ? !order.isB2b : orderType === 'retail';

    updateOrder({
      orderId: order.id,
      data: { status: newStatus },
      isRetail: rowIsRetail,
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
  }, [statusConfirm, updateOrder, orderType]);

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

  const handleTypeChange = (nextType: OrderTypeFilter) => {
    updateUrlParams((params) => {
      if (nextType === 'all') {
        params.delete('type');
      } else {
        params.set('type', nextType);
      }
      params.set('page', '1');
    });
  };

  const handleFilterClick = (statusValue: StatusType) => {
    updateUrlParams((params) => {
      if (statusValue === 'всі') {
        params.delete('status');
      } else {
        params.set('status', statusValue);
      }
      params.set('page', '1');
    });
  };

  const handlePaymentStatusChange = (nextVal: PaymentStatusFilter) => {
    updateUrlParams((params) => {
      if (!nextVal) {
        params.delete('paymentStatus');
      } else {
        params.set('paymentStatus', nextVal);
      }
      params.set('page', '1');
    });
  };

  const handleDateChange = (key: 'dateFrom' | 'dateTo', value: string) => {
    updateUrlParams((params) => {
      if (!value) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
      params.set('page', '1');
    });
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
      const rowIsRetail = typeof order.isB2b === 'boolean' ? !order.isB2b : orderType === 'retail';
      const orderRate =
        order.usdRate && Number(order.usdRate) > 1 ? Number(order.usdRate) : currentLiveUsdRate;

      let calculatedTotal = Number(order.totalPrice) || 0;
      if (!rowIsRetail) {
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
          calculatedTotal = Math.ceil(Number(order.totalPrice) * orderRate);
        }
      }

      const createdDate = new Date(order.createdAt);

      return {
        order,
        numberCol: order.orderCode,
        dateCol: createdDate.toLocaleDateString('uk-UA'),
        timeCol: createdDate.toLocaleTimeString('uk-UA', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        declarationCol: order.declarationNumber || '',
        paymentCol: order.paymentStatus || (order.isPaid ? 'PAID' : 'UNPAID'),
        statusCol: order.status,
        commentCol: order.comment || '',
        totalPrice: calculatedTotal,
        rowIsRetail,
      };
    });
  }, [orders, currentLiveUsdRate, orderType]);

  const columns = useMemo<ColumnDef<OrderTableRow>[]>(
    () => [
      {
        header: 'Номер',
        accessorKey: 'numberCol',
        meta: { align: 'left', widthClass: 'w-[130px] whitespace-nowrap' },
        cell: ({ row }) => {
          const { order, rowIsRetail } = row.original;
          return (
            <div className="flex flex-col items-start gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openModal(order);
                }}
                title="Детальніше"
                className="cursor-pointer font-bold text-neutral-900 tabular-nums transition-colors hover:text-blue-600 hover:underline focus-visible:text-blue-600 focus-visible:underline focus-visible:outline-none"
              >
                № {row.original.numberCol}
              </button>
              {orderType === 'all' && (
                <StatusBadge variant={rowIsRetail ? 'amber' : 'indigo'} size="sm">
                  {rowIsRetail ? 'Роздріб' : 'Гурт'}
                </StatusBadge>
              )}
            </div>
          );
        },
      },
      {
        header: 'Дата',
        accessorKey: 'dateCol',
        meta: { align: 'left', widthClass: 'w-[115px] whitespace-nowrap' },
        cell: ({ row }) => (
          <div className="flex flex-col tabular-nums">
            <span className="font-semibold text-neutral-700">{row.original.dateCol}</span>
            <span className="text-[11px] font-medium text-neutral-400">{row.original.timeCol}</span>
          </div>
        ),
      },
      {
        header: 'Клієнт',
        accessorKey: 'order',
        meta: { align: 'left', widthClass: 'min-w-[210px]' },
        cell: ({ row }) => {
          const { order, rowIsRetail } = row.original;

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
                subDetails = rowIsRetail ? 'Клієнт' : 'B2B Клієнт';
              }
            } else if ('firstName' in order.user) {
              const u = order.user;
              name =
                `${u.firstName || ''} ${u.lastName || ''}`.trim() ||
                (rowIsRetail ? 'Користувач' : 'Користувач B2B');
              phone = u.phone || '';
              email = u.email || '';
              subDetails = rowIsRetail ? 'Роздріб · Акаунт' : 'B2B Клієнт';
            } else {
              name = order.user.login || (rowIsRetail ? 'Користувач' : 'Користувач B2B');
              subDetails = rowIsRetail ? 'Роздріб · Акаунт' : 'B2B Клієнт';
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
              {(phone || email) && (
                <div className="mt-0.5 flex flex-col gap-0.5 text-[11px] font-medium text-neutral-500">
                  {phone && (
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Phone size={11} className="shrink-0 text-neutral-400" aria-hidden />
                      <span>{phone}</span>
                    </span>
                  )}
                  {email && (
                    <span className="inline-flex items-center gap-1 truncate">
                      <Mail size={11} className="shrink-0 text-neutral-400" aria-hidden />
                      <span className="truncate">{email}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        },
      },
      {
        header: 'ТТН',
        accessorKey: 'declarationCol',
        meta: { align: 'left', widthClass: 'w-[145px] whitespace-nowrap' },
        cell: ({ row }) =>
          row.original.declarationCol ? (
            <span className="font-mono text-xs font-semibold text-neutral-700 tabular-nums">
              {row.original.declarationCol}
            </span>
          ) : (
            <span className="text-xs text-neutral-400">—</span>
          ),
      },
      {
        header: 'Оплата',
        accessorKey: 'paymentCol',
        meta: { align: 'left', widthClass: 'w-[130px] whitespace-nowrap' },
        cell: ({ row }) => {
          const { order, paymentCol } = row.original;
          const isPaid = paymentCol === 'PAID';
          const methodLabel = order.paymentMethod
            ? PAYMENT_METHOD_LABELS[order.paymentMethod]
            : null;

          return (
            <div className="flex flex-col items-start gap-0.5">
              <StatusBadge variant={isPaid ? 'success' : 'neutral'} size="sm">
                {isPaid ? 'Оплачено' : 'Не оплачено'}
              </StatusBadge>
              {methodLabel && (
                <span className="text-[11px] font-medium text-neutral-500">{methodLabel}</span>
              )}
            </div>
          );
        },
      },
      {
        header: 'Статус',
        accessorKey: 'statusCol',
        meta: { align: 'left', widthClass: 'w-[200px]' },
        cell: ({ row }) => {
          const { order } = row.original;

          return (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  onClick={(e) => e.stopPropagation()}
                  className={clsx(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 transition-all ring-inset hover:brightness-95 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none',
                    getStatusStyle(order.status),
                  )}
                >
                  <span>{order.status}</span>
                  <ChevronDown size={11} className="stroke-[3]" />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  sideOffset={6}
                  collisionPadding={12}
                  align="start"
                  onClick={(e) => e.stopPropagation()}
                  className="z-50 w-56 rounded-xl border border-neutral-200/90 bg-white p-1 shadow-xl focus:outline-none"
                >
                  {Object.values(OrderStatusEnum).map((st) => (
                    <DropdownMenu.Item
                      key={st}
                      onSelect={() => handleStatusChange(order, st)}
                      className={clsx(
                        'block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-xs font-semibold text-neutral-700 transition-colors outline-none select-none data-[highlighted]:bg-neutral-100 data-[highlighted]:text-neutral-950',
                        order.status === st && 'bg-blue-50 text-blue-600',
                      )}
                    >
                      {st}
                    </DropdownMenu.Item>
                  ))}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          );
        },
      },
      {
        header: 'Коментар',
        accessorKey: 'commentCol',
        meta: { align: 'left', widthClass: 'max-w-[200px]' },
        cell: ({ row }) => {
          const comment = row.original.commentCol.trim();
          if (!comment) {
            return <span className="text-xs text-neutral-400">—</span>;
          }
          return (
            <span
              title={comment}
              className="block max-w-[180px] truncate text-xs font-medium text-neutral-700"
            >
              {comment}
            </span>
          );
        },
      },
      {
        header: 'Сума зам. грн',
        accessorKey: 'totalPrice',
        meta: { align: 'right', widthClass: 'w-[145px] whitespace-nowrap' },
        cell: ({ row }) => {
          const { order, rowIsRetail, totalPrice } = row.original;
          const orderRate =
            order.usdRate && Number(order.usdRate) > 1 ? Number(order.usdRate) : null;

          return (
            <div className="flex flex-col items-end text-right tabular-nums">
              <span className="font-bold text-neutral-900">
                {totalPrice.toLocaleString('uk-UA')} ₴
              </span>
              {!rowIsRetail && (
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
        accessorKey: 'order.id',
        meta: { align: 'center', widthClass: 'w-[96px]' },
        cell: ({ row }) => {
          const { order } = row.original;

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
                  openModal(order);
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
    [orderType, openModal, handleStatusChange],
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
        icon: <Layers size={16} />,
        active: status === 'всі',
      },
      {
        id: 'очікує підтвердження',
        label: 'Очікує підтвердження',
        count: orderStats?.['очікує підтвердження'] || 0,
        color: 'border-amber-500 shadow-amber-50 text-amber-600',
        bg: 'bg-amber-50/50',
        icon: <Clock size={16} />,
        active: status === 'очікує підтвердження',
      },
      {
        id: 'очікує оплати',
        label: 'Очікує оплати',
        count: orderStats?.['очікує оплати'] || 0,
        color: 'border-blue-500 shadow-blue-50 text-blue-600',
        bg: 'bg-blue-50/50',
        icon: <CreditCard size={16} />,
        active: status === 'очікує оплати',
      },
      {
        id: 'комплектується',
        label: 'Комплектується',
        count: orderStats?.['комплектується'] || 0,
        color: 'border-cyan-500 shadow-cyan-50 text-cyan-600',
        bg: 'bg-cyan-50/50',
        icon: <PackageOpen size={16} />,
        active: status === 'комплектується',
      },
      {
        id: 'відправлено',
        label: 'Відправлено',
        count: orderStats?.['відправлено'] || 0,
        color: 'border-indigo-500 shadow-indigo-50 text-indigo-600',
        bg: 'bg-indigo-50/50',
        icon: <Truck size={16} />,
        active: status === 'відправлено',
      },
      {
        id: 'замовлення виконано',
        label: 'Виконано',
        count: orderStats?.['замовлення виконано'] || 0,
        color: 'border-emerald-500 shadow-emerald-50 text-emerald-600',
        bg: 'bg-emerald-50/50',
        icon: <CheckCircle2 size={16} />,
        active: status === 'замовлення виконано',
      },
      {
        id: 'замовлення скасовано',
        label: 'Скасовано',
        count: orderStats?.['замовлення скасовано'] || 0,
        color: 'border-rose-500 shadow-rose-50 text-rose-600',
        bg: 'bg-rose-50/50',
        icon: <XCircle size={16} />,
        active: status === 'замовлення скасовано',
      },
    ];
  }, [orderStats, status]);

  return (
    <div className="w-full">
      {orderType !== 'retail' && !currencyData?.USD && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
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

      {/* Order Type Tabs + Additional Filters */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Тип замовлень"
          className="inline-flex w-fit rounded-xl border border-neutral-200 bg-neutral-100/80 p-1"
        >
          {ORDER_TYPE_TABS.map((tab) => {
            const isActive = orderType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTypeChange(tab.id)}
                className={clsx(
                  'cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all',
                  isActive
                    ? 'bg-white text-neutral-900 shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900',
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <label htmlFor="order-payment-filter" className="text-xs font-medium text-neutral-500">
              Оплата:
            </label>
            <select
              id="order-payment-filter"
              value={paymentStatus}
              onChange={(e) => handlePaymentStatusChange(e.target.value as PaymentStatusFilter)}
              className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 shadow-xs transition-colors focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
            >
              <option value="">Усі</option>
              <option value="PAID">Оплачено</option>
              <option value="UNPAID">Не оплачено</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-2.5 py-1 shadow-xs">
            <Calendar size={13} className="shrink-0 text-neutral-400" aria-hidden />
            <label htmlFor="order-date-from" className="sr-only">
              Дата від
            </label>
            <input
              id="order-date-from"
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => handleDateChange('dateFrom', e.target.value)}
              aria-label="Дата від"
              className="bg-transparent text-xs font-medium text-neutral-700 focus:outline-none"
            />
            <span className="text-xs text-neutral-400">—</span>
            <label htmlFor="order-date-to" className="sr-only">
              Дата до
            </label>
            <input
              id="order-date-to"
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => handleDateChange('dateTo', e.target.value)}
              aria-label="Дата до"
              className="bg-transparent text-xs font-medium text-neutral-700 focus:outline-none"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-600 transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900"
            >
              <RotateCcw size={13} />
              Скинути фільтри
            </button>
          )}
        </div>
      </div>

      {/* Interactive Status Cards Row */}
      <div className="mb-5 grid grid-cols-2 gap-2.5 select-none sm:grid-cols-4 2xl:grid-cols-7">
        {statsList.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => handleFilterClick(st.id as StatusType)}
            className={clsx(
              'flex min-w-0 cursor-pointer flex-col justify-between rounded-xl border p-3 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 active:scale-98',
              st.active
                ? [st.color, st.bg, 'border-2 shadow-sm ring-1 ring-neutral-100']
                : 'border-neutral-200 bg-white hover:shadow-sm',
            )}
          >
            <div className="flex w-full items-start justify-between gap-1.5 text-neutral-400">
              <span className="min-w-0 text-[11px] leading-tight font-bold tracking-normal text-neutral-500 uppercase">
                {st.label}
              </span>
              <span className={clsx('shrink-0', st.active ? st.color : 'text-neutral-400')}>
                {st.icon}
              </span>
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

      <AdminOrderModal
        closeModal={closeModal}
        isOpen={isModalOpen}
        order={activeModalOrder}
        isRetail={
          activeModalOrder
            ? typeof activeModalOrder.isB2b === 'boolean'
              ? !activeModalOrder.isB2b
              : orderType === 'retail'
            : orderType === 'retail'
        }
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
