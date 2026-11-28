import { requireOrderingStaff, lockOrderingRestaurant } from '@/lib/ordering-entitlement';
import 'server-only';
import mongoose from 'mongoose';
import { Order, Table, KitchenPrintState, Restaurant } from '@/models';
import { kitchenUnit, kitchenUnitKey } from '@/lib/kitchen-print';
import { StaffApiError } from '@/lib/staff-http';
import { unfinishedOrderStatuses, canTransition, statusChangeSchema } from '@/lib/order-flow';
import { objectIdSchema } from '@/lib/validators/common';
import { orderDto } from '@/lib/order-dto';
import { realtimeConfig, publishOrderChange } from '@/lib/realtime';
import { restaurantChannel } from '@/lib/realtime-channels';
import type { LiveOrdersSnapshot } from '@/types/live-orders';

export async function getRestaurantOrders(): Promise<LiveOrdersSnapshot> {
  const staff = await requireOrderingStaff();
  const restaurant = await Restaurant.findById(staff.restaurantId).select('kitchenPrintingEnabled').lean().orFail();
  const scope = { restaurantId: staff.restaurantId };
  const [active, history] = await Promise.all([
    Order.find({ ...scope, status: { $in: unfinishedOrderStatuses } }).sort({ createdAt: 1, _id: 1 }).lean(),
    Order.find({ ...scope, status: { $in: ['READY', 'SERVED', 'CANCELLED'] } }).sort({ updatedAt: -1, _id: -1 }).limit(100).lean(),
  ]);
  const all = [...active, ...history];
  const prints = await KitchenPrintState.find({ ...scope, unitId: { $in: all.map(order => order.preparationBatchId ?? order._id) } }).select('unitType unitId kitchenPrintCount kitchenPrintedAt').lean();
  const printStates = new Map(prints.map(state => [`${state.unitType}:${state.unitId}`, { count: state.kitchenPrintCount, printedAt: state.kitchenPrintedAt.toISOString() }]));
  const tables = await Table.find({ ...scope, _id: { $in: all.map(order => order.tableId) } }).select('_id tableNumber').lean();
  const numbers = new Map(tables.map(table => [String(table._id), table.tableNumber]));
  return { kitchenPrintingEnabled: restaurant.kitchenPrintingEnabled !== false, fetchedAt: new Date().toISOString(), realtime: realtimeConfig(restaurantChannel(staff.restaurantId)), orders: all.map(order => ({ ...orderDto(order), kitchenPrint: printStates.get(kitchenUnitKey(kitchenUnit({ id: String(order._id), preparationBatchId: order.preparationBatchId ? String(order.preparationBatchId) : undefined }))) ?? { count: 0, printedAt: null }, ...(order.tableId ? { tableId: String(order.tableId) } : {}), ...(order.preparationBatchId ? { preparationBatchId: String(order.preparationBatchId) } : {}), tableNumber: numbers.get(String(order.tableId)) ?? null, tableSessionId: order.tableSessionId ? String(order.tableSessionId) : null, ...(order.fulfillmentType === 'TAKEAWAY' ? { takeawaySessionId: String(order.takeawaySessionId), customerName: order.customerName ?? '', customerPhone: order.customerPhone ?? '' } : {}), updatedAt: order.updatedAt.toISOString(), notes: order.notes })) };
}
export async function updateOrderStatus(id: string, payload: unknown) {
  const staff = await requireOrderingStaff();
  const parsed = statusChangeSchema.safeParse(payload);
  if (!objectIdSchema.safeParse(id).success || !parsed.success) throw new StaffApiError('INVALID_REQUEST', 400);
  const { expectedStatus, status } = parsed.data;
  if (!canTransition(expectedStatus, status)) throw new StaffApiError('INVALID_TRANSITION', 422);
  const scope = { _id: id, restaurantId: staff.restaurantId };
  const timestamps = { ACCEPTED: 'acceptedAt', PREPARING: 'preparingAt', READY: 'readyAt', SERVED: 'servedAt', CANCELLED: 'cancelledAt' } as const;
  const stamp = status === 'NEW' ? {} : { [timestamps[status]]: new Date() };
  const order = await mongoose.connection.transaction(async session => {
    await lockOrderingRestaurant(staff.restaurantId, session, true);
    return Order.findOneAndUpdate({ ...scope, status: expectedStatus, preparationBatchId: { $exists: false } }, { $set: { status, ...stamp } }, { session, returnDocument: 'after', runValidators: true }).lean();
  });
  if (!order) {
    if (!await Order.exists(scope)) throw new StaffApiError('NOT_FOUND', 404);
    throw new StaffApiError('CONFLICT', 409);
  }
  await publishOrderChange(staff.restaurantId, String(order.takeawaySessionId ?? order.tableSessionId), 'order.status.updated', order.fulfillmentType === 'TAKEAWAY' ? 'TAKEAWAY' : 'TABLE');
  return orderDto(order);
}
