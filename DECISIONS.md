# DECISIONS — hangout-wrapped

The manifest. Each decision has a rank (LOW, MEDIUM, HIGH), the reason, and where it can be changed.
A later change is a Change Request, recorded in the Change Log at the end.

Page law tier: OPEN

## Core goal

One read-only scan of the Hangout Discord server, one set of statistics for each member and for the
server, and one self-contained HTML page that shows them with friendly teasing. Draft Discord posts
are written to text files. The tool sends nothing.

## Non-negotiable constraints

1. **Read-only.** `lib/discord.js` refuses every HTTP method but GET. The tool has no code that posts,
   reacts, edits or deletes.
2. **Hangout only.** The server is the one `GUILD_ID` names in Johnny's `.env`. The tool never lists or
   reads another server. It never reads a direct message. `scan` stops before the first message if
   the server's name does not contain `expectGuildName` from `config/wrapped.json`.
3. **The token stays secret.** `lib/env.js` reads `BOT_TOKEN` and `GUILD_ID` from
   `..\ask-johnny\.env` and nothing else. The token is never printed and never logged.
4. **Raw messages stay on this PC.** `data/` and `out/` are gitignored. No message text goes to an
   outside service. The built page holds names and numbers and no message text; it is public by the
   owner's ruling (decision 15). Nothing else leaves this PC.
5. **Show nothing rather than something false.** A statistic below its threshold is `null`, and the page
   leaves it out. Absent is not zero.
6. **Friendly teasing only.** Lines are about chat habits. No line is about health, money, family, looks
   or anything a person would not want read to the group. No message text is shown (decision 9).
7. **Nothing runs on a timer.** Each script runs once when it is started.
8. **`prefers-reduced-motion` is law.** Every effect stops, and nothing goes blank.

## Decisions

1. **Location: `C:\projects\bots\hangout-wrapped`, beside the bot.** LOW. A push to `ask-johnny` main
   makes the host pull and restart Johnny, so nothing new goes into that repository.
2. **No packages.** LOW. Node 18+ has `fetch` and `node:test`. `lib/env.js` reads the two keys with
   eight lines of code, so `dotenv` is not needed. There is no `node_modules` folder.
3. **One script for each step.** MEDIUM. `scan` (network, writes `data/`), `scan-reactions` (network,
   optional, reads who gave each reaction), `stats` (pure, reads `data/`, writes `out/stats.json`),
   `build` (reads `out/stats.json`, writes the page and the drafts), `check-page` (measures the built
   page in a headless browser), `publish` (copies the page into `docs/`). A change to a joke or a
   threshold does not need a new scan.
4. **Window: one calendar year, Atlantic time.** LOW. `config/wrapped.json` `year` and `timezone`;
   `--year 2027` on any script overrides the year for one run (decision 16).
   The page states the window and the scan date. Hours and weekdays are in the configured time zone
   for every member; the page says so, because members live in more than one zone.
5. **Channels read: text, announcement and voice-chat channels, their active threads and their public
   archived threads.** LOW. A channel Johnny cannot read is named in the scan output and on the page.
6. **Members: the server member list when Discord gives it, else the authors found in the messages.**
   LOW. The member list needs the Server Members setting on the bot. Without it, a member who wrote
   nothing in the window is not on the page, and the page says so.
7. **Bots are counted apart.** LOW. A bot gets no member card. Johnny's workload is a server statistic.
8. **Awards and lines are rules in `config/awards.json`.** MEDIUM. An award has one winner: the member
   with the best value of one statistic, above a minimum. A line is a sentence a member gets when a
   condition is true. No model writes a line at build time, so the same data gives the same page.
9. **No message is quoted.** MEDIUM. Longest message, first message and most-reacted message show a
   date, a channel and a number, never the text. The first plan was a hand-approved list of message
   ids; it was not built, because no quote was needed for the page to work and a wrong quote costs
   more than a missing one. A quote feature is a Change Request.
10. **Favourite words pass a filter, and the filter fails closed.** LOW. `config/stopwords.json`
    removes common words. `data/hidden-words.json` (gitignored, because it holds names) has `words`
    and `prefixes`; a word in the list, or a word that starts with a prefix, never shows. Hidden:
    slurs and insults, names of real people, words about a group of people, looks, health, money,
    family, religion, sex, death or politics. **Without the file the build shows no word list.** A
    word needs `thresholds.minWordUses` uses. Swear words are counted and never shown.
11. **The drafts are text files.** LOW. `build` writes each to `out/posts/` and copies them to
    Downloads. Each is 2000 characters or fewer; the build fails if one is longer. A draft names a member
    by display name and pings nobody. The server recap ends with a link to the year's public page,
    built from `output.siteUrl` in `config/wrapped.json`; no other draft holds a link.
