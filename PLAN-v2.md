# GymApp v2 — plan rozwoju (dla agenta AI)

> **Kontekst:** v1 (`PLAN.md`, zadania T0.1–T8.6) jest zrealizowana. Ten dokument opisuje **v2** — zadania `V0.1 … V5.2`.
> **Zakres v2:** nowa kolorystyka (bez niebieskiego) · mapa mięśni SVG · timer przerwy na ekranie blokady · widżet na ekranie głównym · inteligentny trening (progresja, rozgrzewka, kalkulator talerzy, superserie, szablony programów, wykrywanie stagnacji).
> **Platforma:** wyłącznie **Android**, jedno urządzenie, bez publikacji w sklepie (instalacja APK). Bez kont i chmury.
> Stan wiedzy o bibliotekach: listopad 2026 (Expo SDK 58, React Native 0.88, Android 16).

---

## 0. Instrukcja dla agenta

### 0.1 Zasady (obowiązują wszystkie z `PLAN.md` §0 + poniższe)
1. Przeczytaj `PLAN.md` (§0, §3, §4, §10) i `AGENTS.md`, potem ten plik w całości. Realizuj zadania **po kolei**: V0.1 → V5.2.
2. Po każdym zadaniu: `npm run typecheck && npm run lint && npm test`, wpis w `PROGRESS.md` (dodaj sekcję „v2”), commit `feat(V2.3): …`.
3. **Kod natywny tylko przez CNG:** nigdy nie edytuj ręcznie katalogu `android/` (jest generowany przez `npx expo prebuild`). Kod Kotlin żyje w lokalnym module `modules/workout-live/`, zmiany manifestu — w config pluginach. Dodaj `android/` i `ios/` do `.gitignore`.
4. **Od zadania V0.2 aplikacja działa tylko jako development build** (Expo Go nie obsługuje widżetów ani własnych modułów). Komenda startowa: `npx expo start --dev-client`.
5. Każde zadanie z kodem natywnym ma sekcję **„Test ręczny”** — agent nie może jej wykonać; wypisz ją na koniec zadania w podsumowaniu dla człowieka i oznacz w `PROGRESS.md` jako `[ ] test ręczny`.
6. Moduły natywne w testach Jest zawsze mockowane (`__mocks__`); logika, która da się wydzielić, idzie do `src/domain` i ma testy.
7. Gdy dokumentacja biblioteki różni się od tego planu (nazwy propsów, API) — **dokumentacja wygrywa**; zapisz rozbieżność w `DECISIONS.md`.

### 0.2 Definition of Done — jak w `PLAN.md` §0.3, plus:
- [ ] Nowe kolory pochodzą wyłącznie z `src/ui/theme.ts` (zero literałów `#xxxxxx` poza tym plikiem i plikami widżetu/modułu natywnego, które dostają kolory z eksportu `theme`).
- [ ] Zadania natywne: `npx expo prebuild --platform android --clean` przechodzi bez błędów, a `npx expo run:android` buduje aplikację (jeśli środowisko agenta ma Android SDK; jeśli nie — zapisz to w podsumowaniu).

---

## 1. Decyzje technologiczne v2

| Funkcja | Wybór | Dlaczego / uwagi |
|---|---|---|
| Mapa mięśni | **`react-native-body-highlighter`** (MIT, na `react-native-svg`, kompatybilny z Expo) | Gotowe ścieżki SVG przód/tył, kobieta/mężczyzna, `intensity` + własna paleta, `onBodyPartPress`. Partie nie mapują się 1:1 na nasze (np. brak osobnych najszerszych, jeden „deltoids”) → warstwa mapowania w `src/domain/muscleMap.ts`. |
| Timer na ekranie blokady | **Własny lokalny moduł Expo (Kotlin)** `modules/workout-live` | Powiadomienie „w toku” z natywnym **odliczaniem (Chronometer countdown)** — system sam odświeża sekundy, działa przy zablokowanym ekranie i zabitej aplikacji. Na Androidzie 16+ dodatkowo **Live Update** (promowane powiadomienie: rozwinięte na ekranie blokady + „chip” na pasku statusu). Koniec przerwy: `AlarmManager` (dokładny alarm) → powiadomienie z wibracją. Notifee odpada (repozytorium zarchiwizowane w kwietniu 2026), a `expo-notifications` nie obsługuje odliczającego chronometru ani akcji aktualizujących powiadomienie bez JS. |
| Widżet ekranu głównego | **`react-native-android-widget`** (z config pluginem Expo) | Dojrzała biblioteka tylko dla Androida: widżet pisany w JSX, `clickAction="OPEN_URI"` do deep linków, `requestWidgetUpdate` z aplikacji, task handler do odświeżeń okresowych. Alternatywa `expo-widgets` (Android opt-in) — odrzucona, bo dokumentacja nie opisuje obsługi kliknięć/deep linków na Androidzie. Jeśli `react-native-android-widget` okaże się niezgodny z SDK 58 → plan B: `expo-widgets` z `enableAndroid: true` (wpis w `DECISIONS.md`). |
| Inteligentny trening | Czysty TypeScript w `src/domain` + rozszerzenie schematu | Bez nowych zależności. |
| Build | **EAS Build, profil `development` (dev client) i `preview` (APK)**; lokalnie `npx expo run:android` | Aplikacja tylko dla jednego telefonu — wystarczy APK instalowany ręcznie. |

---

## 2. Kolorystyka v2 (bez niebieskiego)

Akcent zmieniony z niebieskiego na **pomarańcz/bursztyn**; tło trybu ciemnego to neutralny, lekko ciepły grafit (bez niebieskiego odcienia). Zmiana dotyczy obu trybów (spójność), ale tryb ciemny jest przeprojektowany w całości.

### 2.1 Tokeny (`src/ui/theme.ts`)

