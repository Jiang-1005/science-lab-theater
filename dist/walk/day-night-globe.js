/* Static idealized equinox exhibit. The original interactive earth-rotation lesson remains separate.
 * Finish depicts two fixed hemispheres (conceptual Sun direction +X); no date, map, local time or motion. */
(function(global){
'use strict';
function build(T,parent){
 const root=new T.Group();root.name='static paired day and night globe';parent.add(root);
 const R=.617,C=1.619;
 const mat=(color,r=.5,metalness=.15,extra={})=>new T.MeshStandardMaterial({color,roughness:r,metalness,...extra});
 const day=mat('#7ab2bd',.52,.06),night=mat('#304970',.69,.02);
 const dayInk=mat('#bed1be',.71,.03),nightInk=mat('#718aa7',.71,.02);
 const dark=mat('#364747',.61,.35), brass=mat('#9d7950',.51,.38),fine=mat('#c0ab7b',.52,.25);
 const base=mat('#ae9680',.79,.04),foot=mat('#4b514a',.78,.06);
 const part=(n,g,m,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.name=n;o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;root.add(o);return o;};
 const cyl=(n,x,y,z,r,R,h,m,N=48)=>part(n,new T.CylinderGeometry(r,R,h,N),m,x,y,z);
 const ring=(n,r,t,y,m,rx=0,ry=0)=>{
   const o=part(n,new T.TorusGeometry(r,t,7,72),m,0,y,0);o.rotation.set(rx,ry,0);return o;
 };
 cyl('grounded circular foot ring',0,.065,0,.489,.55,.13,foot);
 cyl('setback stone plinth',0,.173,0,.435,.489,.091,base);
 cyl('tapered museum pedestal',0,.442,0,.217,.333,.447,dark);
 cyl('pedestal socket shoulder',0,.697,0,.185,.238,.085,brass);
 cyl('closed yoke principal mounting socket',0,.784,0,.107,.158,.105,dark);
 const yokeR=.789;
 ring('closed solid bronze yoke',yokeR,.047,C,brass);
 ring('bronze yoke thin surrounding lip',yokeR+.030,.010,C,fine);
 // Fixed equinox sunlight direction, not a modeled lamp or light beam.
 // Two small museum indicators attach to the unchanged yoke and point
 // toward the day-facing (+X) hemisphere. They stay put while geography
 // rotates. Keep the hardware in the original thin yoke footprint;
 // nothing touches the globe or covers equatorial observation markers.
 const sunlightInk=mat('#e6bd58',.45,.12);
 const inward=new T.Vector3(-1,0,0),axisUp=new T.Vector3(0,1,0);
 function keepSolar(o){o.quaternion.setFromUnitVectors(axisUp,inward);o.userData.keepInstanceTransform=true;o.userData.fixedSunlightDirection=true;return o;}
 for(const dy of [-.58,.58]){
   const lab=dy<0?'lower':'upper',tail=Math.sqrt(yokeR*yokeR-dy*dy),
    tip=Math.sqrt(R*R-dy*dy)+.127,headLen=.052,shaftLen=tail-tip-headLen;
   // The closed collar is embedded in the existing bronze annulus;
   // the actual copper-colored shaft overlaps it, not a floating arrow.
   keepSolar(cyl('fixed sunlight '+lab+' yoke seat',tail-.006,C+dy,0,.019,.019,.042,fine,16));
   keepSolar(cyl('fixed sunlight '+lab+' direction shaft',(tail+tip+headLen)/2,C+dy,0,.010,.010,shaftLen,sunlightInk,16));
   keepSolar(part('fixed sunlight '+lab+' direction head',new T.ConeGeometry(.026,headLen,20),sunlightInk,tip+headLen/2,C+dy));
 }
 // Separate opaque caps share the exact same meridian subdivisions: x=0
 // is a great circle through the center and perpendicular to modeled sunlight.
 const half=(n,m,phi)=>{
  const geom=new T.SphereGeometry(R,40,36,phi,Math.PI,0,Math.PI);
  const p=geom.attributes.position, normal=geom.attributes.normal;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i), y=p.getY(i), z=p.getZ(i), nx=normal.getX(i), ny=normal.getY(i), nz=normal.getZ(i);
   p.setXYZ(i,Math.abs(z)<1e-8?0:z,y,-x);normal.setXYZ(i,Math.abs(nz)<1e-8?0:nz,ny,-nx);
  }
  return part(n,geom,m,0,C);
 };
 half('finished hemisphere facing fixed sunlight',day,0);
 half('finished hemisphere away from fixed sunlight',night,Math.PI);
 // Ceramic hairline seam is an actual great-circle bevel. Three quiet
 // latitude inlays match on both halves; there are no fictitious continents.
 ring('centered equinox terminator seam',R+.0015,.0055,C,nightInk,0,Math.PI/2);
 function arcAt(n,material,latitude,positive){
   const l=latitude*Math.PI/180,r=(R+.0016)*Math.cos(l);
   const points=[],count=39;
   for(let i=0;i<count;i++){
     const a=-Math.PI/2+Math.PI*i/(count-1),x=Math.cos(a)*r,z=Math.sin(a)*r;
     points.push(new T.Vector3(positive?x:-x,0,z));
   }
   const path=new T.CatmullRomCurve3(points);
   part(n,new T.TubeGeometry(path,40,latitude===0?.0041:.0032,5,false),material,0,C+(R+.0016)*Math.sin(l),0);
 }
 for(const l of [-30,0,30]){
   arcAt('embedded day latitude '+l,dayInk,l,true);
   arcAt('embedded night latitude '+l,nightInk,l,false);
 }
 for(const s of [-1,1]){
   cyl('steel pivot with true core at the pole',0,C+s*.709,0,.035,.035,.203,dark,20);
   cyl('bronze bearing cover at yoke',0,C+s*.794,0,.071,.071,.054,brass,24);
   cyl('bearing narrow outer flange',0,C+s*.822,0,.055,.063,.022,fine,24);
 }
 const dialY=.699,dialZ=.271,shaftBack=.180,shaftFront=dialZ-.015;
 // Seat the actual axle inside the shoulder and into the wheel hub.
 // The serrated wheel sits outside the tapered housing, not inside it.
 const axle=cyl('adjustment spindle seated through the pedestal shoulder',0,dialY,(shaftBack+shaftFront)/2,.027,.027,shaftFront-shaftBack,fine,24);axle.rotation.x=Math.PI/2;
 const dial=cyl('solid serrated pedestal adjustment wheel',0,dialY,dialZ,.091,.091,.039,dark,48);dial.rotation.x=Math.PI/2;
 // A single inlaid sweep on the actual front face identifies the rotating
 // reference-time wheel even at its repeated tooth angles. Reuse exactly
 // four existing cap triangles; no extra hit surface or floating label.
 const [wheelSide,wheelFace,wheelBack]=dial.geometry.groups;
 const bandStart=wheelFace.start+22*3,bandCount=4*3,bandEnd=bandStart+bandCount;
 dial.geometry.clearGroups();
 for(const [start,count,index] of [[wheelSide.start,wheelSide.count,0],
   [wheelFace.start,bandStart-wheelFace.start,0],[bandStart,bandCount,1],
   [bandEnd,wheelFace.start+wheelFace.count-bandEnd,0],[wheelBack.start,wheelBack.count,0]])
   dial.geometry.addGroup(start,count,index);
 dial.material=[dark,fine];
 const centre=cyl('matte adjustment spindle cap',0,dialY,dialZ+.021,.023,.023,.016,brass,16);centre.rotation.x=Math.PI/2;
 const pins=new T.InstancedMesh(new T.BoxGeometry(.010,.016,.024),dark,18),matrix=new T.Matrix4(),rot=new T.Quaternion();pins.name='actual adjustment wheel ridges';root.add(pins);pins.castShadow=true;
 for(let i=0;i<18;i++){
   const a=i*Math.PI/9;rot.setFromAxisAngle(new T.Vector3(0,0,1),a);matrix.compose(new T.Vector3(Math.cos(a)*.089,dialY+Math.sin(a)*.089,dialZ+.003),rot,new T.Vector3(1,1,1));pins.setMatrixAt(i,matrix);
 }
 // When the native exhibit is live, the original wheel hub and its
 // teeth turn as one instrument. The sleeve, pedestal and yoke stay fixed.
 const rotor=new T.Group();rotor.name='original pedestal clock-wheel rotor';rotor.position.set(0,dialY,dialZ);root.add(rotor);
 for(const part of [dial,centre,pins]){part.position.sub(rotor.position);part.userData.keepInstanceTransform=true;rotor.add(part);}
 const clockWheel=Object.freeze({rotor,surfaces:Object.freeze([dial,centre,pins]),faceZ:.039/2,radius:.091});
 return {root,center:[0,C,0],sunward:[1,0,0],mode:'static idealized equinox',clockWheel};
}
global.ScienceDayNightGlobe=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
