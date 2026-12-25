/* One full revolution around either axis, including both poles. The camera's
 * tangent up follows the orbit through the poles instead of snapping by 180°.
 * Elevation is an internal continuous phase; angles() is the sightline readout. */
((root)=>{
  'use strict';
  const rad=Math.PI/180;
  const finite=(x,f=0)=>Number.isFinite(x)?x:f;
  const wrap=x=>((finite(x)%360)+360)%360;
  const phase=x=>wrap(finite(x)+180)-180;
  function turn(s={},yaw=0,pitch=0) {
    return {...s,azimuth:wrap(finite(s.azimuth,331)+finite(yaw)),elevation:phase(finite(s.elevation,25)+finite(pitch))};
  }
  function pose(s={},target=[0,0,0],radius=72) {
    const a=wrap(finite(s.azimuth,331))*rad,p=phase(finite(s.elevation,25))*rad;
    const sinA=Math.sin(a),cosA=Math.cos(a),sinP=Math.sin(p),cosP=Math.cos(p);
    const d=[sinA*cosP,sinP,cosA*cosP];
    return {position:d.map((x,i)=>finite(target[i])+radius*x),up:[-sinA*sinP,cosP,-cosA*sinP]};
  }
  function angles(s={}) {
    const phaseAngle=phase(finite(s.elevation,25)),flipped=phaseAngle>90||phaseAngle<-90;
    const elevation=flipped?(phaseAngle>0?180-phaseAngle:-180-phaseAngle):phaseAngle;
    return {azimuth:wrap(finite(s.azimuth,331)+(flipped?180:0)),elevation};
  }
  const api=Object.freeze({turn,pose,angles});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.BuoyancyOrbit=api;
})(globalThis);
