# Working on LifeLine

You can run the app by opening `index.html`. That’s the file to edit. There’s no build step. The double-extension address is a redirect for old bookmarks.

## Reporting a problem

A small, reproducible example helps. For a Daily Call, include the date and track. For a display problem, include the browser, device and whether you opened the website or a downloaded file.

If you’re suggesting a medical correction, quote the wording in the app, explain what someone might misunderstand and link the guidance you’re using. Mention the country and whether the guidance is for bystanders or trained providers. A simulation shortcut should be clear to someone who has never seen the procedure.

Use fictional examples. Leave out real patient information, personal identifiers and full save files.

## Making a change

Keep the app usable offline in one HTML file. Try your change in a narrow window and with a fresh profile. For changes to saved data, check an older profile as well as a new one. Explain what you changed and what you tested.

The screenshots in `docs/images` are for the repository page. The app itself has no dependency on them.

## Running the browser checks

The tests use Node.js, Playwright and an installed copy of Chrome or Edge. None of these developer tools are needed to use LifeLine.

From the repository root, if Playwright isn’t already available, install it locally with `npm install --no-save --package-lock=false playwright`. Keep local dependencies out of commits.

```sh
node tests/monitor.cjs
node tests/header.cjs
node tests/countdown.cjs
node tests/integration.cjs
node tests/daily.cjs
node tests/learn-test.cjs
node tests/test-everyday.cjs
node tests/test-score.cjs
node tests/test-timed.cjs
node tests/test-ranked.cjs
node tests/board.cjs
node tests/ratings.cjs
node leaderboard/test.cjs
node leaderboard/seeds-test.cjs
```

Chrome is the default. Set the environment variable `BROWSER_CHANNEL` to `msedge` for Edge. The browser checks use disposable sessions and the board test intercepts network requests. The separate SQLite test needs Node 22.13 or newer. See the [leaderboard guide](leaderboard/README.md) before changing scoring. Run `node leaderboard/sync-rules.cjs` after editing leaderboard/rules.js. Preserve each published generator and its draw order. Schedule changes under a new generator version at a future UTC reset. Rebuild and deploy the Worker alongside the standalone app.

The [v0.9.2 notes](CHANGELOG.md#v092) cover ranked calls and scenario cards. The [v0.9.1 notes](CHANGELOG.md#v091) cover the shared challenge. The [v0.9 notes](CHANGELOG.md#v09) describe the original checks. A passing test can confirm that a lesson awarded the intended credit. It can’t establish that the medical content is correct or that someone understood it.

Keep past daily cases reproducible. A shared link identifies a UTC date, and saved answers use the original choice indexes. When adding cases, keep the existing schedule for earlier dates and start a new schedule on an explicit future UTC date. Changing the original bank length, order, or answer indexes in place can silently change old results.

## Releases

Add each release to the top of [CHANGELOG.md](CHANGELOG.md) and update its version links. Include the date, a short summary and a link to the GitHub release. Keep longer notes under the same entry. Do not create separate release notes files.

Increment the patch number for every published update, including small refinements. The release after v0.9.9 is v0.9.10. Keep published tags and downloads intact.
