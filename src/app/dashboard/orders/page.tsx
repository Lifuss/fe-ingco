import Search from '@/app/ui/search';
import { CrmPageHeader, CrmTableToolbar } from '@/app/ui/dashboard/CrmTableToolbar';
import OrderTable from '../tables/OrderTable';

const Page = () => {
  return (
    <div className="w-full max-w-full">
      <CrmPageHeader title="Замовлення" />
      <CrmTableToolbar
        search={
          <Search placeholder="Номер замовлення, ПІБ, email, телефон або ТТН" variant="dashboard" />
        }
      />
      <OrderTable />
    </div>
  );
};

export default Page;
