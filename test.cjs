// Simulation checks run without a browser or third-party test packages.
const assert = require('node:assert/strict')
global.window = global
global.THREE = require('./vendor/three.min.js')
require('./track.js')
require('./lab.js')
require('./chaos-items.js')
require('./race.js')
let seed=917
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const step=1/120
const close=(a,b)=>assert(Math.abs(a-b)<1e-7, a+' != '+b)

for (let d=-35;d<track.length;d+=2.5) {
  const a=track.at(d,6),b=track.at(d+track.length,6),c=track.at(d)
  close(a.x,b.x)
  close(a.z,b.z)
  close(Math.hypot(a.x-c.x,a.z-c.z),6)
  assert(Number.isFinite(track.bend(d)))
}

{
  const r=new Race(0,0), p=r.me
  for(let i=0;i<80;i++)r.step(step,{down:true})
  assert(p.speed<0&&p.s< -21)
  for(let i=0;i<260;i++)r.step(step,{up:true})
  assert(p.s>0)
  assert.equal(p.laps.length,0,'The grid crossing must not count as a lap')
  const before=p.x
  for(let i=0;i<78;i++)r.drive(p,step,{up:true,left:true,drift:true})
  assert(p.charge>.52&&p.drift===-1&&p.x<before)
  p.boost=0
  r.drive(p,step,{up:true})
  assert(p.boost>0&&p.charge===0,'Drift release should fire the turbo')
}

{
  const r=new Race(3,0),p=r.me
  p.item='shield'
  r.use(p)
  r.hit(p,r.karts[0])
  assert(!p.shield&&!p.spin&&p.immune)
  p.immune=0
  r.hit(p,r.karts[1])
  assert(p.spin>0)
  p.stun=p.spin=0
  p.item='boost'
  r.use(p)
  assert(p.boost>2&&!p.item)
  p.item='slick'
  r.use(p)
  assert.equal(r.slicks.length,1)
  p.item='rocket'
  r.use(p)
  const target=r.shots[0].target
  assert.equal(target.s,-18,'Rocket should target the nearest rival ahead')
  for(let j=0;j<18;j++)r.step(step,{up:true})
  assert(target.spin>0&&r.shots.length===0)
}

{
  const r=new Race(5,1),p=r.me
  p.speed=26
  const [s,x]=Race.jumps[0]
  p.prev=s-3;p.s=s-2;p.x=x
  r.objects(p)
  assert(p.air>0)
  for(let j=0;j<110;j++)r.step(step,{up:true})
  assert(p.air===0&&p.height===0)
  const b=r.boxes[0]
  b.t=0;p.item=null;p.s=b.s;p.x=b.x
  r.objects(p)
  assert(p.item&&b.t>0&&p.roll>0)
  const stored=p.item
  r.use(p)
  assert.equal(p.item,stored)
}

// Each threshold chimes once and pays out only on release. Keep a constant
// test lane here so the wall does not interrupt a long slide.
for(const [duration,boost,chimes] of [[.4,0,0],[.6,.8,1],[1.45,1.48,2],[2.3,2.18,2]]) {
  const events=[],r=new Race(0,1,name=>events.push(name)),p=r.me
  p.speed=27
  for(let j=0;j<Math.round(duration/step);j++) {
    p.x=0
    r.drive(p,step,{up:true,drift:true,right:true})
  }
  assert.equal(p.boost,0)
  assert.equal(events.filter(e=>e==='driftReady').length,chimes)
  assert.equal(events.filter(e=>e==='rainbow').length,+(duration>2))
  r.drive(p,step,{up:true})
  close(p.boost,boost)
  assert(!p.drift&&!p.charge)
}

{
  const events=[],r=new Race(0,1,(e,k)=>{if(k.player)events.push(e)}),p=r.me
  p.s=70;p.x=0;p.speed=31
  const leader=r.karts[0]
  leader.s=81;leader.x=0;leader.speed=30
  for(let i=0;i<50;i++)r.slipstream(p,step)
  assert(p.draft>0&&p.draft<1)
  leader.x=3
  for(let i=0;i<50;i++)r.slipstream(p,step)
  assert(!p.draft&&!p.boost)
  leader.x=0
  for(let i=0;i<120;i++)r.slipstream(p,step)
  assert(p.boost>1&&p.draftLock>0)
  assert.deepEqual(events,['draft'])
}

