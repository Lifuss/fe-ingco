'use client';

import { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Search from '@/app/ui/search';
import { CrmPageHeader, CrmTableToolbar } from '@/app/ui/dashboard/CrmTableToolbar';
import { AttributeModalCreate } from '@/app/ui/modals/AttributeModal';
import AttributesTable from '../tables/AttributesTable';

const AttributesContent = () => {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const searchParams = useSearchParams();
  const query = searchParams?.get('query') || '';

  const triggerRefresh = () => {
    setRefreshTrigger((prev) => prev + 1);
  };

  return (
    <div className="w-full max-w-full">
      <CrmPageHeader
        title="Характеристики"
        actions={<AttributeModalCreate onSuccess={triggerRefresh} />}
      />
      <CrmTableToolbar
        search={<Search placeholder="Назва або код характеристики" variant="dashboard" />}
      />
      <AttributesTable refreshTrigger={refreshTrigger} onRefresh={triggerRefresh} query={query} />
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
