/* Camera adapter for the Optical Workbench only. Do not replace OpticsOrbit on
 * other exhibits. The stored elevation is a full-turn phase, not the HUD tilt. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    // Local distribution: use the existing shared orbit helper.
    module.exports = factory(require('../fluids/buoyancy-orbit.js'));
  } else if (root.BuoyancyOrbit) {
    root.OpticalBenchOrbit = factory(root.BuoyancyOrbit);
  }
})(globalThis, function (shared) {
  'use strict';
  const DEFAULT = Object.freeze({ azimuth: 336, elevation: 31, zoom: 1 });
  const ZOOM = Object.freeze({min: .72, max: 3.2});
  const ORBIT_RADIUS = 77, FIXED_DISTANCE = 79;
  const PLAN = Object.freeze({minX:-24,maxX:24,minY:-16,maxY:16});
  const rad = Math.PI / 180;
  const finite = (v,f) => Number.isFinite(v) ? v : f;
  const clampZoom = v => Math.min(ZOOM.max,Math.max(ZOOM.min,v));
  function state(input) {
    const s = input ?? {};
    return {...s,azimuth:finite(s.azimuth,DEFAULT.azimuth),
      elevation:finite(s.elevation,DEFAULT.elevation),zoom:clampZoom(finite(s.zoom,DEFAULT.zoom))};
  }
  function turn(s,yaw=0,pitch=0) { return shared.turn(state(s),yaw,pitch); }
  function magnify(s,factor) {
    const q=state(s);
    const out={...q,zoom:clampZoom(q.zoom*(Number.isFinite(factor)&&factor>0?factor:1))};
    // Returning to the original overview scale releases a detail anchor.
    if(out.focusAnchor&&out.zoom<=out.focusAnchor.startZoom+1e-9)delete out.focusAnchor;
    return out;
  }
  function pose(s,target=[0,0,0],radius=ORBIT_RADIUS) {
    return shared.pose(state(s),target,Number.isFinite(radius)&&radius>0?radius:ORBIT_RADIUS);
  }
  function angles(s) { return shared.angles(state(s)); }
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  function rectangle(min,max,out) {
    for(const x of [min[0],max[0]])for(const y of [min[1],max[1]])for(const z of [min[2],max[2]])out([x,y,z]);
  }
  function validBox(box) {
    return box?.min?.length===3 && box?.max?.length===3 &&
      box.min.every((v,i)=>Number.isFinite(v)&&Number.isFinite(box.max[i])&&box.max[i]>=v);
  }

  // Orthographic frame in real world units. With any optional apparatus AABB
  // at 1×, the whole deck plus supplied apparatus remain in view. Deliberate
  // zoom-in can crop. Plan bounds use optical x/y, mapped to world x/−z.
  // contentBounds is an optional finite Three world AABB, without room floor.
  function fit(s,options={}) {
    const {width,height,contentBounds} = options;
    if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return null;
    const aspect=width/height, q=state(s);
    const b0=options.bounds;
    const b=b0&&[b0.minX,b0.maxX,b0.minY,b0.maxY].every(Number.isFinite)&&b0.minX<b0.maxX&&b0.minY<b0.maxY?b0:PLAN;
    const {minX,maxX,minY,maxY}=b, cx=(minX+maxX)/2, cy=(minY+maxY)/2;
    const beamHeight=Math.max(0,finite(options.beamHeight,1.32));
    const view=options.view==='top'||options.view==='side'?options.view:'orbit';
    const y=view==='orbit'?Math.min(3.1,beamHeight*.49):view==='side'?beamHeight*.82:0;
    const target=[cx,y,-cy];
    const aim=view==='orbit'?pose(q,target):view==='top'
      ? {position:[cx,FIXED_DISTANCE,-cy],up:[0,0,-1]}
      : {position:[cx,y,-cy+FIXED_DISTANCE],up:[0,1,0]};
    // Right is up × backward in Three's camera frame. This remains a valid
    // orthonormal basis at both poles, where fixed world-up would be singular.
    const backward=sub(aim.position,target), length=Math.hypot(...backward);
    const right=cross(aim.up,backward.map(v=>v/length));
    let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity;
    const include=p=>{
      const d=sub(p,target), x=dot(right,d), yy=dot(aim.up,d);
      loX=Math.min(loX,x);hiX=Math.max(hiX,x);loY=Math.min(loY,yy);hiY=Math.max(hiY,yy);
    };
    let mx=0,my=0,half;
    if(view==='orbit'){
      const radius=Math.hypot(maxX-minX+2,maxY-minY+2)/2;
      const projected=radius*Math.abs(Math.sin(q.elevation*rad))+Math.max(3,beamHeight*.7);
      const legacyHalf=Math.max(10.5,projected+1.15,(radius+1.15)/aspect);
      // Deck frame and feet: published board's actual thickness and outer rims.
      rectangle([minX-.68,-1.425,-maxY-.59],[maxX+.68,.19,-minY+.59],include);
      if(validBox(contentBounds))rectangle(contentBounds.min,contentBounds.max,include);
      else rectangle([minX,0,-maxY],[maxX,Math.max(4,beamHeight*2.8),-minY],include);
      half=Math.max(legacyHalf,Math.max(Math.abs(loY),Math.abs(hiY))+.85,
        (Math.max(Math.abs(loX),Math.abs(hiX))+.85)/aspect)/q.zoom;
      // A real first-face wheel anchor is a fixed world observation point,
      // not an object transform or a new camera. At its starting scale the
      // original frame is exact; near the ordinary max zoom it reaches the
      // centre. Orthographic view offsets preserve true world proportions
      // and the actual free orbit/occlusions, even through either pole.
      const a=q.focusAnchor;
      if(Array.isArray(a?.point)&&a.point.length===3&&a.point.every(Number.isFinite)&&
         Number.isFinite(a.startZoom)&&a.startZoom>=ZOOM.min&&a.startZoom<ZOOM.max&&q.zoom>a.startZoom){
        const blend=Math.max(0,Math.min(1,(1-a.startZoom/q.zoom)/(1-a.startZoom/ZOOM.max))),p=sub(a.point,target);
        mx=dot(right,p)*blend;my=dot(aim.up,p)*blend;
      }
    }else{
      // Preserve the teaching presets' original direction and composition.
      rectangle([minX-.68,view==='top'?0:-1.38,-maxY-.59],
        [maxX+.68,view==='top'?0:Math.max(4,beamHeight*2.65),-minY+.59],include);
      if(validBox(contentBounds))rectangle(contentBounds.min,contentBounds.max,include);
      mx=(loX+hiX)/2;my=(loY+hiY)/2+.15;
      half=Math.max((hiY-loY)/2+1.6,((hiX-loX)/2+(width>610?2.1:1.05))/aspect);
    }
    return {view,target,...aim,left:mx-half*aspect,right:mx+half*aspect,top:my+half,bottom:my-half,
      // Only scenery is hidden from underneath. The actual bench is untouched.
      showRoomFloor:view!=='orbit'||aim.position[1]>=target[1]-1e-9};
  }
  return Object.freeze({DEFAULT,ZOOM,turn,magnify,pose,angles,fit});
});