| Token | Ciemny | Jasny | Użycie |
|---|---|---|---|
| `bg` | `#0E0E10` | `#FAFAF9` | tło ekranów |
| `surface` | `#17171A` | `#FFFFFF` | karty |
| `surfaceAlt` | `#202024` | `#F5F5F4` | pola, wiersze serii |
| `surfaceRaised` | `#29292E` | `#FFFFFF` | modale, arkusze, pasek timera |
| `border` | `#313136` | `#E7E5E4` | obramowania, separatory |
| `text` | `#F5F5F4` | `#1C1917` | tekst główny |
| `textMuted` | `#A8A29E` | `#57534E` | tekst pomocniczy, „Poprzednio” |
| `textSubtle` | `#78716C` | `#78716C` | placeholdery, osie wykresów (tylko ≥ 14 px) |
| `primary` | `#FF8A3D` | `#C2410C` | akcent: przyciski, aktywny tab, linie wykresów, zaznaczenia |
| `primaryPressed` | `#F07425` | `#9A3412` | stan wciśnięcia |
| `onPrimary` | `#1C0E04` | `#FFFFFF` | tekst/ikony na `primary` |
| `primaryMuted` | `#3A2414` | `#FFEDD5` | tło zaznaczonych chipów, podświetlenie dnia |
| `success` | `#4ADE80` | `#15803D` | seria ukończona, „wykonano” |
| `successMuted` | `#13301F` | `#DCFCE7` | tło ukończonego wiersza serii |
| `warning` | `#FACC15` | `#A16207` | stagnacja, ostrzeżenia |
| `danger` | `#F87171` | `#B91C1C` | usuwanie, opuszczony trening |
| `dangerMuted` | `#3A1616` | `#FEE2E2` | tło komunikatów błędu |

**Skala „ciepła” (mapa mięśni, heatmapy) — 5 poziomów od słabego do mocnego:**
- ciemny: `#4A2A17`, `#7C3A12`, `#B8500F`, `#F06A16`, `#FFA35C`
- jasny: `#FED7AA`, `#FDBA74`, `#FB923C`, `#EA580C`, `#9A3412`
- `bodyBase` (mięsień nieaktywny): ciemny `#2A2A2F` / jasny `#E7E5E4`; `bodyBorder`: ciemny `#3A3A40` / jasny `#D6D3D1`.
- Mapa w szczegółach ćwiczenia: partia pomocnicza = poziom 2, główna = `primary`.

**Paleta kolorów planów (8, bez niebieskiego)** — przechowywana jako **klucz**, nie hex (kolor zależny od trybu):

| klucz | ciemny | jasny |
|---|---|---|
| `orange` | `#FF8A3D` | `#C2410C` |
| `lime` | `#A3E635` | `#4D7C0F` |
| `emerald` | `#34D399` | `#047857` |
| `teal` | `#2DD4BF` | `#0F766E` |
| `violet` | `#A78BFA` | `#6D28D9` |
| `pink` | `#F472B6` | `#BE185D` |
| `amber` | `#FBBF24` | `#B45309` |
| `red` | `#F87171` | `#B91C1C` |

### 2.2 Miejsca, gdzie niebieski „przecieka” (sprawdź wszystkie)
- **Motyw React Navigation** (`DarkTheme`/`DefaultTheme` mają niebieski `primary`) → własny motyw przekazany do `ThemeProvider` w `src/app/_layout.tsx` (`primary`, `background`, `card`, `text`, `border`, `notification`); `tabBarActiveTintColor = primary`.
- **`react-native-calendars`** — domyślny motyw jest niebieski: ustaw `theme` (`calendarBackground`, `dayTextColor`, `textDisabledColor`, `todayTextColor`, `selectedDayBackgroundColor`, `selectedDayTextColor`, `arrowColor`, `monthTextColor`, `textSectionTitleColor`, `dotColor`) i wymuś przerysowanie po zmianie motywu (`key={scheme}`).
- **`react-native-gifted-charts`** — jawnie `color`, `dataPointsColor`, `frontColor`, `rulesColor`, `xAxisColor`, `yAxisTextStyle`, `pointerConfig` (kolory wskaźnika i etykiety).
- `Switch` (`trackColor`, `thumbColor`), `ActivityIndicator` (`color`), `RefreshControl` (`colors`, `progressBackgroundColor`), `TextInput` (`cursorColor`, `selectionColor`, `selectionHandleColor`), linki, ikony w `IconButton`.
- `app.json`: `splash.backgroundColor`, `android.adaptiveIcon.backgroundColor`, `backgroundColor` — na `bg` z trybu ciemnego.

---

## 3. Zmiany w modelu danych (jedna migracja w V0.3 + jedna w V4.1)

**Migracja A (V0.3) — kolory planów jako klucze:**
- `workout_plans.color` zawiera teraz klucz z palety (`'orange'` itd.). Migracja danych (`npx drizzle-kit generate --custom --name plan_color_keys`): zamień dotychczasowe wartości hex na klucze wg **indeksu w starej palecie** (stara paleta jest w historii git `src/ui/theme.ts`); nieznane → `'orange'`. Wpisz tabelę mapowania w `DECISIONS.md`.

**Migracja B (V4.1) — trening:**
```ts
// exercises
weightIncrementKg: real('weight_increment_kg'),          // null = domyślny dla sprzętu (ustawienia)
// plan_exercises
supersetGroup: text('superset_group'),                   // np. 'A'; null = brak superserii
// session_exercises
supersetGroup: text('superset_group'),                   // snapshot z planu
```
**Nowe klucze `app_settings`:**
`barWeightKg` (20) · `plateInventory` (`[{weightKg:25,pairs:2},{20,2},{15,1},{10,2},{5,2},{2.5,2},{1.25,2}]`) · `defaultIncrements` (`{barbell:2.5, dumbbell:2, machine:5, cable:2.5, kettlebell:4, band:1, other:1, bodyweight:2.5}`) · `progressionAutoFill` (`false`) · `liveNotificationEnabled` (`true`) · `widgetSnapshotVersion` (1).

---

## 4. Specyfikacja logiki domenowej v2 (`src/domain`, każda z testami)

