// Reproduce the 6 December Black call without spending an attempt or contacting the board.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const file=require('node:url').pathToFileURL(process.argv[2]||'index.html').href;

async function exercise(browser,width){
  const p=await browser.newPage({offline:true,viewport:{width,height:850},hasTouch:width<500});
  p.setDefaultTimeout(4000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.goto(file);
  assert.equal(await p.evaluate(()=>{
    META.prebrief=META.hudSeen=META.muted=true;
    startRanked(4,'2026-12-06');
    return S.ranked.seed;
  }),'G1-20261206-4-5b7818d0');
  const card=site=>p.locator('#injuryFindings [data-site="'+site+'"]');
  const marker=site=>p.locator('#injuryMarkers [data-site="'+site+'"]');
  const click=site=>width<500?p.tap('#rg-'+site):p.click('#rg-'+site);
  const finish=()=>p.evaluate(()=>{
    for(let i=0;i<500&&S.channel&&!S.over;i++)rankAdvance(.05);
    if(S.channel||S.over)throw Error('Could not complete action');
    renderAll();
  });
  const kit=async(id,site)=>{
    await p.evaluate(([id,site])=>applyBagItem(BAG.find(x=>x.id===id),site),[id,site]);
    await finish();
  };
  const thigh=card('legR'),arm=card('armL');
  assert.equal(await thigh.count(),0,'Undiscovered thigh was disclosed');
  assert.equal(await marker('legR').count(),0);
  assert.match(await arm.innerText(),/covered/i);
  assert.doesNotMatch(await arm.textContent(),/arterial pattern/i);
  await click('legR');await finish();
  assert.match(await thigh.innerText(),/covered/i);
  assert.doesNotMatch(await thigh.textContent(),/venous pattern/i);
  await click('legR');await finish();
  assert.match(await thigh.innerText(),/steady bleeding/i);
  assert.match(await thigh.innerText(),/venous pattern/i);
  assert.match(await arm.innerText(),/covered/i);
  await kit('shears');
  assert.match(await arm.innerText(),/pulsing bleeding/i);
  assert.match(await arm.innerText(),/arterial pattern/i);
  assert.match(await thigh.innerText(),/steady bleeding/i,'Second finding replaced the first');
  for(const site of ['armL','legR']){
    assert(await marker(site).isVisible(),'Missing body marker on '+site);
    assert(await card(site).isVisible(),'Missing findings on '+site);
    assert.equal(await marker(site).locator('text').textContent(),await card(site).locator('.pin').innerText());
    const ring=marker(site).locator('circle').first();
    await ring.scrollIntoViewIfNeeded();
    assert.equal(await ring.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.id;
    }),'rg-'+site,'Marker blocked the underlying exam or equipment drop target');
    assert(await card(site).evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.left>=-1&&r.right<=innerWidth+1&&el.scrollWidth<=el.clientWidth+1;
    }),'Clipped findings at '+width+'px');
  }
  const pin=marker('legR').locator('[data-finding]');
  if(width<500)await pin.tap();else await pin.click();
  assert.match(await thigh.innerText(),/long gash/i);
  await kit('tq','armL');
  assert.match(await arm.innerText(),/tourniquet|\bTQ\b/i);
  await kit('pressure','legR');
  assert.match(await thigh.innerText(),/pressure/i);
  await kit('dressing','legR');
  assert.match(await thigh.innerText(),/dress/i);
  assert(await thigh.evaluate(el=>el.open),'Updating care collapsed the open finding');
  assert(await marker('legR').isVisible(),'Treated injury vanished');
  await p.evaluate(()=>startRanked(1,'2026-12-06'));
  assert.equal(await thigh.count()+await arm.count()+await marker('legR').count()+await marker('armL').count(),0,
    'Findings leaked into the next patient');
  await click('armR');await finish();
  assert(await marker('armR').isVisible(),'No marker for a non-bleeding injury');
  assert.match(await card('armR').innerText(),/wrist|swelling|swollen|deform/i);
  await p.evaluate(()=>startRanked(4,'2026-12-06'));
  await kit('shears');
  await kit('tq','legR');
  assert.match(await p.evaluate(()=>rankedResult(S).reason),/tourniquet on the right thigh/i);
  assert.match(await thigh.innerText(),/bleeding stopped/i);
  await p.evaluate(()=>{S.injuries.find(j=>j.site==='legR').ctl.tqTight=.3;renderAll()});
  assert.match(await thigh.innerText(),/bleeding resumed/i);
  assert.match(await thigh.innerText(),/tourniquet loose/i);
  assert.deepEqual(await p.evaluate(()=>{
    const failures=[];
    for(const t of Object.values(INJ)){
      S={...S,paused:true,injuries:[{...t,found:true,exposed:true,ctl:{sealOK:true}}]};
      updateBody();
      const card=document.querySelector('.finding'),pin=document.querySelector('#injuryMarkers [data-site]');
      if(!card?.textContent.includes(t.look)||!pin||pin.innerHTML.includes('NaN')||
          (t.internal&&/Arterial pattern|Venous pattern/.test(card.textContent)))failures.push(t.id);
    }
    return failures;
  }),[],'All exposed findings must have a marker and observation');
  assert.deepEqual(errors,[]);
  await p.close();
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try{
    for(const width of [1250,320])await exercise(browser,width);
    console.log('PASS exposed Black injuries, persistent markers, treatment, mobile, reset and wrist findings.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
