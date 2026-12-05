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
         AND (r.accuracy,r.completion,-r.time_ms)>(p.accuracy,p.completion,-p.time_ms)) AS place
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
  const getOnly=board||overall||seeds||action==='ratings';
  if(request.method==='OPTIONS'){
    headers.set('Access-Control-Allow-Methods',getOnly?'GET, OPTIONS':'POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers','Content-Type');
    headers.set('Access-Control-Max-Age','600');
    return new Response(null,{status:204,headers});
  }
  const get=request.method==='GET',write=action==='finish';
  if(board&&!get)return fail(405,'Daily calls allow one attempt. Update LifeLine to play the next call.');
  if(get?!getOnly:request.method!=='POST'||getOnly)return fail(405,'Method not allowed.');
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
    if(overall||action==='ratings'){
      const raw=url.searchParams.get('page')||'0';
      if(!get||!/^\d{1,7}$/.test(raw))return fail(400,'Use GET and a page number.');
      const date=apiToday(),page=Number(raw);
      if(action==='ratings'){
        const {results}=await env.DB.prepare(`SELECT *,RANK() OVER (ORDER BY rating DESC) place,
          ROW_NUMBER() OVER (ORDER BY rating DESC,player) position,COUNT(*) OVER () total
          FROM ratings ORDER BY rating DESC,player LIMIT 10 OFFSET ?`).bind(page*10).all();
        return reply(200,{date,page,mine:null,total:results[0]?.total||0,rows:results.map(publicRating)});
      }
      const {results}=await env.DB.prepare(`WITH totals AS (
        SELECT player,SUM(score) points,SUM(time_ms) elapsed,
        MAX(CASE WHEN tier=1 THEN score END) green,MAX(CASE WHEN tier=2 THEN score END) yellow,
        MAX(CASE WHEN tier=3 THEN score END) red,MAX(CASE WHEN tier=4 THEN score END) black
        FROM runs WHERE day=? GROUP BY player)
        SELECT totals.*,r.rating,r.title,
        CASE WHEN r.rating>=2700 THEN (SELECT COUNT(*) FROM ratings p WHERE p.rating>r.rating OR
          (p.rating=r.rating AND p.player<r.player))<100 ELSE 0 END elite,
        RANK() OVER (ORDER BY points DESC,elapsed) place,COUNT(*) OVER () total
        FROM totals LEFT JOIN ratings r ON totals.player=r.player
        ORDER BY points DESC,elapsed,totals.player LIMIT 10 OFFSET ?`).bind(date,page*10).all();
      return reply(200,{date,page,total:results[0]?.total||0,rows:results.map(r=>({
        rank:r.place,name:apiAlias(r.player),score:r.points,timeMs:r.elapsed,rating:r.rating,title:r.title||'',elite:!!r.elite,
        grades:[r.green,r.yellow,r.red,r.black]}))});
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
      const fields=action==='profile'?(Object.hasOwn(data||{},'title')?['player','title']:['player']):write?['date','tier','player','trace']:['date','tier','player'];
      if((write||action==='start')&&Object.hasOwn(data||{},'seed'))fields.push('seed');
      if(!data||typeof data!=='object'||Object.keys(data).length!==fields.length||fields.some(k=>!Object.hasOwn(data,k)))
        return fail(400,'Unexpected submission fields.');
      if(typeof data.player!=='string'||!(/^[0-9a-f]{32}$/).test(data.player))return fail(400,'Invalid player identifier.');
    }
    const player=get?null:await apiDigest('mtall/v1/'+data.player);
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
    // Keep today and the previous 29 UTC dates. Bound cleanup work per hourly invocation.
    const oldest=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
    await env.DB.prepare('DELETE FROM runs WHERE rowid IN (SELECT rowid FROM runs WHERE day<? ORDER BY day LIMIT 500)').bind(oldest).run();
  }
};
// Integer thresholds are generated here so D1 needs no optional SQLite math
// extensions. The INSERT reads the current rating inside the write transaction.
// Stake = clamp(round(32 / (1 + 10^((difficulty-rating)/400))), 1, 31).
function stakeSQL(tier){
  const difficulty=[800,1200,1600,2000][tier-1],clauses=[];
  for(let n=1;n<31;n++){
    const threshold=Math.ceil(difficulty+400*Math.log10((n+.5)/(32-n-.5)));
    clauses.push('WHEN rating<'+threshold+' THEN '+n);
  }
  return '(CASE '+clauses.join(' ')+' ELSE 31 END)';
}
function publicRating(r){
  return {name:apiAlias(r.player),rating:r.rating,rank:r.place,elite:r.rating>=2700&&r.position<=100,title:r.title,played:r.played};
}
function earned(rows,date){
  let wins=0,perfect=0,streak=0,longest=0,black=false,perfectRetry=false;
  // Rows are newest first. Only count a loss once settled or its UTC day closed.
  // Historical comeback flags preserve titles earned before one-shot calls.
  let laterPerfect=false,laterBlack=false;
  const silver=new Set();
  for(const r of rows){
    if(r.initial>=900&&r.initial<1200)silver.add(r.day);
    if(r.score===null)streak=0;
    else{wins++;longest=Math.max(longest,++streak);if(r.score===100)perfect++}
    if(r.score===null&&(r.settled||r.day<date)){
      if(laterPerfect)perfectRetry=true;
      if(laterBlack&&r.tier===4)black=true;
    }
    if(r.score===100)laterPerfect=true;
    if(r.score!==null&&r.tier===4)laterBlack=true;
    if(r.comeback&&r.tier===4)black=true;
    if(r.comeback===2)perfectRetry=true;
  }
  return [
    wins>=1&&'I Need Healing',wins>=25&&'Praise the Pulse',longest>=10&&'Heroes Never Die',
    perfect>=50&&'The Good Doctor',wins>=100&&'Medic Gaming',wins>=500&&'Touch Grass',
    wins>=1000&&'The Medical Industrial Complex',perfectRetry&&'Git Gud',
    black&&'The Chosen Undead',silver.size>=30&&'Hardstuck Silver'
  ].filter(Boolean);
}
async function ratingAction(db,action,player,data,verified,reply,fail){
  const date=data.date||apiToday(),q=(sql,...args)=>db.prepare(sql).bind(...args),writes=[];
  const keys=[player,date,data.tier];
  if(action==='start'){
    // A legacy practice post also spends this slot. Test inside the same D1
    // transaction so a denied start cannot create a profile or deduct points.
    const vacant=' NOT EXISTS(SELECT 1 FROM runs WHERE player=? AND day=? AND tier=?)';
    writes.push(q('INSERT OR IGNORE INTO ratings(player) SELECT ? WHERE'+vacant,player,...keys));
    writes.push(q('INSERT OR IGNORE INTO attempts(player,day,tier,initial,delta) '+
      'SELECT player,?,?,rating,-MIN(rating,'+stakeSQL(data.tier)+') FROM ratings WHERE player=? AND'+vacant,date,data.tier,player,...keys));
  }else if(action==='finish'){
    const score=verified?.eligible?verified.score:null;
    writes.push(q('UPDATE attempts SET settled=1,score=?,time_ms=?,delta=delta+? WHERE player=? AND day=? AND tier=? AND settled=0',
      score,score===null?null:verified.timeMs,Math.round(32*(score||0)/100),...keys));
  }
  const results=await db.batch([...writes,
    q(`SELECT p.*,1+(SELECT COUNT(*) FROM ratings WHERE rating>p.rating) place,
      1+(SELECT COUNT(*) FROM ratings WHERE rating>p.rating OR (rating=p.rating AND player<p.player)) position
      FROM ratings p WHERE player=?`,player),
    q('SELECT day,tier,initial,delta,settled,score,comeback FROM attempts WHERE player=? ORDER BY id DESC',player)
  ]);
  const row=results[writes.length].results[0],history=results[writes.length+1].results;
  if(action==='start'&&!history.some(r=>r.day===date&&r.tier===data.tier))
    return fail(409,'You already posted this colour today. Choose another colour or return after midnight UTC.');
  if(!row)return action==='profile'&&!data.title?reply(200,{date,mine:null}):fail(409,'Start a rated call first.');
  const unlocked=earned(history,date);
  if(action==='profile'&&Object.hasOwn(data,'title')){
    if(data.title!==''&&!unlocked.includes(data.title))return fail(400,'This title is locked.');
    await q('UPDATE ratings SET title=? WHERE player=?',data.title,player).run();
    row.title=data.title;
  }
  const today=[null,null,null,null];
  for(const r of history)if(r.day===date)today[r.tier-1]=r.delta;
  const mine={...publicRating(row),unlocked,today,
    history:history.slice(0,30).map(r=>({date:r.day,tier:r.tier,delta:r.delta,settled:!!r.settled,eligible:r.score!==null}))};
  if(action==='profile')return reply(200,{date,mine});
  const attempt=history.find(r=>r.day===date&&r.tier===data.tier);
  if(!attempt)return fail(409,'No rated start was recorded for this call.');
  return reply(200,{date,mine,delta:attempt.delta,already:results[writes.length-1].meta.changes===0,eligible:attempt.score!==null});
}
