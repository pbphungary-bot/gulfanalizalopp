# Testing guide

What is tested by machine, what only the owner's phone can test, and how to report findings. Nothing here is marked verified until it was actually run; see `MANIFEST.md` for the status of each feature.

## 1. Automated checks (no network, no phone)

Run from the repository root (on Windows use Git Bash for the `bash` line):

```
npx tsc --noEmit                                           # types (tools/ excluded)
bash tools/run_checks.sh                                   # logic checks, expect "9 checks passed"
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

## 3. Reporting findings

Send screenshots with the shots you entered. The change will be described, and nothing is called working until you confirm it on the device.
