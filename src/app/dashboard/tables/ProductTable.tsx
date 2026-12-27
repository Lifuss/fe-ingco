'use no memo';
'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import { Eye, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { sortValueType } from '@/app/ui/catalog/FiltersBlock';
import Pagination, { parsePaginationLimit } from '@/app/ui/Pagination';
import CrmDataTable from '@/app/ui/dashboard/CrmDataTable';
import ConfirmModal from '@/app/ui/modals/ConfirmModal';
import { useGetProductsQuery, useDeleteProductMutation } from '@/lib/appState/api/productsApi';

type ProductTableRow = {
  articleCol: string;
  nameCol: string;
  categoryCol: string | undefined;
  priceCol: number;
  rrcCol: number;
  rrcSaleCol?: number;
  availabilityCol: number;
  editCol: number;
  slugCol: string | undefined;
};

const ProductTable = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<{ id: number; name: string } | null>(null);

  const rawPage = searchParams?.get('page');
  let page = rawPage ? parseInt(rawPage, 10) : 1;
  page = !page || page < 1 ? 1 : page;

  const limit = parsePaginationLimit(searchParams?.get('limit') ?? null, 20);
  const query = searchParams?.get('query') || '';
  const category = searchParams?.get('category') || '';
  const sortValue: sortValueType = (searchParams?.get('sortValue') as sortValueType) || 'default';

  const {
    data: productsData,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetProductsQuery({
    page,
    query,
    category,
    limit,
    isRetail: false,
    sortValue,
  });

  const [deleteProduct] = useDeleteProductMutation();

  const products = useMemo(() => productsData?.products || [], [productsData]);
  const totalPages = productsData?.totalPages || 0;
  const totalItems = productsData?.total;

  const hasActiveFilters = Boolean(query || category || (sortValue && sortValue !== 'default'));

  const handleResetFilters = useCallback(() => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    params.delete('query');
    params.delete('category');
    params.delete('sortValue');
    params.delete('page');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }, [pathname, router, searchParams]);

  const handleConfirmDelete = async () => {
    if (productToDelete) {
      try {
        await deleteProduct(productToDelete.id).unwrap();
        toast.success('Товар успішно видалено');
      } catch {
        toast.error('Не вдалося видалити товар');
      }
      setIsConfirmOpen(false);
      setProductToDelete(null);
    }
  };

  const data = useMemo<ProductTableRow[]>(() => {
    return products.map((product) => ({
      articleCol: product.article,
      nameCol: product.name,
      categoryCol: product.category?.name,
      priceCol: product.price,
      rrcCol: product.priceRetailRecommendation,
      rrcSaleCol: product.rrcSale || undefined,
      availabilityCol: product.countInStock,
      editCol: product.id,
      slugCol: product.slug,
    }));
  }, [products]);

  const columns = useMemo<ColumnDef<ProductTableRow>[]>(
    () => [
      {
        header: 'Артикул',
        accessorKey: 'articleCol',
        meta: { align: 'left', widthClass: 'w-[160px] whitespace-nowrap' },
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            {row.original.slugCol && (
              <a
                href={`/${row.original.slugCol}`}
                target="_blank"
                rel="noopener noreferrer"
                title="Швидкий перегляд у магазині"
                aria-label={`Переглянути ${row.original.nameCol} у магазині`}
                className="shrink-0 text-neutral-400 transition-colors hover:text-blue-600"
              >
                <Eye size={16} />
              </a>
            )}
            <Link
              href={`/dashboard/product/edit/${row.original.editCol}`}
              className="font-mono text-xs font-semibold text-neutral-800 transition-colors hover:text-blue-600"
            >
              {row.original.articleCol}
            </Link>
          </div>
        ),
      },
      {
        header: 'Найменування',
        accessorKey: 'nameCol',
        meta: { align: 'left', widthClass: 'min-w-[240px]' },
        cell: ({ row }) => (
          <Link
            href={`/dashboard/product/edit/${row.original.editCol}`}
            className="line-clamp-2 font-medium text-neutral-900 transition-colors hover:text-blue-600"
          >
            {row.original.nameCol}
          </Link>
        ),
      },
      {
        header: 'Категорія',
        accessorKey: 'categoryCol',
        meta: { align: 'left', widthClass: 'w-[180px]' },
        cell: ({ row }) => (
          <span className="text-neutral-600">{row.original.categoryCol || '—'}</span>
        ),
      },
      {
        header: 'Ціна',
        accessorKey: 'priceCol',
        meta: { align: 'right', widthClass: 'w-[110px] whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="font-semibold text-neutral-900 tabular-nums">
            {Number(row.original.priceCol).toLocaleString('uk-UA', {
              minimumFractionDigits: 0,
              maximumFractionDigits: 2,
            })}
          </span>
        ),
      },
      {
        header: 'РРЦ',
        accessorKey: 'rrcCol',
        meta: { align: 'right', widthClass: 'w-[130px] whitespace-nowrap' },
        cell: ({ row }) => (
          <div className="flex flex-col items-end tabular-nums">
            {row.original.rrcSaleCol ? (
              <>
                <span className="font-semibold text-rose-600">
                  {Number(row.original.rrcSaleCol).toLocaleString('uk-UA')} ₴
                </span>
                <span className="text-[11px] text-neutral-400 line-through">
                  {Number(row.original.rrcCol).toLocaleString('uk-UA')} ₴
                </span>
              </>
            ) : (
              <span className="font-medium text-neutral-800">
                {Number(row.original.rrcCol).toLocaleString('uk-UA')} ₴
              </span>
            )}
          </div>
        ),
      },
      {
        header: 'Наявність',
        accessorKey: 'availabilityCol',
        meta: { align: 'right', widthClass: 'w-[110px] whitespace-nowrap' },
        cell: ({ row }) => (
          <span
            className={
              row.original.availabilityCol > 0
                ? 'font-semibold text-emerald-700 tabular-nums'
                : 'font-medium text-neutral-400 tabular-nums'
            }
          >
            {row.original.availabilityCol}
          </span>
        ),
      },
      {
        header: 'Дії',
        accessorKey: 'editCol',
        meta: { align: 'center', widthClass: 'w-[80px]' },
        cell: ({ row }) => (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => {
                setProductToDelete({ id: row.original.editCol, name: row.original.nameCol });
                setIsConfirmOpen(true);
              }}
              title="Видалити товар"
              aria-label={`Видалити товар ${row.original.nameCol}`}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-transparent text-neutral-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ),
      },
    ],
    [],
  );

  return (
    <div>
      <CrmDataTable
        columns={columns}
        data={data}
        isLoading={isLoading}
        isFetching={isFetching}
        isError={isError}
        errorMessage="Не вдалося завантажити список товарів. Спробуйте ще раз."
        onRetry={() => refetch()}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        emptyTitle={hasActiveFilters ? 'Товарів за вашим запитом не знайдено' : 'Товарів ще немає'}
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

      <ConfirmModal
        isOpen={isConfirmOpen}
        onClose={() => {
          setIsConfirmOpen(false);
          setProductToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        title="Видалення товару"
        message={`Ви впевнені, що хочете видалити товар "${productToDelete?.name}"?`}
        confirmText="Видалити"
        cancelText="Скасувати"
        type="danger"
      />
    </div>
  );
};

export default ProductTable;
