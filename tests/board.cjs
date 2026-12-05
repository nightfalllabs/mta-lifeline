const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

const file = pathToFileURL(process.argv[2] || 'index.html').href;
const date = '2026-12-06';
const hash = '#ranked=' + date + '&tier=1';
const row = {rank:1,name:'Amber Badger ABCDEF',score:100,accuracy:100,completion:100,timeMs:18000};
const calls = [], errors = [];
let unavailable = false, posted = false;

// Keep all QA traffic inside the test, even when the release points at production.
async function mock(route) {
  const req = route.request(), url = new URL(req.url()), method = req.method();
  if (url.protocol === 'file:') return route.continue();
  if (!['/v1/board','/v1/read'].includes(url.pathname)) {
    errors.push('Unexpected request ' + url);
    return route.abort();
  }
  const headers = {
    'Access-Control-Allow-Origin':'*',
    'Access-Control-Allow-Methods':'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers':'Content-Type'
  };
  if (method === 'OPTIONS') return route.fulfill({status:204,headers});
  const data = method === 'GET' ? Object.fromEntries(url.searchParams) : req.postDataJSON();
  calls.push({method,path:url.pathname,data,url:url.href});
  if (unavailable) return route.fulfill({status:503,headers,json:{error:'Leaderboard unavailable. Your local practice still works.'}});
  if (method === 'POST' && url.pathname === '/v1/board') posted = true;
  return route.fulfill({headers,json:{date,tier:1,total:1,rows:[row],mine:posted?row:null,improved:posted}});
}

async function open(browser, width, timezoneId, fragment = '') {
  const p = await browser.newPage({viewport:{width,height:740},timezoneId,hasTouch:width<600,reducedMotion:'reduce',serviceWorkers:'block'});
  p.setDefaultTimeout(5500);
  p.on('pageerror',e=>errors.push(String(e)));
  await p.route('**/*',mock);
  await p.clock.setFixedTime(new Date(date+'T00:15:00Z'));
  await p.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}});
  });
  await p.goto(file+fragment);
  return p;
}

async function fits(p) {
  assert(await p.evaluate(()=>[document.documentElement,document.querySelector('#scr-ranked')].every(
    el=>el.scrollWidth<=el.clientWidth+1)), 'Board fits the viewport');
}

