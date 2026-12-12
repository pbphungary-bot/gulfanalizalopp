# MANIFEST.md — Product scope and status

> What the app must do, and what is actually done. Rules for working are in `CLAUDE.md`. Statuses follow the evidence policy below; update them only with evidence.

## 0. Document control

- **Product:** golf performance app, working name "Golf Coach" (final name open, "GolfAxis" preferred, not cleared)
- **Tagline:** YOUR GAME. DECODED.
- **Platforms:** iOS, iPad, Android. No desktop or web target.
- **Markets and languages:** Hungary (main), Slovakia, Austria. Hungarian and English. Metric default.
- **Owner:** the user. Last audit: 2026-12-18, from the repository on branch `claude/dreamy-allen-elqlqt`.
- **Status legend:** `NOT_STARTED` · `IN_PROGRESS` · `BLOCKED` · `IMPLEMENTED_UNVERIFIED` · `VERIFIED`
- **Evidence policy:** `IMPLEMENTED_UNVERIFIED` means the code exists and passes type checking, bundling and any listed logic checks. `VERIFIED` needs an automated test in the repository, or a manual run on a real device written down with its date. Nothing is `VERIFIED` today.

## 1. Vision

One home for a golfer's whole development. It should say not only what happened, but **what to work on next, why, how to train it, and whether it worked**.

Principles: one golfer profile, not separate silos · measured data over decoration · advice built only from the player's own data · open about estimates and placeholders · data stays on the device and is easy to export · every distance is right in the unit the player chose.

## 2. Users

Primary: an ambitious amateur who plays, uses a launch monitor or range, and wants a plan. Later: coaches reviewing consenting players. No multi-player or coach accounts in the first release.

## 3. Navigation

Five tabs: **Home** (today, progress, next action) · **Coach** (weekly plan and why) · **Play** (courses, rounds, shot entry) · **Fitness** (gym log) · **My Game** (strokes gained, club distances, imports). Settings today: language, units and theme buttons on Home. New features go inside these tabs first.

## 4. Module ledger

