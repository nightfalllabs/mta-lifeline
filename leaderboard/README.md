# Ranked scores

The optional leaderboard runs on a Cloudflare Worker with a D1 database. The standalone app works without this service. The Worker replays the submitted actions using the same `rules.js` as the game. Keep the two copies in sync when changing scenarios or scoring.

## Check locally

Use Node.js 22.13 or newer. From this directory run the following commands.

```sh
node test.cjs
node build.cjs 00000000-0000-4000-8000-000000000000
npx wrangler@4.171.0 deploy --dry-run --config wrangler.local.json
npx wrangler@4.171.0 d1 execute mtall-scores --local --file schema.sql --config wrangler.local.json
npx wrangler@4.171.0 dev --local --config wrangler.local.json
```

The first command runs offline against a temporary SQLite file. It checks one-shot settlement, persistence, ranking, ties, cleanup, rejected inputs and a replay fixture. The other commands exercise Wrangler's local bindings. The all-zero example identifier is for local development only. The build rewrites the ignored local configuration, so pass the real database ID again before publishing.

## First deployment

Use a Cloudflare account with Workers and D1 enabled. The configuration needs no paid features. Check the account plan, existing rate-limit namespace IDs and [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [D1 quotas](https://developers.cloudflare.com/d1/platform/pricing/) before publishing. Free allowances are finite. A popular board can exhaust them. Choose unused namespace IDs in the template if 49201 or 49202 are already taken in this account.

1. Run `npx wrangler@4.171.0 login` and select the intended account.
2. Run `npx wrangler@4.171.0 d1 create mtall-scores` once. Keep the returned UUID. If the database already exists, reuse its ID.
3. Run `node build.cjs YOUR_DATABASE_UUID`. This joins the shared verifier and Worker and writes a local Wrangler configuration. Keep credentials out of the repository and HTML.
4. Run `npx wrangler@4.171.0 d1 execute mtall-scores --remote --file schema.sql --config wrangler.local.json`. This creates the leaderboard tables, indexes and triggers.
5. Run `npx wrangler@4.171.0 deploy --config wrangler.local.json`. Use the resulting HTTPS Worker origin as the app endpoint and allow that exact origin in its connection policy. Rebuild and redeploy the Worker whenever the shared rules change.
6. Open `/v1/seeds` once to log the launch day's four calls. Check `/v1/board?date=YYYY-MM-DD&tier=1` with the current UTC date. A new board should return zero entries. Test posting against a local development database to avoid adding artificial public scores.

The [D1 setup guide](https://developers.cloudflare.com/d1/get-started/), [rate limiter reference](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) and [scheduled trigger guide](https://developers.cloudflare.com/workers/configuration/cron-triggers/) cover the underlying bindings.

## API

Daily calls use the current UTC date and numeric tier 1–4. POST requests use JSON. Pages are zero-based.

| Request | Input |
| --- | --- |
| GET /v1/seeds | Optional UTC `date` in YYYY-MM-DD format, defaults to today |
| GET /v1/board | Query parameters `date` and `tier` only |
| POST /v1/read | `date`, `tier`, `player` |
| GET /v1/overall | Optional `page` for daily totals out of 400 |
| GET /v1/ratings | Optional `page` for lifetime ratings |
| POST /v1/start | `date`, `tier`, `seed`, `player` |
| POST /v1/finish | `date`, `tier`, `seed`, `player`, `trace` |
| POST /v1/profile | `player` and optionally `title` to equip an unlocked title, or an empty string to remove it |

Generate the player identifier with 16 random bytes in the browser, encoded as 32 lowercase hexadecimal characters. Keep it out of URLs. A trace contains up to 256 pairs of simulated milliseconds and action code. The entire body must fit in 16 KiB. Never send chat, patient notes, names or profile exports.

Successful single-colour daily board replies include `date`, `tier`, `total`, the top ten `rows`, and a personal row in `mine` when requested and available. Each row includes rank, generated name, score, accuracy, completion and simulated time in milliseconds. Only the first settled daily attempt can publish a score. The retired POST /v1/board endpoint returns 405, including for older clients. Higher score wins, then accuracy, then completion, then shorter simulated time. Exact ties share a rank. A stable ordering selects the displayed rows at the cutoff.

Errors return an `error` message. A 409 indicates a missing start, a legacy score occupying the slot, a changed board date or a stale seed. A 422 indicates a verification error, 429 requests a pause and 503 means the service is unavailable. Keep local practice available during outages.

## Daily seed archive

Apply the additive schema before deploying v0.9.4. The hourly Worker schedule starts at midnight UTC. It logs four fictional patients together in `daily_seeds`. Later ticks, a request for today's seeds or the first submission can fill in a missed publication. Repeated requests leave the original records intact. The archive contains no player data and survives daily score cleanup.

`GET /v1/seeds` returns `{date,cases}` in Green, Yellow, Red and Black order. Each case is the full generated specification, including its seed, generator version, injuries and goals. Past dates return the stored snapshots. Future or unlogged dates return 404. A public seed identifies a challenge and cannot authenticate a player.

Send the selected case's exact seed on daily starts and finishes. The Worker checks both the submitted seed and its own regenerated specification against the archive before changing a rating or score. Older copies may omit the seed on 5 December 2026 only. Preserve historical generator branches, including their output field order. Start changes on a future UTC boundary and update both copies of the rules. If today's regenerated specification differs, restore the matching generator before accepting results.

## Privacy and fair play

Cloudflare processes request metadata, including the network address. The Worker uses a daily hash of that address for short-lived throttling. It does not write addresses, raw browser identifiers or action traces to D1. Worker observability is disabled in the template. Platform operational data and backups can have separate retention periods.

D1 stores a hashed browser identifier, date, tier and verified scores. Public names come from a fixed word list and a short suffix derived from that hash. They can link performances across days. Clearing browser data can change a player’s identity. For daily scores, an hourly task removes up to 500 records older than the 30-day window per run, so deletion can lag during heavy use. Only the current daily board is served. Rated play separately retains the hashed identifier, chosen title, rating and attempt history across days without automatic expiry. Attempt records include date, tier, starting rating, rating change, outcome, comeback flags and qualifying score and time. Public standings include the generated name, rating, equipped title, rank and attempt count. The private profile returns the latest 30 attempts.

The public endpoint accepts the Nightfall Labs Pages origin and the opaque origin used by downloaded files. Other opaque documents can also send that origin. CORS cannot authenticate a player. Per-location rate limits are approximate and people on a shared network may share a limit. The verifier rejects inconsistent action sequences, but someone can still fabricate a valid sequence or create a new identifier. Treat this as informal competition. There are no verified identities or clinical credentials.

## Rating trial

Apply the additive schema before deploying the updated Worker. Reuse the existing database and the same schema command as the first deployment. Old daily posts remain eligible for the daily board and never change a rating.

A rated start creates a profile at 1,000 if needed. One start per browser ID, UTC date and colour is allowed. The database books a loss immediately. Duplicate starts return `already: true` and must not launch another rated attempt. Abandoning or missing the UTC deadline leaves that loss in place. A finish before midnight settles the attempt once. Send an empty trace to concede. Duplicate finishes return the recorded outcome. A qualifying finish publishes the score in the same transaction. Retrying a failed network delivery returns the existing result if the server already settled it. A legacy score posted before the one-shot change also consumes that colour for the day. The server cannot recover unposted local practice history. Archived days remain available for offline practice.

The game uses a fixed scenario difficulty of 800, 1,200, 1,600 or 2,000 from Green through Black. The initial loss is the rounded value of `32 / (1 + 10^((difficulty - rating) / 400))`, limited to 1–31 points and capped at the available rating. A qualifying finish credits `round(32 × score / 100)`. For example, a 1,000 player starting Green drops provisionally to 976. A perfect finish adds 32 for 1,008. Time only breaks daily ties. Lifetime ties share rank. The Elite badge requires at least 2,700 points and one of the first 100 places, using stable identifier order at a tie cutoff.

Titles come from rated results. Git Gud unlocks for a perfect later call following a loss. The Chosen Undead unlocks for qualifying on a later Black call after a Black loss. Attempt order follows start order. A loss counts when settled or when its UTC day closes. Previously earned comeback flags still unlock their titles. A player can reset their identity or fabricate plausible events. This is an informal game rating.