12. **The page is static.** MEDIUM. All content is in the HTML before any script runs. The page has no
    script. Charts are HTML and CSS bars. Motion is CSS only, inside
    `@media (prefers-reduced-motion: no-preference)`; the rest state of every element is visible.
13. **Links are counted by site.** LOW. A link to Discord's own file servers is not a link
    (`ignoreLinkHosts`). Two addresses of one site are one site (`hostAliases`). A GIF site is a GIF,
    not a link (`gifHosts`). All three lists are in `config/wrapped.json`.
14. **Who gave a reaction is a second, optional scan.** LOW. A message carries the count of each
    reaction, not the givers. `scan-reactions` asks Discord for the givers, one request for each
    emoji on each message. Without its file, "reactions given", "biggest fan" and the Hype Man award
    are left out, and the page says so.
15. **The page is public, on its own GitHub page.** HIGH. The owner's ruling, 2026-12-22, from three
    options (own GitHub page; a password page; his portfolio site). `docs/` on `main` is served by
    GitHub Pages with no build step and no Actions run. `docs/<year>/index.html` is one year;
    `docs/index.html` lists the years. Each page carries a "do not index" tag, and `publish` refuses
    a page without it. **A public page can be cached and copied; it cannot be fully withdrawn.**
    Only the page is published: never message data, statistics or the draft posts.
16. **It runs once a year, started by a person.** LOW. Each year has its own folders, `data/<year>/`
    and `out/<year>/`, so a new year never mixes with an old one. The hidden-word list is shared by
    every year. Nothing runs on a timer: the yearly run starts when the owner asks for it.
17. **MIT licence for the code.** LOW. The pages in `docs/` are not offered for reuse.

## The page (WEB-02, WEB-11)

- **Dominant idea:** a year-end award night for a group chat. Large numbers, one award ribbon per
  card, dry captions.
- **Zones:** (1) cover with the window and the four headline numbers; (2) server recap: the year by
  month, the week-by-hour heat grid, channels, emoji, words, the award list, Johnny's workload;
  (3) a jump list of members; (4) one card per member; (5) notes: what was not read, the time zone,
  the thresholds.
- **Patterns:** stat tile, horizontal bar list, heat grid, award ribbon, member card. Cards are used
  because members are true peers.
- **Skin: "Award night".** Declared in `config/skin.json`: a dark ground, one warm gold accent, one
  cool accent for data. Corner radius 6 px. No pill shape.
- **Generation contract:** one HTML file; inline CSS; no script, no external file, no web font, no
  link to a local path; no element scrolls sideways at any width from 320 px; every hover style on a
  link or a control has a `:focus-visible` twin; member names and all text from Discord are
  HTML-escaped. `build` refuses to write a page that holds a script, an external file or a web address.

## Failure modes (GATE-16)

| Element | The observable that shows it is wrong |
|---|---|
| Scan completeness | `scan` prints a message count per channel; a channel in Discord with messages in the window and a count of 0 here is a defect. |
| Message text | The proof step prints how many of the newest human messages have text. 0 of N with N > 0 means the Message Content setting is off. |
| Statistics | `npm test` runs fixed fixtures with hand-computed answers. A fixture that passes with a wrong hand answer is the gap. |
| Thresholds | A member with 3 messages who gets a "busiest hour" is a defect; the test `thin data shows nothing` covers it. |
| Tone | A line that names anything but a chat habit is a defect. `tests/awards.test.js` scans `config/awards.json` for a short list of barred subjects. |
| Page width | `node scripts/check-page.js` reports a document wider than the screen, and each element that leaves the screen or cuts its text, at 375 px and 1280 px. Any hit fails. |
| Reduced motion | The same check, with reduced motion emulated, counts effects (expected 0) and invisible elements (expected 0). |
| Word lists | A slur, a name or a barred subject in a word list is a defect. The list is reviewed by hand after each scan; the test `word lists: none without a reviewed list` covers the fail-closed rule. |

## Open questions

| # | Question | Owner |
|---|---|---|
| 1 | Which drafts are posted, and to which channel. Each post needs the owner's typed word. | Owner |
| 2 | Answered 2026-12-22: public, on its own GitHub page (decision 15). | Closed |

## Change log

- 2026-12-22 — First version. Decisions 1 to 12.
- 2026-12-22 — After the first scan: decision 9 changed from hand-approved quotes to no quotes;
  decision 10 made fail-closed with prefixes; decisions 13 and 14 added; the server-name guard added
  to constraint 2; `check-page` added to decision 3.
- 2026-12-22 — The owner's word: a git repository, a public page, and a run every year. Decisions
  15, 16 and 17 added; decision 4 changed from a fixed window to a `year` setting; `publish` added to
  decision 3; constraint 4 states what is public; open question 2 closed.
- 2026-12-22 — The owner's word: the server recap draft carries the link to the public page
  (decision 11).
