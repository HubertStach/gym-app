# GymApp — plan implementacji (dla agenta AI)

> **Cel dokumentu:** kompletna specyfikacja + plan krok po kroku dla agenta AI (Claude Code / Cursor / Codex itp.), który zbuduje mobilną aplikację do śledzenia progresu na siłowni.
> Agent wykonuje zadania **po kolei** (T0.1 → T8.6), każde zamyka zielonymi testami i commitem.
> Stan wiedzy o wersjach: listopad 2026 (Expo SDK 58, React Native 0.88).

---

## 0. Instrukcja dla agenta (przeczytaj najpierw)

### 0.1 Zasady pracy
1. **Jedno zadanie naraz.** Realizuj zadania w kolejności z sekcji 9. Nie zaczynaj kolejnego, dopóki bieżące nie spełnia wszystkich kryteriów akceptacji.
2. **Po każdym zadaniu** uruchom: `npm run typecheck && npm run lint && npm test`. Wszystko musi przejść.
3. **Commit po każdym zadaniu**: `feat(T3.2): edytor własnego ćwiczenia` (Conventional Commits, ID zadania w nawiasie).
4. **Aktualizuj `PROGRESS.md`** (checklista zadań — zaznacz `[x]`, dopisz krótką notatkę, jeśli coś odbiega od planu).
5. **Niejasność?** Wybierz najprostsze rozwiązanie zgodne z planem, zapisz decyzję w `DECISIONS.md` (data, problem, decyzja, powód) i kontynuuj. Nie zatrzymuj się na pytania, chyba że decyzja jest nieodwracalna (np. usunięcie danych użytkownika).
6. **Zależności:** pakiety natywne/Expo instaluj wyłącznie przez `npx expo install <pkg>` (dobiera wersje zgodne z SDK). Po instalacji: `npx expo-doctor`. Nie dodawaj bibliotek spoza sekcji 2 bez wpisu w `DECISIONS.md`.
7. **Nie rozszerzaj zakresu.** Funkcje z sekcji 11 („Poza MVP”) są zakazane, dopóki wszystkie zadania T0–T8 nie są ukończone.

### 0.2 Twarde reguły architektury (nie łam ich)
- **Ekrany nie importują `drizzle-orm` ani `db`.** Dostęp do danych tylko przez `src/data/repositories/*` (zapis) i `src/data/hooks/*` (odczyt reaktywny).
- **Logika domenowa = czyste funkcje** w `src/domain/*` (bez React, bez DB, bez `Date.now()` wewnątrz — czas przekazywany parametrem). Każda funkcja domenowa ma testy jednostkowe.
- **Jednostki wewnętrznie: kg, cm, sekundy, metry.** Konwersja na lb tylko w warstwie prezentacji (`src/domain/units.ts`).
- **Daty kalendarzowe jako string `YYYY-MM-DD` w czasie lokalnym** („date key”). Znaczniki czasu (start/koniec treningu) jako `integer` ms epoch. Nigdy nie używaj `toISOString().slice(0,10)` do date key (błąd strefy czasowej!) — tylko `toDateKey()` z `src/domain/dates.ts`.
- **ID:** UUID v4 jako `text` (`expo-crypto` → `randomUUID()`), żeby w przyszłości dało się dodać synchronizację.
- **Zmiana schematu = nowa migracja** (`npm run db:generate`). Nigdy nie edytuj wygenerowanych już migracji.
- **Teksty UI po polsku** w `src/i18n/pl.ts` (jeden obiekt, klucze zagnieżdżone). Żadnych stringów UI wpisanych bezpośrednio w komponentach.
- **Liczby dziesiętne:** użytkownik może wpisać `82,5` lub `82.5` — zawsze parsuj przez `parseDecimal()`.
- **Historia jest niezmienna względem planów:** edycja/usunięcie planu nie może zmienić zapisanych treningów (sesja przechowuje snapshot).

### 0.3 Definition of Done (każde zadanie)
- [ ] Kryteria akceptacji zadania spełnione.
- [ ] `typecheck`, `lint`, `test` zielone; nowe funkcje domenowe/repozytoria mają testy.
- [ ] Brak `any` (poza uzasadnionymi przypadkami z komentarzem), brak `console.log`.
- [ ] Stany puste, ładowania i błędów obsłużone na nowych ekranach.
- [ ] `PROGRESS.md` zaktualizowany, commit wykonany.

---

## 1. Opis produktu

Aplikacja mobilna (Android + iOS), działająca **offline** (dane lokalnie na telefonie), do:
1. **Profilu użytkownika** — imię, płeć, data urodzenia, wzrost, cel; historia pomiarów ciała (waga, % tłuszczu, obwody).
2. **Katalogu ćwiczeń** — wbudowane ćwiczenia + własne; każde ma przypisane partie mięśniowe (główne/pomocnicze) i **typ rejestracji** (ciężar+powtórzenia, masa ciała+powtórzenia, czas, dystans+czas).
3. **Planów treningowych** — wiele planów (Push/Pull/Legs, A/B/C…), każdy z listą ćwiczeń i celami (serie, zakres powtórzeń, ciężar, przerwa).
4. **Rejestrowania treningu** — odhaczanie serii, wpis ciężaru i powtórzeń, podpowiedź „poprzednio”, timer przerwy, podsumowanie z rekordami.
5. **Kalendarza** — rozplanowanie planów na dni (cyklicznie tygodniowo lub rotacyjnie A→B→C), pojedyncze treningi, pomijanie; status wykonany/opuszczony.
6. **Analityki** — progres siłowy (szacowany 1RM, najlepsza seria, objętość), waga ciała (trend + średnia 7-dniowa), objętość na partię mięśniową, regularność.

---

## 2. Stos technologiczny (decyzje)

| Obszar | Wybór | Dlaczego |
|---|---|---|
| Framework | **React Native + Expo (SDK 58, aktualne stabilne)** | Jedna baza kodu na Android/iOS, szybkie testy na telefonie (Expo Go / dev build), EAS Build do sklepów. TypeScript/React to ekosystem, w którym agenci AI generują najlepszy kod; Expo udostępnia też oficjalne „skills” dla agentów. |
| Język | **TypeScript (strict)** | Typy złapią większość błędów agenta przed uruchomieniem. |
| Nawigacja | **Expo Router** (file-based, taby + modale/form sheets) | Standard w Expo, struktura plików = mapa ekranów (łatwa dla agenta). |
| Baza danych | **expo-sqlite + Drizzle ORM + drizzle-kit** | Lokalna, relacyjna (idealna do zapytań analitycznych), typowane zapytania, generowane migracje, `useLiveQuery` (UI odświeża się sam po zmianie danych). |
| Stan UI | **Zustand** | Tylko stan efemeryczny (timer przerwy, wynik pickera). Dane trwałe zawsze w SQLite. |
| Formularze | **react-hook-form + zod** | Walidacja deklaratywna; schematy zod reużyte przy imporcie backupu. |
| Stylowanie | **StyleSheet + własne tokeny motywu + mały UI kit** (`src/ui`) | Zero konfiguracji build-time, brak ryzyka niezgodności wersji (NativeWind v4 stabilny jest na Tailwind 3, v5 dopiero w RC). Agent pracuje na kilku przewidywalnych komponentach. |
| Ikony | `@expo/vector-icons` (MaterialCommunityIcons) | Wbudowane w Expo. |
| Wykresy | **react-native-gifted-charts** (+ `react-native-svg`, `expo-linear-gradient`) | Line/bar/area bez Skia, prosty API. |
| Kalendarz | **react-native-calendars** (`Calendar` z `markingType="multi-dot"`) | Dojrzały, czysty JS, lokalizacja PL. |
| Daty | **date-fns** (+ locale `pl`) | Funkcyjne, tree-shakable, łatwe do testowania. |
| Listy | `@shopify/flash-list` | Wydajne długie listy (historia, katalog). |
| Natywne drobiazgi | `expo-crypto` (UUID), `expo-haptics`, `expo-keep-awake`, `expo-notifications`, `expo-file-system`, `expo-sharing`, `expo-document-picker` | Timer, wibracje, ekran nie gaśnie w trakcie treningu, przypomnienia, backup. |
| Testy | **Jest (`jest-expo`) + React Native Testing Library**; repozytoria testowane na **better-sqlite3 in-memory**; E2E: **Maestro** | Domena i dane testowalne bez telefonu. |
| Jakość | ESLint (`eslint-config-expo`), Prettier | — |
| Build | **EAS Build** (profile: development, preview → APK, production) | — |

**Świadomie odrzucone:**
- *Flutter* — równie dobry technicznie, ale agenci AI mają mniej kontekstu/przykładów; Dart to dodatkowy język.
- *Backend (Supabase/Firebase) w MVP* — niepotrzebny: dane jednej osoby, siłownia często bez zasięgu, zero kosztów, prywatność. Schemat z UUID pozwala dodać sync później (sekcja 11).
- *Realm/WatermelonDB* — cięższe; SQLite + Drizzle wystarcza i jest lepiej znany agentom.

---

## 3. Architektura i struktura katalogów

