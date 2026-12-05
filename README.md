# MTA LifeLine

A free-time medical literacy trainer from Nightfall Labs. Learn a term, try three flashcards or practise the first few decisions in a fictional emergency. The colour-graded Wall and guided routes offer longer scenarios.

[Open LifeLine](https://nightfalllabs.github.io/mta-lifeline/) · [Read the v0.9 release notes](RELEASE-v0.9.md)

## Run offline

Download **index.html** using GitHub’s Download raw file button, then open it in a modern browser. The whole app is in that file. No server, build step, account or GPU installation is needed. Optional source links require a connection.

Progress is stored in the current browser when storage is available. Use **Codex & Tools → Export Save** before changing file names, browsers or devices. Importing a save replaces your current profile. Keep a backup.

## Training limits

All patients and calls are simulated. LifeLine cannot contact emergency services. In an emergency, call your local emergency number and follow the dispatcher. This app has no independent clinical sign-off and cannot certify competence. Advanced material illustrates professional practice. Seek accredited hands-on training.

## Development

Edit `index.html` as the release source. The older double-extension address redirects to it. Tests are separate from the offline app.

With Node.js, Playwright and desktop Chrome installed, run these from the repository root.

```sh
node tests/integration.cjs
node tests/learn-test.cjs
node tests/test-everyday.cjs
node tests/test-score.cjs
node tests/test-timed.cjs
```

Set the environment variable `BROWSER_CHANNEL` to `msedge` to use Microsoft Edge. Each script also accepts an alternate HTML path as its first argument. Tests use disposable browser sessions with networking disabled.
