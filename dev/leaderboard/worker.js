// build.cjs prepends rules.js. Only server-replayed metrics reach D1.
const apiOrigins = new Set(['https://nightfalllabs.github.io', 'null']);
const apiMaxBytes = 16 * 1024;
const apiToday = () => new Date().toISOString().slice(0,10);
const apiWordsA = 'Amber Arctic Aspen Azure Birch Brisk Cedar Cobalt Copper Coral Dawn Dusk Ember Fern Golden Indigo Ivory Jade Juniper Lunar Maple Mist Moss Navy Ocean Olive Pine Polar Sage Silver Solar Willow'.split(' ');
const apiWordsB = 'Badger Bear Beaver Bison Crane Deer Dolphin Eagle Falcon Finch Fox Gecko Heron Kestrel Koala Lark Lynx Marten Moose Orca Otter Owl Panda Puffin Raven Robin Seal Stag Swift Tern Wolf Wren'.split(' ');
async function apiDigest(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), n=>n.toString(16).padStart(2,'0')).join('');
}
function apiAlias(hash) {
  return apiWordsA[parseInt(hash.slice(0,2),16)%32]+' '+apiWordsB[parseInt(hash.slice(2,4),16)%32]+' '+hash.slice(4,10).toUpperCase();
}
function apiRow(row,rank) {
  return {rank, name:apiAlias(row.player), score:row.score, accuracy:row.accuracy, completion:row.completion, timeMs:row.time_ms};
}
function apiSame(a,b) {
  return a.score===b.score && a.accuracy===b.accuracy && a.completion===b.completion && a.time_ms===b.time_ms;
}

// One snapshot for the entire distribution, visible page and optional personal
// marker. Only the page and personal row need a rating lookup. The histogram
// returns at most 401 counts, regardless of how many people played.
async function apiOverall(db,date,page,player){
  const skip=page*10;
  const {results}=await db.prepare(`WITH totals AS (
    SELECT player,SUM(score) points,SUM(time_ms) elapsed,
      MAX(CASE WHEN tier=1 THEN score END) green,MAX(CASE WHEN tier=2 THEN score END) yellow,
      MAX(CASE WHEN tier=3 THEN score END) red,MAX(CASE WHEN tier=4 THEN score END) black
    FROM runs WHERE day=? GROUP BY player
  ), ranked AS (
    SELECT totals.*,RANK() OVER (ORDER BY points DESC,elapsed) place,
      ROW_NUMBER() OVER (ORDER BY points DESC,elapsed,player) pos
    FROM totals
  )
  SELECT p.player,p.points,p.elapsed,p.green,p.yellow,p.red,p.black,p.place,p.pos,r.rating,NULL n
    FROM ranked p LEFT JOIN ratings r ON p.player=r.player
    WHERE p.pos BETWEEN ? AND ? OR p.player=?
  UNION ALL
  SELECT NULL,points,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL,COUNT(*)
    FROM totals GROUP BY points
  ORDER BY pos`).bind(date,skip+1,skip+10,player).all();
  const histogram=Array(401).fill(0),rows=[];
  let mine=null,total=0;
  for(const r of results){
    if(r.n!=null){histogram[r.points]=r.n;total+=r.n;continue}
    const row={rank:r.place,name:apiAlias(r.player),score:r.points,timeMs:r.elapsed,rating:r.rating,
      grades:[r.green,r.yellow,r.red,r.black]};
    if(r.player===player)mine={...row,page:Math.floor((r.pos-1)/10)};
    if(r.pos>skip&&r.pos<=skip+10)rows.push(row);
  }
  return {date,page,total,rows,histogram,mine};
}

