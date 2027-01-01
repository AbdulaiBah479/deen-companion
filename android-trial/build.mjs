// Windows trial build. No global Android or Java configuration is modified.
import { run, jdk, lib, sdk } from './check.mjs'
import { mkdirSync, readFileSync, writeFileSync, existsSync, copyFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { randomBytes, createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
const platform=process.env.ANDROID_JAR || join(sdk,'ready/android-35/android.jar')
const tools=process.env.ANDROID_BUILD_TOOLS || join(sdk,'ready/android-15')
const aapt=join(tools,'aapt2.exe')
const java=join(jdk,'java.exe')
const key=join(sdk,'deen-trial.jks')
const password=join(sdk,'deen-trial.pass')
const out=resolve('out',randomBytes(5).toString('hex'))
const apk=process.argv.includes('--bundle') ? join(out,'verification.apk') : resolve('out/Deen-Companion.apk')
const folder=name=>{const dir=join(out,name);mkdirSync(dir,{recursive:true});return dir}
const raw=folder('res/raw'), drawable=folder('res/drawable'), assets=folder('assets')
copyFileSync('location.js',join(assets,'location.js'))
if(existsSync('../.env.local'))process.loadEnvFile('../.env.local')
const contact=process.env.NEXT_PUBLIC_CONTACT_EMAIL || ''
const gifts=JSON.parse(readFileSync('../src/lib/giving-links.json','utf8'))
for (const gift of gifts) for(const {url} of gift.actions){
  const link=new URL(url)
  if(link.protocol!=='https:' || link.username || link.password || !['schoolsforsalone.salsalabs.org','www.wfp.org','muslimhands.org.uk','www.welbodipartnership.org','msf.org.uk'].includes(link.host)) throw Error('Check charity URL')
}
writeFileSync(join(assets,'giving.json'),JSON.stringify({contact,gifts}))
const src=resolve('src')
const credits=['Deen Alarms  /  Audio recordings from Wikimedia Commons. Files are unchanged.']
const files=[['aaqib-azeez.mp3','aaqib.mp3'],['beautiful-adhan.ogg','beautiful.ogg'],['azan.ogg','azan.ogg']]
const data=readFileSync('../src/lib/adhan.ts','utf8').split('\n')
for(const [file,dest] of files) {
  copyFileSync('../public/adhan/'+file,join(raw,dest))
  const line=data.find(row=>row.includes('/adhan/'+file))
  const attr=name=>line.split(name+": '")[1].split("'")[0]
  const license=attr('licence')
  const url=license.includes('BY-SA')?'https://creativecommons.org/licenses/by-sa/4.0/':'https://creativecommons.org/publicdomain/zero/1.0/'
  credits.push([attr('name'),attr('credit'),license,url,attr('source')].join('\n'))
}
credits.push('Prayer calculation library  /  Adhan Java 1.2.1\n'+readFileSync('adhan-license.txt','utf8'))
writeFileSync(join(assets,'credits.txt'),credits.join('\n\n'))
copyFileSync('res/values/styles.xml',join(folder('res/values'),'styles.xml'))
copyFileSync('res/drawable/prayer.xml',join(drawable,'prayer.xml'))
copyFileSync('../public/icon-192.png',join(drawable,'launcher.png'))
copyFileSync('AndroidManifest.xml',join(out,'AndroidManifest.xml'))
const gen=folder('generated'), classes=folder('classes'), dex=folder('dex')
process.chdir(out)
run(aapt,'compile','--dir','res','-o','res.zip')
run(aapt,'link','-I',platform,'--manifest','AndroidManifest.xml','-A','assets','--java',gen,'-o','base.apk','-0','mp3','-0','ogg','res.zip')
const sources=readdirSync(src).filter(f=>f.endsWith('.java')).map(f=>join(src,f))
run(join(jdk,'javac.exe'),'-Xlint:-options','--release','8','-encoding','UTF-8','-cp',platform+';'+lib,'-d',classes,...sources,join(gen,'com/abdulaibah/deen/alarms/R.java'))
run(join(jdk,'jar.exe'),'cf','classes.jar','-C',classes,'.')
run(java,'-cp',join(tools,'lib/d8.jar'),'com.android.tools.r8.D8','--min-api','26','--lib',platform,'--output',dex,'classes.jar',lib)
run(join(jdk,'jar.exe'),'uf','base.apk','-C',dex,'classes.dex')
run(join(tools,'zipalign.exe'),'-f','4','base.apk','aligned.apk')
if(!existsSync(key)){
  if(!existsSync(password))writeFileSync(password,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600})
  run(join(jdk,'keytool.exe'),'-genkeypair','-alias','trial','-keyalg','RSA','-keysize','2048','-validity','3650','-keystore',key,'-storepass:file',password,'-dname','CN=Deen Alarms Local Trial')
}
const signer=join(tools,'lib/apksigner.jar')
run(java,'-jar',signer,'sign','--ks',key,'--ks-pass','file:'+password,'--out',apk,'aligned.apk')
run(java,'-jar',signer,'verify','--verbose','--print-certs',apk)
const manifest=execFileSync(aapt,['dump','badging',apk],{encoding:'utf8',windowsHide:true})
if(!manifest.includes("targetSdkVersion:'36'"))throw Error('Wrong target SDK')
if(!manifest.includes("package: name='com.abdulaibah.deen.alarms'") || !manifest.includes('launchable-activity') || !manifest.includes('android.permission.INTERNET'))throw Error('Unexpected manifest')
console.log(apk,createHash('sha256').update(readFileSync(apk)).digest('hex'))
if(process.argv.includes('--bundle')){
  const bundletool=join(sdk,'bundletool-all-1.18.3.jar')
  if(createHash('sha256').update(readFileSync(bundletool)).digest('hex')!=='a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29')throw Error('Check bundletool 1.18.3')
  const jar=join(jdk,'jar.exe')
  const moduleDir=folder('module')
  const bundle=resolve('..','Deen-Companion-unsigned.aab')
  run(aapt,'link','--proto-format','-I',platform,'--manifest','AndroidManifest.xml','-A',assets,'-o','proto.apk','-0','mp3','-0','ogg','res.zip')
  process.chdir(moduleDir)
  run(jar,'xf',join(out,'proto.apk'))
  copyFileSync('AndroidManifest.xml',join(folder('module/manifest'),'AndroidManifest.xml'))
  copyFileSync(join(dex,'classes.dex'),join(folder('module/dex'),'classes.dex'))
  run(jar,'cfM','base.zip','manifest','dex','assets','res','resources.pb')
  run(java,'-jar',bundletool,'build-bundle','--modules=base.zip','--output='+bundle,'--overwrite')
  run(java,'-jar',bundletool,'validate','--bundle='+bundle)
  console.log('Validated unsigned bundle',bundle)
}
