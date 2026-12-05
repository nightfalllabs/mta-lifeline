const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');

const file = pathToFileURL(process.argv[2] || 'index.html').href;
const tiers = ['beginner', 'intermediate', 'advanced'];
const errors = [];
const network = [];

async function page(browser) {
  const p = await browser.newPage({
    viewport: {width: 320, height: 720}, offline: true, reducedMotion: 'reduce'
  });
  p.setDefaultTimeout(4500);
  p.on('pageerror', e => errors.push(e.message));
  p.on('request', r => { if (/^https?:/.test(r.url())) network.push(r.url()); });
  await p.goto(file);
  return p;
}

const selectTier = (p,t) => p.locator('[data-fc-tier="'+t+'"]:visible').first().click();
const hand = p => p.evaluate(() => META.study.hand);
const answers = scope => scope+' [data-fc-answer]';
const quickPick = (p,n) => p.click('#fcQuickView [data-fc-answer="'+n+'"]');
const next = p => p.click('#fcQuickView [data-fc-next]');
const visibleFeedback = p => p.locator('#fcQuizFeedback:visible');

async function validateBank(p) {
  const info = await p.evaluate(() => ({
    ids: FIELD_CARDS.map(c => c.id), questions: FC_QUIZ,
    library: MED_LIBRARY.length, public: publicIds.length,
    crossLinks: MED_LIBRARY.every(e => e.see.every(id => libById(id)))
  }));
  assert.deepEqual([info.ids.length, info.library, info.public], [82, 101, 44]);
  assert(info.crossLinks);
  assert.deepEqual(Object.keys(info.questions).sort(), info.ids.slice().sort());
  const counts = Object.fromEntries(tiers.map(t => [t,0]));
  for (const [id,q] of Object.entries(info.questions)) {
    assert(tiers.includes(q.tier),id);
    counts[q.tier]++;
    assert(q.ask.trim() && q.why.trim(), id);
    assert.equal(q.choices.length,4,id);
    const options = q.choices.map(x => x.trim().toLowerCase());
    assert(options.every(Boolean) && new Set(options).size===4,id);
  }
  for (const t of tiers) assert(counts[t]>=6, 'Room for consecutive draws at '+t);
  console.log('Bank coverage',counts);
}

async function quickChecks(p) {
  await p.click('#quickHome');
  const initial = {};
  for (const [i,t] of tiers.entries()) {
    await selectTier(p,t);
    const h=await hand(p);
    assert.equal(h.ids.length,3);
    assert.equal(new Set(h.ids).size,3);
    assert(await p.evaluate(t => META.study.hand.ids.every(id=>FC_QUIZ[id].tier===t),t));
    initial[t]=h.ids;
    assert.equal(await p.locator(answers('#fcQuickView')).count(),4);
    assert.equal(await visibleFeedback(p).count(),0);
    if(t==='advanced'){
      const position=await p.locator(answers('#fcQuickView')).evaluateAll(
        (nodes,key)=>nodes.findIndex(n=>Number(n.dataset.fcAnswer)===key)+1,i);
      await p.keyboard.press(String(position));
    }else await quickPick(p,i);
    await visibleFeedback(p).waitFor();
    assert.deepEqual((await hand(p)).picks,[i]);
    // A second tap must not overwrite the answer or give a second credit.
    await p.evaluate(() => document.querySelector('#fcQuickView [data-fc-answer="3"]')?.click());
    assert.deepEqual((await hand(p)).picks,[i]);
    const record=await p.evaluate(()=>META.study.results[META.study.hand.ids[0]]);
    assert.equal(record.total,1);
    assert.equal(record.correct,Number(i===0));
  }
  await selectTier(p,'beginner');
  assert.deepEqual((await hand(p)).ids,initial.beginner);
  assert.deepEqual((await hand(p)).picks,[0]);
  await next(p);
  const answerOrder=()=>p.locator(answers('#fcQuickView')).evaluateAll(nodes=>nodes.map(n=>n.dataset.fcAnswer));
  const order=await answerOrder();
  await quickPick(p,3);
  await p.reload();
  await p.click('#quickHome');
  assert.deepEqual((await hand(p)).ids,initial.beginner);
  assert.deepEqual((await hand(p)).picks,[0,3]);
  await visibleFeedback(p).waitFor();
  assert.deepEqual(await answerOrder(),order,'Reload keeps the order of the four choices');
  await next(p);
  await quickPick(p,0);
  await next(p);
  assert.match(await p.locator('#fcQuickView').innerText(),/2\s*(?:\/|of|out of)\s*3/i);
  await p.click('#fcQuickView [data-fc-deal]');
  assert((await hand(p)).ids.every(id => !initial.beginner.includes(id)));
  await selectTier(p,'advanced');
  assert.deepEqual((await hand(p)).ids,initial.advanced);
  assert.deepEqual((await hand(p)).picks,[2]);
  await selectTier(p,'beginner');
  console.log('Three-card draws, separate tier progress, scoring, locking, reload and new hands passed');
}

