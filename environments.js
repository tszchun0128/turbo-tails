// Stored builds keep one choice per part of the island. These indices are also
// used by the landscape, water, sky and circuit shaders.
(function(){
  'use strict'
  const names=['Painted Paradise','Toybox','Neon Riviera']
  const parts=[
    ['road','Road','Coastal','Playset','Lightway'],
    ['terrain','Terrain','Gouache','Clay','Twilight'],
    ['water','Ocean','Lagoon','Jelly','Electric'],
    ['flora','Plants','Tropical','Candy','Orchid'],
    ['town','Buildings','Village','Blocks','Arcade'],
    ['lighting','Light','Sunlit','Pop','Neon']
  ]
  const preset=n=>Object.fromEntries(parts.map(([key])=>[key,n]))
  function name(settings){
    const i=names.findIndex((_,v)=>parts.every(([key])=>settings[key]===v))
    return i<0?'Custom':names[i]
  }
  const defaults={...preset(0),life:true,finish:0}
  const stops=[[25,0,.133],[406,1,.14],[488,0,-.54],[716,0,.12],[830,0,-.19],[-26,0,.12],[743,-3.2,1.48],[488,.1,-.98]]
  window.Bay={stops,names,parts,preset,name,defaults}
})()
