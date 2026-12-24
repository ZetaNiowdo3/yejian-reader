// Translations live on their own annotation, not in the transient sidebar.
let hitAreas=[],currentGloss=null
const requests=new Map(), failures=new WeakMap()
function hideGloss(){
  currentGloss=null
  $('gloss').hidden=true
}
function markAt(x,y){
  const r=paper.getBoundingClientRect()
  const u=(x-r.left)/r.width,v=(y-r.top)/r.height
  for(let i=hitAreas.length-1;i>=0;i--){
    if(hitAreas[i].rs.some(([a,b,w,h])=>u>=a&&u<=a+w&&v>=b&&v<=b+h))return hitAreas[i].m
  }
}
function refreshNotes(){
  if(tab!=='notes')return
  const top=side.scrollTop
  panel('notes')
  side.scrollTop=top
}
function deleteMark(m){
  stopGloss(m)
  if(currentGloss===m)hideGloss()
  const index=meta.marks.indexOf(m)
  if(index<0)return
  meta.marks.splice(index,1)
  save();draw();refreshNotes()
}
function updateGloss(){
  const m=currentGloss
  if(!m)return
  const pending=requests.has(m)
  $('glossLabel').textContent=pending?'正在翻译…':'译文'
  $('glossText').value=m.translation||''
  $('glossState').textContent=failures.get(m)||(pending?'可先收起，完成后自动保存':m.translation?'已保存 · 可直接修改':'可手动填写或点击翻译')
  $('retryGloss').textContent=pending?'停止':needsSettings()?'设置接口':m.translation?'重新翻译':'翻译'
}
function displayGloss(m,x,y){
  currentGloss=m
  const box=$('gloss')
  box.hidden=false
  updateGloss()
  // Prefer below the selection. Use the top or sides if there is more room.
  const w=box.offsetWidth,h=box.offsetHeight
  const options=[[x-16,y+20],[x-16,y-h-20],[x+20,y-h/2],[x-w-20,y-h/2]]
  const [left,top]=options.find(([a,b])=>a>=4&&b>=4&&a+w<=innerWidth-4&&b+h<=innerHeight-4)
    ||[x-16,y<innerHeight/2?y+20:y-h-20]
  placeGloss(left,top)
}
function placeGloss(x,y){
  const box=$('gloss')
  box.style.left=Math.max(4,Math.min(innerWidth-box.offsetWidth-4,x))+'px'
  box.style.top=Math.max(4,Math.min(innerHeight-box.offsetHeight-4,y))+'px'
}
function fitGloss(){
  if(!currentGloss)return
  const box=$('gloss')
  placeGloss(box.offsetLeft,box.offsetTop)
}
function stopGloss(m){
  requests.get(m)?.abort()
  requests.delete(m)
}
async function translateGloss(m){
  if(requests.has(m))return
  if(needsSettings()){
    failures.set(m,'请先配置翻译服务，再点翻译。')
    if(currentGloss===m)updateGloss()
    return
  }
  const book=meta,job=new AbortController()
  requests.set(m,job)
  failures.delete(m)
  if(currentGloss===m)updateGloss()
  try{
    const text=await translatePassage(m.t,lang,AbortSignal.any([job.signal,AbortSignal.timeout(90000)]))
    if(requests.get(m)!==job||!book.marks.includes(m))return
    m.translation=text
    if(!save())failures.set(m,'本机未保存，请导出阅读包')
    if(meta===book)refreshNotes()
  }catch(e){
    if(requests.get(m)===job)failures.set(m,messageFor(e))
  }finally{
    if(requests.get(m)===job){
      requests.delete(m)
      if(currentGloss===m)updateGloss()
    }
  }
}
function highlight(m){
  const first=m.rs?.[0]
  const bounds=paper.getBoundingClientRect()
  const x=bounds.left+(first?.[0]??0.3)*bounds.width
  const y=bounds.top+(first?.[1]??0.3)*bounds.height
  const old=markAt(x+1,y+1)||meta.marks.find(a=>a.unmarked&&a.p===m.p&&a.t===m.t&&
    first&&a.rs?.some(r=>Math.abs(r[0]-first[0])<0.002&&Math.abs(r[1]-first[1])<0.002))
  if(old&&norm(old.t)===norm(m.t)){old.c=m.c;delete old.unmarked;m=old}
  commit(m)
  displayGloss(m,x,y)
  if($('autoGloss').checked&&!m.translation)translateGloss(m)
}
function initReading(){
  const auto=$('autoGloss')
  auto.checked=true
  try{auto.checked=localStorage.getItem('yejian-auto')!=='off'}catch{}
  auto.onchange=()=>{try{localStorage.setItem('yejian-auto',auto.checked?'on':'off')}catch{}}
  const updateLabel=()=>{
    $('autoLabel').lastChild.textContent='高亮自动翻译 · '+engines[engine]
    $('autoLabel').title='启用后每次高亮都会把选文交给当前翻译服务，可能计费'
  }
  updateLabel()
  new MutationObserver(updateLabel).observe(pop,{attributes:true,attributeFilter:['hidden']})
  paper.addEventListener('click',e=>{
    if(!layer||!getSelection().isCollapsed)return
    const m=markAt(e.clientX,e.clientY)
    if(!m||currentGloss===m){hideGloss();return}
    displayGloss(m,e.clientX,e.clientY)
  })
  paper.addEventListener('pointermove',e=>{
    if(layer&&e.pointerType==='mouse'&&!e.buttons)
      layer.classList.toggle('overMark',!!markAt(e.clientX,e.clientY))
  })
  $('hideGloss').onclick=hideGloss
  $('unmark').onclick=()=>{
    const m=currentGloss
    if(!m)return
    if(m.n||m.translation){
      stopGloss(m)
      m.unmarked=true
      hideGloss();save();draw();refreshNotes()
      say('已取消高亮，摘录和译文仍在笔记中')
    }else{deleteMark(m);say('已取消高亮')}
  }
  $('retryGloss').onclick=()=>{
    const m=currentGloss
    if(!m)return
    if(requests.has(m)){stopGloss(m);updateGloss();return}
    if(needsSettings()){
      configure()
      box.addEventListener('close',()=>{
        if(currentGloss===m&&!needsSettings()){failures.delete(m);updateGloss()}
      },{once:true})
      return
    }
    if(m.translation&&!confirm('重新翻译会替换当前译文，继续吗？'))return
    translateGloss(m)
  }
  $('glossText').oninput=e=>{
    const m=currentGloss
    if(!m)return
    stopGloss(m);failures.delete(m)
    m.translation=e.target.value
    $('glossLabel').textContent='译文'
    $('glossState').textContent=save()?'已保存':'请保存阅读包'
    $('retryGloss').textContent=needsSettings()?'设置接口':m.translation?'重新翻译':'翻译'
    refreshNotes()
  }
  $('pack').onclick=exportBook

}

