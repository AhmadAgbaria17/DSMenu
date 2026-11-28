import 'server-only';
import type { ClientSession, Types } from 'mongoose';
import { Restaurant } from '@/models';
import { canUseOrdering } from './plans';
import { CustomerRequestError } from './customer-errors';
import { requireStaffApi, StaffApiError } from './staff-http';

export function requireCustomerOrdering(plan: unknown) {
  if (!canUseOrdering(plan)) throw new CustomerRequestError('ORDERING_DISABLED', 403);
}
export async function requireOrderingStaff() {
  const staff = await requireStaffApi();
  const restaurant = await Restaurant.findOne({ _id: staff.restaurantId, isActive: true }).select('plan').lean();
  if (!restaurant) throw new StaffApiError('NOT_FOUND', 404);
  if (!canUseOrdering(restaurant.plan)) throw new StaffApiError('ORDERING_DISABLED', 403);
  return staff;
}
// Share a write boundary with platform plan changes. An in-flight mutation either
// commits before downgrade or retries and observes the disabled entitlement.
export async function lockOrderingRestaurant(id: string | Types.ObjectId, session: ClientSession, staff = false) {
  const result = await Restaurant.updateOne({ _id: id, isActive: true, $or: [{ plan: 'ORDERING' }, { plan: { $exists: false } }] }, { $inc: { __v: 1 } }, { session, timestamps: false });
  if (!result.matchedCount) {
    if (staff) throw new StaffApiError('ORDERING_DISABLED', 403);
    throw new CustomerRequestError('ORDERING_DISABLED', 403);
  }
}
