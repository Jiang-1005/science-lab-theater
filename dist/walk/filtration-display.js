/* Passive museum display of installed filtration apparatus.
 * Glass, plain paper and still water; no flow, chemistry procedure or animated simulation. */
(function (global) {
'use strict';
function build(T,parent,{exteriorFrontWindow=false}={}){
 const root=new T.Group();root.name='chemistry passive funnel and stand display';parent.add(root);
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const mat=(color,r=.6,metalness=.16)=>new T.MeshStandardMaterial({color,roughness:r,metalness});
 const work=mat('#ada99b',.74,.04), frame=mat('#293638',.67,.35),grip=mat('#2d3532',.86,.04);
 const iron=mat('#3e4a48',.51,.38),steel=mat('#8d9992',.48,.47),brass=mat('#dfb35c',.42,.39);
 const paper=mat('#ebe1c4',.84,0), paperEdge=mat('#c7b48c',.80,0);
 const glass=new T.MeshPhysicalMaterial({color:'#d2eae5',roughness:.12,metalness:0,transparent:true,opacity:.22,side:T.FrontSide,depthWrite:false,clearcoat:.57});
 const glassEdge=new T.MeshPhysicalMaterial({color:'#a2beb8',roughness:.18,metalness:0,transparent:true,opacity:.47,side:T.FrontSide,depthWrite:false,clearcoat:.27});
 const water=new T.MeshPhysicalMaterial({color:'#a9c8ca',roughness:.26,metalness:0,transparent:true,opacity:.34,side:T.FrontSide,depthWrite:false,clearcoat:.29});
 function put(name,g,m,x=0,y=0,z=0){
  const o=new T.Mesh(g,m);o.name=name;o.position.set(x,y,z);o.castShadow=!m.transparent;o.receiveShadow=!m.transparent;
  root.add(o);return o;
 }
 const box=(n,x,y,z,w,h,d,m)=>put(n,new T.BoxGeometry(w,h,d),m,x,y,z);
 const cyl=(n,x,y,z,r,R,h,m,N=24)=>put(n,new T.CylinderGeometry(r,R,h,N),m,x,y,z);
 function rod(n,a,b,r,m,N=12){
  const v=V(...a),w=V(...b),d=w.clone().sub(v),mid=v.add(w).multiplyScalar(.5);
  const o=cyl(n,mid.x,mid.y,mid.z,r,r,d.length(),m,N);
  o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o;
 }
 function lathe(n,profile,m,x,y,z,N=52){
  return put(n,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),N),m,x,y,z);
 }
 function torus(n,x,y,z,r,t,m,N=52){
  const o=put(n,new T.TorusGeometry(r,t,8,N),m,x,y,z);o.rotation.x=-Math.PI/2;return o;
 }
 const groundTop=.945, X=.176, Z=.010, postX=-.328;
 for(const x of [-.55,.55])for(const z of [-.227,.227]){
  box('bench rubber contact',x,.023,z,.139,.046,.119,grip);
  box('bench steel upright',x,.467,z,.091,.848,.090,frame);
 }
 for(const z of [-.227,.227])box('attached bench apron',0,.856,z,1.193,.092,.076,frame);
 box('mineral laboratory top',0,.908,0,1.39,.074,.752,work);
 box('iron stand foot',-.062,.968,.0,.686,.046,.548,iron);
 for(const x of [-.352,.228])for(const z of [-.234,.234])cyl('captured foot bolt',x,.993,z,.016,.016,.009,steel,8);
 cyl('standing rod socket',postX,1.025,Z,.049,.064,.071,iron);
 rod('real steel retort stand rod',[postX,1.044,Z],[postX,1.777,Z],.021,steel,20);
 cyl('stand rod end cap',postX,1.785,Z,.023,.023,.018,iron);
 const bowlSeat=1.580,funnelY=1.166;
 // Closed ring plate with a true bore. Slightly relieved upward in contact
 // with the expanding glass bowl rather than hiding a central solid disk.
 const outerCone=(y)=>.029+(.217-.029)*(y-funnelY-.223)/(.566-.223);
 const ring=lathe('bored iron funnel saddle',[
  [outerCone(bowlSeat)-.00025,0],[.169,0],[.175,.008],[.175,.029],[.170,.037],[outerCone(bowlSeat+.037)-.00025,.037],[outerCone(bowlSeat)-.00025,0]
 ],iron,X,bowlSeat,Z,52);
 const cMid=1.598;
 // A split casting grips the post. The saw cut opens towards -X, so
 // the tightening bolt can cross both ears without crossing the post.
 const cast=mat('#677878',.48,.35),turned=mat('#bcc5bf',.33,.45);
 function casting(name,shape,depth,bevel,m,x,z){
  const length=depth-2*bevel;
  const g=new T.ExtrudeGeometry(shape,{depth:length,bevelSize:bevel,
   bevelThickness:bevel,bevelSegments:1,curveSegments:12,steps:1});
  g.translate(0,0,-length/2);
  return put(name,g,m,x,cMid,z);
 }
 const bore=.0246,cut=.0085,angle=Math.PI-Math.asin(cut/bore);
 const section=new T.Shape();
 section.moveTo(-.038,-cut).lineTo(-.038,-.027).lineTo(-.023,-.042)
  .lineTo(.032,-.042).lineTo(.046,-.028).lineTo(.046,.028)
  .lineTo(.032,.042).lineTo(-.023,.042).lineTo(-.038,.027).lineTo(-.038,cut);
 section.absarc(0,0,bore,angle,-angle,true).closePath();
 // Even at the bevel and between facets the bore clears the .021 post.
 casting('mechanical split collar around the post',section,.078,.0028,cast,postX,Z)
  .rotation.x=-Math.PI/2;

 // Taper the cast web into the existing saddle. The window is open
 // through both faces and leaves continuous top and bottom flanges.
 const web=new T.Shape(),slot=new T.Path(),end=X-.167-postX;
 web.moveTo(.041,-.028).lineTo(.071,-.028).lineTo(.099,-.022)
  .lineTo(end-.041,-.016).lineTo(end-.020,-.013).lineTo(end,-.013)
  .lineTo(end,.013).lineTo(end-.020,.013).lineTo(end-.041,.016)
  .lineTo(.099,.022).lineTo(.071,.028).lineTo(.041,.028).closePath();
 slot.absarc(.108,0,.012,Math.PI/2,-Math.PI/2,false);
 slot.absarc(.244,0,.009,-Math.PI/2,Math.PI/2,false).closePath();
 web.holes.push(slot);
 casting('bosshead connecting saddle to stand',web,.036,.0024,cast,postX,Z);

 // The outboard screw stays forward of the live feed tube. Both ears
 // are drilled, with a clearance slot between them and a seated washer.
 const lockX=postX-.065,ear=new T.Shape(),hole=new T.Path();
 ear.moveTo(.032,-.023).lineTo(0,-.020);
 ear.absarc(0,0,.020,-Math.PI/2,Math.PI/2,true).lineTo(.032,.023).closePath();
 hole.absarc(0,0,.010,0,Math.PI*2,false);ear.holes.push(hole);
 for(const side of [-1,1])casting(side<0?'threaded rear clamp ear':'front clamp ear',
  ear,.021,.0012,cast,lockX,Z+side*.0162);
 rod('bosshead locking screw',[lockX,cMid,Z-.031],[lockX,cMid,Z+.042],.0085,steel,20);
 lathe('turned clamp thrust washer',[
  [.0087,.0267],[.016,.0267],[.018,.0287],[.018,.032],[.016,.034],[.0087,.034],[.0087,.0267]
 ],turned,lockX,cMid,Z,24).rotation.x=Math.PI/2;
 lathe('shouldered brass screw hub',[
  [.0085,.034],[.014,.034],[.014,.038],[.011,.041],[.011,.050],
  [.015,.055],[.015,.071],[.012,.074],[0,.074],[0,.042],[.0085,.042],[.0085,.034]
 ],brass,lockX,cMid,Z,24).rotation.x=Math.PI/2;
 const key=new T.Shape();
 key.moveTo(-.010,0).lineTo(-.010,-.013).lineTo(-.016,-.031)
  .quadraticCurveTo(-.018,-.043,-.005,-.043).lineTo(.006,-.043)
  .quadraticCurveTo(.013,-.043,.010,-.030).lineTo(.010,0)
  .lineTo(.010,.013).lineTo(.016,.031)
  .quadraticCurveTo(.018,.043,.005,.043).lineTo(-.006,.043)
  .quadraticCurveTo(-.013,.043,-.010,.030).closePath();
 casting('solid brass locking head',key,.017,.0018,brass,lockX,Z+.061).rotation.z=.42;
 // Profile describes exterior stem -> outer bowl -> lip -> interior bowl
 // -> bore at stem end. Both optical surfaces and the open tube mouth are real.
 const funnel=lathe('clear funnel with open bore and separate inner wall',[
   [.023,0],[.024,.016],[.024,.190],[.029,.223],[.217,.566],[.219,.575],
   [.211,.578],[.206,.567],[.023,.226],[.016,.193],[.016,.006],[.017,0],[.023,0]
 ],glass,X,funnelY,Z,64);
 const fRim=torus('rounded thick upper glass lip',X,funnelY+.5755,Z,.215,.0041,glassEdge,64);
 const tip=torus('glass tube exit rim',X,funnelY+.002,Z,.020,.0031,glassEdge,36);
 // Paper is a physical tapered shell, wetted appearance deliberately omitted.
 // Its outside closes just inside the funnel. It is not a screen printed on glass.
 const folded=lathe('seated dry pleated-paper cone with physical thickness',[
  [0,.250],[.03635,.251],[.1966,.550],[.196,.5514],[.0356,.2523],[0,.2513],[0,.250]
 ],paper,X,funnelY,Z,64);
 // Seat each real fold against the actual inner wall, instead of using
 // a guessed radius which could run through the paper and into the glass.
 // The .65mm inward normal offset leaves the 2.5mm diameter seam bonded
 // into the paper by a shallow amount while its raised portion is inside.
 const profile=folded.geometry.parameters.points,lip=profile[3],heel=profile[4],
   dr=lip.x-heel.x,dy=lip.y-heel.y,normalLength=Math.hypot(dr,dy),seatInset=.00065;
 function seamCentre(y){
   return {r:heel.x+(y-heel.y)*dr/dy-seatInset*dy/normalLength,
    y:y+seatInset*dr/normalLength};
 }
 const lowSeam=seamCentre(.349),highSeam=seamCentre(.519);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,ux=Math.cos(a),uz=Math.sin(a);
  rod('pressed paper seam',[X+ux*lowSeam.r,funnelY+lowSeam.y,Z+uz*lowSeam.r],
    [X+ux*highSeam.r,funnelY+highSeam.y,Z+uz*highSeam.r],.00125,paperEdge,12);
 }
 const bY=.991,bTop=1.129;
 const cup=lathe('receiving beaker open mouth and thick glass bottom',[
  [0,0],[.121,0],[.137,.005],[.140,.017],[.144,bTop-bY-.009],[.148,bTop-bY-.002],
  [.146,bTop-bY+.001],[.137,bTop-bY+.001],[.135,bTop-bY-.006],
  [.131,.019],[.118,.011],[0,.011],[0,0]
 ],glass,X,bY,Z,64);
 const cupRim=torus('rounded beaker mouth open center',X,bTop,Z,.142,.0041,glassEdge,64);
 const waterSurface=lathe('calm water only with still meniscus',[
  [0,.012],[.128,.012],[.131,.019],[.132,.058],[.130,.060],[.122,.058],[0,.058]
 ],water,X,bY,Z,64);
 for(const o of [funnel,fRim,tip,cup,cupRim,waterSurface])o.renderOrder=exteriorFrontWindow?-2:0;
 return {root};
}
global.ScienceFiltrationDisplay=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
