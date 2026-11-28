import { getDashboardRestaurant } from '@/lib/services/dashboard';
import { OrderingUnavailable } from '@/components/dashboard/ordering-unavailable';
import { requireStaffSession } from "@/lib/staff-context";
import { getRestaurantOrders } from "@/lib/services/staff-orders";
import { LiveOrders } from "@/components/dashboard/live-orders";
export default async function LiveOrdersPage() {
  const staff = await requireStaffSession();
  if (!(await getDashboardRestaurant()).orderingEnabled) return <OrderingUnavailable />;
  const initial = await getRestaurantOrders();
  return <LiveOrders initial={initial} restaurantId={staff.restaurantId} />;
}
