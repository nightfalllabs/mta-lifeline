// Shared by the offline simulator and leaderboard. Only short event codes and
// simulated elapsed milliseconds cross this boundary. A valid trace is still
// self-reported. It cannot establish who played or prove clinical competence.
// First aid principles: American Red Cross, Bleeding (Life-Threatening External)
// https://www.redcross.org/take-a-class/resources/learn-first-aid/bleeding-life-threatening-external
// Timers, required kit and scoring weights below are game rules.
const RANK_CASES = [
 [
  ['glass','Broken display','A shop worker has a deep, steadily bleeding cut on the right forearm.', ['venForearm'],4800],
  ['trail','A fall on the trail','A walker fell onto their right hand. The wrist looks bent. The trail is remote and they need help getting out.', ['fxWrist'],4900],
  ['rink','At the rink','A skater fell on the left arm. The forearm looks bent and they cannot use it.', ['fxArm'],4900]
 ],
 [
  ['rain','Out in the rain','A soaked cyclist has a deep cut on the right forearm. Blood wells up steadily and they are shivering.', ['venForearm'],4550,true],
  ['steps','The station steps','A commuter fell through a glass panel. The right forearm is bleeding steadily and the left forearm looks bent.', ['venForearm','fxArm'],4600],
  ['fence','Climbing a fence','A walker has a steadily bleeding cut on the right thigh. They are cold after waiting outside.', ['venThigh'],4550,true]
 ],
 [
  ['mill','The loading bay','A worker has life-threatening bleeding from the left thigh despite pressure. A coworker can keep pressing while you prepare the kit. The patient feels cold.', ['artThigh'],4250,true],
  ['pane','A falling pane','A glazier has life-threatening bleeding from the right wrist despite a coworker holding pressure. Their left forearm looks bent after a fall.', ['artRadial','fxArm'],4200],
  ['stairs','Down the stairs','A fall left two steadily bleeding cuts, one on the right thigh and one on the right forearm. The patient feels cold.', ['venThigh','venForearm'],4250,true]
 ],
 [
  ['shed','The shed roof','A roof panel fell. A helper is pressing on life-threatening bleeding from the left thigh without success. The right forearm also bleeds steadily. The patient is cold.', ['artThigh','venForearm'],4100,true],
  ['ice','Through the ice hut wall','A helper cannot control life-threatening bleeding at the right wrist with pressure. The right thigh is also bleeding steadily and the left forearm looks bent. The patient is shivering.', ['artRadial','venThigh','fxArm'],4100,true],
  ['platform','A collapsed platform','A worker has life-threatening bleeding from the left thigh despite a helper holding pressure. The right wrist is bent. The patient is cold and pale.', ['artThigh','fxWrist'],4050,true]
 ]
];
const RANK_LIMBS={venForearm:'right forearm',venThigh:'right thigh',artThigh:'left thigh',artRadial:'right wrist',fxArm:'left forearm',fxWrist:'right wrist'};
function rankedSpec(date,tier){
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isInteger(tier)||tier<1||tier>4)return null;
 const day=Date.parse(date+'T00:00:00Z');
 if(!Number.isFinite(day)||new Date(day).toISOString().slice(0,10)!==date)return null;
 const n=(day-Date.UTC(2026,11,5))/86400000;
 const pool=RANK_CASES[tier-1], index=((n*(tier%2?1:-1)+tier-1)%pool.length+pool.length)%pool.length;
 const [id,title,scene,injuries,vol,cold=false]=pool[index];
 const tasks=[['call','Call for help or request evacuation early.']];
 injuries.forEach((inj,i)=>{
  const site=RANK_LIMBS[inj];
  if(inj.startsWith('ven'))tasks.push(['dress'+i,'Expose the '+site+', hold direct pressure and secure a pressure dressing.']);
  if(inj.startsWith('art'))tasks.push(['tq'+i,'As the trained responder, expose the '+site+' wound and control life-threatening bleeding with the limb tourniquet.']);
  if(inj.startsWith('fx'))tasks.push(['splint'+i,'Check the '+site+' and use the splint once bleeding is controlled.']);
 });
 if(cold)tasks.push(['warm','Use the thermal blanket.']);
 tasks.push(['check','After treatment, check response (AVPU) or pulse.'],['safe','Hand off alive with no outstanding concerns or action in progress.']);
 return {date,tier,id,title,scene,injuries:[...injuries],vol,cold,tasks,goals:tasks.map(x=>x[1])};
}
function verifyRanked(date,tier,trace){
 const spec=rankedSpec(date,tier);
 const invalid=(reason='This attempt could not be verified.')=>({eligible:false,reason,score:0,accuracy:0,completion:0,timeMs:0,goals:[],feedback:[]});
 if(!spec||!Array.isArray(trace)||trace.length>256)return invalid();
 const done=new Set(),pressed=new Map(),open=new Set(),seen=new Set();
 const injuries=spec.injuries, needs=spec.tasks.slice(1,-2).map(x=>x[0]);
 const treated=()=>needs.every(x=>done.has(x));
 const bleeding=()=>needs.some(x=>/^(dress|tq)/.test(x)&&!done.has(x));
 let time=0,start=null,called=null,penalty=0,ended=false,reason='',risk=false;
 const feedback=[];
 const deduct=(points,why)=>{penalty+=points;feedback.push(why+' (−'+points+')');};
 for(const row of trace){
  if(ended||!Array.isArray(row)||row.length!==2)return invalid();
  const [t,raw]=row;
  if(!Number.isInteger(t)||t%50!==0||t<time||t>3600000||typeof raw!=='string'||raw.length>24)return invalid();
  time=t;
  if(called!==null&&t-called>180050)return invalid();
  // Single-wound traces may omit index zero.
  const code=injuries.length===1&&['press','release','dress','tq','splint'].includes(raw)?raw+'0':raw;
  if(code==='call'){if(called!==null)return invalid();called=t;done.add('call');if(t>=25000)deduct(15,'Help requested after the early-call window');continue;}
  if(code==='error'){deduct(15,'The simulator flagged the order of care');continue;}
  if(code==='miss'){deduct(5,'A tool did not address the selected injury');continue;}
  if(code==='unsafe'){risk=true;continue;}
  if(code==='begin'){if(start!==null)return invalid();start=t;continue;}
  if(code==='safe'||code==='fail'){
   ended=true;
   if(code==='safe'&&called!==null&&start===null&&!risk)done.add('safe');
   else reason=risk?'An unsafe intervention makes this practice only.':'A safe, completed handoff is required.';
   continue;
  }
  const m=/^(press|release|dress|tq|splint)([0-2])$/.exec(code);
  const i=m?Number(m[2]):-1, action=m?m[1]:code, inj=injuries[i]||'';
  if(action==='press'||action==='release'){
   if(!open.has(i)||!inj.startsWith('ven')||done.has('dress'+i)||pressed.has(i)===(action==='press'))return invalid();
   if(action==='press')pressed.set(i,t);else{pressed.delete(i);deduct(10,'Pressure released before dressing');}
   continue;
  }
  if(start===null)return invalid();
  const elapsed=t-start, began=start;start=null;
  if(code==='cancel'||code==='other')continue;
  if(/^open[1-7]$/.test(code)||/^see[1-7]$/.test(code)){
   const mask=Number(code.slice(-1)), expose=code.startsWith('open');
   const multiple=!!(mask&(mask-1));
   if(mask>=2**injuries.length||elapsed<(expose?(multiple?4000:3000):(multiple?10000:4000)))return invalid();
   if(expose&&elapsed<4000&&!injuries.some((inj,k)=>(mask&(1<<k))&&(seen.has(k)||inj.startsWith('art'))))return invalid();
   for(let k=0;k<injuries.length;k++)if(mask&(1<<k)){seen.add(k);if(expose)open.add(k);}
   continue;
  }
  if(code==='response'||code==='pulse'){
   if(elapsed<(code==='response'?4000:3000))return invalid();
   if(treated())done.add('check');
   continue;
  }
  if(!needs.includes(code)||done.has(code))return invalid();
  if(action==='dress'){
   if(!pressed.has(i)||pressed.get(i)>began||elapsed<6000)return invalid();
   pressed.delete(i);
   if(needs.some(x=>x.startsWith('tq')&&!done.has(x)))deduct(20,'A less urgent wound was dressed before the life-threatening bleed was controlled');
  }else if(action==='tq'){
   if(!open.has(i)||elapsed<5000)return invalid();
  }else if(action==='splint'){
   if(!seen.has(i)||elapsed<7000)return invalid();
   if(bleeding())deduct(25,'Splint applied before bleeding was controlled');
  }else if(action==='warm'){
   if(elapsed<4000)return invalid();
   if(bleeding()&&!pressed.size)deduct(10,'Blanket applied before bleeding was addressed');
  }else return invalid();
  done.add(code);
 }
 const goals=spec.tasks.map(([key,txt])=>({txt,ok:done.has(key)}));
 const completion=Math.round(100*goals.filter(g=>g.ok).length/goals.length);
 const accuracy=risk?0:Math.max(0,100-penalty);
 const eligible=ended&&!risk&&completion===100;
 if(!eligible&&!reason)reason=ended?'Finish all the listed steps before handoff.':'Complete the case and hand off to the crew.';
 return {eligible,reason,score:Math.round(accuracy*completion/100),accuracy,completion,timeMs:time,goals,feedback};
}
