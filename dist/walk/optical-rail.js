/* Passive optical alignment display for the far side of the LIGHT LAB.
 * No beam, light source, projected image, animation, text, or external asset. */
(function(global){
'use strict';
function build(T,parent,{tableOnly=false}={}){
 const root=new T.Group();root.name='passive optical rail demonstration';parent.add(root);
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),P=Math.PI;
 const material=(color,roughness=.5,metalness=.18)=>new T.MeshStandardMaterial({color,roughness,metalness});
 const slate=material('#313f46',.63), ink=material('#26343a',.61,.24), alloy=material('#97a2a1',.38,.52);
 const brass=material('#a88d5b',.53,.34), oak=material('#966d50',.68,.02), porcelain=material('#ece8da',.95,0);
 const grip=material('#415652',.83,.03);
 const glass=new T.MeshPhysicalMaterial({color:'#d6f1ec',opacity:.25,transparent:true,depthWrite:false,side:T.FrontSide,roughness:.18,clearcoat:.58});
 function mesh(name,geo,m,x=0,y=0,z=0){
   const o=new T.Mesh(geo,m);o.name=name;o.position.set(x,y,z);o.castShadow=!m.transparent;o.receiveShadow=!m.transparent;root.add(o);return o;
 }
 const box=(n,x,y,z,w,h,d,m)=>mesh(n,new T.BoxGeometry(w,h,d),m,x,y,z);
 const cyl=(n,x,y,z,r,R,h,m,N=20)=>mesh(n,new T.CylinderGeometry(r,R,h,N),m,x,y,z);
 function cylinderX(n,x,y,z,r,depth,m,N=28){
   const o=cyl(n,x,y,z,r,r,depth,m,N);o.rotation.z=P/2;return o;
 }
 function rod(n,a,b,r,m){
   const v=V(...a),w=V(...b),d=w.clone().sub(v),p=v.clone().lerp(w,.5);
   const o=cyl(n,p.x,p.y,p.z,r,r,d.length(),m,10);
   o.quaternion.setFromUnitVectors(V(0,1),d.normalize());return o;
 }
 const standTop=.953, collarY=1.487;
 const xs={aperture:-.515,lens:.012,screen:.525};
 for(const q of [-1,1]){
   for(const z of [-.238,.238]){
     box('rubber seat on floor',q*.622,.024,z,.15,.048,.124,grip);
     box('floor-seated cabinet leg',q*.622,.467,z,.107,.848,.093,ink);
   }
   box('real lower cabinet side brace',q*.622,.278,0,.077,.088,.52,ink);
 }
 for(const z of [-.245,.245])box('recessed bench apron',0,.844,z,1.339,.100,.080,slate);
 box('walnut demonstration worktop',0,.918,0,1.45,.070,.68,oak);
 if(tableOnly)return {root,standTop};
 for(const x of [-.58,.58])for(const z of [-.109,.109])cyl('bolted rail pad',x,.966,z,.050,.055,.026,slate);
 for(const z of [-.109,.109])rod('satin optical rail',[-.661,.997,z],[.661,.997,z],.028,alloy);
 const carrier=(x,socket)=>{
   box('sliding rail carriage',x,1.025,0,.173,.054,.287,ink);
   cyl('height column clamp socket',x,1.102,0,.046,.056,.109,brass);
   cyl('height adjustment column',x,(1.136+socket)/2,0,.025,.025,socket-1.136,alloy);
   const adjust=cyl('adjustment thumbscrew along z',x,1.104,.072,.034,.034,.061,grip,16);adjust.rotation.x=P/2;
 };
 carrier(xs.aperture,1.397);carrier(xs.lens,1.289);carrier(xs.screen,1.331);
 // Reference aperture is bright metal, with an actual open hole. It is unlit.
 box('aperture split holder',xs.aperture,1.397,0,.085,.054,.141,slate);
 const aperture=new T.Shape();
 aperture.absarc(0,0,.107,0,P*2,false);
 const hole=new T.Path();hole.absarc(0,0,.045,0,P*2,true);aperture.holes.push(hole);
 const irisGeo=new T.ExtrudeGeometry(aperture,{depth:.033,bevelEnabled:false,curveSegments:24});
 irisGeo.translate(0,0,-.0165);irisGeo.rotateY(P/2);
 mesh('unlit open optical aperture',irisGeo,brass,xs.aperture,collarY,0);
 // Split lens ring and its upright support. Profile keeps both convex faces.
 box('lens-ring carrier bridge',xs.lens,1.280,0,.102,.052,.12,ink);
 const ring=new T.Shape();ring.absarc(0,0,.185,0,P*2,false);
 const opening=new T.Path();opening.absarc(0,0,.1545,0,P*2,true);ring.holes.push(opening);
 const holder=new T.ExtrudeGeometry(ring,{depth:.048,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:1,curveSegments:28});
 holder.translate(0,0,-.024);holder.rotateY(P/2);
 mesh('real annular lens holder',holder,ink,xs.lens,collarY,0);
 const lensProfile=[[0,-.043],[.048,-.041],[.090,-.034],[.128,-.023],[.157,-.009],[.157,.009],[.128,.023],[.090,.034],[.048,.041],[0,.043]];
 const lensGeo=new T.LatheGeometry(lensProfile.map(([r,y])=>new T.Vector2(r,y)),48);
 lensGeo.rotateZ(P/2);
 mesh('closed biconvex glass double-surface',lensGeo,glass,xs.lens,collarY,0).renderOrder=2;
 for(const z of [-.097,.097]){
   cylinderX('small fastener on lens mount',xs.lens-.029,collarY+.139,z,.012,.012,brass,6);
 }
 // Matte screen faces the aperture, but it is a blank receiving surface.
 box('screen post-to-frame mount',xs.screen,1.319,0,.080,.051,.19,slate);
 box('off-white matte receiving leaf',xs.screen-.020,collarY,0,.018,.392,.367,porcelain);
 for(const z of [-.192,.192])box('side edge of receiving frame',xs.screen,collarY,z,.051,.422,.022,ink);
 for(const y of [collarY-.195,collarY+.195])box('top/bottom edge of receiving frame',xs.screen,y,0,.051,.025,.399,ink);
 box('back of blank optical screen',xs.screen+.013,collarY,0,.017,.393,.381,slate);
 for(const z of [-.11,.11])cylinderX('screen mount screws',xs.screen+.026,1.364,z,.009,.012,alloy,6);
 return {root};
}
global.SciencePassiveOpticalRail=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
