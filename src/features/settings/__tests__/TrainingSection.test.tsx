import { fireEvent, render, screen } from '@testing-library/react-native';
import { eq } from 'drizzle-orm';

import { db } from '@/data/db';
import { exerciseRepo } from '@/data/repositories/exerciseRepo';
import { DEFAULT_PLATES, settingsRepo } from '@/data/repositories/settingsRepo';
import { exercises } from '@/data/schema';
import { ExerciseEdit } from '@/features/exercises/ExerciseEdit';

import { TrainingSection } from '../TrainingSection';

jest.mock('@/data/db', () => ({
  db: jest
    .requireActual<typeof import('@/test/createTestDb')>('@/test/createTestDb')
    .createTestDb(),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), push: jest.fn() },
  Stack: { Screen: () => null },
}));

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('TrainingSection', () => {
  test('bar weight is saved (kg) and invalid values are ignored', async () => {
    await render(<TrainingSection />);
    await fireEvent.changeText(screen.getByTestId('settings-bar-weight'), '15');
    expect(settingsRepo.get(db, 'barWeightKg', 20)).toBe(15);
    await fireEvent.changeText(screen.getByTestId('settings-bar-weight'), '0');
    expect(settingsRepo.get(db, 'barWeightKg', 20)).toBe(15);
  });

  test('plate pairs can be changed; a new plate is added sorted, an existing one is re-enabled', async () => {
    await render(<TrainingSection />);
    await fireEvent.press(screen.getByTestId('plate-plus-25'));
    let plates = settingsRepo.get(db, 'plateInventory', []);
    expect(plates.find((p) => p.weightKg === 25)!.pairs).toBe(3);

    await fireEvent.changeText(screen.getByTestId('plate-new'), '0,5');
    await fireEvent.press(screen.getByTestId('plate-add'));
    plates = settingsRepo.get(db, 'plateInventory', []);
    expect(plates.map((p) => p.weightKg)).toEqual([25, 20, 15, 10, 5, 2.5, 1.25, 0.5]);
    expect(plates.at(-1)).toEqual({ weightKg: 0.5, pairs: 1 });
    expect(DEFAULT_PLATES).toHaveLength(7); // defaults are not mutated
  });

  test('increments: set per equipment, clear to fall back to the default', async () => {
    await render(<TrainingSection />);
    await fireEvent.changeText(screen.getByTestId('increment-barbell'), '5');
    expect(settingsRepo.get(db, 'defaultIncrements', {})).toEqual({ barbell: 5 });
    await fireEvent.changeText(screen.getByTestId('increment-machine'), '10');
    await fireEvent.changeText(screen.getByTestId('increment-barbell'), '');
    expect(settingsRepo.get(db, 'defaultIncrements', {})).toEqual({ machine: 10 });
  });

  test('auto-fill switch', async () => {
    await render(<TrainingSection />);
    await fireEvent(screen.getByTestId('settings-auto-fill'), 'valueChange', true);
    expect(settingsRepo.get(db, 'progressionAutoFill', false)).toBe(true);
  });
});

describe('exercise increment field', () => {
  test('built-in exercise: saved with the notes form, shown in the user unit', async () => {
    const id = db.select().from(exercises).where(eq(exercises.seedKey, 'bench_press')).get()!.id;
    await render(<ExerciseEdit id={id} />);
    await fireEvent.changeText(await screen.findByTestId('exercise-increment'), '1,25');
    await fireEvent.press(screen.getByTestId('exercise-save'));
    await flush();
    expect(db.select().from(exercises).where(eq(exercises.id, id)).get()!.weightIncrementKg).toBe(
      1.25,
    );
  });

  test('exercises without a load (duration) have no increment field', async () => {
    const id = db.select().from(exercises).where(eq(exercises.seedKey, 'plank')).get()!.id;
    await render(<ExerciseEdit id={id} />);
    await screen.findByTestId('exercise-notes-input');
    expect(screen.queryByTestId('exercise-increment')).toBeNull();
    expect(exerciseRepo).toBeDefined();
  });
});