for(const [s,x] of Race.jumps) {
  const events=[],r=new Race(0,2,(e,k)=>{if(k.player)events.push(e)}),p=r.me
  Object.assign(p,{s:s-2,prev:s-3,x,speed:30})
  r.objects(p)
  for(let i=0;i<84;i++)r.step(step,{up:true,drift:i>=40&&i<54})
  assert(p.trick&&p.air>0&&p.height>0&&!p.drift)
  while(p.air>0)r.step(step,{up:true})
  assert(!p.trick&&p.height===0&&p.boost>1)
  assert.deepEqual(events.filter(e=>['jump','trick','boost'].includes(e)),['jump','trick','boost'])
}

for(const [s,x,length] of Race.shortcuts) {
  const events=[],r=new Race(0,0,e=>events.push(e)),p=r.me
  Object.assign(p,{s:s+Race.L,prev:s+Race.L-.1,x:x-Math.sign(x)*1.56,speed:32})
  r.objects(p)
  assert.equal(p.shortcut,0)
  p.x=x
  r.objects(p)
  close(p.shortcut,length)
  const outside={...p,shortcut:0}
  r.drive(p,step,{up:true})
  r.drive(outside,step,{up:true})
  assert(p.s>outside.s&&p.shortcut<length)
  for(let i=0;i<160;i++)r.drive(p,step,{up:true})
  assert(p.shortcut===0&&p.s>s+Race.L+length)
  assert.equal(events.filter(e=>e==='shortcut').length,1)
}

{
  const r=new Race(2,2),bot=r.karts[0],target=r.karts[1]
  Object.assign(bot,{s:67,x:1,item:'rocket'})
  Object.assign(target,{s:90,x:1,item:'shield',shield:1})
  r.tactics(bot,0)
  assert.equal(bot.item,'rocket','A rival should wait out a shield')
  target.shield=0
  r.tactics(bot,0)
  assert.equal(r.shots[0].target,target)
  target.cooldown=2
  r.tactics(target,0)
  assert(target.shield>0,'A rival can react to an incoming rocket')
}

// Keep a straight, slow-moving target in the player's lane. Recovery from
// items and impact feedback must never disable physical contact.
for(const recovery of [false,true]) {
  const cues=[],r=new Race(0,1,(e,k)=>{if(k.player)cues.push(e)})
  const p=r.me,q=r.karts[0]
  Object.assign(p,{s:16,x:0,speed:46,boost:2})
  Object.assign(q,{s:20,x:0,speed:4,stun:1,immune:recovery?2.35:0})
  r.step(.12,{up:true})
  assert(q.s-p.s>3 && Math.abs(q.x-p.x)<.12,'Boost must meet the rear bumper')
  assert(q.speed>4&&p.speed<40,'Bump must transfer speed')
  assert.equal(cues.filter(e=>e==='tap').length,1)
  for(let frame=0;frame<40;frame++) {
    r.step(step,{up:true})
    assert(q.s-p.s>3,'Sustained throttle must not pass through a rival')
  }
}

// A rival overtaking in the same lane should not go through a stationary
// player, even during the spin following a hit.
{
  const r=new Race(0,1),p=r.me,q=r.karts[0]
  Object.assign(p,{s:34,x:0,speed:0})
  Object.assign(q,{s:30,x:0,speed:45,boost:1,decision:1,aim:0,delay:0})
  r.hit(p,q)
  r.step(.12)
  assert(p.s>q.s+2.9&&p.speed>0&&q.speed<40)
  assert(p.immune&&p.spin)
}

// Side pressure, including a third car and the outside barrier.
{
  const r=new Race(2,0),cars=[r.me,...r.karts.slice(0,2)]
  cars.forEach((k,i)=>Object.assign(k,{s:18,x:3.5+i*2.12,side:i===0?14:0,bump:.3}))
  for(let i=0;i<32;i++) {
    cars[0].x+=.08
    r.resolveContacts()
    assert(cars[2].x<=7.78)
    for(let j=1;j<3;j++)assert(cars[j].x-cars[j-1].x>2.14,'Cars should not stack at a rail')
  }
  const [a,b]=cars
  Object.assign(a,{s:11,x:0,speed:34,side:8,yaw:.56})
  Object.assign(b,{s:11,x:2.25,speed:34,side:0})
  r.resolveContacts()
  assert(b.x-a.x>2.7&&a.side<8&&b.side>0,'Rotated tyres should catch a sideswipe')
}

