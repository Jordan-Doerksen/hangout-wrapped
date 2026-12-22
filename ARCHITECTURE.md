# ARCHITECTURE — hangout-wrapped

The map. `DECISIONS.md` says why; this file says where.

## The flow

```
Discord (GET only)
   │
   ▼
scripts/scan.js ─────────────► data/<year>/messages/<channel>.jsonl, scan.json, members.json
scripts/scan-reactions.js ───► data/<year>/reactions.jsonl     (optional: who gave each reaction)
   │
   ▼
scripts/stats.js ────────────► out/<year>/stats.json           (pure: no network)
   │
   ▼
scripts/build.js ────────────► out/<year>/hangout-wrapped-<year>.html, out/<year>/posts/*.txt
   │                            and a copy of both in Downloads
   ▼
scripts/check-page.js ───────► PASS or FAIL lines, pictures in out/<year>/check/
   │
   ▼
scripts/publish.js ──────────► docs/<year>/index.html, docs/index.html   (tracked; live after a push)
```

Only the two scan scripts use the network. Each script runs once and stops. Nothing sends, posts,
reacts or edits: `lib/discord.js` has one method, `get`. No script commits or pushes.

**The year.** Every script loads its settings through `lib/year.js`. `year` in `config/wrapped.json`
is the default; `--year 2027` overrides it for one run. The year sets the window, the file names and
the two folders `data/<year>/` and `out/<year>/`.

**The public site.** `docs/` is the only folder with built output in the repository. GitHub Pages
serves it from `main` with no build step. `docs/index.html` is rewritten by each `publish` from the
year folders it finds.

## Domains

| Folder | What it owns | Config |
|---|---|---|
| `scripts/` | The six commands. Each prints one summary line that starts with `SCAN DONE`, `REACTIONS DONE`, `STATS DONE`, `BUILD DONE`, `CHECK DONE` or `PUBLISH DONE`. | `config/wrapped.json` |
| `lib/year.js` | The year of a run: window, file names, folders. | `year`, `yearStartOffset`, `output` |
| `docs/` | The public site: one folder for each year and the list of years. Written by `publish` only. | — |
| `lib/discord.js` | The reader: GET only, one request at a time, a fixed gap, a wait on a rate limit. | `apiBase`, `timeoutMs`, `requestGapMs`, `rateLimit*` |
| `lib/env.js` | Reads `BOT_TOKEN` and `GUILD_ID` from Johnny's `.env`. Prints neither. | `envFile` |
| `lib/text.js`, `lib/clock.js` | Small pure helpers: words, links, emoji, laughs, shouts; local hour and weekday. | `timezone` |
| `lib/stats.js` | `compute()`: messages in, numbers out. A number below its threshold is `null`. | `thresholds`, `hours`, `laughs`, `swears`, `gifHosts`, `ignoreLinkHosts`, `hostAliases`, `johnnyNames` |
| `lib/awards.js` | `assign()`: numbers and rules in, award winners and lines out. | `config/awards.json` |
| `lib/render.js` | `page()`: one HTML string. Inline CSS, no script. | `config/skin.json` |
| `lib/posts.js` | `all()`: the draft posts as text. | `postMaxChars`, `maxAwardsInPost` |
| `lib/log.js` | One JSON line for each event in `logs/wrapped.log`. No message text, no token. | — |
| `tests/` | `node:test`. A made-up server in `tests/fixture.js`; no real message. | — |

## Data on disk

All of this is gitignored. It holds what people wrote. `<year>` is the year of the run.

| File | Holds |
|---|---|
| `data/<year>/messages/<channelId>.jsonl` | One message a line, slim: id, channel, time, author, text, attachments (type only), reaction counts, reply target, edit time. |
| `data/<year>/scan.json` | Server name, window, channels read, channels that could not be read, counts. |
| `data/<year>/members.json` | The member list: id, names, bot flag, join date. |
| `data/<year>/reactions.jsonl` | One reaction a line: message id, author id, emoji, the ids of the givers. |
| `data/hidden-words.json` | Words and prefixes that never show in a word list. Reviewed by hand. One list for every year. |
| `out/<year>/stats.json` | Every number the page and the drafts use. |
| `out/<year>/hangout-wrapped-<year>.html` | The page. |
| `out/<year>/posts/*.txt` | The drafts. One file is one Discord post. |
| `out/<year>/check/*.png` | Pictures from the page check. |

## Rules the code holds

- **Who is a person.** A message counts for a member when the author is not a bot, the message is not
  from a webhook, and its type is a normal message or a reply. Bot messages are counted apart.
- **Null means "not enough data".** `lib/render.js` and `lib/posts.js` leave out a `null`. An award
  or a line whose template needs a missing number is dropped (`fill()` in `lib/awards.js`).
- **Time.** Every hour, weekday and date is in `config/wrapped.json` `timezone`.
- **Names are data.** The page HTML-escapes every name. A draft breaks `@` and `<` so a name cannot
  ping, and escapes markdown.
- **The build refuses** a page that holds a script, an external file or a web address, and a draft
  that is longer than 2000 characters or holds a ping.

## To change

| To change | Edit |
|---|---|
| A joke, an award, a minimum | `config/awards.json` |
| The year, the time zone, a threshold, the swear or laugh list | `config/wrapped.json` |
| A word that must not show | `data/hidden-words.json` |
| A colour or a font | `config/skin.json` |
| The page layout | `lib/render.js` |
| A draft's wording | `lib/posts.js` |

After a config change, run `stats`, `build`, `check-page`, then `publish`. A new scan is needed only for new messages.
