# PROGRESS.md — checklista zadań

Kolejność wg PLAN.md (sekcja 9). Notatki o odstępstwach pod zadaniem.

## FAZA 0 — Fundamenty

- [x] T0.1 Inicjalizacja projektu
  - Szablon już był w repo — użyty w katalogu głównym (DECISIONS.md).
- [x] T0.2 Narzędzia jakości i testy
  - `lint` = `eslint .` (expo lint nie działa na tym Windows — DECISIONS.md).
- [x] T0.3 Pliki dla agenta i szkielet katalogów
  - `git init` już był; dodano `.gitattributes` (LF), AGENTS.md = sekcja 12 + istniejące reguły Expo.
- [x] T0.4 Motyw i UI kit
  - `useTheme()` w `src/ui/theme.ts` (+ `ThemeSchemeContext` do wymuszenia motywu — galeria, później T8.2). `ConfirmDialog` = funkcja `confirmDialog()` (Alert.alert). Galeria: `/dev-ui` (link na ekranie głównym w `__DEV__`).
- [x] T0.5 Moduł dat
  - Testy w strefie `Europe/Warsaw` (jest `globalSetup`), DST 2026-03-29 i 2026-10-25. Pokrycie `src/domain` 100%.

## FAZA 1 — Baza danych

- [x] T1.1 Konfiguracja SQLite + Drizzle
  - Bundle Androida buduje się bez ostrzeżeń o `.sql`; start na telefonie do sprawdzenia ręcznie (Expo Go).
- [x] T1.2 Schemat i pierwsza migracja
  - Migracja schematu: `drizzle/0001_heavy_zarek.sql`.
- [x] T1.3 Seed
  - `createTestDb({ seed })` — domyślnie z seedem.
- [x] T1.4 Repozytorium ustawień i store aplikacji
  - Klucze typowane mapą `Settings`; uszkodzony JSON → fallback. Test hooka na prawdziwym `useLiveQuery` + better-sqlite3 (powiadomienia o zmianach nie działają w Jest).

## FAZA 2 — Profil i pomiary ciała

- [x] T2.1 Repozytoria profilu i pomiarów
  - Dodatkowo `bodyRepo.getByDate` + `useMeasurementByDate` (potrzebne w T2.3 `body/edit?date=`).
- [x] T2.2 Onboarding
  - Test RNTL całego przepływu (blokada „Dalej”, zapis). Przejście na „Dziś” po zapisie — do sprawdzenia na telefonie.
- [x] T2.3 Ekran profilu i pomiary
  - Testy RNTL edytora pomiaru (nowy, edycja daty, zastąpienie, usuwanie). Odświeżanie profilu po dodaniu pomiaru (live query) — do sprawdzenia na telefonie.

## FAZA 3 — Katalog ćwiczeń

- [x] T3.1 Repozytorium ćwiczeń
- [x] T3.2 Lista ćwiczeń
  - FAB i tap w ćwiczenie podłączone w T3.3 (trasy `exercises/*`) — zrobione.
- [x] T3.3 Szczegóły i edytor ćwiczenia
  - Testy RNTL: walidacja PL, tworzenie, blokada typu, tryb notatek, blokada usuwania.

## FAZA 4 — Plany treningowe

- [x] T4.1 Repozytorium planów
  - Dodatkowo `unarchive`. Usunięcie planu czyści też `schedule_rules.planIds` (JSON bez FK) — DECISIONS.md.
- [x] T4.2 Lista planów
  - Trasa `plans/[id]` jako placeholder do T4.4. Dodatkowo chip „Pokaż zarchiwizowane” + „Przywróć” w menu. Test RNTL: pusty stan, tworzenie, kolor z palety, menu (duplikuj/archiwizuj/usuń).
