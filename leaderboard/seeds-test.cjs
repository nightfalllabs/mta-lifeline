// Offline compatibility checks. No network, credentials or browser required.
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'rules.js'),'utf8');
const {rankedSpec,verifyRanked}=new Function(source+'\nreturn {rankedSpec,verifyRanked}')();
const tiers=[1,2,3,4],day0=Date.UTC(2026,11,6),ms=86400000;
const iso=i=>new Date(day0+i*ms).toISOString().slice(0,10);
const pins=['2026-12-05','2026-12-06','2027-01-01','2028-02-29','2036-12-31'];
const fixtures=pins.flatMap(d=>tiers.map(t=>rankedSpec(d,t)));
// A changed historical fixture breaks replay. Schedule a new version at a
// future UTC boundary instead of updating this checksum to hide the drift.
assert.equal(crypto.createHash('sha256').update(JSON.stringify(fixtures)).digest('hex'),
 '3d8ece09791094dd3d5b52fdc47d2d1a295296d7cde2a297fa5110f1b61ecff8');
assert.deepEqual(fixtures.slice(0,4).map(x=>x.id),['glass','steps','stairs','shed']);
for(const s of fixtures.slice(0,4)){
 assert.equal(s.generator,0);assert.equal(s.rngSeed,Date.parse(s.date)/ms+s.tier);
}
for(const d of ['2027-02-29','2026-12-32','2026-12-6','2026-12-06T00:00Z',null])assert.equal(rankedSpec(d,1),null);
for(const t of [0,5,'1',1.5,null])assert.equal(rankedSpec(iso(0),t),null);
const limbs={artThigh:'legL',artRadial:'armR',artBrachial:'armL',venForearm:'armR',venThigh:'legR',fxArm:'armL',fxWrist:'armR'};
const seeds=new Set();
function replay(s){
 let t=0;
 const trace=[[0,'call']];
 const perform=(name,delay)=>trace.push([t,'begin'],[t+=delay,name]);
 perform('open'+((1<<s.injuries.length)-1),4000);
 s.injuries.forEach((id,i)=>{
  if(id.startsWith('art'))perform('tq'+i,5000);
  if(id.startsWith('ven')){trace.push([t,'press'+i]);perform('dress'+i,6000)}
  if(id.startsWith('fx'))perform('splint'+i,7000);
 });
 if(s.cold)perform('warm',4000);
 perform('response',4000);trace.push([t,'safe']);
 const v=verifyRanked(s.date,s.tier,trace);
 assert(v.eligible&&v.score===100&&v.goals.every(g=>g.ok),s.seed);
}
for(const tier of tiers){
 const blockSize=[4,7,16,16][tier-1],block=new Set(),settings=new Set(),volumes=new Set(),variants=new Set();
 let prev=rankedSpec(iso(-1),tier).injuries.join();
 for(let i=0;i<3660;i++){
  const date=iso(i),s=rankedSpec(date,tier),ids=s.injuries,key=ids.join();
  assert.equal(s.generator,1);assert.equal(s.id,s.seed);
  assert.match(s.seed,new RegExp('^G1-'+date.replace(/-/g,'')+'-'+tier+'-[a-f0-9]{8}$'));
  assert(!seeds.has(s.seed));seeds.add(s.seed);
  assert.equal(s.rngSeed>>>0,s.rngSeed);
  assert.notEqual(key,prev);prev=key;
  if(i%blockSize===0)block.clear();
  assert(!block.has(key));block.add(key);
  assert(ids.length>=1&&ids.length<=3&&ids.every(x=>Object.hasOwn(limbs,x)));
  assert.equal(new Set(ids.map(x=>limbs[x])).size,ids.length);
  const art=ids.filter(x=>x.startsWith('art')).length,fx=ids.filter(x=>x.startsWith('fx')).length;
  assert(art<=1&&fx<=1);
  if(tier===1)assert(!art&&!s.cold&&ids.length===1);
  if(tier===2)assert(!art&&ids.length+Number(s.cold)===2);
  if(tier===3)assert(art||ids.length===2&&s.cold);
  if(tier===4)assert(art&&ids.length+Number(s.cold)>=3);
  assert.equal(s.tasks.length,3+ids.length+Number(s.cold));
  settings.add(s.title);volumes.add(s.vol);variants.add(key+'/'+s.cold);
  replay(s);
  // Returned objects must not share mutable data with the generator.
  const before=JSON.stringify(s);ids.pop();s.tasks[0][1]='mutated';
  assert.equal(JSON.stringify(rankedSpec(date,tier)),before);
 }
 assert.equal(settings.size,16);assert.equal(volumes.size,[9,9,7,5][tier-1]);
 console.log('Tier',tier,blockSize,'injury sets,',variants.size,'including cold variants');
}
console.log('PASS',seeds.size,'daily seeds, compatibility fixtures, UTC dates, gear limits, replay and deck boundaries.');