async function deckChecks(p) {
  await p.click('[data-fcview=deck]');
  await selectTier(p,'beginner');
  await p.click('[data-q=missed]');
  assert(await p.evaluate(()=>fcFilteredList().some(c=>META.study.results[c.id]?.correct===0)));
  await p.click('[data-q=all]');
  await p.click('#btnFcShuffle');
  await p.click('#btnFcNext');
  await p.click('#fcCard [data-fc-answer="0"]');
  await visibleFeedback(p).waitFor();
  await p.click('#btnFcFlip');
  const snapshot=()=>p.evaluate(()=>[fcState.idx,fcState.order,fcFilteredList()[fcState.idx].id]);
  const before=await snapshot();
  await p.reload();
  await p.evaluate(()=>{phase='lobby';show('scr-lobby');llBay('cards');});
  assert.deepEqual(await snapshot(),before);
  await p.click('#btnFcPrev');
  await p.click('#btnFcNext');
  assert.deepEqual(await snapshot(),before);
  await p.click('#btnFcAgain');
  await p.click('[data-q=todo]');
  assert(await p.evaluate(id=>fcFilteredList().some(c=>c.id===id),before[2]));
  console.log('Missed and manual review queues, shuffled deck, notes and navigation passed');
}

async function exerciseEveryCard(p) {
  await p.click('#quickHome');
  await p.click('[data-fcview=deck]');
  const seen=new Set(),positions=new Set();
  for (const t of tiers) {
    await selectTier(p,t);
    await p.click('[data-q=all]');
    const batch=await p.evaluate(t=>{
      const output=[];
      for(let i=0;i<fcFilteredList().length;i++) {
        fcState.idx=i;
        fcState.flipped=false;
        renderFcDeck();
        const card=fcFilteredList()[i],q=FC_QUIZ[card.id],el=document.querySelector('#fcCard');
        const check=(ok,msg)=>{if(!ok)throw Error(card.id+' '+msg)};
        const norm=s=>s.replace(/\s+/g,' ').trim();
        const shown=s=>norm(el.innerText).includes(norm(s));
        check(q.tier===t,'tier mismatch');
        check(shown(q.scene||card.scene)&&shown(q.ask),'missing scenario or prompt');
        const buttons=[...el.querySelectorAll('[data-fc-answer]')];
        check(buttons.length===4,'option count');
        const order=buttons.map(b=>Number(b.dataset.fcAnswer));
        check([...order].sort().join('')==='0123','duplicate choice');
        check(buttons.every((b,j)=>norm(b.innerText).includes(norm(q.choices[order[j]]))),'choice labels');
        check(!shown(q.why),'explanation visible before answering');
        check(document.documentElement.scrollWidth<=innerWidth+1,'horizontal overflow');
        const picked=i%4;
        buttons[order.indexOf(picked)].click();
        const feedback=document.querySelector('#fcQuizFeedback');
        check(feedback&&norm(feedback.innerText).includes(norm(q.why)),'missing explanation');
        check(document.querySelectorAll('#fcQuizFeedback').length===1,'duplicate feedback id');
        check(el.querySelectorAll('[data-fc-answer]:disabled').length===4,'answer must lock');
        check(document.documentElement.scrollWidth<=innerWidth+1,'feedback overflow');
        const result=META.study.results[card.id];
        check(result?.total===1&&result.correct===Number(picked===0),'incorrect score');
        output.push([card.id,order.indexOf(0)]);
      }
      return output;
    },t);
    for(const [id,pos] of batch){seen.add(id);positions.add(pos);}
  }
  assert.equal(seen.size,82);
  assert.equal(positions.size,4,'Correct answers should appear in all four positions across the deck');
  await p.click('#fcCard [data-fc-retry]');
  assert.equal(await visibleFeedback(p).count(),0);
  await p.click('#fcReadNotes');
  assert(await p.locator('#fcNotes').isVisible());
  const previous=await p.evaluate(()=>META.study.results[fcFilteredList()[fcState.idx].id]);
  assert.equal(previous.total,1,'Reading notes does not score an attempt');
  await p.click('#fcCard [data-fc-answer="0"]');
  const retry=await p.evaluate(()=>META.study.results[fcFilteredList()[fcState.idx].id]);
  assert.deepEqual(retry,{total:2,correct:previous.correct+1,last:0});
  console.log('All 82 scenarios rendered, answered and scored at 320 px');
}

