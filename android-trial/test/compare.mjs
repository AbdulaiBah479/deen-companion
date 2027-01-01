import { readFileSync } from 'node:fs'
import { computeTimes } from '../../src/lib/prayer-calc.ts'
import assert from 'node:assert/strict'
let count = 0
for (const line of readFileSync('out/times.csv','utf8').trim().split(/\r?\n/)) {
  const [lat, lon, zone, method, day, ...values] = line.split(',')
  const web = computeTimes(+lat, +lon, method === '0' ? 3 : 2, new Date(day + 'T12:00:00Z'), zone)
  const fmt = new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hour12:false})
  const minutes = s => Number(s.slice(0,2))*60 + Number(s.slice(3))
  for(const [i,name] of ['fajr','dhuhr','asr','maghrib','isha'].entries()){
    const actual=fmt.format(new Date(+values[i]))
    assert.ok(Math.abs(minutes(actual)-minutes(web[name]))<=2, [zone,day,method,name,actual,web[name]].join(' '))
    count++
  }
}
console.log('Verified',count,'prayer times against web calculations within two minutes')