- [x] T4.3 Picker ćwiczeń
  - Testy RNTL: 3 ćwiczenia w jednym przejściu (kolejność tapnięć), anulowanie, tryb single, zaznaczenie nowo utworzonego. Placeholder `plans/[id]` odbiera wynik (pełny edytor w T4.4). Nowe ćwiczenie otwierane z modala — wygląd stosu (modal → karta) do sprawdzenia na telefonie.
- [x] T4.4 Edytor planu
  - `src/domain/muscleVolume.ts` (`setsPerMuscle`, `weeklySetsPerMuscle`) + testy. Testy RNTL edytora i konfiguracji (zapis do DB, kolejność, picker, walidacja). Wygląd formSheet i trwałość po restarcie — do sprawdzenia na telefonie (dane są w SQLite).

## FAZA 5 — Rejestrowanie treningu

- [x] T5.1 Repozytorium sesji
  - Dodatkowo `updateNotes`, `updateExerciseNotes` (notatki sesji/ćwiczenia do T5.4). Prefill tylko z ukończonych serii roboczych.
- [x] T5.2 Ekran treningu — tabela serii
  - Testy RNTL `SetRow` dla 4 typów + ekran (pusty stan, karty, „Poprzednio”). Wejście na ekran (Rozpocznij) dopiero w T5.5; przycisk Zakończ w T5.4. Trwałość ukończonej serii po zabiciu aplikacji — do sprawdzenia na telefonie (zapis od razu w SQLite).
- [x] T5.3 Timer przerwy
  - Testy store (start/adjust/skip, nie schodzi poniżej 0) i `RestTimerBar` na fałszywych zegarach (odliczanie, ±15 s, wibracja raz, chowanie po 3 s, skok czasu jak po powrocie z tła). Wibracja/powrót z tła na urządzeniu — do sprawdzenia na telefonie.
- [x] T5.4 Akcje treningu, zakończenie i podsumowanie
  - Domena: `oneRepMax`, `load`, `stats`, `records` (100% linii, oba przypadki z AC). `statsRepo` (historia ćwiczenia, rekordy sesji, poprzednia objętość planu). Testy RNTL: zakończ (komunikat, odrzucenie pustej), odrzuć, dodaj/zamień/usuń ćwiczenie, + seria, rozgrzewka, usuń serię, podsumowanie. Przejście aktywny trening → podsumowanie (`router.replace` z pełnoekranowego modala) — do sprawdzenia na telefonie.
- [x] T5.5 Start treningu i wznawianie
  - `startWorkout`/`resumeWorkout` w `features/workout/useStartWorkout.ts` (funkcje, nie hook). Wejścia: „Dziś” (lista planów + Pusty trening), ikona ▶ na karcie planu; baner Wznów/Odrzuć. Test RNTL przepływów startu. AC (pełny przepływ ręcznie na telefonie) — **do sprawdzenia przez Ciebie**; historia (ostatni krok) dochodzi w T5.6.
- [x] T5.6 Historia treningów
  - Lista (FlashList z nagłówkami miesięcy, kolor planu, czas, serie, objętość, 🏆) + szczegóły (podgląd, Edytuj = ta sama `SetTable`, + Seria, Usuń). Link „Historia treningów” w Profilu. Testy: logika listy, PR po edycji, usuwanie.

## FAZA 6 — Kalendarz

- [x] T6.1 Domena i repozytorium harmonogramu
  - `schedule.ts`: 13 przypadków (pn/śr/pt, rotacja przez granicę miesiąca, liczenie od startDate, endDate, skip, add, dwa plany dnia, statusy). Dodatkowo `scheduleRepo.skip(occ)` (reguła → skip, jednorazowy → usuń) i `daysBetweenKeys`.
- [x] T6.2 Reguły harmonogramu
  - Testy RNTL: podgląd A/B/C w pn/śr/pt (AC), zmiana kolejności, walidacja PL, edycja, lista (opis, przełącznik, usuwanie). Wejście na listę reguł z nagłówka kalendarza — T6.3.
