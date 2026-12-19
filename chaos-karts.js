// Cosmetic attachments and pose layers for the chaos rules. The race owns the
// vehicle transform and collision envelope. These layers only move the artwork.
(() => {
  'use strict'
  const T=THREE, pi=Math.PI, tau=pi*2, sin=Math.sin, cos=Math.cos
  const clamp=n=>Math.max(0,Math.min(1,n)), sides=[-1,1]
  const ink=0x17152e, white=0xfff9e6, gold=0xffae14, lemon=0xffdf32, pink=0xff4384,
    coral=0xff4936, aqua=0x0adbe1, steel=0xb6cde4, grape=0x8941d7, green=0x66c236
  // All racers and the turntable share the same bounded set of prop meshes.
  const meshes=new Map(), plastic=new T.MeshPhongMaterial({vertexColors:true,specular:0x4b475c,shininess:53})
  const bright=new T.MeshBasicMaterial({vertexColors:true})
  const cube=new T.BoxGeometry(2,2,2), ball=new T.SphereGeometry(1,14,9),
    bead=new T.SphereGeometry(1,9,6), drum=new T.CylinderGeometry(1,1,2,18),
    wire=new T.CylinderGeometry(1,1,2,7), cone=new T.CylinderGeometry(.08,1,2,9)
  class Batch{
    constructor(){
      this.pos=[];this.nrm=[];this.col=[];this.idx=[]
      this.v=new T.Vector3();this.color=new T.Color()
    }
    add(g,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
      const q=rx.isQuaternion?rx:new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz))
      const offset=this.pos.length/3, v=this.v, color=this.color.setHex(c)
      const p=g.attributes.position,n=g.attributes.normal
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).set(v.x*w,v.y*h,v.z*d).applyQuaternion(q)
        this.pos.push(v.x+x,v.y+y,v.z+z)
        v.fromBufferAttribute(n,i).set(v.x/w,v.y/h,v.z/d).normalize().applyQuaternion(q)
        this.nrm.push(v.x,v.y,v.z)
        this.col.push(color.r,color.g,color.b)
      }
      if(g.index)for(const j of g.index.array)this.idx.push(j+offset)
      else for(let j=0;j<p.count;j++)this.idx.push(j+offset)
    }
    egg(c,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0){
      this.add(Math.max(w,h,d)>.135?ball:bead,c,x,y,z,w,h,d,rx,ry,rz)
    }
    box(...args){this.add(cube,...args)}
    can(c,x,y,z,w,h,d=w,rx=0,ry=0,rz=0){this.add(drum,c,x,y,z,w,h,d,rx,ry,rz)}
    rod(c,x,y,z,u,v,w,r){
      const dir=new T.Vector3(u-x,v-y,w-z), length=dir.length()
      const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
      this.add(wire,c,(x+u)/2,(y+v)/2,(z+w)/2,r,length/2,r,q)
    }
    ring(c,x,y,z,w,d,r,rx=pi/2,ry=0,rz=0){
      const g=new T.TorusGeometry(1,r/w,9,36)
      this.add(g,c,x,y,z,w,d,w,rx,ry,rz)
      g.dispose()
    }
    star(c,x,y,z,r,angle=0){
      const shape=new T.Shape()
      for(let i=0;i<10;i++){
        const a=i*pi/5,L=i%2?r*.512:r
        shape[i?'lineTo':'moveTo'](L*sin(a),L*cos(a))
      }
      shape.closePath()
      const g=new T.ExtrudeGeometry(shape,{depth:r*.193,bevelSize:r*.042,bevelThickness:r*.04,bevelSegments:1})
      this.add(g,c,x,y,z,1,1,1,0,angle,0);g.dispose()
    }
    geometry(){
      const g=new T.BufferGeometry()
      for(const [name,array] of [['position',this.pos],['normal',this.nrm],['color',this.col]])g.setAttribute(name,new T.Float32BufferAttribute(array,3))
      g.setIndex(this.idx)
      return g
    }
  }

  function luggage(b){
    // Chrome parcel shelf with hinged outriggers.
    for(const s of sides)b.rod(steel,.55,-.31,s*.215,0,0,s*.254,.035)
    b.box(ink,0,0,0,.43,.053,.356)
    b.box(aqua,0,.066,0,.396,.037,.339)
    for(const s of sides)b.box(gold,s*.36,.046,0,.023,.059,.356)
  }
  function cake(b){
    b.can(white,0,.126,0,.397,.036)
    b.can(pink,0,.153,0,.385,.013)
    for(let tier=0;tier<3;tier++){
      const x=[0,.037,-.046][tier], y=.328+tier*.264, r=.345-tier*.082
      b.can(tier===1?0xffcb71:0xff89af,x,y,0,r,.137)
      b.can(white,x,y+.066,0,r+.012,.062)
      b.can(white,x,y-.047,0,r+.004,.017)
      const count=16-tier*3
      for(let i=0;i<count;i++){
        const a=i*tau/count, u=x+r*cos(a), v=r*sin(a)
        b.egg(white,u,y+.01,v,.038,i%3===1 ? .109:.069,.038)
        b.egg(i%2===1?coral:aqua,u,y+.081,v,.027)
        if(i%2===0)b.egg(coral,x+.89*r*cos(a),y+.158,.89*r*sin(a),.047,.055,.047)
      }
    }
    b.can(aqua,-.046,1.06,0,.034,.101)
    b.egg(gold,-.046,1.21,0,.053,.115,.053,0,0,-.25)
    b.egg(lemon,-.043,1.204,.028,.038,.061,.033)
  }
  function groceries(b){
    b.box(0xe8a461,0,.39,0,.341,.282,.271)
    b.box(0xffca71,0,.673,0,.369,.051,.294)
    b.box(0x713828,0,.724,0,.327,.006,.262)
    for(const s of sides){
      b.egg(0xfff7d6,0,.416,s*.278,.194,.192,.013)
      b.egg(coral,0,.411,s*.292,.101,.089,.026)
      b.egg(green,.039,.52,s*.298,.061,.028,.018,0,0,.54)
      b.rod(0xb06334,s*.283,.125,.278,s*.283,.606,.278,.009)
    }
    b.egg(0xffbd49,-.268,.921,-.106,.113,.413,.113,0,0,.34)
    for(let i=0;i<3;i++)for(const s of sides){
      b.egg(0xffe690,-.27-i*.037,.931+i*.103,-.104+s*.101,.062,.017,.009,0,0,-.18)
    }
    b.egg(green,.12,.763,.015,.21,.165,.17)
    for(let i=0;i<4;i++)b.egg(i%2?0x229449:0x83dc31,.116+.056*i,.88,i%2 ? .102:-.077,.066,.227,.073,0,0,.26-i*.255)
    b.egg(coral,-.111,.782,.166,.123,.116,.107)
    b.rod(0x643327,-.11,.863,.16,-.126,.933,.151,.016)
    b.add(cone,0xff8a19,.245,.849,-.154,.1,.236,.1,0,0,2.74)
    for(const s of sides)b.egg(green,.363+s*.05,1.103,-.151,.034,.128,.051,0,0,-.42+s*.337)
  }
  function furniture(b){
    b.box(0x73422d,0,.272,0,.361,.167,.261)
    for(const s of sides){
      b.box(0xffb64b,0,.273,s*.27,.315,.113,.017)
      b.egg(gold,0,.274,s*.302,.039)
    }
    // Plush armchair, cushions and fringed reading lamp.
    b.box(0x1a9c9a,0,.523,0,.304,.078,.225)
    b.egg(aqua,0,.66,-.147,.344,.279,.138)
    b.egg(0x94f4dc,0,.606,.054,.306,.073,.208)
    for(const s of sides)b.egg(aqua,s*.304,.676,.016,.081,.12,.235)
    b.box(pink,.036,.728,.053,.115,.123,.058,.19,.21,.28)
    b.star(white,.035,.74,.126,.069)
    b.rod(gold,-.278,.379,-.22,-.278,1.13,-.22,.019)
    const shade=new T.CylinderGeometry(.095,.189,.233,12)
    b.add(shade,lemon,-.278,1.111,-.22,1,1,1)
    b.can(0xff7c32,-.278,1,-.22,.193,.017)
    b.egg(gold,-.278,1.247,-.22,.039)
    shade.dispose()
  }
  const loads=[cake,groceries,furniture]

  function sidecar(b){
    b.rod(steel,-.74,-.154,0,0,-.154,0,.056)
    b.rod(ink,-.725,-.154,.26,0,-.154,.183,.045)
    b.egg(0x8a257f,0,-.104,0,.402,.185,.549)
    b.egg(pink,0,-.065,0,.416,.181,.535)
    b.ring(gold,0,.019,0,.369,.47,.034)
    for(const s of sides){
      b.star(lemon,0,-.057,s*.541,.111,s===1?0:pi)
      b.egg(white,.24,-.011,s*.381,.068,.027,.062)
    }
    b.ring(ink,0,.024,0,.31,.385,.036)
    b.egg(0xffadce,0,.16,0,.237,.199,.206)
    b.egg(pink,0,.249,0,.22,.071,.181)
  }
  function princess(b){
    // A strawberry-pink bear with a pearl tiara and an iced matcha.
    const fur=0xff9d9b
    for(const s of sides){
      b.egg(fur,s*.225,.172,-.015,.107,.112,.097)
      b.egg(0xe8557b,s*.225,.172,.047,.069,.068,.048)
      b.egg(fur,s*.193,-.212,.079,.096,.091,.105)
    }
    b.egg(fur,0,0,0,.309,.244,.268)
    for(const s of sides){
      b.egg(pink,s*.195,-.067,.211,.05,.027,.015,0,s*.51,0)
      b.egg(ink,s*.117,.007,.252,.035,.055,.023)
      b.egg(white,s*.117+.008,.028,.275,.012,.013,.007)
    }
    b.egg(0xffecd8,0,-.081,.25,.122,.084,.038)
    b.egg(0x662638,0,-.048,.292,.039,.028,.016)
    b.can(gold,0,.229,0,.143,.042)
    b.ring(lemon,0,.224,0,.151,.15,.017)
    for(let i=0;i<5;i++){
      const a=i*tau/5, x=.112*sin(a),z=.112*cos(a)
      b.add(cone,lemon,x,.299,z,.072,.103,.072)
      b.egg(white,x,.399,z,.024)
    }
    b.egg(0xe90072,0,.268,.133,.036,.042,.026)
    b.can(0xb5ef85,.237,-.242,.203,.083,.108)
    b.can(white,.237,-.124,.203,.096,.02)
    b.can(pink,.269,-.068,.217,.013,.076,.013,0,0,-.251)
    b.egg(fur,.185,-.241,.269,.052,.061,.043)
    for(let i=0;i<5;i++){
      const a=i*tau/5
      b.egg(0x622359,.237+.08*sin(a),-.313,.203+.08*cos(a),.018)
    }
  }
  function happy(b){
    for(const s of sides)b.rod(ink,0,-.133,.287,s*.044,-.115,.287,.01)
  }
  function annoyed(b){
    for(const s of sides){
      b.rod(ink,s*.063,.057,.267,s*.169,.119,.226,.017)
      b.rod(ink,0,-.097,.291,s*.046,-.124,.289,.011)
    }
    b.egg(aqua,-.239,.069,.151,.034,.076,.032,0,0,.42)
    // Four little comic stress marks.
    for(let i=0;i<4;i++){
      const a=i*pi/2,x=.31+.058*cos(a),y=.274+.058*sin(a)
      for(const s of sides)b.rod(coral,x,y,.19,x+.042*cos(a+s*1.024),y+.042*sin(a+s*1.024),.19,.015)
    }
  }
  function spills(b){
    for(let i=0;i<11;i++){
      const a=i*2.399
      b.egg(i%3?0x99ec72:white,.112*cos(a),.097+.027*i,.147*sin(a),.022,.041,.026,0,0,-.8*cos(a))
    }
  }

  function duck(b){
    // Vinyl float with a moulded seam, handles, little flapping wings and beak.
    b.ring(0xffcb19,0,0,0,1.19,1.368,.302)
    b.ring(0xf79312,0,-.072,0,1.474,1.694,.018)
    b.ring(0xffec55,0,.178,0,1.431,1.637,.021)
    for(const s of sides){
      b.egg(lemon,s*1.389,.131,0,.184,.198,.441,.177,0,0)
      b.egg(white,s*1.491,.263,-.093,.017,.044,.153,.234,0,0)
      b.ring(0xff8219,s*.728,.25,.99,.153,.111,.031,0,0,0)
      b.egg(0xffd323,s*.114,.239,1.362,.14,.282,.139,.558,0,-.27*s)
    }
    b.egg(lemon,0,.238,1.433,.128,.323,.164,.737,0,0)
  }
  function duckHead(b){
    b.egg(lemon,0,.209,0,.341,.449,.343)
    b.egg(lemon,0,.583,-.037,.494,.477,.467)
    for(const s of sides){
      b.egg(ink,s*.298,.667,-.379,.069,.092,.054,0,-s*.69,0)
      b.egg(white,s*.303,.702,-.42,.022)
      b.egg(0xff8c59,s*.385,.527,-.296,.088,.043,.033,0,-s*.773,0)
      b.egg(0xff7c16,s*.085,.583,-.572,.021,.012,.035)
    }
    b.egg(0xc84c21,0,.458,-.499,.307,.077,.218)
    b.egg(0xff8a25,0,.427,-.49,.277,.079,.218)
    b.egg(0xff9a1a,0,.511,-.509,.331,.093,.24)
    b.egg(white,.201,.902,-.259,.055,.036,.119,-.65,0,-.6)
    b.ring(coral,0,.224,0,.336,.334,.043)
    b.egg(lemon,.029,1.041,.032,.064,.131,.091,.41,.15,-.192)
    b.egg(0xffbb15,-.044,1.038,.009,.062,.092,.082,.41,.15,.49)
  }
  function board(b){
    b.egg(0x0a388e,0,0,0,1.147,.096,1.961)
    b.egg(0x11dfdf,0,.044,0,1.137,.093,1.923)
    b.egg(lemon,0,.069,0,.438,.087,1.927)
    b.egg(coral,0,.082,0,.14,.078,1.913)
    for(const s of sides){
      b.egg(white,s*.548,.095,.1,.044,.036,1.436)
      b.egg(coral,s*.936,.091,.15,.124,.048,.79)
    }
  }
  function water(b){
    for(let i=0;i<18;i++){
      const a=tau*i/18,x=1.056*cos(a),z=1.582*sin(a)
      b.egg(i%3?0x06cbe8:0x2785ef,x,.04,z,.34,.213,.417)
      b.egg(i%2?0xe1fbff:0x85f5ff,x*1.122,.103,z*1.083,.188,.141,.267)
    }
    b.egg(0x1280fa,0,.034,0,1.222,.2,1.764)
  }
  function spray(b){
    for(let i=0;i<24;i++){
      const s=i%2?1:-1,z=.383+.089*i,x=s*(1.141+.432*sin(i*5.519)**2)
      b.egg(i%3?0x8ef5ff:white,x,.111+.624*sin(8.352*i)**2,z,.062,.061,.148,.68,.236*s,0)
    }
  }
  function breaker(b){
    for(let i=-10;i<=10;i++){
      const x=i*.917, h=.3+1.18*(Math.abs(x)/9)**2+.14*sin(1.507*i)
      b.egg(0x0079de,x,h*.31,.102,.778,h*.65,.775)
      b.egg(0x02cadc,x,h*.72,-.16,.771,h*.64,.602)
      b.egg(0x62ebff,x,h*1.13,-.304,.704,.263,.466)
      for(let j=0;j<3;j++)b.egg(white,x+(j-1)*.29,h*1.331+.081*sin(i+j),-.495,.335,.161,.244)
      if(Math.abs(i)>3)b.egg(0xa2f8ff,x-.336,h*1.489+.251,-.561,.078,.118,.083)
    }
  }
  function cloud(b){
    for(let i=-1;i<=1;i++){
      b.egg(0x434172,i*.378,-.028,0,.374,.241,.344)
      b.egg(0x766faf,i*.357,.056,0,.379,.274,.351)
    }
    b.egg(0x9da1df,-.112,.198,.029,.379,.348,.33)
    b.egg(0xbac6ff,.227,.147,-.086,.298,.259,.292)
    for(const face of sides){
      for(const s of sides){
        b.egg(white,s*.169,.037,.357*face,.071,.077,.041)
        b.egg(ink,s*.153,.024,.395*face,.035,.046,.017)
        b.rod(ink,s*.081,.081,.408*face,s*.259,.153,.4*face,.023)
        b.rod(ink,0,-.043,.361*face,s*.083,-.084,.351*face,.015)
      }
    }
  }
  function shower(b){
    for(let j=0;j<22;j++){
      const a=j*2.41,x=.52*cos(a),z=.36*sin(a),y=-.2-((j*.611)%1)*.826
      b.rod(j%3?0x4093ff:aqua,x,y,z,x-.018,y-.162,z+.047,.014)
    }
  }
  function lightning(b){
    for(const s of sides){
      b.rod(lemon,.324*s,-.041,0,.128*s,-.448,0,.072)
      b.rod(lemon,.128*s,-.448,0,.352*s,-.448,0,.068)
      b.rod(lemon,.352*s,-.448,0,.067*s,-1.049,0,.052)
    }
  }
  function rushingWind(b){
    for(let j=0;j<11;j++){
      const y=.093+j*.178, z=sin(j*3.447)*1.41, x=sin(j*1.922)*1.13
      b.rod(j%2?white:0x99efff,x-.562,y,z,x+.39,y+.093,z+.171,.015)
      if(j%3===0){
        for(let i=0;i<9;i++){
          const a=i*.581,d=a+.581
          b.rod(white,x+.39+.161*sin(a),y+.254-.161*cos(a),z+.171,x+.39+.161*sin(d),y+.254-.161*cos(d),z+.171,.013)
        }
      }
    }
  }
  function sparking(b){
    for(let j=0;j<9;j++){
      const x=cos(j*2.49)*.177,y=.049+.081*sin(j*3.72),z=.128*j
      b.rod(j%2?lemon:coral,x,y,z,x+.039,y+.139,z+.235,.024)
    }
  }
  function axle(b){
    b.rod(ink,-.41,0,0,.276,0,0,.069)
    for(let j=0;j<7;j++)b.ring(j%2?coral:gold,-.251+j*.064,0,0,.115,.115,.013,0,pi/2,0)
  }
  function satellites(b){
    b.ring(lemon,0,0,0,1.332,1.338,.018)
    b.egg(0x99d3fb,1.331,0,0,.132)
    b.egg(0x628eb9,1.28,.061,.102,.037)
    b.egg(0x628eb9,1.365,-.019,.122,.026)
    b.egg(pink,-1.336,0,0,.166)
    b.ring(lemon,-1.336,0,0,.252,.252,.029,1.133,0,0)
    for(const s of sides)b.star(white,0,0,s*1.333,.117,s===1?0:pi)
  }
  function stars(b){
    for(let j=0;j<5;j++){
      const a=j*tau/5
      b.star(j%2?gold:lemon,.624*sin(a),.09*sin(a*2),.624*cos(a),.138,a)
      b.egg(white,.592*sin(a+.45),0,.592*cos(a+.45),.042)
    }
  }
  function alarms(b){
    for(const s of sides){
      b.rod(lemon,s*.435,.011,0,s*.65,.128,.014,.034)
      b.rod(gold,s*.472,-.129,0,s*.68,-.116,.018,.024)
    }
  }
  function distress(b){
    for(const s of sides){
      b.egg(0x5cefff,s*.739,.106,.27,.081,.125,.073,.1,0,s*.477)
      b.egg(white,s*.747,.109,.332,.022,.037,.017)
    }
  }

  function prop(shape,unlit=false){
    if(!meshes.has(shape)){
      const b=new Batch()
      shape(b)
      meshes.set(shape,b.geometry())
    }
    const mesh=new T.Mesh(meshes.get(shape),unlit?bright:plastic)
    mesh.name='Chaos • '+shape.name
    return mesh
  }

  // Wrap each animated part in a neutral pivot. The regular drive animation
  // still controls its original node, with no incremental changes to its pose.
  function pivot(node){
    const holder=new T.Group(), parent=node.parent
    const i=parent.children.indexOf(node)
    parent.add(holder)
    holder.add(node)
    parent.children.splice(parent.children.indexOf(holder),1)
    parent.children.splice(i,0,holder)
    return {node,holder,parent,i}
  }
  function unwrap({node,holder,parent,i}){
    holder.removeFromParent()
    parent.add(node)
    parent.children.splice(parent.children.indexOf(node),1)
    parent.children.splice(i,0,node)
  }
  function rotateAround(group,point,dx,dy,dz){
    group.position.copy(point).multiply(group.scale).applyQuaternion(group.quaternion).multiplyScalar(-1)
    group.position.add(point)
    group.position.x+=dx;group.position.y+=dy;group.position.z+=dz
  }

  function bind(model){
    const {wheels,head,driver}=model.userData
    const body=model.children[1], skins=[]
    model.traverse(o=>{if(o.isMesh)skins.push([o,o.geometry,o.material])})
    const main=pivot(body), face=pivot(head), tires=wheels.map(pivot)
    const bases=wheels.map(w=>w.position.clone())
    const extras=new T.Group(), items=new Map()
    model.add(extras)
    let skin=null
    function dress(source){
      if(source===skin)return
      skin=source
      for(let i=0;i<skins.length;i++){
        const [node,geometry,material]=skins[i]
        // Share immutable model buffers while keeping individual poses and
        // brake-light state. No per-frame cloning or material allocation.
        node.geometry=source?source.skins[i][1]:geometry
        node.material=source&&material.vertexColors?source.skins[i][2]:material
      }
      for(let i=0;i<4;i++)wheels[i].position.copy(source?source.bases[i]:bases[i])
    }
    function item(shape,x,y,z,unlit=false){
      let m=items.get(shape)
      if(!m){
        m=prop(shape,unlit);items.set(shape,m);extras.add(m)
      }
      m.visible=true;m.position.set(x,y,z)
      return m
    }
    function hide(){for(const m of items.values())m.visible=false}
    function release(){
      dress(null)
      extras.removeFromParent()
      unwrap(face)
      for(const tire of tires)unwrap(tire)
      unwrap(main)
    }
    return {model,skins,dress,release,hide,item,bases,main,face,tires,driver}
  }

  function pose(group,k,settings,time,solo,accessories){
    group.hide()
    const {item,main,face,tires}=group
    const t=time+k.id*.694, step=k.steer||0, speed=Math.min(1,Math.abs(k.speed||0)/30)
    const smash=clamp(k.impact||0), sway=(k.drift||0)*.135+step*.081
    const jelly=settings.physics===1, bounce=settings.physics===2, large=settings.head||0
    const monster=clamp((k.monster||0)*4), busted=clamp((k.cart||0)*5)
    const wind=clamp((k.fan||0)*2.8)*(k.fanDir||1),surf=clamp((k.wave||0)*3)
    const inflatable=clamp((k.duck||0)*5), wet=clamp((k.cloud||0)*5)
    const wobble=smash*cos((1-smash)*tau*1.23)
    const squish=jelly?(.036+.038*speed)*sin(8.5*t)-.29*wobble:
      bounce?-.36*wobble+.044*sin(t*11):-.069*smash
    const rise=monster*.342+surf*(.437+.053*sin(t*7))
    const hopping=bounce?(smash*.41+.09)*Math.abs(sin(8*t)):0
    const tilt=(jelly ? .052*sin(t*6)-sway*.57:0)-.149*wind+.044*sin(t*29)*busted+.103*sin(t*5)*surf
    const lifted=rise+hopping
    main.holder.position.y=lifted
    main.holder.rotation.set(surf*.052*cos(7*t),.073*smash*sin(t*24),tilt)
    main.holder.scale.set(1-.45*squish,1+squish,1-.29*squish)
    const size=large===2?1.89:large===1?1.47:1
    const hop=(size-1)*.533+(jelly ? .065*sin(t*9):0)+smash*.119
    const nod=smash*.236*sin(t*33)+(k.honk>0 ? .18:0)+wet*.093
    const alarm=k.spill>0 ? .412:0
    face.holder.rotation.set(nod,alarm+.27*wind+.117*busted*sin(13*t),
      (size-1)*.029*sin(t*4)+wobble*.29+wind*.294-.124*(k.spill>0?1:0))
    face.holder.scale.set(size*(1-squish*.144),size*(1+squish*.197),size)
    rotateAround(face.holder,face.node.position,wind*.137,hop,0)

    for(let i=0;i<tires.length;i++){
      const {node,holder}=tires[i], radius=node.position.y-.003
      const bad=i===3?busted:0, s=i%2?1:-1
      const zoom=1+monster*(i<2 ? .92:.99)
      holder.scale.set(1+.43*monster,zoom,zoom)
      holder.rotation.set(0,bad*.36*sin(19*t),bad*(-.7+.51*sin(26*t)))
      rotateAround(holder,node.position,s*.286*monster+.16*bad,
        lifted-.342*monster+radius*(zoom-1)+bad*.079*cos(23*t),0)
    }
    const chin=lifted+(1.705+hop)*(1+squish)
    const center=-tilt*1.71+wind*.137
    if(large===2){
      const ring=item(satellites,center,chin+.115,0)
      ring.rotation.set(.334,1.11*t,-.244,'ZXY')
    }
    if(smash>.09||k.spin>0||k.lightning>0){
      const flash=item(stars,center,chin+size*.678,.06,true)
      flash.rotation.set(.235,t*7,.124)
      flash.scale.setScalar(size*Math.min(1,.41+smash*2+(k.spin>0||k.lightning>0?1:0)))
    }
    if((k.spill>0||k.cart>0||k.reverse>0||k.panic>0||k.fan>0)){
      const sweat=item(distress,center,chin+.168*sin(t*16),0)
      sweat.scale.setScalar(size)
    }
    if(k.honk>0){
      const beep=item(alarms,center,chin-.111*size,.206,true)
      beep.scale.setScalar(size*(1.49+.21*sin(t*34)))
    }

    if(accessories&&settings.cargo){
      const clock=time/(solo?4:7.5), cycle=Math.floor(clock), phase=clock-cycle
      const x=(solo?-1.205:-.99)-.162*monster-.108*inflatable
      const y=lifted+1.013+.248*monster+.031*sin(t*9)+.18*smash
      const rear=solo ? .537 : .92
      item(luggage,x,y,rear)
      const load=item(loads[cycle%3],x,y,rear)
      const change=Math.min(1,Math.min(phase,1-phase)*17)
      load.scale.setScalar(.57+.43*change)
      load.rotation.set(.09*sin(4*t)+.255*wobble,
        .32*sin(t*1.48)+(1-change)*pi,.099*cos(4.55*t)-sway+.35*wind+.23*wobble)
    }
    if(accessories&&settings.passenger){
      const x=1.264+.302*inflatable+.27*monster, y=lifted+.827+.31*inflatable+.025*sin(5*t)
      const z=.194
      const upset=k.spill>0, bob=.024*sin(6.5*t)+.03*smash
      item(sidecar,x,y,z).rotation.z=tilt*.286
      const bear=item(princess,x,y+.473+bob,z)
      const yaw=solo?pi-.34:-.235
      bear.rotation.set((solo?-.076:-.258)+.083*cos(t*4),yaw+(upset?-.34+.083*sin(t*27):.159*sin(t*2.61)),
        upset ? .192*sin(t*29):sway*.44+.103*sin(4*t),'YXZ')
      const emotion=item(upset?annoyed:happy,x,bear.position.y,z)
      emotion.quaternion.copy(bear.quaternion)
      if(upset){
        const drops=item(spills,x,y+.372,z)
        drops.position.set(.228,-.087,.192).applyQuaternion(bear.quaternion).add(bear.position)
        const f=(2.4-k.spill)%1
        drops.position.y+=.39*sin(pi*f)
        drops.scale.setScalar(.8+.4*sin(9*t));drops.rotation.y=t*5
      }
    }
    if(inflatable){
      const y=lifted+.606+.054*sin(t*4)
      const ring=item(duck,0,y,0)
      ring.scale.set(1+.148*monster,1,1+.098*monster)
      ring.rotation.z=tilt*.32
      const beak=item(duckHead,-.743,y+.074,-1.093-.179*monster)
      beak.rotation.set(.149*sin(t*5),.197+.365*cos(t*3),.16*sin(t*3.41))
    }
    if(busted){
      const wheel=tires[3].node.position
      item(axle,wheel.x+.105+.28*monster,lifted+wheel.y,wheel.z)
      const sparks=item(sparking,1.015+.28*monster,lifted-.334*monster+.049,.934,true)
      sparks.scale.z=.61+.317*sin(t*39)
      sparks.rotation.z=.332*sin(t*27)
    }
    if(surf){
      const deck=item(board,0,.279+.054*sin(t*7),0)
      deck.rotation.set(.028*sin(t*7),.084*sin(t*5),.109*sin(t*5))
      const wash=item(water,0,.146,0)
      wash.scale.set(1+.057*sin(11*t),.838+.173*cos(7*t),1)
      const drops=item(spray,0,.22,.137*cos(17*t),true)
      drops.scale.y=.82+.258*sin(t*13)
    }
    if(wet){
      // Offset to one side of the head, leaving the vanishing point clear.
      const x=-.85-.204*large+.161*sin(3*t), y=chin+.861+size*.558
      const storm=item(cloud,x,y,.092)
      storm.rotation.z=.135*sin(4*t)
      if(k.lightning>0)item(lightning,x,y-.089,.149,true).rotation.z=.11*sin(63*t)
      const rain=item(shower,x,y-.162-((t*2.825)%1)*.416,.094,true)
      rain.rotation.y=.073*t
    }
    if(wind){
      const streaks=item(rushingWind,wind*(.4+1.84*((time*4)%1)-1.234),lifted,0,true)
      streaks.scale.x=Math.sign(wind)
    }
  }

  window.ChaosKarts=function ChaosKarts(scene){
    const slots=new Map()
    let crest=null
    function reset(){
      for(const state of slots.values())state.release()
      slots.clear()
      if(crest){crest.removeFromParent();crest=null}
    }
    function update(race,karts,time,dt){
      if(!race?.karts?.length){reset();return}
      // Studio previews pass a new sparse index object, retaining their model.
      for(const [id,entry] of slots)if(karts[id]!==entry.model){
        reset()
        break
      }
      const settings=race.chaos||{}, solo=race.karts.length===1
      for(const k of race.karts){
        const model=karts[k.id]
        if(model&&!slots.has(k.id))slots.set(k.id,bind(model))
      }
      const duplicate=race.identity>0?(slots.get(0)||slots.get(race.me?.id)):null
      for(const k of race.karts){
        const state=slots.get(k.id)
        if(!state)continue
        state.dress(duplicate===state?null:duplicate)
        pose(state,k,settings,time,solo,!duplicate&&(k===race.me||k.player||solo))
      }
      if(!solo&&race.wave>0&&Number.isFinite(race.waveS)&&window.track){
        if(!crest){crest=prop(breaker);scene.add(crest)}
        const p=track.at(race.waveS)
        crest.position.set(p.x,p.y,p.z)
        crest.rotation.set(p.pitch,p.angle,0,'YXZ')
        crest.scale.y=(1+.106*sin(time*10))*clamp(race.wave*2)
        crest.visible=true
      }else if(crest)crest.visible=false
    }
    return {update,reset}
  }
})()
