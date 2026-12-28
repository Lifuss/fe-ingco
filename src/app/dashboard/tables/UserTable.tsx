'use no memo';
'use client';

import { useCallback, useMemo, useState } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import clsx from 'clsx';
import { Pencil, RotateCcw } from 'lucide-react';
import Pagination, { parsePaginationLimit } from '@/app/ui/Pagination';
import CrmDataTable from '@/app/ui/dashboard/CrmDataTable';
import StatusBadge from '@/app/ui/dashboard/StatusBadge';
import AdminUserModal from '@/app/ui/modals/AdminUserModal';
import { useGetUsersQuery } from '@/lib/appState/api/dashboardApi';
import { User } from '@/lib/types';

type UserTableRow = {
  id: number;
  emailCol: string;
  loginCol: string;
  fullNameCol: string;
  phoneCol: string;
  roleCol: string;
  activeDateCol: string;
  verificationStatusCol: boolean;
  isB2bCol: boolean;
};

const UserTable = () => {
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const activeTab = searchParams?.get('tab') || 'all';
  const activeVerified = searchParams?.get('verified') || 'all';
  const query = searchParams?.get('query') || '';

  const rawPage = searchParams?.get('page');
  let page = rawPage ? parseInt(rawPage, 10) : 1;
  page = !page || page < 1 ? 1 : page;

  const limit = parsePaginationLimit(searchParams?.get('limit') ?? null, 20);

  const { role, isB2B, isUserVerified, isDeleted } = useMemo(() => {
    let role: 'user' | 'admin' | 'all' = 'all';
    let isB2B: boolean | undefined = undefined;
    let isUserVerified: boolean | undefined = undefined;
    let isDeleted: 'true' | 'false' | 'only' = 'false';

    if (activeTab === 'b2b') {
      role = 'user';
      isB2B = true;
    } else if (activeTab === 'b2c') {
      role = 'user';
      isB2B = false;
    } else if (activeTab === 'admins') {
      role = 'admin';
    } else if (activeTab === 'deleted') {
      isDeleted = 'only';
    }

    const effectiveVerified =
      activeTab === 'admins' || activeTab === 'deleted' ? 'all' : activeVerified;

    if (effectiveVerified === 'verified') {
      isUserVerified = true;
    } else if (effectiveVerified === 'unverified') {
      isUserVerified = false;
    }

    return { role, isB2B, isUserVerified, isDeleted };
  }, [activeTab, activeVerified]);

  const {
    data: usersData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetUsersQuery({
    q: query,
    role,
    isB2B,
    isUserVerified,
    page,
    isDeleted,
    limit,
  });

  const users = useMemo(() => usersData?.users || [], [usersData]);
  const totalPages = usersData?.totalPages || 0;
  const totalItems = usersData?.total;

  const hasActiveFilters = Boolean(query || activeTab !== 'all' || activeVerified !== 'all');

  const handleResetFilters = useCallback(() => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    params.delete('query');
    params.delete('tab');
    params.delete('verified');
    params.delete('page');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }, [pathname, router, searchParams]);

  const openModalById = useCallback(
    (userId: number) => {
      const user = users.find((u) => u.id === userId) ?? null;
      setSelectedUser(user);
      setIsOpen(true);
    },
    [users],
  );

  const closeModal = () => setIsOpen(false);

  const handleRowClick = (targetRow: UserTableRow) => {
    openModalById(targetRow.id);
  };

  const data = useMemo<UserTableRow[]>(
    () =>
      users.map((user) => {
        const fullName = [user.lastName, user.firstName, user.surName]
          .map((part) => part?.trim())
          .filter(Boolean)
          .join(' ');
        return {
          id: user.id,
          emailCol: user.email,
          loginCol: user.login,
          fullNameCol: fullName || '—',
          phoneCol: user.phone?.trim() || '',
          roleCol: (user.role || 'user').toLowerCase(),
          activeDateCol: new Date(user.updatedAt).toLocaleDateString('uk-UA'),
          verificationStatusCol: user.isVerified,
          isB2bCol: user.isB2B,
        };
      }),
    [users],
  );

  const columns = useMemo<ColumnDef<UserTableRow>[]>(
    () => [
      {
        header: 'ПІБ',
        accessorKey: 'fullNameCol',
        meta: { align: 'left', widthClass: 'min-w-[180px] max-w-[240px]', truncate: true },
        cell: ({ row }) => (
          <span
            className={clsx(
              'font-semibold',
              row.original.fullNameCol === '—' ? 'text-neutral-400' : 'text-neutral-900',
            )}
            title={row.original.fullNameCol}
          >
            {row.original.fullNameCol}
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
        meta: { align: 'left', widthClass: 'min-w-[180px] max-w-[230px]', truncate: true },
        cell: ({ row }) => (
          <span className="font-medium text-neutral-700" title={row.original.emailCol}>
            {row.original.emailCol}
          </span>
        ),
      },
      {
        header: 'Логін',
        accessorKey: 'loginCol',
        meta: { align: 'left', widthClass: 'w-[140px]', truncate: true },
        cell: ({ row }) => (
          <span className="font-semibold text-neutral-700">{row.original.loginCol}</span>
        ),
      },
      {
        header: 'Роль',
        accessorKey: 'roleCol',
        meta: { align: 'center', widthClass: 'w-[110px]' },
        cell: ({ row }) =>
          row.original.roleCol === 'admin' ? (
            <StatusBadge variant="purple">Адмін</StatusBadge>
          ) : (
            <StatusBadge variant="neutral">Клієнт</StatusBadge>
          ),
      },
      {
        header: 'Тип клієнта',
        accessorKey: 'isB2bCol',
        meta: { align: 'left', widthClass: 'w-[140px]' },
        cell: ({ row }) => (
          <StatusBadge variant={row.original.isB2bCol ? 'info' : 'amber'}>
            {row.original.isB2bCol ? 'B2B (Гурт)' : 'B2C (Роздріб)'}
          </StatusBadge>
        ),
      },
      {
        header: 'Верифікація',
        accessorKey: 'verificationStatusCol',
        meta: { align: 'left', widthClass: 'w-[150px]' },
        cell: ({ row }) => (
          <StatusBadge variant={row.original.verificationStatusCol ? 'success' : 'danger'}>
            {row.original.verificationStatusCol ? 'Верифікований' : 'Неверифікований'}
          </StatusBadge>
        ),
      },
      {
        header: 'Активність',
        accessorKey: 'activeDateCol',
        meta: { align: 'left', widthClass: 'w-[120px] whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="font-semibold text-neutral-500 tabular-nums">
            {row.original.activeDateCol}
          </span>
        ),
      },
      {
        header: 'Дії',
        id: 'actions',
        meta: { align: 'center', widthClass: 'w-[76px]' },
        cell: ({ row }) => (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openModalById(row.original.id);
              }}
              title="Редагувати користувача"
              aria-label={`Редагувати користувача ${row.original.loginCol}`}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-transparent text-neutral-400 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
            >
              <Pencil size={16} />
            </button>
          </div>
        ),
      },
    ],
    [openModalById],
  );

  const handleTabChange = (tabId: string) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    if (tabId === 'all') {
      params.delete('tab');
    } else {
      params.set('tab', tabId);
    }
    params.set('page', '1');
    if (tabId === 'admins' || tabId === 'deleted') {
      params.delete('verified');
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleVerifiedChange = (val: string) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    if (val === 'all') {
      params.delete('verified');
    } else {
      params.set('verified', val);
    }
    params.set('page', '1');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const tabs = [
    { id: 'all', label: 'Всі' },
    { id: 'b2b', label: 'B2B Гурт' },
    { id: 'b2c', label: 'B2C Роздріб' },
    { id: 'admins', label: 'Адміністратори' },
    { id: 'deleted', label: 'Видалені' },
  ];

  return (
    <div className="w-full">
      {/* Navigation Tabs */}
      <div className="mb-4 flex flex-wrap gap-1 border-b border-neutral-200 text-sm font-semibold select-none">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => handleTabChange(t.id)}
            className={clsx(
              '-mb-px cursor-pointer border-b-2 px-4 py-2.5 transition-all duration-150',
              activeTab === t.id
                ? 'border-blue-600 font-bold text-blue-600'
                : 'border-transparent text-neutral-500 hover:border-neutral-300 hover:text-neutral-700',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Verification Filter & Reset Row */}
      {(activeTab !== 'admins' && activeTab !== 'deleted') || hasActiveFilters ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {activeTab !== 'admins' && activeTab !== 'deleted' ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold tracking-wider text-neutral-400 uppercase">
                Верифікація:
              </span>
              <select
                value={activeVerified}
                onChange={(e) => handleVerifiedChange(e.target.value)}
                aria-label="Фільтр верифікації"
                className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 shadow-xs transition-colors hover:border-neutral-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
              >
                <option value="all">Всі користувачі</option>
                <option value="verified">Тільки верифіковані</option>
                <option value="unverified">Неверифіковані</option>
              </select>
            </div>
          ) : (
            <div />
          )}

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
      ) : null}

      <CrmDataTable
        columns={columns}
        data={data}
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        errorMessage="Не вдалося завантажити список користувачів. Спробуйте ще раз."
        onRetry={() => refetch()}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        emptyTitle={
          hasActiveFilters ? 'Користувачів за фільтрами не знайдено' : 'Користувачів ще немає'
        }
        onRowClick={handleRowClick}
        getRowId={(row) => String(row.id)}
        scrollTrigger={page}
      />

      <AdminUserModal isOpen={isOpen} closeModal={closeModal} user={selectedUser} />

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

export default UserTable;
