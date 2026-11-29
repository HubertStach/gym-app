/** Deep links opened by widget buttons (scheme "gymapp", routes in src/app/workout). */
export const LINK_ACTIVE = 'gymapp://workout/active';
export const linkStart = (planId: string) =>
  `gymapp://workout/start?planId=${encodeURIComponent(planId)}`;