```
gym-app/
├─ AGENTS.md                 # reguły dla agenta (kopia sekcji 0) — patrz sekcja 12
├─ PROGRESS.md               # checklista zadań
├─ DECISIONS.md              # dziennik decyzji
├─ app.json / eas.json
├─ drizzle.config.ts
├─ drizzle/                  # wygenerowane migracje (NIE edytować ręcznie)
├─ metro.config.js           # + obsługa plików .sql
├─ babel.config.js           # + babel-plugin-inline-import dla .sql
├─ maestro/                  # scenariusze E2E (.yaml)
└─ src/
   ├─ app/                   # Expo Router — tylko ekrany i layouty (cienkie!)
   ├─ features/              # komponenty i logika per funkcja
   │  ├─ profile/  ├─ body/  ├─ exercises/  ├─ plans/
   │  ├─ workout/  ├─ calendar/  ├─ analytics/  └─ settings/
   ├─ domain/                # czyste funkcje + typy (100% testowane)
   │  ├─ dates.ts  units.ts  oneRepMax.ts  load.ts  stats.ts
   │  ├─ records.ts  muscleVolume.ts  schedule.ts  bodyMetrics.ts
   │  └─ __tests__/
   ├─ data/
   │  ├─ db.ts               # otwarcie bazy, PRAGMA, instancja drizzle
   │  ├─ schema.ts           # schemat Drizzle (sekcja 4)
   │  ├─ types.ts            # typy wywnioskowane ($inferSelect/$inferInsert)
   │  ├─ seed/               # muscleGroups.ts, exercises.ts, runSeed.ts
   │  ├─ repositories/       # zapis + złożone odczyty (funkcje przyjmujące db)
   │  ├─ hooks/              # useLiveQuery opakowane w hooki dla ekranów
   │  └─ __tests__/          # testy repozytoriów (better-sqlite3)
   ├─ stores/                # zustand: workoutUiStore, pickerStore
   ├─ ui/                    # theme.ts + komponenty bazowe
   ├─ i18n/pl.ts
   └─ test/                  # helpery testowe (createTestDb, fabryki danych)
```

**Przepływ danych:** `Ekran (src/app)` → `komponent feature` → `hook (src/data/hooks)` → `useLiveQuery(drizzle)`; akcje → `repository.fn(db, input)` → SQLite → `useLiveQuery` sam odświeża UI. Obliczenia (1RM, PR, harmonogram) → `src/domain`.

**Typ bazy wspólny dla aplikacji i testów:**
```ts
// src/data/types.ts
import type { BaseSQLiteDatabase } from 'drizzle-orm/sqlite-core';
import type * as schema from './schema';
export type AppDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>;
```
Repozytoria przyjmują `db: AppDb`, więc w aplikacji dostają instancję `drizzle-orm/expo-sqlite`, a w testach `drizzle-orm/better-sqlite3` (obie są synchroniczne). Jeśli typy się nie zgadzają w danej wersji Drizzle — poluzuj generyk drugiego parametru i zapisz to w `DECISIONS.md`.

---

## 4. Model danych (schemat Drizzle)

Plik `src/data/schema.ts`. Wszystkie tabele w `snake_case`, pola w TS w `camelCase`.

```ts
import { sqliteTable, text, integer, real, primaryKey, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

const ts = (name: string) => integer(name, { mode: 'timestamp_ms' });
const bool = (name: string) => integer(name, { mode: 'boolean' });

// ---------- Profil i ustawienia ----------
export const userProfile = sqliteTable('user_profile', {
  id: text('id').primaryKey(),                        // pojedynczy wiersz
  name: text('name').notNull(),
  sex: text('sex', { enum: ['male', 'female', 'other'] }),
  birthDate: text('birth_date'),                      // YYYY-MM-DD
  heightCm: real('height_cm'),
  goal: text('goal', { enum: ['strength', 'hypertrophy', 'fat_loss', 'general'] }),
  createdAt: ts('created_at').notNull(),
  updatedAt: ts('updated_at').notNull(),
});

export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),                      // np. 'weightUnit', 'defaultRestSec', 'seedVersion', 'weekStartsOn', 'theme'
  value: text('value').notNull(),                     // JSON
});

export const bodyMeasurements = sqliteTable('body_measurements', {
  id: text('id').primaryKey(),
  date: text('date').notNull(),                       // YYYY-MM-DD, jeden wpis na dzień (upsert)
  weightKg: real('weight_kg'),
  bodyFatPct: real('body_fat_pct'),
  waistCm: real('waist_cm'),
  chestCm: real('chest_cm'),
  hipsCm: real('hips_cm'),
  armCm: real('arm_cm'),
  thighCm: real('thigh_cm'),
  note: text('note'),
  createdAt: ts('created_at').notNull(),
}, (t) => [uniqueIndex('body_measurements_date_uq').on(t.date)]);

// ---------- Ćwiczenia ----------
export const muscleGroups = sqliteTable('muscle_groups', {
  id: text('id').primaryKey(),                        // klucz, np. 'chest'
  namePl: text('name_pl').notNull(),
  region: text('region', { enum: ['upper', 'lower', 'core', 'other'] }).notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const exercises = sqliteTable('exercises', {
  id: text('id').primaryKey(),
  seedKey: text('seed_key'),                          // tylko dla wbudowanych; null dla własnych
  name: text('name').notNull(),
  trackingType: text('tracking_type', {
    enum: ['weight_reps', 'bodyweight_reps', 'duration', 'distance_duration'],
  }).notNull(),
  equipment: text('equipment', {
    enum: ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'other'],
  }).notNull(),
  isCustom: bool('is_custom').notNull().default(false),
  isArchived: bool('is_archived').notNull().default(false),
  notes: text('notes'),
  createdAt: ts('created_at').notNull(),
  updatedAt: ts('updated_at').notNull(),
}, (t) => [uniqueIndex('exercises_seed_key_uq').on(t.seedKey)]);

export const exerciseMuscles = sqliteTable('exercise_muscles', {
  exerciseId: text('exercise_id').notNull().references(() => exercises.id, { onDelete: 'cascade' }),
  muscleGroupId: text('muscle_group_id').notNull().references(() => muscleGroups.id),
  role: text('role', { enum: ['primary', 'secondary'] }).notNull(),
}, (t) => [primaryKey({ columns: [t.exerciseId, t.muscleGroupId] })]);

// ---------- Plany ----------
export const workoutPlans = sqliteTable('workout_plans', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description'),
  color: text('color').notNull(),                     // hex z palety w theme.ts
  sortOrder: integer('sort_order').notNull(),
  isArchived: bool('is_archived').notNull().default(false),
  createdAt: ts('created_at').notNull(),
  updatedAt: ts('updated_at').notNull(),
});

export const planExercises = sqliteTable('plan_exercises', {
  id: text('id').primaryKey(),
  planId: text('plan_id').notNull().references(() => workoutPlans.id, { onDelete: 'cascade' }),
  exerciseId: text('exercise_id').notNull().references(() => exercises.id),
  sortOrder: integer('sort_order').notNull(),
  targetSets: integer('target_sets').notNull().default(3),
  repsMin: integer('reps_min'),                       // dla *_reps
  repsMax: integer('reps_max'),
  targetWeightKg: real('target_weight_kg'),           // opcjonalnie
  targetDurationSec: integer('target_duration_sec'),  // dla duration
  restSec: integer('rest_sec').notNull().default(120),
  notes: text('notes'),
}, (t) => [index('plan_exercises_plan_idx').on(t.planId)]);

// ---------- Harmonogram ----------
export const scheduleRules = sqliteTable('schedule_rules', {
  id: text('id').primaryKey(),
  kind: text('kind', { enum: ['weekly', 'rotation'] }).notNull(),
  planIds: text('plan_ids', { mode: 'json' }).$type<string[]>().notNull(),  // weekly: [1 plan]; rotation: [A,B,C…]
  weekdays: text('weekdays', { mode: 'json' }).$type<number[]>().notNull(), // ISO: 1=pon … 7=nd
  startDate: text('start_date').notNull(),
  endDate: text('end_date'),
  isActive: bool('is_active').notNull().default(true),
  createdAt: ts('created_at').notNull(),
});

export const scheduleEntries = sqliteTable('schedule_entries', {
  id: text('id').primaryKey(),
  date: text('date').notNull(),
  kind: text('kind', { enum: ['add', 'skip'] }).notNull(), // add = jednorazowy trening; skip = anuluj wystąpienie reguły
  planId: text('plan_id').references(() => workoutPlans.id, { onDelete: 'cascade' }), // dla add
  ruleId: text('rule_id').references(() => scheduleRules.id, { onDelete: 'cascade' }), // dla skip
  note: text('note'),
}, (t) => [index('schedule_entries_date_idx').on(t.date)]);

// ---------- Treningi (historia) ----------
export const workoutSessions = sqliteTable('workout_sessions', {
  id: text('id').primaryKey(),
  planId: text('plan_id').references(() => workoutPlans.id, { onDelete: 'set null' }),
  planNameSnapshot: text('plan_name_snapshot'),       // nazwa planu w chwili treningu
  date: text('date').notNull(),                       // YYYY-MM-DD (do kalendarza)
  startedAt: ts('started_at').notNull(),
  finishedAt: ts('finished_at'),                      // null = trening w toku
  bodyweightKg: real('bodyweight_kg'),                // snapshot (do ćwiczeń z masą ciała)
  notes: text('notes'),
}, (t) => [index('workout_sessions_date_idx').on(t.date)]);

export const sessionExercises = sqliteTable('session_exercises', {
  id: text('id').primaryKey(),
  sessionId: text('session_id').notNull().references(() => workoutSessions.id, { onDelete: 'cascade' }),
  exerciseId: text('exercise_id').notNull().references(() => exercises.id),
  planExerciseId: text('plan_exercise_id'),           // bez FK — plan może zniknąć
  sortOrder: integer('sort_order').notNull(),
  restSec: integer('rest_sec'),
  targetRepsMin: integer('target_reps_min'),          // snapshot celów
  targetRepsMax: integer('target_reps_max'),
  notes: text('notes'),
}, (t) => [
  index('session_exercises_session_idx').on(t.sessionId),
  index('session_exercises_exercise_idx').on(t.exerciseId),
]);

export const setEntries = sqliteTable('set_entries', {
  id: text('id').primaryKey(),
  sessionExerciseId: text('session_exercise_id').notNull().references(() => sessionExercises.id, { onDelete: 'cascade' }),
  setIndex: integer('set_index').notNull(),
  kind: text('kind', { enum: ['warmup', 'working'] }).notNull().default('working'),
  // weight_reps: ciężar; bodyweight_reps: obciążenie dodatkowe (+) lub asysta (−), domyślnie 0
  weightKg: real('weight_kg'),
  reps: integer('reps'),
  durationSec: integer('duration_sec'),
  distanceM: real('distance_m'),
  rpe: real('rpe'),
  isCompleted: bool('is_completed').notNull().default(false),
  completedAt: ts('completed_at'),
}, (t) => [index('set_entries_session_exercise_idx').on(t.sessionExerciseId)]);
```

