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

// Conditional UPSERT makes retries safe, including two submissions racing in different locations.
// A single D1 batch produces a consistent snapshot of the board and the player's rank.
async function apiBoard(db,date,tier,player,result) {
  const args=[date,tier], statements=[];
  if (result) {
    statements.push(db.prepare(`INSERT INTO runs(day,tier,player,score,accuracy,completion,time_ms)
      VALUES(?,?,?,?,?,?,?) ON CONFLICT(day,tier,player) DO UPDATE SET
        score=excluded.score, accuracy=excluded.accuracy, completion=excluded.completion, time_ms=excluded.time_ms
      WHERE (excluded.score,excluded.accuracy,excluded.completion,-excluded.time_ms)
          > (runs.score,runs.accuracy,runs.completion,-runs.time_ms)`)
      .bind(...args,player,result.score,result.accuracy,result.completion,result.timeMs));
  }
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
  const write=result?batches.shift():null;
  const total=batches[0].results[0].total, own=batches[2]?.results[0];
  let rank=1;
  const rows=batches[1].results.map((row,i,all)=>{
    if(i && !apiSame(row,all[i-1])) rank=i+1;
    return apiRow(row,rank);
  });
  return {date,tier,total,rows,mine:own?apiRow(own,own.place):null,...(write?{improved:write.meta.changes>0}:{})};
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
  const overall=url.pathname==='/v1/overall';
  const board=url.pathname==='/v1/board', read=url.pathname==='/v1/read'||overall;
  if(!board&&!read)return fail(404,'Unknown endpoint.');
  if(request.method==='OPTIONS'){
    headers.set('Access-Control-Allow-Methods',board?'GET, POST, OPTIONS':'POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers','Content-Type');
    headers.set('Access-Control-Max-Age','600');
    return new Response(null,{status:204,headers});
  }
  const get=request.method==='GET',write=board&&!get;
  if(!(get&&(board||overall))&&request.method!=='POST')return fail(405,'Method not allowed.');
  try {
    // Per-edge throttling only. Never log the request or persist the source IP in our database.
    const ip=request.headers.get('CF-Connecting-IP')||'local';
    const limiter=write?env.WRITE_LIMIT:env.READ_LIMIT;
    const allowed=await limiter.limit({key:await apiDigest(apiToday()+'/'+ip)});
    if(!allowed.success){headers.set('Retry-After','60');return fail(429,'Too many requests. Try again in a minute.')}
    if(overall){
      const raw=url.searchParams.get('page')||'0';
      if(!get||!/^\d{1,7}$/.test(raw))return fail(400,'Use GET and a page number.');
      const date=apiToday(),page=Number(raw);
      const {results}=await env.DB.prepare(`WITH totals AS (
        SELECT player,SUM(score) points,SUM(time_ms) elapsed,
        MAX(CASE WHEN tier=1 THEN score END) green,MAX(CASE WHEN tier=2 THEN score END) yellow,
        MAX(CASE WHEN tier=3 THEN score END) red,MAX(CASE WHEN tier=4 THEN score END) black
        FROM runs WHERE day=? GROUP BY player)
        SELECT *,RANK() OVER (ORDER BY points DESC,elapsed) place,COUNT(*) OVER () total
        FROM totals ORDER BY points DESC,elapsed,player LIMIT 10 OFFSET ?`).bind(date,page*10).all();
      return reply(200,{date,page,total:results[0]?.total||0,rows:results.map(r=>({
        rank:r.place,name:apiAlias(r.player),score:r.points,timeMs:r.elapsed,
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
      const fields=write?['date','tier','player','trace']:['date','tier','player'];
      if(!data||typeof data!=='object'||Object.keys(data).length!==fields.length||fields.some(k=>!Object.hasOwn(data,k)))
        return fail(400,'Unexpected submission fields.');
      if(typeof data.player!=='string'||!(/^[0-9a-f]{32}$/).test(data.player))return fail(400,'Invalid player identifier.');
    }
    const {date,tier}=data;
    if(date!==apiToday())return fail(409,'The board has changed. Open today’s challenge and try again.');
    if(!Number.isInteger(tier)||tier<1||tier>4||!rankedSpec(date,tier))return fail(400,'Invalid challenge tier.');
    let verified;
    if(write){
      if(!Array.isArray(data.trace)||data.trace.length<1||data.trace.length>256||
        !data.trace.every(t=>Array.isArray(t)&&t.length===2&&Number.isSafeInteger(t[0])&&t[0]>=0&&
          typeof t[1]==='string'&&/^[!-~]{1,24}$/.test(t[1])))return fail(400,'Invalid action record.');
      try{verified=verifyRanked(date,tier,data.trace)}catch{return fail(422,'Could not verify this run.')}
      if(!verified?.eligible||![verified.score,verified.accuracy,verified.completion].every(x=>Number.isFinite(x)&&x>=0)||
         !Number.isSafeInteger(verified.timeMs)||verified.timeMs<0)return fail(422,'This run did not meet the ranked challenge requirements.');
    }
    const player=get?null:await apiDigest('mtall/v1/'+data.player);
    return reply(200,await apiBoard(env.DB,date,tier,player,verified));
  }catch{return fail(503,'Leaderboard unavailable. Your local practice still works.')}
}
export default {
  fetch:apiFetch,
  async scheduled(_event,env) {
    // Keep today and the previous 29 UTC dates. Bound cleanup work per hourly invocation.
    const oldest=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
    await env.DB.prepare('DELETE FROM runs WHERE rowid IN (SELECT rowid FROM runs WHERE day<? ORDER BY day LIMIT 500)').bind(oldest).run();
  }
};
