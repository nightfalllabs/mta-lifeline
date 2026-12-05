const {chromium}=require('playwright');
const file=require('path').resolve(process.argv[2]||'index.html');
const {pathToFileURL}=require('url');
const fs=require('node:fs');
const source=f=>fs.readFileSync(f,'utf8').replaceAll('\r\n','\n').trim();
const rules=source(require('node:path').join(__dirname,'../leaderboard/rules.js'));
if(!source(file).includes(rules))throw Error('The standalone game and leaderboard rules differ.');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
 try{
 const page=await browser.newPage({offline:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(pathToFileURL(file).href);
 console.log(await page.evaluate(()=>{
 META.prebrief=META.hudSeen=true; META.muted=true;
 // Run the actual simulator for every distinct injury, cold and volume
 // combination observed in three years, plus launch and cutover fixtures.
 const cases=new Map(),families=new Set(),variants=new Set(),legacy=['glass','steps','stairs','shed'];
 for(let tier=1;tier<=4;tier++)for(let d=0;d<=1096;d++){
  const date=new Date(Date.UTC(2026,11,5+d)).toISOString().slice(0,10);
  const spec=rankedSpec(date,tier);
  if(!spec.seed||!Number.isInteger(spec.rngSeed))throw Error('Missing seed '+date);
  if(d===0&&(spec.generator!==0||spec.id!==legacy[tier-1]))throw Error('Changed launch case '+spec.id);
  if(d>0&&spec.generator!==1)throw Error('Missing generated call '+date);
  if(d<=2)cases.set(spec.seed,spec);
  if(!d)continue;
  const family=[tier,spec.cold,...spec.injuries].join('/');
  families.add(family);
  const key=family+'/'+spec.vol;
  if(!variants.has(key))cases.set(spec.seed,spec);
  variants.add(key);
 }
 if(families.size<=12)throw Error('Insufficient generated injury variety');
 for(const {date,tier,injuries} of cases.values()){
  const check=(ok,msg)=>{if(!ok)throw Error(date+' '+tier+' '+msg+' '+JSON.stringify(rankedResult(S))+' '+JSON.stringify(concernsAtTransfer(S))+' '+JSON.stringify(S.events.slice(-3)));};
  const finish=()=>{for(let k=0;k<500&&S.channel&&!S.over;k++)rankAdvance(.05);};
  const bag=(id,site)=>{applyBagItem(BAG.find(x=>x.id===id),site);finish();};
  const diag=id=>{runDiagnostic(DIAG.find(x=>x.id===id));finish();};
  const play=(mode)=>{
   if(mode==='modified'){
    const cfg=rankConfig(rankedSpec(date,tier));cfg.vol+=1;
    startGame(tier,cfg,{rankedDate:date});
   }else startRanked(tier,date);
   if(mode==='late')rankAdvance(26);
   callEvac();
   if(mode==='rewind')restoreSnapshot(0);
   if(mode==='miss')bag('pressure');
   if(mode==='cancel'){applyBagItem(BAG.find(x=>x.id==='shears'));abortChannel();handoff();return rankedResult(S);}
   if(mode==='early')diag('pulse');
   if(mode==='regional'){
    for(const j of S.injuries){
     if(!regionSurveyed(j.site)){regionClicked(j.site);finish();}
     if(j.vessel){regionClicked(j.site);finish();}
    }
   }else bag('shears');
   for(const j of S.injuries){
    if(j.vessel==='art')bag('tq',j.site);
    if(j.vessel==='ven'){bag('pressure',j.site);bag('dressing',j.site);}
    if(j.fract)bag('splint',j.site);
   }
   if(S.ranked.cold)bag('blanket');
   if(mode!=='early')diag(mode==='regional'?'pulse':'avpuChk');
   if(mode==='pending')runDiagnostic(DIAG.find(x=>x.id==='pulse'));
   handoff();return rankedResult(S);
  };
  const good=play('good');check(good.eligible&&good.score===100,'positive');
  check(S.injuries.map(j=>j.id).join()===injuries.join(),'patient must match generated injuries');
  check(play('regional').eligible,'region examination and pulse route');
  if(date>'2026-12-07')continue;
  check(JSON.stringify(good)===JSON.stringify(play('good')),'deterministic replay');
  for(const mode of ['rewind','cancel','early','pending','modified'])check(!play(mode).eligible,mode);
  check(!verifyRanked(date,tier,good.trace.map(([t,c])=>[Math.floor(t/2),c])).eligible,'impossible duration');
  check(!verifyRanked(date,tier,good.trace.slice(1)).eligible,'missing call');
  check(!verifyRanked(date,tier,[...good.trace,[good.timeMs,'safe']]).eligible,'duplicate handoff');
  for(const mode of ['miss','late']){
   const lower=play(mode);
   check(lower.eligible&&lower.score<good.score&&lower.feedback.length>0,mode+' accuracy feedback');
  }
  for(const trace of [null,{},[],Array(257).fill([0,'call']),[[0,'name or notes']],[[0,'safe']],[[0,'begin'],[-1,'cancel']],[[0.1,'call']],[[0,'unsafe'],...good.trace]]){
   check(!verifyRanked(date,tier,trace).eligible,'malformed or unsafe trace');
  }
  const bad=verifyRanked(date,tier,[[0,'error'],...good.trace]);check(bad.eligible&&bad.score<good.score,'quality penalty');
 }
 return {passedSeeds:cases.size,generatedFamilies:families.size,generatedVariants:variants.size};
 }));
 if(errors.length)throw Error(errors.join('\n'));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