**Reguły danych:**
- Do analityki liczą się tylko serie `isCompleted = true` i `kind = 'working'` z sesji z `finishedAt != null`.
- Ćwiczenie wbudowane: nie można usunąć, można zarchiwizować (ukryć). Własne: usunąć, jeśli nieużyte w historii; w przeciwnym razie tylko archiwizacja.
- Ćwiczenie musi mieć ≥ 1 partię `primary`.
- Usunięcie planu: kasuje `plan_exercises` i powiązane reguły/wpisy kalendarza; sesje zostają (`planId = null`, nazwa w snapshocie).
- Maks. jedna sesja z `finishedAt = null` naraz.

---

## 5. Logika domenowa (czyste funkcje, `src/domain`)

Każda funkcja ma testy w `src/domain/__tests__/`. Sygnatury (agent może doprecyzować typy, ale nie zmieniać semantyki):

```ts
// dates.ts
toDateKey(d: Date): string                         // lokalny YYYY-MM-DD
fromDateKey(key: string): Date                     // lokalna północ
addDaysKey(key: string, n: number): string
isoWeekday(key: string): 1|2|3|4|5|6|7
rangeKeys(from: string, to: string): string[]      // włącznie
startOfWeekKey(key: string, weekStartsOn: 1|7): string

// units.ts
parseDecimal(input: string): number | null         // "82,5" → 82.5; "" → null; "abc" → null
kgToLb(kg: number): number; lbToKg(lb: number): number
formatWeight(kg: number, unit: 'kg'|'lb'): string  // "82,5 kg" (format PL, max 2 miejsca)
roundToIncrement(value: number, inc: number): number

// oneRepMax.ts
estimate1RM(weightKg: number, reps: number): number | null
//  Epley: w * (1 + reps/30); reps=1 → w; reps<=0 lub w<=0 → null; reps>12 → wynik + flaga niskiej wiarygodności (zwróć obiekt lub osobną funkcję isReliable)

// load.ts
effectiveLoadKg(trackingType, set: {weightKg?: number|null}, bodyweightKg: number|null): number | null
//  weight_reps → weightKg; bodyweight_reps → bodyweightKg + (weightKg ?? 0) (null jeśli brak wagi ciała); pozostałe → null

// stats.ts
setVolumeKg(set, trackingType, bodyweightKg): number         // load × reps (0 gdy brak)
sessionSummary(session, exercisesWithSets): { durationSec, totalSets, totalReps, totalVolumeKg, exerciseCount }
bestSet(sets, trackingType, bodyweightKg): Set | null       // wg e1RM; dla bodyweight bez masy ciała → max reps

// records.ts
type RecordType = 'max_weight' | 'max_e1rm' | 'max_reps' | 'max_duration' | 'max_session_volume';
computeRecords(history: ExerciseSetHistory[]): Record<RecordType, RecordValue | null>
detectNewRecords(before: ExerciseSetHistory[], session: ExerciseSetHistory[]): NewRecord[]

// muscleVolume.ts
weeklySetsPerMuscle(sets, exerciseMuscles, weekStartKey): Map<muscleId, number>
//  seria robocza: +1 dla każdej partii primary, +0.5 dla secondary

// bodyMetrics.ts
bmi(weightKg, heightCm): number | null
movingAverage(points: {date: string, value: number}[], windowDays = 7): {date, value}[]
weightChange(points, days: number, todayKey): { absKg: number, pct: number } | null
bodyweightOn(dateKey, measurements): number | null           // ostatni pomiar ≤ dateKey

// schedule.ts
type Occurrence = { date: string; planId: string; source: { type: 'rule'; ruleId: string } | { type: 'entry'; entryId: string } };
expandSchedule(rules, entries, fromKey, toKey): Occurrence[]  // posortowane po dacie
occurrenceStatus(occ, sessions, todayKey): 'planned' | 'done' | 'missed'
//  done: istnieje ukończona sesja z tym planId w tym dniu; missed: data < dziś i nie done

// progression.ts (opcjonalne, T8)
suggestNextTarget(planExercise, lastSets): { weightKg: number; reason: string } | null
//  podwójna progresja: wszystkie serie ≥ repsMax → +2,5 kg (sztanga) / +1–2 kg (hantle)
```

**Algorytm `expandSchedule` (dokładnie):**
1. Dla każdej aktywnej reguły i każdego dnia `d` w `[max(from, rule.startDate), min(to, rule.endDate ?? to)]`:
   - jeśli `isoWeekday(d) ∉ rule.weekdays` → pomiń;
   - `weekly`: plan = `planIds[0]`;
   - `rotation`: `n` = liczba dni treningowych (dni z `weekdays`) od `rule.startDate` do `d` **wyłącznie** (licz od zera); plan = `planIds[n % planIds.length]`. Liczenie zawsze od `startDate`, nie od `from` — inaczej rotacja „przeskakuje” przy zmianie widocznego miesiąca. (Uwaga: pominięcie dnia przez `skip` **nie** przesuwa rotacji — prostota > precyzja; zapisz w `DECISIONS.md`.)
2. Usuń wystąpienia, dla których istnieje `entry.kind = 'skip'` z tym samym `ruleId` i `date`.
3. Dodaj wszystkie `entry.kind = 'add'` w zakresie.
4. Posortuj po `date`, potem po kolejności planów (`sortOrder`).

Testy muszą pokryć: tydzień pn/śr/pt, rotację A/B/C przez granicę miesiąca, `endDate`, skip, add, dwa plany tego samego dnia.

---

## 6. Ekrany i nawigacja (Expo Router)

```
src/app/
├─ _layout.tsx                 # providery, migracje (useMigrations), seed, motyw; redirect → /onboarding gdy brak profilu
├─ onboarding.tsx
├─ (tabs)/
│  ├─ _layout.tsx              # 5 tabów
│  ├─ index.tsx                # „Dziś”
│  ├─ plans.tsx                # Plany | Ćwiczenia (segment)
│  ├─ calendar.tsx
│  ├─ analytics.tsx
│  └─ profile.tsx
├─ exercises/[id].tsx          # szczegóły ćwiczenia
├─ exercises/edit.tsx          # nowe/edycja (?id=)
├─ exercises/picker.tsx        # modal (formSheet), multi-select, wynik → pickerStore
├─ plans/[id].tsx              # edytor planu
├─ plans/exercise-config.tsx   # formSheet: serie/powt./ciężar/przerwa (?planExerciseId=)
├─ workout/active.tsx          # pełnoekranowy modal treningu
├─ workout/summary/[id].tsx    # podsumowanie po treningu
├─ sessions/index.tsx          # historia
├─ sessions/[id].tsx           # szczegóły/edycja zakończonej sesji
├─ schedule/rules.tsx          # lista reguł harmonogramu
├─ schedule/rule-edit.tsx      # formularz reguły (?id=)
├─ body/index.tsx              # historia pomiarów
├─ body/edit.tsx               # dodaj/edytuj pomiar (?date=)
├─ analytics/exercise/[id].tsx # progres pojedynczego ćwiczenia
└─ settings.tsx
```

### Specyfikacja kluczowych ekranów

**„Dziś” (`(tabs)/index`)**
- Baner „Masz niedokończony trening — Wznów / Odrzuć”, jeśli istnieje sesja z `finishedAt = null`.
- Karta „Dzisiaj”: zaplanowane plany (z `expandSchedule`) → przycisk **Rozpocznij**; jeśli brak → „Dzień odpoczynku” + przycisk „Rozpocznij trening” (wybór planu lub pusty).
- Najbliższe 3 zaplanowane treningi.
- Ostatni trening (data, plan, czas, objętość, liczba PR).
- Pasek tygodnia: wykonane / zaplanowane.

