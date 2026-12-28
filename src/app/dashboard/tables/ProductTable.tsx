'use no memo';
'use client';

import { useCallback, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import clsx from 'clsx';
import { Eye, Image as ImageIcon, ImageOff, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import { sortValueType } from '@/app/ui/catalog/FiltersBlock';
import Pagination, { parsePaginationLimit } from '@/app/ui/Pagination';
import Search from '@/app/ui/search';
import CrmDataTable from '@/app/ui/dashboard/CrmDataTable';
import { CrmTableToolbar } from '@/app/ui/dashboard/CrmTableToolbar';
import StatusBadge, { type StatusBadgeVariant } from '@/app/ui/dashboard/StatusBadge';
import ConfirmModal from '@/app/ui/modals/ConfirmModal';
import { useGetCategoriesQuery } from '@/lib/appState/api/categoriesApi';
import {
  useGetProductsQuery,
  useDeleteProductMutation,
  type ProductStockStatus,
} from '@/lib/appState/api/productsApi';
import { type Category } from '@/lib/types';

type BooleanSelectFilter = 'all' | 'true' | 'false';

interface CategoryOption {
  id: number;
  label: string;
}

type ProductTableRow = {
  imageCol: string;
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

const COMPACT_VIEW_STORAGE_KEY = 'ingco_products_compact_view';
const compactViewListeners = new Set<() => void>();

const SELECT_CLASS_NAME =
  'h-9 cursor-pointer rounded-xl border border-neutral-200 bg-white px-3 text-xs font-medium text-neutral-700 shadow-xs transition-colors hover:border-neutral-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none';

const ProductTable = () => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<{ id: number; name: string } | null>(null);
  const [searchResetKey, setSearchResetKey] = useState(0);

  const isCompactView = useSyncExternalStore(
    subscribeCompactView,
    getCompactViewSnapshot,
    getCompactViewServerSnapshot,
  );

  const toggleCompactView = useCallback(() => {
    const next = !isCompactView;
    try {
      window.localStorage.setItem(COMPACT_VIEW_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage write errors in restricted browsing contexts
    }
    compactViewListeners.forEach((listener) => listener());
  }, [isCompactView]);

  const rawPage = searchParams?.get('page');
  let page = rawPage ? parseInt(rawPage, 10) : 1;
  page = !page || page < 1 ? 1 : page;

  const limit = parsePaginationLimit(searchParams?.get('limit') ?? null, 20);
  const query = searchParams?.get('query') || '';
  const category = searchParams?.get('category') || '';
  const stockStatus = parseStockStatus(searchParams?.get('stockStatus'));
  const showOnMonomarketParam = parseBooleanFilter(searchParams?.get('showOnMonomarket'));
  const onSaleParam = parseBooleanFilter(searchParams?.get('onSale'));
  const sortValue = parseSortValue(searchParams?.get('sortValue'));

  const showOnMonomarket =
    showOnMonomarketParam === 'true' ? true : showOnMonomarketParam === 'false' ? false : undefined;
  const onSale = onSaleParam === 'true' ? true : onSaleParam === 'false' ? false : undefined;

  const { data: categories = [] } = useGetCategoriesQuery();
  const categoryOptions = useMemo(() => buildCategoryOptions(categories), [categories]);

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
    stockStatus,
    showOnMonomarket,
    onSale,
  });

  const [deleteProduct] = useDeleteProductMutation();

  const products = useMemo(() => productsData?.products || [], [productsData]);
  const totalPages = productsData?.totalPages || 0;
  const totalItems = productsData?.total;

  const hasActiveFilters = Boolean(
    query ||
    category ||
    stockStatus !== 'all' ||
    showOnMonomarketParam !== 'all' ||
    onSaleParam !== 'all' ||
    sortValue !== 'default',
  );

  const updateUrlParam = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
      const shouldDelete =
        !value || value === 'all' || (key === 'sortValue' && value === 'default');

      if (shouldDelete) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
      params.set('page', '1');

      const qs = params.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  const handleResetFilters = useCallback(() => {
    setSearchResetKey((prev) => prev + 1);
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    params.delete('query');
    params.delete('category');
    params.delete('stockStatus');
    params.delete('showOnMonomarket');
    params.delete('onSale');
    params.delete('sortValue');
    params.delete('page');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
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
      imageCol: product.image || product.images?.[0] || '',
      articleCol: product.article,
      nameCol: product.name,
      categoryCol: product.category?.name,
      priceCol: product.price,
      rrcCol: product.priceRetailRecommendation,
      rrcSaleCol: product.rrcSale && product.rrcSale > 0 ? product.rrcSale : undefined,
      availabilityCol: product.countInStock,
      editCol: product.id,
      slugCol: product.slug,
    }));
  }, [products]);

  const columns = useMemo<ColumnDef<ProductTableRow>[]>(() => {
    const rowCellClass = 'py-2!';

    const photoColumn: ColumnDef<ProductTableRow> = {
      header: 'Фото',
      accessorKey: 'imageCol',
      meta: {
        align: 'center',
        widthClass: 'w-[64px]',
        headerClassName: 'px-3',
        cellClassName: clsx(rowCellClass, 'px-3'),
      },
      cell: ({ row }) => (
        <ProductThumbnail
          key={row.original.imageCol || 'no-image'}
          image={row.original.imageCol}
          name={row.original.nameCol}
        />
      ),
    };

    const baseColumns: ColumnDef<ProductTableRow>[] = [
      {
        header: 'Артикул',
        accessorKey: 'articleCol',
        meta: {
          align: 'left',
          widthClass: 'w-[150px] whitespace-nowrap',
          cellClassName: rowCellClass,
        },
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
                <Eye size={15} />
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
        meta: { align: 'left', widthClass: 'min-w-[220px]', cellClassName: rowCellClass },
        cell: ({ row }) => (
          <Link
            href={`/dashboard/product/edit/${row.original.editCol}`}
            className="line-clamp-2 leading-snug font-medium text-neutral-900 transition-colors hover:text-blue-600"
          >
            {row.original.nameCol}
          </Link>
        ),
      },
      {
        header: 'Категорія',
        accessorKey: 'categoryCol',
        meta: { align: 'left', widthClass: 'w-[170px]', cellClassName: rowCellClass },
        cell: ({ row }) => (
          <span className="line-clamp-2 text-xs text-neutral-600">
            {row.original.categoryCol || '—'}
          </span>
        ),
      },
      {
        header: 'Ціна',
        accessorKey: 'priceCol',
        meta: {
          align: 'right',
          widthClass: 'w-[110px] whitespace-nowrap',
          cellClassName: rowCellClass,
        },
        cell: ({ row }) => (
          <span className="font-semibold text-neutral-900 tabular-nums">
            {Number(row.original.priceCol).toLocaleString('uk-UA', {
              minimumFractionDigits: 0,
              maximumFractionDigits: 2,
            })}{' '}
            $
          </span>
        ),
      },
      {
        header: 'РРЦ',
        accessorKey: 'rrcCol',
        meta: {
          align: 'right',
          widthClass: 'w-[125px] whitespace-nowrap',
          cellClassName: rowCellClass,
        },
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
        meta: {
          align: 'right',
          widthClass: 'w-[125px] whitespace-nowrap',
          cellClassName: rowCellClass,
        },
        cell: ({ row }) => {
          const stock = row.original.availabilityCol;
          let variant: StatusBadgeVariant = 'danger';
          let label = 'Немає (0)';
          let title: string | undefined;

          if (stock > 5) {
            variant = 'success';
            label = `${stock.toLocaleString('uk-UA')} шт.`;
          } else if (stock > 0) {
            variant = 'warning';
            label = `${stock.toLocaleString('uk-UA')} шт.`;
            title = 'Мало на складі (1–5 шт.)';
          }

          return (
            <div className="flex justify-end" title={title}>
              <StatusBadge variant={variant} className="tabular-nums">
                {label}
              </StatusBadge>
            </div>
          );
        },
      },
      {
        header: 'Дії',
        accessorKey: 'editCol',
        meta: { align: 'center', widthClass: 'w-[96px]', cellClassName: rowCellClass },
        cell: ({ row }) => (
          <div className="flex items-center justify-center gap-1">
            <Link
              href={`/dashboard/product/edit/${row.original.editCol}`}
              title="Редагувати товар"
              aria-label={`Редагувати товар ${row.original.nameCol}`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-neutral-400 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
            >
              <Pencil size={15} />
            </Link>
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
              <Trash2 size={15} />
            </button>
          </div>
        ),
      },
    ];

    return isCompactView ? baseColumns : [photoColumn, ...baseColumns];
  }, [isCompactView]);

  return (
    <div>
      <CrmTableToolbar
        search={
          <Search
            placeholder="Артикул або назва товару"
            variant="dashboard"
            resetKey={searchResetKey}
          />
        }
        filters={
          <>
            <select
              value={category}
              onChange={(e) => updateUrlParam('category', e.target.value)}
              aria-label="Фільтр за категорією"
              className={clsx(SELECT_CLASS_NAME, 'max-w-[210px]')}
            >
              <option value="">Усі категорії</option>
              {categoryOptions.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.label}
                </option>
              ))}
            </select>

            <select
              value={stockStatus}
              onChange={(e) => updateUrlParam('stockStatus', e.target.value)}
              aria-label="Фільтр за наявністю"
              className={SELECT_CLASS_NAME}
            >
              <option value="all">Наявність: Усі</option>
              <option value="in_stock">В наявності</option>
              <option value="low_stock">Мало (1–5)</option>
              <option value="out_of_stock">Немає в наявності</option>
            </select>

            <select
              value={showOnMonomarketParam}
              onChange={(e) => updateUrlParam('showOnMonomarket', e.target.value)}
              aria-label="Фільтр Monomarket"
              className={SELECT_CLASS_NAME}
            >
              <option value="all">Monomarket: Усі</option>
              <option value="true">На Monomarket</option>
              <option value="false">Приховані</option>
            </select>

            <select
              value={onSaleParam}
              onChange={(e) => updateUrlParam('onSale', e.target.value)}
              aria-label="Фільтр за акцією"
              className={SELECT_CLASS_NAME}
            >
              <option value="all">Акція: Усі</option>
              <option value="true">Зі знижкою</option>
              <option value="false">Без знижки</option>
            </select>

            <select
              value={sortValue}
              onChange={(e) => updateUrlParam('sortValue', e.target.value)}
              aria-label="Сортування товарів"
              className={SELECT_CLASS_NAME}
            >
              <option value="default">Сортування: За замовчуванням</option>
              <option value="popular">Популярні</option>
              <option value="cheap">Дешевші</option>
              <option value="expensive">Дорожчі</option>
              <option value="name">За назвою</option>
            </select>
          </>
        }
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        actions={
          <>
            {typeof totalItems === 'number' && (
              <span className="inline-flex h-9 items-center rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs font-semibold text-neutral-600 tabular-nums">
                Знайдено: {totalItems.toLocaleString('uk-UA')}
              </span>
            )}
            <button
              type="button"
              onClick={toggleCompactView}
              aria-pressed={isCompactView}
              title={
                isCompactView
                  ? 'Показати мініатюри товарів'
                  : 'Приховати мініатюри (компактний вигляд)'
              }
              className={clsx(
                'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors',
                isCompactView
                  ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                  : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300 hover:bg-neutral-50 hover:text-neutral-900',
              )}
            >
              {isCompactView ? <ImageIcon size={14} /> : <ImageOff size={14} />}
              <span>{isCompactView ? 'Показати фото' : 'Без фото'}</span>
            </button>
          </>
        }
      />

      <CrmDataTable
        columns={columns}
        data={data}
        getRowId={(row) => String(row.editCol)}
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

