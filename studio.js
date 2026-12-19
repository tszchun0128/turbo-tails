// The shop uses real models for the turntable, catalogue thumbnails and the track.
(function(){
  'use strict'
  const T=THREE, $=id=>document.getElementById(id), pi=Math.PI
  const bodies=['Comet GT','Bubble Pop','Trail Boss','Nightfall','Quackster','Hot Rod']
  const wheelNames=['Spokes','Off-road','Whitewall','Pulse']
  const liveries=['Stripes','Bolt','Checkers','Clean']
  const locations=['Sunbeam Bay','Crystal Cove','Rainbow Falls','Skybridge','Sugar Pier','Start line','Lagoon','Café Row']
  const gears=['Goggles','Pilot','Royal']
  const media=['Vinyl','Comic ink','Gouache','Pixel art','Graphite','Risograph']
  const moods=['By lap','Day','Sunset','Dusk']
  const hues=['#ff323c','#ff8426','#ffd12a','#adf33d','#00c885','#06d9de','#3486ff','#6846f8','#ba66ff','#ff68b0','#fff9e8','#242345']
  const paints=['#ff323c','#06d9de','#adf33d','#6846f8','#ff8426','#3486ff']
  const accents=['#ffd12a','#ff68b0','#ff8426','#06d9de','#06d9de','#ffd12a']
  const presets=[[0,0,0],[2,0,2],[1,2,1],[3,1,0],[2,2,2],[0,1,1]]
  const defaults=id=>{
    const [wheels,livery,gear]=presets[id]
    return {id,body:id,paint:paints[id],accent:accents[id],wheels,livery,gear}
  }
  const clamp=(v,a,b)=>Math.min(b,Math.max(v,a))
  const paths={
    body:'<path d="M3 11l2-1 2-5h10l2 5 2 1 1 5v3h-4v-2H6v2H2v-3zM6 10h12M6 13.5h2m8 0h2"/>',
    paint:'<path d="M14 21c-7 1-12-3-12-9a10 10 0 1 1 20 0c0 4-3 4-6 4s0 4-2 5z"/><g stroke-width="3.3"><path d="M7 12h.1M9 8h.1M14 7h.1M17 11h.1"/></g>',
    driver:'<path d="M4 9C1 2 3 1 9 5q3-1 6 0c6-4 8-3 5 4q4 7-2 10-6 4-12 0-6-3-2-10Zm4 3v1m8-1v1m-5 3 1 1 1-1"/>',
    art:'<path d="m10 14 8-11q4-3 3 2l-8 11zM4 17q1-4 6-3 4 3 0 6-2 2-8 1 2-1 2-4ZM4 3v5M1.5 5.5h5M17 19h4m-2-2v4"/>',
    island:'<path d="M2 20Q12 15 22 20M11 17q3-6 0-11M11 6Q8 1 3 6l5 1q-4 1-4 5l7-6 6 6q1-4-3-6l6-1q-5-5-9 1Z"/><circle cx="20" cy="13" r="1.6"/>',
    islandLife:'<path d="M4 8q6-1 8 5 3-5 8-4M3 15q4-1 6 3 3-4 7-3"/>',
    lab:'<path d="M8 2h8m-6 0v7L3 20q-1 2 2 2h14q3 0 2-2L14 9V2M7 14q3-2 5 0t5 0M9 18h.1M14 17h.1"/>',
    garage:'<path d="m2 10 10-7 10 7M4 9v12h16V9M8 21v-9h8v9m-8-5h8"/>',
    back:'<path d="M4 12h16m-8-8-8 8 8 8"/>',
    undo:'<path d="M4 5v7h7M4 12q2-7 9-7a8 8 0 1 1-5.5 14"/>',
    reset:'<path d="M3 12A9 9 0 1 0 12 3M4 3h8v8"/>',
    random:'<path d="m17 3 4 4-4 4m0 2 4 4-4 4M3 7h2q3 0 6 5t6 5h4M3 17h2q2 0 4-2m5-6q1-2 4-2h3"/>',
    save:'<path d="M12 21 4 13C-2 5 7 0 12 7c5-7 14-2 8 6Z"/>',
    play:'<path d="m7 4 12 8-12 8z" fill="currentColor"/>',
    spin:'<path d="M7 6q5-1 10 0c8 2 6 10 0 11M9 17q-7 0-7-5m4 1 4 4-4 4"/><path d="M12 9v4"/>',
    camera:'<path d="M2 8h4l2-3h8l2 3h4v12H2z"/><circle cx="12" cy="13" r="4"/>',
    plus:'<path d="M5 12h14m-7-7v14"/>',minus:'<path d="M5 12h14"/>',
    ok:'<path d="m5 12 4 4L19 6"/>',
    trash:'<path d="M3 6h18M6 6l1 15h10l1-15M9 3h6m-5 7v7m4-7v7"/>',
    flag:'<use href="#flag"/>',brush:'<use href="#spray"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    drag:'<path d="M7 8l-4 4 4 4m10-8 4 4-4 4M3 12h18"/>',
    view:'<path d="M2 12Q12-2 22 12 12 26 2 12Z"/><circle cx="12" cy="12" r="3.4"/>'
  }
  const ico=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+paths[k]+'</svg>'
  const button=(id,icon,tip,txt='')=>'<button id="'+id+'" title="'+tip+'" aria-label="'+tip+'">'+ico(icon)+txt+'</button>'
  const tabs=[['body','Kart'],['paint','Paint'],['driver','Driver'],['art','Art'],['island','Environment'],['garage','Saved'],['lab','Chaos Lab']]
  function shopBackground(mood){
    return kartArt.texture(1400,1400,(c,w,h)=>{
      const g=c.createRadialGradient(695,645,25,700,715,1050)
      const colors=[['#f0fff2','#80efe6','#18bdda','#167ed3','#1fb2d9','#0873ba'],
        ['#fff3c2','#ffcd74','#fc7b68','#e94e76','#ff8b69','#af406f'],
        ['#fe9fca','#bd7fff','#603cc7','#211767','#613cc7','#182269']][mood]
      colors.slice(0,4).forEach((v,i)=>g.addColorStop([0,.41,.75,1][i],v))
      c.fillStyle=g;c.fillRect(0,0,w,h)
      c.save();c.translate(700,691)
      for(let i=0;i<30;i++){
        c.rotate(pi/15);c.beginPath();c.moveTo(0,0);c.lineTo(0,1400);c.lineTo(88,1400)
        c.fillStyle='#ffffff14';c.fill()
      }
      c.restore()
      c.save();c.transform(1,-.12,-.15,1,0,511)
      for(let i=-1;i<22;i++)for(let j=0;j<3;j++){
        if((i+j)%2===0){c.fillStyle='#e5fffb4d';c.fillRect(i*87,j*87,87,87)}
      }
      c.restore()
      const floor=c.createLinearGradient(0,700,0,1400)
      floor.addColorStop(0,colors[4]+'00');floor.addColorStop(.48,colors[4]);floor.addColorStop(1,colors[5])
      c.fillStyle=floor;c.fillRect(0,700,w,700)
      c.strokeStyle='#bcfcff31';c.lineWidth=3
      for(let i=-16;i<17;i++) {
        c.beginPath();c.moveTo(700+i*56,916);c.lineTo(700+i*177,1400);c.stroke()
      }
      for(let j=0;j<7;j++) {c.fillStyle='#bcfcff31';c.fillRect(0,915+32*j+9*j*j,w,3)}
      for(const [x,y,r] of [[193,323,34],[248,358,13],[1126,341,19],[1182,649,36],[1226,593,14],[113,817,22],[1297,823,17]]){
        c.fillStyle='#fcfff5c7';c.beginPath();c.moveTo(x,y-r*1.32);c.lineTo(x+r*.23,y-r*.22);c.lineTo(x+r,y)
        c.lineTo(x+r*.23,y+r*.23);c.lineTo(x,y+r*1.3);c.lineTo(x-r*.23,y+r*.22);c.lineTo(x-r,y);c.lineTo(x-r*.23,y-r*.22);c.fill()
      }
      const shadow=c.createRadialGradient(0,0,.11,0,0,1)
      shadow.addColorStop(0,'#072c76c2');shadow.addColorStop(.74,'#053a85a2');shadow.addColorStop(1,'#1f619000')
      c.translate(700,995);c.scale(657,169);c.fillStyle=shadow;c.fillRect(-1,-1,2,2)
    })
  }
  function shopScene(){
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.1,45)
    const sun=new T.DirectionalLight(0xfff3d4,2.22);sun.position.set(-3.2,6.4,-4.1)
    sun.castShadow=true;sun.shadow.mapSize.set(1024,1024)
    Object.assign(sun.shadow.camera,{left:-3,right:3,top:3,bottom:-3,near:1,far:17})
    sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00035;sun.shadow.normalBias=.009
    const fill=new T.HemisphereLight(0xfffeff,0xffebe1,1.88)
    const rim=new T.DirectionalLight(0x9dfaff,1.47);rim.position.set(1.6,3,4)
    scene.add(sun,fill,rim)
    const platform=new T.Group();scene.add(platform)
    const disc=(radius,top,thickness,color)=>{
      const disk=kartArt.mesh(platform,new T.CylinderGeometry(radius,radius,thickness,96),kartArt.enamel(color),0,top-thickness/2,0)
      disk.receiveShadow=true;return disk
    }
    disc(2.3,-.24,.092,0x0d3a72);disc(2.34,-.203,.079,0x2176c6)
    disc(2.36,-.171,.042,0xffcc27);disc(2.355,-.058,.117,0x1d3063)
    disc(2.35,-.026,.045,0xffffff);disc(2.32,-.014,.023,0x03bfdb)
    disc(2.28,-.006,.019,0xf7f3e3)
    const floor=disc(2.215,0,.02,0xffffff)
    floor.material.map=kartArt.texture(1024,1024,c=>{
      c.fillStyle='#e8f7f4';c.fillRect(0,0,1024,1024);c.translate(512,512)
      for(const [r,w,col] of [[505,11,'#17568a'],[481,17,'#68cdd1'],[448,3,'#61b8cd'],[408,3,'#a5dce0']]){
        c.beginPath();c.arc(0,0,r,0,pi*2);c.strokeStyle=col;c.lineWidth=w;c.stroke()
      }
      for(let i=0;i<72;i++){
        c.rotate(pi/36);c.fillStyle=i%6?'#fafffe':'#17568a';c.fillRect(-3,472,i%6?5:13,16)
        if(i%6===0){c.fillStyle='#76b5cd';c.beginPath();c.arc(0,430,6,0,pi*2);c.fill()}
      }
    })
    const stripe=kartArt.texture(1024,32,c=>{
      c.fillStyle='#173061';c.fillRect(0,0,1024,32)
      for(let i=0;i<32;i++){c.fillStyle=i%4===0?'#ffd52c':'#ffffff';c.fillRect(i*32,0,16,16);c.fillRect(i*32+16,16,16,16)}
    })
    stripe.wrapS=T.RepeatWrapping;stripe.repeat.x=3
    kartArt.mesh(platform,new T.CylinderGeometry(2.358,2.358,.092,96,1,true),kartArt.basic(0xffffff,{map:stripe}),0,-.112)
    const backgrounds=[shopBackground(0)]
    platform.scale.set(.925,.98,.925)
    scene.background=backgrounds[0]
    return {scene,camera,platform,fill,sun,rim,backgrounds}
  }
  function dispose(obj){
    obj.removeFromParent()
    obj.traverse(m=>{m.geometry?.dispose();if(m.material&&!m.material.vertexColors)m.material.dispose()})
  }
  function prepare(o){
    o.traverse(m=>{if(m.isMesh&&!m.material.transparent)m.castShadow=true})
    return o
  }
  const pick=(n)=>Math.floor(Math.random()*n)
  window.KartStudio=function({renderer,art,audio,names,load,save,leave,world,wallet}){
    const root=$('studio')
    const tabHTML=tabs.map(([k,name],i)=>'<button data-tab="'+i+'">'+ico(k)+name+'</button>').join('')
    root.innerHTML=`
    <div id="display">
      <div id="orbit" aria-label="Drag to rotate. Scroll to zoom"></div>
      <header>${button('shopBack','back','Back to menu (Esc)')}<strong>Kart <em>Studio</em></strong></header>
      <div id="environment"><button data-env="0">Studio</button><button data-env="1">Track</button><button id="tour" title="Tour the course (T)" hidden></button></div>
      <div id="split" tabindex="0" role="slider" aria-label="Compare artwork" aria-valuemin="10" aria-valuemax="90" hidden><i>${ico('drag')}</i><small>Original</small><small id="after"></small></div>
      <div id="cameraTools">
        ${button('snapshot','camera','Download kart photo')}
        ${button('zoomIn','plus','Zoom in')}${button('zoomOut','minus','Zoom out')}
        ${button('spin','spin','Toggle turntable')}${button('center','reset','Reset camera')}
      </div>
      <div id="shopCaption"><div id="spot" hidden><button id="prevSpot" aria-label="Previous location"><svg><use href="#left"/></svg></button><span id="location"></span><button id="nextSpot" aria-label="Next location"><svg><use href="#right"/></svg></button></div><div id="combo"></div><small>${ico('drag')} Drag to rotate <i></i> Scroll to zoom</small></div>
      <div id="message" role="status"></div>
    </div>
    <div id="bench">
      <nav id="sections">${tabHTML}</nav>
      <div id="catalog"></div>
      <footer>${button('randomize','random','Shuffle design')}${button('undo','undo','Undo last change')}${button('keep','save','Save build','Save')}${button('raceBuild','flag','Race with this kart (Enter)','Race')}</footer>
    </div>`
    let shop,model,tab=0,env=0,spot=0,angle=-.65,tilt=.246,zoom=1,auto=false,drag=null
    let touring=false,travel=null
    let history=[],timer,build,photo=false,comparing=false,split=.5,editing=false
    const get=(key,def)=>{try{return JSON.parse(load(key,'null'))??def}catch{return def}}
    const profiles=get('studio-cars',{})
    let previews,previewKart
    const normalize=entry=>({...Bay.defaults,...entry,skill:wallet.owns(entry.skill)?entry.skill:null,chaos:{...Lab.defaults,...entry.chaos}})
    const saved=get('garage',[]).map(normalize)
    const matches=entry=>Object.keys(build).every(key=>JSON.stringify(entry[key])===JSON.stringify(build[key]))
    const look=normalize({style:0,amount:1,mood:0,...get('art',{})})
    const pickBuild=id=>({...defaults(id),...profiles[id],...look,id})
    this.get=id=>pickBuild(id)
    this.look=look
    const persist=()=>{
      const kart={...build}
      for(const k in look){look[k]=kart[k];delete kart[k]}
      profiles[build.id]=kart
      save('art',JSON.stringify(look));save('studio-cars',JSON.stringify(profiles));save('racer',build.id)
    }
    function feedback(label){
      clearTimeout(timer);$('message').textContent=label
      $('message').classList.add('show')
      timer=setTimeout(()=>$('message').classList.remove('show'),1800)
    }
    function setModel(){
      previews?.reset();previewKart=null
      if(model)dispose(model)
      model=prepare(makeKart(build.id,build));shop.scene.add(model)
    }
    function restoreView(){angle=-.65;tilt=.246;zoom=1;auto=false;sync()}
    function end(racing){
      previews?.reset();previewKart=null
      persist();art.split=0;renderer.domElement.style.top=''
      if(model){dispose(model);model=null}
      leave(build.id,racing)
    }
    this.open=(id,worldTab=false)=>{
      if(!shop)shop=shopScene()
      tab=0;env=0;spot=0;touring=false;travel=null;history=[];comparing=false;editing=false
      build=pickBuild(id);setModel();restoreView();page=worldTab===7?4:0;selectTab(worldTab===6||worldTab===7?6:worldTab?4:0)
      $('message').classList.remove('show')
    }
    function change(patch,redraw=false){
      const next={...build,...patch}
      if(JSON.stringify(build)===JSON.stringify(next))return
      if(!editing){if(history.length>=60)history.shift(); history.push(build)}
      build=next
      if(Object.keys(patch).some(k=>k==='finish'||!(k in look)))setModel()
      persist();if(redraw)catalogue();else sync()
    }
    function undo(){
      if(!history.length)return
      build=history.pop();setModel();persist();catalogue()
    }
    function selectTab(i){
      if(tab===6&&i!==6){previews?.reset();previewKart=null}
      tab=i
      if(i===6){env=0;restoreView()}
      if(i===4){env=1;auto=false}
      else touring=false
      catalogue()
    }
    function sync(){
      $('tour').hidden=tab!==4
      $('tour').setAttribute('aria-pressed',touring)
      $('tour').innerHTML=touring?'<svg><use href="#pauseIcon"/></svg> Pause':ico('play')+(travel===null?' Tour':' Resume')
      $('split').hidden=!comparing||tab!==3
      if($('compare'))$('compare').setAttribute('aria-pressed',comparing)
      $('after').textContent=media[build.style]
      root.querySelectorAll('[data-tab]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.tab===tab))
      root.querySelectorAll('[data-env]').forEach(el=>el.setAttribute('aria-pressed',!touring&&+el.dataset.env===env))
      root.querySelectorAll('[data-key]').forEach(el=>el.setAttribute('aria-pressed',String(build[el.dataset.key]).toLowerCase()===el.dataset.val.toLowerCase()))
      for(const b of root.querySelectorAll('[data-preset]'))b.setAttribute('aria-pressed',Bay.names[+b.dataset.preset]===Bay.name(build))
      if($('wildlife')){
        $('wildlife').setAttribute('aria-pressed',build.life)
        $('wildlife').lastElementChild.textContent=build.life?'On':'Off'
      }
      $('randomize').title=$('randomize').ariaLabel=tab===6?'Shuffle chaos':tab===4?'Shuffle environment':'Shuffle design'
      $('spin').setAttribute('aria-pressed',auto)
      $('spot').hidden=!env;$('combo').hidden=!!env;$('location').textContent=tab===4&&travel!==null?(touring?'Course tour':'Tour paused'):locations[spot]
      $('combo').innerHTML=names[build.id]+' <span>×</span> '+bodies[build.body]
      $('undo').disabled=!history.length
      if($('tint'))for(const k of ['paint','accent']){$(k+'Custom').value=build[k];$(k+'Hex').textContent=build[k].toUpperCase()}
      if($('strength')){$('strength').value=build.amount*100;$('percent').textContent=Math.round(build.amount*100)+'%'}
      if($('activeName'))$('activeName').textContent=[bodies[build.body],'',names[build.id],media[build.style],Bay.name(build)==='Custom'?'Custom mix':'',''][tab]
      $('keep').classList.toggle('favorited',saved.some(matches))
    }
    const heading=title=>'<div class="category"><h3>'+title+'</h3><span id="activeName"></span></div>'
    const grid=(key,labels,kind='big')=>'<div class="grid '+kind+'">'+labels.map((str,i)=>
      '<button class="tile" data-key="'+key+'" data-val="'+i+'"><canvas aria-hidden="true"></canvas><b>'+str+'</b><i>'+ico('ok')+'</i></button>').join('')+'</div>'
    function colors(key,title){
      return '<div class="inkrow"><h4>'+title+'</h4><label class="pick" title="Custom '+title.toLowerCase()+'"><input type="color" aria-label="Custom '+title.toLowerCase()+'" id="'+key+'Custom" value="'+build[key]+'"><span id="'+key+'Hex"></span></label></div><div class="swatches">'+hues.map((color,i)=>'<button aria-label="'+title+' '+color+'" title="'+color+'" data-key="'+key+'" data-val="'+color+'" style="--hue:'+color+'">'+ico('ok')+'</button>').join('')+'</div>'
    }
    const lighting=()=>'<div class="lighting">'+moods.map((s,i)=>'<button data-key="mood" data-val="'+i+'"><i></i>'+s+'</button>').join('')+'</div>'
    const focusSpots={road:3,terrain:2,water:6,flora:5,town:7,lighting:0}
    const focusLabel=(k,name)=>k==='finish'?'<span>'+name+'</span>':
      '<button class="focusSpot" data-spot="'+focusSpots[k]+'" title="View '+locations[focusSpots[k]]+'">'+name+ico('view')+'</button>'
    const row=(k,name,...options)=>'<div class="mixrow" role="group" aria-label="'+name+'">'+focusLabel(k,name)+'<div>'+options.map((txt,n)=>'<button data-key="'+k+'" data-val="'+n+'">'+txt+'</button>').join('')+'</div></div>'
    function environmentPanel(){
      return heading('Environment')+
        '<div class="grid worlds">'+Bay.names.map((s,i)=>'<button class="tile" data-preset="'+i+'"><canvas aria-hidden="true"></canvas><b>'+s+'</b><i>'+ico('ok')+'</i></button>').join('')+'</div>'+
        '<div id="mix">'+Bay.parts.map(part=>row(...part)).join('')+'</div>'+
        '<div class="islandTime"><h4>Time of day</h4><button id="wildlife" title="Spectators, boats, birds, petals and fireworks">'+ico('islandLife')+' Living scenery <strong></strong></button></div>'+lighting()
    }
    let page=0,previewItem="duck"
    const icons=['🫨','💥','☕','🍟','🦄','👻','🧲','✨']
    const labels=['Loadout','Physics','Items','Island','Traits','Cast']
    function labPanel(){
      const c=build.chaos
      const tabs=labels.map((label,i)=>'<button data-page="'+i+'" aria-pressed="'+(page===i)+'">'+label+'</button>').join('')
      let body=''
      if(page===4){
        body='<div class="loadout">Press X once per lap. Own as many as you like, equip one. Finish a race to bank your coins.</div>'+
        Object.entries(Lab.skills).map(([id,[name,price,desc]],i)=>{
          const owned=wallet.owns(id),on=build.skill===id
          return '<div class="skillCard"><i>'+icons[i]+'</i><span><b>'+name+'</b><small>'+desc+'</small></span><button data-skill="'+id+'" aria-pressed="'+on+'">'+(on?'Unequip':owned?'Equip':'Buy <i class="starCoin">★</i> '+price)+'</button></div>'
        }).join('')
      }else if(page===1){
        body=Lab.modes.map(([k,label,...opts])=>'<div class="mixrow"><span>'+label+'</span><div>'+opts.map((txt,i)=>'<button data-mode="'+k+'" data-index="'+i+'" aria-pressed="'+(c[k]===i)+'">'+txt+'</button>').join('')+'</div></div>').join('')+'<div class="loadout">Event frequency affects items and island encounters.</div>'
      }else{
        body=Lab.groups[page===5?3:page===0?0:page-1].map(([key,label,desc])=>'<button class="toggleLab" data-lab="'+key+'" aria-pressed="'+c[key]+'"><span><b>'+label+'</b><small>'+desc+'</small></span><i></i></button>').join('')
        if(page===5&&!c.personalities)body='<button class="loadout" data-lab="personalities">Cast muted · tap to turn personalities on</button>'+body
        if((page===2||page===3)&&!c.frequency)body='<button class="loadout" data-mode="frequency" data-index="1">Random events off · tap to allow encounters</button>'+body
      }
      return '<div class="category"><h3>Chaos Lab</h3><button class="wallet" data-page="4"><i class="starCoin">★</i> '+wallet.balance+' · '+(Lab.skills[build.skill]?.[0]||'Trait shop')+'</button></div>'+
        '<nav class="labnav">'+tabs+'</nav><div id="labList">'+body+'</div>'+
        '<div class="labActions"><button data-recipe="clean">All off</button><button data-recipe="defaults">House mix</button><button id="stupid" data-recipe="random">Do something stupid</button></div>'
    }
    function labAction(d){
      const scroll=$('labList').scrollTop
      const c={...build.chaos}
      if(d.page!=null)page=+d.page
      else if(d.skill){
        if(!wallet.owns(d.skill)){
          if(!wallet.buy(d.skill)){feedback('Need '+(Lab.skills[d.skill][1]-wallet.balance)+' more coins');return}
          feedback('Purchased & equipped · '+Lab.skills[d.skill][0])
        }
        change({skill:build.skill===d.skill?null:d.skill})
      }else{
        if(d.recipe){
          const chaos=d.recipe==='random'?Lab.random():{...Lab[d.recipe]}
          change(d.recipe==='clean'?{chaos,skill:null}:{chaos})
          feedback(d.recipe==='random'?'the lab has lost funding':d.recipe==='clean'?'Just racing':'House mix loaded')
        }else{
          if(d.mode){
            c[d.mode]=+d.index
            if(d.mode==='horn')audio.sfx(['horn','quack','scream','foghorn'][+d.index])
          }else{
            c[d.lab]=!c[d.lab];if(page===2)previewItem=d.lab
            if(c[d.lab]&&page===5)c.personalities=true
            if(d.lab==='personalities'&&c.personalities&&!Lab.groups[3].some(([key])=>c[key]))for(const [key] of Lab.groups[3])c[key]=true
            if(c[d.lab]&&(page===2||page===3)&&!c.frequency)c.frequency=1
          }
          change({chaos:c})
        }
      }
      catalogue()
      if(d.page==null)$('labList').scrollTop=scroll
    }
    function catalogue(){
      const panel=$('catalog')
      let content=''
      if(tab===0)content='<div class="category"><h3>Body</h3><button id="factory" title="Apply matching wheels, decals and paint">'+ico('reset')+' Factory colors</button></div>' +grid('body',bodies)+'<h4>Wheels</h4>'+grid('wheels',wheelNames,'small')+row('finish','Finish','Toybox','Painted','Neon')
      if(tab===1)content=heading('Paint shop')+'<div id="tint">'+colors('paint','Body color')+colors('accent','Trim color')+'</div><h4>Decals</h4>'+grid('livery',liveries,'small')
      if(tab===2)content=heading('Driver')+grid('id',names)+'<h4>Headgear</h4>'+grid('gear',gears,'three')
      if(tab===3)content='<div class="category"><h3>Art medium</h3><button id="compare">'+ico('view')+' Compare</button></div>'+grid('style',media)+'<div class="range"><label for="strength">Strength</label><input type="range" id="strength" min="0" max="100" step="1"><output id="percent"></output></div><h4>Race lighting</h4>'+lighting()
      if(tab===4)content=environmentPanel()
      if(tab===5)content=heading('Saved builds')+(saved.length?'<div class="collection">'+saved.map((item,i)=>'<article><button data-load="'+i+'"><canvas aria-hidden="true"></canvas><span>'+names[item.id]+' × '+bodies[item.body]+'<small>'+Bay.name(item)+' · '+media[item.style]+' · '+moods[item.mood]+'</small></span></button><button aria-label="Remove build" data-remove="'+i+'">'+ico('trash')+'</button></article>').join('')+'</div>':'<div class="empty">'+ico('save')+'<h4>Your garage is empty</h4><p>Save a favorite build and bring it back for another race.</p></div>')
      if(tab===6)content=labPanel()
      panel.innerHTML=content;panel.dataset.section=tab;panel.scrollTop=0
      sync()
      root.querySelectorAll('#catalog canvas').forEach(c=>queueThumb(c))
    }
    const thumbs=new Map(),queue=[]
    const thumbScene=new T.Scene(),thumbCam=new T.OrthographicCamera(-2,2,1.5,-1.5,.1,24)
    const key=new T.DirectionalLight(0xfff6e6,2.27);key.position.set(-3,6,-4)
    thumbScene.add(key,new T.HemisphereLight(0xffffff,0xfff0dd,1.94))
    const backdrop=kartArt.texture(360,210,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w/3,h)
      g.addColorStop(0,'#c4f2ff');g.addColorStop(1,'#f6feff')
      c.fillStyle=g;c.fillRect(0,0,w,h)
      c.fillStyle='#ffffff75'
      for(let i=0;i<10;i++)for(let j=0;j<2;j++)if((i+j)%2===0)c.fillRect(i*37,j*37+109,37,37)
    })
    function queueThumb(c) {
      const {key:k,val,load:index,preset}=c.parentNode.dataset, v=+(val??index)
      if(preset!=null){
        c.width=336;c.height=184
        const tag='bay-'+preset
        if(thumbs.has(tag))c.getContext('2d').drawImage(thumbs.get(tag),0,0)
        else queue.push({c,k:'bay',card:{...Bay.defaults,...Bay.preset(+preset),style:0,amount:1},tag})
        return
      }
      const card=index!=null?saved[v]:k==='body'||k==='id'?{...defaults(v),finish:build.finish}:{...build,[k]:v}
      const ratio=c.clientWidth/Math.max(1,c.clientHeight)
      c.width=264;c.height=clamp(Math.round(264/ratio),118,295)
      const tag=(k||'slot')+c.height+JSON.stringify(card)
      if(thumbs.has(tag))c.getContext('2d').drawImage(thumbs.get(tag),0,0)
      else queue.push({c,k,v,card,tag})
    }
    function drawThumb({c,k,v,card,tag}){
      if(k==='bay'){
        // Real scenery thumbnails at the same bend to make comparisons useful.
        const cam=new T.PerspectiveCamera(54,c.width/c.height,.1,800)
        model.visible=false
        world(null,cam,0,0,0,0,card,c.width,c.height,0,true)
        model.visible=true
        c.getContext('2d').drawImage(renderer.domElement,0,renderer.domElement.height-c.height,c.width,c.height,0,0,c.width,c.height)
        thumbs.set(tag,c)
        return
      }
      const o=makeKart(card.id,card);thumbScene.add(o)
      o.userData.drive(0,0)
      let y=1.2,height=3.24,angle=-.58,el=.22
      if(k==='body'||k==='livery'){
        if(o.userData.driver)o.userData.driver.visible=false
        y=.64;height=2.37;el=.38;angle=-.81
        if(k==='livery'){el=.83;angle=-.24;y=.48;height=2.88}
      }
      if(k==='id'||k==='gear'){y=1.87;height=2.06;angle=-.22;el=.073}
      if(k==='wheels'&&o.userData.wheels){
        const wheel=o.userData.wheels[3]
        o.children.forEach(m=>m.visible=m===wheel)
        o.position.copy(wheel.position).negate()
        angle=-pi/2+.36;el=.14;y=0;height=1.05
      }
      thumbScene.background=backdrop
      height*=Math.max(1,1.47*c.height/c.width)
      const w=height*c.width/c.height
      Object.assign(thumbCam,{left:-w/2,right:w/2,top:height/2,bottom:-height/2})
      thumbCam.updateProjectionMatrix()
      thumbCam.position.set(-7*Math.sin(angle),y+el*7,-7*Math.cos(angle));thumbCam.lookAt(0,y,0)
      art.render(thumbScene,thumbCam,k==='style'||!k?card.style:0,k?1:card.amount,0,c.width,c.height,true)
      c.getContext('2d').drawImage(renderer.domElement,0,renderer.domElement.height-c.height,c.width,c.height,0,0,c.width,c.height)
      dispose(o)
      if(thumbs.size>=78)thumbs.delete(thumbs.keys().next().value)
      thumbs.set(tag,c)
    }
    function shuffle(){
      if(tab===6){labAction({recipe:"random"});return}
      if(tab===4){
        env=1
        const mix=Object.fromEntries(Bay.parts.map(([key])=>[key,pick(3)]))
        if(Bay.parts.every(([k])=>mix[k]===build[k]))mix.road=(mix.road+1)%3
        change(mix)
        return
      }
      const pool=hues.slice()
      const paint=pool.splice(pick(pool.length),1)[0]
      change({id:pick(6),body:pick(6),wheels:pick(4),livery:pick(4),gear:pick(3),paint,accent:pool[pick(pool.length)],style:pick(6),amount:1},true)
    }
    function keep(){
      if(saved.some(matches)){feedback('Already in Saved');return}
      if(saved.length>=12){selectTab(5);feedback('Remove a build to free a slot');return}
      saved.unshift({...build});save('garage',JSON.stringify(saved));feedback('Build saved')
      if(tab===5)catalogue();else sync()
    }
    const act={
      tour:()=>{
        env=1;touring=!touring
        if(touring&&travel===null)travel=Bay.stops[spot][0]
        sync()
      },
      wildlife:()=>{env=1;change({life:!build.life})},
      compare:()=>{comparing=!comparing;sync()},
      prevSpot:()=>{touring=false;travel=null;spot=(spot+locations.length-1)%locations.length;sync()},
      nextSpot:()=>{touring=false;travel=null;spot=(spot+1)%locations.length;sync()},
      factory:()=>{
        const {id,body,gear}=build
        change({...defaults(body),id,gear},true);feedback('Matching paint, decals and wheels')
      },
      shopBack:()=>end(false),raceBuild:()=>end(true),keep,undo,randomize:shuffle,
      zoomIn:()=>zoom=clamp(zoom+.13,.78,1.65),zoomOut:()=>zoom=clamp(zoom-.13,.78,1.65),
      spin:()=>{auto=!auto;sync()},center:restoreView,snapshot:()=>photo=true
    }
    root.addEventListener('click',e=>{
      const btn=e.target.closest('button')
      if(!btn)return
      audio.unlock();audio.sfx('select')
      if(e.detail)btn.blur()
      const d=btn.dataset
      if(act[btn.id])act[btn.id]()
      else if(tab===6&&(d.lab||d.mode||d.skill||d.recipe||d.page!=null))labAction(d)
      else if(d.tab!=null)selectTab(+d.tab)
      else if(d.spot!=null){env=1;spot=+d.spot;touring=false;travel=null;restoreView()}
      else if(d.preset!=null){env=1;change(Bay.preset(+d.preset));sync()}
      else if(d.env!=null){touring=false;travel=null;env=+d.env;sync()}
      else if(d.key){
        const value=d.val.startsWith('#')?d.val:+d.val
        const patch={[d.key]:value}
        if(tab===4&&!env){env=1;sync()}
        if(d.key==='body'&&build.paint===paints[build.body]&&build.accent===accents[build.body]){
          patch.paint=paints[value];patch.accent=accents[value]
          if(build.wheels===presets[build.body][0])patch.wheels=presets[value][0]
          if(build.livery===presets[build.body][1])patch.livery=presets[value][1]
        }
        change(patch,['body','id','paint','accent','finish'].includes(d.key))
        if(d.key==='style'&&build.amount===0)change({amount:1})
      } else if(d.load!=null){
        change(saved[d.load],true);feedback('Build loaded')
      } else if(d.remove!=null) {
        if(btn.dataset.confirm!=='1'){
          btn.dataset.confirm='1';btn.title='Confirm removal';btn.innerHTML=ico('ok')
          setTimeout(()=>{btn.innerHTML=ico('trash');btn.title='Remove build';delete btn.dataset.confirm},2300)
        }else{saved.splice(+d.remove,1);save('garage',JSON.stringify(saved));catalogue()}
      }
    })
    root.addEventListener('input',e=>{
      const input=e.target
      if(input.id==='strength'){change({amount:+input.value/100});editing=true}
      if(input.type==='color'){change({[input.id.replace('Custom','')]:input.value});editing=true}
    })
    root.addEventListener('change',e=>{editing=false;if(e.target.type==='color')catalogue()})
    const handle=$('split')
    function updateSplit(x){
      split=clamp(x,.1,.9);handle.style.left=(split*100)+'%'
      handle.setAttribute('aria-valuenow',Math.round(split*100))
    }
    updateSplit(.5)
    handle.onpointerdown=e=>{handle.setPointerCapture(e.pointerId);e.stopPropagation()}
    handle.onpointermove=e=>{if(handle.hasPointerCapture(e.pointerId))updateSplit(e.clientX/$('display').clientWidth)}
    const pad=$('orbit')
    pad.addEventListener('pointerdown',e=>{
      pad.setPointerCapture(e.pointerId);auto=false;sync();drag={x:e.clientX,y:e.clientY,angle,tilt}
    })
    pad.addEventListener('pointermove',e=>{
      if(!drag)return
      angle=drag.angle+(drag.x-e.clientX)*.011
      tilt=clamp(drag.tilt+(e.clientY-drag.y)*.004,.09,.97)
    })
    pad.onlostpointercapture=()=>{drag=null}
    pad.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.78,1.65)},{passive:false})
    pad.ondblclick=restoreView
    this.key=e=>{
      const k=e.code
      if(k==='Escape'){end(false);return}
      if((k==='Enter'||k==='Space')&&document.activeElement?.tagName==='BUTTON')return
      if(document.activeElement===handle&&k.startsWith('Arrow')){
        e.preventDefault();updateSplit(split+(k==='ArrowLeft'||k==='ArrowDown'?-1:1)*.04);return
      }
      if(document.activeElement?.type==='range'&&k.startsWith('Arrow'))return
      if(k==='Enter'||k==='NumpadEnter')end(true)
      else if(k==='ArrowLeft'||k==='ArrowRight'){angle+=k==='ArrowLeft'?-.16:.16;auto=false;sync()}
      else if(k==='ArrowUp'||k==='ArrowDown')zoom=clamp(zoom+(k==='ArrowUp'?.05:-.05),.78,1.65)
      else if(k==='Space'){auto=!auto;sync()}
      else if(k==='KeyT'&&tab===4)act.tour()
      else if(k==='KeyZ')undo()
      else if(k==='KeyS')keep()
      else if(k==='KeyR')shuffle()
      else if(/^Digit[1-7]$/.test(k))selectTab(+k.at(-1)-1)
      else return
      e.preventDefault()
    }
    this.render=(clock,dt)=>{
      let n=0
      while(queue.length&&n<2){
        const task=queue.shift()
        if(task.c.isConnected){drawThumb(task);n++}
      }
      if(auto)angle+=dt*.53
      const {scene,camera}=shop,canvas=renderer.domElement
      const area=$('display').getBoundingClientRect()
      const w=Math.round(area.width*canvas.width/window.innerWidth),h=Math.round(area.height*canvas.height/window.innerHeight)
      canvas.style.top=(area.height-window.innerHeight)+'px'
      const phase=build.mood?build.mood-1:0
      art.split=comparing&&tab===3&&!photo?split:0
      const yaw=angle+Math.sin(clock*.9)*.014
      if(touring)travel=track.wrap(travel+dt*21)
      const travelS=tab===4&&env?travel:null
      const steer=travelS===null?.23:clamp(track.bend(travelS+4,9)*19,-1,1)
      model.userData.drive(clock,touring?21:0,steer)
      model.children[0].position.y=0
      if(tab===6){
        if(!previews)previews=new ChaosKarts(scene)
        if(!previewKart){
          const me={id:build.id,player:true,s:0,x:0,heading:0,speed:0,yaw:0,drift:0,spin:0,height:0,steer:0,boost:0,air:0}
          previewKart={me,karts:[me],identity:0}
        }
        previewKart.chaos=build.chaos
        const k=previewKart.me
        k.impact=build.chaos.physics?Math.max(0,Math.sin(clock*2))*.36:0
        k.monster=build.chaos.monster&&page===0?1:0
        for(const key of ['duck','cloud','fan','wave','cart'])k[key]=page===2&&build.chaos[key]&&previewItem===key?1:0
        previews.update(previewKart,{[build.id]:model},clock,dt)
      }
      const aspect=w/h
      camera.aspect=aspect
      camera.fov=36
      camera.updateProjectionMatrix()
      const room=tab===6?(.145*build.chaos.head+(page===0&&build.chaos.monster&&build.chaos.head?.12:0)+(build.chaos.cargo?.13:0)+(page===2?.08:0)+.07):0
      const dist=Math.max(8.28,7.8/aspect)*(1+room)/zoom
      const height=.78+room*1.77+clamp((zoom-1)*.6,0,.4)
      const camY=height+dist*Math.sin(tilt),camZ=-dist*Math.cos(tilt)
      if(env){
        world(model,camera,yaw,camY,camZ,phase,build,w,h,spot,false,tab===4?{angle:angle+.65,tilt,zoom,travel:travelS}:null)
      }else{
        if(model.parent!==scene)scene.add(model)
        model.position.set(0,0,0);model.rotation.set(0,yaw,0)
        camera.position.set(0,camY,camZ);camera.lookAt(0,height,0)
        if(!shop.backgrounds[phase])shop.backgrounds[phase]=shopBackground(phase)
        scene.background=shop.backgrounds[phase]
        shop.sun.color.setHex([0xfff3d4,0xffba61,0xff95bd][phase])
        shop.fill.color.setHex([0xffffff,0xffe7d4,0xc3a7ff][phase])
        shop.rim.color.setHex([0x9dfaff,0xffb66a,0x6aa4ff][phase])
        art.render(scene,camera,build.style,build.amount,phase/2,w,h)
      }
      if(photo){
        photo=false
        const pic=document.createElement('canvas');pic.width=w;pic.height=h
        pic.getContext('2d').drawImage(canvas,0,canvas.height-h,w,h,0,0,w,h)
        const link=document.createElement('a')
        link.href=pic.toDataURL('image/png')
        link.download='Turbo Tails - '+names[build.id]+' - '+bodies[build.body]+'.png'
        link.click();feedback('Photo captured')
      }
    }
  }
  window.retireKart=dispose
})()