```ts
// muscleMap.ts
type BodySlug = /* typ Slug z react-native-body-highlighter — zaimportuj z biblioteki */;
MUSCLE_TO_SLUGS: Record<MuscleGroupId, BodySlug[]>   // [] = brak reprezentacji (np. cardio)
exerciseMapData(muscles: {muscleGroupId, role}[]): { slug, intensity }[]
//   primary → intensywność „primary”, secondary → poziom 2; gdy kilka grup trafia w ten sam slug → max
volumeMapData(setsPerMuscle: Map<MuscleGroupId, number>, thresholds = [0, 4, 9, 14, 20]): { slug, intensity: 1..5 }[]
//   (0,4] → 1, (4,9] → 2, (9,14] → 3, (14,20] → 4, >20 → 5; 0 → brak wpisu; wiele grup → 1 slug: MAX (nie suma — te same serie liczyłyby się podwójnie)
slugToMuscleGroups(slug): MuscleGroupId[]          // do listy po dotknięciu partii na mapie
```
Mapowanie startowe (zweryfikuj z typem `Slug` zainstalowanej wersji; brakujące → `[]` i wpis w `DECISIONS.md`):
`chest→chest` · `lats→upper-back` · `upper_back→upper-back` · `traps→trapezius` · `lower_back→lower-back` · `front_delts, side_delts, rear_delts→deltoids` · `biceps→biceps` · `triceps→triceps` · `forearms→forearm` · `abs→abs` · `obliques→obliques` · `glutes→gluteal` · `quads→quadriceps` · `hamstrings→hamstring` · `adductors→adductors` · `abductors→abductors` (jeśli brak slugu: `[]`) · `calves→calves` · `cardio→[]`.
Test: każda grupa z seeda ma wpis w `MUSCLE_TO_SLUGS`; każdy niepusty slug istnieje w typie biblioteki.

```ts
// progression.ts — podwójna progresja
type Suggestion = { action: 'increase' | 'hold' | 'decrease'; weightKg: number | null; reps?: number; reason: 'all_sets_hit_top' | 'below_min_twice' | 'keep_going' | 'no_history' };
suggestNextTarget(input: {
  trackingType; equipment; incrementKg: number;           // z exercise.weightIncrementKg ?? defaultIncrements[equipment]
  targetSets: number; repsMin: number | null; repsMax: number | null; targetDurationSec?: number | null;
  lastSessions: WorkingSet[][];                           // ostatnie 2 sesje, tylko serie robocze ukończone
}): Suggestion
```
Reguły:
- `weight_reps`: `W` = najcięższy ciężar w ostatniej sesji. Jeśli liczba serii z `W` ≥ `targetSets` i każda ma `reps ≥ repsMax` → `increase`, `W + incrementKg`. Jeśli w **obu** ostatnich sesjach seria z `W` miała `reps < repsMin` → `decrease`, `roundToIncrement(W × 0,9, incrementKg)`. W przeciwnym razie → `hold` (`W`, `reps` = najwyższe powtórzenia z ostatniej sesji + 1, max `repsMax`).
- `bodyweight_reps`: wszystkie serie ≥ `repsMax` → `increase` z obciążeniem dodatkowym `+incrementKg` (od 0); poniżej → jak wyżej, ale bez `decrease` przy obciążeniu 0.
- `duration`: wszystkie serie ≥ `targetDurationSec` → `increase` o 10% (zaokrąglone do 5 s; pole `weightKg = null`).
- Brak historii lub brak `repsMin/repsMax` → `no_history`.

```ts
// warmup.ts
warmupSets(workingKg: number, opts: { equipment; barKg: number; incrementKg: number }): { weightKg: number; reps: number }[]
//  barbell: [bar×10 jeśli workingKg ≥ bar×1,5] + 40%×5, 60%×3, 80%×2 (zaokrąglone w dół do 2×najmniejszy talerz = 2,5 kg)
//           pomiń wartości < bar, ≥ workingKg i duplikaty
//  dumbbell/machine/cable/kettlebell: 50%×8, 75%×4 (zaokrąglone w dół do incrementKg, pomiń ≤ 0 i duplikaty)
//  bodyweight/duration/distance: []
```

```ts
// plates.ts
platesPerSide(targetKg, barKg, inventory: {weightKg; pairs}[]):
  { ok: true; plates: number[]; perSideKg: number; achievedKg: number; remainderKg: number }
| { ok: false; reason: 'below_bar' }
//  zachłannie od największego talerza, z limitem par; remainderKg > 0 → UI pokazuje „najbliżej: X kg”
```

```ts
// superset.ts
normalizeSupersetGroups<T extends { id; supersetGroup: string | null }>(ordered: T[]): T[]
//  grupy muszą być ciągłe i mieć ≥ 2 elementy; inaczej supersetGroup = null; etykiety przenumerowane A, B, C… w kolejności występowania
supersetLabels(ordered): Map<id, string>            // 'A1','A2','B1'…; bez grupy → brak etykiety
nextStepAfterSet(structure: { sessionExerciseId; supersetGroup; restSec; sets: { id; setIndex; isCompleted }[] }[], completedSetId):
  { restSec: number | null; focus: { sessionExerciseId; setIndex } | null }
//  bez superserii: rest = restSec ćwiczenia, focus = następna nieukończona seria tego ćwiczenia (albo pierwsza następnego)
//  w superserii: jeśli w tej rundzie (setIndex) są jeszcze nieukończone ćwiczenia grupy → rest = null, focus = kolejne ćwiczenie grupy, ten sam setIndex
//               jeśli to ostatnie ćwiczenie rundy → rest = max(restSec członków grupy), focus = pierwsze ćwiczenie grupy, setIndex + 1
```

```ts
// stagnation.ts
detectStagnation(history: ExerciseSessionPoint[] /* {date, value} — e1RM lub max powt. dla BW */, todayKey):
  { stagnant: true; bestDate: string; bestValue: number; sessionsSince: number; daysSince: number } | { stagnant: false }
//  stagnacja: od sesji z najlepszym wynikiem minęło ≥ 4 sesje ORAZ ≥ 21 dni ORAZ ćwiczenie wykonano w ostatnich 14 dniach;
//  „najlepszy” = wartość, którą przebito o < 1% traktuj jako równą (szum)
stagnationAdvice(stagnantCount: number): 'deload' | 'variation'
//  ≥ 3 ćwiczenia w stagnacji → 'deload' (tydzień: −10% ciężaru, −1/3 serii); w innym razie 'variation' (zmień zakres powtórzeń lub wariant)
```

```ts
// widgetSnapshot.ts
type WidgetSnapshot = {
  v: 1; generatedAt: number;
  days: { date: string; plans: { id: string; name: string; colorKey: string; status: 'planned'|'done'|'missed' }[] }[]; // dziś + 6 dni
  activeSession: { planName: string | null; startedAt: number; doneSets: number; totalSets: number } | null;
  week: { done: number; planned: number };
  lastWorkout: { date: string; planName: string | null; volumeKg: number } | null;
};
buildWidgetSnapshot(input, now): WidgetSnapshot
pickWidgetDay(snapshot, todayKey): Day | null        // null gdy snapshot za stary (> 6 dni) → widżet: „Otwórz aplikację”
```