// Only a settled attempt can publish. Board requests are read-only.
async function apiBoard(db,date,tier,player) {
  const args=[date,tier], statements=[];
  statements.push(
    db.prepare('SELECT COALESCE(SUM(n),0) AS total FROM score_counts WHERE day=? AND tier=?').bind(...args),
    db.prepare(`SELECT player,score,accuracy,completion,time_ms FROM runs WHERE day=? AND tier=?
      ORDER BY score DESC,accuracy DESC,completion DESC,time_ms ASC,player ASC LIMIT 10`).bind(...args)
  );
  if (player) statements.push(db.prepare(`SELECT p.*,
    1 + (SELECT COALESCE(SUM(n),0) FROM score_counts WHERE day=p.day AND tier=p.tier AND score>p.score)
      + (SELECT COUNT(*) FROM runs r WHERE r.day=p.day AND r.tier=p.tier AND r.score=p.score
         AND (r.accuracy>p.accuracy
           OR (r.accuracy=p.accuracy AND r.completion>p.completion)
           OR (r.accuracy=p.accuracy AND r.completion=p.completion AND r.time_ms<p.time_ms))) AS place
    FROM runs p WHERE p.day=? AND p.tier=? AND p.player=?`).bind(...args,player));
  const batches=await db.batch(statements);
  const total=batches[0].results[0].total, own=batches[2]?.results[0];
  let rank=1;
  const rows=batches[1].results.map((row,i,all)=>{
    if(i && !apiSame(row,all[i-1])) rank=i+1;
    return apiRow(row,rank);
  });
  return {date,tier,total,rows,mine:own?apiRow(own,own.place):null};
}
async function apiReadJSON(request) {
  const reader=request.body?.getReader();
  if(!reader)return null;
  const bytes=new Uint8Array(apiMaxBytes);
  let used=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    if(used+value.length>bytes.length){reader.cancel().catch(()=>{});return undefined}
    bytes.set(value,used);used+=value.length;
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,used)));
}
// Read first to avoid repeated writes. The first visitor and the hourly job
// can race safely. D1 commits the four inserts and final read as one batch.
async function dailyCases(db,date,publish){
  const select=db.prepare('SELECT snapshot FROM daily_seeds WHERE day=? ORDER BY tier').bind(date);
  let {results}=await select.all();
  if(results.length!==4&&publish){
    const add=[1,2,3,4].map(tier=>{
      const spec=rankedSpec(date,tier);
      return db.prepare('INSERT INTO daily_seeds(day,tier,seed,generator,snapshot) VALUES(?,?,?,?,?) ON CONFLICT(day,tier) DO NOTHING')
        .bind(date,tier,spec.seed,spec.generator,JSON.stringify(spec));
    });
    results=(await db.batch([...add,select]))[4].results;
    if(results.length!==4)throw Error('Incomplete daily seed ledger');
  }
  return results.map(row=>JSON.parse(row.snapshot));
}
async function apiFetch(request,env) {
  const url=new URL(request.url),origin=request.headers.get('Origin');
  const headers=new Headers({'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Origin'});
  const reply=(status,value)=>new Response(JSON.stringify(value),{status,headers});
  const fail=(status,error)=>reply(status,{error});
  const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if(origin!==null){
    if(!apiOrigins.has(origin) && !(local && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)))
      return fail(403,'Origin not allowed.');
    headers.set('Access-Control-Allow-Origin',origin);
  }
  const overall=url.pathname==='/v1/overall',seeds=url.pathname==='/v1/seeds';
  const board=url.pathname==='/v1/board', read=url.pathname==='/v1/read'||overall;
  const action=/^\/v1\/(start|finish|profile|ratings)$/.exec(url.pathname)?.[1];
  if(!board&&!read&&!action&&!seeds)return fail(404,'Unknown endpoint.');
  const getOnly=board||seeds||action==='ratings';
  if(request.method==='OPTIONS'){
    headers.set('Access-Control-Allow-Methods',overall?'GET, POST, OPTIONS':getOnly?'GET, OPTIONS':'POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers','Content-Type');
    headers.set('Access-Control-Max-Age','600');
    return new Response(null,{status:204,headers});
  }
  const get=request.method==='GET',write=action==='finish';
  if(board&&!get)return fail(405,'Daily calls allow one attempt. Update LifeLine to play the next call.');
  if(get?!(getOnly||overall):request.method!=='POST'||getOnly)return fail(405,'Method not allowed.');
  try {
    // Per-edge throttling only. Never log the request or persist the source IP in our database.
    const ip=request.headers.get('CF-Connecting-IP')||'local';
    const limiter=write||action&&!get?env.WRITE_LIMIT:env.READ_LIMIT;
    const allowed=await limiter.limit({key:await apiDigest(apiToday()+'/'+ip)});
    if(!allowed.success){headers.set('Retry-After','60');return fail(429,'Too many requests. Try again in a minute.')}
    if(seeds){
      const today=apiToday(),date=url.searchParams.get('date')??today;
      if([...url.searchParams].length!==Number(url.searchParams.has('date'))||
         !/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||
         new Date(date).toISOString().slice(0,10)!==date)return fail(400,'Use a valid UTC date.');
      if(date>today)return fail(404,'That day has not opened yet.');
      const cases=await dailyCases(env.DB,date,date===today);
      return cases.length===4?reply(200,{date,cases}):fail(404,'No calls logged for that day.');
    }
    if(get&&(overall||action==='ratings')){
      const raw=url.searchParams.get('page')||'0';
      if(!/^\d{1,7}$/.test(raw)||[...url.searchParams].length!==Number(url.searchParams.has('page')))
        return fail(400,'Use a page number only.');
      const date=apiToday(),page=Number(raw);
      if(overall)return reply(200,await apiOverall(env.DB,date,page,null));
      const {results}=await env.DB.prepare(`SELECT player,rating,played,RANK() OVER (ORDER BY rating DESC) place,COUNT(*) OVER () total
        FROM ratings ORDER BY rating DESC,player LIMIT 10 OFFSET ?`).bind(page*10).all();
      return reply(200,{date,page,mine:null,total:results[0]?.total||0,rows:results.map(publicRating)});
    }
    let data;
    if(get){
      if([...url.searchParams].length!==2||!url.searchParams.has('date')||!url.searchParams.has('tier'))
        return fail(400,'Use date and tier only.');
      const raw=url.searchParams.get('tier');
      data={date:url.searchParams.get('date'),tier:/^[1-4]$/.test(raw)?Number(raw):0};
    }else{
      if(url.search)return fail(400,'Send data in the request body.');
      if((request.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase()!=='application/json')
        return fail(415,'Use application/json.');
      if(Number(request.headers.get('Content-Length'))>apiMaxBytes)return fail(413,'Submission too large.');
      try{data=await apiReadJSON(request)}catch{return fail(400,'Invalid JSON.')}
      if(data===undefined)return fail(413,'Submission too large.');
      const fields=overall?['player','page']:action==='profile'?['player']:write?['date','tier','player','trace']:['date','tier','player'];
      if((write||action==='start')&&Object.hasOwn(data||{},'seed'))fields.push('seed');
      if(!data||typeof data!=='object'||Object.keys(data).length!==fields.length||fields.some(k=>!Object.hasOwn(data,k)))
        return fail(400,'Unexpected submission fields.');
      if(typeof data.player!=='string'||!(/^[0-9a-f]{32}$/).test(data.player))return fail(400,'Invalid player identifier.');
    }
    const player=get?null:await apiDigest('mtall/v1/'+data.player);
    if(overall){
      if(!Number.isInteger(data.page)||data.page<0||data.page>9999999)return fail(400,'Use a page number.');
      return reply(200,await apiOverall(env.DB,apiToday(),data.page,player));
    }
    if(action==='profile')return await ratingAction(env.DB,action,player,data,null,reply,fail);
    const {date,tier}=data;
    if(date!==apiToday())return fail(409,'The board has changed. Open today’s challenge and try again.');
    const spec=rankedSpec(date,tier);
    if(!Number.isInteger(tier)||tier<1||tier>4||!spec)return fail(400,'Invalid challenge tier.');
    if(write||action==='start'){
      const logged=(await dailyCases(env.DB,date,true))[tier-1];
      if(JSON.stringify(logged)!==JSON.stringify(spec))
        return fail(503,'The published call and the scoring service disagree. No score or rating changed. Try again later.');
      if(data.seed!==logged.seed&&!(date==='2026-12-05'&&data.seed===undefined))
        return fail(409,'This copy has a different daily patient. Refresh LifeLine or download the latest version. No score or rating changed.');
    }
    let verified;
    if(write){
      if(!Array.isArray(data.trace)||data.trace.length>256||
        !data.trace.every(t=>Array.isArray(t)&&t.length===2&&Number.isSafeInteger(t[0])&&t[0]>=0&&
          typeof t[1]==='string'&&/^[!-~]{1,24}$/.test(t[1])))return fail(400,'Invalid action record.');
      try{verified=verifyRanked(date,tier,data.trace)}catch{return fail(422,'Could not verify this run.')}
      if(verified?.eligible&&(!Number.isFinite(verified.score)||verified.score<0||verified.score>100||
        !Number.isSafeInteger(verified.timeMs)||verified.timeMs<0))return fail(422,'Could not verify this run.');
      return await ratingAction(env.DB,action,player,data,verified,reply,fail);
    }
    if(action==='start')return await ratingAction(env.DB,action,player,data,null,reply,fail);
    return reply(200,await apiBoard(env.DB,date,tier,player));
  }catch{return fail(503,'Leaderboard unavailable. Your local practice still works.')}
}
export default {
  fetch:apiFetch,
  async scheduled(_event,env) {
    // Midnight UTC publishes all four. Later hourly ticks repair missed jobs.
    const day=new Date(_event.scheduledTime??Date.now()).toISOString().slice(0,10);
    await dailyCases(env.DB,day,true);
    // Keep today and the previous 29 UTC dates. Bound cleanup work per hourly invocation (<=2500 rows/hr).
    const oldest=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
    for(let i=0;i<5;i++){
      const res=await env.DB.prepare('DELETE FROM runs WHERE rowid IN (SELECT rowid FROM runs WHERE day<? ORDER BY day LIMIT 500)').bind(oldest).run();
      if((res?.meta?.changes||0)<500) break;
    }
  }
};
// Integer thresholds are generated here so D1 needs no optional SQLite math
// extensions. The INSERT reads the current rating inside the write transaction.
// Stake = clamp(round(32 / (1 + 10^((difficulty-rating)/400))), 1, 31).
function stakeSQL(tier,column){
  const difficulty=[-200,200,600,1000][tier-1],clauses=[];
  for(let n=1;n<31;n++){
    const threshold=Math.ceil(difficulty+400*Math.log10((n+.5)/(32-n-.5)));
    clauses.push('WHEN '+column+'<'+threshold+' THEN '+n);
  }
  return '(CASE '+clauses.join(' ')+' ELSE 31 END)';
}
function publicRating(r){
  return {name:apiAlias(r.player),rating:r.rating,rank:r.place,played:r.played};
}
async function ratingAction(db,action,player,data,verified,reply,fail){
  const date=data.date||apiToday(),q=(sql,...args)=>db.prepare(sql).bind(...args),writes=[];
  const keys=[player,date,data.tier];
  if(action==='start'){
    // A legacy practice post also spends this slot. Test inside the same D1
    // transaction so a denied start cannot create a profile or deduct points.
    const vacant=' NOT EXISTS(SELECT 1 FROM runs WHERE player=? AND day=? AND tier=?)';
    writes.push(q('INSERT OR IGNORE INTO ratings(player,rating) SELECT ?,0 WHERE'+vacant,player,...keys));
    writes.push(q('INSERT OR IGNORE INTO attempts(player,day,tier,initial,delta) '+
      'SELECT player,?,?,rating,-MIN(rating,'+stakeSQL(data.tier,'rating')+') FROM ratings WHERE player=? AND'+vacant,date,data.tier,player,...keys));
  }else if(action==='finish'){
    const score=verified?.eligible?verified.score:null;
    // At zero the booked loss may be smaller than the expected stake. Use
    // the full stake to score the attempt, then floor the net change at the
    // amount already booked. Other open attempts cannot change this stake.
    writes.push(q('UPDATE attempts SET settled=1,score=?,time_ms=?,delta=MAX(delta,?-'+stakeSQL(data.tier,'initial')+') WHERE player=? AND day=? AND tier=? AND settled=0',
      score,score===null?null:verified.timeMs,Math.round(32*(score||0)/100),...keys));
  }
  const results=await db.batch([...writes,
    q(`SELECT p.player,p.rating,p.played,1+(SELECT COUNT(*) FROM ratings WHERE rating>p.rating) place
      FROM ratings p WHERE player=?`,player),
    q('SELECT day,tier,delta,settled,score FROM attempts WHERE player=? ORDER BY id DESC LIMIT 30',player)
  ]);
  const row=results[writes.length].results[0],history=results[writes.length+1].results;
  if(action==='start'&&!history.some(r=>r.day===date&&r.tier===data.tier))
    return fail(409,'You already posted this colour today. Choose another colour or return after midnight UTC.');
  if(!row)return action==='profile'?reply(200,{date,mine:null}):fail(409,'Start a rated call first.');
  const today=[null,null,null,null];
  for(const r of history)if(r.day===date)today[r.tier-1]=r.delta;
  // Older downloads call mine.unlocked.slice() immediately after a start.
  const mine={...publicRating(row),unlocked:[],today,
    history:history.map(r=>({date:r.day,tier:r.tier,delta:r.delta,settled:!!r.settled,eligible:r.score!==null}))};
  if(action==='profile')return reply(200,{date,mine});
  const attempt=history.find(r=>r.day===date&&r.tier===data.tier);
  if(!attempt)return fail(409,'No rated start was recorded for this call.');
  return reply(200,{date,mine,delta:attempt.delta,already:results[writes.length-1].meta.changes===0,eligible:attempt.score!==null});
}
