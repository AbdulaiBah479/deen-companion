// Run against a local production build with a throwaway browser profile.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const base = new URL(process.env.APP_URL || 'http://localhost:3100')
if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw Error('Use a local build')
const browser = await chromium.launch({ channel:'msedge', chromiumSandbox:true })
try {
  const page = await browser.newPage({ viewport:{ width:390, height:844 }, acceptDownloads:true })
  await page.goto(new URL('/settings',base).href)
  const button = page.getByRole('button',{name:'Export backup',exact:true})
  await button.waitFor()
  await page.evaluate(()=>{
    localStorage.setItem('deen:backup-fixture',JSON.stringify({progress:7}))
    for (const key of ['deen:place','deen:place-auto','deen:push','deen:notify','deen:coords','unrelated']) {
      localStorage.setItem(key, JSON.stringify('excluded'))
    }
  })
  const download = page.waitForEvent('download')
  await button.click()
  const file = await download
  const bytes = await readFile(await file.path())
  const backup = JSON.parse(bytes.toString())
  assert.equal(backup.app,'deen-companion')
  assert.equal(backup.version,1)
  assert.equal(backup.data['deen:backup-fixture'].progress,7)
  assert(!bytes.toString().includes('excluded'))
  await page.evaluate(()=>localStorage.removeItem('deen:backup-fixture'))
  const input = page.locator('input[aria-label="Backup file"]')
  await input.setInputFiles({name:'wrong.json',mimeType:'application/json',buffer:Buffer.from('{"app":"deen-companion","version":2,"data":{}}')})
  await page.getByText(/not a valid Deen Companion backup/).waitFor({timeout:5000})
  await input.setInputFiles({name:'backup.json',mimeType:'application/json',buffer:bytes})
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('deen:backup-fixture'))?.progress===7)
  await page.waitForTimeout(1200)
  await button.waitFor()
  await page.evaluate(()=>{
    window.addEventListener('deen:backup',event=>{
      window.backupFixture=JSON.parse(event.detail)
      event.preventDefault()
    },{once:true})
  })
  await button.click()
  await page.getByText(/Choose where to save your backup/).waitFor({timeout:5000})
  assert.equal(await page.evaluate(()=>window.backupFixture.data['deen:backup-fixture'].progress),7)
  console.log('PASS backup export, exclusions, invalid version, restore and Android handoff')
} finally {
  await browser.close()
}
