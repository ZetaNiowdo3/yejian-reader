// Keep one live panel so moving it preserves text, scroll and in-flight translations.
;(() => {
  const pane = document.getElementById('panel')
  const bar = pane.querySelector('.tabs')
  const pin = document.getElementById('pin')
  const hint = document.getElementById('dockHint')
  const ball = document.getElementById('panelBall')
  const grip = document.getElementById('sizeGrip')
  let sizing = null, scale = 100
  let drag = null, blockClick = false
  const floating = () => pane.classList.contains('floating')
  function place(x, y) {
    const limit = (n, max) => Math.max(0, Math.min(n, max))
    pane.style.left = limit(x, innerWidth - pane.offsetWidth) + 'px'
    pane.style.top = limit(y, innerHeight - pane.offsetHeight) + 'px'
  }
  function mode(float) {
    pane.classList.toggle('floating', float)
    pin.title = float ? '停靠到右侧' : '切换为浮窗'
    pin.setAttribute('aria-label', pin.title)
    pin.setAttribute('aria-pressed', String(float))
    if (!float) {
      pane.style.removeProperty('left')
      pane.style.removeProperty('top')
    }
  }
  function toggle() {
    mode(!floating())
    if (floating()) place(innerWidth - pane.offsetWidth - 48, 100)
  }
  pin.onclick = toggle
  bar.ondblclick = e => { if (!e.target.closest('button')) toggle() }
  bar.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !e.isPrimary || drag || sizing || e.target.closest('#pin,#close')) return
    blockClick = false
    const r = pane.getBoundingClientRect()
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, left:r.left, top:r.top,
      wasFloating:floating(), moving:false, snap:false}
    // Capture on the tab itself so ordinary clicks still switch tabs.
    ;(e.target.closest('button') || bar).setPointerCapture(e.pointerId)
  })
  bar.addEventListener('pointermove', e => {
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y
    if (!drag.moving) {
      if (Math.hypot(dx,dy) < 5) return
      drag.moving = true
      mode(true)
      pane.classList.add('moving')
      drag.left = Math.min(drag.left, innerWidth - pane.offsetWidth)
    }
    const x = drag.left + dx
    place(x, drag.top + dy)
    const gap = innerWidth - pane.offsetWidth - x
    if (gap > 26) drag.away = true
    drag.snap = e.clientX >= innerWidth - 12 ||
      (gap <= 16 && (drag.away || dx > 5))
    hint.hidden = !drag.snap
  })
  function finish(e) {
    if (!drag || e.pointerId !== drag.id) return
    const d = drag
    drag = null
    hint.hidden = true
    pane.classList.remove('moving')
    if (!d.moving) return
    blockClick = true
    setTimeout(() => {blockClick = false}, 0)
    if (e.type === 'pointercancel') {
      mode(d.wasFloating)
      if (d.wasFloating) place(d.left,d.top)
    } else if (d.snap) {
      // Restore the position before the drag, not the position at the edge.
      place(d.wasFloating ? d.left : innerWidth - pane.offsetWidth - 48, d.top)
      moveBall(innerWidth-60,e.clientY-25)
      pane.hidden = true
      ball.hidden = false
    }
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture'])
    bar.addEventListener(type,finish)
  bar.addEventListener('click', e => {
    if (blockClick && e.detail) {e.preventDefault();e.stopImmediatePropagation()}
  },true)
  let ballDrag=null, suppressClick=false
  function moveBall(x,y) {
    ball.style.right='auto'
    ball.style.left=Math.max(0,Math.min(innerWidth-50,x))+'px'
    ball.style.top=Math.max(0,Math.min(innerHeight-50,y))+'px'
  }
  ball.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0 || ballDrag)return
    suppressClick=false
    ballDrag={id:e.pointerId,x:e.clientX,y:e.clientY,left:ball.offsetLeft,top:ball.offsetTop}
    ball.setPointerCapture(e.pointerId)
  }
  ball.onpointermove=e=>{
    if(!ballDrag || e.pointerId!==ballDrag.id)return
    const dx=e.clientX-ballDrag.x,dy=e.clientY-ballDrag.y
    if(!suppressClick && Math.hypot(dx,dy)<5)return
    suppressClick=true
    moveBall(ballDrag.left+dx,ballDrag.top+dy)
  }
  ball.onpointerup=ball.onpointercancel=ball.onlostpointercapture=e=>{
    if(ballDrag?.id===e.pointerId)ballDrag=null
  }
  ball.onclick = e => {
    if(suppressClick && e?.detail!==0){suppressClick=false;return}
    ball.hidden = true
    pane.hidden = false
    clampPanel()
  }
  function changeScale(n) {
    scale = Math.max(80,Math.min(180,n))
    pane.style.setProperty('--panel-text', 14*scale/100+'px')
    pane.style.setProperty('--panel-quote', 17*scale/100+'px')
    document.getElementById('textScale').textContent = scale+'%'
    document.getElementById('smaller').disabled = scale===80
    document.getElementById('larger').disabled = scale===180
  }
  document.getElementById('smaller').onclick = () => changeScale(scale-10)
  document.getElementById('larger').onclick = () => changeScale(scale+10)
  document.getElementById('textScale').onclick = () => changeScale(100)

  // Size overrides are relative to the viewport in which the user set them.
  // On smaller screens keep shrinking until controls need their minimum space.
  function resizer(handle,box,prefix,minW,minH,fit,dock=false) {
    let preferred=null,active=null
    function apply(){
      if(!preferred)return
      const {w,h,vw,vh}=preferred
      const width=Math.max(minW,w*Math.min(1,innerWidth/vw))
      const height=Math.max(minH,h*Math.min(1,innerHeight/vh))
      box.style.setProperty('--'+prefix+'-w',Math.round(Math.min(width,innerWidth-8))+'px')
      if(!dock)box.style.setProperty('--'+prefix+'-h',Math.round(Math.min(height,innerHeight-8))+'px')
    }
    function adjust(w,h){
      const r=box.getBoundingClientRect()
      const room=dock?innerWidth*(innerWidth <= 820 ? 0.9 : 0.55):innerWidth-r.left
      preferred={w:Math.min(room,Math.max(minW,w)),h:Math.min(innerHeight-r.top,Math.max(minH,h)),vw:innerWidth,vh:innerHeight}
      apply()
      fit()
    }
    function reset(){
      preferred=null
      box.style.removeProperty('--'+prefix+'-w')
      box.style.removeProperty('--'+prefix+'-h')
      fit()
    }
    handle.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||drag||sizing)return
      sizing=active={id:e.pointerId,x:e.clientX,y:e.clientY,w:box.offsetWidth,h:box.offsetHeight,before:preferred}
      handle.setPointerCapture(e.pointerId)
    })
    handle.addEventListener('pointermove',e=>{
      if(!active||active.id!==e.pointerId)return
      adjust(active.w+(dock?-1:1)*(e.clientX-active.x),active.h+e.clientY-active.y)
    })
    for(const type of ['pointerup','lostpointercapture','pointercancel']){
      handle.addEventListener(type,e=>{
        if(!active||active.id!==e.pointerId)return
        if(type==='pointercancel'){
          preferred=active.before
          if(preferred){apply();fit()}else reset()
        }
        sizing=active=null
      })
    }
    handle.ondblclick=reset
    handle.onkeydown=e=>{
      const step={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key]
      if(e.key==='Enter')reset()
      if(!step)return
      e.preventDefault()
      adjust(box.offsetWidth+step[0]*(dock?-1:1),box.offsetHeight+step[1])
    }
    window.addEventListener('resize',()=>{apply();fit()})
  }
  resizer(grip,pane,'panel',232,190,clampPanel)
  resizer(document.getElementById('dockGrip'),pane,'dock',232,0,clampPanel,true)
  const gloss=document.getElementById('gloss')
  const label=document.getElementById('glossLabel')
  resizer(document.getElementById('glossGrip'),gloss,'gloss',198,108,fitGloss)
  let moving=null
  label.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0||sizing)return
    moving={id:e.pointerId,x:e.clientX-gloss.offsetLeft,y:e.clientY-gloss.offsetTop}
    label.setPointerCapture(e.pointerId)
  }
  label.onpointermove=e=>{
    if(moving?.id===e.pointerId)placeGloss(e.clientX-moving.x,e.clientY-moving.y)
  }
  label.onlostpointercapture=label.onpointercancel=label.onpointerup=()=>{moving=null}
  function clampPanel() {
    if (!pane.hidden) ball.hidden = true
    else if (!ball.hidden) moveBall(ball.offsetLeft,ball.offsetTop)
    if (floating() && !pane.hidden) place(pane.offsetLeft,pane.offsetTop)
  }

  new MutationObserver(clampPanel).observe(pane,{attributes:true,attributeFilter:['hidden']})
  mode(false)
})()
