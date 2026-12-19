// Sunbeam Bay. Arc-length samples keep longitudinal progress in metres.
(function () {
  const points = [[0,3,0],[0,3,-60],[11,3,-107],[52,4,-137],[100,6,-128],[131,8,-84],[166,8,-74],[211,6,-99],[254,4,-91],[278,3,-50],[264,3,0],[219,4,41],[231,5,83],[221,6,126],[174,5,145],[134,4,128],[100,3,83],[68,3,82],[33,3,100],[3,3,80],[0,3,43]]
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), true)
  curve.arcLengthDivisions = 6000
  const length = curve.getLength(), count = Math.ceil(length*3)
  const line = curve.getSpacedPoints(count)
  const wrap = s => (s % length + length) % length
  const delta = s => wrap(s + length/2) - length/2
  const offset = i => (i+count)%count
  const tangents = line.map((p,i)=>line[offset(i+1)].clone().sub(line[offset(i-1)]).normalize())
  function at(s, lateral = 0) {
    const n = wrap(s)/length*count, i = Math.min(count-1,Math.floor(n)), a = n-i, b = 1-a
    const p=line[i], q=line[i+1], u=tangents[i], v=tangents[i+1]
    const dx=u.x*b+v.x*a, dy=u.y*b+v.y*a, dz=u.z*b+v.z*a
    const angle=Math.atan2(-dx,-dz)
    return { x:p.x*b+q.x*a + lateral*Math.cos(angle), y:p.y*b+q.y*a, z:p.z*b+q.z*a - lateral*Math.sin(angle), angle, pitch:Math.asin(dy) }
  }
  // Positive curvature means a right turn.
  function bend(s,span=7) {
    const ang=at(s-span).angle-at(s+span).angle
    return Math.atan2(Math.sin(ang),Math.cos(ang))/(2*span)
  }
  window.track={length, at, wrap, delta, bend}
})()
