const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import fs from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
const results=[];
for(const mobile of [false,true]) for(const locale of ['','es','nl']) for(const variant of ['before','after']) {
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},reducedMotion:'reduce'});
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',route=>route.fulfill({json:{bookings:[],siteData:null}}));
 // External analytics stays covered by unit tests; isolate UI timings from network variability.
 await page.route(/google-analytics|googletagmanager|connect.facebook/,route=>route.abort());
 const session=await context.newCDPSession(page);await session.send('Emulation.setCPUThrottlingRate',{rate:4});
 await page.addInitScript(()=>{window.__perf={events:[],scanned:0,scans:0,longTasks:[]};new PerformanceObserver(l=>window.__perf.events.push(...l.getEntries().filter(e=>e.interactionId).map(e=>({name:e.name,duration:e.duration,processing:e.processingEnd-e.processingStart,target:e.target?.id||e.target?.textContent?.slice(0,40)})))).observe({type:'event',buffered:true,durationThreshold:16});new PerformanceObserver(l=>window.__perf.longTasks.push(...l.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:true});const q=Element.prototype.querySelectorAll;Element.prototype.querySelectorAll=function(s){const r=q.call(this,s);if(s==='*'){window.__perf.scanned+=r.length;window.__perf.scans++}return r}});
 await page.goto(`http://127.0.0.1:${variant==='before'?4174:4173}/${locale}`);await page.waitForTimeout(600);
 const head=await page.evaluate(()=>({title:document.title,canonical:document.querySelector('link[rel=canonical]').href,h1:document.querySelector('h1').textContent,alternates:[...document.querySelectorAll('link[hreflang]')].map(x=>[x.hreflang,x.href])}));
 if(variant==='after'&&locale==='')await page.screenshot({path:`output/performance-2026-10-21/${mobile?'mobile':'desktop'}.png`,fullPage:true});
 await page.evaluate(()=>{window.__perf.events=[];window.__perf.scanned=0;window.__perf.scans=0;});
 for(let i=0;i<3;i++) {
  await page.locator('#pickup').click();await page.getByRole('button',{name:'Next month',exact:true}).click();await page.locator('.date-picker-grid button:not([disabled])').nth(5+i).click();
  await page.locator('#loc').click();await page.getByRole('option').nth(i%2).click();
 }
 await page.getByRole('button',{name:locale==='es'?'Buscar autos':locale==='nl'?'Auto’s zoeken':'Search cars',exact:true}).click();
 await page.locator('.car-select-card').first().click();
 const next=()=>page.locator('.booking-flow > .booking-nav-top button').last();
 // Use visible top navigation, with a class fallback from the actual rendered DOM.
 const buttons=await page.locator('.booking-flow').getByRole('button').allTextContents();
 await page.waitForTimeout(400);
 results.push({variant,locale:locale||'en',device:mobile?'mobile':'desktop',head,errors,buttons,...await page.evaluate(()=>window.__perf)});
 await context.close();
}
await fs.writeFile('output/performance-2026-10-21/comparison.json',JSON.stringify(results,null,2));await browser.close();
