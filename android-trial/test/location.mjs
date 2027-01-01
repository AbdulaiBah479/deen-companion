import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
let connect, live, expire, id, link
const sent = []
const port = {postMessage(value){ sent.push(value); id = Number(value) }}
const geo = {getCurrentPosition(success){ live = success }}
let unified=false
const document = {querySelector:selector=>selector.includes('navigation')?unified:({querySelector:()=>null, appendChild(el){link=el}}),createElement:()=>({style:{},dataset:{}})}
const saved = new Map()
const localStorage={setItem:(k,v)=>saved.set(k,JSON.parse(v))}
let refresh
class MutationObserver {constructor(fn){refresh=fn} observe(){}}
class CustomEvent {}
let backup
const window = {addEventListener(name,fn){if(name==='message')connect=fn;else if(name==='deen:backup')backup=fn},removeEventListener(){}}
const script = readFileSync(new URL('../location.js',import.meta.url),'utf8')
runInNewContext(script,{window,document,localStorage,MutationObserver,CustomEvent,navigator:{geolocation:geo},setTimeout(fn,ms){assert.equal(ms,8000);expire=fn},clearTimeout(){}})
connect({data:'deen-location-v1',ports:[port]})
assert.equal(link.textContent,'Use saved alarm city')
link.onclick()
assert.deepEqual(sent,['city'])
assert.equal(saved.size,0, 'Asking for the city must not save it before confirmation')
let handled=false
backup({detail:'{}',preventDefault(){handled=true}})
assert.equal(handled,true)
assert.equal(sent.pop(),'backup:{}')
document.hidden=true
backup({detail:'{}',preventDefault(){assert.fail('hidden backup')}})
assert.deepEqual(sent,['city'])
document.hidden=false
const results=[]
function request(){geo.getCurrentPosition(pos=>results.push(pos.coords.latitude),e=>results.push(e.code),{maximumAge:600000,timeout:15000})}
function fix(age){port.onmessage({data:JSON.stringify({id,lat:42,lng:0,age,accuracy:1000})})}
request();fix(1000);live({coords:{latitude:43}});expire()
request();fix(600001);expire()
assert.equal(link.href,'/prayer')
request();live({coords:{latitude:44}});fix(1000)
document.hidden=true
request();fix(1000);expire()
assert.deepEqual(results,[42,3,44,3])
window.dispatchEvent=()=>{}
unified=true
refresh()
window.deenOpenTool('alarms')
window.deenOpenTool('reminders')
window.deenOpenTool('admin')
assert.deepEqual(sent.slice(-3),['nav:unified','open:alarms','open:reminders'])
unified=false
refresh()
assert.equal(window.deenOpenTool,undefined)
assert.equal(sent.pop(),'nav:classic')
window.location={reload(){}}
document.hidden=false
request()
port.onmessage({data:JSON.stringify({city:'Test',lat:1,lng:2})})
live({coords:{latitude:45}})
expire()
assert.deepEqual(results,[42,3,44,3], 'A late fix must not replace the selected city')
assert.equal(saved.get('deen:place').label,'Test')
assert.equal(saved.get('deen:place-auto'),false)
console.log('Recent, stale, live, hidden and duplicate callback checks passed')
