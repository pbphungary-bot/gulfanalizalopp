# Architecture and data reference

How the app is put together, where each piece of data lives, and the rules each module follows. Product scope and status are in `MANIFEST.md`; working rules are in `CLAUDE.md`; setup is in `README.md`.

## 1. Layers

| Layer | Folder | Rule |
|---|---|---|
| Pure logic | `src/domain/` | No React, no database. Every function gives the same output for the same input, so it can be checked by script. |
| Storage | `src/db/` | SQLite through `expo-sqlite`. `index.ts` opens the database, runs migrations and holds the core tables. Other files own their tables and create them on first use (`ensureClubTables`, `ensureGymTables`, `ensureCourseTable`, `ensureRangeTables`). |
| Text | `src/i18n/` | `en.ts` (source) and `hu.ts` must have the same keys, enforced by types. `courses.ts` holds course-related text for both languages. Stored coach messages are language-neutral `Msg` objects (`{ k, p }`), translated when shown. |
| Screens | `src/screens/`, `src/components/` | Keep logic out of screens. `Screen`, `Field`, `Select`, `Chip` and the Done bar live in `components/ui.tsx`. |
| Navigation | `App.tsx`, `src/navigation.ts` | Four tabs (Home, Play, Training plan, My Game) plus stack screens; the Training tab (`screens/Training.tsx`) holds three views: This week (`Coach.tsx`), Range (`RangeList.tsx` and `ClubDistances.tsx`) and Gym (`Fitness.tsx`, kept mounted while hidden so rest timers survive a switch). `Coach` and `Fitness` render content only; `Training` owns the `Screen`: Round, RoundReview, Session, Drill, AddCourse, Profile, RangeSession. React Navigation, not Expo Router. |

## 2. Units and conventions

- **Distances are stored in metres**, including feet on the green. Convert only for display and input (`src/domain/units.ts`, `useI18n()` helpers `len`, `short`, `parseLen`, `parseShort`).
- **Speeds are stored in km/h** (range sessions). `speed()` in `useI18n()` shows km/h or mph. **Angles in degrees, spin in rpm.**
- **Signs on the range:** side distance and sidespin positive = right; club path positive = in-to-out; face angle positive = open. The file's sign is kept as it is. Left-handed players are not mirrored.
- **Missing is not zero.** Optional values are `NULL` in the database and `null` in code. Averages skip missing values; `sideN` and similar fields say how many values were behind a number.
- Decimal comma in Hungarian text (`fmtNum` in `i18n/core.ts`). Never put `yd`, `ft` or `m` into a translated string; use `{u}`, `{s}`, `{unit}`.

## 3. Stored data

Database `golf.db` on the device. Tables from `db/index.ts`: `kv`, `rounds`, `shots`, `hole_scores`, `drill_logs`. Created on first use by their own modules: `club_distances`, `monitor_shots`, `gym_sets`, `courses`, `range_sessions`, `range_shots`.

| Table | Columns that matter |
|---|---|
| `kv` | `key`, `value` (JSON). Keys: `profile`, `plan`, `setting:language`, `setting:units`, `setting:themeMode`, `setting:roundstate:<id>`, `setting:roundplan:<id>`, `migration:metres` |
| `rounds` | `course`, `played_at`, `holes`, `par_total`, `kind` |
| `shots` | `round_id`, `hole`, `par`, `shot_no`, `club`, `start_lie`, `start_dist`, `end_lie`, `end_dist`, `penalty`, optional `miss_dir` (left, right, short, long), `offline` (m), `shot_kind` (chip, pitch, flop, bumprun) |
| `hole_scores` | `round_id`, `hole`, `strokes` (what the player entered; the score of record) |
| `courses` | `id`, `data` (JSON). Built-in courses are rewritten on every start. |
| `range_sessions` | `date`, `goal`, `notes` |
| `range_shots` | `session_id`, `club`, `grp` (group label), `carry`, `total`, `side`, `club_speed`, `ball_speed`, `smash`, `path`, `face`, `backspin`, `sidespin`, `launch`, `excluded` (mishit set aside, reversible) |