- [x] T6.3 Ekran kalendarza
  - Własny `dayComponent` zamiast `multi-dot` (patrz DECISIONS). Testy RNTL wszystkich AC (kropki pełna/czerwona/obrys, pomiń, przenieś, zaplanuj). Wygląd w trybie jasnym/ciemnym i przesuwanie miesięcy — do sprawdzenia na telefonie.
- [x] T6.4 Pełny ekran „Dziś”
  - Powitanie, baner wznowienia, karta „Dzisiaj” (Rozpocznij / Wykonano ✓ / Dzień odpoczynku + wybór planu), pasek tygodnia z kropkami i licznikiem, najbliższe 3, ostatni trening (czas, objętość, liczba PR). `Sheet` przeniesiony do `src/ui`, helper `renderWithSafeArea` w `src/test`. Testy RNTL obu AC.

## FAZA 7 — Analityka

- [x] T7.1 Zapytania analityczne
  - `analyticsRepo` (surowe wiersze + grupowanie), `src/domain/analytics.ts` (e1rm/topSet/volume/maxReps/maxDuration series, weeklyVolume, adherence, weekStreak, sessionsPerWeek, seriesChangePct), `src/test/factories.ts`. Test wydajności: 300 sesji / 6000 serii < 200 ms.
- [x] T7.2 Ekran analityki
  - Zakładka Analityka: zakres (4 tyg./3 mies./6 mies./rok/całość) + Siła / Ciało / Objętość / Regularność. `LineChartCard`, `BarChartCard`, `Sparkline`. Testy RNTL: puste stany wszystkich sekcji (AC), dane w sekcjach, wykresy w obu motywach. Trasa `analytics/exercise/[id]` jako placeholder do T7.3. Wygląd wykresów na urządzeniu — do sprawdzenia na telefonie.
- [x] T7.3 Progres ćwiczenia
  - `analytics/exercise/[id]`: przełącznik metryki (e1RM / najcięższa / objętość / powt.; czas dla ćwiczeń czasowych; BW bez wagi ciała → powt. + najcięższa), wykres, rekordy z datami, 10 ostatnich sesji. W `exercises/[id]` rekordy + 3 ostatnie wykonania + „Zobacz progres”. Test na ręcznie policzonym przykładzie (AC); tap w „Siła” → ten ekran (test T7.2).

## FAZA 8 — Dopracowanie i wydanie

- [x] T8.1 Backup (eksport/import)
  - `backupService` (surowe wiersze wszystkich tabel), sekcja w nowym ekranie `settings` (reszta ustawień w T8.2), link w Profilu. Testy: round-trip przez JSON (AC), uszkodzone pliki i naruszenie FK nie zmieniają bazy (AC), UI eksportu/importu. Udostępnianie i wybór pliku na urządzeniu — do sprawdzenia na telefonie.
- [x] T8.2 Ustawienia
  - Jednostka kg/lb w całej prezentacji i wpisywaniu (`useWeightUnit`, `WeightField`, formattery z `unit`); domyślna przerwa, pierwszy dzień tygodnia (też w kalendarzu), motyw (root layout), backup, „Usuń wszystkie dane” (podwójne potwierdzenie, przywraca katalog), wersja. Przypomnienia — w T8.3. Testy: zapis ustawień, usuwanie, AC 180 lb → 81,65 kg (seria, pomiar), cele planu w lb.
- [x] T8.3 Powiadomienia
  - `expo-notifications` (plugin w app.json). (a) koniec przerwy na `restEndsAt` (anulowane przy skip/końcu, przy otwartej aplikacji bez banera), (b) przypomnienia w dni treningowe o wybranej godzinie na 14 dni do przodu (`reminderSchedule` w domenie). Przełączniki w Ustawieniach, zgoda dopiero przy włączeniu. Testy na mockach. **AC (powiadomienie przy zablokowanym ekranie) — do sprawdzenia na development buildzie (T8.6).**
