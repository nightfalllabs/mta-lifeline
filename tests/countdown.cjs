// Real input and a controlled browser clock. No public attempts are submitted.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const file=require('node:url').pathToFileURL(require('node:path').resolve(process.argv[2]||'index.html')).href;

async function exercise(browser,mobile){
  const p=await browser.newPage({offline:true,reducedMotion:'reduce',hasTouch:mobile,
    viewport:mobile?{width:390,height:844}:{width:1440,height:900}});
  const errors=[];
  p.on('pageerror',e=>errors.push(String(e)));
  await p.clock.install({time:new Date('2026-12-09T12:00:00Z')});
  await p.goto(file);
  await p.waitForSelector('#playDaily',{state:'attached'});
  await p.clock.pauseAt(new Date('2026-12-09T12:01:00Z'));
  const tick=ms=>p.clock.runFor(ms);
  const time=()=>p.evaluate(()=>S.t);
  async function speed(mult,label){
    const begin=await time();await tick(500);
    const elapsed=await time()-begin;
    assert(Math.abs(elapsed-mult*.5)<.32,label+' advanced '+elapsed+' simulated seconds in 0.5 seconds');
  }
  async function point(){
    return p.locator('#btnEvac').evaluate(el=>{
      el.scrollIntoView({block:'center',behavior:'instant'});
      const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      if(!el.contains(document.elementFromPoint(x,y)))throw Error('Countdown obscured at '+x+','+y);
      return {x,y};
    });
  }
  async function press(){
    const {x,y}=await point();await p.mouse.move(x,y);await p.mouse.down();
  }
  await p.evaluate(()=>{
    META.prebrief=META.hudSeen=META.muted=true;
    startRanked(1,'2026-12-05');S.paused=false;$('btnSceneSafe').click();
  });
  await tick(400);
  // The first press still requests help. Prepare a stable, qualifying patient
  // before testing the countdown, so deterioration cannot interrupt the hold.
  await press();await p.mouse.up();
  assert(await p.evaluate(()=>!!S.evac));
  await speed(1,'initial call');
  assert.match(await p.locator('#btnEvac').innerText(),/Hold for 12×/i);
  await p.evaluate(()=>{
    const finish=()=>{for(let k=0;k<500&&S.channel&&!S.over;k++)rankAdvance(.05)};
    for(const id of ['shears','pressure','dressing']){
      applyBagItem(BAG.find(x=>x.id===id),id==='shears'?undefined:S.injuries[0].site);finish();
    }
    runDiagnostic(DIAG.find(x=>x.id==='avpuChk'));finish();renderAll();
  });
  await tick(500);
  if(mobile){
    const cdp=await p.context().newCDPSession(p);
    const touch=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    for(const end of ['touchEnd','touchCancel']){
      await touch('touchStart',[await point()]);await tick(350);await speed(12,'touch hold');
      assert(await p.locator('#btnEvac').evaluate(el=>el.classList.contains('speeding')&&
        el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1&&
        el.getBoundingClientRect().right<=innerWidth),'Active countdown must fit on mobile');
      await touch(end);await speed(1,end);
    }
  }else{
    await press();await tick(350);await speed(12,'mouse hold');
    await p.mouse.move(5,5);await p.mouse.up();await speed(1,'release outside');
    await press();await tick(350);await speed(12,'second hold');
    await p.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await speed(1,'window blur');await p.mouse.up();
    for(const cls of ['warn','bad']){
      await press();await tick(350);await speed(12,'before '+cls);
      await p.evaluate(kind=>logEv('act','Test alert',kind),cls);
      await tick(100);await speed(1,cls+' interrupts acceleration');await p.mouse.up();
    }
    await press();await tick(350);
    await p.evaluate(()=>setPause(true));await speed(0,'paused');
    await p.evaluate(()=>setPause(false));await speed(1,'resume without fresh press');await p.mouse.up();
    for(const key of ['Space','Enter']){
      await p.locator('#btnEvac').focus();await p.keyboard.down(key);
      await tick(350);await speed(12,key+' hold');
      await p.keyboard.up(key);await speed(1,key+' release');
    }
    await press();await tick(15500);await p.mouse.up();
    const result=await p.evaluate(()=>({over:S.over,called:S.calledAt,result:rankedResult(S)}));
    assert.equal(result.over,'handoff');
    assert(result.result.eligible,JSON.stringify(result.result));
    assert(Math.abs(result.result.timeMs-result.called*1000-180000)<=51,'Score must include all simulated waiting time');
    assert.equal(result.result.trace.filter(([,code])=>code==='call').length,1);
    // A regular Wall case uses the other simulation loop.
    await p.evaluate(()=>{
      startGame(1,rankConfig(rankedSpec('2026-12-06',1)));
      S.paused=false;$('btnSceneSafe').click();callEvac();renderAll();
    });
    await tick(400);await press();await tick(350);await speed(12,'Wall hold');
    await p.mouse.up();await speed(1,'Wall release');
  }
  assert.deepEqual(errors,[]);
  await p.close();
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try{
    await exercise(browser,false);await exercise(browser,true);
    console.log('PASS countdown mouse, keyboard, touch, cancellation, normal release, Wall and scored automatic handoff.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
