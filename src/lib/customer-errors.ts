import type { CustomerErrorCode } from '@/types/orders';

export class CustomerRequestError extends Error {
  constructor(public code: CustomerErrorCode, public status = 400, public itemIds?: string[]) { super(code); }
}
export function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}
export function isLegacyTableSessionConflict(error: unknown): boolean {
  if (!isDuplicateKey(error) || typeof error !== 'object' || error === null || !('keyPattern' in error)) return false;
  const key = error.keyPattern;
  return typeof key === 'object' && key !== null && Object.keys(key).length === 2
    && 'restaurantId' in key && key.restaurantId === 1 && 'tableId' in key && key.tableId === 1;
}