- [x] T8.4 Jakość UX
  - Error Boundary w root layout, `KeyboardAvoidingView` (iOS) w `Screen` i ekranie treningu, `keyboardDismissMode="on-drag"`, test kontrastu WCAG obu motywów (jasny `success` przyciemniony), większe pole dotyku chipów i numeru serii, stan błędu w sekcji „Ciało”. `dev-ui` przekierowuje poza `__DEV__` (od T0.4).

  Checklista ekranów (S = stany ładowania/błędu/pusty, A = etykiety a11y przycisków-ikon, D = cele dotyku ≥ 48 dp, C = ciemny motyw z tokenów + test kontrastu, K = klawiatura nie zasłania pól):

  | Ekran | S | A | D | C | K |
  |---|---|---|---|---|---|
  | Onboarding | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Dziś | ✓ | ✓ | ✓ | ✓ | – |
  | Plany (lista) | ✓ | ✓ | ✓ | ✓ | – |
  | Ćwiczenia (lista) / picker | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Szczegóły ćwiczenia | ✓ | ✓ | ✓ | ✓ | – |
  | Edycja ćwiczenia | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Edytor planu | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Konfiguracja ćwiczenia w planie | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Trening | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Podsumowanie treningu | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Historia / szczegóły treningu | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Kalendarz | ✓ | ✓ | ✓¹ | ✓ | – |
  | Reguły / edycja reguły | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Analityka | ✓ | ✓ | ✓ | ✓ | – |
  | Progres ćwiczenia | ✓ | ✓ | ✓ | ✓ | – |
  | Profil / edycja profilu | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Pomiary / edycja pomiaru | ✓ | ✓ | ✓ | ✓ | ✓ |
  | Ustawienia | ✓ | ✓ | ✓ | ✓ | ✓ |

  ¹ Dzień kalendarza ma 44 × 44 dp (7 kolumn musi się zmieścić na wąskim telefonie; 44 pt = minimum Apple HIG).
  Weryfikacja: przegląd kodu + testy (RNTL, kontrast). Wygląd w trybie ciemnym i zachowanie klawiatury na Androidzie (edge-to-edge) — do sprawdzenia na telefonie.
- [x] T8.5 Scenariusze E2E
  - `maestro/01–05_*.yaml` + `config.yaml` (kolejność), instrukcja w `README.md` (przepisany po polsku). **AC (przechodzą na emulatorze Android) — do uruchomienia przez Ciebie**; nie uruchamiałem Maestro (brak emulatora w tym środowisku).
- [x] T8.6 Build i dystrybucja
  - `expo-dev-client`, `eas.json` (development/preview APK/production), ikona i splash (placeholder sztanga: `assets/icon.svg` + `scripts/make-icons.py`), README: uruchamianie, testy, build, struktura. **AC (`eas build --profile preview --platform android` daje instalowalny APK) — do uruchomienia przez Ciebie** (wymaga konta Expo i `eas init`).

# v2 — checklista (PLAN-v2.md)

Kolejność: V0.1 → V5.2. Zadania z kodem natywnym wymagają ręcznego testu na telefonie.

## FAZA V0 — Przygotowanie
- [x] V0.1 Audyt stanu projektu (DECISIONS.md → „Audyt v2”)
- [x] V0.2 Tylko Android + development build
  - `platforms: ["android"]`, usunięte `ios`/`web` z app.json i skrypty ios/web; `start` = `--dev-client`, `android` = `expo run:android`; `android/` i `ios/` w .gitignore; `production` = APK. [ ] test ręczny: dev build na telefonie działa jak v1.
- [x] V0.3 Nowa kolorystyka
  - `theme.ts` wg §2.1 (`palette`, `planColors`, `heatScale`, `getPlanColor`), migracja 0002 (klucze), motyw React Navigation, kalendarz, `Switch` w motywie, kursor pól, app.json. Test kontrastu (`theme.test.ts`). Odstępstwa: DECISIONS.md. [ ] test ręczny: przejrzyj taby w trybie ciemnym — nigdzie niebieskiego.

