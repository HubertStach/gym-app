# DECISIONS.md — dziennik decyzji

Szablon wpisu:

```
## YYYY-MM-DD — <Tx.y> <krótki tytuł>
- Problem:
- Decyzja:
- Powód:
```

---

## 2026-11-28 — T0.1 Projekt w istniejącym repo zamiast `create-expo-app gym-app`

- Problem: repo `gymapp` zawierało już szablon `create-expo-app` (SDK 58, Expo Router, `src/app`).
- Decyzja: użyto istniejącego szablonu w katalogu głównym repo (nie podkatalog `gym-app/`); usunięto przykładowe ekrany, komponenty, hooki, `scripts/reset-project.js` i nieużywane obrazki.
- Powód: identyczny wynik, bez duplikowania projektu.

## 2026-11-28 — T0.1 Identyfikatory aplikacji (placeholder)

- Problem: plan wymaga `com.<twoj>.gymapp`.
- Decyzja: `ios.bundleIdentifier` i `android.package` = `com.hubertstach.gymapp`.
- Powód: placeholder — zmienić przed pierwszym buildem do sklepu (T8.6), jeśli potrzebny inny.

## 2026-11-28 — T0.2 `npm run lint` = `eslint .` zamiast `expo lint`

- Problem: na tym Windows (Node 24.18) `expo lint` / `expo install` uruchamiają `npx`/`npm` tak, że shim `.cmd` szuka `npm-prefix.js` w katalogu projektu (`MODULE_NOT_FOUND`). `npx eslint .` działa.
- Decyzja: skrypt `lint` wywołuje `eslint .` bezpośrednio (ta sama konfiguracja `eslint-config-expo/flat` + Prettier). Gdy `npx expo install` zawiedzie — wersję pakietu brać z `node_modules/expo/bundledNativeModules.json` i instalować `npm i <pkg>@<wersja>` (to samo, co robi `expo install`), potem `npx expo-doctor`.
- Powód: problem środowiska, nie projektu; wynik identyczny.

## 2026-11-28 — T0.2 `types: ["jest"]` w tsconfig

- Problem: TypeScript 6 domyślnie nie ładuje `@types/*` (`types: []`), więc `test`/`expect` były nieznane.
- Decyzja: `compilerOptions.types = ["jest"]`.
- Powód: minimalna zmiana; jedyne potrzebne globalne typy.

## 2026-11-28 — T0.2 Prettier nie formatuje PLAN.md, README.md, assets/

- Decyzja: `.prettierignore` — dokumenty użytkownika i zasoby zostają w oryginalnym formacie.

## 2026-11-28 — T0.3 `.gitattributes` z `eol=lf`

- Problem: `core.autocrlf` na Windows daje CRLF przy checkout, a Prettier (domyślnie `endOfLine: lf`) zgłasza wtedy błędy lint.
- Decyzja: `* text=auto eol=lf`.
- Powód: lint zielony niezależnie od ustawień git na maszynie.

## 2026-11-28 — T1.1 Drizzle stabilny (0.45 / kit 0.31), nie RC

- Problem: dokumentacja Drizzle dla Expo instaluje `drizzle-orm@rc` (1.0 beta).
- Decyzja: `drizzle-orm@^0.45.4`, `drizzle-kit@^0.31.11` — zgodnie z planem (`npm i drizzle-orm`).
- Powód: stabilne API; RC może się zmieniać.

## 2026-11-28 — T1.1 Pusta migracja `0000_init` i hook `useDbMigrations`

- Decyzja: pusta migracja testowa wygenerowana przez `drizzle-kit generate --custom --name=init` (zostaje w historii; schemat z T1.2 będzie `0001`). `useMigrations` opakowany w `src/data/hooks/useDbMigrations.ts`, żeby `_layout.tsx` nie importował `db`/drizzle (reguła 0.2).

## 2026-11-28 — T1.2 `0000_init.sql` = no-op `PRAGMA user_version = 1`

- Problem: migrator better-sqlite3 odrzuca migrację z samym komentarzem („contains no statements”).
- Decyzja: pusta migracja custom (szablon do ręcznego uzupełnienia, nigdzie jeszcze niezastosowana) dostała jedną nieszkodliwą instrukcję. Od teraz migracje tylko generowane.
- `AppDb = BaseSQLiteDatabase<'sync', unknown, typeof schema>` działa bez zmian dla obu sterowników (sprawdzane w `db.ts` przy kompilacji).

## 2026-11-28 — T1.3 Seed: migracje + seed w jednym hooku

- Decyzja: `useDatabaseReady()` (`src/data/hooks`) wywołuje `migrate()` z `drizzle-orm/expo-sqlite/migrator`, a po nim `runSeed(db)`, i dopiero wtedy ustawia stan (to samo co `useMigrations`, plus seed). `runSeed(db, now = new Date())` — czas jako parametr. Przy ponownym seedzie partie mięśniowe wbudowanych ćwiczeń są podmieniane; `isArchived`/`notes` użytkownika zostają.
- Powód: reguła lint `react-hooks/set-state-in-effect` odrzuca synchroniczny `setState` po `useMigrations`.
- Testy: `expo-crypto` mockowany w `src/test/jestSetup.ts` (`randomUUID` z `node:crypto`), bo automock jest-expo zwraca `undefined`.

## 2026-11-28 — T2.1 Semantyka pomiarów i hooków

- `bodyRepo.upsertMeasurement` **zastępuje** wartości wpisu z danego dnia (pominięte pola → null), żeby formularz edycji mógł wyczyścić pole; wpis bez żadnej wartości → `EmptyMeasurementError`.
- `weightChange(points, days, today)`: punkt bazowy = ostatni pomiar ≤ dziś − `days`; brak (krótsza historia) → null.
- `movingAverage`: okno kalendarzowe (date − windowDays, date], nie liczba punktów.
- Hooki zwracają `{ data, isLoading, error }` (`liveResult`), a repozytoria wystawiają buildery zapytań (`*Query`), używane zarówno przez funkcje repo, jak i `useLiveQuery` — jedno źródło zapytania.

## 2026-11-28 — T2.2 Onboarding: przekierowanie, daty, dostęp do repozytoriów

- Przekierowanie: `Stack.Protected` w `_layout.tsx` (brak profilu → tylko `onboarding`; jest profil → reszta). Po zapisie `useProfile` (live query) przełącza guard, router sam przechodzi na „Dziś”. `(tabs)` powstanie w T2.3 — do tego czasu „Dziś” = `index`.
- Ekrany wołają repozytoria przez `runRepo(fn, ...args)` (`src/data/run.ts`), które wstawia `db` — ekran nie importuje `db`.
- Data urodzenia wpisywana tekstem `DD.MM.RRRR` (`parseDisplayDate`), bez natywnego date-pickera — brak nowej zależności.
- `NumberField commitOn="change"` w formularzach: przycisk może zostać naciśnięty bez blur pola, więc zatwierdzanie tylko na blur gubiłoby wpisaną wartość.
- `completeOnboarding` = profil + pierwszy pomiar + jednostka w jednej transakcji.
- Pakiety: `react-hook-form@7.92`, `zod@4.6`, `@hookform/resolvers@7.0` (sekcja 2).

## 2026-11-28 — T2.3 Profil i pomiary

- `(tabs)` tworzone teraz z dwoma tabami (Dziś, Profil); pozostałe taby dochodzą z ich ekranami (T3.2, T6.3, T7.2). Kolor ikon tabów z motywu wg `focused` (w RN 0.88 `ColorValue` dopuszcza `null`/`number`, czego ikony nie przyjmują).
- Na profilu na razie tylko link „Pomiary”; „Historia treningów” (T5.6) i „Ustawienia” (T8.2) dojdą razem z ekranami.
- Edycja profilu: modal `profile-edit` z tą samą walidacją co onboarding (`makeProfileSchema` = onboarding bez wagi i jednostki).
- `body/edit?date=`: istniejący wpis ma zablokowaną datę (inny dzień = inny wpis). Nowy wpis na dzień, który już ma pomiar → pytanie „Zastąpić?” zamiast cichego nadpisania.
- Prezentacja tylko w kg/cm — przeliczanie lb dla wszystkich widoków i pól w T8.2.
- BMI z ostatniego pomiaru **z wagą** (`latestWeight`), bo najnowszy wpis może mieć same obwody.
- Każda trasa aplikacji musi być wpisana w `Stack.Protected guard={hasProfile}` w `_layout.tsx` (niewpisane są dostępne bez profilu).

## 2026-11-28 — T3.1 Repozytorium ćwiczeń

- Unikalność nazwy w zod: `makeExerciseInputSchema(takenNames)` (nazwy innych niezarchiwizowanych, bez rozróżniania wielkości liter). Repo podaje nazwy z bazy; formularz T3.3 może użyć tego samego schematu.
- `isUsed` = w historii **lub** w planie (`plan_exercises` ma FK bez kaskady — usunięcie ćwiczenia z planu by się nie udało). `hasHistory` = tylko sesje (blokada zmiany typu rejestracji).
- Usuwanie wbudowanego → `BuiltInExerciseError` (zamiast `ExerciseInUseError` z planu — precyzyjniejszy komunikat). Pełna edycja wbudowanego też zablokowana; `updateNotes` działa dla wszystkich.
- Blokada zmiany `trackingType` przy historii egzekwowana w repo (nie tylko w UI).
- `normalizeForSearch` mapuje `ł→l` ręcznie (brak dekompozycji Unicode).

