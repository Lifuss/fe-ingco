import Search from '@/app/ui/search';
import { CrmPageHeader, CrmTableToolbar } from '@/app/ui/dashboard/CrmTableToolbar';
import SupportTable from '../tables/SupportTable';

const Page = () => {
  return (
    <div className="w-full max-w-full">
      <CrmPageHeader title="Підтримка" />
      <CrmTableToolbar
        search={
          <Search placeholder="Номер звернення, ПІБ, email або телефон" variant="dashboard" />
        }
      />
      <SupportTable />
    </div>
  );
};

export default Page;
