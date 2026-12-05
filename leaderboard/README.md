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

The first command runs offline against a temporary SQLite file. It checks score replacement, persistence, ranking, ties, cleanup, rejected inputs and a replay fixture. The other commands exercise Wrangler's local bindings. The all-zero example identifier is for local development only. The build rewrites the ignored local configuration, so pass the real database ID again before publishing.

## First deployment

Use a Cloudflare account with Workers and D1 enabled. The configuration needs no paid features. Check the account plan, existing rate-limit namespace IDs and [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) and [D1 quotas](https://developers.cloudflare.com/d1/platform/pricing/) before publishing. Free allowances are finite. A popular board can exhaust them. Choose unused namespace IDs in the template if 49201 or 49202 are already taken in this account.

1. Run `npx wrangler@4.171.0 login` and select the intended account.
2. Run `npx wrangler@4.171.0 d1 create mtall-scores` once. Keep the returned UUID. If the database already exists, reuse its ID.
3. Run `node build.cjs YOUR_DATABASE_UUID`. This joins the shared verifier and Worker and writes a local Wrangler configuration. Keep credentials out of the repository and HTML.
4. Run `npx wrangler@4.171.0 d1 execute mtall-scores --remote --file schema.sql --config wrangler.local.json`. This creates the leaderboard tables, indexes and triggers.
5. Run `npx wrangler@4.171.0 deploy --config wrangler.local.json`. Use the resulting HTTPS Worker origin as the app endpoint and allow that exact origin in its connection policy. Rebuild and redeploy the Worker whenever the shared rules change.
6. Check `/v1/board?date=YYYY-MM-DD&tier=1` on the Worker with the current UTC date. A new board should return zero entries. Test posting against a local development database to avoid adding artificial public scores.

The [D1 setup guide](https://developers.cloudflare.com/d1/get-started/), [rate limiter reference](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) and [scheduled trigger guide](https://developers.cloudflare.com/workers/configuration/cron-triggers/) cover the underlying bindings.

## API

All requests use the current UTC date and numeric tier 1–4. POST requests use JSON.

| Request | Input |
| --- | --- |
| GET /v1/board | Query parameters `date` and `tier` only |
| POST /v1/read | `date`, `tier`, `player` |
| POST /v1/board | `date`, `tier`, `player`, `trace` |

Generate the player identifier with 16 random bytes in the browser, encoded as 32 lowercase hexadecimal characters. Keep it out of URLs. A trace contains up to 256 pairs of simulated milliseconds and action code. The entire body must fit in 16 KiB. Never send chat, patient notes, names or profile exports.

Successful replies include `date`, `tier`, `total`, the top ten `rows`, and a personal row in `mine` when requested and available. Each row includes rank, generated name, score, accuracy, completion and simulated time in milliseconds. Submissions also report `improved`. Only a better performance replaces a previous result. Higher score wins, then accuracy, then completion, then shorter simulated time. Exact ties share a rank. A stable ordering selects the displayed rows at the cutoff.

Errors return an `error` message. A 409 means the board date changed, 422 indicates an ineligible run, 429 requests a pause and 503 means the service is unavailable. Keep local practice available during outages.

## Privacy and fair play

Cloudflare processes request metadata, including the network address. The Worker uses a daily hash of that address for short-lived throttling. It does not write addresses, raw browser identifiers or action traces to D1. Worker observability is disabled in the template. Platform operational data and backups can have separate retention periods.

D1 stores a hashed browser identifier, date, tier and verified scores. Public names come from a fixed word list and a short suffix derived from that hash. They can link performances across days. Clearing browser data can change a player’s identity. An hourly task removes up to 500 records older than the 30-day window per run, so deletion can lag during heavy use. Only the current board is served.

The public endpoint accepts the Nightfall Labs Pages origin and the opaque origin used by downloaded files. Other opaque documents can also send that origin. CORS cannot authenticate a player. Per-location rate limits are approximate and people on a shared network may share a limit. The verifier rejects inconsistent action sequences, but someone can still fabricate a valid sequence or create a new identifier. Treat this as informal competition. There are no verified identities or clinical credentials.