```ts
// liveContent.ts — treść powiadomienia „trening w toku”
buildLiveContent(session, uiState, now): { title: string; subtitle: string; nextLabel: string | null }
//  title: nazwa planu lub „Trening”; subtitle: „7/18 serii · 42 min”;
//  nextLabel: „Następnie: Wyciskanie · 80 kg × 8” (pierwsza nieukończona seria) lub null
```

---

## 5. Plan realizacji — zadania

### FAZA V0 — Przygotowanie

**V0.1 Audyt stanu projektu**
- Kroki: przeczytaj kod i porównaj z `PLAN.md` (struktura §3, schemat §4, trasy §6). Wypisz rozbieżności w `DECISIONS.md` (sekcja „Audyt v2”). Upewnij się, że testy są zielone; napraw tylko to, co blokuje v2. Dodaj sekcję „v2” w `PROGRESS.md` z listą zadań z tego pliku.
- AC: `typecheck/lint/test` zielone; lista rozbieżności zapisana; żadnych zmian funkcjonalnych.

**V0.2 Tylko Android + development build**
- Kroki: `app.json`: `"platforms": ["android"]`, `android.package` (np. `com.hubert.gymapp`), usuń konfigurację iOS. `npx expo install expo-dev-client`. `eas.json`: profile `development` (`developmentClient: true`, `distribution: internal`, `android.buildType: apk`), `preview` (APK), `production` (APK — nie publikujemy). Dodaj `android/` do `.gitignore`. README: jak zbudować i zainstalować dev build (`eas build -p android --profile development`) i jak uruchomić (`npx expo start --dev-client`); alternatywa lokalna `npx expo run:android`.
- AC: `npx expo prebuild --platform android --clean` bez błędów; `npx expo-doctor` czysto.
- Test ręczny: zainstaluj dev build na telefonie, aplikacja działa jak w v1.

**V0.3 Nowa kolorystyka**
- Kroki: przepisz `src/ui/theme.ts` wg §2.1 (eksportuj `palette`, `planColors`, `heatScale`, `getPlanColor(key, scheme)`). Migracja A z §3 + aktualizacja wyboru koloru w edytorze planu (klucze). Przejdź po wszystkich miejscach z §2.2. Usuń wszystkie literały kolorów spoza `theme.ts` (`grep -rnE "#[0-9a-fA-F]{3,8}\b|'blue'|rgb\(" src`). Dodaj `src/ui/__tests__/theme.test.ts`: funkcja kontrastu WCAG i asercje — `text`/`bg`, `text`/`surface`, `onPrimary`/`primary`, `primary`/`bg` ≥ 4,5:1, `textMuted`/`surface` ≥ 4,5:1, dla obu trybów.
- AC: test kontrastu zielony; grep nie znajduje kolorów poza `theme.ts`; migracja przetestowana na bazie testowej (plan z hexem starej palety → poprawny klucz).
- Test ręczny: przejrzyj wszystkie taby w trybie ciemnym — nigdzie niebieskiego (tab bar, kalendarz, wykresy, przełączniki, kursor w polach, wskaźniki ładowania).

### FAZA V1 — Mapa mięśni

**V1.1 Biblioteka i mapowanie**
- Kroki: `npm i react-native-body-highlighter` (react-native-svg już jest). Sprawdź w README zainstalowanej wersji: props (`data`, `side`, `gender`, `scale`, `colors`, `border`, `defaultFill`, `onBodyPartPress`) i typ `Slug`. Zaimplementuj `src/domain/muscleMap.ts` (§4) + testy.
- AC: testy mapowania zielone (w tym pokrycie wszystkich grup z seeda).

**V1.2 Komponent `MuscleMap`**
- Kroki: `src/ui/MuscleMap.tsx` (opakowanie biblioteki — ekrany nie importują jej bezpośrednio). Props: `data: {slug, intensity}[]`, `mode: 'exercise' | 'heat'`, `view: 'both' | 'front' | 'back'` (domyślnie `both` = dwie sylwetki obok siebie), `gender` (z profilu: `female` → female, inaczej male), `onMusclePress?(slug)`, `size: 'sm' | 'md' | 'lg'`. Kolory z motywu: `exercise` → `[heatScale[1], primary]`, `heat` → `heatScale` (5 poziomów); `defaultFill = bodyBase`, `border = bodyBorder`. Komponent `MuscleLegend` (dla `heat`: 5 kwadratów z opisami „1–4”, „5–9”, „10–14”, „15–20”, „20+ serii/tydz.”; dla `exercise`: „Główne”, „Pomocnicze”). Memoizacja (`React.memo`, `useMemo` dla `data`). `accessibilityLabel` z listą partii słownie.
- AC: test RNTL — renderuje się dla pustych danych i dla danych; galeria w `dev-ui.tsx` pokazuje oba tryby w obu motywach.

**V1.3 Mapa w szczegółach ćwiczenia**
- Kroki: `exercises/[id].tsx` — nad listą partii: `MuscleMap mode="exercise"` + legenda. Dotknięcie partii → podświetla odpowiadające chipy pod mapą. Dodatkowo mini-mapa (`size="sm"`, tylko widok z większą liczbą aktywnych partii) w wierszu listy ćwiczeń — **tylko jeśli** FlashList zachowuje płynność (≥ 55 fps na długiej liście w profilerze); jeśli nie — pomiń i zapisz w `DECISIONS.md`.
- AC: dla „Wyciskanie sztangi na ławce płaskiej” klatka w kolorze `primary`, triceps i barki w kolorze pomocniczym; partie bez reprezentacji (np. Kondycja) wymienione pod mapą tekstem.

**V1.4 Mapa w analityce objętości, podsumowaniu treningu i edytorze planu**
- Kroki: (a) Analityka → sekcja *Objętość*: na górze `MuscleMap mode="heat"` ze **średnią tygodniową liczbą serii roboczych** na partię w wybranym zakresie (`weeklySetsPerMuscle` uśrednione po tygodniach zakresu → `volumeMapData`). Przełącznik „Średnia z zakresu / Ostatni tydzień”. Dotknięcie partii → arkusz z listą grup (`slugToMuscleGroups`), liczbą serii i 3 ćwiczeniami, które najbardziej się do niej przyczyniły. Pod mapą zostaje dotychczasowy wykres słupkowy. (b) Podsumowanie treningu (`workout/summary/[id]`): mapa `heat` dla serii z tej sesji (progi `[0, 2, 5, 8, 12]`). (c) Edytor planu: w stopce „Partie w tym planie” mała mapa `heat` (progi jak w b).
- AC: zmiana zakresu dat zmienia mapę; dane mapy zgodne z wykresem słupkowym (test domeny na wspólnych danych).

