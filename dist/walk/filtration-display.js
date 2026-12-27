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
 // Closed, radiused bench members with real end faces. The laminate's
 // darker core is on the actual worktop side wall, not a floating strip.
 // Keep the existing tabletop's support plane, height and maximum outline.
 function benchMember(w,h,d,r,b,laminate=false){
  const X=w/2,Y=h/2,Z=d/2,samples=5,pos=[],uv=[],idx=[],groups=[];
  const levels=laminate?[[-Y,b],[-Y+b,0],[Y-.010,0],[Y-b,0],[Y,b]]:
   [[-Y,b],[-Y+b,0],[Y-b,0],[Y,b]];
  function ring([y,inset]){
   const c=r-inset,x=X-inset,z=Z-inset,loop=[];
   for(let k=0;k<4;k++){
    const cx=(k===0||k===3?1:-1)*(x-c),cz=(k<2?1:-1)*(z-c);
    for(let i=0;i<samples;i++){
     const t=(k+i/(samples-1))*Math.PI/2,px=cx+c*Math.cos(t),pz=cz+c*Math.sin(t);
     loop.push(pos.length/3);pos.push(px,y,pz);uv.push((px+X)/w,(pz+Z)/d);
    }
   }
   return loop;
  }
  function cap(level,top,mat){
   const a=ring(level),center=pos.length/3,start=idx.length;
   pos.push(0,level[0],0);uv.push(.5,.5);
   for(let i=0;i<a.length;i++){const j=(i+1)%a.length;idx.push(center,a[top?j:i],a[top?i:j]);}
   groups.push([start,idx.length-start,mat]);
  }
  cap(levels[0],false,laminate?1:0);
  for(let k=0;k<levels.length-1;k++){
   const a=ring(levels[k]),u=ring(levels[k+1]),start=idx.length;
   for(let i=0;i<a.length;i++){const j=(i+1)%a.length;idx.push(a[i],u[i],a[j],a[j],u[i],u[j]);}
   groups.push([start,idx.length-start,laminate&&k<2?1:0]);
  }
  cap(levels.at(-1),true,0);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  if(laminate)for(const [start,count,material] of groups){
   const last=g.groups.at(-1);
   if(last?.materialIndex===material&&last.start+last.count===start)last.count+=count;
   else g.addGroup(start,count,material);
  }
  return g;
 }
 const edgeCore=mat('#74766b',.64,.04),tableBottom=groundTop-.074,
  footTop=.046,legHeight=tableBottom-footTop,legWidth=.091,
  apronBottom=.810,apronHeight=tableBottom-apronBottom,apronWidth=1.10-legWidth;
 const pad=benchMember(.139,footTop,.119,.010,.003),
  upright=benchMember(legWidth,legHeight,.090,.006,.002),
  apron=benchMember(apronWidth,apronHeight,.076,.006,.002),
  tabletop=benchMember(1.39,.074,.752,.010,.004,true);
 for(const x of [-.55,.55])for(const z of [-.227,.227]){
  put('bench rubber contact',pad,grip,x,footTop/2,z);
  put('bench steel upright',upright,frame,x,(footTop+tableBottom)/2,z);
 }
 // The beams meet the inner leg faces and the underside of the board;
 // no metal is drawn through the laboratory slab or the rubber pads.
 for(const z of [-.227,.227])
  put('attached bench apron',apron,frame,0,(apronBottom+tableBottom)/2,z);
 put('mineral laboratory top',tabletop,[work,edgeCore],0,groundTop-.037,0);
 // One powder-coated cast foot, with a radiused plan and a real rising
 // bevel, not overlapping trim boxes. Preserve the original deck and
 // post/bolt plane; extend only the receiver end to carry the glass heel.
 const castFoot=new T.BufferGeometry(),footP=[],footI=[],footRings=[
  [.945,-.399,.329,.268,.041],
  [.950,-.405,.335,.274,.045],
  [.968,-.405,.335,.274,.045],
  [.981,-.399,.329,.268,.043],
  [.991,-.394,.324,.263,.040]
 ],cornerSteps=8,loop=4*(cornerSteps+1);
 for(const [y,left,right,depth,radius] of footRings){
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2,cx=i===0||i===3?right-radius:left+radius,
    cz=i===0||i===1?depth-radius:-depth+radius;
   for(let j=0;j<=cornerSteps;j++){
    const q=a+j*Math.PI/(2*cornerSteps);
    footP.push(cx+radius*Math.cos(q)+.062,y-.968,cz+radius*Math.sin(q));
   }
  }
 }
 for(let k=0;k<footRings.length-1;k++)for(let i=0;i<loop;i++){
  const j=(i+1)%loop,a=k*loop+i,b=k*loop+j,c=(k+1)*loop+i,d=(k+1)*loop+j;
  footI.push(a,c,b,b,c,d);
 }
 // Duplicate each rim only for the cap's distinct planar normals.
 for(const k of [0,footRings.length-1]){
  const offset=footP.length/3,[y,left,right]=footRings[k];
  for(let j=0;j<loop;j++){const i=3*(k*loop+j);footP.push(footP[i],footP[i+1],footP[i+2]);}
  const centre=footP.length/3;footP.push((left+right)/2+.062,y-.968,0);
  for(let j=0;j<loop;j++){
   const a=offset+j,b=offset+(j+1)%loop;
   if(k===0)footI.push(centre,a,b);else footI.push(centre,b,a);
  }
 }
 castFoot.setAttribute('position',new T.Float32BufferAttribute(footP,3));castFoot.setIndex(footI);
 castFoot.computeVertexNormals();castFoot.computeBoundingBox();castFoot.computeBoundingSphere();
 const powderCoat=mat('#3e4a48',.64,.08);
 put('iron stand foot',castFoot,powderCoat,-.062,.968,0);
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
