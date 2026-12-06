const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});try{
const page=await b.newPage({offline:true,viewport:{width:390,height:844}}),err=[];
page.on('pageerror',e=>{err.push(e.message);console.log(e.stack)});
await page.goto(require('url').pathToFileURL(require('path').resolve(process.argv[2]||'index.html')).href);
await page.evaluate(()=>{META.prebrief=true;META.hudSeen=true;});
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
await page.evaluate(()=>startGame(3));
assert.equal(await page.locator('#publicPractice').isVisible(),false);assert.deepEqual(err,[]);
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
