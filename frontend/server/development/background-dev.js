import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

const client=fileURLToPath(new URL('../..', import.meta.url))
const origin='http://127.0.0.1:8788'
let worker,timer,stopping=false,processing=false
const stop=()=>{stopping=true;clearInterval(timer);worker?.kill('SIGTERM')}
process.on('SIGINT',stop);process.on('SIGTERM',stop)
const ready=async()=>{
  try {return (await fetch(origin+'/health',{signal:AbortSignal.timeout(1000)})).ok}
  catch{return false}
}
if(!(await ready())){
  worker=spawn(process.execPath,['node_modules/wrangler/bin/wrangler.js','dev','--config',
    'config/cloudflare/wrangler.background.local.jsonc','--persist-to',resolve(client,'.wrangler/state'),'--port','8788','--test-scheduled'],{
    cwd:client,stdio:'inherit',env:{...process.env,WRANGLER_LOG_PATH:resolve(client,'.wrangler/notifications.log'),
      WRANGLER_REGISTRY_PATH:process.env.WRANGLER_REGISTRY_PATH || resolve(client,'.wrangler/registry')},
  })
  worker.on('error',()=>{process.exitCode=1;stop()})
  worker.on('exit',code=>{if(!stopping){process.exitCode=code||1;stop()}})
}
const deadline=Date.now()+30000
while(!stopping && !(await ready()) && Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,250))
const tick=async()=>{
  if(stopping || processing)return
  processing=true
  try{
    const response=await fetch(origin+'/__scheduled?cron='+encodeURIComponent('* * * * *'),{signal:AbortSignal.timeout(30000)})
    if(!response.ok)console.error('Local notification scheduler failed:',response.status)
    await response.body?.cancel()
  }catch{console.error('Local notification scheduler unavailable.')}
  finally{processing=false}
}
if(!stopping && await ready()){
  console.log('Local notification service ready; checking due events every minute. No remote bindings enabled.')
  await tick();timer=setInterval(tick,60000)
}else{process.exitCode=1;stop()}
