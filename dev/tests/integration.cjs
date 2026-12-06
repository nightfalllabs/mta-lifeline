const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),{pathToFileURL}=require('url');
(async()=>{
const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});try{
const p=await b.newPage({offline:true,reducedMotion:'reduce',viewport:{width:390,height:844}}),errors=[],requests=[];
p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())});
p.on('dialog',d=>d.accept());p.setDefaultTimeout(4000);
const file=pathToFileURL(process.argv[2]||'index.html').href,ev=(...a)=>p.evaluate(...a);
await p.goto(file);await p.click('#quickHome');const hand=await ev('META.study.hand');assert.equal(new Set(hand.ids).size,3);
await p.click('#fcQuickView [data-fc-answer="2"]');
await p.locator('#fcQuizFeedback').waitFor();
await ev(()=>{META.challenge={'2026-12-05':{picks:[0,1,2],done:true,feedback:false,practice:false}};META.dailyDone={'2026-12-05:everyday':{sc:30,t:12,out:'gaps'},'2026-12-05:critical':{sc:92,t:47,out:'stable'},'2025-10-02':1};META.cardsDone={'fc-stroke':1};META.libSaved={'lib-stroke':1};return metaSave()});
await ev("llBay('resources')");const download=p.waitForEvent('download');await p.click('#btnExport');const buf=fs.readFileSync(await (await download).path()),profile=JSON.parse(buf);
await ev('localStorage.clear()');await p.reload();await ev("phase='lobby';show('scr-lobby');llBay('resources')");
await p.setInputFiles('#fileImport',{name:'backup.json',mimeType:'application/json',buffer:buf});await p.click('#btnConfirmYes');await p.waitForFunction(()=>META.study?.hand?.ids?.length===3);await p.reload();await p.click('#quickHome');
const after=await ev('exportPayload()');for(const k of ['challenge','dailyDone','cardsDone','libSaved','study'])assert.deepEqual(after[k],profile[k],k);
assert.deepEqual(after.study.hand.picks,[2]);
assert.equal(after.study.results[hand.ids[0]].total,1);
assert(await p.locator('#fcQuizFeedback').isVisible());
assert.deepEqual(await ev("cleanDaily({'2026-13-32:everyday':1,'2026-12-05:critical':{sc:3,t:1,out:'<script>'}})"),{});
console.log('Downloaded, imported and reloaded profile with retired daily history, bookmarks, cards and hand');
await ev('setTheme("dark")');await p.reload();assert.equal(await ev('META.theme'),'dark');
await p.click('#oneTerm');assert.equal(await ev("libById(libState.activeId).lvl"),'beg');
await p.reload();await p.click('#btnEveryday');await p.click('#btnConfirmYes');await p.waitForFunction(()=>S&&!S.paused);
assert(await ev('S.tier===1&&!S.ranked&&S.training'),'Home practice opens an unrated Green patient');
await p.reload();await ev("META.prebrief=META.hudSeen=true;META.muted=true;phase='lobby';renderLobby();show('scr-lobby')");
assert.equal(await ev('CAMPAIGN.length'),20);
const overflow=[];
for(const width of [320,390,768,1024,1366]){
 await p.setViewportSize({width,height:width<800?844:768});
 for(const bay of ['title','wall','library','cards','learn','triage','resources','game']){
 const v=await ev(bay=>{if(bay==='title')show('scr-title');else if(bay==='game'){startGame(1);S.paused=false}else{phase='lobby';show('scr-lobby');llBay(bay)}
 const e=document.querySelector('.screen.on'),a=$('btnEvac').getBoundingClientRect(),c=$('centerstage').getBoundingClientRect();
 const bad=[...e.querySelectorAll('*')].filter(x=>x.getBoundingClientRect().right>innerWidth+2).slice(0,6).map(x=>x.id||x.className?.toString());
 return [e.scrollWidth-e.clientWidth,document.documentElement.scrollWidth-innerWidth,a.bottom,c.top,bad]},bay);
 if(v[0]>2||v[1]>2)overflow.push([width,bay,v]);
 if(bay==='game'&&width<=768){assert(v[2]>0&&v[2]<844);assert(v[3]<844)}
 }
}
console.log('Overflow',JSON.stringify(overflow));
await ev(()=>{for(let tier=1;tier<=4;tier++){startGame(tier);engineTick(.1);renderAll();if(S.tier!==tier)throw Error('tier')}
 phase='lobby';show('scr-lobby');mciStart(Object.keys(MCI_SCENES)[0],'standard');mciAssess(0);mciTag(0,'yellow');mciExit();openStats()});
console.log('Home shortcuts, theme, five widths, four grades, triage assessment/tag and logbook exercised',errors,requests);
assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);assert.deepEqual(overflow,[]);
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