**Profile** (`kv` key `profile`, type `Profile` in `domain/types.ts`): name, handicap, target handicap, practice and gym days, practice minutes, equipment toggles, and optional self-reported fields: `handedness`, `weaknesses` (categories), `faults`, `gymWishes`, `injuries`, `equipment` (bands, dumbbells, full gym), `gymLevel` (1 to 3). A missing optional field means "not told", never a default answer.

**Migrations.** Changing stored data needs a one-time, transactional migration with a `kv` flag (see `migrateToMetres`) or a check-then-ALTER (see `addShotDetailColumns`). Never delete or rewrite user data silently.

## Round screen behaviour (score entry)

- **Edit a shot:** tap a listed shot (`Round.tsx`); `updateShot` in `db/index.ts` changes club, finish lie and distance, penalty, miss side, offline and type, and moves the start of the next shot of the hole to the new finish. Shot numbers and order never change. The hole score is recomputed from the shots and penalties. A shot that is not the last cannot end in the hole.
- **Typed 0 = holed:** a finish distance of exactly 0 saves the shot as holed (last shot only). An empty field is not 0.
- **Scroll to top:** `Screen` offers `useScrollToTop()`; used after Undo last and after the ball is holed.
- **Scorecard marks:** `scoreKind(strokes, par)` (pure, `domain/scoreKind.ts`) and `ScoreMark` (`components/ScoreMark.tsx`). Eagle: gold double circle; birdie: red circle; par: plain; bogey: blue square; double bogey or worse: deep blue double square. Shape repeats the colour for colour-blind players. No par known: plain.
- **Round lifecycle:** state `open` or `done` in `kv` (`roundstate:<id>`). Complete round (every hole scored): `open` shows Finish round; `done` shows Edit round (review) and Save changes (round screen). Incomplete: Continue round. Rounds are never closed automatically.
- **Delete:** button in the round and in the review (confirm), and swipe left on a past round in Play (`SwipeDeleteRow`, `components/Swipe.tsx`, no gesture library).
- **Rounds in progress:** `SwipeCards` on Play, one card per open round with "n of N holes scored".
- **Club suggestion:** `suggestClub` (`domain/clubSuggest.ts`, table from `db/suggest.ts`). Median carry per club from range sessions with 5+ shots (mishits left out), else the latest saved club distance. The nearest carry within 12% of the distance (at least 8 m) is picked and shown with its source; ties go to the longer club. No suggestion on the green (putter is automatic), off a par 4/5 tee, with no table, or when nothing is close. Wind, elevation and lie are ignored: an estimate. Any tap on a club overrides it until the next shot.
- **Play flow:** New round (country, course, tee, type) is separate from adding a course; the course picker ends with "My course isn't listed: add it", which opens Add course.
- **Add course shortcuts:** `courseFromGrid` reads a CSV or Excel table (`hole,par,si`, one column per tee named by colour, optional `CR_MEN, SR_MEN, CR_WOMEN, SR_WOMEN` rows; Hungarian colour names and decimal comma accepted; lengths in metres or yards as chosen) and only fills the form. `parseRow` takes a whole row typed at once. The example file is shared from the screen (`courseTemplateCsv`). "Request a course" opens a `mailto:` link (`domain/contact.ts`) to info@playbyplay.hu.
- **Export:** `roundToCsv` (`domain/roundExport.ts`) writes one row per shot (a hole without shots: one row with the hole score), columns `course,date,hole,par,hole_strokes,shot_no,club,start_lie,start_dist_m,end_lie,end_dist_m,penalty,miss_dir,offline_m,shot_type`. Distances in metres whatever the display unit. Empty cell = not recorded. Comma separated, decimal point, UTF-8 with BOM; text cells starting with `= + - @` are prefixed with an apostrophe. Shared through `expo-sharing` from the review screen.

## 4. Backup

`domain/backup.ts` defines format version 1 and checks a file before anything is written (`checkBackup`: not JSON, not this app, newer version, broken rows or column names). `db/backup.ts` builds the file (`buildBackup`) and restores it (`restoreBackup`).