// Drive the real simulator to handoff so posting exercises the saved trace.
function completeRun() {
  S.paused=false;
  const finish=()=>{for(let k=0;k<500&&S.channel&&!S.over;k++)rankAdvance(.05)};
  const bag=(id,site)=>{applyBagItem(BAG.find(x=>x.id===id),site);finish()};
  callEvac();
  bag('shears');
  for(const j of S.injuries){
    if(j.vessel==='art')bag('tq',j.site);
    if(j.vessel==='ven'){bag('pressure',j.site);bag('dressing',j.site)}
    if(j.fract)bag('splint',j.site);
  }
  if(S.ranked.cold)bag('blanket');
  runDiagnostic(DIAG.find(x=>x.id==='avpuChk'));
  finish();
  handoff();
  return rankedResult(S).eligible;
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try {
    const p=await open(browser,320,'America/Toronto');
    await p.waitForSelector('[data-grade="1"]:visible');
    for(let tier=1;tier<=4;tier++)assert(await p.locator('[data-grade="'+tier+'"]:visible').count()>0);
    await p.locator('[data-grade="1"]:visible').first().click();
    await p.waitForSelector('#scr-ranked.on');
    const spec=await p.evaluate(d=>rankedSpec(d,1),date);
    assert((await p.innerText('#rankShell')).includes(spec.seed));
    await fits(p);
    assert(!await p.isVisible('#rankPost'));
    await p.click('#seedCopy');
    assert.equal(await p.evaluate(()=>window.copied),spec.seed);
    await p.click('#rankCopy');
    assert.equal(await p.evaluate(()=>window.copied),'https://nightfalllabs.github.io/mta-lifeline/'+hash);
    const archive=await open(browser,320,'UTC');
    await archive.click('#seedArchive summary');
    await fits(archive);
    const seeds=await archive.evaluate(d=>[1,2,3,4].map(t=>rankedSpec(d,t).seed),date);
    const listed=await archive.innerText('#seedRows');
    for(const seed of seeds)assert(listed.includes(seed),'Archive lists all four daily seeds');
    const cases=await archive.evaluate(d=>[1,2,3,4].map(t=>rankedSpec(d,t)),date);
    await archive.route('**/v1/seeds?*',route=>route.fulfill({
      headers:{'Access-Control-Allow-Origin':'*'},json:{date,cases}
    }));
    await archive.click('#seedVerify');
    await archive.locator('#seedStatus').filter({hasText:/all four patients match/i}).waitFor();
    cases[3].vol++;
    await archive.click('#seedVerify');
    await archive.locator('#seedStatus').filter({hasText:/differs/i}).waitFor();
    await archive.fill('#seedDate','2026-12-05');
    await archive.locator('#seedRows code').first().filter({hasText:/G0-/}).waitFor();
    const future=await archive.evaluate(()=>rankedSpec('2026-12-07',1).seed);
    await archive.fill('#seedInput',future);
    await archive.click('#seedReplay');
    assert(await archive.isVisible('#seedInput'),'A future call must stay closed');
    const damaged=spec.seed.slice(0,-1)+(spec.seed.endsWith('0')?'1':'0');
    await archive.fill('#seedInput',damaged);
    await archive.click('#seedReplay');
    assert(await archive.isVisible('#seedInput'),'A corrupted seed must not open a different call');
    await archive.fill('#seedInput',' '+spec.seed.toLowerCase()+' ');
    await archive.click('#seedReplay');
    await archive.waitForSelector('#scr-ranked.on');
    assert.equal(new URL(archive.url()).hash,hash);
    assert.equal(await archive.innerText('#rankShell h1'),spec.title);
    await archive.close();
    const other=await open(browser,1100,'Pacific/Auckland',hash);
    await other.waitForSelector('#scr-ranked.on');
    assert.equal(await other.innerText('#rankShell h1'),await p.innerText('#rankShell h1'));
    assert.deepEqual(await other.evaluate(d=>rankedSpec(d,1),date),spec);
    assert.equal(await other.evaluate(()=>new Date().getDate()),6);
    assert.equal(await p.evaluate(()=>new Date().getDate()),5);
    for(const tier of [2,3,4,1]) {
      await other.click('#rankShell [data-grade="'+tier+'"]');
      assert.equal(await other.getAttribute('#rankShell [aria-pressed=true]','data-grade'),String(tier));
      assert.equal(new URL(other.url()).hash,'#ranked='+date+'&tier='+tier);
    }
    await other.goto(file+'#ranked=2026-12-05&tier=1');
    await other.waitForSelector('#rankToday');
    assert(await other.isVisible('#rankStart'));
    assert(!await other.isVisible('#rankRead'));
    await other.click('#rankToday');
    assert.equal(new URL(other.url()).hash,hash);
    await other.close();
    assert.deepEqual(calls,[],'Opening and sharing are local');

    await p.evaluate(()=>{META.prebrief=META.hudSeen=true;META.opId='PRIVATE-DO-NOT-SEND'});
    await p.click('#rankStart');
    assert(await p.evaluate(completeRun));
    await p.click('#rankAAR button');
    await p.waitForSelector('#rankPost');
    await p.goto(file+hash);
    await p.reload();
    await p.waitForSelector('#rankPost');
    assert.deepEqual(calls,[],'Finishing and restoring a best never auto-post');
    unavailable=true;
    await p.click('#rankRead');
    await p.getByText(/unavailable/i).first().waitFor();
    unavailable=false;
    await p.click('#rankRead');
    await p.locator('#rankRows').getByText(row.name).waitFor();
    await fits(p);
    assert(!posted);
    assert.equal(calls.length,2);
    for(const c of calls){
      assert.equal(c.method,'GET');
      assert.equal(c.path,'/v1/board');
      assert.deepEqual(c.data,{date,tier:'1'});
    }
    assert.equal(await p.evaluate(()=>localStorage.getItem('ll.board.id')),null);
    await Promise.all([
      p.waitForResponse(r=>r.url().includes('/v1/board')&&r.request().method()==='POST'),
      p.click('#rankPost')
    ]);
    const submission=calls.at(-1);
    assert.equal(submission.path,'/v1/board');
    assert.equal(submission.method,'POST');
    assert.deepEqual(Object.keys(submission.data).sort(),['date','player','seed','tier','trace']);
    assert.equal(submission.data.seed,spec.seed);
    assert.match(submission.data.player,/^[a-f0-9]{32}$/);
    assert.equal(submission.data.date,date);
    assert.equal(submission.data.tier,1);
    assert(await p.evaluate(({date,tier,trace})=>verifyRanked(date,tier,trace).eligible,submission.data));
    await p.getByText('Your place',{exact:true}).waitFor();
    await p.reload();
    await p.click('#rankRead');
    await p.getByText('Your place',{exact:true}).waitFor();
    assert.equal(calls.length,4);
    assert.equal(calls.at(-1).path,'/v1/read');
    assert.equal(calls.at(-1).method,'POST');
    assert.deepEqual(calls.at(-1).data,{date,tier:1,player:submission.data.player});
    assert(!JSON.stringify(calls).includes('PRIVATE-DO-NOT-SEND'));
    assert.deepEqual(errors,[]);
    console.log('Ranked mobile, UTC links, opt-in, recovery, saved best and verified submission passed.');
  } finally { await browser.close() }
})().catch(e=>{console.error(e,errors);process.exitCode=1});
