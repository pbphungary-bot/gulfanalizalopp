# Testing guide

What is tested by machine, what only the owner's phone can test, and how to report findings. Nothing here is marked verified until it was actually run; see `MANIFEST.md` for the status of each feature.

## 0. Phone test order (2026-12-25)
After `git checkout main`, `git pull`, `npm install` (new package react-native-webview) and `npx expo start --clear`. In this order, most important first:
1. Round import by paste (3k): the two rounds flagged before (Botaniq 2026-10-17, Zala Springs 2026-08-28), totals from the Score row, the Round stats card, duplicates skipped, tee choice and net estimate.
2. Golfigo login window (3k): does the bot check let it through, does READ THIS PAGE open every round, what does the preview show. Report failures exactly.
3. CSV or Excel round file and the example file (3k); the Date played field when starting a round.
4. Drill library and progress arrows (3i); drill setup pictures (3e).
5. Form check picture and MuscleWiki links (3j, 3h).
6. Older work never confirmed: round screen and score entry (3, 3g), Play flow and courses (3b), Training plan tab (3c), My Game rows (3f), range (2), CSV export, backup and restore.
7. Light mode, iPad, Hungarian text and decimal commas everywhere.
Send a screenshot of anything wrong with a line on what you did last.

## 1. Automated checks (no network, no phone)

Run from the repository root (on Windows use Git Bash for the `bash` line):

```
npx tsc --noEmit                                           # types (tools/ excluded)
bash tools/run_checks.sh                                   # logic checks: expect one 'ok ...' line per group (31 on 2026-12-25) and no AssertionError; the final 'N checks passed' number is not reliable
npx expo lint                                              # needs a network
npx expo export --platform android --output-dir <tmp>      # bundle builds
```

`tools/run_checks.sh` compiles `tools/checks/logic.test.ts` and runs it with node. Groups: backup validation; greens and tee misses; weakness ranking; range import and statistics; **range trends by week**; signals and drill ranking; before/after per drill; drill and gym text in both languages; strokes-gained tables.

**Not covered by machine:** screens, SQL against a real database, the metres migration, course totals (the course extractor checks those when a course is added).

## 2. Phone test: range trends across sessions

Setup: `git pull` while `npx expo start` runs. `package.json` did not change, so no `npm install`.

| # | Do | Expect |
|---|----|--------|
| 1 | My Game > Range with no sessions | "Week by week" card says trends need two weeks with 3 or more shots |
| 2 | One session, 4 shots of one club (path, face, carry filled in) | Still the "needs two weeks" text |
| 3 | A second session in a different calendar week, same club, 3 or more shots | Club chip appears; one row per week with shot count; averages match your own arithmetic |
| 4 | Read the last row | Equals last week minus first week for each column |
| 5 | A week with fewer than 5 shots of a value | Value ends in `*`; the note below the table explains it |
| 6 | A week with only 2 shots of a value | That cell shows `–` |
| 7 | Leave path empty on some shots | They do not pull the path average toward zero |
| 8 | Set a shot aside as a mishit, open My Game > Range again | Averages shift; put it back and they return |
| 9 | Switch metres/yards, then Hungarian | Carry converts; decimal comma; text in Hungarian |
| 10 | Narrow phone | Five columns still readable (the likeliest layout problem) |

Known gap: a new session always takes today's date, so two different weeks cannot be made in one sitting without older data (a restored backup or an imported older session). An editable session date is the proposed fix.

## 3. Phone test: score entry and rounds

| # | Do | Expect |
|---|----|--------|
| 1 | Add 3 shots on a hole, tap shot 2 | Form opens as "Edit shot 2" with its values; Save changes updates the line; the next shot's start distance follows |
| 2 | Edit a penalty | The hole score changes to shots plus penalties |
| 3 | Try 0 as the finish distance on shot 1 of 3 | Save disabled and a message says a shot that is not the last cannot end in the hole |
| 4 | New shot, type 0 as the finish distance | Hole is complete, screen jumps to the top |
| 5 | Scroll down, tap Undo last | Screen jumps to the top |
| 6 | Score a birdie, par, bogey, double on a rated course | Hole strip: red circle, plain, blue square, double square; eagle: gold double circle |
| 7 | Same on a manual round without shots | No colours until the par is known (shots saved on that hole) |
| 8 | Score all holes, press Finish | Review shows Edit round, not Continue; Edit round opens the round, button says Save changes |
| 9 | Leave a round after 13 holes, open it from Play | Card says "13 of 18 holes scored", button Continue round |
| 10 | Two rounds in progress | Swipe sideways between their cards; hint shows "Round 1 of 2" |
| 11 | Swipe a past round left, tap Delete, Cancel, then Delete | Row slides back on Cancel; round disappears on Delete |
| 12 | Delete inside a round and from the review | Confirmation, then the round is gone |
| 13 | Review > Export round (CSV), open in Excel or Sheets | One row per shot, distances in metres, empty cells where nothing was recorded, accents correct |

