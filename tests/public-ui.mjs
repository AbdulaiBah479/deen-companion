import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const baseURL = process.env.APP_URL || 'http://localhost:3100'
const browser = await chromium.launch({channel:'msedge',chromiumSandbox:true})
try {
  const page = await browser.newPage({baseURL,viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:'block'})
  page.setDefaultTimeout(12000)
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>localStorage.setItem('deen:loc-dismissed','true'))
  const dir='android-trial/out/public-ui'
  mkdirSync(dir,{recursive:true})
  for(const path of ['dashboard','more','settings','prayer','donate','support','identify','lectures','login','companion']) {
    await page.goto('/'+path,{waitUntil:'domcontentloaded'})
    await page.waitForTimeout(1300)
    const tabs=page.locator('nav[aria-label=Main]:visible a')
    if(path==='login'){
      assert.equal(await page.locator('a[href="/dashboard"]').count(),1)
      assert.equal(await page.locator('form').count(),0)
    } else assert.deepEqual(await tabs.evaluateAll(nodes=>nodes.map(a=>a.pathname)),['/dashboard','/quran','/prayer','/learn','/more'])
    assert.equal(await page.locator('a[href^="/sponsor"],a[href^="/admin"]').count(),0)
    assert.doesNotMatch(await page.locator('body').innerText(),/LECTURE_CHANNELS|GROQ_API_KEY|\.env\.local|Cloud sync is not set up|WebGPU|Cloud AI ready \(/)
    if(path==='dashboard'){
      assert.deepEqual(await page.getByTestId('shortcuts').locator('a').evaluateAll(nodes=>nodes.map(a=>a.pathname)),['/quran','/prayer','/qibla','/duas','/dhikr','/hadith','/learn','/more'])
      assert.equal(await page.locator('a[href="/prayer#reminders"]').count(),1)
    }
    if(path==='more') for(const tool of ['companion','reels','donate','goals','calendar','recite']) assert.equal(await page.locator('main a[href="/'+tool+'"]').count(),1,tool)
    if(path==='settings'){
      assert.equal(await page.getByText('On-device AI',{exact:true}).isVisible(),false)
      assert.equal(await page.getByText('Account & sync',{exact:true}).count(),0)
    }
    if(path==='donate') assert.equal(await page.locator('nav[aria-label="Giving options"] a').count(),3)
    if(['dashboard','more','donate','settings'].includes(path))await page.screenshot({path:dir+'/'+path+'.png'})
    console.log('PASS',path)
  }
  await page.goto('/sponsor')
  await page.waitForURL('**/donate*')
  await page.goto('/dashboard')
  await page.waitForTimeout(1200)
  await page.addScriptTag({path:'android-trial/location.js'})
  await page.evaluate(()=>{
    window.navMessages=[]
    const pair = new MessageChannel()
    pair.port1.onmessage=e=>window.navMessages.push(e.data)
    window.postMessage('deen-location-v1',location.origin,[pair.port2])
  })
  await page.getByRole('button',{name:'Reminders',exact:true}).click()
  await page.locator('nav[aria-label=Main]:visible a[href="/prayer"]').click()
  await page.getByRole('button',{name:'Prayer alarms',exact:true}).click()
  assert.equal(await page.getByTestId('push-reminders').count(),0)
  await page.waitForFunction(()=>window.navMessages.includes('open:alarms') && window.navMessages.includes('open:reminders') && window.navMessages.includes('nav:unified'))
  await page.locator('nav[aria-label=Main]:visible a[href="/more"]').click()
  await page.locator('main a[href="/settings"]').click()
  await page.getByRole('button',{name:'Prayer alarms',exact:true}).waitFor()
  assert.equal(await page.getByTestId('install-card').count(),0)
  assert.deepEqual(errors,[])
  console.log('PASS legacy sponsor redirect and Android navigation handoff')
} finally {await browser.close()}
