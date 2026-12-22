# ARCHITECTURE — hangout-wrapped

The map. `DECISIONS.md` says why; this file says where.

## The flow

```
Discord (GET only)
   │
   ▼
scripts/scan.js ─────────────► data/messages/<channel>.jsonl, data/scan.json, data/members.json
scripts/scan-reactions.js ───► data/reactions.jsonl            (optional: who gave each reaction)
   │
   ▼
scripts/stats.js ────────────► out/stats.json                  (pure: no network)
   │
   ▼
scripts/build.js ────────────► out/hangout-wrapped-2026.html, out/posts/*.txt
   │                            and a copy of both in Downloads
   ▼
scripts/check-page.js ───────► PASS or FAIL lines, pictures in out/check/
```

Only the two scan scripts use the network. Each script runs once and stops. Nothing sends, posts,
reacts or edits: `lib/discord.js` has one method, `get`.

## Domains

| Folder | What it owns | Config |
|---|---|---|
| `scripts/` | The five commands. Each prints one summary line that starts with `SCAN DONE`, `REACTIONS DONE`, `STATS DONE`, `BUILD DONE` or `CHECK DONE`. | `config/wrapped.json` |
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

All of this is gitignored. It holds what people wrote.

| File | Holds |
|---|---|
| `data/messages/<channelId>.jsonl` | One message a line, slim: id, channel, time, author, text, attachments (type only), reaction counts, reply target, edit time. |
| `data/scan.json` | Server name, window, channels read, channels that could not be read, counts. |
| `data/members.json` | The member list: id, names, bot flag, join date. |
| `data/reactions.jsonl` | One reaction a line: message id, author id, emoji, the ids of the givers. |
| `data/hidden-words.json` | Words and prefixes that never show in a word list. Reviewed by hand. |
| `out/stats.json` | Every number the page and the drafts use. |
| `out/hangout-wrapped-2026.html` | The page. |
| `out/posts/*.txt` | The drafts. One file is one Discord post. |
| `out/check/*.png` | Pictures from the page check. |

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
| The window, the time zone, a threshold, the swear or laugh list | `config/wrapped.json` |
| A word that must not show | `data/hidden-words.json` |
| A colour or a font | `config/skin.json` |
| The page layout | `lib/render.js` |
| A draft's wording | `lib/posts.js` |

After a config change, run `stats`, `build`, then `check-page`. A new scan is needed only for new messages.
