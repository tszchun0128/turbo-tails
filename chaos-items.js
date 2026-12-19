// Sunbeam Bay house rules. All timers are in simulation seconds, so a pause
// freezes the weather, the drivers' reactions and the duck at the same time.
(() => {
  'use strict'
  const names={
    duck:'Emotional Support Duck', cart:'Shopping Cart Mode', landlord:'The Landlord',
    wave:'Pocket Tsunami', cloud:'Personal Rain Cloud', identity:'Identity Crisis',
    reverse:'Reverse Psychology', fan:'Industrial Fan'
  }
  const keys=Object.keys(names)
  const timers=['duck','cart','wave','cloud','lightning','reverse','fan','quackLock','chaosGrace',
    'revenge','panic','snack','celebrate','honk','nextHonk']
  const choose=pool=>pool[Math.floor(Math.random()*pool.length)]
  const clamp=(value,lo,hi)=>Math.max(lo,Math.min(hi,value))
  const advance=(obj,key,dt)=>obj[key]=Math.max(0,(obj[key]||0)-dt)
  const talking=(r,k,...lines)=>r.say?.(k,choose(lines))
  const rival=(o,k)=>o!==k&&o.time==null
  const ahead=(o,k)=>rival(o,k)&&o.s>k.s
  const byId=(r,id)=>r.karts.find(o=>o.id===id)
  const winner=r=>r.order.find(o=>o.time==null)
  const shove=(k,velocity)=>k.side=clamp(k.side+velocity,-20,20)
  const slow=(k,rate,dt)=>{if(k.speed>0)k.speed*=Math.exp(-rate*dt)}

  function pickup(r,k,pool) {
    const c=r.chaos
    if(!c?.frequency)return choose(pool)
    const odds=c.frequency===2 ? .81 : .31
    if(Math.random()>=odds)return choose(pool)
    // Don't deal a second global event while one is still in progress.
    const active=keys.filter(key=>c[key]&&!(key==='wave'&&r.wave)&&
      !(key==='identity'&&r.identity)&&!(key==='duck'&&k.duck)&&
      !(k.rank===1&&(key==='landlord'||key==='fan')))
    return choose(active.length?active:pool)
  }

  // Pip remembers a specific driver. Luna ignores the nearest car and hunts
  // first place. Both rules also apply to rockets as soon as they're launched.
  const hasPersonality=(r,k)=>r.chaos.personalities&&r.chaos[Lab.groups[3][k.id][0]]!==false
  function nemesis(r,k) {
    if(!hasPersonality(r,k))return
    const o=k.id===0&&k.revenge?byId(r,k.hitBy):k.id===3?winner(r):null
    if(o&&rival(o,k))return o
  }
  function opponent(r,k) {
    const available=o=>rival(o,k)&&!o.chaosGrace&&!o.immune
    const foe=nemesis(r,k)
    if(foe&&available(foe))return foe
    let best,score=Infinity
    for(const o of r.karts) {
      if(!available(o))continue
      const gap=track.delta(o.s-k.s)
      const weight=Math.abs(gap)+(gap<0?42:0)
      if(weight<score){score=weight;best=o}
    }
    return best
  }
  function protectedByShield(r,o) {
    if(!o.shield)return false
    o.shield=0;o.immune=.8
    r.emit('block',o)
    return true
  }
  function quack(r,k) {
    if(k.quackLock)return
    k.quackLock=.55
    r.emit('quack',k)
    talking(r,k,'emotional damage','my duck saw that','QUACK respectfully','do it for the duck')
  }
  function bump(r,a,b,closing=1) {
    if(r.done||closing<.3)return
    if(a.duck)quack(r,a)
    if(b.duck)quack(r,b)
  }

  function use(r,k,item) {
    if(!keys.includes(item))return false
    r.emit('chaos',k,item)
    if(item==='duck') {
      k.duck=10
      r.emit('quack',k)
      talking(r,k,'my therapist floats','+1 emotional stability','licensed to quack')
    } else if(item==='landlord') {
      let rent=0
      for(const o of r.karts)if(ahead(o,k)) {
        const payment=Math.min(o.coins,3)
        o.coins-=payment
        rent+=payment
        if(payment)talking(r,o,'there goes brunch','I JUST paid rent','in this economy??')
      }
      k.collected=(k.collected||0)+rent
      const surplus=Math.max(0,k.coins+rent-10)
      k.coins=Math.min(10,k.coins+rent)
      if(surplus)k.boost=Math.max(k.boost,Math.min(2,surplus*.3))
      talking(r,k,rent?'rent due +'+rent:'everyone is broke')
    } else if(item==='wave') {
      r.wave=4.5
      r.waveS=track.wrap(k.s)
      for(const o of r.karts)if(o.time==null) {
        o.wave=r.wave
        o.boost=Math.max(o.boost,o===k?1.55:.68)
      }
      talking(r,k,'surfing is my major','beach episode!!','car wash for everyone')
    } else if(item==='identity') {
      r.identity=6
      r.identityId=k.id
      talking(r,k,'copy paste besties','we share one brain cell','family reunion')
    } else if(item==='fan') {
      let count=0
      for(const o of r.karts)if(ahead(o,k)&&!o.immune&&!protectedByShield(r,o)) {
        o.fan=1.2
        o.fanDir=Math.sign(o.x-k.x)||(o.id%2?1:-1)
        o.chaosGrace=Math.max(o.chaosGrace||0,2.6)
        count++
      }
      talking(r,k,count?'meet my biggest fan':'zero fans. tragic.')
    } else {
      const o=opponent(r,k)
      if(!o) {
        // A full pack of recently hit karts gets a breather.
        k.boost=Math.max(k.boost,.75)
        talking(r,k,'fine I’ll pass you')
        return true
      }
      if(item!=='cloud'&&protectedByShield(r,o))return true
      if(item==='cart') {
        o.cart=4
        talking(r,k,'free shipping','checkout time')
        talking(r,o,'THE WHEEL??','aisle 4 please','why am I crab walking')
      } else if(item==='cloud') {
        o.cloud=4
        o.cloudOwner=k.id
        talking(r,k,'forecast says beef','sent you a cloud')
        talking(r,o,'why is it JUST me','my own little storm')
      } else {
        o.reverse=3
        o.lastDecision=-1
        talking(r,k,'gaslight gatekeep go','left is a mindset')
        talking(r,o,'my left or YOUR left','who remapped me??')
      }
      o.chaosGrace=o[item]+1.65
    }
    return true
  }

  function personality(r,k,dt) {
    const lap=Math.floor(k.s/track.length)
    const s=track.wrap(k.s)
    switch(k.id) {
      case 0: { // Pip chases the driver who spun him out.
        if(k.spin>0&&!k.wasSpinning) {
          k.revenge=5.8
          talking(r,k,'oh it’s PERSONAL','saving this replay','I have receipts')
        }
        if(k.revenge&&!k.stun) {
          if(k.revenge>4.33&&k.speed>0)k.boost=Math.max(k.boost,.18)
          const enemy=nemesis(r,k)
          if(!k.player&&enemy&&Math.abs(track.delta(enemy.s-k.s))<32)k.aim=enemy.x
        }
        break
      }
      case 1: // Mochi overcorrects, then gets an adrenaline boost.
        if(k.rank>k.lastRank&&!k.panic&&k.speed>8) {
          k.panic=1.48
          talking(r,k,'WAIT WAIT WAIT','WHO’S DRIVING THIS','was that legal??')
        }
        if(k.panic>.88)shove(k,37*Math.sin(13*k.panic)*dt)
        if(k.panic>.48&&k.panic<=.88&&!k.stun)k.boost=Math.max(k.boost,.23)
        break
      case 2: // Bamboo veers towards the ice cream stands on Sugar Pier.
        if(s>=820&&s<912&&k.snackLap!==lap) {
          k.snackLap=lap
          k.snack=1.48
          k.snackSide=k.x<0?-1:1
          talking(r,k,'is that soft serve','brb tiny snack','one scoop won’t hurt')
        }
        if(k.snack) {
          if(!k.player)k.aim=k.snackSide*5.6
          if(Math.abs(k.x)<5.6)shove(k,k.snackSide*19*dt)
          slow(k,.19,dt)
        }
        break
      case 3: { // Luna lines up behind the leader and drafts aggressively.
        const leader=nemesis(r,k)
        if(leader&&leader.s>k.s&&leader.s-k.s<38) {
          if(!k.player)k.aim=leader.x
          if(k.draft>0)k.draft=Math.min(1,k.draft+dt*.44)
          if(k.hunt!==leader.id) {
            k.hunt=leader.id
            talking(r,k,'first place looks cozy','I want that crown')
          }
        }
        break
      }
      case 4: // Sunny has precisely one volume setting.
        if(!k.nextHonk&&r.clock>1) {
          k.honk=.36
          k.nextHonk=2.65+Math.random()*1.62
          r.emit('horn',k)
          if(Math.random()<.32)talking(r,k,'beep is my love language','HONK if you agree','my horn has lore')
        }
        break
      case 5: // Bruno starts the victory lap a little early.
        if(s>track.length-84&&k.s>0&&k.partyLap!==lap) {
          k.partyLap=lap
          k.celebrate=1.6
          talking(r,k,'I WONNNN','start the confetti','I’d like to thank me')
        }
        if(k.celebrate)slow(k,.19,dt)
        if(k.partyLap===lap-1&&k.partyLap>=0&&s<14&&k.realized!==lap) {
          k.realized=lap
          talking(r,k,'wait there’s MORE','delete that clip')
        }
        break
    }
    k.wasSpinning=!!k.spin
    k.lastRank=k.rank
  }

  function step(r,dt) {
    const c=r.chaos
    if(!c)return
    advance(r,'identity',dt)
    advance(r,'wave',dt)
    if(r.wave)r.waveS=track.wrap(r.waveS+dt*track.length/4.5)
    for(const k of r.karts) {
      const previousCloud=k.cloud
      for(const key of timers)advance(k,key,dt)
      if(k.time!=null)continue
      if(hasPersonality(r,k))personality(r,k,dt)
      if(k.duck&&k.wall&&!k.wasOnWall)quack(r,k)
      k.wasOnWall=!!k.wall
      if(k.cart) {
        // One caster is jammed off-axis. Its wobble speeds up with the kart.
        k.wheelPhase=(k.wheelPhase||0)+dt*(4+Math.abs(k.speed)*.11)
        shove(k,(35*Math.sin(k.wheelPhase)+8)*dt)
        slow(k,.14,dt)
      }
      if(k.wave&&!k.air)shove(k,Math.sin(r.clock*4+k.id)*13*dt)
      if(k.fan) {
        const gust=k.fanDir*k.fan*dt/1.2
        shove(k,58*gust)
        if(k.player)k.heading=clamp(k.heading+.48*gust,-.63,.63)
      }
      if(previousCloud>1.36&&k.cloud<=1.36) {
        k.lightning=.32
        r.emit('thunder',k)
        r.hit(k,byId(r,k.cloudOwner))
      }
      // Player controls are inverted at the input layer. Invert a bot's
      // intended lane once per new steering decision to avoid double flips.
      if(!k.player&&k.reverse) {
        if(k.decision>k.lastDecision)k.aim=clamp(2*k.x-k.aim,-7.3,7.3)
        k.lastDecision=k.decision
        slow(k,.125,dt)
      }
      if(!k.player&&keys.includes(k.item)&&!k.roll&&!k.stun&&!k.air&&k.cooldown<1.1)r.use(k)
    }
    if(c.personalities)for(const rocket of r.shots) {
      if(rocket.aimed)continue
      rocket.aimed=true
      const enemy=nemesis(r,rocket.owner)
      if(enemy&&track.wrap(enemy.s-rocket.s)<145)rocket.target=enemy
    }
  }
  window.ChaosItems={names,step,pickup,use,bump}
})()
