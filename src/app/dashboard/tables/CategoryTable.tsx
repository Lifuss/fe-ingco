'use no memo';
'use client';

import { useCallback, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type ColumnDef } from '@tanstack/react-table';
import Modal from 'react-modal';
import { Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { toast } from 'react-toastify';
import CrmDataTable from '@/app/ui/dashboard/CrmDataTable';
import StatusBadge from '@/app/ui/dashboard/StatusBadge';
import {
  useGetCategoriesQuery,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
} from '@/lib/appState/api/categoriesApi';
import { getCategoryParentPath, getSortedCategoryHierarchy } from '@/lib/categoryTree';
import type { Category } from '@/lib/types';
import { customModalStyles } from '../../ui/modals/CategoryModal';
import ConfirmModal from '../../ui/modals/ConfirmModal';
import CategoryForm from '../../ui/forms/CategoryForm';
import CategorySortView from './CategorySortView';

type CategoryMenuFilter = 'all' | 'visible' | 'hidden';

type CategoryTableRow = {
  id: number;
  nameCol: string;
  slugCol?: string | null;
  seoKeywordsCol?: string | null;
  productsCountCol: number;
  editCol: number;
  deleteCol: number;
  renderSortCol: number;
  depthCol: number;
  parentPathCol: string[];
  parentIdCol: number | null;
  showInMenuCol: boolean;
};

const CategoryTable = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; name: string } | null>(null);
  const [selectedId, setSelectedId] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<{
    id?: number;
    name: string;
    slug?: string | null;
    seoKeywords?: string | null;
    renderSort: number;
    parentId?: number | null;
    showInMenu?: boolean;
  }>({ name: '', renderSort: 0, showInMenu: true });

  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const viewMode: 'table' | 'sort' = searchParams?.get('view') === 'sort' ? 'sort' : 'table';
  const query = searchParams?.get('query') || '';
  const rawMenu = searchParams?.get('menu');
  const menuFilter: CategoryMenuFilter =
    rawMenu === 'visible' || rawMenu === 'hidden' ? rawMenu : 'all';

  const {
    data: productsCategories,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetCategoriesQuery(query);
  // Fetch full list (deduplicated by RTK Query when query is empty) to resolve parent breadcrumbs during search
  const { data: allCategories } = useGetCategoriesQuery('');
  const [updateCategory] = useUpdateCategoryMutation();
  const [deleteCategory] = useDeleteCategoryMutation();

  const hasActiveFilters = Boolean(query || menuFilter !== 'all');

  const handleResetFilters = useCallback(() => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    params.delete('query');
    params.delete('menu');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }, [pathname, router, searchParams]);

  const handleViewChange = (mode: 'table' | 'sort') => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    if (mode === 'sort') {
      params.set('view', 'sort');
    } else {
      params.delete('view');
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleMenuFilterChange = (nextMenu: CategoryMenuFilter) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    if (nextMenu === 'all') {
      params.delete('menu');
    } else {
      params.set('menu', nextMenu);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const openModal = (
    id: number,
    name: string,
    slug: string | null | undefined,
    seoKeywords: string | null | undefined,
    renderSort: number,
    parentId: number | null,
    showInMenu: boolean,
  ) => {
    setSelectedId(id);
    setSelectedCategory({ id, name, slug, seoKeywords, renderSort, parentId, showInMenu });
    setIsOpen(true);
  };
  const closeModal = () => {
    setIsOpen(false);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const nameInput = form.elements.namedItem('name') as HTMLInputElement;
    const slugInput = form.elements.namedItem('slug') as HTMLInputElement;
    const seoKeywordsInput = form.elements.namedItem('seoKeywords') as HTMLInputElement;
    const parentIdSelect = form.elements.namedItem('parentId') as HTMLSelectElement;
    const showInMenuInput = form.elements.namedItem('showInMenu') as HTMLInputElement;

    if (nameInput) {
      const name = nameInput.value.trim();
      const slug = slugInput ? slugInput.value.trim() : '';
      const seoKeywords = seoKeywordsInput ? seoKeywordsInput.value.trim() : '';
      const parentId = parentIdSelect && parentIdSelect.value ? Number(parentIdSelect.value) : null;
      const showInMenu = showInMenuInput ? showInMenuInput.checked : true;

      updateCategory({
        id: selectedId,
        name,
        slug,
        seoKeywords,
        parentId,
        showInMenu,
      })
        .unwrap()
        .then(() => {
          toast.success('Категорію успішно оновлено');
          closeModal();
        })
        .catch((err) => {
          if (err?.status === 409 || err?.response?.status === 409) {
            toast.error('Категорія з такою назвою вже існує');
          } else {
            toast.error('Помилка при оновленні категорії');
          }
        });
    }
  };

  const allCategoryMap = useMemo(() => {
    const map = new Map<number, Category>();
    (allCategories || []).forEach((cat) => map.set(cat.id, cat));
    return map;
  }, [allCategories]);

  const sortedCategories = useMemo(
    () => getSortedCategoryHierarchy(productsCategories || []),
    [productsCategories],
  );

  const data = useMemo<CategoryTableRow[]>(() => {
    const filtered = sortedCategories.filter((category) => {
      if (menuFilter === 'visible') return category.showInMenu;
      if (menuFilter === 'hidden') return !category.showInMenu;
      return true;
    });

    return filtered.map((category) => ({
      id: category.id,
      nameCol: category.name,
      slugCol: category.slug,
      seoKeywordsCol: category.seoKeywords,
      productsCountCol: category.count,
      editCol: category.id,
      deleteCol: category.id,
      renderSortCol: category.renderSort,
      depthCol: category.depth,
      parentPathCol: query ? getCategoryParentPath(category, allCategoryMap) : category.parentPath,
      parentIdCol: category.parentId ?? null,
      showInMenuCol: category.showInMenu,
    }));
  }, [allCategoryMap, menuFilter, query, sortedCategories]);

  const isSearching = Boolean(query.trim());

  const columns = useMemo<ColumnDef<CategoryTableRow>[]>(
    () => [
      {
        header: 'Найменування',
        accessorKey: 'nameCol',
        meta: { align: 'left', widthClass: 'min-w-[240px]' },
        cell: ({ row }) => {
          const depth = row.original.depthCol;
          const parentPath = row.original.parentPathCol;
          return (
            <div
              style={{ paddingLeft: isSearching ? undefined : `${depth * 24}px` }}
              className="flex flex-col text-left"
            >
              <div className="flex items-center gap-1.5">
                {!isSearching && depth > 0 && (
                  <span className="font-mono text-neutral-400">└─</span>
                )}
                <span
                  className={
                    depth === 0 ? 'font-semibold text-neutral-900' : 'font-medium text-neutral-700'
                  }
                >
                  {row.original.nameCol}
                </span>
              </div>
              {isSearching && parentPath.length > 0 && (
                <span className="mt-0.5 text-[11px] font-medium text-neutral-400">
                  Батьківська: {parentPath.join(' → ')}
                </span>
              )}
            </div>
          );
        },
      },
      {
        header: 'Slug (URL)',
        accessorKey: 'slugCol',
        meta: { align: 'left', widthClass: 'min-w-[160px] max-w-[240px]', truncate: true },
        cell: ({ row }) =>
          row.original.slugCol ? (
            <span
              title={row.original.slugCol}
              className="inline-block max-w-full truncate rounded border border-neutral-200/80 bg-neutral-50 px-2 py-0.5 font-mono text-xs text-neutral-600"
            >
              {row.original.slugCol}
            </span>
          ) : (
            <span className="text-neutral-400">—</span>
          ),
      },
      {
        header: 'Кількість товарів',
        accessorKey: 'productsCountCol',
        meta: { align: 'right', widthClass: 'w-[140px] whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="font-semibold text-neutral-800 tabular-nums">
            {row.original.productsCountCol}
          </span>
        ),
      },
      {
        header: 'Сортування',
        accessorKey: 'renderSortCol',
        meta: { align: 'right', widthClass: 'w-[110px] whitespace-nowrap' },
        cell: ({ row }) => (
          <span className="font-medium text-neutral-500 tabular-nums">
            {row.original.renderSortCol}
          </span>
        ),
      },
      {
        header: 'Меню',
        accessorKey: 'showInMenuCol',
        meta: { align: 'center', widthClass: 'w-[120px]' },
        cell: ({ row }) => (
          <StatusBadge variant={row.original.showInMenuCol ? 'success' : 'warning'}>
            {row.original.showInMenuCol ? 'У меню' : 'Прихована'}
          </StatusBadge>
        ),
      },
      {
        header: 'Редагувати',
        accessorKey: 'editCol',
        meta: { align: 'center', widthClass: 'w-[96px]' },
        cell: ({ row }) => (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() =>
                openModal(
                  row.original.editCol,
                  row.original.nameCol,
                  row.original.slugCol,
                  row.original.seoKeywordsCol,
                  row.original.renderSortCol,
                  row.original.parentIdCol,
                  row.original.showInMenuCol,
                )
              }
              title="Редагувати категорію"
              aria-label={`Редагувати категорію ${row.original.nameCol}`}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-transparent text-neutral-400 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-600"
            >
              <Pencil size={16} />
            </button>
          </div>
        ),
      },
      {
        header: 'Видалити',
        accessorKey: 'deleteCol',
        meta: { align: 'center', widthClass: 'w-[96px]' },
        cell: ({ row }) => (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() =>
                setDeleteConfirm({ id: row.original.deleteCol, name: row.original.nameCol })
              }
              title="Видалити категорію"
              aria-label={`Видалити категорію ${row.original.nameCol}`}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-transparent text-neutral-400 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 size={16} />
            </button>
          </div>
        ),
      },
    ],
    [isSearching],
  );

  const handleConfirmDelete = () => {
    if (!deleteConfirm) return;
    deleteCategory(deleteConfirm.id)
      .unwrap()
      .then(() => toast.success('Категорію успішно видалено'))
      .catch(() =>
        toast.error("В категорії існують прив'язані товари, видаліть їх, або змініть категорію"),
      );
  };

  return (
    <div className="flex w-full flex-col gap-4 font-sans">
      {/* View Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200">
        <div className="flex">
          <button
            type="button"
            onClick={() => handleViewChange('table')}
            className={`-mb-px cursor-pointer border-b-2 px-5 py-2.5 text-sm font-semibold transition-all ${
              viewMode === 'table'
                ? 'border-blue-600 font-bold text-blue-600'
                : 'border-transparent text-neutral-500 hover:text-neutral-700'
            }`}
          >
            Список категорій
          </button>
          <button
            type="button"
            onClick={() => handleViewChange('sort')}
            className={`-mb-px cursor-pointer border-b-2 px-5 py-2.5 text-sm font-semibold transition-all ${
              viewMode === 'sort'
                ? 'border-blue-600 font-bold text-blue-600'
                : 'border-transparent text-neutral-500 hover:text-neutral-700'
            }`}
          >
            Сортування (Drag &amp; Drop)
          </button>
        </div>

        {viewMode === 'table' && (
          <div className="mb-1.5 flex flex-wrap items-center gap-2.5">
            <select
              value={menuFilter}
              onChange={(e) => handleMenuFilterChange(e.target.value as CategoryMenuFilter)}
              aria-label="Фільтр відображення в меню"
              className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-700 shadow-xs transition-colors hover:border-neutral-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none"
            >
              <option value="all">Усі категорії</option>
              <option value="visible">У меню</option>
              <option value="hidden">Приховані</option>
            </select>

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
        )}
      </div>

      {viewMode === 'table' ? (
        <CrmDataTable
          columns={columns}
          data={data}
          isLoading={isLoading}
          isFetching={isFetching}
          isError={isError}
          errorMessage="Не вдалося завантажити категорії. Спробуйте ще раз."
          onRetry={() => refetch()}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={handleResetFilters}
          emptyTitle={
            hasActiveFilters ? 'Категорій за вашим запитом не знайдено' : 'Категорій ще немає'
          }
          getRowId={(row) => String(row.id)}
        />
      ) : (
        <CategorySortView />
      )}

      <Modal
        isOpen={isOpen}
        onRequestClose={closeModal}
        style={customModalStyles}
        ariaHideApp={false}
      >
        <CategoryForm handleSubmit={handleSubmit} defaultValue={selectedCategory} />
      </Modal>

      <ConfirmModal
        isOpen={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleConfirmDelete}
        type="danger"
        title="Видалення категорії"
        message={`Ви впевнені, що хочете видалити категорію «${deleteConfirm?.name || ''}»? Цю дію неможливо скасувати.`}
        confirmText="Видалити"
        cancelText="Скасувати"
      />
    </div>
  );
};

export default CategoryTable;
