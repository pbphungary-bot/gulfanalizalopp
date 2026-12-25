# CLAUDE.md — Golf performance app

> How to work in this repository. Read this first, then `MANIFEST.md` (what the product must do and what is really done). `AGENTS.md` holds the Expo rules and commands and still applies; this file adds the project rules. If they disagree, ask. `docs/ARCHITECTURE.md` explains how things work and `docs/TESTING.md` lists what to run and what the owner tests on the phone.

## 1. What this is

A mobile and tablet app (iOS, iPad, Android) that connects **play, analysis, practice, fitness and club data** for one golfer. Core loop: **PLAY → ANALYZE → PLAN → PRACTICE → MEASURE → ADAPT**. Tagline: **YOUR GAME. DECODED.**

- **Name is not final.** The app is still called "Golf Coach" in `app.json`. "GolfAxis" is the favourite but trademark, domain and store checks are not done. Do not hardcode a new name until the owner approves it. "GolfOS" is taken.
- **Markets:** Hungary first, then Slovakia and Austria. Metric by default. UI in Hungarian and English.
- **Mobile and tablet only.** No desktop or web target.

## 2. Stack (verified in the repo)

Expo SDK 58, React Native 0.88, TypeScript strict. React Navigation (bottom tabs plus native stack, not Expo Router; the Expo Router line in `AGENTS.md` does not apply here). `expo-sqlite` for all data, offline first. `expo-document-picker`, `expo-file-system`, `fflate` for CSV and XLSX import. `expo-localization` for language and units. `expo-sharing` for saving the backup file.

Layout: `src/domain` pure logic (no React), `src/db` SQLite access, `src/i18n` text, `src/screens`, `src/components`, `tools` (course extractor, baseline generator, logic checks). Keep logic out of screens. `docs/ARCHITECTURE.md` describes every module, table and rule in detail; read it before changing storage, the coach or the range code.

Before using any Expo or React Native API, check the docs for SDK 58 as `AGENTS.md` says. Do not trust memory.

## 3. Rules that must not be broken

**Distances.** Stored in **metres** everywhere (feet on the green are also stored as metres). Convert only for display and input, through `src/domain/units.ts` and the helpers in `useI18n()` (`len`, `short`, `parseLen`, `parseShort`). Never store yards. Never add a literal `yd`, `ft` or `m` to a translated string; use the `{m}` and `{unit}` parameters.

**Migrations.** Changing stored data needs a one-time, transactional migration with a kv flag, like `migrateToMetres` in `src/db/index.ts`. Never delete or rewrite user data silently. Old saved plans hold plain text, so keep reading them.

**Text.** Every visible string is a key in `src/i18n/en.ts`, `src/i18n/courses.ts` or `src/i18n/gym.ts` (gym exercise cards). English is the source. Hungarian must have the same keys (the types enforce it). Decimal comma in Hungarian. Stored coach messages are language-neutral `Msg` objects, translated when shown; never store translated text.

**Honest analytics.**
- Every reason the coach shows (`Msg` keys `sig.*`, `gymwhy.*`, `plan.*`) must come from the player's own data or the player's own words. When nothing supports a reason, show none. Thresholds live in `SIGNAL_RULES` (`src/domain/signals.ts`) and are rules of thumb; do not describe them as validated. Before/after comparisons (`progress.ts`) never claim the drill caused the change.
- The strokes-gained baseline in `src/domain/strokesGained.ts` comes from tables the owner supplied (from the Kaggle dataset "PGA Tour strokes gained baseline values" by evancallaghan; the page could not be opened, so its licence and the origin of its numbers are unchecked) (`tools/baseline/*.csv`, loaded by `tools/make_baseline.py`). Their source and licence are **not confirmed** and they look tour-level. The review screen says so. Do not remove that notice or present the numbers as official until the source and licence are confirmed or the table is replaced with licensed or validated data.
- The coach is rules based and uses only the player's own data. Do not call it AI-generated analysis, and do not invent a recommendation without data behind it.
- Handicap figures are **estimates**. The official index comes from the federation.
- Imports keep original values; mishit filtering is visible and reversible. Never read missing values as zero.

