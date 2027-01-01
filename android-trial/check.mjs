import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
export const sdk=resolve(process.env.DEEN_SDK || '../../.deen-sdk')
export const jdk=join(process.env.JAVA_HOME || join(process.env.USERPROFILE,'.jdks/openjdk-27'),'bin')
export const lib=join(sdk,'adhan.jar')
if(createHash('sha256').update(readFileSync(lib)).digest('hex')!=='eba99a3d6a3ab47cd6a622bdece60fff75aaf02f801b54bdb9d3b6edd867bdd8')throw Error('Invalid adhan.jar')
export const run=(exe,...args)=>execFileSync(exe,args,{stdio:'inherit',windowsHide:true})
mkdirSync('out/checks',{recursive:true})
run(process.execPath,'test/location.mjs')
run(join(jdk,'javac.exe'),'--release','8','-encoding','UTF-8','-d','out/checks','-cp',lib,'src/Site.java','src/Times.java','src/Routine.java','test/TimesTest.java')
writeFileSync('out/times.csv',execFileSync(join(jdk,'java.exe'),['-ea','-cp','out/checks;'+lib,'com.abdulaibah.deen.alarms.TimesTest'],{windowsHide:true}))
run(process.execPath,'--import','../tests/register-ts.mjs','--experimental-strip-types','--no-warnings','test/compare.mjs')
