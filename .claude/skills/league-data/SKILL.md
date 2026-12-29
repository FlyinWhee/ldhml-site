---
name: league-data
description: Load or update the league's data in the LDHML tools (teams, rosters, captains, salaries, ratings, shirt numbers, caps, birth years) from one of the league's Excel files or from a sentence of the owner ("Punishers is confirmed", "move X to the Jets", "here is the new Inscription file"). Use it for every change of live season data that does not go through the admin pages.
---

# Update the league's data

The live database is the truth of the platform. This skill changes it from a file or a sentence, in the same way each time.
The owner is not a developer: answer in short sentences, show names and values, no SQL and no JSON.

## The rules
1. **Only a file the owner gave.** Never look for one (never the Downloads folder). Put it in `private/league-files/<year>-<season>/` (git-ignored), next to the older ones; keep the old file.
2. **Show the differences first, write after a yes.** One yes covers one plan. A question left open is not in the plan.
3. **A correction made in the admin is safe.** If the file did not move and ours did, ours stays. If both moved, show both values: the owner chooses.
4. **Nobody is removed without a yes**, and no team.
5. **A salary in place is curated by hand by the league.** The rating scale (`tools/public/shared/scale.js`) only suggests a salary for a player who has none. Never compute a salary over one that is there.
6. **No prices, no payments** (owner, 2026-12-29: "need to confirm things"). The amounts of the file are not read; what a new player owes stays empty.
7. **A draft that runs is closed to this tool.** It refuses. On the draft night every change goes through the presenter or the admin.
8. **Nothing personal in git:** no name of a real player in the code, the tests, the docs or a commit message.
9. Never write SQL by hand for season data. The changes go through the admin's own code (its checks, its journal), on a private copy first.

## From a file
```
node build.mjs                                   # the code and the data the copy uses
node --no-warnings tools/scripts/league/data.mjs plan --season hiver-2027 --file "private/league-files/2027-hiver/<file>.xlsx" [--leagues 3v3-a,3v3-b]
```
- It reads the Inscription workbook (teams, players, captains in yellow, NBHPA no., rating, salary, the colours of the sheet ÉQUIPES, the sign-ups of the draft leagues) and the Alignement workbook (shirt numbers). Birth years come from the Google Form: the import page of the admin reads them.
- `plan` writes nothing live. It lists: **CHANGES**, **NEW PEOPLE**, **KEPT** (our corrections that stay), **QUESTIONS**, and what moved on the copy, table by table.
- Two versions of a team side by side: the right one counts. `--left 4v4-b:chiefs` takes the left one.

**Questions.** Settle what is certain yourself (the same team as last season and the same name with one letter changed is the same person); ask the owner for the rest. Write each answer in `private/league-files/<year>-<season>/choices.json`, then plan again:
`"who|<key>": 751` (our person), `"L0123"` (a person of the stats site) or `"new"`; any other key: `"file"`, `"ours"`, or a value. An answer serves once, except who somebody is.

**Then** tell the owner in a few lines: how many changes, the ones that matter (moves, captains, salaries), the questions. End with one question for the yes.
```
node --no-warnings tools/scripts/league/data.mjs apply private/updates/<stamp> --yes
```
`apply` makes a backup, does the same changes on a fresh copy, stops if the result is not the one shown, writes, reads the live database again and checks each row. It keeps the values of the file as "the last time" (`baseline.json`).

## From a sentence
Write the changes in a JSON file in the scratchpad, then `plan --season <key> --do <file>`, show, get the yes (the sentence itself is the yes when it leaves no doubt), `apply`. The words (`tools/scripts/league/changes.mjs`):
```
[{ "do": "confirm", "league": "4v4-b", "team": "Punishers", "maybe": false },
 { "do": "on", "league": "3v3-b", "team": "Jets", "player": "Full Name", "pos": "s" },      moves the player there; "nid", "sex", "salary", "captain", "year" too
 { "do": "off", "league": "3v3-b", "player": "Full Name", "out": true },
 { "do": "salary", "league": "3v3-b", "player": "Full Name", "value": 6 },                   "pos": "g" for a goalie
 { "do": "captain", "league": "3v3-b", "player": "Full Name" }, { "do": "number", "league": "3v3-b", "player": "Full Name", "value": "14" },
 { "do": "rating", "player": "Full Name", "pos": "s", "cote": "H10B", "salary": 8 }, { "do": "person", "player": "Full Name", "year": 1990 },
 { "do": "merge", "player": { "id": 12 }, "same": { "id": 34 } },      two records of one person: 12 stays and takes the NBHPA no., the site id and the missing ratings of 34, which goes
 { "do": "team", "league": "3v3-b", "name": "New Team" }, { "do": "rule", "league": "3v3-b", "salary_cap": 40 }]
```
A person nobody knows yet: `"player": { "new": true, "name": "Full Name" }`. A name that is not ours stops the plan and gives the close ones.

## See what is there
`data.mjs show --season hiver-2027 --leagues vintage`: teams, players, captains, salaries, numbers.

## After
Say what is live, what is still missing (captains, salaries, birth years), and the questions for the league. If a new kind of sheet or column appears, change `workbook.mjs` and `tools/test/test-data.mjs` (invented people).
