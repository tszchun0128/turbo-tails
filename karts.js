// Turbo Tails • original toy racers. Each independently moving part is one indexed mesh.
(() => {
  'use strict';
  const T = THREE, PI = Math.PI, TAU = 2 * PI;
  const ink = '#141733', rubber = '#26263c', leather = '#532134', ivory = '#fff4cf',
    gold = '#ffb112', sun = '#ffdf49', snow = '#fffaff', steel = '#b6cbe0';
  const styles = [
    // shell, recesses, racing trim, fur, lower face, paw & ear tips, ears
    ['#ff2421','#b61124',gold,'#ff791c','#fff1cf','#6c2824','#ff9180'],
    ['#00c9f2','#047bb3','#ff467d','#6af9e4','#e2fffa','#02a6b2','#ff99bc'],
    ['#9de529','#32931f','#ff8e1e','#fffbeb','#fffaf1','#28273a','#764853'],
    ['#9748ff','#542485','#4dfdf9','#c492ff','#fff1ff','#7744b3','#ff9ab2'],
    ['#ff7818','#cd3c12','#11e7e7','#ffe440','#fff6a5','#fe7916','#ff9e23'],
    ['#2862f9','#282692',sun,'#d48e4a','#ffd69d','#75342b','#a75435']
  ];
  const cache = new Map();
  const rgb = c => {
    if(cache.size>1024)cache.clear();
    if (!cache.has(c)) cache.set(c, new T.Color(c));
    return cache.get(c);
  };
  // A single tile of actual brush dabs, laid down in overlapping passes.
  // The first two channels describe pigment and value. The last carries
  // dry bristles. The tile is shared by every Painted model and thumbnail.
  let brushMap;
  function brushStrokes(){
    if(brushMap)return brushMap;
    const size=256, data=new Uint8Array(size*size*4);
    let seed=27135;
    const pick=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    for(let p=0;p<data.length;p+=4){
      data[p]=data[p+1]=128;
      data[p+2]=255*pick();data[p+3]=255;
    }
    for(let pass=0;pass<3;pass++){
      const n=[175,350,500][pass];
      for(let i=0;i<n;i++){
        const x0=pick()*size,y0=pick()*size,a=(pick()-.51)*.985,cs=Math.cos(a),sn=Math.sin(a);
        const length=(.56+pick()*.9)*[38,24,13][pass],width=(.5+pick()*.9)*[12,6,3.8][pass];
        const value=pick()*234+10,hue=pick()*225+13,amount=[.96,.73,.49][pass];
        for(let t=-width;t<width;t+=.677){
          const span=length*Math.sqrt(1-(t/width)**2);
          const opacity=amount*(.72+.27*pick()),left=-span*(.8+pick()*.33),right=span*(.79+pick()*.38);
          const bristle=pick()*91+31;
          for(let k=left;k<right;k+=.73){
            const tx=Math.floor(x0+k*cs-t*sn)&255;
            const ty=Math.floor(y0+k*sn+t*cs+.083*k*k/length)&255;
            const p=(ty*size+tx)*4;
            data[p]+=(value-data[p])*opacity;
            data[p+1]+=(hue-data[p+1])*opacity;
            data[p+2]=bristle+pick()*114;
          }
        }
      }
    }
    brushMap=new T.DataTexture(data,size,size);
    brushMap.wrapS=brushMap.wrapT=T.RepeatWrapping;
    brushMap.magFilter=T.LinearFilter;brushMap.minFilter=T.LinearMipmapLinearFilter;
    brushMap.generateMipmaps=true;brushMap.needsUpdate=true;
    return brushMap;
  }

  // Surface data is packed into four bytes per vertex. The separate coat,
  // metal, luminous trim and paint channels let glass, skin, tyres, chrome
  // and enamel share one draw call on each moving part.
  const finishHeader=`
    varying vec4 kartFinish;
    varying vec3 kartPoint;
  `;
  const toyShade=`
    vec3 eyeDir=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
    vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
    vec3 bounce=inverseTransformDirection(reflect(-eyeDir,normal),viewMatrix);
    float coat=kartFinish.x;
    float metalness=kartFinish.y;
    float glow=kartFinish.z;
    float colorcoat=kartFinish.w;
    float edge=1.-clamp(dot(normal,eyeDir),0.,1.);
    float rim=edge*edge*(.44+.56*edge);
    float y=bounce.y;
    float sky=smoothstep(-.075,.185,y);
    float key=clamp(dot(bounce,vec3(-.432,.789,-.432)),0.,1.);
    float fill=clamp(dot(bounce,vec3(.539,.668,.512)),0.,1.);
    // The reflection is procedural so it moves with the turntable, driver
    // and camera. Two long studio panels create the characteristic stripes.
    float panel=y+.12*bounce.x-.183*bounce.z;
    #if __VERSION__ >= 300
      float footprint=fwidth(panel);
    #else
      float footprint=.03;
    #endif
    float fine=1.-smoothstep(.06,.235,footprint);
    float strip=(1.-smoothstep(.017,.089,abs(panel-.522)))*
                smoothstep(-.29,.03,bounce.x*bounce.z);
    float strip2=(1.-smoothstep(.011,.038,abs(panel-.402)))*
                smoothstep(-.18,.15,bounce.x*bounce.z);
    float keySpot=smoothstep(.964,.999,key)+.47*smoothstep(.992,.997,key);
    float fillSpot=smoothstep(.96,.992,fill);
    vec3 lamp=vec3(1.,.904,.717)*keySpot+vec3(.61,.883,1.)*fillSpot*.78;
    lamp=lamp*(.55+.45*fine)+vec3(.81,.951,1.)*(.39*strip+.185*strip2)*fine;
    // Cool reflected sky, deep lacquer on side faces and a narrow warm
    // horizon. These lights are intentionally broad at gameplay scale.
    float horizon=(1.-smoothstep(.01,.115,abs(y-.038)))*fine;
    vec3 pearl=mix(vec3(.04,.021,.059),vec3(.133,.263,.517),sky);
    pearl+=vec3(1.,.813,.647)*horizon*.296;
    vec3 metalSky=mix(vec3(.042,.058,.12),vec3(.284,.533,.843),sky)
                  +.83*horizon+vec3(.62,.51,.433)*smoothstep(.24,.89,-y);
    vec3 base=outgoingLight;
    vec3 enamel=base*(.71+.194*sky+.16*nWorld.y)+diffuseColor.rgb*(.102+.127*max(0.,y));
    vec3 sheen=enamel+pearl*(.041+.394*rim)+lamp*(.498+.287*rim);
    sheen+=vec3(.236,.434,.684)*rim*(.51+.42*nWorld.y);
    vec3 toy=mix(base,sheen,coat);
    toy=mix(toy,metalSky*.81+base*.344+lamp,metalness);
  `;
  const paintedShade=`
    // Pigment coordinates follow each moving part, including the wheels.
    // Angled projections keep bristles visible from all sides and overhead.
    vec3 p=kartPoint;
    vec2 u=vec2(.82*p.x-.54*p.z+.27*p.y,.97*p.y-.34*p.x-.68*p.z);
    vec2 v=vec2(.78*p.z+.3*p.x-.46*p.y,.88*p.x+.62*p.y-.15*p.z);
    vec3 dab=texture2D(brushPigment,u*1.25).rgb-.5;
    vec3 dry=texture2D(brushPigment,v*2.2+.237).rgb-.5;
    float pressure=dot(dab,vec3(.51,.074,.217))+dot(dry,vec3(.113,.082,.135));
    vec3 paper=vec3(.99,.873,.667), wash=vec3(.182,.171,.47);
    vec3 viewDir=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
    float edge=1.-clamp(dot(normal,viewDir),0.,1.);
    float lit=dot(inverseTransformDirection(normal,viewMatrix),vec3(-.52,.806,-.27));
    float lightBand=smoothstep(.441,.515,lit+.7*pressure);
    float shineBand=smoothstep(.844,.931,lit+.5*pressure);
    float border=smoothstep(.473,.833,edge-pressure*.44);
    vec3 painted=outgoingLight*(.832+.173*lightBand+pressure);
    painted+=mix(wash,paper,lightBand)*(.042+.062*shineBand+.023*dab.y);
    painted+=vec3(.041,-.021,.061)*(dab.y+.27*dry.y);
    painted=mix(painted,painted*.64+wash*.063,border*.73);
    float tooth=smoothstep(.292,.493,dab.z+dry.z*.21);
    painted+=paper*(.041*tooth+.043*max(pressure,0.));
    outgoingLight=mix(outgoingLight,painted,.42+.58*kartFinish.x);
  `;
  const neonShade=`
    // Dark tinted enamel next to luminous, pinstriped accent pieces. The
    // pale centre and saturated outer rim also work with dark trim colors.
    vec3 pigment=diffuseColor.rgb;
    vec3 tube=pigment/max(.04,max(max(pigment.r,pigment.g),pigment.b));
    tube=mix(vec3(.036,.724,1.),tube,step(.045,max(max(pigment.r,pigment.g),pigment.b)));
    vec3 tracer=mix(vec3(.94,.044,.53),vec3(.055,.78,1.),smoothstep(-.19,.18,normal.x));
    vec3 night=toy*(vec3(.115,.114,.203)+.064*sky)+vec3(.008,.005,.029);
    night+=rim*(.68*tracer+.3*pigment)+lamp*.16;
    vec3 neon=mix(toy,night,colorcoat);
    vec3 ion=tube*1.69+vec3(.083,.081,.121)+pigment*.52+rim*.59;
    neon=mix(neon,ion,smoothstep(.021,.94,glow));
    outgoingLight=neon+tracer*rim*(.076+.177*coat);
  `;
  function paintMaterial(finish){
    const material=new T.MeshPhongMaterial({
      vertexColors:true,specular:finish===1?0x141422:0x474554,shininess:finish===1?22:65
    });
    material.name=['Toybox','Painted','Neon'][finish];
    material.customProgramCacheKey=()=> 'turbo-coat-'+finish;
    material.onBeforeCompile=shader=>{
      if(finish===1)shader.uniforms.brushPigment={value:brushStrokes()};
      shader.vertexShader='attribute vec4 surfaceMask;\n'+finishHeader+
        shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nkartPoint=position;kartFinish=surfaceMask;');
      const look=finish===1?paintedShade:toyShade+(finish===2?neonShade:'outgoingLight=toy;');
      shader.fragmentShader=(finish===1?'uniform sampler2D brushPigment;\n':'')+finishHeader+
        shader.fragmentShader.replace('#include <opaque_fragment>',look+'\n#include <opaque_fragment>');
    };
    return material;
  }
  const coatings=[0,1,2].map(paintMaterial);
  const plastic=coatings[0];
  const flat = new T.MeshBasicMaterial({vertexColors:true});
  const shadowPaint = new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1
  });
  const scratch = new T.Vector3();
  const signedPow = (x, p) => Math.sign(x) * Math.pow(Math.abs(x),p);

  // Model directly in the part's local coordinate system, preserving painted
  // surfaces and smooth normals without a scene node per detail.
  class Part {
    constructor(kind='body'){
      this.kind = kind;
      this.mask = [];
      this.xyz = []; this.norm = []; this.rgb = []; this.idx = [];
      this.frame = new T.Matrix4();
    }
    at(x, y, z, rx, ry, rz, draw){
      const prev = this.frame;
      const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));
      m.setPosition(x,y,z);
      this.frame = m.premultiply(prev);
      draw();
      this.frame = prev;
    }
    vertex(x,y,z,nx,ny,nz,c){
      scratch.set(x,y,z).applyMatrix4(this.frame);
      this.xyz.push(scratch.x,scratch.y,scratch.z);
      scratch.set(nx,ny,nz).transformDirection(this.frame);
      this.norm.push(scratch.x,scratch.y,scratch.z);
      const col = rgb(c.tone || c);
      this.rgb.push(col.r,col.g,col.b);
      const hard=c===chrome||c===steel||c===metal||c===darkSteel;
      const lens=c==='#fff9b7'||c==='#bffcff'||c==='#d8fbff'||c==='#ffe77d';
      const tyre=c===ink||c===rubber||c==='#37364a'||c==='#383853'||c==='#40435a';
      const chromeAmount=c===chrome?244:c===steel?203:c===metal?106:hard?52:0;
      let gloss=c.tone?251:hard?236:tyre?30:c===gold||c===sun?230:178;
      if(this.kind==='head'&&!c.tone&&!hard&&c!==gold&&c!==sun){
        gloss=c===ink?154:c==='#09438f'||c==='#194992'?226:68;
      }else if(this.kind==='eyes')gloss=96;
      else if(this.kind==='cloth'||this.kind==='tail')gloss=44;
      this.mask.push(gloss,chromeAmount,c.tube?Math.round(255*c.tube):lens?222:0,c.tone?255:0);
    }
    // Horizontal cross-sections [height, half-width, half-depth, x, z, paint].
    loft(c, rows, n=16, power=2){
      const start = this.xyz.length/3;
      for(let j=0; j<rows.length; j++){
        const [y, w, d, x=0, z=0, color=c] = rows[j];
        const a=rows[Math.max(0,j-1)], b=rows[Math.min(rows.length-1,j+1)];
        for(let i=0; i<n; i++){
          const t = TAU*i/n, u = signedPow(Math.cos(t),2/power), v = signedPow(Math.sin(t),2/power);
          const nx = signedPow(u,power-1)/Math.max(w,0.00001), nz = signedPow(v,power-1)/Math.max(d,0.00001);
          const rise = b[0]-a[0];
          const ny = -(nx*((b[1]-a[1])*u+(b[3]||0)-(a[3]||0)) + nz*((b[2]-a[2])*v+(b[4]||0)-(a[4]||0)));
          this.vertex(x+w*u,y,z+d*v,nx*rise,ny,nz*rise,color);
          if(j){
            const k=start+j*n+i, next=start+j*n+(i+1)%n;
            this.idx.push(k-n,k,next-n, next-n,k,next);
          }
        }
      }
    }
    ball(c,x,y,z,w,h,d,n=12,m=8,p=2){
      const rows=[];
      for(let i=0; i<=m; i++){
        const t=PI*(i/m-.5), s=signedPow(Math.cos(t),2/p);
        rows.push([y+h*signedPow(Math.sin(t),2/p),w*s,d*s,x,z]);
      }
      this.loft(c,rows,n,p);
    }
    // A hard-edged rounded box, or a cylinder with a bevel when p=2.
    box(c,x,y,z,w,h,d,r=.02,p=5,n=12){
      const a=Math.min(r,w*.65,h*.8,d*.65);
      this.loft(c,[
        [y-h,0,0,x,z],[y-h,w-a,d-a,x,z],[y-h+a,w,d,x,z],
        [y+h-a,w,d,x,z],[y+h,w-a,d-a,x,z],[y+h,0,0,x,z]
      ],n,p);
    }
    rod(c,a,b,r,n=8){
      const v=new T.Vector3(b[0]-a[0], b[1]-a[1], b[2]-a[2]);
      const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0), v.clone().normalize());
      const prev=this.frame;
      this.frame = new T.Matrix4().makeRotationFromQuaternion(q)
        .setPosition((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2).premultiply(prev);
      this.box(c,0,0,0,r,v.length()/2+.005,r,.012,2,n);
      this.frame = prev;
    }
    // Paint on a flat panel in its local XZ plane.
    decal(c,y,points){
      const start=this.xyz.length/3;
      for(const [x,z] of points) this.vertex(x,y,z,0,1,0,c);
      const tris=T.ShapeUtils.triangulateShape(points.map(v=>new T.Vector2(...v)),[]);
      for (const [a,b,d] of tris) this.idx.push(start+a,start+d,start+b);
    }
    mesh(material=plastic){
      const g = new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(this.norm,3));
      g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
      if(material===plastic)g.setAttribute('surfaceMask',new T.Uint8BufferAttribute(this.mask,4,true));
      g.setIndex(this.idx);
      return new T.Mesh(g,material);
    }
  }

  // A paint-matched strip that fades into the surrounding enamel. Only the
  // thin centre emits at full brightness, leaving a halo along either edge.
  function lightRail(b,k,y,half,core=.008,substrate=k.c){
    if(k.finish!==2)return;
    const base=substrate.tone?substrate:{tone:substrate}, tone=k.trim.tone;
    const rows=[
      [-4,base],[-2.2,{tone:mix(base.tone,tone,.32),tube:.24}],
      [-1,k.trim],[-.36,{tone:mix(tone,snow,.365),tube:1}],
      [.36,{tone:mix(tone,snow,.365),tube:1}],[1,k.trim],
      [2.2,{tone:mix(base.tone,tone,.32),tube:.24}],[4,base]
    ];
    for(let i=0;i<rows.length;i++){
      const [u,paint]=rows[i], f=b.xyz.length/3;
      b.vertex(core*u,y,-half,0,1,0,paint);
      b.vertex(core*u,y,half,0,1,0,paint);
      if(i)b.idx.push(f-2,f-1,f,f,f-1,f+1);
    }
  }
  function star(b,c,y,r,points=5){
    const path=[];
    for(let i=0;i<points*2;i++){
      const a=i*PI/points,d=r*(i%2 ? .48 : 1);
      path.push([Math.sin(a)*d,Math.cos(a)*d]);
    }
    b.decal(c,y,path);
  }
  // Slotted cap screws with a dark recess, bevel and polished head.
  function fastener(b,x,y,z,r){
    b.at(x,y,z,0,.595,0,()=>{
      b.loft(ink,[[0,r,r],[.005,r,r,0,0,metal],[.011,r*.78,r*.78,0,0,chrome],[.011,0,0,0,0,steel]],8);
      b.decal(darkSteel,.012,[[-r*.57,-r*.103],[r*.57,-r*.103],[r*.57,r*.103],[-r*.57,r*.103]]);
    });
  }

  // Retro block numerals on the nose cone.
  function raceNumber(b,num){
    const digits=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd'];
    const bars=[
      [0,1,.51,.15],[.455,.51,.155,.55],[.455,-.51,.155,.55],
      [0,-1,.51,.15],[-.455,-.51,.155,.55],[-.455,.51,.155,.55],[0,0,.5,.15]
    ];
    [0,num].forEach((digit,j)=>{
      bars.forEach(([x,y,w,h],i)=>{
        if(!digits[digit].includes('abcdefg'[i]))return;
        const pts=[[-w,-h],[w,-h],[w,h],[-w,h]].map(([u,v])=>[
          -.102*(u+x+(v+y)*.16+(j? 1:-1)*.81+(digit===1?-.36:0)),.103*(v+y)
        ]);
        b.decal(num===3?ivory:ink,.057+i*.0001,pts);
      });
    });
  }

  const sides=[-1,1], chrome='#dcf2ff', metal='#60749e', darkSteel='#354367';
  const mix=(a,b,t)=>'#'+rgb(a).clone().lerp(rgb(b),t).getHexString();
  const defaults=[
    [0,0,0],[2,0,2],[1,2,1],[3,1,0],[2,2,2],[0,1,1]
  ];
  function palette(id,custom){
    const body=custom.body??id, [wheels,livery,gear]=defaults[body];
    const c=custom.paint || styles[body][0], trim=custom.accent || styles[body][2];
    const col=rgb(c), brightness=.25*col.r+.65*col.g+.1*col.b;
    return {
      id,body,c:{tone:c},trim:{tone:trim,tube:1},
      finish:custom.finish===1||custom.finish===2?custom.finish:0,
      gear:custom.gear??gear,wheels:custom.wheels??wheels,livery:custom.livery??livery,
      deep:{tone:mix(c,'#110522',.72)},light:{tone:mix(c,snow,.34)},contrast:brightness>.61?ink:ivory
    };
  }

  // The tyre profile runs from the inside face to the bead and rim. Use a
  // different sidewall, tread and hub design on each replaceable wheel set.
  function makeWheel(front,s,kit){
    const {body,wheels:type,c,trim,deep}=kit;
    const chunky=type===1, retro=type===2, disc=type===3;
    const r=(front?[.321,.385,.328,.335]:[.377,.435,.383,.4])[type]
      + (body===5?(front?-.039:.044):0);
    const w=front?(body===5 ? .122 : .188):(chunky ? .24 : .222);
    const b=new Part('wheel'), tire=r-(chunky ? .028 : 0);
    b.at(0,0,0,0,0,-s*PI/2,()=>{
      const rows=[
        [-1,0,ink],[-1,.72,ink],[-.92,.89,rubber],[-.7,1,'#37364a'],
        [-.44,1,rubber],[-.36,.974,ink],[-.31,1,rubber],[.31,1,rubber],
        [.36,.974,ink],[.44,1,rubber],[.69,1,'#383853'],[.87,.95,rubber],
        [.944,.91,ink],[.964,.887,ink],[.965,.885,retro?ivory:chunky?rubber:trim],
        [.982,.837,retro?ivory:chunky?rubber:trim],[.984,.83,retro?ivory:ink],
        [1,.695,retro?ivory:ink],[1,.693,retro?ivory:steel],[1.024,.638,snow],
        [1.024,.598,retro?deep:steel],[1,.57,metal],[.963,.522,ink],[.962,0,rubber]
      ];
      b.loft(rubber,rows.map(([y,d,col])=>[w*y,tire*d,tire*d,0,0,col]),24);
      if(chunky){
        // Alternating trapezoidal lugs across the tread.
        for(let i=0;i<16;i++){
          b.at(0,0,0,0,TAU*i/16,0,()=>{
            b.loft(rubber,[
              [-.87*w,0,0,0,tire],[-.85*w,.047,.026,-.015,tire-.009],
              [.012,.05,.024,.023,tire+.001,'#40435a'],[.8*w,.047,.024,-.015,tire-.006],
              [.82*w,0,0,0,tire]
            ],6,4);
          });
        }
      }
      if(kit.finish===2){
        // Continuous illuminated bead on all four interchangeable rims.
        b.loft(trim,[
          [1.016*w,.755*tire,.755*tire,0,0,deep],
          [1.04*w,.733*tire,.733*tire,0,0,trim],
          [1.043*w,.702*tire,.702*tire,0,0,trim],
          [1.04*w,.666*tire,.666*tire,0,0,deep]
        ],32);
      }
      if(!retro&&!chunky){
        // Short, paired sidewall stamps and a valve cap.
        for(const sign of sides){
          for(let j=0;j<3;j++)b.at(0,0,0,0,sign*PI/2+(j-1)*.144,0,()=>{
            const y=w*1.009, col=j===1?ivory:trim;
            b.decal(col,y,[[-.025,.752*tire],[.001,.752*tire],[.018,.809*tire],[-.008,.809*tire]]);
          });
        }
        b.box(ink,0,w*1.048,-tire*.598,.015,.014,.018,.009,2,6);
      }
      if(retro){
        b.loft(chrome,[
          [.963*w,.598*r,.598*r,0,0,c],[1.01*w,.55*r,.55*r,0,0,c],
          [1.01*w,.412*r,.412*r,0,0,deep],[1.015*w,.395*r,.395*r,0,0,metal],
          [1.133*w,.336*r,.336*r,0,0,snow],[1.184*w,.248*r,.248*r,0,0,steel],
          [1.233*w,0,0,0,0,chrome]
        ],20);
        b.box(trim,0,1.219*w,0,.054,.007,.054,.005,2,12);
        star(b,ivory,1.219*w+.011,.037);
      }else{
        const count=chunky?6:disc?8:5;
        for(let i=0;i<count;i++){
          b.at(0,0,0,0,i*TAU/count,0,()=>{
            if(disc){
              b.decal(deep,w*1.032,[[-.024,.045],[.082,tire*.49],[-.049,tire*.61],[-.078,.079]]);
              b.decal(trim,w*1.042,[[-.017,.09],[.054,tire*.54],[.029,tire*.578],[-.043,.102]]);
              b.decal(snow,w*1.045,[[-.012,.107],[.054,tire*.54],[.047,tire*.548]]);
            }else{
              b.decal(chunky?steel:c,w*1.032,[[-.042,.045],[.036,.042],[.064,tire*.58],[-.027,tire*.61]]);
              b.decal(snow,w*1.035,[[.027,.045],[.036,.045],[.064,tire*.58],[.05,tire*.58]]);
              b.box(chunky?gold:chrome,0,w*1.054,.084,.014,.01,.014,.007,2,6);
              if(chunky)b.decal(trim,w*1.012,[[-.037,.74*tire],[.037,.74*tire],[.053,.829*tire],[-.021,.829*tire]]);
            }
          });
        }
        b.box(disc?trim:steel,0,w*1.048,0,.082,.018,.082,.013,2,12);
        b.box(disc?ink:gold,0,w*1.125,0,.055,.02,.055,.01,2,6);
        b.box(disc?snow:deep,0,w*1.218,0,.026,.012,.026,.008,2,8);
      }
    });
    const wheel=b.mesh();
    wheel.userData.radius=r;
    wheel.position.set(s*(front ? .808 : .781),r+.003,front?-.768:.781);
    return wheel;
  }

  function bolt(b,y,c,a,d){
    b.decal(c,y,[[-.15,1],[.78,1],[.168,.23],[.595,.23],[-.563,-1],[-.184,-.086],[-.687,-.086]].map(([x,z])=>[x*a,z*d]));
  }
  // Use the same painted motif over the hood, side skirts and rear deck.
  function graphics(b,kit,w,d,across=false){
    const {livery,trim,contrast}=kit;
    if(livery===3)return;
    const rect=(x0,x1,z0,z1,col,y=.004)=>{
      b.decal(col,y,[[x0*w,z0*d],[x1*w,z0*d],[x1*w,z1*d],[x0*w,z1*d]]);
    };
    if(livery===0){
      const a=across ? .31 : .42;
      rect(-a,a,-1,1,contrast);
      for(const s of sides)rect(s*(a+.08),s*(a+.178),-1,1,trim);
    }else if(livery===1){
      bolt(b,.005,contrast,w,d);
      b.at(.073*w,.004,0,0,0,0,()=>bolt(b,.005,trim,w*.785,d*.911));
      for(const s of sides){
        b.decal(trim,.005,[[s*w,.966*d],[s*.836*w,.966*d],[s*.964*w,-.423*d]]);
      }
    }else{
      const cols=across?2:4, rows=across?8:6, span=across ? .88 : .644;
      rect(-span,span,-1,1,trim,.002);
      for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
        const scale=span*.886;
        rect((2*i/cols-1)*scale,(2*(i+1)/cols-1)*scale,2*j/rows-1,2*(j+1)/rows-1,(i+j)%2?ink:ivory,.006);
      }
    }
  }
  function medallion(b,kit,x,y,z,size,angle=0){
    b.at(x,y,z,angle,0,0,()=>{
      b.box(kit.trim,0,.009,0,size*1.03,.018,size*.86,.011,2,24);
      b.box(kit.id===2?ink:ivory,0,.027,0,size*.93,.012,size*.764,.008,2,22);
      b.at(0,-.012,0,0,0,0,()=>raceNumber(b,kit.id+1));
    });
  }
  function headlamp(b,x,y,z,r,tilt=-1.37,glow='#fff9b7',ring=steel){
    b.at(x,y,z,tilt,0,0,()=>{
      b.loft(ink,[
        [-.076,0,0],[-.052,r*.94,r*.94],[-.012,r,r,0,0,ring],
        [.041,.949*r,.949*r,0,0,chrome],[.054,.796*r,.796*r,0,0,metal],
        [.061,.75*r,.75*r,0,0,glow],[.073,.545*r,.545*r,0,0,glow],[.083,0,0,0,0,snow]
      ],16);
      b.ball(snow,.265*r,.081,.23*r,.178*r,.009,.154*r,8,5);
      if(r>.09){
        for(const sign of sides)b.at(sign*r*.897,.046,0,0,0,-sign*.46,()=>{
          b.ball(metal,0,0,0,.013,.007,.013,7,4);
        });
        for(let j=-1;j<=1;j++){
          b.at(-.27*r+j*r*.168,.079,-.13*r,-.134,0,0,()=>{
            b.decal(ivory,.003,[[-.004,-.31*r],[.004,-.31*r],[.004,.32*r],[-.004,.32*r]]);
          });
        }
      }
    });
  }
  // The broad hood is built along Z. Flat paint panels sit exactly on each
  // section between the rounded edges, even when the nose changes pitch.
  function hood(b,kit,sections,width,badge,cap=.8){
    const {c,deep,light}=kit;
    b.at(0,0,0,PI/2,0,0,()=>{
      const rows=sections.map(([z,y,w,base,col])=>[z,w,(y-base)/2,0,-(base+y)/2,col||c]);
      const [z0,w0,d0,x0,off0]=rows[0], [z1,w1,d1,x1,off1]=rows[rows.length-1];
      b.loft(c,[[z0,0,0,0,off0,deep],...rows,[z1,0,0,0,off1,deep]],20,6);
    });
    const [z,y]=sections[1], [zn,yn]=sections[2];
    const a=-Math.atan2(yn-y,zn-z), half=Math.hypot(zn-z,yn-y)/2;
    b.at(0,(y+yn)/2+.006,(z+zn)/2-.003,a,0,0,()=>{
      graphics(b,kit,width,half);
      for(const s of sides)b.decal(light,.001,[[s*width*.92,-half],[s*width,-half*.913],[s*width,half*.95]]);
      for(const sign of sides){
        b.at(sign*width*.836,0,0,0,0,0,()=>lightRail(b,kit,.013,half*.942,.0076));
        fastener(b,sign*width*.758,.013,half*.735,.015);
      }
      if(badge)medallion(b,kit,0,.005,(cap-1)*half,.216);
    });
  }

  // Classic roadster with low-slung splitters, pod lamps and side scoops.
  function classic(b,k){
    const {c,deep,trim}=k;
    b.box(ink,0,.201,-1.237,.91,.087,.22,.044,4,16);
    b.box(trim,0,.289,-1.23,.904,.034,.221,.017,4,16);
    b.box(c,0,.354,-1.207,.883,.069,.202,.048,4,16);
    hood(b,k,[[-1.417,.445,.45,.267,deep],[-1.327,.498,.544,.308],[-.557,.844,.471,.402],[-.305,.799,.404,.481]],.359,true);
    b.at(0,.374,-1.412,-PI/2,0,0,()=>{
      b.box(ink,0,0,0,.269,.016,.049,.011,3);
      for(let i=-3;i<=3;i++)b.box(metal,i*.065,.015,0,.012,.008,.04,.005,3,6);
    });
    for(const s of sides){
      b.ball(c,s*.512,.508,-1.193,.165,.158,.198,16,9);
      headlamp(b,s*.501,.512,-1.323,.146,-1.207);
      b.at(s*.841,.33,-1.221,-.12,0,0,()=>{
        b.box(deep,0,0,0,.046,.102,.221,.032);
        b.box(c,0,.082,0,.048,.042,.22,.026);
      });
      for(let j=0;j<3;j++)b.box(deep,s*.374,.725+j*.023,-.802+j*.051,.047,.021,.015,.008,3,8);
      b.rod(steel,[s*.447,.751,-.45],[s*.623,.882,-.42],.017);
      b.ball(c,s*.656,.882,-.413,.104,.055,.057,10,7);
      b.ball(metal,s*.656,.88,-.378,.081,.042,.024,10,7);
    }
  }

  function bubble(b,k){
    const {c,deep,trim,light}=k;
    b.box(deep,0,.33,-.953,.7,.142,.477,.089,2.7,20);
    hood(b,k,[[-1.409,.561,.438,.332,deep],[-1.326,.688,.617,.294],[-.61,.853,.632,.261],[-.369,.792,.539,.398]],.411,true,1.04);
    b.box(chrome,0,.34,-1.305,.735,.059,.181,.034,3,18);
    b.box(trim,0,.405,-1.286,.719,.032,.168,.02,3,18);
    b.at(0,.536,-1.399,-1.35,0,0,()=>{
      b.box(chrome,0,0,0,.307,.026,.091,.021,3,16);
      b.box(ink,0,.023,0,.275,.019,.074,.012,3,16);
      for(let j=-1;j<=1;j++)b.box(steel,0,.042,j*.04,.238-.052*Math.abs(j),.008,.009,.006,4,8);
    });
    // Candy-coloured fenders, curved glass and mini teardrop mirrors.
    b.at(0,.857,-.541,.354,0,0,()=>{
      b.box(steel,0,0,0,.521,.131,.038,.022);
      b.box('#26bded',0,0,-.021,.481,.106,.025,.014);
      b.at(0,0,-.048,-PI/2,0,0,()=>{
        for(const v of [-.35,-.259,.146]) b.decal('#9ceeff',.002,[[v,-.091],[v+.046,-.091],[v+.195,.082],[v+.149,.082]]);
      });
    });
    for(const s of sides){
      for(const j of sides){
        const y=.648+(k.wheels===1 ? .097 : 0);
        b.ball(c,s*.733,y,j*.785,.298,.202,j===1 ? .477 : .51,20,11,2.3);
        b.ball(light,s*.846,y+.173,j*.836,.039,.019,.151,12,7);
      }
      b.ball(c,s*.668,.63,-1.191,.184,.181,.162,16,10);
      headlamp(b,s*.666,.653,-1.322,.155,-1.312,'#bffcff',trim);
      b.ball(ivory,s*.668,.408,-1.293,.077,.043,.081,10,8);
      b.rod(chrome,[s*.554,.767,-.405],[s*.732,.924,-.435],.017);
      b.ball(trim,s*.756,.94,-.406,.104,.096,.045,10,7);
      b.ball(steel,s*.756,.945,-.379,.085,.081,.028,10,7);
    }
  }

  function buggy(b,k){
    const {c,deep,trim}=k;
    hood(b,k,[[-1.351,.758,.568,.43,deep],[-1.289,.824,.627,.423],[-.51,.894,.606,.359],[-.312,.818,.558,.382]],.449,false);
    b.box(ink,0,.384,-1.267,.824,.107,.159,.058);
    b.box(metal,0,.318,-1.423,.36,.086,.031,.019);
    b.box(trim,0,.391,-1.43,.151,.038,.041,.017);
    b.at(0,.646,-1.357,-PI/2,0,0,()=>{
      b.box(ink,0,0,0,.355,.013,.138,.008,6);
      for(let j=-3;j<=3;j++) b.box(steel,j*.094,.019,0,.023,.011,.113,.007,5,8);
    });
    b.rod(ink,[-.372,.59,-1.462],[.372,.59,-1.462],.035);
    for(const s of sides){
      headlamp(b,s*.483,.656,-1.345,.136,-PI/2,'#ffe77d',ink);
      b.rod(ink,[s*.353,.317,-1.4],[s*.353,.59,-1.46],.04);
      b.rod(steel,[s*.717,.348,-1.392],[s*.717,.413,-1.392],.03);
      for(const j of sides){
        b.box(ink,s*.783,.834,j*.761,.266,.061,.431,.038);
        b.box(c,s*.783,.878,j*.761,.262,.044,.415,.028);
        b.box(trim,s*.94,.867,j*1.168,.083,.031,.027,.011,4,8);
        b.rod(darkSteel,[s*.56,.449,j*1.096],[s*.73,.81,j*1.119],.043);
        b.rod(trim,[s*.598,.511,j*1.111],[s*.713,.752,j*1.123],.054);
      }
      b.rod(ink,[s*.503,.654,.3],[s*.554,1.248,.393],.042);
      b.rod(ink,[s*.554,1.248,.393],[s*.569,.71,1.12],.042);
      b.rod(trim,[s*.551,1.246,.389],[s*.574,1.064,.661],.048);
      b.box(deep,s*.398,.887,-.673,.06,.038,.132,.02,4,8);
      headlamp(b,s*.41,.965,-.626,.098,-PI/2,'#d8fbff',ink);
    }
    b.rod(ink,[-.55,1.243,.39],[.55,1.243,.39],.049);
  }

  function hyper(b,k){
    const {c,deep,trim,light}=k;
    b.box(ink,0,.184,-1.215,1.003,.053,.25,.034,4,16);
    b.box(trim,0,.234,-1.213,1.004,.016,.249,.014,4,16);
    hood(b,k,[[-1.511,.312,.447,.195,deep],[-1.377,.391,.574,.202],[-.538,.805,.489,.323],[-.208,.727,.482,.328]],.341,false);
    for(const s of sides){
      b.at(s*.677,.452,-1.048,-.597,.12*s,-.163*s,()=>{
        b.box(deep,0,0,0,.298,.095,.448,.049,5);
        b.box(c,0,.082,0,.264,.065,.458,.037,6);
        b.box(ink,0,.038,-.451,.244,.061,.025,.016);
        b.box(trim,0,.096,-.424,.228,.024,.061,.015);
        b.box(snow,0,.104,-.472,.194,.009,.02,.008);
        for(let i=0;i<3;i++)b.box(ink,0,.143,.13+i*.067,.142,.021,.016,.008,4,8);
      });
      b.at(s*.808,.723,-.684,-.233,0,-s*.175,()=>{
        b.box(deep,0,0,0,.209,.061,.326,.041);
        b.box(trim,0,.054,0,.205,.011,.317,.007);
        b.box(c,0,.084,0,.202,.025,.312,.017);
      });
      b.at(s*.725,.646,.565,-.552,0,-s*.26,()=>{
        b.box(deep,0,0,0,.241,.152,.501,.072,6);
        b.box(trim,0,.141,0,.204,.022,.424,.016);
        b.box(c,0,.176,0,.175,.034,.402,.022);
      });
      b.at(s*.39,.544,-1.054,-.451,0,-s*.083,()=>{
        b.box(ink,0,.04,0,.054,.023,.319,.014);
        b.box(trim,0,.064,0,.027,.009,.291,.006);
      });
    }
    b.at(0,.834,-.56,-.446,0,0,()=>{
      b.box(ink,0,0,0,.401,.027,.179,.02,3);
      b.box('#166298',0,.026,0,.366,.021,.15,.016,3);
      b.decal('#61eeff',.052,[[-.139,.147],[-.016,.147],[.155,-.144],[.107,-.144]]);
    });
  }

  function duck(b,k){
    const {c,trim,deep,light}=k;
    b.ball(deep,0,.398,-.822,.746,.241,.613,20,10,2.6);
    hood(b,k,[[-1.367,.531,.497,.275,deep],[-1.204,.715,.672,.262],[-.541,.803,.661,.264],[-.311,.781,.513,.398]],.422,false);
    // Duck bill split bumper, glowing eyes and little cheek marks.
    b.ball('#bc361d',0,.376,-1.355,.425,.073,.214,24,9);
    b.ball('#ff8422',0,.354,-1.365,.407,.073,.222,24,9);
    b.ball('#ffb10e',0,.445,-1.364,.485,.092,.244,24,9);
    for(const s of sides){
      b.ball('#d75a0e',s*.139,.531,-1.404,.029,.011,.046,8,6);
      b.ball(c,s*.456,.674,-1.122,.227,.209,.207,18,12);
      b.ball(ink,s*.469,.723,-1.278,.116,.136,.066,16,10);
      b.ball(snow,s*.469+.027,.77,-1.333,.049,.051,.018,10,7);
      b.ball('#55dffe',s*.469-.018,.659,-1.334,.029,.019,.008,10,7);
      b.ball('#ff8f8b',s*.632,.549,-1.231,.107,.049,.057,12,7);
      const rise=k.wheels===1 ? .088 : 0;
      b.ball(c,s*.777,.607+rise,-.81,.245,.157,.362,16,10);
      b.ball(c,s*.757,.667+rise,.79,.282,.201,.439,16,10);
      for(let j=0;j<3;j++){
        b.at(s*(.716+j*.096),.807+rise-j*.029,.793,.433-j*.094,0,-s*.18,()=>{
          b.ball(j===0?trim:j===1?ivory:light,0,0,0,.101,.123,.285-j*.027,12,8);
        });
      }
    }
    b.ball(trim,0,.836,-.715,.111,.061,.089);
  }

  function hotrod(b,k){
    const {trim,deep,c}=k;
    b.box(c,0,.349,-.856,.441,.137,.555,.083);
    b.box(ink,0,.281,-1.347,.689,.048,.096,.039);
    b.box(chrome,0,.292,-1.399,.69,.039,.063,.031);
    // Finned radiator and an exposed supercharged engine.
    b.at(0,.585,-1.364,-1.472,0,0,()=>{
      b.box(chrome,0,0,0,.329,.059,.292,.039,3.3,16);
      b.box(ink,0,.052,0,.281,.019,.246,.013,3.5,16);
      for(let j=-5;j<=5;j++)b.box(steel,j*.046,.074,0,.009,.009,.209-.006*Math.abs(j),.006,4,8);
      b.box(trim,0,.076,.225,.065,.019,.028,.009,3,10);
    });
    b.box(metal,0,.622,-.944,.347,.161,.344,.051);
    b.box(ink,0,.837,-.958,.183,.091,.277,.055);
    b.box(chrome,0,.951,-.99,.245,.083,.258,.05);
    b.box(ink,0,.956,-1.233,.204,.054,.024,.016);
    for(let i=-1;i<=1;i++)headlamp(b,i*.129,.958,-1.239,.056,-PI/2,deep,steel);
    for(const s of sides){
      b.rod(metal,[s*.43,.354,-1.307],[s*.462,.621,-1.266],.041);
      headlamp(b,s*.476,.656,-1.301,.139,-1.397);
      b.at(s*.329,.743,-.972,0,0,-s*.405,()=>{
        b.box(deep,0,0,0,.168,.081,.347,.043);
        b.box(c,0,.067,0,.164,.071,.339,.051);
        graphicsAtTop(b,k,.121,.262,.14,true);
        for(let j=-1;j<=1;j++){
          b.box(steel,s*.122,.131,j*.182,.019,.018,.02,.012,2,6);
        }
      });
      for(let j=0;j<3;j++){
        const z=-1.106+.159*j,x=s*(.481+j*.042);
        b.rod(chrome,[s*.37,.689,z],[x,.613,z+.016],.054);
        b.rod(steel,[x,.613,z+.016],[x,.371,z+.281],.052);
        b.rod(chrome,[x,.371,z+.281],[s*.592,.345,z+.617],.051);
      }
      b.rod(metal,[s*.574,.347,-.548],[s*.947,.37,-.201],.062);
      for(const j of [-1,1]){
        b.rod(chrome,[s*.94,.37+j*.067,-.241],[s*.956,.37+j*.067,.309],.064);
        b.rod(ink,[s*.956,.37+j*.067,.299],[s*.956,.37+j*.067,.317],.048);
      }
    }
  }

  function graphicsAtTop(b,k,w,d,y,across=false){
    b.at(0,y,0,0,0,0,()=>graphics(b,k,w,d,across));
  }

  function skirts(b,k){
    const {body,c,trim,deep,light}=k;
    for(const s of sides){
      const height=[.444,.513,.558,.464,.528,.516][body];
      const r=body===2 ? .16 : .194, x=body===5 ? .772 : .938;
      b.at(s*(x-.204),height,-.006,body===3?-.155:-.064,0,0,()=>{
        b.box(deep,0,0,0,.206,r,.352,.064,5);
        b.box(c,0,.036,0,.207,r-.035,.349,.053,5);
        b.box(body===2?ink:trim,0,-r+.019,0,.227,.033,.357,.021);
        b.at(s*.211,.024,0,0,0,-s*PI/2,()=>{
          graphics(b,k,r*.706,.285,true);
          b.at(-s*r*.74,.009,0,0,0,0,()=>lightRail(b,k,.002,.253,.007));
          if(body!==2&&body!==5){
            for(const end of sides)fastener(b,s*r*.65,.012,.237*end,.016);
          }
          if(body===2||body===5){
            for(const i of sides)for(const j of sides)b.box(chrome,i*.108,.008,j*.264,.016,.012,.016,.007,2,6);
          }
        });
        if(body===0||body===3){
          b.box(ink,s*.049,r,0,.108,.023,.217,.014,4);
          for(let j=-1;j<=1;j++) b.box(body===3?trim:metal,s*.049,r+.023,j*.109,.093,.015,.023,.009,4,8);
        }else if(body===1||body===4){
          b.box(light,s*.153,r-.01,0,.021,.019,.287,.011,3,8);
          b.box(chrome,s*.066,r,.128,.039,.028,.071,.017,3,10);
        }
      });
      if(body===2){
        b.rod(steel,[s*.946,.283,-.286],[s*.946,.283,.28],.04);
        for(const i of sides)b.rod(darkSteel,[s*.603,.34,i*.272],[s*.948,.281,i*.272],.044);
      }
    }
  }

  // Place the flame origin in the actual outlets of each rear assembly.
  // [x, y, z, radius]
  const outlets=[
    [.376,.409,1.294,.145],[.51,.246,1.393,.099],[.437,.462,1.319,.116],
    [.181,.396,1.414,.159],[.467,.246,1.393,.099],[.434,.458,1.314,.143]
  ];
  function pipes(b,k){
    const [x,y,z,r]=outlets[k.body], turbine=k.body===3;
    for(const s of sides){
      b.at(s*x,y,z,PI/2,0,0,()=>{
        const rows=[[-.314,.712,ink],[-.258,1,metal],[-.153,.929,steel],
          [-.149,.93,k.deep],[-.099,.93,k.trim],[-.094,.93,metal],
          [-.031,1.051,steel],[-.008,1.051,snow],[.005,.974,chrome],
          [.005,.781,steel],[-.008,.73,ink],[-.044,.716,turbine?k.trim:rubber],
          [-.052,.65,turbine?k.trim:ink],[-.085,.619,ink],[-.085,0,ink]];
        b.loft(ink,rows.map(([h,d,col])=>[h,d*r,d*r,0,0,col]),turbine?6:16);
        if(turbine)b.box('#57eeff',0,-.05,0,.044,.013,.044,.009,2,8);
        const burn=k.finish===2?k.trim:darkSteel;
        b.loft(burn,[[-.023,r*.715,r*.715],[-.022,r*.615,r*.615]],turbine?6:16);
        for(let j=0;j<(turbine?6:8);j++){
          b.at(0,0,0,0,TAU*j/(turbine?6:8),0,()=>{
            const v=turbine ? .774 : .86;
            b.decal(metal,.008,[[-.008,r*(v-.052)],[.008,r*(v-.052)],[.008,r*(v+.052)],[-.008,r*(v+.052)]]);
          });
        }
      });
    }
  }
  function tailLamp(b,lamps,x,y,z,w,h,round=false){
    b.at(x,y,z,PI/2,0,0,()=>{
      b.box(ink,0,0,0,w+.029,.033,h+.023,.017,round?2:5,14);
      b.box(steel,0,.029,0,w+.01,.015,h+.01,.01,round?2:5,14);
    });
    lamps.at(x,y,z+.052,PI/2,0,0,()=>{
      lamps.box(snow,0,0,0,w,.017,h,.009,round?2:5,14);
    });
    b.at(x,y,z+.071,PI/2,0,0,()=>{
      if(round){
        b.loft('#ffad88',[[0,w*.707,w*.707],[.001,w*.573,w*.573]],16);
        b.ball('#ff676b',0,.003,0,w*.25,.008,h*.25,9,5);
      }else{
        const count=w>.18?7:4;
        for(let i=1;i<count;i++){
          const t=w*(i*2/count-1);
          b.decal('#b51049',.002,[[t-.005,-h*.81],[t+.005,-h*.81],[t+.005,h*.81],[t-.005,h*.81]]);
        }
      }
    });
    b.ball('#ffb886',x-w*.21,y+h*.37,z+.075,w*.411,.009,.007,8,5);
  }
  function rear(b,lamps,k){
    const {body,c,trim,deep,light}=k;
    b.box(ink,0,.387,.971,.566,.177,.245,.074);
    b.box(deep,0,.561,.89,.554,.155,.304,.076);
    pipes(b,k);
    if(body===0){
      b.box(c,0,.641,.974,.576,.076,.231,.044);
      b.box(ink,0,.216,1.139,.65,.067,.128,.042);
      for(const s of sides){
        b.rod(darkSteel,[s*.336,.558,.887],[s*.4,.86,1.064],.053);
        tailLamp(b,lamps,s*.378,.652,1.196,.13,.031);
        b.box(metal,s*.214,.225,1.216,.028,.081,.112,.018);
      }
      for(let i=-1;i<=1;i++)b.box(steel,0,.411+i*.063,1.221,.151,.014,.019,.006,3,8);
      b.at(0,.868,1.088,.248,0,0,()=>{
        b.box(deep,0,-.036,0,.924,.047,.184,.029);
        b.box(c,0,.018,0,.931,.041,.189,.026);
        b.box(trim,0,.052,.166,.906,.014,.026,.009);
        b.at(0,.061,-.015,0,PI/2,0,()=>graphics(b,k,.137,.788,true));
        for(const s of sides){
          b.box(c,s*.912,.047,0,.049,.135,.219,.032);
          b.box(trim,s*.912,.163,0,.051,.028,.217,.018);
          b.box(ink,s*.961,.063,.03,.015,.03,.054,.009);
        }
      });
    }else if(body===1||body===4){
      const ducky=body===4;
      b.box(c,0,.554,1.014,.683,.216,.277,.156,3,20);
      b.box(ducky?trim:chrome,0,.364,1.191,.717,.049,.146,.036,3,16);
      b.at(0,.725,1.116,.444,0,0,()=>{
        b.box(c,0,0,0,.558,.056,.198,.036,3,18);
        b.at(0,.057,0,0,PI/2,0,()=>graphics(b,k,.138,.445,true));
      });
      b.box(ink,0,.515,1.298,.202,.081,.019,.011);
      b.at(0,.517,1.323,PI/2,0,0,()=>{
        b.box(ivory,0,0,0,.173,.016,.066,.011);
        for(let i=-2;i<=2;i++)b.box(i===0?trim:ink,i*.052,.017,0,.016,.009,.034,.004,3,6);
      });
      for(const s of sides){
        tailLamp(b,lamps,s*.456,.568,1.228,.095,.095,true);
        if(ducky){
          for(let i=0;i<3;i++) b.at(s*(.411+.103*i),.773,.947,.698+.143*i,0,-s*.272,()=>{
            b.ball(i===0?trim:ivory,0,.045,0,.105,.287-.049*i,.084,12,8);
          });
        }else{
          b.ball(c,s*.644,.714,.979,.119,.129,.345,16,8);
          b.ball(chrome,s*.644,.782,.92,.043,.083,.241,12,7);
        }
      }
    }else if(body===2){
      b.box(c,0,.671,1.037,.633,.189,.174,.052);
      b.box(ink,0,.269,1.176,.828,.071,.109,.041);
      b.box(steel,0,.289,1.279,.392,.061,.033,.02);
      for(const s of sides){
        tailLamp(b,lamps,s*.474,.703,1.203,.104,.063);
        b.box(trim,s*.489,.579,1.209,.089,.023,.016,.012);
        b.box(metal,s*.73,.266,1.214,.023,.085,.105,.018);
      }
      // Rear-mounted spare wheel with tread, brass lugs and a fabric strap.
      b.at(0,.806,1.222,PI/2,0,0,()=>{
        b.loft(ink,[[-.134,0,0],[-.134,.272,.272],[-.098,.31,.31],
          [.116,.31,.31,0,0,rubber],[.153,.266,.266],[.154,.173,.173],[.154,0,0]],20);
        b.box(steel,0,.158,0,.173,.017,.173,.012,2,16);
        b.box(ink,0,.172,0,.141,.014,.141,.011,2,16);
        for(let j=0;j<14;j++) b.at(0,0,0,0,j*TAU/14,0,()=>{
          b.box(darkSteel,0,.026,.303,.052,.092,.017,.011,4,6);
        });
        for(let j=0;j<5;j++) b.at(0,0,0,0,j*TAU/5,0,()=>{
          b.box(trim,0,.188,.09,.022,.017,.022,.01,2,6);
        });
        b.box(chrome,0,.183,0,.061,.018,.061,.009,2,8);
      });
      for(const s of sides)b.at(.52*s,.883,.885,0,0,0,()=>graphics(b,k,.108,.247,true));
    }else if(body===3){
      b.box(deep,0,.453,1.084,.679,.184,.238,.093,5);
      b.box(ink,0,.22,1.218,.691,.058,.174,.033);
      b.box(trim,0,.206,1.287,.649,.018,.113,.011);
      for(const s of sides){
        b.at(.675*s,.804,1.061,.241,.434*s,-s*.283,()=>{
          b.box(ink,0,0,0,.392,.045,.192,.024);
          b.box(trim,0,.046,0,.394,.018,.193,.011);
          b.box(c,0,.089,0,.369,.033,.179,.021);
          b.at(0,.122,0,0,PI/2,0,()=>graphics(b,k,.135,.301,true));
        });
        tailLamp(b,lamps,s*.348,.612,1.276,.284,.022);
        b.box(trim,s*.504,.361,1.324,.062,.017,.023,.011);
        for(let j=0;j<3;j++)b.box(metal,s*(.405+j*.119),.23,1.314,.019,.102,.113,.012,4,8);
      }
      b.box(c,0,.754,.971,.481,.059,.236,.044);
      for(let i=-1;i<=1;i++) b.box(trim,0,.819,.972+.121*i,.236,.012,.02,.007,4,8);
    }else{
      b.box(c,0,.629,.998,.583,.167,.246,.095);
      b.box(chrome,0,.211,1.169,.695,.063,.131,.046);
      b.at(0,.709,1.147,.541,0,0,()=>{
        b.box(c,0,0,0,.474,.061,.141,.041);
        b.at(0,.063,0,0,PI/2,0,()=>graphics(b,k,.092,.401,true));
      });
      for(const s of sides){
        tailLamp(b,lamps,s*.428,.659,1.219,.074,.074,true);
        for(const i of sides)b.box(metal,s*.249,.45+i*.071,1.235,.022,.023,.052,.009);
        b.rod(chrome,[s*.377,.546,.844],[s*.515,.953,.858],.033);
        b.at(s*.498,.972,.886,.231,0,-s*.286,()=>{
          b.box(chrome,0,0,0,.051,.127,.114,.031);
          b.box(ink,0,.099,0,.052,.022,.114,.016);
        });
      }
      for(let i=-2;i<=2;i++)b.box(steel,i*.075,.48,1.246,.018,.083,.026,.011,3,8);
    }
  }

  function makeBody(kit){
    const {c,trim,deep,body}=kit,b=new Part(),lamps=new Part();
    // Shared platform and upholstered cockpit.
    b.box(ink,0,.267,0,.54,.119,1.062,.065);
    b.box(deep,0,.403,-.015,.567,.165,1.06,.077);
    b.box(c,0,.516,-.006,.59,.181,.701,.104);
    b.box(ink,0,.653,.05,.543,.077,.54,.062,3);
    b.at(0,.837,.473,-.23,0,0,()=>{
      b.box(deep,0,0,0,.458,.327,.108,.067);
      b.box(leather,0,.014,-.061,.423,.292,.103,.074);
      b.box(trim,0,.308,0,.408,.026,.071,.021);
      for(const s of sides){
        b.box(c,s*.387,.071,.084,.019,.198,.031,.013,3,8);
        b.at(s*.286,.049,.111,PI/2,0,0,()=>{
          for(let i=-3;i<=3;i++){
            const t=i*.051;
            b.decal(trim,.005,[[-.006,t-.013],[.006,t-.013],[.006,t+.013],[-.006,t+.013]]);
          }
          fastener(b,0,.006,.198,.022);
        });
      }
      b.at(-.135,.092,.111,PI/2,0,0,()=>{
        b.box(trim,0,0,0,.103,.013,.081,.008,2,6);
        b.box(deep,0,.011,0,.083,.011,.065,.008,2,6);
        star(b,ivory,.024,.049);
      });
    });
    for(const z of [-.768,.781])b.rod(ink,[-.764,.333,z],[.764,.333,z],.084);
    skirts(b,kit);
    [classic,bubble,buggy,hyper,duck,hotrod][body](b,kit);
    rear(b,lamps,kit);
    // Wheel, steering column and rim.
    b.rod(ink,[0,.523,-.573],[0,.914,-.459],.043);
    b.at(0,.91,-.463,.978,0,0,()=>{
      b.loft(ink,[
        [-.032,.228,.228],[-.032,.255,.255],[-.015,.275,.275],[.016,.275,.275],
        [.034,.253,.253],[.034,.228,.228],[.015,.208,.208],[-.015,.208,.208],[-.032,.228,.228]
      ],22);
      b.box(ink,0,0,0,.234,.024,.041,.013);
      b.box(ink,0,0,-.123,.035,.026,.117,.017);
      b.box('#495571',0,0,0,.098,.044,.098,.018,2,12);
      b.box(trim,0,.048,0,.073,.016,.073,.008,2,10);
      star(b,ink,.066,.051);
    });
    return {body:b.mesh(),lamps};
  }

  function flower(b,size,petal){
    for(let j=0;j<6;j++){
      b.at(0,0,0,0,j*TAU/6,0,()=>{
        b.ball(petal,0,0,.59*size,.315*size,.212*size,.431*size,9,6);
      });
    }
    b.ball(gold,0,.113*size,0,.414*size,.305*size,.414*size,10,7);
    b.ball(sun,0,.304*size,0,.283*size,.137*size,.283*size,8,5);
  }
  function pilot(b,c,deep,trim){
    // Arched pilot helmet. Ear openings are left uncovered.
    const rows=[
      [.138,.625,.56,0,0,ink],[.164,.653,.582,0,0,ink],[.185,.651,.58,0,0,ivory],
      [.198,.649,.578,0,0,ivory],[.201,.648,.578],[.278,.608,.566],
      [.374,.529,.502],[.452,.412,.415],[.531,.272,.275],[.568,.139,.148],[.577,0,0]
    ];
    b.loft(c,rows,32,2.26);
    for(let j=4;j<rows.length-1;j++){
      const [y,,r]=rows[j],[yn,,rn]=rows[j+1];
      for(const s of sides){
        const a=Math.atan2(s*(yn-y),r-rn), h=Math.hypot(yn-y,r-rn)/2;
        b.at(0,(yn+y)/2+.007,-s*(r+rn)/2-s*.008,-a,0,0,()=>{
          b.decal(trim,0,[[-.069,-h],[.069,-h],[.069,h],[-.069,h]]);
          b.decal(ivory,.003,[[-.028,-h],[.028,-h],[.028,h],[-.028,h]]);
        });
      }
    }
    b.at(0,.295,-.49,-.975,0,0,()=>{
      b.box(ink,0,0,0,.46,.061,.127,.039,3,20);
      b.box('#194992',0,.056,0,.432,.034,.105,.023,3,20);
      b.decal('#3ddfed',.094,[[-.414,.043],[-.349,.093],[.322,.093],[.413,.046],[.17,-.009],[-.302,-.009]]);
      for(const j of [-.273,-.16,.198]) b.decal('#99f4ff',.097,[[j,-.082],[j+.04,-.082],[j+.153,.094],[j+.111,.094]]);
    });
    for(const s of sides){
      b.at(.578*s,.032,0,0,0,-s*PI/2,()=>{
        b.box(ink,0,.003,0,.17,.078,.179,.047,2,18);
        b.box(trim,0,.063,0,.149,.035,.15,.022,2,18);
        b.box(deep,0,.097,0,.111,.018,.114,.012,2,16);
        b.at(0,.119,0,0,-s*PI/2,0,()=>bolt(b,.002,ivory,.092,.094));
      });
    }
    b.at(0,.342,.529,.962,0,0,()=>{
      b.box(ink,0,0,0,.083,.016,.069,.009,2,10);
      b.box(trim,0,.016,0,.068,.009,.052,.006,2,10);
      star(b,ivory,.03,.042);
    });
    b.rod(ink,[.619,.014,-.06],[.552,-.148,-.37],.016);
    b.rod(ink,[.552,-.148,-.37],[.282,-.218,-.549],.016);
    b.ball(ink,.278,-.219,-.544,.064,.046,.044,10,7);
  }

  function crown(b,c,trim){
    b.at(0,.432,-.026,-.061,0,.09,()=>{
      b.loft(gold,[
        [0,0,0],[0,.216,.216],[.047,.269,.269,0,0,sun],
        [.074,.257,.257],[.097,.243,.243,0,0,'#e4730d'],[.198,.269,.269],
        [.201,.221,.221,0,0,'#c87819'],[.073,.212,.212,0,0,leather],[.073,0,0]
      ],20);
      for(let i=0;i<6;i++){
        b.at(0,0,0,0,i*TAU/6,0,()=>{
          b.loft(sun,[
            [.172,.126,.031,0,-.228, gold],[.225,.097,.031,0,-.243],
            [.308,.047,.033,0,-.276],[.372,0,0,0,-.299]
          ],8);
          b.ball('#ffda54',0,.352,-.288,.042,.042,.042,10,7);
          b.ball(snow,.011,.366,-.323,.011,.011,.009,7,4);
          b.ball(i%2?'#ff1673':'#147aff',0,.165,-.261,.043,.061,.034,9,7);
          b.ball(snow,.013,.185,-.289,.009,.013,.009,7,5);
        });
      }
    });
    for(let j=0;j<16;j++){
      b.at(0,.243,0,0,j*TAU/16,0,()=>{
        b.at(0,.018,-(.511+.052*Math.abs(Math.sin(j*TAU/16))),-1.003,0,0,()=>{
          b.ball(trim,0,-.038,0,.141,.043,.054,10,6);
          if(j%2===1)flower(b,.09,j%4===1?'#ff7ca5':ivory);
          else b.ball(j%4===2?c:'#e33278',0,.006,0,.051,.044,.053,8,6);
        });
      });
    }
  }
  function markings(b,id,fur,tip,cream){
    const shade=mix(fur,tip,.175);
    // The driver's nape is visible throughout a race.
    for(const s of sides){
      if(id===0||id===3||id===5){
        for(let j=0;j<3;j++){
          const a=s*(.83+j*.225);
          b.at(.593*Math.sin(a),-.04,.53*Math.cos(a),0,a,0,()=>{
            b.loft(shade,[[-.12+j*.011,0,0,-s*.052,-.018],[.022,.045,.018],[.112,.047,.016],[.154,0,0,0,-.018]],7);
          });
        }
        for(let j=0;j<3;j++)b.ball(shade,s*(.113+j*.024),-.175+(j%2)*.037,-.553+j*.006,.011,.011,.01,7,5);
      }else if(id!==2){
        b.at(.308*s,-.142,.436,0,.458*s,.265*s,()=>{
          b.ball(cream,0,0,0,.044,.022,.014,8,5);
          b.ball(cream,.039*s,.041,0,.025,.018,.011,8,5);
        });
      }
    }
  }

  function makeHead(id,c,deep,trim,fur,cream,tip,pink,gear){
    const b=new Part('head'), eyes=new Part('eyes');
    // Cheeks, muzzle and crown.
    b.ball(fur,0,0,0,.594,.503,.523,26,18,2.18);
    if(id!==4){
      b.ball(cream,0,-.222,-.055,.542,.278,.45,22,12);
    }
    for(const s of [-1,1]){
      if(id===0||id===3){
        // Upswept white cheek tufts.
        b.at(s*.368,-.209,-.102,0,-.086*s,.37*s,()=>{
          b.ball(cream,0,0,0,.258,.168,.275,14,9);
          b.at(s*.145,.008,.015,0,0,-s*1.20,()=>{
            b.loft(cream,[[-.126,.14,.185],[0,.129,.149],[.131,.071,.096],[.224,0,0,.034*s]],10);
          });
        });
        // A plump rounded triangle with a contrasting tip.
        b.at(s*.363,.231,.06,.035,0,-s*.28,()=>{
          b.loft(fur,[
            [-.116,0,0],[-.075,.202,.137],[.078,.219,.168],
            [.251,.172,.131,.027*s],[.318,.14,.113,.048*s],
            [.322,.14,.113,.048*s,0,tip],[.485,.073,.078,.078*s,0,tip],
            [.528,.04,.048,.084*s,0,tip],[.542,0,0,.086*s,0,tip]
          ],16);
          b.loft(pink,[
            [.09,0,0,0,-.142],[.15,.143,.039,.008*s,-.142],
            [.26,.109,.042,.035*s,-.119],[.411,.038,.027,.065*s,-.096],
            [.451,0,0,.074*s,-.093]
          ],12);
        });
      }else if(id===1){
        b.at(s*.243,.485,.063,.186,0,-s*(s>0 ? .28 : .141),()=>{
          b.ball(fur,0,.068,0,.164,.392,.125,16,12);
          b.ball(pink,0,.094,-.068,.104,.285,.066,14,10);
        });
      }else if(id===2||id===5){
        b.ball(id===2?tip:fur,s*.439,.367,.049,.2,.203,.139,16,12);
        b.ball(pink,s*.439,.369,-.039,.127,.127,.073,12,8);
      }else{
        b.at(s*.068,.456,.013,.29,0,-s*.52,()=>{
          b.ball(fur,0,.036,0,.077,s>0 ? .187 : .132,.08,12,8);
        });
      }
      // Sloping eye patches and gentle blush.
      b.at(s*.239,-.026,-.475,0,-s*.381,0,()=>{
        if(id===2)b.at(0,0,.008,0,0,s*.31,()=>b.ball(tip,0,0,0,.154,.19,.056,16,10));
        b.ball('#ff9082',s*.115,-.133,.01,.077,.04,.029,12,7);
        if(id!==2){
          b.at(0,.134,.002,0,0,s*.205,()=>{
            b.ball(id===0?leather:tip,0,0,0,.077,.022,.025,10,6);
          });
        }
      });
      // Eye geometry has a shared pivot at eye level for blinking.
      eyes.at(s*.231,0,id===2?-.512:-.483,0,-s*.405,0,()=>{
        eyes.ball('#171129',0,0,0,.087,.117,.041,16,12);
        eyes.ball('#6d3540',0,-.062,-.024,.056,.042,.015,12,8);
        eyes.ball('#22112c',0,-.02,-.03,.065,.06,.016,12,8);
        eyes.ball(snow,.021,.044,-.038,.033,.036,.012,10,7);
        eyes.ball(snow,-.031,-.053,-.041,.014,.014,.007,8,5);
      });
      if(gear!==0)continue;
      // Lenses sit high on the brow, leaving the face readable.
      b.at(s*.231,.311,-.345,-.91,0,-s*.387,()=>{
        b.box(ink,0,0,0,.232,.062,.158,.037,2.72,20);
        b.box(trim,0,.041,0,.225,.037,.151,.024,2.7,20);
        b.box('#4c2030',0,.071,0,.195,.021,.127,.014,2.6,20);
        b.box('#09438f',0,.085,0,.179,.017,.112,.011,2.6,20);
        b.decal('#148bdd',.103,[[-.175,.01],[-.1,.095],[-.029,.112],[.09,.1],[.171,.035],[.17,-.015],[-.156,-.04]]);
        b.decal('#4adcff',.1035,[[-.162,.04],[-.121,.086],[-.057,.104],[.076,.104],[.151,.063],[.17,.031],[-.045,.013]]);
        b.decal('#bcfbff',.104,[[-.023,.103],[.048,.103],[-.05,-.1],[-.119,-.083]]);
        b.decal('#a2eeff',.104,[[.07,.099],[.089,.095],[.001,-.111],[-.018,-.109]]);
        b.ball(snow,.105,.105,.056,.034,.009,.017,8,6);
      });
    }
    markings(b,id,fur,tip,cream)
    if(gear===1) pilot(b,c,deep,trim);
    else if(gear===2) crown(b,c,trim);
    else {
      // Elastic goggle strap wraps all the way around the head.
      const strap=[[.123,ink],[.135,c],[.192,c],[.194,trim],[.224,trim],[.226,c],[.265,c],[.277,ink]];
      b.loft(c,strap.map(([y,col])=>{
        const k=Math.pow(1-Math.pow(y/.503,2.18),1/2.18);
        return [y,.594*k+.015,.523*k+.015,0,0,col];
      }),28,2.18);
      b.ball(ink,0,.286,-.443,.085,.041,.044);
      b.at(0,.194,.497,1.197,0,0,()=>{
        b.box(ink,0,0,0,.114,.022,.077,.014,3,12);
        b.box(trim,0,.019,0,.086,.016,.052,.01,4,12);
        b.box(c,0,.031,0,.057,.01,.029,.007,4,12);
        star(b,ivory,.044,.029);
      });
    }
    if(id===4){
      b.ball('#b23a15',0,-.172,-.495,.214,.076,.141,16,10);
      b.ball('#ff8515',0,-.203,-.506,.178,.062,.132,16,10);
      b.ball('#ff9821',0,-.137,-.521,.221,.069,.153,18,10);
    }else{
      b.ball(cream,0,-.205,-.447,id===5 ? .259 : .238,.159,.122,18,12);
      b.loft(leather,[
        [-.298,0,0,0,-.568],[-.286,.057,.014,0,-.569],[-.258,.091,.018,0,-.566],
        [-.221,.115,.019,0,-.564],[-.206,.115,.014,0,-.564],[-.202,0,0,0,-.564]
      ],14);
      b.ball('#fc5366',0,-.269,-.577,.057,.021,.012,10,7);
      for(const s of [-1,1]){
        b.ball(cream,s*.067,-.172,-.502,.098,.07,.084,14,9);
        if(id===3){
          b.rod(tip,[s*.357,-.197,-.384],[s*.598,-.204,-.356],.012,6);
          b.rod(tip,[s*.357,-.238,-.371],[s*.568,-.29,-.33],.012,6);
        }
      }
      b.ball(id===1||id===3?'#ec5a7a':ink,0,-.125,-.577,.087,.056,.046,15,10,2.25);
      b.ball(snow,.019,-.102,-.617,.022,.009,.006,8,6);
      if(id===1)b.box(snow,0,-.239,-.58,.034,.027,.014,.009,4,8);
    }
    const head=b.mesh(), gaze=eyes.mesh();
    head.add(gaze);
    gaze.position.y=-.024;
    return {head,gaze};
  }

  function makeSuit(id,c,deep,trim,fur,cream,tip){
    const b=new Part('cloth');
    b.ball(c,0,.917,.028,.333,.361,.268,16,10,2.4);
    b.ball(ivory,0,.967,-.16,.188,.254,.11,12,8);
    for (const s of [-1,1]){
      b.rod(deep,[s*.261,.863,-.29],[s*.212,1.132,-.045],.099);
      b.ball(c,s*.303,1.033,-.029,.12,.142,.149);
      b.rod(ivory,[s*.153,.831,-.156],[s*.184,1.099,-.181],.018);
      b.ball(trim,s*.184,1.041,-.214,.024,.024,.024,8,5);
    }
    b.ball(trim,0,1.16,.074,.357,.111,.313,16,8);
    // A tied racing scarf sits above the seat and trails to the left, clear
    // of the tail on the right. Its two ends have rolled ivory hems.
    b.ball(deep,-.224,1.173,.317,.119,.093,.122,12,8);
    for(const i of sides){
      b.at(-.264,1.168,.343,1.477+i*.109,0,.589+i*.229,()=>{
        b.loft(trim,[
          [0,.069,.027],[.221,.084,.031,-.009,-.035],
          [.372,.089,.029,.01,-.036],[.428,.091,.028,.016,-.041,ivory],
          [.464,.094,.027,.012,-.042,ivory],[.468,.094,.027,.012,-.042],
          [.507,.096,.024,0,-.045],[.513,0,0,0,-.045]
        ],8,3);
      });
    }
    b.ball(trim,-.257,1.185,.345,.084,.083,.103,12,8);
    return b.mesh();
  }

  function makeTail(id,c,deep,trim,fur,cream,tip){
    const b=new Part('tail'),rows=[
      [0,.096,.101,0,0],[.143,.155,.151,.038,.078],
      [.247,.238,.169,.154,.123],[.362,.234,.171,.266,.132],
      [.365,.234,.171,.266,.132,cream],[.48,.169,.154,.349,.139,cream],
      [.592,.101,.112,.379,.134,cream],[.721,0,0,.346,.12,cream]
    ];
    if(id===0)b.loft(fur,rows,16);
    else if(id===3)b.loft(fur,rows.map(([y,w,d,x,z,col])=>[y,.58*w,.58*d,x,z,col?tip:fur]),12);
    else{
      b.ball(id===2?tip:id===1?cream:fur,.072,.196,0,.178,.154,.153);
      if(id===1){
        for(let i=0;i<6;i++) b.ball(cream,.072+.113*Math.cos(i*TAU/6),.196+.103*Math.sin(i*TAU/6),.027,.079,.079,.087,8,5);
      }
    }
    const tail=b.mesh();
    tail.position.set(.04,.767,.587);
    return tail;
  }

  function contactShadow(kit){
    const pos=[], paint=[], indices=[];
    const n=32, neon=kit.finish===2;
    const bands=neon?[[.001,.7],[.57,.66],[.692,.72],[.812,.46],[1,0]]:[[.001,.55],[.66,.49],[.83,.35],[1,0]];
    const light=rgb(kit.trim.tone);
    for(const [j,[r,opacity]] of bands.entries()){
      for(let i=0;i<n;i++){
        const t=i*TAU/n;
        pos.push(1.275*r*signedPow(Math.cos(t),.67),.026,1.562*r*signedPow(Math.sin(t),.67));
        if(neon&&j>1)paint.push(light.r*1.4+.053,light.g*1.4+.094,light.b*1.4+.16,opacity);
        else paint.push(.007,.006,.038,opacity);
        const a=j*n+i,b=j*n+(i+1)%n;
        if(j)indices.push(a-n,b-n,a, b-n,b,a);
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(paint,4));
    geometry.setIndex(indices);
    const shadow = new T.Mesh(geometry,shadowPaint);
    shadow.renderOrder=-1;
    return shadow;
  }

  function makeLights(body,lamps){
    const b=new Part(), [x,y,z,r]=outlets[body];
    for(const s of sides){
      b.at(s*x,0,0,PI/2,0,0,()=>{
        b.loft('#ff7e00',[
          [-.081,r*.49,r*.49,0,0,snow],[.12,r*.75,r*.74,0,0,'#fffeaa'],
          [.26,r*.562,r*.557,0,0,'#ffcc13'],[.43,r*.38,r*.384,0,0,'#ff801a'],
          [.673,0,0,0,0,'#ff2924']
        ],12);
      });
    }
    const boost=b.mesh(flat);
    boost.position.set(0,y,z-.021);
    return {boost,lights:lamps.mesh(new T.MeshBasicMaterial({color:0xde1220}))};
  }

  function arms(c,trim,tip,cream){
    return sides.map(s=>{
      const b=new Part('cloth');
      b.rod(c,[.026*s,-.021,-.013],[-s*.023,-.116,-.315],.103);
      b.rod(trim,[0,-.071,-.189],[-.012*s,-.095,-.258],.112);
      b.rod(ivory,[-s*.012,-.095,-.258],[-s*.016,-.1,-.279],.112);
      b.ball(tip,-s*.052,-.091,-.4,.114,.109,.116,12,9);
      b.ball(cream,-s*.095,-.042,-.353,.064,.063,.062,10,7);
      b.ball(trim,-s*.051,-.035,-.483,.044,.035,.035,8,6);
      const arm=b.mesh();
      arm.position.set(s*.303,1.033,-.029);
      return arm;
    });
  }

  window.makeKart = function makeKart(id=0,custom={}){
    const kit=palette(id,custom??{}), kart=new T.Group();
    const {c,deep,trim,gear}=kit;
    const [, , ,fur,cream,tip,pink]=styles[id], style=[c,deep,trim,fur,cream,tip,pink];
    const {body,lamps}=makeBody(kit), suit=makeSuit(id,...style), tail=makeTail(id,...style);
    const {head,gaze}=makeHead(id,...style,gear), {boost,lights}=makeLights(kit.body,lamps);
    const wheels=[0,1,2,3].map(i=>makeWheel(i<2,i%2?1:-1,kit));
    const driver=new T.Group(), hands=arms(c,trim,tip,cream);
    driver.add(suit,tail,head,...hands);
    head.position.set(0,1.705,-.036);
    body.add(driver,boost,lights);
    kart.add(contactShadow(kit),body,...wheels);
    if(kit.finish)kart.traverse(m=>{
      if(m.material===plastic)m.material=coatings[kit.finish];
    });
    kart.userData.finish=kit.finish;
    kart.userData.driver=driver;
    kart.userData.wheels=wheels;
    kart.userData.head=head;
    let last=0,frontSpin=0,rearSpin=0,glance=0;
    kart.userData.drive=function(time,speed=0,steer=0,drift=0,boosting=false,brake=false,air=0,celebrate=0,lookBack=false){
      const dt=Math.max(0,Math.min(.1,time-last)),t=time+id*.757;
      last=time;
      frontSpin=(frontSpin-speed*dt/wheels[0].userData.radius)%TAU;
      rearSpin=(rearSpin-speed*dt/wheels[2].userData.radius)%TAU;
      const rate=Math.min(1,Math.abs(speed)/14), bob=Math.sin(t*3.53);
      for(let i=0;i<4;i++){
        const front=i<2;
        wheels[i].rotation.set(front?frontSpin:rearSpin,front?-.397*steer+.225*drift:0,0,'YXZ');
      }
      glance+=((lookBack?1:0)-glance)*(1-Math.exp(-14*dt));
      const lean=.073*steer+.092*drift, cheer=Math.max(celebrate,air), bounce=.5+.5*Math.sin(time*10);
      body.rotation.z=.32*lean;
      body.position.y=.006*bob+.007*Math.sin(t*34)*rate;
      driver.rotation.z=-.68*lean+air*.091+celebrate*.029*Math.sin(t*9);
      driver.position.y=air*.163+celebrate*(.085+.103*bounce);
      for(let i=0;i<2;i++){
        const s=sides[i];
        const wave=.34*Math.sin(10*time+1.7*i);
        hands[i].rotation.set((.429+wave)*cheer,-s*1.32*cheer,s*(.582+.27*wave)*cheer,'ZXY');
        hands[i].position.x=s*(.303+.054*cheer);
        hands[i].position.y=1.033+.045*cheer;
      }
      head.rotation.set((boosting ? .11 : 0)-(brake ? .112 : 0)+.019*bob+cheer*.112,
        -.239*steer-.183*drift+.041*Math.sin(t*2.13)+glance*1.54+.38*air,
        -.34*lean+.021*Math.sin(t*1.87)+celebrate*.126*Math.sin(t*8));
      head.position.y=1.705+.015*bob+.009*Math.sin(t*21)*rate;
      gaze.scale.y=Math.min(1,.061+13*Math.abs((t%4.16)-3.63));
      tail.rotation.z=-(.15+.04*rate)*Math.sin(t*5.2)+.74*lean;
      lights.material.color.setHex(brake?0xff674a:0xf81039);
      boost.visible=!!boosting;
      if(boosting)boost.scale.z=1.28+.19*Math.sin(t*52);
    };
    kart.userData.drive(0);
    return kart;
  };
})();