**Plany (`(tabs)/plans`)** — segment *Plany*: lista kart (kolor, nazwa, liczba ćwiczeń, chipy głównych partii), FAB „Nowy plan”, akcje: edytuj, duplikuj, archiwizuj, usuń (z potwierdzeniem). Segment *Ćwiczenia*: wyszukiwarka, filtr chipów partii i sprzętu, lista z oznaczeniem „własne”, FAB „Dodaj ćwiczenie”.

**Edytor planu (`plans/[id]`)** — nazwa, kolor (paleta 8 kolorów), opis; lista ćwiczeń z podsumowaniem celów („3 × 8–12 · 2:00”); przyciski ↑/↓ i usuń; „Dodaj ćwiczenia” → picker (multi-select); stopka: liczba serii na partię mięśniową w planie (`weeklySetsPerMuscle` dla jednego wykonania). Zapis automatyczny (każda zmiana od razu w DB).

**Trening (`workout/active`)** — najważniejszy ekran, projektuj pod jedną rękę i spocone palce (min. 48 dp cele dotyku):
- Nagłówek: nazwa planu, stoper od startu, przycisk **Zakończ**.
- Dla każdego ćwiczenia karta: nazwa, cel („3 × 8–12”), notatka, menu (zamień ćwiczenie, usuń, notatka, historia).
- Tabela serii; kolumny zależne od `trackingType`:
  - `weight_reps`: `# | Poprzednio | kg | Powt. | ✓`
  - `bodyweight_reps`: `# | Poprzednio | +kg | Powt. | ✓` (domyślnie 0; ujemne = asysta)
  - `duration`: `# | Poprzednio | Czas (s) | ✓`
  - `distance_duration`: `# | Poprzednio | km | min | ✓`
- Pola wstępnie wypełnione wartościami z ostatniego wykonania tego ćwiczenia (jeśli brak → cel z planu). „Poprzednio” = szary tekst, tap kopiuje do pól.
- ✓ zapisuje serię (`isCompleted`, `completedAt`) **natychmiast do DB**, wibracja, start timera przerwy (`restSec`).
- „+ Seria” (kopiuje wartości ostatniej), swipe/menu → usuń serię, przełącz rozgrzewkowa/robocza.
- „+ Dodaj ćwiczenie” (picker) na dole.
- Timer przerwy: pływający pasek u dołu z odliczaniem, −15 s / +15 s / Pomiń; po zakończeniu wibracja (+ powiadomienie lokalne, gdy aplikacja w tle — T8.3).
- `expo-keep-awake` aktywne na tym ekranie.
- Zamknięcie ekranu bez zakończenia = trening zostaje „w toku” (wznowienie z „Dziś”).

**Podsumowanie (`workout/summary/[id]`)** — czas, liczba serii/powtórzeń, objętość, lista nowych rekordów (🏆), porównanie objętości z poprzednim wykonaniem tego planu, pole notatki.

**Kalendarz (`(tabs)/calendar`)** — widok miesiąca (PL, tydzień od poniedziałku), kropki w kolorze planu; legenda: pełna kropka = wykonany, obrys = zaplanowany, czerwona = opuszczony. Tap w dzień → lista pod kalendarzem: zaplanowane (akcje: Rozpocznij / Pomiń / Przenieś na…), wykonane sesje (→ szczegóły), „+ Zaplanuj trening”. Przycisk w nagłówku → `schedule/rules` (reguły: „Push — pn, czw”, „Rotacja A→B→C — pn, śr, pt od 01.12”).

**Analityka (`(tabs)/analytics`)** — filtr zakresu (4 tyg. / 3 mies. / 6 mies. / rok / całość) i 4 sekcje (segment):
1. *Siła*: lista ćwiczeń wykonywanych w zakresie z mini-trendem e1RM i zmianą % → tap → `analytics/exercise/[id]` (wykres e1RM, najcięższa seria, objętość na sesję; tabela rekordów; historia serii).
2. *Ciało*: wykres wagi (punkty + średnia 7-dniowa), zmiana 30/90 dni, BMI, obwody (wybór metryki).
3. *Objętość*: serie robocze na partię mięśniową w tygodniu (bar chart, ostatni tydzień vs średnia z zakresu), objętość tygodniowa (kg).
4. *Regularność*: wykonane vs zaplanowane (% w zakresie), seria tygodni z ≥ 1 treningiem, liczba treningów na tydzień.

**Profil (`(tabs)/profile`)** — dane użytkownika (edycja), ostatni pomiar + „Dodaj pomiar”, historia pomiarów, link do Historii treningów, Ustawień, Backupu.

---

## 7. Dane startowe (seed)

`src/data/seed/muscleGroups.ts` (id → nazwa PL, region):
`chest` Klatka piersiowa (upper) · `lats` Najszersze grzbietu (upper) · `upper_back` Środek pleców (upper) · `traps` Czworoboczne/kaptury (upper) · `lower_back` Prostowniki grzbietu (core) · `front_delts` Barki – przód (upper) · `side_delts` Barki – bok (upper) · `rear_delts` Barki – tył (upper) · `biceps` Biceps (upper) · `triceps` Triceps (upper) · `forearms` Przedramiona (upper) · `abs` Brzuch (core) · `obliques` Skośne brzucha (core) · `glutes` Pośladki (lower) · `quads` Czworogłowe ud (lower) · `hamstrings` Dwugłowe ud (lower) · `adductors` Przywodziciele (lower) · `abductors` Odwodziciele (lower) · `calves` Łydki (lower) · `cardio` Kondycja (other)

`src/data/seed/exercises.ts` — format: `{ seedKey, name, trackingType, equipment, primary: [], secondary: [] }`. Skróty: WR = weight_reps, BW = bodyweight_reps, D = duration, DD = distance_duration.

| seedKey | Nazwa | Typ | Sprzęt | Główne | Pomocnicze |
|---|---|---|---|---|---|
| bench_press | Wyciskanie sztangi na ławce płaskiej | WR | barbell | chest | triceps, front_delts |
| incline_bench_press | Wyciskanie sztangi na ławce skośnej | WR | barbell | chest | front_delts, triceps |
| db_bench_press | Wyciskanie hantli na ławce płaskiej | WR | dumbbell | chest | triceps, front_delts |
| incline_db_press | Wyciskanie hantli na ławce skośnej | WR | dumbbell | chest | front_delts, triceps |
| db_fly | Rozpiętki z hantlami | WR | dumbbell | chest | front_delts |
| cable_crossover | Krzyżowanie linek wyciągu | WR | cable | chest | front_delts |
| push_up | Pompki | BW | bodyweight | chest | triceps, front_delts, abs |
| dips | Pompki na poręczach (dipy) | BW | bodyweight | chest, triceps | front_delts |
| pull_up | Podciąganie nachwytem | BW | bodyweight | lats | biceps, upper_back, forearms |
| chin_up | Podciąganie podchwytem | BW | bodyweight | lats, biceps | upper_back |
| lat_pulldown | Ściąganie drążka wyciągu górnego | WR | cable | lats | biceps, upper_back |
| barbell_row | Wiosłowanie sztangą w opadzie | WR | barbell | upper_back, lats | biceps, rear_delts, lower_back |
| db_row | Wiosłowanie hantlem jednorącz | WR | dumbbell | lats, upper_back | biceps, rear_delts |
| seated_cable_row | Przyciąganie linki wyciągu dolnego siedząc | WR | cable | upper_back, lats | biceps |
| deadlift | Martwy ciąg klasyczny | WR | barbell | hamstrings, glutes, lower_back | traps, quads, forearms |
| barbell_shrug | Szrugsy ze sztangą | WR | barbell | traps | forearms |
| face_pull | Face pull | WR | cable | rear_delts | upper_back, traps |
| back_extension | Wyprosty tułowia (hyperextension) | BW | bodyweight | lower_back | glutes, hamstrings |
| overhead_press | Wyciskanie żołnierskie (OHP) | WR | barbell | front_delts | side_delts, triceps |
| seated_db_press | Wyciskanie hantli nad głowę siedząc | WR | dumbbell | front_delts | side_delts, triceps |
| lateral_raise | Unoszenie hantli bokiem | WR | dumbbell | side_delts | — |
| reverse_fly | Odwrotne rozpiętki | WR | dumbbell | rear_delts | upper_back |
| barbell_curl | Uginanie ramion ze sztangą | WR | barbell | biceps | forearms |
| hammer_curl | Uginanie ramion z hantlami chwytem młotkowym | WR | dumbbell | biceps | forearms |
| preacher_curl | Uginanie ramion na modlitewniku | WR | barbell | biceps | — |
| triceps_pushdown | Prostowanie ramion na wyciągu górnym | WR | cable | triceps | — |
| skull_crusher | Wyciskanie francuskie leżąc | WR | barbell | triceps | — |
| close_grip_bench | Wyciskanie sztangi wąsko | WR | barbell | triceps | chest, front_delts |
| back_squat | Przysiad ze sztangą na plecach | WR | barbell | quads, glutes | adductors, lower_back, hamstrings |
| front_squat | Przysiad przedni | WR | barbell | quads | glutes, abs |
| leg_press | Wypychanie nogami na suwnicy | WR | machine | quads, glutes | adductors |
| db_lunge | Wykroki z hantlami | WR | dumbbell | quads, glutes | hamstrings, adductors |
| bulgarian_split_squat | Przysiad bułgarski | WR | dumbbell | quads, glutes | adductors |
| romanian_deadlift | Rumuński martwy ciąg | WR | barbell | hamstrings, glutes | lower_back |
| leg_curl | Uginanie nóg na maszynie | WR | machine | hamstrings | — |
| leg_extension | Prostowanie nóg na maszynie | WR | machine | quads | — |
| hip_thrust | Hip thrust ze sztangą | WR | barbell | glutes | hamstrings |
| standing_calf_raise | Wspięcia na palce stojąc | WR | machine | calves | — |
| hip_abduction | Odwodzenie nóg na maszynie | WR | machine | abductors | glutes |
| hip_adduction | Przywodzenie nóg na maszynie | WR | machine | adductors | — |
| plank | Deska (plank) | D | bodyweight | abs | obliques |
| hanging_leg_raise | Unoszenie nóg w zwisie | BW | bodyweight | abs | obliques, forearms |
| cable_crunch | Spięcia brzucha na wyciągu (allahy) | WR | cable | abs | — |
| russian_twist | Russian twist | BW | bodyweight | obliques | abs |
| ab_wheel | Kółko do brzucha (rollout) | BW | other | abs | lower_back |
| treadmill | Bieżnia | DD | machine | cardio | — |
| stationary_bike | Rower stacjonarny | DD | machine | cardio | — |
| rowing_machine | Wioślarz (ergometr) | DD | machine | cardio | upper_back, lats |