## 2026-11-28 — T3.2 Lista ćwiczeń

- Repo ćwiczeń rozbite na buildery zapytań + czystą funkcję `buildList` (filtr/sort). `exerciseRepo.list` i hook `useExerciseList` używają tej samej funkcji; hook subskrybuje `exercises` i `exercise_muscles` przez dwa `useLiveQuery`.
- „Pokaż ukryte” = chip-przełącznik (jak pozostałe filtry), nie natywny Switch.
- FAB „Dodaj ćwiczenie” i przejście do szczegółów podłączone w T3.3 razem z trasami `exercises/*` (typowane trasy nie pozwalają linkować do nieistniejących ekranów).
- Segment „Plany” w zakładce Plany — tymczasowy EmptyState do T4.2.
- Konfiguracja Jest przeniesiona do `jest.config.js`: rozszerza `transformIgnorePatterns` z jest-expo o `@shopify/flash-list` (ESM), zamiast nadpisywać listę presetu.

## 2026-11-28 — T3.3 Szczegóły i edytor ćwiczenia

- Typ rejestracji: `SegmentedControl` z krótkimi etykietami (Ciężar / Masa ciała / Czas / Dystans) + opis wybranej opcji pod spodem (pełne opisy z planu nie mieszczą się w 4 segmentach).
- Przy historii zamiast kontrolki — opis typu i komunikat o blokadzie (repo i tak rzuca `TrackingTypeLockedError`).
- Wbudowane ćwiczenie: „Edytuj” otwiera ten sam ekran w trybie „tylko notatki”.
- „Usuń” dla użytego ćwiczenia: Alert z sugestią ukrycia (bez usuwania). Status użycia z hooka `useExerciseUsage` (live).
- Sekcje „Rekordy” i „Ostatnie wykonania” — placeholdery do T7.3.

## 2026-11-29 — T4.1 Repozytorium planów

- `schedule_rules.planIds` to JSON bez FK, więc `planRepo.delete` sam usuwa id planu z reguł; reguła bez planów jest usuwana. Wpisy `schedule_entries` kasują się przez FK, sesje zostają (`planId → null`, snapshot nazwy).
- Walidacja celów (`planExerciseTargetsSchema`) na wierszu scalonym z patchem — `repsMin ≤ repsMax` sprawdzane także przy zmianie jednego pola. Ciężar docelowy może być ujemny (asysta przy ćwiczeniach z masą ciała).
- Domyślna przerwa: ustawienie `defaultRestSec`, fallback `DEFAULT_REST_SEC = 120` (jak domyślna kolumny).
- Dodano `unarchive` (inaczej zarchiwizowanego planu nie da się przywrócić).
- Zmiany ćwiczeń planu aktualizują `workout_plans.updatedAt`.

## 2026-11-29 — T4.2 Lista planów

- `useLiveQuery` odświeża się tylko przy zmianie **głównej** tabeli zapytania (`query.config.table`), więc `usePlanList` ma osobne subskrypcje: plany, `plan_exercises`, `exercise_muscles`, sesje (ostatnio wykonany). Join liczony w JS (`buildPlanList`), ta sama funkcja w `planRepo.list`.
- Menu karty = `actionMenu()` na `Alert.alert` (`src/ui/actionMenu.ts`). Android pokazuje maks. 3 przyciski — Anuluj tylko na iOS, na Androidzie tap poza okno.
- Kolor nowego planu: `planPalette[liczba planów (z zarchiwizowanymi) % 8]`.
- Zarchiwizowane plany: chip „Pokaż zarchiwizowane” (widoczny, gdy jakieś są) i „Przywróć” w menu — bez tego archiwizacja byłaby nieodwracalna z UI.
- „Ostatnio wykonany” = data ostatniej **zakończonej** sesji planu.
- Odmiana liczebników: `plural()` w `src/domain/text.ts`.
- Trasa `plans/[id]` jako placeholder (typowane trasy wymagają istniejącego pliku); edytor w T4.4.
- Typy tras (`.expo/types/router.d.ts`) regenerują się przy `npx expo start`.

## 2026-11-29 — T4.3 Picker ćwiczeń

- `zustand@5.1.0` przez `npm i` (`expo install` nie działa na tym Windows; pakiet czysto JS, brak go w `bundledNativeModules.json`).
- `pickerStore`: oprócz `setResult/consume` ma `setCreated/consumeCreated` — `ExerciseEdit` po utworzeniu zapisuje id, picker po odzyskaniu fokusu zaznacza je (single: od razu zwraca). Picker czyści stare `createdId` przy otwarciu.
- Kolejność wyniku = kolejność zaznaczania (tak trafiają do planu).
- Caller: `usePickerResult(onResult)` (`useFocusEffect` + `consume()`).
- Picker: `presentation: 'modal'`; tytuł zależny od `context` (`plan|workout|swap`).
- `ExerciseList` dostał `extraData` (FlashList nie odświeża wierszy przy zmianie zaznaczenia bez niego).

## 2026-11-29 — T4.4 Edytor planu

- `weeklySetsPerMuscle` liczy z `setsPerMuscle(items: {exerciseId, sets}[])`; stopka edytora woła `setsPerMuscle` z `targetSets` (jedno wykonanie), analityka (T7) użyje wersji tygodniowej.
- Pola tekstowe (nazwa, opis, notatka): stan lokalny + `useDebouncedCommit` (300 ms, flush na blur i przy wyjściu z ekranu). Pola liczbowe: zapis przy blur (`NumberField`).
- Odrzucona wartość (np. min 15 przy max 12) zostaje w polu z błędem i jest dołączana do kolejnej zmiany — zakres 8–12 → 15–20 da się wpisać w dowolnej kolejności.
- Pusta „własna przerwa” = błąd zakresu (przerwa nie jest opcjonalna).
- Usunięcie ćwiczenia z planu bez potwierdzenia (łatwo dodać ponownie).
- Konfiguracja: `presentation: 'formSheet'` z domyślnymi wysokościami (`[1.0]`) i uchwytem.
- Nazwa ćwiczenia w edytorze nie odświeży się na żywo po jej zmianie w katalogu (live query śledzi tylko `plan_exercises`) — odświeży się po ponownym wejściu.

## 2026-11-29 — T5.1 Repozytorium sesji

- „Ostatnie wykonanie” = najnowsza **zakończona** sesja z ≥ 1 ukończoną serią **roboczą** tego ćwiczenia; prefill bierze tylko te serie (rozgrzewka nie przesuwa indeksów).
- Brak historii: WR → `targetWeightKg`/`repsMax`, BW → `targetWeightKg ?? 0` + `repsMax`, D → `targetDurationSec`, DD → puste.
- Notatka z `plan_exercises` kopiowana do `session_exercises.notes` (snapshot, jak cele).
- `addExercise`: liczba serii = tyle, ile ostatnio (min. 1), `restSec` z ustawień, bez celów. `addSet` bez wcześniejszych serii → wartości domyślne typu.
- `swapExercise`: zachowuje pozycję, przerwę i liczbę serii; czyści cele i `planExerciseId`; serie od nowa z historii nowego ćwiczenia.
- `finish` przenumerowuje `setIndex` i `sortOrder` po usunięciu nieukończonych.
- `updateSet` waliduje zakresy (zod): powtórzenia/czas całkowite ≥ 0, ciężar −1000…1000 (ujemny = asysta).

## 2026-11-29 — T5.2 Ekran treningu

- `expo-haptics@~58.0.8`, `expo-keep-awake@~58.0.4`: `expo install` dopisał je do package.json, ale nie zainstalował (Windows) — doinstalowane `npm i`; `expo-doctor` 20/20.
- `SetRow`: wartości w stanie lokalnym podczas pisania, zapis do DB na blur; ✓ zapisuje bieżący szkic i oznacza ukończenie (✓ może zostać naciśnięte bez blur pola). Ponowne ✓ cofa ukończenie.
- „Poprzednio” = seria o **tym samym indeksie** z ostatniego wykonania (brak → „—”); pola są i tak wypełnione wg reguły z T5.1 (indeks, potem ostatnia seria).
- `distance_duration`: pola w km i min, w bazie metry i sekundy (zaokrąglone do całych).
- ✓ aktywne: powtórzenia > 0 (×powt.), czas > 0 (czas), dystans lub czas > 0 (cardio).
- Numer serii = `setIndex + 1`, rozgrzewka = „R”.
- Ostatnie wykonania (`useLastPerformances`) nie są live — historia nie zmienia się w trakcie treningu.
- Ekran: `presentation: 'fullScreenModal'`, własny nagłówek (zamknij ↓, nazwa planu, stoper liczony od `startedAt`).

## 2026-11-29 — T5.3 Timer przerwy

