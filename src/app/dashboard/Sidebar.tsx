'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import {
  Boxes,
  Mails,
  PackageOpen,
  ScanBarcode,
  Users,
  SlidersHorizontal,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Store,
  Share2,
  TableProperties,
} from 'lucide-react';
import {
  useGetDashboardBadgesQuery,
  type DashboardBadgesResponse,
} from '@/lib/appState/api/dashboardApi';
import { useAppSelector } from '@/lib/hooks';

interface SidebarNavItem {
  title: string;
  link: string;
  svg: ReactNode;
  badgeKey?: keyof DashboardBadgesResponse;
  badgeKeys?: (keyof DashboardBadgesResponse)[];
}

interface SidebarSection {
  id: string;
  label: string;
  items: SidebarNavItem[];
}

export const sidebarSections: SidebarSection[] = [
  {
    id: 'sales',
    label: 'Продажі',
    items: [
      {
        title: 'Замовлення',
        link: '/dashboard/orders',
        svg: <PackageOpen size={20} />,
        badgeKeys: ['b2bOrdersPending', 'retailOrdersPending'],
      },
    ],
  },
  {
    id: 'catalog',
    label: 'Каталог',
    items: [
      {
        title: 'Товари',
        link: '/dashboard',
        svg: <ScanBarcode size={20} />,
      },
      {
        title: 'Швидкий редактор',
        link: '/dashboard/product/sheets',
        svg: <TableProperties size={20} />,
      },
      {
        title: 'Категорії',
        link: '/dashboard/categories',
        svg: <Boxes size={20} />,
      },
      {
        title: 'Характеристики',
        link: '/dashboard/attributes',
        svg: <SlidersHorizontal size={20} />,
      },
    ],
  },
  {
    id: 'clients',
    label: 'Клієнти та звернення',
    items: [
      {
        title: 'Користувачі',
        link: '/dashboard/users',
        svg: <Users size={20} />,
      },
      {
        title: 'Підтримка',
        link: '/dashboard/support',
        svg: <Mails size={20} />,
        badgeKey: 'openSupportTickets',
      },
      {
        title: 'Відгуки',
        link: '/dashboard/reviews',
        svg: <MessageSquare size={20} />,
        badgeKey: 'pendingReviews',
      },
    ],
  },
  {
    id: 'integrations',
    label: 'Інтеграції та система',
    items: [
      {
        title: 'Інтеграції',
        link: '/dashboard/integrations',
        svg: <Share2 size={20} />,
      },
    ],
  },
];

export const listData: SidebarNavItem[] = sidebarSections.flatMap((section) => section.items);

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
  isMobileDrawer?: boolean;
}

