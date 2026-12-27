import Link from 'next/link';
import { Plus } from 'lucide-react';
import Search from '@/app/ui/search';
import { CrmPageHeader, CrmTableToolbar } from '@/app/ui/dashboard/CrmTableToolbar';
import UsersStats from '@/app/ui/dashboard/UsersStats';
import UserTable from '../tables/UserTable';

const Page = () => {
  return (
    <div className="w-full max-w-full">
      <CrmPageHeader
        title="Користувачі"
        actions={
          <Link
            href="/dashboard/users/create"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white shadow-xs transition-colors hover:bg-blue-700"
          >
            <Plus size={16} className="stroke-[2.5]" />
            Створити користувача
          </Link>
        }
      />

      <UsersStats />

      <CrmTableToolbar
        search={<Search placeholder="Логін, ПІБ, email або телефон" variant="dashboard" />}
      />

      <UserTable />
    </div>
  );
};

export default Page;
