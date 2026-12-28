'use no memo';
'use client';

import { useMemo, useState, useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import { Pencil, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import Pagination, { parsePaginationLimit } from '@/app/ui/Pagination';
import CrmDataTable from '@/app/ui/dashboard/CrmDataTable';
import StatusBadge from '@/app/ui/dashboard/StatusBadge';
import { AttributeModalEdit } from '@/app/ui/modals/AttributeModal';
import ConfirmModal from '@/app/ui/modals/ConfirmModal';
import AttributeUsageModal, { UsedProduct } from '@/app/ui/modals/AttributeUsageModal';
import {
  AttributeDeleteErrorData,
  useDeleteAttributeMutation,
  useGetAttributesQuery,
} from '@/lib/appState/api/attributesApi';
import { ProductAttribute } from '@/lib/types';

type AttributeTableRow = {
  id: number;
  codeCol: string;
  nameCol: string;
  unitCol: string;
  isMultipleCol: boolean;
  optionsCol: string[];
  editCol: number;
  deleteCol: number;
};

export type AttributeModeFilter = 'all' | 'multiple' | 'single';

const AttributesTable = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const query = searchParams?.get('query') || '';
  const rawMode = searchParams?.get('mode');
  const mode: AttributeModeFilter =
    rawMode === 'multiple' || rawMode === 'single' ? rawMode : 'all';

  const rawPage = searchParams?.get('page');
  let page = rawPage ? parseInt(rawPage, 10) : 1;
  page = !page || page < 1 ? 1 : page;
  const limit = parsePaginationLimit(searchParams?.get('limit') ?? null, 20);

  const { data: rawAttributes, isLoading, isFetching, isError, refetch } = useGetAttributesQuery();
  const [deleteAttribute] = useDeleteAttributeMutation();

  const attributes = useMemo(() => rawAttributes ?? [], [rawAttributes]);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [selectedAttribute, setSelectedAttribute] = useState<ProductAttribute | null>(null);
  const [deleteConfirmAttr, setDeleteConfirmAttr] = useState<{ id: number; name: string } | null>(
    null,
  );
  const [usageModalData, setUsageModalData] = useState<{
    attributeName: string;
    usageCount: number;
    products: UsedProduct[];
  } | null>(null);

  const handleResetFilters = useCallback(() => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    params.delete('query');
    params.delete('mode');
    params.delete('page');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }, [pathname, router, searchParams]);

  const executeDelete = useCallback(
    async (id: number, name: string) => {
      try {
        await deleteAttribute(id).unwrap();
        toast.success(`Характеристику "${name}" видалено`);
      } catch (err) {
        const errorObj = err as { data?: AttributeDeleteErrorData; message?: string };
        const data = errorObj?.data;
        if (data && Array.isArray(data.products) && data.products.length > 0) {
          setUsageModalData({
            attributeName: data.attributeName || name,
            usageCount: data.usageCount || data.products.length,
            products: data.products,
          });
        } else {
          const msg = data?.message || errorObj?.message || 'Помилка видалення характеристики';
          toast.error(typeof msg === 'string' ? msg : 'Помилка видалення характеристики');
        }
      }
    },
    [deleteAttribute],
  );

  const openEditModal = useCallback((attr: ProductAttribute) => {
    setSelectedAttribute(attr);
    setIsEditOpen(true);
  }, []);

  const hasActiveFilters = Boolean(query || mode !== 'all');

  const filteredAttributes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attributes.filter((attr) => {
      if (mode === 'multiple' && !attr.isMultiple) return false;
      if (mode === 'single' && attr.isMultiple) return false;
      if (q) {
        return attr.name.toLowerCase().includes(q) || attr.code.toLowerCase().includes(q);
      }
      return true;
    });
  }, [attributes, mode, query]);

  const totalItems = filteredAttributes.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  const safePage = totalPages > 0 ? Math.min(page, totalPages) : 1;

  const data = useMemo<AttributeTableRow[]>(() => {
    const start = (safePage - 1) * limit;
    return filteredAttributes.slice(start, start + limit).map((attr) => ({
      id: attr.id,
      codeCol: attr.code,
      nameCol: attr.name,
      unitCol: attr.unit || '—',
      isMultipleCol: Boolean(attr.isMultiple),
      optionsCol: attr.options || [],
      editCol: attr.id,
      deleteCol: attr.id,
    }));
  }, [filteredAttributes, limit, safePage]);

  const columns = useMemo<ColumnDef<AttributeTableRow>[]>(
    () => [
      {
        header: 'Код (slug)',
        accessorKey: 'codeCol',
        meta: { align: 'left', widthClass: 'w-[170px] whitespace-nowrap' },
        cell: ({ row }) => (
          <div className="w-fit rounded border border-neutral-200/80 bg-neutral-50 px-2 py-0.5 font-mono text-xs font-semibold text-neutral-600">
            {row.original.codeCol}
          </div>
        ),
      },
      {
        header: 'Назва характеристики',
        accessorKey: 'nameCol',
        meta: { align: 'left', widthClass: 'min-w-[200px]' },
        cell: ({ row }) => (
          <span className="font-semibold text-neutral-900">{row.original.nameCol}</span>
        ),
      },
      {
        header: 'Режим значень',
        accessorKey: 'isMultipleCol',
        meta: { align: 'center', widthClass: 'w-[150px]' },
        cell: ({ row }) =>
          row.original.isMultipleCol ? (
            <StatusBadge variant="purple">Мультиселект</StatusBadge>
          ) : (
            <StatusBadge variant="neutral">Одиночне</StatusBadge>
          ),
      },
      {
        header: 'Одиниці',
        accessorKey: 'unitCol',
        meta: { align: 'center', widthClass: 'w-[110px] whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="font-semibold text-neutral-500">{row.original.unitCol}</span>
        ),
      },
      {
        header: 'Варіанти значень',
        accessorKey: 'optionsCol',
        meta: { align: 'left', widthClass: 'min-w-[200px]' },
        cell: ({ row }) => {
          const opts = row.original.optionsCol;
          if (opts.length === 0)
            return (
              <span
                className="cursor-help text-xs font-medium text-neutral-400 italic hover:text-neutral-600"
                title="Значення цієї характеристики вписуються довільним текстом для кожного товару окремо (наприклад, для моделей чи штрихкодів)"
              >
                Довільний ввід
              </span>
            );
          return (
            <div className="flex max-w-[320px] flex-wrap gap-1">
              {opts.slice(0, 3).map((o) => (
                <StatusBadge key={o} variant="info">
                  {o}
                </StatusBadge>
              ))}
              {opts.length > 3 && (
                <span className="self-center px-1 text-[11px] font-semibold text-neutral-400 tabular-nums">
                  +{opts.length - 3}
                </span>
              )}
            </div>
          );
        },
      },
      {
        header: 'Редагувати',
        accessorKey: 'editCol',
        meta: { align: 'center', widthClass: 'w-[100px]' },
        cell: ({ row }) => {
          const rawAttr = attributes.find((a) => a.id === row.original.editCol);
          return (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => rawAttr && openEditModal(rawAttr)}
                title="Редагувати характеристику"
                aria-label={`Редагувати характеристику ${row.original.nameCol}`}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-transparent text-neutral-400 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
              >
                <Pencil size={16} />
              </button>
            </div>
          );
        },
      },
      {
        header: 'Видалити',
        accessorKey: 'deleteCol',
        meta: { align: 'center', widthClass: 'w-[100px]' },
        cell: ({ row }) => (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() =>
                setDeleteConfirmAttr({ id: row.original.deleteCol, name: row.original.nameCol })
              }
              title="Видалити характеристику"
              aria-label={`Видалити характеристику ${row.original.nameCol}`}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-transparent text-neutral-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ),
      },
    ],
    [attributes, openEditModal],
  );

  return (
    <div className="w-full">
      <CrmDataTable
        columns={columns}
        data={data}
        isLoading={isLoading && attributes.length === 0}
        isFetching={isFetching && attributes.length > 0}
        isError={isError}
        errorMessage="Не вдалося завантажити список характеристик. Спробуйте ще раз."
        onRetry={() => refetch()}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        emptyTitle={
          hasActiveFilters ? 'Характеристик за вашим запитом не знайдено' : 'Характеристик ще немає'
        }
        getRowId={(row) => String(row.id)}
        scrollTrigger={safePage}
      />

      <div className="mt-5 w-full">
        <Pagination
          totalPages={totalPages}
          totalItems={totalItems}
          currentLimit={limit}
          showLimitSelector
        />
      </div>

      <AttributeModalEdit
        isOpen={isEditOpen}
        closeModal={() => setIsEditOpen(false)}
        defaultValue={selectedAttribute}
      />

      <ConfirmModal
        isOpen={!!deleteConfirmAttr}
        onClose={() => setDeleteConfirmAttr(null)}
        onConfirm={() =>
          deleteConfirmAttr && executeDelete(deleteConfirmAttr.id, deleteConfirmAttr.name)
        }
        title="Видалення характеристики"
        message={`Ви дійсно хочете видалити характеристику "${deleteConfirmAttr?.name}"?`}
        confirmText="Видалити"
        cancelText="Скасувати"
        type="danger"
      />

      {usageModalData && (
        <AttributeUsageModal
          isOpen={!!usageModalData}
          onClose={() => setUsageModalData(null)}
          attributeName={usageModalData.attributeName}
          usageCount={usageModalData.usageCount}
          products={usageModalData.products}
        />
      )}
    </div>
  );
};

export default AttributesTable;
