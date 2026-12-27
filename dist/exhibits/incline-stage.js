/* Original incline demonstration geometry extracted from incline.html.
 * No renderer, camera, event listener, physics solver, or animation clock.
 * A caller supplies the existing virtual lesson solution and its scene mount. */
(function(root,build){'use strict';const api=build();if(typeof module==='object'&&module.exports)module.exports=api;else root.InclineStage=api;})(globalThis,function(){
 'use strict';
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),distance=2;
 function createApparatus({THREE:T,mount:scene,makeCanvas,addStandaloneLights}={}){
 if(!T?.Group||!scene?.isObject3D||typeof makeCanvas!=='function')return null;
 const group=(parent,name)=>{const o=new T.Group();o.name=name;parent.add(o);return o;};
 const stand=group(scene,'incline-open-frame');
 const mat=(color,metalness=0,roughness=.6)=>new T.MeshPhongMaterial({color,shininess:metalness*70+6,specular:metalness>.3?0x846239:0x252b2d});
 function wood(light,dark,seed){
   const c=makeCanvas('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d',{willReadFrequently:true});
   let s=seed;const rand=()=>((s=(1664525*s+1013904223)>>>0)/4294967296);
   ctx.fillStyle=light;ctx.fillRect(0,0,1024,256);
   for(let i=0;i<150;i++){
     const y=rand()*132,ph=rand()*6;ctx.globalAlpha=rand()*.22;ctx.lineWidth=.45+rand()*1.9;ctx.strokeStyle=rand()>.27?dark:'#ffefc4';
     ctx.beginPath();for(let x=-1;x<=512;x+=8)ctx.lineTo(x,y+Math.sin(x/69+ph)*2+Math.sin(x/173+y/73)*4+rand()*.5);ctx.stroke();
   }
   const tex=new T.CanvasTexture(c);if(T.SRGBColorSpace)tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=1;
   return new T.MeshPhongMaterial({map:tex,shininess:7,specular:0x18130d});
 }
 const walnut=wood('#ab6943','#582b13',11),honey=wood('#f3bb71','#915523',45),trim=wood('#cb843c','#6f3919',650),brass=mat(0xd8a153,.48,.31),black=mat(0x243f4a,.23,.48),steel=mat(0x92acb2,.57,.28),rubber=mat(0x172935,.15),cream=mat(0xffe3aa);
 function mesh(parent,geo,m,x,y,z){const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o}
 const box=(p,x,y,z,w,h,d,m)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
 function cyl(p,x,y,z,r,h,m,horizontal=false){
   const o=mesh(p,new T.CylinderGeometry(r,r,h,32),m,x,y,z);if(horizontal)o.rotation.x=Math.PI/2;return o
 }
 if(typeof addStandaloneLights==='function')addStandaloneLights(scene);
 function softShadow(parent,x,y,z,w,d,alpha){
   const c=makeCanvas('canvas');c.width=512;c.height=196;const ctx=c.getContext('2d');
   ctx.fillStyle='#203436';ctx.filter='blur(12px)';ctx.fillRect(44,34,424,128);
   const shadow=mesh(parent,new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:alpha,depthWrite:false}),x,y,z);
   shadow.rotation.x=-Math.PI/2;shadow.name='ambient-contact-shadow';shadow.userData.decoration=true;shadow.renderOrder=-1;return shadow;
 }
 const groundShadow=softShadow(scene,.12,.002,-.04,9.3,3.82,.21);
 const board=group(scene,'incline-board'),crate=group(board,'incline-wooden-box');
 board.position.set(-3.25,.58,0);
 // The annular rubber sole bears on the surface. A blind counterbore
 // leaves access to the retaining fastener without making it a metal foot.
 const footGeometry=new T.LatheGeometry([
   [0,-.022],[.087,-.022],[.087,-.055],[.19,-.055],[.19,.055],[0,.055]
 ].map(p=>new T.Vector2(...p)),32);
 // Lower the bearing rail to the folded underside. A taller outer
 // shoulder masks the real shoe from either side at shallow pitches.
 const foldedSeatY=.3125, oakRailBaseY=.2725, liftShoeInset=.0065;
 // The bench has two rails and true cross-members rather than an opaque
 // slab. Looking underneath therefore shows support and ramp, not a backdrop.
 for(const side of [-1,1]){
   const lower=box(stand,0,.183,side*.855,7.4,.21,.37,black);lower.name=side<0?'base-rail-back':'base-rail-front';
   const foldedRail=box(stand,0,(oakRailBaseY+foldedSeatY)/2,side*.855,7.32,foldedSeatY-oakRailBaseY,.35,walnut);
   foldedRail.name='folded-deck-seat';
   box(stand,0,.216,side*1.045,7.30,.035,.018,brass);
   for(const x of [-3.32,3.32]){
     const foot=mesh(stand,footGeometry,rubber,x,.053,side*.80);foot.name='bench-foot';
     const cup=cyl(stand,x,.08,side*.8,.196,.04,steel);cup.name='bench-foot-cup';
     const bolt=cyl(stand,x,.022,side*.80,.067,.028,brass);bolt.name='bench-underside-fastener';
   }
   box(stand,-3.25,.45,side*.84,.52,.24,.15,black);
   // A narrow fixed heel seats each bearing upright into the real timber
   // rail. Keep it outside the moving heel and both inlaid side rulers.
   // The former .0175-unit air gap made the fixed hinge stand unsupported.
   box(stand,-3.25,.325,side*.868,.40,.065,.087,black).name='incline-hinge-bearing-seat';
   cyl(stand,-3.25,.58,side*.84,.23,.15,black,true);
   cyl(stand,-3.25,.58,side*.935,.155,.06,brass,true);cyl(stand,-3.25,.58,side*.975,.075,.05,steel,true);
 }
 for(const x of [-3.27,-.15,3.30]){
   const brace=box(stand,x,.214,0,.38,.16,1.52,black);brace.name='bench-cross-member';
   for(const z of [-.47,.47])cyl(stand,x,.123,z,.051,.03,steel);
 }
 const reach=5.12,dTravel=2.03,finishTicks=[],rulerPick=new Set(),rulerLabels=[];
 // Bevel only the unmeasured heel: the old square lower corner swept
 // through the fixed hinge cross-member as the deck pitched. This cut is
 // shared by the timber and side trim; the running top and axis stay put.
 function clearHingeHeel(part){
   const geom=part.geometry,p=geom.attributes.position;
   for(let i=0;i<p.count;i++){
     const y=part.position.y+p.getY(i);
     const heelX=-.235+.250*clamp((-.0025-y)/.265,0,1);
     if(part.position.x+p.getX(i)<heelX)p.setX(i,heelX-part.position.x);
   }
   p.needsUpdate=true;geom.computeVertexNormals();geom.computeBoundingBox();geom.computeBoundingSphere();
   return part;
 }
 const surface=clearHingeHeel(box(board,3.22,-.135,0,6.91,.265,1.56,walnut));surface.name='inclined-board-solid';
 box(board,3.22,-.025,0,6.91,.046,1.57,honey);
 for(const side of [-1,1]){
   clearHingeHeel(box(board,3.22,-.216,side*.792,6.90,.048,.029,brass));
   // 10 cm per division, indexed to the release centre. Both inlaid scales
   // must share the box's 2 m span, including the 0.50 m half-time mark.
   for(let i=-25;i<=7;i++){
     const long=i%5===0;
     const tick=box(board,reach+i*dTravel/10,long?-.068:-.05,side*.789,long?.034:.019,long?.12:.048,.028,cream);
     tick.userData.rulerMark=true;
     if(i<=0&&i>=-10*distance)rulerPick.add(tick);
     if(i===-10*distance)finishTicks.push(tick);
   }
   // Small bonded ivory scale labels on the original brass lower rail.
   // The text begins beside its actual long division; it does not cover the
   // cream minor marks, extend below the timber, or copy a screen readout.
   for(const value of [0,.5,1,1.5,2]){
     const words=value===2?'2 m':String(value),x=reach-value*dTravel,
       h=.192,w=words.length===1?.175:value===2?.495:.360,
       centre=x+.045+w*.5,y=-.1715;
     const carrier=box(board,centre,y,side*.8096,w,h,.008,cream);
     carrier.name='incline-ruler-label-seat';carrier.userData.decoration=true;
     rulerPick.add(carrier);
     const c=makeCanvas('canvas');c.width=Math.ceil(840*w);c.height=162;
     const ctx=c.getContext('2d');ctx.fillStyle='#f4e9cb';ctx.fillRect(0,0,c.width,c.height);
     ctx.fillStyle='#253e3a';ctx.textAlign='center';ctx.textBaseline='alphabetic';
     const font=n=>'700 '+n+'px Arial, sans-serif';ctx.font=font(210);
     let m=ctx.measureText(words),inkH=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent,
       k=Math.min(1,160/(inkH||160),(c.width-9)/(m.width||c.width));
     ctx.font=font(210*k);m=ctx.measureText(words);
     const asc=Number.isFinite(m.actualBoundingBoxAscent)?m.actualBoundingBoxAscent:141,
       desc=Number.isFinite(m.actualBoundingBoxDescent)?m.actualBoundingBoxDescent:0;
     ctx.fillText(words,c.width*.5,(c.height+asc-desc)*.5);
     const tex=new T.CanvasTexture(c);if(T.SRGBColorSpace)tex.colorSpace=T.SRGBColorSpace;
     const face=mesh(board,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}),centre,y,side*.8141);
     if(side<0)face.rotation.y=Math.PI;
     face.name='incline-ruler-number';face.userData={decoration:true,rulerValueM:value,datumX:x,side};
     rulerPick.add(face);rulerLabels.push(face);
   }
 }
 const lift=group(scene,'incline-lift'),feet=group(scene,'incline-lift-feet');
 const sole=new T.BoxGeometry(.55,.092,.42),vertices=sole.attributes.position,upperCorners=[];
 for(let i=0;i<vertices.count;i++){
   if(vertices.getY(i)>0)upperCorners.push(i);
   else vertices.setY(i,foldedSeatY-liftShoeInset-.373);
 }
 vertices.needsUpdate=true;
 const liftOpensAt=.57;
 // Closed solid walls with a real cylindrical passage. The rod can
 // enter a sleeve, not the footprint of a solid shaded cylinder.
 function tube(outside,bore){
   return new T.LatheGeometry([[bore,-.5],[outside,-.5],[outside,.5],[bore,.5],[bore,-.5]]
     .map(p=>new T.Vector2(...p)),32);
 }
 const socketShell=tube(.14,.067),sleeveShell=tube(.094,.066),collarShell=tube(.116,.0595);
 function columnTube(geo,mat,y,z,length,name){
   const part=mesh(lift,geo,mat,0,y,z);part.scale.y=length;part.name=name;return part;
 }
 for(const s of [-1,1]){
   mesh(feet,sole,black,0,.373,s*.57).name='incline-lift-shoe';
   columnTube(socketShell,brass,.418,s*.57,.09,'incline-lift-shoe-socket');
 }
 // When the post retracts, the two shoes still bridge the timber rails
 // to the board. Their lower faces keep the original seat in the rails;
 // only their tops follow the inclined underside, not the axle centre.
 let fittedPitch=null;
 function fitShoes(r,s,c,top){
   feet.position.x=lift.position.x;
   const pitch=lift.visible?null:r;
   if(pitch===fittedPitch)return;
   fittedPitch=pitch;
   const underside=top+(.25+surface.position.y-surface.geometry.parameters.height/2)/c;
   feet.visible=lift.visible||underside+.275*s/c>foldedSeatY+1e-8;
   if(!feet.visible)return;
   for(const i of upperCorners)vertices.setY(i,lift.visible ? .046 : underside+vertices.getX(i)*s/c-.373);
   vertices.needsUpdate=true;
   sole.computeVertexNormals();sole.computeBoundingBox();sole.computeBoundingSphere();
 }
 const legs=[-1,1].map(s=>{
   const lower=columnTube(sleeveShell,black,0,s*.57,1,'incline-lift-bored-sleeve'),
     rod=cyl(lift,0,1,s*.57,.060,1,steel),lock=columnTube(collarShell,brass,0,s*.57,.048,'incline-lift-lock-ring');
   rod.name='incline-lift-inner-rod';
   return [lower,rod,lock];
 });
 // A transverse pin runs through the two rod eyes. The three bearing
 // lands between and outside them tilt with the timber, never into it.
 const head=group(lift,'incline-lift-crosshead'),saddle=group(head,'incline-lift-rocker');
 const pinR=.0255, bore=.026, height=.045, stem=.064, steps=32, pitch=2*Math.PI/steps;
 const axle=mesh(head,new T.LatheGeometry([
   [0,-.775],[.032,-.775],[.041,-.766],[.041,-.747],[pinR,-.747],
   [pinR,.747],[.041,.747],[.041,.766],[.032,.775],[0,.775]
 ].map(p=>new T.Vector2(...p)),steps),brass,0,0,0);
 axle.rotation.x=Math.PI/2;axle.name='incline-lift-upper-pin';
 const arc=(radius,phase,count)=>Array.from({length:count},(_,i)=>{
   const t=phase+i*pitch;return new T.Vector2(radius*Math.cos(t),radius*Math.sin(t));
 });
 function pierced(outline,hole,depth){
   const section=new T.Shape(outline);
   section.holes.push(new T.Path(hole));
   const geo=new T.ExtrudeGeometry(section,{depth,bevelEnabled:false});
   return geo.translate(0,0,-depth/2);
 }
 const eye=pierced([...arc(.040,0,17),new T.Vector2(-.034,-.038),
   new T.Vector2(-.042,-stem),new T.Vector2(.042,-stem),new T.Vector2(.034,-.038)],
   arc(pinR,0,steps),.076);
 const crown=[...arc(.040,Math.PI,17),...[[.060,.004],[.154,.019],[.166,.029],
   [.166,.039],[.160,height],[-.160,height],[-.166,.039],[-.166,.029],[-.154,.019],[-.060,.004]
 ].map(p=>new T.Vector2(...p))];
 const journal=arc(bore/Math.cos(pitch/2),pitch/2,steps);
 const middle=pierced(crown,journal,1.040),cheek=pierced(crown,journal,.128);
 mesh(saddle,middle,black,0,0,0).name='incline-lift-bearing-seat';
 for(const sign of [-1,1]){
   mesh(head,eye,steel,0,0,sign*.57).name='incline-lift-rod-eye';
   mesh(saddle,cheek,black,0,0,sign*.68).name='incline-lift-bearing-cheek';
 }
 function seatHead(top,r,s,c){
   // The loaded upper bore flat touches the highest pin vertex along the
   // board normal. Take up the running clearance on that normal only.
   const play=bore-pinR*Math.cos(r-Math.round(r/pitch)*pitch);
   const underside=surface.position.y-surface.geometry.parameters.height/2;
   head.position.y=top+(.25+underside-height+play)/c;
   saddle.position.set(s*play,-c*play,0);saddle.rotation.z=r;
   return head.position.y-stem;
 }
 // Before release the inclined block needs a real holding reaction.
 // The transverse arm bears on the two actual downhill battens. It
 // swings away downhill about its board-mounted, bored side bearing;
 // the parked arm remains outboard of the box over the whole 2 m run.
 const gateBase=group(board,'release-hinge');
 gateBase.position.set(reach-.675,0,.98);
 const gateOrange=mat(0xe87830,.15,.37);
 // The saddle is fastened to the top edge, not across the two real side rulers.
 box(gateBase,0,.012,-.15,.46,.032,.39,black).name='release-mount';
 for(const x of [-.158,.158])cyl(gateBase,x,.028,-.268,.029,.014,steel).name='release-mount-screw';
 const bearing=new T.LatheGeometry([[.049,.025],[.103,.025],[.103,.162],[.112,.162],
    [.112,.19],[.049,.19],[.049,.025]].map(v=>new T.Vector2(...v)),32);
 mesh(gateBase,bearing,brass,0,0,0).name='release-bearing';
 const arm=group(gateBase,'release-arm');
 cyl(arm,0,.169,0,.046,.28,steel).name='release-shaft';
 cyl(arm,0,.248,0,.125,.114,steel).name='release-hub';
 const beam=box(arm,0,.26,-.73,.082,.092,1.52,gateOrange);beam.name='release-handbar';
 const padX=.034;
 for(const z of [-.44,.44])box(arm,padX,.26,z-.98,.052,.15,.126,rubber).name='release-contact-pad';
 const cap=cyl(arm,0,.329,0,.164,.063,gateOrange);cap.name='release-thumb-cap';
 const capMark=box(arm,0,.3606,0,.18,.004,.025,cream);capMark.name='release-thumb-mark';
 const releasePick=new Set([beam,cap,capMark,...arm.children.filter(o=>o.name==='release-contact-pad')]);
 const shell=box(crate,0,.525,0,1.17,1.04,1.09,honey);shell.name='box-body';
 // The existing solid timber block has one coherent three-dimensional
 // grain, running along its local X axis. Its real perpendicular end faces
 // show cross-cut growth rings while its four long faces keep axial fibres.
 // Keep the original box, contact sole, mass datum and all draw callbacks.
 function blockFinish(g,source){
   const p=g.attributes.position,uv=g.attributes.uv,index=g.index,groups=g.groups;
   if(!p||!uv||!index||groups.length!==6)return null;
   const tile=160,pad=5,interior=tile-2*pad,cols=3,rows=2,w=tile*cols,h=tile*rows;
   const surface=makeCanvas('canvas');surface.width=w;surface.height=h;
   const ctx=surface.getContext('2d');if(!ctx)return null;
   const im=ctx.createImageData(w,h),data=im.data,corners=[],updates=[];
   for(let face=0;face<6;face++){
     const q=groups[face],ids=[...new Set(Array.from({length:q.count},(_,j)=>index.getX(q.start+j)))];
     if(ids.length!==4)return null;
     const corner=(u,v)=>ids.find(j=>Math.abs(uv.getX(j)-u)<1e-8&&Math.abs(uv.getY(j)-v)<1e-8);
     const o=corner(0,0),a=corner(1,0),b=corner(0,1);
     if(o===undefined||a===undefined||b===undefined)return null;
     const v=i=>new T.Vector3().fromBufferAttribute(p,i),
       base=v(o),du=v(a).sub(base),dv=v(b).sub(base),cx=face%cols,cy=Math.floor(face/cols);
     corners.push({base,du,dv,cx,cy});
     for(const i of ids){
       // Half-texel inset samples the corresponding exact corner of this
       // face; five duplicated border pixels protect every mip seam.
       updates.push([i,(cx*tile+pad+.5+uv.getX(i)*(interior-1))/w,
         1-(cy*tile+pad+.5+(1-uv.getY(i))*(interior-1))/h]);
     }
   }
   const point=new T.Vector3(),rgb=(x,y,z)=>{
     // A cut block is offset from the log pith; fibres follow X, while
     // the radial growth rings meet all four longitudinal surfaces.
     const yy=y+.91+.026*Math.sin(x*2.7+z*.8),
       zz=z-.77+.024*Math.sin(x*2.1+y*.7),r=Math.hypot(yy,zz),
       th=Math.atan2(zz,yy);
     const band=42*r+.54*Math.sin(r*12.3)+.16*Math.sin(13*th+x*1.5),
       winter=Math.pow((1+Math.sin(band))*.5,7),
       early=Math.sin(band*.49+.7*Math.sin(th*3)),
       fibres=Math.sin(yy*128+zz*85+1.7*Math.sin(x*2.2+th*7)),
       pores=Math.pow(Math.max(0,Math.sin(yy*167+zz*92+x*2.6)*Math.sin(yy*77-zz*151+x*1.8)),4),
       rays=Math.sin(th*53+r*6+x*.6);
     const tone=6*early-28*winter+3.5*fibres-7*pores+2.1*rays;
     return [235+tone,185+tone*.92,121+tone*.78];
   };
   for(const {base,du,dv,cx,cy} of corners)
     for(let y=0;y<tile;y++)for(let x=0;x<tile;x++){
       const u=clamp((x-pad)/(interior-1),0,1),v=1-clamp((y-pad)/(interior-1),0,1);
       point.copy(base).addScaledVector(du,u).addScaledVector(dv,v);
       const color=rgb(point.x,point.y,point.z),k=((cy*tile+y)*w+cx*tile+x)*4;
       data[k]=color[0];data[k+1]=color[1];data[k+2]=color[2];data[k+3]=255;
     }
   ctx.putImageData(im,0,0);
   const texture=new T.CanvasTexture(surface);if(T.SRGBColorSpace)texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=1;
   const material=source.clone();material.map=texture;
   for(const [i,u,v] of updates)uv.setXY(i,u,v);uv.needsUpdate=true;
   return material;
 }
 const blockMaterial=blockFinish(shell.geometry,honey);if(blockMaterial)shell.material=blockMaterial;
 for(let s of [-1,1]){
   for(const x of [-.517,.517]){box(crate,x,.53,s*.565,.132,1.04,.067,trim);for(let y of [.107,.944])cyl(crate,x,y,s*.604,.037,.029,brass,true)}
   for(const y of [.078,.965])box(crate,0,y,s*.565,.91,.13,.068,trim);
   for(const y of [.356,.692])box(crate,0,y,s*.549,.91,.012,.01,walnut);
   for(const z of [-.44,.44])box(crate,s*.593,.52,z,.044,1.026,.12,trim);
   box(crate,s*.512,1.06,0,.14,.048,1.135,trim);
 }
 box(crate,0,.02,0,1.22,.05,1.19,black);
 const boxShadow=softShadow(crate,.10,.005,-.085,1.87,2.05,.26);
 const roots=Object.freeze([stand,groundShadow,board,lift,feet]),resources=new Set();
 for(const root of roots)root.traverse(o=>{
   if(!o.isMesh)return;
   if(o.geometry)resources.add(o.geometry);
   for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){resources.add(m);if(m.map)resources.add(m.map);}
 });
 let retired=false;
 function sync(solution,travel,stage){
   if(retired||solution?.ok!==true||!Number.isFinite(solution.rad)||!Number.isFinite(travel)||travel<0||travel>distance||
     !['ready','run','paused','rest','end'].includes(stage))return false;
   const r=solution.rad,s=Math.sin(r),c=Math.cos(r);
   board.rotation.z=r;crate.position.x=reach-travel*dTravel;
   const loaded=stage==='ready';
   arm.rotation.y=loaded?0:Math.PI/2;
   const push=loaded?0:.019;cap.position.y=.329-push;capMark.position.y=.3606-push;
   lift.position.x=-3.25+6.13*c+.25*s;const top=.58+6.13*s-.25*c;
   // The full pin is thicker than the first sliver of space. Let the
   // folded shoe carry that range, instead of running a pin through it.
   lift.visible=top>=liftOpensAt;
   fitShoes(r,s,c,top);
   if(lift.visible){
     const extension=top-liftOpensAt,sleeveTop=.44+.52*extension,
       rodBase=sleeveTop-.019-.088*extension,rodTop=seatHead(top,r,s,c);
     for(const [lower,upper,cap] of legs){
       lower.scale.y=sleeveTop-.395;lower.position.y=.395+lower.scale.y/2;
       upper.scale.y=rodTop-rodBase;upper.position.y=rodBase+upper.scale.y/2;
       cap.position.y=sleeveTop-.015;
     }
   }
   scene.updateMatrixWorld(true);
   return true;
 }
 function dispose(){
   if(retired)return;retired=true;
   for(const o of roots)o.removeFromParent();
   for(const r of resources)r.dispose();resources.clear();
 }
 return Object.freeze({roots,board,crate,arm,releasePick,finishTicks,rulerPick,rulerLabels,reach,dTravel,groundShadow,boxShadow,sync,dispose});
 }
 return Object.freeze({createApparatus});
});