## 3b. Phone test: Play flow, courses and club suggestion

| # | Do | Expect |
|---|----|--------|
| 1 | Play > New round | No "Add a course" button; an underlined link "Can't find your course? Add it" sits under the Course field, and the course list also ends with "My course isn't listed: add it" |
| 2 | Tap the link, or pick that list entry | Add course opens |
| 3 | Add course > Request a course by email | Mail app opens, to info@playbyplay.hu, course name and country filled in |
| 4 | Get an example file, share it to yourself, edit a few numbers, Import CSV or Excel | Form fills with 18 holes and 3 tees; add a name and save; the course appears in the list |
| 5 | Import with the wrong length unit selected | Lengths are off by about 9%, so check the unit chip before importing |
| 6 | Import a file without a `hole` header | A clear message, nothing changes |
| 7 | Type pars as "4 4 3 5 ..." and press Fill in; try one number too few | Pars fill; the short row shows "Type exactly 18 numbers" |
| 8 | Round with range data (7i and 9i, 5+ shots each): shot from about 140 m on the fairway | 7i is pre-selected, a grey line says it comes from your range data; tapping another club changes it |
| 9 | Shot on the green; off a par 4 tee; 25 m from the green | Putter; Driver; no suggestion |
| 10 | No range data and no saved club distances | Nothing is suggested, the old defaults stay |

## 3c. Phone test: Training plan tab

| # | Do | Expect |
|---|----|--------|
| 1 | Open the app | Four tabs: Home, Play, Training plan (Edzésterv), My Game; no Coach or Fitness tab |
| 2 | Training plan > This week | The plan, signals and sessions as the Coach tab showed them; tapping a session still opens it |
| 3 | Home > the plan buttons | They open the Training plan tab |
| 4 | Training plan > Range > Sessions, then Club distances | Your range sessions (with the weekly trend card) and your club distances, as before |
| 5 | My Game | Only Overview and Trends |
| 6 | Gym: start a rest timer, switch to This week and back | The timer and typed sets are still there |

## 3e. Phone test: drill setup pictures
Open Training plan > This week > a day with a drill (or any drill card). Under the goal there should be a small top-view picture of the setup (14 of 17 drills; hip wall, slow tempo and stable base have none, on purpose). Check on iPhone and iPad, dark and light, English and Hungarian: shapes sit inside the panel, labels are readable, distances show your unit (m/yd, m/ft) and match the text below. Tell me which drill picture looks wrong or unclear.

## 3f. Phone test: My Game sections
My Game > Overview shows seven closed rows that should fit on one screen: Strokes gained, Tiger 5, Off the tee, Approach, Around the green, Putting, Drill success. "Did the drills help?" is now at the bottom of Training plan > This week (closed row). Each has a one-line summary (or "Not enough data yet"). Tap a row: it opens; tap again: it closes. Check iPhone and iPad, dark and light, English and Hungarian. Tell me if a summary is wrong or a section is still too long.

