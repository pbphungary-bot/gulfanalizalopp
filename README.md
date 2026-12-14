# Golf Coach

A mobile and tablet golf app built around one loop: **play, analyze, plan, practice, measure, adapt**.
Built with Expo / React Native (TypeScript). iOS, iPad and Android only; there is no desktop or web target.
The working name is not final.

New to the project? Read `CLAUDE.md` (rules for working here), `MANIFEST.md` (what is built, what is not, what is verified, and what comes next) and `docs/ARCHITECTURE.md` (how every part works, with the data model).

## Run it

```bash
npm install
npx expo start --clear
```

Scan the QR code with the Expo Go app on a phone or tablet. On Windows PowerShell, use `npx.cmd` if `npx` is blocked.

The `assets/` folder holds Expo's default placeholder icon and splash images. Replace them with your own artwork when you have it, keeping the same file names.

### Getting updates quickly (Windows)

Keep `npx expo start` running. In a second PowerShell window:

```bash
cd $HOME\Documents\GitHub\gulfanalizalopp
git pull
```

The phone refreshes by itself in a few seconds (shake the phone and tap Reload if it does not). Run `npm install` again, and restart with `--clear`, only when `package.json` changed (it did once for `expo-sharing`, the backup file sharing). To follow the working branch before it is merged: `git checkout claude/dreamy-allen-elqlqt`. Do not edit files in this folder, or `git pull` may complain. Rounds and settings are stored inside Expo Go on the phone, so a new folder does not touch them.

## What it does today

- **Languages and units:** English and Hungarian; metres by default, switchable to yards (feet on the green; mph or km/h for speeds). Buttons for language, units and light/dark are on Home.
- **Profile and backup** (Home > Profile and backup): one profile with handicap, handedness, the areas you want to work on, known faults, gym wishes, injuries and equipment. The coach and gym screens read it. A live list shows which part of your game costs most. Save a backup file (share it to Files or email) and restore it on any device; restore replaces what is on the device and either completes or changes nothing.
- **Courses:** nine Hungarian courses built in (Balaton, Birdland, Botaniq Máriavölgyi, Budapest Highland, Forest Hills, Hencse National, Magyar Golf Club, Old Lake, Zala Springs) with tees, men's and women's ratings and hole data. You can add your own. 9-hole courses are supported.
- **Play:** pick a country, then a course from a searchable drop-down, then a tee and Men or Women. The estimated course handicap is shown. Add a course is separate from starting a round (the course list ends with "My course isn't listed"); a course can be added by CSV or Excel import, by typing whole rows, or requested by email. A round stays open until you press Finish round; Play shows swipeable cards for rounds in progress and past rounds can be deleted by swiping. Saved shots can be edited by tapping them, the next club is suggested from your own range data, and a round can be exported as CSV.
- **Round screen:** score first. Enter the strokes for each hole with a big plus and minus; a strip of all holes jumps to any hole; a leaderboard-style board shows today (to par), thru and total, plus fairways, greens and putts per hole when you recorded them. The Par / SI / length line is coloured by your tee. A closed row shows your history on that hole from earlier rounds on the same course (patterns only when two or more rounds support them). Save shot returns you to the club row. Shot-by-shot entry (club, lie, distance, penalties, miss side, short-game type) is optional per hole and keeps the hole score in step.
- **Round review:** total score, strokes gained by category, approach by distance, biggest opportunity.
- **My Game:**
  - *Overview:* seven closed, tap-to-open rows: strokes gained, Tiger 5 (estimates against handicap targets), off the tee, approach, around the green, putting, and drill success. Each shows a one-line summary from your recorded data ("Not enough data yet" otherwise).
  - *Trends:* ranking of tee, approach, short game and putting over your last 5, 10 or 20 rounds, with a trend arrow.
  - *Range:* record range sessions (date, goal, notes). Type shots in or import a CSV/Excel launch-monitor export; per-club report (average and median carry, long/short and left/right spread, smash, speed, path, face, spin, launch), gaps between clubs, comparison of two groups of shots (for example 7 irons after hip mobility against normal ones). Yards or metres, feet, mph or km/h are chosen on import.
  - *Club distances:* typed in or imported.
