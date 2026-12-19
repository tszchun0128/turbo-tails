(function() {
  const T=THREE, PI=Math.PI
  // Painted at twice display resolution and kept on its own transparent layer.
  function drawLogo() {
    const c=document.getElementById('logo').getContext('2d')
    c.save();c.scale(2,2);c.lineJoin='round';c.lineCap='round'
    const ink='#0a2354', blue='#1764c8'
    function stroke(color,width) {c.strokeStyle=color;c.lineWidth=width;c.stroke()}
    function fill(color) {c.fillStyle=color;c.fill()}
    function poly(pts) {
      c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.closePath()
    }
    function grad(y,h,...colors){
      const g=c.createLinearGradient(0,y,0,y+h);colors.forEach(([at,color])=>g.addColorStop(at,color));return g
    }
    function spark(x,y,w,h,color) {
      poly([x,y-h,x+w*.27,y-h*.27,x+w,y,x+w*.27,y+h*.27,x,y+h,x-w*.27,y+h*.27,x-w,y,x-w*.27,y-h*.27])
      fill(color)
    }
    // A gently waving chequered pennant peeking out behind the lettering.
    c.save(); c.translate(547,241);c.rotate(-.32);c.transform(1,0,-.3,1,0,0)
    function flag(i,j) {return [28*i,28*j+11*Math.sin(i*.91)]}
    c.beginPath()
    for(let i=0;i<=7;i++)c.lineTo(...flag(i,0))
    for(let i=7;i>=0;i--)c.lineTo(...flag(i,4))
    c.closePath();stroke('white',24);stroke(ink,12);fill('white')
    for(let j=0;j<4;j++) for(let i=0;i<7;i++)if((i+j)%2===0) {
      poly([...flag(i,j),...flag(i+1,j),...flag(i+1,j+1),...flag(i,j+1)])
      fill(ink)
    }
    c.restore()
    c.save();c.transform(1,0,-.151,1,46,0)
    const words=[['TURBO',381,193,578,200],['TAILS',381,362,490,232]]
    function lettering(fn) {
      for(const [word,x,y,w,size] of words) {
        c.save()
        c.font=size+'px Lilita'
        c.textAlign='center'
        const m=c.measureText(word)
        c.translate(x,y);c.scale(w/m.width,1)
        fn(word,word==='TAILS')
        c.restore()
      }
    }
    function outline(w,col,dy) {
      lettering(word=>{c.strokeStyle=col;c.lineWidth=w;c.strokeText(word,0,dy)})
    }
    poly([4,191,181,191,179,336,17,336,74,296,7,264,68,233])
    stroke('#fff',30);stroke(ink,17);fill(ink)
    for(const y of [201,259,310]) {
      poly([y===259?14:20,y,190,y-2,170,y+20]);fill(y===259?'#ffce12':'white')
    }
    outline(49,'white',20);outline(49,'white',0)
    outline(37,ink,20);outline(37,ink,0)
    outline(15,blue,16);outline(21,ink,3)
    lettering((word,bottom)=>{
      c.fillStyle=bottom?'#f96303':'#218be7';c.fillText(word,0,9)
      c.strokeStyle=bottom?'#ff8f05':'#2d9bf5';c.lineWidth=3;c.strokeText(word,0,6)
      c.fillStyle=bottom?grad(-160,160,[0,'#fff292'],[.11,'#ffe728'],[.51,'#ffda08'],[.52,'#ffc106'],[1,'#ff9206']):grad(-150,150,[0,'#ffffff'],[.56,'#fff'],[.57,'#ddf9ff'],[1,'#8cdcff'])
      c.fillText(word,0,0)
      c.lineWidth=2.4;c.strokeStyle=bottom?'#fff562':'white';c.strokeText(word,0,0)
    })
    c.restore()
    spark(106,76,26,39,'#fff');spark(67,114,10,17,'#ffe832')
    spark(729,134,20,32,'#fff');spark(620,372,19,31,'#ffed49')
    c.restore()
  }
  const {mesh,texture,basic,enamel}=kartArt
  function collectibles(scene) {
    const tex=texture(256,256,(c,w,h)=>{
      const g=c.createLinearGradient(10,0,185,256)
      g.addColorStop(0,'#30f6ff');g.addColorStop(.5,'#009dff');g.addColorStop(1,'#7241fe')
      c.fillStyle='#d4ffff';c.fillRect(0,0,w,h)
      c.fillStyle=g;c.beginPath();c.roundRect(7,7,242,242,29);c.fill()
      c.fillStyle='#ffffff36';c.beginPath();c.moveTo(15,14);c.lineTo(212,14);c.lineTo(15,208);c.fill()
      c.lineJoin='round';c.lineWidth=14;c.strokeStyle='#114ab7'
      c.fillStyle='#ffec26';c.beginPath();c.moveTo(133,35);c.lineTo(60,148);c.lineTo(118,148)
      c.lineTo(96,223);c.lineTo(201,98);c.lineTo(143,98);c.lineTo(180,35);c.closePath()
      c.stroke();c.fill();c.lineWidth=5;c.strokeStyle='white';c.stroke()
    })
    const boxes=new T.InstancedMesh(new T.BoxGeometry(1.39,1.39,1.39),basic(0xffffff,{map:tex}),Race.boxes.length)
    const gold=texture(128,128,(c,w,h)=>{
      c.fillStyle='#ffbd05';c.fillRect(0,0,w,h)
      c.lineWidth=7;c.strokeStyle='#fff755';c.beginPath();c.arc(64,64,56,0,2*PI);c.stroke()
      c.beginPath()
      for(let i=0;i<10;i++) {const a=PI*.2*i,r=i%2?22:42;c.lineTo(64+Math.sin(a)*r,64-Math.cos(a)*r)}
      c.closePath();c.strokeStyle='#f08406';c.stroke();c.fillStyle='#fff772';c.fill()
    })
    const ring=new T.CylinderGeometry(.56,.56,.14,24)
    ring.rotateX(PI/2)
    const face=basic(0xffffff,{map:gold})
    const coins=new T.InstancedMesh(ring,[enamel(0xffaa00),face,face],Race.coins.length)
    const shade=texture(64,64,c=>{
      const g=c.createRadialGradient(32,32,1,32,32,32)
      g.addColorStop(0,'#060d2d99');g.addColorStop(.74,'#0e174967');g.addColorStop(1,'#0e174900');c.fillStyle=g;c.fillRect(0,0,64,64)
    })
    const shadows=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-PI/2),basic(0xffffff,{map:shade,transparent:true,depthWrite:false}),Race.coins.length+Race.boxes.length)
    const dummy=new T.Object3D()
    for(const m of [coins,boxes,shadows]) {scene.add(m);m.frustumCulled=false}
    const shieldGeo=new T.SphereGeometry(1.78,24,14)
    const shieldMat=new T.ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader:'varying float v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);v=dot(normalMatrix*normal,normalize(-p.xyz));gl_Position=projectionMatrix*p;}',
      fragmentShader:'varying float v;void main(){gl_FragColor=vec4(.25,.95,1.,.105+.83*pow(1.-max(0.,v),3.));}'})
    const shields=Array.from({length:6},()=>mesh(scene,shieldGeo,shieldMat))
    const rockets=[],slicks=[]
    function rocket() {
      const m=new T.Group();scene.add(m)
      mesh(m,new T.CylinderGeometry(.31,.31,1.04,12),enamel(0xfc2450)).rotation.x=PI/2
      mesh(m,new T.ConeGeometry(.32,.56,12),enamel(0xffe82c),0,0,-.79).rotation.x=-PI/2
      mesh(m,new T.ConeGeometry(.23,1.5,12),basic(0xffbe16),0,0,1.16).rotation.x=PI/2
      return m
    }
    function slick(){
      const m=new T.Group();scene.add(m)
      const oil=enamel(0x260945), edge=basic(0xb558ff)
      mesh(m,new T.CylinderGeometry(1.37,1.37,.076,12),edge)
      mesh(m,new T.CylinderGeometry(1.26,1.26,.096,12),oil)
      for(let i=0;i<5;i++)mesh(m,new T.SphereGeometry(.31,8,5),oil,Math.sin(i*1.4)*1.41,.07,Math.cos(i*1.4)*1.41).scale.y=.28
      return m
    }
    return function update(race,t,hide=false) {
      let ix=0
      for(const [set,data] of [[coins,race?.coins||Race.coins],[boxes,race?.boxes||Race.boxes]]) {
        let count=0
        for(const obj of data) {
          if(hide||obj.t>0)continue
          if(!race && Math.abs(track.delta(obj.s-67))<29)continue
          if(race) {
            const behind=track.delta(obj.s-race.me.s)*(race.rear?-1:1)
            if(behind< -1.2&&behind> -10)continue
          }
          const coin=set===coins
          place(dummy,obj.s,obj.x,.032)
          dummy.scale.setScalar(coin?1.15:2);dummy.updateMatrix();shadows.setMatrixAt(ix++,dummy.matrix)
          dummy.scale.setScalar(1);dummy.position.y+= (coin?.94:1.37)+.11*Math.sin(t*3+obj.x+obj.s*.5)
          dummy.rotation.set(coin?0:.13,coin?t*2.8+obj.s*.15:t*1.12+obj.x*.12,coin?.07:.17)
          dummy.updateMatrix();set.setMatrixAt(count++,dummy.matrix)
        }
        set.count=count;set.instanceMatrix.needsUpdate=true
      }
      shadows.count=ix;shadows.instanceMatrix.needsUpdate=true
      for(const [pool,data,make] of [[rockets,race?.shots||[],rocket],[slicks,race?.slicks||[],slick]]) {
        while(pool.length<data.length)pool.push(make())
        pool.forEach((m,i)=>{
          const o=data[i];m.visible=!!o
          if(o) place(m,o.s,o.x,pool===rockets?1.12:.035)
        })
      }
      shields.forEach((m,i)=>{
        const k=race?.karts[i];m.visible=!!k&&k.shield>0&&(k.shield>1.4||Math.sin(t*20)>0)
        if(m.visible)place(m,k.s,k.x,1.17+k.height)
      })
    }
  }
  function particles(scene) {
    const n=240, pool=[],dummy=new T.Object3D()
    const fx=new T.InstancedMesh(new T.BoxGeometry(1,1,1),basic(0xffffff),n)
    fx.frustumCulled=false;scene.add(fx)
    let id=0
    function spawn(p,color,vx,vy,vz,size,duration) {
      pool[id++%n]={x:p.x,y:p.y,z:p.z,color,vx,vy,vz,size,duration,life:duration}
    }
    function burst(k,coin) {
      const p=track.at(k.s,k.x);p.y+=1
      for(let i=0;i<26;i++) {
        const a=Math.random()*PI*2,r=3+Math.random()*6
        spawn(p,coin?(i%2?0xffdf00:0xffffea):[0x50fbff,0xff6388,0xffec24,0xffffff][i%4],Math.cos(a)*r,3+Math.random()*5,Math.sin(a)*r,.08+Math.random()*.15,.35+Math.random()*.22)
      }
    }
    function contact(k,other) {
      const p=track.at(k.s+.5*track.delta(other.s-k.s),.5*(k.x+other.x))
      p.y+=.63+Math.max(k.height,other.height)
      for(let i=0;i<12;i++){
        spawn(p,i%2?0xffb112:0xfffada,Math.random()*10-5,2+Math.random()*5,Math.random()*10-5,.085,.24)
      }
    }
    function confetti(k) {
      const colors=[0xff2657,0xffca0a,0x3bffb2,0x6361ff,0xf8ffff,0x36dfff]
      for(let i=0;i<n;i++){
        const side=i%2?1:-1
        const p=track.at(k.s+Math.random()*24,side*7.8)
        p.y+=1+Math.random()*4
        spawn(p,colors[Math.floor(Math.random()*6)],-side*(3+Math.random()*8),
          Math.random()*7+5,Math.random()*6-3,.12+Math.random()*.23,1.25+Math.random()*1.35)
      }
    }
    const marks=new T.InstancedMesh(new T.PlaneGeometry(.24,1).rotateX(-PI/2),
      basic(0x201934,{transparent:true,opacity:.34,depthWrite:false}),240)
    marks.frustumCulled=false;marks.renderOrder=-2;scene.add(marks)
    let last=null,skids=[],stride=0
    function tyreMarks(player,dt) {
      if(player?.drift&&player.air<=0) {
        const s=player.s-1.03,x=player.x+Math.sin(player.yaw)
        if(last&&s-last.s>0&&s-last.s<5){
          for(const d of [-.8,.8]){
            const a=track.at(last.s,last.x+d),b=track.at(s,x+d)
            const length=Math.hypot(b.z-a.z,b.x-a.x)
            dummy.position.set((a.x+b.x)/2,(a.y+b.y)/2+.04,(a.z+b.z)/2)
            dummy.rotation.set(b.pitch,Math.atan2(a.x-b.x,a.z-b.z),0,'YXZ')
            dummy.scale.set(1,1,length+.03);dummy.updateMatrix()
            skids[stride++%240]={matrix:dummy.matrix.clone(),age:0}
          }
        }
        last={s,x}
      }else last=null
      if(!player) {skids=[];stride=0}
      let count=0
      for(const mark of skids)if((mark.age+=dt)<1.55)marks.setMatrixAt(count++,mark.matrix)
      marks.count=count;marks.instanceMatrix.needsUpdate=true
    }
    function update(race,dt) {
      const player=race?.me
      tyreMarks(player,dt)
      if(player && (player.drift||player.boost>0)&&player.air<=0) {
        for(let i=0;i<6;i++) {
          const sign=i%2?1:-1,p=track.at(player.s-1.27,player.x+sign*.77)
          p.y+=.26
          const c=player.drift?(player.charge>2?[0xff5376,0xffb609,0xf8fd24,0x68ffbd,0x25afff,0xe780ff][i]:player.charge>1.35?0xffb108:player.charge>.52?0x22efff:0xece7e3):0xff9e1f
          spawn(p,i%3?c:0xfffffe,Math.random()*4-2,Math.random()*3,Math.random()*4-2,.06+Math.random()*.11,.12+Math.random()*.18)
        }
      }
      let count=0
      if(race)for(const p of pool) {
        if(p.life<=0)continue
        p.life-=dt;p.vy-=14*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
        dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(p.life*12,p.x*3,p.z)
        const size=p.size*(p.life/p.duration)
        dummy.scale.set(size,size*1.74,size);dummy.updateMatrix()
        fx.setMatrixAt(count,dummy.matrix);fx.setColorAt(count++,new T.Color(p.color))
      }
      else pool.length=id=0
      fx.count=count;fx.instanceMatrix.needsUpdate=true;if(fx.instanceColor)fx.instanceColor.needsUpdate=true
    }
    return {update,burst,confetti,contact}
  }
  Object.assign(window,{drawLogo,collectibles,particles})
})()
