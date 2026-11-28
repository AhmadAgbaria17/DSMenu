import 'server-only';
import { cache } from 'react';
import { canUseOrdering } from '@/lib/plans';
import { redirect } from 'next/navigation';
import { Restaurant, Table, TableSession, Order, ServiceCall } from '@/models';
import { requireStaffSession } from '@/lib/staff-context';

export const getDashboardRestaurant = cache(async () => {
  const staff = await requireStaffSession();
  const restaurant = await Restaurant.findOne({ _id: staff.restaurantId, isActive: true }).select('name slug plan').lean();
  if (!restaurant) redirect('/login');
  return { name: restaurant.name, slug: restaurant.slug, orderingEnabled: canUseOrdering(restaurant.plan) };
});
// Accept no client-selected ID: authorization belongs inside the data service too.
export async function getDashboardOverview() {
  const staff = await requireStaffSession();
  const scope = { restaurantId: staff.restaurantId };
  const [activeTables, activeVisits, newOrders, serviceCalls] = await Promise.all([
    Table.countDocuments({ ...scope, isActive: true }),
    TableSession.countDocuments({ ...scope, mode: { $ne: 'MENU_ONLY' }, status: 'ACTIVE' }),
    Order.countDocuments({ ...scope, status: 'NEW' }),
    ServiceCall.countDocuments({ ...scope, status: { $in: ['PENDING', 'ACKNOWLEDGED'] } }),
  ]);
  return { activeTables, activeVisits, newOrders, serviceCalls };
}