- Tables saved: `BACKUP_TABLES` (kv, rounds, shots, hole_scores, drill_logs, courses, club_distances, monitor_shots, gym_sets, range_sessions, range_shots). Built-in courses are not saved; they ship with the app.
- Restore **replaces** everything on the device, in one transaction: if anything fails, nothing changes. Columns the file has but this app does not are dropped; a table missing from an older file counts as empty.
- **When you add a table, add it to `BACKUP_TABLES`, call its `ensure…` function in `db/backup.ts`, and note it in this file.** Raise `BACKUP_VERSION` only if old files could no longer be read.
- The file is shared with `expo-sharing` and read with `expo-document-picker`.

## 5. Strokes gained

`domain/strokesGained.ts` looks up expected strokes in `domain/baselineData.ts`, generated by `tools/make_baseline.py` from `tools/baseline/shot_baseline.csv` (yards: tee from 100, fairway, rough and sand from 3 to 600) and `putt_baseline.csv` (feet, 1 to 90). Values between whole units are interpolated; beyond the table they are clamped.

- **Source (as told by the owner):** the Kaggle dataset "PGA Tour strokes gained baseline values" by evancallaghan, `https://www.kaggle.com/datasets/evancallaghan/pga-tour-strokes-gained-baseline-values`. The page could not be opened from the build environment, so the dataset's **licence and the origin of its numbers are not checked**. The numbers are tour-level.
- `SG_BASELINE` names the table (`owner-supplied-table`, version 2, `validated: false`). Screens show an unverified-baseline notice; do not remove it until the licence is confirmed.
- Lies without a table column (first cut, fringe, recovery, penalty) use fixed offsets on top of the fairway value.
- Against a tour-level baseline most amateurs score below zero everywhere. Trends compare the player's own rounds with each other, which is the meaningful use.
- Category rules (`categorize`): putting = starts on the green; short = starts on the fringe or within 30 yd off the green; tee = first shot of a par 4 or 5; everything else = approach.

## 6. Statistics modules

| File | What it computes |
|---|---|
| `greens.ts` | Putts per hole, one- and three-putts, first-putt distance, make rate by distance band, miss directions, short game by shot type, putter from off the green, tee fairways and misses (left, right, short, long), greens in regulation with the side of the regulation approach miss. Only holes and putts the player actually recorded count. |
| `weakness.ts` | Ranks tee, approach, short game and putting over the last 5, 10 or 20 rounds with shots; trend = newest half minus older half, shown only with at least 2 rounds in each half. |
| `tiger5.ts` | Tiger 5 with handicap targets (estimates; constants in `TIGER5_CONFIG`). |
| `stats.ts` | Averages, week start, practice minutes. |
| `progress.ts` | Before/after per drilled area: rounds before the first logged drill against rounds after, with at least 3 rounds on each side. Shows what happened, not what caused it. |

Drill library (2026-12-19): 140 drills, 20 per shot type (`SHOT_TYPES` in `types.ts`: driver, woods, irons, pitching, chipping, sand, putting; each `Drill` has `shot`). The first 17 are written by hand in `drills.ts` (`BASE_DRILLS`); the other 123 are generated from `tools/drills/*.py` by `tools/make_drills.py` into `src/domain/drillsMore.ts` and `src/i18n/drillsMore.ts`. Edit the Python sources and rerun, never the generated files. Drafts, not coach-reviewed; no setup pictures for the generated drills.

The Drill library screen (`screens/DrillLibrary.tsx`, stack route `DrillLibrary`, button under This week in `Training.tsx`) lists every drill by shot type.

Form pictures (pilot, Romanian deadlift only): `domain/formCues.ts` holds poses as segment angles and computes joints; `components/FormCheck.tsx` draws the side-view figure (plain Views) with red-wrong / green-right cues, shown inside `GymDetail`. Add an exercise by adding it to `FORM_CUES` and its `form.<id>.<cue>.name|wrong|right` text in en and hu.

Progress (2026-12-23): `domain/drillProgress.ts` computes trends (`trendOf`, window of 3 sessions, 5-point flat band, 5-attempt minimum), levels (`levelOf`: level up after two sessions at target; back to basics when heading down and under target), suggested targets (`DEFAULT_TARGET`) and the basics drill per shot type (`BASICS_DRILL`), and round trends per shot type (`roundTrend`). The area is the drill's `shot`, found from the drill id (no migration). Targets are in kv as `drilltarget:<id>` (`getDrillTargets`, `setDrillTarget` in `db/index.ts`). UI: `components/DrillProgress.tsx` (inside `DrillDetail`), `components/AreaProgress.tsx` (top of the Drill library), `components/TrendBadge.tsx`.

