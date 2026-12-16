# MANIFEST.md — Product scope and status

> What the app must do, and what is actually done. Rules for working are in `CLAUDE.md`. Statuses follow the evidence policy below; update them only with evidence.

## 0. Document control

- **Product:** golf performance app, working name "Golf Coach" (final name open, "GolfAxis" preferred, not cleared)
- **Tagline:** YOUR GAME. DECODED.
- **Platforms:** iOS, iPad, Android. No desktop or web target.
- **Markets and languages:** Hungary (main), Slovakia, Austria. Hungarian and English. Metric default.
- **Owner:** the user. Last audit: 2026-12-31, from the repository on branch `claude/dreamy-allen-elqlqt`. Updated 2026-12-13 for the score-entry, course and club-suggestion work; none of that is confirmed on a phone yet (see section 10).
- **Status legend:** `NOT_STARTED` · `IN_PROGRESS` · `BLOCKED` · `IMPLEMENTED_UNVERIFIED` · `VERIFIED`
- **Evidence policy:** `IMPLEMENTED_UNVERIFIED` means the code exists and passes type checking, bundling and any listed logic checks. `VERIFIED` needs an automated test in the repository, or a manual run on a real device written down with its date. Nothing is `VERIFIED` today.

## 1. Vision

One home for a golfer's whole development. It should say not only what happened, but **what to work on next, why, how to train it, and whether it worked**.

Principles: one golfer profile, not separate silos · measured data over decoration · advice built only from the player's own data · open about estimates and placeholders · data stays on the device and is easy to export · every distance is right in the unit the player chose.

## 2. Users

Primary: an ambitious amateur who plays, uses a launch monitor or range, and wants a plan. Later: coaches reviewing consenting players. No multi-player or coach accounts in the first release.

## 3. Navigation

Four tabs: **Home** (today, progress, next action) · **Play** (courses, rounds, shot entry) · **Training plan** / *Edzésterv* (three views: This week = weekly plan, signals and why; Range = sessions and club distances; Gym = gym log) · **My Game** (rounds: Overview and Trends). Coach and Fitness were merged, and Range moved out of My Game, on 2026-12-13 because the plan schedules gym sessions and range is practice. Settings today: language, units and theme buttons on Home; Profile and backup is a button on Home. New features go inside these tabs first. My Game and the range session screen were then tidied the same day (see the log).

## 4. Module ledger

