// Separate from PDF data and exports. A trusted, dedicated browser origin is required.
// Same-origin scripts can still invoke the key, even though it is non-extractable.
const keyVault = (() => {
  const encode = value => new TextEncoder().encode(value)
  function open() {
    return new Promise((resolve,reject)=>{
      const req = indexedDB.open('yejian-credentials',1)
      req.onupgradeneeded = () => req.result.createObjectStore('profiles')
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
      req.onblocked = () => reject(Error('storage blocked'))
    })
  }
  async function access(mode,action) {
    const db = await open()
    try {
      return await new Promise((resolve,reject)=>{
        const tx = db.transaction('profiles',mode)
        const req = action(tx.objectStore('profiles'))
        tx.oncomplete = () => resolve(req.result)
        tx.onabort = () => reject(tx.error)
      })
    } finally { db.close() }
  }
  async function save(provider,config) {
    const key = await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt'])
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const data = await crypto.subtle.encrypt(
      {name:'AES-GCM',iv,additionalData:encode(provider)},key,encode(JSON.stringify(config)))
    await access('readwrite',s=>s.put({key,iv,data},provider))
  }
  async function load(provider) {
    const item = await access('readonly',s=>s.get(provider))
    if(!item)return null
    const plain = await crypto.subtle.decrypt(
      {name:'AES-GCM',iv:item.iv,additionalData:encode(provider)},item.key,item.data)
    return JSON.parse(new TextDecoder().decode(plain))
  }
  return {save,load,remove:provider=>access('readwrite',s=>s.delete(provider))}
})()