**Seed jest idempotentny:** `runSeed(db)` sprawdza `app_settings.seedVersion`; upsert po `seedKey`; nie nadpisuje `isArchived` ustawionego przez użytkownika. Podbicie `SEED_VERSION` dodaje nowe ćwiczenia w przyszłych wersjach.

---

## 8. Testy

- **Domena (`src/domain/__tests__`)**: czyste testy Jest, pokrycie ≥ 90% linii dla `src/domain`.
- **Repozytoria (`src/data/__tests__`)**: `src/test/createTestDb.ts` tworzy `better-sqlite3` `:memory:`, włącza `PRAGMA foreign_keys = ON`, uruchamia migracje z folderu `drizzle/` (`migrate` z `drizzle-orm/better-sqlite3/migrator`) i seed. Każdy test na świeżej bazie. Jeśli migrator better-sqlite3 nie czyta formatu migracji Expo — zapisz w `DECISIONS.md` i wykonuj pliki `.sql` z `drizzle/` ręcznie w kolejności z `meta/_journal.json`.
- **Komponenty**: RNTL tylko dla komponentów z logiką (tabela serii, NumberField, timer). Ekranów nie testuj snapshotami.
- **E2E (Maestro, `maestro/*.yaml`)** — uruchamiane ręcznie przez człowieka na emulatorze: onboarding → stwórz plan → zaplanuj → wykonaj trening → sprawdź analitykę.
- Używaj `testID` na kluczowych elementach (`testID="set-row-0-reps"`, `"finish-workout"` itd.).

---

## 9. Plan realizacji — zadania krok po kroku

Format zadania: **Cel** · **Kroki** · **Kryteria akceptacji (AC)**. Po każdym zadaniu — Definition of Done z 0.3.

### FAZA 0 — Fundamenty

**T0.1 Inicjalizacja projektu**
- Kroki: `npx create-expo-app@latest gym-app` (aktualny stabilny SDK, szablon domyślny z Expo Router i TypeScript). Usuń przykładowe ekrany/komponenty szablonu. Ustaw w `app.json`: `name: "GymApp"`, `slug: "gym-app"`, `scheme: "gymapp"`, `orientation: "portrait"`, `userInterfaceStyle: "automatic"`, identyfikatory `com.<twoj>.gymapp` (placeholder w `DECISIONS.md`). `tsconfig.json`: `strict: true`, `noUncheckedIndexedAccess: true`, alias `@/*` → `src/*`. Jeśli szablon nie używa `src/app`, przenieś routing do `src/app`.
- AC: `npx expo start` uruchamia pusty ekran „GymApp”; `npx expo-doctor` bez błędów; `npx tsc --noEmit` przechodzi.

**T0.2 Narzędzia jakości i testy**
- Kroki: ESLint (`npx expo lint` → konfiguracja Expo) + Prettier (`printWidth: 100`, `singleQuote: true`). Jest: `npx expo install jest-expo jest @types/jest --dev`, `@testing-library/react-native`. Skrypty w `package.json`: `typecheck`, `lint`, `test`, `test:watch`, `db:generate` (`drizzle-kit generate`). Jeden test przykładowy.
- AC: `npm run typecheck && npm run lint && npm test` zielone.

**T0.3 Pliki dla agenta i szkielet katalogów**
- Kroki: utwórz `AGENTS.md` (treść z sekcji 12), `PROGRESS.md` (lista wszystkich zadań z sekcji 9 jako checkboxy), `DECISIONS.md` (nagłówek + szablon wpisu). Jeśli agent to Claude Code: `CLAUDE.md` z jedną linią `@AGENTS.md`. Utwórz puste katalogi z sekcji 3 (z `index.ts` lub `.gitkeep`). `git init`, `.gitignore` z szablonu.
- AC: struktura zgodna z sekcją 3; pierwszy commit.

**T0.4 Motyw i UI kit**
- Kroki: `src/ui/theme.ts` — tokeny: kolory (light/dark: `bg`, `surface`, `surfaceAlt`, `text`, `textMuted`, `primary`, `success`, `warning`, `danger`, `border`), paleta 8 kolorów planów, `spacing` (4/8/12/16/24/32), `radius` (8/12/16), typografia (rozmiary 12/14/16/20/24/32, wagi). Hook `useTheme()` na podstawie `useColorScheme()` (+ ustawienie z T8.2). Komponenty w `src/ui/`: `Screen` (SafeArea + scroll opcjonalny), `AppText` (warianty: title/heading/body/caption/muted), `Button` (primary/secondary/ghost/danger, `loading`), `IconButton`, `Card`, `TextField`, `NumberField` (klawiatura `decimal-pad`, parsowanie przez `parseDecimal`, `allowNegative`), `Chip` (selectable), `SegmentedControl`, `ListItem`, `EmptyState`, `ConfirmDialog` (oparty na `Alert.alert`), `Fab`. `src/i18n/pl.ts` z kluczami `common.*`.
- Najpierw zaimplementuj `src/domain/units.ts` (`parseDecimal`, `formatWeight`, konwersje) z testami — `NumberField` z niego korzysta.
- AC: tymczasowy ekran-galeria (`src/app/dev-ui.tsx`, tylko w `__DEV__`) renderuje wszystkie komponenty w obu motywach; testy `units.ts` (przecinek, kropka, puste, ujemne, śmieci) i `NumberField` przechodzą.

**T0.5 Moduł dat**
- Kroki: `src/domain/dates.ts` wg sekcji 5 (date-fns + locale `pl`). Funkcje formatowania do UI: `formatDayLong("2026-12-01")` → „wtorek, 1 grudnia”, `formatShort` → „01.12”.
- AC: testy obejmują zmianę czasu (DST: ostatnia niedziela marca/października), granice miesięcy/lat, `isoWeekday`.

### FAZA 1 — Baza danych

**T1.1 Konfiguracja SQLite + Drizzle**
- Kroki: `npx expo install expo-sqlite expo-crypto`; `npm i drizzle-orm`; `npm i -D drizzle-kit babel-plugin-inline-import better-sqlite3 @types/better-sqlite3`. `drizzle.config.ts`: `dialect: 'sqlite'`, `driver: 'expo'`, `schema: './src/data/schema.ts'`, `out: './drizzle'`. `babel.config.js`: plugin `['inline-import', { extensions: ['.sql'] }]`. `metro.config.js`: `config.resolver.sourceExts.push('sql')`. `src/data/db.ts`: `openDatabaseSync('gym.db', { enableChangeListener: true })` (wymagane przez `useLiveQuery`), `execSync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;')`, `export const db = drizzle(expoDb, { schema })`. W `src/app/_layout.tsx`: `useMigrations(db, migrations)` → splash/loader do czasu sukcesu; ekran błędu z treścią błędu przy porażce. Helper `newId()` w `src/data/ids.ts`.
- AC: aplikacja startuje, migracje się wykonują (pusta migracja testowa), brak ostrzeżeń Metro o `.sql`.

**T1.2 Schemat i pierwsza migracja**
- Kroki: wklej schemat z sekcji 4 do `src/data/schema.ts`, `src/data/types.ts` (typy `Exercise`, `NewExercise`… z `$inferSelect/$inferInsert`, `AppDb`). `npm run db:generate`. `src/test/createTestDb.ts` (sekcja 8).
- AC: migracja w `drizzle/`; test „tworzy wszystkie tabele i wymusza FK” (wstawienie `plan_exercises` z nieistniejącym `plan_id` rzuca błąd).