### FAZA V2 — Timer przerwy na ekranie blokady

**V2.1 Szkielet modułu natywnego**
- Kroki: `npx create-expo-module@latest --local workout-live` (tylko Android; usuń pliki iOS/web lub zostaw zaślepki rzucające `UnavailabilityError`). API w TS (`modules/workout-live/index.ts`):
  ```ts
  showWorkout(p: { sessionId: string; title: string; subtitle: string; startedAt: number; colorArgb: number }): void
  startRest(p: { endsAt: number; totalSec: number; title: string; subtitle: string; nextLabel: string | null }): void
  adjustRest(deltaSec: number): void
  endRest(): void              // pominięcie → powrót do stanu „trening”
  hide(): void                 // koniec/odrzucenie treningu
  getState(): { mode: 'hidden' | 'workout' | 'rest'; restEndsAt: number | null; lastNativeActionAt: number }
  canPostPromoted(): boolean   // Android 16+: czy system pozwala na Live Update
  openPromotedSettings(): void
  addListener('onAction', (e: { action: 'skip' | 'add15' | 'restDone'; restEndsAt: number | null; at: number }) => void)
  ```
  Config plugin modułu (`modules/workout-live/plugin/`): uprawnienia `POST_NOTIFICATIONS`, `USE_EXACT_ALARM`, `VIBRATE`, `POST_PROMOTED_NOTIFICATIONS`; rejestracja `BroadcastReceiver`ów (`RestActionReceiver`, `RestDoneReceiver`, `exported=false`). Mock Jest w `modules/workout-live/__mocks__/index.ts`.
- AC: prebuild + build przechodzą; wywołanie `getState()` z JS zwraca `hidden`.

**V2.2 Powiadomienie „trening w toku” z chronometrem**
- Kroki (Kotlin, `androidx.core.app.NotificationCompat`):
  - Kanał `workout_live`: `IMPORTANCE_LOW` (bez dźwięku), `lockscreenVisibility = VISIBILITY_PUBLIC`, `setShowBadge(false)`.
  - Stan **workout**: `setOngoing(true)`, `setOnlyAlertOnce(true)`, `setCategory(CATEGORY_STOPWATCH)`, `setVisibility(VISIBILITY_PUBLIC)`, `setUsesChronometer(true)`, `setWhen(startedAt)` (liczy w górę), tytuł/podtytuł, mała ikona (monochromatyczny wektor hantli w `plugin` → `res/drawable`), `setColor(colorArgb)` = `primary`, `contentIntent` → deep link `gymapp://workout/active` (`PendingIntent.FLAG_IMMUTABLE`).
  - Stan **rest**: `setUsesChronometer(true)`, `setChronometerCountDown(true)`, `setWhen(endsAt)`, tytuł „Przerwa”, podtytuł = `nextLabel`, akcje: **„+15 s”**, **„Pomiń”** (`PendingIntent` do `RestActionReceiver`), pasek postępu `setProgress(totalSec, 0, false)` (statyczny — sekundy liczy chronometr).
  - Stan zapisywany w `SharedPreferences` (`mode`, `restEndsAt`, `totalSec`, `title`, `subtitle`, `nextLabel`, `startedAt`, `lastNativeActionAt`), żeby receivery mogły odtworzyć powiadomienie bez JS.
- AC: kompilacja; testy JS adaptera (V2.5) na mocku.
- Test ręczny: start treningu → powiadomienie z rosnącym czasem na ekranie blokady; ✓ serii → odliczanie przerwy na ekranie blokady.

**V2.3 Koniec przerwy (alarm) i akcje z ekranu blokady**
- Kroki: przy `startRest`/`adjustRest`: `AlarmManager.setExactAndAllowWhileIdle(RTC_WAKEUP, endsAt, pi)` (gdy `canScheduleExactAlarms()` = false → `setAndAllowWhileIdle` + wpis do logu). `RestDoneReceiver`: kanał `rest_done` (`IMPORTANCE_HIGH`, wibracja `[0, 400, 200, 400]`, domyślny dźwięk powiadomienia, `VISIBILITY_PUBLIC`), powiadomienie „Koniec przerwy — czas na serię” (`setAutoCancel(true)`, `setTimeoutAfter(60_000)`), przełącza powiadomienie główne na stan **workout**, emituje `onAction{restDone}`. `RestActionReceiver`: `add15` → `restEndsAt += 15 s`, przestawia alarm, odświeża powiadomienie; `skip` → anuluje alarm, stan **workout**. Każda akcja ustawia `lastNativeActionAt` i emituje `onAction` (jeśli moduł żyje — statyczna referencja do instancji modułu).
- AC: kompilacja; scenariusze opisane w komentarzu KDoc.
- Test ręczny: (1) przerwa 30 s, zablokuj telefon → po 30 s wibracja i powiadomienie; (2) to samo z aplikacją usuniętą z „ostatnich”; (3) „+15 s” i „Pomiń” z ekranu blokady działają; (4) po odblokowaniu aplikacja pokazuje ten sam stan timera.

**V2.4 Live Update (Android 16+)**
- Kroki: gdy `Build.VERSION.SDK_INT >= 36`: `NotificationCompat.Builder#setRequestPromotedOngoing(true)` i (dla stanu rest) `setShortCriticalText` z czasem zakończenia („do 14:32”) — sprawdź w dokumentacji „Create live update notifications” aktualne wymagania promowania (ongoing, tytuł, dozwolony styl, brak `setColorized`) i dostosuj builder. `canPostPromoted()` = `NotificationManager.canPostPromotedNotifications()`. Gdy system odmówi promowania, powiadomienie działa jak zwykłe ongoing — bez błędów.
- AC: kompilacja z `compileSdk` ≥ 36 (ustaw przez `expo-build-properties`, jeśli SDK 58 domyślnie ma niższy).
- Test ręczny (Android 16+): chip z czasem na pasku statusu; rozwinięta karta na ekranie blokady.