## FAZA V1 — Mapa mięśni
- [x] V1.1 Biblioteka i mapowanie
  - `src/domain/muscleMap.ts` + testy (pokrycie wszystkich grup z seeda). Odstępstwa: DECISIONS.md.
- [x] V1.2 Komponent `MuscleMap`
  - `src/ui/MuscleMap.tsx` (`MuscleMap`, `MuscleLegend`, `genderForSex`), galeria w `/dev-ui`. Test dotknięcia na zamockowanej bibliotece (ścieżki SVG gubią handlery w Jest). [ ] test ręczny: mapa w galerii w obu motywach.
- [x] V1.3 Mapa w szczegółach ćwiczenia
  - Mapa + legenda + zaznaczanie chipów po dotknięciu, tekst dla partii bez mapy; mini-mapa na liście pominięta (DECISIONS.md). [ ] test ręczny: dotknięcie partii na telefonie.
- [x] V1.4 Mapa w analityce, podsumowaniu i edytorze planu
  - Analityka → Objętość: `MuscleHeatMap` (przełącznik średnia/ostatni tydzień, arkusz z partiami i 3 ćwiczeniami); wykres słupkowy i mapa liczą z jednej funkcji `muscleSetStats` (test domeny). Podsumowanie i edytor planu: mapa z progami `PER_WORKOUT_THRESHOLDS` [0,2,5,8,12], legenda liczona z progów (`heatLabels`). [ ] test ręczny: mapy w analityce/podsumowaniu/planie na telefonie.

## FAZA V2 — Timer przerwy na ekranie blokady
- [x] V2.1 Szkielet modułu natywnego
  - `modules/workout-live` (Kotlin + TS API + mock), alias `@modules`. `prebuild --clean` i autolinking OK; **Kotlin niezbudowany (brak Android SDK)**. [ ] test ręczny: build dev client i `WorkoutLive.getState()` z JS → `hidden`.
- [x] V2.2 Powiadomienie „trening w toku” z chronometrem
  - `WorkoutLiveStore` (SharedPreferences) + `WorkoutNotifications` + moduł. **Kotlin niezbudowany.** [ ] test ręczny: start treningu → rosnący czas na ekranie blokady; ✓ serii → odliczanie przerwy (wymaga V2.5).
- [x] V2.3 Koniec przerwy (alarm) i akcje z ekranu blokady
  - `RestAlarm`, `RestDoneReceiver`, `RestActionReceiver`, zdarzenia `onAction` (KDoc ze scenariuszami). **Kotlin niezbudowany.** [ ] test ręczny: (1) przerwa 30 s z zablokowanym telefonem → wibracja i powiadomienie; (2) to samo po usunięciu aplikacji z ostatnich; (3) +15 s i Pomiń z ekranu blokady; (4) po odblokowaniu ten sam stan timera (wymaga V2.5).
- [x] V2.4 Live Update (Android 16+)
  - Promocja przez extras, `canPostPromoted`/`openPromotedSettings`. **Kotlin niezbudowany; klucz `shortCriticalText` niepotwierdzony.** [ ] test ręczny (Android 16+): chip z czasem na pasku statusu; rozwinięta karta na ekranie blokady.
- [x] V2.5 Integracja z JS i uprawnienia
  - Kontroler + hook + ustawienia; usunięty alert przerwy z `expo-notifications`; testy (kontroler, `buildLiveContent`, hook, ustawienia). [ ] test ręczny: pełny trening z zablokowanym telefonem między seriami (patrz testy ręczne V2.2–V2.4).

## FAZA V3 — Widżet
- [x] V3.1 Instalacja i widżet „hello”
  - Plugin, `index.ts`, handler (`src/features/widget`), prebuild OK. **Niezbudowane/niesprawdzone na urządzeniu.** [ ] test ręczny: oba widżety da się dodać na ekran główny i pokazują tekst testowy.
