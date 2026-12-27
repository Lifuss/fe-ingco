'use no memo';
'use client';

import Pagination from '@/app/ui/Pagination';
import Table from '@/app/ui/Table';
import SupportTicketModal from '@/app/ui/modals/SupportTicketModal';
import { useGetSupportTicketsQuery } from '@/lib/appState/api/dashboardApi';
import { SupportTicket } from '@/lib/types';
import clsx from 'clsx';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { type ColumnDef } from '@tanstack/react-table';

type SupportTableRow = {
  numberCol: number;
  emailCol: string;
  nameCol: string;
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

  const query = searchParams?.get('query') || '';

  const { data: ticketsData } = useGetSupportTicketsQuery({
    q: query,
    isAnswered,
    page,
    limit: 30,
  });

  const supportTickets = useMemo(() => ticketsData?.tickets || [], [ticketsData]);
  const totalPages = ticketsData?.totalPages || 0;

  const data = useMemo<SupportTableRow[]>(
    () =>
      supportTickets?.map((ticket) => ({
        numberCol: ticket.ticketNumber,
        emailCol: ticket.email,
        nameCol: ticket.name,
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
      },
      {
        header: 'E-mail',
        accessorKey: 'emailCol',
      },
      {
        header: "Ім'я",
        accessorKey: 'nameCol',
      },
      {
        header: 'Дата',
        accessorKey: 'activeDateCol',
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
    <div>
      <div className="flex gap-4">
        <label className={clsx('mb-2 flex w-fit cursor-pointer items-center gap-2 select-none')}>
          Архівовані
          <input
            type="checkbox"
            name="archived"
            checked={isAnswered}
            onChange={handleCheckboxChange}
            className="h-4 w-4 cursor-pointer rounded border-gray-300"
          />
        </label>
      </div>

      <Table
        columns={columns}
        data={data}
        headerColor="bg-blue-200"
        borderColor="border-gray-400"
        rowClickable={true}
        rowFunction={handleRowClick}
      />
      <SupportTicketModal isOpen={isOpen} closeModal={closeModal} ticket={selectedTicket} />
      <div className="mx-auto mt-5 w-fit">
        <Pagination totalPages={totalPages} />
      </div>
    </div>
  );
};

export default SupportTable;
