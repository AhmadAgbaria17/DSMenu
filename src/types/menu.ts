import type { LocalizedName } from './domain';

// Plain DTOs only: no ObjectIds, Dates, Mongoose documents or private fields.
export type PublicImage = { url: string };
export type PublicRestaurant = {
  orderingEnabled?: boolean;
  enabledLanguages?: import('./domain').Language[];
  id: string;
  slug: string;
  name: string;
  description: string;
  currency: string;
  logo: PublicImage | null;
  coverImage: PublicImage | null;
  primaryColor?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  googleMapsUrl?: string;
  instagramUrl?: string;
};
export type PublicTable = { id: string; tableNumber: number; label: string };
export type PublicCategory = LocalizedName & { id: string; sortOrder: number; image?: PublicImage | null };
export type PublicProduct = LocalizedName & {
  optionGroups?: import('@/lib/product-options').OptionGroup[];
  id: string;
  categoryId: string;
  descriptionAr: string;
  descriptionHe: string;
  descriptionEn: string;
  price: number;
  discountPrice?: number | null;
  image: PublicImage | null;
  isAvailable: boolean;
  allowCustomerNote?: boolean; isFeatured: boolean;
  sortOrder: number;
};
export type PublicMenu = {
  restaurant: PublicRestaurant;
  tables: PublicTable[];
  table: PublicTable | null;
  invalidTable: boolean;
  categories: PublicCategory[];
  products: PublicProduct[];
};