// Lapped traffic and the start/finish seam share the same physical space.
// A contact correction must happen before awarding the finish.
{
  const r=new Race(0,1),a=r.me,b=r.karts[1]
  Object.assign(a,{s:3*Race.L-.24,x:0,speed:36,laps:[30,31]})
  r.clock=92;Object.assign(b,{s:2.84,x:0,stun:1})
  r.step(step,{up:true})
  assert(!r.done && !a.time && a.s<3*Race.L)
  assert(track.delta(b.s-a.s)>3)
  for(let i=0;i<24&&!r.done;i++)r.step(step,{up:true})
  assert(r.done&&a.laps.length===3)
  r.coast(.25)
  assert(track.delta(b.s-a.s)>3)
}

// Check physical distances at a tight apex, where equal gaps along the
// centreline do not correspond to equal gaps in the rendered world.
{
  const r=new Race(4,1),a=r.me,b=r.karts[1]
  Object.assign(a,{s:556,x:-6.5})
  Object.assign(b,{s:559.2,x:-6.5})
  const distance=()=>{
    const p=track.at(a.s,a.x),q=track.at(b.s,b.x)
    return Math.hypot(p.x-q.x,p.z-q.z)
  }
  assert(distance()<2.5)
  r.resolveContacts()
  assert(distance()>2.9)
}

// Equal-height jumps collide. A kart can clear another only high enough
// above it. Cars in adjacent lanes should pass without unwanted nudges.
{
  const r=new Race(1,1),a=r.me,b=r.karts[0]
  Object.assign(a,{s:110,x:0,height:2.9})
  Object.assign(b,{s:109,x:0,height:0})
  r.resolveContacts()
  close(a.s,110);close(b.s,109)
  b.height=2.85
  r.resolveContacts()
  assert(a.s-b.s>2.95)
  Object.assign(a,{s:8,x:1.6,height:0,speed:46,boost:1})
  Object.assign(b,{s:12,x:-1.6,height:0,speed:10,stun:1})
  r.step(.23,{up:true})
  assert(a.s>b.s&&a.speed>44)
}

