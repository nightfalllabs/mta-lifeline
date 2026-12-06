// Offline regression checks for cached panels and the rolling monitor history.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const file=require('node:url').pathToFileURL(require('node:path').resolve(process.argv[2]||'index.html')).href;

(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try{
    const page=await browser.newPage({offline:true});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(file);
    await page.evaluate(()=>{
      const check=(ok,msg)=>{if(!ok)throw Error(msg)};
      META.prebrief=META.hudSeen=META.muted=true;
      const begin=()=>{
        startGame(2,rankConfig(rankedSpec('2026-12-06',2)));
        Object.assign(S,{bystanderView:false,SBP:120,HR:76,arrest:false,hideMarch:false,marchPrompt:false});
      };
      begin();
      S.env.dark=true;
      const panels=()=>{renderVitals();renderCrit();renderStatus()};
      panels();
      const ids=['vitboard','critlist','acuity','statusline','envline'];
      const first=ids.map(id=>$(id).firstChild);
      panels();
      ids.forEach((id,i)=>check(first[i]&&first[i]===$(id).firstChild,id+' rebuilt despite identical output'));
      S.hideMarch=true;S.env.dark=false;S.avpu='U';panels();
      check($('critlist').querySelector('.march-hidden'),'Hidden checklist stayed visible');
      check(!$('envline').textContent.includes('DARKNESS'),'Old environment retained');
      check($('statusline').textContent.includes('unresponsive'),'Status did not change');
      S.hideMarch=false;S.marchPrompt=true;panels();
      check($('critlist').querySelector('.march-prompt'),'Prompt checklist did not replace hidden state');
      S.over='dead';panels();
      check(['statusline','acuity'].every(id=>$(id).textContent.includes('EXPIRED')),'Expired status missing');
      begin();panels();
      check(!ids.some(id=>$(id).textContent.includes('EXPIRED')),'Expired state leaked to next patient');
      check($('critlist').querySelector('.met,.unmet'),'Regular checklist did not return');

      const cv=$('monitorCv');
      const sensors=on=>{S.leads=S.pox=on;renderVitals()};
      const samples=key=>cv[key].filter(Number.isFinite).length;
      const fill=()=>{
        sensors(true);
        for(let i=0;i<80;i++)drawMonitor();
        for(const key of ['_ecg','_plt'])check(samples(key)>60,'Missing live trace '+key);
      };
      const fresh=reason=>{
        sensors(true);drawMonitor();
        for(const key of ['_ecg','_plt'])check(samples(key)<10,reason+' retained '+samples(key)+' old '+key+' samples');
      };
      fill();sensors(false);
      check(getComputedStyle(cv).display==='none','Disconnected monitor visible');
      fresh('Reconnect');
      for(const [sensor,key] of [['leads','_ecg'],['pox','_plt']]){
        fill();
        S[sensor]=false;renderVitals();drawMonitor();
        S[sensor]=true;renderVitals();drawMonitor();
        check(samples(key)<10,sensor+' retained old samples while the other sensor stayed attached');
      }
      fill();begin();fresh('Next patient');
      S.snaps=[{t:S.t,s:snapshot()}];
      fill();restoreSnapshot(0);fresh('Rewind');

      const tempTile=()=>[...$('vitboard').querySelectorAll('.vtile')].find(el=>el.textContent.includes('TEMP'));
      S.lastTempT=S.t;
      for(const [temp,severity] of [[38.5,'warn'],[39.6,'warn'],[40,'crit'],[33.9,'crit']]){
        S.lastTemp=temp;renderVitals();
        check(tempTile().classList.contains('al-'+severity),'Inconsistent temperature alert at '+temp);
      }
      S.t+=121;renderVitals();
      check(tempTile().classList.contains('stale')&&!tempTile().querySelector('.albell'),'Expired measurement still alarming');
      Object.assign(S,{gag:true,skullFx:true,vomitT:0,adjunct:null});
      for(const id of ['opa','npa']){
        S.bag[id]=0;
        const before=S.events.length;
        BAG.find(item=>item.id===id).act();
        check(S.bag[id]===0&&!S.vomitT&&!S.adjunct&&S.events.length===before,'Empty '+id+' changed the patient');
      }
    });
    assert.deepEqual(errors,[]);
    console.log('PASS cached panels, trace isolation, temperature alerts and empty airway kit.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
