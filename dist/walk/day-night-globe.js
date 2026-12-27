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
 // A restrained turned support keeps the original cast pedestal's seats
 // and its exact 48-sided frustum envelope. The smaller waist is real
 // solid geometry; the upper/lower collars are the existing bronze finish.
 const pedestalR=t=>.333-(.333-.217)*t,pedestalY=t=>(t-.5)*.447;
 function turnedSection(levels){
  const pos=[],uv=[],idx=[],N=48,side=[];
  function ring(t,inset){
   const y=pedestalY(t),r=pedestalR(t)-inset,a=[];
   for(let i=0;i<N;i++){
    const angle=i*Math.PI*2/N,x=r*Math.sin(angle),z=r*Math.cos(angle);
    a.push(pos.length/3);pos.push(x,y,z);uv.push(i/N,t);
   }
   return a;
  }
  for(const level of levels)side.push(ring(...level));
  for(let k=0;k<side.length-1;k++){
   const a=side[k],b=side[k+1];
   for(let i=0;i<N;i++){const n=(i+1)%N;idx.push(a[i],a[n],b[i],a[n],b[n],b[i]);}
  }
  // Planar end faces use distinct ring vertices for true seat normals.
  for(const [edge,top] of [[0,false],[levels.length-1,true]]){
   const a=ring(...levels[edge]),center=pos.length/3;
   pos.push(0,pedestalY(levels[edge][0]),0);uv.push(.5,.5);
   for(let i=0;i<N;i++){const n=(i+1)%N;idx.push(center,a[top?i:n],a[top?n:i]);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
 }
 part('pedestal turned lower mounting collar',turnedSection([
  [0,0],[.018,0],[.034,.0025],[.055,.007],[.078,.008],[.10,.012],[.12,.018]
 ]),brass,0,.442);
 part('tapered museum pedestal',turnedSection([
  [.12,.018],[.16,.030],[.23,.045],[.32,.050],[.45,.055],[.58,.050],[.70,.040],[.80,.022],[.88,.010]
 ]),dark,0,.442);
 part('pedestal turned upper coupling collar',turnedSection([
  [.88,.010],[.92,.004],[.95,0],[.975,0],[1,0]
 ]),brass,0,.442);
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
 const faceRadius=.138,halfWidth=.039/2,N=48;
 // An actual low-torque control handwheel: a bevelled metal rim and
 // shallow annular inset, with the original indexed sector still on
 // the rotating front. The shaft centre and front datum are unchanged.
 function realHandwheel(){
   const pos=[],uv=[],idx=[],groups=[];
   function addRing(y,r){
     const q=[];for(let i=0;i<N;i++){const a=i*Math.PI*2/N,x=r*Math.sin(a),z=r*Math.cos(a);
       q.push(pos.length/3);pos.push(x,y,z);uv.push(.5+x/(2*(faceRadius+.004)),.5+z/(2*(faceRadius+.004)));}
     return q;
   }
   function tri(a,b,c,m){const last=groups[groups.length-1];
     if(last&&last.materialIndex===m)last.count+=3;else groups.push({start:idx.length,count:3,materialIndex:m});
     idx.push(a,b,c);
   }
   // Constant angular indexing, identical local axis and face datum.
   const back=-halfWidth,front=halfWidth,side=[[back,faceRadius],[back+.004,faceRadius+.004],[front-.004,faceRadius+.004],[front,faceRadius]];
   for(let k=0;k<side.length-1;k++){
     const a=addRing(...side[k]),b=addRing(...side[k+1]);
     for(let i=0;i<N;i++){const n=(i+1)%N;tri(a[i],a[n],b[i],0);tri(a[n],b[n],b[i],0);}
   }
   const rear=addRing(back,faceRadius),rearCenter=pos.length/3;pos.push(0,back,0);uv.push(.5,.5);
   for(let i=0;i<N;i++)tri(rearCenter,rear[(i+1)%N],rear[i],0);
   // A genuine shallow recessed metal band divides the working face
   // from the grasp rim. No additional click surface or text/scale.
   const levels=[[front,.61*faceRadius],[front-.0012,.66*faceRadius],[front-.0012,.80*faceRadius],[front,.85*faceRadius],[front,faceRadius]];
   const centre=pos.length/3;pos.push(0,front,0);uv.push(.5,.5);
   const r0=addRing(...levels[0]);
   const inlay=(i,m)=>i>=22&&i<26?1:m;
   for(let i=0;i<N;i++)tri(centre,r0[i],r0[(i+1)%N],inlay(i,0));
   for(let k=0;k<levels.length-1;k++){
     const a=addRing(...levels[k]),b=addRing(...levels[k+1]),m=k===1?2:0;
     for(let i=0;i<N;i++){const n=(i+1)%N,j=inlay(i,m);tri(a[i],b[i],b[n],j);tri(a[i],b[n],a[n],j);}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
   for(const q of groups)g.addGroup(q.start,q.count,q.materialIndex);
   g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
 }
 const dial=part('solid serrated pedestal adjustment wheel',realHandwheel(),[dark,fine,brass],0,dialY,dialZ);dial.rotation.x=Math.PI/2;
 const centre=cyl('matte adjustment spindle cap',0,dialY,dialZ+.021,.023,.023,.016,brass,16);centre.rotation.x=Math.PI/2;
 // The grip teeth are true chamfered, bevelled solid lugs, seated into
 // the outer rim and rotated with the original wheel, not label decals.
 const grip=new T.Shape(),gx=.005,gy=.008,gr=.0025;
 grip.moveTo(-gx+gr,-gy);grip.lineTo(gx-gr,-gy);grip.lineTo(gx,-gy+gr);
 grip.lineTo(gx,gy-gr);grip.lineTo(gx-gr,gy);grip.lineTo(-gx+gr,gy);grip.lineTo(-gx,gy-gr);grip.lineTo(-gx,-gy+gr);grip.lineTo(-gx+gr,-gy);grip.closePath();
 const teeth=new T.ExtrudeGeometry(grip,{depth:.022,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:1,curveSegments:1});teeth.translate(0,0,-.011);
 const pins=new T.InstancedMesh(teeth,dark,18),matrix=new T.Matrix4(),rot=new T.Quaternion();pins.name='actual adjustment wheel ridges';root.add(pins);pins.castShadow=true;
 for(let i=0;i<18;i++){
   const a=i*Math.PI/9;rot.setFromAxisAngle(new T.Vector3(0,0,1),a);matrix.compose(new T.Vector3(Math.cos(a)*(faceRadius+.002),dialY+Math.sin(a)*(faceRadius+.002),dialZ+.003),rot,new T.Vector3(1,1,1));pins.setMatrixAt(i,matrix);
 }
 // When the native exhibit is live, the original wheel hub and its
 // teeth turn as one instrument. The sleeve, pedestal and yoke stay fixed.
 const rotor=new T.Group();rotor.name='original pedestal clock-wheel rotor';rotor.position.set(0,dialY,dialZ);root.add(rotor);
 for(const part of [dial,centre,pins]){part.position.sub(rotor.position);part.userData.keepInstanceTransform=true;rotor.add(part);}
 const clockWheel=Object.freeze({rotor,surfaces:Object.freeze([dial,centre,pins]),faceZ:halfWidth,radius:faceRadius,
   innerGripRadius:.091*.32,innerMeasureRadius:.091*.27});
 return {root,center:[0,C,0],sunward:[1,0,0],mode:'static idealized equinox',clockWheel};
}
global.ScienceDayNightGlobe=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