// One binary file: fixed signature, JSON length, validated metadata, original PDF.
// Only explicitly listed book fields travel. Never serialize browser databases.
const signature='YEJIAN01'
function cleanRecord(book){
  const page=n=>Number.isSafeInteger(n)&&n>0&&n<1000000
  const string=v=>typeof v==='string'&&v.length<=2000000
  if(!book||!string(book.name)||!page(book.page)||!Array.isArray(book.marks)||book.marks.length>50000)
    throw Error('阅读包的文献信息无效')
  const marks=book.marks.map(m=>{
    if(!m||!page(m.p)||!Number.isInteger(m.c)||m.c<0||m.c>3||!string(m.n)||!string(m.t))throw Error('标注格式无效')
    const next={p:m.p,c:m.c,t:m.t,n:m.n}
    if(m.book===true)next.book=true
    if(m.unmarked===true)next.unmarked=true
    if(m.translation!==undefined){
      if(!string(m.translation))throw Error('译文格式无效')
      next.translation=m.translation
    }
    if(m.rs!==undefined){
      if(!Array.isArray(m.rs)||!m.rs.every(r=>Array.isArray(r)&&r.length===4&&r.every(v=>Number.isFinite(v)&&Math.abs(v)<3)))throw Error('高亮坐标无效')
      next.rs=m.rs
    }
    return next
  })
  return {name:book.name,page:book.page,marks}
}
function makePack(book,blob){
  const json=new TextEncoder().encode(JSON.stringify(cleanRecord(book)))
  if(json.length>32000000)throw Error('标注数据超出阅读包大小限制')
  const header=new Uint8Array(12)
  header.set(new TextEncoder().encode(signature))
  new DataView(header.buffer).setUint32(8,json.length)
  return new Blob([header,json,blob],{type:'application/octet-stream'})
}
async function unpack(f){
  const header=await f.slice(0,12).arrayBuffer()
  if(header.byteLength!==12||new TextDecoder().decode(header.slice(0,8))!==signature)throw Error('不是有效的页间阅读包')
  const n=new DataView(header).getUint32(8)
  if(!n||n>32000000||12+n>=f.size)throw Error('阅读包不完整')
  const record=cleanRecord(JSON.parse(await f.slice(12,12+n).text()))
  const blob=f.slice(12+n,f.size,'application/pdf')
  if(!(await blob.slice(0,1024).text()).includes('%PDF-'))throw Error('找不到 PDF 原文')
  return {record,blob}
}
async function exportBook(){
  const book=meta,id=key,documentPDF=doc
  if(!documentPDF)return say('请先打开一篇文献')
  if(book.marks.some(m=>requests.has(m)))return say('翻译还在进行，请完成后再保存阅读包')
  try{
    const blob=id==='demo'?new Blob([await documentPDF.getData()]):await file('get',id)
    if(!blob)throw Error('未找到原 PDF')
    if(book.marks.some(m=>requests.has(m)))return say('请等待翻译完成后再保存')
    const url=URL.createObjectURL(makePack(book,blob))
    const a=document.createElement('a')
    a.href=url;a.download=book.name+'.yejian';a.click()
    setTimeout(()=>URL.revokeObjectURL(url),60000)
    say('阅读包包含原 PDF 和标注，请妥善保管')
  }catch(e){say('保存阅读包失败：'+e.message)}
}