**T1.3 Seed**
- Kroki: `src/data/seed/muscleGroups.ts`, `exercises.ts` (tabela z sekcji 7), `runSeed(db)` (idempotentny, w transakcji). Wywołanie po migracjach w `_layout.tsx`.
- AC: testy — po seedzie 20 partii i 48 ćwiczeń; drugie wywołanie nie duplikuje; zarchiwizowane przez użytkownika ćwiczenie pozostaje zarchiwizowane po ponownym seedzie; każde ćwiczenie ma ≥ 1 primary.

**T1.4 Repozytorium ustawień i store aplikacji**
- Kroki: `settingsRepo.get<T>(db, key, fallback)`, `settingsRepo.set(db, key, value)`; hook `useSetting(key, fallback)` (useLiveQuery). Klucze typowane: `weightUnit: 'kg'|'lb'`, `defaultRestSec: number`, `weekStartsOn: 1|7`, `theme: 'system'|'light'|'dark'`, `seedVersion: number`.
- AC: testy repozytorium; hook zwraca fallback przy braku wpisu.

### FAZA 2 — Profil i pomiary ciała

**T2.1 Repozytoria profilu i pomiarów**
- Kroki: `profileRepo.get/upsert`; `bodyRepo.upsertMeasurement(db, {date, ...})` (unikalny `date`), `bodyRepo.delete`, `bodyRepo.listRange(from, to)`, `bodyRepo.latest()`. Domena: `bodyMetrics.ts` (bmi, movingAverage, weightChange, bodyweightOn) + testy. Hooki: `useProfile`, `useLatestMeasurement`, `useMeasurements(range)`.
- AC: testy repo i domeny; upsert tego samego dnia aktualizuje, nie duplikuje.

**T2.2 Onboarding**
- Kroki: `src/app/onboarding.tsx` — 3 kroki (stepper): (1) imię*, płeć, data urodzenia; (2) wzrost (cm)*, aktualna waga (kg)*; (3) cel, jednostki (kg/lb). Walidacja zod: wzrost 100–250, waga 30–300, imię 1–40 znaków. Zapis: profil + pierwszy pomiar (dziś) + ustawienia. Redirect w `_layout.tsx`: brak profilu → `/onboarding`, jest → `(tabs)`.
- AC: po świeżej instalacji pojawia się onboarding; po zakończeniu trafiamy na „Dziś” i onboarding już się nie pokazuje; błędne dane blokują „Dalej” z komunikatem PL.

**T2.3 Ekran profilu i pomiary**
- Kroki: `(tabs)/profile.tsx` — karta profilu (imię, wiek wyliczony, wzrost, BMI z ostatniej wagi), edycja profilu (formSheet lub ten sam formularz), karta „Ostatni pomiar” + „Dodaj pomiar”, linki: Pomiary, Historia treningów, Ustawienia. `body/index.tsx` — FlashList pomiarów (data, waga, zmiana vs poprzedni), `body/edit.tsx` — formularz (data domyślnie dziś; wszystkie pola opcjonalne, ale min. jedno wymagane), usuwanie.
- AC: dodanie pomiaru natychmiast aktualizuje profil (live query); edycja istniejącej daty działa.

### FAZA 3 — Katalog ćwiczeń

**T3.1 Repozytorium ćwiczeń**
- Kroki: `exerciseRepo.list(db, { search, muscleIds, equipment, includeArchived })` (wyszukiwanie bez rozróżniania wielkości liter i polskich znaków — porównuj po `normalizeForSearch()`: lowercase + usunięcie diakrytyków, filtrowanie w JS po pobraniu jest OK, ćwiczeń jest < 500), `getWithMuscles(id)`, `create(input)`, `update(id, input)` (w transakcji: podmiana `exercise_muscles`), `archive/unarchive`, `delete` (tylko `isCustom` i nieużyte — w przeciwnym razie rzuć `ExerciseInUseError`), `isUsed(id)`. Walidacja zod `exerciseInputSchema` (nazwa 2–60 znaków, unikalna case-insensitive wśród niezarchiwizowanych, ≥ 1 primary, partia nie może być jednocześnie primary i secondary).
- AC: testy wszystkich funkcji, w tym błędów walidacji i blokady usuwania.

**T3.2 Lista ćwiczeń**
- Kroki: segment „Ćwiczenia” w `(tabs)/plans.tsx` → komponent `features/exercises/ExerciseList` (reużywalny w pickerze): pole wyszukiwania, poziomy scroll chipów partii (multi), chipy sprzętu, FlashList z nazwą, chipami głównych partii, ikoną typu (hantla/osoba/zegar/trasa), badge „Własne”. Przełącznik „Pokaż ukryte”. FAB → `exercises/edit`.
- AC: filtrowanie po „wyciskanie” zwraca też „Wyciskanie”; filtr „Biceps” pokazuje ćwiczenia z bicepsem jako primary lub secondary (primary wyżej); pusty wynik → EmptyState.

**T3.3 Szczegóły i edytor ćwiczenia**
- Kroki: `exercises/[id].tsx` — nazwa, typ rejestracji, sprzęt, partie (główne/pomocnicze jako chipy w dwóch sekcjach), notatki, sekcja „Rekordy” i „Ostatnie wykonania” (na razie placeholder — wypełnione w T7), akcje: Edytuj (tylko własne; wbudowane: tylko notatki), Ukryj/Przywróć, Usuń (własne nieużyte). `exercises/edit.tsx` — formularz: nazwa, typ rejestracji (SegmentedControl z opisem: „Ciężar + powtórzenia”, „Masa ciała + powtórzenia (np. podciąganie)”, „Czas (np. deska)”, „Dystans + czas”), sprzęt, partie główne (multi-chip), pomocnicze (multi-chip, wyklucza wybrane główne), notatki. **Zmiana typu rejestracji zablokowana, jeśli ćwiczenie ma historię** (komunikat).
- AC: utworzone ćwiczenie od razu widoczne w katalogu; walidacja z komunikatami PL; nie da się usunąć użytego ćwiczenia (komunikat sugeruje ukrycie).

### FAZA 4 — Plany treningowe

**T4.1 Repozytorium planów**
- Kroki: `planRepo.list({ includeArchived })` (z liczbą ćwiczeń i zbiorem głównych partii), `get(id)` (z ćwiczeniami posortowanymi), `create({name, color})` → zwraca id, `update`, `duplicate(id)` (kopiuje ćwiczenia, nazwa „… (kopia)”), `archive`, `delete`, `addExercises(planId, exerciseIds[])` (dopisuje na koniec z domyślnymi celami zależnymi od typu: WR/BW `3 × 8–12`, D `3 × 60 s`, DD `1 ×`; `restSec` z ustawień), `updatePlanExercise(id, patch)`, `removePlanExercise(id)` (przenumeruj `sortOrder`), `movePlanExercise(id, 'up'|'down')`, `reorderPlans(ids[])`. Walidacja: `repsMin ≤ repsMax`, serie 1–20, przerwa 0–900 s.
- AC: testy, w tym kolejność po przesunięciach/usunięciach i kaskada przy usunięciu planu.

**T4.2 Lista planów**
- Kroki: segment „Plany” w `(tabs)/plans.tsx`: karty (pasek koloru, nazwa, „6 ćwiczeń”, chipy partii, ostatnio wykonany: data), FAB „Nowy plan” (tworzy plan z nazwą „Nowy plan” i kolorem następnym z palety, przechodzi do edytora), menu karty: Duplikuj, Archiwizuj, Usuń (ConfirmDialog z informacją, że historia treningów zostaje).
- AC: CRUD działa; pusty stan zachęca do stworzenia pierwszego planu z podpowiedzią („np. Push, Pull, Nogi”).

**T4.3 Picker ćwiczeń**
- Kroki: `exercises/picker.tsx` jako modal (`presentation: 'formSheet'` lub `'modal'`), reużywa `ExerciseList` w trybie multi-select (checkboxy, licznik „Dodaj (3)”), przycisk „+ Nowe ćwiczenie” (po utworzeniu wraca i zaznacza). Parametr `?mode=multi|single&context=plan|workout|swap`. Wynik przez `stores/pickerStore.ts` (zustand: `setResult(ids)`, `consume()`), odbierany w ekranie wywołującym w `useFocusEffect`.
- AC: dodanie 3 ćwiczeń do planu w jednym przejściu; anulowanie nic nie zmienia.

**T4.4 Edytor planu**
- Kroki: `plans/[id].tsx` wg sekcji 6. Konfiguracja ćwiczenia w `plans/exercise-config.tsx` (formSheet): serie (stepper), zakres powtórzeń (dwa NumberField), ciężar docelowy (opcjonalny), czas (dla D), przerwa (presety 60/90/120/180 s + własna), notatka. Pola zależne od `trackingType`. Zapis natychmiastowy (debounce 300 ms dla pól tekstowych). Stopka „Partie w tym planie”: `weeklySetsPerMuscle` dla jednego wykonania (zaimplementuj `src/domain/muscleVolume.ts` + testy teraz).
- AC: zmiany przetrwają restart aplikacji; zmiana kolejności działa; plan z bieżącą sesją można edytować bez wpływu na sesję.

### FAZA 5 — Rejestrowanie treningu

