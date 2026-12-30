export interface Category {
  id: number;
  name: string;
  slug?: string | null;
  seoKeywords?: string | null;
  renderSort: number;
  count: number;
  parentId?: number | null;
  path?: string;
  showInMenu: boolean;
}

export interface Badge {
  id: number;
  name: string;
  backgroundColor: string;
  textColor: string;
  _count?: {
    products: number;
  };
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  article: string;
  description: string | null;
  price: number;
  priceBulk?: number;
  rrcSale?: number;
  enterPrice?: number;
  priceRetailRecommendation: number;
  characteristics: ProductCharacteristic[];
  countInStock: number;
  image: string;
  images?: string[];
  marketplaceImages?: string[];
  showOnMonomarket?: boolean;
  videoUrl?: string | null;
  warranty: number;
  sort: number;
  seoKeywords: string;
  barcode?: string;
  category: Category | null;
  mainCategory?: Category | null;
  categories?: Category[];
  badges?: Badge[];
  averageRating?: number;
  reviewCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: number;
  email: string;
  login: string;
  name: string;
  role: string;
  isVerified: boolean;
  firstName: string;
  lastName: string;
  surName: string;
  phone: string;
  edrpou: string;
  orders: [{ id: number; orderCode: string; status: string; totalPrice: number }];
  cart: object[];
  favorites: string[];
  token: string;
  address?: string;
  createdAt: string;
  updatedAt: string;
  password?: string;
  resetToken?: string;
  isB2B: boolean;
  isB2b?: boolean;
  deleted?: boolean;
  deletedAt?: string | null;
}

export enum OrderStatusEnum {
  PendingConfirmation = 'очікує підтвердження',
  PendingPayment = 'очікує оплати',
  BeingCompiled = 'комплектується',
  Shipped = 'відправлено',
  OrderCompleted = 'замовлення виконано',
  OrderCancelled = 'замовлення скасовано',
}

export type UserWithoutAuth = {
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  surName: string;
};

export type UserWithAuth = {
  login: string;
  userId: {
    id: number;
    email: string;
    role: string;
    firstName: string;
    lastName: string;
    surName: string;
    phone: string;
    edrpou: string;
  };
};

export interface Order {
  id: number;
  orderCode: string;
  isB2b?: boolean;
  user: UserWithoutAuth | UserWithAuth | null;
  guestEmail?: string | null;
  guestFirstName?: string | null;
  guestLastName?: string | null;
  guestSurName?: string | null;
  guestPhone?: string | null;
  usdRate?: number | string;
  products: {
    product: {
      id: number;
      name: string;
      barcode?: string | null;
    };
    quantity: number;
    price: number;
    totalPriceByOneProduct: number;
    priceUsd?: number;
    priceUah?: number;
    priceRrc?: number;
    id: number;
  }[];
  totalPrice: number;
  totalPriceUah?: number | string | null;
  status: OrderStatusEnum;
  isPaid: boolean;
  paymentMethod?: 'CASH' | 'CARD' | 'ENTERPRISE';
  paymentStatus?: 'PAID' | 'UNPAID';
  paymentUrl?: string;
  paymentInvoiceId?: string;
  comment: string;
  createdAt: string;
  updatedAt: string;
  shippingAddress?: string;
  declarationNumber: string;
}
export interface CurrencyRates {
  lastUpdate: string;
  USD: number;
  EUR: number;
}

export interface SupportTicket {
  id: number;
  name: string;
  email: string;
  phone: string;
  message: string;
  isAnswered: boolean;
  updatedAt: Date;
  createdAt: Date;
  ticketNumber: number;
}

export interface ProductAttribute {
  id: number;
  code: string;
  name: string;
  unit?: string | null;
  options?: string[] | null;
  isMultiple?: boolean;
}

export interface FilterAttribute extends ProductAttribute {
  activeValues: string[];
}

export interface ProductCharacteristic {
  code: string;
  name: string;
  value: string | string[];
  unit?: string | null;
  isMultiple?: boolean;
}

export interface CharacteristicState {
  code: string;
  name: string;
  value: string;
  unit: string;
  options?: string[];
}

export interface Review {
  id: number;
  productId: number;
  userId: number;
  rating: number;
  comment: string;
  pros?: string | null;
  cons?: string | null;
  images: string[];
  isVerifiedBuyer: boolean;
  isApproved: boolean;
  createdAt: string;
  updatedAt: string;
  product?: {
    id: number;
    name: string;
    article: string;
    slug: string;
    image: string;
  };
  user?: {
    id: number;
    firstName: string;
    lastName: string;
    email?: string;
  };
}

export interface ReviewStats {
  averageRating: number;
  totalCount: number;
  ratingBreakdown: {
    1: number;
    2: number;
    3: number;
    4: number;
    5: number;
  };
}

export interface CreateReviewData {
  productId: number;
  rating: number;
  comment: string;
  pros?: string;
  cons?: string;
  images?: File[];
}
