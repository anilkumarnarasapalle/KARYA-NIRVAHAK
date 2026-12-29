export type UserRole = 'customer' | 'vendor' | 'admin';
export type AdminPermission =
  | 'view_overview'
  | 'manage_orders'
  | 'manage_payments'
  | 'manage_shops'
  | 'manage_users'
  | 'manage_catalog'
  | 'manage_disputes'
  | 'manage_feedbacks'
  | 'manage_audit'
  | 'manage_settings';

export interface PlatformSettings {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  announcementText: string;
  serviceFeePercent: number;
  taxPercent: number;
  advancePercent: number;
  codHandlingFee: number;
  allowCustomerRegistration: boolean;
  allowVendorRegistration: boolean;
  autoVerifyNewShops: boolean;
}
export type LanguageCode = 'en' | 'hi' | 'te' | 'ta' | 'kn' | 'es';
export type ThemeMode = 'light' | 'dark';
export type ServiceType = 'rentals' | 'hall' | 'catering' | 'studio';
export type DietType = 'veg' | 'non_veg' | 'both';
export type ListingType = 'rental' | 'hall' | 'catering' | 'studio';

export interface StudioAddon {
  name: string;
  price: number;
}

export interface CateringTier {
  minGuests: number;
  pricePerMember: number;
}

export interface CateringDish {
  name: string;
  course: string;
  diet: 'veg' | 'non_veg';
  extraPerPlate?: number;
}

export type OrderStatus =
  | 'Order Placed'
  | 'Shop Accepted'
  | 'Items Being Prepared'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Event Completed'
  | 'Pickup Scheduled'
  | 'Items Returned'
  | 'Order Completed'
  | 'Cancelled'
  | 'Rejected';

export const ORDER_STATUS_PIPELINE: OrderStatus[] = [
  'Order Placed',
  'Shop Accepted',
  'Items Being Prepared',
  'Out for Delivery',
  'Delivered',
  'Event Completed',
  'Pickup Scheduled',
  'Items Returned',
  'Order Completed',
];

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  address: string;
  city: string;
  area: string;
  pincode: string;
  lat: number;
  lng: number;
  status: 'active' | 'suspended' | 'flagged';
  language?: LanguageCode;
  theme?: ThemeMode;
  emailNotifications?: boolean;
  smsNotifications?: boolean;
  phoneVerified?: boolean;
  emailVerified?: boolean;
  firebaseUid?: string | null;
  avatarUrl?: string | null;
  isSubAdmin?: boolean;
  isMainAdmin?: boolean;
  adminTitle?: string | null;
  adminPermissions?: AdminPermission[];
  createdAt: string;
}

export interface Shop {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  description: string;
  logoUrl: string;
  bannerUrl: string;
  galleryImages: string[];
  address: string;
  city: string;
  area: string;
  pincode: string;
  lat: number;
  lng: number;
  phone: string;
  email: string;
  openHours: string;
  deliveryAvailable: boolean;
  deliveryBaseCharge: number;
  deliveryPerKm: number;
  freeDeliveryAbove: number;
  responseTimeText: string;
  rating: number;
  reviewCount: number;
  popularityScore: number;
  verified: boolean;
  featured: boolean;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  temporaryClosed: boolean;
  cancellationPolicy: string;
  serviceTypes?: ServiceType[];
  cateringDietType?: DietType;
  bankAccountName?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  upiId?: string;
  distanceKm?: number;
  availableItemsCount?: number;
  categories?: string[];
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
}

export interface Product {
  id: string;
  shopId: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  images: string[];
  rentalPrice: number;
  pricingUnit: 'day' | 'event';
  securityDeposit: number;
  totalQuantity: number;
  maintenanceQuantity: number;
  damagedQuantity: number;
  availableQuantity: number;
  minQuantity: number;
  dimensions: string;
  size: string;
  capacity: string;
  color: string;
  material: string;
  deliveryCharge: number;
  setupAvailable: boolean;
  setupCharge: number;
  cancellationRules: string;
  rentalConditions: string;
  rating: number;
  reviewCount: number;
  bookingCount: number;
  featured: boolean;
  isAvailable: boolean;
  createdAt: string;
  // Multi-service fields (Hall & Catering)
  listingType?: ListingType;
  hallCapacity?: number;
  hallDiningCapacity?: number;
  hallAc?: boolean;
  hallParking?: boolean;
  hallRooms?: number;
  hallAmenities?: string[];
  cateringDiet?: DietType;
  cateringMenuItems?: CateringDish[];
  cateringTiers?: CateringTier[];
  studioCoverageTypes?: string[];
  studioHours?: string;
  studioTeamSize?: string;
  studioDeliverables?: string[];
  studioAddons?: StudioAddon[];
  // Joined fields
  shopName?: string;
  shopRating?: number;
  shopCity?: string;
  shopArea?: string;
  shopVerified?: boolean;
  categoryName?: string;
  categoryIcon?: string;
  distanceKm?: number;
  dateAvailableQty?: number;
}

