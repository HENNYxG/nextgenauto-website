const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome',headless:true});const results=[];
try {
 for(const [variant,locale,mobile] of [['before','',false],['after','',false],['after','es',false],['after','nl',false],['after','',true],['after','es',true],['after','nl',true]]) {
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},reducedMotion:mobile&&locale==='nl'?'no-preference':'reduce'});const page=await context.newPage();page.setDefaultTimeout(10000);const errors=[],bookings=[];page.on('pageerror',e=>errors.push(e.message));let saved;
  await page.route('**/api/**',async route=>{const req=route.request();if(req.url().endsWith('/api/bookings')&&req.method()==='POST'){saved=req.postDataJSON().booking;bookings.push(saved);await route.fulfill({json:{booking:saved}})}else await route.fulfill({json:{bookings,siteData:null,session:null}})});
  await page.route(/google-analytics|googletagmanager|connect.facebook/,route=>route.abort());
  const prefix=locale?`/${locale}`:'';
  await page.goto(`http://127.0.0.1:${variant==='before'?4174:4173}${prefix}/booking?pickup=2027-02-10&return=2027-02-17`);
  const next=()=>page.locator('.booking-nav-top button').last().click();
  await next();await page.locator('.car-select-card').first().click();await next();
  await page.locator('.booking-flow input[type=checkbox]').first().check();await next();
  await page.locator('input[maxlength="80"]').nth(0).fill('Performance');await page.locator('input[maxlength="80"]').nth(1).fill('Test');await page.locator('input[type=email]').fill('performance-test@example.com');await page.locator('input[type=number]').fill('30');
  const phone=page.locator('input[inputmode=tel]').first();
  await phone.locator('..').getByRole('button').first().click();await phone.locator('..').locator('input.w-full.bg-transparent').first().fill('Aruba');await page.getByRole('button',{name:/Aruba.*297/}).click();await phone.fill('5601234');
  assert.match(await phone.inputValue(),/560/);await next();
  await page.locator('input[type=number]').nth(0).fill('2');await page.locator('input[type=number]').nth(1).fill('1');
  // Select credit payment, then edit notes: a non-price edit must retain the fee.
  if(!await page.locator('[role=group]').count()){await fs.writeFile('/tmp/nextgen-smoke-failure.txt',await page.locator('.booking-flow').innerText());await page.screenshot({path:'/tmp/nextgen-smoke-failure.png'});throw new Error('Not at trip step: '+variant+' '+locale);}
  const payment=page.locator('.pill-choice').first();await payment.getByRole('button').last().click();
  await page.locator('textarea').fill('Local browser smoke test; request is intercepted.');await next();await page.locator('.booking-review-complete').click();
  await page.waitForURL(/booking\/confirmed/);assert.ok(saved);assert.equal(saved.carId,'c1');assert.equal(saved.days,7);assert.ok(saved.creditCardFee>0);assert.equal(saved.customerWhatsapp.replace(/\D/g,''),'2975601234');assert.equal(saved.paymentMethod,'Credit');assert.equal(errors.length,0,errors.join('\n'));
  const overflowing=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);assert.equal(overflowing,false,'horizontal overflow');
  results.push({variant,locale:locale||'en',device:mobile?'mobile':'desktop',errors,booking:{days:saved.days,carId:saved.carId,addons:saved.addons,total:saved.totalPrice,creditCardFee:saved.creditCardFee,paymentMethod:saved.paymentMethod},confirmed:true});
  await fs.writeFile('/tmp/nextgen-smoke-progress.json',JSON.stringify(results,null,2));
  await context.close();
 }
 assert.deepEqual(results[0].booking,results[1].booking);
 // Public route and admin-login smoke: no authenticated writes.
 const page=await browser.newPage();await page.route('**/api/**',r=>r.fulfill({json:{bookings:[],siteData:null,session:null}}));const routes=[];
 for(const path of ['/','/cars','/cars/compact-car-rental-aruba','/about','/contact','/faqs','/rental-terms','/privacy-policy','/es','/nl','/admin']){await page.goto(`http://127.0.0.1:4173${path}`);await page.locator('h1').first().waitFor();routes.push({path,title:await page.title(),h1:await page.locator('h1').first().textContent()});}
 await fs.writeFile('output/performance-2026-10-21/booking-smoke.json',JSON.stringify({results,routes},null,2));
} finally {await browser.close()}
