// Sunbeam Bay. The beach, reefs and moving foam share one water surface.
// Positive shore distances are on land, negative ones extend out to sea.
(() => {
  'use strict'
  const T=THREE, tau=2*Math.PI

  // A repeating atlas of two ripple fields, a cellular caustic and the reef
  // silhouette. Mipmaps keep the reflections quiet at the horizon.
  function waveAtlas(random) {
    const size=256, pixels=new Uint8Array(size*size*4)
    const field=Float32Array.from({length:64*64},random)
    const read=(x,z)=>field[(z&63)*64+(x&63)]
    const smooth=x=>x*x*(3-2*x)
    function noise(x,y,n,k) {
      x*=n;y*=n
      const a=x|0,b=y|0,f=smooth(x-a),g=smooth(y-b)
      const x0=a+k,x1=(a+1)%n+k,y1=(b+1)%n
      return (read(x0,b)*(1-f)+read(x1,b)*f)*(1-g)+(read(x0,y1)*(1-f)+read(x1,y1)*f)*g
    }
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=i/size,y=j/size,k=(j*size+i)*4
      const r=noise(x,y,8,23), g=noise(x,y,8,37)
      pixels[k]=255*(.65*r+.35*noise(x,y,24,0))
      pixels[k+1]=255*(.68*g+.32*noise(x,y,32,30))
      pixels[k+3]=255*(.54*noise(x,y,5,42)+.24*noise(x,y,11,30)+.13*noise(x,y,27,1)+.09*noise(x,y,64,0))
      const u=x*10+.83*r,v=y*10+.89*g
      let nearest=9,second=9
      for(let a=(u|0)-1;a<=(u|0)+1;a++)for(let b=(v|0)-1;b<=(v|0)+1;b++){
        const dx=u-a-.1-.8*read((a+10)%10,(b+10)%10)
        const dz=v-b-.1-.8*read((a+10)%10+13,(b+10)%10)
        const d=dx*dx+dz*dz
        if(d<nearest){second=nearest;nearest=d}
        else if(d<second)second=d
      }
      pixels[k+2]=255/(1+88*(second-nearest)**2)
    }
    const tex=new T.DataTexture(pixels,size,size)
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.magFilter=T.LinearFilter
    tex.minFilter=T.LinearMipmapLinearFilter
    tex.generateMipmaps=true;tex.needsUpdate=true
    return tex
  }

  const waterVertex=`
    attribute float shore;
    varying vec3 world;
    varying float depth;
    uniform float time;
    void main(){
      depth=-shore;
      world=position;
      float swell=sin(dot(position.xz,vec2(.34,.24))+time*1.74)*.116
                 +sin(dot(position.xz,vec2(-.26,.51))+time*2.12)*.064;
      world.y+=swell*smoothstep(0.,5.,depth)*(1.-smoothstep(27.,43.,depth));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
    }`

  const waterFragment=`
    uniform float time,phase,late;
    uniform int style;
    uniform sampler2D atlas;
    varying vec3 world;
    varying float depth;
    void main(){
      vec2 p=world.xz;
      vec3 ray=world-cameraPosition;
      float distanceToEye=length(ray);
      ray/=distanceToEye;
      float dusk=min(phase,1.);
      float detail=1.-smoothstep(65.,200.,distanceToEye);
      vec4 swell=texture2D(atlas,p*.013+time*vec2(.006,.004));
      vec2 shift=(swell.rg-.5)*.048;
      vec4 a=texture2D(atlas,p*vec2(.018,.037)+shift+vec2(-.013,.026)*time);
      vec4 b=texture2D(atlas,p.yx*vec2(.049,-.027)+vec2(.014,.007)*time-shift*.66);
      vec4 reef=texture2D(atlas,p*.011+shift*.35+.011*(b.rg-.5));
      float mottling=.6*a.r+.4*b.g;
      float flow=mottling-.5;
      float shoal=depth+min(1.,depth*.15)*(swell.a-.5)*12.;
      float deep=smoothstep(9.,44.,shoal);
      float lagoon=smoothstep(0.,16.,shoal);
      float sunset=4.*late*(1.-late);
      float lit=1.-.46*late;
      vec3 shallow=vec3(.47,1.,.835), pool=vec3(.035,.80,.814), sea=vec3(.029,.425,.82);
      vec3 lace=vec3(.96,1.,.957);
      if(style==1){
        shallow=vec3(.54,1.,.95); pool=vec3(.04,.779,.98);sea=vec3(.125,.454,.95);
        lagoon=floor(lagoon*5.+.5)/5.;deep=floor(deep*6.+.5)/6.;
      }else if(style==2){
        shallow=vec3(.08,.94,.95); pool=vec3(.024,.37,.77);sea=vec3(.165,.061,.44);
        lace=vec3(.32,1.,1.);
      }
      vec3 col=mix(mix(shallow,pool,lagoon),sea,deep);

      // Sand channels and coral terraces under a refracting sheet of water.
      float clear=smoothstep(.9,5.,depth)*(1.-smoothstep(20.,40.,depth))*detail;
      float ledge=reef.a+.12*reef.g+.035*b.r;
      float rock=smoothstep(.605,.652,ledge), shelf=smoothstep(.52,.58,ledge);
      float light=smoothstep(.39,.88,.64*a.b+.57*b.b);
      float island=smoothstep(.58,.72,reef.r)*rock;
      if(style==0) {
        col+=clear*(shelf*vec3(-.045,-.105,-.085)+rock*vec3(.02,-.113,-.077));
        col+=clear*(island*vec3(.19,.15,.025)+(1.-smoothstep(.12,.28,ledge))*vec3(.12,.075,-.03));
        col+=clear*vec3(.148,.122,.109)*(.36*(a.b+b.b)+.68*light);
        col+=vec3(.14,.235,.155)*flow+vec3(.069,.126,.073)*(reef.g-.5);
      } else if(style==1) {
        col+=.064*floor((mottling-.48)*5.+.5);
        col+=clear*(.104*smoothstep(.56,.62,b.b)-.088*rock);
      } else {
        col+=vec3(.06,.43,.31)*flow+vec3(.123,-.11,.16)*shelf*clear;
        col+=vec3(.44,.14,.37)*light*detail;
      }
      // Fresnel tint, soft sky reflections and a broken path of sunlight.
      float grazing=pow(1.-abs(ray.y),3.);
      vec3 sky=mix(vec3(.43,.88,1.),vec3(1.,.603,.39),dusk);
      sky=mix(sky,vec3(.75,.31,.672),late);
      col*=mix(vec3(1.),vec3(.64,.57,.92),late);
      col=mix(col,sky,(.10+.22*dusk)*grazing*(1.+flow));
      vec2 sun=normalize(vec2(-.54,-.6));
      float angle=dot(ray.xz,sun)+.16*flow;
      float path=smoothstep(.85,1.04,angle);
      float dazzle=smoothstep(.53,.79,mottling);
      float glint=smoothstep(.71,.87,.54*a.g+.46*b.r)*detail;
      float streak=smoothstep(.671,.712,mottling)*detail;
      vec3 sunlight=mix(vec3(1.,.982,.84),vec3(1.,.534,.192),dusk);
      sunlight=mix(sunlight,vec3(1.,.293,.57),late);
      if(style==2)sunlight=vec3(1.,.126,.665);
      col+=sunlight*path*(.093+.22*dusk+.62*dazzle+.14*sunset);
      col+=glint*vec3(.35,.28,.224)*lit+streak*mix(vec3(.33,.29,.205),sunlight,path)*lit;
      // Shore break and following curl run towards the exact clipped waterline.
      float edge=.67+.29*sin(1.96*time+5.*swell.r)+.95*flow;
      float foam=1.-smoothstep(edge,edge+.195,depth);
      float curl=fract(.235*depth+time*.238+.18*(swell.g-.5)+.19*flow);
      float white=1.-smoothstep(.033,.145,abs(curl-.5));
      float wash=white*(1.-smoothstep(.9,7.6,depth))*(.45+.55*smoothstep(.19,.62,a.r+b.b));
      foam=max(foam,max(wash,a.b*(1.-smoothstep(.55,2.85,depth))));
      lace=mix(lace,vec3(.76,.832,1.),.64*late);
      col=mix(col,lace,foam);
      // Keep the distant water saturated until just below the sky line.
      float haze=smoothstep(79.,388.,distanceToEye);
      col=mix(col,sky,.81*haze);
      gl_FragColor=vec4(pow(max((col+.055)/1.055,vec3(0.)),vec3(2.4)),1.);
      #include <colorspace_fragment>
    }`

  function horizon(geometry){
    geometry.computeBoundingBox()
    const {min,max}=geometry.boundingBox
    // Ring only. Nothing overlaps the coastline, even on shallow camera angles.
    const points=[min.x,0,max.z, max.x,0,max.z, max.x,0,min.z, min.x,0,min.z,
      -600,-.12,600, 900,-.12,600, 900,-.12,-600, -600,-.12,-600]
    const ring=new T.BufferGeometry(),triangles=[]
    for(let a=0;a<4;a++) {
      const b=(a+1)%4
      triangles.push(a,a+4,b+4,a,b+4,b)
    }
    ring.setAttribute('position',new T.Float32BufferAttribute(points,3))
    ring.setAttribute('shore',new T.Float32BufferAttribute(new Float32Array(8).fill(-64),1))
    ring.setIndex(triangles)
    return ring
  }

  // Hulls, cabin glazing, billowing sails and pennants use a single mesh per
  // vessel. Local +z points forwards so every boat follows its own tangent.
  function yacht(accent,motor) {
    const xyz=[],color=[]
    const ivory=0xfff9e8,navy=0x144375,lemon=0xffd535
    function tri(a,b,c,tint) {
      const s=new T.Color(tint)
      xyz.push(...a,...b,...c)
      for(let i=0;i<3;i++)color.push(s.r,s.g,s.b)
    }
    function quad(a,b,c,d,tint){tri(a,b,c,tint);tri(a,c,d,tint)}
    function cabin(x,y,z,w,h,d,top,tint){
      const ring=(a,l)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j])=>[x+i*w*a,y+l,z+j*d*a])
      const a=ring(1,0),b=ring(top,h)
      for(let i=0;i<4;i++)quad(a[i],a[(i+1)%4],b[(i+1)%4],b[i],tint)
      quad(...b,tint)
    }
    const rings=[[-.6,.54,navy],[.18,.86,navy],[.44,.94,accent],[1.05,1,ivory],[1.27,1,accent]]
    const bow=[[-1.35,-4.37],[-1.71,-1.2],[-1.36,2.94],[0,5.4],[1.36,2.94],[1.71,-1.2],[1.35,-4.37]]
    const edge=(i,j)=>[bow[i][0]*rings[j][1],rings[j][0]+.025*Math.max(0,bow[i][1])**1.8,bow[i][1]*rings[j][1]]
    for(let i=0;i<bow.length;i++) {
      const n=(i+1)%bow.length
      for(let j=1;j<rings.length;j++)
        quad(edge(i,j-1),edge(n,j-1),edge(n,j),edge(i,j),rings[j][2])
      tri(edge(i,4),edge(n,4),[0,1.27,0],ivory)
    }
    if(motor) {
      cabin(0,1.27,-.27,1.38,.77,2.65,.98,ivory)
      cabin(0,2.04,-.43,1.31,1.05,2.19,.81,navy)
      cabin(0,3.09,-.43,1.24,.2,1.93,1,accent)
      for(const sign of [-1,1]) {
        cabin(sign*1.17,1.32,-1,.062,1.83,.094,.87,ivory)
        cabin(sign*.68,.34,-4.43,.46,1.28,.38,.93,navy)
      }
      cabin(0,3.2,-.41,.092,1.9,.081,1,ivory)
      tri([0,5.1,-.4],[0,4.11,-.4],[.69,4.24,-2.49],lemon)
    } else {
      cabin(0,1.27,.3,.92,.57,1.76,.73,ivory)
      cabin(0,1.41,-.09,.89,.26,1.13,.88,navy)
      cabin(0,1.27,0,.097,10.97,.095,.79,ivory)
      cabin(0,2.18,-2,.076,.11,2.6,1,navy)
      tri([0,12.22,0],[0,11.07,0],[.45,11.56,-2.71],0xff4349)
      for(const sign of [-1,1]) {
        const point=(t,u)=>[1.27*Math.sin(u*Math.PI)*(1-t),2.39+t*(sign>0?7.81:9.1),sign*(.22+4.48*u*(1-t))]
        const strips=sign<0?[ivory,accent,lemon,ivory,ivory,accent,accent]:[accent,accent,ivory,accent,ivory,ivory,ivory]
        for(let j=0;j<7;j++)for(let k=0;k<5;k++) {
          const a=j/7,b=(j+1)/7,u=k/5,v=(k+1)/5
          quad(point(a,u),point(b,u),point(b,v),point(a,v),strips[j])
        }
      }
    }
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    mesh.setAttribute('color',new T.Float32BufferAttribute(color,3))
    mesh.computeVertexNormals()
    return mesh
  }

  const routes=[
    [[-44,-112],[-56,-56],[-68,-30],[-42,23],[-36,-20],[-40,-71]],
    [[14,-181],[75,-184],[69,-214],[57,-221],[39,-192]],
    [[127,-164],[168,-177],[211,-149],[166,-137]],
    [[254,-155],[307,-161],[310,-104],[290,-121]],
    [[341,-58],[354,-7],[323,38],[314,21],[322,-40]],
    [[281,48],[264,41],[274,99],[284,136],[316,149],[294,120],[273,78]],
    [[145,182],[174,201],[214,183],[253,158],[262,139],[274,154],[266,176],[220,190],[184,213],[146,207]],
    [[48,138],[70,145],[111,148],[136,181],[112,171],[84,155],[42,164]],
    [[-43,96],[-53,113],[-73,144],[-90,127],[-68,110]]
  ]
  function regatta(scene,uniforms) {
    const fleet=new T.Group()
    fleet.name='Sailboats and launches'
    scene.add(fleet)
    const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
    const colors=[0xff3c5c,0xff7732,0xffc221,0xf94b9a,0x3879ff,0x06c78f]
    const boats=[]
    const segments=18
    routes.forEach((points,i)=>{
      const curve=new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),true)
      const length=curve.getLength()
      const motor=i===0||i===3||i===5||i===8
      const samples=curve.getSpacedPoints(Math.ceil(length))
      // Store each normal next to a metre of its route. The wakes follow
      // the path the boats have already travelled, even on a tight turn.
      samples.pop()
      const normal=samples.map((p,k)=>{
        const q=samples[(k+1)%samples.length],r=samples[(k+samples.length-1)%samples.length]
        const v=new T.Vector3().subVectors(q,r).normalize()
        return new T.Vector3(v.z,0,-v.x)
      })
      for(let j=0;j<(length>210?2:1);j++) {
        const obj=new T.Mesh(yacht(colors[(i+3*j)%colors.length],motor&&!j),material)
        const scale=j ? .84 : 1
        obj.scale.setScalar(scale);fleet.add(obj)
        boats.push({obj,scale,samples,normal,offset:i*.316+j*.5,speed:(motor?8.3:3.65)+.19*i})
      }
    })
    const count=(segments+1)*2
    const xyz=new T.BufferAttribute(new Float32Array(count*boats.length*3),3)
    xyz.setUsage(T.DynamicDrawUsage)
    const uv=[],faces=[]
    for(let i=0;i<boats.length;i++)for(let j=0;j<=segments;j++) {
      const k=i*count+2*j
      uv.push(-1,j/segments,1,j/segments)
      if(j)faces.push(k-2,k,k+1,k-2,k+1,k-1)
    }
    const ribbons=new T.BufferGeometry()
    ribbons.setAttribute('position',xyz)
    ribbons.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    ribbons.setIndex(faces)
    const trails=new T.Mesh(ribbons,new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,uniforms,
      vertexShader:`
        varying vec2 coord;
        void main(){
          coord=uv;
          gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform float time,late;
        uniform int style;
        uniform sampler2D atlas;
        varying vec2 coord;
        void main(){
          vec4 n=texture2D(atlas,vec2(coord.x*.23,coord.y*.86-time*.23));
          float v=coord.y,u=abs(coord.x);
          float ripple=1.-smoothstep(.01,.21,abs(u-.76+(n.r-.5)*.32));
          float spray=(.27+.57*n.b)*smoothstep(.06,.24,v)*(1.-smoothstep(.18,.74,u));
          float opacity=(spray+ripple*(.37+.84*n.g))*smoothstep(0.,.19,v)*(1.-smoothstep(.31,1.,v));
          vec3 tint=style==2?vec3(.14,1.,1.):vec3(.91,1.,.95);
          gl_FragColor=vec4(tint,opacity*(1.-.25*late));
          #include <colorspace_fragment>
        }`
    }))
    trails.frustumCulled=false;trails.renderOrder=1;fleet.add(trails)
    const center=new T.Vector3(),across=new T.Vector3()
    return (time,show)=>{
      fleet.visible=show
      if(!show)return
      boats.forEach(({obj,scale,samples,normal,offset,speed},i)=>{
        const n=samples.length
        const u=(time*speed+offset*n)%n
        for(let j=0;j<=segments;j++){
          const t=j/segments,progress=(u-(t*23-2)*scale+n)%n
          const a=Math.floor(progress),b=(a+1)%n
          center.lerpVectors(samples[a],samples[b],progress-a)
          across.lerpVectors(normal[a],normal[b],progress-a).normalize()
          const width=(.92+t*6.96)*scale
          for(let side=0;side<2;side++) {
            const w=side?width:-width
            xyz.setXYZ(i*count+2*j+side,center.x+across.x*w,.207,center.z+across.z*w)
          }
        }
        const a=Math.floor(u),b=(a+1)%n
        obj.position.lerpVectors(samples[a],samples[b],u-a)
        obj.position.y=.126*Math.sin(time*2+i)
        across.lerpVectors(normal[a],normal[b],u-a)
        obj.rotation.set(-.054+.045*Math.sin(time*2.76+i),Math.atan2(-across.z,across.x),
          .085*Math.cos(time*1.72+i),'YXZ')
      })
      xyz.needsUpdate=true
    }
  }

  function sparkles(geometry,uniforms,random) {
    const {position,shore}=geometry.attributes
    const vertices=[]
    for(let i=0;i<position.count;i++) {
      if(shore.getX(i)>-3.1 || random()>.14) continue
      vertices.push(position.getX(i),.21,position.getZ(i))
    }
    const points=new T.BufferGeometry()
    points.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    const glints=new T.Points(points,new T.ShaderMaterial({
      uniforms,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      vertexShader:`
        uniform float time;
        varying float gleam;
        void main(){
          float phase=dot(position.xz,vec2(3.401,1.976));
          float pulse=sin(time*2.9+phase)*sin(time*.93+phase*2.);
          vec3 p=position+vec3(.64*sin(phase+time),0.,.28*cos(phase-time));
          vec4 eye=modelViewMatrix*vec4(p,1.);
          gleam=smoothstep(.55,.99,pulse)*(1.-smoothstep(99.,201.,-eye.z));
          gl_Position=projectionMatrix*eye;
          gl_PointSize=clamp(gleam*980.*projectionMatrix[1][1]/max(-eye.z,1.),1.,48.);
        }`,
      fragmentShader:`
        uniform int style;
        varying float gleam;
        void main(){
          vec2 p=abs(gl_PointCoord*2.-1.);
          float glow=max(0.,1.-length(p));
          float star=(1.-smoothstep(.0,.105,min(p.x,p.y)))*glow;
          float shine=.27*glow*glow+star;
          gl_FragColor=vec4(style==2?vec3(.61,.885,1.):vec3(1.,1.,.91),shine*gleam);
        }`
    }))
    glints.renderOrder=2
    return glints
  }

  window.buildBayWater=function(scene,track,{waterGeometry}) {
    let state=734
    const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
    const uniforms={time:{value:0},phase:{value:0},late:{value:0},style:{value:0},atlas:{value:waveAtlas(random)}}
    const ocean=new T.ShaderMaterial({uniforms,vertexShader:waterVertex,fragmentShader:waterFragment})
    const near=new T.Mesh(waterGeometry,ocean),far=new T.Mesh(horizon(waterGeometry),ocean)
    near.name='Sunbeam shallows';far.name='Open ocean'
    near.renderOrder=far.renderOrder=1
    scene.add(near,far,sparkles(waterGeometry,uniforms,random))
    const sail=regatta(scene,uniforms)
    return (time,late=0,env={})=>{
      uniforms.time.value=time
      uniforms.style.value=env.water||0
      uniforms.phase.value=env.phase??late*2
      uniforms.late.value=late
      sail(time,env.life!==false)
    }
  }
})()
