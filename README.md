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
| `06_superset.yaml` | superseria: łączenie w planie, brak przerwy w środku rundy, przerwa na jej końcu |
| `07_template.yaml` | program z szablonu (FBW A/B): plany i ćwiczenia |
| `08_progression.yaml` | sugestia progresji po treningu z pełnym zakresem powtórzeń |

Uruchomienie:

1. Zainstaluj Maestro (Windows: przez WSL — `curl -fsSL "https://get.maestro.mobile.dev" | bash`; macOS/Linux tak samo).
2. Uruchom emulator Androida i zainstaluj na nim aplikację (APK z profilu `preview` albo development build — patrz „Build”).
3. W katalogu projektu: `maestro test maestro/`

Scenariusze używają `testID` (na Androidzie widoczne jako `resource-id`). `01` czyści dane aplikacji.

## Funkcje wymagające telefonu

Tego nie sprawdzą testy w Jest — po każdej większej zmianie przejrzyj to na urządzeniu.

### Timer przerwy na ekranie blokady (moduł `modules/workout-live`)

Podczas treningu aplikacja pokazuje powiadomienie z czasem treningu, a po ✓ serii — z odliczaniem przerwy
(liczy je system, więc działa przy zablokowanym ekranie i zamkniętej aplikacji). Przyciski „+15 s” i „Pomiń”
są w samym powiadomieniu, koniec przerwy to wibracja i powiadomienie.

- **Zgoda na powiadomienia:** aplikacja pyta przy pierwszym treningu; można ją zmienić w Ustawieniach → Timer na ekranie blokady.
- **Ekran blokady:** jeśli treść jest ukryta: Ustawienia telefonu → Powiadomienia → Ekran blokady → Pokaż całą treść.
- **Live Update (Android 16+):** powiadomienie może być „promowane” (chip z czasem na pasku statusu, rozwinięta karta na ekranie blokady). Jeśli system tego nie robi, w Ustawieniach aplikacji pojawia się wiersz „Live Update” z przyciskiem do ustawień systemowych.
- **Dokładny alarm:** koniec przerwy używa `USE_EXACT_ALARM`. Na Samsungu, Xiaomi i podobnych ustaw GymApp na **Bateria → Bez ograniczeń**, inaczej system może ubić aplikację i spóźnić alarm.

### Widżety na ekranie głównym

Dwa widżety (dodaj przez długie przytrzymanie ekranu głównego → Widżety → GymApp): **Dziś** (2×2) i **Tydzień** (4×2).

| Stan | Widżet pokazuje |
|---|---|
| trening w toku | nazwa planu, postęp serii, przycisk „Wróć” |
| plan na dziś | kolor i nazwa planu, przycisk „Rozpocznij” (otwiera trening z tego planu) |
| wykonano | „Plan ✓” i objętość |
| odpoczynek | „Odpoczynek” i następny trening |
| brak danych | „Otwórz GymApp” |

Widżet czyta tylko plik `widget-snapshot.json` (aplikacja zapisuje go po każdej zmianie i przy wyjściu w tło), więc po
nowym dniu sam pokaże właściwy wpis. Nie pokazuje odliczania przerwy — od tego jest powiadomienie.
Kliknięcia to deep linki: `gymapp://workout/active` i `gymapp://workout/start?planId=…`.

### Pozostałe

Mapa mięśni (ćwiczenie, analityka, podsumowanie, plan), superserie, rozgrzewka, kalkulator talerzy,
sugestie progresji, szablony programów i wykrywanie stagnacji — opisy w [PLAN-v2.md](PLAN-v2.md),
decyzje w [DECISIONS.md](DECISIONS.md).

## Struktura

```
src/
├─ app/            # ekrany (Expo Router) — tylko kompozycja, bez dostępu do bazy
├─ features/       # komponenty ekranów pogrupowane wg funkcji
├─ data/           # schemat, repozytoria (zapis), hooki live (odczyt), backup, seed
├─ domain/         # czysta logika (daty, jednostki, statystyki, rekordy, harmonogram…)
├─ stores/         # stan efemeryczny (zustand): picker, timer przerwy, fokus serii
├─ ui/             # motyw i UI kit
├─ i18n/pl.ts      # wszystkie teksty interfejsu
└─ test/           # baza testowa, fabryki danych, helpery
drizzle/           # migracje SQL (nie edytować wygenerowanych)
modules/           # lokalny moduł natywny (Kotlin): powiadomienie z timerem — `android/` jest generowane, nie edytuj go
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

Lokalnie (bez EAS, wymaga Android SDK i JDK 17+): `npx expo run:android --variant release` buduje i instaluje
wersję wydaniową na podłączonym telefonie.

## Instalacja i aktualizacja bez utraty danych

Dane (baza SQLite) leżą w pamięci aplikacji. Android zachowuje je przy aktualizacji, **jeśli nowy APK ma ten sam
`android.package` (`com.hubertstach.gymapp`) i jest podpisany tym samym kluczem** co zainstalowana wersja.
Inaczej system każe najpierw odinstalować aplikację — a to kasuje dane.

1. **Przed aktualizacją zrób kopię:** Profil → Ustawienia → Kopia zapasowa → eksport JSON, i zapisz plik poza telefonem.
   W GymApp 2.0 zmienił się schemat bazy, więc kopie z wersji 1.x nie wczytają się do 2.0 — po aktualizacji zrób nową.
2. **Klucz podpisu:** EAS przechowuje keystore sam (`npx eas-cli@latest credentials` pokazuje go i pozwala pobrać kopię).
   Przy buildzie lokalnym trzymaj keystore **poza repozytorium** (`*.jks` jest w `.gitignore`) i zrób jego kopię — bez niego
   nie zaktualizujesz aplikacji.
3. **Build:** `npx eas-cli@latest build --profile preview --platform android`, pobierz APK z linku EAS na telefon i otwórz go
   (zezwól na instalację z tego źródła). Android zainstaluje się „na wierzch” i zachowa dane.
4. **Po instalacji sprawdź:** ekran „Dziś” i historia są na miejscu, aplikacja prosi o zgodę na powiadomienia przy pierwszym
   treningu (timer na ekranie blokady), widżety dodaj od nowa, jeśli system je usunął.

Numer wersji: `expo.version` w `app.json` (widoczny w Ustawieniach); numer builda podbija EAS (`autoIncrement` w profilu
`production`).

Ikona i splash: placeholder (sztanga) w `assets/icon.svg`; PNG generuje `python scripts/make-icons.py assets/images`.