| # | Module | Status | Evidence | Gaps / next |
|---|---|---|---|---|
| 1 | Profile and onboarding | IMPLEMENTED_UNVERIFIED | One shared `ProfileForm` (first run and Home > Profile and backup): handicap, handedness, self-named weaknesses, known faults, gym wishes and days, injuries (caution note only), equipment. Coach reads weaknesses (only until rounds exist), faults and wishes (gym order) and injuries; live weakness ranking from rounds | Needs a phone run; gender not stored; faults do not tag drills yet (task 4) |
| 2 | Language (en/hu) | IMPLEMENTED_UNVERIFIED | `src/i18n`; parity enforced by types; script check passed | **Hungarian is a draft; needs a native golfer's review** |
| 3 | Units (metres/yards, ft on green) | IMPLEMENTED_UNVERIFIED | `units.ts`; migration tested on a real SQLite file with sample rows; unit script checks | Weight unit (kg/lb) not switchable yet |
| 4 | Theme (dark, light) | IMPLEMENTED_UNVERIFIED | `theme.tsx`; the earlier untappable-button bug was fixed in code | Re-confirm on a phone |
| 5 | Round: score first, shots optional | IMPLEMENTED_UNVERIFIED | `Round.tsx`: enter the strokes per hole with a big plus/minus, a strip of all holes with their scores to jump between holes, running total against par; shot-by-shot entry is an optional panel per hole and keeps the hole score in step. `hole_scores` table; review, Play list and Home average use entered scores. Rounds stay open until Finish round, with Continue on Play | Needs a full round on a phone. Only the last shot of a hole can be undone; no editing of a single shot; manual-par rounds keep par only on screen; no GPS |
| 6 | Strokes gained | IMPLEMENTED_UNVERIFIED, **baseline source and licence unconfirmed** | `strokesGained.ts` (baseline now named `SG_BASELINE`, version 2, validated: false; tables from the owner's CSV files, `baselineData.ts`); My Game > Trends ranks the four categories over the last 5, 10 or 20 rounds with a trend arrow (`weakness.ts`, scripted check) | **The owner supplied expected-strokes tables (fairway, rough, sand 3-600 yd, tee 100-600 yd, green 1-90 ft) but not their source or licence; they look tour-level, so amateurs score below zero. Ask the owner for the source, and keep the notice until it is confirmed.** First cut, fringe, recovery and penalty have no column and use fixed offsets. Replace baseline with licensed or validated data before real benchmarks |
| 7 | Coach (rules based plan) | IMPLEMENTED_UNVERIFIED | `coach.ts`; diagnose, allocate, weekly plan, rationale. `signals.ts`: patterns read from the player's own rounds (tee and approach miss side, three-putts, short putts) and range sessions (face-to-path, path) plus named faults; drills are tagged and ranked by what they answer, each pick shows its reason; Coach screen lists the signals; `progress.ts` compares rounds before and after the first logged drill per area (needs 3 rounds each side). Scripted checks | Not AI. Thresholds in `SIGNAL_RULES` are rules of thumb, not validated norms. Before/after is not proof of cause. Early extension, fat and thin cannot be seen in the data (no video), so they come only from the player naming them. No plan history or undo |
| 8 | Drills | IMPLEMENTED_UNVERIFIED | `drills.ts`, 16 drills with fault and pattern tags, unit-aware; text in both languages checked by script | Six new drills (face alignment, hips-to-wall, slow tempo, strike spot, low-point line, headcover path, stable base) are standard coaching drills written by the assistant; **need review by a qualified coach**; Hungarian is a draft |
| 9 | Fitness / gym | IMPLEMENTED_UNVERIFIED | `Fitness.tsx`, `gym.ts`, `progression.ts` (double progression) | Exercise library is small; kg only; no muscle-group guidance yet |
| 10 | Club distances (manual) | IMPLEMENTED_UNVERIFIED | `ClubDistances.tsx`, `db/clubs.ts` | None known |
| 11 | Launch-monitor import (CSV, XLSX) | IMPLEMENTED_UNVERIFIED | `importer.ts`; scripted checks on four synthetic files and the owner's FlightScope workbook (mixed yards and metres) | Real file is not in the repo as a fixture; no automated tests; no dispersion or direction fields yet. **PDF and photo import is not built** (owner wants every format accepted; footnote warns that PDF/photo reading may contain mistakes; CSV/Excel is the safe path). Full Swing PDF reports seen: image only, colour-grouped clubs, path/face/sidespin with direction letters |
| 11b | Range sessions | IMPLEMENTED_UNVERIFIED | My Game > Range: a session is a record (date, goal, notes). Shots by manual entry (club and group stay selected) or CSV/Excel import with detected columns, direction letters (IO/OI, O/C, L/R, D/F), and separate yard/metre, feet/yard/metre and mph/km/h choices. `domain/range.ts`: per club average and median carry, long/short and left/right spread, smash, speed, path, face, face-to-path, spin, launch, gaps between clubs, two-group comparison (B minus A, small-sample warning), mishits set aside and reversible. Scripted check on a Full Swing style CSV (units row, mixed units, letters, missing values, putter and bad rows skipped) | PDF and photo reports not readable (image only): CSV or typing. Sign convention is the file's; left-handers not mirrored. Not run on a phone; no cross-session trend yet; no drills linked to range numbers yet |
| 12 | Courses, tees and the Play flow | IMPLEMENTED_UNVERIFIED | `courses.ts` model and validation (9- and 18-hole rules); nine built-in courses; add and edit form with country; Play: Country and Course drop-downs with search (`Select`), tee and Men/Women, estimated course handicap; rounds keep an open/done state with a Continue card; hole data fills in during the round | Needs a phone run; no import of course files (CSV/Excel); countries other than HU have no built-in courses yet |
| 13 | Hungarian course data (MGSZ) | IMPLEMENTED_UNVERIFIED | Nine courses built in (Balaton, Birdland, Botaniq Máriavölgyi, Budapest Highland 9 holes, Forest Hills, Hencse, Magyar Golf Club, Old Lake, Zala Springs), each checked against its printed tee totals. The federation gave permission and asked for **no credit**, so no source line is shown | Federation has no data file and the Golfigo site blocks automated reading, so courses come from saved pages. Keep the federation's reply. More courses one at a time; a CSV or Excel course importer is still planned |
| 14 | Round on a rated course: handicap | IMPLEMENTED_UNVERIFIED | `courseHandicap` shown as an estimate | No handicap index tracking, no score differentials, no stableford |
| 14b | Tiger 5 with handicap targets | IMPLEMENTED_UNVERIFIED, **estimates** | `tiger5.ts` (all constants in `TIGER5_CONFIG`), shown in My Game under "What's costing you strokes"; scripted logic check on synthetic holes (3-putt, par-5 bogey, double, wedge bogey, easy up-and-down, unfinished holes, 18-hole scaling); tsc and Android export pass | "Easy" cannot exclude short-sided chips (not recorded); single profile only; typical numbers are a draft from published data, to be refitted on the owner's rounds; needs a device run |
| 15 | Putting and green dataset | IMPLEMENTED_UNVERIFIED | Shot details record where each shot missed (left, right, short, long, optional). `greens.ts` + My Game "Putting and tee shots": putts per hole, one-putt share, three-putt holes, average first putt, holed putts by distance band (feet or metres), miss directions, short game by type (chip, pitch, flop, bump and run: shots, on the green %, holed, average finish) plus unmarked short shots, putter from off the green counted apart; logic check with a hand-calculated round; additive `miss_dir` / `offline` columns tested on a database with saved shots | Needs real rounds on a phone. Greens in regulation with the side of the regulation approach miss added (`summarizeGir`, scripted check). Pin position not recorded; no up-and-down count yet; works without GPS only (GPS not built) |
| 16 | Tee-shot miss data | IMPLEMENTED_UNVERIFIED | First shot of par 4 and 5: fairway hit or not, miss left or right, optional distance off the fairway (`offline`, metres); shown in My Game under tee shots | Needs real rounds; no dispersion chart; approach misses are stored (left/right/short/long) but not summarised yet |
| 17 | GPS shot capture | NOT_STARTED | — | Needs a plan for permissions, battery, and a map or distance data source with licensing |
| 18 | Swing video | NOT_STARTED | — | Storage, playback, frame step, annotations; no automated swing claims without a validated method |
| 19 | Exercise library (MuscleWiki style) | NOT_STARTED | Requested | Own curated library: goal → quality → muscle group → exercise. Do not copy another site's content |
| 20 | Backup, export, restore | IMPLEMENTED_UNVERIFIED | `domain/backup.ts` (format v1, validation), `db/backup.ts` (export, transactional replace-restore); Profile screen shares a JSON file via expo-sharing and restores with a confirm; validation checked by script (bad JSON, wrong app, newer version, bad column names, bad values) | **New dependency expo-sharing: owner must run `npm install`.** Restore not run against a real device database; built-in courses are not exported; replaces, does not merge |
| 21 | Accounts, sync, cloud | NOT_STARTED | — | Only if a real need appears; requires owner approval |
| 22 | Real AI coaching | NOT_STARTED | — | Only on validated structured data, with consent for any outside processing |
| 23 | Automated tests and CI | NOT_STARTED | The check scripts (text parity, course totals, units, importer, score totals) live outside the repository. `tools/golfigo_extract.py` is in the repository and checks every course it reads | Move the check scripts into the repository and run them in CI |
| 24 | Privacy, GDPR, store release | NOT_STARTED | — | Policy, consent, deletion, export; trademark and store checks for the final name |

## 5. Data rules

- Distances in metres; speeds and other units get an explicit unit field when added.
- Original imports are kept; derived averages are computed apart. Mishit filtering shows what it removed.
- Every measurement should carry its source (typed, monitor file, GPS) and date.
- Missing is not zero.
- Strokes gained uses a baseline that is named and versioned. Until then it is labelled a placeholder.
- Ratings, stroke index and hole lengths of a course come from the club or federation; keep the source and date with the data.

## 6. Acceptance criteria for the next work

**Putting and green dataset (module 15).** Record per putt: start distance, result (holed, short, long, left, right), and miss size. Record chips and putts from off the green separately. Works with and without GPS. Shows averages by distance band and a first-putt distance trend. All distances in the chosen unit, stored in metres.

**Course import (module 13).** A CSV or Excel file maps to course, tee, rating, hole par, stroke index and lengths. Preview shows what will be saved and what failed `validateCourse`. Duplicate courses are detected. Source and permission text are saved with the data.

**Backup (module 20).** One file holds everything (profile, rounds, shots, clubs, courses, plans, logs). Import restores it on a fresh install without loss. Version number in the file; older versions are read.

**Tests (module 23).** Units, importer, strokes gained, course validation and the metres migration have tests that run in one command and in CI.

## 7. Open decisions

1. Final name, trademark, domain, store listing.
2. ~~MGSZ permission and credit~~ Settled: permission given, no credit wanted (kept in the owner's email).
3. Strokes-gained baseline source and licence.
4. Hungarian review: who reads and corrects the text.
5. Course and GPS data source for countries beyond Hungary.
6. Whether to add accounts and cloud sync, and which provider.
7. Business model: personal tool, subscription, or coach edition.
8. Privacy basis and retention for video, location and health-related inputs.

## 8. Decisions already made

- One integrated app, not separate tools.
- Mobile and tablet only.
- Dark first with a light mode.
- Metric default; the player can switch to yards at any time.
- Data local first.
- Advice only from the player's own data; estimates and placeholders are labelled.
- Hencse National is included as the first built-in course.

## 9. Log

Newest first. Facts only.

```text
2026-12-31  Owner supplied putt_baseline.csv and shot_baseline.csv. Loaded as the strokes-gained tables (generator script and CSVs in tools/), replacing the hand-typed approximation; baseline version 2. Source and licence unknown, so the notices stay and now say tour-level and unverified. Check: expected strokes for a sample hole sum to exp-score, old and new values agree within 0.2 except sand (up to 0.3), tsc passed. Not run on a phone.
2026-12-30  Drill and gym cards in the owner's format. Drills show goal, what they work on (fault or pattern tags), setup, steps, dose, success and why suggested; five gym exercises (90/90 hip rotations, hip thrust, med ball rotational throw, dead bug, side plank) carry fault links, setup, how, success and a reason built only from the player's own words (named faults, back care, sore back). New faults (limited turn, low club speed, back strain) and gym wish (back care). Side plank logs seconds. Scripted check of all text keys in both languages and of the reasons, tsc and Android export passed. Not run on a phone. NOT built: video links (no real clips to point to), reasons from a driver carry target (no target is stored), setup text for the other gym exercises.
2026-12-29  Task 4: drills tagged by fault and result pattern, seven new drills (en/hu), coach ranks drills from own round and range data with a readable reason per drill, Coach lists the signals, My Game shows before/after per drilled area. Scripted checks (signals, ranking, drill text in both languages, before/after), tsc and iOS export passed; expo lint could not run (no network). Not run on a phone.
2026-12-28  Task 3: range sessions (new tables `range_sessions`, `range_shots`, included in backup), per-club report, gaps, group comparison, CSV/Excel import with unit switches, fast manual entry. Scripted checks, tsc and Android export passed. Not run on a phone.
2026-12-27  Task 2: greens in regulation with miss side, tee misses short/long, weakness ranking over the last 5/10/20 rounds with a trend arrow (My Game > Trends). No new strokes-gained baseline: none exists that is licensed or validated, so the placeholder stays, now named and versioned. Scripted checks for GIR and the ranking, tsc and Android export passed. Not run on a phone.
2026-12-26  Task 1 of the four-part plan: shared profile (handedness, weaknesses, faults, gym wishes, injuries) used by Home setup, Profile screen, coach and gym screens; JSON backup and restore. tsc and Android export passed; expo lint could not run (no network); backup validation script passed. Not run on a phone. package.json changed (expo-sharing): `npm install` needed.
2026-12-25  Owner asked for chips and flops as distinct shots. Added an optional shot type (chip, pitch, flop, bump and run) with a hint for each, saved in a new nullable `shot_kind` column (check-then-ALTER), and a My Game breakdown per type. Logic check with typed and unmarked short shots, tsc, text check and iOS export passed. Not run on a phone.
2026-12-24  Owner asked what "recovery" means and for first cut and fringe. Added the lies first cut and fringe (round screen chips, placeholder strokes-gained values, fringe counts as short game, both count as easy chips for Tiger 5), hints under recovery and fringe, and wrote the lie definitions into CLAUDE.md. Putter from the fringe is counted apart from putts. Logic check with fringe, first cut and rough shots, tsc, text check and iOS export passed. Not run on a phone.
2026-12-23  Putting and green data, and tee-shot misses (modules 15 and 16): optional "missed to the" chips on every shot, distance off the fairway on tee shots that miss, new My Game section. New nullable shot columns added with a check-then-ALTER migration (old shots keep NULL). tsc, text check, iOS export, a hand-checked logic run and an SQL migration test passed. Not run on a phone.
2026-12-22  Documentation pass: README rewritten (what it does, layout, stored data, checks, update workflow), CLAUDE.md gained rules for the round screen, forms and keyboards, the owner workflow and how to add courses, MANIFEST module rows and handover refreshed. Added tools/golfigo_extract.py (reads two saved federation pages, checks totals, prints course code); verified it reproduces four built-in courses exactly.
2026-12-22  Owner feedback on the round screen: score not visible, forced shot-by-shot entry, confusing state ("Shot 2 from holed" after going back to a finished hole). Rebuilt around the score: stepper per hole, hole strip, running total, optional shot details, finished holes cannot take more shots. New hole_scores table (created at start, no data migration needed; older rounds derive scores from holed-out shots). tsc, text check, iOS export and small logic/SQL checks passed. Not run on a phone.
2026-12-21  Owner reported the app stops accepting input after a while (screenshot: Round screen, hole 8, distance field). Likely cause: the iPhone number keyboard has no Done key, so it covers Save shot and Next hole. Added a Done bar above number keyboards, keyboard-aware scrolling, drag-to-dismiss, and a header that no longer runs off the screen. iOS export, tsc and text check passed. Cause not confirmed on a phone; ask the owner.
2026-12-20  Owner phone test findings: course list as many buttons was unusable, no way back into a round, round-review score clipped. Fixed: Country and Course drop-downs with search (new Select component), country on courses, rounds keep an open/done state with Continue on Play and on the review, score text line height. tsc, text check, Android export passed; expo lint could not run (no network). Not re-tested on a phone.
2026-12-19  Added the default placeholder icons (`assets/`) to the repository so a downloaded ZIP runs without copying anything. Final artwork still to be made.
2026-12-18  Federation confirmed: no credit wanted. Removed the course source line from the app and the credit requirement from CLAUDE.md and this file. tsc passed.
2026-12-17  Magyar Golf Club added (4 tees, 6 ratings, 18 holes) from saved Golfigo pages; all four tee totals match. Nine courses are now built in. tsc and text check passed. Not run on a device.
2026-12-16  Botaniq Máriavölgyi Golf Klub added (6 tees including new gold tee colour, 10 ratings, 18 holes) from saved Golfigo pages; all six tee totals match. Magyar Golf Club still waits for its tees page (the Old Lake file was sent again by mistake). tsc and text check passed. Not run on a device.
2026-12-15  Zala Springs Golf Resort (18 holes, par 72) and Old Lake Golf Club (18 holes, par 70) added from saved Golfigo pages, generated by script; all tee totals match the printed ones. Waiting for the tees page of Botaniq Máriavölgyi and of Magyar Golf Club (holes pages received). tsc passed. Not run on a device.
2026-12-14  Forest Hills Hotel & Golf (18 holes) and Budapest Highland Golf Club (9 holes) added from saved Golfigo pages, parsed by script into the course code; all tee totals match the printed ones. Validation now understands 9-hole courses (stroke indexes on the 1-18 scale, 9-hole ratings); course handicap uses half the index for 9 holes; round screen says all holes are played after the last hole. Botaniq Máriavölgyi: holes page received, tees and ratings page still missing. tsc, text check, Android export passed. Not run on a device.
2026-12-13  Birdland Golf & Country Club added (5 tees, 8 ratings, 18 holes) from screenshots of the federation's Golfigo pages; all five tee totals match the printed ones, par 72, stroke indexes valid. tsc passed. Not run on a device.
2026-12-12  Hungarian course data: green light from the owner. Balaton Golf Club added (4 tees, 7 ratings, 18 holes) from screenshots of the federation's Golfigo pages; validated against printed totals. tsc, text check and Android export passed. Not run on a device.
2026-11-23  Courses: model, validation, Hencse National, add/edit form, tee and gender pick, hole data in rounds. tsc and Android export passed; course totals checked by script; pushed and byte-compared with the repo. Not run on a device.
2026-11-23  Units: metres stored, m/yd toggle, importer and drills unit-aware, one-time migration tested on SQLite with sample rows. tsc, export and scripted checks passed. Pushed and byte-compared. Not run on a device.
earlier     Language setup (en/hu), launch-monitor import (CSV/XLSX), club distances, fitness log, V1 tracking, strokes gained (placeholder), rules-based coach and drills.
```

Template for new entries:

```text
Date:
Scope:
Files changed:
Delivered:
Checks run and results:
Device run:
Known limits:
Statuses changed:
Next:
```

## 10. Handover (2026-12-29)

**Where things stand.** All work is committed and pushed on branch `claude/dreamy-allen-elqlqt`; the owner merges it into `main` (check with `git fetch` and a compare before assuming what is merged). Built since the nine courses: drop-down course picker, resume rounds, score-first round screen, Done bar for number keyboards, putting and tee-shot statistics with miss directions, the lies first cut and fringe, and the short-game shot types chip, pitch, flop and bump and run. The code type-checks and exports for iOS; logic checks (course totals, score totals, putting, lies, short-game types, SQL column migrations) passed. **Nothing from the last weeks has been confirmed on a phone** apart from the owner's screenshots, which showed the problems fixed since.

**How the owner works.** Windows, PowerShell, a git clone at `Documents\GitHub\gulfanalizalopp`, Expo Go on an iPhone. They keep `npx expo start` running and `git pull` in a second window. They test, send screenshots, and ask for changes in plain language. Keep answers short and say exactly which command to run. Say when `npm install` is needed.

**Owner feedback so far, and what was done.**
- Cannot reach the next hole: Next hole is now part of the score card, the hole strip jumps to any hole.
- Course list as many buttons: replaced by Country and Course drop-downs with search.
- No way back into a round: rounds stay open until Finish round; Continue on Play and on the review.
- Review score clipped: line height fixed.
- Input stops working after a while (Round screen, distance field): likely the iPhone number keyboard hiding the buttons; Done bar, keyboard-aware scrolling and drag-to-dismiss added. **Not confirmed.** If it returns: ask what was done last, whether the tab bar still responds, and for any red error text in the PowerShell window.
- Round screen confusing, score not visible, forced shot-by-shot entry: rebuilt score first (stepper per hole, hole strip, running total, optional shot details). Owner said "good for now".
- "What is recovery? We need first cut and fringe": added both lies, a hint on recovery and fringe, putter from the fringe is not a putt.
- "Chips and flops are not the same, make them distinct": optional shot type (chip, pitch, flop, bump and run) with its own statistics.

**Four-part plan (profile and backup, tracker depth, range sessions, coach upgrade) is built, all IMPLEMENTED_UNVERIFIED.** `npm install` is needed once (expo-sharing). Still open from it: a real strokes-gained baseline (needs licensed or validated data; placeholder kept and labelled), PDF and photo import, range trends across sessions, handedness mirroring, coach review of the new drills.

**Next work, in order.**
1. Owner phone check of everything above (a full round on a rated course, a 9-hole round on Budapest Highland, resume a round, the Done bar).
2. Owner tests putting, tee-shot and short-game data (modules 15 and 16, now built): add shots with "missed to the", a first cut or fringe lie and a shot type on a few holes and check My Game. Then ask what is missing (pin position, up-and-down, greens in regulation, approach miss summary, bunker shots as a type).
3. Import preview flow for any format and the Full Swing fields (module 11): path (IO/OI), face (C/O), sidespin (D/F), launch, backspin, apex, smash; signed direction values; a "which club is this colour" step. PDF and photo reading is not built; a footnote says so. Method undecided: on the phone (private, less accurate, needs a development build) or opt-in cloud AI (accurate, needs consent, a server key, a cost).
4. Backup and export (module 20) before anyone relies on the data.
5. A CSV or Excel course importer, and more courses as the owner sends saved pages (see `CLAUDE.md` section 6).
6. Move the check scripts into the repository as automated tests (module 23).
7. Edit a single shot; per-hole par for manual rounds saved to the database; weight unit switch; profile editing.

**Facts about the two sample launch-monitor PDFs (Full Swing Golf, 29 Nov and 3 Dec 2026).** Seven pages each, image only (no text layer), six colour groups of roughly 40 to 180 yd carry, units yards, mph, feet. Some "to target" values (about 197 ft or 552 ft) look like a target setting, not a real miss; do not trust them without a check.

**Environment notes.** Pushing works with `git push -u origin claude/dreamy-allen-elqlqt` in a session that has the repository attached; writing through the GitHub web API is blocked and `expo lint` cannot run in a session without internet. Never commit deletions you were not asked for. Compare pushed files with the repository copy.

**Rules to remember.** Distances in metres; no new text outside the dictionaries; Hungarian is a draft; strokes-gained baseline is a placeholder; estimates are labelled; do not call the coach AI.

**Open questions for the owner.** Final name (GolfAxis preferred, not cleared); PDF and photo reading method; who reviews the Hungarian; whether to add accounts or cloud sync.