Past rounds and score stats: `domain/dateInput.ts` parses the typed round date; `domain/scoreStats.ts` has `scoreStats` (from hole scores alone), `strokesPerHole` and `netResult` (net and Stableford estimate, ranks holes by stroke index so 9-hole courses work; plus handicaps are not estimated). `RoundReview` shows them; the playing handicap comes from the profile index, the round's tee rating and `courseHandicap`.

Par mismatch on import: `ImportRounds` computes `parDiff` (holes where the page's par differs from the app's course). It does not block: the preview lists the holes and both par rows, the round is off by default, and when switched on it is saved without `saveRoundPlan` and with the page's par total, so it has no course link and no net. `RoundReview` finds a course by name only when hole count and par total also match.

Planned, not built: screenshot scanner for apps with no export (Golf GameBook has none). Route 1, on-phone text recognition (Apple Vision, ML Kit) needs a custom dev build and leaves Expo Go; it would produce rows and columns by screen position and feed the same `ParsedRound` preview. Route 2, a cloud reader, needs a server (no key in the app), per-scan cost and the owner's approval under the privacy rule. The preview check stays mandatory because text recognition misreads digits. Team formats (scramble): planned as a per-round format stored in kv, shown as a chip in the preview, left out of personal stats.

Animation lab: `tools/animation-lab/drill-video/render.js` (see its README) renders the Gate Drill top-down to an MP4 from plain drawing code (Playwright and ffmpeg, EN and HU, to scale). It is an experiment, not part of the app; drill diagrams in `drillDiagrams.ts` remain the in-app pictures.

MuscleWiki: `src/domain/muscleWikiSlugs.ts` holds only pages the owner confirmed; `docs/MUSCLEWIKI_TODO.md` lists the other exercises that still need an address.

Round files: `domain/roundImport.ts` turns a CSV or Excel grid (wide or long layout) into the same `ParsedRound` list the Golfigo reader produces, so `ImportRounds` previews and saves it the same way.  `screens/GolfigoWeb.tsx` (WebView, private mode, `isGolfigoUrl` allow-list) reads `document.body.innerText` on the player's tap and navigates to `ImportRounds` with `{ text }`, which parses it like pasted text. `domain/golfigoPaste.ts` reads pasted results-page text into rounds (`parseGolfigoPaste`, `sameCourseName`); `screens/ImportRounds.tsx` previews, checks (totals, pars, duplicates) and saves through `createRound`, `setHoleScore`, `setRoundState('done')` and, when a tee is chosen, `saveRoundPlan`. Imported rounds are kind `competition`. No network.

Drill setup pictures (redrawn 2026-12-17: zones, rings, cones, dimension lines, dotted arrows, label tags): `src/domain/drillDiagrams.ts` holds each drill's layout as data (0-100 coordinates, translation-key labels, distance labels read from the drill's own numbers via `drillNumbers`). `src/components/DrillDiagram.tsx` draws it with plain Views (no chart or SVG package) inside `DrillDetail`. Drills with no floor layout show nothing. No video exists; clips would need the owner's real files and approval for a second outward link.

My Game overview is a list of closed `Collapsible` rows (`src/components/Collapsible.tsx`). `PuttingSection.tsx` exports `TeeSection`, `ApproachSection`, `AroundGreenSection`, `PuttingSection`; `greenSectionsWithData` (domain/greens.ts) says which have recorded data. Empty means "Not enough data yet", never zero.

Round screen board (drawn by `components/Scoreboard.tsx`, including the scorecard block (Hole, Par and Score rows, nine holes per row, the score cell is the tap target, shapes by par difference), fixed old-school colours, under par red; closed rows use `TeeMark` from `components/Collapsible.tsx`, an image `assets/tee.png` generated by `tools/assets/make_tee.py`): `roundBoard` (`domain/roundBoard.ts`) gives today (to par, null when any par is unknown), thru, total and the recorded fairway, GIR and putt numbers (null when nothing recorded). `holeHistory` (`domain/holeHistory.ts`) summarises earlier rounds on the same course (matched by course name, `roundsOnCourse` in `db/index.ts`) for one hole; a pattern needs `HOLE_RULES.minRounds` (2) supporting rounds. `teeStyle` (`domain/teeColors.ts`) colours the Par/SI/length pill by tee and adds an outline when the colour would blend into the card.

