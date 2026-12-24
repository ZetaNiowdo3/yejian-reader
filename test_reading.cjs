const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
const mark={p:1,t:'social learning',n:'笔记',c:0,rs:[[0.1,0.2,0.3,0.02]],translation:'社会学习'}
const book={name:'研究',marks:[mark,{p:2,c:1,n:'',t:'',book:true}],page:2}
const elements={},listeners={},jobs={}
const ctx={Blob,TextDecoder,TextEncoder,AbortController,AbortSignal,meta:book,
  $:id=>elements[id]??={style:{},lastChild:{}},MutationObserver:class{observe(){}},
  localStorage:{getItem:()=>null},window:{addEventListener(){}},pop:{},engine:'deep',engines:{deep:'DeepSeek'},
  paper:{getBoundingClientRect:()=>({left:0,top:0,width:1000,height:800}),addEventListener:(type,f)=>listeners[type]=f},
  innerWidth:1280,innerHeight:800,layer:{},getSelection:()=>({isCollapsed:true}),
  save:()=>true,draw:()=>{},say:()=>{},tab:'trans',needsSettings:()=>false,lang:'zh-CN',
  translatePassage:s=>new Promise(resolve=>{jobs[s]=resolve})}
vm.createContext(ctx)
vm.runInContext(fs.readFileSync('dist/reading.js','utf8'),ctx)
async function test(){
 const pdf=new Blob(['%PDF-1.7\nTest PDF\n%%EOF'])
 const pack=ctx.makePack({...book,apiKey:'never-export'},pdf)
 assert(!(await pack.text()).includes('never-export'))
 const data=await ctx.unpack(pack)
 assert.deepEqual(JSON.parse(JSON.stringify(data.record)),book)
 assert.equal(await data.blob.text(),await pdf.text())
 await assert.rejects(ctx.unpack(pack.slice(0,9)))
 assert.throws(()=>ctx.cleanRecord({...book,marks:[{...mark,rs:[['bad',1,1,1]]}]}))
 ctx.initReading()
 Object.assign(ctx.$('gloss'),{offsetWidth:246,offsetHeight:128})
 ctx.displayGloss(mark,1275,793)
 assert(parseInt(elements.gloss.style.left)+246<=1280)
 assert(parseInt(elements.gloss.style.top)+128<=800)
 Object.assign(elements.gloss,{offsetLeft:1010,offsetTop:600})
 ctx.innerWidth=600;ctx.innerHeight=380
 ctx.fitGloss()
 assert.equal(elements.gloss.style.left,'350px')
 assert.equal(elements.gloss.style.top,'248px')
 assert.equal(elements.glossText.value,'社会学习')
 ctx.hideGloss()
 vm.runInContext('hitAreas=[{m:meta.marks[0],rs:meta.marks[0].rs}]',ctx)
 const click=()=>listeners.click({clientX:150,clientY:165})
 click();assert.equal(elements.gloss.hidden,false);assert.equal(elements.glossText.value,'社会学习')
 click();assert.equal(elements.gloss.hidden,true)
 click();elements.glossText.oninput({target:{value:'编辑后的译文'}})
 elements.unmark.onclick()
 assert(mark.unmarked);assert.equal(mark.translation,'编辑后的译文')
 const a={t:'A'},b={t:'B'}
 book.marks.push(a,b)
 const first=ctx.translateGloss(a),second=ctx.translateGloss(b)
 jobs.B('乙');jobs.A('甲')
 await Promise.all([first,second])
 assert.equal(a.translation,'甲');assert.equal(b.translation,'乙')
 const pending=ctx.translateGloss(a)
 ctx.deleteMark(a);jobs.A('迟到的结果')
 await pending
 assert.equal(a.translation,'甲');assert(!book.marks.includes(a))
 console.log('Reading pack, toggle, editing, unmark, async isolation and deletion passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
