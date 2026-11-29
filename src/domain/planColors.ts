/** Plan color keys (workout_plans.color); the hex per scheme lives in src/ui/theme.ts. */
export const PLAN_COLOR_KEYS = [
  'orange',
  'lime',
  'emerald',
  'teal',
  'violet',
  'pink',
  'amber',
  'red',
] as const;
export type PlanColorKey = (typeof PLAN_COLOR_KEYS)[number];
