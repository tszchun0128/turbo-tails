// Optional seaside incidents. Everything is anchored to the racing line, so
// a paused race, a rear view, or a replay never starts a second encounter.
(function(){
  'use strict'
  const T=THREE,{sin,cos,PI,abs,min,max}=Math,L=track.length,TAU=PI*2
  const clamp=x=>max(0,min(1,x)),ease=x=>(x=clamp(x),x*x*(3-2*x))
  const yellow=0xffcb0e,cream=0xfff4cd,orange=0xff6716,red=0xf43233,pink=0xff5f7c
  const black=0x171834,blue=0x216ddc,white=0xffffff,teal=0x13cacf
  const rubber=new T.MeshPhongMaterial({vertexColors:true,shininess:27})
  const materials=new Map()
  const globe=new T.SphereGeometry(1,14,9),detail=new T.SphereGeometry(1,8,6)
  const cube=new T.BoxGeometry(),cone=new T.ConeGeometry(1,1,12)
  const tube=new T.CylinderGeometry(1,1,1,9)
  // Bake each articulated part into a single coloured mesh.
  function model(draw) {
    const xyz=[],rgb=[],idx=[],matrix=new T.Object3D(),v=new T.Vector3()
    function shape(g,c,x,y,z,w,h,d,roll=0,pitch=0,yaw=0) {
      if(!materials.has(c))materials.set(c,new T.Color(c))
      const tint=materials.get(c),a=g.attributes.position,start=xyz.length/3
      matrix.position.set(x,y,z);matrix.scale.set(w,h,d)
      matrix.rotation.set(pitch,yaw,roll,'YXZ');matrix.updateMatrix()
      for(let i=0;i<a.count;i++){
        v.fromBufferAttribute(a,i).applyMatrix4(matrix.matrix)
        xyz.push(v.x,v.y,v.z);rgb.push(tint.r,tint.g,tint.b)
      }
      for(const i of g.index.array)idx.push(start+i)
    }
    const oval=(c,x,y,z,w,h=w,d=w,a=0,p=0,r=0)=>shape(max(w,h,d)<.25?detail:globe,c,x,y,z,w,h,d,a,p,r)
    const box=(...args)=>shape(cube,...args)
    const spike=(c,x,y,z,r,h,a=0,p=0)=>shape(cone,c,x,y,z,r,h,r,a,p)
    const rod=(c,x,y,z,r,h,a=0,p=0)=>shape(tube,c,x,y,z,r,h,r,a,p)
    const eyes=(x,y,z,r)=>{
      for(const s of [-1,1]){
        oval(white,x*s,y,z,r,r*1.15,r*.6)
        oval(black,x*s,y,z+r*.47,r*.69,r*.78,r*.39)
        oval(white,x*s-r*.21,y+r*.36,z+r*.81,r*.19)
      }
    }
    draw({oval,box,spike,rod,eyes})
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }
  const at=(s,x=0,y=0)=>{
    const p=track.at(s,x)
    return new T.Vector3(p.x,p.y+y,p.z)
  }
  function pose(m,s,x,y,angle=0) {
    const p=track.at(s,x)
    m.position.set(p.x,p.y+y,p.z)
    m.rotation.set(p.pitch,p.angle+angle,0,'YXZ')
  }
  function placards() {
    if(typeof document==='undefined')return new T.Group()
    const lines=[
      [58,-1,'ZERO BRAKES','FULL DELUSION'],[144,1,'MY MOM THINKS','I’M WINNING'],
      [226,-1,'HEAR ME OUT','USE THE ROAD'],[345,1,'LET THEM COOK','FROM A DISTANCE'],
      [518,1,'THE WALL','IS NOT A SHORTCUT'],[640,-1,'SPEEDRUNNING','MY DEDUCTIBLE'],
      [816,-1,'YOUR HONOR','I WAS DRIFTING'],[945,1,'I CAME HERE','FOR THE SNACKS']
    ]
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=2304
    const c=canvas.getContext('2d'),verts=[],uv=[],indices=[]
    lines.forEach(([s,side,a,b],i)=>{
      c.save();c.translate(0,i*288)
      const tint=['#ffe539','#52ffdc','#ff92cc','#ffb642'][i%4]
      c.fillStyle='#13214b';c.fillRect(0,0,768,288)
      c.fillStyle=tint;c.fillRect(8,8,752,272);c.fillStyle='#15234d';c.fillRect(19,19,730,250)
      c.textAlign='center';c.textBaseline='middle';c.font='italic 900 95px Rubik, sans-serif'
      c.fillStyle='white';c.fillText(a,384,94,667)
      c.fillStyle=tint;c.fillText(b,384,198,684)
      for(const x of [34,734])for(const y of [34,254]) {
        c.fillStyle='white';c.beginPath();c.arc(x,y,6,0,TAU);c.fill()
      }
      c.restore()
      const p=track.at(s,side*11.84),angle=p.angle-side*.4
      const v=new T.Vector3(),turn=new T.Euler(.015,angle,side*.06,'YXZ')
      const j=verts.length/3
      for(const x of [-1,1])for(const y of [-1,1]){
        v.set(x*4.56,y*1.71,0).applyEuler(turn)
        verts.push(p.x+v.x,p.y+4.36+v.y,p.z+v.z)
        uv.push((x+1)/2,1-(i+(1-y)*.49+.01)/8)
      }
      indices.push(j,j+2,j+1,j+1,j+2,j+3)
    })
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices)
    const signs=new T.Mesh(g,new T.MeshBasicMaterial({map}))
    const stakes=model(({rod})=>{
      for(const [s,side] of lines){
        const p=track.at(s,side*11.84)
        rod(black,p.x,p.y+.83,p.z,.13,4.2)
      }
    })
    signs.add(new T.Mesh(stakes,rubber));return signs
  }

  window.ChaosIsland=function(scene) {
    const group=new T.Group()
    group.name='Island incidents';group.visible=false;scene.add(group)
    function add(m,parent=group){parent.add(m);return m}
    function prop(draw,parent=group,mat=rubber){return add(new T.Mesh(model(draw),mat),parent)}
    function copies(g,count,mat=rubber){
      const m=add(new T.InstancedMesh(g,mat,count))
      m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      return m
    }
    const signs=add(placards()),wheel=scene.userData.bayWheel
    const dummy=new T.Object3D()
    const duckGeometry=model(({oval,eyes})=>{
      oval(yellow,0,.51,0,.78,.6,.95)
      oval(yellow,0,1.2,.45,.61,.61,.59)
      oval(orange,0,1.08,1.01,.42,.126,.36)
      oval(0xda4713,0,.98,.99,.29,.072,.27)
      oval(yellow,0,.81,-.78,.29,.32,.44,0,.58)
      for(const d of [-1,1]){
        oval(0xffb90b,d*.65,.62,-.04,.24,.34,.58,0,.23)
        oval(0xff8636,d*.36,1.12,.87,.128,.067,.051)
        oval(black,d*.108,1.185,1.13,.027,.025,.04)
      }
      eyes(.227,1.36,.961,.136)
    })
    const island=add(new T.Mesh(duckGeometry,rubber))
    const ducks=copies(duckGeometry,36)
    const burgers=copies(model(({oval,box,rod,eyes})=>{
      box(black,0,.36,0,1.61,.32,1.77)
      oval(0xffaa3c,0,.59,0,.95,.32,1.02)
      oval(0x9f4320,0,.88,0,.97,.21,1)
      box(yellow,0,1.04,0,1.59,.09,1.59,0,0,.31)
      oval(0x71bb29,0,1.12,0,1.07,.18,1.07)
      oval(0xf13132,0,1.23,0,.94,.13,.97)
      oval(0xfba043,0,1.42,0,.97,.53,.99)
      eyes(.264,1.56,.88,.205)
      for(let i=0;i<11;i++)oval(cream,.54*sin(i*2.4),1.83,.49*cos(i*2.4),.047,.04,.087)
      for(const s of [-1,1])for(const d of [-1,1]){
        rod(black,s*.85,.39,d*.63,.389,.37,PI/2)
        rod(red,s*1.052,.39,d*.63,.18,.04,PI/2)
        box(d>0?red:white,s*.52,.49,d*1.01,.27,.16,.12)
      }
    }),11)

    // The lighthouse keeps eye contact even as the player rounds the point.
    const watcher=add(new T.Group()),pupils=[]
    watcher.position.set(-7,18.8,-132)
    for(const d of [-1,1]){
      prop(({oval,box})=>{
        oval(black,d*2.04,0,3.55,2.23,2.68,1.54)
        oval(white,d*2.04,0,3.78,2.07,2.47,1.63)
        box(black,d*2.25,2.78,4.33,3.9,.58,.73,d*.245)
      },watcher)
      pupils.push(prop(({oval})=>{
        oval(0x163555,0,0,0,1.05,1.31,.72)
        oval(black,0,0,.34,.92,1.15,.52)
        oval(white,-.32,.44,.82,.304)
      },watcher))
    }
    prop(({oval})=>oval(black,0,-3.44,3.94,.51,.69,.29),watcher)

    const crab=add(new T.Group()),claws=[],feet=[]
    prop(({oval,rod,eyes,box})=>{
      oval(red,0,1.52,0,2.53,1.33,1.56)
      oval(0xff813a,0,1.13,.51,2.09,.92,1.17)
      for(const d of [-1,1]) {
        rod(red,.85*d,2.84,0,.212,1.43,.12*d)
        oval(red,.75*d,3.42,0,.71,.71,.56)
        oval(pink,d*1.29,1.81,1.3,.33,.177,.15)
      }
      eyes(.75,3.46,.283,.55)
      oval(black,0,1.48,1.65,.52,.35,.09)
      box(white,0,1.63,1.72,.73,.18,.08)
      oval(pink,0,1.28,1.72,.26,.11,.053)
      // One tiny chef hat.
      rod(white,0,3.09,-.32,.42,.71)
      for(let i=-1;i<=1;i++)oval(white,i*.32,3.45,-.32,.38)
    },crab)
    for(const d of [-1,1]) {
      const m=prop(({oval,rod,spike})=>{
        rod(0xeb282a,.7*d,.11,0,.239,1.63,-d*1.44)
        oval(red,1.43*d,.33,0,.81,.81,.66)
        for(const u of [-1,1])spike(red,1.43*d+u*.45,1.18,0,.43,1.41,u*.16)
      },crab)
      m.position.set(d*1.88,1.82,.35);claws.push(m)
      feet.push(prop(({rod,oval})=>{
        for(let i=-1;i<=1;i++){
          rod(red,d*2.46,.91,i*.68,.162,1.27,d*1.14)
          rod(0xdc2721,d*3.12,.56,i*.75,.165,1.04,d*.52)
          oval(0xf94625,d*2.96,.94,i*.73,.213)
        }
      },crab))
    }
    const shade=add(new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({
      color:0x201438,transparent:true,opacity:.28,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2
    })),crab)
    shade.rotation.x=-PI/2;shade.position.y=.06;shade.scale.set(3.12,1.56,1)

    const bird=add(new T.Group()),wings=[]
    prop(({oval,eyes,spike,rod})=>{
      oval(white,0,.08,0,.52,.52,.84)
      oval(white,0,.49,.48,.54,.56,.55)
      oval(black,0,.51,.68,.58,.303,.42)
      eyes(.197,.56,1,.151)
      spike(orange,0,.278,1.15,.19,.69,0,1.72)
      for(const d of [-1,1])rod(orange,d*.23,-.376,.27,.061,.47)
    },bird)
    for(const d of [-1,1]) {
      const wing=prop(({oval})=>{
        oval(white,d*.74,.12,0,.92,.208,.426,d*.18)
        oval(0xafc7d7,d*1.72,.091,-.12,.78,.164,.37,-d*.24)
        for(let i=0;i<3;i++)oval(black,d*(2.26-.14*i),-.08,-.059-i*.17,.39,.085,.147,-d*.18)
      },bird)
      wing.position.set(d*.28,.13,0);wings.push(wing)
    }
    const loot=prop(({box,rod})=>{
      box(0x23cdfb,0,-1.09,.27,.87,.87,.87)
      for(const d of [-1,1]) {
        box(yellow,0,-1.09,.27,.94,.127,.93)
        rod(yellow,d*.28,-.562,.27,.131,.49,d*.9)
      }
      box(yellow,0,-1.09,.27,.139,.95,.94)
    },bird)

    const whale=add(new T.Group())
    prop(({oval,spike,eyes})=>{
      oval(blue,1.21,0,0,6.52,3.83,3.33)
      oval(0x75d9f4,.99,-1.4,0,5.84,2.64,3.07)
      oval(cream,2.03,-2.45,0,4.49,1.66,2.59)
      spike(blue,-5.48,.03,0,2.46,7.17,PI/2)
      for(const d of [-1,1]){
        oval(blue,-8.18,.11,1.71*d,2.51,.58,1.3,.24,0,d*.45)
        oval(0x234cb5,-.59,-1.38,3.39*d,2.13,.54,1.18,.34,.15,d*.31)
        oval(white,4.29,.58,d*2.83,.79,.86,.51)
        oval(black,4.43,.55,d*3.14,.568,.57,.359)
        oval(white,4.56,.83,d*3.43,.14)
        oval(pink,3.27,-.41,d*3.08,.64,.31,.21)
        for(let i=0;i<6;i++)oval(black,4.92+i*.39,-.73-.27*sin(i*.61),d*(2.47-.19*i-.024*i*i),.281,.109,.21)
      }
      for(let i=-2;i<=2;i++)oval(0x5ae6ff,2.04+i*.62,4.67+cos(i*.87),0,.32,1.51,.34,-i*.45)
    },whale)
    const foam=copies(new T.SphereGeometry(1,6,4),38,new T.MeshBasicMaterial({color:0xc6ffff}))
    for(const actor of [ducks,burgers,crab,bird,whale])actor.traverse(m=>{
      if(m.isMesh&&m.material===rubber)m.castShadow=true
    })

    // Rain is centred on the player but falls in world space. The streaks
    // share one draw call. Fish use the same wind field and spin as they fall.
    const fish=copies(model(({oval,eyes,spike})=>{
      oval(white,0,0,0,.253,.36,.57)
      oval(cream,0,-.137,.04,.237,.257,.497)
      for(const d of [-1,1]){
        oval(white,0,d*.144,-.622,.097,.157,.267,0,d*.76)
        oval(black,d*.222,.09,.246,.073)
        oval(white,d*.265,.124,.26,.023)
        oval(yellow,d*.19,0,-.17,.12,.21,.23,0,-.21)
      }
      spike(orange,0,.343,0,.14,.23)
      oval(pink,0,-.03,.53,.13,.11,.077)
    }),96)
    let seed=9123
    function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    for(let i=0;i<fish.count;i++)fish.setColorAt(i,new T.Color([0xff742a,0xff5aa1,0x44ebf8,0xffe64e,0x7cfbbc][i%5]))
    const shower=Array.from({length:680},()=>[rand(),rand(),rand()])
    const rain=copies(new T.BoxGeometry(.031,1.21,.034),shower.length,new T.MeshBasicMaterial({
      color:0xc7eaff,transparent:true,opacity:.54,depthWrite:false
    }))
    const mist=add(new T.Mesh(new T.SphereGeometry(157,20,12),new T.MeshBasicMaterial({
      side:T.BackSide,color:0x2f4979,transparent:true,depthWrite:false,fog:false
    })))
    mist.renderOrder=-4
    const bolts=add(new T.Group())
    for(let i=0;i<2;i++) {
      const pts=[[0,76,0],[-3,55,0],[3,55,0],[-9,35,0],[-5,35,0],[-18,9,0]].map(a=>new T.Vector3(...a))
      const path=new T.CurvePath()
      for(let j=1;j<pts.length;j++)path.add(new T.LineCurve3(pts[j-1],pts[j]))
      const m=add(new T.Mesh(new T.TubeGeometry(path,64,.49,5,false),new T.MeshBasicMaterial({color:0xe3faff})),bolts)
      m.position.x=i?55:-35;m.position.z=-87-12*i;m.scale.y=i?.82:1
    }
    const light=scene.children.find(m=>m.isDirectionalLight)
    const ambient=scene.children.find(m=>m.isHemisphereLight)
    const cloud=new T.Color(0x425477)
    let skyState=null
    function restoreSky(){
      if(!skyState)return
      const old=skyState
      // lightWorld updates colours every frame. Restore only values owned here.
      if(light&&light.intensity===old.dim)light.intensity=old.sun
      if(ambient&&ambient.intensity===old.low)ambient.intensity=old.ambient
      if(scene.fog&&scene.fog.color.equals(old.tinted))scene.fog.color.copy(old.fog)
      skyState=null
    }
    function forecast(r,c,t) {
      const k=r.me,late=c.storm&&k.laps.length>=2
      const wet=c.weather===1||!!late,fishy=c.weather===2
      rain.visible=mist.visible=wet;fish.visible=fishy;bolts.visible=false
      restoreSky()
      if(!wet&&!fishy)return
      const p=track.at(k.s,k.x),inCave=track.wrap(k.s)>386&&track.wrap(k.s)<471
      if(wet) {
        // One diffuse lightning bloom, with a long rest between strikes.
        const phase=(t+1.7)%7.3,flash=phase<.9?sin(PI*phase/.9):0
        mist.position.set(p.x,p.y,p.z);mist.material.opacity=.74-.24*flash
        const axis=track.at(k.s+16)
        bolts.visible=phase<.84
        bolts.position.copy(mist.position);bolts.rotation.y=axis.angle
        const old=skyState={sun:light?.intensity,ambient:ambient?.intensity,fog:scene.fog?.color.clone()}
        if(light)light.intensity=old.dim=old.sun*(.43+.4*flash)
        if(ambient)ambient.intensity=old.low=old.ambient*(.77+.18*flash)
        if(scene.fog)old.tinted=scene.fog.color.lerp(cloud,.7-.26*flash).clone()
      }
      if(inCave){rain.visible=fish.visible=false;return}
      function fall(mesh,count,rate,width) {
        let n=0
        for(let i=0;i<count;i++) {
          const [a,b,f]=shower[i],u=(t*rate*(.88+a*.28)+f)%1
          const x=((a*width+u*3.1-p.x)%width+1.5*width)%width-width*.5
          const z=((b*width+u*1.2-p.z)%width+1.5*width)%width-width*.5
          const y=(1-u)*22-1.9
          if(x*x+z*z<9||mesh===fish&&(x*x+z*z<79||y<.3))continue
          dummy.position.set(x+p.x,p.y+y,z+p.z)
          if(mesh===fish) {
            dummy.rotation.set(t*3+i,t*.73+i*2,TAU*f+t*1.55)
            dummy.scale.setScalar(.59+a*.52)
          }else{
            dummy.rotation.set(-.08,0,.141)
            dummy.scale.setScalar(.71+f*.39)
          }
          dummy.updateMatrix();mesh.setMatrixAt(n++,dummy.matrix)
        }
        mesh.count=n;mesh.instanceMatrix.needsUpdate=true
      }
      if(wet)fall(rain,shower.length,1.38,61)
      if(fishy)fall(fish,96,.53,63)
    }

    let current=null,elapsed=0,raid=null,raidCount=0,nextRaid=0
    const used=new Set(),trafficCooldown=new Map()
    function homeWheel(){
      if(!wheel)return
      wheel.frame.position.copy(wheel.pivot);wheel.cabins.position.copy(wheel.pivot)
      wheel.frame.rotation.y=wheel.cabins.rotation.y=0
      wheel.frame.rotation.x=wheel.cabins.rotation.x=0
    }
    function reset() {
      current=null;elapsed=0;group.visible=false
      raid=null;raidCount=nextRaid=0
      used.clear();trafficCooldown.clear();homeWheel();restoreSky()
    }
    function say(r,line){if(!r.done)r.say?.(r.me,line)}
    function once(key,fn) {
      if(used.has(key))return
      used.add(key);fn()
    }
    function traffic(r,c,t,live) {
      const flock=c.traffic===2,mesh=flock?ducks:burgers
      ducks.visible=flock;burgers.visible=c.traffic===1
      if(!flock&&!burgers.visible)return
      const amount=flock?36:11,spacing=L/(flock?12:11)
      let n=0
      for(let i=0;i<amount;i++) {
        const j=flock?Math.floor(i/3):i
        const lane=(j%2===0?-1:1)*(flock?3.74:4.37)
        const s=63+j*spacing+t*(flock?6:12)-(flock?i%3*2.95:0)
        const dx=flock?sin(1.75*t-i*.59)*2.8:.51*sin(.7*t+j)
        const x=lane+dx,angle=flock?PI+1.12*cos(1.75*t-i*.59):.083*sin(t+i)
        if(abs(track.delta(s-r.me.s))<136) {
          const p=track.at(s,x)
          dummy.position.set(p.x,p.y+(flock?.113+.11*abs(sin(5*t+i)):0),p.z)
          dummy.rotation.set(p.pitch,p.angle+angle,flock?.14*sin(5*t+i):.043*sin(4*t+i),'YXZ')
          dummy.scale.setScalar(flock&&i%3!==0?.72:1)
          dummy.updateMatrix();mesh.setMatrixAt(n++,dummy.matrix)
        }
        if(live)for(const k of r.karts) {
          if(k.air||k.time!=null||k.immune||t<(trafficCooldown.get(k)||0))continue
          const gap=track.delta(k.s-s)
          if(abs(gap)>2.27||abs(k.x-x)>(flock?1.46:1.93))continue
          trafficCooldown.set(k,t+1.67)
          if(k.shield||k.boost)continue
          const side=k.x>x?1:-1
          k.speed*=flock?.79:.61;k.side+=side*(flock?5.5:8.6)
          k.heading+=side*.137
          if(k.player) {
            r.emit?.('bump',k)
            if(!used.has('traffic'+k.laps.length))once('traffic'+k.laps.length,()=>say(r,flock?'QUACK TAX':'DRIVE-THRU?!'))
          }
        }
      }
      mesh.count=n;mesh.instanceMatrix.needsUpdate=true
    }

    function scuttle(r,t) {
      const crossing=r.crossing
      crab.visible=!!crossing
      if(!crossing)return
      pose(crab,crossing.s,crossing.x,.021)
      crab.scale.setScalar(crossing.scale)
      crab.rotation.z=.042*sin(11*t)
      for(let i=0;i<2;i++) {
        claws[i].rotation.z=(i?1:-1)*(.54+.41*sin(6*t+2*i))
        feet[i].rotation.x=.33*sin(16*t+i*PI)
        feet[i].position.y=.18*max(0,cos(16*t+i*PI))
      }
    }
    function mugging(r,c,t,live) {
      bird.visible=false
      if(!c.gulls||!c.frequency){raid=null;return}
      const k=r.me,lap=k.laps.length
      const cooldown=c.frequency===2?7.8:13
      if(live&&!raid&&k.item&&!k.roll&&!k.air&&k.speed>7&&t>=nextRaid&&
         raidCount<(lap+1)*(c.frequency===2?3:1)){
        const p=track.wrap(k.s)
        if(p<335||p>464) {
          raid={start:t,id:k.item,lane:k.x,side:k.x>0?-1:1,done:false,stolen:false}
          nextRaid=t+cooldown;raidCount++
          say(r,'GULL! DODGE!')
        }
      }
      if(!raid)return
      const a=t-raid.start
      if(a>2.9){raid=null;return}
      const u=ease(a/1.47),v=ease((a-1.47)/1.43),d=raid.side
      const lane=raid.lane+((1-u)*9+v*14)*d
      bird.visible=true
      pose(bird,k.s+19*(1-u)+1.51+10*v,lane,2.15+(1-u)*5.2+v*8.21,v*PI*.61*d)
      bird.rotation.z=-d*.31*sin(a*2.44)
      bird.scale.setScalar(min(1+v*.34,ease(a*6)*1.38,ease((2.9-a)*3)*1.35))
      wings[0].rotation.z=-.24-.62*sin(11*t)
      wings[1].rotation.z=-wings[0].rotation.z
      if(live&&!raid.done&&a>=1.47) {
        raid.done=true
        if(k.item===raid.id&&!k.roll&&!k.shield&&!k.immune&&!k.air&&abs(k.x-raid.lane)<2.13) {
          raid.stolen=true;k.item=null;k.queued=false
          say(r,'SKY PIRACY!')
        }else say(r,'NICE TRY, BIRD')
      }
      loot.visible=raid.stolen
    }
    function landmarks(r,c,t,live) {
      const k=r.me,p=track.at(k.s,k.x),lap=k.laps.length
      island.visible=!!(c.duckIsland&&c.frequency)
      if(island.visible) {
        const f=clamp(k.s/(2.4*L)),scale=22+13*f
        island.position.set(33+9*sin(t*.23),1.3*cos(t*.97),-227+56*f)
        island.scale.setScalar(scale)
        island.rotation.set(.047*sin(t),Math.atan2(p.x-island.position.x,p.z-island.position.z),.073*sin(.62*t),'YXZ')
      }
      watcher.visible=!!(c.lighthouse&&c.frequency)
      if(watcher.visible) {
        const yaw=Math.atan2(p.x+7,p.z+132)
        watcher.rotation.y=yaw*.7
        const blink=1-.91*max(0,cos(t*2.8))**65
        for(let i=0;i<2;i++) {
          pupils[i].position.set((i?2.04:-2.04)+.91*sin(1.31*yaw),-.31-.73*clamp(1-Math.hypot(p.x+7,p.z+132)/132),5.26)
          pupils[i].scale.y=blink
        }
        if(live&&track.wrap(k.s)>9&&track.wrap(k.s)<41)
          once('stare'+lap,()=>say(r,'WHY IS IT LOOKING'))
      }
      // The whale clears both suspension cables at the apex of its leap.
      const u=(track.delta(k.s-729)+88)/97
      whale.visible=foam.visible=!!(c.whale&&c.frequency&&u>=0&&u<=1)
      if(whale.visible) {
        const x=-29+57*u,h=29*4*u*(1-u)-14
        pose(whale,729,x,h)
        whale.rotation.z=Math.atan2(116*(1-2*u),57)*.8
        for(let i=0;i<foam.count;i++){
          const v=(u*2.5+i*.69)%1
          const a=at(729+cos(i*5.34)*4.4,(i%2?-1:1)*(19+2.1*sin(46*i)))
          dummy.position.set(a.x+sin(i)*v*3.7,4*v*(1-v)*(6+4*sin(i)),a.z+cos(i)*v*3.7)
          dummy.scale.setScalar(.2+.31*sin(v*PI));dummy.updateMatrix()
          foam.setMatrixAt(i,dummy.matrix)
        }
        foam.instanceMatrix.needsUpdate=true
        if(live&&u>.28&&u<.49)once('whale'+lap,()=>say(r,'THAT COUNTS AS A TRICK'))
      }
    }
    let loose=false
    function runWheel(r,c,t,live) {
      if(!wheel)return
      const {frame,cabins,pivot,spin}=wheel,k=r.me
      const u=(track.delta(k.s-859)+80)/143
      if(!c.frequency||!c.wheel||u<=0||u>=1) {
        if(loose)homeWheel()
        loose=false
        return
      }
      loose=true
      const f=ease((u-.04)*3.1)*(1-ease((u-.72)*3.6))
      const side=66*(u-.56)
      const p=track.at(859,side)
      frame.position.copy(pivot).lerp(new T.Vector3(p.x,p.y+24.64+.27*sin(t*7),p.z),f)
      frame.rotation.y=(p.angle-PI)*f
      frame.rotation.x=.07*sin(t*5)*f
      cabins.rotation.y=frame.rotation.y;cabins.rotation.x=frame.rotation.x
      cabins.position.copy(frame.position)
      const phase=t*.098+f*(-3.1*u+.06*sin(t*5))
      spin(phase/.098)
      if(live&&u>.17&&u<.4)once('wheel'+k.laps.length,()=>say(r,'WHO UNPLUGGED IT'))
      if(!live||f<.91||abs(side)>14)return
      // Only the hanging cabins make contact. Gaps between them are safe.
      for(let i=0;i<14;i++){
        const a=phase+i*TAU/14
        if(24.64+21.5*sin(a)-3>2.31)continue
        const lane=side-21.5*cos(a)
        for(const kart of r.karts){
          if(kart.air||kart.immune||kart.time!=null)continue
          if(abs(track.delta(859-kart.s))>2.68||abs(lane-kart.x)>2.53)continue
          once('wheelHit'+k.laps.length+'-'+kart.id,()=>r.hit(kart,null))
        }
      }
    }
    function update(r,dt,time) {
      if(!r||!r.chaos){if(current)reset();return}
      if(current!==r){reset();current=r}
      const c=r.chaos
      group.visible=true
      elapsed+=max(0,dt)
      const live=dt>0&&r.clock>0&&!r.done
      signs.visible=!!c.signs
      forecast(r,c,elapsed)
      traffic(r,c,r.clock,live)
      scuttle(r,elapsed)
      mugging(r,c,elapsed,live)
      landmarks(r,c,elapsed,live)
      runWheel(r,c,elapsed,live)
    }
    return {update,reset}
  }
})()