## 3g. Phone test: round screen scoreboard
Open a round with a course and tee. Check: no course name beside "Hole n"; the Par / SI / length pill sits at the right end of the "Hole n" line in your tee's colour (black and white tees get an outline so they stay visible, dark and light mode); the board looks like an old hand-operated scoreboard (off-white board, dark green frame, ruled cells, serif numerals) with a scorecard under it laid out like a major's (rows Hole, Par, Score; nine holes per row; tap the score cell to open that hole; under par red with a circle, over par with a square, double ring for eagle or double bogey or worse; the current hole's number on a green cell). The fairway, green and putt numbers are small, the scores large, and shows TODAY (to par; under par is always red), THRU (holes) and TOTAL, with fairways, greens and putts per hole only when you recorded them ("-" otherwise); "Your trends here" is a closed row with a golf tee as its mark (striped bamboo tee lying down when closed, upright with a ball when open; all closed rows in the app use it) (first time: "First time here"; after 2+ earlier rounds on the same course it lists repeated patterns only); Save shot scrolls back to the club row; Ball is in the hole (button, or a typed 0 as the distance) scrolls to the top and moves on to the next hole (on the last hole it stays), Undo last scrolls to the top; two smaller buttons Previous hole and Next hole sit under the score (Previous is greyed out on hole 1); the selected hole shows dark green on its number, mid green on its par and light green on its score; a holed shot reads "Putter into the hole"; the shot count appears only in the list.

## 3h. Phone test: MuscleWiki link
Exact pages exist for three exercises only (side plank, deadlift, Romanian deadlift: the button opens that exercise's own MuscleWiki page); every other card opens a search. `docs/MUSCLEWIKI_TODO.md` lists the rest.

Training plan > Gym, open any exercise card (or the library). At the bottom there is "See it on MuscleWiki" with a note that it opens in the browser. Tap it: the browser opens a search limited to musclewiki.com for that exercise's English name. Check that it opens and the first result is that exercise. If the result is wrong for some exercises, send me the names.

: My Game, Clubs and range session

| # | Do | Expect |
|---|----|--------|
| 1 | My Game > Overview | One strokes-gained card with the four categories, then Tiger 5, putting and greens, drill success, before/after; no repeated numbers |
| 2 | Training plan > Range > Club distances | A table of clubs with carry, spread, smash and source ("range 8", "saved" or "few shots 3") |
| 3 | Tap a club in the table | A week-by-week card for that club (or a note that it needs two weeks); tap again to close it |
| 4 | Scroll down | Saved distances: add, import and history work as before |
| 5 | Open a range session with shots | Info card with an editable date, then the summary table; tapping a club opens its full card |
| 6 | Change the date to last week (2026-12-06 style), Save goal and notes | The session moves in the list; a date like 2026-02-30 is refused with a message |
| 7 | Tap Add shots by hand / Import a file | The form opens under the buttons; tapping the same button closes it |
| 8 | Create a new session | The entry form is already open |
| 9 | Two sessions in different weeks (use step 6), same club, 3+ shots each | Club table > that club shows both weeks |

Known limits: the swipe rows use a horizontal scroll view, not a gesture library, so they may feel slightly different from native swipe rows. Delete in the middle of a hole's shots is not offered (edit the shot, or undo the last).

## 3i. Phone test: drill library and progress arrows
Training plan > This week > BROWSE ALL DRILLS. Seven chips (driver, woods, irons, pitching, chipping, sand, putting), 20 drills each; tap a drill to open it. Check: counts on the chips, the setup picture, the text in both languages. At the top, "Progress by area" shows an arrow and a percentage only after enough logged attempts (5 per window, last three sessions against the three before); with no logs it says there is not enough data, which is correct. In a drill, set your own target, log sessions, and check that the arrow and the "back to basics" suggestion appear only when the rules in CLAUDE.md say so. Tell me if a number looks wrong; the default targets are rules of thumb, not validated.

## 3j. Phone test: form check picture (pilot)
Training plan > Gym > Romanian deadlift (the only exercise with it so far). At the top a side-view figure alternates between a wrong and a right position with the cues back, bar, hips, neck; tap to stop on one. Judge: does it explain the lift better than the text, and is the style right, or do you want 3D or video instead? Not coach reviewed.

## 3k. Phone test: past rounds and Golfigo import
Play > IMPORT ROUNDS. Four ways in, same preview:
1. LOG IN TO GOLFIGO AND READ MY ROUNDS (needs `npm install` once, package react-native-webview): log in on Golfigo's page, open your results, tap READ THIS PAGE; the app clicks every collapsed round open, waits, reads the text. Check: all your rounds show up. If the bot check blocks the window, tell me.
2. Paste: open the results page in the browser, select all, copy, paste, READ SCORECARDS.
3. CSV or Excel file (IMPORT A CSV OR EXCEL FILE; SAVE AN EXAMPLE FILE gives a template): one row per round or per hole.
4. Screenshot reading is NOT built.
Preview per round: date, course, gross total, warnings in red (totals differ from the page, holes without a score, hole count differs), duplicate day and course (skipped by default), tee choice for net and Stableford, include switch. A par mismatch shows the differing holes and the page's pars next to the app's and the round then imports as scores only (off by default, switch it on). Known open problem: two rounds (Botaniq 2026-10-17, Zala Springs 2026-08-28) showed a par mismatch on a course that was the same; send a screenshot of the two par rows. Team formats (scramble) are not handled: switch such rounds off. After import: Play > Past rounds, open one: Round stats card (to par, nines, counts, par 3/4/5 averages, best and worst hole; net and Stableford only with a tee and your handicap, labelled as estimates). Also check the Date played field when starting a round by hand.

## 4. Reporting findings

Send screenshots with the shots you entered. The change will be described, and nothing is called working until you confirm it on the device.
