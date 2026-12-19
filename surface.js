// Five tileable road paintings. The texture stays fixed to the road as the
// camera moves. Per-corner wear and reflected light follow the centre line.
(function(){
  'use strict'
  const T=THREE,pi=Math.PI
  const clamp=v=>Math.max(0,Math.min(1,v))
  const TAU=pi*2
  let seed=97
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
  function wash(c,x,y,w,h,stops){
    const grad=c.createLinearGradient(x,y,x+w,y)
    stops.forEach(([v,color])=>grad.addColorStop(v,color))
    c.fillStyle=grad;c.fillRect(x,y,w,h)
  }
  function spray(c,w,h,amount){
    const im=c.getImageData(0,0,w,h)
    for(let i=0;i<im.data.length;i+=4){
      const ink=(rand()+rand()-.96)*amount
      im.data[i]+=ink;im.data[i+1]+=ink;im.data[i+2]+=ink
    }
    c.putImageData(im,0,0)
  }
  function bolt(c,x,y,r){
    for(const [off,rad,col] of [[1,r+1,'#ffffff70'],[0,r,'#23214490'],[-.55,r*.63,'#ebe7cfcb']]){
      c.beginPath();c.arc(x,y+off,rad,0,TAU);c.fillStyle=col;c.fill()
    }
  }
  function daubs(c,w,h,n){
    for(let i=0;i<n;i++){
      const x=w*rand(),y=h*rand(),r=rand()**3*31+1
      c.fillStyle=rand()<.5?'#4542750c':'#ffefc40d'
      c.beginPath();c.ellipse(x,y,r*.2,r,rand()*.33-.25,0,TAU);c.fill()
    }
  }
  function asphalt(c,w,h){
    c.fillStyle='#858295';c.fillRect(0,0,w,h)
    daubs(c,w,h,1300)
    for(let i=0;i<12500;i++) {
      c.fillStyle=i%3?'#302c521a':'#fff4c32f'
      c.fillRect(rand()*w,rand()*h,rand()*3+1,rand()*4+1)
    }
    wash(c,0,0,w,h,[[0,'#473761a1'],[.15,'#43397214'],[.5,'#ffdcbc12'],[.85,'#78334608'],[1,'#473761b8']])
  }
  function planks(c,w,h) {
    c.fillStyle='#693e42';c.fillRect(0,0,w,h)
    for(let j=0;j<16;j++){
      const v=j*64
      const cuts=[0,205+Math.floor(rand()*208),619+Math.floor(rand()*206),w]
      for(let k=0;k<3;k++){
        const x=cuts[k],end=cuts[k+1],d=end-x
        c.fillStyle=['#ce8752','#d79661','#d89256','#cb8256','#cc8655','#de9e63'][Math.floor(rand()*6)]
        c.fillRect(x+1,v+1,d-2,62)
        c.fillStyle='#ffda88';c.fillRect(x+1,v+1,d-2,2.3)
        c.fillStyle='#86433d77';c.fillRect(x+1,v+60,d-2,3)
        for(let i=0;i<23;i++){
          const y=v+4+rand()*55,p=x+2+rand()*d*.54
          c.strokeStyle=i%2?'#8f46422b':'#ffda892e';c.lineWidth=rand()*2.4
          c.beginPath();c.moveTo(p,y);c.bezierCurveTo(p+12,y+3,p+d*.31,y-5,p+rand()*(end-p),y);c.stroke()
        }
        if(rand()>.42){
          const u=x+d*.45,vv=v+14+rand()*30
          for(let t=1;t<4;t++){
            c.beginPath();c.ellipse(u,vv,13*t,3*t,0,0,TAU)
            c.strokeStyle='#913e393a';c.lineWidth=1.5;c.stroke()
          }
        }
        for(const u of [x+9,end-9])for(const z of [v+13,v+50])bolt(c,u,z,3)
      }
    }
    for(const u of [54,958]){
      c.fillStyle='#50343eaa';c.fillRect(u-2,0,17,h)
      c.fillStyle='#f9ca6c';c.fillRect(u,0,12,h)
      for(let y=16;y<h;y+=48)bolt(c,u+6,y,3.8)
    }
  }
  function stone(c,w,h){
    c.fillStyle='#3d3d70';c.fillRect(0,0,w,h)
    for(let j=0;j<16;j++)for(let i=-1;i<8;i++){
      const x=i*128+(j%2)*64,y=j*64
      c.fillStyle=['#696b9c','#686995','#7177a6','#636b9a','#676a9c'][Math.floor(rand()*5)]
      c.beginPath();c.moveTo(x+7,y+1);c.lineTo(x+120,y+1);c.lineTo(x+127,y+8);c.lineTo(x+127,y+58)
      c.lineTo(x+122,y+63);c.lineTo(x+6,y+63);c.lineTo(x+1,y+56);c.lineTo(x+1,y+7);c.fill()
      c.fillStyle='#c5f7ff6b';c.fillRect(x+7,y+1,114,2.2)
      c.fillStyle='#28247270';c.fillRect(x+7,y+60,114,3)
    }
    daubs(c,w,h,900)
    wash(c,0,0,w,h,[[0,'#49e5ff70'],[.19,'#883fcc22'],[.5,'#43378c00'],[.86,'#5347f622'],[1,'#ac6aff7a']])
  }
  function slots(c,w,h,neon){
    c.fillStyle=neon?'#38305c':'#628cb7';c.fillRect(0,0,w,h)
    wash(c,0,0,w,h,[[0,'#05054690'],[.1,'#36357308'],[.44,'#d9fcff10'],[.91,'#33285f14'],[1,'#26225770']])
    for(let y=0;y<h;y+=256){
      c.fillStyle=neon?'#af72ed4d':'#233b6eaa';c.fillRect(0,y,w,3)
      c.fillStyle=neon?'#997ae770':'#c0dafa';c.fillRect(0,y+3,w,2)
      for(let k of [0,1]){
        c.save();if(k){c.translate(w,0);c.scale(-1,1)}
        const rim=neon?k?'#ff40db':'#12f6ff':'#ffce27'
        c.fillStyle='#161d49';c.fillRect(0,y,58,256)
        c.fillStyle=rim;c.fillRect(8,y+7,29,242)
        c.fillStyle='#fff6d9';c.fillRect(8,y+7,4,242)
        if(neon){
          c.strokeStyle=rim;c.lineWidth=3
          c.beginPath();c.moveTo(76,y);c.lineTo(76,y+144);c.lineTo(120,y+188);c.lineTo(120,y+236);c.stroke()
          c.fillStyle=rim;c.beginPath();c.arc(120,y+236,5,0,TAU);c.fill()
        }else{
          for(const v of [38,108,178]){
            c.fillStyle='#304370';c.fillRect(16,v+y,12,36)
          }
          for(const v of [20,236])bolt(c,76,y+v,6)
        }
        c.restore()
      }
    }
  }
  function paintRoad(kind){
    const tex=kartArt.texture(1024,1024,(c,w,h)=>{
      const neon=kind===4
      if(kind<3)[asphalt,stone,planks][kind](c,w,h)
      else slots(c,w,h,neon)
      if(kind<3)for(const x of [0,w-1]){
        c.fillStyle='#ffdb86';c.fillRect(x===0?6:x-22,0,16,h)
        c.fillStyle='#fffbde';c.fillRect(x===0?6:x-22,0,8,h)
      }
      for(const x of [w/3,2*w/3]){
        c.fillStyle=neon?'#90c7ffad':kind===2?'#fff4c7c4':'#fff6dfbe'
        for(const y of [80,592]){
          c.fillRect(x-5,y,10,156)
          if(kind<3)for(let i=0;i<56;i++){
            c.fillStyle='#593c583b';c.fillRect(x-6+rand()*11,y+rand()*152,rand()*3,rand()*5)
          }
          c.fillStyle=neon?'#90c7ffad':kind===2?'#fff4c7c4':'#fff6dfbe'
        }
      }
      if(kind<3) {
        for(let j=0;j<380;j++){
          c.fillStyle='#f5d59180'
          c.fillRect(rand()>.5?Math.pow(rand(),3)*90:w-Math.pow(rand(),3)*90,rand()*h,rand()*4,rand()*5)
        }
      }
      spray(c,w,h,[15,9,10,3,5][kind])
    })
    tex.wrapT=T.RepeatWrapping
    return tex
  }
  function curb(kind){
    const tex=kartArt.texture(256,1024,(c,w,h)=>{
      const palette=[['#f44849','#fff5c9'],['#ff645e','#ffe84c'],['#ff54c6','#6efff8']][kind]
      for(let j=0;j<4;j++){
        const y=j*256
        c.fillStyle=palette[j%2];c.fillRect(0,y,w,256)
        c.fillStyle='#3d264574';c.fillRect(0,y,w,5)
        c.fillStyle='#fff9db94';c.fillRect(0,y+5,w,3)
        for(const x of [32,220])bolt(c,x,y+40,5)
        if(kind===0)daubs(c,w,h,118)
      }
      wash(c,0,0,w,h,[[0,'#361a5e55'],[.14,'#fde5c700'],[.5,'#ffecd554'],[.52,'#63234422'],[1,'#1d285577']])
      spray(c,w,h,kind===0?19:4)
    })
    tex.wrapT=T.RepeatWrapping
    return tex
  }
  window.paintCircuit=function(strip){
    const maps=[],curbs=[],roads=[]
    const env={theme:{value:0},late:{value:0}}
    const geometry=(mat,a,z)=>{
      const n=Math.ceil((z-a)*1.32)
      const m=strip(-7.5,7.5,0,0,null,n,a,z,mat,Math.round((z-a)/15))
      m.receiveShadow=true
      const g=m.geometry,t=[]
      for(let j=0;j<n;j++)for(let f of [0,0,1,1]){
        const s=a+(z-a)*(j+f)/n
        t.push(s,track.bend(s,12))
      }
      g.setAttribute('pathData',new T.Float32BufferAttribute(t,2))
      g.computeVertexNormals()
    }
    for(let part=0;part<3;part++){
      const mat=new T.MeshPhongMaterial({map:maps[part]=paintRoad(part),shininess:26,specular:0x292139})
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,env)
        shader.vertexShader='attribute vec2 pathData; varying vec2 road;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nroad=pathData;')
        shader.fragmentShader='varying vec2 road;uniform float theme;uniform float late;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
          float x=vMapUv.x-.5;
          float s=road.x;
          float edge=abs(x)*2.;
          float turn=smoothstep(.008,.032,abs(road.y));
          float lineDist=abs(x-clamp(road.y*6.3,-.325,.325)-.046*sin(.08*s));
          float tracks=1.-smoothstep(.002,.018,abs(lineDist-.055));
          float wear=.67*tracks+.4*(1.-smoothstep(.01,.143,lineDist));
          outgoingLight*=1.-turn*wear*(theme<.5?.19:.064);
          outgoingLight*=1.-.26*smoothstep(.85,1.,edge);
          float cave=smoothstep(363.,384.,s)*(1.-smoothstep(446.,466.,s));
          float lamp=smoothstep(746.,799.,s)*(1.-smoothstep(914.,967.,s));
          float shine=pow(max(0.,.5+.5*cos(s*.62+.5*sin(s*1.4))),3.);
          vec3 glow=vec3(.52,.16,1.);
          if (x<0.) glow=vec3(.08,.69,1.);
          outgoingLight+=cave*(.05+.29*shine)*edge*edge*glow;
          outgoingLight+=lamp*(.12+.88*late)*vec3(.99,.39,.095)*(.14+shine)*pow(edge,3.)*.5;
          if(theme>1.5){
            outgoingLight+=vec3(.08,.012,.12)*(.33+shine)*edge;
            outgoingLight+=mix(vec3(.02,.91,1.),vec3(1.,.04,.5),step(0.,x))*pow(edge,6.)*(.23+shine*.21);
            outgoingLight+=.48*diffuseColor.rgb;
          }
          #include <opaque_fragment>`)
      }
      roads.push(mat)
      for(const [start,end] of [[[0,373],[459,693],[912,track.length]],[[373,459]],[[693,912]]][part])geometry(mat,start,end)
    }
    const lip=new T.MeshBasicMaterial({map:curbs[0]=curb(0),side:T.DoubleSide})
    for(const sign of [-1,1]){
      strip(7.49*sign,8.79*sign,.006,.115,null,1200,0,track.length,lip,128)
    }
    let last=0
    return (mode,phase)=>{
      env.late.value=Math.max(0,phase-1)
      if(last===mode)return
      last=mode
      env.theme.value=mode
      lip.map=curbs[mode]??(curbs[mode]=curb(mode))
      roads.forEach((mat,i)=>{
        const t=mode===0?i:mode+2
        mat.map=maps[t]??(maps[t]=paintRoad(t))
        mat.shininess=mode===0?26:53
        mat.specular.setHex([0x292139,0x5966a6,0xb15adc][mode])
      })
    }
  }
})()
