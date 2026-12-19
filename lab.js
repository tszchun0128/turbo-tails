// Chaos Lab settings travel with builds. Ownership and the wallet live in a
// separate ledger so loading a build can never refund or repeat a purchase.
(function(){
  const groups=[
    [['cargo','Emotional baggage','Your entire apartment on the spoiler.'],['passenger','Passenger princess','Keep her iced matcha in the cup.'],['honk','Honk to accelerate','Hold H or C. The engine runs on audacity.'],['monster','Big wheel energy','Boost pads give you monster tyres.'],['drama','Oscar bait','Hard crashes get slo-mo and a sad violin.'],['personalities','Main characters','Six drivers. Six deeply personal grudges.'],['bubbles','Group chat','Live commentary from the chronically online.'],['awards','Petty awards','The results screen has receipts.']],
    [['duck','Emotional Support Duck','Squeaks when someone violates your peace.'],['cart','Shopping Cart Mode','Give a rival the dodgy supermarket wheel.'],['landlord','The Landlord','Charge everyone ahead up to 3 coins in rent.'],['wave','Pocket Tsunami','Mandatory surf lesson for the entire lobby.'],['cloud','Personal Rain Cloud','Put someone on the lightning plan.'],['identity','Identity Crisis','Everyone showed up in the same outfit.'],['reverse','Reverse Psychology','Swap left and right for 3 seconds.'],['fan','Industrial Fan','Blow the competition out of their lane.']],
    [['crab','Crab walk','Local crab has right of way.'],['lighthouse','The surveillance state','The lighthouse follows you. Act natural.'],['gulls','Airborne crime','Seagulls can steal your item.'],['wheel','Ferris wheel jailbreak','The ride has left the amusement park.'],['signs','Haters in attendance','The audience brought signs.'],['whale','Whale jumpscare','The bridge has a splash zone.'],['storm','Final lap storm','One last lap. Zero weather warnings.'],['duckIsland','Incoming duck','It gets closer. Nobody knows why.']]
  ]
  groups.push([
    ['pip','Pip · Notes app apology','Remembers who hit him. Sends a rocket instead.'],
    ['mochi','Mochi · Social anxiety','Get passed, panic swerve, then zoom away.'],
    ['bamboo','Bamboo · Here for the snacks','Drifts toward the food stalls at Sugar Pier.'],
    ['luna','Luna · Eat the rich','Drafts the leader and redirects rockets at them.'],
    ['sunny','Sunny · Voice note guy','Honks every few seconds. Has nothing to add.'],
    ['bruno','Bruno · Premature victory lap','Lets go of the wheel to celebrate way too early.']
  ])
  const modes=[
    ['gravity','Gravity','Earth','Moon','Balloon'],['physics','Body','Solid','Jelly','Bouncy'],['head','Head','Normal','Huge','Orbital'],
    ['force','Impacts','Gentle','Aggro','Nuclear'],['traffic','Traffic','Normal','Rush hour','Ducks'],
    ['weather','Weather','Clear','Storm','Fish'],['horn','Horn','Classic','Quack','Scream','Foghorn'],['frequency','Events','Off','Occasional','Unhinged']
  ]
  const flags=groups.flat().map(g=>g[0])
  const clean={...Object.fromEntries(flags.map(k=>[k,false])),...Object.fromEntries(modes.map(([k])=>[k,0]))}
  const defaults={...clean,...Object.fromEntries(flags.map(k=>[k,true])),frequency:1,physics:1,horn:1,cargo:false,storm:false}
  const random=()=>({...Object.fromEntries(flags.map(k=>[k,Math.random()>.32])),...Object.fromEntries(modes.map(([k,,...opts])=>[k,Math.floor(Math.random()*opts.length)])),frequency:2})
  const skills={
    menty:['Menty B',12,'Crisis cancelled. Clear a spin, cloud or cursed steering. Get 5s of shield.','sorry i was buffering'],
    crash:['Crash Out',18,'Spin every rival within 14 m. Your kart gets a 2s turbo.','i have decided to escalate'],
    xxx:['XXX',24,'Triple espresso. Three 1s boosts spaced 2s apart. Hands shaking optional.','my blood type is cold brew'],
    tax:['Fanum Tax',28,'Yoink up to 2 coins from each rival within 40 m. Keep the change.','thank u for funding my lifestyle'],
    delulu:['Delulu',35,'Borrow first-place confidence. Get 5s of turbo if behind, 1s if leading.','p1 in my head counts'],
    ghost:['Left on Read',42,'Drop three oil slicks across the road and take 3s of shield.','seen 2:47 am'],
    rizz:['Rizztraining Order',48,'Fling rivals within 25 m sideways and cancel your own spin.','respect my personal space'],
    aura:['Aura Farming',55,'Collect double coins for 10s. Yes, they count in the bank.','networking aggressively']
  }
  function wallet(load,save){
    let data
    const read=()=>{
      try{data=JSON.parse(load('wallet','null'))}catch{}
      if(!Array.isArray(data?.owned)||!Number.isSafeInteger(data.balance))data={owned:[],balance:0}
    }
    read()
    return {
      get balance(){read();return data.balance},
      owns:id=>Object.hasOwn(skills,id)&&data.owned.includes(id),
      buy(id){
        read()
        const item=skills[id]
        if(!Object.hasOwn(skills,id)||this.owns(id)||data.balance<item[1])return false
        data.balance-=item[1];data.owned.push(id);save('wallet',JSON.stringify(data));return true
      },
      payout(r){
        if(r.paid||!r.done)return 0
        read()
        r.paid=r.me.collected+5+(6-r.me.rank)
        data.balance+=r.paid;save('wallet',JSON.stringify(data));return r.paid
      }
    }
  }
  function init(r,c,skill){
    r.chaos={...clean,...c}
    r.skill=skill&&Object.hasOwn(skills,skill)?skill:null
    r.used=-1;r.identity=0;r.cinema=0
    for(const k of r.karts)Object.assign(k,{impact:0,spill:0,monster:0,collected:0,contacts:0,wallTime:0,airTime:0,peakCrash:0,passes:0,rankChanges:0,
      speech:'',speakUntil:0,nextBump:0,duck:0,cart:0,wave:0,cloud:0,reverse:0,fan:0})
    r.say=(k,text)=>{
      if(!r.chaos.bubbles||!k||r.done)return
      if(k.speakUntil>r.clock+1.47&&text===k.speech)return
      k.speech=text;k.speakUntil=r.clock+1.95
    }
    r.horn=(braking=false)=>{
      if(r.clock<(r.nextHorn||0))return
      r.nextHorn=r.clock+.18
      r.me.honk=.36;r.emit('horn',r.me)
      if(r.chaos.honk&&!braking&&!r.me.stun){
        r.me.speed=Math.min(46,r.me.speed+2.6)
        r.honks=(r.honks||0)+1
        if(r.honks%6===0)r.say(r.me,['this could have been an email','beep if ur emotionally available','local noise complaint speedrun'][r.honks/6%3])
      }
    }
    r.activate=()=>{
      const p=r.me,id=r.skill
      if(!id||r.done||r.used===p.laps.length)return
      r.used=p.laps.length
      const rivals=r.karts.filter(k=>!k.player&&k.time==null)
      const near=(k,d)=>Math.abs(track.delta(k.s-p.s))<d
      if(id==='menty'){p.spin=p.stun=p.reverse=p.cloud=p.cart=0;p.shield=Math.max(5,p.shield)}
      if(id==='crash'){
        for(const k of rivals)if(near(k,14))r.hit(k,p)
        p.boost=Math.max(p.boost,2)
      }
      if(id==='xxx'){p.boost=Math.max(p.boost,1);r.coffee=[r.clock+2,r.clock+4]}
      if(id==='tax')for(const k of rivals)if(near(k,40)){
        const n=Math.min(2,k.coins);k.coins-=n;p.collected+=n;p.coins=Math.min(10,p.coins+n)
      }
      if(id==='delulu')p.boost=Math.max(p.boost,p.rank===1?1:5)
      if(id==='ghost'){
        for(const x of [-4,0,4])r.slicks.push({s:p.s-3,x:Math.max(-7,Math.min(7,p.x+x)),owner:p,life:16})
        p.shield=Math.max(3,p.shield)
      }
      if(id==='rizz'){
        p.stun=p.spin=0
        for(const k of rivals)if(near(k,25))k.side=k.x<p.x?-29:29
      }
      if(id==='aura')r.doubleUntil=r.clock+10
      r.say(p,skills[id][3]);r.emit('skill',p)
    }
  }
  // Use simulation time for both the rendered crab and the collision.
  // Each crossing can hit a driver once, even at low frame rates.
  const crossings=[[246],[246,540,650]]
  function crossing(r){
    const {crab,frequency}=r.chaos,p=r.me
    if(!crab||!frequency||r.done)return
    if(!r.crossing){
      for(const spot of crossings[frequency-1]){
        const gap=track.delta(spot-p.s),s=Math.round(p.s+gap)
        if(gap<10||gap>76||s<=(r.lastCrossing||0))continue
        const dir=(p.laps.length+spot)%3===0?1:-1
        const duration=Math.min(3.35,Math.max(1.54,gap/Math.max(17,p.speed)))
        r.crossing={s,dir,start:r.clock,duration,hits:new Set()}
        r.lastCrossing=s
        r.say(p,'chef has entered the chat')
        break
      }
    }
    const c=r.crossing
    if(!c)return
    const f=(r.clock-c.start)/(2*c.duration)
    if(f>=1){r.crossing=null;return}
    c.x=c.dir*(26*f-13)
    c.scale=.55*Math.min(1,10*f,10*(1-f))
    // Claws are cosmetic. Test the rounded shell against the kart footprint.
    for(const k of r.karts){
      if(k.air||k.immune||k.time!=null||c.hits.has(k))continue
      const dx=Math.max(0,Math.abs(c.x-k.x)-1.08)
      const ds=Math.max(0,Math.abs(track.delta(c.s-k.s))-1.52)
      if((dx/2.53)**2+(ds/1.56)**2>c.scale*c.scale)continue
      c.hits.add(k)
      r.hit(k,null)
      if(k.player&&!k.spin)r.say(k,'shell blocked shell')
      else if(k.player)r.say(k,'I GOT COOKED')
    }
  }
  function step(r,dt){
    crossing(r)
    for(const k of r.karts){
      k.impact=Math.max(0,k.impact-2.2*dt)
      k.spill=Math.max(0,k.spill-dt)
      k.monster=Math.max(0,k.monster-dt)
      if(k.time!=null)continue
      if(k.air)k.airTime+=dt
      if(Math.abs(k.x)>7.2)k.wallTime+=dt
    }
    if(r.coffee?.length&&r.clock>=r.coffee[0]){r.coffee.shift();r.me.boost=Math.max(1,r.me.boost);r.emit('boost',r.me)}
    window.ChaosItems?.step(r,dt)
  }
  function impact(r,k,speed){
    if(speed<2)return
    k.peakCrash=Math.max(k.peakCrash,speed)
    k.impact=1
    if(k.player&&speed>8&&r.chaos.passenger&&k.spill<=0){
      k.spill=2.4;r.say(k,['my matcha cost $11 btw','i said oat milk not road milk','the straw is in my eye','walking home actually'][Math.floor(Math.random()*4)])
    }
    if(k.player&&r.chaos.drama&&speed>15&&r.clock>=(r.nextDrama||0)){
      r.cinema=.54;r.nextDrama=r.clock+10;r.emit('violin',k)
    }
  }
  function awards(r){
    const board=new Map(),all=r.order
    const give=(key,label,why)=>{
      const k=all.filter(o=>!board.has(o)).sort((a,b)=>b[key]-a[key])[0]
      if(k&&k[key]>0)board.set(k,[label,why(k)])
    }
    board.set(all[2],['Employee of the Month','Clocked in at exactly third'])
    const mid=all.find(k=>!board.has(k)&&k.passes===0)
    if(mid)board.set(mid,['Aggressively Average','Zero overtakes. Protected the peace.'])
    give('contacts','Public Menace',k=>k.contacts+' collisions')
    give('collected','Financially Responsible',k=>k.collected+' coins collected')
    give('wallTime','Geographically Challenged',k=>k.wallTime.toFixed(1)+'s hugging the curb')
    give('peakCrash','Insurance Nightmare',k=>Math.round(k.peakCrash*3.6)+' km/h impact')
    give('airTime','Main Character Syndrome',k=>k.airTime.toFixed(1)+'s airborne')
    for(const k of all)if(!board.has(k))board.set(k,['Perfect Attendance','Literally just showed up'])
    return board
  }
  window.Lab={groups,modes,clean,defaults,random,skills,wallet,init,step,impact,awards}
})()
