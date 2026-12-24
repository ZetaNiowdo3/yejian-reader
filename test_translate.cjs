const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const ctx={URL,location:{origin:'http://127.0.0.1:8764'}}
vm.runInNewContext(fs.readFileSync('dist/translate.js','utf8'),ctx)
async function test(){
 const url=ctx.apiURL('https://api.deepseek.com/')
 assert.equal(url,'https://api.deepseek.com/chat/completions')
 assert.equal(ctx.apiURL('http://localhost:11434/v1/'),'http://localhost:11434/v1/chat/completions')
 assert.throws(()=>ctx.apiURL('http://example.org'))
 assert.throws(()=>ctx.apiURL('https://example.org/?key=x'))
 const call=()=>ctx.requestAI({url,name:'deepseek-flash',key:'dummy'},'Hello','zh-CN')
 for(const relay of [true,false]){
  ctx.fetch=async(path,opts)=>{
   if(path==='/api/ready')return new Response(relay?'yejian-v1':'no')
   assert.equal(path,relay?'/api/deepseek':url)
   assert.equal(opts.headers.Authorization,'Bearer dummy')
   assert.equal(JSON.parse(opts.body).messages[1].content,'Hello')
   return Response.json({choices:[{message:{content:'你好'}}]})
  }
  assert.equal(await call(),'你好')
 }
 for(const status of [401,402,429,502]){
  ctx.fetch=async()=>new Response('',{status})
  await assert.rejects(call(),new RegExp('HTTP '+status))
 }
 console.log('Translation API tests passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})

// Provider changes must not leak credentials or destroy another provider's settings.
const session=vm.createContext({translation:0,target:''})
const run=code=>vm.runInContext(code,session)
run(fs.readFileSync('dist/translate.js','utf8'))
run("apiKey='first';model='deep-test';switchEngine('custom')")
assert.equal(run("apiKey"),'')
assert.equal(run("needsSettings()"),true)
run("apiKey='second';model='custom-test';endpoint='https://example.org/v1/chat/completions';switchEngine('free')")
assert.equal(run("apiKey"),'')
run("switchEngine('local');switchEngine('deep')")
assert.equal(run("apiKey"),'first')
assert.equal(run("endpoint"),'https://api.deepseek.com/chat/completions')
assert.equal(run("model"),'deep-test')
assert.equal(run('needsSettings()'),false)
run("forgetKey();switchEngine('custom')")
assert.equal(run("apiKey"),'second')
assert.equal(run("model"),'custom-test')
assert.equal(run("endpoint"),'https://example.org/v1/chat/completions')
run("switchEngine('deep')")
assert.equal(run('needsSettings()'),true)
assert.equal(run('apiKey'),'')
console.log('Provider isolation and reset tests passed')