**V2.5 Integracja z JS i uprawnienia**
- Kroki: `src/features/workout/liveNotification.ts` — adapter: subskrybuje `workoutUiStore` (timer) i dane aktywnej sesji; wywołuje `showWorkout`/`startRest`/`adjustRest`/`endRest`/`hide` (treść z `buildLiveContent`, §4). **Źródło prawdy:** `restEndsAt` w store; przy `AppState → active` adapter woła `getState()` i jeśli `lastNativeActionAt` > ostatniej akcji JS → nadpisuje store stanem natywnym (akcje z ekranu blokady wygrywają). Listener `onAction` aktualizuje store na żywo. Usuń z v1 (T8.3a) planowanie powiadomienia o końcu przerwy przez `expo-notifications` (żeby nie było podwójnych alertów); przypomnienia treningowe (T8.3b) zostają. Uprawnienie `POST_NOTIFICATIONS` (przez `expo-notifications.requestPermissionsAsync`) proszone przy pierwszym starcie treningu z ekranem wyjaśniającym. Ustawienia: przełącznik `liveNotificationEnabled`; przy Androidzie 16+ wiersz „Live Update na ekranie blokady” → `openPromotedSettings()` gdy `canPostPromoted()` = false; podpowiedź „Jeśli treść nie jest widoczna na ekranie blokady: Ustawienia → Powiadomienia → Ekran blokady → Pokaż całą treść”.
- AC: testy jednostkowe adaptera (mock modułu): start sesji → `showWorkout`; ✓ serii → `startRest` z poprawnym `endsAt`; „+15” w aplikacji → `adjustRest(15)`; akcja natywna `skip` przy powrocie z tła → store bez timera; zakończenie treningu → `hide`. `buildLiveContent` przetestowane.
- Test ręczny: pełny trening z zablokowanym telefonem między seriami.

### FAZA V3 — Widżet na ekranie głównym

**V3.1 Instalacja i widżet „hello”**
- Kroki: `npm i react-native-android-widget`; config plugin w `app.json` z dwoma widżetami: `TodayWidget` (2×2, `targetCellWidth: 2`, `targetCellHeight: 2`) i `WeekWidget` (4×2), `updatePeriodMillis: 1800000`, opisy PL, `previewImage`. Własny plik wejściowy `index.ts` (`import 'expo-router/entry'` + `registerWidgetTaskHandler(widgetTaskHandler)`), w `package.json` `"main": "index.ts"`. Task handler obsługuje `WIDGET_ADDED`, `WIDGET_UPDATE`, `WIDGET_RESIZED` (render) i `WIDGET_DELETED` (nic). Sprawdź w dokumentacji biblioteki aktualne nazwy komponentów (`FlexWidget`, `TextWidget`, `SvgWidget`…) i propsów kliknięć.
- AC: prebuild + build przechodzą.
- Test ręczny: oba widżety da się dodać na ekran główny i pokazują tekst testowy.

**V3.2 Snapshot danych widżetu**
- Kroki: `src/domain/widgetSnapshot.ts` (§4) + testy. `src/features/widget/widgetStore.ts`: zapis/odczyt JSON w `FileSystem.documentDirectory + 'widget-snapshot.json'` (task handler działa w headless JS — czyta plik, **nie** otwiera bazy). Hook `useWidgetSync()` w root layout: live queries (sesje, harmonogram, plany, aktywna sesja) → `buildWidgetSnapshot` → zapis pliku → `requestWidgetUpdate` dla obu widżetów; debounce 1 s; dodatkowo przy `AppState → background`.
- AC: testy domeny (dzisiejszy plan, dzień odpoczynku, aktywna sesja, przestarzały snapshot, przejście przez północ — `pickWidgetDay` wybiera nowy dzień ze snapshotu bez otwierania aplikacji).

**V3.3 Wygląd widżetów i deep linki**
- Kroki: komponenty w `src/features/widget/`. Kolory z `theme` (tryb ciemny domyślnie; jeśli biblioteka udostępnia motyw systemu w `widgetInfo` — dopasuj). Zaokrąglenia 16 dp, tło `surface`, akcent `primary`.
  - **TodayWidget (2×2):** (a) trening w toku → „Trening w toku”, nazwa planu, „7/18 serii”, przycisk **Wróć** → `gymapp://workout/active`; (b) plan na dziś → pasek koloru planu, „Dziś: Push”, przycisk **Rozpocznij** → `gymapp://workout/start?planId=…`; (c) wykonano → „Push ✓”, objętość; (d) odpoczynek → „Odpoczynek”, „Następny: śr · Pull”; (e) brak danych → „Otwórz GymApp”.
  - **WeekWidget (4×2):** góra jak TodayWidget (wariant poziomy), dół: 7 kropek pn–nd (pełna = wykonany, obrys = zaplanowany, czerwona = opuszczony, kolor planu), „3/4 w tym tygodniu”, ostatni trening.
  - Nowa trasa `src/app/workout/start.tsx`: czyta `planId`, wywołuje `useStartWorkout` (obsługa `SessionInProgressError` jak w T5.5), potem `router.replace('/workout/active')`.
- AC: testy RNTL nie są wymagane dla widżetów; deep link `start` przetestowany jednostkowo (logika wydzielona do funkcji).
- Test ręczny: kliknięcie „Rozpocznij” na widżecie przy zamkniętej aplikacji otwiera trening z właściwego planu; po ✓ serii widżet pokazuje postęp (≤ kilka sekund od wyjścia z aplikacji); po północy widżet pokazuje nowy dzień.

### FAZA V4 — Inteligentny trening

**V4.1 Migracja B i ustawienia**
- Kroki: zmiany schematu z §3 (`npm run db:generate`), nowe klucze ustawień z wartościami domyślnymi, typy. Edytor ćwiczenia: pole „Skok ciężaru” (puste = domyślny dla sprzętu, placeholder pokazuje domyślny). Ustawienia → sekcja „Sztanga i talerze” (waga gryfu, lista talerzy z liczbą par) i „Domyślne skoki ciężaru” (per sprzęt). `sessionRepo.start` kopiuje `supersetGroup` z planu do sesji.
- AC: testy migracji (stare dane nienaruszone) i repozytorium ustawień.

