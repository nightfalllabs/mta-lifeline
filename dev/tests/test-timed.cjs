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
 let totals={};let n=0;
 for(let i=1;i<=20;i++){begin(i);callEvac();tick(125);check(S.over&&S.lessonResult&&!S.lessonResult.passed,'auto route '+i);showAAR();n++;}
 for(let tier=1;tier<=4;tier++)for(const tpl of SCEN[tier]){
 const cfg=Object.assign(promoteTemplate(tpl),{moi:tpl.moi,injuries:tpl.inj.slice(),vol:tpl.vol,temp:tpl.temp});
 startGame(tier,cfg);S.paused=false;S.assessment=true;callEvac();tick(65);check(S.over,'auto end '+tpl.moi);showAAR();const row=META.history.at(-1);
 check(row.out!=='stable'&&row.sc<=30&&!row.rated,'passive '+tpl.moi+' '+JSON.stringify(row));totals[row.out]=(totals[row.out]||0)+1;n++;
 }
 return [n,totals];
}));
assert.deepEqual(err,[]);console.log('PASS timed passive routes and all wall templates');
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