- `adjust(deltaSec, now)` i `start(sec, now)` dostają czas parametrem (testowalne); `adjust` nie przesuwa końca przed `now`. Dodatkowo `restTotalSec` (pasek postępu).
- `RestTimerBar` odświeża się co 250 ms, a pozostały czas liczy z `restEndsAt − Date.now()` (`restRemainingSec`, zaokrąglenie w górę).
- Po zerze: `Haptics.notificationAsync(Success)` raz na daną przerwę, pasek znika po 3 s (o ile w międzyczasie nie wystartowała nowa przerwa).
- Przerwa startuje po ✓ z `session_exercise.restSec`, fallback ustawienie `defaultRestSec` (120 s). Cofnięcie ✓ nie zatrzymuje timera.
- `useNow` przeniesione do `src/ui` (stoper i timer).

## 2026-11-29 — T5.4 Akcje treningu i podsumowanie

- Menu ćwiczenia (Android: maks. 3 przyciski Alert): Zamień / Notatka / Usuń; ↑/↓ jako ikony w nagłówku karty. Notatka edytowana w miejscu (pole pod nazwą, debounce).
- Menu serii: tap lub długie przytrzymanie numeru serii → „Oznacz jako rozgrzewkową/roboczą”, „Usuń serię”.
- Zamiana przy ukończonych seriach: komunikat zamiast pickera (repo i tak rzuca `SwapNotAllowedError`).
- „Odrzuć trening” jako przycisk na dole listy (z potwierdzeniem); zakończenie/odrzucenie zatrzymuje timer przerwy.
- Zakończ → `router.replace` na `workout/summary/[id]`; sesja bez ukończonych serii jest odrzucana z komunikatem.
- Rekordy (`records.ts`): `max_weight` = największy wpisany ciężar (BW: obciążenie dodatkowe); `max_e1rm` z obciążenia efektywnego (BW: waga ciała + dodatkowe, wymaga wagi ciała z dnia sesji); `max_reps` dla ćwiczeń z powtórzeniami; `max_duration` dla czasu/cardio; `max_session_volume` = suma w sesji. Liczą się tylko ukończone serie robocze z zakończonych sesji.
- Nowy rekord = **ściśle** lepszy od historii sprzed tej sesji (sesje rozpoczęte wcześniej). Pierwsze wykonanie ćwiczenia nie daje rekordów (nie ma czego pobić).
- e1RM liczony też powyżej 12 powtórzeń (`isReliable1RM` do oznaczenia w UI analityki).
- Podsumowanie: liczby serii/powtórzeń/objętość tylko z ukończonych serii roboczych; porównanie z poprzednią zakończoną sesją tego samego planu.

## 2026-11-29 — T5.5 Start treningu i wznawianie

- `startWorkout(planId|null)` to zwykła funkcja (nie potrzebuje stanu Reacta), plik nazwany jak w planie. Przy `SessionInProgressError` Alert: Anuluj / Odrzuć i zacznij nowy / Wznów (3 przyciski — limit Androida).
- Start nowego treningu zeruje timer przerwy.
- Tymczasowe „Dziś”: baner + lista planów z „Rozpocznij” + „Pusty trening” (link do galerii UI w `__DEV__` zostaje). Pełna wersja w T6.4.
- Karta planu: ikona ▶ „Rozpocznij” (ukryta dla zarchiwizowanych).
- Test `smoke` z T0.2 sprawdza teraz nowy ekran „Dziś” (z bazą testową).

## 2026-11-29 — T5.6 Historia treningów

- Lista ładuje całą historię naraz (`historyQuery` + `finishedSetsQuery`, subskrypcja per tabela) i liczy w JS (`buildHistory`): serie/objętość tylko z ukończonych roboczych, 🏆 = sesja pobiła rekord względem **najlepszego dotąd** wyniku ćwiczenia (`sessionsWithNewRecords`). Paginacja, gdy historia urośnie do tysięcy sesji.
- Kolor planu z aktualnego planu (także zarchiwizowanego); usunięty plan → szary pasek, nazwa ze snapshotu.
- Edycja zakończonej sesji: ta sama `SetTable` co w treningu (bez „Poprzednio” i timera). Nowa seria jest nieukończona — liczy się dopiero po ✓; odznaczenie ✓ wyklucza serię ze statystyk.
- Podgląd pokazuje ukończone serie (rozgrzewka jako „R”).
- Link „Historia treningów” w Profilu.

## 2026-11-29 — T6.1 Harmonogram

- Pominięcie dnia (`skip`) **nie** przesuwa rotacji (wg planu: prostota > precyzja). Indeks rotacji = liczba dni treningowych od `startDate` (arytmetycznie: pełne tygodnie × liczba dni + reszta).
- `weekly` używa tylko `planIds[0]` — walidacja przycina listę; rotacja wymaga ≥ 2 planów. Dni tygodnia deduplikowane i sortowane.
- Wystąpienia planów zarchiwizowanych lub usuniętych są pomijane (w `buildSchedule`, nie w domenie).
- „Przenieś” = skip + add; dla jednorazowego wpisu „skip” = usunięcie wpisu (`scheduleRepo.skip`), więc przeniesienie nie zostawia śmieci.
- Status `done` wymaga **zakończonej** sesji tego planu tego dnia; trwająca się nie liczy.
- `buildSchedule` (czysta) w `scheduleRepo` — hook tylko subskrybuje tabele (reguły, wpisy z zakresu, sesje z zakresu, plany).

## 2026-11-29 — T6.2 Reguły harmonogramu

- Daty startu/końca wpisywane tekstem `DD.MM.RRRR` (jak w pomiarach — bez natywnego date-pickera, bez nowej zależności); start domyślnie dziś.
- Rotacja: chipy planów **dopisują** plan na koniec listy (ten sam plan może wystąpić kilka razy, np. A → B → A → C); kolejność ↑/↓, usuwanie ✕; litery A, B, C… przy pozycjach. Przełączenie na „Stały plan” zostawia pierwszy plan.
- Podgląd: 6 najbliższych wystąpień od `max(dziś, start)` w oknie 120 dni, liczony z tego samego `expandSchedule` (bez skipów istniejącej reguły).
- Zarchiwizowane plany nie są do wyboru (chyba że już są w edytowanej regule).
- Przełącznik aktywności: natywny `Switch` RN.

## 2026-11-29 — T6.3 Ekran kalendarza