**V4.2 Podpowiedzi progresji**
- Kroki: `src/domain/progression.ts` (§4) + testy (wszystkie gałęzie). `exerciseRepo/sessionRepo.getLastWorkingSessions(exerciseId, 2, excludeSessionId)`. Ekran treningu: na karcie ćwiczenia (gdy jest `planExerciseId` i sugestia ≠ `no_history`) baner: „↑ Spróbuj 62,5 kg — ostatnio 3 × 12” / „→ Zostań przy 60 kg, celuj w 11 powt.” / „↓ Zejdź do 54 kg — 2× poniżej 8 powt.”, przycisk **Zastosuj** (wpisuje ciężar we wszystkie nieukończone serie robocze). Ustawienie `progressionAutoFill` = true → sugestia wpisywana automatycznie przy starcie sesji (zamiast wartości z poprzedniego treningu), z oznaczeniem „sugestia”.
- AC: testy domeny; test repo prefill z `progressionAutoFill`.

**V4.3 Generator serii rozgrzewkowych**
- Kroki: `src/domain/warmup.ts` (§4) + testy. W menu karty ćwiczenia: **„Dodaj rozgrzewkę”** (aktywne, gdy pierwsza seria robocza ma ciężar) → wstawia serie `kind='warmup'` przed roboczymi (przenumerowanie `setIndex`), oznaczone „R1, R2…”. Serie rozgrzewkowe nie uruchamiają timera przerwy dłuższego niż 60 s.
- AC: testy domeny, m.in.: sztanga 100 kg → `[20×10, 40×5, 60×3, 80×2]`; sztanga 25 kg → `[20×2]` (25 < 1,5 × 20, więc bez gryfu ×10; 40% i 60% poniżej gryfu); hantle 30 kg, skok 2 kg → `[14×8, 22×4]` (zaokrąglenie w dół); podciąganie → `[]`.

**V4.4 Kalkulator talerzy**
- Kroki: `src/domain/plates.ts` (§4) + testy (w tym brak wystarczających talerzy, 1,25 kg, cel poniżej gryfu). Komponent `PlateCalculatorSheet` (formSheet): pole celu (domyślnie wartość z dotkniętej serii), wizualizacja jednej strony gryfu — prostokąty o wysokości proporcjonalnej do wagi talerza, kolory z `heatScale` wg wielkości (bez kolorów olimpijskich), podpisy wag; „Na stronę: 25 + 10 + 2,5 = 37,5 kg”; ostrzeżenie przy `remainderKg > 0`. Dostęp: ikona talerza przy polu ciężaru w `SetRow` (tylko `equipment = barbell`) i z menu ćwiczenia.
- AC: testy domeny; test RNTL arkusza (renderuje listę talerzy dla 100 kg).

**V4.5 Superserie**
- Kroki: `src/domain/superset.ts` (§4) + testy. Edytor planu: tryb zaznaczania (długie przytrzymanie) → zaznacz ≥ 2 **sąsiednie** ćwiczenia → „Połącz w superserię”; na grupie akcja „Rozdziel”. Po każdym przesunięciu/usunięciu → `normalizeSupersetGroups`. Wizualnie: wspólna ramka/pasek z lewej i etykiety A1/A2. Ekran treningu: ćwiczenia grupy w jednej karcie-ramce z etykietami; po ✓ serii → `nextStepAfterSet` decyduje o timerze (brak przerwy między ćwiczeniami rundy) i przewija/ustawia fokus na następne pole. Powiadomienie (V2) pokazuje w `nextLabel` kolejne ćwiczenie superserii.
- AC: testy domeny (normalizacja po przesunięciu poza grupę, grupa 1-elementowa znika, kolejność rund w `nextStepAfterSet`, różne `restSec` → max).

**V4.6 Szablony programów**
- Kroki: `src/data/templates/programs.ts` — dane statyczne (odwołania do ćwiczeń przez `seedKey`; `rest` w s):
  - **FBW A/B** (rotacja, domyślnie pn/śr/pt): **A:** back_squat 3×5–8 (180), bench_press 3×5–8 (180), barbell_row 3×6–10 (150), lateral_raise 2×12–15 (90), plank 3×45 s (60). **B:** deadlift 3×3–5 (180), overhead_press 3×5–8 (150), pull_up 3×5–10 (150), bulgarian_split_squat 2×8–12 (120), hanging_leg_raise 3×8–12 (60).
  - **Upper/Lower** (rotacja U→L, domyślnie pn/wt/czw/pt): **Upper:** bench_press 4×6–8 (180), barbell_row 4×6–8 (150), seated_db_press 3×8–12 (120), lat_pulldown 3×8–12 (120), barbell_curl 2×10–12 (90), triceps_pushdown 2×10–12 (90). **Lower:** back_squat 4×5–8 (180), romanian_deadlift 3×8–10 (150), bulgarian_split_squat 3×8–12 (120), leg_curl 3×10–12 (90), standing_calf_raise 3×10–15 (60), plank 3×45 s (60).
  - **PPL** (rotacja Push→Pull→Legs, domyślnie pn/śr/pt lub 6 dni pn–sob): **Push:** bench_press 4×6–8 (180), overhead_press 3×6–10 (150), incline_db_press 3×8–12 (120), lateral_raise 3×12–15 (90), triceps_pushdown 3×10–12 (90). **Pull:** pull_up 4×5–10 (150), barbell_row 3×6–10 (150), seated_cable_row 3×10–12 (120), face_pull 3×12–15 (90), barbell_curl 3×8–12 (90), hammer_curl 2×10–12 (90). **Legs:** back_squat 4×5–8 (180), romanian_deadlift 3×8–10 (150), leg_press 3×10–12 (120), leg_curl 3×10–12 (90), standing_calf_raise 4×10–15 (60), hanging_leg_raise 3×10–15 (60).
  - `applyTemplate(db, { templateId, weekdays, startDate, now })` w repo (transakcja): tworzy plany (nazwa zajęta → sufiks „(2)”), ćwiczenia planów (pomija brakujące/zarchiwizowane `seedKey` i zwraca ich listę), regułę harmonogramu `rotation`. Kreator: Plany → „Z szablonu” → wybór szablonu (opis, liczba dni, mapa mięśni `heat` dla tygodnia programu z V1) → dni tygodnia → data startu → podgląd 6 najbliższych treningów → **Utwórz**.
- AC: testy `applyTemplate` (liczba planów, ćwiczeń, poprawna rotacja, konflikty nazw); kreator tworzy działający harmonogram.

