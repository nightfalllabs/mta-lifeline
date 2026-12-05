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
  // Synthetic outcomes isolate database sorting, ties, throttling and validation from the game.
  service=await worker(read('rules.js')+`
    verifyRanked=function(_d,_t,trace){
      const [score,accuracy,completion,timeMs]=trace[0][1].split('-').map(Number);
      return {eligible:true,score,accuracy,completion,timeMs};
    };`);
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
  assert.deepEqual(await req(list),{date:today,tier:1,total:0,rows:[],mine:null});
  await req('board',undefined,204,{method:'OPTIONS',headers:{Origin:'null'}});
  await req(list,undefined,403,{headers:{Origin:'https://example.net'}});
  await req(list+'&player='+player(1),undefined,400);
  await req('read',undefined,405);
  await req('board','{',400);
  await req('board','x'.repeat(17000),413);
  await req('board',submit(1,'x'),415,{headers:{'Content-Type':'text/plain'}});
  await req('board',{...submit(1,'x'),score:100},400);
  await req('board',{...board(1),trace:Array(257).fill([0,'x'])},400);
  await req('board',{...board(1),trace:[[1,'x',{}]]},400);
  await req('read',{...board(1),player:'not a player'},400);
  await req('read',board(1,5),400);
  await req('read',{...board(1),date:'2026-12-04'},409);
  await req('read',board(1),429,{env:{...env,READ_LIMIT:{limit:()=>({success:false})}}});
  await req('board',submit(1,'x'),429,{env:{...env,WRITE_LIMIT:{limit:()=>({success:false})}}});
  await req('board',submit(1,'x'),422);
  await req('read',board(1),503,{env:{...env,DB:{}}});
  let first=await req('board',submit(1,'55-80-90-2000'));
  assert(first.improved);assert.equal(first.total,1);
  assert.match(first.mine.name,/^[A-Za-z]+ [A-Za-z]+ [0-9A-F]{6}$/);
  assert(!JSON.stringify(first).includes(player(1)));
  for(const code of ['55-80-90-2000','54-99-99-1000','55-79-99-1000','55-80-89-1000','55-80-90-3000']){
    const res=await req('board',submit(1,code));assert.equal(res.improved,false);assert.deepEqual(res.mine,first.mine);
  }
  for(const code of ['55-80-90-1950','55-80-91-2500','55-81-80-3000','80-80-80-4000'])
    assert((await req('board',submit(1,code))).improved);
  await req('board',submit(2,'80-80-80-4000'));
  await req('board',submit(3,'80-80-80-4050'));
  await req('board',submit(4,'80-80-79-1000'));
  await req('board',submit(5,'80-79-100-500'));
  assert.deepEqual((await req(list)).rows.map(r=>r.rank),[1,1,3,4,5]);
  for(let i=6;i<=20;i++)await req('board',submit(i,'90-80-80-'+i*50));
  const own=await req('read',board(5));assert.equal(own.total,20);assert.equal(own.rows.length,10);assert.equal(own.mine.rank,20);
  const separate=await req('board',submit(1,'10-20-30-4000',2));
  assert.equal(separate.total,1);assert.equal(separate.mine.name,first.mine.name);
  const pages=await Promise.all([req('overall?page=0'),req('overall?page=1')]);
  const all=pages.flatMap(p=>p.rows),combined=all.find(r=>r.name===first.mine.name);
  assert.equal(pages[0].total,20);assert.equal(new Set(all.map(r=>r.name)).size,20);
  assert.equal(combined.score,combined.grades[0]+10);
  assert.deepEqual(combined.grades.slice(1),[10,null,null]);
  assert(!JSON.stringify(all).includes('"player"'));
  sql.close();connect();
  assert.deepEqual(await req('read',board(5)),own);
  assert(!sql.prepare('SELECT player FROM runs').all().some(r=>r.player===player(1)));
  sql.prepare('INSERT INTO runs VALUES(?,?,?,?,?,?,?)').run('2026-11-05',1,'expired',10,10,10,1000);
  await service.scheduled({},env);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM score_counts WHERE day<'2026-12-05'").get().n,0);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM runs').get().n,21);
  console.log('PASS SQL persistence, isolation, ties, exact personal ranks, idempotency, expiry, input limits, CORS and rate controls.');
  service=await worker(read('rules.js'));
  const trace=[[0,'call'],[0,'begin'],[4000,'open1'],[4000,'press'],[4000,'begin'],[10000,'dress'],[10000,'begin'],[14000,'response'],[14000,'safe']];
  const real=await req('board',{...board(88),trace});assert(real.improved);assert(real.mine.score>0);
  const duplicate=await req('board',{...board(88),trace});assert(!duplicate.improved);
  await req('board',{...board(89),trace:[[0,'call']]},422);
  await req('board',{...board(89),trace:trace.map(([_,code])=>[0,code])},422);
  await req('board',{...board(89),trace:[[0,'injected']]},422);
  assert.equal((await req('read',board(89))).mine,null);
  console.log('PASS real ranked replay, duplicate, incomplete, impossible timing and unknown action.',real.mine);
  const id=91,who={player:player(id)},start=board(id),finish={...start,trace};
  assert.equal((await req('profile',who)).mine,null);
  await req('finish',finish,409);
  await req('start',{...start,date:'2026-12-04'},409);
  await req('start',{...start,rating:2000},400);
  const [a,b]=await Promise.all([req('start',start),req('start',start)]);
  assert.notEqual(a.already,b.already);
  assert.equal(a.mine.rating,976);assert.equal(a.mine.played,1);
  assert.deepEqual(a.mine.today,[-24,null,null,null]);
  await req('profile',{...who,title:'I Need Healing'},400);
  const win=await req('finish',finish);
  assert(win.eligible&&!win.already);assert.equal(win.delta,8);
  assert.equal(win.mine.rating,1008);assert(win.mine.unlocked.includes('I Need Healing'));
  assert.equal((await req('read',start)).mine.score,100);
  const replay=await req('finish',{...start,trace:[]});
  assert(replay.already&&replay.eligible);assert.equal(replay.mine.rating,1008);
  const title='I Need Healing';
  assert.equal((await req('profile',{...who,title})).mine.title,title);
  const overall=(await req('overall')).rows.find(r=>r.name===win.mine.name);
  assert.equal(overall.title,title);assert.equal(overall.rating,1008);
  assert.equal((await req('profile',{...who,title:''})).mine.title,'');
  const loss=board(92);await req('start',loss);
  assert(!(await req('finish',{...loss,trace:[]})).eligible);
  assert(!(await req('finish',{...loss,trace})).eligible);
  assert.equal((await req('read',loss)).mine,null);
  await req('board',{...loss,trace});
  const comeback=(await req('profile',{player:loss.player})).mine;
  assert(comeback.unlocked.includes('Git Gud'));assert.equal(comeback.rating,976);
  const standings=await req('ratings');
  assert.equal(standings.total,2);assert.equal(standings.rows[0].rank,1);
  assert.equal(standings.rows[0].name,win.mine.name);
  assert(!JSON.stringify(standings).includes('"player"'));
  for(let i=0;i<101;i++)sql.prepare('INSERT INTO ratings(player,rating) VALUES(?,2700)').run('a'.repeat(60)+i.toString(16).padStart(4,'0'));
  assert((await req('ratings?page=9')).rows.every(r=>r.elite&&r.rank===1));
  assert(!(await req('ratings?page=10')).rows[0].elite);
  sql.close();connect();
  assert.equal((await req('profile',who)).mine.rating,1008);
  console.log('PASS rated starts, losses, duplicate settlement, daily best, comeback, titles, Elite cutoff and persistence.');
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
    await req('board',{...call,seed:bad,trace},409);
  }
  assert.equal((await req('profile',{player:call.player})).mine,null);
  const started=await req('start',{...call,seed});assert.equal(started.already,false);
  await req('finish',{...call,seed:'wrong',trace:[]},409);
  assert.equal((await req('finish',{...call,seed,trace:[]})).already,false);
  await req('board',{...call,seed,trace:[[0,'safe']]},422);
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
  assert.equal(count(),12);
  console.log('PASS daily seed publication, concurrent requests, archive retention, stale clients, rating protection and generator drift.');
}
main().catch(e=>{console.error(String(e).slice(0,500));process.exitCode=1}).finally(()=>{
  if(sql?.isOpen)sql.close();
  if(fs.existsSync(dbPath))fs.unlinkSync(dbPath);
  fs.rmdirSync(temp);
});
