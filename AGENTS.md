# AGENTS.md — GymApp

Pełna specyfikacja: PLAN.md. Realizuj zadania po kolei wg PROGRESS.md.

## Komendy

- Start: `npm start` = `expo start --dev-client` (od v2 tylko development build, Android; po zmianie babel/metro: `npm start -- -c`)
- Sprawdzenie: `npm run typecheck && npm run lint && npm test`
- Migracja po zmianie schematu: `npm run db:generate`
- Zależności natywne: `npx expo install <pkg>`, potem `npx expo-doctor` (gdy `expo install` zawodzi na Windows — patrz DECISIONS.md)

## Reguły

- Ekrany (src/app) nie importują drizzle/db — tylko hooki z src/data/hooks i repozytoria.
- Logika w src/domain = czyste funkcje z testami; czas przekazywany parametrem.
- Wewnętrznie kg/cm/s/m; daty kalendarzowe `YYYY-MM-DD` lokalnie (toDateKey); ID = UUID.
- Nigdy nie edytuj wygenerowanych migracji. Nie zmieniaj historii przy edycji planów.
- Teksty UI tylko w src/i18n/pl.ts. Liczby z inputów przez parseDecimal.
- Jedno zadanie = jeden commit `feat(Tx.y): ...` + aktualizacja PROGRESS.md.
- Niejasność → najprostsze rozwiązanie + wpis w DECISIONS.md.

---

This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## v2
- Plan: PLAN-v2.md (zadania V0.1–V5.2). Tylko Android, development build: `npx expo start --dev-client`.
- Nie edytuj android/ — kod natywny w modules/workout-live, manifest przez config pluginy; po zmianach `npx expo prebuild --platform android --clean`.
- Kolory wyłącznie z src/ui/theme.ts (test kontrastu musi przechodzić). Kolor planu = klucz palety, nie hex.
- Moduły natywne mockowane w Jest; logika natywnych funkcji wydzielona do src/domain (liveContent, widgetSnapshot).
- Mapa mięśni tylko przez src/ui/MuscleMap (nie importuj react-native-body-highlighter w ekranach).
- Zadania natywne kończą się listą „Test ręczny” dla człowieka.
