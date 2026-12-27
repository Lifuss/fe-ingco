import Search from '@/app/ui/search';
import { CrmPageHeader, CrmTableToolbar } from '@/app/ui/dashboard/CrmTableToolbar';
import { CategoryModalCreate } from '@/app/ui/modals/CategoryModal';
import CategoryTable from '../tables/CategoryTable';

const Page = () => {
  return (
    <div className="w-full max-w-full">
      <CrmPageHeader title="Категорії" actions={<CategoryModalCreate />} />
      <CrmTableToolbar search={<Search placeholder="Назва категорії" variant="dashboard" />} />
      <CategoryTable />
    </div>
  );
};

export default Page;
