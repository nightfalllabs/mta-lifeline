const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});try{
const page=await b.newPage({viewport:{width:390,height:844},offline:true}),err=[];
page.on('pageerror',e=>{err.push(e.message);console.log(e.stack)});
await page.goto(require('url').pathToFileURL(require('path').resolve(process.argv[2]||'index.html')).href);
console.log(await page.evaluate(()=>{
 const check=(x,msg)=>{if(!x)throw Error(msg)};
 META.prebrief=META.hudSeen=true; META.muted=true;
 const begin=n=>{const l=CAMPAIGN[n-1]; startGame(l.tierEq,lessonCfgOf(l));S.paused=false};
 const act=id=>BAG.find(a=>a.id===id).act();
 const tick=t=>{for(let i=0;i<t*10&&!S.over;i++)engineTick(.1)};
 for(let i=1;i<=20;i++){begin(i);callEvac();handoff();check(!S.lessonResult.passed&&S.lessonResult.goals.every(g=>!g.ok)&&S.score===0,'passive route '+i);showAAR();}
 begin(15);callEvac();tick(10);noteCheck('talk');check(!lessonEvidence(S)[3].ok,'false reversal');
 const epi=BAG.find(x=>String(x.act).includes('epiDoses++'));epi.act();tick(44);handoff();check(S.lessonResult.passed,'treated 15 '+JSON.stringify(S.lessonResult));
 begin(17);callEvac();tick(5);noteCheck('talk');check(!lessonEvidence(S)[2].ok,'false cooling');act('cooldouse');while(!S.over&&S.temp>38.6&&S.t<75)engineTick(.1);check(!lessonEvidence(S)[2].ok,'still cooling');act('cooldouse');handoff();check(S.lessonResult.passed,'treated 17 '+JSON.stringify(S.lessonResult));
 let a=[];
 for(const [tier,key] of [[1,'choking'],[1,'anaphylaxis'],[2,'openChest']]){
 const tpl=SCEN[tier].find(t=>t.inj.includes(key));
 const cfg=Object.assign(promoteTemplate(tpl),{moi:tpl.moi,injuries:tpl.inj.slice(),vol:tpl.vol,temp:tpl.temp,daily:{date:key,track:'everyday',label:'Daily'}});
 startGame(tier,cfg);S.paused=false;callEvac();check(S.evac.eta===60,'timer');tick(10);handoff();showAAR();
 check(S.score===30&&META.history.at(-1).out==='gaps'&&META.dailyDone[key+':everyday'].out==='gaps','passive '+key+' '+JSON.stringify(S.review));
 buildSessionRecord(S);check($('srBox').textContent.includes('actions to review')&&buildDailyShareText(S).includes('actions to review'),'export');
 a.push([key,S.score,S.review.concerns]);
 }
 begin(15);callEvac();tick(120.2);check(S.over==='handoff'||S.over==='dead','automatic end');
 begin(17);return ['20 passive routes, treated 15/17, three passive daily regressions, timed ending',a];
}));
await page.evaluate(()=>{$('btnEvac').click();S.paused=false;});
await page.locator('#btnHandoff').click({timeout:3500});await page.locator('#btnConfirmNo').click({timeout:3500});
assert(await page.evaluate(()=>!S.paused&&!S.over));
await page.locator('#btnHandoff').click({timeout:3500});await page.locator('#btnConfirmYes').click({timeout:3500});await page.waitForSelector('#aarPractice',{timeout:3500});
assert(await page.evaluate(()=>S.over==='handoff'&&!S.lessonResult.passed));assert.deepEqual(err,[]);console.log('PASS browser handoff confirm/cancel and no page errors');
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
