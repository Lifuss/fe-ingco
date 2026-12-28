import Link from 'next/link';
import { Plus } from 'lucide-react';
import { CrmPageHeader } from '@/app/ui/dashboard/CrmTableToolbar';
import ProductTable from './tables/ProductTable';

const Page = () => {
  return (
    <div className="w-full max-w-full">
      <CrmPageHeader
        title="Управління товарами"
        actions={
          <Link
            href="/dashboard/product/create"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white shadow-xs transition-colors hover:bg-blue-700"
          >
            <Plus size={16} className="stroke-[2.5]" />
            Створити продукт
          </Link>
        }
      />
      <ProductTable />
    </div>
  );
};

export default Page;
