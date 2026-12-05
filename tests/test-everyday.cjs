const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});try{
const page=await b.newPage({offline:true,viewport:{width:390,height:844}}),err=[];
page.on('pageerror',e=>{err.push(e.message);console.log(e.stack)});
await page.goto(require('url').pathToFileURL(require('path').resolve(process.argv[2]||'index.html')).href);
console.log(await page.evaluate(()=>{
 const tally={};let med=0,crit=0;
 for(let i=0;i<365;i++){
  const date=new Date(Date.UTC(2026,0,1+i)).toISOString().slice(0,10),d=dailySpec('everyday',date),k=d.cfg.injuries[0],c=dailySpec('critical',date);
  if(!k || !INJ[k] || JSON.stringify(d)!==JSON.stringify(dailySpec('everyday',date))) throw Error('bad daily '+date);
  const rand=mulberry32(strSeed('MTALL-v0.8-DAILY-'+date+'-critical')),level=rand()<.5?3:4;
  if(c.tier!==level||SCEN[level][Math.floor(rand()*SCEN[level].length)].moi!==c.cfg.moi)throw Error('critical changed');
  crit++;tally[k]=(tally[k]||0)+1;
  if(['odResp','anaphylaxis','drowning','choking','hypoglycemia','seizureDx','heatStroke','stroke','acs','asthma'].includes(k))med++;
 }
 META.prebrief=true;META.hudSeen=true;
 return {tally,med,crit,links:MED_LIBRARY.filter(e=>e.sim?.cfg?.injuries?.some(id=>PUBLIC_DRILLS[id])).map(e=>e.id)};
}));
for(const id of ['stroke','acs','asthma']){
 await page.evaluate(id=>launchCardSim(FIELD_CARDS.find(c=>c.id==='fc-'+id)),id);
 await page.locator('#btnSceneSafe').click({timeout:3000});
 await page.locator('#publicCall').click({timeout:3000});
 assert.deepEqual(await page.evaluate(()=>publicCaseGoals(S).map(g=>g.ok)),[true,false,false,false]);
 for(let i=0;i<3;i++){
  const n=await page.evaluate(i=>+!S.publicOrder[i],i);
  if(i===0)await page.locator('#publicAnswers button').nth(1-n).click({timeout:3000});
  await page.locator('#publicAnswers button').nth(n).click({timeout:3000});
 }
 assert.deepEqual(await page.evaluate(()=>publicCaseGoals(S).map(g=>g.ok)),[true,true,true,true]);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 if(await page.evaluate(()=>typeof requestHandoff==='function')){await page.locator('#publicHandoff').click({timeout:3000});await page.getByRole('button',{name:'Hand off now',exact:true}).last().click({timeout:3000});await page.waitForFunction(()=>S.over==='handoff',{},{timeout:3000});assert.equal(await page.evaluate(()=>S.score),100);await page.waitForTimeout(1300);}console.log(id,await page.evaluate(()=>[S.over,S.score,S.publicMiss]));
}
await page.evaluate(()=>startDaily('critical'));
assert.equal(await page.locator('#publicPractice').isVisible(),false);assert.deepEqual(err,[]);
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