- **Training plan (Edzésterv):** one tab with This week, Range (sessions and club distances) and Gym. This week: a weekly plan built from where you lose strokes. It reads your own numbers, finds patterns (for example "73% of your recorded tee-shot misses go right"), picks drills tagged for them and shows why. Drill cards give goal, what it works on, setup, steps, dose and success measure, then you log the result. 14 of 17 drill cards show a top-view setup picture drawn in the app. "Did the drills help?" (before and after, never a claim of cause) is a closed row at the bottom. Rules-based, not AI.
- **Gym (inside Training plan):** gym log with a rest timer and suggested next weights; gym cards link exercises to golf faults with setup, how, success and a reason taken only from what you told the app. General guidance, not medical advice.
- **Offline first:** all data is stored on the device (SQLite). No account, connection or analytics.

## Layout

```
App.tsx            navigation: four tabs (Home, Play, Training plan, My Game) plus stack screens
src/domain/        pure logic, no UI: units, strokes gained and its baseline tables, coach, signals, drills, gym, courses, importer, range, weakness, progress, backup, greens, stats, tiger5
src/db/            SQLite storage (index.ts: profile, rounds, shots, hole scores; clubs, courses, gym, range, backup, signals in their own files)
src/i18n/          English (en.ts, courses.ts) and Hungarian (hu.ts, courses.ts) text
src/screens/       one file per screen
src/components/    shared UI (ui.tsx: Screen, Card, Button, Chip, Field, Select, Done bar), language and units buttons
tools/             golfigo_extract.py (saved federation pages to course code), make_baseline.py (baseline CSVs to code), checks/ and run_checks.sh (logic checks)
docs/              ARCHITECTURE.md: modules, data model, units, backup format, coach rules, how to add things
                   TESTING.md: automated checks, phone test steps, how to report findings
```

### Stored data (SQLite, `golf.db` on the device)

| Table | Holds |
|---|---|
| `kv` | profile, weekly plan, settings (`language`, `units`, `themeMode`), per-round state (`roundstate:<id>` open or done) and course choice (`roundplan:<id>`), one-time migration flags |
| `rounds`, `shots` | rounds and shot-by-shot data (including optional `miss_dir` and `offline`); distances in **metres** |
| `hole_scores` | the strokes entered for each hole of a round |
| `courses` | built-in courses (refreshed on every start) and courses you add |
| `club_distances`, `monitor_shots` | club distances and imported launch-monitor shots |
| `drill_logs`, `gym_sets` | drill results and gym sets |
| `range_sessions`, `range_shots` | range sessions and their shots (metres, km/h, degrees) |

## Checks before a change is done

```bash
npx tsc --noEmit
npx expo lint
npx expo export --platform android --output-dir /tmp/check
bash tools/run_checks.sh
```

`tools/run_checks.sh` runs the logic checks (backup validation, greens in regulation, weakness ranking, range import and statistics, range trends by week, coach signals and drill ranking, before/after per drill, drill and gym text in both languages, strokes-gained tables). They need no network. Screens, SQL against a real database and the metres migration are not covered; the owner's phone runs are the test for those. `npx expo lint` needs a network.

## Known limitations

- **Strokes gained uses an unverified baseline.** The tables in `src/domain/baselineData.ts` (generated from `tools/baseline/*.csv` by `tools/make_baseline.py`) come from the Kaggle dataset "PGA Tour strokes gained baseline values" by evancallaghan, as the owner reported. The page could not be opened from the build environment, so its licence and the origin of its numbers are unchecked. The values are tour-level, so amateurs score below zero everywhere. Confirm the licence or replace the tables before presenting benchmarks. The app labels this.
- Hungarian text is a draft and needs a native review.
- Handicap figures and Tiger 5 targets are estimates; the official index comes from the federation.
- Nothing has been verified on a phone yet except what the owner reported (see `MANIFEST.md`).
- Not built yet: PDF or photo import of launch-monitor reports, swing video, GPS shot capture, pin position and up-and-down counts, a validated strokes-gained baseline, cloud sync, automated tests of screens and SQL.
- Gym content is general guidance, not medical advice. The new drill and gym text was written by the assistant and has not been reviewed by a qualified coach.

The old plain-JavaScript web version of this project was removed from the main branch; it remains in the git history.
