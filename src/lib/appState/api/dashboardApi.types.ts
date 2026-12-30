import { Order, SupportTicket, User } from '@/lib/types';

export interface GmcStatusType {
  configured: boolean;
  merchantId: string | null;
  serviceAccountEmail: string | null;
  lastSyncAt: string | null;
  totalSynced: number;
  lastError: string | null;
  apiVersion?: string;
}

export interface OrderStats {
  'очікує підтвердження': number;
  'очікує оплати': number;
  комплектується: number;
  відправлено: number;
  'замовлення виконано': number;
  'замовлення скасовано': number;
}

export interface UsersStatsData {
  total: number;
  b2b: number;
  b2c: number;
  notVerified: number;
}

export interface CreateUserPayload {
  firstName: string;
  lastName: string;
  surName: string;
  email: string;
  login: string;
  password: string;
  role?: 'user' | 'admin' | string;
  phone: string;
  edrpou?: string;
  about?: string;
  address?: string;
  isB2B?: 'true' | 'false' | boolean;
}

export type UpdateUserPayload = Omit<User, 'token' | 'createdAt' | 'updatedAt'> & {
  password?: string;
  about?: string;
  isB2B?: boolean;
};

export interface GetUsersParams {
  page?: number;
  q?: string;
  role?: 'user' | 'admin' | 'all' | string;
  isB2B?: boolean;
  isUserVerified?: boolean;
  isDeleted?: 'true' | 'false' | 'only' | string;
  limit?: number;
}

export interface GetUsersResponse {
  users: User[];
  totalPages: number;
  total: number;
}

export interface GetDashboardOrdersParams {
  page?: number;
  q?: string;
  limit?: number;
  type?: 'all' | 'retail' | 'b2b';
  isRetail?: boolean;
  status?: string;
  paymentStatus?: 'PAID' | 'UNPAID';
  dateFrom?: string;
  dateTo?: string;
}

export interface GetDashboardOrdersResponse {
  orders: Order[];
  totalPages: number;
  total?: number;
  stats: OrderStats;
}

export interface UpdateDashboardOrderPayload {
  orderId: number;
  updateOrder?: Partial<Order> | Record<string, unknown>;
  data?: Partial<Order> | Record<string, unknown>;
  isRetail?: boolean;
}

export interface GetSupportTicketsParams {
  q?: string;
  page?: number;
  limit?: number;
  isAnswered?: boolean;
}

export interface GetSupportTicketsResponse {
  tickets: SupportTicket[];
  totalPages: number;
  total?: number;
}

export interface UpdateSupportTicketPayload {
  ticketId: number;
  isAnswered: boolean;
  ticketNumber?: number;
}

export interface StatsDateRangeParams {
  page?: number;
  limit?: number;
  startDate?: Date | string;
  endDate?: Date | string;
}

export interface GmcSyncResponse {
  success: boolean;
  count: number;
  error?: string;
}

export type SyncServiceType = 'GOOGLE_MERCHANT' | 'PROMU_EXCEL' | 'ROZETKA' | 'HOTLINE';
export type SyncStatus = 'IN_PROGRESS' | 'SUCCESS' | 'PARTIAL' | 'FAILED';

export interface SyncLogUser {
  id: number;
  login: string;
  firstName?: string | null;
  lastName?: string | null;
}

export interface SyncLogItem {
  id: number;
  service: SyncServiceType;
  status: SyncStatus;
  totalItems: number;
  successItems: number;
  failedItems: number;
  errorMessage?: string | null;
  details?: Record<string, unknown> | null;
  durationMs?: number | null;
  triggeredBy: string;
  createdAt: string;
  user?: SyncLogUser | null;
}

export interface GetSyncLogsParams {
  service?: SyncServiceType;
  limit?: number;
}

export interface SystemSettingItem {
  id: number;
  key: string;
  value: unknown;
  description?: string | null;
  updatedAt: string;
  updatedBy?: SyncLogUser | null;
}

export interface FeedsStatusOverview {
  totalProducts: number;
  inStockProducts: number;
  eligibleWithBarcode: number;
  monomarketLastGeneratedAt: string | null;
  promLastGeneratedAt: string | null;
  cacheTtlMinutes?: number;
  monomarketWhitelistIps: string[];
}

export interface DashboardBadgesResponse {
  b2bOrdersPending: number;
  retailOrdersPending: number;
  openSupportTickets: number;
  pendingReviews: number;
}

export interface GlobalSearchProduct {
  id: number;
  article: string;
  name: string;
  image: string | null;
  price: number;
  priceRetailRecommendation: number | null;
  countInStock: number;
}

export interface GlobalSearchOrder {
  id: number;
  orderCode: string;
  isB2b: boolean;
  status: string;
  totalPrice: number;
  totalPriceUah: number | null;
  customerName: string;
  customerPhone: string | null;
}

export interface GlobalSearchUser {
  id: number;
  login: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  email: string | null;
  isB2b: boolean;
}

export interface GlobalSearchResponse {
  products: GlobalSearchProduct[];
  orders: GlobalSearchOrder[];
  users: GlobalSearchUser[];
}