**Course data.** A course can also be added by CSV or Excel import (`courseFromGrid`, layout in `src/domain/courseImport.ts`, example file from the Add course screen), or by typing whole rows of pars, stroke indexes and lengths. An import only fills the form; the player checks it and `validateCourse` still runs on save. Courses live in `src/domain/courses.ts` (built in) and the `courses` table (user added). Validate with `validateCourse` before saving. Built-in courses refresh on every start. Hencse National is included with the owner's go-ahead. The Hungarian federation (MGSZ) course data is used with the federation's permission. They asked for **no credit** (it is common knowledge and free for anyone to use), so the app shows no source line. Keep adding courses only from the federation's published pages, and check every course against its printed tee totals before saving.

**Round screen.** Score first: the strokes per hole live in the `hole_scores` table and are what the review, the Play list and the Home average show. Shot-by-shot data is optional, per hole, and when shots are saved the hole score is set to the shots plus penalties. A hole whose last shot is "holed" takes no more shots. Rounds before this had no hole scores; their scores are derived from holed-out shots. A round is `open` until Finish round (`roundstate:<id>` in `kv`); do not auto-close rounds. Saved shots can be edited by tapping them (`updateShot` moves the next shot's start too); a typed 0 as the distance to the hole means holed (only for the last shot of the hole). A round with every hole scored offers Finish (open) or Edit round (done), never Continue; Continue is only for a round left unfinished. Rounds can be deleted inside the round, in the review, and by swiping a past round. Scorecard colours and shapes come from `scoreKind` (`src/domain/scoreKind.ts`); with no known par no colour is guessed. A round exports as CSV (`src/domain/roundExport.ts`, metres, empty cell = not recorded). The round board (`roundBoard`) and the per-hole history (`holeHistory`, earlier rounds on the same course, patterns only with 2+ supporting rounds) use only recorded data: missing is never zero and never a guessed par.

**Round import.** Golfigo rounds come in by pasted text only (`src/domain/golfigoPaste.ts`, `ImportRounds` screen): the player copies the page text and pastes it; the app reads it on the phone, shows a preview and saves only what the player confirms. Two ways in: the Golfigo login window (`GolfigoWeb`: the player logs in on Golfigo's own page inside the app, private mode, only golfigo.com pages, nothing is read until the player taps READ THIS PAGE; owner approved the connection 2026-12-24, the federation's own permission is still to be asked) and pasted text. Never store or read the player's password, never read pages in the background, never fetch Golfigo from this build environment (the site's bot check blocks it, do not get around it), never guess a missing score. Imported scores are the page's gross scores. The same preview also takes a CSV or Excel file (`src/domain/roundImport.ts`, wide or long layout, headers in English, Hungarian or German). A par mismatch with the app's course never blocks a round: the player sees the differing holes and may import scores only (not linked to the course, so no net). Team formats (scramble and the like) are not recognised yet; they must not count in personal stats once handled.

**Drill library and form pictures.** 140 drills (20 per shot type: driver, woods, irons, pitching, chipping, sand, putting) are generated from `tools/drills/*.py` by `tools/make_drills.py` into `src/domain/drillsMore.ts` and `src/i18n/drillsMore.ts`: never edit the generated files. Form pictures (`src/domain/formCues.ts`, `FormCheck`) exist for one exercise (Romanian deadlift) as a pilot; they are drawn by us, not coach reviewed, and no more are added until the owner judges the style. Gym cards link to MuscleWiki only for exercises whose exact page the owner confirmed (`src/domain/muscleWikiSlugs.ts`; the rest are listed in `docs/MUSCLEWIKI_TODO.md`).

**Shot details.** Optional fields (`missDir`, `offline`) must stay optional: a missing value means "not recorded", never zero or "fine". Putting numbers count only holes and putts the player actually recorded (`src/domain/greens.ts`, pure functions). Add shot columns only with a check-then-ALTER migration like `addShotDetailColumns`.

