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
| POST /v1/overall | `player`, `page` for the same board with your personal position |
| GET /v1/ratings | Optional `page` for lifetime ratings |
| POST /v1/start | `date`, `tier`, `seed`, `player` |
| POST /v1/finish | `date`, `tier`, `seed`, `player`, `trace` |
| POST /v1/profile | `player` |

Generate the player identifier with 16 random bytes in the browser, encoded as 32 lowercase hexadecimal characters. Keep it out of URLs. A trace contains up to 256 pairs of simulated milliseconds and action code. The entire body must fit in 16 KiB. Never send chat, patient notes, names or profile exports.

Both overall requests return ten or fewer rows per page. The `histogram` covers every page. Its 401 entries count players at each combined score from 0 through 400. Each player with a qualifying score counts once. Shorter combined simulation time breaks ties. Exact ties share a rank. The read-only POST also returns the caller's row in `mine`, including the page where it appears. GET and players without a qualifying score receive `mine: null`.

Successful single-colour daily board replies include `date`, `tier`, `total`, the top ten `rows`, and a personal row in `mine` when requested and available. Each row includes rank, generated name, score, accuracy, completion and simulated time in milliseconds. Only the first settled daily attempt can publish a score. The retired POST /v1/board endpoint returns 405, including for older clients. Higher score wins, then accuracy, then completion, then shorter simulated time. Exact ties share a rank. A stable ordering selects the displayed rows at the cutoff.

Errors return an `error` message. A 409 indicates a missing start, a legacy score occupying the slot, a changed board date or a stale seed. A 422 indicates a verification error, 429 requests a pause and 503 means the service is unavailable. Keep local practice available during outages.

## Daily seed archive

Apply the additive schema before deploying v0.9.4. The hourly Worker schedule starts at midnight UTC. It logs four fictional patients together in `daily_seeds`. Later ticks, a request for today's seeds or the first submission can fill in a missed publication. Repeated requests leave the original records intact. The archive contains no player data and survives daily score cleanup.

`GET /v1/seeds` returns `{date,cases}` in Green, Yellow, Red and Black order. Each case is the full generated specification, including its seed, generator version, injuries and goals. Past dates return the stored snapshots. Future or unlogged dates return 404. A public seed identifies a challenge and cannot authenticate a player.

Send the selected case's exact seed on daily starts and finishes. The Worker checks both the submitted seed and its own regenerated specification against the archive before changing a rating or score. Older copies may omit the seed on 5 December 2026 only. Preserve historical generator branches, including their output field order. Start changes on a future UTC boundary and update both copies of the rules. If today's regenerated specification differs, restore the matching generator before accepting results.

## Privacy and fair play

Cloudflare processes request metadata, including the network address. The Worker uses a daily hash of that address for short-lived throttling. It does not write addresses, raw browser identifiers or action traces to D1. Worker observability is disabled in the template. Platform operational data and backups can have separate retention periods.

D1 stores a hashed browser identifier, date, tier and verified scores. Public names come from a fixed word list and a short suffix derived from that hash. They can link performances across days. Clearing browser data can change a player’s identity. For daily scores, an hourly task removes up to 2,500 records in batches of 500 older than the 30-day window per run, so deletion can lag during heavy use. Only the current daily board is served. Rated play separately retains the hashed identifier, Elo rating and attempt history across days without automatic expiry. Attempt records include date, tier, starting rating, rating change, outcome and qualifying score and time. Public standings include the generated name, Elo rating, rank and attempt count. The private profile returns the latest 30 attempts.

The public endpoint accepts the Nightfall Labs Pages origin and the opaque origin used by downloaded files. Other opaque documents can also send that origin. CORS cannot authenticate a player. Per-location rate limits are approximate and people on a shared network may share a limit. The verifier rejects inconsistent action sequences, but someone can still fabricate a valid sequence or create a new identifier. Treat this as informal competition. There are no verified identities or clinical credentials.

## Elo

Reuse the existing database and apply schema.sql before deploying. The upgrade retires two obsolete achievement triggers. It leaves stored records intact. The Worker explicitly sets new profiles to zero even on older tables whose default was 1,000. Older downloads still receive an empty `unlocked` array so their start handler keeps working.

A rated start creates a profile at zero if needed. One start per browser ID, UTC date and colour is allowed. The database books a loss immediately. Duplicate starts return `already: true` and must not launch another rated attempt. Abandoning or missing the UTC deadline leaves that loss in place. A finish before midnight settles the attempt once. Send an empty trace to concede. Duplicate finishes return the recorded outcome. A qualifying finish publishes the score in the same transaction. Retrying a failed network delivery returns the existing result if the server already settled it. A legacy score posted before the one-shot change also consumes that colour for the day. The server cannot recover unposted local practice history. Archived days remain available for offline practice.

LifeLine compares your Elo with a fixed difficulty for each colour. Green, Yellow, Red and Black use −200, 200, 600 and 1,000 respectively. These internal values preserve the original difficulty differences after shifting the starting point from 1,000 to zero.

The expected stake is `round(32 / (1 + 10^((difficulty - starting Elo) / 400)))`, limited to 1–31 points. Starting reserves that loss up to your available Elo. A qualifying finish earns `round(32 × score / 100)` minus the full expected stake, with the net loss limited to the amount reserved. This keeps Elo at or above zero and makes the result independent of other attempts finishing in the meantime.

For example, starting Green at zero reserves no points. The expected stake is still 24. A perfect finish earns 32 − 24 = 8 Elo. A loss leaves you at zero. Time only breaks daily ties. Equal lifetime ratings share the same leaderboard position.
