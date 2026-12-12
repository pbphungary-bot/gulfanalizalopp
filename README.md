# Golf Coach

A mobile and tablet golf app built around one loop: **play, analyze, plan, practice, measure, adapt**.
Built with Expo / React Native (TypeScript). iOS, iPad and Android only; there is no desktop or web target.
The working name is not final.

New to the project? Read `CLAUDE.md` (rules for working here) and `MANIFEST.md` (what is built, what is not, and what comes next).

## Run it

```bash
npm install
npx expo start --clear
```

Scan the QR code with the Expo Go app on a phone or tablet. On Windows PowerShell, use `npx.cmd` if `npx` is blocked.

The `assets/` folder holds Expo's default placeholder icon and splash images. Replace them with your own artwork when you have it, keeping the same file names.

## What it does today

- **Languages and units:** English and Hungarian; metres by default, switchable to yards (feet on the green).
- **Courses:** nine Hungarian courses built in (Balaton, Birdland, Botaniq Máriavölgyi, Budapest Highland, Forest Hills, Hencse National, Magyar Golf Club, Old Lake, Zala Springs) with tees, ratings and hole data, plus a form to add your own. Pick a course, tee and rating when starting a round and hole data fills in. 9-hole courses are supported.
- **Play:** fast shot-by-shot tracking with a separate Next hole step, then a round review with strokes gained by category and approach by distance.
- **Coach:** a weekly plan built from where you lose strokes, with drills and gym sessions. The logic is rule-based and transparent (`src/domain/coach.ts`).
- **Fitness:** gym log with a rest timer and suggested next weights.
- **My Game:** strokes gained overview, club distances typed in or imported from CSV or Excel launch-monitor files.
- **Offline first:** all data is stored on the device (SQLite). No account or connection needed.

## Layout

```
src/domain/   pure logic, no UI: units, strokes gained, coach, drills, gym, courses, importer
src/db/       SQLite storage
src/i18n/     English and Hungarian text
src/screens/  one file per screen
```

## Known limitations

- **Strokes gained uses a placeholder baseline.** The expected-strokes table in `src/domain/strokesGained.ts` is a rough approximation. Replace it with licensed or validated data before presenting benchmarks. The app labels this.
- Hungarian text is a draft and needs a native review.
- Handicap figures are estimates; the official index comes from the federation.
- Not built yet: PDF or photo import, swing video, GPS shot capture, backup and export, cloud sync, automated tests.
- Gym content is general guidance, not medical advice.

The old plain-JavaScript web version of this project was removed from the main branch; it remains in the git history.
