import { TableSession } from '@/models';

// Run with old application writers stopped. Preserve every visit and its code;
// only label legacy visits, then replace the old cross-mode uniqueness rule.
export async function migrateTableSessionIndexes() {
  await TableSession.collection.updateMany({ mode: { $exists: false } }, { $set: { mode: 'ORDERING' } });
  await TableSession.createIndexes();
  const indexes = await TableSession.collection.indexes();
  const legacy = indexes.find(index => index.name === 'restaurantId_1_tableId_1');
  if (legacy?.unique && legacy.partialFilterExpression?.status === 'ACTIVE') {
    await TableSession.collection.dropIndex(legacy.name!);
  }
}