async function referenceChecks(p) {
  await p.click('[data-fcview=glossary]');
  await p.fill('#fcSearch','SpO2');
  assert(await p.locator('#glGrid article').count());
  await p.evaluate(()=>llBay('library'));
  for(const [q,id] of Object.entries({
    'SpO₂':'spo2',Spo2:'spo2',stroke:'stroke',sepsis:'sepsis','passing out':'syncope',
    'broken hip':'fracture',choking:'airway-anat','CO₂':'hypercapnia',DO2:'do2-fick',
    'passed out':'syncope','heart attack':'acs','short of breath':'dyspnea','low blood sugar':'blood-glucose'
  })){
    await p.fill('#libSearch',q);
    assert.equal(await p.evaluate(()=>libState.activeId),'lib-'+id,q);
  }
  console.log('Glossary, library aliases and ranking passed');
}

async function migrationChecks(p) {
  const migration=await p.evaluate(()=>{
    const fixed=cleanStudy({start:0,step:1,revealed:true});
    const mixed=cleanStudy({view:'quick',hand:{ids:['q-stroke','q-asthma','q-seizure'],step:2,revealed:true,answers:['q-stroke']}});
    const malformed=cleanStudy({ids:['stroke','stroke','asthma']});
    return {fixed,mixed,malformed};
  });
  assert.deepEqual(migration.fixed.hand.ids,['q-stroke','q-asthma','q-low-glucose']);
  assert.deepEqual(migration.mixed.hand.ids,['q-stroke','q-asthma','q-seizure']);
  for(const d of [migration.fixed,migration.mixed]){
    assert.equal(d.hand.step,0);
    assert.deepEqual(d.hand.picks,[]);
    assert.deepEqual(d.results,{});
  }
  assert(!migration.malformed.hand);
  // Load a pre-quiz saved hand through the real startup path. Its three
  // subjects survive even if they now belong to different levels.
  await p.evaluate(()=>{
    localStorage.setItem('mta_save',JSON.stringify({
      study:{view:'quick',hand:{ids:['q-stroke','q-asthma','q-seizure'],step:2,revealed:true}},
      cardsDone:{'q-stroke':1}
    }));
  });
  await p.reload();
  await p.click('#quickHome');
  assert.deepEqual((await hand(p)).ids,migration.mixed.hand.ids);
  assert.equal(await p.evaluate(()=>META.cardsDone['q-stroke']),1);
  assert.equal(await p.locator(answers('#fcQuickView')).count(),4);
  await quickPick(p,0);
  await p.reload();
  await p.click('#quickHome');
  assert.deepEqual((await hand(p)).picks,[0]);
  assert.deepEqual((await hand(p)).ids,migration.mixed.hand.ids);
  console.log('Legacy cards retained without awarding invented multiple-choice results');
}

(async()=>{
  const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try{
    const p=await page(b);
    await validateBank(p);
    await migrationChecks(await page(b));
    await quickChecks(p);
    await deckChecks(p);
    await referenceChecks(p);
    await exerciseEveryCard(await page(b));
    assert.deepEqual(errors,[]);
    assert.deepEqual(network,[]);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
