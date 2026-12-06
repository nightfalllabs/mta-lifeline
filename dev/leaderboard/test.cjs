// Node 22.13+ with node:sqlite. No network, account, Wrangler or deployed database required.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
const read=n=>fs.readFileSync(path.join(__dirname,n),'utf8');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'mtall-board-'));
const dbPath=path.join(temp,'test.sqlite');
let sql;
function connect(){
  sql=new DatabaseSync(dbPath);
  sql.exec(read('schema.sql'));
}
// Minimal D1 adapter. Execute the real prepared statements, triggers and transaction in SQLite.
const DB={
  prepare(text){return {bind(...args){return {all(){return this.run()},run(){
    const stmt=sql.prepare(text);
    if(/^(SELECT|WITH)/.test(text))return {results:stmt.all(...args)};
    return {meta:{changes:stmt.run(...args).changes},results:[]};
  }}}}},
  batch(queries){
    sql.exec('BEGIN');
    try{const rows=queries.map(q=>q.run());sql.exec('COMMIT');return rows}
    catch(e){sql.exec('ROLLBACK');throw e}
  }
};
const worker=async rules=>(await import('data:text/javascript;base64,'+Buffer.from(rules+'\n;\n'+read('worker.js')).toString('base64'))).default;
const permit={limit:async()=>({success:true})},env={DB,READ_LIMIT:permit,WRITE_LIMIT:permit};
const origin='https://nightfalllabs.github.io',api='https://test.invalid/v1/',today='2026-12-05';
const player=i=>i.toString(16).padStart(32,'0');
const board=(i=1,tier=1)=>({date:today,tier,player:player(i)});
const submit=(i,code,tier=1)=>({...board(i,tier),trace:[[0,code]]});
let service;
async function req(name,body,status=200,opts={}){
  const method=opts.method||(body===undefined?'GET':'POST');
  const headers={Origin:origin,'Content-Type':'application/json',...opts.headers};
  const request=new Request(api+name,{method,headers,body:typeof body==='string'?body:JSON.stringify(body)});
  const res=await service.fetch(request,opts.env||env);
  if(status!==403)assert.equal(res.headers.get('access-control-allow-origin'),headers.Origin);
  assert.equal(res.headers.get('cache-control'),'no-store');
  const json=res.status===204?null:await res.json();
  assert.equal(res.status,status,JSON.stringify(json));
  if(status>=400)assert.equal(typeof json.error,'string');
  return json;
}
async function main(){
  const realDate=Date;
  let clock=today;
  global.Date=class extends realDate {
    constructor(...args){super(...(args.length?args:[clock+'T12:00:00Z']))}
    static now(){return realDate.parse(clock+'T12:00:00Z')}
  };
  connect();
  service=await worker(read('rules.js'));
  const [published,parallel]=await Promise.all([req('seeds'),req('seeds?date='+today)]);
  assert.deepEqual(published,parallel);
  assert.deepEqual(published.cases.map(c=>c.tier),[1,2,3,4]);
  assert.equal(new Set(published.cases.map(c=>c.seed)).size,4);
  await req('seeds?date=2026-12-04',undefined,404);
  await req('seeds?date=2026-12-06',undefined,404);
  await req('seeds?date=2026-02-30',undefined,400);
  await req('seeds?date='+today+'&date='+today,undefined,400);
  await req('seeds',{},405);
  await req('seeds',undefined,204,{method:'OPTIONS',headers:{Origin:'null'}});
  await req('start',{...board(333),seed:'wrong'},409);
  const list='board?date='+today+'&tier=1';
  const empty=await req('overall');
  assert.deepEqual(empty,{date:today,page:0,total:0,rows:[],mine:null,histogram:Array(401).fill(0)});
  const preflight=await service.fetch(new Request(api+'overall',{method:'OPTIONS',headers:{Origin:'null'}}),env);
  assert.equal(preflight.status,204);
  assert.match(preflight.headers.get('access-control-allow-methods'),/POST/);
  await req('overall?player='+player(1),undefined,400);
  await req('overall?page=0',{player:player(1),page:0},400);
  await req('overall',{player:'invalid',page:0},400);
  for(const page of [-1,0.5,'0',10000000])await req('overall',{player:player(1),page},400);
  await req('overall',{player:player(1),page:0},429,{env:{...env,READ_LIMIT:{limit:()=>({success:false})}}});
  assert.deepEqual(await req(list),{date:today,tier:1,total:0,rows:[],mine:null});
  await req('finish',undefined,204,{method:'OPTIONS',headers:{Origin:'null'}});
  await req(list,undefined,403,{headers:{Origin:'https://example.net'}});
  await req(list+'&player='+player(1),undefined,400);
  await req('read',undefined,405);
  await req('finish','{',400);
  await req('finish','x'.repeat(17000),413);
  await req('finish',submit(1,'x'),415,{headers:{'Content-Type':'text/plain'}});
  await req('finish',{...submit(1,'x'),score:100},400);
  await req('finish',{...board(1),trace:Array(257).fill([0,'x'])},400);
  await req('finish',{...board(1),trace:[[1,'x',{}]]},400);
  await req('read',{...board(1),player:'not a player'},400);
  await req('read',board(1,5),400);
  await req('read',{...board(1),date:'2026-12-04'},409);
  await req('read',board(1),429,{env:{...env,READ_LIMIT:{limit:()=>({success:false})}}});
  await req('finish',submit(1,'x'),429,{env:{...env,WRITE_LIMIT:{limit:()=>({success:false})}}});
  await req('board',submit(1,'x'),405);
  await req('read',board(1),503,{env:{...env,DB:{}}});
  // Pre-upgrade rows keep their historical ordering but cannot be replaced.
  const digest=i=>require('node:crypto').createHash('sha256').update('mtall/v1/'+player(i)).digest('hex');
  const legacy=(i,score,accuracy,completion,time,tier=1)=>sql.prepare('INSERT INTO runs VALUES(?,?,?,?,?,?,?)')
    .run(today,tier,digest(i),score,accuracy,completion,time);
  legacy(1,80,80,80,4000);
  const first=await req('read',board(1));
  assert.equal(first.total,1);
  assert.match(first.mine.name,/^[A-Za-z]+ [A-Za-z]+ [0-9A-F]{6}$/);
  assert(!JSON.stringify(first).includes(player(1)));
  await req('start',board(1),409);
  assert.equal((await req('profile',{player:player(1)})).mine,null);
  assert.deepEqual(await req('read',board(1)),first);
  legacy(2,80,80,80,4000);
  legacy(3,80,80,80,4050);
  legacy(4,80,80,79,1000);
  legacy(5,80,79,100,500);
  assert.deepEqual((await req(list)).rows.map(r=>r.rank),[1,1,3,4,5]);
  for(const [i,rank] of [1,1,3,4,5].entries()){
    assert.equal((await req('read',board(i+1))).mine.rank,rank);
  }
  for(let i=6;i<=20;i++)legacy(i,90,80,80,i*50);
  const own=await req('read',board(5));assert.equal(own.total,20);assert.equal(own.rows.length,10);assert.equal(own.mine.rank,20);
  legacy(1,10,20,30,4000,2);
  const separate=await req('read',board(1,2));
  assert.equal(separate.total,1);assert.equal(separate.mine.name,first.mine.name);
  const pages=await Promise.all([req('overall?page=0'),req('overall?page=1')]);
  const all=pages.flatMap(p=>p.rows),combined=all.find(r=>r.name===first.mine.name);
  assert.equal(pages[0].total,20);assert.equal(new Set(all.map(r=>r.name)).size,20);
  assert.equal(combined.score,combined.grades[0]+10);
  assert.deepEqual(combined.grades.slice(1),[10,null,null]);
  assert(!JSON.stringify(all).includes('"player"'));
  const bins=Array(401).fill(0);bins[80]=4;bins[90]=16;
  for(const page of pages){
    assert.deepEqual(page.histogram,bins);
    assert.equal(page.mine,null);
  }
  const personal=await req('overall',{player:player(1),page:0});
  assert.deepEqual(personal.mine,{...combined,page:1});
  assert.deepEqual(personal.rows,pages[0].rows);
  assert.deepEqual(personal.histogram,bins);
  assert(!JSON.stringify(personal).includes(digest(1)));
  assert(!JSON.stringify(personal).includes(player(1)));
  const outside=await req('overall',{player:player(65535),page:55});
  assert.deepEqual(outside,{...pages[0],page:55,rows:[]});
  // Tied ranks can span pages. Each player's jump link must land on their row.
  sql.exec('SAVEPOINT distribution');
  for(let i=100;i<112;i++)legacy(i,99,99,100,1000);
  for(let t=1;t<=4;t++)legacy(120,100,100,100,1000,t);
  legacy(121,0,0,0,1000);
  const lastTie=Array.from({length:12},(_,i)=>100+i).sort((a,b)=>digest(a).localeCompare(digest(b))).pop();
  const tied=await req('overall',{player:player(lastTie),page:1});
  assert.equal(tied.mine.rank,2);assert.equal(tied.mine.page,1);
  assert(tied.rows.some(row=>row.name===tied.mine.name));
  assert.equal(tied.histogram[0],1);assert.equal(tied.histogram[400],1);
  assert.equal(tied.histogram[99],12);assert.equal(tied.histogram.reduce((a,b)=>a+b,0),34);
  clock='2026-12-06';
  assert.deepEqual(await req('overall',{player:player(lastTie),page:0}),{...empty,date:clock});
  clock=today;sql.exec('ROLLBACK TO distribution; RELEASE distribution');
  console.log('PASS full daily histogram, private marker, ties across pages, score endpoints and UTC rollover.');
  sql.close();connect();
  assert.deepEqual(await req('read',board(5)),own);
  assert(!sql.prepare('SELECT player FROM runs').all().some(r=>r.player===player(1)));
  // Thirty UTC dates include Nov 6. Sweep at most five batches per invocation,
  // preserve that boundary, and keep score bins consistent during the backlog.
  sql.exec(`WITH RECURSIVE ids(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM ids WHERE i<2501)
    INSERT INTO runs SELECT '2026-11-05',1,'expired'||i,10,10,10,1000 FROM ids;
    INSERT INTO runs VALUES('2026-11-06',1,'keep',10,10,10,1000)`);
  await service.scheduled({},env);
  assert.equal(sql.prepare("SELECT n FROM score_counts WHERE day='2026-11-05'").get().n,1);
  await service.scheduled({},env);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM score_counts WHERE day<'2026-11-06'").get().n,0);
  assert.equal(sql.prepare("SELECT n FROM score_counts WHERE day='2026-11-06'").get().n,1);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM runs').get().n,22);
  console.log('PASS SQL persistence, isolation, ties, exact personal ranks, idempotency, expiry, input limits, CORS and rate controls.');
  service=await worker(read('rules.js'));
  const trace=[[0,'call'],[0,'begin'],[4000,'open1'],[4000,'press'],[4000,'begin'],[10000,'dress'],[10000,'begin'],[14000,'response'],[14000,'safe']];
  await req('board',{...board(88),trace},405);
  await req('finish',{...board(88),trace},409);
  const id=91,who={player:player(id)},start=board(id),finish={...start,trace};
  assert.equal((await req('profile',who)).mine,null);
  await req('finish',finish,409);
  await req('start',{...start,date:'2026-12-04'},409);
  await req('start',{...start,rating:2000},400);
  const [a,b]=await Promise.all([req('start',start),req('start',start)]);
  assert.notEqual(a.already,b.already);
  assert.equal(a.mine.rating,0);assert.equal(a.mine.played,1);
  assert.deepEqual(a.mine.today,[0,null,null,null]);
  await req('profile',{...who,title:'I Need Healing'},400);
  const win=await req('finish',finish);
  assert(win.eligible&&!win.already);assert.equal(win.delta,8);
  assert.equal(win.mine.rating,8);assert.deepEqual(win.mine.unlocked,[]);
  assert.equal((await req('read',start)).mine.score,100);
  const replay=await req('finish',{...start,trace:[]});
  assert(replay.already&&replay.eligible);assert.equal(replay.mine.rating,8);
  const overall=(await req('overall')).rows.find(r=>r.name===win.mine.name);
  assert.equal(overall.rating,8);
  for(const record of [overall,win.mine]){
    assert(!Object.hasOwn(record,'title'));assert(!Object.hasOwn(record,'elite'));
  }
  await req('profile',{...who,title:''},400);
  const loss=board(92);await req('start',loss);
  assert(!(await req('finish',{...loss,trace:[]})).eligible);
  assert(!(await req('finish',{...loss,trace})).eligible);
  assert.equal((await req('read',loss)).mine,null);
  await req('board',{...loss,trace},405);
  assert((await req('start',loss)).already);
  assert((await req('start',start)).already);
  const unchanged=(await req('profile',{player:loss.player})).mine;
  assert.equal(unchanged.rating,0);assert.equal(unchanged.history[0].delta,0);
  const standings=await req('ratings');
  assert.equal(standings.total,2);assert.equal(standings.rows[0].rank,1);
  assert.equal(standings.rows[0].name,win.mine.name);
  assert(!JSON.stringify(standings).includes('"player"'));
  for(let i=0;i<101;i++)sql.prepare('INSERT INTO ratings(player,rating) VALUES(?,2700)').run('a'.repeat(60)+i.toString(16).padStart(4,'0'));
  assert((await req('ratings?page=9')).rows.every(r=>r.rank===1&&r.rating===2700));
  assert.deepEqual(Object.keys((await req('ratings?page=10')).rows[0]).sort(),['name','played','rank','rating']);
  sql.close();connect();
  assert.equal((await req('profile',who)).mine.rating,8);
  console.log('PASS rated starts, losses, duplicate settlement, one-shot posting, numeric standings and persistence.');
  clock='2026-12-06';
  await service.scheduled({scheduledTime:Date.parse(clock+'T00:00:00Z')},env);
  const count=()=>sql.prepare('SELECT COUNT(*) n FROM daily_seeds').get().n;
  assert.equal(count(),8);
  await service.scheduled({},env);assert.equal(count(),8);
  const archived=await req('seeds?date='+today);
  assert.deepEqual(archived,published);
  const fresh=await req('seeds'),seed=fresh.cases[0].seed;
  assert(fresh.cases.every(c=>c.generator===1));
  assert.throws(()=>sql.exec("UPDATE daily_seeds SET seed='x'"),/immutable/);
  assert.throws(()=>sql.exec("DELETE FROM daily_seeds"),/immutable/);
  const call={...board(333),date:clock};
  for(const bad of [undefined,null,archived.cases[0].seed,fresh.cases[1].seed]){
    await req('start',{...call,seed:bad},409);
    await req('finish',{...call,seed:bad,trace},409);
  }
  assert.equal((await req('profile',{player:call.player})).mine,null);
  const started=await req('start',{...call,seed});assert.equal(started.already,false);
  await req('finish',{...call,seed:'wrong',trace:[]},409);
  assert.equal((await req('finish',{...call,seed,trace:[]})).already,false);
  assert((await req('finish',{...call,seed,trace:[[0,'safe']]})).already);
  await req('board',{...call,seed,trace},405);
  // Synthetic results isolate Elo arithmetic from case-specific actions.
  service=await worker(read('rules.js')+'\nverifyRanked=(_d,_t,trace)=>trace.length?{eligible:true,score:Number(trace[0][1]),timeMs:90000}:{eligible:false};');
  const slot=(i,t)=>({player:player(i),tier:t,date:clock,seed:fresh.cases[t-1].seed});
  const settle=(s,score)=>req('finish',{...s,trace:[[0,String(score)]]});
  // Concurrent slots must each use their own starting rating. At zero,
  // perfect Green earns 8 and perfect Yellow earns 24, even in reverse order.
  const g=slot(401,1),y=slot(401,2);
  await req('start',g);await req('start',y);
  assert.equal((await settle(y,100)).mine.rating,24);
  assert.equal((await settle(g,100)).mine.rating,32);
  assert.equal((await settle(g,100)).mine.rating,32);
  // A low rating cannot go negative, and finishing a loss cannot collect
  // points earned by an overlapping attempt.
  const green=slot(91,1),black=slot(91,4);
  const held=await req('start',green);assert.equal(held.delta,-8);assert.equal(held.mine.rating,0);
  await req('start',black);assert.equal((await settle(black,100)).mine.rating,31);
  const low=await settle(green,25);assert.equal(low.delta,-8);assert.equal(low.mine.rating,31);
  // Once above the floor, a weaker finish can deduct points.
  const a2=slot(402,4),b2=slot(402,1);
  await req('start',a2);await settle(a2,100);
  const before=await req('start',b2);assert(before.delta<0);
  const after=await settle(b2,50);
  assert.equal(after.delta,before.delta+16);assert(after.delta<0);
  assert.equal(after.mine.rating,31+after.delta);
  // Retain the scheduled archive coverage from before the title retirement.
  await service.scheduled({scheduledTime:Date.parse('2026-12-07T00:00:00Z')},env);
  console.log('PASS zero floor, overlapping reservations, partial credit and losses.');
  service=await worker(read('rules.js')+`
    const original=rankedSpec;
    rankedSpec=(d,t)=>({...original(d,t),title:'Changed after publication'});
  `);
  assert.deepEqual(await req('seeds'),fresh);
  await req('start',{...call,seed,player:player(334)},503);
  assert.equal((await req('profile',{player:player(334)})).mine,null);
  service=await worker(read('rules.js'));
  clock='2027-01-10';
  await service.scheduled({},env);
  assert.deepEqual(await req('seeds?date='+today),published);
  assert.equal(count(),16);
  console.log('PASS daily seed publication, concurrent requests, archive retention, stale clients, rating protection and generator drift.');
}
main().catch(e=>{console.error(String(e).slice(0,500));process.exitCode=1}).finally(()=>{
  if(sql?.isOpen)sql.close();
  if(fs.existsSync(dbPath))fs.unlinkSync(dbPath);
  fs.rmdirSync(temp);
});
