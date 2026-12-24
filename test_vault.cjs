// Simulate IndexedDB transactions across fresh page contexts. Use real Web Crypto.
const fs=require('node:fs'), vm=require('node:vm'),assert=require('node:assert/strict')
const crypto=require('node:crypto').webcrypto
const records=new Map()
const db={close(){},transaction(){
  const tx={objectStore:()=>({
    get:k=>({result:structuredClone(records.get(k))}),
    put:(v,k)=>({result:records.set(k,structuredClone(v))}),
    delete:k=>({result:records.delete(k)})
  })}
  queueMicrotask(()=>tx.oncomplete())
  return tx
}}
const indexedDB={open(){
  const request={result:db}
  queueMicrotask(()=>request.onsuccess())
  return request
}}
function page(){
  const ctx=vm.createContext({URL,crypto,TextDecoder,TextEncoder,indexedDB,translation:0,target:''})
  const run=code=>vm.runInContext(code,ctx)
  for(const f of ['vault','translate'])run(fs.readFileSync('dist/'+f+'.js','utf8'))
  return run
}
async function test(){
  const first=page()
  await first('restoreProfiles()')
  assert.equal(records.size,0)
  await first("persistProfile('deep',{url:deepURL,name:'deep-test',key:'first-dummy'},true)")
  await first("persistProfile('custom',{url:'https://example.org/v1/chat/completions',name:'other',key:'second-dummy'},true)")
  assert.equal(records.get('deep').key.extractable,false)
  assert(!Buffer.from(records.get('deep').data).includes('first-dummy'))
  const second=page()
  await second('restoreProfiles()')
  assert.equal(second('apiKey'),'first-dummy')
  assert.equal(second('model'),'deep-test')
  assert.equal(second('needsSettings()'),false)
  assert.equal(second("switchEngine('custom');apiKey"),'second-dummy')
  await second("persistProfile('custom',null,false)")
  const third=page()
  await third('restoreProfiles()')
  assert.equal(third('apiKey'),'first-dummy')
  assert.equal(third("switchEngine('custom');apiKey"),'')
  await third("persistProfile('deep',null,false)")
  assert.equal(records.size,0)
  const last=page()
  await last('restoreProfiles()')
  assert.equal(last('needsSettings()'),true)
  console.log('Opt-in, encrypted storage, restart, isolation and deletion passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
