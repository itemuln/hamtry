import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Miniflare } from 'miniflare'

// Жинхэнэ Worker runtime-д хүсэлтийн сонголтыг шалгана; SMS болон гадаад сүлжээ ашиглахгүй.
test('Verify transport runs under the production Worker date and rejects redirects without forwarding credentials', async t => {
  const api = new URL('../../backend/api/src/', import.meta.url)
  const config = JSON.parse(readFileSync(new URL('../../infrastructure/cloudflare/wrangler.core.jsonc', import.meta.url),'utf8'))
  const runtime = new Miniflare({ workers: [{ config: {
    name:'verify-regression',compatibilityDate:config.compatibility_date,
    manifest:{mainModule:'worker.js',modules:{
      'integrations/verify-mn.js':{type:'esm',contents:readFileSync(new URL('integrations/verify-mn.js',api),'utf8')},
      'utils/errors.js':{type:'esm',contents:readFileSync(new URL('utils/errors.js',api),'utf8')},
      'worker.js':{type:'esm',contents:`
        import {sendPhoneOTP} from './integrations/verify-mn.js';
        export default {async fetch(incoming){
          const env={AUTH_SECRET:'test-only-secret-with-enough-length',VERIFY_MN_API_KEY:'test-only',
            DB:{prepare(){return {bind(){return this},async run(){return {meta:{changes:1}}}}}}};
          let calls=0,mode;
          const transport=async(url,options)=>{
            const request=new Request(url,options);mode=request.redirect;calls++;
            if(new URL(incoming.url).pathname==='/redirect')
              return new Response(null,{status:302,headers:{Location:'https://untrusted.example/'}});
            if(!options.body) return Response.json({sessionId:'test',sessionStatus:'VERIFIED'})
 const body=JSON.parse(options.body)
 if(url==='https://api.verify.mn/sessions')return Response.json({sessionId:'test',phone:body.phone,text:body.text,shortcode:'144773',expiresAt:new Date(Date.now()+300000).toISOString()},{status:201})

          };
          try {await sendPhoneOTP(env,{phoneNumber:'99112233',code:'123456'},transport);
            return Response.json({ok:true,calls,mode});}
          catch(error){return Response.json({ok:false,calls,mode,code:error.code},{status:error.status||500});}
        }};
      `},
    }},
  }}]})
  t.after(()=>runtime.dispose())
  const accepted=await runtime.dispatchFetch('http://test/accepted')
  assert.equal(accepted.status,200)
  assert.deepEqual(await accepted.json(),{ok:true,calls:1,mode:'manual'})
  const redirect=await runtime.dispatchFetch('http://test/redirect')
  assert.equal(redirect.status,503)
  assert.deepEqual(await redirect.json(),{ok:false,calls:1,mode:'manual',code:'VERIFICATION_UNAVAILABLE'})
})
