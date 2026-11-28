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
