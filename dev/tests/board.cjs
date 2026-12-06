const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

const file = pathToFileURL(process.argv[2] || 'index.html').href;
const date = '2026-12-06';
const hash = '#ranked=' + date + '&tier=1';
const row = {rank:1,name:'Amber Badger ABCDEF',score:100,accuracy:100,completion:100,timeMs:18000};
const calls = [], errors = [];
let unavailable = false;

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
  assert.equal(method,url.pathname==='/v1/board'?'GET':'POST');
  return route.fulfill({headers,json:{date,tier:1,total:1,rows:[row],mine:method==='POST'?row:null}});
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

// Archived practice uses the simulator but must never post or spend a daily start.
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

// Exercise the actual combined board at both entry points. All scores are fixtures.
async function distribution(browser){
  const p=await open(browser,320,'UTC');
  const requests=[],player='ab'.repeat(16);
  const rows=Array.from({length:12},(_,i)=>({
    rank:i+1,name:'Player '+i,score:400-10*i,timeMs:120000,rating:20,grades:[100,100,100,100-10*Math.min(i,10)]
  }));
  rows.at(-1).score=0;
  let mode='normal';
  await p.route('**/v1/overall*',route=>{
    const req=route.request(),url=new URL(req.url());
    const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
    if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
    const data=req.method()==='POST'?req.postDataJSON():Object.fromEntries(url.searchParams);
    requests.push({url:url.href,data});
    if(mode==='fail')return route.fulfill({status:503,headers,json:{}});
    const page=Number(data.page),histogram=Array(401).fill(0);
    const all=mode==='empty'?[]:mode==='single'?rows.slice(0,1):rows;
    all.forEach(r=>histogram[r.score]++);
    const mine=data.player&&all.length?{...all.at(-1),page:Math.floor((all.length-1)/10)}:null;
    const json={date,page,total:all.length,rows:all.slice(page*10,page*10+10),mine,histogram};
    return route.fulfill({headers,json});
  });
  const wait=selector=>p.locator(selector).first().waitFor();
  assert.equal(requests.length,0);
  await p.click('#overallRefresh');
  await wait('#scorePlot .world-pin');
  assert.deepEqual(requests[0].data,{page:'0'});
  assert.equal(await p.evaluate(()=>localStorage.getItem('ll.board.id')),null);
  assert.equal(await p.innerText('.world-pin'),'Best · 400');
  assert.equal(await p.locator('#scorePlot svg rect').count(),12,'Chart includes every page');
  await p.evaluate(id=>localStorage.setItem('ll.board.id',id),player);
  await p.click('#overallRefresh');
  await wait('.world-pin.mine');
  assert.equal(await p.innerText('.world-pin'),'You · 0');
  assert.match(await p.innerText('#scorePlot'),/#12 worldwide/);
  assert.deepEqual(requests.at(-1).data,{player,page:0});
  assert(!requests.at(-1).url.includes(player));
  await p.focus('.world-graph');
  await p.keyboard.press('End');
  assert.equal(await p.getAttribute('.world-graph','aria-valuenow'),'400');
  await p.keyboard.press('Escape');
  assert.equal(await p.getAttribute('.world-graph','aria-valuenow'),'0');
  await p.click('#overallMine');
  await wait('#overallRows details.mine[open]');
  assert.match(await p.innerText('#overallRows'),/120.00 s simulated/);
  await p.click('#overallPrev');
  await wait('#overallNext');
  await p.click('#overallNext');
  await wait('#overallPrev');
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  mode='single';
  await p.setViewportSize({width:1280,height:900});
  await p.click('#btnEnter');
  await wait('#bay-wall #overallRows details.mine[open]');
  assert.equal(await p.innerText('.world-pin'),'You · 400');
  assert.equal(await p.locator('#scorePlot svg rect').count(),1);
  assert.equal(await p.locator('#desBoard').count(),1);
  mode='empty';await p.click('#overallRefresh');
  await p.getByText(/No qualifying scores yet/).waitFor();
  assert(await p.isHidden('#overallGrid'));
  mode='fail';await p.click('#overallRefresh');
  await p.getByText(/Scores unavailable/).waitFor();
  assert(await p.isHidden('#overallGrid'));
  await p.close();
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
    assert(!await p.isVisible('#rankStart'));
    assert(await p.isEnabled('#llStart'));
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
    assert(!await archive.isVisible('#rankStart'),'Pasting today’s seed must not enable practice');
    assert(await archive.isEnabled('#llStart'));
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
    await other.evaluate(()=>{META.prebrief=META.hudSeen=true});
    await other.click('#rankStart');
    assert(await other.evaluate(completeRun));
    await other.waitForSelector('#rankAAR');
    await other.click('#btnAgain');
    await other.waitForSelector('#scr-game.on');
    assert(await other.evaluate(completeRun));
    await other.waitForSelector('#rankAAR');
    await other.goto(file+'#ranked=2026-12-05&tier=1');
    await other.click('#rankToday');
    assert.equal(new URL(other.url()).hash,hash);
    await other.close();
    assert.deepEqual(calls,[],'Opening and sharing are local');

    await p.evaluate(()=>{META.prebrief=META.hudSeen=true;META.opId='PRIVATE-DO-NOT-SEND'});
    unavailable=true;
    await p.click('#rankRead');
    await p.getByText(/unavailable/i).first().waitFor();
    unavailable=false;
    await p.click('#rankRead');
    await p.locator('#rankRows').getByText(row.name).waitFor();
    await fits(p);

    assert.equal(calls.length,2);
    for(const c of calls){
      assert.equal(c.method,'GET');
      assert.equal(c.path,'/v1/board');
      assert.deepEqual(c.data,{date,tier:'1'});
    }
    assert.equal(await p.evaluate(()=>localStorage.getItem('ll.board.id')),null);
    const player='ab'.repeat(16);
    await p.evaluate(id=>localStorage.setItem('ll.board.id',id),player);
    await p.reload();
    await p.click('#rankRead');
    await p.getByText('Your place',{exact:true}).waitFor();
    assert.equal(calls.length,3);
    assert.equal(calls.at(-1).path,'/v1/read');
    assert.equal(calls.at(-1).method,'POST');
    assert.deepEqual(calls.at(-1).data,{date,tier:1,player});
    assert(!JSON.stringify(calls).includes('PRIVATE-DO-NOT-SEND'));
    await distribution(browser);
    assert.deepEqual(errors,[]);
    console.log('Ranked mobile, UTC links, archive replay, seed restrictions, recovery and private rank reads passed.');
  } finally { await browser.close() }
})().catch(e=>{console.error(e,errors);process.exitCode=1});
