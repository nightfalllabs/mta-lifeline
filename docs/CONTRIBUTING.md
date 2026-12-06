# Working on LifeLine

You can run the app by opening `index.html`. That’s the file to edit. There’s no build step. GitHub Pages publishes docs/legacy.html at the old double-extension address for existing bookmarks.

## Reporting a problem

A small, reproducible example helps. For a Daily Emergency Scenario (DES), include the date, colour and seed. For a display problem, include the browser, device and whether you opened the website or a downloaded file.

If you’re suggesting a medical correction, quote the wording in the app, explain what someone might misunderstand and link the guidance you’re using. Mention the country and whether the guidance is for bystanders or trained providers. A simulation shortcut should be clear to someone who has never seen the procedure.

Use fictional examples. Leave out real patient information, personal identifiers and full save files.

## Making a change

Keep the app usable offline in one HTML file. Try your change in a narrow window and with a fresh profile. For changes to saved data, check an older profile as well as a new one. Explain what you changed and what you tested.

The screenshots in `docs/images` are for the repository page. The app itself has no dependency on them.

## Running the browser checks

The tests use Node.js, Playwright and an installed copy of Chrome or Edge. None of these developer tools are needed to use LifeLine.

From the repository root, if Playwright isn’t already available, install it locally with `npm install --no-save --package-lock=false playwright`. Keep local dependencies out of commits.

```sh
node dev/tests/arrest.cjs
node dev/tests/injuries.cjs
node dev/tests/monitor.cjs
node dev/tests/header.cjs
node dev/tests/countdown.cjs
node dev/tests/integration.cjs
node dev/tests/daily.cjs
node dev/tests/learn-test.cjs
node dev/tests/test-everyday.cjs
node dev/tests/test-score.cjs
node dev/tests/test-timed.cjs
node dev/tests/test-ranked.cjs
node dev/tests/board.cjs
node dev/tests/ratings.cjs
node dev/leaderboard/test.cjs
node dev/leaderboard/seeds-test.cjs
```

Chrome is the default. Set the environment variable `BROWSER_CHANNEL` to `msedge` for Edge. The browser checks use disposable sessions and the board test intercepts network requests. The separate SQLite test needs Node 22.13 or newer. See the [leaderboard guide](../dev/leaderboard/README.md) before changing scoring. Run `node dev/leaderboard/sync-rules.cjs` after editing dev/leaderboard/rules.js. Preserve each published generator and its draw order. Schedule changes under a new generator version at a future UTC reset. Rebuild and deploy the Worker alongside the standalone app.

The [v0.9.4 notes](../CHANGELOG.md#v094) cover seeded patients and the [v0.9.5 notes](../CHANGELOG.md#v095) explain the one-shot rule. A passing test can confirm that a lesson awarded the intended credit. It can’t establish that the medical content is correct or that someone understood it.

Old `#daily` quiz links open the home page. Check that these links never start a rated attempt. Current DES links use `#ranked`.

## Releases

Keep the author’s introduction and personal writing intact. A standalone `--` in the README reserves space for the author. Once filled, leave that wording unchanged unless the author explicitly asks for edits. Update technical details and release links separately.

Add each release to the top of [CHANGELOG.md](../CHANGELOG.md) and update its version links. Include the date, a short summary and a link to the GitHub release. Keep longer notes under the same entry. Do not create separate release notes files.

Increment the patch number for every published update, including small refinements. The release after v0.9.12 is v0.9.13. Keep published tags and downloads intact.
