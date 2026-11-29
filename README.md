# GymApp

Aplikacja mobilna (Expo / React Native) do planowania treningów, rejestrowania serii i śledzenia
progresu. Dane trzymane są lokalnie w SQLite (Drizzle ORM). Interfejs jest po polsku.

Specyfikacja: [PLAN.md](PLAN.md) · postęp: [PROGRESS.md](PROGRESS.md) · decyzje: [DECISIONS.md](DECISIONS.md)

## Wymagania

- Node.js 24+ i npm
- Telefon z Androidem i **development build** (od v2 Expo Go nie wystarcza: własny moduł natywny i widżety) — patrz „Build”
- Do E2E: emulator Androida i [Maestro](https://maestro.mobile.dev)

## Uruchamianie

```bash
npm install
npm start               # expo start --dev-client (po zmianie babel/metro: npm start -- -c)
npm run android         # lokalny build i instalacja (expo run:android; wymaga Android SDK)
```

Aplikacja działa tylko jako **development build** (tylko Android). Zainstaluj go raz:
`npx eas-cli@latest build -p android --profile development` (APK, pobierz z linku EAS) albo lokalnie
`npm run android`. Potem `npm start` i skan QR / wybór serwera w aplikacji. Katalog `android/` jest
generowany (`npx expo prebuild --platform android --clean`) i nie jest w repo — nie edytuj go ręcznie.

## Testy i jakość

```bash
npm run typecheck && npm run lint && npm test
```

- Logika domenowa (`src/domain`) — czyste funkcje z testami jednostkowymi.
- Repozytoria (`src/data/repositories`) — testy na SQLite w pamięci (`better-sqlite3`, `src/test/createTestDb.ts`).
- Ekrany — React Native Testing Library (z bazą testową w miejscu `@/data/db`).

## Baza danych

- Schemat: `src/data/schema.ts`. Po zmianie: `npm run db:generate` (nowa migracja w `drizzle/`).
- Wygenerowanych migracji nie edytujemy. Migracje i seed katalogu ćwiczeń uruchamiają się przy starcie aplikacji.
- Kopia zapasowa: Profil → Ustawienia → Kopia zapasowa (eksport/import JSON).

## Testy E2E (Maestro)

Scenariusze w `maestro/` (kolejność w `maestro/config.yaml` — każdy korzysta ze stanu poprzedniego):

| Plik | Co sprawdza |
|---|---|
| `01_onboarding.yaml` | czysta instalacja → onboarding → ekran „Dziś” |
| `02_create_plan.yaml` | plan „Push” z dwoma ćwiczeniami z pickera |
| `03_schedule.yaml` | reguła harmonogramu (Push codziennie) → „Rozpocznij” na „Dziś” |
| `04_workout.yaml` | trening: 3 serie, timer przerwy, zakończenie, podsumowanie, historia |
| `05_analytics.yaml` | analityka: progres ćwiczenia, rekordy, regularność, ciało |

Uruchomienie:

1. Zainstaluj Maestro (Windows: przez WSL — `curl -fsSL "https://get.maestro.mobile.dev" | bash`; macOS/Linux tak samo).
2. Uruchom emulator Androida i zainstaluj na nim aplikację (APK z profilu `preview` albo development build — patrz „Build”).
3. W katalogu projektu: `maestro test maestro/`

Scenariusze używają `testID` (na Androidzie widoczne jako `resource-id`). `01` czyści dane aplikacji.

## Struktura

```
src/
├─ app/            # ekrany (Expo Router) — tylko kompozycja, bez dostępu do bazy
├─ features/       # komponenty ekranów pogrupowane wg funkcji
├─ data/           # schemat, repozytoria (zapis), hooki live (odczyt), backup, seed
├─ domain/         # czysta logika (daty, jednostki, statystyki, rekordy, harmonogram…)
├─ stores/         # stan efemeryczny (zustand): picker, timer przerwy
├─ ui/             # motyw i UI kit
├─ i18n/pl.ts      # wszystkie teksty interfejsu
└─ test/           # baza testowa, fabryki danych, helpery
drizzle/           # migracje SQL
maestro/           # scenariusze E2E
```

## Build (EAS)

Profile w `eas.json`:

| Profil | Co powstaje | Do czego |
|---|---|---|
| `development` | APK z `expo-dev-client` | codzienna praca (`npm start` + ta aplikacja) |
| `preview` | instalowalny APK (dystrybucja wewnętrzna) | testy na telefonie, E2E (Maestro) |
| `production` | APK (numer builda podbijany automatycznie) | aplikacja nie jest publikowana w sklepie |

Pierwszy raz (wymaga konta Expo):

```bash
npx eas-cli@latest login
npx eas-cli@latest init          # dopisze extra.eas.projectId do app.json
```

Build APK do zainstalowania na Androidzie:

```bash
npx eas-cli@latest build --profile preview --platform android
```

Po zakończeniu EAS pokaże link/QR do pobrania APK. Development build: `--profile development`, potem `npm start`.

Ikona i splash: placeholder (sztanga) w `assets/icon.svg`; PNG generuje `python scripts/make-icons.py assets/images`.