**Lies.** `tee, fairway, firstcut, rough, fringe, sand, recovery, green, holed, penalty`. `recovery` means trouble (trees, bad lie, forced sideways play); it is not a chip. A chip is a short shot from near the green from any lie. Short-game shots are chip, pitch, flop and bump and run; they are different shots, so the player marks the type (`kind`, optional, offered for non-putter shots off the green within about 50 yards) and the stats count them apart. The club for the next shot is suggested from the player's own data (`src/domain/clubSuggest.ts`: median carry from range sessions with at least 5 shots, else the latest saved club distance); it is shown as a suggestion with its source, never forced, and nothing is suggested when no club is within about 12% of the distance, on the green, or off a par 4 or 5 tee. Shots without a type inside 30 yards still count as short game and are shown as unmarked. A putt is only a shot that starts on the `green`: a putter shot from the fringe or elsewhere off the green is counted separately and never in putts per hole. Strokes-gained values exist for every lie; first cut, fringe, recovery and penalty have no table column and use fixed offsets on top of the fairway values.

**Profile.** One profile, edited in `ProfileForm` (first run and Home > Profile and backup). Self-reported fields (`weaknesses`, `faults`, `gymWishes`, `injuries`, `handedness`) are optional; missing means "not told". The coach uses self-named weaknesses only while there are no rounds, and says so. Injuries add a caution note and leave out gym exercises that load that area; never prescribe through pain or give medical advice. `equipment` and `gymLevel` are optional too (not told: the Gym switch decides the kit, no exercise is hidden by level).

**Backup.** `BACKUP_TABLES` in `src/domain/backup.ts` lists every table that is saved. **A new table must be added there, to `src/db/backup.ts` (its `ensure…` call) and to `docs/ARCHITECTURE.md`.** Restore replaces the device data in one transaction. Built-in courses are not saved.

**Range sessions.** Stored in metres, km/h, degrees and rpm. Side and sidespin positive = right, path positive = in-to-out, face positive = open; keep the file's sign. Missing values stay null. Import units (carry, sideways, speed) are chosen by the player and shown; never assume silently. Mishits are set aside (`excluded`), reversible, never deleted without a confirm.

**Progress.** Percentages and up/down arrows come only from the player's own drill logs and rounds (`src/domain/drillProgress.ts`): last three sessions against the three before, never a claim of cause, no arrow without enough attempts. Targets are the player's own (kv `drilltarget:<id>`); the suggested defaults and the basics drill per shot type are rules of thumb, not validated standards, until a coach confirms them.

**Drills and gym cards.** Every drill carries tags (`Fault` or `Pattern`), a dose and text for name, goal, steps, rule and setup in both languages. `tools/run_checks.sh` fails if any text is missing. New drill and gym text needs review by a qualified coach before it is called reviewed. Do not add video links without real clips from the owner. Setup pictures live in `src/domain/drillDiagrams.ts` (pure data, checked); a drill with no floor layout gets none.

**Forms and keyboards.** Number fields use the `Field` component or `doneBarProps` so the iPhone number keyboard gets a Done bar (it has no Done key). New screens use `Screen` from `src/components/ui.tsx`, which handles the status bar and the keyboard. Long lists of choices use `Select` (drop-down with search), not rows of chips.

**Safety.** Gym text is general guidance, not medical advice. Never prescribe through pain. Keep the safety line on gym screens.

