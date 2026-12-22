# hangout-wrapped

A year-end recap of the Hangout Discord server: who talked, when, how much, and about what. One page,
one card for each member, and a set of draft posts.

It reads. It does not send. There is no code in it that posts, reacts, edits or deletes.

## What it makes

- `hangout-wrapped-2026.html` — one self-contained page. Server recap, the awards, a card for each
  member. No script, no external file. Works at phone width. Stops moving when the viewer's system
  asks for reduced motion.
- `hangout-wrapped-2026-posts\` — draft Discord posts as text files: a server recap, the awards, and
  one for each member. Each is 2000 characters or fewer and pings nobody. A person posts them by hand.

Both are copied to the Downloads folder by the build.

## How to run it

It needs Node 18 or later and the `.env` of the `ask-johnny` bot beside this folder. It has no packages
to install.

| Step | Command | What it prints at the end |
|---|---|---|
| 1. Prove the bot can read text | `node scripts/scan.js --proof` | `PROOF` and how many of the newest messages have text |
| 2. Read the server | `node scripts/scan.js` | `SCAN DONE`, channels read, messages saved, channels it could not read |
| 3. Read who gave each reaction (optional, slow) | `node scripts/scan-reactions.js` | `REACTIONS DONE` |
| 4. Count | `node scripts/stats.js` | `STATS DONE` |
| 5. Build the page and the drafts | `node scripts/build.js` | `BUILD DONE` and where the copies went |
| 6. Check the page | `node scripts/check-page.js` | `PASS` or `FAIL` for phone and desktop, then `CHECK DONE` |
| Tests | `npm test` | pass and fail counts |

After step 2, read the word lists on the page once. Put any word that must not show into
`data/hidden-words.json`, then run steps 4 to 6 again.

## What it does not read

- A channel the bot has no access to. The scan names each one, and so does the page.
- Direct messages and voice calls.
- Any other server. The scan stops if the server's name is not the one in `config/wrapped.json`.

## What it does not show

- The text of any message. A "longest message" shows its length, its date and its channel.
- A number with too little data behind it. An empty place on a card means "not enough messages", not zero.
- Swear words. They are counted, not printed.
- A word from `data/hidden-words.json`. Without that file, no word list is shown.

## When something is wrong

| What you see | What it means | What to do |
|---|---|---|
| `STOP: message text does not come back` | The bot's Message Content setting is off. | Discord Developer Portal → the bot → Bot → switch on Message Content Intent. Run step 1 again. |
| `REFUSED:` and a reason | The scan stopped before it read a message: the `.env` is absent, or it points at a different server. | Do not go on. Read the reason. Check `GUILD_ID` in the bot's `.env`. |
| `COULD NOT READ #name ... Missing Access` | The bot cannot see that channel. | Nothing, if that is intended. To count it, give the bot View Channel and Read Message History there, then scan again. |
| `member list: not available` | The bot's Server Members setting is off. | The page still works; a member who wrote nothing has no card. To fix, switch on Server Members Intent and scan again. |
| A card has few numbers | That member has fewer messages than a threshold. | Nothing. The thresholds are in `config/wrapped.json`. |
| The page has no word lists | `data/hidden-words.json` is absent. | Make the file (`{"words": [], "prefixes": []}`), read the lists, add what must not show. |
| No "reactions given" or "biggest fan" | Step 3 did not run. | Run step 3, then steps 4 to 6. |
| `FAILED: the page holds ...` or `FAILED: draft ... is ... characters` | The page or a draft broke its own rule. | The message names the file. Fix the template; do not remove the check. |
| `CHECK FAILED` | The page is wider than a screen, hides something, or still moves under reduced motion. | The lines under `FAIL` name the elements. Fix `lib/render.js`, build, check again. |
| `CHECK COULD NOT RUN` | No Chrome or Edge was found, or it did not start. | This is not a pass. Open the page by hand at phone width. |
| A wait of some seconds in a scan | Discord's rate limit. | Nothing. The scan waits and goes on. |

The log is `logs/wrapped.log`: one JSON line for each event. It holds no message text and no token.

## Files

`DECISIONS.md` has each decision and its reason. `ARCHITECTURE.md` has the map.

`data/`, `out/` and `logs/` are gitignored. They hold what people wrote, and they stay on this PC.

This folder is not a git repository yet, and it has no licence file. Both wait the owner's word.
