import type { CurrencyCode } from '../data/sukabumi';

export type UserRole = 'customer' | 'merchant' | 'admin';
export type MerchantPhase = 'fase1_rajut' | 'fase2_umkm';
export type OrderStatus =
  | 'menunggu_pembayaran'
  | 'diproses_rajut'
  | 'siap_kirim'
  | 'dalam_pengiriman'
  | 'selesai'
  | 'dibatalkan';

export type BlogCategory =
  | 'Kegiatan'
  | 'Event'
  | 'Tips & Trik'
  | 'Pola'
  | 'Hakpen'
  | 'Benang'
  | 'Cerita Rajut';

export type GalleryCategory =
  | 'Tas Rajut'
  | 'Amigurumi'
  | 'Wearables'
  | 'Home Decor'
  | 'Granny Square'
  | 'Lainnya';

export interface AppSettings {
  id: string;
  enableMarketplace: boolean;
  enableMultiUmkmPhase2: boolean;
  enableGeoRadius25km: boolean;
  enableOrdersTracking: boolean;
  enableAiChatbot: boolean;
  updatedAt: string;
}

export type MembershipStatus = 'unregistered' | 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  uid: string;
  displayName: string;
  email?: string;
  phone?: string;
  logoUrl?: string;
  bio?: string;
  role: UserRole;
  membershipStatus?: MembershipStatus;
  membershipNote?: string;
  kecamatan?: string;
  lat?: number;
  lng?: number;
  points: number;
  preferredCurrency?: CurrencyCode;
  createdAt: string;
  updatedAt: string;
}

export interface GalleryItem {
  id: string;
  authorId: string;
  authorName: string;
  authorLogoUrl?: string;
  title: string;
  category: GalleryCategory;
  yarnInfo?: string;
  hookSize?: string;
  caption?: string;
  imageUrl: string;
  likesCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Merchant {
  id: string;
  ownerId: string;
  name: string;
  logoUrl?: string;
  phase: MerchantPhase;
  category: string;
  kecamatan: string;
  address?: string;
  lat: number;
  lng: number;
  whatsapp: string;
  bio?: string;
  verified: boolean;
  commissionRate: number;
  balanceAvailable: number;
  totalRevenue: number;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  merchantId: string;
  ownerId: string;
  merchantName: string;
  title: string;
  description?: string;
  category: string;
  phase: MerchantPhase;
  priceIdr: number;
  stock: number;
  minStockAlert: number;
  isCustomPreOrder: boolean;
  preOrderDays?: number;
  weightGram: number;
  imageUrl?: string;
  kecamatan: string;
  lat: number;
  lng: number;
  ratingAvg?: number;
  reviewCount?: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BlogPost {
  id: string;
  authorId: string;
  authorName: string;
  authorLogoUrl?: string;
  category: BlogCategory;
  title: string;
  excerpt: string;
  content: string;
  coverImage?: string;
  readMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone?: string;
  customerAddress?: string;
  merchantId: string;
  merchantOwnerId: string;
  merchantName?: string;
  productId: string;
  productTitle: string;
  quantity: number;
  currency: CurrencyCode;
  subtotalIdr: number;
  shippingIdr: number;
  discountIdr: number;
  pointsUsed: number;
  totalIdr: number;
  platformCommissionIdr: number;
  merchantNetIdr: number;
  couponCode?: string;
  paymentMethod: string;
  paymentStatus: 'pending' | 'paid' | 'refunded';
  courierName: string;
  distanceKm: number;
  orderStatus: OrderStatus;
  customNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  productId: string;
  merchantId: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountPercent: number;
  maxDiscountIdr: number;
  minOrderIdr: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Payout {
  id: string;
  merchantId: string;
  ownerId: string;
  merchantName: string;
  amountIdr: number;
  bankName: string;
  accountNumber: string;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: 'order' | 'promo' | 'stock' | 'system';
  read: boolean;
  createdAt: string;
}

export interface ShippingOption {
  id: string;
  courierName: string;
  partner: string;
  etaText: string;
  costIdr: number;
  available: boolean;
  description: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  customNotes: string;
}