**T5.1 Repozytorium sesji**
- Kroki: `sessionRepo.start(db, { planId | null, now })`:
  1. jeśli istnieje sesja w toku → rzuć `SessionInProgressError` (UI zaproponuje wznowienie);
  2. utwórz `workout_sessions` (`date = toDateKey(now)`, `planNameSnapshot`, `bodyweightKg = bodyweightOn(date)`);
  3. dla każdego `plan_exercise`: `session_exercises` (snapshot celów i przerwy) + `targetSets` wierszy `set_entries` (`isCompleted = false`) z wartościami z `getLastPerformance(exerciseId)` (seria o tym samym indeksie; brak → ostatnia seria; brak historii → `targetWeightKg`/`repsMax` z planu; dla BW weightKg = 0).
  Całość w jednej transakcji. Pozostałe: `getActive()`, `getFull(sessionId)` (sesja + ćwiczenia + serie + dane ćwiczeń), `updateSet(id, patch)`, `completeSet(id, now)` / `uncompleteSet(id)`, `addSet(sessionExerciseId)` (kopiuje wartości ostatniej serii), `deleteSet(id)` (przenumeruj), `addExercise(sessionId, exerciseId)`, `swapExercise(sessionExerciseId, newExerciseId)` (tylko gdy brak ukończonych serii; inaczej rzuć błąd), `removeExercise`, `moveExercise`, `finish(sessionId, now)` (usuwa nieukończone serie; ćwiczenia bez żadnej ukończonej serii też; jeśli nic nie zostało → usuwa sesję i zwraca `{ discarded: true }`), `discard(sessionId)`, `listHistory({ limit, offset })`, `getLastPerformance(exerciseId, excludeSessionId?)`, `deleteSession(id)`.
- AC: testy całego cyklu: start z planu → uzupełnianie → finish → historia; prefill z poprzedniego treningu; blokada drugiej aktywnej sesji; finish bez ukończonych serii odrzuca sesję.

**T5.2 Ekran treningu — tabela serii**
- Kroki: `workout/active.tsx` + `features/workout/` (`WorkoutHeader`, `ExerciseCard`, `SetRow`, `SetTable`). Stoper z `startedAt` (aktualizacja co 1 s, liczone od znacznika, nie licznikiem — odporne na uśpienie). `SetRow` zgodny z sekcją 6 (kolumny wg `trackingType`, NumberField z `selectTextOnFocus`, ✓ jako duży przycisk; wiersz ukończony podświetlony `success`). Zapis pól `onBlur`/`onEndEditing`, ✓ zapisuje bieżące wartości i oznacza ukończenie. Walidacja: ✓ nieaktywne bez powtórzeń (dla *_reps) / czasu (D). `expo-keep-awake`, `expo-haptics` przy ✓.
- AC: test RNTL `SetRow` dla każdego `trackingType`; ukończona seria przetrwa zabicie aplikacji (dane w DB).

**T5.3 Timer przerwy**
- Kroki: `stores/workoutUiStore.ts`: `restEndsAt: number | null`, `start(sec, now)`, `adjust(deltaSec)`, `skip()`. Komponent `RestTimerBar` liczący z `restEndsAt - Date.now()` (odporne na tło). Po 0: wibracja (`Haptics.notificationAsync(Success)`), pasek znika po 3 s. Czas przerwy z `session_exercise.restSec` (fallback: ustawienie).
- AC: test store (start/adjust/skip, nie schodzi poniżej 0); timer poprawny po powrocie z tła.

**T5.4 Akcje treningu, zakończenie i podsumowanie**
- Kroki: menu ćwiczenia (zamień → picker `single`, usuń z ConfirmDialog, notatka, przesuń ↑/↓), „+ Seria”, usuwanie serii (długie przytrzymanie → ActionSheet/Alert), przełącznik rozgrzewka/robocza (litera „R” zamiast numeru), „+ Dodaj ćwiczenie”. **Zakończ** → ConfirmDialog („Masz 2 nieukończone serie — zostaną usunięte”) → `finish` → `workout/summary/[id]`. Opcja „Odrzuć trening”. Domena: `stats.ts` (`sessionSummary`, `setVolumeKg`, `bestSet`), `oneRepMax.ts`, `load.ts`, `records.ts` (`detectNewRecords`) + testy. Ekran podsumowania wg sekcji 6.
- AC: rekord wykryty poprawnie (test: 80×5 po historii 77,5×5 → nowy `max_weight` i `max_e1rm`); podciąganie +10 kg × 5 przy wadze 80 kg → e1RM liczone z 90 kg; podsumowanie pokazuje objętość zgodną z testem domeny.

**T5.5 Start treningu i wznawianie**
- Kroki: `startWorkout(planId|null)` w `features/workout/useStartWorkout.ts`: obsługa `SessionInProgressError` (Alert: Wznów / Odrzuć poprzedni i zacznij nowy). Wejścia: „Dziś” (zaplanowany plan), karta planu („Rozpocznij”), „Pusty trening”. Baner „Wznów trening” w „Dziś”. Tymczasowy ekran „Dziś” = baner + lista planów z „Rozpocznij” (pełna wersja w T6.4).
- AC: pełny przepływ ręcznie: plan → start → 3 serie → zakończ → podsumowanie → historia.

**T5.6 Historia treningów**
- Kroki: `sessions/index.tsx` — FlashList pogrupowana po miesiącach (data, plan z kolorem, czas, serie, objętość, ikona PR). `sessions/[id].tsx` — szczegóły w trybie podglądu + „Edytuj” (ta sama `SetTable` w trybie edycji zakończonej sesji: zmiana wartości, dodanie/usunięcie serii), „Usuń trening”.
- AC: edycja historii od razu zmienia rekordy/analitykę (live query).

### FAZA 6 — Kalendarz

**T6.1 Domena i repozytorium harmonogramu**
- Kroki: `src/domain/schedule.ts` wg sekcji 5 (algorytm + wszystkie testy z listy). `scheduleRepo`: `listRules`, `createRule`, `updateRule`, `deleteRule`, `addEntry({date, planId})`, `skipOccurrence({date, ruleId})`, `removeEntry(id)`, `moveOccurrence(occ, toDate)` (= skip + add). Hook `useSchedule(fromKey, toKey)` → `{ occurrences, sessionsByDate }` + status z `occurrenceStatus`.
- AC: testy domeny (≥ 10 przypadków) i repo.

**T6.2 Reguły harmonogramu**
- Kroki: `schedule/rules.tsx` (lista: opis słowny reguły, np. „Push · pn, czw · od 1 gru”, przełącznik aktywności, usuń), `schedule/rule-edit.tsx`: typ (Stały plan w wybrane dni / Rotacja planów), wybór planu lub uporządkowanej listy planów (dla rotacji, z ↑/↓), dni tygodnia (7 chipów), data startu (domyślnie dziś), data końca (opcjonalna). Podgląd: najbliższe 6 wystąpień (z `expandSchedule`).
- AC: reguła „A/B/C w pn/śr/pt” pokazuje poprawny podgląd; zmiana od razu widoczna w kalendarzu.

**T6.3 Ekran kalendarza**
- Kroki: `(tabs)/calendar.tsx` — `react-native-calendars` z `LocaleConfig` PL (`firstDay: 1`), `markingType="multi-dot"`, kolory z motywu (light/dark). Zakres zapytań: widoczny miesiąc ± 7 dni (`onMonthChange`). Lista dnia pod kalendarzem wg sekcji 6. „Przenieś na…” → wybór daty (prosty modal z kalendarzem). „+ Zaplanuj trening” → wybór planu → `addEntry`.
- AC: dzień z wykonanym treningiem ma pełną kropkę; minione zaplanowane bez treningu → czerwona; pominięcie usuwa kropkę; przeniesienie przenosi.

**T6.4 Pełny ekran „Dziś”**
- Kroki: wg sekcji 6 (karta dzisiejszych planów, najbliższe 3, ostatni trening, pasek tygodnia). Powitanie z imieniem użytkownika.
- AC: zaplanowany na dziś plan da się rozpocząć jednym tapnięciem; po wykonaniu karta pokazuje „Wykonano ✓”.

### FAZA 7 — Analityka

**T7.1 Zapytania analityczne**
- Kroki: `analyticsRepo`: `exerciseHistory(exerciseId, fromKey?)` → lista sesji z ukończonymi seriami roboczymi (`date`, `bodyweightKg`, serie), `exercisesPerformedInRange(from, to)`, `allWorkingSetsInRange(from, to)` (z `exerciseId`, `trackingType`), `sessionsInRange`. Agregacje **w domenie** (nie w SQL), na danych z repo: `e1rmSeries(history)` (najlepszy e1RM na sesję), `topSetSeries`, `volumeSeries`, `computeRecords`, `weeklySetsPerMuscle`, `weeklyVolume`, `adherence(occurrences, sessions)`, `weekStreak`.
- AC: testy domeny na fabrykach danych (`src/test/factories.ts`); zapytanie dla 2 lat danych (wygeneruj w teście ~300 sesji) < 200 ms na better-sqlite3.

