'use client';

import { Suspense, useCallback, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';
import Search from '@/app/ui/search';
import { CrmPageHeader, CrmTableToolbar } from '@/app/ui/dashboard/CrmTableToolbar';
import { AttributeModalCreate } from '@/app/ui/modals/AttributeModal';
import { useGetAttributesQuery, useSyncAttributesMutation } from '@/lib/appState/api/attributesApi';
import AttributesTable, { type AttributeModeFilter } from '../tables/AttributesTable';

const AttributesContent = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const query = searchParams?.get('query') || '';
  const rawMode = searchParams?.get('mode');
  const mode: AttributeModeFilter =
    rawMode === 'multiple' || rawMode === 'single' ? rawMode : 'all';

  const { data: attributes } = useGetAttributesQuery();
  const [syncAttributes, { isLoading: isSyncing }] = useSyncAttributesMutation();

  const filteredCount = useMemo(() => {
    if (!attributes) return undefined;
    const q = query.trim().toLowerCase();
    return attributes.filter((attr) => {
      if (mode === 'multiple' && !attr.isMultiple) return false;
      if (mode === 'single' && attr.isMultiple) return false;
      if (q) {
        return attr.name.toLowerCase().includes(q) || attr.code.toLowerCase().includes(q);
      }
      return true;
    }).length;
  }, [attributes, mode, query]);

  const hasActiveFilters = Boolean(query || mode !== 'all');

  const handleModeChange = useCallback(
    (nextMode: AttributeModeFilter) => {
      const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
      if (nextMode === 'all') {
        params.delete('mode');
      } else {
        params.set('mode', nextMode);
      }
      params.set('page', '1');
      const qs = params.toString();
      router.push(qs ? `${pathname}?${qs}` : pathname);
    },
    [pathname, router, searchParams],
  );

  const handleResetFilters = useCallback(() => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : '');
    params.delete('query');
    params.delete('mode');
    params.delete('page');
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  }, [pathname, router, searchParams]);

  const handleSync = async () => {
    if (isSyncing) return;
    try {
      const res = await syncAttributes().unwrap();
      toast.success(
        `Синхронізовано ${res.total} характеристик (створено: ${res.created}, оновлено: ${res.updated})`,
      );
    } catch {
      toast.error('Не вдалося синхронізувати характеристики з товарів');
    }
  };

  return (
    <div className="w-full max-w-full">
      <CrmPageHeader
        title="Характеристики"
        description="Довідник характеристик товарів та їх значень для фільтрів каталогу"
        count={filteredCount}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSync}
              disabled={isSyncing}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-neutral-700 shadow-xs transition-colors hover:border-neutral-300 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={15} className={isSyncing ? 'animate-spin' : undefined} />
              <span>{isSyncing ? 'Синхронізація...' : 'Синхронізувати з товарів'}</span>
            </button>
            <AttributeModalCreate />
          </div>
        }
      />

      <CrmTableToolbar
        search={<Search placeholder="Назва або код характеристики" variant="dashboard" />}
        filters={
          <select
            value={mode}
            onChange={(e) => handleModeChange(e.target.value as AttributeModeFilter)}
            aria-label="Фільтр режиму значень"
            className="cursor-pointer rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 shadow-xs transition-colors hover:border-neutral-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none sm:text-sm"
          >
            <option value="all">Усі режими</option>
            <option value="multiple">Мультиселект</option>
            <option value="single">Одиночне</option>
          </select>
        }
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
      />

      <AttributesTable />
    </div>
  );
};

const AttributesPage = () => {
  return (
    <Suspense
      fallback={
        <div className="py-10 text-center font-medium text-neutral-500">Завантаження...</div>
      }
    >
      <AttributesContent />
    </Suspense>
  );
};

export default AttributesPage;