**Privacy.** Data stays on the device. Do not add network calls, analytics, cloud AI or accounts without owner approval. The Golfigo login window loads golfigo.com pages in a WebView (owner approved 2026-12-24). The outward links are "Request a course", which opens the player's mail app with a message to info@playbyplay.hu (owner approved; the app sends nothing itself and the message holds only what the player typed about the course), and "See it on MuscleWiki" on each gym card, which opens the browser on a search for that exercise's English name (owner approved 2026-12-16; the app sends nothing itself, and the clips are MuscleWiki's, not ours). Embedding their clips in the app needs a paid plan and a server of the owner's own and is a later option, not built. Never commit secrets. Do not put the owner's personal details in code, commits or requests to outside services.

## 4. Working method

1. Read this file and `MANIFEST.md`. Check the repo state.
2. Do clear, reversible work without asking. Ask only for product direction that is genuinely open, anything that costs money, or anything destructive or public.
3. Build the whole slice: logic, storage, screen, text in both languages.
4. Run **before saying done**: `npx tsc --noEmit`, `npx expo lint`, an export bundle (`npx expo export --platform android --output-dir <tmp>`), and `bash tools/run_checks.sh` (add a check for every new rule in `tools/checks/logic.test.ts`). Report exactly what was and was not run.
5. Update `MANIFEST.md` with evidence only. Do not mark anything `VERIFIED` without a test or a confirmed run on a device.
6. End with: delivered, verified, not verified, next.

Never claim a feature works because it compiles. Never claim device or phone testing that was not done.

## 5. Delivery in this environment

Work on branch `claude/dreamy-allen-elqlqt`: commit, then `git push -u origin claude/dreamy-allen-elqlqt`. Do not push to other branches, and do not open a pull request unless asked. The owner merges into `main` on GitHub.

- If the working folder has no `origin`, do not add one by hand if that is refused. Say so, and either send the changed files to the owner or ask them to start a session from the repository. Earlier sessions had to push file by file through a GitHub tool; that is no longer available.
- **Always verify after pushing:** compare changed files with the remote copy using `gh api -H "Accept: application/vnd.github.raw" repos/<owner>/<repo>/contents/<path>?ref=<branch>` and `cmp` (reading works; writing through `gh api` is blocked). Typing long files by hand once produced wrong Hungarian words, so generate data from source files with a script where possible.
- Never commit deletions you were not asked for; the folder can be out of date. Fetch first and compare with the remote.
- The owner runs the app on Windows from a git clone (`Documents\GitHub\gulfanalizalopp`): keep `npx expo start` running, `git pull` in a second window, the phone refreshes. `npm install` and `--clear` only when `package.json` changed, and say so in your message. A ZIP download also works. The `assets/` folder (Expo's default placeholder icons) is in the repository, so nothing needs copying.
- Test findings come from the owner's phone as screenshots. Fix what they show, say what you changed, and do not claim it works until they confirm.

## 6. Adding Hungarian courses

The federation's Golfigo site blocks automated reading, so do not fetch it. The owner saves two pages per course in a browser (`Ctrl+S`): the holes page (tab "Szakaszok") and the tees page (tab "Elutok", with SR, CR and length). Then:

```bash
python3 -I tools/golfigo_extract.py HOLES.htm TEES.htm --id <slug> --name "<Course name>"
```

The script prints the course code and checks that every tee's hole lengths add up to the printed total, every hole has a length for every tee, and the stroke indexes are valid. If a check fails, do not add the course; ask the owner for the right page (a duplicate or wrong-course file is the usual cause, check the title inside the file). Paste the block above `BUILTIN_COURSES` in `src/domain/courses.ts`, add the constant to that list, run `npx tsc --noEmit`, and add a log line to `MANIFEST.md`. A 9-hole course uses half of the 1-18 stroke index scale and a 9-hole rating (about 35); validation allows this. The federation asked for no credit, so no source line is shown.

## 7. Design

Dark first (navy and slate with lime or emerald accent) plus a light mode for use in sun. Large touch targets, readable on a course in daylight, one clear next action per screen. Every button must do something; no placeholder charts. Include empty, error and offline states. Keep the four tabs: Home, Play, Training plan (Edzésterv: this week's plan, Range with sessions and club distances, Gym) and My Game (rounds: overview and trends); add features inside them before adding tabs. The owner merged Coach and Fitness, and moved Range out of My Game, on 2026-12-13.

## 8. Not built yet (do not imply otherwise)

Swing video and video links (the MuscleWiki link on gym cards is the only video link), GPS and maps, accounts and sync, cloud backup (the backup is a file the player saves), real AI coaching, a licensed or validated strokes-gained baseline (the current tables are unverified), more Hungarian courses beyond the nine built in, reading photos, PDFs or screenshots of scorecards (planned, not started: the course import takes CSV or Excel only; round import takes the Golfigo login window, pasted text or a CSV/Excel file, no screenshot reading; the options are on-phone text recognition in a custom build off Expo Go, recommended, or a cloud reader which needs the owner's approval under the privacy rule), team formats such as scramble kept out of personal stats, in-app animated drill clips (only the experiment in `tools/animation-lab/drill-video`), PDF and photo import of launch-monitor reports, handedness mirroring, pin position and up-and-down counts, deleting a shot from the middle of a hole (editing any saved shot works; only the last can be undone), automated tests of screens and SQL. Logic checks exist in `tools/checks/`. See `MANIFEST.md`.
