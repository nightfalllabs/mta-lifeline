const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');

(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  try{
    const page=await browser.newPage({offline:true,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.setDefaultTimeout(5000);
    await page.goto(pathToFileURL(process.argv[2]||'index.html').href);
    const brand=page.locator('#scr-title .title-stage');
    await brand.waitFor();
    await page.getByRole('heading',{level:1,name:'LifeLine',exact:true}).waitFor();
    assert(await brand.locator('svg.hero-map-art').count()>0);
    assert(await brand.locator('svg.hero-map-art').evaluateAll(nodes=>nodes.every(n=>n.closest('[aria-hidden="true"]'))));
    for(const width of [320,390,1280]){
      await page.setViewportSize({width,height:844});
      for(const theme of ['light','dark']){
        const toggle=page.locator('#scr-title [data-theme="'+theme+'"]');
        await toggle.click();
        assert.equal(await toggle.getAttribute('aria-pressed'),'true');
        assert(await brand.evaluate(el=>{
          const r=el.querySelector(".hero-map-art").getBoundingClientRect();
          return r.width>0&&r.height>0&&r.left>=-1&&r.right<=innerWidth+1&&
            document.documentElement.scrollWidth<=innerWidth+1&&
            el.querySelector(".pulsepath") && !el.querySelector(".hero-map-art").getAnimations({subtree:true}).some(a=>a.playState==='running'&&a.effect.getTiming().duration>1);
        }),theme+' header should fit and respect reduced motion at '+width);
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS offline header, accessible heading, decorative artwork, both themes and reduced motion at three widths.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
