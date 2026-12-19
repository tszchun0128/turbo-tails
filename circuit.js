(function () {
  'use strict'
  const T=THREE, PI=Math.PI, L=track.length
  const basic=(color,other={})=>new T.MeshBasicMaterial({color,...other})
  const enamel=(color,other={})=>new T.MeshPhongMaterial({color,shininess:28,...other})
  function texture(w,h,draw) {
    const c=document.createElement('canvas'); c.width=w;c.height=h
    draw(c.getContext('2d'),w,h)
    const tex=new T.CanvasTexture(c)
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
    return tex
  }
  function mesh(parent,geometry,material,x=0,y=0,z=0) {
    const m=new T.Mesh(geometry,material)
    m.position.set(x,y,z);parent.add(m);return m
  }
  function place(obj,s,x=0,y=0,angle=0) {
    const p=track.at(s,x)
    obj.position.set(p.x,p.y+y,p.z)
    obj.rotation.set(p.pitch,p.angle+angle,0,'YXZ')
    return obj
  }
  function checker(c,w,h,n,colors=['#fff','#132648']) {
    const size=h/n
    for(let i=0;i<w/size;i++)for(let j=0;j<n;j++) {
      c.fillStyle=colors[(i+j)%2];c.fillRect(i*size,j*size,Math.ceil(size),Math.ceil(size))
    }
  }
  function chevron(c,x,y,w,h) {
    c.beginPath();c.moveTo(x,y)
    c.lineTo(x+w*.5,y+h*.48);c.lineTo(x+w*.5,y+h)
    c.lineTo(x,y+h*.52);c.lineTo(x-w*.5,y+h);c.lineTo(x-w*.5,y+h*.48)
    c.fill()
  }
  // A seamless wash of hand-shaped cloud banks. The two masks describe
  // pigment density and highlights so the same sky can pick up sunset light.
  function cloudMask() {
    let n=7217
    const random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
    const tex=texture(2048,512,(c,w,h)=>{
      c.fillStyle='#000';c.fillRect(0,0,w,h)
      function stroke(x,y,r,hue,angle=0,depth=.04) {
        c.fillStyle=hue
        for(let dx=-w;dx<=w;dx+=w){
          if(x+dx+r<0||x+dx-r>w)continue
          c.beginPath();c.ellipse(x+dx,y,r,r*depth,angle,0,2*PI);c.fill()
        }
      }
      for(let i=0;i<80;i++){
        const r=12+random()**2*122, x=w*random(),y=165+random()*286
        stroke(x,y,r,'#ffff0022',-.064,.02+random()*.042)
        for(let j=0;j<8;j++)stroke(x+random()*26,y+random()*14,r*.7,'#ffff0014',-.068,.011)
      }
      for(let i=0;i<19;i++){
        const r=43+random()*101,x=(i+random())*w/19,y=450-r*.3-random()*100
        const lobes=[]
        for(let j=0;j<12;j++){
          const f=j/11-.5,dx=f*r*1.65
          const up=(1-2*Math.abs(f))*r*.33
          lobes.push([x+dx,y-up*(.45+random()*.7)+random()*9,(.11+.12*random())*r+up*.53])
        }
        stroke(x,y,r*1.11,'#ffe300',-.04,.105)
        for(let j=0;j<3;j++)for(const [u,v,d] of lobes)
          stroke(u+j*4,v+j*d*.23,d*(1-j*.075),['#ffff00','#ffb300','#ff5600'][j],0,.88)
        for(let j=0;j<17;j++)stroke(x+r*(random()-.5),y+r*.16*random(),r*random()*.9,'#ff5f0090',-.018,.048)
        for(let j=0;j<75;j++){
          const u=x+r*(random()-.5)*2.4,v=y+(.76-random())*r*.66
          stroke(u,v,6+random()*23,'#fff00022',-.086,.02+random()*.043)
        }
      }
    })
    tex.colorSpace=T.NoColorSpace;tex.wrapS=T.RepeatWrapping
    return tex
  }
  function buildCircuit(scene) {
    const sky=mesh(scene,new T.SphereGeometry(700,36,20),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,uniforms:{phase:{value:0},theme:{value:0},wind:{value:0},skyline:{value:cloudMask()}},
      vertexShader:'varying vec3 dir; void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:`varying vec3 dir;
      uniform float phase,theme,wind;
      uniform sampler2D skyline;
      void main(){
        vec3 d=normalize(dir);
        float h=max(0.,d.y), u=atan(d.x,-d.z)*.15915494;
        float dusk=max(0.,phase-1.), gold=min(1.,phase);
        vec3 c=mix(vec3(.94,.975,.884),vec3(.335,.827,.96),smoothstep(-.052,.27,h));
        c=mix(c,vec3(.085,.411,.852),smoothstep(.135,.79,h));
        if(theme>.5)c=mix(vec3(.51,.99,1.),vec3(.04,.52,1.),smoothstep(-.09,.54,h));
        vec3 peach=mix(vec3(1.,.821,.51),vec3(1.,.414,.427),smoothstep(.0,.31,h));
        peach=mix(peach,vec3(.34,.246,.801),smoothstep(.23,.77,h));
        vec3 twilight=mix(vec3(1.,.49,.652),vec3(.37,.188,.663),smoothstep(-.04,.38,h));
        twilight=mix(twilight,vec3(.048,.058,.267),smoothstep(.26,.78,h));
        c=mix(mix(c,peach,gold),twilight,dusk);
        vec3 starCell=floor(d*263.);
        float star=fract(sin(dot(starCell,vec3(37.1,49.3,76.77)))*38411.33);
        float glitter=smoothstep(.99775,1.,star)*smoothstep(.07,.4,h)*.78;
        if(theme>1.5){
          vec3 horizon=mix(vec3(1.,.536,.697),vec3(1.,.201,.427),gold);
          vec3 zenith=mix(vec3(.323,.133,.816),vec3(.154,.053,.477),gold);
          c=mix(horizon,zenith,smoothstep(.023,.41,h));
          c=mix(c,vec3(.039,.057,.239),.76*dusk+.12*smoothstep(.38,.72,h));
          c+=glitter*.42;
        }
        c+=glitter*dusk;
        vec3 light=normalize(vec3(-.49,.53-phase*.22,-.87));
        float sun=max(dot(d,light),0.);
        if(theme<.5){
          vec2 uv=vec2(u*2.+wind,h*1.19+.04);
          vec2 cloud=texture2D(skyline,uv).rg;
          vec3 shadow=mix(vec3(.766,.88,.963),vec3(.97,.497,.574),gold);
          shadow=mix(shadow,vec3(.398,.183,.557),dusk);
          vec3 rim=mix(vec3(1.,.997,.898),vec3(1.,.851,.554),gold);
          rim=mix(rim,vec3(.987,.467,.718),dusk);
          c=mix(c,mix(shadow,rim,cloud.g),cloud.r*.91*smoothstep(.012,.088,h));
        }
        if(theme>1.5){
          float stripe=step(.15,sin(d.y*256.))+smoothstep(light.y-.044,light.y+.023,h);
          float disc=smoothstep(.977,.978,sun)*min(1.,stripe);
          c+=pow(sun,17.)*vec3(.55,.12,.08);
          c=mix(c,mix(vec3(1.,.132,.35),vec3(1.,.96,.478),smoothstep(-.115,.104,d.y-light.y)),disc);
        }else{
          c+=vec3(.68,.54,.255)*(pow(sun,11.)*.35+pow(sun,91.)*.38+smoothstep(.994,.995,sun));
        }
        gl_FragColor=vec4(pow(max((c+.055)/1.055,vec3(0.)),vec3(2.4)),1.);
        #include <colorspace_fragment>
      }`
    }))
    sky.frustumCulled=false;sky.renderOrder=-100
    scene.fog=new T.Fog(0xb7eeff,65,360)
    // Ribbons are sampled from the same curve as the tyre contact points.
    const xyz=[],colors=[],indices=[]
    function strip(left,right,h1,h2,color,n=800,start=0,end=L,mat=null,reps=1) {
      const vertices=mat?[]:xyz, idx=mat?[]:indices, uv=[]
      const point=(s,x,h,c,u,v)=>{
        const p=track.at(s,x)
        vertices.push(p.x,p.y+h,p.z)
        if(mat) uv.push(u,v)
        else colors.push(c.r,c.g,c.b)
      }
      for(let i=0;i<n;i++) {
        const t=start+i/n*(end-start),e=start+(i+1)/n*(end-start)
        const c=mat?null:new T.Color(typeof color==='function'?color(i,t):color)
        const k=vertices.length/3
        point(t,left,h1,c,0,i/n*reps);point(t,right,h2,c,1,i/n*reps)
        point(e,right,h2,c,1,(i+1)/n*reps);point(e,left,h1,c,0,(i+1)/n*reps)
        idx.push(k,k+1,k+2,k,k+2,k+3)
      }
      if(mat) {
        const g=new T.BufferGeometry()
        g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(idx)
        g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
        return mesh(scene,g,mat)
      }
    }
    const paint=paintCircuit(strip)
    const rails=[]
    for(const sign of [-1,1]) {
      const rail=i=>i%20<10?0x0c9ec7:0xe5f6ff
      const start=colors.length
      strip(sign*8.76,sign*8.76,-.3,.18,0x224878)
      strip(sign*8.76,sign*8.76,.18,.61,rail)
      strip(sign*8.76,sign*8.93,.61,.76,i=>rail(i)===0x0c9ec7?0x3ee8ef:0xffffff)
      strip(sign*8.93,sign*9.19,.76,.76,0xffffff)
      strip(sign*9.19,sign*9.19,.76,-.22,0x2364a7)
      rails.push([start,colors.length])
    }
    const check=texture(1024,128,(c,w,h)=>checker(c,w,h,4))
    strip(-7.5,7.5,.016,.016,null,4,-.94,.94,basic(0xffffff,{map:check}))
    for(const [s,x] of Race.grid) {
      strip(x-1.58,x+1.58,.02,.02,0xfff7d7,1,s+1.25,s+1.41)
      for(const d of [-1,1])strip(x+d*1.58,x+d*1.45,.02,.02,0xfff7d7,2,s+.3,s+1.4)
    }
    const pad=texture(256,256,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,0,h)
      g.addColorStop(0,'#ff2829');g.addColorStop(.48,'#ff7900');g.addColorStop(1,'#ffdb00')
      c.fillStyle='#fff';c.fillRect(0,0,w,h);c.fillStyle=g;c.fillRect(6,6,w-12,h-12)
      c.fillStyle='#fffad2'; for(let i=0;i<3;i++) chevron(c,128,18+73*i,182,87)
    })
    const padMat=basic(0xffffff,{map:pad})
    for(const [s,x] of Race.pads)strip(x-2,x+2,.025,.025,null,6,s-2,s+2,padMat)
    const lane=texture(256,512,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,0)
      for(const [v,color] of [[0,'#24fa94'],[.15,'#087d7e'],[.5,'#114366'],[.85,'#087d7e'],[1,'#24fa94']])g.addColorStop(v,color)
      c.fillStyle=g;c.fillRect(0,0,w,h)
      c.fillStyle='#afff8e'
      for(let i=0;i<4;i++)chevron(c,w/2,i*128+6,167,108)
      c.fillStyle='#ffffff';c.fillRect(8,0,6,h);c.fillRect(w-14,0,6,h)
    })
    const gate=basic(0xffffff,{map:lane})
    lane.wrapT=T.RepeatWrapping
    for(const [s,x,len] of Race.shortcuts||[[160,5.65,34],[557,-5.65,26]]) {
      strip(x-1.55,x+1.55,.028,.028,null,12,s-4,s+2,gate)
      for(const side of [-1,1]) {
        const u=x+side*1.54
        strip(u-.08,u+.08,.018,.018,i=>i%4<2?0xafff46:0x0bcfab,40,s+2,s+len)
      }
      for(let t=5;t<len;t+=5)strip(x-.65,x+.65,.028,.028,null,5,s+t,s+t+2,gate)
    }
    const ramp=texture(512,512,(c,w,h)=>{
      c.fillStyle='#1b3d71';c.fillRect(0,0,w,h)
      c.fillStyle='#18dfff';c.fillRect(22,0,w-44,h)
      c.fillStyle='#1a8dfa'
      for(let i=0;i<6;i++) c.fillRect(40,i*86+6,w-80,76)
      c.fillStyle='#fff'; for(let i=0;i<3;i++)chevron(c,256,36+145*i,300,145)
      c.fillStyle='#ffdf15';for(let i=0;i<8;i++)for(const j of [2,492])c.fillRect(j,i*64,18,36)
    })
    const rampMat=basic(0xffffff,{map:ramp,side:T.DoubleSide})
    for(const [s,x] of Race.jumps)strip(x-3.15,x+3.15,.022,1.04,null,1,s-3.2,s+2.5,rampMat)
    // Bends are signed, so each arrow sits on the outside of its corner.
    for(const [s,d] of [[106,1],[162,1],[216,1],[266,-1],[298,-1],[347,1],[402,1],[466,1],[558,-1],[604,1],[656,1],[714,1],[802,-1],[835,-1],[882,1],[920,1]]) {
      for(const n of [-6,0,6]) {
        const mid=s+n, outer=-8.85*d
        strip(outer,outer,.63,2.62,0x102d55,6,mid-2.95,mid+2.95)
        strip(outer+d*.015,outer+d*.015,2.58,2.68,0xffbf16,5,mid-2.95,mid+2.95)
        for(let i=-1;i<=1;i++) {
          const center=mid+i*1.84
          const arrow=(h,h2,a,b)=>{
            const a1=track.at(center+a,outer+d*.05), b1=track.at(center+b,outer+d*.05)
            const a2=track.at(center+a+.73,outer+d*.05), b2=track.at(center+b+.73,outer+d*.05)
            const k=xyz.length/3
            for(const [p,y] of [[a1,h],[a2,h],[b2,h2],[b1,h2]]){xyz.push(p.x,p.y+y,p.z);colors.push(1,.74,.015)}
            indices.push(k,k+1,k+2,k,k+2,k+3)
          }
          arrow(.9,1.62,-.77,.03);arrow(1.62,2.34,.03,-.77)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices)
    mesh(scene,g,basic(0xffffff,{vertexColors:true,side:T.DoubleSide}))
    const arch=new T.Group(); scene.add(arch);place(arch,0)
    const cube=new T.BoxGeometry(),navy=enamel(0x13386a),white=enamel(0xfff9ec),yellow=enamel(0xffbc09),red=enamel(0xff3543),aqua=enamel(0x00cbbd)
    function box(parent,x,y,z,w,h,d,mat,rot=0) {
      const b=mesh(parent,cube,mat,x,y,z);b.scale.set(w,h,d);b.rotation.z=rot;return b
    }
    for(const dir of [-1,1]) {
      const x=dir*8.82
      box(arch,x,3.7,0,.82,8,.94,navy)
      box(arch,x,1.9,0,1.3,3.9,1.46,white)
      box(arch,x,1.47,0,1.35,1.08,1.49,red)
      box(arch,x,4,0,1.14,.5,1.2,yellow)
      box(arch,x*.87,6,0,.57,3.9,.6,white,-dir*.82)
      box(arch,x,7.25,0,1.42,2.31,1.52,red)
      box(arch,x,8.45,0,1.55,.32,1.59,white)
      box(arch,x,9.82,0,.12,2.7,.13,navy)
      box(arch,x+1,10.52,0,2,1.25,.11,dir>0?aqua:yellow)
    }
    box(arch,0,7.24,0,16.85,2.22,1.2,navy)
    box(arch,0,8.43,0,16.6,.23,1.34,yellow)
    box(arch,0,6.12,0,16.6,.14,1.34,white)
    const banner=texture(2048,256,(c,w,h)=>{
      checker(c,w,h,4,['#ffffff','#162344'])
      c.fillStyle='#12346b'
      c.beginPath();c.moveTo(330,h);c.lineTo(415,0);c.lineTo(1718,0);c.lineTo(1633,h);c.fill()
      c.font='italic 900 181px Rubik';c.textAlign='center';c.textBaseline='middle'
      c.fillStyle='#fff';c.fillText('TURBO',746,142)
      c.fillStyle='#ffdd19';c.fillText('TAILS',1352,142)
    })
    const bannerMat=basic(0xffffff,{map:banner})
    for(const d of [-1,1])mesh(arch,new T.PlaneGeometry(16.5,2.02),bannerMat,0,7.26,d*.611).rotation.y=d===1?0:PI
    const lights=[]
    box(arch,0,5.56,0,4.5,1.09,.82,navy)
    for(let i=0;i<3;i++)lights.push(mesh(arch,new T.SphereGeometry(.39,16,10),basic(0x234463),(i-1)*1.42,5.56,.4))
    // Trackside flags and pennants.
    const poles=new T.InstancedMesh(cube,white,28),flags=new T.InstancedMesh(cube,white,28)
    let ix=0
    const dummy=new T.Object3D()
    for(const s of [-52,-42,-32,-22,-12,12,22,32,42,174,333,541,772,878])for(const d of [-1,1]) {
      place(dummy,s,9.37*d,2.52);dummy.scale.set(.103,5.3,.103);dummy.updateMatrix();poles.setMatrixAt(ix,dummy.matrix)
      place(dummy,s+.52,9.37*d,4.02);dummy.scale.set(.09,2.24,1.21);dummy.updateMatrix();flags.setMatrixAt(ix,dummy.matrix)
      flags.setColorAt(ix,new T.Color([0xf63950,0xffcb11,0x00ddcf,0x1683fb][ix%4]));ix++
    }
    scene.add(poles,flags)
    const fireworks=new T.Group();scene.add(fireworks)
    const sparks=[]
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6, pos=[],rgb=[]
      const tint=new T.Color([0xffb760,0x63faff,0xff7791,0xfdfbc8][j%4])
      for(let i=0;i<94;i++){
        const phi=i*2.39996,u=i/47-1,r=Math.sqrt(1-u*u)
        const len=i%3===0?.62:1
        pos.push(len*r*Math.cos(phi),len*u,len*r*Math.sin(phi))
        const color=i%5?tint:new T.Color(0xffffff)
        rgb.push(color.r,color.g,color.b)
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
      const m=new T.Points(geo,new T.PointsMaterial({size:1.1,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
      m.position.set(140+189*Math.sin(a),45,190*Math.cos(a));fireworks.add(m);sparks.push(m)
    }
    const coloring=g.getAttribute('color')
    const railPaint=[0x224878,0x0c9ec7,0xe5f6ff,0x3ee8ef,0xffffff,0x2364a7].map((col,i)=>[
      new T.Color(col),
      new T.Color([0x823649,0xfe5552,0xffae1a,0xff9396,0xfff1b9,0xb84528][i]),
      new T.Color([0x210f50,0x4a257b,0x213079,0xf95fd6,0x5eefff,0x40247a][i])])
    const railIds=new Uint8Array(coloring.count)
    for(const [a,b] of rails)for(let i=a;i<b;i+=3){
      railIds[i/3]=railPaint.findIndex(([c])=>c.r===colors[i]&&c.g===colors[i+1]&&c.b===colors[i+2])
    }
    let mode=-1
    function daylight(t,phase,env=Bay.defaults) {
      paint(env.road,phase)
      if(mode!==env.road){
        mode=env.road
        for(const [a,b] of rails)for(let i=a/3;i<b/3;i++){
          const c=railPaint[railIds[i]][mode]
          coloring.setXYZ(i,c.r,c.g,c.b)
        }
        coloring.needsUpdate=true
      }
      sky.material.uniforms.phase.value=phase
      sky.material.uniforms.wind.value=t*.00079
      sky.material.uniforms.theme.value=env.lighting
      fireworks.visible=env.life&&phase>1.44
      if(fireworks.visible)sparks.forEach((m,i)=>{
        const q=(t*.37+i*.379)%1
        m.visible=q<.75
        m.position.y=36+10*(i%3)-q*q*16
        m.scale.setScalar((1-Math.pow(1-q,4))*19)
        m.material.opacity=Math.max(0,1-q*1.34)*Math.min(1,(phase-1.44)*2)
      })
    }
    return {sky,lights,daylight}
  }
  Object.assign(window,{buildCircuit,place,kartArt:{basic,enamel,mesh,texture}})
})()