**T7.2 Ekran analityki**
- Kroki: `npx expo install react-native-svg expo-linear-gradient`, `npm i react-native-gifted-charts`. Wspólny `features/analytics/charts/LineChartCard.tsx` i `BarChartCard.tsx` (motyw, puste stany, oś X z datami PL, tooltip po dotknięciu punktu). `(tabs)/analytics.tsx` — filtr zakresu + segmenty Siła/Ciało/Objętość/Regularność wg sekcji 6.
- AC: przy braku danych każda sekcja ma czytelny EmptyState („Zrób pierwszy trening, aby zobaczyć progres”); wykresy działają w obu motywach.

**T7.3 Progres ćwiczenia**
- Kroki: `analytics/exercise/[id].tsx` — przełącznik metryki (e1RM / najcięższa seria / objętość / max powtórzeń — zależnie od typu), wykres, karta rekordów (z datami), lista ostatnich sesji z seriami. Uzupełnij placeholdery w `exercises/[id].tsx` (rekordy + ostatnie wykonania) i link do tego ekranu. Dla BW: jeśli brak wagi ciała w dniu sesji → metryka „max powtórzeń” zamiast e1RM.
- AC: dane zgodne z ręcznie policzonym przykładem w teście; tap w ćwiczenie w „Siła” otwiera ten ekran.

### FAZA 8 — Dopracowanie i wydanie

**T8.1 Backup (eksport/import)**
- Kroki: `backupService.exportAll(db)` → JSON `{ app: 'gymapp', schemaVersion, exportedAt, data: { tabela: wiersze[] } }` → plik `gymapp-backup-YYYY-MM-DD.json` (`expo-file-system`) → `expo-sharing`. Import: `expo-document-picker` → walidacja zod → ConfirmDialog („Zastąpi wszystkie dane”) → w transakcji: wyczyść tabele (kolejność wg FK), wstaw. Ekran w Ustawieniach.
- AC: test round-trip (eksport → czysta baza → import → identyczne dane); uszkodzony plik daje komunikat, nie psuje bazy.

**T8.2 Ustawienia**
- Kroki: `settings.tsx`: jednostka wagi (kg/lb — cała prezentacja i wprowadzanie przez `units.ts`), domyślna przerwa, pierwszy dzień tygodnia, motyw, przypomnienia (T8.3), backup, „Usuń wszystkie dane” (podwójne potwierdzenie), wersja aplikacji.
- AC: przełączenie na lb zmienia wszystkie widoki i NumberField (wpis 180 lb zapisuje 81,65 kg); dane w DB zawsze w kg.

**T8.3 Powiadomienia**
- Kroki: `npx expo install expo-notifications`. (a) Koniec przerwy, gdy aplikacja w tle: zaplanuj lokalne powiadomienie na `restEndsAt`, anuluj przy skip/adjust/powrocie. (b) Przypomnienie w dni treningowe o wybranej godzinie: przy zmianie harmonogramu/ustawień przelicz `expandSchedule` na 14 dni do przodu i zaplanuj powiadomienia (anuluj poprzednie wg identyfikatorów). Prośba o uprawnienia dopiero przy włączeniu funkcji.
- AC: na urządzeniu (development build) powiadomienie o końcu przerwy przychodzi przy zablokowanym ekranie.

**T8.4 Jakość UX**
- Kroki: przegląd wszystkich ekranów: stany puste/ładowania/błędu, `accessibilityLabel` na przyciskach-ikonach, cele dotyku ≥ 48 dp, kontrast w trybie ciemnym, klawiatura nie zasłania pól (`KeyboardAvoidingView`/`keyboardShouldPersistTaps`), usunięcie `dev-ui.tsx` z produkcji, Error Boundary w root layout.
- AC: checklista w `PROGRESS.md` odhaczona dla każdego ekranu.

**T8.5 Scenariusze E2E**
- Kroki: `maestro/01_onboarding.yaml`, `02_create_plan.yaml`, `03_schedule.yaml`, `04_workout.yaml`, `05_analytics.yaml` na bazie `testID`. Instrukcja uruchomienia w `README.md`.
- AC: pliki gotowe; (człowiek) przechodzą na emulatorze Android.

**T8.6 Build i dystrybucja**
- Kroki: `npx expo install expo-dev-client`; `eas.json` z profilami `development` (dev client), `preview` (`android.buildType: "apk"`, dystrybucja internal), `production`. Ikona i splash (prosty placeholder SVG → PNG, `expo-splash-screen` w `app.json`). `README.md`: uruchamianie, testy, build, struktura.
- AC: `eas build --profile preview --platform android` (uruchamia człowiek) produkuje instalowalny APK.

---

## 10. Pułapki (agent: sprawdź zanim zgłosisz „gotowe”)

1. **Strefa czasowa:** `new Date().toISOString().slice(0,10)` po 23:00 w Polsce daje jutrzejszą/wczorajszą datę → używaj `toDateKey`.
2. **`useLiveQuery` nie odświeża** → brak `enableChangeListener: true` przy otwieraniu bazy.
3. **Migracje Drizzle w Expo** → wymagają `driver: 'expo'`, pluginu `inline-import` i `sql` w `sourceExts`; po zmianie configu Babel/Metro: `npx expo start -c`.
4. **Klucze obce w SQLite są domyślnie wyłączone** → `PRAGMA foreign_keys = ON` przy każdym otwarciu (także w testach).
5. **Przecinek dziesiętny** w polskiej klawiaturze → `parseDecimal`.
6. **Float:** 2,5 kg × n może dać 77,49999 → zaokrąglaj w prezentacji (`roundToIncrement`), nie w zapisie.
7. **Rotacja w kalendarzu** liczona od `startDate`, nie od początku widocznego miesiąca.
8. **Ćwiczenia z masą ciała:** `weightKg` = obciążenie dodatkowe; do e1RM potrzebna waga ciała z dnia sesji (`bodyweightKg` snapshot).
9. **Snapshot historii:** nie łącz historii z `plan_exercises` przy wyświetlaniu — używaj `session_exercises`.
10. **Wydajność ekranu treningu:** nie przeliczaj całej sesji przy każdym wpisanym znaku — stan pola lokalny, zapis na blur.
11. **Expo Go vs development build:** fazy 0–7 można testować w Expo Go; od T8.3 potrzebny development build.

---

## 11. Poza MVP (nie implementuj przed ukończeniem T8.6)

- Synchronizacja w chmurze / wiele urządzeń (Supabase + PowerSync lub własny sync po UUID i `updatedAt`).
- Import wagi z Apple Health / Health Connect.
- Superserie i obwody, kalkulator talerzy, podpowiedzi progresji (`progression.ts`) widoczne w treningu.
- Mapa mięśni (SVG sylwetki) z podświetleniem partii i „heatmapą” objętości.
- Widżety ekranu głównego, Live Activity z timerem przerwy, aplikacja na zegarek.
- Zdjęcia sylwetki, eksport CSV, wersje językowe (EN).

---

## 12. Treść `AGENTS.md` (do utworzenia w T0.3)

```markdown
# AGENTS.md — GymApp

Pełna specyfikacja: PLAN.md (ten dokument). Realizuj zadania po kolei wg PROGRESS.md.

## Komendy
- Start: `npx expo start` (po zmianie babel/metro: `npx expo start -c`)
- Sprawdzenie: `npm run typecheck && npm run lint && npm test`
- Migracja po zmianie schematu: `npm run db:generate`
- Zależności natywne: `npx expo install <pkg>`, potem `npx expo-doctor`

## Reguły
- Ekrany (src/app) nie importują drizzle/db — tylko hooki z src/data/hooks i repozytoria.
- Logika w src/domain = czyste funkcje z testami; czas przekazywany parametrem.
- Wewnętrznie kg/cm/s/m; daty kalendarzowe `YYYY-MM-DD` lokalnie (toDateKey); ID = UUID.
- Nigdy nie edytuj wygenerowanych migracji. Nie zmieniaj historii przy edycji planów.
- Teksty UI tylko w src/i18n/pl.ts. Liczby z inputów przez parseDecimal.
- Jedno zadanie = jeden commit `feat(Tx.y): ...` + aktualizacja PROGRESS.md.
- Niejasność → najprostsze rozwiązanie + wpis w DECISIONS.md.
```

---

## 13. Prompt startowy dla agenta

> Jesteś agentem implementującym aplikację GymApp. Plik `PLAN.md` w katalogu głównym to pełna specyfikacja. Przeczytaj cały plik, szczególnie sekcje 0 (zasady), 3 (architektura), 4 (schemat) i 10 (pułapki). Następnie realizuj zadania z sekcji 9 po kolei, zaczynając od T0.1. Po każdym zadaniu uruchom `npm run typecheck && npm run lint && npm test`, zaktualizuj `PROGRESS.md` i zrób commit. Nie przechodź do kolejnej fazy, jeśli poprzednia ma niezaliczone kryteria akceptacji. Decyzje nieopisane w planie zapisuj w `DECISIONS.md`. Na koniec każdej fazy wypisz krótkie podsumowanie: co zrobione, co odbiega od planu, co wymaga ręcznego sprawdzenia na telefonie.

**Sugerowany podział na sesje agenta:** (1) Faza 0–1 · (2) Faza 2–3 · (3) Faza 4 · (4) Faza 5 · (5) Faza 6 · (6) Faza 7 · (7) Faza 8. Po każdej sesji przetestuj aplikację na telefonie (Expo Go) i zgłoś agentowi poprawki przed kolejną fazą.