Gym cards have a "See it on MuscleWiki" button (`GymDetail` in `components/Cards.tsx`, `muscleWikiUrl` in `domain/contact.ts`): a browser search limited to musclewiki.com for the English exercise name. Their own page addresses could not be checked (their site blocks automated reading), so a direct link needs an address pattern confirmed by the owner. Showing their clips inside the app (paid API plan, own server for the short-lived video links) is not built.



`domain/range.ts` (logic), `db/range.ts` (storage), screens `RangeList`, `RangeSession`, `RangeEntry`, `RangeImport` (My Game > Range).

- **Club numbers** (`clubNumbers` in `domain/clubNumbers.ts`, shown by `ClubsOverview.tsx`): one row per club, carry = median of range shots when there are 5 or more, else the latest saved distance, else the median of the few range shots (marked "few shots"); the latest saved distance is kept alongside. `parseDateInput` and `toDateInput` read and show the editable session date (year-month-day, year.month.day or day.month.year; stored as an ISO timestamp at local noon).
- **Trends across sessions** (`rangeTrends`, `rangeSessionsWithShots`, shown for the tapped club in `ClubsOverview.tsx`; no new table, nothing stored): `rangeTrends` groups every non-excluded shot by club and local calendar week (Monday start) and averages path, face, smash (file value, else ball/club speed) and carry. A week needs `TREND_RULES.minShots` (3) shots with that value to show it; under `thinBelow` (5) it is marked `*`. Clubs need two weeks. `change` is last week minus first week with a value. Shown in My Game > Range; it describes movement, not cause.
- **Import:** CSV or Excel through the existing readers in `importer.ts`. Columns are found by header name (`detectRangeMapping`); a club column and a carry column are required. Units are read from the header or units row when present (`detectRangeUnits`); otherwise the screen guesses from the unit setting and says so. Distance, sideways distance (feet, yards or metres) and speed (mph or km/h) are chosen separately because files mix them. Direction letters are understood: `IO`/`OI` (path), `O`/`C` (face), `L`/`R` (side), `D`/`F` (sidespin).
- **Skipped rows:** unknown club, putter, or no carry; the preview shows how many. Carries under 8 m or over 400 m are flagged as a likely wrong unit.
- **Report per club:** average and median carry, shortest and longest, long/short spread (standard deviation of carry), average miss side and left/right spread, total, smash (from the file or ball speed over club speed), club and ball speed, path, face, face-to-path, backspin, sidespin, launch. **Gaps** are the difference between median carries of neighbouring clubs.
- **Group comparison:** shots carry an optional group label. B minus A for carry, side, smash, club speed, path, face, backspin and launch, for one club or all; fewer than 5 shots in a group triggers a warning.
- **Mishits** are set aside by tapping a shot (reversible), never deleted unless the player long-presses and confirms.
- PDF and photo reports (image only) are not read.

## 8. Coach

`domain/coach.ts` (plan), `domain/signals.ts` (what the data says), `domain/drills.ts` (drills), `db/signals.ts` (loads the data).

1. **Diagnose:** strokes gained per category over the last rounds.
2. **Signals** (`findSignals`), each with a plain reason and a source (`rounds`, `range`, `self`):
   - tee miss side, at least 5 recorded misses and one side at 60% or more;
   - approach miss side, same rule, from the regulation approach;
   - three-putts, at least 6 holes and 15% or more of holes;
   - short putts, under 70% made inside 2 m with at least 8 putts;
   - range face-to-path of 3° or more, or path of -4° or less (out-to-in), averaged over at least 5 shots of a club;
   - faults the player named (strength 0.5).
   All thresholds are in `SIGNAL_RULES`. They are rules of thumb, not validated norms.
