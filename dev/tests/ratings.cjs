// Disposable browser, real simulator, intercepted rating API. Never post QA scores.
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const file=pathToFileURL(process.argv[2]||'index.html').href;
const date='2026-12-05', link=file+'#ranked='+date+'&tier=1';
const name='Amber Wren A1B2C3';
const errors=[], calls=[];
let unavailable=false, started=false, finished=false, loseReply=true;
function profile(){
  const delta=finished?8:0;
  return {name,rating:delta,rank:2,
    today:[started?delta:null,null,null,null],played:started?2:1,
    history:started?[{date,tier:1,delta}]:[]};
}
async function mock(route){
  const req=route.request(),url=new URL(req.url()),method=req.method();
  if(url.protocol==='file:')return route.continue();
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type',
    'Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
  const reply=(json,status=200)=>route.fulfill({headers,json,status});
  if(method==='OPTIONS')return route.fulfill({headers,status:204});
  const body=method==='POST'?req.postDataJSON():Object.fromEntries(url.searchParams);
  const path=url.pathname;
  calls.push({path,method,body,url:url.href});
  if(path==='/v1/profile'){
    assert.deepEqual(Object.keys(body),['player']);
    return reply({date,mine:profile()});
  }
  if(path==='/v1/ratings'){
    return reply({date,page:0,total:2,rows:[
      {...profile(),rank:1,name:'Arctic Fox 123ABC',rating:2800},profile()]});
  }
  if(path==='/v1/start'){
    if(unavailable)return reply({error:'Rating service unavailable.'},503);
    const already=started;started=true;
    return reply({date,tier:1,already,delta:finished?8:0,mine:profile()});
  }
  if(path==='/v1/finish'){
    const already=finished;
    finished=true;
    if(loseReply){loseReply=false;return reply({error:'Response lost. Retry.'},503)}
    return reply({date,tier:1,already,eligible:true,delta:8,mine:profile()});
  }
  if(path==='/v1/overall')return reply({date,page:0,total:0,rows:[]});
  errors.push('Unexpected request '+url);return route.abort();
}
function completeGreen(){
  S.paused=false;
  const finish=()=>{for(let i=0;i<500&&S.channel&&!S.over;i++)rankAdvance(.05)};
  callEvac();
  const bag=(id,site)=>{applyBagItem(BAG.find(x=>x.id===id),site);finish()};
  bag('shears');
  for(const j of S.injuries){
    if(j.vessel==='art')bag('tq',j.site);
    if(j.vessel==='ven'){bag('pressure',j.site);bag('dressing',j.site)}
    if(j.fract)bag('splint',j.site);
  }
  if(S.ranked.cold)bag('blanket');
  runDiagnostic(DIAG.find(x=>x.id==='avpuChk'));finish();handoff();
  return rankedResult(S).eligible;
}
async function fits(p,selector){
  assert(await p.evaluate(sel=>[document.documentElement,document.querySelector(sel)]
    .every(el=>el.scrollWidth<=el.clientWidth+1),selector),'Overflow in '+selector);
}
async function main(){
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,
      reducedMotion:'reduce',timezoneId:'America/Toronto',serviceWorkers:'block'});
    p.setDefaultTimeout(5500);
    p.on('pageerror',e=>errors.push(String(e)));
    await p.context().route('**/*',mock);
    await p.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}}));
    await p.clock.setFixedTime(new Date(date+'T15:00:00Z'));
    const response=path=>p.waitForResponse(r=>r.request().method()!=='OPTIONS'&&new URL(r.url()).pathname==='/v1/'+path);
    async function clickAndWait(id,path){await Promise.all([response(path),p.click('#'+id)])}
    async function openCall(){
      await p.goto(link);await p.reload();await p.waitForSelector('#llStart');
      assert(!await p.isVisible('#rankStart'));
      assert(!await p.isVisible('#rankPost'));
      await p.evaluate(()=>{META.prebrief=META.hudSeen=true;META.opId='PRIVATE-TEST-NAME'});
    }
    await p.goto(file);
    await p.click('#llProfileOpen');await p.waitForSelector('#llPanel');
    assert.match(await p.innerText('#llSummary'),/\b0 Elo\b/);
    assert.equal(await p.locator('#llTitle,#llEquip,#llRanks,#llUnlocks,#llSummary svg').count(),0);
    assert.deepEqual(calls,[],'Opening a local profile should not send anything');
    await p.click('#llConnect');
    assert.deepEqual(calls,[],'Reading an unregistered profile stays local');
    await p.evaluate(()=>localStorage.setItem('ll.board.id','ab'.repeat(16)));
    await clickAndWait('llConnect','profile');
    await p.waitForSelector('#llShare');
    assert.match(await p.innerText('#llMine'),/\b0 Elo\b/);
    await clickAndWait('llStandings','ratings');
    await p.locator('#llList').getByText(/Arctic Fox/).first().waitFor();
    assert.match(await p.innerText('#llList'),/2,?800 Elo/);
    assert.doesNotMatch(await p.innerText('#llPanel'),/LifeLine Elite|Silver Elite|LLR|unlock titles/i);
    await fits(p,'#llPanel');
    const player=await p.evaluate(()=>localStorage.getItem('ll.board.id'));
    assert.match(player,/^[a-f0-9]{32}$/);
    const expected={player,date,tier:1,seed:await p.evaluate(d=>rankedSpec(d,1).seed,date)};
    await openCall();
    p.once('dialog',d=>d.dismiss());await p.click('#llStart');
    assert(!calls.some(c=>c.path==='/v1/start'),'Cancellation spent a rated attempt');
    unavailable=true;
    p.once('dialog',d=>d.accept());await clickAndWait('llStart','start');
    await p.waitForFunction(()=>!document.querySelector('#llStart').disabled);
    assert(!await p.isVisible('#rankStart'),'A service error must not unlock practice');
    unavailable=false;
    p.once('dialog',d=>d.accept());await clickAndWait('llStart','start');
    await p.waitForSelector('#scr-game.on');
    assert.deepEqual(calls.filter(c=>c.path==='/v1/start').at(-1).body,expected);
    const [,eligible]=await Promise.all([response('finish'),p.evaluate(completeGreen)]);
    assert(eligible);
    const submitted=calls.filter(c=>c.path==='/v1/finish');
    assert.equal(submitted.length,1);
    const {trace,...fields}=submitted[0].body;
    assert.deepEqual(fields,expected);
    assert(await p.evaluate(({date,tier,trace})=>verifyRanked(date,tier,trace).eligible,submitted[0].body));
    await p.waitForSelector('#rankAAR');await fits(p,'#rankAAR');
    assert(!await p.isVisible('#btnAgain')||await p.isDisabled('#btnAgain'),'No daily restart in debrief');
    await p.evaluate(()=>document.getElementById('btnAgain')?.click());
    assert(await p.isVisible('#scr-aar.on'),'Even an accidental replay event must leave the debrief intact');
    await p.waitForSelector('#llResult button');
    await p.goto(file);await p.reload();await p.click('#llProfileOpen');
    await clickAndWait('llPending button','finish');
    await p.waitForFunction(()=>/\b8 Elo\b/.test(document.querySelector('#llMine').innerText));
    await p.click('#llShare');
    const card=await p.evaluate(()=>window.copied);
    assert.match(card,/\b8 Elo\b/);
    assert(!card.includes(player));
    assert.doesNotMatch(card,/Silver Elite|LLR|I Need Healing/);
    assert.deepEqual(calls.filter(c=>c.path==='/v1/finish').at(-1).body,submitted[0].body);
    assert.equal(await p.evaluate(()=>localStorage.getItem('ll.pending1')),null);
    await openCall();
    assert(await p.isDisabled('#llStart'),'Used attempt remains locked after reload');
    await p.click('#rankBack');await p.click('#seedArchive summary');
    await p.fill('#seedInput',expected.seed);await p.click('#seedReplay');
    await p.waitForSelector('#scr-ranked.on');
    assert(await p.isDisabled('#llStart'),'Pasting a used seed cannot restore an attempt');
    assert(!await p.isVisible('#rankStart'));
    await p.click('#rankShell [data-grade="2"]');
    assert(await p.isEnabled('#llStart'),'Other colours remain available');
    // Stale local state must defer to the server and lock after an already-used response.
    await p.evaluate(id=>{localStorage.clear();localStorage.setItem('ll.board.id',id)},player);
    await openCall();
    if(await p.isEnabled('#llStart')){
      p.once('dialog',d=>d.accept());await clickAndWait('llStart','start');
      await p.waitForFunction(()=>document.querySelector('#llStart').disabled);
    }
    assert(await p.isVisible('#scr-ranked.on'),'Duplicate start must not launch a game');
    assert.equal(calls.filter(c=>c.path==='/v1/finish').length,2,'Retries only resend a settlement');
    // A fresh browser identity gets the direct success path, including its receipt.
    await p.evaluate(()=>localStorage.clear());
    started=finished=false;
    await p.setViewportSize({width:1280,height:850});
    await openCall();
    p.once('dialog',d=>d.accept());await clickAndWait('llStart','start');
    await p.waitForSelector('#scr-game.on');
    const [,success]=await Promise.all([response('finish'),p.evaluate(completeGreen)]);
    assert(success);
    await p.waitForFunction(()=>/\+8 Elo/.test(document.querySelector('#llResult')?.innerText));
    assert.match(await p.innerText('#llResult'),/\b8 Elo\b/);
    assert.notEqual(calls.filter(c=>c.path==='/v1/finish').at(-1).body.player,player);
    assert(!await p.isVisible('#btnAgain')||await p.isDisabled('#btnAgain'));
    // Follow the actual return path from a settled run, including its spent colour.
    await p.click('#btnLobby');
    const wall=p.locator('#bay-wall');
    await wall.waitFor();
    assert.match(await wall.locator('.rank-feature [data-grade="1"]').innerText(),/used/i);
    assert.doesNotMatch(await wall.innerText(),/Daily First Aid|Daily simulations|Daily Everyday|Daily Critical/i);
    // Reload after accepting but before handoff. The start already counts.
    await p.evaluate(()=>localStorage.clear());started=finished=false;
    await openCall();
    p.once('dialog',d=>d.accept());await clickAndWait('llStart','start');
    await p.waitForSelector('#scr-game.on');
    await openCall();assert(await p.isDisabled('#llStart'),'Reload cannot undo a start');
    assert(calls.every(c=>!c.url.includes(player)),'Browser ID exposed in URL');
    assert(!JSON.stringify(calls).includes('PRIVATE-TEST-NAME'));
    assert.deepEqual(errors,[]);
    console.log('PASS zero-based numeric Elo, sharing, mobile profile, lifetime board, consent, recovery, rated handoff, privacy and one-shot enforcement.');
  } finally {await browser.close()}
}
main().catch(e=>{console.error(e,errors);process.exitCode=1});
