-- v2: workout_plans.color holds a palette key, not hex (mapping in DECISIONS.md, V0.3).
UPDATE workout_plans SET color = CASE upper(color)
  WHEN '#EF4444' THEN 'red'
  WHEN '#F97316' THEN 'orange'
  WHEN '#EAB308' THEN 'amber'
  WHEN '#22C55E' THEN 'emerald'
  WHEN '#14B8A6' THEN 'teal'
  WHEN '#3B82F6' THEN 'lime'
  WHEN '#8B5CF6' THEN 'violet'
  WHEN '#EC4899' THEN 'pink'
  ELSE 'orange'
END
WHERE color NOT IN ('orange','lime','emerald','teal','violet','pink','amber','red');
