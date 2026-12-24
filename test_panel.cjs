const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const events={},classes=new Set(),pin={},dockHint={}
const resizeEvents={},sizeGrip={addEventListener:(type,fn)=>resizeEvents[type]=fn,setPointerCapture(){}}
const panelBall={hidden:true,style:{}},smaller={},larger={},textScale={}
const bar={addEventListener:(type,fn)=>events[type]=fn,setPointerCapture(){}}
const pane={querySelector:()=>bar,get offsetWidth(){return parseInt(this.style['--panel-w']||366)},
 get offsetHeight(){return parseInt(this.style['--panel-h']||540)},
 get offsetLeft(){return this.getBoundingClientRect().left},
 get offsetTop(){return this.getBoundingClientRect().top},
 getBoundingClientRect:()=>({left:parseInt(pane.style.left??'940'),top:parseInt(pane.style.top??'66')}),
 style:{setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}},
 classList:{toggle:(k,on)=>on?classes.add(k):classes.delete(k),add:k=>classes.add(k),
 remove:k=>classes.delete(k),contains:k=>classes.has(k)}}
pin.setAttribute=()=>{}
const handlers=[],glossEvents={},dockEvents={}
const handle=events=>({addEventListener:(type,fn)=>events[type]=fn,setPointerCapture(){}})
const glossGrip=handle(glossEvents),dockGrip=handle(dockEvents),glossLabel={}
const gloss={style:{...pane.style},getBoundingClientRect:()=>({left:120,top:90}),
 get offsetWidth(){return parseInt(this.style['--gloss-w']||260)},
 get offsetHeight(){return parseInt(this.style['--gloss-h']||150)}}
const ctx={innerWidth:1280,innerHeight:800,window:{addEventListener:(name,fn)=>handlers.push(fn)},fitGloss(){},

 document:{getElementById:k=>({panel:pane,pin,dockHint,sizeGrip,gloss,glossGrip,dockGrip,glossLabel,panelBall,smaller,larger,textScale})[k]},MutationObserver:class{observe(){}},setTimeout}
vm.runInNewContext(fs.readFileSync('dist/panel.js','utf8'),ctx)
const send=(type,x,y)=>events[type]({type,clientX:x,clientY:y,pointerId:2,isPrimary:true,button:0,target:{closest:()=>null}})
send('pointerdown',960,85)
send('pointermove',962,86)
send('pointerup',962,86)
assert(!classes.has('floating'))
send('pointerdown',960,85)
send('pointermove',480,150)
send('pointerup',480,150)
assert(classes.has('floating'))
assert.equal(pane.style.top,'131px')
const resize=(type,x,y)=>resizeEvents[type]({type,pointerId:3,isPrimary:true,button:0,clientX:x,clientY:y})
resize('pointerdown',800,671)
resize('pointermove',870,721)
resize('pointerup',870,721)
assert.equal(pane.offsetWidth,436)
assert.equal(pane.offsetHeight,590)
assert(panelBall.hidden)
for(let i=0;i<12;i++)larger.onclick()
assert.equal(textScale.textContent,'180%')
for(let i=0;i<14;i++)smaller.onclick()
assert.equal(textScale.textContent,'80%')
textScale.onclick()
assert.equal(textScale.textContent,'100%')
send('pointerdown',480,150)
send('pointermove',-100,900)
assert.equal(pane.style.left,'0px')
assert.equal(pane.style.top,'210px')
send('pointermove',1278,160)
assert.equal(dockHint.hidden,false)
send('pointerup',1278,160)
assert.equal(dockHint.hidden,true)
assert.equal(pane.hidden,true)
assert.equal(panelBall.hidden,false)
panelBall.setPointerCapture=()=>{}
panelBall.offsetLeft=1220;panelBall.offsetTop=135
panelBall.onpointerdown({isPrimary:true,button:0,pointerId:4,clientX:1240,clientY:155})
panelBall.onpointermove({pointerId:4,clientX:100,clientY:210})
panelBall.onpointerup({pointerId:4})
panelBall.onclick({detail:1})
assert.equal(panelBall.hidden,false)
assert.equal(panelBall.style.left,'80px')
assert.equal(panelBall.style.top,'190px')
panelBall.onpointerdown({isPrimary:true,button:0,pointerId:4,clientX:100,clientY:210})
panelBall.onpointerup({pointerId:4})
panelBall.onclick({detail:1})
assert.equal(pane.hidden,false)
assert.equal(panelBall.hidden,true)
assert(classes.has('floating'))
assert.equal(pane.style.left,'434px')
assert.equal(pane.style.top,'131px')
assert.equal(pane.offsetHeight,590)
assert.equal(pane.offsetWidth,436)
sizeGrip.ondblclick()
assert.equal(pane.offsetWidth,366)
pin.onclick()
assert(!classes.has('floating'))
console.log('Panel movement, size, zoom, ball, restore and pin passed')

function dragHandle(ev,dx,dy){
 const run=(type,x,y)=>ev[type]({type,pointerId:4,isPrimary:true,button:0,clientX:x,clientY:y})
 run('pointerdown',0,0);run('pointermove',dx,dy);run('pointerup',dx,dy)
}
dragHandle(dockEvents,100,0)
assert.equal(pane.style['--dock-w'],'266px')
dockGrip.ondblclick()
assert.equal(pane.style['--dock-w'],undefined)
pin.onclick()
dragHandle(resizeEvents,-180,-400)
assert.equal(pane.offsetWidth,232)
assert.equal(pane.offsetHeight,190)
dragHandle(glossEvents,-160,-130)
assert.equal(gloss.offsetWidth,198)
assert.equal(gloss.offsetHeight,108)
dragHandle(glossEvents,160,125)
assert.equal(gloss.offsetWidth,358)
assert.equal(gloss.offsetHeight,233)
dragHandle(resizeEvents,144,220)
function viewport(w,h){ctx.innerWidth=w;ctx.innerHeight=h;handlers.forEach(fn=>fn())}
viewport(640,400)
assert.equal(gloss.offsetWidth,198)
assert.equal(gloss.offsetHeight,117)
assert.equal(pane.offsetWidth,232)
assert.equal(pane.offsetHeight,205)
assert(pane.offsetTop+pane.offsetHeight<=400)
assert(pane.offsetLeft+pane.offsetWidth<=640)
viewport(1280,800)
assert.equal(gloss.offsetWidth,358)
assert.equal(gloss.offsetHeight,233)
assert.equal(pane.offsetWidth,376)
assert.equal(pane.offsetHeight,410)
glossGrip.ondblclick()
assert.equal(gloss.style['--gloss-w'],undefined)
assert.equal(gloss.style['--gloss-h'],undefined)
console.log('Responsive manual sizing, sidebar, viewport and automatic reset passed')