**V4.7 Wykrywanie stagnacji**
- Kroki: `src/domain/stagnation.ts` (§4) + testy. Hook `useStagnation()` (ćwiczenia z ostatnich 8 tygodni → historia z `analyticsRepo` → `detectStagnation`). Ekran „Dziś”: karta (max 3 pozycje, kolor `warning`): „Wyciskanie — brak progresu od 4 tyg. (5 treningów)” + porada wg `stagnationAdvice`; przycisk „Ukryj na 2 tygodnie” (zapis w `app_settings` `stagnationDismissed: {exerciseId: untilDate}`). Analityka → ekran ćwiczenia: odznaka „Stagnacja od …” i pionowa linia na wykresie w dniu ostatniego rekordu. Karta ćwiczenia w treningu: mały chip „stagnacja”.
- AC: testy domeny (szum < 1%, zbyt mało sesji, ćwiczenie nieużywane od 3 tyg. ≠ stagnacja, wiele ćwiczeń → `deload`).

### FAZA V5 — Domknięcie

**V5.1 Regresja i E2E**
- Kroki: przejrzyj wszystkie ekrany v1 pod kątem nowej kolorystyki i nowych funkcji (stany puste, ciemny motyw, długie nazwy w widżecie, superserie w historii i edycji sesji, rozgrzewka nie liczy się do analityki — `kind='warmup'` jest już wykluczany). Zaktualizuj scenariusze Maestro: `06_superset.yaml`, `07_template.yaml`, `08_progression.yaml`. Uzupełnij README (widżety, uprawnienia, Live Update, budowanie APK).
- AC: `typecheck/lint/test` zielone; pokrycie `src/domain` ≥ 90%.

**V5.2 Build APK i instalacja**
- Kroki: `eas build -p android --profile preview` (lub lokalnie `npx expo run:android --variant release`). Opisz w README aktualizację aplikacji bez utraty danych (ten sam `android.package` i klucz podpisu — EAS przechowuje keystore; przy buildzie lokalnym zachowaj keystore poza repo) i zalecenie: przed instalacją nowej wersji zrób backup (T8.1).
- AC: APK zbudowany (uruchamia człowiek).
- Test ręczny (pełna lista dla Huberta): widżety (oba rozmiary, wszystkie stany), timer na zablokowanym ekranie (z zabitą aplikacją), akcje +15/Pomiń, mapa mięśni w ćwiczeniu/planie/analityce/podsumowaniu, superseria w treningu, szablon PPL, sugestia progresji po treningu z pełnym zakresem powtórzeń, kalkulator talerzy, brak niebieskiego w trybie ciemnym.

---

## 6. Pułapki v2

1. **Ręczne edycje `android/` znikają** przy `prebuild --clean` — wszystko przez config pluginy i `modules/`.
2. **`PendingIntent` bez `FLAG_IMMUTABLE`** crashuje na Androidzie 12+.
3. **Exact alarm:** bez `USE_EXACT_ALARM` alarm może się spóźnić w trybie Doze o minuty. Niektórzy producenci (Samsung, Xiaomi) dodatkowo ubijają aplikacje — w README instrukcja „Bateria → Bez ograniczeń” dla GymApp.
4. **Chronometr liczy od `when`** — `when` w ms epoch (`System.currentTimeMillis()`-owa skala), nie `elapsedRealtime`.
5. **Podwójne alerty** końca przerwy, jeśli zostanie stary kod `expo-notifications` z T8.3a — usuń go w V2.5.
6. **Task handler widżetu działa w headless JS** — bez UI, bez hooków, bez otwierania bazy; tylko plik snapshotu. Każdy błąd w handlerze = pusty widżet → `try/catch` i widok „Otwórz GymApp”.
7. **Widżet nie odświeża się co sekundę** — nie pokazuj w nim odliczania przerwy (to rola powiadomienia).
8. **Mapa mięśni jest uproszczona** (jeden slug na barki, wspólny dla najszerszych i środka pleców) — tekstowa lista partii pod mapą jest źródłem szczegółów; agregacja po slugu = MAX, nie suma.
9. **React Navigation i react-native-calendars mają domyślnie niebieskie akcenty** — sprawdź §2.2.
10. **Superserie po edycji planu** — zawsze `normalizeSupersetGroups` po każdej zmianie kolejności/usunięciu, inaczej powstaną „rozerwane” grupy.
11. **Rozgrzewka w analityce** — upewnij się, że każde zapytanie analityczne filtruje `kind = 'working'`.

---

## 7. Dopisz do `AGENTS.md` (sekcja „v2”)

```markdown
## v2
- Plan: PLAN-v2.md (zadania V0.1–V5.2). Tylko Android, development build: `npx expo start --dev-client`.
- Nie edytuj android/ — kod natywny w modules/workout-live, manifest przez config pluginy; po zmianach `npx expo prebuild --platform android --clean`.
- Kolory wyłącznie z src/ui/theme.ts (test kontrastu musi przechodzić). Kolor planu = klucz palety, nie hex.
- Moduły natywne mockowane w Jest; logika natywnych funkcji wydzielona do src/domain (liveContent, widgetSnapshot).
- Mapa mięśni tylko przez src/ui/MuscleMap (nie importuj react-native-body-highlighter w ekranach).
- Zadania natywne kończą się listą „Test ręczny” dla człowieka.
```

---

## 8. Prompt startowy dla agenta

> Realizujesz v2 aplikacji GymApp. Przeczytaj `AGENTS.md`, `PLAN.md` (§0, §3, §4, §10) i cały `PLAN-v2.md`. Wykonuj zadania V0.1 → V5.2 po kolei; po każdym uruchom `npm run typecheck && npm run lint && npm test`, zaktualizuj `PROGRESS.md` i zrób commit `feat(Vx.y): …`. Kod natywny tylko w `modules/workout-live` i config pluginach — nigdy nie edytuj `android/`. Gdy dokumentacja biblioteki różni się od planu, trzymaj się dokumentacji i zapisz to w `DECISIONS.md`. Na końcu każdej fazy wypisz: co zrobione, co odbiega od planu, oraz listę „Test ręczny” do wykonania na telefonie.

**Sugerowany podział na sesje agenta:** (1) V0 · (2) V1 · (3) V2 · (4) V3 · (5) V4.1–V4.4 · (6) V4.5–V4.7 · (7) V5. Po sesjach 3 i 4 koniecznie zrób testy ręczne na telefonie (zablokowany ekran, widżet) — zanim agent pójdzie dalej.
