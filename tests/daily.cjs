const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

const file = pathToFileURL(process.argv[2] || 'index.html').href;
const day = '2027-03-16';
const web = 'https://nightfalllabs.github.io/mta-lifeline/';
const choices = '[data-daily-choice]';
const errors = [];
const requests = [];

async function open(browser, timezoneId, width, hash = '', storage = true) {
  const p = await browser.newPage({
    timezoneId, offline: true, reducedMotion: 'reduce',
    viewport: { width, height: 844 }, hasTouch: width < 600
  });
  p.setDefaultTimeout(4500);
  p.on('pageerror', e => errors.push(String(e)));
  p.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
  await p.clock.setFixedTime(new Date(day + 'T00:15:00Z'));
  await p.addInitScript(allowStorage => {
    if (!allowStorage) Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage denied', 'SecurityError'); }
    });
    // Never invoke the OS share sheet or overwrite a tester's clipboard.
    Object.defineProperty(navigator, 'share', {
      value: async data => { window.sent = data; }, configurable: true
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async text => { window.copied = text; } }, configurable: true
    });
  }, storage);
  await p.goto(file + hash);
  return p;
}

async function fits(p) {
  assert(await p.evaluate(() => {
    const screen = document.querySelector('.screen.on');
    return document.documentElement.scrollWidth <= innerWidth + 1 &&
      (!screen || screen.scrollWidth <= screen.clientWidth + 1);
  }), 'No horizontal overflow');
}

async function options(p) {
  await p.locator(choices).first().waitFor();
  const texts = await p.locator(choices + ' span').allInnerTexts();
  assert.equal(new Set(texts).size, 3);
  return texts;
}

