(function() {
  'use strict'
  const $=id=>document.getElementById(id), show=(id,b)=>$(id).hidden=!b
  const text=(id,str)=>{if($(id).textContent!==String(str))$(id).textContent=str}
  const icon=(id,symbol)=>$(id).querySelector('use').setAttribute('href','#'+symbol)
  const names=['Pip','Mochi','Bamboo','Luna','Sunny','Bruno']
  const paint=['#ff4541','#06e4ec','#9ff12c','#b773ff','#ff9116','#428dff']
  const levels=['Rookie','Sport','Expert'], powers={boost:'Turbo',rocket:'Rocket',shield:'Shield',slick:'Oil slick'}
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
  const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')+'.'+String(Math.floor((t*100)%100)).padStart(2,'0')
  const suffix=rank=>['','st','nd','rd','th','th','th'][rank]
  const load=(key,def)=>{try{return localStorage.getItem('tails:'+key)??def}catch{return def}}
  const save=(key,v)=>{try{localStorage.setItem('tails:'+key,v)}catch{}}
  const steering=['Gentle','Balanced','Quick']
  let feel=Math.round(clamp(+load('feel',1)||0,0,2))
  let auto=load('auto','false')==='true',steady=load('steady','false')==='true'
  function updateControls(){
    text('feelValue',steering[feel])
    text('autoValue',auto?'On':'Off')
    text('steadyValue',steady?'On':'Off')
    $('auto').setAttribute('aria-pressed',auto)
    $('steady').setAttribute('aria-pressed',steady)
    text('gasHint',auto?'Auto on':'Auto gas')
  }
  function toggleGas(){
    auto=!auto
    save('auto',auto)
    updateControls()
  }
  const wallet=Lab.wallet(load,save)
  const glyphs={duck:'🦆',cart:'🛒',landlord:'🏠',wave:'🌊',cloud:'⛈️',identity:'🥸',reverse:'🔄',fan:'🌪️'}
  Object.assign(powers,ChaosItems.names)
  const audio=new KartAudio()
  let island,costumes
  const held=new Set(), map=$('map').getContext('2d')
  // A quick tap can start and end between two frames on a busy course.
  // Keep only presses that haven't been sampled by the simulation yet.
  const unsampled=new Map(), taps=new Map()
  function clearInput(){held.clear();unsampled.clear();taps.clear()}
  function pressed(key){return held.has(key)||taps.has(key)}
  let id=+load('racer',0),level=+load('level',0),muted=load('muted','no')==='yes'
  let state='loading',previous, race,stamp,simTime=0,count,choiceTime=-2, clock=0, lag=0
  let notice=0,finishDelay=0,shake=0,trafficLift=0,fov=60, controlsFrom,menuYaw=0
  let renderer,camera,scene,karts,fx,circuit,scenery,objects,width,height,sun
  let art,shop,hemisphere,launch=false,phase=0
  let quality=1.6,average=16,frames=0
  function setSound(){
    audio.setVolume(muted?0:.67,.56);icon('sound',muted?'muted':'volume')
    $('sound').setAttribute('aria-label',muted?'Unmute':'Mute')
  }
  function resize() {
    width=innerWidth;height=innerHeight
    renderer.setPixelRatio(Math.min(devicePixelRatio,quality,Math.sqrt(2700000/(width*height))))
    renderer.setSize(width,height,false)
    camera.aspect=width/height;camera.updateProjectionMatrix()
  }
  function init(){
    const T=THREE
    renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,alpha:false,powerPreference:'high-performance'})
    camera=new T.PerspectiveCamera(50,1,.12,800)
    scene=new T.Scene()
    hemisphere=new T.HemisphereLight(0xfffeff,0xffdfd4,1.83);scene.add(hemisphere)
    sun=new T.DirectionalLight(0xfff4dd,2.05);sun.position.set(-54,78,-50);scene.add(sun)
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    sun.castShadow=true
    scene.add(sun.target)
    sun.shadow.mapSize.set(1024,1024)
    Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,near:45,far:180})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias=.04;sun.shadow.bias=-.00031
    resize();window.addEventListener('resize',resize)
    drawLogo()
    circuit=buildCircuit(scene);scenery=buildScenery(scene,track)
    art=new GameArt(renderer)
    shop=new KartStudio({renderer,art,audio,names,load,save,wallet,leave:leaveShop,world:trackPreview})
    karts=names.map((_,i)=>buildRacer(i))
    scene.traverse(m=>{
      if(!m.isMesh||m.receiveShadow)return
      if(m.material.isMeshLambertMaterial||m.material.isMeshPhongMaterial)m.castShadow=true
    })
    objects=collectibles(scene);fx=particles(scene)
    island=new ChaosIsland(scene);costumes=new ChaosKarts(scene)
    $('chat').innerHTML='<span hidden></span>'.repeat(6)
    $('boostBar').innerHTML='<i></i>'.repeat(15)
    $('dots').innerHTML='<i></i>'.repeat(6)
    setSound();bind();home();show('splash',false)
    const route=()=>{
      if(state==='menu'&&['#studio','#environment','#lab'].includes(location.hash))openShop()
    }
    route();addEventListener('hashchange',route)
    requestAnimationFrame(loop)
  }
  function buildRacer(i){
    const settings=i===id?shop.get(i):{finish:shop.look.finish}
    const kart=makeKart(i,settings)
    kart.traverse(m=>{if(m.isMesh&&!m.material.transparent)m.castShadow=true})
    scene.add(kart)
    return kart
  }
  function clearExtras(){
    costumes.reset();island.reset()
    for(const b of $('chat').children)b.hidden=true
    show('drama',false)
  }
  function openShop(tab){
    clearExtras();race=null
    audio.sfx('select');clearInput();state='studio';sync();shop.open(id,tab|| (location.hash==='#lab'?6:location.hash==='#environment'))
  }
  function leaveShop(next,racing){
    id=next
    for(let i=0;i<6;i++){retireKart(karts[i]);karts[i]=buildRacer(i)}
    if(['#studio','#environment','#lab'].includes(location.hash)){try{history.replaceState(null,'',location.href.split('#')[0])}catch{}}
    if(racing)start()
    else home()
  }
  const colors=palette=>palette.map(hex=>new THREE.Color(hex))
  const sunTints=[colors([0xffeed2,0xffa457,0xff94bd]),colors([0xfff6e2,0xffb856,0xff84a6]),colors([0xff97c6,0xff6b91,0xce7bff])]
  const ambientTints=[colors([0xfffaff,0xffe1e4,0xc5acff]),colors([0xfffeff,0xffebf2,0xbba8ff]),colors([0x99e8ff,0xc2c3ff,0xa69bff])]
  const fogTints=[colors([0xc7eff1,0xffc784,0xde97bf]),colors([0xa4f0ff,0xffbb74,0xf682c1]),colors([0xd996f8,0xea61ad,0x593cab])]
  const groundTints=[colors([0xffdfcf,0xffcb9e,0xffabc8]),colors([0xffe3d7,0xffcef0,0xfcbae9]),colors([0xe592e5,0xff8be4,0xda7cff])]
  function lightWorld(cam,timeOfDay,focus,look=shop.look){
    const late=Math.max(0,timeOfDay-1),theme=look.lighting
    const tint=(target,palette)=>{
      const table=palette[theme]
      target.copy(table[0]).lerp(table[1],Math.min(1,timeOfDay)).lerp(table[2],late)
    }
    tint(sun.color,sunTints);tint(hemisphere.color,ambientTints);tint(scene.fog.color,fogTints);tint(hemisphere.groundColor,groundTints)
    sun.intensity=[1.98,2.21,1.76][theme]+timeOfDay*.14-late*.83
    hemisphere.intensity=[1.75,1.89,1.86][theme]-late*.2
    scene.fog.near=[48,70,40][theme];scene.fog.far=[298,365,255][theme]
    circuit.sky.position.copy(cam.position)
    circuit.daylight(clock,timeOfDay,look)
    scenery(clock,theme===2?.66+late*.34:late,{...look,phase:timeOfDay})
    sun.target.position.set(focus.x,focus.y,focus.z)
    sun.position.set(focus.x-54,focus.y+78-18*timeOfDay,focus.z-50)
  }
  function trackPreview(model,cam,yaw,camY,camZ,mood,build,w,h,spot,thumbnail=false,view=null){
    karts.forEach(m=>m.visible=false)
    if(model&&model.parent!==scene)scene.add(model)
    cam.far=800
    let p
    if(view||thumbnail){
      // Use an orbiting race camera so the scenery can be inspected from both sides.
      const [start,lane,angle]=Bay.stops[spot]
      const onTour=view?.travel!=null
      const s=onTour?view.travel:start
      const x=onTour?Math.sin(s*.064)*.81:lane
      p=track.at(s,x)
      let air=0
      if(onTour)for(const [launch] of Race.jumps){
        const u=track.delta(s-launch+3.3)/21
        if(u>0&&u<1)air=11.6*u*(1-u)
      }
      if(model){
        place(model,s,x,air)
        model.children[0].position.y=-air
      }
      const a=p.angle+(onTour?-track.bend(s,10)*3.5:angle)+(view?.angle||0)
      const lagoon=spot===6&&!onTour
      const height=view?.tilt??.115, r=(thumbnail?14:10.7)/(view?.zoom||1)
      const dx=Math.sin(a),dz=Math.cos(a)
      const dist=Math.min(r*Math.cos(height),7.7/Math.max(.1,Math.abs(Math.sin(a-p.angle))))
      cam.fov=thumbnail?55:lagoon?67:58
      cam.position.set(p.x+dx*dist,p.y+(lagoon?10.5:1.9)+r*Math.sin(height)+air*.49,p.z+dz*dist)
      const reach=lagoon?11:5.5
      cam.lookAt(p.x-reach*dx,p.y+(lagoon?-1.6:1.96)+air*.31,p.z-reach*dz)
    }else{
      const [s,x,offset]=[[34,-2.5,Math.PI+.23],[418,2,Math.PI+.31],[508,-1,Math.PI+.63],[702,1.2,Math.PI],[862,-2,Math.PI+.28],[67,-1.04,.105],[743,-3,Math.PI+1.5],[488,.1,Math.PI-.98]][spot]
      p=track.at(s,x)
      const orbit=offset-p.angle
      place(model,s,x,0,yaw-offset)
      cam.position.set(p.x-camZ*Math.sin(orbit),p.y+1.95+(camY-2.86)*.8,p.z+camZ*Math.cos(orbit))
      cam.lookAt(p.x,p.y+.94,p.z)
    }
    cam.updateProjectionMatrix()
    objects(null,clock,true);fx.update(null,0);lightWorld(cam,mood,p,build)
    art.render(scene,cam,build.style,build.amount,mood/2,w,h,thumbnail)
  }
  function menuUpdate(){
    text('bank',wallet.balance+(shop.look.skill?' · '+Lab.skills[shop.look.skill][0]:''))
    text('name',names[id]);text('level',levels[level])
    $('level').setAttribute('aria-label',levels[level]+' difficulty')
    Array.from($('dots').children).forEach((d,i)=>d.classList.toggle('on',i===id))
  }
  function select(direction){
    const old=id
    id=(id+direction+6)%6;choiceTime=clock;menuYaw=direction
    for(const i of [old,id]){retireKart(karts[i]);karts[i]=buildRacer(i)}
    menuUpdate();audio.sfx('select');save('racer',id)
  }
  function difficulty(direction) {
    level=(level+direction+3)%3;menuUpdate();audio.sfx('select');save('level',level)
  }
  function sync(){
    show('studio',state==='studio');show('home',state==='menu');show('tools',state==='menu'||state==='paused')
    show('hud',['race','countdown','finish'].includes(state))
    show('shade',['paused','results','how'].includes(state))
    show('how',state==='how');show('break',state==='paused');show('results',state==='results')
    if(document.activeElement instanceof HTMLElement) document.activeElement.blur()
    $('speedLines').classList.remove('fast')
    menuUpdate()
  }
  function home(){
    clearExtras()
    race=null;state='menu';audio.mode('menu');clearInput()
    count=0;choiceTime=-2;shake=0;sync()
  }
  function announce(label,duration=1.05,size=4.5){
    text('notice',label);notice=duration
    $('notice').style.fontSize=size+'em'
    $('notice').classList.remove('pop')
    void $('notice').offsetWidth
    $('notice').classList.add('pop')
  }
  function start(){
    clearInput();state='countdown';audio.mode('countdown');audio.sfx('start')
    clearExtras()
    race=new Race(id,level,onEvent,shop.look.chaos,wallet.owns(shop.look.skill)?shop.look.skill:null)
    count=3.48;launch=false;lag=0;shake=0;trafficLift=0;fov=58
    karts.forEach(m=>{m.visible=true;m.scale.setScalar(1)})
    text('notice','');notice=0
    sync();updateHud()
  }
  function pause(){
    if(state!=='race'&&state!=='countdown')return
    previous=state;state='paused';clearInput();audio.mode('paused');audio.sfx('pause');sync()
  }
  function resume(){
    state=previous;audio.mode(state);audio.sfx('resume');sync()
  }
  function how(){
    controlsFrom=state;state='how';audio.sfx('select');sync()
  }
  function closeHow(){state=controlsFrom;audio.sfx('select');sync()}
  function toggleSound(){muted=!muted;save('muted',muted?'yes':'no');setSound();audio.sfx('select')}
  function fullscreen(){
    const root=document.documentElement
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
    else if(document.webkitFullscreenElement)document.webkitExitFullscreen()
    else if(root.requestFullscreen)root.requestFullscreen().catch(()=>{})
    else if(root.webkitRequestFullscreen)root.webkitRequestFullscreen()
  }
  function bind(){
    updateControls()
    const handlers={
      auto:toggleGas,
      steady:()=>{steady=!steady;save('steady',steady);updateControls()},
      feel:()=>{feel=(feel+1)%3;save('feel',feel);updateControls()},
      openLab:()=>openShop(6),earnings:()=>openShop(7),start,openStudio:openShop,prev:()=>select(-1),next:()=>select(1),level:()=>difficulty(1),easier:()=>difficulty(-1),harder:()=>difficulty(1),
      sound:toggleSound,full:fullscreen,controls:how,close:closeHow,gotIt:closeHow,pause,resume,restart:start,pauseHow:how,quit:home,exit:home,again:start}
    for(const [key,fn] of Object.entries(handlers))$(key).onclick=e=>{
      if(e.detail)e.currentTarget.blur()
      audio.unlock();fn()
    }
    document.addEventListener('fullscreenchange',()=>icon('full',document.fullscreenElement?'shrink':'expand'))
    addEventListener('blur',()=>{clearInput();pause()})
    document.addEventListener('visibilitychange',()=>{stamp=undefined;if(document.hidden)pause()})
    addEventListener('keyup',e=>{
      held.delete(e.code)
      if(unsampled.has(e.code)){
        taps.set(e.code,clamp((e.timeStamp-unsampled.get(e.code))/1000,1/120,.10))
        unsampled.delete(e.code)
      }
    })
    addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey)return
      if(state==='studio'&&e.code!=='KeyF'&&e.code!=='KeyM'){shop.key(e);return}
      const key=e.code, isEnter=key==='Enter'||key==='NumpadEnter'
      if(!['race','countdown'].includes(state)&&(key==='Space'||isEnter)&&document.activeElement?.tagName==='BUTTON')return
      if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','ShiftLeft','ShiftRight','Escape','KeyA','KeyD','KeyG','KeyW','KeyS','KeyV','KeyM','KeyF','KeyL','KeyH','KeyX','KeyC','KeyP','KeyQ','KeyR','KeyT','KeyZ','KeyE','Enter','NumpadEnter'].includes(key))return
      e.preventDefault()
      // A movement key may still be held as play resumes. Repeats restore
      // its held state without firing a second item, trait or menu action.
      if(e.repeat){
        if(state==='race'||state==='countdown')held.add(key)
        return
      }
      if(state==='race'&&!held.has(key)){
        unsampled.set(key,e.timeStamp)
        taps.delete(key)
      }
      held.add(key)
      audio.unlock()
      if(key==='KeyM'){toggleSound();return}
      if(key==='KeyF'){fullscreen();return}
      if(state==='menu'){
        if(key==='KeyG')openShop()
        if(key==='KeyL')openShop(6)
        if(key==='ArrowLeft'||key==='KeyA')select(-1)
        if(key==='ArrowRight'||key==='KeyD')select(1)
        if(key==='ArrowUp'||key==='KeyW')difficulty(1)
        if(key==='ArrowDown'||key==='KeyS')difficulty(-1)
        if(isEnter||key==='Space')start()
        if(key==='KeyC')how()
      } else if(state==='how'){
        if(key==='Escape'||isEnter||key==='KeyC'||key==='Space')closeHow()
      } else if(state==='race'||state==='countdown'){
        if(state==='countdown'&&(key==='KeyW'||key==='ArrowUp'))launch=count>1&&count<=2
        if(key==='Escape'||key==='KeyP')pause()
        if(key==='KeyT'){
          toggleGas()
          if(state==='race')announce(auto?'Auto gas on':'Auto gas off',.72,2.7)
        }
        if((key==='KeyH'||key==='KeyC')&&state==='race')race.horn(pressed('KeyS')||pressed('ArrowDown'))
        if(key==='KeyX'&&state==='race')race.activate()
        if((key==='Space'||key==='KeyE')&&state==='race')race.requestItem()
      } else if(state==='paused'){
        if(isEnter||key==='Escape'||key==='KeyP')resume()
        if(key==='KeyR')start()
        if(key==='KeyQ')home()
        if(key==='KeyC')how()
      } else if(state==='results'){
        if(isEnter||key==='Space')start()
        if(key==='Escape')home()
      }
    })
  }
  function onEvent(event,k,source,closing=0){
    if(event==='horn'||event==='quack'||event==='thunder'){
      if(k.player||Math.abs(track.delta(k.s-race.me.s))<38)audio.sfx(event==='horn'?['horn','quack','scream','foghorn'][race.chaos.horn]:event)
      return
    }
    if(event==='skill'){fx.burst(k,false);announce(Lab.skills[race.skill][0]+'!',.72,2.8)}
    if(event==='chaos'&&k.player)announce(ChaosItems.names[source]||'Chaos!',.68,2.2)
    if(['hit','block','pickup','coin'].includes(event))fx.burst(k,event==='coin'||event==='hit')
    if(!k.player) {
      if(event==='hit'&&source?.player)announce(names[k.id]+' hit!',.75,2.3)
      return
    }
    if(event==='finish'){
      wallet.payout(race);race.cinema=0;state='finish';fx.confetti(k);audio.mode('finish');audio.sfx(k.rank===1?'win':'finish');finishDelay=1.8
      announce('Finish!',2,6);return
    }
    if(event==='finalLap'||event==='lap')announce(event==='lap'?'Lap 2':'Final lap!',1.3,4.2)
    if(['draft','trick','shortcut','rainbow'].includes(event)){
      const labels={draft:'Slipstream!',trick:'Trick!',shortcut:'Fast line!',rainbow:'Rainbow!'}
      announce(labels[event],.69,2.3)
      audio.sfx(event==='trick'||event==='rainbow'?'driftReady':'boost')
    }
    if(event==='bump'||event==='hit'){shake=event==='hit'?.36:.16}
    if(event==='block')announce('Blocked!',.75,2.4)
    if(event==='tap') {
      shake=Math.max(shake,clamp(closing*.009,.045,.16))
      if(closing>2.4)fx.contact(k,source)
    }
    if(event==='bump')audio.sfx('hit')
    else if(event==='drop')audio.sfx('shoot')
    else if(event==='block')audio.sfx('shield')
    else audio.sfx(event)
  }
  function results(){
    state='results';clearInput();sync()
    const p=race.me
    text('earnings','★ +'+race.paid+' earned · '+wallet.balance+' banked   →   Trait shop')
    const awards=race.chaos.awards?Lab.awards(race):null
    const badge=k=>awards?'<small title="'+awards.get(k)[1]+'">'+awards.get(k)[0]+'</small>':''
    const custom=race.skill||Object.keys(Lab.clean).some(k=>race.chaos[k]!==Lab.clean[k])
    const key=(custom?'best-lab-':'best-')+level,record=+load(key,0)
    const best=!record||p.time<record
    if(best)save(key,p.time)
    text('resultTitle',p.rank===1?'Victory!':p.rank+suffix(p.rank)+' place')
    text('record',levels[level]+(custom?' · Lab':'')+'  •  '+(best?'New best!  ':'Best  ')+fmt(best?p.time:record))
    $('table').innerHTML=race.order.map(k=>'<div class="'+(k.player?'me':'')+'"><span>'+k.rank+'</span><i style="background:'+paint[k.id]+'"></i>'+names[k.id]+(k.player?' (you)':'')+badge(k)+'<b>'+(k.time?fmt(k.time):'−'+k.remaining+' m')+'</b></div>').join('')
    $('lapTimes').innerHTML=p.laps.map((t,i)=>'<div>Lap '+(i+1)+'<b>'+fmt(t)+'</b></div>').join('')
  }
  const course=new Path2D()
  for(let s=0;s<Race.L;s+=1.6){
    const p=track.at(s);course.lineTo(41+1.35*p.x,226+1.35*p.z)
  }
  course.closePath()
  function drawMap(){
    map.clearRect(0,0,460,460)
    map.lineJoin='round'
    map.strokeStyle='#102654ce';map.lineWidth=29;map.stroke(course)
    map.strokeStyle='#fcfffff0';map.lineWidth=16;map.stroke(course)
    for(let i=0;i<6;i++)for(let j=0;j<2;j++) {
      map.fillStyle=(i+j)%2?'#142955':'#fff'
      map.fillRect(20+i*7,219+j*7,7,7)
    }
    for(const k of race.karts){
      const p=track.at(k.s),x=41+1.35*p.x,y=226+1.35*p.z
      map.beginPath();map.arc(x,y,k.player?21:14,0,Math.PI*2)
      map.fillStyle=paint[race.identity>0?0:k.id];map.fill()
      map.lineWidth=k.player?7:5;map.strokeStyle=k.player?'#ffffff':'#122854';map.stroke()
      if(k.player){map.beginPath();map.arc(x,y,8,0,Math.PI*2);map.fillStyle='#fff';map.fill()}
    }
  }
  function updateHud(){
    const p=race.me
    text('position',p.rank);text('ordinal',suffix(p.rank));text('coins',String(p.coins).padStart(2,'0'))
    text('haul',p.collected?'+'+p.collected+' this race':'')
    text('km',Math.round(Math.abs(p.speed)*3.6))
    text('lap',Math.min(p.laps.length+1,3)+'/3');text('time',fmt(p.time??race.clock))
    show('hint',state==='countdown'||(state==='race'&&race.clock<3.4&&p.s<0&&p.speed>=0))
    const incoming=race.shots.some(o=>o.target===p&&track.delta(p.s-o.s)>0&&track.delta(p.s-o.s)<52)
    const crab=race.crossing,gap=crab&&track.delta(crab.s-p.s)
    const warning=gap>0&&gap<76&&!crab.hits.has(p)
    show('alert',state==='race'&&(incoming||warning||p.speed< -3))
    text('alert',incoming?'Rocket incoming!':p.speed< -3?'Reverse':warning?(crab.dir>0?'Crab crossing  →':'←  Crab crossing'):'')
    show('power',!!p.item||p.shield>0)
    if(p.item||p.shield>0) {
      const item=p.roll>0?Race.items[Math.floor(clock*13)%4]:(p.item||'shield')
      $('power').querySelector('svg').style.display=glyphs[item]?'none':''
      text('powerGlyph',glyphs[item]||'')
      if(!glyphs[item])icon('power',item)
      text('powerName',(p.queued?'Queued · ':'')+powers[item]+(p.item?'':' '+Math.ceil(p.shield)+'s'))
      $('power').querySelector('kbd').hidden=!p.item||p.roll>0
    }
    $('speedLines').classList.toggle('fast',p.boost>0)
    show('draft',p.draft>.025&&!p.drift&&!incoming&&p.speed>10)
    $('draft').style.setProperty('--progress',Math.round(p.draft*100)+'%')
    const value=p.drift?p.charge/2:Math.abs(p.speed)/43
    const color=p.drift?(p.charge>1.35?'#ff9c04':p.charge>.52?'#38ceff':'#fff'):p.boost?'#ff8c09':'#ffe430'
    Array.from($('boostBar').children).forEach((el,i)=>el.style.backgroundColor=p.charge>2?'hsl('+(i*24+clock*135)%360+' 100% 63%)':i<value*15?color:'')
    const equipped=race.skill
    const ready=race.used!==p.laps.length
    text('ability',(auto?'[T] Auto gas   ':'')+(equipped?(ready?'[X] ':'✓ ')+Lab.skills[equipped][0]+(ready?'':p.laps.length>=2?' · used':' · next lap')+'   ':'')+(race.chaos.honk?'[H] Honk boost':''))
    text('effects',Object.keys(glyphs).filter(k=>(k==='identity'?race:p)[k]>0).map(k=>glyphs[k]+' '+(k==='reverse'?'REVERSED ':'')+Math.ceil((k==='identity'?race:p)[k])+'s').join('  ')+(race.doubleUntil>race.clock?'  🪙 ×2':''))
    show('drama',!steady&&race.cinema>0)
    camera.updateMatrixWorld()
    let spoken=0
    const bubbles=$('chat').children
    for(const el of bubbles)el.hidden=true
    if(state==='race'&&race.chaos.bubbles)for(const k of [p,...race.karts.slice(0,-1)]){
      if(k.speakUntil<race.clock||spoken>=2)continue
      const delta=track.delta(k.s-p.s)*(race.rear?-1:1)
      if(!k.player&&(delta<0||delta>36))continue
      const pos=karts[k.id].position.clone()
      pos.y+=3+(race.chaos.head*.35);pos.project(camera)
      if(Math.abs(pos.x)>.99||pos.z>1||pos.z<0)continue
      const el=bubbles[spoken++]
      el.hidden=false;el.className=k.player?'mine':''
      el.style.left=clamp((1+pos.x)*50,18,82)+'%'
      el.style.top=(k.player?70:spoken===2?20:28)+'%'
      el.textContent=(race.identity?'Pip':names[k.id])+' • '+k.speech
    }
    drawMap()
  }
  function menuScene(){
    const tall=height>width, aspect=width/height
    const entry=clamp(1-(clock-choiceTime)/.33,0,1)
    karts.forEach((m,i)=>m.visible=i===id)
    const obj=karts[id],s=67
    const angle=.105+Math.sin(clock*.24)*.015
    place(obj,s,-1.04,0,-.54+Math.sin(clock*.42)*.085+menuYaw*entry*entry*1.45)
    obj.children[0].position.y=0
    obj.userData.drive(clock,0,.43,0,false,false)
    const {x,y,z}=obj.position
    camera.fov=tall?64:Math.max(39,57/aspect)
    const orbit=angle-track.at(s).angle
    camera.position.set(x+6.04*Math.sin(orbit),y+1.82+Math.sin(clock*.55)*.068,z-6.04*Math.cos(orbit))
    camera.lookAt(x,y+1.18,z)
    camera.setViewOffset(width,height,tall?0:-width*.235,tall?-height*.188:height*.063,width,height)
    camera.updateProjectionMatrix()
    objects(null,clock);fx.update(null,0)
  }
  const axis=new THREE.Vector3(0,0,1)
  function raceScene(dt){
    const p=race.me
    const back=held.has('KeyV')&&state==='race', dir=back?-1:1
    // Lift gently when following bumper-to-bumper, further when a rival
    // comes between the camera and the player. Never hide the other kart.
    let blocked=0
    for(const k of race.karts) {
      const m=karts[k.id]
      const separation=track.delta(k.s-p.s)*dir
      m.visible=true
      const gap=Math.abs(separation)
      if(!k.player&&gap<8){
        const alignment=clamp((2.5-Math.abs(k.x-p.x))/1.45,0,1)
        const lift=separation<0?1:.55
        blocked=Math.max(blocked,lift*alignment*clamp(gap/2.5,0,1)*clamp((8-gap)/4,0,1))
      }
      const spin=k.spin>0?Math.PI*2*(k.spin/.76):0
      const ramp=Race.jumps.find(([s,x])=>Math.abs(k.x-x)<3.35&&Math.abs(track.delta(k.s-s))<2.65)
      place(m,k.s,k.x,k.height,-k.yaw+spin)
      if(ramp&&k.air>.56)m.rotation.x+=.18
      if(ramp&&k.air<=0){
        m.position.y+=Math.max(0,(track.delta(k.s-ramp[0])+3.2)*.18)
        m.rotation.x+=.18
      }
      // Keep the contact patch on the ground through a jump.
      m.children[0].position.y=-k.height
      if(k.air>0)m.rotation.x+=Math.cos(k.air/(k.flight||.87)*Math.PI)*-.21
      const trick=k.trick?Math.sin(k.air/(k.flight||.87)*Math.PI):0
      if(trick)m.rotation.z+=trick*.36
      m.userData.drive(simTime,k.speed,k.steer,k.drift,k.boost>0,k.player&&(held.has('ArrowDown')||held.has('KeyS')),trick,k.time||k.celebrate>0?1:0,k.player&&back)
    }
    costumes.update(race,karts,simTime,dt)
    if(camera.view?.enabled)camera.clearViewOffset()
    const speed=Math.abs(p.speed)/35
    const zoom=state==='countdown'?clamp(count-2.2,0,1)*1.7:0
    const targetFov=steady?62:56+speed*5+(p.boost>0?4:0)
    fov+=(targetFov-fov)*(1-Math.exp(-dt*5))
    camera.fov=fov+Math.max(0,1.22-width/height)*28
    trafficLift+=(blocked-trafficLift)*(1-Math.exp(-dt*(blocked>trafficLift?9:4)))
    const distance=7.05+zoom+.29*speed-1.28*trafficLift
    const base=track.at(p.s,p.x),lead=track.at(p.s+dir*7.8,p.x*.83)
    const angle=base.angle-(steady?0:p.yaw*.16)+ (steady?0:.15*Math.sin(Math.PI*race.cinema/.54))
    const heightOffset=3.68+race.chaos.head*.5+(race.chaos.cargo?.54:0)+zoom*.43+p.height*.71+1.43*trafficLift
    camera.position.set(base.x+dir*distance*Math.sin(angle),base.y+heightOffset-Math.sin(base.pitch)*distance*dir,base.z+dir*distance*Math.cos(angle))
    const amt=steady?0:shake*.32
    camera.position.y+=amt*Math.sin(clock*129)
    camera.lookAt(lead.x,lead.y+.54+p.height*.38-.58*trafficLift,lead.z)
    if(!steady)camera.rotateOnAxis(axis,-p.steer*.014-p.drift*.023+Math.cos(clock*111)*shake*.03)
    camera.updateProjectionMatrix()
    race.rear=back;objects(race,simTime);fx.update(race,dt)
    for(let i=0;i<3;i++){
      const color=state==='countdown'?(i<4-Math.ceil(count)?0xff1f17:0x481936):0x47ff45
      circuit.lights[i].material.color.setHex(color)
    }
  }
  function loop(ms){
    const real=(ms-(stamp??ms))*.001
    let dt=clamp(real,0,.14)
    if(state==='race'&&race.cinema>0){
      race.cinema=Math.max(0,race.cinema-dt)
      if(!steady)dt*=.58
    }
    stamp=ms;clock+=dt
    if(state==='studio'){shop.render(clock,dt);requestAnimationFrame(loop);return}
    if(state==='menu'||(state==='how'&&controlsFrom==='menu'))menuScene()
    else if(['countdown','race','finish'].includes(state)){
      simTime+=dt
      notice-=dt;shake=Math.max(0,shake-dt)
      if(notice<=0)text('notice','')
      if(state==='countdown'){
        const last=Math.ceil(count);count-=dt
        if(count<=0) {
          state='race';audio.mode('race');audio.sfx('go')
          if(launch&&(held.has('KeyW')||held.has('ArrowUp'))){
            race.me.boost=1.1;audio.sfx('boost');announce('Perfect!',.88,4.4)
          }else announce('Go!',.88,6.1)
        } else if(Math.ceil(count)!==last) {
          audio.sfx('tick');announce(Math.ceil(count),.94,7.2)
        }
      } else if(state==='race') {
        lag+=dt
        while(lag>=1/120){
          const keys={
            sensitivity:[.82,1,1.16][feel],
            up:auto||pressed('KeyW')||pressed('ArrowUp'),
            down:pressed('KeyS')||pressed('ArrowDown'),
            left:pressed('KeyA')||pressed('ArrowLeft'),
            right:pressed('KeyD')||pressed('ArrowRight'),
            drift:pressed('ShiftLeft')||pressed('ShiftRight')||pressed('KeyZ')
          }
          if(!keys.down&&race.chaos.honk&&(held.has('KeyH')||held.has('KeyC')))race.horn()
          race.step(1/120,keys)
          unsampled.clear()
          for(const [key,time] of taps){
            if(time<=1/120)taps.delete(key)
            else taps.set(key,time-1/120)
          }
          lag-=1/120
        }
        audio.update(race.me.speed,Math.min(1,race.me.charge/1.35),race.me.boost>0)
      } else {
        finishDelay-=dt
        race.coast(dt)
        if(finishDelay<=0)results()
      }
      raceScene(dt);updateHud()
    }
    if(shop.look.mood)phase=shop.look.mood-1
    else if(!race)phase=0
    else {
      // Each lap has its own light. Begin the crossfade on the home straight.
      const fraction=race.me.s/Race.L
      const progress=clamp((fraction+.09)/1,0,2)
      const blend=clamp((progress%1-.82)/.18,0,1)
      phase=Math.floor(progress)+blend*blend*(3-2*blend)
    }
    lightWorld(camera,phase,track.at(race?race.me.s+11:53))
    if(race)island.update(race,state==='race'?dt:0,simTime)
    art.render(scene,camera,shop.look.style,shop.look.amount,phase/2)
    if(real>0&&real<.2){
      average=average*.965+real*35
      if(++frames>100&&average>27&&quality>.8){
        if(quality<=1){renderer.shadowMap.enabled=false;art.economy()}
        quality=Math.max(.8,Math.min(quality,renderer.getPixelRatio())*.8);resize();frames=0
      }
    }
    requestAnimationFrame(loop)
  }
  Promise.all([document.fonts.load('italic 900 64px Rubik'),document.fonts.load('700 32px Rubik'),document.fonts.load('200px Lilita')]).then(init).catch(e=>{
    console.error(e);$('splash').querySelector('span').textContent='Could not load the game. Try Chrome or Safari with WebGL enabled.'
  })
})()