| # | Module | Status | Evidence | Gaps / next |
|---|---|---|---|---|
| 1 | Profile and onboarding | IMPLEMENTED_UNVERIFIED | One shared `ProfileForm` (first run and Home > Profile and backup): handicap, handedness, self-named weaknesses, known faults, gym wishes and days, injuries (caution note only), equipment. Coach reads weaknesses (only until rounds exist), faults and wishes (gym order) and injuries; live weakness ranking from rounds | Needs a phone run; gender not stored; faults do not tag drills yet (task 4) |
| 2 | Language (en/hu) | IMPLEMENTED_UNVERIFIED | `src/i18n`; parity enforced by types; script check passed | **Hungarian is a draft; needs a native golfer's review** |
| 3 | Units (metres/yards, ft on green) | IMPLEMENTED_UNVERIFIED | `units.ts`; migration tested on a real SQLite file with sample rows; unit script checks | Weight unit (kg/lb) not switchable yet |
| 4 | Theme (dark, light) | IMPLEMENTED_UNVERIFIED | `theme.tsx`; the earlier untappable-button bug was fixed in code | Re-confirm on a phone |
| 5 | Round: score first, shots optional | IMPLEMENTED_UNVERIFIED | `Round.tsx`: enter the strokes per hole with a big plus/minus, a strip of all holes with their scores to jump between holes, running total against par; shot-by-shot entry is an optional panel per hole and keeps the hole score in step. `hole_scores` table; review, Play list and Home average use entered scores. Rounds stay open until Finish round. Tap a saved shot to edit it; typed 0 = holed; scorecard colours and shapes; complete round offers Finish or Edit round, Continue only when unfinished; delete in the round, the review or by swipe; swipeable rounds in progress; CSV export; next club suggested from own range or club-distance data (`clubSuggest.ts`) | Needs a full round on a phone. Only the last shot of a hole can be undone or deleted (any shot can be edited); manual-par rounds keep par only on screen; club suggestion ignores wind, elevation and lie; no GPS |
| 6 | Strokes gained | IMPLEMENTED_UNVERIFIED, **baseline source and licence unconfirmed** | `strokesGained.ts` (baseline now named `SG_BASELINE`, version 2, validated: false; tables from the owner's CSV files, `baselineData.ts`); My Game > Trends ranks the four categories over the last 5, 10 or 20 rounds with a trend arrow (`weakness.ts`, scripted check) | **The owner supplied expected-strokes tables (fairway, rough, sand 3-600 yd, tee 100-600 yd, green 1-90 ft), from the Kaggle dataset "PGA Tour strokes gained baseline values" by evancallaghan. The dataset page could not be opened from the build environment, so its licence and the origin of its numbers are unchecked. The values are tour-level, so amateurs score below zero. Keep the notice until the licence is confirmed.** First cut, fringe, recovery and penalty have no column and use fixed offsets. Replace baseline with licensed or validated data before real benchmarks |
| 7 | Coach (rules based plan) | IMPLEMENTED_UNVERIFIED | `coach.ts`; diagnose, allocate, weekly plan, rationale. `signals.ts`: patterns read from the player's own rounds (tee and approach miss side, three-putts, short putts) and range sessions (face-to-path, path) plus named faults; drills are tagged and ranked by what they answer, each pick shows its reason; Coach screen lists the signals; `progress.ts` compares rounds before and after the first logged drill per area (needs 3 rounds each side). Scripted checks | Not AI. Thresholds in `SIGNAL_RULES` are rules of thumb, not validated norms. Before/after is not proof of cause. Early extension, fat and thin cannot be seen in the data (no video), so they come only from the player naming them. No plan history or undo |
| 8 | Drills | IMPLEMENTED_UNVERIFIED | `drills.ts`, 16 drills with fault and pattern tags, unit-aware; text in both languages checked by script | Six new drills (face alignment, hips-to-wall, slow tempo, strike spot, low-point line, headcover path, stable base) are standard coaching drills written by the assistant; **need review by a qualified coach**; Hungarian is a draft |
| 9 | Fitness / gym | IMPLEMENTED_UNVERIFIED | `Fitness.tsx`, `gym.ts` (planner), `gymLibrary.ts` (88 exercises), `progression.ts` (double progression). Each workout is picked from the library by the profile: equipment (bodyweight, bands, dumbbells, full gym), sore areas (exercises that load them are left out), gym level, gym wishes and named faults; one gym day a week adds a mobility exercise. Every card shows equipment, level, muscles, linked faults, setup, how, success and a reason from the player's own words. Holds and carries log seconds | Library text not reviewed by a coach; kg only; no video; not run on a phone |
| 10 | Club distances (manual) | IMPLEMENTED_UNVERIFIED | `ClubDistances.tsx`, `db/clubs.ts` | None known |
| 11 | Launch-monitor import (CSV, XLSX) | IMPLEMENTED_UNVERIFIED | `importer.ts`; scripted checks on four synthetic files and the owner's FlightScope workbook (mixed yards and metres) | Real file is not in the repo as a fixture; no automated tests; no dispersion or direction fields yet. **PDF and photo import is not built** (owner wants every format accepted; footnote warns that PDF/photo reading may contain mistakes; CSV/Excel is the safe path). Full Swing PDF reports seen: image only, colour-grouped clubs, path/face/sidespin with direction letters |
| 11b | Range sessions | IMPLEMENTED_UNVERIFIED | My Game > Range: a session is a record (date, goal, notes). Shots by manual entry (club and group stay selected) or CSV/Excel import with detected columns, direction letters (IO/OI, O/C, L/R, D/F), and separate yard/metre, feet/yard/metre and mph/km/h choices. `domain/range.ts`: per club average and median carry, long/short and left/right spread, smash, speed, path, face, face-to-path, spin, launch, gaps between clubs, two-group comparison (B minus A, small-sample warning), mishits set aside and reversible. Scripted check on a Full Swing style CSV (units row, mixed units, letters, missing values, putter and bad rows skipped) | PDF and photo reports not readable (image only): CSV or typing. Sign convention is the file's; left-handers not mirrored. Not run on a phone; weekly trend per club added (see log), drills not yet linked to range numbers yet |
| 12 | Courses, tees and the Play flow | IMPLEMENTED_UNVERIFIED | `courses.ts` model and validation (9- and 18-hole rules); nine built-in courses; add and edit form with country; Play: Country and Course drop-downs with search (`Select`), tee and Men/Women, estimated course handicap; rounds keep an open/done state; hole data fills in during the round; Add course is separate from the new-round card; CSV/Excel course import (fills the form), typed rows of pars, stroke indexes and lengths, example file, Request a course by email | Needs a phone run; scorecard photos and PDFs are not read (CSV or Excel from an assistant); countries other than HU have no built-in courses yet |
| 13 | Hungarian course data (MGSZ) | IMPLEMENTED_UNVERIFIED | Nine courses built in (Balaton, Birdland, Botaniq Máriavölgyi, Budapest Highland 9 holes, Forest Hills, Hencse, Magyar Golf Club, Old Lake, Zala Springs), each checked against its printed tee totals. The federation gave permission and asked for **no credit**, so no source line is shown | Federation has no data file and the Golfigo site blocks automated reading, so courses come from saved pages. Keep the federation's reply. More courses one at a time; a CSV or Excel course importer is still planned |
| 14 | Round on a rated course: handicap | IMPLEMENTED_UNVERIFIED | `courseHandicap` shown as an estimate | No handicap index tracking, no score differentials, no stableford |
| 14b | Tiger 5 with handicap targets | IMPLEMENTED_UNVERIFIED, **estimates** | `tiger5.ts` (all constants in `TIGER5_CONFIG`), shown in My Game under "What's costing you strokes"; scripted logic check on synthetic holes (3-putt, par-5 bogey, double, wedge bogey, easy up-and-down, unfinished holes, 18-hole scaling); tsc and Android export pass | "Easy" cannot exclude short-sided chips (not recorded); single profile only; typical numbers are a draft from published data, to be refitted on the owner's rounds; needs a device run |
| 15 | Putting and green dataset | IMPLEMENTED_UNVERIFIED | Shot details record where each shot missed (left, right, short, long, optional). `greens.ts` + My Game "Putting and tee shots": putts per hole, one-putt share, three-putt holes, average first putt, holed putts by distance band (feet or metres), miss directions, short game by type (chip, pitch, flop, bump and run: shots, on the green %, holed, average finish) plus unmarked short shots, putter from off the green counted apart; logic check with a hand-calculated round; additive `miss_dir` / `offline` columns tested on a database with saved shots | Needs real rounds on a phone. Greens in regulation with the side of the regulation approach miss added (`summarizeGir`, scripted check). Pin position not recorded; no up-and-down count yet; works without GPS only (GPS not built) |
| 16 | Tee-shot miss data | IMPLEMENTED_UNVERIFIED | First shot of par 4 and 5: fairway hit or not, miss left or right, optional distance off the fairway (`offline`, metres); shown in My Game under tee shots | Needs real rounds; no dispersion chart; approach misses are stored (left/right/short/long) but not summarised yet |
| 17 | GPS shot capture | NOT_STARTED | — | Needs a plan for permissions, battery, and a map or distance data source with licensing |
| 18 | Swing video | NOT_STARTED | — | Storage, playback, frame step, annotations; no automated swing claims without a validated method |
| 19 | Exercise library | IMPLEMENTED_UNVERIFIED | Own hand-written library of 88 exercises (`src/domain/gymLibrary.ts`, text in `src/i18n/gym.ts`, English and Hungarian), tagged by workout type, movement pattern, equipment, level, muscles, goals, golf faults and areas to avoid. Fitness > Browse all exercises filters by goal, type, equipment and "fits my profile" | Not reviewed by a coach; no pictures or video; not run on a phone |
| 20 | Backup, export, restore | IMPLEMENTED_UNVERIFIED | `domain/backup.ts` (format v1, validation), `db/backup.ts` (export, transactional replace-restore); Profile screen shares a JSON file via expo-sharing and restores with a confirm; validation checked by script (bad JSON, wrong app, newer version, bad column names, bad values) | **New dependency expo-sharing: owner must run `npm install`.** Restore not run against a real device database; built-in courses are not exported; replaces, does not merge |
| 21 | Accounts, sync, cloud | NOT_STARTED | — | Only if a real need appears; requires owner approval |
| 22 | Real AI coaching | NOT_STARTED | — | Only on validated structured data, with consent for any outside processing |
| 23 | Automated tests and CI | IN_PROGRESS | `tools/run_checks.sh` runs `tools/checks/logic.test.ts` (19 groups of assertions, no network): backup validation, greens in regulation, weakness ranking, range import and statistics, range trends by week, signals and drill ranking, before/after, text in both languages, gym library and planner, strokes-gained tables, score kinds, round CSV export, club suggestion, course import and request link. `tools/golfigo_extract.py` checks every course it reads | Not in CI. No tests for screens, SQL, the metres migration, course totals, units, importer (club distances), score totals; the older check scripts are still outside the repository |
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

**Backup (module 20) (built; acceptance not yet tested on a device).** One file holds everything (profile, rounds, shots, clubs, courses, plans, logs). Import restores it on a fresh install without loss. Version number in the file; older versions are read.

**Tests (module 23).** Units, importer, strokes gained, course validation and the metres migration have tests that run in one command and in CI. (Strokes gained, range import and the coach have checks now; the rest and CI are open.)

## 7. Open decisions

1. Final name, trademark, domain, store listing.
2. ~~MGSZ permission and credit~~ Settled: permission given, no credit wanted (kept in the owner's email).
3. Strokes-gained baseline: the owner's Kaggle source (evancallaghan, "PGA Tour strokes gained baseline values") needs its licence checked on the dataset page and the origin of its numbers confirmed; an amateur baseline by handicap level is still missing.
4. Hungarian review: who reads and corrects the text. Also: who reviews the drill and gym text (a qualified coach).
5. Course and GPS data source for countries beyond Hungary.
6. Whether to add accounts and cloud sync, and which provider.
7. Business model: personal tool, subscription, or coach edition.
8. Privacy basis and retention for video, location and health-related inputs (injuries and back care are health-related and stay on the device).
9. PDF and photo import method (on the phone or opt-in cloud AI), and whether to add video clips to the cards (needs real clips).
10. ~~"AI Coach" tab label~~ Settled 2026-12-13: Coach and Fitness became one tab, "Training plan" (Hungarian "Edzésterv"), and the word AI was removed from the Home heading too.
11. Whether to split this file into current status and history (for example `docs/HISTORY.md`). Owner decided on 2026-12-13 to leave it as it is and review the decision later.
12. Optional round-screen extras, not built: keep the screen awake (needs a new package), jump to the next hole after a hole is holed, undo after deleting a round, a short summary right after finishing.
13. When to merge `claude/dreamy-allen-elqlqt` into `main`. The owner's phone only shows new work after checking out that branch or merging it.

## 8. Decisions already made

- One integrated app, not separate tools.
- Mobile and tablet only.
- Dark first with a light mode.
- Metric default; the player can switch to yards at any time.
- Data local first.
- Advice only from the player's own data; estimates and placeholders are labelled.
- Hencse National is included as the first built-in course.
- One shared profile, edited in one form; the coach and gym read it.
- Backup is a file the player saves; restore replaces the device data in one transaction.
- Coach reasons come only from the player's own data or words; no reason is invented.
- No new strokes-gained numbers are called official until the baseline licence is confirmed.
- Work order for the four-part plan: profile and backup, tracker depth, range sessions, coach upgrade.
- A round is never closed automatically. A round with every hole scored offers Finish (still open) or Edit round (already finished); Continue is only for a round left unfinished (owner, 2026-12-13).
- Any saved shot can be edited by tapping it; only the last shot of a hole can be undone. A typed 0 as the distance to the hole means holed.
- Scorecard colours: eagle gold, birdie red, par plain, bogey blue, double bogey or worse deep blue, with shapes (circle, double circle, square, double square) so colour is not the only signal.
- The club for the next shot is suggested from the player's own data (range medians with 5+ shots, else saved club distances), shown with its source and always overridable. It is an estimate: wind, elevation and lie are ignored. The owner wants it because it saves choosing the club for every shot.
- Adding a course is separate from starting a round. Scorecard photos are not read by the app: the player asks any AI assistant to turn the photo into a CSV in the example layout and imports that, then checks the numbers. Course requests go by email to info@playbyplay.hu (owner supplied the address; the app only opens the mail app).
- Rounds in progress are swipeable cards with "n of N holes scored"; past rounds are deleted by swiping them left, with a confirmation. A round can be deleted inside the round and in the review.
- A round exports as CSV (metres, one row per shot, empty cell = not recorded). Range trends are shown week by week per club and describe movement, not cause.

## 9. Log

Newest first. Facts only.

```text
2026-12-13  Steps 2 and 3 of the restructure: My Game Overview is one strokes-gained card (the duplicated "working" and "costing" lists are gone), then Tiger 5, putting and greens, drill success and before/after. Training plan > Range > Club distances is now a table of the player's numbers per club (`clubNumbers`: median range carry with 5+ shots, else latest saved distance, else "few shots"; spread, smash, source) with a week-by-week trend for the tapped club (moved here from the session list) and the saved-distance entry and import below it. A range session starts with a summary table (tap a club for its full card), then gaps, group comparison and shots; adding shots by hand or importing sit behind two buttons (entry opens by itself on an empty session); the session date is editable (year-month-day, also 13.12.2026). Checks: club numbers and date parsing (16 checks pass), tsc and Android export passed; not run on a phone.
2026-12-13  Tabs restructured at the owner's request: Coach and Fitness merged into one tab "Training plan" (Hungarian "Edzésterv") with views This week, Range (Sessions and Club distances, moved out of My Game) and Gym; My Game keeps Overview and Trends. Home buttons open the Training tab; text that said "AI coach" or "Coach tab" updated. tsc, 15 logic checks and Android export passed; not run on a phone. Next: slim My Game, Clubs table merging range medians and saved distances, range session screen (summary first, editable date).
2026-12-13  Play flow, courses and club suggestion: Add course is no longer in the new-round card (the course list ends with "My course isn't listed: add it"); Add course gets CSV/Excel import (`courseFromGrid`, example file, lengths in metres or yards, only fills the form), whole rows typed at once (pars, stroke indexes, lengths), a tip to turn a scorecard photo into CSV with any AI assistant, and Request a course by email to info@playbyplay.hu; the next shot's club is suggested from own range medians (5+ shots) or saved club distances, shown with its source, overridable. Checks: club suggestion, course import and request link (15 checks pass), tsc and Android export passed; lint not run (network). Photo or PDF scorecards are not read by the app. Not run on a phone.
2026-12-13  Score entry and rounds (owner's first phone test of score entering): tap a saved shot to edit it; typed 0 = holed; Undo last and holed scroll to the top; scorecard colours and shapes for hole scores (`scoreKind`); a complete round offers Finish or Edit round (Continue only when unfinished); delete inside the round and by swipe on past rounds; open rounds as swipeable cards with holes scored; export a round as CSV from the review. Checks: score kinds and CSV export (13 checks pass), tsc and Android export passed; `expo lint` not run (network). SQL for `updateShot`, the swipe rows and the export share sheet are not covered by checks. Not run on a phone. Still open from the same test: separate New round from Add course, scorecard import via CSV, Request a course by email, club suggestion from range data.
2026-12-12  Gym library: 88 hand-written exercises (was 17) in the existing card format, each tagged with workout type, movement pattern, equipment (none, band, dumbbell, gym), level 1 to 3, muscles, goals (gym wishes, now also hip mobility, glutes, core, shoulders, balance), linked faults and body areas to avoid. Profile gains optional equipment and gym level. The planner (`gymSession`) fills one exercise per movement slot from what fits the profile, adds one for a named wish or fault, adds a mobility exercise with one gym day a week, and is deterministic so weights progress. With nothing told it gives the original workouts, so logged history carries on. New library screen (Fitness > Browse all exercises). Checks added: text for every exercise in both languages, valid tags, no distance units in card text, planner filtering by equipment, injury and level, wishes, one-day rule, original lists kept. tsc, run_checks (11 passed) and Android export passed; expo lint ran with 6 errors and 4 warnings, all in files and lines this change did not add (Round, RangeSession, useLoad, Fitness rest timer and plan effect, coach, Session imports). Not run on a phone. Exercise text not reviewed by a coach. No package.json change.
2026-12-13  My Game overview split into seven closed, tap-to-open rows (strokes gained, Tiger 5, off the tee, approach, around the green, putting, drill success); owner moved "Did the drills help?" to Training plan > This week (closed row), and wants no round count in the strokes-gained header, each with a one-line summary from recorded data only. IMPLEMENTED_UNVERIFIED: logic check added, tsc passed; expo lint blocked; not run on a phone.
2026-12-13  Round screen (owner remarks): course name removed from the header; Par/SI/length pill coloured by the played tee (outline when it blends in); leaderboard-style board (today, thru, total, plus recorded fairways, greens, putts per hole); closed "Your history on this hole" row from earlier rounds on the same course (patterns only with 2+ supporting rounds); Save shot scrolls back to the club row; holed shot reads "into the hole"; duplicate shot count removed. IMPLEMENTED_UNVERIFIED: 19 logic checks pass, tsc passed; expo lint blocked; not run on a phone. Hole history matches courses by name, so a renamed course starts fresh.
2026-12-13  Round screen, second pass (owner screenshot): Par/SI/length pill moved to the right end of the Hole line; the board redrawn as an old-school hand-operated scoreboard (`components/Scoreboard.tsx`, under par always red); the open/close arrow on every closed row replaced by a golf tee (ball on the tee when open). IMPLEMENTED_UNVERIFIED: tsc, 19 checks, Android export passed; not run on a phone. The owner's "history here" remark was read as: keep the history row where it is.
2026-12-14  Owner sent photos of striped bamboo tees: the open/close mark is now a striped bamboo tee (lying on its side when closed, upright with a ball when open); fixed the earlier miss where the arrow was still in place. IMPLEMENTED_UNVERIFIED: tsc and 19 checks pass; not run on a phone.
2026-12-16  Round screen, third pass (owner screenshot): the hole-by-hole scores are now ruled painted columns inside the scoreboard (nine to a row, tap to jump, under par red) instead of the circle strip; the history row is titled "Your trends here" and no longer repeats "First time here". IMPLEMENTED_UNVERIFIED: tsc and 19 checks pass; not run on a phone. The shaped score marks (circles and squares) stay on the review and Play screens.
2026-12-16  Round screen, fourth pass (owner showed the Masters scorecard): the board's hole block now has Hole, Par and Score rows like that card (par shown for every hole), the score cell is the tap target, circles and squares mark under and over par, the fairway, green and putt numbers are smaller and the scores larger. IMPLEMENTED_UNVERIFIED: tsc, 19 checks and Android export pass; not run on a phone. Possible next: Out/In/Total columns.
2026-12-16  Tee mark redrawn after the owner said it looked like a mushroom: flat-topped flared cup narrowing into a striped shaft and point (previewed as a mock-up in a desktop browser, not on a phone); the ball now rests on the cup. IMPLEMENTED_UNVERIFIED.
2026-12-16  Owner phone screenshot (scoreboard and tee): score now centred inside its circle or square; the "Score" row label no longer cut off; "Hole n" title smaller; the tee mark is now an image (`assets/tee.png`, a striped bamboo tee drawn from scratch by `tools/assets/make_tee.py`; the owner's retailer photos were used only as a look reference, not copied). Lying at an angle when closed, upright with a ball when open. IMPLEMENTED_UNVERIFIED: tsc, 19 checks and Android export pass; not run on a phone.
2026-12-12  Range trends: My Game > Range shows week-by-week averages of path, face, smash and carry per club across all sessions (`rangeTrends` in `domain/range.ts`, `rangeSessionsWithShots` in `db/range.ts`). Weeks with under 3 shots of a number are left out, under 5 are marked *, mishits left out, missing never zero, change = last minus first week, no claim of cause. No stored data touched. Logic check added (9 checks pass), tsc and Android export passed; `expo lint` could not run (api.expo.dev blocked). Not run on a phone. Test steps in `docs/TESTING.md`.
2026-12-13  Drill setup pictures (owner asked for a graphical setup on the Training plan drill cards): top-view diagrams for 14 of 17 drills, drawn with Views from data in `domain/drillDiagrams.ts`, shown in `DrillDetail`; units from `drillNumbers`; en/hu keys `diagram.*`. No video (needs owner's real clips and approval). Status IMPLEMENTED_UNVERIFIED: logic check added (17 checks pass), tsc and Android export passed, `expo lint` could not run, not run on a phone. Coach review of the layouts pending.
2026-12-31  Documentation pass: new docs/ARCHITECTURE.md (layers, units and signs, every table, backup format, strokes-gained source, statistics, range, coach rules, how to add things); CLAUDE.md, README.md and this file brought up to date; logic checks moved into the repository (tools/checks/logic.test.ts, tools/run_checks.sh, 8 groups passed); tsconfig excludes tools/. Owner named the baseline source (Kaggle, evancallaghan); the page is not reachable from the build environment, so the licence is unchecked.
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

## 10. Handover (2026-12-31)

**Where things stand.** All work is committed and pushed on branch `claude/dreamy-allen-elqlqt`; the owner merges it into `main` (check with `git fetch` and a compare before assuming what is merged). Everything below type-checks and bundles for Android and iOS, and the logic checks in `tools/run_checks.sh` pass. **Nothing built since the nine courses has been confirmed on a phone** apart from the owner's earlier screenshots, which showed problems that were fixed. `npx expo lint` cannot run without a network.

**Built since the nine courses (newest last).**
- Round: drop-down course picker, resume rounds, score-first round screen, Done bar for number keyboards.
- Putting, tee-shot and short-game statistics with miss directions; lies first cut and fringe; short-game shot types.
- **Four-part plan:** (1) shared profile (handedness, weaknesses, faults, gym wishes, injuries) and JSON backup and restore; (2) greens in regulation with miss side, tee misses short and long, weakness ranking over the last 5, 10 or 20 rounds; (3) range sessions with CSV/Excel import, manual entry, per-club report, gaps and group comparison; (4) drills tagged by fault and result pattern, coach signals with readable reasons, before/after per drilled area.
- Drill cards and gym cards in the owner's format (setup, dose, success, linked faults, reason).
- Strokes-gained tables loaded from the owner's CSV files (Kaggle, evancallaghan). **Licence unchecked** (the page was not reachable), values tour-level, notice kept.
- `docs/ARCHITECTURE.md`, updated `CLAUDE.md` and `README.md`, logic checks in the repository.

**How the owner works.** Windows, PowerShell, a git clone at `Documents\GitHub\gulfanalizalopp`, Expo Go on an iPhone. They keep `npx expo start` running and `git pull` in a second window. They test, send screenshots, and ask for changes in plain language. Keep answers short and say exactly which command to run. **`npm install` is needed once** (expo-sharing was added to `package.json`).

**Owner phone test of score entering (2026-12-13), and what was done.** Each item is built and **waiting for the owner to confirm on the phone**; none is confirmed.
- Edit a listed shot instead of undoing three times: tap a shot to edit it. Built.
- Undo last should scroll to the top: built (also after the ball is holed).
- PGA-style score colours at the top: built, with shapes.
- Club chosen automatically from range data and profile, like the putter on the green: built as a suggestion from range medians or saved club distances. Profile data is not used.
- Typing 0 means holed: built.
- "Ball in the hole" scrolls to the top: built.
- After finishing: Edit round, or Finish, never Continue on a complete round; Continue stays for a round left at, say, hole 13: built.
- Delete only visible inside a round, maybe by swipe: built (swipe left on a past round, button inside the round and the review).
- New round separate from adding a course, with a way to the Add course screen when the course is not found: built (a link under the Course field and a list entry); the owner could not find the first version (the entry was hidden when searching), so the link was added.
- Scorecard upload and course registration (photo, "contact us", manual): built as CSV/Excel import, example file, a tip to convert a photo with an AI assistant, whole rows typed at once, and a Request a course email. Photo reading is not built.
- Several rounds in progress should be swipeable: built.
- Export a round: built (CSV).

**Owner phone remarks, second round (2026-12-13), built and waiting for the owner to confirm.**
- Training plan drill cards: graphical setup. Built as top-view pictures for 14 of 17 drills (`domain/drillDiagrams.ts`, `components/DrillDiagram.tsx`). The owner saw them on the phone ("I do see it") and has not yet reported on how they look. Video: not built (needs the owner's real clips and approval for a second outward link).
- My Game too long: seven closed, tap-to-open rows, no round count in the strokes-gained title; "Did the drills help?" moved to Training plan > This week. Open question: "Drill success" could move to Training plan too.
- Round screen: course name removed; tee-colour pill; leaderboard board; history on this hole; Save shot scrolls to the club row; "into the hole"; duplicate shot count removed.

**Owner feedback so far, and what was done.**
- Cannot reach the next hole: Next hole is part of the score card, the hole strip jumps to any hole.
- Course list as many buttons: replaced by Country and Course drop-downs with search.
- No way back into a round: rounds stay open until Finish round; Continue on Play and on the review.
- Review score clipped: line height fixed.
- Input stops working after a while (Round screen, distance field): likely the iPhone number keyboard hiding the buttons; Done bar, keyboard-aware scrolling and drag-to-dismiss added. **Not confirmed.** If it returns: ask what was done last, whether the tab bar still responds, and for any red error text in the PowerShell window.
- Round screen confusing, score not visible, forced shot-by-shot entry: rebuilt score first. Owner said "good for now".
- "What is recovery? We need first cut and fringe": both lies added, hints, putter from the fringe is not a putt.
- "Chips and flops are not the same": optional shot type with its own statistics.
- Four-part plan, drill and gym card format, baseline files: see the log.

**Next work, in order.**
1. **Owner phone check** of everything built (steps in `docs/TESTING.md`; new since the last check: shot editing, typed 0, scorecard colours, round lifecycle and swipes, CSV export, course import and request, club suggestion, weekly range trends, drill pictures, the closed My Game rows, the round board and hole history): a full round on a rated course with shot details; a 9-hole round on Budapest Highland; resume a round; the Done bar; Profile and backup (save a backup, restore it on a throwaway round first); a range session with a CSV from the monitor or typed shots; the Coach signals and the new drill and gym cards. The restore code has never run against a real device database.
2. **Strokes-gained licence:** open the Kaggle dataset page, read its licence and where the numbers come from, and tell the assistant. If the licence allows use, record it in `docs/ARCHITECTURE.md` section 5 and reword the notice; if not, ask the dataset author, or use Broadie's published tables with permission, or Data Golf. An amateur baseline by handicap level is still missing.
3. ~~Range trends across sessions~~ built (week by week in My Game > Range, unverified on a phone). Still open: use the weekly range numbers in the drill before/after check.
4. Pin position and up-and-down counts; delete a shot from the middle of a hole; handedness mirroring for left-handers on range numbers; weight unit switch; per-hole par for manual rounds saved to the database.
5. **PDF and photo import** of launch-monitor reports (module 11). Method undecided: on the phone (private, less accurate, needs a development build) or opt-in cloud AI (accurate, needs consent, a server key, a cost). Until then CSV or typing.
6. More courses as the owner sends saved pages (`CLAUDE.md` section 6).
7. Review of the Hungarian text and of the drill and gym text by a native golfer and a qualified coach. Video clips on the cards, if the owner supplies real ones.
8. Automated tests for screens and SQL, and CI (module 23). Final name, trademark and store checks (module 24).

**Facts about the two sample launch-monitor PDFs (Full Swing Golf, 29 Nov and 3 Dec 2026).** Seven pages each, image only (no text layer), six colour groups of roughly 40 to 180 yd carry, units yards, mph, feet. Some "to target" values (about 197 ft or 552 ft) look like a target setting, not a real miss; do not trust them without a check. Full Swing CSV exports use mixed units (carry in yards, offline in feet); the range importer has separate unit choices for that reason.

**Delivery gotchas seen on 2026-12-13.** New work lives on the branch, so a `git pull` on `main` shows nothing new until the branch is merged or checked out (`git fetch`, `git checkout claude/dreamy-allen-elqlqt`, `git pull`). `npm install` was needed because `expo-sharing` was missing from the owner's `node_modules`; `npx expo install --check --fix` then aligned `expo` 58.1.3, `react-native` 0.88.2 and `react-native-screens` 4.31 (the same versions are in `package.json`). `package-lock.json` is excluded from git in the session clone. `--clear` on `npx expo start` only clears Metro's cache; use it after switching branches or changing packages.

**Environment notes.** Pushing works with `git push -u origin claude/dreamy-allen-elqlqt` in a session that has the repository attached; writing through the GitHub web API is blocked. `npx expo lint` fails in the build environment (it needs api.expo.dev, which is blocked) and so far has never been run there; `npx expo install` needs hosts the environment may block (use `npm install <package>@~58.x` for a version that matches the SDK, then check `package.json`). Hosts such as kaggle.com may be blocked too. Never commit deletions you were not asked for. Compare pushed files with the repository copy.

**Rules to remember.** Distances in metres, speeds in km/h; no new text outside the dictionaries; Hungarian is a draft; the strokes-gained baseline is unverified and labelled; estimates are labelled; the coach is not AI; a reason is shown only when the player's own data or words support it; add every new table to the backup; run `bash tools/run_checks.sh` and add a check for every new rule.

**Open questions for the owner.** Final name (GolfAxis preferred, not cleared); the baseline licence; PDF and photo reading method; who reviews the Hungarian and the coaching text; whether to add accounts or cloud sync; whether to add video clips.
