'use no memo';
'use client';

import { useCallback, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import clsx from 'clsx';
import { RotateCcw } from 'lucide-react';
import Pagination, { parsePaginationLimit } from '@/app/ui/Pagination';
import CrmDataTable from '@/app/ui/dashboard/CrmDataTable';
import StatusBadge from '@/app/ui/dashboard/StatusBadge';
import SupportTicketModal from '@/app/ui/modals/SupportTicketModal';
import { useGetSupportTicketsQuery } from '@/lib/appState/api/dashboardApi';
import { SupportTicket } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';

type SupportTableRow = {
  ticketId: number;
  numberCol: number;
  nameCol: string;
  phoneCol: string;
  emailCol: string;
  messageCol: string;
  isAnswered: boolean;
  dateCol: string;
};

const SupportTable = () => {
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const isAnswered = searchParams?.get('archived') === '1';
  const rawPage = searchParams?.get('page');
  let page = rawPage ? parseInt(rawPage, 10) : 1;
  page = !page || page < 1 ? 1 : page;

  const limit = parsePaginationLimit(searchParams?.get('limit') ?? null, 20);
  const query = searchParams?.get('query') || '';

  const {
    data: ticketsData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetSupportTicketsQuery({
    q: query,
    isAnswered,
    page,
    limit,
  });

  const supportTickets = useMemo(() => ticketsData?.tickets || [], [ticketsData]);
  const totalPages = ticketsData?.totalPages || 0;
  const totalItems = ticketsData?.total;

  const hasActiveFilters = Boolean(query || isAnswered);

  const handleResetFilters = useCallback(() => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    params.delete('query');
    params.delete('archived');
    params.delete('page');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }, [pathname, router, searchParams]);

  const data = useMemo<SupportTableRow[]>(
    () =>
      supportTickets.map((ticket) => ({
        ticketId: ticket.id,
        numberCol: ticket.ticketNumber,
        nameCol: ticket.name?.trim() || '—',
        phoneCol: ticket.phone?.trim() || '',
        emailCol: ticket.email?.trim() || '—',
        messageCol: ticket.message?.trim() || '—',
        isAnswered: ticket.isAnswered,
        dateCol: formatDateTime(ticket.createdAt || ticket.updatedAt),
      })),
    [supportTickets],
  );

  const columns = useMemo<ColumnDef<SupportTableRow>[]>(
    () => [
      {
        header: 'Номер',
        accessorKey: 'numberCol',
        meta: { align: 'left', widthClass: 'w-[100px] whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="font-bold text-neutral-900 tabular-nums">
            № {row.original.numberCol}
          </span>
        ),
      },
      {
        header: "Ім'я",
        accessorKey: 'nameCol',
        meta: { align: 'left', widthClass: 'min-w-[140px] max-w-[200px]', truncate: true },
        cell: ({ row }) => (
          <span className="font-semibold text-neutral-800" title={row.original.nameCol}>
            {row.original.nameCol}
          </span>
        ),
      },
      {
        header: 'Телефон',
        accessorKey: 'phoneCol',
        meta: { align: 'left', widthClass: 'w-[150px] whitespace-nowrap' },
        cell: ({ row }) => {
          const phone = row.original.phoneCol;
          if (!phone) {
            return <span className="text-neutral-400">—</span>;
          }
          const href = `tel:${phone.replace(/[^\d+]/g, '')}`;
          return (
            <a
              href={href}
              onClick={(e) => e.stopPropagation()}
              className="font-medium text-blue-600 tabular-nums transition-colors hover:text-blue-700 hover:underline"
            >
              {phone}
            </a>
          );
        },
      },
      {
        header: 'E-mail',
        accessorKey: 'emailCol',
        meta: { align: 'left', widthClass: 'min-w-[170px] max-w-[220px]', truncate: true },
        cell: ({ row }) => (
          <span className="font-medium text-neutral-700" title={row.original.emailCol}>
            {row.original.emailCol}
          </span>
        ),
      },
      {
        header: 'Повідомлення',
        accessorKey: 'messageCol',
        meta: { align: 'left', widthClass: 'min-w-[220px] max-w-[340px]' },
        cell: ({ row }) => (
          <p className="line-clamp-2 text-xs leading-relaxed text-neutral-600">
            {row.original.messageCol}
          </p>
        ),
      },
      {
        header: 'Статус',
        accessorKey: 'isAnswered',
        meta: { align: 'center', widthClass: 'w-[140px]' },
        cell: ({ row }) => (
          <StatusBadge variant={row.original.isAnswered ? 'success' : 'warning'}>
            {row.original.isAnswered ? 'Опрацьовано' : 'Очікує'}
          </StatusBadge>
        ),
      },
      {
        header: 'Дата',
        accessorKey: 'dateCol',
        meta: { align: 'right', widthClass: 'w-[150px] whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="text-xs font-semibold text-neutral-500 tabular-nums">
            {row.original.dateCol}
          </span>
        ),
      },
    ],
    [],
  );

  const openModal = (ticketId: number) => {
    const ticket = supportTickets.find((item) => item.id === ticketId) ?? null;
    setSelectedTicket(ticket);
    setIsOpen(true);
  };

  const closeModal = () => setIsOpen(false);

  const handleRowClick = (targetRow: SupportTableRow) => {
    openModal(targetRow.ticketId);
  };

  const handleTabChange = (archived: boolean) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    if (archived) {
      params.set('archived', '1');
    } else {
      params.delete('archived');
    }
    params.set('page', '1');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <div className="w-full">
      {/* URL-bound Status Tabs */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200">
        <div className="flex flex-wrap gap-1 text-sm font-semibold select-none">
          <button
            type="button"
            onClick={() => handleTabChange(false)}
            className={clsx(
              '-mb-px cursor-pointer border-b-2 px-4 py-2.5 transition-all duration-150',
              !isAnswered
                ? 'border-blue-600 font-bold text-blue-600'
                : 'border-transparent text-neutral-500 hover:border-neutral-300 hover:text-neutral-700',
            )}
          >
            Активні
          </button>
          <button
            type="button"
            onClick={() => handleTabChange(true)}
            className={clsx(
              '-mb-px cursor-pointer border-b-2 px-4 py-2.5 transition-all duration-150',
              isAnswered
                ? 'border-blue-600 font-bold text-blue-600'
                : 'border-transparent text-neutral-500 hover:border-neutral-300 hover:text-neutral-700',
            )}
          >
            Архівовані
          </button>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={handleResetFilters}
            className="mb-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-600 transition-colors hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900"
          >
            <RotateCcw size={13} />
            Скинути фільтри
          </button>
        )}
      </div>

      <CrmDataTable
        columns={columns}
        data={data}
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        errorMessage="Не вдалося завантажити звернення. Спробуйте ще раз."
        onRetry={() => refetch()}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        emptyTitle={
          hasActiveFilters
            ? 'Звернень за вибраними фільтрами не знайдено'
            : 'Активних звернень ще немає'
        }
        onRowClick={handleRowClick}
        getRowId={(row) => String(row.ticketId)}
        scrollTrigger={page}
      />

      <SupportTicketModal isOpen={isOpen} closeModal={closeModal} ticket={selectedTicket} />

      <div className="mt-5 w-full">
        <Pagination
          totalPages={totalPages}
          totalItems={totalItems}
          currentLimit={limit}
          showLimitSelector
        />
      </div>
    </div>
  );
};

export default SupportTable;