export interface CartItem {
  id: string;
  userId: string;
  productId: string;
  shopId: string;
  quantity: number;
  eventDate: string;
  startDate: string;
  endDate: string;
  deliveryTime: string;
  pickupTime: string;
  specs: {
    length?: string;
    width?: string;
    height?: string;
    size?: string;
    capacity?: string;
    color?: string;
    notes?: string;
    includeSetup?: boolean;
    selectedDishes?: string[];
    mealSession?: string;
    hallSlot?: string;
    studioDuration?: string;
    studioFunctionType?: string;
    selectedAddons?: string[];
  };
  savedForLater: boolean;
  createdAt: string;
  product?: Product;
  shop?: Shop;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  shopId: string;
  status: OrderStatus;
  eventDate: string;
  deliveryDate: string;
  deliveryTime: string;
  pickupDate: string;
  pickupTime: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryPincode: string;
  customerPhone: string;
  customerName: string;
  rentalSubtotal: number;
  deliveryCharge: number;
  serviceCharge: number;
  setupCharge: number;
  codCharge?: number;
  taxAmount: number;
  discountAmount: number;
  securityDeposit: number;
  totalAmount: number;
  advancePaid: number;
  remainingAmount: number;
  paymentStatus: 'advance_paid' | 'cod_pending' | 'fully_paid' | 'refunded' | 'partially_refunded';
  paymentMethod: string;
  transactionRef: string;
  modificationRequest?: string | null;
  cancellationReason?: string | null;
  deliveryPersonName?: string | null;
  deliveryPersonPhone?: string | null;
  deliveryStatus?: string | null;
  returnStatus?: string | null;
  returnNotes?: string | null;
  returnImages?: string[];
  damageDeduction?: number;
  depositSettledAmount?: number;
  timeline: Array<{ status: string; timestamp: string; note: string }>;
  createdAt: string;
  updatedAt: string;
  items?: OrderItem[];
  shopName?: string;
  shopPhone?: string;
  shopAddress?: string;
  shopLogo?: string;
  hasReviewed?: boolean;
  userRating?: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  productImage: string;
  quantity: number;
  unitPrice: number;
  pricingUnit: 'day' | 'event';
  rentalDays: number;
  lineRentalTotal: number;
  lineDeposit: number;
  specs: Record<string, unknown>;
}

export interface Review {
  id: string;
  orderId: string;
  userId: string;
  shopId: string;
  productId?: string | null;
  shopRating: number;
  productRating: number;
  deliveryRating: number;
  overallRating: number;
  comment: string;
  images: string[];
  verifiedRental: boolean;
  vendorReply?: string | null;
  vendorRepliedAt?: string | null;
  userName?: string;
  productName?: string;
  createdAt: string;
}

export interface Message {
  id: string;
  threadId: string;
  senderId: string;
  receiverId: string;
  shopId: string;
  senderRole: UserRole;
  senderName: string;
  content: string;
  productRefId?: string | null;
  read: boolean;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order' | 'payment' | 'delivery' | 'return' | 'message' | 'system';
  link?: string | null;
  read: boolean;
  createdAt: string;
}

export interface Complaint {
  id: string;
  orderId?: string | null;
  userId: string;
  shopId?: string | null;
  type: 'damage_dispute' | 'late_delivery' | 'quality_issue' | 'refund_issue' | 'fake_account' | 'other';
  subject: string;
  description: string;
  evidenceImages: string[];
  status: 'open' | 'investigating' | 'resolved' | 'rejected';
  resolutionNote?: string | null;
  refundAdjustment?: number;
  userName?: string;
  shopName?: string;
  orderNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformFeedback {
  id: string;
  userId?: string | null;
  userName: string;
  userContact: string;
  category: string;
  rating: number;
  subject: string;
  message: string;
  pageUrl: string;
  status: 'new' | 'reviewed' | 'resolved';
  adminReply?: string | null;
  createdAt: string;
}

export interface UserLocation {
  city: string;
  area: string;
  mandal?: string;
  district?: string;
  state?: string;
  pincode: string;
  lat: number;
  lng: number;
  label: string;
}