- `react-native-calendars@1.1314.0` przez `npm i` (czysty JS, ostatnia stabilna; `expo install` nie działa na tym Windows). `expo-doctor` 20/20.
- `markingType="multi-dot"` rysuje tylko pełne kropki, a legenda wymaga też obrysu (zaplanowany) — dzień renderuje własny `dayComponent` (numer + do 4 kropek: pełna w kolorze planu = wykonany, obrys = zaplanowany, czerwona = opuszczony). Zakończone treningi bez wpisu w harmonogramie też dostają pełną kropkę.
- `LocaleConfig` PL w `features/calendar/locale.ts`, `firstDay={1}`; kalendarz ma `key={scheme}` (biblioteka cache'uje style motywu).
- Lista dnia: „Rozpocznij” tylko dla dzisiejszych wystąpień (trening dostaje datę rozpoczęcia, więc start z innego dnia nie oznaczyłby tamtego wystąpienia); „Pomiń” i „Przenieś na…” dla zaplanowanych i opuszczonych.
- „Przenieś na…” i „+ Zaplanuj trening” to proste arkusze na RN `Modal` (kalendarz / lista planów).
- Przycisk reguł harmonogramu w nagłówku zakładki.

## 2026-11-29 — T6.4 Pełny ekran „Dziś”

- Jedno `useSchedule(początek tygodnia, dziś + 60 dni)` zasila kartę dnia, pasek tygodnia i „najbliższe 3” (początek tygodnia z ustawienia `weekStartsOn`).
- Pasek tygodnia: kropki jak w kalendarzu (`dayDots`); „Wykonane X / zaplanowane Y” = zakończone sesje w tygodniu / wystąpienia z harmonogramu w tygodniu.
- Dzień bez planu: „Dzień odpoczynku” + „Rozpocznij trening” → arkusz z planami i pustym treningiem.
- „Ostatni trening”: z `useSessionHistory` (czas, objętość) + liczba nowych rekordów z `useSessionInsights`; tap → szczegóły sesji.
- `Sheet` (arkusz na RN `Modal`) przeniesiony do `src/ui`; testy ekranów z FAB/arkuszem używają `renderWithSafeArea` (`src/test/render.tsx`).

## 2026-11-29 — T7.1 Zapytania analityczne

- Jedno zapytanie `workingSetsQuery(from, to, exerciseId?)` (ukończone serie robocze z zakończonych sesji, w kolejności sesji) zasila wszystko; grupowanie per ćwiczenie/sesja w czystej `groupByExercise`, agregacje w `src/domain/analytics.ts`. `computeRecords` i `weeklySetsPerMuscle` już były (records.ts, muscleVolume.ts) — `toSetHistory` adaptuje dane.
- `adherence`: liczy tylko wystąpienia „należne” (wykonane + opuszczone); przyszłe zaplanowane nie obniżają procentu.
- `weekStreak`: bieżący tydzień bez treningu nie przerywa serii (jeszcze trwa).
- `sessionsPerWeek` = treningi w zakresie / dni × 7.
- `seriesChangePct` = zmiana pierwszy → ostatni punkt (mini-trend w „Sile”).

## 2026-11-29 — T7.2 Ekran analityki

- Pakiety: `react-native-svg@15.16.0`, `expo-linear-gradient@~58.0.4` (wersje z `bundledNativeModules.json`, `npm i` — `expo install` nie działa na tym Windows), `react-native-gifted-charts@1.4.81` (nowsze 1.4.82/83 mają < 2 tygodnie). `expo-doctor` 20/20.
- Podpowiedź po dotknięciu: zamiast dymka biblioteki — linia tekstu nad wykresem („01.12: 81 kg”), domyślnie ostatni punkt. Prostsze i działa tak samo w obu motywach.
- Szerokość wykresu z `onLayout`, odstęp punktów dopasowany do szerokości (bez przewijania), do 5 etykiet dat na osi X.
- `LineChart` z `animateTogether`, `BarChart` z `animationDuration={0}` — domyślne animacje odpalają opóźnione timery (także w testach po ich zakończeniu).
- „Siła”: ćwiczenia z zakresu (najczęstsze najpierw), metryka wg typu (`strengthMetric`: e1RM; BW bez wagi ciała → maks. powtórzeń; czas → maks. czas), mini-trend (`Sparkline` na `react-native-svg`) i zmiana % pierwszy → ostatni.
- „Ciało”: wykres wagi z zakresu + średnia 7-dniowa; zmiany 30/90 dni i BMI liczone z całej historii (punkt odniesienia może być sprzed zakresu); obwody wg wybranej metryki.
- „Objętość”: serie na partię — ten tydzień vs średnia tygodniowa z zakresu (słupki parami, średnia wyszarzona); objętość tygodniowa.
- „Regularność”: wykonane vs zaplanowane (tylko należne), seria tygodni (z całej historii), treningi/tydzień, wykres treningów w tygodniach (maks. 26 ostatnich).
- „Całość” zaczyna się od pierwszego zakończonego treningu (bez danych: rok wstecz).

## 2026-11-29 — T7.3 Progres ćwiczenia

- Metryki (`progressMetrics`): z powtórzeniami → e1RM / najcięższa seria / objętość / maks. powtórzeń; BW bez wagi ciała w którejkolwiek sesji → maks. powtórzeń / najcięższa (bez e1RM i objętości, które wymagają wagi ciała) + podpowiedź; czas i cardio → najdłuższy czas.
- Rekordy i ostatnie wykonania to wspólne karty (`ExerciseHistoryCards`) — na ekranie progresu (10 sesji) i w szczegółach ćwiczenia (3 sesje), tap → szczegóły sesji.
- Teksty placeholderów z T3.3 usunięte z `pl.ts`.

## 2026-11-29 — T8.1 Backup

- Pakiety `expo-file-system@~58.0.15`, `expo-sharing@~58.0.24`, `expo-document-picker@~58.0.5` (wersje z `bundledNativeModules.json`, `npm i`). Plik: nowe API `File`/`Paths.cache`.
- Eksport = **surowe wartości SQLite** (`select *`: ms epoch, 0/1, tekst JSON) każdej tabeli, nie obiekty Drizzle — dokładny round-trip bez konwersji dat/booleanów/JSON. Kolejność tabel wg FK (rodzice → dzieci).
- `schemaVersion` = liczba zastosowanych migracji (`__drizzle_migrations`). Import tylko do tej samej wersji schematu (kopia ze starszej wersji aplikacji wymagałaby migracji danych — poza MVP).
- Walidacja: zod (koperta + komórki string/number/null), znane tabele i kolumny (`pragma_table_info`), potem import w jednej transakcji; każdy błąd (też naruszenie FK) → `BackupInvalidError` i rollback.
- Import zastępuje wszystko, także katalog ćwiczeń i ustawienia (z kopii).
- Ekran `settings` powstaje teraz z sekcją backupu; link „Ustawienia” w Profilu.

## 2026-11-29 — T8.2 Ustawienia

- Baza zawsze w kg. Prezentacja: formattery dostają `unit` (domyślnie `'kg'`), komponenty biorą go z `useWeightUnit()`. Wpisywanie: `WeightField` (pokazuje w jednostce użytkownika, zaokrąglone do 0,01; zwraca kg bez zaokrąglania). W tabeli serii ta sama konwersja w polu ciężaru; nagłówki kolumn „kg”/„lb”, „+kg”/„+lb”.
- Wykresy dostają wartości w kg, a `formatValue` przelicza (oś Y i podpowiedź) — skala liniowa, więc wystarczy formatowanie.
- **Onboarding zostaje w kg** (waga wpisywana zanim użytkownik wybierze jednostkę w kroku 3). Komunikaty walidacji zakresów wagi podają kg.
- Motyw: `ThemeSchemeContext` w root layout (`system` = za systemem). Kalendarz używa `weekStartsOn` (`firstDay`).
- „Usuń wszystkie dane”: dwa potwierdzenia → `backupService.deleteAll` (czyści wszystkie tabele i odtwarza katalog seedem); brak profilu przełącza aplikację na onboarding.
- Wersja z `expo-constants` (`expoConfig.version`).
- Przypomnienia dojdą do Ustawień w T8.3.

## 2026-11-29 — T8.3 Powiadomienia

- `expo-notifications@~58.1.10` (`npm i`, wersja z SDK) + plugin w `app.json`. Wymaga development buildu.
- Koniec przerwy: `NotificationSync` (root layout) śledzi `restEndsAt` — każda zmiana (start/±15 s) zastępuje powiadomienie o stałym id, skip/koniec je anuluje. Zamiast anulowania „przy powrocie do aplikacji” handler na pierwszym planie nie pokazuje powiadomienia przerwy (pasek w aplikacji wibruje sam) — prościej i bez wyścigu z AppState.
- Dostarczanie `bestEffort` (Android może lekko opóźnić). Dokładny czas wymagałby uprawnienia `SCHEDULE_EXACT_ALARM` (Android 14 domyślnie odmawia) — świadomie pominięte w MVP.
- Przypomnienia: jedno powiadomienie na dzień treningowy (lista planów) o `reminderTime`, 14 dni do przodu, id `reminder-YYYY-MM-DD`; synchronizacja przy każdej zmianie harmonogramu/ustawień (anuluje wszystkie `reminder-*` i planuje od nowa). Domyślna godzina 17:00.
- Ustawienia: `restAlerts`, `reminderEnabled`, `reminderTime` (domyślnie wyłączone). Zgoda proszona dopiero przy włączeniu; odmowa → przełącznik zostaje wyłączony + komunikat.
- Kanały Android: „Timer przerwy” (HIGH, wibracja) i „Przypomnienia o treningu”.
- Błędy API powiadomień są wyciszane — nigdy nie psują aplikacji.

## 2026-11-29 — T8.4 Jakość UX

- Error Boundary = eksport `ErrorBoundary` z `src/app/_layout.tsx` (mechanizm Expo Router): komunikat PL + „Spróbuj ponownie”; treść błędu tylko w `__DEV__`.
- Klawiatura: `KeyboardAvoidingView` tylko na iOS (`padding`); Android zmienia rozmiar okna sam — do potwierdzenia na urządzeniu (edge-to-edge).
- Kontrast: test WCAG (`src/ui/__tests__/contrast.test.ts`) dla par tekst/tło obu motywów (AA 4,5:1; ikony `warning` 3:1). Jasny `success` `#16A34A` → `#15803D` (3,3 → 5,0:1).
- Cele dotyku: chip `hitSlop` też w poziomie; numer serii `hitSlop` w lewo; dzień kalendarza zostaje 44 dp (szerokość 7 kolumn).
- Etykiety a11y przycisków-ikon wymusza typ `IconButton` (`accessibilityLabel` wymagane); pozostałe ikony bez tekstu mają etykiety lub są dekoracyjne (kropki, sparkline ukryte).
- `dev-ui` zostaje w drzewie tras, ale poza `__DEV__` przekierowuje na start, a link jest tylko w `__DEV__`.

## 2026-11-29 — T8.5 Scenariusze E2E

- Scenariusze zależą od siebie (plan z 02 jest używany w 03–05), kolejność wymusza `maestro/config.yaml` (`executionOrder.flowsOrder`); tylko 01 czyści stan (`clearState`).
- Elementy po `testID` (Android: `resource-id`); teksty Maestro to wyrażenia regularne — nawiasy w nazwach ćwiczeń escape'owane.
- Potwierdzenie w natywnym `Alert` przez `android:id/button1` (przycisk pozytywny), bo ma ten sam tekst co przycisk „Zakończ” w nagłówku. Scenariusze są pod Androida (zgodnie z AC).
- Reguła w 03 obejmuje wszystkie dni tygodnia, żeby „dziś” zawsze miało trening niezależnie od dnia uruchomienia.
- README przepisany po polsku (uruchamianie, testy, baza, E2E, struktura); sekcja „Build” w T8.6.

## 2026-11-29 — T8.6 Build i dystrybucja

- `expo-dev-client@~58.0.22` (`npm i`, wersja z SDK); `expo-doctor` 20/20.
- `eas.json`: `development` (dev client, APK, internal), `preview` (APK, internal), `production` (`autoIncrement`, wersja zdalna `appVersionSource: remote`). `extra.eas.projectId` dopisze `eas init` (wymaga konta — robi człowiek).
- Ikona/splash: brak narzędzi graficznych w środowisku, więc PNG generuje skrypt w czystym Pythonie (`scripts/make-icons.py`, zlib) z prostokątów sztangi; źródło SVG w `assets/icon.svg`. iOS używa tego samego `icon.png` (usunięty szablonowy `assets/expo.icon`). Splash: niebieskie tło, w trybie ciemnym tło `#0E1013`.
- Kolor tła adaptacyjnej ikony Androida = primary `#2563EB`.

## 2026-11-29 — Uruchamianie w Expo Go po dodaniu expo-dev-client

- Problem: z `expo-dev-client` w zależnościach `expo start` domyślnie generuje QR dla development buildu (`exp+gym-app://…`) — telefon bez tego buildu zgłasza „no app on this device can handle it”.
- Decyzja: `npm start` = `expo start --go` (Expo Go), `npm run start:dev` = development build; tak samo `android`/`ios` z `--go`.
- W Expo Go działa wszystko poza pewnością powiadomień (T8.3) — te sprawdzamy na development buildzie.

## 2026-11-29 — V0.1 Audyt v2

Stan wyjściowy: `typecheck`, `lint`, `test` zielone (58 zestawów, 428 testów). Żadnych zmian funkcjonalnych.

Rozbieżności względem `PLAN.md` i założeń `PLAN-v2.md`:
- `src/domain` nie ma `muscleMap/progression/warmup/plates/superset/stagnation/widgetSnapshot/liveContent` — to zakres v2 (V1–V4). Istnieją `analytics.ts`, `reminders.ts`, `text.ts` (poza §3 v1, zgodne z praktyką).
- Seed jest w `src/data/seed/{muscleGroups,exercises,runSeed}.ts`; id grup mięśni zgodne z mapowaniem w PLAN-v2 §4 (20 grup, w tym `cardio`).
- Wszystkie `seedKey` użyte w szablonach V4.6 (back_squat … leg_press, 22 pozycje) istnieją w `exercises.ts`.
- Kolory: `src/ui/theme.ts` ma stary niebieski akcent (`#2563EB` / `#60A5FA`), `planPalette` to 8 hexów (red, orange, yellow, green, teal, blue, violet, pink) w tej kolejności — to jest „stara paleta” dla migracji A (V0.3). Poza `theme.ts` literały hex: `#000` (`shadowColor`) w `RestTimerBar.tsx` i `Fab.tsx`, `app.json` (`#2563EB` w splash i adaptive icon) oraz testy/`dev-ui.tsx` używające `planPalette`. Do sprzątnięcia w V0.3.
- `app.json`: nadal konfiguracja `ios`/`web`; `android.package` = `com.hubertstach.gymapp` (zostaje, plan tylko proponuje przykład). `eas.json` ma już profile development/preview (APK); `production` bez `buildType: apk` — do poprawy w V0.2.
- `package.json`: `start` = `expo start --go` (zmiana z T8.6) — od V0.2 domyślnie `--dev-client`; `"main"` = `expo-router/entry` (V3.1 zmieni na `index.ts`). `expo-dev-client` jest już zainstalowany.
- `.gitignore` nie zawiera `android/` ani `ios/` (V0.2).
- Powiadomienie końca przerwy przez `expo-notifications` (`REST_ID` w `features/notifications/notifications.ts`) — do usunięcia w V2.5.
- Zapytania analityczne (`analyticsRepo`, `statsRepo`) już filtrują `kind = 'working'`.
- Brak trasy `workout/start` (V3.3) i brak kolumn v2 w schemacie (V4.1) — zgodnie z planem.

## 2026-11-29 — V0.3 Migracja kolorów planów: mapowanie semantyczne zamiast „po indeksie”

- Problem: PLAN-v2 §3 każe mapować stare hexy na klucze „wg indeksu w starej palecie”; nowa paleta ma inną kolejność i skład (brak niebieskiego), więc indeks zmieniłby kolor (np. czerwony → pomarańczowy).
- Decyzja: mapowanie po odcieniu, niebieski (brak w nowej palecie) → `lime`; nieznane → `orange` (`drizzle/0002_plan_color_keys.sql`, test `planColorMigration.test.ts`):
  `#EF4444→red` · `#F97316→orange` · `#EAB308→amber` · `#22C55E→emerald` · `#14B8A6→teal` · `#3B82F6→lime` · `#8B5CF6→violet` · `#EC4899→pink`.
- Powód: użytkownik zachowuje rozpoznawalne kolory planów; wynik jest udokumentowany i przetestowany.

## 2026-11-29 — V0.3 Klucze kolorów w `src/domain/planColors.ts`, walidacja zod

- `planInputSchema.color` = `z.enum(PLAN_COLOR_KEYS)` (klucze w domenie, hex-y w `theme.ts`), żeby warstwa danych nie importowała UI. `getPlanColor` dla nieznanego klucza zwraca `orange` (stare dane).
- `useTheme()` zwraca dodatkowo `planColor(key)`; kropki kalendarza/„Dziś” niosą klucz, kolor rozwiązywany przy renderze.
- Backup: `schemaVersion` = liczba migracji (teraz 3) — kopie z v1 (schema 2) nie wczytają się (istniejące, ścisłe porównanie). Zrób nową kopię po aktualizacji.
- `shadowColor` (`#000000`) wyeksportowany z `theme.ts` (cienie FAB/pasek przerwy).
- Ikona/splash (PNG, placeholder) nadal mają dawną barwę — tło splash/adaptive icon ustawione na `#0E0E10`; grafika do wymiany osobno.

## 2026-11-29 — V1.1 Mapa mięśni: biblioteka i mapowanie

- `react-native-body-highlighter` 3.2.0 zainstalowana przez `npm i` (`npx expo install` zawodzi na tym Windows — jak w T0.2). Jej `Slug` nie ma `abductors` → `abductors: []` (brak reprezentacji na mapie; widoczny tylko na liście tekstowej).
- Intensywność w trybie `exercise` (V1.2: `colors = [heatScale[1], primary]`, indeks = intensity − 1): **secondary = 1, primary = 2** (stałe `EXERCISE_SECONDARY/PRIMARY`). PLAN-v2 mówił „secondary = poziom 2”, ale to odnosiło się do koloru `heatScale[1]`, czyli pierwszego elementu tablicy.
- `MUSCLE_TO_SLUGS` jest typowane `satisfies Record<…, Slug[]>` (błąd kompilacji dla nieistniejącego slugu) + test runtime na assetach biblioteki.

## 2026-11-29 — V1.3 Mini-mapa w wierszu listy ćwiczeń pominięta

- Plan: mini-mapa (`size="sm"`) w wierszu listy tylko przy ≥ 55 fps w profilerze na długiej liście.
- Decyzja: pominięta. Powód: pomiaru na urządzeniu nie da się wykonać w tym środowisku, a ~30 ścieżek SVG × 20+ wierszy to realne ryzyko dla płynności listy. Do ponownej oceny po teście na telefonie.
- Mapa w szczegółach ćwiczenia: dotknięcie partii zaznacza pasujące chipy (ponowne dotknięcie — odznacza); grupy bez reprezentacji (Kondycja, Odwodziciele) wymienione tekstem pod chipami.

## 2026-11-29 — V1.4 Mapy objętości

- Wspólne źródło liczb: `muscleSetStats` (domena) zasila i wykres słupkowy, i mapę; zniknęło duplikowanie liczenia w `VolumeSection`.
- Arkusz po dotknięciu partii: „najwięcej serii” liczy wagi 1 / 0,5 (główna / pomocnicza); ćwiczenie trafiające w kilka grup tego slugu liczy się raz, w najsilniejszej roli. W trybie „Ostatni tydzień” ranking obejmuje tylko ten tydzień.
- Legenda heat liczona z progów (`heatLabels`), więc podsumowanie/plan (progi na jeden trening) mają poprawne opisy zamiast tygodniowych „1–4 … 20+”.
- Mapa w podsumowaniu ukryta, gdy trening nie ma ukończonych serii roboczych z mapowanymi partiami.

## 2026-11-29 — V2.1 Szkielet modułu `modules/workout-live`

- `create-expo-module --local` zawiesił się na pobieraniu szablonu, więc szkielet napisany ręcznie wg układu modułów Expo (`expo-module.config.json`, `android/build.gradle` z `expo-module-gradle-plugin`, Kotlin w `expo.modules.workoutlive`). Autolinking go widzi (`expo-modules-autolinking resolve`), `prebuild --clean` przechodzi.
- Uprawnienia (`POST_NOTIFICATIONS`, `USE_EXACT_ALARM`, `VIBRATE`, `POST_PROMOTED_NOTIFICATIONS`) i `RestActionReceiver`/`RestDoneReceiver` (`exported=false`) są w `AndroidManifest.xml` biblioteki zamiast w osobnym config pluginie — manifest modułu scala się z aplikacją automatycznie (mniej kodu, ten sam efekt).
- `colorArgb` i czasy (ms epoch) przechodzą jako `Double` (0xFFRRGGBB i epoch przekraczają `Int`).
- `modules/workout-live/index.ts`: gdy natywnego modułu brak (np. Expo Go) — ciche zaślepki + `console.warn` w dev, zamiast `UnavailabilityError`, żeby JS nie wywalał się w testach i na innych platformach.
- Alias `@modules/*` (tsconfig + Jest), globalny `jest.mock('@modules/workout-live')` w `jestSetup.ts` (mock w `modules/workout-live/__mocks__`).
- V2.1 = tylko stan w pamięci (`WorkoutLiveStore`); powiadomienia w V2.2, SharedPreferences w V2.2, Live Update (`canPostPromoted`) w V2.4.
- **Kotlin nie został skompilowany** — w środowisku agenta brak Android SDK (`ANDROID_HOME` puste). Weryfikacja: `npx expo run:android` / `eas build --profile development`.

## 2026-11-29 — V2.2 Powiadomienie „trening w toku”

- Stan (`WorkoutLiveStore`) w SharedPreferences `workout_live`, rysowanie w `WorkoutNotifications.render` (kanał `workout_live` LOW, VISIBILITY_PUBLIC, chronometr w górę dla treningu i w dół dla przerwy, `contentIntent` = `gymapp://workout/active` z `FLAG_IMMUTABLE`, akcje „+15 s”/„Pomiń” → `RestActionReceiver`).
- Pasek postępu `setProgress(totalSec, 0, false)` z planu pominięty: statyczny (0 %) nie niesie informacji, a sekundy pokazuje chronometr.
- Teksty natywne (etykiety akcji, nazwy kanałów, „Koniec przerwy”) w `res/values/strings.xml` modułu — wyjątek od „teksty UI tylko w pl.ts”; tytuły/podtytuły powiadomienia przychodzą z JS (`pl.ts`).
- `startRest`: podtytuł przerwy = `nextLabel ?: subtitle`; tytuł = `title` z JS („Przerwa”).
- Ikona: wektor „fitness_center” (monochromatyczny) w `res/drawable`.
- Kotlin **niezbudowany** (brak Android SDK) — pisany ostrożnie względem API androidx.core 1.17; błędy kompilacji wyjdą przy pierwszym `expo run:android`.

## 2026-11-29 — V2.3 Koniec przerwy i akcje z ekranu blokady

- `RestAlarm`: `setExactAndAllowWhileIdle(RTC_WAKEUP)`; gdy `canScheduleExactAlarms()` = false → `setAndAllowWhileIdle` + log. `RestDoneReceiver` ignoruje „stary” alarm (przerwa pominięta/przedłużona; tolerancja 1 s) i po odpaleniu: kanał `rest_done` (HIGH, wibracja `[0,400,200,400]`, dźwięk, public, `autoCancel`, timeout 60 s), powrót głównego powiadomienia do stanu workout, zdarzenie `restDone`.
- `RestActionReceiver`: `+15 s` przesuwa `restEndsAt` i alarm, `Pomiń` anuluje alarm i wraca do workout; akcje na zakończonej przerwie nic nie robią. Każda obsłużona akcja ustawia `lastNativeActionAt` i emituje `onAction` przez statyczną instancję modułu (gdy JS żyje).
- Uwaga dla V2.5: `showWorkout` w trakcie przerwy przełącza stan na workout (kasuje `restEndsAt`) — adapter nie może odświeżać treści `showWorkout` podczas przerwy ani po jej końcu bez nowego `startRest`.
- Alarmy nie przetrwają restartu telefonu (przerwa trwa minuty) — pominięte.
- Kotlin niezbudowany (brak Android SDK).

## 2026-11-29 — V2.4 Live Update (Android 16+)

- Wg dokumentacji „Create a live update notification”: wymagane `POST_PROMOTED_NOTIFICATIONS` (manifest modułu), `setOngoing(true)`, tytuł, brak `setColorized`/customContentView, kanał ≠ MIN — wszystko spełnione. Prośba o promocję: extra `android.requestPromotedOngoing` (zamiast `setRequestPromotedOngoing` — dokumentacja podaje metodę dla androidx.core 1.17, ale nie dało się tego zweryfikować offline; klucz extras jest udokumentowany i nie grozi błędem kompilacji).
- Tekst chipa dla przerwy: extra `android.shortCriticalText` = „HH:mm” końca przerwy (wg planu „do 14:32” skrócone, bo zalecane maks. 7 znaków). **Klucz niepotwierdzony** — najwyżej chip pokaże sam chronometr.
- `canPostPromoted()` = `NotificationManager.canPostPromotedNotifications()` (SDK ≥ 36, inaczej `false`); `openPromotedSettings()` = `Settings.ACTION_MANAGE_APP_PROMOTED_NOTIFICATIONS`, z fallbackiem na ustawienia powiadomień aplikacji.
- `compileSdk` = 37 (domyślne w RN 0.88), więc `expo-build-properties` niepotrzebne.
- Gdy system odmówi promocji, powiadomienie działa jak zwykłe ongoing (bez błędów).

## 2026-11-29 — V2.5 Integracja z JS

- Architektura: `createLiveNotificationSync` (`features/workout/liveNotification.ts`, bez Reacta, testowany na mocku modułu) + `useLiveNotification`/`LiveNotificationSync` zamontowane w root layout. `restEndsAt` w `workoutUiStore` = źródło prawdy; zmiana w store → `startRest`/`adjustRest` (różnica całkowita i ≤ 30 s = „±15 s”) /`endRest`. Akcja z ekranu blokady (zdarzenie `onAction` lub `getState()` przy powrocie z tła) wygrywa, gdy `lastNativeActionAt` > ostatniej zmiany po stronie JS; zmiana store z natywnej strony nie odbija się echem (`knownEndsAt` ustawiane przed zapisem do store).
- `buildLiveContent(session, now, texts)` — bez parametru `uiState` z planu (nic go nie używa); teksty przekazywane z `pl.workout.live` (domena bez i18n). Podtytuł „7/18 serii · 42 min” liczy tylko serie robocze; odświeżany po każdej zmianie serii i co minutę.
- `showWorkout` w Kotlinie nie przerywa trwającej przerwy (zmiana względem V2.3), więc JS może odświeżać treść po każdej serii.
- Po zabiciu procesu aplikacji w trakcie przerwy pierwszy `setSession` odtwarza timer ze stanu natywnego (`getState()`).
- Usunięto z v1 (T8.3a): `scheduleRestEnd/cancelRestEnd/REST_ID`, kanał `rest`, ustawienie `restAlerts` i jego teksty (przypomnienia T8.3b zostają). Nowe ustawienia: `liveNotificationEnabled` (domyślnie włączone), `liveNotificationAsked`.
- Zgoda na powiadomienia: przy pierwszym treningu `Alert` z wyjaśnieniem → `ensurePermission()` (raz; przełącznik w ustawieniach pyta ponownie). Na Androidzie 16+ wiersz „Live Update” w ustawieniach pojawia się, gdy `canPostPromoted()` = false.
- Testu `hide` po `discard` w komponencie nie ma — `useLiveQuery` w Jest nie powiadamia o zmianach; zakończenie sesji → `hide` pokryte testem kontrolera.

## 2026-11-29 — V3.1 Widżety: biblioteka i widżet „hello”

- `react-native-android-widget` 0.26.0 (peer `expo >= 54`, zgodna z SDK 58); plan B (`expo-widgets`) niepotrzebny. Config plugin w `app.json`: `TodayWidget` (2×2) i `WeekWidget` (4×2), `updatePeriodMillis` 1 800 000 (plugin i tak wymusza ≥ 30 min), opisy PL, zmiana rozmiaru w obu osiach. Prebuild generuje klasy `.widget.*`, receivery i XML-e providerów.
- Wejście: `index.ts` (`expo-router/entry` + `registerWidgetTaskHandler`), `"main": "index.ts"`.
- Task handler zwraca `{ light, dark }` — launcher wybiera wariant wg motywu systemu (lepiej niż „ciemny domyślnie” z planu); kolory z `palette` przez `widgetColors()` (typ `#${string}` wymagany przez bibliotekę).
- `previewImage` pominięty na tym etapie (brak grafik; system pokaże układ początkowy) — do dodania razem z wyglądem w V3.3.
- Brak `try/catch` w handlerze V3.1 (jedyny render to statyczny tekst); obsługa błędów i widok „Otwórz GymApp” dochodzi w V3.2/V3.3, gdy handler zacznie czytać plik snapshotu.
- Ikona aplikacji (`scripts/make-icons.py`) nadal ma niebieski placeholder — do wymiany osobno.

## 2026-11-29 — V3.2 Snapshot danych widżetu

- `widgetSnapshot.ts` (domena): `days` obejmują od początku bieżącego tygodnia do dziś + 6 (a nie tylko dziś + 6 z planu), bo WeekWidget rysuje pn–nd, w tym dni już minione; `pickWidgetDay` wybiera dzień po dacie (północ bez otwierania aplikacji), `null` gdy snapshot starszy niż 6 dni, z przyszłości lub nie obejmuje dnia. `week.planned` liczy wszystkie wystąpienia w tygodniu (także wykonane) → „3/4”.
- Dane: `useWidgetSnapshotInput` (data/hooks) — harmonogram tygodnia + 6 dni, postęp aktywnej sesji (serie robocze), ostatni trening przez dwa małe zapytania (zamiast całej historii).
- Plik: `Paths.document/widget-snapshot.json` (nowe API `expo-file-system`, nie `documentDirectory`). `readSnapshot` nigdy nie rzuca (brak/uszkodzony/obca wersja → `null`).
- `useWidgetSync` (root layout): debounce 1 s po zmianie danych (klucz = JSON wejścia, bez `generatedAt`) + natychmiast przy `AppState → background`; zapis pliku i `requestWidgetUpdate` dla obu widżetów; błędy połykane.
- `renderWidget(name, snapshot, now)` wspólne dla handlera headless i `requestWidgetUpdate`; do V3.3 nadal zwraca widżet „hello”.

## 2026-11-29 — V3.3 Wygląd widżetów i deep linki

- Logika stanów wydzielona i przetestowana: `features/widget/model.ts` (`todayModel`: aktywny trening > plan do zrobienia > wykonano > odpoczynek > pusty/stary snapshot; `weekDots`: 7 kropek tygodnia snapshotu, done > missed > planned > brak). Render: `TodayWidget` (2×2), `WeekWidget` (4×2: góra = ten sam `TodayBody`, dół = kropki pn–nd, „3/4 w tym tygodniu”, ostatni trening), wspólne `renderWidget(name, snapshot, now)`; „dziś” liczone z `now`, więc po północy widżet pokazuje nowy dzień ze starego snapshotu.
- **React Compiler vs biblioteka widżetów:** biblioteka wywołuje komponenty poza renderem Reacta, a kompilator dodaje do nich pamięć podręczną (hook) → „Invalid hook call”. Pliki `TodayWidget.tsx` i `WeekWidget.tsx` mają dyrektywę `"use no memo"`; test `renderWidget.test.tsx` buduje drzewo przez prawdziwy `buildWidgetTree` biblioteki.
- Warianty light/dark (motyw systemu) zamiast „ciemny domyślnie”. Kolory planów rozwiązywane `getPlanColor(key, scheme)`.
- Deep linki: `gymapp://workout/active` (już istniał) i `gymapp://workout/start?planId=…` — nowa trasa `src/app/workout/start.tsx` → `startFromLink` (`startWorkout` z opcjami `open`/`onAbort`: `router.replace('/workout/active')`, a przy błędzie/anulowaniu `router.replace('/')`, żeby „wstecz” nie lądowało na pustym ekranie startu). Strażnik `useRef` chroni przed podwójnym startem w strict mode.
- Objętość w widżetach zawsze w kg (snapshot nie niesie jednostki wagi).
- `previewImage` nadal pominięty (brak grafik podglądu) — widżet w pickerze pokaże układ początkowy.
- Test ręczny: „Rozpocznij” z widżetu przy zamkniętej aplikacji, postęp serii po wyjściu z aplikacji (≤ kilka s), nowy dzień po północy.

## 2026-11-29 — V4.1 Migracja B i ustawienia

- Migracja `0003_sour_silver_fox.sql` (wygenerowana): `exercises.weight_increment_kg`, `plan_exercises.superset_group`, `session_exercises.superset_group` — test sprawdza, że istniejące wiersze zostają nietknięte. `sessionRepo.start` kopiuje `supersetGroup` z planu. Backup: `schemaVersion` = liczba migracji (teraz 4), więc kopie z wcześniejszych wersji się nie wczytają — zrób nową po aktualizacji.
- Nowe klucze `app_settings`: `barWeightKg`, `plateInventory`, `defaultIncrements` (częściowa mapa + `resolveIncrements` uzupełnia domyślnymi), `progressionAutoFill`; `liveNotification*` już z V2.5. **`widgetSnapshotVersion` pominięty** — wersja jest w samym snapshocie (`v: 1`).
- Skok ciężaru w ćwiczeniu: pole pokazywane dla `weight_reps` i `bodyweight_reps` (placeholder = domyślny dla sprzętu, w jednostce użytkownika). Wbudowane ćwiczenia mogą go zmieniać (`exerciseRepo.setIncrement`) mimo że reszta edycji to tylko notatki — bez tego progresja dla wyciskania/przysiadu byłaby bez sensu.
- Ustawienia → `TrainingSection`: waga gryfu, talerze (liczba par ±, dodawanie nowego talerza; 0 par = nieużywany), domyślne skoki per sprzęt, przełącznik `progressionAutoFill` (zachowanie w V4.2).

## 2026-11-29 — V4.2 Podpowiedzi progresji

- Reguły `suggestNextTarget` wg planu. Interpretacje: (1) `W` = najcięższy ciężar ostatniej sesji, „seria z W” = seria o dokładnie tym ciężarze (podobnie w poprzedniej sesji — inny ciężar wcześniej = brak `decrease`); (2) `hold`: powtórzenia = najlepsze wśród serii przy `W` + 1, max `repsMax`; (3) `decrease` zawsze obniża ciężar (przy zbyt grubym kroku: `W − skok`, min 0), zaokrąglanie do najbliższej wielokrotności skoku; (4) ćwiczenia z czasem: `Suggestion.durationSec` (poza planem), +10 % zaokrąglone do 5 s po osiągnięciu celu przez wszystkie serie, inaczej `hold` na celu; brak `targetDurationSec`, brak zakresu powtórzeń lub `distance_duration` → `no_history`.
- Repo: `getLastWorkingSessions(exerciseId, n, exclude)`, `sessionSuggestions(sessionId)` (tylko ćwiczenia z `planExerciseId`; `targetSets` = z planu, a gdy plan zniknął — liczba serii roboczych; zakres powtórzeń ze snapshotu sesji), `applySuggestion` (ciężar lub czas do nieukończonych serii roboczych). Skok: `exercise.weightIncrementKg ?? defaultIncrements[sprzęt]`.
- UI: baner na karcie (↑ zielony / → neutralny / ↓ ostrzeżenie) z przyciskiem „Zastosuj”; po zastosowaniu przycisk pokazuje „Wpisano”. Sugestie liczone raz na zmianę listy ćwiczeń (nie live — historia nie zmienia się w trakcie treningu).
- `progressionAutoFill`: przy starcie sesji z planu sugerowany ciężar zastępuje wartość z poprzedniego treningu (powtórzenia nadal z poprzedniego). „Oznaczenie sugestii” = baner w stanie „Wpisano” (bez osobnej flagi w danych).

## 2026-11-29 — V4.3 Generator rozgrzewki

- `warmupSets` wg planu (sztanga: gryf × 10 od 1,5 × gryf, 40/60/80 % w dół do 2,5 kg; hantle/maszyna/wyciąg/kettlebell: 50/75 % w dół do skoku ćwiczenia; reszta: brak). Przykłady z AC są testami (100 kg → 20×10, 40×5, 60×3, 80×2; 25 kg → 20×2; hantle 30 kg, skok 2 → 14×8, 22×4).
- `sessionRepo.addWarmup`: ciężar z pierwszej serii roboczej, gryf z ustawień, skok = `incrementFor`; wstawia serie `kind='warmup'` na początek (tymczasowe ujemne `setIndex` + `renumberSets`); zwraca liczbę dodanych serii, 0 gdy rozgrzewka już jest / brak ciężaru / sprzęt bez rampy. Pozycja „Dodaj rozgrzewkę” w menu karty pojawia się tylko dla `weight_reps` z ciężarem w pierwszej serii roboczej i bez istniejącej rozgrzewki.
- Numeracja serii zależy od rodzaju: R1, R2… dla rozgrzewkowych i 1, 2… dla roboczych (`SetRow.ordinal`); wskazówka „Poprzednio” mapuje serie robocze po numerze roboczym (rozgrzewki nie mają wskazówki).
- Przerwa po serii rozgrzewkowej ≤ 60 s (`min(restSec, 60)`).
- Test UI sprawdza efekt akcji w bazie (w Jest `useLiveQuery` nie odświeża widoku po zapisie), a etykiety — na sesji z rozgrzewką dodaną przed renderem.

## 2026-11-29 — V4.4 Kalkulator talerzy

- `platesPerSide` (domena): zachłannie od największego talerza, limit par, wynik zawiera `achievedKg` i `remainderKg`; cel poniżej gryfu → `below_bar`. Sumy liczone z zaokrągleniem do 1e-4 (bez szumu float). Typ `PlateStock` jest teraz w domenie, `settingsRepo` go re-eksportuje.
- `PlateCalculatorSheet` jest arkuszem na `Sheet` (Modal), nie trasą `formSheet` — kalkulator nie potrzebuje własnego adresu ani nawigacji, a Modal jest już używany w aplikacji. Rysunek jednej strony: prostokąty o wysokości proporcjonalnej do wagi, kolor ze skali `heatScale` wg rangi rozmiaru wśród posiadanych talerzy (bez kolorów olimpijskich), podpisy wag w jednostce użytkownika.
- Dostęp: pozycja „Kalkulator talerzy” w menu **serii** (długie przytrzymanie numeru; cel = ciężar tej serii) i w menu **ćwiczenia** (cel = ciężar pierwszej serii roboczej), tylko dla sztangi z `weight_reps`. Osobnej ikony przy polu ciężaru nie dodano — wiersz serii jest już ciasny (numer, „Poprzednio”, 2 pola, ✓), a menu serii jest tym samym gestem co zmiana rodzaju serii.

## 2026-11-29 — V4.5 Superserie

- **Normalizacja** (`normalizeSupersetGroups`): grupa = ciąg ≥ 2 sąsiednich ćwiczeń. Rozerwana etykieta jest oceniana fragment po fragmencie — para zostaje (przemianowana), pojedyncze ćwiczenie traci grupę (plan mówił ogólnie „inaczej null”; zerowanie nietkniętej pary po przesunięciu jednego ćwiczenia z trójki byłoby nieintuicyjne). Etykiety A, B, C… w kolejności występowania. Wywoływana w repo po `movePlanExercise`, `removePlanExercise` i analogicznie w sesji (`moveExercise`, `removeExercise`); dodane ćwiczenie ląduje poza grupami.
- Plan: `planRepo.joinSuperset` (≥ 2 sąsiednich id, inaczej `SupersetSelectionError`; przejęcie ćwiczenia z innej grupy zamyka starą) i `splitSuperset` (rozwiązuje całą grupę ćwiczenia). `duplicate` kopiuje grupy.
- UI planu: długie przytrzymanie wiersza włącza zaznaczanie (stuknięcie przełącza zamiast otwierać ćwiczenie), pasek „Połącz w superserię / Anuluj”, lewy pasek w kolorze akcentu i plakietka „Superseria A1/A2…”, ikona „rozdziel” na pierwszym ćwiczeniu grupy.
- UI treningu: ćwiczenia grupy w jednej ramce z nagłówkiem „Superseria A” i etykietami „A1 · nazwa”. `nextStepAfterSet` dostaje serie **robocze** z numerem roboczym jako `setIndex` (rundy, rozgrzewki poza nimi); brak przerwy w środku rundy, na końcu rundy przerwa = najdłuższa w grupie. Fokus klawiatury na następne pole (`workoutUiStore.focus`, konsumowany przez `SetRow` przez `ref` na pierwszym polu) tylko wewnątrz superserii — przy zwykłych ćwiczeniach skakanie klawiatury po każdej serii byłoby uciążliwe. Przewijanie do pola zostawiono systemowi (Android przesuwa ScrollView do sfokusowanego pola).
- Powiadomienie (V2): „Następnie” idzie rundami (`nextWorkingSet`: A1 s1 → A2 s1 → A1 s2), bo „pierwsza nieukończona seria” wskazywałaby A1 s2.
- `TextField`/`NumberField` przyjmują `ref` (React 19: zwykły prop); `Date.now()` do startu przerwy wyniesiony poza komponent (lint React Compiler).
- Testy UI: w Jest widok nie odświeża się między kliknięciami, więc stan „A1 ukończone” ustawiany jest w bazie przed renderem, a żądania fokusu sprawdzane szpiegiem na `setFocus`.
- Poza zakresem V4.5: oznaczenia superserii w historii i edycji sesji (V5.1).

## 2026-11-29 — V4.6 Szablony programów

- Dane statyczne w `src/data/templates/programs.ts` (FBW A/B, Upper/Lower, PPL — dokładnie wg planu: serie, zakresy powtórzeń, przerwy; plank = czas 45 s). Test pilnuje, że każdy `seedKey` istnieje w seedzie.
- `templateRepo.applyTemplate({ templateId, weekdays, startDate, now })`: jedna transakcja (plany + ćwiczenia + reguła `rotation`); nazwa zajęta → „(2)”, „(3)”… (bez rozróżniania wielkości liter, liczą się też zarchiwizowane plany); ćwiczenia usunięte/ukryte pomijane i zwracane w `skipped`; błędne dane (brak dni, zły szablon) → wyjątek i brak zmian w bazie.
- Kolory planów w szablonach: orange / teal (FBW), orange / emerald (U/L), orange / violet / emerald (PPL).
- Kreator (`/plans/from-template`, wejście: przycisk „Z szablonu” nad listą planów): karty programów z opisem i mapą `heat` **średniego tygodnia** (serie planów × liczba dni tygodnia / liczba planów; zmienia się z wybranymi dniami), dni tygodnia (domyślne z szablonu), data startu (DD.MM.RRRR, jak w regułach), podgląd 6 najbliższych treningów (`expandSchedule` na regule roboczej), „Utwórz program”. Po utworzeniu: ostrzeżenie o pominiętych ćwiczeniach i powrót do listy.
- Przycisk wejścia jest zawsze widoczny (także przy istniejących planach), bo szablon można dodać w każdej chwili.

## 2026-11-29 — V4.7 Wykrywanie stagnacji

- `detectStagnation` wg planu: ≥ 4 sesje i ≥ 21 dni od najlepszego wyniku, ostatnia sesja ≤ 14 dni temu. „Najlepszy” przesuwa się tylko, gdy nowa wartość przebija dotychczasowy o ≥ 1 % (mniejsza różnica = szum, punkt odniesienia zostaje wcześniejszy). Historia jest sortowana po dacie. `stagnationAdvice`: ≥ 3 ćwiczenia → `deload`, inaczej `variation`.
- `findStagnant` (domena) używa tej samej metryki co wykres postępu (`strengthMetric`: e1RM / max powtórzeń / czas), sortuje od najdłużej stojącego. „Ćwiczenie z ostatnich 8 tygodni” załatwia warunek aktywności (≤ 14 dni) — dodatkowy filtr 8 tygodni byłby zbędny.
- `useStagnation()` (data/hooks): `all` (wszystkie stagnujące — chip w treningu i dobór porady) i `visible` (bez uśpionych — karta „Dziś”). Ładuje całą historię serii roboczych (jedno zapytanie live) — przy tysiącach serii to kilka ms; paginacja nie jest potrzebna.
- Karta „Dziś” (`StagnationCard`, kolor `warning`): max 3 pozycje „Wyciskanie — brak progresu od 6 tyg. (4 treningi)” + porada; „Ukryj na 2 tygodnie” zapisuje w `app_settings.stagnationDismissed` dzień powrotu (dziś + 14, ukryte do dnia poprzedzającego go). Przycisk usypia pokazane pozycje, więc po uśpieniu mogą wejść kolejne.
- Analityka → ćwiczenie: odznaka „Stagnacja od <data najlepszego>” i pionowa linia (`showVerticalLine` punktu danych) w dniu ostatniego rekordu — tylko gdy ćwiczenie stoi w miejscu. Karta ćwiczenia w treningu: chip „stagnacja”.
- Helpery testowe `seedExerciseSessions` / `seedStagnantBench` w `src/test/factories.ts`.

## 2026-11-29 — V5.1 Regresja i E2E

- Pokrycie `src/domain`: 99,7 % instrukcji / 96 % gałęzi (próg planu: 90 %).
- Test z V0.x zmierzony pod pokryciem wywalił się raz na domyślnym limicie 5 s (równoległe uruchomienie); po osobnym uruchomieniu przechodzi. `testTimeout` = 15 s w `jest.config.js` — prawdziwe zawieszenia nadal oblewają test.
- Oznaczenia superserii w historii i edycji sesji: nagłówek ćwiczenia „A1 · nazwa” w `SessionDetails` (test). Rozgrzewka poza analityką — test regresyjny `warmupExclusion.test.ts` (wiersze analityki, objętość i liczba serii w historii liczą tylko serie robocze, choć rozgrzewki były ukończone).
- Maestro `06_superset`, `07_template`, `08_progression` dopisane do `config.yaml`; **nie uruchamiane** (brak emulatora). Zakładają stan po 01–05 (plan „Push” z wyciskaniem i dipami); `08` najpierw rozdziela superserię z `06`. Wiersze o tym samym `id` w dwóch kartach (np. `set-0-check` dipów) wybierane przez `index: 1`.
- Przegląd kolorów v1: literały hex tylko w `theme.ts` i celowych testach; nakładka `Sheet` to `rgba` (nie jest kolorem motywu). Wygląd w trybie ciemnym i długie nazwy w widżecie wymagają sprawdzenia na telefonie.
- README: sekcja „Funkcje wymagające telefonu” (timer na ekranie blokady, uprawnienia, Live Update, bateria, widżety, deep linki).

## 2026-11-29 — V5.2 Build APK i instalacja

- Wersja aplikacji `2.0.0` (`app.json`). Profil `preview` (APK) bez zmian; opis budowania i aktualizacji bez utraty danych w README (ten sam `android.package`, ten sam klucz podpisu, kopia zapasowa przed instalacją, kopie z wersji 1.x się nie wczytają — schemat bazy zmienił się w V0.3/V4.1).
- **Build nie został uruchomiony** (wymaga konta Expo i `eas init` — wykonuje człowiek). W środowisku agenta brak Android SDK, więc nie powstał też build lokalny; Kotlin z V2 nadal nie był kompilowany.
