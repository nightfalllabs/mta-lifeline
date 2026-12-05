const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert').strict,{pathToFileURL}=require('url');
(async()=>{
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
try{
const p=await browser.newPage({viewport:{width:390,height:844},offline:true});
const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});p.setDefaultTimeout(2500);
const file=process.argv[2]||'index.html';
await p.goto(pathToFileURL(file).href);const ev=x=>p.evaluate(x),click=x=>p.locator(x).first().click(),act=a=>click('[data-study="'+a+'"]');
console.log(await ev(`[FIELD_CARDS.length,MED_LIBRARY.length,publicIds.length,document.querySelectorAll('button[data-fcview]').length]`));
assert.deepEqual(await ev('[FIELD_CARDS.length,MED_LIBRARY.length,publicIds.length]'),[82,101,44]);
assert(await ev("MED_LIBRARY.every(e=>e.see.every(id=>libById(id)))"));
assert(await ev("cleanStudy({start:0,step:1,revealed:true}).hand.step===1 && !cleanStudy({ids:['stroke','stroke','asthma']}).hand"));
await ev('fcQuick()');
const ids=await ev('META.study.hand.ids');assert.equal(new Set(ids).size,3);
await act('flip');await act('again');await act('flip');await p.reload();
await ev('fcQuick()');assert.deepEqual(await ev('[META.study.hand.ids,META.study.hand.step,META.study.hand.revealed]'),[ids,1,true]);
await act('familiar');await act('flip');await act('again');await act('quiz');
for(const id of await ev('META.study.hand.quizOrder'))await act(id);
assert.match(await p.locator('#fcQuickView').innerText(),/3 of 3 matched/);
await act('next');assert((await ev('META.study.hand.ids')).every(id=>!ids.includes(id)));
await click('[data-fcview=deck]');await click('[data-q=todo]');assert.equal(await ev('fcFilteredList().length'),2);
await click('[data-q=all]');await click('#btnFcShuffle');await click('#btnFcNext');await click('#btnFcFlip');
const before=await ev('[fcState.idx,fcState.order,fcState.flipped]');await p.reload();
await ev("phase='lobby';show('scr-lobby');llBay('cards')");assert.deepEqual(await ev('[fcState.idx,fcState.order,fcState.flipped]'),before);
await click('[data-fcview=glossary]');await p.fill('#fcSearch','SpO2');assert(await p.locator('#glGrid article').count());
await ev("llBay('library')");
for(const [q,id] of Object.entries({'SpO₂':'spo2','Spo2':'spo2',stroke:'stroke',sepsis:'sepsis','passing out':'syncope','broken hip':'fracture',choking:'airway-anat','CO₂':'hypercapnia','DO2':'do2-fick','passed out':'syncope','heart attack':'acs','short of breath':'dyspnea','low blood sugar':'blood-glucose'})){
 await p.fill('#libSearch',q);const actual=await ev('libState.activeId');assert.equal(actual,'lib-'+id,q);
}
console.log('Quick, legacy restore, recall, resume, glossary and ranking passed',errors);
assert.deepEqual(errors,[]);
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
