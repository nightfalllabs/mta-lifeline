// Reproduce the unattended Red chest case without waiting seven hours or using a rated attempt.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(process.argv[2]||'index.html').href);
    const result=await page.evaluate(()=>{
      META.prebrief=META.hudSeen=META.muted=true;
      const t=SCEN[3].find(t=>t.moi.startsWith('Sealed chest wound'));
      const begin=(extra={})=>{
        Math.random=mulberry32(42);
        startGame(3,{...promoteTemplate(t),moi:t.moi,injuries:t.inj.slice(),vol:t.vol,temp:t.temp,env:t.env,...extra});
      };
      begin();
      let onset;
      while(S.t<900&&!S.over){
        engineTick(.05);
        if(S.arrest&&onset==null)onset=S.t;
      }
      const end=S.t;
      engineTick(.05);
      const cold={onset,end,stopped:S.t===end,out:S.over,count:countArrests(),temp:S.temp,
        title:$('aarTitle').textContent,review:$('aarPractice').textContent,
        report:$('srBox').textContent,history:META.history.at(-1).out};
      begin({temp:37});
      while(S.t<900&&!S.over)engineTick(.05);
      const warm={out:S.over,count:countArrests()};
      begin({startArrest:true,temp:31});
      const initial=countArrests();
      S.arrest=false;
      enterArrest(S,'pea');enterArrest(S,'pea');
      const repeat=countArrests();
      begin({injuries:[],preSeal:false,temp:31});
      engineTick(.05);
      const coldAlone=S.over;
      // A simulated pulse returning on the final tick must win over the budget check.
      enterArrest(S,'pea');S.temp=37;S.brain=.001;S.roscT=20;S.cprQ=1;
      S.hands=['CPR','CPR'];S.tensionP=0;S.TBV=S.TBVnorm;Math.random=()=>0;
      engineTick(.05);
      return {cold,warm,initial,repeat,coldAlone,recovered:!S.arrest&&!S.over};
    });
    const {cold,warm}=result;
    assert(cold.onset>0&&cold.end>cold.onset&&cold.end<900&&cold.stopped&&cold.temp<35);
    assert.equal(cold.out,'unresolved');
    assert.equal(cold.history,'unresolved');
    assert.equal(cold.count,1);
    assert.match(cold.title,/ARREST UNRESOLVED/);
    assert.match(cold.review,/outcome is unknown/i);
    assert.match(cold.report,/ARREST UNRESOLVED/);
    assert.match(cold.report,/Arrests\s*:\s*1/);
    assert.deepEqual(warm,{out:'dead',count:1});
    assert.equal(result.initial,1);assert.equal(result.repeat,2);
    assert(!result.coldAlone);assert(result.recovered);
    assert.deepEqual(errors,[]);
    console.log('PASS cold and warm arrest endpoints, repeat arrests, recovery, report and history');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