function ProductThumbnail({ image, name }: { image: string; name: string }) {
  const [hasPrimaryError, setHasPrimaryError] = useState(false);
  const [hasFallbackError, setHasFallbackError] = useState(false);

  const primarySrc = getProductImageUrl(image);
  const showPlaceholder = !image || hasPrimaryError;
  const imgSrc = showPlaceholder ? '/placeholder.webp' : primarySrc;

  return (
    <div className="mx-auto flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50">
      {hasFallbackError ? (
        <ImageOff size={15} className="text-neutral-300" aria-hidden />
      ) : (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={imgSrc}
          alt={name}
          width={40}
          height={40}
          loading="lazy"
          decoding="async"
          onError={() => {
            if (!showPlaceholder) {
              setHasPrimaryError(true);
            } else {
              setHasFallbackError(true);
            }
          }}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}

function getProductImageUrl(image?: string | null): string {
  if (!image) return '/placeholder.webp';
  if (image.startsWith('http')) return image;
  const baseUrl = (process.env.NEXT_PUBLIC_API || '').replace(/\/+$/, '');
  return `${baseUrl}${image.startsWith('/') ? '' : '/'}${image}`;
}

function buildCategoryOptions(categories: Category[]): CategoryOption[] {
  const byParent = new Map<number | null, Category[]>();
  const ids = new Set(categories.map((cat) => cat.id));

  for (const cat of categories) {
    const parentKey = cat.parentId && ids.has(cat.parentId) ? cat.parentId : null;
    const list = byParent.get(parentKey) ?? [];
    list.push(cat);
    byParent.set(parentKey, list);
  }

  for (const list of byParent.values()) {
    list.sort((a, b) => a.renderSort - b.renderSort || a.name.localeCompare(b.name, 'uk'));
  }

  const result: CategoryOption[] = [];
  const visited = new Set<number>();

  const walk = (parentId: number | null, depth: number) => {
    const children = byParent.get(parentId) ?? [];
    for (const item of children) {
      if (visited.has(item.id)) continue;
      visited.add(item.id);
      const prefix = depth > 0 ? '— '.repeat(Math.min(depth, 3)) : '';
      result.push({ id: item.id, label: `${prefix}${item.name}` });
      walk(item.id, depth + 1);
    }
  };

  walk(null, 0);
  return result;
}

function parseStockStatus(value?: string | null): ProductStockStatus {
  if (value === 'in_stock' || value === 'low_stock' || value === 'out_of_stock') {
    return value;
  }
  return 'all';
}

function parseBooleanFilter(value?: string | null): BooleanSelectFilter {
  if (value === 'true' || value === 'false') {
    return value;
  }
  return 'all';
}

function parseSortValue(value?: string | null): sortValueType {
  if (value === 'popular' || value === 'cheap' || value === 'expensive' || value === 'name') {
    return value;
  }
  return 'default';
}

function subscribeCompactView(listener: () => void) {
  compactViewListeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    compactViewListeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

function getCompactViewSnapshot(): boolean {
  try {
    return window.localStorage.getItem(COMPACT_VIEW_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function getCompactViewServerSnapshot(): boolean {
  return false;
}

export default ProductTable;
