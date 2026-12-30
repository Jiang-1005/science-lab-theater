(function(g){'use strict';
function build(T,parent,{w=9.4,d=6.8}={}){
 const root=new T.Group();root.name='Light Laboratory | three closed sawtooth roof bays';parent.add(root);
 const S=T.MeshStandardMaterial,M=(color,roughness,metalness=0)=>new S({color,roughness,metalness});
 const clay=M(0xd6b290,.83), cap=M(0xe8ccb0,.84), stone=M(0xc3b093,.86), shade=M(0x968470,.82),
 steel=M(0x405b55,.63,.35), copper=M(0x99774f,.55,.45), fascia=M(0x496963,.61,.35),
 roofOuter=M(0x69867e,.59,.34), roofInner=M(0x748179,.72,.23),
 glass=new S({color:0xb4d4cc,roughness:.23,metalness:.06,opacity:.45,transparent:true,side:T.FrontSide,depthWrite:false});
 const X=w/2,Z=d/2, low=4.23,high=5.48,plate=.09,depth=.27, latch=1.10,clear=2.55;
 const dimensions={width:w,depth:d,ridge:high,door:{x:0,z:Z,width:latch*2,height:clear}};
 const mesh=(geo,material,name,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,material);o.name=name;o.position.set(x,y,z);o.receiveShadow=true;o.castShadow=material!==glass;root.add(o);return o;};
 const box=(a,b,c,x,y,z,m,n)=>mesh(new T.BoxGeometry(a,b,c),m,n,x,y,z);
 const beam=(x1,y1,z1,x2,y2,z2,w0,d0,m,n)=>{const a=new T.Vector3(x1,y1,z1),b=new T.Vector3(x2,y2,z2),c=b.clone().sub(a),p=a.clone().lerp(b,.5);const o=box(w0,c.length(),d0,p.x,p.y,p.z,m,n);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),c.normalize());return o;};
 function slab(a,b,back,front, y0,y1,t){
  const geo=new T.BufferGeometry(), points=[a,y0,back,b,y1,back,b,y1,front,a,y0,front,a,y0-t,back,b,y1-t,back,b,y1-t,front,a,y0-t,front];
  const faces=[[0,3,2,0,2,1],[4,5,6,4,6,7],[0,1,5,0,5,4],[3,7,6,3,6,2],[0,4,7,0,7,3],[1,2,6,1,6,5]];
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setIndex(faces.flat());
  const sharp=geo.toNonIndexed();geo.dispose();sharp.computeVertexNormals();
  faces.forEach((_,i)=>sharp.addGroup(i*6,6,i===1?1:i===0?0:2));
  return mesh(sharp,[roofOuter,roofInner,fascia],'closed folded steel roof with underside');
 }
 function gable(a,b,z){
  const shape=new T.Shape();shape.moveTo(a,low-.15);shape.lineTo(b,low-.15);shape.lineTo(b,high-plate);shape.lineTo(a,low-plate);shape.closePath();
  mesh(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false}),clay,'solid triangular end infill',0,0,z);
 }
 // Warm masonry shell. All timber/ceramic finish sits on closed solid backing.
 // The plaza slab remains the visible floor at y=0. Keep this foundation below it.
 box(w,.11,d,0,-.064,0,stone,'buried floor foundation');
 box(w,low,depth,0,low/2,-Z+depth/2,clay,'rear ceramic wall with actual thickness');
 // The side wall cores keep their original inward faces; the existing
 // front/rear wall returns occupy both corner thicknesses. Do not overlap
 // their exposed, coplanar corner planes with another full-depth slab.
 const palette=[M(0xd4b18f,.86),M(0xd9b695,.84),M(0xd2ae8c,.86),M(0xdcba98,.84)];
 for(const s of [-1,1]){
   const reveal=.036,bed=.007,face=reveal-bed,gap=.013,a=-Z+depth,b=Z-depth,
     p0=a+.20,p1=b-.20,bottom=.26,top=low-.17,course=(top-bottom)/7;
   const stock=(th,h,len,y,z,m,n)=>box(th,h,len,s*(X-th/2),y,z,m,n);
   box(depth-reveal,low,b-a,s*(X-(depth+reveal)/2),low/2,0,clay,
     (s<0?'west':'east')+' ceramic wall with actual thickness');
   // The front footing's original 15 mm return closes the last part of
   // the bottom edge. The other bands meet the real end-wall returns.
   stock(reveal,.23,b-a-.015,.115,-.0075,stone,'side ceramic plinth seated on existing wall');
   stock(reveal,bottom-.23,b-a,(bottom+.23)/2,0,clay,'side ceramic lower course return');
   for(const z of [a+.10,b-.10])stock(reveal,low-bottom,.20,(low+bottom)/2,z,clay,'side ceramic corner pier');
   stock(reveal,low-top,p1-p0,(low+top)/2,0,cap,'side ceramic head rebate');
   // Only the real inset joints show the shallow dark backing. Positive
   // ceramic stock has its inner plane seated on that backing.
   box(bed,top-bottom,p1-p0,s*(X-reveal+bed/2),(top+bottom)/2,0,shade,'side recessed ceramic joint backing');
   for(let j=0;j<7;j++){
     const widths=j%2?[.5,1,1,1,1,1,1,.5]:[1,1,1,1,1,1,1];
     const norm=widths.reduce((x,v)=>x+v,0);let start=p0;
     for(let i=0;i<widths.length;i++){
       const unit=(p1-p0)*widths[i]/norm,inset=((i+2*j)%5===0)?.004:0;
       box(face-inset,course-gap,unit-gap,s*(X-(face+inset)/2),
         bottom+(j+.5)*course,start+unit/2,palette[(i+2*j)%4],'side solid dry-set ceramic panel');
       start+=unit;
     }
   }
 }
 // The left-front rainscreen backing stops 36 mm behind its outer
 // tiles. Fill that original wall corner inside both exterior datums.
 // A 2 mm construction return avoids coplanar clashes with the tiles,
 // masonry footing and gable while retaining the original inner face.
 box(depth-.002,low,.034,-X+(depth+.002)/2,low/2,Z-.019,clay,'closed left-front side corner return');
 for(const side of [-1,1]){
   const span=X-latch;
   if(side<0){
     // Closed rainscreen: real ceramic units over a recessed, solid return.
     // The outer ware ends on the original facade plane (nothing juts into the path).
     const reveal=.036,gap=.013,left=-X,right=-latch;

     // The exposed -X return is part of the side's ceramic corner,
     // not the dark recessed joint facing the front panel field.
     box(span,low,depth-reveal,(left+right)/2,low/2,Z-(depth+reveal)/2,
       [shade,clay,shade,shade,shade,shade],'solid recessed ceramic rainscreen backing');
     const p0=left+.22,p1=right-.25,bottom=.26,top=low-.17;
     for(const x of [left+.107,right-.122])box(.206,top-bottom,reveal,x,(top+bottom)/2,Z-reveal/2,clay,'full-depth plain ceramic pier');
     for(const y of [.253,low-.152])box(span,.058,reveal,(left+right)/2,y,Z-reveal/2,cap,'ceramic course termination solid rebate');
     const course=(top-bottom)/7;
     for(let j=0;j<7;j++){
       const y=bottom+(j+.5)*course;
       const widths=j%2?[.41,.88,.88,.88]:[.77,.77,.77,.74];
       const norm=widths.reduce((sum,x)=>sum+x,0);let start=p0;
       for(let i=0;i<widths.length;i++){
         const unit=(p1-p0)*widths[i]/norm;
         const inset=((j+i)%5===0)?.004:0;
         box(unit-gap,course-gap,reveal-inset,start+unit/2,y,Z-(reveal+inset)/2,palette[(i+2*j)%4],'full-thickness dry-set ceramic panel');
         start+=unit;
       }
     }
   }else{
     const left=1.75,right=Math.min(4.28,X-.30),base=.73,head=2.52;
     // Four independent wall returns leave an actual cut through the shell.
     box(left-latch,low,depth,(left+latch)/2,low/2,Z-depth/2,clay,'exhibit left masonry return');
     box(X-right,low,depth,(X+right)/2,low/2,Z-depth/2,clay,'exhibit right masonry return');
     box(right-left,base,depth,(left+right)/2,base/2,Z-depth/2,clay,'exhibit lower masonry return');
     box(right-left,low-head,depth,(left+right)/2,(low+head)/2,Z-depth/2,clay,'exhibit spanning masonry header');
     box(right-left+.04,.065,depth+.064,(left+right)/2,base-.022,Z-depth/2+.02,steel,'structural steel exhibition sill');
     const lip=.008,depthLip=.041,zSeat=Z-.040,cx=(left+right)/2,cy=(base+head)/2;
     for(const x of [left+lip/2,right-lip/2])box(lip,head-base,depthLip,x,cy,zSeat,steel,'8mm solid exhibition frame return');
     const sillTop=base-.022+.065/2,capBottom=head+.045-.057/2;
     for(const x of [left-.038,right+.038]){
       box(.064,capBottom-sillTop,.046,x,(capBottom+sillTop)/2,Z-.005,cap,'jamb ceramic sleeve from existing solid reveal');
       box(.036,.057,.046,x,head+.045,Z,clay,'jamb head return remains outside clear glazing');
     }
     for(const y of [base+lip/2,head-lip/2])box(right-left-2*lip,lip,depthLip,cx,y,zSeat,steel,'8mm solid exhibition frame return');
     // The 10 mm pane seats against the four existing inner frame faces.
     // FrontSide on a closed convex solid submits one glass interface from
     // either side, never two blended layers. Keep the original outer datum.
     const glassDepth=.010;
     box(right-left-2*lip,head-base-2*lip,glassDepth,cx,cy,zSeat-.006-glassDepth/2,glass,'single transparent window across real prism reveal');
   }
   box(span,.23,depth+.03,side*(X+latch)/2,.115,Z-depth/2,stone,'front lower ceramic footing');
   box(.17,2.62,.37,side*(latch+.085),1.31,Z-.045,cap,'door jamb solid section');
   box(.04,2.53,.055,side*(latch+.08),1.275,Z+.154,steel,'door jamb recessed steel glazing datum');
   box(.27,.30,.43,side*(latch+.135),.15,Z-.045,stone,'returned jamb footing');
   for(const z of [-Z+.34,Z-.34])box(.17,.42,.16,side*(X-.08),.21,z,cap,'solid corner base');
 }
 box(2*latch,low-clear,depth,0,(low+clear)/2,Z-depth/2,clay,'load path above open doorway');
 box(3.25,.22,.42,0,clear+.11,Z-.055,stone,'real spanning ceramic lintel');
 box(3.45,.14,.40,0,3.54,Z-.035,cap,'stone sign-band rain reveal');
 box(3.35,.22,.092,0,2.79,Z+.09,fascia,'door surround steel return');
 box(2.20,.025,.26,0,-.0045,Z-.03,stone,'near-flush solid sill above the plaza surface');
 // Three actual shed roofs and their three consistent +X-facing clerestories.
 // Side glazing is one translucent outward face; solid mullions carry closure.
 const bays=[];
 for(let i=0;i<3;i++){
   const a=-X+w*i/3,b=-X+w*(i+1)/3, lightX=b-.04, back=-Z+.09,front=Z-.09;
   const solid=slab(a,b,-Z-.15,Z+.15,low,high,plate);solid.userData.bay=i;
   gable(a,b,-Z);gable(a,b,Z-depth);
   beam(a,low,front,b,high,front,.073,.11,steel,'front sloping folded metal verge');
   beam(a,low,back,b,high,back,.073,.11,steel,'rear sloping folded metal verge');
   const yd=low+.14,yu=high-.21;
   box(.094,.148,d,lightX,low+.076,0,steel,'continuous clerestory sill');
   box(.094,.13,d,lightX,high-.148,0,steel,'continuous clerestory head');
   const step=(front-back)/6;
   for(let j=0;j<=6;j++){
    const z=back+j*step;box(.103,yu-yd+.19,.072,lightX,(yu+yd)/2,z,steel,'clerestory solid glazing mullion');
    if(j===6)continue;
    // The clear aperture is bounded by the real 72 mm mullions and the
    // existing sill/head edges. An 8 mm closed pane touches those edges;
    // its outward face remains exactly on the original glazing datum.
    const paneDepth=.008,paneLow=low+.076+.148/2,paneHigh=high-.148-.13/2;
    const pane=box(step-.072,paneHigh-paneLow,paneDepth,lightX+.019-paneDepth/2,(paneLow+paneHigh)/2,z+step*.5,glass,'outward +X clerestory pane');
    pane.rotation.y=Math.PI/2;pane.userData.bay=i;
   }
   for(const z of [-Z-.095,Z+.095])box(.133,.12,.112,b,high-.027,z,copper,'folded standing seam end cap');
   bays.push({left:a,right:b,sill:yd,head:yu,normal:{x:1,y:0,z:0}});
 }
 return {root,...dimensions,bays,mount:{z:Z+.135,minY:3.09,maxY:3.45,halfWidth:1.45},entry:{maxProjection:0.21}};
}
const api={build};if(typeof module==='object'&&module.exports)module.exports=api;else g.SciencePhysicsStructure=api;
})(typeof window==='undefined'?globalThis:window);