const pick = (p, n) => p.click('[data-daily-choice="' + n + '"]');
const next = p => p.click('#dailyNext');
const saved = (p, key = day) => p.evaluate(k => META.challenge?.[k], key);
async function finish(p, answers) {
  for (const answer of answers) {
    await pick(p, answer);
    await next(p);
  }
  await p.locator('#dailyResult').waitFor();
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome' });
  try {
    const west = await open(browser, 'Pacific/Honolulu', 320);
    const east = await open(browser, 'Pacific/Kiritimati', 1280, '#daily=' + day);
    for (const p of [west, east]) {
      await p.waitForFunction(() => typeof dayReady !== 'undefined' && dayReady);
      assert(await p.evaluate(() => META.theme === 'dark' && !document.body.classList.contains('light')));
    }
    await east.click('#dayTheme');
    await east.reload();
    await east.locator('#dailyGame button').first().waitFor();
    assert(await east.evaluate(() => META.theme === 'light' && document.body.classList.contains('light')));
    await east.click('#dayTheme');
    assert.equal(await east.evaluate(() => META.theme), 'dark');
    const bank = await west.evaluate(() => DAILY_BANK.map(c => ({
      id: c.id, cardOK: !c.card || byCard.has(c.card), url: c.url,
      complete: !!(c.scene && c.topic && c.source && c.steps.length === 3 &&
        c.steps.every(q => q.ask && q.why && q.choices.length === 3 &&
          q.choices.every(Boolean) && new Set(q.choices).size === 3))
    })));
    assert.equal(new Set(bank.map(c => c.id)).size, bank.length);
    assert.equal(bank.length,36);
    for (const c of bank) {
      assert(c.complete && c.cardOK, c.id);
      assert.equal(new URL(c.url).protocol, 'https:');
    }
    const schedule = await west.evaluate(() => Array.from({ length: 366 }, (_, i) =>
      dayCase(dayISO(DAY_START + i * DAY_MS)).id));
    for (let i = 0; i + bank.length <= schedule.length; i += bank.length) {
      assert.equal(new Set(schedule.slice(i, i + bank.length)).size, bank.length);
    }
    assert.notEqual(await west.evaluate(() => new Date().getDate()), await east.evaluate(() => new Date().getDate()));
    await fits(west);
    await west.click('#btnEnter');await west.click('#inviteDaily');
    const invite = await west.evaluate(() => window.sent);
    assert.deepEqual(invite, {url:web + '#daily=' + day});
    await west.click('#copyInvite');
    assert.equal(await west.evaluate(() => window.copied), invite.url);
    await west.evaluate(() => Object.defineProperty(navigator, 'share', {value:undefined, configurable:true}));
    await west.evaluate(() => {window.copied = undefined;});
    await west.click('#inviteDaily');
    assert.equal(await west.evaluate(() => window.copied), invite.url);
    await west.evaluate(() => Object.defineProperty(navigator, 'share', {value:async data => {window.sent=data;}, configurable:true}));
    if(await west.locator('#btnEnter').isVisible())await west.click('#btnEnter');await west.click('#playDaily');
    const first = await options(west);
    assert.deepEqual(await options(east), first, 'Shared date must present identical choices across time zones');
    await fits(west);
    await pick(west, 1);
    // A second click, including a synthetic one, must not change the first answer.
    await west.evaluate(() => document.querySelector('[data-daily-choice="0"]')?.click());
    assert.deepEqual((await saved(west)).picks, [1]);
    await fits(west);
    await west.reload();
    if (await west.locator('#playDaily').isVisible()) await west.click('#playDaily');
    await next(west);
    await pick(east, 0);
    await next(east);
    assert.deepEqual(await options(west), await options(east));
    const second = await options(west);
    await pick(west, 0);
    await next(west);
    const third = await options(west);
    await finish(west, [0]);
    await finish(east, [0, 0]);
    await fits(west);
    const original = await saved(west);
    assert.deepEqual(original.picks, [1, 0, 0]);
    assert.equal(original.done, true);
    assert.equal(await west.locator('.day-stats b').first().innerText(), '1');
    const share = await west.inputValue('#dailyText');
    assert.match(await west.locator('.day-line').first().innerText(), /2\s*\/\s*3/);
    assert.match(await east.locator('.day-line').first().innerText(), /3\s*\/\s*3/);
    assert.equal(await east.inputValue('#dailyText'), web + '#daily=' + day + '&r=111');
    const link = share;
    assert.equal(link, web + '#daily=' + day + '&r=011', 'Share only the challenge date and correct/missed pattern');
    for (const answer of [...first, ...second, ...third]) {
      assert(!share.includes(answer), 'Shared result must not reveal answers');
    }
    await west.click('#dailyCopy');
    assert.equal(await west.evaluate(() => window.copied), share);
    await west.click('#dailyShare');
    const sent = await west.evaluate(() => window.sent);
    assert.deepEqual(sent, {url:link});
    assert.deepEqual(await west.evaluate(k => validateProfile(exportPayload()).meta.challenge[k], day), original);
    await west.click('#dailyPractice');
    await finish(west, [0, 0, 0]);
    assert.equal(await west.inputValue('#dailyText'), web + '#daily=' + day + '&r=111&p=1');
    assert.deepEqual(await saved(west), original, 'Practice must preserve the official result');
    await west.goto(file + '#daily=' + day);
    await west.reload();
    await west.locator('#dailyResult').waitFor();
    assert.equal(await west.inputValue('#dailyText'), share);
    await west.click('#dailyHome');
    if(await west.locator('#btnEnter').isVisible())await west.click('#btnEnter');await west.click('#playDaily');
    await west.click('#dailyCardsNext');
    await west.locator('#fcQuickView').waitFor();
    console.log('Shared date, locked choices, interrupted play, scores, share payloads, profile, replay and Quick Draw passed');

    const friend = await open(browser, 'Asia/Tokyo', 390, new URL(link).hash);
    assert.deepEqual(await options(friend), first);
    assert.equal(await friend.locator('.day-line').count(), 0, 'No friend score before finishing');
    await finish(friend, [0, 0, 1]);
    assert.match(await friend.locator('.day-line').nth(1).innerText(), /Friend[\s\S]*2\/3/);
    assert((await friend.inputValue('#dailyText')).includes('&r=110'), 'Forwarded result must belong to the recipient');
    const archive = await open(browser, 'UTC', 390, '#daily=2027-03-15');
    await finish(archive, [0, 1, 2]);
    assert(!await saved(archive), 'An older shared link must not finish today’s call');
    assert.equal(await archive.locator('.day-stats b').first().innerText(), '0');
    assert.equal(await archive.inputValue('#dailyText'), web + '#daily=2027-03-15&r=100&p=1');

    const launch = await open(browser, 'UTC', 390, '#daily=2026-12-05');
    await finish(launch, [0, 0, 0]);
    await launch.click('#dayCard');
    await launch.locator('#fcCard').waitFor();
    assert.equal(await launch.evaluate(() => fcFilteredList()[fcState.idx].id), 'q-stroke');
    assert.equal(await launch.locator('#fcCard [data-fc-answer]').count(), 4);
    await launch.click('#fcCard [data-fc-answer="0"]');
    await launch.locator('#fcQuizFeedback').waitFor();
    await launch.click('#btnFcFlip');
    assert.match(await launch.locator('#fcCard').innerText(), /stroke/i);
    await launch.goto(file + '#daily=2026-12-05');
    await launch.click('#daySim');
    await launch.locator('#scr-game').waitFor();
    assert.equal(await launch.evaluate(() => S.publicCase), 'stroke');
    const fracture = await open(browser, 'UTC', 390, '#daily=2026-12-14');
    await finish(fracture, [0, 0, 0]);
    await fracture.click('#daySim');
    await fracture.locator('#scr-game').waitFor();
    assert(await fracture.evaluate(() => S.injuries.length > 0));

    // Let midnight pass between answers. Finish yesterday's case first,
    // then play the new one. A zero score should still extend the streak.
    const midnight = await open(browser, 'America/Toronto', 390);
    if(await midnight.locator('#btnEnter').isVisible())await midnight.click('#btnEnter');await midnight.click('#playDaily');
    await pick(midnight, 0);
    await midnight.clock.setFixedTime(new Date('2027-03-17T00:00:01Z'));
    await midnight.locator('#dayNew').waitFor();
    await next(midnight);
    await finish(midnight, [0, 0]);
    assert((await midnight.inputValue('#dailyText')).includes('#daily=' + day));
    await midnight.click('#dayNew');
    await finish(midnight, [1, 1, 1]);
    assert.equal(await midnight.locator('.day-stats b').first().innerText(), '2');
    assert((await midnight.inputValue('#dailyText')).includes('#daily=2027-03-17&r=000'));

    const privatePage = await open(browser, 'Europe/London', 390, '', false);
    if(await privatePage.locator('#btnEnter').isVisible())await privatePage.click('#btnEnter');await privatePage.click('#playDaily');
    await finish(privatePage, [2, 1, 1]);
    assert.match(await privatePage.locator('.day-line').first().innerText(), /0\s*\/\s*3/);
    assert.equal(await privatePage.inputValue('#dailyText'), web + '#daily=' + day + '&r=000');
    await privatePage.evaluate(() => {
      Object.defineProperty(navigator, 'share', { value: undefined });
      Object.defineProperty(navigator, 'clipboard', { value: undefined });
      document.execCommand = () => false;
    });
    await privatePage.click('#dailyShare');
    assert(await privatePage.locator('#dailyText').isVisible());
    assert(await privatePage.locator('#dailyText').evaluate(t =>
      t.selectionStart === 0 && t.selectionEnd === t.value.length));
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
    console.log('Friend comparison, archived date, linked study and patients, midnight rollover, streak, denied storage and offline play passed');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
