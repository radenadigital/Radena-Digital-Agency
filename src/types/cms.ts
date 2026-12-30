import type { Timestamp } from 'firebase/firestore';

export type PublishStatus = 'published' | 'draft';
export type OrderStatus = 'pending' | 'paid' | 'completed' | 'cancelled';
export type UserRole = 'admin' | 'editor' | 'customer' | 'member';
export type UserStatus = 'active' | 'inactive';
export type CustomerSegment = 'Reguler' | 'VIP' | 'Korporat';
export type CouponDiscountType = 'percent' | 'fixed';
export type CouponStatus = 'active' | 'inactive';
export type InquiryStatus = 'new' | 'replied' | 'closed';
export type BonusAudience = 'buyers' | 'all';
export type BonusStatus = 'active' | 'inactive';

export interface Product {
  id: string;
  title: string;
  slug: string;
  category: string;
  price: number;
  comparePrice?: number;
  stock: number;
  shortDesc: string;
  description: string;
  imageUrl: string;
  featured: boolean;
  hasAccessLink?: boolean;
  sortOrder?: number;
  status: PublishStatus;
  authorId: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface ProductAccess {
  id: string;
  accessUrl: string;
  accessNote?: string;
  updatedAt?: Timestamp | string | null;
}

export interface ProductImageUpload {
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  dataUrl: string;
  sizeBytes: number;
}

export interface Article {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  content: string;
  imageUrl: string;
  authorName: string;
  readTimeMinutes: number;
  featured: boolean;
  status: PublishStatus;
  authorId: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface Order {
  id: string;
  orderCode: string;
  buyerUid: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  productId: string;
  productTitle: string;
  category: string;
  quantity: number;
  unitPrice: number;
  discountAmount?: number;
  couponCode?: string;
  totalAmount: number;
  monthKey: string;
  status: OrderStatus;
  deliveryUrl?: string;
  deliveryNote?: string;
  paymentNote?: string;
  hasPaymentProof?: boolean;
  paymentProofName?: string;
  paymentConfirmedAt?: Timestamp | string | null;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface PaymentProofUpload {
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  dataUrl: string;
  sizeBytes: number;
}

export interface PaymentProofDoc {
  orderId: string;
  buyerUid: string;
  fileName: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  dataUrl: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface UserProfile {
  id: string;
  displayName: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  photoUrl?: string;
  phone?: string;
  company?: string;
  segment?: CustomerSegment;
  notes?: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export type PromoBarTarget = 'products' | 'courses' | 'tools' | 'articles' | 'register';

export interface SiteSettings {
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroCtaText: string;
  aboutTitle: string;
  aboutBody: string;
  contactEmail: string;
  whatsappNumber?: string;
  paymentInfo?: string;
  promoBarEnabled?: boolean;
  promoBarText?: string;
  promoBarCode?: string;
  promoBarCtaLabel?: string;
  promoBarCtaTarget?: PromoBarTarget;
  updatedAt?: Timestamp | string | null;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface AnalyticsSummary {
  totalRevenue: number;
  totalOrders: number;
  completedCount: number;
  paidCount: number;
  pendingCount: number;
  cancelledCount: number;
  averageOrderValue: number;
  growthPercent: number;
  monthlySeries: Array<{
    monthKey: string;
    label: string;
    revenue: number;
    orders: number;
    target: number;
  }>;
  categoryBreakdown: Array<{
    category: string;
    revenue: number;
    orders: number;
  }>;
  statusBreakdown: Array<{
    name: string;
    value: number;
    color: string;
  }>;
}

export interface Coupon {
  id: string;
  code: string;
  title: string;
  discountType: CouponDiscountType;
  discountValue: number;
  targetCategory: string;
  minPurchase: number;
  maxUses: number;
  usedCount: number;
  status: CouponStatus;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface Inquiry {
  id: string;
  name: string;
  whatsapp?: string;
  email?: string;
  contact?: string;
  topic: string;
  message: string;
  status: InquiryStatus;
  adminNote?: string;
  senderUid?: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface ExtraBonus {
  id: string;
  title: string;
  category: string;
  description: string;
  accessUrl: string;
  accessNote?: string;
  audience: BonusAudience;
  status: BonusStatus;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export type CourseLevel = 'Pemula' | 'Menengah' | 'Semua Level';

export interface Course {
  id: string;
  title: string;
  slug: string;
  category: string;
  level: CourseLevel;
  instructor: string;
  duration?: string;
  lessonCount?: number;
  youtubeUrl: string;
  previewYoutubeUrl?: string;
  shortDesc: string;
  description: string;
  imageUrl: string;
  featured: boolean;
  status: PublishStatus;
  authorId: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export interface CoursePrivate {
  id: string;
  youtubeUrl: string;
  updatedAt?: Timestamp | string | null;
}

export interface CourseLesson {
  id: string;
  title: string;
  order: number;
  duration?: string;
  youtubeUrl: string;
  notes?: string;
  createdAt?: Timestamp | string | null;
  updatedAt?: Timestamp | string | null;
}

export type AppView =
  | 'home'
  | 'products'
  | 'courses'
  | 'portfolio'
  | 'tools'
  | 'articles'
  | 'my-orders'
  | 'about'
  | 'register'
  | 'faq'
  | 'disclaimer'
  | 'admin';
export type AdminTab =
  | 'overview'
  | 'member-home'
  | 'products'
  | 'courses'
  | 'articles'
  | 'coupons'
  | 'orders'
  | 'wa-followup'
  | 'access'
  | 'course-access'
  | 'aset-plus'
  | 'bonuses'
  | 'prompt-library'
  | 'bank-hook'
  | 'ai-directory'
  | 'inquiries'
  | 'users'
  | 'settings'
  | 'backup'
  | 'promo-studio'
  | 'image-generator';
