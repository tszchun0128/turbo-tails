// Simulation uses metres and seconds. Kart headings and velocities are measured
// relative to the road frame so that tyres can slip independently of the body.
(function () {
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
  const move=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt))
  const L=track.length, laps=3
  const pads=[[82,3.9],[235,-3.5],[367,3.7],[517,-3.6],[691,3.3],[855,0],[951,-3.5]]
  const jumps=[[287,1.3],[733,-1.6]]
  // Entry distance, lane centre and length of each inside line.
  const shortcuts=[[160,5.65,34],[557,-5.65,26]]
  const boxes=[42,201,402,594,786,922].flatMap(s=>[-5,-1.7,1.7,5].map(x=>({s,x})))
  const coins=[[17,1.7],[112,4],[156,3],[258,-4],[323,0],[441,3.6],[488,2],[550,-4],[623,3],[663,4],[755,0],[811,-3.6],[881,4],[940,2]]
    .flatMap(([s,x])=>[0,1,2].map(i=>({s:s+5.4*i,x})))
  const items=['boost','rocket','shield','slick']
  const grid=[[-3,-2.5],[-6,2.5],[-10.5,-2.5],[-13.5,2.5],[-18,-2.5],[-21,2.5]]
  function racer(id,index) {
    const [s,x]=grid[index]
    return {id,player:index===5,s,x,prev:s,speed:0,heading:0,steer:0,braking:0,yaw:0,side:0,drift:0,charge:0,
      boost:0,shield:0,spin:0,stun:0,immune:0,coins:0,item:null,roll:0,cooldown:0,air:0,height:0,
      trick:false,draft:0,draftLock:0,shortcut:0,driftLock:0,wall:0,bump:0,laps:[],time:null,rank:index+1,seed:Math.random()*50,skill:index,
      aim:x,decision:0,delay:.11+.055*index+Math.random()*.18}
  }
  function Race(id,level,emit=()=>{},chaos,skill) {
    const opponents=[0,1,2,3,4,5].filter(n=>n!==id)
    for(let i=4;i>0;i--) {const j=Math.floor(Math.random()*(i+1)); [opponents[i],opponents[j]]=[opponents[j],opponents[i]]}
    this.emit=emit
    this.karts=[...opponents,id].map(racer)
    this.me=this.karts[5]
    this.boxes=boxes.map(b=>({...b,t:0}))
    this.coins=coins.map(b=>({...b,t:0}))
    this.shots=[]
    this.slicks=[]
    this.order=this.karts.slice()
    this.level=level
    for(const k of this.karts) k.ability=[.38,.72,1][level]-.068*k.skill
    this.clock=0
    this.done=false
    Lab.init(this,chaos,skill)
  }
  Race.prototype.hit=function(k,source) {
    if(k.immune>0 || k.air>0 || k.time!=null) return
    if(k.shield>0) { k.shield=0; k.immune=.8; this.emit('block',k); return }
    k.hitBy=source?.id
    Lab.impact(this,k,k.speed)
    k.coins=Math.max(0,k.coins-2)
    k.spin=.76; k.immune=2.35; k.stun=.58; k.speed*=.52
    k.boost=k.charge=k.drift=k.draft=k.shortcut=0
    this.emit('hit',k,source)
  }
  Race.prototype.requestItem=function(){
    const k=this.me
    if(!k.item||this.done)return
    k.queued=true
    this.use(k)
  }
  Race.prototype.use=function(k) {
    if(!k.item || k.roll>0 || k.stun>0 || k.time!=null) return
    const item=k.item
    k.queued=false;k.item=null
    if(window.ChaosItems?.use(this,k,item))return
    if(item==='boost') { k.boost=2.25; this.emit('boost',k) }
    else if(item==='shield') { k.shield=8; this.emit('shield',k) }
    else if(item==='rocket') {
      this.shots.push({s:k.s+1.3,x:k.x,owner:k,target:this.target(k),life:3.65})
      this.emit('shoot',k)
    } else {
      this.slicks.push({s:k.s-2.7,x:k.x,owner:k,life:16})
      this.emit('drop',k)
    }
  }
  Race.prototype.target=function(k) {
    let nearest, range=145
    for(const other of this.karts) {
      if(other===k || other.time!=null) continue
      const gap=track.wrap(other.s-k.s)
      if(gap<range) {nearest=other;range=gap}
    }
    return nearest
  }

  // A drift locks in the direction. Countersteer widens the arc without
  // switching the slide to the other side of the kart.
  Race.prototype.slide=function(k,dt,held,steer) {
    if(k.air>0) return
    const active=held && k.speed>12 && k.stun<=0
    if(active && !k.drift && steer) k.drift=steer
    if(!k.drift) return
    const old=k.charge
    if(active) {
      k.charge=Math.min(2.1,old+dt)
      if((old<=.52&&k.charge>.52)||(old<=1.35&&k.charge>1.35)) this.emit('driftReady',k)
      if(old<=2&&k.charge>2) this.emit('rainbow',k)
      return
    }
    if(old>.52 && k.speed>10 && k.stun<=0) {
      k.boost=Math.max(k.boost,old>2?2.18:old>1.35?1.48:.8)
      this.emit('boost',k)
    }
    k.drift=k.charge=0
    k.driftLock=1.9
  }
  Race.prototype.slipstream=function(k,dt) {
    let following=false
    if(k.speed>14 && !k.stun && !k.air && !k.draftLock) {
      following=this.karts.some(o=>{
        if(o===k || o.time!=null || o.speed<12 || o.air || Math.abs(o.x-k.x)>1.65) return false
        const d=track.delta(o.s-k.s)
        return d>2.4 && d<20
      })
    }
    k.draft=clamp(k.draft+dt*(following?1/.76:-2),0,1)
    if(k.draft>=1) {
      k.draft=0;k.draftLock=2.3
      k.boost=Math.max(k.boost,1.16)
      this.emit('draft',k)
    }
  }
  // Convert speed along the driven path to arc length on the centre line.
  // Gate progress is continuous, so pickups and collisions still work.
  function advance(k,dt,bend) {
    const arc=clamp(1-bend*k.x*.72,.84,1.16)
    const ds=k.speed*Math.cos(k.heading)*dt/arc
    const cut=k.shortcut>0?Math.min(k.shortcut,Math.max(0,ds)*1.22):0
    k.s+=ds+cut*(1-1/1.22)
    k.shortcut-=cut
  }
  Race.prototype.drive=function(k,dt,key) {
    if(k.reverse>0)key={...key,right:key.left,left:key.right}
    const steer=+!!key.right-+!!key.left, gas=key.up && !key.down, brake=key.down
    const input=k.stun>0?0:steer
    const correcting=input*k.steer<0
    k.steer=move(k.steer,input,!input||correcting?30:15,dt)
    k.braking=brake&&!k.stun?k.braking+dt:0
    if(k.air>0 && key.drift && !k.trick) {
      k.trick=true
      this.emit('trick',k)
    }
    this.slide(k,dt,key.drift&&!brake,steer)
    const cruising=(34.5+k.coins*.22)*(k.drift ? .965 : 1)
    // Tyre force is limited at low speeds. Lifting the throttle lets the
    // kart coast, while braking scrubs speed before engaging reverse.
    let target=0, rate=.43
    if(k.stun>0) {target=k.speed*.95;rate=1.2}
    else if(brake) {target=k.braking>.26||k.speed<0?-10:0;rate=3.6}
    else if(k.boost>0) {target=46;rate=5.6}
    else if(gas) {target=cruising;rate=k.speed<16?1.4:1.04}
    if(Math.abs(k.x)>7.2 && !k.air && !k.boost) {target=Math.min(target,21); rate=Math.max(rate,3)}
    const delta=move(k.speed,target,rate,dt)-k.speed
    k.speed+=clamp(delta,-40*dt,(k.boost>0?155:29)*dt)
    if(!gas&&!brake&&!k.boost) k.speed-=Math.sign(k.speed)*Math.min(Math.abs(k.speed),1.8*dt)
    const speed=k.speed, turn=track.bend(k.s+speed*.11,6.8)
    // Keep tap distance predictable through a turbo. Unwind faster than
    // turn-in so the driver can change lanes without a second correction.
    const fast=clamp((Math.abs(speed)-32)/14,0,1)
    const steering=k.drift?k.drift*.78+k.steer*1.15:k.steer*(1.75+.37*Math.abs(k.steer))
    const wheel=steering*(key.sensitivity||1)*(1-.19*fast)*clamp(speed/9,-1,1)
    const corner=turn*speed*(.68-.19*clamp(Math.abs(turn)*26-.6,0,1))*(1-.18*fast)
    const targetHeading=k.stun?0:(wheel*(k.air?.72:1)-corner)/(k.drift?4.1:5.25)
    const settle=!input||input*k.heading*speed<0
    const response=k.drift?5.6:settle?16:10
    k.heading=clamp(move(k.heading,targetHeading,response,dt),-.63,.63)
    k.yaw=move(k.yaw,k.heading+k.drift*.32,12,dt)
    k.side=move(k.side,Math.sin(k.heading)*speed,k.air?7:k.drift?6:settle?19:14,dt)
    k.x+=k.side*dt
    if(Math.abs(k.x)>7.78) {
      const sign=Math.sign(k.x), impact=Math.abs(k.side)
      if(k.wall<=0 && k.speed>9) {
        Lab.impact(this,k,impact)
        k.speed*=1-clamp(impact*.021,.04,.31)
        k.wall=.58
        if(impact>3)this.emit('bump',k)
      }
      k.x=sign*7.76
      k.heading=-sign*Math.min(.12,impact*.009)
      k.side=-sign*Math.min(3.6,impact*.28)
      k.drift=k.charge=k.shortcut=0
    }
    advance(k,dt,turn)
  }

  // Rivals re-evaluate the racing line at a driver-like cadence. Reachable
  // targets compete with one another, then traffic and oil override the line.
  Race.prototype.plan=function(k,bend) {
    const ability=k.ability
    k.decision=.24-.14*ability
    let lane=bend*(68+65*ability)+Math.sin(k.seed+this.clock*.83)*(3.9-2.5*ability)
    let best=0
    const consider=(s,x,value,reach)=>{
      const d=track.wrap(s-k.s)
      if(d>reach) return
      const dx=Math.abs(k.x-x)
      if(dx>1.35+.225*d) return
      // Consistent decisions on approach, with a different preference each lap.
      const interest=Math.sin(k.seed+s*4.83+k.laps.length*2.7)*.5+.5
      if(interest>ability+.13) return
      const score=value-d*.042-dx*.24
      if(score>best) {best=score;lane=x}
    }
    for(const [s,x] of pads) consider(s,x,5,43)
    for(const [s,x] of jumps) consider(s,x,4,34)
    for(const [s,x] of shortcuts) consider(s,x,3.8,39)
    if(!k.item) for(const b of this.boxes) if(!b.t) consider(b.s,b.x,3.4,29)
    if(k.coins<10) for(const c of this.coins) if(!c.t) consider(c.s,c.x,2.1,22)
    for(const other of this.karts) {
      if(other===k || other.time!=null || other.air) continue
      const d=track.delta(other.s-k.s),dx=k.x-other.x
      if(d>10 && d<20 && !best && ability>.5 && !k.draftLock && Math.abs(dx)<3) lane=other.x
      if(d< -2 || d>10 || Math.abs(lane-other.x)>2.35) continue
      const side=Math.abs(other.x)>4? -Math.sign(other.x) : Math.sign(dx)||1
      lane=other.x+side*2.65
    }
    for(const b of this.slicks) {
      if(track.wrap(b.s-k.s)>10+ability*17 || k.shield || Math.abs(b.x-lane)>2.7) continue
      lane=b.x+(b.x>0?-3:3)
    }
    k.aim=clamp(lane,-6.4,6.4)
  }
  Race.prototype.tactics=function(k,bend) {
    if(!k.item || k.roll || k.stun || k.air) return
    const urgent=laps*L-k.s<30 || this.boxes.some(b=>!b.t && track.wrap(b.s-k.s)<15)
    if(k.item==='shield') {
      const danger=this.shots.some(o=>o.target===k && track.delta(k.s-o.s)<35)
      if(!k.shield && (danger || !k.cooldown || urgent)) this.use(k)
      return
    }
    if(k.cooldown && !urgent) return
    if(k.item==='boost' && !k.boost && Math.abs(bend)<.03) this.use(k)
    else if(k.item==='rocket') {
      const rival=this.target(k)
      if(rival && !rival.shield && !rival.immune && track.wrap(rival.s-k.s)<90) this.use(k)
    } else if(k.item==='slick' && this.karts.some(o=>
        o!==k && o.time==null && track.wrap(k.s-o.s)<35 && Math.abs(o.x-k.x)<2.4)) this.use(k)
    if(urgent && k.item) this.use(k)
  }
  Race.prototype.robot=function(k,dt) {
    if(k.delay>this.clock) return
    const bend=track.bend(k.s+9,13)
    k.decision-=dt
    if(k.decision<=0) this.plan(k,bend)
    const limit=Math.min(6+3.4*k.ability,k.speed*.4)
    const wanted=clamp((k.aim-k.x)*(2.1+1.45*k.ability),-limit,limit)
    k.side=move(k.side,k.stun?0:wanted,7,dt)
    k.x=clamp(k.x+k.side*dt,-7.4,7.4)
    k.steer=clamp(k.side/8+bend*12,-1,1)
    k.heading=Math.atan2(k.side,Math.max(k.speed,12))
    if(k.air>0 && k.ability>.62 && k.air<.7) k.trick=true
    const slide=k.drift ? bend*k.drift>.009 && k.charge<1.53 :
      k.ability>.55 && !k.driftLock && k.boost<.55 && Math.abs(bend)>.045-.022*k.ability
    this.slide(k,dt,slide,Math.sign(bend))
    k.yaw=move(k.yaw,k.heading+bend*2+k.drift*.3,9,dt)
    const gap=Math.tanh((this.me.s-k.s)/65)
    const pack=Math.tanh((this.order[0].s-k.s)/74)
    const pace=[25.2,31.3,35.1][this.level]-k.skill*.56+Math.sin(this.clock*.89+k.seed)*.87+gap*1.55+pack*.82
    const target=k.stun?k.speed*.95:k.boost?44:pace*(1-Math.min(.17,Math.abs(bend)*2.4))+k.coins*.16
    k.speed=move(k.speed,target,k.boost?4.8:1.06,dt)
    advance(k,dt,bend)
    this.tactics(k,bend)
  }
  Race.prototype.objects=function(k) {
    if(k.speed<=0||k.stun>0) return
    const cross=s=>track.delta(k.s-s)>=0 && track.delta(k.prev-s)<0 && track.delta(k.s-s)<3
    for(const [s,x,length] of shortcuts) if(cross(s)&&Math.abs(k.x-x)<=1.55&&!k.air) {
      k.shortcut=length-track.delta(k.s-s)
      this.emit('shortcut',k)
    }
    for(const [s,x] of pads) if(cross(s-1.8)&&Math.abs(k.x-x)<2.3&&k.air<=0) {
      if(this.chaos.monster)k.monster=4
      k.boost=Math.max(k.boost,1.16)
      this.emit('boost',k)
    }
    for(const [s,x] of jumps) if(cross(s-2.7)&&Math.abs(k.x-x)<3.35&&k.speed>12) {
      this.slide(k,0,false,0)
      k.flight=[.87,1.27,1.7][this.chaos.gravity];k.air=k.flight; k.boost=Math.max(k.boost,1.1); this.emit('jump',k)
    }
    if(k.height>1.7) return
    if(!k.item) for(const b of this.boxes) {
      if(!b.t&&Math.abs(track.delta(k.s-b.s))<1.4&&Math.abs(k.x-b.x)<1.63) {
        b.t=1.85
        const pool=k.rank===1?['shield','slick','slick','boost']:
          k.rank>=4?['boost','boost','rocket','rocket','shield']:items
        k.item=window.ChaosItems?.pickup(this,k,pool)??pool[Math.floor(Math.random()*pool.length)]
        k.roll=.62; k.cooldown=1.5+Math.random()*2.1
        this.emit('pickup',k);break
      }
    }
    for(const c of this.coins) if(!c.t&&Math.abs(track.delta(k.s-c.s))<1.23&&Math.abs(k.x-c.x)<1.31) {
      const earned=k.player&&this.doubleUntil>this.clock?2:1
      k.collected+=earned;c.t=2.7; k.coins=Math.min(10,k.coins+earned); k.speed+=.67; this.emit('coin',k)
    }
  }
  // Physical contact is independent of item immunity. Use the same tyre and
  // bumper envelope for every cosmetic kit, including spun and drifting karts.
  // Axes below are in the horizontal world plane, so the outside and inside
  // lines of a bend have the same physical clearance.
  const halfWidth=1.08,halfLength=1.52,frontOffset=.08
  const physicsTick=1/120
  function pose(k) {
    const p=track.at(k.s,k.x)
    const angle=p.angle-k.yaw+k.spin*(2*Math.PI/.76)
    const rx=Math.cos(angle),rz=-Math.sin(angle)
    return {x:p.x+frontOffset*rz,z:p.z-frontOffset*rx,rx,rz,
      roadX:Math.cos(p.angle),roadZ:-Math.sin(p.angle)}
  }
  function extent(p,nx,nz) {
    return halfWidth*Math.abs(nx*p.rx+nz*p.rz)+halfLength*Math.abs(nx*p.rz-nz*p.rx)
  }
  // Find the least translation separating the two oriented boxes. A nose-to-
  // tail impact must separate along the bumpers, not teleport either car sideways.
  function contact(a,b) {
    const dx=a.x-b.x,dz=a.z-b.z
    if(dx*dx+dz*dz>14) return null
    let depth=Infinity,nx=0,nz=0
    for(const box of [a,b]){
      for(let i=0;i<2;i++){
        const x=i?box.rz:box.rx,z=i?-box.rx:box.rz
        const gap=dx*x+dz*z
        const overlap=extent(a,x,z)+extent(b,x,z)-Math.abs(gap)
        if(overlap<=.00005)return null
        if(overlap<depth) {
          const sign=gap<0?-1:1
          nx=x*sign;nz=z*sign;depth=overlap
        }
      }
    }
    return {nx,nz,depth}
  }
  function project(k,p,nx,nz) {
    const side=nx*p.roadX+nz*p.roadZ
    const forward=nx*p.roadZ-nz*p.roadX
    // Convert metres at this particular lateral offset back to centreline
    // distance. Near a tight apex, the two can differ by a factor of three.
    const a=track.at(k.s-.125,k.x),b=track.at(k.s+.125,k.x)
    const scale=Math.max(.3,4*Math.hypot(b.x-a.x,b.z-a.z))
    return {side,forward,scale,velocity:k.speed*forward+k.side*side}
  }
  function push(k,n,depth,impulse) {
    k.s+=n.forward*depth/n.scale
    k.x=clamp(k.x+n.side*depth,-7.78,7.78)
    k.speed=clamp(k.speed+n.forward*impulse,-10,48)
    k.side=clamp(k.side+n.side*impulse,-20,20)
    if(k.x*n.side>0&&Math.abs(k.x)>=7.78&&k.x*k.side>0)k.side=0
  }
  Race.prototype.resolveContacts=function() {
    const cars=this.karts,poses=cars.map(pose)
    // Recheck after each pass for packs and cars pinned against the guardrail.
    for(let pass=0;pass<12;pass++){
      let moved=false
      for(let i=1;i<cars.length;i++)for(let j=0;j<i;j++){
        const a=cars[i],b=cars[j]
        if(Math.abs(a.height-b.height)>=2.68)continue
        const impact=contact(poses[i],poses[j])
        if(!impact)continue
        const {nx,nz,depth}=impact
        const na=project(a,poses[i],nx,nz),nb=project(b,poses[j],-nx,-nz)
        const closing=Math.max(0,-na.velocity-nb.velocity)
        const impulse=closing*Math.min(1,[.58,.76,.91][this.chaos.force]+(this.chaos.physics===2?.09:0)+((a.monster||b.monster) ? .06 : 0))
        const correction=(depth+.0001)*.5
        push(a,na,correction,impulse)
        push(b,nb,correction,impulse)
        poses[i]=pose(a);poses[j]=pose(b)
        moved=true
        if(!this.done&&closing>1&&this.clock>=Math.min(a.nextBump,b.nextBump)){
          a.nextBump=b.nextBump=this.clock+.35
          a.contacts++;b.contacts++
          Lab.impact(this,a,closing);Lab.impact(this,b,closing)
          window.ChaosItems?.bump(this,a,b,closing)
        }
        // Throttle feedback only. Separation is enforced on every tick.
        if((a.player||b.player)&&!this.done&&!this.me.bump&&closing>1) {
          this.me.bump=.22
          this.emit('tap',this.me,a.player?b:a,closing)
        }
      }
      if(!moved)break
    }
  }
  Race.prototype.coast=function(dt) {
    // Continue to respect bumpers during the finish celebration.
    while(dt>0) {
      const tick=Math.min(dt,physicsTick)
      for(const k of this.karts){k.speed*=Math.exp(-tick*1.8);k.s+=k.speed*tick}
      this.resolveContacts()
      dt-=tick
    }
  }

  Race.prototype.step=function(dt,key={}) {
    // Bound the relative travel even if a caller delivers a whole slow frame.
    if(dt>physicsTick) {
      const count=Math.ceil(dt/physicsTick)
      for(let i=0;i<count&&!this.done;i++)this.step(dt/count,key)
      return
    }
    if(this.done) return
    this.clock+=dt
    Lab.step(this,dt)
    for(const b of [this.boxes,this.coins]) for(const o of b) o.t=Math.max(0,o.t-dt)
    for(const k of this.karts) {
      k.prev=k.s
      if(k.time!=null) {k.speed=move(k.speed,18,1,dt); k.s+=k.speed*dt;continue}
      for(const f of ['draftLock','driftLock','spin','stun','immune','boost','bump','roll','wall','cooldown','shield','air']) k[f]=Math.max(0,k[f]-dt)
      const flight=k.air/(k.flight||.87)
      k.height=[11.6,17.6,21][this.chaos.gravity]*flight*(1-flight)
      if(!k.air && k.trick) {
        k.trick=false
        k.boost=Math.max(k.boost,1.28)
        this.emit('boost',k)
      }
      if(k.player&&k.queued)this.use(k)
      if(k.player) this.drive(k,dt,key)
      else this.robot(k,dt)
    }
    this.resolveContacts()
    // Only corrected positions can collect items or cross a finish line.
    for(const k of this.karts) {
      if(k.time!=null)continue
      this.objects(k)
      this.slipstream(k,dt)
      if(k.s>=(k.laps.length+1)*L) {
        const lineTime=this.clock-dt*clamp((k.s-(k.laps.length+1)*L)/Math.max(.00001,k.s-k.prev),0,1)
        k.laps.push(lineTime-k.laps.reduce((a,b)=>a+b,0))
        if(k.laps.length===laps) { k.time=lineTime; k.boost=k.shield=k.drift=0 }
        else this.emit(k.laps.length===laps-1?'finalLap':'lap',k)
      }
    }
    for(const arr of [this.shots,this.slicks]) for(let i=arr.length-1;i>=0;i--) {
      const obj=arr[i], flying=arr===this.shots
      obj.life-=dt
      if(flying) {
        if(obj.target) {
          // At short range, steer across the remaining lane before passing the target.
          const range=Math.max(.1,track.delta(obj.target.s-obj.s))
          const factor=Math.min(1,dt*Math.max(6,55/range))
          obj.x+=(obj.target.x-obj.x)*factor
        }
        obj.s+=55*dt
      }
      for(const k of this.karts) {
        if(k.time!=null||k.air>.12||k.immune>0||(k===obj.owner&&(flying||obj.life>15))) continue
        if(Math.abs(track.delta(k.s-obj.s))<1.65 && Math.abs(obj.x-k.x)<(flying?1.65:1.86)) {
          this.hit(k,obj.owner);obj.life=0;break
        }
      }
      if(obj.life<=0) arr.splice(i,1)
    }
    this.order.sort((a,b)=>a.time!=null?(b.time!=null?a.time-b.time:-1):b.time!=null?1:b.s-a.s)
    this.order.forEach((k,i)=>{k.passes+=Math.max(0,k.rank-i-1);k.rank=i+1})
    if(this.me.time!=null) {this.done=true; this.order.forEach(k=>k.remaining=Math.max(0,Math.ceil(laps*L-k.s))); this.emit('finish',this.me)}
  }
  Object.assign(Race,{L,laps,grid,pads,jumps,shortcuts,boxes,coins,items})
  window.Race=Race
})()
