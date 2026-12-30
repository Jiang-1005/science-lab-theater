/* Shared-scene visual adapter for the original ideal dispersion solver.
 * No independent optics calculations, laser controls, render canvas, shaders or synthetic measurements. */
(function(global){
'use strict';
function build(T,parent,{core=global.DispersionCore}={}){
 if(!core?.solve||!core.detectorSolids||!core.physicalSegments)throw new TypeError('Original DispersionCore required');
 const fixture=new T.Group();fixture.name='native live prism apparatus';
 parent.add(fixture);
 const S=.086,X=-.143,Y=1.55,table=.875,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),up=V(0,1);
 const at=(p,z=0)=>V(X+S*p[0],Y+S*p[1],S*z);
 const src0=core.solve();
 if(!src0.ok)throw new TypeError('No default original solution');
 const std=(c,r=.52,m=.17)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
 const dark=std('#333e42',.57,.26),steel=std('#8d9894',.41,.48),ceramic=std('#e0dbcb',.66,.04);
 const oak=std('#ac8d6c',.70,.02),grip=std('#46504e',.84,.02),brass=std('#9a835c',.45,.40);
 const screenmat=std('#f4f1e4',.85,0);
 const glass=new T.MeshPhysicalMaterial({color:'#cde4e4',roughness:.11,transparent:true,opacity:.25,depthWrite:false,clearcoat:.61});
 const edge=new T.MeshPhysicalMaterial({color:'#9dbebb',roughness:.17,transparent:true,opacity:.48,depthWrite:false,clearcoat:.46});
 const mesh=(n,g,m,pos=V(),parent=fixture)=>{
    const o=new T.Mesh(g,m);o.name=n;o.position.copy(pos);parent.add(o);
    const alpha=Array.isArray(m)?m.some(a=>a.transparent):m.transparent;
    o.castShadow=o.receiveShadow=!alpha;o.userData.keepInstanceTransform=true;return o;
 };
 const box=(n,x,y,z,w,h,d,m,p)=>mesh(n,new T.BoxGeometry(w,h,d),m,V(x,y,z),p);
 const postGeo=new T.CylinderGeometry(1,1,1,15);
 const bars=[];
 function hardwareRod(name,r,m){
   const o=mesh(name,postGeo,m);o.userData.hardware=true;bars.push({o,r});return o;
 }
 function span(o,A,B,r){
   const d=B.clone().sub(A),l=Math.max(d.length(),1e-7);
   o.position.copy(A).lerp(B,.5);o.quaternion.setFromUnitVectors(up,d.normalize());o.scale.set(r,l,r);
 }
 for(const x of [-.55,.55])for(const z of [-.302,.302]){
   box('original-envelope grounded stage foot',x,.025,z,.153,.05,.126,grip);
   box('original-envelope real steel table leg',x,.42,z,.098,.75,.093,dark);
 }
 for(const z of [-.31,.31])box('physical base apron',0,.41,z,1.17,.095,.070,dark);
 box('optical bench lower timber apron',0,.787,0,1.52,.045,.965,oak);
 box('continuous stone worktop',0,.84225,0,1.56,.0655,1.01,ceramic);
 const gv=src0.geometry.vertices,depth=.14;
 const sh=new T.Shape();sh.moveTo(gv[0][0]*S,gv[0][1]*S);sh.lineTo(gv[1][0]*S,gv[1][1]*S);sh.lineTo(gv[2][0]*S,gv[2][1]*S);sh.closePath();
 // Optical faces cannot be chamfered or moved; the core's entries must
 // touch these exact planes, not a beautified approximation.
 const g=new T.ExtrudeGeometry(sh,{depth,bevelEnabled:false});g.translate(0,0,-depth/2);
 const prism=mesh('exact-plane transparent equilateral prism',g,[glass,glass],V(X,Y,0));
 prism.renderOrder=2;
 const eg=new T.EdgesGeometry(g), wire=new T.LineSegments(eg,new T.LineBasicMaterial({color:'#94aeb1',transparent:true,opacity:.48,depthWrite:false}));
 wire.name='true physical prism edge lines without artificial optical inset';prism.add(wire);wire.renderOrder=3;
 const base=at(gv[1]).y;
 for(const z of [-.050,.050]){
   box('two compliant shingle seats actually carry the prism',X,base-.009,z,.333,.018,.035,grip);
   box('cross member directly under seat',X,base-.035,z,.353,.034,.050,dark);
   for(const x of [X-.130,X+.130])box('rigid bolted bench stand under prism',x,(table+base-.050)*.5,z,.035,base-.050-table,.043,steel);
 }
 const source=new T.Group();source.name='virtual model light housing';fixture.add(source);
 // Retain the original external case and ceramic wrap exactly, but leave
 // a real stepped cavity behind the original metal exit ring. The ring
 // seats axially on the dark body's shoulder at x=-.014; the 0.2 mm radial
 // clearance keeps the adjacent cylindrical walls from occupying each other.
 const cavityN=32;
 function mouthSolid(parts,center){
   const data=[],normals=[],vector=(p,q)=>q.clone().sub(p);
   const tri=(a,b,c,out,smooth=null)=>{
     let n=vector(a,b).cross(vector(a,c));
     if(n.dot(out)<0){[b,c]=[c,b];n.negate();}
     if(n.lengthSq()<1e-20)return;n.normalize();
     for(const p of [a,b,c]){
       data.push(p.x,p.y,p.z);const q=smooth?smooth(p):n;
       normals.push(q.x,q.y,q.z);
     }
   };
   const quad=(a,b,c,d,n,s=null)=>{tri(a,b,c,n,s);tri(a,c,d,n,s);};
   const rect=(x,y,z)=>[V(x,-y,-z),V(x,y,-z),V(x,y,z),V(x,-y,z)];
   const circle=(x,r)=>Array.from({length:cavityN},(_,i)=>V(x,r*Math.cos(i*2*Math.PI/cavityN),r*Math.sin(i*2*Math.PI/cavityN)));
   const annulus=(x,y,z,r,sign)=>{
     const rim=rect(x,y,z),bore=circle(x,r),all=[...rim,...bore],flat=a=>a.map(v=>new T.Vector2(v.y,v.z));
     for(const [a,b,c] of T.ShapeUtils.triangulateShape(flat(rim),[flat(bore)]))tri(all[a],all[b],all[c],V(sign,0,0));
   };
   const hole=(a,b,r)=>{
     const p=circle(a,r),q=circle(b,r),smooth=v=>V(0,-v.y/r,-v.z/r);
     for(let i=0;i<cavityN;i++){
       const j=(i+1)%cavityN,n=smooth(p[i].clone().lerp(p[j],.5));
       quad(p[i],p[j],q[j],q[i],n,smooth);
     }
   };
   const shoulder=(x,inner,outer)=>{
     const p=circle(x,inner),q=circle(x,outer);
     for(let i=0;i<cavityN;i++){const j=(i+1)%cavityN;quad(p[i],q[i],q[j],p[j],V(1,0,0));}
   };
   const disk=(x,r)=>{
     const p=circle(x,r);for(let i=0;i<cavityN;i++)tri(V(x,0,0),p[i],p[(i+1)%cavityN],V(1,0,0));
   };
   const faceX=(x,y0,y1,z0,z1,s)=>quad(V(x,y0,z0),V(x,y1,z0),V(x,y1,z1),V(x,y0,z1),V(s,0,0));
   const faceY=(y,x0,x1,z0,z1,s)=>quad(V(x0,y,z0),V(x1,y,z0),V(x1,y,z1),V(x0,y,z1),V(0,s,0));
   const faceZ=(z,x0,x1,y0,y1,s)=>quad(V(x0,y0,z),V(x1,y0,z),V(x1,y1,z),V(x0,y1,z),V(0,0,s));
   parts({annulus,hole,shoulder,disk,faceX,faceY,faceZ});
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(data,3));
   geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
   geometry.translate(-center,0,0);return geometry;
 }
 const mouthBore=.0232,innerBore=.0132,seat=-.014,baseOfMouth=-.0255;
 const bodyGeo=mouthSolid(({annulus,hole,shoulder,disk,faceX,faceY,faceZ})=>{
   const back=-.1465,front=-.0015,y=.036,z=.0345;
   faceX(back,-y,y,-z,z,-1);annulus(front,y,z,mouthBore,1);
   for(const s of [-1,1]){faceY(y*s,back,front,-z,z,s);faceZ(z*s,back,front,-y,y,s);}
   hole(seat,front,mouthBore);shoulder(seat,innerBore,mouthBore);
   hole(baseOfMouth,seat,innerBore);disk(baseOfMouth,innerBore);
 },-.074);
 const trimGeo=mouthSolid(({annulus,hole,faceX,faceY,faceZ})=>{
   const back=-.0255,join=-.0015,front=-.0005,y=.0355,z=.036,innerZ=.0345;
   // The thin perforated face and the two side wraps form one trim.
   // Behind its face the existing case is between, not inside, the trim.
   annulus(front,y,innerZ,mouthBore,1);annulus(join,y,innerZ,mouthBore,-1);
   hole(join,front,mouthBore);
   for(const s of [-1,1]){
     faceY(y*s,join,front,-innerZ,innerZ,s);
     const z0=Math.min(s*innerZ,s*z),z1=Math.max(s*innerZ,s*z);
     faceX(front,-y,y,z0,z1,1);faceX(back,-y,y,z0,z1,-1);
     faceZ(s*innerZ,back,join,-y,y,-s);
     for(const [a,b] of [[back,join],[join,front]]){
       faceZ(s*z,a,b,-y,y,s);
       for(const t of [-1,1])faceY(y*t,a,b,z0,z1,t);
     }
   }
 },-.013);
 const sourceBody=mesh('dark model light emitter body',bodyGeo,dark,V(-.074,0,0),source);
 mesh('ceramic trim of original departure side',trimGeo,ceramic,V(-.013,0,0),source);
 const faceProfile=[[.010,0],[.023,0],[.023,.014],[.013,.014],[.010,0]],face=new T.LatheGeometry(faceProfile.map(v=>new T.Vector2(...v)),32);
 face.rotateZ(Math.PI/2);
 const aperture=mesh('true open front face of model source',face,steel,V(),source);
 const lightStand=hardwareRod('source stand repositioned under the physical case',.015,steel);
 const lightFoot=box('source rubber footing',0,table+.013,0,.091,.026,.074,grip);
 const detector=new T.Group();detector.name='finite moving detector plane';fixture.add(detector);
 const plane=new T.PlaneGeometry(1,1);plane.rotateY(-Math.PI/2);
 plane.computeBoundingBox();
 // The original standalone detector has a 0–92.5 mm physical ruler.
 // Print the same scale on this receiving face, not on a second display
 // plane. All light spots still land on the exact original geometry.
 const receiveMat=screenmat.clone();
 const rulerCanvas=global.document?.createElement?.('canvas');
 if(rulerCanvas){
   rulerCanvas.width=384;rulerCanvas.height=928;
   const c=rulerCanvas.getContext('2d'),w=rulerCanvas.width,h=rulerCanvas.height,
     widthMM=src0.geometry.screen.widthMM,step=2.5;
   if(c&&Number.isFinite(widthMM)&&widthMM>0){
     c.fillStyle='#f4f1e4';c.fillRect(0,0,w,h);
     c.strokeStyle='#486c60';c.fillStyle='#36584f';c.textAlign='center';c.textBaseline='middle';
     for(let j=0;j<=Math.round(widthMM/step);j++){
       const value=j*step,y=Math.min(h-.5,Math.max(.5,h*(1-value/widthMM))),
         major=j%6===0,run=major?35:j%2===0?24:14;
       c.lineWidth=major?3.4:j%2===0?2.4:1.7;
       for(const side of [-1,1]){
         const x=side<0?24:w-24;
         c.beginPath();c.moveTo(x,y);c.lineTo(x-side*run,y);c.stroke();
       }
       if(major){
         c.font='700 42px Arial, sans-serif';
         c.fillText(String(value),100,Math.min(h-22,Math.max(22,y)),64);
       }
     }
     c.font='700 40px Arial, sans-serif';c.fillText('mm',w-96,24,70);
     const map=new T.CanvasTexture(rulerCanvas);
     map.colorSpace=T.SRGBColorSpace;map.minFilter=T.LinearMipmapLinearFilter;
     map.generateMipmaps=true;map.anisotropy=4;
     receiveMat.color.set('#ffffff');receiveMat.map=map;receiveMat.needsUpdate=true;
   }
 }
 const screen=mesh('exact finite original receiving face',plane,receiveMat,V(),detector);
 const shell=new T.BoxGeometry(1,1,1);shell.setIndex(Array.from(shell.index.array).slice(12));shell.clearGroups();
 const screenEdge=mesh('physical white receiver edge to original backing',shell,screenmat,V(),detector);
 const mainScreenSolids=[];
 for(const name of ['physical-screen-backing','back-of-screen-inset','screen-analysis-handle']){
   mainScreenSolids.push(mesh(name,new T.BoxGeometry(1,1,1),name==='physical-screen-backing'?dark:name==='back-of-screen-inset'?ceramic:brass,V(),detector));
 }
 // The carriage's real upper seat still bears on the rail. Two shallow
 // side cheeks guide it along the rail; their opening clears the rail
 // width without occupying its metal or claiming an uplift/axial lock.
 const railStart=.113,railEnd=.621,railHeight=.024,shoeHeight=.024,railTop=table+railHeight;
 const footProfile=new T.Shape();
 footProfile.moveTo(-.0275,.012);footProfile.lineTo(.0275,.012);
 footProfile.lineTo(.0275,-.030);footProfile.lineTo(.020,-.030);
 footProfile.lineTo(.020,-.012);footProfile.lineTo(-.020,-.012);
 footProfile.lineTo(-.020,-.030);footProfile.lineTo(-.0275,-.030);
 footProfile.closePath();
 const footGeo=new T.ExtrudeGeometry(footProfile,{depth:.068,bevelEnabled:false,curveSegments:1});
 footGeo.translate(0,0,-.034);footGeo.rotateY(Math.PI/2);
 const feet=[-.072,.072].map(z=>{
    const limb=hardwareRod('moving screen side carriage vertical bracket',.013,steel);
    return {z,limb,shoe:mesh('solid moving screen carriage rubber skid',footGeo,grip,V(0,railTop+shoeHeight*.5,z))};
 });
 for(const z of [-.072,.072])
   box('fixed screen translation base rail',(railStart+railEnd)*.5,table+railHeight*.5,z,railEnd-railStart,railHeight,.039,dark);
 const COLORS=['#7959ec','#575bfa','#318cff','#20b8cc','#43b87d','#a0c94a','#e9cf50','#ed9e36','#e17744','#dd554c','#d64449'].map(v=>new T.Color(v));
 const wave=(w)=>{const t=Math.min(10,Math.max(0,(w-400)/30)),i=Math.floor(t);return COLORS[i].clone().lerp(COLORS[Math.min(10,i+1)],t-i);};
 const beamMat=new T.MeshBasicMaterial({color:'#ffffff',vertexColors:true,transparent:true,opacity:.85,depthWrite:false});
 const hitMat=new T.MeshBasicMaterial({color:'#ffffff',vertexColors:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-5});
 const beamSides=8;
 const shafts=new T.Mesh(new T.BufferGeometry(),beamMat);
 // Keep unreceived air paths separate from the existing measured/hit
 // paths. They share the scene and material boundary, never the detector evidence.
 const missShafts=new T.Mesh(new T.BufferGeometry(),beamMat);
 const cylinder=new T.CylinderGeometry(1,1,1,beamSides,1,true),tube=cylinder.attributes.position,tubeIndex=cylinder.index;
 const beamRing=Array.from({length:tube.count},()=>V());
 function beamStore(mesh,limit){
   const geo=mesh.geometry,starts=new Uint16Array(limit+1);
   mesh.userData.opticalIndexStarts=starts;
   geo.setDrawRange(0,0);geo.boundingBox=new T.Box3();geo.boundingSphere=new T.Sphere();
   return {mesh,geo,starts,limit,xyz:null,rgb:null,index:null,vertices:0,indices:0};
 }
 const measured=beamStore(shafts,185),free=beamStore(missShafts,core.wavelengths?.length??61);
 function prepareBeams(store){
   if(store.xyz)return;
   // Clipping a convex quad by three planes gives at most seven vertices.
   const cap=store.limit*beamSides,attr=(arr,item)=>new T.BufferAttribute(arr,item).setUsage(T.DynamicDrawUsage);
   store.xyz=attr(new Float32Array(cap*7*3),3);store.rgb=attr(new Float32Array(cap*7*3),3);
   store.index=attr(new Uint16Array(cap*5*3),1);
   store.geo.setAttribute('position',store.xyz);store.geo.setAttribute('color',store.rgb);store.geo.setIndex(store.index);
 }
 const spotSides=12,spotLimit=61;
 const circle=new T.CircleGeometry(1,spotSides).attributes.position;
 // A clipped convex disk has at most four additional edges. Keep every
 // mark in one draw; the shader still receives the same solid linear color.
 const hitGeo=new T.BufferGeometry(),capacity=spotLimit*(spotSides+4)*3;
 const hitPosition=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
 const hitColor=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
 hitGeo.setAttribute('position',hitPosition);hitGeo.setAttribute('color',hitColor);
 hitGeo.setDrawRange(0,0);hitGeo.boundingSphere=new T.Sphere();
 // The campus may already have cached the empty buffer's Box3 before a
 // lesson paints any spots. Keep the bound to the actual used vertices.
 hitGeo.boundingBox=new T.Box3();
 const hits=new T.Mesh(hitGeo,hitMat);
 for(const [o,n] of [[shafts,'sampled physical optical paths in the shared scene'],[missShafts,'actual emergent paths that miss the finite detector'],[hits,'actual finite-screen detector hit spots']]){
    o.name=n;o.count=0;o.frustumCulled=false;o.userData.keepInstanceTransform=true;o.castShadow=false;
 }
 fixture.add(shafts,missShafts);detector.add(hits);
 shafts.renderOrder=missShafts.renderOrder=5;hits.renderOrder=6;
 const pickables=[sourceBody,aperture,prism,screen,screenEdge,...mainScreenSolids];
 for(const o of pickables)o.userData.livePrismPickable=true;
 const anchor=new T.Object3D();anchor.name='physical prism station approach anchor';anchor.position.set(X,1.19,.38);fixture.add(anchor);
 let state=null,paintedRays=null,paths=[],freePaths=[],markPoints=[],grabEpoch=0;
 // Actual, concrete receiver submissions are separate from an ordinary scene draw.
 // A drawn floor, lamp or another mode cannot authorize this physical carriage.
 const receiverMeshes=[screen,screenEdge,...mainScreenSolids],receiverSet=new Set(receiverMeshes);
 let receiverToken=null,receiverProof=null;
 const receiverShown=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true;};
 const receiverSolid=m=>!!(m&&m.visible&&m.colorWrite&&m.depthTest&&m.depthWrite&&!m.transparent&&m.opacity>=.98&&!(m.alphaTest>0&&(m.map||m.alphaMap)));
 const receiverMatStamp=m=>[m,m?.visible,m?.colorWrite,m?.depthTest,m?.depthWrite,m?.transparent,m?.opacity,m?.alphaTest,m?.map,m?.map?.version,m?.alphaMap,m?.alphaMap?.version,m?.side,m?.version];
 function retireReceiver(){receiverToken=receiverProof=null;}
 function sameReceiver(o,s,view){
   if(!s)return false;o.updateWorldMatrix(true,false);
   return !!(s&&receiverSet.has(o)&&receiverShown(o)&&o.parent===s.parent&&o.geometry===s.geometry&&o.material===s.material&&
     o.geometry.attributes.position===s.position&&o.geometry.attributes.position?.version===s.positionVersion&&
     o.geometry.index===s.index&&o.geometry.index?.version===s.indexVersion&&o.geometry.drawRange.start===s.start&&o.geometry.drawRange.count===s.count&&
     o.matrixWorld.equals(s.matrix)&&o.layers.mask===s.layers&&o.layers.test(view.layers)&&
     s.materials.length===[].concat(o.material).length&&s.materials.every((m,i)=>m===[].concat(o.material)[i]&&receiverMatStamp(m).every((v,j)=>v===s.matStamps[i][j])));
 }
 function receiverOwner(world){let o=fixture;while(o.parent)o=o.parent;return o===world&&detector.parent===fixture&&receiverShown(fixture)&&receiverShown(detector);}
 function validReceiver(p,mesh,material){
   if(!p||p!==receiverProof)return false;fixture.updateWorldMatrix(true,false);p.camera.updateMatrixWorld(true);
   if(!p||p!==receiverProof||state!==p.q||!receiverOwner(p.scene)||fixture.parent!==p.parent||!fixture.matrixWorld.equals(p.model)||
      !p.camera.matrixWorld.equals(p.world)||!p.camera.projectionMatrix.equals(p.projection))return false;
   const submitted=o=>sameReceiver(o,p.stamps.get(o),p.camera)&&[...(p.materialsDrawn.get(o)||[])].some(m=>receiverSolid(m)&&(material===undefined||m===material));
   return mesh?p.submitted.has(mesh)&&submitted(mesh):[...p.submitted].some(submitted);
 }
 for(const o of receiverMeshes){
   const old=o.onAfterRender;
   o.onAfterRender=function(display,world,view,geometry,material,...args){
     old?.call(this,display,world,view,geometry,material,...args);
     const t=receiverToken,s=t?.stamps.get(o);
     if(t&&s&&display===t.display&&world===t.scene&&view===t.camera&&geometry===s.geometry&&
       s.materials.includes(material)&&receiverSolid(material)&&sameReceiver(o,s,view)){
       t.submitted.add(o);let mats=t.materialsDrawn.get(o);
       if(!mats)t.materialsDrawn.set(o,mats=new Set());mats.add(material);
     }
   };
 }
 function prepareReceiver(display,world,view,surface){
   retireReceiver();
   if(!state||!display||!world?.isScene||!view?.isPerspectiveCamera||!surface||!receiverOwner(world))return null;
   fixture.updateWorldMatrix(true,true);view.updateMatrixWorld(true);
   const stamps=new Map();
   for(const o of receiverMeshes)if(receiverShown(o)&&o.layers.test(view.layers)&&[].concat(o.material).some(receiverSolid))
     stamps.set(o,{parent:o.parent,geometry:o.geometry,position:o.geometry.attributes.position,positionVersion:o.geometry.attributes.position?.version,
       index:o.geometry.index,indexVersion:o.geometry.index?.version,start:o.geometry.drawRange.start,count:o.geometry.drawRange.count,material:o.material,
       materials:[].concat(o.material),matStamps:[].concat(o.material).map(receiverMatStamp),matrix:o.matrixWorld.clone(),layers:o.layers.mask});
   if(!stamps.size)return null;
   return receiverToken={display,scene:world,camera:view,surface,q:state,parent:fixture.parent,model:fixture.matrixWorld.clone(),
     world:view.matrixWorld.clone(),projection:view.projectionMatrix.clone(),stamps,submitted:new Set(),materialsDrawn:new Map()};
 }
 function presentReceiver(t,surface){
   if(!t||t!==receiverToken){retireReceiver();return null;}
   receiverToken=null;fixture.updateWorldMatrix(true,false);t.camera.updateMatrixWorld(true);
   if(!surface||surface.gl!==t.surface.gl||surface.layout!==t.surface.layout||surface.frame!==t.surface.frame+1||
      !t.display.info?.render?.triangles||state!==t.q||!receiverOwner(t.scene)||fixture.parent!==t.parent||!fixture.matrixWorld.equals(t.model)||
      !t.camera.matrixWorld.equals(t.world)||!t.camera.projectionMatrix.equals(t.projection)){receiverProof=null;return null;}
   for(const o of t.submitted)if(!sameReceiver(o,t.stamps.get(o),t.camera)||![...(t.materialsDrawn.get(o)||[])].some(receiverSolid))t.submitted.delete(o);
   return receiverProof=t.submitted.size?{...t,surface}:null;
 }

 function pose(q){
   const {source:origin,screen:s}=q.geometry;
   source.position.copy(at(origin));source.rotation.z=Math.atan2(q.red.incidentDirection[1],q.red.incidentDirection[0]);
   const mount=V(-.076,-.020,0).applyEuler(source.rotation).add(source.position);
   lightFoot.position.set(mount.x,table+.013,mount.z);
   span(lightStand,V(mount.x,table+.020,mount.z),mount,.015);
   detector.position.copy(at(s.center));detector.rotation.z=Math.atan2(s.normal[1],s.normal[0]);
   screen.position.set(0,S*(s.lo+s.hi)*.5,0);screen.scale.set(1,S*(s.hi-s.lo),S*s.z*2);
   const solids=core.detectorSolids(s);
   for(let i=0;i<solids.length;i++){
    const r=solids[i],o=mainScreenSolids[i];o.position.set(r.x*S,r.y*S,0);o.scale.set(r.dx*S,r.dy*S,r.dz*S);
   }
   const faceGap=(solids[0].x-solids[0].dx*.5)*S;screenEdge.position.set(faceGap*.5,screen.position.y,0);screenEdge.scale.set(faceGap,screen.scale.y,screen.scale.z);
   for(const f of feet){
      const side=V(.104*S,(s.lo+.026)*S,f.z).applyEuler(detector.rotation).add(detector.position);
      const footJoint=V(side.x,railTop+shoeHeight-.0005,side.z);
      f.shoe.position.set(side.x,railTop+shoeHeight*.5,side.z);
      span(f.limb,footJoint,side,.013);
   }
 }
 const mx=new T.Matrix4(),Q=new T.Quaternion(),toDetector=new T.Matrix4(),markMatrix=new T.Matrix4();
 const ring=Array.from({length:spotSides},()=>V()),markCenter=V();
 const oneFloat=new Float32Array(1),oneWord=new Uint32Array(oneFloat.buffer);
 function insideFloat(bound,inward){
   oneFloat[0]=bound;
   if((oneFloat[0]-bound)*inward<0){
     if(!oneFloat[0])oneWord[0]=inward>0?1:0x80000001;
     else oneWord[0]+=Math.sign(oneFloat[0])*inward;
   }
   return oneFloat[0];
 }
 function clipEdge(poly,key,bound,keep){
   if(poly.every(v=>(v[key]-bound)*keep>=0))return poly;
   const clipped=[];
   let a=poly.at(-1),aInside=(a[key]-bound)*keep>=0;
   for(const b of poly){
     const bInside=(b[key]-bound)*keep>=0;
     if(aInside!==bInside){
       const t=(bound-a[key])/(b[key]-a[key]);
       if(t>0&&t<1){
         const p=a.clone().lerp(b,t);
         p[key]=bound;clipped.push(p);
       }
     }
     if(bInside)clipped.push(b);
     a=b;aInside=bInside;
   }
   return clipped;
 }
 // The solver still supplies a centreline. Trim only the finite visual
 // shaft to the same real interfaces as the glass mesh; a square butt
 // across an oblique ray used to draw air on the glass side and vice versa.
 const outward=src0.geometry.faces.map(f=>{
   const [nx,ny]=f.normal,p=at(f.from);
   return [nx,ny,-nx*p.x-ny*p.y];
 });
 const inward=outward.map(p=>p.map(v=>-v));
 const mediumPlanes={incident:[outward[0]],emergent:[outward[2]],glass:inward};
 const classify=(p,f)=>p.x*f[0]+p.y*f[1]+f[2];
 const clipA=new Uint8Array(7),clipB=new Uint8Array(7),cornerIndex=new Int32Array(tube.count);
 // Consecutive clips of each convex facet introduce at most two points per
 // plane. Keep original ring indices and reuse them across adjacent faces.
 const stockCount=beamRing.length,clipPoints=[...beamRing,...Array.from({length:6},()=>V())];
 const cuts=new Array(3),signed=Array.from({length:3},()=>new Float64Array(stockCount));
 const shaftDir=V(),shaftCenter=V(),shaftScale=V();
 let newPoint=stockCount;
 function trimShaft(input,count,out,cut){
   const plane=cuts[cut],cache=signed[cut];
   let n=0,ai=input[count-1],a=clipPoints[ai],da=ai<stockCount?cache[ai]:classify(a,plane);
   for(let i=0;i<count;i++){
     const bi=input[i],b=clipPoints[bi],db=bi<stockCount?cache[bi]:classify(b,plane);
     if((da>=0)!==(db>=0)){
       const f=da/(da-db);
       if(f>0&&f<1){out[n++]=newPoint;clipPoints[newPoint++].copy(a).lerp(b,f);}
     }
     if(db>=0)out[n++]=bi;
     a=b;da=db;
   }
   return n;
 }
 function beamVertex(store,p,color){
   store.xyz.setXYZ(store.vertices,p.x,p.y,p.z);
   store.rgb.setXYZ(store.vertices,color.r,color.g,color.b);
   store.geo.boundingBox.expandByPoint(p);store.vertices++;
 }
 const facet=new Uint16Array(7);
 function writeShaft(store,matrix,color,planes){
   for(let i=0;i<stockCount;i++)beamRing[i].fromBufferAttribute(tube,i).applyMatrix4(matrix);
   let m=0;
   for(const f of planes){
     const d=signed[m];let outside=false;
     for(let i=0;i<stockCount;i++){d[i]=classify(beamRing[i],f);outside=outside||d[i]<0;}
     if(outside)cuts[m++]=f;
   }
   if(!m){
     const start=store.vertices;
     for(const p of beamRing)beamVertex(store,p,color);
     for(let j=0;j<tubeIndex.count;j++)store.index.setX(store.indices++,start+tubeIndex.getX(j));
     return;
   }
   cornerIndex.fill(-1);
   for(let j=0;j<beamSides;j++){
     // Preserve the stock eight-sided tube and its outward winding.
     // Both old triangles lie in this same quadrilateral plane.
     let input=clipA,out=clipB,n=4;
     const back=j+beamSides+1;newPoint=stockCount;
     input[0]=j;input[1]=back;input[2]=back+1;input[3]=j+1;
     for(let k=0;k<m&&n>=3;k++){
       n=trimShaft(input,n,out,k);const swap=input;input=out;out=swap;
     }
     if(n<3)continue;
     for(let k=0;k<n;k++){
       const id=input[k],cached=id<stockCount?cornerIndex[id]:-1;
       if(cached>=0)facet[k]=cached;
       else{
         if(id<stockCount)cornerIndex[id]=store.vertices;
         facet[k]=store.vertices;beamVertex(store,clipPoints[id],color);
       }
     }
     for(let k=1;k+1<n;k++){
       store.index.setX(store.indices++,facet[0]);
       store.index.setX(store.indices++,facet[k]);
       store.index.setX(store.indices++,facet[k+1]);
     }
   }
 }
 function flushShafts(store){
   store.geo.setDrawRange(0,store.indices);
   store.mesh.visible=store.indices>0;
   if(!store.indices)return;
   store.geo.boundingBox.getBoundingSphere(store.geo.boundingSphere);
   for(const [attr,count] of [[store.xyz,store.vertices*3],[store.rgb,store.vertices*3],[store.index,store.indices]]){
     attr.clearUpdateRanges();attr.addUpdateRange(0,count);attr.needsUpdate=true;
   }
 }
 let markVertices=0;const hitBoundPoint=V();
 function writeSpot(transform,ink,edges,store){
   markMatrix.multiplyMatrices(toDetector,transform);markCenter.set(0,0,0).applyMatrix4(markMatrix);
   for(let j=0;j<spotSides;j++)ring[j].fromBufferAttribute(circle,j+1).applyMatrix4(markMatrix);
   let poly=ring;
   for(const [key,bound,keep] of edges)poly=clipEdge(poly,key,bound,keep);
   for(let j=0;j<poly.length;j++){
     const a=poly[j],b=poly[(j+1)%poly.length];
     // Old disk faces -X in detector coordinates. Omit degenerate edge fans.
     if((a.y-markCenter.y)*(b.z-markCenter.z)-(a.z-markCenter.z)*(b.y-markCenter.y)>=0)continue;
     for(const p of [a,b,markCenter]){
       // Round border vertices inward by at most one Float32 step.
       hitPosition.setXYZ(markVertices,p.x,Math.min(store[1],Math.max(store[0],p.y)),
         Math.min(store[3],Math.max(store[2],p.z)));
       hitColor.setXYZ(markVertices,ink.r,ink.g,ink.b);
       hitGeo.boundingBox.expandByPoint(hitBoundPoint.fromBufferAttribute(hitPosition,markVertices));markVertices++;
     }
   }
 }
 function hide(){
   detectorPresentation=null;
   paths=[];freePaths=[];markPoints=[];hits.count=0;markVertices=0;
   for(const o of [measured,free]){
      o.mesh.count=0;o.vertices=0;o.indices=0;o.mesh.visible=false;o.starts[0]=0;
      o.geo.setDrawRange(0,0);o.geo.boundingBox.makeEmpty();
   }
   hitGeo.setDrawRange(0,0);hitGeo.boundingBox.makeEmpty();state=null;paintedRays=null;
 }
 // A ray can emerge into air without meeting the finite detector. Keep
 // that distinction in the physical scene. Its illustrative tube is wider
 // than the ideal centreline, so require clearance from the real furniture,
 // film and housing, not just from their two-dimensional detector test.
 const missCast=new T.Ray(),missLocalB=V(),missAt=V(),missBounds=new T.Box3(),missMargin=V();
 function missGuards(){
   fixture.updateWorldMatrix(true,true);
   const fromWorld=fixture.matrixWorld.clone().invert(),bounds=[];
   fixture.traverse(o=>{
      const m=o.material;
      if(!o.isMesh||!o.visible||Array.isArray(m)||m?.visible===false||m?.transparent||m?.depthWrite===false)return;
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      const inv=new T.Matrix4().multiplyMatrices(fromWorld,o.matrixWorld).invert(),e=inv.elements;
      bounds.push({inv,box:o.geometry.boundingBox,margin:V(Math.hypot(e[0],e[4],e[8]),Math.hypot(e[1],e[5],e[9]),Math.hypot(e[2],e[6],e[10]))});
   });
   return bounds;
 }
 function safeFreeAir(a,b,length,width,bounds){
   const gap=.000015;
   function clear(r){
      let stop=1;
      for(const {inv,box,margin} of bounds){
         const o=missCast.origin.copy(a).applyMatrix4(inv),d=missCast.direction.copy(missLocalB.copy(b).applyMatrix4(inv)).sub(o);
         missBounds.copy(box).expandByVector(missMargin.copy(margin).multiplyScalar(r+gap));
         if(missBounds.containsPoint(o))return 0;
         if(missCast.intersectBox(missBounds,missAt)){
            const ratio=missAt.sub(o).dot(d)/d.lengthSq();
            if(ratio>=0&&ratio<stop)stop=ratio;
         }
      }
      return stop;
   }
   const wide=clear(width);
   if(wide===1)return {length,width};
   // A nearly grazing true miss may retain its whole optical path at a
   // narrower drawing width. Otherwise keep its unobstructed prefix only.
   for(const s of [.5,.25,.125])if(clear(width*s)===1)return {length,width:width*s};
   return {length:Math.max(0,wide*length-gap),width};
 }
 function update(input,{visible=true}={}){
   const q=input?.solution??input;
   if(!q?.ok||!q.geometry?.screen||!Array.isArray(q.rays)||!q.red?.incidentDirection)return false;
   const rays=Array.isArray(input.rays)?input.rays:q.rays;
   if(!rays.length||rays.some(r=>!q.rays.includes(r)))return false;
   retireReceiver();pose(q);hide();state=q;paintedRays=rays;
   if(!visible)return true;
   prepareBeams(measured);
   const singleMaterial=q.materialDispersion==='none'&&rays.length>1;
   const shown=singleMaterial?[rays[0]]:rays;
   const b=plane.boundingBox;
   const ymin=screen.position.y+b.min.y*screen.scale.y,ymax=screen.position.y+b.max.y*screen.scale.y;
   const zmin=screen.position.z+b.min.z*screen.scale.z,zmax=screen.position.z+b.max.z*screen.scale.z;
   const edges=[['y',ymin,1],['y',ymax,-1],['z',zmin,1],['z',zmax,-1]];
   const store=[insideFloat(ymin,1),insideFloat(ymax,-1),insideFloat(zmin,1),insideFloat(zmax,-1)];
   detector.updateMatrix();toDetector.copy(detector.matrix).invert();
   hitGeo.boundingSphere.center.set(-.00017,(ymin+ymax)*.5,(zmin+zmax)*.5);
   hitGeo.boundingSphere.radius=Math.hypot((ymax-ymin)*.5,(zmax-zmin)*.5)+1e-6;
   let freeGuards=null;
   function pathA(s,color,w,r,isFreeMiss=false){
      const store=isFreeMiss?free:measured,paths0=isFreeMiss?freePaths:paths;
      if(paths0.length>=store.limit)return;
      const A=at(s.from),B=at(s.to),v=shaftDir.subVectors(B,A);
      let length=v.length();
      if(length<1e-10)return;
      if(isFreeMiss){
         const safe=safeFreeAir(A,B,length,r,freeGuards??=missGuards());
         B.copy(A).addScaledVector(v,safe.length/length);length=safe.length;r=safe.width;
         if(length<1e-10)return;
      }
      mx.compose(shaftCenter.copy(A).lerp(B,.5),Q.setFromUnitVectors(up,v.normalize()),shaftScale.set(r,length,r));
      prepareBeams(store);
      writeShaft(store,mx,color,mediumPlanes[s.medium==='glass'?'glass':s.kind]);
      paths0.push({w,kind:s.kind,from:A,to:B});store.starts[paths0.length]=store.indices;
   }
   // One shared incident beam. Do not add 61 identical brightness layers.
   const entry=core.physicalSegments(shown[0]).find(s=>s.kind==='incident');
   if(entry)pathA(entry,new T.Color('#f6edd1'),null,.00325);
   for(const r of shown){
      const ink=singleMaterial?new T.Color('#e3d2a7'):wave(r.w);
      for(const segment of core.physicalSegments(r)){
        if(segment.kind==='incident'||segment.kind==='emergent'&&r.status!=='hit'&&r.status!=='off-screen'&&!segment.clippedBy)continue;
        pathA(segment,ink,r.w,singleMaterial?.0026:.0012,segment.kind==='emergent'&&r.status==='off-screen'&&!segment.clippedBy);
      }
      if(r.status!=='hit'||!r.screenHit||markPoints.length>=spotLimit)continue;
      const center=at(r.screenHit),s=q.geometry.screen,normal=V(-s.normal[0],-s.normal[1],0);
      mx.compose(center.clone().addScaledVector(normal,.00017),Q.setFromUnitVectors(V(0,0,1),normal),V(.0028,.0028,.0028));
      writeSpot(mx,ink,edges,store);
      markPoints.push({w:r.w,center});
   }
   shafts.count=paths.length;missShafts.count=freePaths.length;hits.count=markPoints.length;
   flushShafts(measured);flushShafts(free);
   hitGeo.setDrawRange(0,markVertices);
   if(markVertices)for(const attr of [hitPosition,hitColor]){
     attr.clearUpdateRanges();attr.addUpdateRange(0,markVertices*3);attr.needsUpdate=true;
   }
   return true;
 }
 // Explicit detector inspection is about the finite illuminated plane;
 // free air rays remain in the ordinary model but never overprint that view.
 function drawDetectorObservation(draw){
   const visible=missShafts.visible;missShafts.visible=false;
   try{return draw();}finally{missShafts.visible=visible;}
 }
 // A near view must contain this exact receiving face and the current
 // finite spot buffer. Unrelated scene triangles never certify it.
 const readMap=receiveMat.map,readMapImage=readMap?.image,readFilmColor=receiveMat.color.getHex(),readHitColor=hitMat.color.getHex();
 const filmAttributes=[plane.index,plane.attributes.position,plane.attributes.normal,plane.attributes.uv].map(a=>({a,array:a?.array,count:a?.count,version:a?.version}));
 let detectorPresentation=null,detectorProbeBroken=false;
 const inkStamp=m=>[...receiverMatStamp(m),m.wireframe,m.vertexColors,m.polygonOffset,m.polygonOffsetFactor,m.polygonOffsetUnits,m.color?.getHex()];
 function readPart(o){
   const film=o===screen,g=film?plane:hitGeo,m=film?receiveMat:hitMat,position=g.attributes.position,index=g.index,source=index??position,
     color=g.attributes.color,total=source?.count,count=film?total:markVertices,filmNow=film?[index,position,g.attributes.normal,g.attributes.uv]:null;
   if(!(o===screen||o===hits)||!o.isMesh||o.isInstancedMesh||o.parent!==detector||!receiverShown(o)||
      o.geometry!==g||o.material!==m||m.visible!==true||m.colorWrite!==true||m.depthTest!==true||
      m.transparent!==false||m.opacity!==1||m.alphaTest!==0||m.wireframe||m.side!==T.FrontSide||
      (film?m.depthWrite!==true||m.map!==readMap||readMap?.image!==readMapImage||m.color.getHex()!==readFilmColor||
        !filmAttributes.every(({a,array,count,version},i)=>filmNow[i]===a&&a?.array===array&&a?.count===count&&a?.version===version):
        m.depthWrite!==false||m.color.getHex()!==readHitColor||!m.vertexColors||m.polygonOffset!==true||m.polygonOffsetFactor!==-2||m.polygonOffsetUnits!==-5||
        position!==hitPosition||color!==hitColor||index!==null||g.drawRange.count!==markVertices)||
      !Number.isSafeInteger(count)||count<=0||count%3||!position||g.drawRange.start!==0||g.drawRange.count<count||count>total)return null;
   return {o,g,m,position,index,source,color,count,total,positionVersion:position.version,indexVersion:index?.version,
      colorVersion:color?.version,positionCount:position.count,colorCount:color?.count,indexArray:index?.array,positions:position.array,colors:color?.array,
      range:g.drawRange.count,layers:o.layers.mask,world:o.matrixWorld.clone(),ink:inkStamp(m)};
 }
 function sameReadPart(p,scene,view){
   if(!p||scene.getObjectById(p.o.id)!==p.o||!p.o.layers.test(view.layers))return false;
   const q=readPart(p.o);
   return !!q&&q.g===p.g&&q.m===p.m&&q.position===p.position&&q.index===p.index&&q.source===p.source&&q.color===p.color&&
     q.count===p.count&&q.total===p.total&&q.positionVersion===p.positionVersion&&q.indexVersion===p.indexVersion&&
     q.colorVersion===p.colorVersion&&q.positionCount===p.positionCount&&q.colorCount===p.colorCount&&q.indexArray===p.indexArray&&q.positions===p.positions&&q.colors===p.colors&&
     q.range===p.range&&q.layers===p.layers&&q.world.equals(p.world)&&q.ink.every((x,i)=>Object.is(x,p.ink[i]));
 }
 function readSurface(display,gl,w,h,ink=false){
   try{
     const v=gl.getParameter(gl.VIEWPORT),mask=ink?gl.getParameter(gl.COLOR_WRITEMASK):null;
     return display.getContext()===gl&&gl.canvas===display.domElement&&gl.isContextLost()===false&&
       gl.drawingBufferWidth===w&&gl.drawingBufferHeight===h&&display.getRenderTarget()===null&&
       gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&!gl.isEnabled(gl.SCISSOR_TEST)&&
       v?.length===4&&v[0]===0&&v[1]===0&&v[2]===w&&v[3]===h&&(!ink||mask?.length===4&&Array.from(mask).every(x=>x===true));
   }catch(_){return false;}
 }
 function nearReadMatches(t,ink=false){
   if(!t||state!==t.q||!receiverOwner(t.scene)||fixture.parent!==t.parent||
      !fixture.matrixWorld.equals(t.model)||!t.view.matrixWorld.equals(t.world)||!t.view.projectionMatrix.equals(t.projection)||
      (markPoints.length>0)!==(t.parts.length===2)||!readSurface(t.display,t.gl,t.w,t.h,ink))return false;
   return t.parts.every(p=>sameReadPart(p,t.scene,t.view));
 }
 function validDetectorPresentation(t,display,world,view,surface){
   if(detectorProbeBroken||!t||t!==detectorPresentation||t.display!==display||t.scene!==world||t.view!==view||
      !surface||surface.gl!==t.gl||surface.layout!==t.layout||surface.frame!==t.frame||
      display.info?.render?.frame!==t.frame||!(display.info.render.triangles>0))return false;
   fixture.updateWorldMatrix(true,true);view.updateMatrixWorld(true);return nearReadMatches(t);
 }
 function drawDetectorPresented(display,world,view,surface){
   detectorPresentation=null;
   const info=display?.info?.render,gl=surface?.gl,w=gl?.drawingBufferWidth,h=gl?.drawingBufferHeight;
   if(detectorProbeBroken||!state||!world?.isScene||!view?.isPerspectiveCamera||!surface||!Number.isSafeInteger(surface.frame)||surface.frame!==info?.frame||
      !Number.isSafeInteger(w)||!Number.isSafeInteger(h)||w<=1||h<=1||(markVertices>0)!==(markPoints.length>0)||
      !receiverOwner(world)||!readSurface(display,gl,w,h))return null;
   fixture.updateWorldMatrix(true,true);view.updateMatrixWorld(true);
   const parts=[readPart(screen)];if(markVertices>0)parts.push(readPart(hits));
   if(parts.some(p=>!p))return null;
   const t={q:state,display,scene:world,view,gl,w,h,layout:surface.layout,frame:surface.frame+1,parent:fixture.parent,
      model:fixture.matrixWorld.clone(),world:view.matrixWorld.clone(),projection:view.projectionMatrix.clone(),parts};
   if(!nearReadMatches(t))return null;
   const done=new Set(),seen=new Set();let active=null,good=true,rendered=false,watching=true,sceneSeen=false;
   function borrow(owner,key,call){
     const before=Object.getOwnPropertyDescriptor(owner,key),original=owner[key];
     if(typeof original!=='function'||before&&!Object.hasOwn(before,'value'))return null;
     const wrap=function(...args){return call(original,this,args);};
     const desc=before?{...before,value:wrap}:{value:wrap,writable:true,configurable:true,enumerable:false};
     try{Object.defineProperty(owner,key,desc);}catch(_){return null;}
     return ()=>{
       const d=Object.getOwnPropertyDescriptor(owner,key);
       if(!d||d.value!==wrap)return false;
       const exact=d.writable===desc.writable&&d.configurable===desc.configurable&&d.enumerable===desc.enumerable;
       try{if(before)Object.defineProperty(owner,key,before);else delete owner[key];}catch(_){return false;}
       const restored=Object.getOwnPropertyDescriptor(owner,key),same=before===undefined?restored===undefined:!!restored&&Reflect.ownKeys(before).length===Reflect.ownKeys(restored).length&&Reflect.ownKeys(before).every(k=>before[k]===restored[k]);
       return exact&&same&&owner[key]===original;
     };
   }
   const restore=borrow(display,'renderBufferDirect',(direct,self,args)=>{
     if(!watching)return Reflect.apply(direct,self,args);
     const [c,s,g,m,o,group]=args,p=parts.find(x=>x.o===o);
     if(active){active.bad=true;good=false;return Reflect.apply(direct,self,args);}
     if(!p)return Reflect.apply(direct,self,args);
     if(seen.has(p)||self!==display||c!==view||s!==world||g!==p.g||m!==p.m||group!=null||
       display.info?.render?.frame!==t.frame||!nearReadMatches(t)){good=false;return Reflect.apply(direct,self,args);}
     seen.add(p);
     const stats=display.info.render,d={bad:false,primitive:0,complete:0},triangles=stats.triangles,calls=stats.calls,releases=[];let observing=true;
     if(!Number.isSafeInteger(triangles)||!Number.isSafeInteger(calls))d.bad=true;
     for(const name of ['drawArrays','drawElements']){
       const release=borrow(gl,name,(draw,owner,a)=>{
         if(!observing)return Reflect.apply(draw,owner,a);
         d.primitive++;
         try{
           const type=p.index&&({1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[p.index.array.BYTES_PER_ELEMENT]);
           if(owner!==gl||a[0]!==gl.TRIANGLES||display.info?.render?.frame!==t.frame||!nearReadMatches(t,true)||
              (p.index?!(name==='drawElements'&&a.length===4&&a[1]===p.count&&type!==undefined&&a[2]===type&&a[3]===0):
                !(name==='drawArrays'&&a.length===3&&a[1]===0&&a[2]===p.count)))d.bad=true;
         }catch(_){d.bad=true;}
         try{const value=Reflect.apply(draw,owner,a);d.complete++;return value;}catch(e){d.bad=true;throw e;}
       });
       if(!release){d.bad=true;break;}releases.push(release);
     }
     let returned=false,result;active=d;
     try{result=Reflect.apply(direct,self,args);returned=true;}
     finally{
       active=null;observing=false;for(const release of releases.reverse())if(!release()){d.bad=true;detectorProbeBroken=true;}
       if(!returned||d.bad||d.primitive!==1||d.complete!==1||display.info?.render?.frame!==t.frame||
         display.info.render.calls!==calls+1||display.info.render.triangles!==triangles+p.count/3||!nearReadMatches(t))good=false;
       else done.add(p);
     }
     return result;
   });
   if(!restore)return null;
   const restoreScene=borrow(world,'onAfterRender',(end,self,args)=>{
     if(watching){
       if(sceneSeen||self!==world||args[0]!==display||args[1]!==world||args[2]!==view||
          display.info?.render?.frame!==t.frame||done.size!==parts.length)good=false;
       else sceneSeen=true;
     }
     return Reflect.apply(end,self,args);
   });
   if(!restoreScene){watching=false;if(!restore())detectorProbeBroken=true;return null;}
   try{drawDetectorObservation(()=>display.render(world,view));rendered=true;}
   finally{watching=false;const okScene=restoreScene(),okDraw=restore();if(!okScene||!okDraw){good=false;detectorProbeBroken=true;}}
   if(!rendered||!good||!sceneSeen||done.size!==parts.length||seen.size!==parts.length||display.info?.render?.frame!==t.frame||!nearReadMatches(t))return null;
   return detectorPresentation=t;
 }
 // Observe the same detector plane and spots already drawn by update().
 // This lens never modifies a ray, a screen transform or any material.
 let receiveCamera=null,receiveFit=null;
 function detectorObservation(input,{w,h,zones,walkCamera,inside,active=false}={}){
  if(!state||input?.solution!==state||(Array.isArray(input.rays)?input.rays:input.solution.rays)!==paintedRays||!(w>=320&&w<=980&&h>=380&&h<=620)||!zones?.length||
     !walkCamera?.isPerspectiveCamera||typeof inside!=='function'||!active&&markPoints.length===0)return null;
  const cached=zones.map(r=>[r.x0,r.x1,r.y0,r.y1].join(',')).join('|'),
   sameFit=receiveFit?.state===state&&receiveFit.rays===paintedRays&&receiveFit.box===cached&&receiveFit.w===w&&receiveFit.h===h;
  if(active&&sameFit)return receiveFit.view;
  fixture.updateWorldMatrix(true,true);
  const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),center=screen.getWorldPosition(V()),
   quat=screen.getWorldQuaternion(new T.Quaternion()),norm=V(-1).applyQuaternion(quat),
   upright=V(0,1).applyQuaternion(quat),across=V(0,0,1).applyQuaternion(quat),
   sourcePoints=markPoints.map(({center})=>fixture.localToWorld(center.clone()));
  function span(camera,points){
   if(points.length<2)return 0;
   const a=points[0].clone().project(camera),b=points.at(-1).clone().project(camera);
   return Math.hypot((a.x-b.x)*w*.5,(a.y-b.y)*h*.5);
  }
  const old=span(walkCamera,sourcePoints);
  if(!active&&old>=24)return null;
  if(sameFit){
   if(!receiveFit.view||active||sourcePoints.length<2||receiveFit.distance>=Math.max(18,old*1.9))return receiveFit.view;
   return null;
  }
  const remember=(view,distance)=>{
   receiveFit={state,rays:paintedRays,box:cached,w,h,view,distance};
   return view;
  };
  const plane=screen.geometry.getAttribute('position'),quad=[];
  for(let i=0;i<plane.count;i++)quad.push(screen.localToWorld(V().fromBufferAttribute(plane,i)));
  const surfaceRay=new T.Raycaster(),edge=V(),invert=new T.Matrix4();
  const camera=receiveCamera??=new T.PerspectiveCamera(54,w/h,.050,120);
  const obstacles=[];
  fixture.traverseVisible(o=>{
   if(o.isMesh&&o!==screen&&o!==hits&&(Array.isArray(o.material)?o.material:[o.material]).some(m=>
      m?.visible!==false&&m?.depthWrite!==false&&m?.transparent!==true&&m?.opacity>0)){
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    obstacles.push({o,world:o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)});
   }
  });
  function frontRay(view,p,spot){
   const delta=p.clone().sub(view.position),distance=delta.length();
   surfaceRay.set(view.position,delta.normalize());surfaceRay.near=view.near;surfaceRay.far=distance+.00045;
   const on=surfaceRay.intersectObject(spot?hits:screen,false)[0];
   if(!on)return false;
   surfaceRay.far=on.distance-.00005;
   for(const {o,world} of obstacles){
    const box=surfaceRay.ray.intersectBox(world,edge);
    if(box&&box.distanceToSquared(view.position)<on.distance**2&&surfaceRay.intersectObject(o,false).length)return false;
   }
   return true;
  }
  const sightline=quad.map(p=>p.clone().lerp(center,.09)).concat(center);
  const colorPath=sourcePoints.filter((p,i)=>i===0||i===sourcePoints.length-1||i%7===0)
   .map(p=>p.clone().addScaledVector(norm,.00017));
  const choices=w<680?[[.64,0,.11],[.64,.24,-.04],[.68,0,.04],[.68,-.24,0]]:
   [[.34,0,-.04],[.40,0,0],[.45,0,.06],[.52,0,.06],[.64,0,.11],[.64,.24,0]];
  const proposals=[];
  for(const [depth,z,y] of choices){
   const eye=camera.position.copy(center).addScaledVector(norm,depth).addScaledVector(across,z).addScaledVector(upright,y);
   if(eye.y<1.16||!inside(eye)||obstacles.some(({o,world})=>{
    if(world.distanceToPoint(eye)>.056)return false;
    const p=eye.clone().applyMatrix4(invert.copy(o.matrixWorld).invert());
    return o.geometry.boundingBox.clampPoint(p,edge).applyMatrix4(o.matrixWorld).distanceToSquared(eye)<.056**2;
   }))continue;
   camera.up.set(0,1,0);camera.aspect=w/h;camera.clearViewOffset();camera.lookAt(center);camera.updateMatrixWorld(true);
   let xl=Infinity,xh=-Infinity,yl=Infinity,yh=-Infinity;
   for(const p of quad){
    const a=p.clone().applyMatrix4(camera.matrixWorldInverse),x=-a.x/a.z,y=-a.y/a.z;
    xl=Math.min(xl,x);xh=Math.max(xh,x);yl=Math.min(yl,y);yh=Math.max(yh,y);
   }
   for(const b of zones){
    const f=Math.min((b.x1-b.x0-20)/(xh-xl),(b.y1-b.y0-20)/(yh-yl),h*1.8),
     fov=Math.atan(h*.5/f)*360/Math.PI;
    if(!Number.isFinite(fov)||fov<24||fov>87||(xh-xl)*f<36||(yh-yl)*f<82)continue;
    camera.fov=fov;camera.setViewOffset(w,h,w*.5+f*(xl+xh)*.5-(b.x0+b.x1)*.5,
      h*.5-f*(yl+yh)*.5-(b.y0+b.y1)*.5,w,h);
    const next=span(camera,sourcePoints);
    // Improvement gates entry, not an already chosen observation.
    // Actual dispersion can shrink or miss while a teacher edits; do
    // not hide that genuine result by silently leaving a safe scene.
    if(!active&&sourcePoints.length>=2&&next<Math.max(18,old*1.9))continue;
    proposals.push({view:camera.clone(),distance:next,eye:[depth,z,y].join('|')});
   }
  }
  // Different placements can use the same eye. Sort the honest composed
  // views cheaply; ray checks depend on that eye, not the screen crop.
  // Visit the best verified score first instead of re-reading the same
  // actual spot triangles every time a different crop beats the last.
  const tested=new Set();
  for(const {view,distance,eye} of proposals.sort((a,b)=>b.distance-a.distance)){
   if(tested.has(eye))continue;
   tested.add(eye);
   if(sightline.every(p=>frontRay(view,p,false))&&colorPath.every(p=>frontRay(view,p,true)))
    return remember(view,distance);
  }
  return remember(null,0);
 }
 pose(src0);hide();
 // The real housing moves as one rigid object on the solver's arc
 // about the fixed incidence point. Drag its existing front surface,
 // not a control plane painted over either the beam or the screen.
 const sourcePieces=source.children.filter(o=>o.isMesh),visible=o=>{
   for(;o;o=o.parent)if(o.visible===false)return false;return true;
 };
 function planPrismSource(s,{camera,rect,scene,x,y,min,max}={}){
   const i=s?.incidence,epoch=grabEpoch;
   if(s?.solution!==state||!Number.isInteger(i)||!Number.isInteger(min)||!Number.isInteger(max)||min>=max||
      i<min||i>max||!camera?.isPerspectiveCamera||!scene?.isScene||!visible(fixture)||
      !rect||![x,y,rect.left,rect.top,rect.width,rect.height].every(Number.isFinite)||
      rect.width<300||rect.height<320)return null;
   let owner=fixture;while(owner.parent)owner=owner.parent;
   if(owner!==scene)return null;
   const inside=(u,v)=>u>=rect.left&&u<rect.left+rect.width&&v>=rect.top&&v<rect.top+rect.height;
   if(!inside(x,y))return null;
   const solid=h=>{
    const n=h.object,m=Array.isArray(n.material)?n.material[h.face?.materialIndex]:n.material;
    return n.isMesh&&visible(n)&&m?.visible&&m.colorWrite&&m.depthWrite&&m.depthTest&&!m.transparent&&
       !(m.alphaTest>0&&(m.map||m.alphaMap));
   };
   const ray=new T.Raycaster(),ndc=new T.Vector2(),local=new T.Ray(),
     matrix=fixture.matrixWorld.clone(),inverse=matrix.clone().invert();
   const cast=(u,v)=>ray.setFromCamera(ndc.set((u-rect.left)*2/rect.width-1,1-(v-rect.top)*2/rect.height),camera);
   cast(x,y);
   const hit=ray.intersectObjects(sourcePieces,false).find(solid);
   if(!hit)return null;
   ray.far=hit.distance+1e-7;
   if(ray.intersectObject(scene,true).find(solid)?.object!==hit.object)return null;
   const contact=hit.point.clone().applyMatrix4(inverse),pivot=at(state.geometry.entry),
     dx=contact.x-pivot.x,dy=contact.y-pivot.y,r=Math.hypot(dx,dy),theta=Math.atan2(dy,dx),
     plane=new T.Plane(V(0,0,1),-contact.z),point=V(),normal=V(0,0,1);
   if(!(r>.18)||Math.abs(local.copy(ray.ray).applyMatrix4(inverse).direction.z)<.22)return null;
   const around=a=>V(dx,dy,0).applyAxisAngle(normal,a).add(pivot).setZ(contact.z).applyMatrix4(matrix).project(camera);
   const a=around(0),b=around(Math.PI/180),
     px=(b.x-a.x)*rect.width*.5,py=-(b.y-a.y)*rect.height*.5,gain=Math.hypot(px,py);
   if(!(gain>.50))return null;
   return Object.freeze({origin:i,axisX:px/gain,axisY:py/gain,
     sample(u,v){
      if(epoch!==grabEpoch||!inside(u,v)||!visible(hit.object)||!matrix.equals(fixture.matrixWorld))return null;
      cast(u,v);local.copy(ray.ray).applyMatrix4(inverse);
      if(Math.abs(local.direction.z)<.22||!local.intersectPlane(plane,point))return null;
      const X=point.x-pivot.x,Y=point.y-pivot.y,radius=Math.hypot(X,Y);
      if(radius<.48*r||radius>1.55*r)return null;
      const next=Math.atan2(Y,X)-theta,delta=Math.atan2(Math.sin(next),Math.cos(next))*180/Math.PI;
      return Math.min(max,Math.max(min,Math.round(i+delta+1e-10)));
     }});
 }
 return {root:fixture,anchor,pickables,update,planPrismSource,detectorObservation,drawDetectorObservation,drawDetectorPresented,validDetectorPresentation,prepareReceiver,presentReceiver,validReceiver,retireReceiver,grabEpoch:()=>grabEpoch,deactivate:()=>{retireReceiver();grabEpoch++;pose(src0);hide();},
   getWorldAnchor:out=>anchor.getWorldPosition(out??V()),view:()=>({solution:state,paths:paths.slice(),freePaths:freePaths.slice(),freeShafts:missShafts,hits:markPoints.slice(),source,aperture,detector,screen,prism,shafts,spots:hits,scale:S})};
}
global.ScienceLivePrismStage=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
