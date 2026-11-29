import { and, eq, inArray } from 'drizzle-orm';

import type { DateKey } from '@/domain/dates';

import { exercises } from '../schema';
import { templateById } from '../templates/programs';
import type { AppDb } from '../types';
import { planRepo } from './planRepo';
import { scheduleRepo } from './scheduleRepo';

export class TemplateNotFoundError extends Error {
  constructor(id: string) {
    super(`Program template not found: ${id}`);
    this.name = 'TemplateNotFoundError';
  }
}

export type AppliedTemplate = {
  planIds: string[];
  ruleId: string;
  /** seedKeys left out because the exercise is missing or hidden (archived). */
  skipped: string[];
};

const nameKey = (n: string) => n.trim().toLocaleLowerCase('pl');

/** "Push" taken → "Push (2)", then "Push (3)" … (comparison ignores case). */
function freeName(base: string, taken: Set<string>): string {
  let name = base;
  for (let n = 2; taken.has(nameKey(name)); n++) name = `${base} (${n})`;
  taken.add(nameKey(name));
  return name;
}

/**
 * Creates the template's plans (names made unique, missing / hidden exercises skipped and
 * reported) and one rotation rule over them, in a single transaction.
 */
function applyTemplate(
  db: AppDb,
  {
    templateId,
    weekdays,
    startDate,
    now = new Date(),
  }: { templateId: string; weekdays: readonly number[]; startDate: DateKey; now?: Date },
): AppliedTemplate {
  const template = templateById(templateId);
  if (!template) throw new TemplateNotFoundError(templateId);

  return db.transaction((tx) => {
    const wanted = [...new Set(template.plans.flatMap((p) => p.exercises.map((e) => e.seedKey)))];
    const usable = new Map(
      tx
        .select({ id: exercises.id, seedKey: exercises.seedKey })
        .from(exercises)
        .where(and(inArray(exercises.seedKey, wanted), eq(exercises.isArchived, false)))
        .all()
        .map((r) => [r.seedKey!, r.id]),
    );
    const skipped = wanted.filter((k) => !usable.has(k));
    const taken = new Set(planRepo.list(tx, { includeArchived: true }).map((p) => nameKey(p.name)));

    const planIds = template.plans.map((plan) => {
      const planId = planRepo.create(
        tx,
        { name: freeName(plan.name, taken), color: plan.color },
        now,
      );
      const items = plan.exercises.filter((e) => usable.has(e.seedKey));
      const rowIds = planRepo.addExercises(
        tx,
        planId,
        items.map((e) => usable.get(e.seedKey)!),
        now,
      );
      items.forEach((e, i) => {
        planRepo.updatePlanExercise(
          tx,
          rowIds[i]!,
          'reps' in e
            ? { targetSets: e.sets, repsMin: e.reps[0], repsMax: e.reps[1], restSec: e.rest }
            : {
                targetSets: e.sets,
                repsMin: null,
                repsMax: null,
                targetDurationSec: e.durationSec,
                restSec: e.rest,
              },
          now,
        );
      });
      return planId;
    });

    const ruleId = scheduleRepo.createRule(
      tx,
      {
        kind: 'rotation',
        planIds,
        weekdays: [...weekdays],
        startDate,
        endDate: null,
        isActive: true,
      },
      now,
    );
    return { planIds, ruleId, skipped };
  });
}

export const templateRepo = { applyTemplate };
