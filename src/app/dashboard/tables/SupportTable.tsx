'use no memo';
'use client';

import { useCallback, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import { RotateCcw } from 'lucide-react';
import Pagination, { parsePaginationLimit } from '@/app/ui/Pagination';
import CrmDataTable from '@/app/ui/dashboard/CrmDataTable';
import StatusBadge from '@/app/ui/dashboard/StatusBadge';
import SupportTicketModal from '@/app/ui/modals/SupportTicketModal';
import { useGetSupportTicketsQuery } from '@/lib/appState/api/dashboardApi';
import { SupportTicket } from '@/lib/types';

type SupportTableRow = {
  numberCol: number;
  emailCol: string;
  nameCol: string;
  isAnswered: boolean;
  activeDateCol: string;
  ticketId: number;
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
        numberCol: ticket.ticketNumber,
        emailCol: ticket.email,
        nameCol: ticket.name,
        isAnswered: ticket.isAnswered,
        activeDateCol: new Date(ticket.updatedAt).toLocaleDateString('uk-UA'),
        ticketId: ticket.id,
      })),
    [supportTickets],
  );

  const columns = useMemo<ColumnDef<SupportTableRow>[]>(
    () => [
      {
        header: 'Номер',
        accessorKey: 'numberCol',
        meta: { align: 'left', widthClass: 'w-[120px] whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="font-bold text-neutral-900 tabular-nums">
            № {row.original.numberCol}
          </span>
        ),
      },
      {
        header: 'E-mail',
        accessorKey: 'emailCol',
        meta: { align: 'left', widthClass: 'w-[28%]', truncate: true },
        cell: ({ row }) => (
          <span className="font-medium text-neutral-800">{row.original.emailCol}</span>
        ),
      },
      {
        header: "Ім'я",
        accessorKey: 'nameCol',
        meta: { align: 'left', widthClass: 'w-[30%]', truncate: true },
        cell: ({ row }) => (
          <span className="font-medium text-neutral-700">{row.original.nameCol}</span>
        ),
      },
      {
        header: 'Статус',
        accessorKey: 'isAnswered',
        meta: { align: 'center', widthClass: 'w-[140px]' },
        cell: ({ row }) => (
          <StatusBadge variant={row.original.isAnswered ? 'success' : 'warning'}>
            {row.original.isAnswered ? 'Опрацьовано' : 'Нове'}
          </StatusBadge>
        ),
      },
      {
        header: 'Дата',
        accessorKey: 'activeDateCol',
        meta: { align: 'right', widthClass: 'w-[140px] whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="font-semibold text-neutral-500 tabular-nums">
            {row.original.activeDateCol}
          </span>
        ),
      },
    ],
    [],
  );

  const openModal = (ticketId: number) => {
    const ticket = supportTickets.find((ticket) => ticket.id === ticketId) ?? null;
    setSelectedTicket(ticket);
    setIsOpen(true);
  };

  const closeModal = () => setIsOpen(false);

  const handleRowClick = (targetRow: SupportTableRow) => {
    openModal(targetRow.ticketId);
  };

  const handleCheckboxChange = () => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    if (isAnswered) {
      params.delete('archived');
    } else {
      params.set('archived', '1');
    }
    params.set('page', '1');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <div className="w-full">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 shadow-xs transition-colors select-none hover:border-neutral-300 hover:bg-neutral-50">
          <input
            type="checkbox"
            name="archived"
            checked={isAnswered}
            onChange={handleCheckboxChange}
            className="h-4 w-4 cursor-pointer rounded border-neutral-300 text-blue-600 focus:ring-blue-500"
          />
          Показати архівовані
        </label>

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