// Steer at a human-scale cadence while the physics ticks at 120 Hz.
for(let level=0;level<3;level++) {
  const events=[],r=new Race(1+level,level,(name,k)=>{if(k.player)events.push(name)})
  const p=r.me
  assert.equal(new Set(r.karts.map(k=>k.id)).size,6)
  for(let i=0;i<1200&&!r.done;i++){
    const turn=track.bend(p.s+13,9), adjust=-p.x-p.side*.34+turn*175
    const keys={up:true,left:adjust< -1.4,right:adjust>1.4}
    if(p.item)r.use(p)
    for(let j=0;j<15;j++)r.step(step,keys)
    assert(r.karts.every(k=>Math.abs(k.x)<8&&Number.isFinite(k.s)))
  }
  assert(r.done&&p.laps.length===3)
  close(p.time,p.laps.reduce((a,b)=>a+b))
  assert.deepEqual(events.filter(e=>['lap','finalLap','finish'].includes(e)),['lap','finalLap','finish'])
  assert.deepEqual(r.order.map(k=>k.rank),[1,2,3,4,5,6])
  assert.equal(r.order[p.rank-1],p)
  console.log('Level '+level+' completed in '+p.time.toFixed(2)+'s, rank '+p.rank)
}
// Environment presets are independent of the paint finish, lights schedule
// and scenery toggle. A saved mixture round-trips without snapping to a preset.
require('./environments.js')
require('./karts.js')
assert.equal(Bay.name(Bay.defaults),'Painted Paradise')
assert.equal(Bay.defaults.finish,0)
assert.equal(makeKart(0).userData.finish,0)
for(const [i,name] of Bay.names.entries()){
  const style={finish:1,mood:3,life:false,...Bay.preset(i)}
  assert.equal(Bay.name(style),name)
  assert.equal(style.finish,1)
  assert.equal(style.mood,3)
  assert.equal(style.life,false)
  for(const [key] of Bay.parts) {
    const mixed=JSON.parse(JSON.stringify({...style,[key]:(i+1)%3}))
    assert.equal(Bay.name(mixed),'Custom')
  }
}
for(let id=0;id<6;id++){
  let size
  for(let finish=0;finish<3;finish++){
    const model=makeKart(id,{finish})
    assert.equal(model.userData.finish,finish)
    model.userData.drive(0,0)
    const bounds=new THREE.Box3().setFromObject(model)
    if(!size)size=bounds
    assert(size.equals(bounds),'Changing finish must preserve the kart dimensions')
  }
}
// A completed race deposits pickups beyond the on-track coin cap exactly once.
{
  const storage={},load=k=>storage[k],save=(k,v)=>storage[k]=v
  const w=Lab.wallet(load,save),r=new Race(0,0,undefined,Lab.defaults)
  assert(!w.buy('menty'))
  assert.equal(w.payout(r),0)
  r.me.collected=57;r.done=true;r.me.rank=4
  assert.equal(w.payout(r),64)
  assert.equal(w.payout(r),0)
  assert(w.buy('menty'));assert(!w.buy('menty'));assert(w.buy('xxx'))
  assert.equal(w.balance,28)
  const loaded=Lab.wallet(load,save)
  assert(loaded.owns('menty')&&loaded.owns('xxx')&&!loaded.owns('aura'))
  assert.equal(loaded.balance,28)
}
for(const id of Object.keys(Lab.skills)){
  let uses=0
  const r=new Race(0,1,e=>{if(e==='skill')uses++},Lab.defaults,id)
  r.activate();r.activate();assert.equal(uses,1)
  r.me.laps.push(33);r.activate();assert.equal(uses,2)
  assert.equal(r.skill,id)
}
for(const item of Object.keys(ChaosItems.names)){
  const c={...Lab.clean,[item]:true,frequency:2}
  const r=new Race(2,0,undefined,c)
  assert(Array.from({length:30},()=>ChaosItems.pickup(r,r.me,[])).includes(item))
  r.me.item=item;r.use(r.me)
  assert.equal(r.me.item,null)
  for(let i=0;i<300;i++)r.step(step,{up:true})
  assert(r.karts.every(k=>Number.isFinite(k.s+k.speed+k.x)))
}
// A 250 ms tap starts moving promptly and settles in less than a lane.
for(const speed of [35,46])for(const direction of ['left','right']){
  const r=new Race(0,1),p=r.me
  Object.assign(p,{s:0,x:0,speed,boost:speed===46?2:0})
  for(let i=0;i<30;i++)r.drive(p,step,{up:true,[direction]:true})
  const release=p.x
  assert(release*(direction==='right'?1:-1)>.75)
  for(let i=0;i<72;i++)r.drive(p,step,{up:true})
  assert(Math.abs(p.x-release)<1.8)
}
{
  const r=new Race(0,0),p=r.me
  for(let i=0;i<24;i++)r.drive(p,step,{up:true,down:true})
  assert.equal(p.speed,0,'Brake overrides auto gas without reversing on tap')
  Object.assign(p,{stun:.35,roll:.15,item:'shield'})
  r.requestItem()
  for(let i=0;i<24;i++)r.step(step)
  assert(p.queued&&!p.shield)
  for(let i=0;i<24;i++)r.step(step)
  assert(!p.queued&&p.shield>7&&!p.item)
}
{
  const r=new Race(0,0,undefined,{...Lab.clean,frequency:2,crab:true}),p=r.me
  Object.assign(p,{s:171,speed:35,x:0})
  Lab.step(r,step)
  r.clock=r.crossing.duration
  Object.assign(p,{s:246,x:2.6})
  Lab.step(r,step)
  close(r.crossing.scale,.55)
  assert(!p.spin,'Passing a claw must be safe')
  p.x=0;p.air=.2
  Lab.step(r,step)
  assert(!p.spin,'Jump clears the shell')
  p.air=0
  Lab.step(r,step)
  assert(p.spin&&r.crossing.hits.has(p))
  p.spin=p.immune=0
  Lab.step(r,step)
  assert(!p.spin,'Same crab cannot double hit')
}
console.log('All checks passed')