const Sidebar = ({
  isCollapsed,
  onToggleCollapse,
  onMobileClose,
  isMobileDrawer = false,
}: SidebarProps) => {
  const pathname = usePathname();
  const authState = useAppSelector((state) => state.persistedAuthReducer);
  const isAdmin =
    Boolean(authState.isAuthenticated) && authState.user?.role?.toLowerCase() === 'admin';
  const [pollingStopped, setPollingStopped] = useState(false);

  const { data: badges, error: badgesError } = useGetDashboardBadgesQuery(undefined, {
    pollingInterval: pollingStopped ? 0 : 60000,
    skipPollingIfUnfocused: true,
    skip: !isAdmin,
  });

  const errorStatus = (badgesError as { status?: number } | undefined)?.status;
  if ((errorStatus === 401 || errorStatus === 403) && !pollingStopped) {
    setPollingStopped(true);
  }

  const handleNavClick = () => {
    if (isMobileDrawer && onMobileClose) {
      onMobileClose();
    }
  };

  const compactDesktop = isCollapsed && !isMobileDrawer;

  return (
    <aside
      className={clsx(
        'bg-sidebar-dark flex h-full flex-col justify-between text-white transition-all duration-300 ease-in-out select-none',
        isMobileDrawer ? 'w-full p-6' : isCollapsed ? 'w-[80px] px-3 py-6' : 'w-[260px] p-5',
      )}
    >
      {/* Top Header + Navigation */}
      <div className="flex min-h-0 flex-1 flex-col">
        <div
          className={clsx(
            'mb-6 flex shrink-0 items-center',
            compactDesktop ? 'justify-center' : 'justify-between px-1',
          )}
        >
          <Link
            href="/"
            onClick={handleNavClick}
            className="flex items-center gap-3 transition-opacity hover:opacity-90"
            title="Перейти на сайт"
          >
            {compactDesktop ? (
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 font-extrabold text-neutral-950 shadow-md">
                I
              </div>
            ) : (
              <svg
                width="91"
                height="24"
                viewBox="0 0 91 24"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="shrink-0"
              >
                <path
                  d="M90.9997 13.495C90.9997 14.9572 90.6965 15.7748 90.1076 17.1257C89.5186 18.4765 88.6553 19.704 87.5671 20.7379C86.4788 21.7718 85.1868 22.5919 83.7649 23.1515C82.343 23.711 80.8191 23.999 79.28 23.999C77.741 23.999 76.217 23.711 74.7951 23.1515C73.3732 22.5919 72.0812 21.7718 70.993 20.7379C69.9047 19.704 69.0414 18.4765 68.4525 17.1257C67.8635 15.7748 67.5604 14.9572 67.5604 13.495L73.7649 13.495C73.7649 14.1762 73.9617 14.2204 74.2361 14.8497C74.5105 15.479 74.9126 16.0508 75.4196 16.5324C75.9265 17.0141 76.5284 17.3961 77.1908 17.6568C77.8531 17.9174 78.5631 18.0516 79.28 18.0516C79.997 18.0516 80.7069 17.9174 81.3693 17.6568C82.0317 17.3961 82.6335 17.0141 83.1405 16.5324C83.6474 16.0508 84.0496 15.479 84.3239 14.8497C84.5983 14.2204 84.5654 14.1762 84.5654 13.495L90.9997 13.495Z"
                  fill="white"
                />
                <path
                  d="M67.5605 11.6048C67.5605 10.1427 67.8637 8.69483 68.4527 7.34397C69.0416 5.99311 69.9049 4.7657 70.9932 3.7318C72.0815 2.69791 73.3735 1.87779 74.7954 1.31826C76.2173 0.758728 77.7413 0.470753 79.2803 0.470772C80.8194 0.470791 82.3433 0.758805 83.7652 1.31837C85.1871 1.87794 86.4791 2.69809 87.5673 3.73201C88.6556 4.76593 89.5188 5.99337 90.1078 7.34424C90.6967 8.69511 90.9998 10.143 90.9998 11.6051L84.7397 11.6051C84.7397 10.9239 84.5985 10.2494 84.3241 9.62015C84.0497 8.99086 83.6476 8.41907 83.1407 7.93742C82.6337 7.45578 82.0319 7.07372 81.3695 6.81305C80.7071 6.55238 79.9972 6.41821 79.2802 6.4182C78.5633 6.41819 77.8533 6.55234 77.191 6.813C76.5286 7.07365 75.9267 7.4557 75.4197 7.93733C74.9128 8.41896 74.5106 8.99074 74.2363 9.62003C73.9619 10.2493 73.8207 10.9238 73.8206 11.6049L67.5605 11.6048Z"
                  fill="white"
                />
                <path d="M0 10.3525H6.43432V23.9993H0V10.3525Z" fill="white" />
                <path d="M0 1.8824H6.43432V8.47049H0V1.8824Z" fill="white" />
                <path d="M42.7422 9.8823H49.1766V16.4704H42.7422V9.8823Z" fill="white" />
                <path d="M8.7323 1.88262H15.1666V23.9998H8.7323V1.88262Z" fill="white" />
                <path
                  d="M21.6009 1.88242C25.1545 1.88242 28.0353 4.76316 28.0353 8.31674V23.9996H21.6009V1.88242Z"
                  fill="white"
                />
                <path
                  d="M15.1011 8.47014L15.1084 1.88205L21.6608 1.88967L21.6535 8.47775L15.1011 8.47014Z"
                  fill="white"
                />
                <path
                  d="M45.7633 23.5976C45.7633 23.5976 44.8104 23.9996 43.4316 23.9996C41.1337 23.9996 38.8357 23.9987 36.7478 23.1454C34.6998 22.139 32.9901 20.4873 31.8492 18.4128C30.7083 16.3383 30.1909 13.9406 30.3668 11.5429C30.5427 9.14511 31.4034 6.86248 32.8329 5.00245C34.2625 3.14241 36.1922 1.79439 38.3621 1.13996C40.532 0.485528 42.9091 0.136156 45.0402 0.922309C45.9594 1.2878 45.9594 1.2878 45.9594 1.2878V6.94378C45.27 6.80453 44.5375 6.84964 43.4653 6.85591C42.5461 6.86128 40.9748 6.86278 39.9605 7.16869C38.9461 7.47461 38.0441 8.10474 37.3758 8.97422C36.7076 9.8437 36.3053 10.9107 36.223 12.0316C36.1408 13.1524 36.3827 14.2732 36.916 15.2429C37.4493 16.2127 38.2485 16.9848 39.2059 17.4552C40.1632 17.9257 41.4453 18.1174 42.5124 18.1174C43.5796 18.1174 44.8104 17.6985 45.7633 17.4552V23.5976Z"
                  fill="white"
                />
                <path
                  d="M65.9855 23.1269C65.9855 23.1269 65.0326 23.5289 63.6538 23.5289C61.3558 23.5289 59.0579 23.528 56.97 22.6747C54.922 21.6683 53.2123 20.0166 52.0714 17.9421C50.9305 15.8675 50.4131 13.4699 50.589 11.0721C50.7649 8.67439 51.6256 6.39176 53.0551 4.53173C54.4847 2.67169 56.4144 1.32367 58.5843 0.669239C60.7542 0.0148059 63.1313 -0.334567 65.2624 0.451587C66.1816 0.817078 66.1816 0.81708 66.1816 0.81708V6.47306C65.4922 6.33381 64.7597 6.37892 63.6875 6.38518C62.7683 6.39055 61.197 6.39205 60.1827 6.69797C59.1683 7.00389 58.2663 7.63402 57.598 8.5035C56.9298 9.37298 56.5275 10.44 56.4452 11.5608C56.363 12.6817 56.6049 13.8025 57.1382 14.7722C57.6715 15.7419 58.4707 16.514 59.4281 16.9845C60.3854 17.4549 61.6675 17.6467 62.7346 17.6467C63.8017 17.6467 65.0326 17.7406 65.9855 17.4973V23.1269Z"
                  fill="white"
                />
              </svg>
            )}
          </Link>

          {isMobileDrawer && (
            <button
              type="button"
              onClick={onMobileClose}
              className="rounded-full p-2 text-neutral-400 transition-colors hover:bg-neutral-800 hover:text-white"
              aria-label="Закрити меню"
            >
              <X size={22} />
            </button>
          )}
        </div>

        {/* Grouped Navigation Sections */}
        <nav
          aria-label="Навігація CRM"
          className={clsx('min-h-0 flex-1', !compactDesktop && 'overflow-y-auto pr-0.5')}
        >
          <div className="flex flex-col gap-4">
            {sidebarSections.map((section, sectionIndex) => (
              <div key={section.id}>
                {compactDesktop ? (
                  sectionIndex > 0 && <div className="my-2 border-t border-white/10" />
                ) : (
                  <p className="mb-1.5 px-3 text-[10px] font-bold tracking-wider text-neutral-400 uppercase">
                    {section.label}
                  </p>
                )}

                <ul className="flex flex-col gap-1 text-sm font-medium">
                  {section.items.map((item) => {
                    const isActive = isSidebarItemActive(pathname, item.link);
                    const rawCount = item.badgeKeys
                      ? item.badgeKeys.reduce((sum, key) => sum + (badges?.[key] ?? 0), 0)
                      : item.badgeKey
                        ? badges?.[item.badgeKey]
                        : undefined;
                    const badgeCount = typeof rawCount === 'number' && rawCount > 0 ? rawCount : 0;
                    const badgeLabel = badgeCount > 99 ? '99+' : String(badgeCount);

                    return (
                      <li key={item.link} className="group relative">
                        <Link
                          href={item.link}
                          onClick={handleNavClick}
                          className={clsx(
                            'relative flex items-center rounded-xl px-3 py-2.5 transition-all duration-200',
                            isActive
                              ? 'bg-sidebar-hover font-semibold text-white shadow-sm'
                              : 'hover:bg-sidebar-hover/60 text-neutral-300 hover:text-white',
                            compactDesktop ? 'justify-center' : 'gap-3',
                          )}
                        >
                          <div
                            className={clsx(
                              'shrink-0',
                              isActive
                                ? 'text-amber-400'
                                : 'text-neutral-400 group-hover:text-white',
                            )}
                          >
                            {item.svg}
                          </div>

                          {!compactDesktop && (
                            <span className="min-w-0 flex-1 truncate whitespace-nowrap">
                              {item.title}
                            </span>
                          )}

                          {badgeCount > 0 && !compactDesktop && (
                            <span
                              className="ml-auto inline-flex min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-[11px] leading-none font-bold text-neutral-950 tabular-nums"
                              aria-label={`Нових: ${badgeCount}`}
                            >
                              {badgeLabel}
                            </span>
                          )}

                          {badgeCount > 0 && compactDesktop && (
                            <span
                              className="absolute top-1 right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] leading-none font-bold text-neutral-950 tabular-nums shadow-sm"
                              aria-label={`Нових: ${badgeCount}`}
                            >
                              {badgeLabel}
                            </span>
                          )}
                        </Link>

                        {/* Hover tooltip for compact mode */}
                        {compactDesktop && (
                          <div className="pointer-events-none absolute top-1/2 left-full z-50 ml-3 hidden -translate-y-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-xl group-hover:block">
                            {badgeCount > 0 ? `${item.title} (${badgeCount})` : item.title}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>
      </div>

      {/* Bottom Footer Action Area */}
      <div className="mt-4 flex shrink-0 flex-col gap-1.5 border-t border-white/10 pt-4">
        {/* Return to store link */}
        <Link
          href="/"
          onClick={handleNavClick}
          className={clsx(
            'hover:bg-sidebar-hover group relative flex items-center rounded-xl px-3 py-2.5 text-sm font-medium text-neutral-400 transition-colors hover:text-white',
            compactDesktop ? 'justify-center' : 'gap-3',
          )}
        >
          <Store size={20} className="shrink-0 text-amber-400" />
          {!compactDesktop && <span className="truncate whitespace-nowrap">Перейти на сайт</span>}

          {compactDesktop && (
            <div className="pointer-events-none absolute top-1/2 left-full z-50 ml-3 hidden -translate-y-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-xl group-hover:block">
              Перейти на сайт
            </div>
          )}
        </Link>

        {/* Collapse / Expand Toggle Button (Desktop & Tablet only) */}
        {!isMobileDrawer && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className={clsx(
              'hover:bg-sidebar-hover group relative flex w-full cursor-pointer items-center rounded-xl px-3 py-2.5 text-left text-sm font-medium text-neutral-400 transition-colors hover:text-white',
              isCollapsed ? 'justify-center' : 'gap-3',
            )}
            title={isCollapsed ? 'Розгорнути сайдбар' : 'Згорнути сайдбар'}
          >
            {isCollapsed ? (
              <PanelLeftOpen
                size={20}
                className="shrink-0 text-neutral-400 group-hover:text-white"
              />
            ) : (
              <PanelLeftClose
                size={20}
                className="shrink-0 text-neutral-400 group-hover:text-white"
              />
            )}

            {!isCollapsed && <span className="truncate whitespace-nowrap">Згорнути</span>}

            {isCollapsed && (
              <div className="pointer-events-none absolute top-1/2 left-full z-50 ml-3 hidden -translate-y-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-white shadow-xl group-hover:block">
                Розгорнути сайдбар
              </div>
            )}
          </button>
        )}
      </div>
    </aside>
  );
};

function isSidebarItemActive(pathname: string, link: string): boolean {
  if (link === '/dashboard') {
    return (
      pathname === '/dashboard' ||
      pathname === '/dashboard/product/create' ||
      pathname.startsWith('/dashboard/product/create/') ||
      pathname === '/dashboard/product/edit' ||
      pathname.startsWith('/dashboard/product/edit/')
    );
  }
  return pathname === link || pathname.startsWith(`${link}/`);
}

export default Sidebar;
