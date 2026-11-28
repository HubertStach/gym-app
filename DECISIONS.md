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
