# Scores and privacy

## Privacy and fair play

Your browser keeps the credentials for rated play. A save export cannot move them to another device. On your first rated start, the browser solves a short anti-spam challenge and registers a new ID if needed. Personal history requires a signed credential. Older unsigned players can choose a separate rating at zero. Refresh an older copy before starting. The server checks a signed credential, the attempt code and elapsed time. Someone can still automate play.

Cloudflare processes network addresses. The game database stores a daily keyed hash for quotas and removes prior days’ quota and session records on its hourly cleanup. IPv6 connections share a /64 allowance and a wider /48 limit. The default daily limits per network are 60 challenges, 20 registrations and 80 starts. Shorter burst limits also apply. Players sharing Wi-Fi may reach these limits together. The database does not retain raw network addresses, raw browser IDs or action traces. Platform logs and backups can have separate retention periods.

Feedback is optional. NightFall Labs receives the note, topic, build, any attached case seed and any image you choose to send. A separate private database keeps reports for about 90 days. There is no public inbox or attached player ID. Leave personal information out of notes and screenshots.

D1 stores a hashed browser identifier, date, tier and verified scores. Unless you choose a nickname, public names come from a fixed word list and a short suffix derived from that hash. They can link performances across days. Clearing browser data can change a player’s identity. For daily scores, an hourly task removes up to 2,500 records in batches of 500 older than the 30-day window per run, so deletion can lag during heavy use. Only the current daily board is served. Rated play separately retains the hashed identifier, Elo rating and attempt history across days without automatic expiry. Attempt records include date, tier, starting rating, rating change, outcome and qualifying score and time. Public standings include the display name, Elo rating, rank and attempt count. The private profile returns the latest 30 attempts.

## Daily scoring

A request for help completes the call step. Through 27 December 2026 UTC, requesting help at or after 25 simulated seconds costs 15 daily points. That time limit is a game rule.

Starting 28 December 2026 UTC, daily scoring still requires a request for help and removes the fixed 25-second deduction. Weekly Black awards five points for repeating a response or pulse check. Earlier scores stay as recorded. Refresh the hosted game before starting a rated call that week.

On 4 January 2027 UTC, the simulation changes when the decompression action is available during traumatic arrest in rated calls. Earlier calls keep the rules for their original date. Reload the hosted game before playing that week.

A run needs every checklist item, a qualifying handoff and no disqualifying intervention. A qualifying run starts at 100 points and loses the deductions listed in the debrief, down to zero. An incomplete or unverified run has no daily score. In the shared verifier its score and accuracy fields are null. Existing qualifying scores retain the same values. The legacy database accuracy column is retained for compatibility.

The Worker checks a submitted sequence against the daily rules. It receives the simulated outcome from the client and cannot establish a player's clinical competence.

## Elo

A rated start creates a profile at zero if needed. One start per browser ID, UTC date and colour is allowed. The database books a loss immediately. If the start reply goes missing, the browser can retry the same pending request to recover that attempt. A different request cannot start another rated attempt for that day and colour. Abandoning or missing the UTC deadline leaves that loss in place. A finish before midnight settles the attempt once. Send an empty trace to concede. Duplicate finishes return the recorded outcome. A qualifying finish publishes the score in the same transaction. Retrying a failed network delivery returns the existing result if the server already settled it. A legacy score posted before the one-shot change also consumes that colour for the day. The server cannot recover unposted local practice history. Archived days remain available for offline practice.

LifeLine compares your Elo with a fixed difficulty for each colour. Green, Yellow, Red and Black use −200, 200, 600 and 1,000 respectively. These internal values preserve the original difficulty differences after shifting the starting point from 1,000 to zero.

The expected stake is `round(32 / (1 + 10^((difficulty - starting Elo) / 400)))`, limited to 1–31 points. Starting reserves that loss up to your available Elo. A qualifying finish earns `round(32 × score / 100)` minus the full expected stake, with the net loss limited to the amount reserved. This keeps Elo at or above zero and makes the result independent of other attempts finishing in the meantime.

For example, starting Green at zero reserves no points. The expected stake is still 24. A perfect finish earns 32 − 24 = 8 Elo. A loss leaves you at zero. Through 19 December 2026 UTC, time can break daily ties. From 20 December UTC, equal daily scores share a rank on both the individual colour and combined boards. Equal lifetime ratings share the same leaderboard position.