- [x] V3.2 Snapshot danych widżetu
  - `widgetSnapshot.ts` + testy (dziś, dzień odpoczynku, aktywna sesja, stary snapshot, północ), `widgetStore`, `useWidgetSync`. Odstępstwa: DECISIONS.md.
- [x] V3.3 Wygląd widżetów i deep linki
  - `model.ts`, `TodayWidget`, `WeekWidget`, trasa `workout/start` + `startFromLink` (testy), render przez prawdziwy `buildWidgetTree`. **Niesprawdzone na urządzeniu.** [ ] test ręczny: Rozpocznij na widżecie przy zamkniętej aplikacji otwiera trening z właściwego planu; po ✓ serii widżet pokazuje postęp; po północy nowy dzień.

## FAZA V4 — Inteligentny trening
- [x] V4.1 Migracja B i ustawienia
  - Migracja 0003, ustawienia, pole skoku w ćwiczeniu, sekcja w Ustawieniach, testy (migracja z danymi, repo, UI). Odstępstwa: DECISIONS.md.
- [x] V4.2 Podpowiedzi progresji
  - `progression.ts` (wszystkie gałęzie), repo (`getLastWorkingSessions`, `sessionSuggestions`, `applySuggestion`, auto-wypełnienie), baner w treningu. Interpretacje: DECISIONS.md.
- [x] V4.3 Generator serii rozgrzewkowych
  - `warmup.ts` + testy (AC z planu), `sessionRepo.addWarmup`, menu karty, numeracja R1…, limit przerwy 60 s.
- [x] V4.4 Kalkulator talerzy
  - `plates.ts` + testy, `PlateCalculatorSheet` (test RNTL: 100 kg, edycja celu, poniżej gryfu, reszta, lb), dostęp z menu serii/ćwiczenia. Odstępstwa: DECISIONS.md.
- [x] V4.5 Superserie
  - `superset.ts` (normalizacja, etykiety, `nextStepAfterSet`, `nextWorkingSet`), repo (join/split/normalizacja w planie i sesji), edytor planu (zaznaczanie), trening (ramka, rundy, przerwa, fokus), powiadomienie rundami. Odstępstwa: DECISIONS.md. [ ] test ręczny: superseria w treningu (fokus klawiatury po ✓).
- [x] V4.6 Szablony programów
  - `programs.ts`, `templateRepo.applyTemplate` (testy: liczby planów/ćwiczeń, rotacja, konflikty nazw, pominięte, rollback), kreator + wejście z listy planów. Odstępstwa: DECISIONS.md.
- [x] V4.7 Wykrywanie stagnacji
  - `stagnation.ts` + testy (szum < 1 %, za mało sesji/dni, porzucone ćwiczenie, wiele ćwiczeń → deload), `useStagnation`, karta w "Dziś" z usypianiem, odznaka i linia w analityce, chip w treningu. Odstępstwa: DECISIONS.md.

## FAZA V5 — Domknięcie
- [x] V5.1 Regresja i E2E
  - Pokrycie domeny 99,7 %, superserie w szczegółach sesji, test wykluczenia rozgrzewki z analityki, Maestro 06–08 (**nieuruchomione**), README. Odstępstwa: DECISIONS.md. [ ] test ręczny: przegląd ekranów v1 w trybie ciemnym; uruchom `maestro test maestro/` na emulatorze.
- [x] V5.2 Build APK i instalacja
  - Wersja 2.0.0, README (budowanie, aktualizacja bez utraty danych, keystore, backup). **APK do zbudowania przez Ciebie** (`npx eas-cli@latest build --profile preview --platform android`). [ ] test ręczny: pełna lista z PLAN-v2 V5.2 (widżety, timer na zablokowanym ekranie, akcje +15/Pomiń, mapy mięśni, superseria, szablon PPL, progresja, talerze, brak niebieskiego).
