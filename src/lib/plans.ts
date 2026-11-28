export const restaurantPlans = ['MENU_ONLY', 'ORDERING'] as const;
export type RestaurantPlan = typeof restaurantPlans[number];
export const monthlyPlanPrices: Record<RestaurantPlan, number> = { MENU_ONLY: 10000, ORDERING: 15000 };
// Only the absent legacy field inherits ordering. Unknown values fail closed.
export function canUseOrdering(plan: unknown): boolean { return plan === undefined || plan === 'ORDERING'; }
export function restaurantPlan(plan: RestaurantPlan | null | undefined): RestaurantPlan { return plan ?? 'ORDERING'; }
export function isTableAccessCodeRequired(plan: unknown, enabled: boolean | undefined): boolean {
  return canUseOrdering(plan) && enabled !== false;
}
// Separate credentials/visits prevent a menu-only scan from joining a protected
// ordering visit after a plan upgrade. Missing legacy mode means ORDERING.
export function tableSessionMode(plan: unknown): RestaurantPlan { return canUseOrdering(plan) ? 'ORDERING' : 'MENU_ONLY'; }
export function tableSessionScope(plan: unknown) {
  return { mode: canUseOrdering(plan) ? { $ne: 'MENU_ONLY' as const } : 'MENU_ONLY' as const };
}
