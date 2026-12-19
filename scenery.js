/* Sunbeam Bay. All dimensions in metres. The island, landmarks and props are built
   once, in batches small enough that the camera can cull the far side of the bay. */
(() => {
  'use strict';

  window.buildScenery = function buildScenery(scene, track) {
    const T = window.THREE, {cos, sin, PI, abs, min, max, sqrt} = Math, TAU = PI * 2;
    let seed = 2921;
    function rand() {
      seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const between = (a,b) => a+(b-a)*rand(), pick = a => a[Math.floor(rand()*a.length)];
    const clamp = v => max(0,min(1,v));
    const lerp = (a,b,t) => a+(b-a)*t;
    const smooth = v => (v=clamp(v), v*v*(3-2*v));
    const cache = new Map();
    function rgb(c) {
      if (typeof c !== 'number') return c;
      if (!cache.has(c)) cache.set(c, new T.Color(c));
      return cache.get(c);
    }
    const mix = (a,b,t) => rgb(a).clone().lerp(rgb(b), clamp(t));
    const sunlit = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const unlit = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    const painted = () => new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
    const ocean=painted(), lamps=painted(), crystal=painted(), panes=painted();
    const cells = new Map();
    const animated = [];
    // Every draw batch carries a pigment ID and a bend weight at each vertex.
    // Keeping these on the same geometry lets each district change independently
    // without rebuilding the island or duplicating the meshes.
    const SOIL=0,STONE=1,LEAF=2,WOOD=3,FLOWER=4,PLASTER=5,TRIM=6,ACTOR=7;
    let part=SOIL,stem=null;
    const living=[];
    function life(mesh) {living.push(mesh);return mesh}
    const clock={value:0},styles={value:new T.Vector3()},wind={value:1};
    const maskSize=512,mask=new Uint8Array(maskSize*maskSize).fill(255);
    function shade(x,z,r,strength=.46,depth=r) {
      // Painted ambient occlusion under the props. The same projection is used
      // in the ground shader so no decal can float above a slope.
      const px=(x+64)*1.25,pz=(z+204)*1.25,rx=r*1.25,rz=depth*1.25;
      for(let j=max(0,Math.floor(pz-rz));j<=min(maskSize-1,pz+rz);j++)
        for(let i=max(0,Math.floor(px-rx));i<=min(maskSize-1,px+rx);i++) {
          const d=((i+.5-px)/rx)**2+((j+.5-pz)/rz)**2,k=j*maskSize+i;
          if(d<1)mask[k]=max(63,mask[k]*(1-strength*(1-d)**2));
        }
    }
    function monochrome(bytes,size,repeat=false) {
      const tex=new T.DataTexture(bytes,size,size,T.RedFormat);
      if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping;
      tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipMapLinearFilter;
      tex.generateMipmaps=true;tex.needsUpdate=true;
      return tex;
    }
    function brush() {
      const original=seed;
      const paper=new Uint8Array(256*256).fill(128);
      for(let i=0;i<7800;i++) {
        const x=Math.floor(rand()*256),y=Math.floor(rand()*256);
        const scale=i<670?4:1;
        const w=between(2,8)*scale,h=between(.57,1.63)*scale,tilt=between(-.42,.42);
        const tone=between(-1,1)*(i<670?21:38);
        for(let u=Math.ceil(-w);u<=w;u++)for(let v=Math.ceil(-h);v<=h;v++) {
          const d=1-(u/w)**2-(v/h)**2;
          if(d<=0)continue;
          const k=((y+v+Math.round(u*tilt))&255)*256+((x+u)&255);
          paper[k]=max(0,min(255,paper[k]+tone*sqrt(d)));
        }
      }
      seed=original;
      return monochrome(paper,256,true);
    }
    const ink=brush(),occlusion=monochrome(mask,maskSize);
    sunlit.onBeforeCompile=program=>{
      Object.assign(program.uniforms,{bayTime:clock,bayLook:styles,bayWind:wind,
        bayGrain:{value:ink},bayShade:{value:occlusion}});
      program.vertexShader=`
        attribute vec2 pigment;
        uniform vec3 bayLook;
        uniform float bayTime, bayWind;
        varying vec3 bayPos;
        varying vec2 bayMode;
        `+program.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float kind=pigment.x;
        float look=kind<1.5?bayLook.x:(kind<4.5?bayLook.y:(kind<6.5?bayLook.z:0.));
        bayMode=vec2(kind,look);
        bayPos=position;
        if (pigment.y>.0) {
          float breeze=sin(bayTime*1.73+position.x*.47+.25*position.z)
              +.37*sin(3.2*bayTime-.6*position.z);
          transformed+=vec3(1.,.36,.42)*breeze*pigment.y*bayWind*.00142;
        }
        vec3 paint=vColor.rgb;
        float value=dot(paint,vec3(.25,.58,.17));
        float leaf=step(paint.r*.91,paint.g);
        float cool=step(paint.r,paint.b);
        if(look>.5 && look<1.5) {
          if(kind<1.5) {
            vec3 clay=mix(vec3(1.,.34,.145),vec3(.025,.79,.57),leaf);
            vColor.rgb=mix(clay*(.5+value),vec3(1.,.89,.5),smoothstep(.53,.83,value));
          } else if(kind<4.5) {
            if(kind<2.5)vColor.rgb=mix(vec3(.19,.047,.55),vec3(1.,.35,.75),smoothstep(.04,.54,value));
            else if(kind<3.5)vColor.rgb=mix(vec3(.15,.042,.19),vec3(.95,.48,.31),value);
            else vColor.rgb=mix(vec3(.15,1.,.98),vec3(1.,.94,.01),step(.42,value));
          } else {
            vec3 toy=mix(vec3(1.,.044,.11),vec3(.015,.41,1.),cool);
            if(kind<5.5)toy=mix(vec3(1.,.53,.025),vec3(.08,.79,.95),cool);
            vColor.rgb=mix(toy,vec3(1.,.95,.78),smoothstep(.73,.94,value));
            if(value<.09)vColor.rgb=vec3(.012,.025,.16);
          }
        } else if(look>1.5) {
          if(kind<1.5) {
            vColor.rgb=mix(vec3(.035,.022,.19),vec3(.52,.12,.51),value);
            vColor.rgb=mix(vColor.rgb,vec3(.033,.32,.46)*(.35+value),leaf);
          } else if(kind<4.5) {
            if(kind<2.5)vColor.rgb=mix(vec3(.23,.025,.47),vec3(.035,1.,.8),smoothstep(.12,.64,value));
            else if(kind<3.5)vColor.rgb=vec3(.19,.035,.46)*(.3+value);
            else vColor.rgb=mix(vec3(1.,.015,.59),vec3(1.,.58,.05),step(.6,value));
          } else {
            vec3 tubes=mix(vec3(1.,.01,.31),vec3(.005,.89,1.),cool);
            if(value>.78)tubes=vec3(.085,.95,1.);
            vColor.rgb=kind<5.5?mix(vec3(.055,.016,.25),vec3(.27,.036,.42),value):
              mix(vec3(.015,.015,.083),tubes,smoothstep(.08,.34,value));
          }
        }
        `);
      program.fragmentShader=`
        varying vec3 bayPos;
        varying vec2 bayMode;
        uniform sampler2D bayGrain;
        uniform sampler2D bayShade;
        `+program.fragmentShader.replace('#include <opaque_fragment>',`
        float kind=bayMode.x,look=bayMode.y;
        vec2 canvas=bayPos.xz+bayPos.y*vec2(.66,1.27);
        float facing=abs(dot(normal,normalize(vViewPosition)));
        float edge=pow(max(0.,1.-facing),2.);
        if(look<.5) {
          float stain=texture2D(bayGrain,canvas*.081).r-.5;
          float strokes=texture2D(bayGrain,canvas*.34).r-.5;
          float textureStrength=kind<1.5 ? .92 : (kind<5.5 ? .68 : .34);
          outgoingLight*=1.+(stain+.56*strokes)*textureStrength;
          if(kind<1.5)outgoingLight+=vec3(.01,.012,.042)*(.68-stain);
          if(kind>1.5&&kind<4.5) {
            outgoingLight+=vec3(.16,.135,.027)*edge;
            outgoingLight*=vec3(1.04,1.,.94);
          }
        } else if(look<1.5) {
          float gloss=pow(max(0.,dot(normal,normalize(vec3(-.3,.58,.84)))),14.);
          outgoingLight+=vec3(.34*gloss+.066*edge);
          if(kind<.5||abs(kind-5.)<.5) {
            vec2 cell=fract(canvas*.73)-.5;
            float stud=smoothstep(.16,.24,length(cell));
            outgoingLight*=1.+(1.-stud)*(.1+.57*cell.y);
          }
        } else {
          outgoingLight+=diffuseColor.rgb*(edge*.88+.31);
          if(kind<1.5) {
            float h=kind<.5?(bayPos.x+bayPos.z)*.27:bayPos.y*.235+.11*sin(bayPos.z*.69);
            float line=abs(fract(h)-.5);
            outgoingLight+=vec3(.08,.32,.79)*(1.-smoothstep(.01,.05+fwidth(h),line))*.66;
          }
        }
        if(kind<.5) {
          float ao=texture2D(bayShade,(bayPos.xz+vec2(64.,204.))/409.6).r;
          outgoingLight*=mix(vec3(.55,.59,.81),vec3(1.),ao);
          outgoingLight*=ao*.76+.24;
        }
        #include <opaque_fragment>
        `);
    };

    // Tiny indexed geometry builder. Most props share one material and draw call.
    class Batch {
      constructor() {
        this.xyz = []; this.colors = []; this.indices = []; this.pigment=[];
      }
      geometry(material=sunlit) {
        const g = new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
        g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
        g.setIndex(this.indices);
        if (material === sunlit) {
          g.computeVertexNormals();
          g.setAttribute('pigment',new T.Uint8BufferAttribute(this.pigment,2));
        }
        g.computeBoundingSphere();
        // The geometry now owns compact typed arrays.
        this.xyz.length=this.indices.length=this.colors.length=this.pigment.length=0;
        return g;
      }
      mesh(material=sunlit) {
        const m = new T.Mesh(this.geometry(material),material);
        scene.add(m);
        return m;
      }
    }

    let b, bx,by,bz,cs,sn;
    const windows=new Batch(),bulbs=new Batch(),gems=new Batch(),halos=[],haloColors=[],haloData=[];
    function layer(batch,draw) {
      const saved=b;
      b=batch;
      draw();
      b=saved;
    }
    function halo(x,y,z,r,c,brightness=1) {
      const tint=rgb(c);
      halos.push(bx+x*cs+z*sn,by+y,bz+z*cs-x*sn);
      haloColors.push(tint.r,tint.g,tint.b);
      haloData.push(r,x*1.37+y*2+z,brightness);
    }
    function lamp(x,y,z,r,c) {
      layer(bulbs,()=>ball(x,y,z,r,r,r,c,5,3));
      halo(x,y,z,r*7,c,.7);
    }
    function site(x=0,y=0,z=0,angle=0,material=sunlit) {
      bx=x; by=y; bz=z; cs=cos(angle); sn=sin(angle);
      const key = material===unlit ? 'skyAndSea' : Math.floor(x/72)+','+Math.floor(z/72);
      if (!cells.has(key)) cells.set(key,[new Batch(),material]);
      b = cells.get(key)[0];
    }
    function moving() {
      bx=by=bz=sn=0; cs=1; b=new Batch();
    }
    function at(s,d,h) {
      const p=track.at(s,d);
      return [p.x,p.y+h,p.z];
    }
    function roadside(s,d,h=0,angle=0) {
      const p=track.at(s,d);
      site(p.x,p.y+h,p.z,p.angle+angle);
    }
    function vertex([x,y,z],color) {
      const c=rgb(color), i=b.xyz.length/3;
      b.xyz.push(bx+x*cs+z*sn,by+y,bz+z*cs-x*sn);
      b.colors.push(c.r,c.g,c.b);
      const sway=stem?min(225,(abs(x-stem.x)+abs(z-stem.z))*34):0;
      b.pigment.push(part,Math.floor(sway));
      return i;
    }
    function tri(p,q,r,col) {
      b.indices.push(vertex(p,col),vertex(q,col),vertex(r,col));
    }
    function quad(p,q,r,s,col) {
      const i=vertex(p,col);
      vertex(q,col); vertex(r,col); vertex(s,col);
      b.indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function box(x,y,z,w,h,d,c) {
      const x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2,z0=z-d/2,z1=z+d/2;
      const p=[x0,y0,z1],q=[x1,y0,z1],r=[x1,y1,z1],s=[x0,y1,z1];
      const a=[x0,y0,z0],e=[x1,y0,z0],f=[x1,y1,z0],g=[x0,y1,z0];
      quad(p,q,r,s,c); quad(e,a,g,f,c); quad(q,e,f,r,c); quad(a,p,s,g,c);
      quad(s,r,f,g,c); quad(q,p,a,e,c);
    }
    // Each profile is a list of [height,radius,x offset,z offset,optional tint].
    function loft(x,y,z,rings,col,n=9,zScale=1,caps=true) {
      const start=b.xyz.length/3;
      for (let j=0;j<rings.length;j++) {
        const [h,r,dx=0,dz=0,tint=col]=rings[j];
        for (let i=0;i<n;i++) {
          const a=TAU*i/n;
          vertex([x+dx+r*sin(a),y+h,z+dz+r*zScale*cos(a)],tint);
          if (!j) continue;
          const u=start+(j-1)*n+i,v=start+(j-1)*n+(i+1)%n;
          if(rings[j-1][1]>0)b.indices.push(u,v,v+n);
          if(r>0)b.indices.push(u,v+n,u+n);
        }
      }
      if (!caps) return;
      for (let side=0;side<2;side++) {
        const [h,r,dx=0,dz=0,tint=col]=rings[side?rings.length-1:0];
        if (!r) continue;
        const first=b.xyz.length/3;
        for (let i=0;i<n;i++) {
          const a=(side?1:-1)*TAU*i/n;
          vertex([x+dx+r*sin(a),y+h,z+dz+r*zScale*cos(a)],tint);
          if (i>1) b.indices.push(first,first+i-1,first+i);
        }
      }
    }
    function ball(x,y,z,rx,ry,rz,col,n=7,rows=4) {
      const profile=[];
      for(let i=0;i<=rows;i++) {
        const a=PI*i/rows;
        profile.push([-ry*cos(a), i===0 || i===rows ? 0 : rx*sin(a)]);
      }
      loft(x,y,z,profile,col,n,rz/rx,false);
    }
    function post(x,y,z,r,h,col,n=8,top=r) {
      loft(x,y,z,[[0,r],[h,top]],col,n);
    }
    function bar(p,q,r,col,n=5) {
      const line=new T.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2]).normalize();
      const u=new T.Vector3(0,1,0);
      if(abs(line.y)>.96) u.set(0,0,1);
      u.cross(line).normalize().multiplyScalar(r);
      const v=new T.Vector3().crossVectors(line,u);
      const k=b.xyz.length/3;
      for (let i=0;i<n;i++) {
        const a=TAU*i/n,dx=u.x*cos(a)+v.x*sin(a),dy=u.y*cos(a)+v.y*sin(a),dz=u.z*cos(a)+v.z*sin(a);
        vertex([p[0]+dx,p[1]+dy,p[2]+dz],col); vertex([q[0]+dx,q[1]+dy,q[2]+dz],col);
        const s=k+2*i,t=k+2*((i+1)%n);
        b.indices.push(s,t,t+1,s,t+1,s+1);
      }
    }

    // Project a height field onto the same curve used for the road and physics.
    // This also keeps palms and villas clear of the road at the tightest corners.
    const route=[], count=Math.ceil(track.length/2.5);
    for (let i=0;i<count;i++) {
      const p=track.at(i*track.length/count), q=track.at((i+1)*track.length/count);
      const dx=q.x-p.x,dz=q.z-p.z;
      route.push({x:p.x,y:p.y,z:p.z, dx,dz,dy:q.y-p.y, inv:1/(dx*dx+dz*dz)});
    }
    function ground(x,z) {
      let best=Infinity, distance,level,nx,nz,s;
      for (let i=0;i<count;i++) {
        const p=route[i], dx=x-p.x,dz=z-p.z;
        const t=clamp((dx*p.dx+dz*p.dz)*p.inv);
        const a=dx-t*p.dx,b=dz-t*p.dz,d2=a*a+b*b;
        if (d2>=best) continue;
        best=d2;
        distance=sqrt(d2)*(dz*p.dx-dx*p.dz>=0?1:-1);
        nx=a; nz=b;
        level=p.y-.19+p.dy*t;
        s=(i+t)*track.length/count;
      }
      const d=distance;
      const beach=29+3*sin(z*.081+x*.054)+3*cos(z*.04-x*.095);
      // A tidal channel cuts through the island beneath the suspension bridge.
      const channel=max(abs(s-732)-37+sin(x*.22)*2,d-36+cos(z*.14)*4);
      const shore=min(beach+d,channel);
      const y=d>0 ? lerp(level,5.5+sin(x*.1)*cos(z*.1),smooth((d-10)/19)) :
        level*clamp(shore/(beach-11));
      return {d,y:y*clamp(channel/9),shore,nx,nz,s};
    }
    const reserved=s=>(s>380&&s<477)||(s>680&&s<783)||(s>816&&s<921);
    // Keep the entire canopy beyond the guardrail, even where a palm leans in.
    function plantSite(x,z,yOffset,angle,radius,lean=0) {
      const g=ground(x+cos(angle)*lean,z-sin(angle)*lean);
      const shift=max(0,10.4+radius-abs(g.d))/max(.01,abs(g.d));
      x+=g.nx*shift; z+=g.nz*shift;
      site(x,ground(x,z).y+yOffset,z,angle);
    }
    function terrainPoint(x,z) {
      const {y,d,shore}=ground(x,z);
      const grain=.43+.26*sin(z*.44+x*.37)+.23*cos(x*.36-z*.17);
      let c=mix(0x53b958,0xbee24c,grain);
      if (d>14) c.lerp(rgb(0x2dac8a),smooth((d-14)/15));
      c.lerp(rgb(0xffc889),smooth((-d-10-grain*4)/4));
      c.lerp(rgb(0xfff3c7),smooth((10-shore)/7));
      const sea=mix(0x5ffbe0,0x16c4df,-shore/14).lerp(rgb(0x1194d5),smooth((-shore-12)/24));
      return {x,y,z,shore,c,sea};
    }

    // Clip the beach triangles at surf level. Two narrow scalloped ribbons of
    // breaking foam trace the changing shoreline, shading to deep blue water.
    const land=new Batch(), water=new Batch(), shoreDistance=[];
    function tile(p,q,r) {
      const points=[p,q,r];
      let loop=points;
      const thresholds=[0,-.64,-2.8,-3.03,-Infinity];
      const tint=[null,0xf2fff7,null,0xb9fcf3,null];
      for(let i=0;i<5 && loop.length;i++) {
        const inside=[],outside=[],threshold=thresholds[i];
        for(let j=0;j<loop.length;j++) {
          const a=loop[j], c=loop[(j+1)%loop.length], above=a.shore>=threshold;
          (above ? inside : outside).push(a);
          if(above === (c.shore>=threshold)) continue;
          const t=(threshold-a.shore)/(c.shore-a.shore);
          const pt={x:lerp(a.x,c.x,t),z:lerp(a.z,c.z,t),y:0,shore:threshold,c:0xffedbc,sea:mix(a.sea,c.sea,t)};
          inside.push(pt); outside.push(pt);
        }
        if (inside.length>=3) {
          b=i===0?land:water;
          let first,previous;
          for(let j=0;j<inside.length;j++) {
            const a=inside[j];
            // Most grid points are shared by six triangles. Only split a vertex
            // where we need a crisp change of colour at the shoreline.
            const id=(i===0 || i===4) && a.index!==undefined ?
              a.index : vertex([a.x,a.y,a.z],tint[i]||(i===0?a.c:a.sea));
            if (i===0 || i===4) a.index=id;
            if (i!==0) shoreDistance[id]=a.shore;
            if (!j) first=id;
            if (j>1) b.indices.push(first,previous,id);
            previous=id;
          }
        }
        loop=outside;
      }
    }
    moving();
    let prev=[];
    for (let z=-220;z<=230;z+=3) {
      const row=[];
      for (let x=-84;x<=363;x+=3) {
        const k=row.length;
        row.push(terrainPoint(x,z));
        if (prev.length && k) {
          tile(row[k-1],row[k],prev[k]);
          tile(row[k-1],prev[k],prev[k-1]);
        }
      }
      prev=row;
    }
    land.mesh().receiveShadow=true;
    if (window.buildBayWater) {
      const waterGeometry=water.geometry(ocean);
      waterGeometry.setAttribute('shore',new T.Float32BufferAttribute(shoreDistance,1));
      const tick=window.buildBayWater(scene,track,{ground,waterGeometry});
      if(tick)animated.push(tick);
    } else {
      water.mesh(ocean);
      moving();
      quad([-600,-.12,600],[900,-.12,600],[900,-.12,-600],[-600,-.12,-600],0x1194d5);
      b.mesh(ocean);
    }
    // Give each district a stable seed regardless of optional scenery layers.
    seed=3167608020;

    // Palm fronds have a high, pale central rib with alternating torn edges.
    part=LEAF;
    const greens=[0x16a878,0x78c838,0x129757,0xa6da32,0x3bbb46];
    function leaf(x,y,z,a,len,rise,droop,width,c,cuts) {
      const saved=part;part=LEAF;
      stem={x,z};
      const dx=sin(a),dz=cos(a);
      let last, left,right;
      const count=cuts?7:3;
      const light=mix(c,0xfffc6a,.19);
      for(let i=0;i<=count;i++) {
        const f=i/count,w=width*Math.pow(max(0,sin(PI*f)),.63);
        const u=x+dx*len*f,v=z+dz*len*f,h=y+rise*f-droop*f*f;
        const rib=[u,h,v];
        const l=[u+dz*w,h-.44*w,v-dx*w], r=[u-dz*w,h-.44*w,v+dx*w];
        if(i) {
          const tear=cuts && i>=3 && i<count;
          const u1=tear?[lerp(last[0],left[0],.42),lerp(last[1],left[1],.42),lerp(last[2],left[2],.42)]:left;
          const u2=tear&&i%2===0?[lerp(last[0],right[0],.28),lerp(last[1],right[1],.28),lerp(last[2],right[2],.28)]:right;
          const edge=mix(c,0x0b614f,(1-f)*.59);
          quad(last,rib,l,u1,mix(edge,light,.88*f));
          quad(last,u2,r,rib,edge);
        }
        last=rib;left=l;right=r;
      }
      part=saved;stem=null;
    }
    function palm(x,z,h,lean) {
      const g=ground(x,z);
      if (abs(g.d)<11.1 || g.shore<1.8) return;
      const bend=h*between(.1,.28),r=h*.052;
      plantSite(x,z,-.48,lean,min(5.9,h*.55)*1.15,bend);
      shade(bx,bz,3.8,.72);
      shade(bx+1.28,bz+.75,6.4,.25);
      part=WOOD;
      const rings=[[0,r*1.25]];
      for(let j=1;j<=9;j++) {
        const t=j/9,u=bend*t*(1.8-.8*t),w=r*(1-.5*t);
        rings.push([h*t-r*.28,w*1.04,u,0,0xd79751],[h*t,w*.95,u,0,0x9c542c]);
      }
      loft(0,0,0,rings,0xbe703e,7);
      for(let i=0;i<10;i++) {
        const a=i*TAU/10;
        const up=i%2;
        const l=min(5.9,h*.55)*between(.85,1.15);
        leaf(bend,h,0,a,l,l*(up?1.27:.72),l*between(1.05,1.27),l*.195,
          up? pick([0x91df26,0x59d132,0x6cdb39]):pick([0x16ba48,0x0d9e4b,0x22c358]),true);
      }
      for(let i=0;i<3;i++) {
        const a=i*TAU/3;
        ball(bend+.35*cos(a),h-.33,.35*sin(a),.37,.45,.37,0xa55223,6,3);
      }
      part=LEAF;
    }
    function bush(x,z,size) {
      const g=ground(x,z);
      if (abs(g.d)<10+size*.72 || g.shore<.7) return;
      plantSite(x,z,-.15,rand()*TAU,size*1.5);
      shade(bx,bz,size*2.47,.72);
      for(let j=0;j<3;j++) {
        const r=size*between(.55,.82);
        const x=(j-1)*size*.67,h=r*between(.68,1.2),c=pick(greens);
        tuft(x,h*.61,0,r,c);
        tuft(x+r*.38,h*.9,-r*.23,r*.69,mix(c,0xa3d933,.42));
        tuft(x,h*.46,r*.68*(j%2?1:-1),r*.54,mix(c,0x07885d,.35));
      }
    }
    function bloom(x,z) {
      const g=ground(x,z);
      if (abs(g.d)<10.35 || g.shore<3) return;
      const angle=rand()*TAU;
      const size=between(1,2.3);
      plantSite(x,z,-.16,angle,size);
      shade(bx,bz,size*1.6,.66);
      for(let j=0;j<6;j++) {
        const l=size*between(.62,.94);
        leaf(0,0,0,j*TAU/6,l,l*between(1,2.5),l*.78,l*.27,pick(greens),false);
      }
      if(rand()<.45) return;
      const color=pick([0xff4971,0xffab14,0xffeffb,0xff6644,0xff2460]);
      part=FLOWER;
      for(let j=0;j<3;j++) {
        const a=j*TAU/3;
        const dx=cos(a)*size*.38,dz=sin(a)*size*.38,h=size*between(.51,.9);
        for(let i=0;i<5;i++) {
          const u=i*TAU/5,r=.22*size;
          tri([dx,h,dz],[dx+cos(u-.49)*r,h+.16,dz+sin(u-.49)*r],[dx+cos(u+.49)*r,h+.16,dz+sin(u+.49)*r],color);
        }
        ball(dx,h+.048,dz,.08,.077,.08,0xffde23,5,3);
      }
      part=LEAF;
    }
    function boulder(x,z,r,base) {
      const g=ground(x,z);
      if (abs(g.d)<10+r) return;
      const saved=part;part=STONE;
      site(x,base??g.y,z,rand()*TAU);
      shade(x,z,2.35*r,.77);
      const c=pick([0xba9783,0xd2aa8d,0xcf8964,0xf5c68c]);
      loft(0,-r*.6,0,[[0,r*.6],[r*.85,r],[r*1.44,r*.61,.11*r],[r*1.55,r*.22,.25*r]],c,6,.82);
      part=saved;
    }

    for(let s=0; s<track.length; s+=between(8,14)) {
      if(reserved(s)) continue;
      for(const side of [-1,1]) {
        const p=track.at(s,side*between(12.8,17.8));
        if (rand() < (side>0 ? .82 : .40)) bush(p.x,p.z,between(1.25,3.4));
        const v=track.at(s+between(-4,4),side*between(10.7,12.6));
        if (rand()<(side>0 ? .97 : .67)) bloom(v.x,v.z);
        const r=track.at(s+4,side*between(13,22));
        if(rand()<.34) boulder(r.x,r.z,between(.7,2.4));
      }
    }
    for(let s=43; s<track.length-45; s+=between(16,25)) {
      if(reserved(s)) continue;
      const cluster=rand()<.35?2:1;
      for(let j=0;j<cluster;j++) {
        const outer=rand()<.41;
        const p=track.at(s+j*5,(outer?-1:1)*between(13.4,19.5));
        palm(p.x,p.z,between(6.4,11.7),p.angle+between(-1.6,1.6));
      }
    }
    // Hero palms framing the grid and the route out of the starting gate.
    [[-14,-18,10],[-15,-39,8],[-19,-44,10],[14,-28,9.6],[16,-8,7],[13,9,10],
      [17,29,8],[-15,20,10.6],[-18,26,7.3],[-12,52,8]].forEach(
      ([x,z,h])=>palm(x,z,h,x<0?1.75:-1.3));

    // Roadside hibiscus, frangipani and clumps of ginger. The petals cup up
    // towards the viewer; each flower is drawn as a small folded pinwheel.
    function hibiscus(x,y,z,r,c,rotation) {
      const saved=part;
      part=FLOWER;
      const center=[x,y,z],pale=mix(c,0xffeed8,.38);
      function point(a,t,h) {
        const u=sin(a)*r*t,v=cos(a)*r*t;
        return [x+u,y+.83*v+h*.54,z-.54*v+h*.83];
      }
      for(let j=0;j<5;j++) {
        const a=rotation+j*TAU/5;
        const left=point(a-.42,.69,r*.19),right=point(a+.53,.79,r*.13),tip=point(a+.13,1,r*.29);
        tri(center,left,tip,c);
        tri(center,tip,right,pale);
      }
      const tip=point(0,0,r*.38);
      for(let j=0;j<5;j++)tri(tip,point(j*TAU/5,.29,r*.11),point((j+1)*TAU/5,.29,r*.11),0xffbf18);
      part=saved;
    }
    function tuft(x,y,z,r,c) {
      loft(x,y,z,[[-r*.52,r*.6,0,0,0x086854],[-r*.12,r,0,0,mix(c,0x006745,.45)],
        [r*.35,r*.84],[r*.67,r*.51,0,0,mix(c,0xd8f257,.26)],[r*.76,0,0,0,mix(c,0xffff6d,.34)]],c,6,.86,false);
    }
    const gardens=[];
    function garden(s,side) {
      const p=track.at(s,side*11.68),g=ground(p.x,p.z);
      if(abs(g.d)<11.25||g.shore<5)return;
      const angle=p.angle-side*1.19;
      site(p.x,g.y-.06,p.z,angle);
      gardens.push([p.x,g.y,p.z]);
      shade(p.x,p.z,3,.76);
      const palette=pick([[0xff3769,0xffc2a1],[0xff7719,0xffe95a],[0xff4f88,0xffb7df],[0xfffdda,0xffad2a]]);
      for(let j=-2;j<=2;j++) {
        const x=j*.68,h=between(.73,1.39),r=between(.66,1.14);
        tuft(x,h*.52,-.24,r,pick(greens));
        if(j%2===0) {
          for(let k=0;k<5;k++)leaf(x,h*.7,-.12,k*TAU/5,.81,between(1.31,2.89),1.14,.24,pick(greens),false);
        }
        hibiscus(x,h+.28,between(.18,.48),between(.26,.51),palette[abs(j)%2],j);
      }
    }
    const gardenSeed=seed;
    for(let s=2;s<track.length;s+=between(8.4,13.8)){
      if(reserved(s))continue;
      garden(s,rand()<.55?1:-1);
      if(rand()<.59&&!reserved(s+5))garden(s+5,1);
    }
    for(const s of [7,19,31,44,58,72,180,273,496,610,652,957,978]) garden(s,-1);
    // Small flowering shade trees over the cafe terraces.
    for(const s of [17,48,82,147,213,268,305,341,483,549,627,672,798,938,966]){
      const side=[147,213,341,483,627,798,938].includes(s)?-1:1;
      const p=track.at(s,side*15.97),g=ground(p.x,p.z);
      if(abs(g.d)<15.36)continue;
      site(p.x,g.y-.48,p.z,p.angle-side*PI/2);
      shade(p.x,p.z,5,.72);
      const h=between(3.77,5.3);
      part=WOOD;
      loft(0,0,0,[[0,.58],[h*.47,.33,-.14,.09],[h,.21,.25,.25]],0xa45538,7);
      for(let i=0;i<6;i++) {
        const a=i*TAU/6,u=cos(a)*1.72,v=sin(a)*1.66,y=h+between(-.51,.73);
        bar([0,h*.46,0],[u,y,v],.17,0x984326);
        part=LEAF;
        tuft(u,y,v,between(1.73,2.34),pick(greens));
        part=FLOWER;
        for(let k=0;k<4;k++) {
          const angle=a+k*1.57;
          const color=pick([0xff5779,0xff989c,0xff3f6e,0xffadb3]);
          ball(u+.96*cos(angle),y+.85+.27*sin(k),v+.87*sin(angle),.67,.56,.69,color,6,3);
        }
        part=WOOD;
      }
      part=LEAF;
      tuft(0,h+1.13,0,2.35,0x53a74f);
    }
    seed=gardenSeed;
    // Striped beach parasols with a scalloped edge.
    part=TRIM;
    const accents=[0xff435c,0xffae0e,0x14d1ce,0xf75a1b,0x3592fe,0xf466b6];
    for (const s of [23,50,71,79,151,158,177,194,212,366,392,404,463,471,487,509,619,640,708,735,752,865,872,902,950,961,980]) {
      if(reserved(s)) continue;
      const p=track.at(s,-between(15,21)),g=ground(p.x,p.z);
      if(g.d>-13 || g.shore<2) continue;
      site(p.x,g.y-.45,p.z,rand()*TAU);
      const size=between(1.8,2.4);
      shade(bx,bz,3.4,.6);
      post(0,0,0,.08,3.75,0xcf762f,6);
      const c=pick(accents);
      for(let i=0;i<12;i++) {
        const a=TAU*i/12, e=TAU*(i+1)/12, color=i%2===0?c:0xfffbe9;
        const l=[size*sin(a),2.98,size*cos(a)],r=[size*sin(e),2.98,size*cos(e)];
        tri([0,3.73,0],l,r,color);
        tri(l,[size*sin((a+e)/2),2.65,size*cos((a+e)/2)],r,color);
      }
      ball(0,3.76,0,.15,.14,.15,c,6,3);
    }

    // Volcanic sea stacks and rounded jungle peaks in the island interior.
    part=STONE;
    function peak(x,z,r,h,offshore=false) {
      const g=ground(x,z);
      r=min(r,abs(g.d)-10.5);
      if(r<4) return;
      if(!offshore)shade(x,z,r*1.29,.71);
      const color=pick([0x2aad83,0x39af65,0x36ba61,0x0db580]);
      site(x,offshore?-.25:2.1,z,rand()*TAU);
      const top=pick([0xbadb41,0x7fe03d,0x6cce31]);
      if(offshore) {
        loft(0,0,0,[[0,r*1.18],[.4,r*1.14],[1.4,r*.89]],0xffdc9a,12);
        loft(0,0,0,[[0,r],[h*.26,r*.86],[h*.60,r*.83],[h*.80,r*.64]],0xc78161,9);
        loft(0,0,0,[[h*.68,r*.79],[h*.8,r*.81],[h*.92,r*.66,0,0,top],[h,r*.28,0,0,top]],color,10);
        // Strata, smaller outcrops and windblown trees break up the silhouettes.
        const checkpoint=seed;
        for(let j=0;j<8;j++) {
          const a=j*TAU/8,x=cos(a)*r*.86,z=sin(a)*r*.86;
          const rise=between(.18,.65)*h,span=between(.17,.38)*r;
          loft(x,0,z,[[0,span],[rise*.79,span*.83],[rise,span*.7]],pick([0xd47553,0xac6550,0xd0926b]),6);
          loft(x,0,z,[[rise*.88,span*.78],[rise,span*.84],[rise+1.26,span*.5]],pick(greens),7);
          if(j%2===1) {
            const dx=cos(a)*r*.5,dz=sin(a)*r*.5,tall=between(2.8,5.4);
            bar([dx,h*.9,dz],[dx+1,h+tall,dz],.32,0x9e653c);
            for(let k=0;k<6;k++) leaf(dx+1,h+tall,dz,k*PI/3,3.1,2.8,3.71,.92,pick(greens),false);
          }
        }
        seed=checkpoint;
      } else {
        loft(0,0,0,[[0,r,0,0,0x1a9c61],[h*.26,r*.91],[h*.70,r*.68,r*.09],
          [h*.91,r*.46,r*.15,0,top],[h,r*.13,r*.18,0,top]],color,12,.93);
        for(let i=0;i<4;i++) {
          const a=i*TAU/4, radius=r*.83,size=min(r*.19,5.8);
          for(let j=-1;j<=1;j++) {
            const u=a+j*.19,span=size*(1-abs(j)*.21);
            ball(cos(u)*radius+r*.04,h*.28-j*size*.15,sin(u)*radius*.93,
              span,span*.94,span,j===0?0x58bd4b:0x40a450,6,3);
          }
        }
      }
    }
    [[112,-2,55,57],[155,19,44,44],[91,-35,34,38],[118,42,39,32],
      [61,16,29,19],[53,-71,26,27],[178,-30,29,31],[224,-51,22,21],
      [171,81,21,25],[192,70,17,28],[42,58,15,22],[183,10,18,19],
      [80,-89,15,19],[97,67,20,21],[210,-33,20,16],[144,74,10,18]
    ].forEach(args=>peak(...args));
    [[-83,-89,17,21],[-100,-75,13,13],[-79,59,24,21],[-68,79,17,26],
      [-26,175,26,22],[68,186,16,21],[87,186,14,12],[225,220,17,23],
      [243,200,9,16],[318,84,26,31],[341,68,17,21],[354,-87,16,18],
      [350,-112,22,27],[227,-204,25,27],[255,-204,18,33],
      [119,-205,19,27],[99,-215,15,19],[17,-223,24,27],[-41,-162,22,19]
    ].forEach(args=>peak(...args,true));

    const white=0xfff5da,navy=0x164568,red=0xff3839,glass=0x1b89b3;
    part=TRIM;
    const guests=[],signFaces=new Batch(),signUV=[];
    const names=['GELATO','CAFÉ','SURF','MANGO','BAKERY','SODA'];
    function sidewalkSign(w,index) {
      const x=w*.48,z=5.44,top=5.58;
      box(x,top,5.21,.17,.17,3.97,navy);
      box(x,top-.15,3.66,.46,.61,.32,navy);
      for(const d of [-1,1])box(x,top-.38,z+d*1.21,.071,.74,.091,0xe6a33c);
      box(x,top-1.31,z,.21,1.53,3.42,navy);
      box(x,top-1.31,z,.25,1.37,3.29,0xffbf4a);
      for(const direction of [-1,1]){
        const d=x+direction*.133,bottom=top-1.92;
        const l=z+direction*1.57,r=z-direction*1.57;
        layer(signFaces,()=>quad([d,bottom,l],[d,bottom,r],[d,bottom+1.22,r],[d,bottom+1.22,l],white));
        const a=1-(index+1)/names.length,e=1-index/names.length;
        signUV.push(0,a,1,a,1,e,0,e);
      }
      lamp(x,top,7.19,.17,0xffe683);
    }
    function finishSigns() {
      if(typeof document==='undefined')return;
      const canvas=document.createElement('canvas');
      canvas.width=512;canvas.height=200*names.length;
      const ctx=canvas.getContext('2d');
      const colors=['#bd2355','#286474','#2254aa','#da5220','#985331','#038679'];
      names.forEach((name,i)=>{
        ctx.save();ctx.translate(0,200*i);
        ctx.fillStyle=colors[i];ctx.fillRect(0,0,512,200);
        ctx.strokeStyle='#ffdda2';ctx.lineWidth=7;
        ctx.beginPath();ctx.roundRect(10,10,492,180,32);ctx.stroke();
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fffae0';
        ctx.font='900 101px Rubik, Arial, sans-serif';ctx.fillText(name,256,104,426);
        for(const y of [35,165]){
          ctx.fillStyle='#ffdf80';
          ctx.fillRect(154,y-2,78,4);ctx.fillRect(280,y-2,78,4);
          ctx.beginPath();ctx.moveTo(256,y-10);ctx.lineTo(266,y);ctx.lineTo(256,y+10);ctx.lineTo(246,y);ctx.fill();
        }
        ctx.restore();
      });
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      const mat=new T.MeshBasicMaterial({map});
      const signs=signFaces.mesh(mat);
      signs.geometry.setAttribute('uv',new T.Float32BufferAttribute(signUV,2));
      animated.push((t,dusk,env)=>mat.color.setScalar((env.town===2?1.62:1)+.42*dusk));
    }
    function terrace(w,h,s,c) {
      const i=Math.floor(s/17)%names.length;
      const y=h-2.83;
      // Tile courses, projecting eaves and painted quoins.
      for(let j=1;j<6;j++) {
        const v=j/6;
        const x=w*.5+.6-3*v;
        bar([-x,h+2.1*v,4*(1-v)],[x,h+2.1*v,4*(1-v)],.046,0xbd5429,4);
      }
      for(const side of [-1,1]) {
        box(side*(w*.5-.13),h*.49,3.52,.32,h,.27,white);
        for(let j=0;j<4;j++)box(side*(w*.5-.23),.5+j*.57,3.66,.52,.43,.09,0xffdfae);
        // Framed display glass and painted shutters at street level.
        const x=side*w*.326;
        box(x,1.49,3.65,2.28,1.97,.28,white);
        layer(windows,()=>box(x,1.45,3.82,1.94,1.67,.08,0xffed9c));
        for(let k=-1;k<=1;k++)box(x+k*.69,1.42,3.93,.071,1.6,.1,0x35657b);
        box(x,.58,3.82,2.26,.21,.62,c);
        // Striped awnings on the gable ends.
        for(let j=0;j<8;j++){
          const a=j*.68-2.72,b=a+.68,tone=j%2===0?c:white;
          const inner=side*w*.5,outer=side*(w*.5+1.59);
          quad([inner,2.97,a],[inner,2.97,b],[outer,2.36,b],[outer,2.36,a],tone);
          quad([outer,2.36,a],[outer,2.36,b],[outer,2.09,b],[outer,2.09,a],tone);
        }
        layer(windows,()=>box(side*(w*.5+.06),1.16,0,.14,1.91,4.48,0xfffff3));
        for(let j=-2;j<=2;j++)box(side*(w*.5+.17),1.22,j*1.1,.21,2.1,.11,white);
      }
      box(0,1.32,3.91,1.76,2.32,.17,navy);
      layer(windows,()=>box(0,1.46,4.04,1.46,1.63,.09,0xfffae2));
      box(0,1.26,4.13,.089,2.19,.13,white);
      // Wrought-iron railings and a pair of hanging planters.
      box(0,y,4.32,4.68,.21,1.81,white);
      for(let j=-6;j<=6;j++)box(j*.36,y+.56,5.12,.056,1.1,.061,navy);
      for(const u of [.33,1.09])box(0,y+u,5.12,4.62,.088,.094,navy);
      for(const sign of [-1,1]){
        box(sign*2.24,y+1.09,4.32,.085,.088,1.66,navy);
        box(sign*2.24,y+.6,5.12,.17,1.19,.17,navy);
        lamp(sign*2.24,y+1.29,5.12,.168,0xffdd63);
        box(sign*1.6,y+.62,5.23,1.15,.52,.49,0xc96c43);
        part=LEAF;
        tuft(sign*1.6,y+.93,5.25,.52,0x389952);
        hibiscus(sign*1.6,y+1.03,5.54,.38,0xff3873,1);
        part=TRIM;
      }
      if(s%3!==0)guests.push([bx+sn*4.32,by+y+.08,bz+cs*4.32,Math.atan2(sn,cs)]);
      if(s%3!==1||s<85)sidewalkSign(w,i);
      // Warm promenade lamps.
      if(s%4===1||s%4===2) {
        const x=w*.41,z=8.13;
        post(x,-1.14,z,.115,5.04,navy,7);
        post(x,-1.22,z,.34,1.76,navy,8,.19);
        post(x,3.73,z,.41,.19,0xe99e3a,8);
        lamp(x,4.24,z,.43,0xffde76);
        post(x,4.52,z,.58,.45,navy,8,.14);
        post(x,4.93,z,.084,.35,0xe7b442,6);
      }
    }
    // Villas follow the inside of the bends, with open blue shutters and awnings.
    function villa(s,offset) {
      if(reserved(s)) return;
      const p=track.at(s,offset),g=ground(p.x,p.z);
      if(g.d<19) return;
      site(p.x,g.y,p.z,p.angle-PI/2+between(-.18,.18));
      shade(bx,bz,11,.77);
      const h=pick([6,8.6,9.2]), w=between(8.8,11.7);
      const stucco=pick([0xffe7b3,0xfff1db,0xffb387,0x8ededa,0xffd569]);
      const roof=pick([0xef5a2a,0xf14538,0xd53e2b,0x1a92bb]);
      const awning=pick([0x04b2aa,roof,0xf95b3d,0xffb20f]);
      part=PLASTER;
      box(0,h/2-1,0,w,h+2,7,stucco);
      part=TRIM;
      box(0,-2.44,0,w-.22,5.68,6.78,0xf1aa74);
      box(0,h-.13,0,w+.32,.42,7.4,white);
      box(0,.32,0,w+.24,.66,7.19,white);
      // Low hipped roof and an off-centre chimney.
      const a=w/2+.6;
      const lb=[-a,h,-4],rb=[a,h,-4],lf=[-a,h,4],rf=[a,h,4];
      const l=[3-a,h+2.1,0],r=[a-3,h+2.1,0];
      quad(lf,rf,r,l,roof); quad(rb,lb,l,r,roof); tri(lb,lf,l,roof); tri(rf,rb,r,roof);
      bar(l,r,.22,roof);
      box(w*.26,h+1.4,-1.7,.85,3,.86,stucco);
      box(w*.26,h+2.93,-1.7,1.06,.27,1.03,roof);
      for (let j=0;j<(h>7?2:1);j++) {
        const y=h-1.78-j*2.82;
        for(const x of [-w*.31,0,w*.31]) {
          box(x,y,3.59,1.44,1.95,.16,white);
          layer(windows,()=>box(x,y,3.69,1.14,1.64,.1,white));
          box(x,y,3.76,.085,1.7,.072,white);
          box(x,y+.18,3.76,1.2,.09,.072,white);
          for (const sign of [-1,1]) box(x+sign*.86,y,3.62,.52,1.7,.17,glass);
          box(x,y-.91,3.79,1.67,.18,.5,white);
          if(j===0&&x!==0) {
            box(x,y-.81,3.93,1.5,.31,.47,0xbb4728);
            for(let k=-1;k<=1;k++) {
              const u=x+k*.48;
              ball(u,y-.59,3.97,.33,.23,.28,0x1fba4a,5,3);
              ball(u,y-.43,4.07,.16,.16,.15,k?0xff4579:0xffdb0b,5,3);
            }
          }
        }
        for(const side of [-1,1]) for(const dz of [-1.9,1.9]) {
          layer(windows,()=>box(side*w*.5,y,dz,.2,1.69,1.37,0xffe9a7));
          box(side*(w*.5+.11),y-.85,dz,.48,.21,1.61,white);
          box(side*(w*.5+.14),y+.09,dz,.09,.1,1.5,white);
          box(side*(w*.5+.14),y,dz,.09,1.62,.084,white);
          for(const dir of [-1,1])box(side*(w*.5+.1),y,dz+dir*.85,.22,1.7,.37,glass);
        }
      }
      box(0,1.17,3.63,2.12,2.6,.44,glass);
      for(const x of [-1.52,1.52])lamp(x,1.94,3.8,.19,0xffd86c);
      for (let i=0;i<10;i++) {
        const x=(i-5)*.52;
        const c=i%2===0?awning:white;
        quad([x,2.32,5.2],[x+.52,2.32,5.2],[x+.52,2.95,3.53],[x,2.95,3.53],c);
        quad([x,2.04,5.2],[x+.52,2.04,5.2],[x+.52,2.32,5.2],[x,2.32,5.2],c);
      }
      terrace(w,h,s,awning);
    }
    for(const s of [10,26,41,57,73,117,133,177,193,256,272,288,304,320,396,420,456,473,490,509,527,635,651,669,691,706,723,772,789,808,893,960,977]) villa(s,between(21.5,26.5));

    finishSigns();
    // Sunbeam light, on a little breakwater overlooking turn one.
    function lighthouse(x,z) {
      site(x,0,z,.12);
      loft(0,0,0,[[-.5,13],[3,11],[4.3,8.7]],0xd98559,11);
      loft(0,0,0,[[3.6,10.7],[4.4,10.3],[5.3,8.45]],0x94e239,13);
      post(0,5.3,0,5.25,1.1,white,18,4.98);
      for(let i=0;i<5;i++) {
        const h=6.38+4.35*i,r=4.64-i*.43;
        post(0,h,0,r,4.35,i%2?red:white,20,r-.43);
        for(const a of [0,PI/2,PI,-PI/2]) {
          ball(sin(a)*(r-.2),h+2.25,cos(a)*(r-.2),.59,.81,.59,navy,8,5);
        }
      }
      post(0,27.9,0,2.65,1,navy,20,3.77);
      post(0,28.9,0,3.77,.36,white,20);
      post(0,29.25,0,2.35,.59,red,16);
      layer(bulbs,()=>post(0,29.84,0,2.07,3.25,0xffe98e,16));
      for(let i=0;i<8;i++)halo(2.2*sin(i*PI/4),31.36,2.2*cos(i*PI/4),10,0xffdf65,.63);
      for(let i=0;i<16;i++) {
        const a=TAU*i/16,q=TAU*(i+1)/16;
        bar([sin(a)*3.54,29.25,cos(a)*3.54],[sin(a)*3.54,30.38,cos(a)*3.54],.072,navy);
        bar([sin(a)*3.54,30.38,cos(a)*3.54],[sin(q)*3.54,30.38,cos(q)*3.54],.074,navy);
        if(i%2===0) post(sin(a)*2.06,29.84,cos(a)*2.06,.15,3.3,navy,6);
      }
      post(0,33.05,0,2.78,.27,navy,16);
      post(0,33.32,0,2.89,2.39,red,16,.43);
      post(0,35.6,0,.115,3.03,navy,6);
      ball(0,35.8,0,.43,.43,.43,0xffc823);
      quad([0,37.1,0],[2.89,36.55,0],[2.89,38.03,0],[0,38.62,0],red);
      for(let i=0;i<24;i++) {
        const a=TAU*i/24;
        boulder(x+cos(a)*12,z+sin(a)*12,between(1.5,3.8),0);
      }
    }
    lighthouse(-7,-132);
    moving();
    for(let i=0;i<12;i++) {
      const point=(j,z)=>[sin(j*PI/6)*z*.13,cos(j*PI/6)*z*.13,z];
      const start=vertex(point(i,1.7),0xffed97);
      vertex(point(i+1,1.7),0xffed97);
      vertex(point(i+1,62),0x000000);
      vertex(point(i,62),0x000000);
      b.indices.push(start,start+1,start+2,start,start+2,start+3);
    }
    const beamMat=painted();
    beamMat.transparent=true;beamMat.blending=T.AdditiveBlending;beamMat.depthWrite=false;
    const beacon=b.mesh(beamMat);
    beacon.position.set(-7,31.45,-132);
    animated.push((t,dusk)=>{
      beacon.rotation.y=t*.63;beamMat.opacity=.155*smooth((dusk-.27)/.7);
      beacon.visible=beamMat.opacity>.004;
    });

    // Pier and observation wheel. Only the wheel spins; cabin pivots stay upright.
    function wheel(x,z) {
      const radius=21.5, height=29, count=14;
      site(x,0,z);
      box(0,1.95,0,59,2.2,14,0xd19250);
      box(0,3.05,0,59.5,.42,14.5,white);
      for (let i=-27;i<=27;i+=6) for (const s of [-1,1]) post(i,-.3,s*6,.5,2.25,0x7d493c);
      for (const s of [-1,1]) {
        for(const j of [-1,1]) {
          bar([j*12,3,s*5.9],[0,height,s*2.4],.83,white,9);
          bar([j*6,16,s*4.15],[0,height,s*2.4],.87,red,9);
        }
        bar([0,height,s*2.2],[0,height,s*3.5],2.32,red,15);
        ball(0,height,s*3.47,2.03,2.03,.72,0xffbd18,10,7);
      }
      moving();
      const rim=(i,r,d)=>[cos(i*TAU/count)*r,sin(i*TAU/count)*r,d];
      for (let i=0;i<count;i++) {
        for (const s of [-1,1]) {
          bar([0,0,0],rim(i,radius,s*1.55),.18,white);
          bar(rim(i,radius,s*1.55),rim(i+1,radius,s*1.55),.45,0xff6626);
          bar(rim(i,radius-2.4,s*1.55),rim(i+1,radius-2.4,s*1.55),.21,0xffbe10);
          bar(rim(i+.5,(radius-2.4)*.975,s*1.55),rim(i,radius,s*1.55),.14,0xffe139);
        }
        bar(rim(i,radius,-1.55),rim(i,radius,1.55),.25,white);
      }
      const frame=b.mesh();
      frame.position.set(x,height,z);
      moving();
      for(let i=0;i<count;i++) {
        for(const s of [-1,1]) {
          for(let j=0;j<5;j++) {
            const d=rim(i,radius,s*1.99),e=rim(i+1,radius,s*1.99);
            ball(...d.map((v,k)=>lerp(v,e[k],j/5)),.27,.27,.27,j%2?0xfff7b9:0xffc123,5,3);
          }
          const a=i*TAU/count;
          const spoke=(angle,r)=>[cos(angle)*r,sin(angle)*r,s*3.55];
          tri(spoke(a-.19,2.32),spoke(a,4.05),spoke(a+.19,2.32),0xffdd25);
        }
      }
      frame.add(b.mesh(lamps));
      moving();
      post(0,-3,0,1.41,1.3,0xffffff,10,1.68);
      post(0,-1.7,0,1.44,1.6,0x597a92,10);
      post(0,-.1,0,1.72,.43,0xffffff,10,.7);
      const cabins=new T.InstancedMesh(b.geometry(),sunlit,count);
      scene.add(cabins);
      cabins.position.copy(frame.position);
      const mat=new T.Matrix4();
      for(let i=0;i<count;i++) cabins.setColorAt(i,rgb(accents[i%accents.length]));
      function spin(t) {
        const a=t*.098;
        frame.rotation.z=a;
        for(let i=0;i<count;i++) {
          const theta=i*TAU/count+a;
          cabins.setMatrixAt(i,mat.makeTranslation(radius*cos(theta),radius*sin(theta),0));
        }
        cabins.instanceMatrix.needsUpdate=true;
      }
      spin(0);
      // Optional island events animate the real wheel, including its cabins.
      scene.userData.bayWheel={frame,cabins,spin,pivot:frame.position.clone()};
      animated.push(spin);
    }
    wheel(6,132);

    // Small regatta just outside the surf.
    function boat(x,z,yaw) {
      site(x,0,z,yaw);
      const c=pick(accents);
      loft(0,0,0,[[-.1,3.12],[.45,4],[1,4.8]],white,10,.33);
      loft(0,0,0,[[.88,4.7],[1.22,4.93]],c,10,.33);
      post(0,1.2,0,.09,10.8,white);
      tri([-.25,2.16,0],[-.25,11.4,0],[-4.46,2.16,.32],white);
      tri([.2,2.16,0],[4.88,2.16,.31],[.2,10,0],c);
      tri([0,11.92,0],[2.05,11.53,0],[0,11.04,0],red);
      quad([-.25,4,.045],[-.25,5,.045],[-3.12,5,.26],[-3.62,4,.3],c);
    }
    if(!window.buildBayWater) [[-61,11,.29],[-48,-40,.93],[-63,-115,.85],[48,-186,.16],[133,-164,.78],
      [192,-138,-.3],[285,-150,.36],[333,-7,.93],[311,11,-1],[298,71,.71],
      [248,152,.45],[201,180,1.04],[163,217,.2],[88,144,.5],[-27,96,.26]
    ].forEach(args=>boat(...args));

    seed=1629584313;
    // Cottony cloud banks. Unlit gradients retain the light, clean silhouettes.
    function cloud(x,y,z,size) {
      site(x,y,z,rand()*TAU,unlit);
      const light=0xfffef8,blue=0xc1e7ff;
      function puff(dx,h,r) {
        loft(dx,h,0,[[-r*.68,r*.22,0,0,blue],[-r*.63,r*.73,0,0,blue],[-r*.2,r,0,0,0xeaf9ff],
          [r*.23,r],[r*.68,r*.75],[r*.91,r*.43],[r,.04*r]],light,9,.88);
      }
      puff(-size,size*.39,size*.67);
      puff(0,size*.63,size);
      puff(.97*size,size*.39,size*.63);
      puff(1.6*size,size*.24,size*.42);
    }
    for(let i=0;i<31;i++) {
      const a=TAU*i/31,r=between(196,270);
      cloud(140+r*cos(a),between(34,71),r*sin(a),between(9,24));
    }
    cloud(94,67,-10,17);
    cloud(184,56,92,15);
    cloud(-68,24,-133,19);

    function balloon(x,y,z,scale,primary,secondary) {
      moving();
      const rings=[[-1.28,.24],[-.98,.42],[-.49,.86],[0,1],[.45,.91],[.8,.57],[.94,.22],[.98,0]];
      const n=16;
      const point=(j,i)=>[sin(TAU*i/n)*rings[j][1],rings[j][0],cos(TAU*i/n)*rings[j][1]];
      for(let i=0;i<n;i++) {
        const c=i%4===0?secondary:i%2===0?primary:white;
        for(let j=0;j<rings.length-1;j++)
          quad(point(j,i),point(j,i+1),point(j+1,i+1),point(j+1,i),c);
      }
      post(0,-1.72,0,.18,.25,0x99502e,8,.21);
      post(0,-1.49,0,.23,.045,0xffbe3c,8);
      for(const s of [-1,1]) for(const j of [-1,1])
        bar([s*.14,-1.46,j*.14],[s*.16,-1.26,j*.16],.012,navy);
      const m=life(b.mesh()),phase=rand()*TAU;
      m.scale.setScalar(scale);
      m.position.set(x,y,z);
      animated.push(t=>{
        m.position.y=y+1.3*sin(t*.61+phase);
        m.rotation.y=t*.085+phase;
        m.rotation.z=.052*sin(t*.42+phase);
      });
    }
    balloon(15,31,63,5.8,0xf73546,0xffb50a);
    balloon(-42,29,-93,6.4,0xff5b1b,0xf82460);
    balloon(144,39,-163,7.7,0x7147d6,0xff448e);
    balloon(269,45,74,9.1,0xff4534,0xffb816);
    balloon(106,38,135,7.7,0x00d1ef,0x2f6df1);

    // A double-shell tunnel. The rock roof casts shadows on the road while the
    // underside has its own blue-violet light, independent of the time of day.
    function grotto() {
      const first=388,last=469,n=18;
      const inside=[[-12,-1.6],[-11.9,3],[-12.6,7.4],[-9.7,10.4],[-5.6,12.2],
        [0,13.2],[5.2,12.7],[9.8,10.7],[12,7.6],[12.6,3],[12,-1.6]];
      const outside=[[-23,-2],[-24,4.2],[-22.5,9],[-19,15.6],[-13,20.5],
        [0,22],[12.6,20.8],[17.4,16.8],[20,12],[22.7,5],[24,-2]];
      const wall=[0x223266,0x2a2860,0x202253,0x302970,0x303983,0x1d254c];
      const rock=[0x475584,0x594f95,0x7263a7,0x4782ac,0x8673c2];
      function facets(a,b,c,d,c1,c2) {
        if(rand()<.5) {tri(a,b,c,c1);tri(a,c,d,c2)}
        else {tri(a,b,d,c1);tri(b,c,d,c2)}
      }
      const shell=new Batch();
      moving();
      let prevIn,prevOut;
      for(let i=0;i<=n;i++) {
        const s=lerp(first,last,i/n);
        function slice(profile,jitter) {
          return profile.map(([x,y])=>at(s+between(-.7,.7),x+between(-jitter,jitter),y+between(-jitter,jitter)));
        }
        const inner=slice(inside,.7),outer=slice(outside,1.5);
        for(let j=1;j<inner.length;j++) {
          if(i>0) {
            facets(prevIn[j-1],inner[j-1],inner[j],prevIn[j],pick(wall),pick(wall));
            const tint=j>=4&&j<=7?[0x5abf85,0x40a87d,0x92dc62]:rock;
            layer(shell,()=>facets(prevOut[j-1],prevOut[j],outer[j],outer[j-1],pick(tint),pick(tint)));
          }
          if(i===0 || i===n) {
            layer(shell,()=>facets(inner[j-1],outer[j-1],outer[j],inner[j],pick(rock),pick(rock)));
            const lip=inner[j].map((v,k)=>lerp(v,outer[j][k],.1));
            const lip0=inner[j-1].map((v,k)=>lerp(v,outer[j-1][k],.1));
            const shift=at(s+(i===0?-1:1),0,0).map((v,k)=>v-at(s,0,0)[k]);
            layer(gems,()=>quad(inner[j-1],inner[j],lip.map((v,k)=>v+shift[k]),lip0.map((v,k)=>v+shift[k]),0x72faff));
          }
        }
        prevIn=inner;prevOut=outer;
      }
      b.mesh(painted());shell.mesh();
      // Hexagonal prisms cut with a tapered crown. Each facet has a white tip
      // and a different band of colour for that hard glassy silhouette.
      function shard(x,y,z,r,h,lean,c) {
        const phase=between(0,1);
        const point=(i,t,size)=>[x+lean*t+r*size*cos(i*TAU/6+phase),y+h*t,z+r*size*sin(i*TAU/6+phase)];
        layer(gems,()=>{
          for(let i=0;i<6;i++) {
            const tint=mix(c,0x222277,i%2?.26:.04);
            const a=point(i,0,.74),e=point(i+1,0,.74);
            const q=point(i,.74,1),w=point(i+1,.74,1),tip=point(0,1,0);
            quad(a,e,w,q,tint);
            tri(q,w,tip,mix(c,0xffffff,i%2?.66:.22));
            if(i%2===0)tri(q,point(i,.31,.88),point(i+.08,.74,1),0xd7ffff);
          }
        });
        halo(...point(0,.87,0),r*5.5,c,1.2);
      }
      const palette=[0x15edfe,0x56ffe3,0x4a99ff,0xd45eff,0x8f68ff];
      for(const side of [-1,1]) {
        for(let s=first-7;s<last+9;s+=between(3.1,5.2)) {
          const entry=s<first+3||s>last-4;
          roadside(s,side*(entry?14:11.47));
          const tone=pick(palette),height=between(2.6,5.6)*(entry?2.22:1);
          shard(0,-.76,0,entry?1.51:.83,height,-side*(entry?1.5:.8),tone);
          shard(-.63*side,-.52,-.85,.48,height*.62,-.69*side,pick(palette));
          shard(-.61*side,-.51,.77,.52,height*.56,.3*side,tone);
          if(!entry) {
            const d=between(1.5,7.8)*side;
            roadside(s,d,12.29-abs(d)*.13);
            shard(0,1.17,0,.56,-between(2.5,4),.3,pick(palette));
          }
        }
        for (let s=first;s<last;s+=.95) {
          roadside(s,side*between(9.53,11.14),between(1.7,8.2));
          const c=pick(palette);
          layer(gems,()=>ball(0,0,0,.068,.099,.068,c,4,2));
          halo(0,0,0,1.15,c,1.3);
        }
      }
      // Slim pools of reflected colour along the very edge of the tarmac.
      moving();
      const dark=0x000000;
      for(let s=first;s<last;s++) for(const direction of [-1,1]) {
        const c=mix(0x1aeaff,0xaa33fe,.5+.5*sin(s*.44));
        const next=mix(0x1aeaff,0xaa33fe,.5+.5*sin((s+1)*.44));
        const i=vertex(at(s,direction*7.44,.014),c);
        vertex(at(s+1,direction*7.44,.014),next);
        vertex(at(s+1,direction*4.53,.014),dark);
        vertex(at(s,direction*4.53,.014),dark);
        b.indices.push(i,i+1,i+2,i,i+2,i+3);
      }
      const material=painted();
      material.transparent=true; material.depthWrite=false;
      material.blending=T.AdditiveBlending;material.opacity=.33;
      b.mesh(material);
    }
    part=STONE;
    grotto();

    // Twin falls above the S-bend. Bright filaments follow the curved sheet of
    // water, accelerating into the white foam and mist at the bottom.
    function cascade() {
      const station=558,offset=37;
      const p=track.at(station,offset);
      roadside(station,offset,0,-PI/2);
      function cliff(x,z,h,r) {
        loft(x,-3,z,[[0,r*1.12],[h*.5,r],[h*.56,r*.95],[h*.9,r],[h,r*.88]],0xb96f58,8,.8);
        loft(x,-3,z,[[h*.78,r*1.03],[h*.92,r*1.04],[h,r*.85]],0xe39068,8,.8);
        loft(x,-3,z,[[h*.96,r*.94],[h*1.03,r*.99],[h*1.07,r*.6]],0x67cc44,9,.8);
      }
      cliff(-.75,-3,28,12.1);
      cliff(-9.6,-1,21,7.21);
      cliff(11.46,-1,17,7.54);
      cliff(13.62,4,9,3.55);
      cliff(-13,5.81,9.21,3.7);
      // Layered ferns frame the falls.
      for(let i=0;i<18;i++) {
        const side=i%2?-1:1;
        const x=side*between(8.84,11.32),z=between(5.83,11.3),y=between(1.1,3);
        ball(x,y,z,2.04,2.72,2.23,pick(greens));
        for(let j=0;j<6;j++)leaf(x,y+1.5,z,j*TAU/6,2.41,4.4,3.82,.76,pick(greens),false);
      }
      for(let i=0;i<17;i++) {
        const a=i*PI/16;
        ball(cos(a)*9.84,1.89,8.25+sin(a)*7.58,1.71,1.46,1.61,0x835d54,7,4);
      }
      post(0,-2.42,7.9,10.71,4.59,0x9c6654,16,9.65);
      post(0,1.02,7.9,9.65,1.52,0x25dcd9,16,9.27);
      const surface=new Batch(),channels=[[-3.2,6.82,27.7,9.7],[4.06,3.91,27.7,9.7]];
      for(const [x,w,h,z] of channels) {
        const point=(dx,y)=>[x+dx,y,z-.009*(y-2)**2];
        for(let i=0;i<10;i++) {
          const dx=w*(i/10-.5),right=dx+w*.1;
          for(let j=0;j<7;j++) {
            const y=lerp(2,h,j/7),high=lerp(2,h,(j+1)/7);
            const c=mix([0x43eeff,0x1bcaee,0x6ffdec][i%3],0xcafffe,j>4?.69:.1);
            layer(surface,()=>quad(point(dx,y),point(right,y),point(right,high),point(dx,high),c));
          }
          layer(surface,()=>quad(point(dx,h),point(right,h),[x+right,h,-2],[x+dx,h,-2],0x75fffe));
          ball(x+dx,2.97,z+between(-.3,1.7),1.56,1.54,1.69,white);
          halo(x+dx,4.51,z+2,4.3,0xa0fbff,.88);
        }
      }
      surface.mesh(ocean);
      const streaks=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xddfffe}),50);
      streaks.position.set(p.x,p.y,p.z);streaks.rotation.y=p.angle-PI/2;
      const drops=Array.from({length:50},(_,i)=>{
        const [x,w,h,z]=channels[i%2];
        return {x:x+w*(rand()-.5),z,h,seed:rand(),rate:between(.41,.67),length:between(.36,1.26)};
      });
      const obj=new T.Object3D();
      animated.push(t=>{
        drops.forEach(({x,h,z,seed,rate,length},i)=>{
          const f=(t*rate+seed)%1,y=h-.47-(h-3)*f*f;
          obj.position.set(x,y,z+.17-.009*(y-2)**2);
          obj.rotation.x=-.018*(y-2);
          obj.scale.set(.106,length*(1+f*1.46),.094);
          obj.updateMatrix();streaks.setMatrixAt(i,obj.matrix);
        });
        streaks.instanceMatrix.needsUpdate=true;
      });
      streaks.frustumCulled=false;
      scene.add(streaks);
      const arc=new Batch();
      const spectrum=[0xf85a9f,0xff9853,0xffed56,0x70ff9a,0x54e6ff,0x917fff];
      layer(arc,()=>{
        const point=(i,r)=>[r*cos(i*PI/24),3.8+r*sin(i*PI/24),12.61];
        spectrum.forEach((c,j)=>{
          const r=11.76-j*.42;
          for(let i=0;i<24;i++)quad(point(i,r),point(i,r-.42),point(i+1,r-.42),point(i+1,r),c);
        });
      });
      const rain=painted();rain.transparent=true;rain.opacity=.54;rain.depthWrite=false;
      arc.mesh(rain);
    }
    cascade();
    part=TRIM;

    // A shared cloth mesh for the fluttering silk pennants.
    const flags=new Batch(),cloth=[];
    function flag(x,y,z,w,h,c) {
      const count=7;
      layer(flags,()=>{
        for(let j=0;j<=count;j++){
          const f=j/count,u=x+w*f,v=y-f*.07;
          const k=vertex([u,v-h*.5*f,z],c);
          vertex([u,v-h+h*.1*f,z],c);
          cloth.push({k:k*3,dx:sn,dz:cs,f,phase:bx*.3+bz*.17});
          if(j)flags.indices.push(k-2,k-1,k,k,k-1,k+1);
        }
      });
    }
    function bridge() {
      const coral=0xff4146,orange=0xff7b36;
      const towers=[705,759];
      for(const s of towers) {
        for(const side of [-1,1]) {
          roadside(s,side*11.24);
          box(0,-2.31,0,3.74,7.4,4.85,navy);
          box(0,1.28,0,3.43,.84,4.42,white);
          box(0,10.13,0,2.42,17.44,2.91,coral);
          box(0,18.67,0,3,.69,3.6,0xffbf13);
          box(0,19.04,0,2.45,.34,3.12,white);
          box(0,19.89,0,1.25,1.35,1.57,coral);
          box(0,20.76,0,.96,.43,1.29,0xffce34);
          post(0,20.67,0,.104,3.01,navy,6);
          flag(0,23.54,0,side*3.95,1.74,side===1?0xff514a:0xffcf28);
          for(const y of [3.7,4.7,13.3,17.9])box(0,y,0,2.71,.32,3.01,white);
          for(const z of [-1.49,1.49]) {
            box(0,8.84,z,.58,7.4,.18,orange);
            for (let i=0;i<4;i++) lamp(0,6.31+i*1.73,z*1.08,.225,0xffed8a);
          }
          for (const dz of [-.87,.87])bar([0,8,dz],[-side*5,14,dz],.52,coral,6);
        }
        roadside(s,0);
        box(0,13.79,0,21,1.19,2.56,coral);
        box(0,13.26,0,21,.29,2.64,0xffd465);
        box(0,17.14,0,21,1.14,2.56,coral);
        for(let i=-9;i<=9;i+=3)bar([i,i%2?16.69:14.37,0],[i+3,i%2?14.37:16.69,0],.26,orange);
        for(let i=-8;i<=8;i+=2)lamp(i,13.08,0,.22,0xfffa99);
      }
      moving();
      function rise(s) {
        if(s<towers[0]) return 2+(s-684)*16/21;
        if(s>towers[1]) return 2+(780-s)*16/21;
        return 3.92+14.08*((s-732)/27)**2;
      }
      for(const side of [-1,1]) {
        const d=10.57*side;
        for(let s=684;s<780;s+=3) {
          const a=at(s,d,rise(s)),e=at(s+3,d,rise(s+3));
          bar(a,e,.18,orange,7);
          bar(a,at(s,d,0),.069,white,5);
          lamp(a[0],a[1]+.19,a[2],.19,0xfff7ac);
          bar(at(s,d,.3),at(s+3,d,.3),.25,coral);
          quad(at(s,d,0),at(s+3,d,0),at(s+3,0,-.12),at(s,0,-.12),0x306485);
          quad(at(s,d,0),at(s,d,-1.11),at(s+3,d,-1.11),at(s+3,d,0),navy);
          if(s%9===0) {
            const p=at(s,d,0);
            post(p[0],-.35,p[2],.78,p[1],0x336183);
          }
        }
      }
      b.mesh();
      for(const s of [697,713,729,745,761]) {
        roadside(s,-19);
        const p=track.at(s);
        ball(0,.04-p.y,0,.83,.7,.83,white);
        post(0,.31-p.y,0,.74,.51,coral,9,.55);
        post(0,.81-p.y,0,.55,.22,white,9,.46);
        lamp(0,1.06-p.y,0,.22,0xffd453);
      }
    }
    bridge();

    // Floating market and grandstands on the final bend. Spectators are grouped
    // by cheering rhythm, so the whole crowd only needs four moving meshes.
    const fans=Array.from({length:4},()=>new Batch());
    function fan(side,i) {
      const original=part;part=ACTOR;
      const fur=[0xffbc68,0xffeece,0xf1b0ff,0x7cd2ef,0xf9bc9e,0xd4e29f][i%6];
      const shirt=accents[(i+3)%6], up=i%2===0;
      const g=fans[(i+Number(side===1))%4];
      layer(g,()=>{
        post(0,.08,0,.45,.78,shirt,7,.34);
        ball(0,1.09,0,.59,.54,.52,fur,8,5);
        ball(0,.99,.39,.39,.24,.19,0xfff3df,7,3);
        for(const s of [-1,1]) {
          ball(.34*s,1.51,0,.18,up ? .36 : .2,.18,fur,5,3);
          ball(.19*s,1.19,.458,.065,.088,.064,0x2f2242,5,3);
          const h=(s<0||up) ? .97 : .45;
          bar([s*.31,.67,0],[s*.57,h,0],.13,shirt,5);
          ball(s*.59,h,.13,.143,.15,.14,fur,5,3);
        }
        ball(0,1.06,.57,.085,.064,.04,0x5d3445,5,3);
        if(!up) {
          post(-.67,.92,0,.033,1.43,navy,5);
          tri([-.67,2.34,0],[-1.46,2.07,0],[-.67,1.82,0],shirt);
        }
      });
      part=original;
    }
    function booth(s,side,index) {
      roadside(s,side*18.9,-.36,-side*PI/2);
      const c=accents[index%6];
      box(0,-1.18,0,7.76,2.68,5.58,0x9f6344);
      box(0,1.31,0,7.52,3.3,5.3,c);
      box(0,3.26,0,7.68,1.55,5.43,navy);
      box(0,2.65,2.61,7.89,.27,1.18,white);
      for(const x of [-3.54,3.54])box(x,3.32,2.83,.34,1.71,.29,white);
      for(let i=0;i<12;i++){
        const a=TAU*i/12,e=TAU*(i+1)/12,shade=i%2?c:white;
        const a0=[4.98*sin(a),4.09,4*cos(a)],a1=[4.98*sin(e),4.09,4*cos(e)];
        tri([0,8.09,0],a0,a1,shade);
        const l=[4.98*sin((a+e)*.5),3.56,4*cos((a+e)*.5)];
        tri(a0,l,a1,shade);lamp(...l,.13,0xffec71);
      }
      post(0,7.93,0,.09,1.87,navy);
      flag(0,9.77,0,2.6,1.33,c);
      // Counter full of bright little prizes.
      for(let i=-2;i<=2;i++)ball(i*1.14,3.03,2.91,.29,.33,.29,accents[i+2],6,3);
    }
    function sweets(s,side,index) {
      roadside(s,side*14.4,-.3,-side*PI/2+.43);
      if(index%2===0) {
        post(0,-.88,0,.53,6.96,0xf58b2f,10,2.36);
        post(0,5.82,0,2.39,.47,0xffd074,12);
        for(const a of [-1,1])ball(a,6.99,0,1.69,1.77,1.77,a<0?0xf76bb6:0x58e2c8,10,6);
        ball(0,8.8,0,1.74,1.72,1.74,white,11,6);
        ball(.26,10.5,0,.72,.69,.72,0xf81242,9,5);
        bar([.26,10.6,0],[1.11,11.78,0],.073,0x5f462b);
        for(let i=0;i<13;i++) {
          const x=1.61*sin(i),z=1.61*cos(i);
          bar([x,8.91+.28*sin(i*2),z],[x+.13,9.2+.28*sin(i*2),z],.09,accents[i%6],4);
        }
      } else {
        post(0,-.68,0,.31,8.42,white,9);
        const tone=accents[index%6];
        ball(0,7.76,0,2.77,2.77,.66,tone,16,12);
        const swirl=t=>[2.74*t*cos(t*PI*5),7.76+2.74*t*sin(t*PI*5),.66*sqrt(max(0,1-t*t))];
        for(let i=0;i<48;i++)bar(swirl(i/48),swirl((i+1)/48),.265,white,6);
      }
    }
    function garland(a,q,sag,n) {
      const p=f=>[lerp(a[0],q[0],f),lerp(a[1],q[1],f)-sag*4*f*(1-f),lerp(a[2],q[2],f)];
      for(let i=0;i<n;i++) {
        const v=p(i/n),w=p((i+1)/n);
        bar(v,w,.042,navy,4);
        lamp(v[0],v[1]-.13,v[2],.195,i%2===0?0xffdf6c:accents[i%6]);
        if(i%2===0)tri(v,w,[lerp(v[0],w[0],.5),v[1]-1.03,lerp(v[2],w[2],.5)],accents[i%6]);
      }
    }
    function market() {
      for(const side of [-1,1]) {
        for(let i=0;i<4;i++) {
          const start=825+22*i;
          booth(start,side,i+(side<0?0:2));
          sweets(start+10,side,i+(side<0?0:1));
          for(let j=0;j<5;j++) {
            const s=start-3.45+j*1.88;
            roadside(s,side*11.45,0,-side*PI/2);
            box(0,.31,0,2.59,1.54,2.65,navy);
            box(0,1.11,0,2.6,.24,2.66,0xffb913);
            roadside(s,side*11.45,1.14,-side*PI/2+.24);
            fan(side,i*5+j);
          }
        }
        for(let i=0;i<=5;i++) {
          roadside(820+18*i,side*10.12);
          post(0,-.49,0,.145,10.93,navy,7);
          post(0,8.37,0,.19,1.81,white,7);
          lamp(0,10.44,0,.38,0xffed91);
        }
      }
      moving();
      for(let i=0;i<=5;i++) {
        const s=820+18*i;
        if(i%2===0||i===5)garland(at(s,-10.12,10.2),at(s,10.12,10.2),1.77,16);
        if(i<5)for(const side of [-1,1])garland(at(s,side*10.12,9.7),at(s+18,side*10.12,9.7),1.67,14);
      }
      b.mesh();
      fans.forEach((batch,i)=>{
        const group=life(batch.mesh());
        animated.push(t=>{
          group.position.y=.31*max(0,sin(t*(4.4+i*.66)+i*2));
          group.position.x=.075*sin(t*4+i);
        });
      });
    }
    part=ACTOR;
    guests.forEach(([x,y,z,angle],i)=>{
      site(x,y,z,angle);fan(1,i);
    });
    part=TRIM;
    market();
    const silks=flags.mesh(painted());
    const positions=silks.geometry.attributes.position,rest=positions.array.slice();
    animated.push(t=>{
      for(const {k,dx,dz,f,phase} of cloth) {
        const d=.39*f*sin(t*5-f*6.1+phase);
        for(const j of [k,k+3]) {
          positions.array[j]=rest[j]+dx*d;
          positions.array[j+1]=rest[j+1]+.095*f*sin(t*4-f*8);
          positions.array[j+2]=rest[j+2]+dz*d;
        }
      }
      positions.needsUpdate=true;
    });

    // Coastal gulls glide in groups, banking through the sea breeze. Each wing
    // pivots around its attachment to the bird instead of the centre of the flock.
    function gulls() {
      const paths=[[-36,-53,37],[55,-165,47],[300,40,35],[180,155,51],[32,115,28]];
      const count=paths.length*5;
      moving();
      ball(0,0,0,.18,.19,.65,white,6,4);
      ball(0,.115,-.5,.17,.18,.18,white,6,4);
      tri([-.084,.08,-.61],[.084,.08,-.61],[0,.13,-.93],0xff9414);
      tri([-.31,0,.76],[0,.02,.26],[.31,0,.76],white);
      const bodies=new T.InstancedMesh(b.geometry(),sunlit,count);
      moving();
      quad([0,0,-.18],[.92,.28,-.22],[1.02,.28,.18],[0,0,.26],white);
      quad([.92,.28,-.22],[1.38,.09,.03],[1.5,.08,.32],[1.02,.28,.18],white);
      tri([1.38,.09,.03],[1.89,-.08,.44],[1.5,.08,.32],navy);
      const wings=new T.InstancedMesh(b.geometry(),sunlit,count*2);
      scene.add(life(bodies),life(wings));
      bodies.frustumCulled=wings.frustumCulled=false;
      const obj=new T.Object3D(),wing=new T.Matrix4(),world=new T.Matrix4();
      function soar(t) {
        for(let i=0;i<count;i++) {
          const k=i%5,j=Math.floor(i/5),[x,z,r]=paths[j];
          const theta=t*(.184+.012*j)-k*.123+j;
          const radius=r+(k%2===0?1:-1)*k*1.73;
          obj.position.set(x+radius*cos(theta),14.6+4*sin(theta*1.74)+k*1.08,z+radius*sin(theta));
          obj.rotation.set(.12*cos(theta*1.7),PI-theta,-.16,'YXZ');
          obj.updateMatrix();bodies.setMatrixAt(i,obj.matrix);
          const beat=sin(t*6.1+k*1.8)*max(.08,sin(t*1.43+k))*.59;
          for(let d=0;d<2;d++) {
            wing.makeRotationZ(d?-beat:beat);
            if(d)wing.multiply(mirror);
            wings.setMatrixAt(2*i+d,world.multiplyMatrices(obj.matrix,wing));
          }
        }
        wings.instanceMatrix.needsUpdate=bodies.instanceMatrix.needsUpdate=true;
      }
      const mirror=new T.Matrix4().makeRotationY(PI);
      soar(0);animated.push(soar);
    }
    part=ACTOR;
    gulls();

    // Paper kites. Each is tethered at its centre so the sail and bows can
    // rock in the wind without disconnecting the string.
    function kite(s,lateral,height,tint) {
      const [x,y,z]=at(s,lateral,height);
      moving();
      bar(at(s-11,-16,-2),[x,y,z],.024,0x9c785c,4);
      life(b.mesh());
      moving();
      const center=[0,0,.54],left=[-2.42,0,0],right=[2.42,0,0];
      const tip=[0,2.34,0],tail=[0,-3.29,0];
      tri(center,tip,left,tint);tri(center,right,tip,0xffd92c);
      tri(center,left,tail,white);tri(center,tail,right,tint);
      let prev=tail;
      for(let i=1;i<=7;i++) {
        const bow=[sin(i*.91)*.87,-3.29-i*.87,i*.34];
        bar(prev,bow,.052,0xffd834,4);
        for(const sign of [-1,1])tri(bow,[bow[0]+sign*.54,bow[1]+.23,bow[2]],
          [bow[0]+sign*.54,bow[1]-.24,bow[2]],i%2?tint:0xffd923);
        prev=bow;
      }
      const sail=life(b.mesh());
      sail.position.set(x,y,z);
      const angle=track.at(s).angle;
      animated.push(t=>{
        sail.rotation.set(-.12+.14*cos(1.7*t+s),angle+.19*sin(.85*t+s),.31*sin(t*1.46+s),'YXZ');
      });
    }
    kite(182,-21,15,0xff435c);kite(201,-16,12.4,0x03bddb);
    kite(612,-21,14,0xff455c);

    // Drift a few petals across the racing line, with small butterflies hovering
    // above the gardens. A separate instanced wing on either side folds inwards.
    function pollinators() {
      const count=gardens.length,dim=painted();
      moving();
      tri([-.08,0,0],[0,.024,.22],[.08,0,0],white);
      tri([-.08,0,0],[.08,0,0],[0,-.043,-.09],white);
      const petals=life(new T.InstancedMesh(b.geometry(dim),dim,count*2));
      moving();
      const a=[0,0,-.066],q=[.39,.02,-.27],r=[.46,.01,-.06],v=[.23,0,.047];
      quad(a,q,r,v,white);
      tri(a,v,[.37,.01,.16],0xff914c);tri(a,[.37,.01,.16],[.13,0,.2],white);
      tri(q,[.5,.03,-.32],r,0x492248);
      tri([0,0,-.13],[-.043,0,.14],[.026,.14,.01],0x50284e);
      const wings=life(new T.InstancedMesh(b.geometry(dim),dim,count*2));
      const dot=new T.OctahedronGeometry(.051);
      const lights=life(new T.InstancedMesh(dot,new T.MeshBasicMaterial({color:0xffff93}),count*2));
      for(const obj of [petals,wings,lights]) {
        scene.add(obj);
        obj.frustumCulled=false;
      }
      const mat=new T.Matrix4(),pose=new T.Object3D(),joint=new T.Matrix4();
      for(let i=0;i<count*2;i++) {
        petals.setColorAt(i,rgb([0xff889e,0xffdeaf,0xff68a3,0xfff1ca][i%4]));
        wings.setColorAt(i,rgb([0xffde29,0xff85a0,0xf66d23,0xfffb91,0x5fcffa][(i>>1)%5]));
      }
      function flutter(t,dusk,env) {
        if(env.life===false)return;
        lights.visible=dusk>.18;
        for(let i=0;i<count;i++) {
          const [x,y,z]=gardens[i];
          const a=t*.84+i*5.38;
          pose.position.set(x+cos(a)*1.6,y+1.95+.54*sin(a*2.5),z+sin(a)*1.4);
          pose.rotation.set(.33,-a+.44,.26*sin(a));pose.scale.setScalar(.89);
          pose.updateMatrix();
          const beat=.84+.68*sin(14*t+i);
          for(let j=0;j<2;j++) {
            joint.makeRotationZ(j?PI-beat:beat);
            wings.setMatrixAt(i*2+j,mat.multiplyMatrices(pose.matrix,joint));
          }
          for(let j=0;j<2;j++) {
            const k=i*2+j,f=(t*(.15+.023*(i%4))+k*.61)%1;
            pose.position.set(x+f*8.2-3.1+cos(a+j),y+6.2-f*6.6,z+sin(a*2+j)*1.89+f*3.76);
            pose.rotation.set(a*2+j,a*2.3,3.7*f+a);
            pose.scale.setScalar(sin(PI*f)*.89);pose.updateMatrix();
            petals.setMatrixAt(k,pose.matrix);
            if(lights.visible)lights.setMatrixAt(k,mat.makeTranslation(x+sin(a+j*2)*1.76,y+2+.95*sin(a*2+j),z+cos(a*1.61+j)*2.32));
          }
        }
        wings.instanceMatrix.needsUpdate=petals.instanceMatrix.needsUpdate=true;
        if(lights.visible)lights.instanceMatrix.needsUpdate=true;
      }
      animated.push(flutter);
    }
    pollinators();
    windows.mesh(panes);bulbs.mesh(lamps);gems.mesh(crystal);
    // One soft, additive point field for sea glints, cavern facets, and bulbs.
    // Size is in world units so a distant glow shrinks with the source.
    const glowGeometry=new T.BufferGeometry();
    glowGeometry.setAttribute('position',new T.Float32BufferAttribute(halos,3));
    glowGeometry.setAttribute('tint',new T.Float32BufferAttribute(haloColors,3));
    glowGeometry.setAttribute('pulse',new T.Float32BufferAttribute(haloData,3));
    const glow=new T.ShaderMaterial({
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      uniforms:{time:{value:0},dusk:{value:0}},
      vertexShader:`
        uniform float time, dusk;
        attribute vec3 tint,pulse;
        varying vec3 light;
        varying float fade;
        void main(){
          vec4 eye=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*eye;
          float sparkle=sin(time*2.1+pulse.y);
          float shine=.64+.36*sparkle;
          light=sqrt(tint);
          fade=(1.-smoothstep(75.,216.,-eye.z))*pulse.z*shine*(.67+.69*dusk);
          gl_PointSize=clamp(450.*pulse.x*projectionMatrix[1][1]/max(1.,-eye.z),1.,142.);
        }`,
      fragmentShader:`
        varying vec3 light;
        varying float fade;
        void main(){
          vec2 p=abs(gl_PointCoord*2.-1.);
          float aura=max(0.,1.-length(p));
          float star=max(0.,1.-min(p.x,p.y)*24.);
          gl_FragColor=vec4(light,fade*aura*aura*(.39*aura+.33*star));
        }`
    });
    const sparkles=new T.Points(glowGeometry,glow);
    sparkles.renderOrder=3;
    scene.add(sparkles);
    animated.push((t,dusk,env)=>{
      glow.uniforms.time.value=t;glow.uniforms.dusk.value=dusk;
      const phase=env.phase??2*dusk;
      const late=smooth((phase-.54)/1.13);
      if(env.town===2)panes.color.copy(rgb(0xff47bb)).lerp(rgb(0x62ffff),.5+.38*sin(t*.84));
      else panes.color.copy(rgb(env.town===1?0x3561bb:0x1d507c)).lerp(rgb(0xffc25e),late);
      ocean.color.copy(rgb(0xffffff)).lerp(rgb(0x7172cb),dusk);
      unlit.color.copy(rgb(0xffffff)).lerp(rgb(0xffdbac),clamp(phase)).lerp(rgb(0xffb4da),dusk);
      lamps.color.setScalar(.88+late*.55+(env.town===2 ? .45 : 0));
      crystal.color.copy(rgb([0xffffff,0xffbc8c,0xfa87ff][env.terrain]??0xffffff))
        .multiplyScalar(.91+.075*sin(t*2.31)+dusk*.12);
    });

    for (const [cell,material] of cells.values()) cell.mesh(material);
    cells.clear();
    return function updateScenery(seconds,dusk=0,env={}) {
      clock.value=seconds;
      wind.value=env.life===false?0:1;
      styles.value.set(env.terrain??0,env.flora??0,env.town??0);
      for(const mesh of living)mesh.visible=env.life!==false;
      for (const tick of animated) tick(seconds,dusk,env);
    };
  };
})();
