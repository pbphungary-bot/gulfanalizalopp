# Golf Coach

A mobile and tablet golf app built around one loop: **play, analyze, plan, practice, measure, adapt**.
Built with Expo / React Native (TypeScript). iOS, iPad and Android only; there is no desktop or web target.
The working name is not final.

New to the project? Read `CLAUDE.md` (rules for working here) and `MANIFEST.md` (what is built, what is not, what is verified, and what comes next).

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

The phone refreshes by itself in a few seconds (shake the phone and tap Reload if it does not). Run `npm install` again, and restart with `--clear`, only when `package.json` changed. To follow the working branch before it is merged: `git checkout claude/dreamy-allen-elqlqt`. Do not edit files in this folder, or `git pull` may complain. Rounds and settings are stored inside Expo Go on the phone, so a new folder does not touch them.

## What it does today

- **Languages and units:** English and Hungarian; metres by default, switchable to yards (feet on the green). Buttons for language, units and light/dark are on Home.
- **Courses:** nine Hungarian courses built in (Balaton, Birdland, Botaniq Máriavölgyi, Budapest Highland, Forest Hills, Hencse National, Magyar Golf Club, Old Lake, Zala Springs) with tees, men's and women's ratings and hole data. You can add your own with a form. 9-hole courses are supported.
- **Play:** pick a country, then a course from a searchable drop-down, then a tee and Men or Women. The estimated course handicap is shown. A round stays open until you press Finish round; Play shows a Continue card and marks unfinished rounds in the list.
- **Round screen:** score first. Enter the strokes for each hole with a big plus and minus; a strip of all holes shows each score and lets you jump to any hole; a running total shows strokes and the result against par. Shot-by-shot entry (club, where it finished, distance, penalties) is an optional panel on each hole and keeps the hole score in step with the shots. Strokes gained only uses holes where you added shots.
- **Round review:** total score, strokes gained by category, approach by distance, biggest opportunity. A Continue button reopens the round.
- **Coach:** a weekly plan built from where you lose strokes, with drills and gym sessions. The logic is rule-based and transparent (`src/domain/coach.ts`).
- **Fitness:** gym log with a rest timer and suggested next weights.
- **My Game:** strokes gained overview, Tiger 5 with handicap targets (estimates), putting and tee-shot numbers (lies: fairway, first cut, rough, fringe, sand, recovery, green; putts per hole, one- and three-putts, first-putt distance, holed putts by distance, which way putts and tee shots miss, short game by type (chip, pitch, flop, bump and run) and putter from off the green counted apart, fairways hit), club distances typed in or imported from CSV or Excel launch-monitor files.
- **Profile and backup:** one profile (handicap, handedness, weaknesses, faults, gym wishes, injuries) read by the coach and gym screens; backup to a JSON file and restore (Home > Profile and backup).
- **My Game trends:** weakness ranking over the last 5, 10 or 20 rounds; greens in regulation with miss side.
- **Range sessions:** record a session, type shots in or import a CSV/Excel export; per-club report, gaps, two-group comparison, yards or metres.
- **Coach:** drills are tagged by fault and result pattern; the plan picks them from your own numbers and says why; My Game shows before/after for areas you drilled.
- **Offline first:** all data is stored on the device (SQLite). No account or connection is needed.

## Layout

```
App.tsx            navigation: five tabs (Home, Coach, Play, Fitness, My Game) plus stack screens
src/domain/        pure logic, no UI: units, strokes gained, coach, drills, gym, courses, importer, stats, tiger5
src/db/            SQLite storage (index.ts: profile, rounds, shots, hole scores; clubs, courses, gym in their own files)
src/i18n/          English (en.ts, courses.ts) and Hungarian (hu.ts, courses.ts) text
src/screens/       one file per screen
src/components/    shared UI (ui.tsx: Screen, Card, Button, Chip, Field, Select, Done bar), language and units buttons
tools/             golfigo_extract.py: turns two saved federation course pages into course code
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
npx expo export --platform ios --output-dir /tmp/check
```

The logic checks (text parity, course totals, units, importer) are described in `MANIFEST.md`; they are not yet automated tests in the repository.

## Known limitations

- **Strokes gained uses an unverified baseline.** The tables in `src/domain/baselineData.ts` (generated from `tools/baseline/*.csv` by `tools/make_baseline.py`) were supplied by the owner and look tour-level, but their source and licence are not confirmed. Confirm or replace them before presenting benchmarks. The app labels this.
- Hungarian text is a draft and needs a native review.
- Handicap figures and Tiger 5 targets are estimates; the official index comes from the federation.
- Nothing has been verified on a phone yet except what the owner reported (see `MANIFEST.md`).
- Not built yet: PDF or photo import of launch-monitor reports, swing video, GPS shot capture, pin position and up-and-down counts, a validated strokes-gained baseline, cloud sync, automated tests.
- Gym content is general guidance, not medical advice.

The old plain-JavaScript web version of this project was removed from the main branch; it remains in the git history.