3. **Drills** are tagged with faults (`Fault`) and result patterns (`Pattern`). `rankDrills` puts drills that answer a signal first (within the day's category; a named fault may use any category) and keeps the weekly rotation for the rest. Each pick stores its reason in the session (`drillWhy`), shown on the card as "Why this drill".
4. **Allocation:** practice time follows where strokes are lost, eased where drill results are good (`mastery`). With no rounds yet, self-named weaknesses add a small weight and the plan says so; once rounds exist the data decides.
5. **Gym:** the weekly rotation of strength, power and mobility starts with the player's wishes (`WISH_GYM`) and the template linked to named faults (`FAULT_GYM`). The exercises of each workout come from `gymSession` in `domain/gym.ts`: the library (`domain/gymLibrary.ts`) is filtered by equipment (profile `equipment`; not told: the Gym switch, on = full gym), by sore areas (an exercise whose `avoid` areas the player marked is left out) and by `gymLevel`; then one exercise per movement slot is taken by score (wishes and named faults add points, the original 16 exercises a small bonus so history carries on), plus one for a named wish or fault, plus a mobility exercise when the player plans one gym day a week. The pick is deterministic. Injuries never lead to treatment advice; besides leaving exercises out they add a caution note.
6. **Honesty rules:** the coach is rules-based, not AI. A reason is shown only when the player's own data or words support it. No reason is invented.

**Drill card** (`components/Cards.tsx`): goal, what it works on, setup, steps, dose (`sets × reps`, minutes), success rule, why suggested, then the log button. **Gym card:** equipment and level, muscles worked, linked faults, setup, how, success, areas that take it out of the plan, and a reason from the player's own words (`gymWhy`: back care, sore back, named fault, gym wish; or the one-gym-day note). Holds and carries are logged in seconds. Fitness > Browse all exercises (`screens/GymLibrary.tsx`) lists the whole library with filters.

## 9. Profile and safety

- One profile form (`components/ProfileForm.tsx`) is used for first run and for editing (Home > Profile and backup).
- Injuries are used for a caution note only. Gym text is general guidance, not medical advice; never prescribe through pain; keep the safety line on gym screens.

## 10. Checks

```bash
npx tsc --noEmit          # type check (tools/ is excluded)
npx expo lint             # needs a network
npx expo export --platform android --output-dir <tmp>
bash tools/run_checks.sh  # logic checks, no network needed
```

`tools/run_checks.sh` compiles `tools/checks/logic.test.ts` with the project's TypeScript and runs it with node. It covers: backup validation; greens in regulation and tee misses; weakness ranking and trend rule; range import (units, direction letters, missing values, exclusions, comparison); range trends by week (week start, mishits left out, missing is not zero, minimum shots, change); club numbers and session dates; score kinds for scorecard colours; club suggestion; course import, typed rows and request link; round CSV export (quoting, empty cells, formula guard); signals, drill ranking and reasons; before/after per drill; text for every drill and gym card in both languages; gym library tags and the planner's filtering (equipment, injury, level, wishes, one-day rule, original lists kept); the strokes-gained tables (a hole's gains add up to expected minus score). **Not covered:** screens, SQL against a real database, the metres migration, course totals (`tools/golfigo_extract.py` checks those when a course is added).

## 11. Adding things

- **A course:** `CLAUDE.md` section 6 and `tools/golfigo_extract.py`.
- **A drill (generated library):** add it to the matching `tools/drills/<shot>.py` and run `python3 -I tools/make_drills.py`; each shot type must keep exactly 20 (a check fails otherwise).
- **A drill:** add it to `DRILLS` with tags, dose and `steps`; add `name`, `goal`, `step.N`, `rule`, `setup` in `en.ts` and `hu.ts`; run the checks (they fail if any text is missing).
- **A gym exercise:** add a row to `GYM_LIBRARY` in `gymLibrary.ts` (workout type, pattern, equipment, load kind, level, dose like `3x8-10e`, muscles, goals, faults, areas to avoid, kg step); add its card (name, setup, how, success) to both `EN` and `HU` in `src/i18n/gym.ts`. Never rename or remove an id that may have logged sets. Run the checks.
- **A signal:** add the rule to `findSignals` with its reason key `sig.*` in both languages, and a check.
- **A table:** see section 4 (backup).
- **New baseline numbers:** replace the CSV files, run `python3 -I tools/make_baseline.py`, update `SG_BASELINE` and the source line in section 5.
