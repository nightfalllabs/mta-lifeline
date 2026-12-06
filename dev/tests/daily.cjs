// The same four DES calls are available from both entry points. No live scores.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const file=require('node:url').pathToFileURL(process.argv[2]||'index.html').href;

async function exercise(browser,width,fragment){
  const p=await browser.newPage({offline:true,reducedMotion:'reduce',viewport:{width,height:844}});
  const errors=[],starts=[];
  p.on('pageerror',e=>errors.push(String(e)));
  p.on('request',r=>{if(r.url().endsWith('/v1/start'))starts.push(r.url())});
  p.setDefaultTimeout(5000);
  await p.clock.setFixedTime(new Date('2026-12-06T12:00:00Z'));
  await p.goto(file+fragment);
  const home=p.locator('#scr-title .rank-feature'),wall=p.locator('#bay-wall .rank-feature');
  await home.waitFor();
  assert.equal(await p.evaluate(()=>location.hash),'','Retired links land on the home page');
  assert.equal(await p.locator('#playDaily,#dailyCards,#dailyGame').count(),0);
  const retired=/Daily First Aid|Daily simulations|Daily Everyday|Daily Critical/i;
  assert.doesNotMatch(await p.locator('body').innerText(),retired);
  assert.equal(await p.evaluate(()=>localStorage.getItem('ll.board.id')),null);

  // Reproduce returning to the Wall with three attempts already used.
  await p.evaluate(()=>llAccept({name:'Test',rating:8,rank:1,played:3,history:[],today:[8,0,-3,null]}));
  const buttons=panel=>panel.locator('[data-grade]').allTextContents();
  const labels=await buttons(home);
  assert.equal(labels.length,4);
  for(let i=0;i<4;i++){
    assert(labels[i].startsWith(['Green','Yellow','Red','Black'][i]));
    assert.equal(/used/i.test(labels[i]),i<3);
  }
  await p.click('#btnEnter');
  await wall.waitFor();
  assert.deepEqual(await buttons(wall),labels);
  assert.doesNotMatch(await p.locator('body').innerText(),retired);
  assert.equal(await p.locator('#bay-wall [data-public-case]').count(),3);
  const panel=await wall.boundingBox(),tiers=await p.locator('#tierCards').boundingBox();
  assert(Math.abs(panel.x-tiers.x)<=1&&Math.abs(panel.width-tiers.width)<=1,
    'The DES panel must follow both Wall margins at '+width+'px');
  assert(panel.y<tiers.y,'DES appears above regular practice');
  await p.clock.setFixedTime(new Date('2026-12-07T00:00:01Z'));
  await p.waitForFunction(()=>Array.from(document.querySelectorAll('.rank-feature [data-grade]'))
    .every(b=>!b.textContent.includes('Used')));
  assert.deepEqual(await buttons(home),await buttons(wall),'Both panels reset at midnight UTC');
  await wall.locator('[data-grade="4"]').click();
  await p.locator('#scr-ranked.on').waitFor();
  assert.match(await p.locator('#llStart').innerText(),/Black/i);
  assert.deepEqual(starts,[],'Opening old links and reading the DES brief never spends an attempt');
  assert.deepEqual(errors,[]);
  await p.close();
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try{
    await exercise(browser,1250,'#daily=2026-12-05&r=101&p=1');
    await exercise(browser,320,'#daily');
    await exercise(browser,768,'');
    console.log('PASS DES-only home and Wall, alignment, used colours, old links and safe previews.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
