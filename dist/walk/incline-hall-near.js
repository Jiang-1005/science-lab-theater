/* Virtual classroom optical inspection of the original mounted incline.
 * One existing PerspectiveCamera, true source geometry and room blockers.
 * No new renderer, independent scene, apparatus geometry or science. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceInclineHallNear=api;})(globalThis,function(){
'use strict';
const rad=Math.PI/180,wrap=n=>(n%360+360)%360,phase=n=>wrap(n+180)-180,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function create({T,mount,region,camera,scene,document:d}={}){
 if(!T?.Vector3||!camera?.isPerspectiveCamera||!mount?.healthy()||!region?.getBoundingClientRect)return null;
 const V=(...a)=>new T.Vector3(...a),box=o=>new T.Box3().setFromObject(o,true),source=mount.model,owner=mount.carrier;
 let saved=null,look=null,cache=null,revision=0,lock=null;
 function snapshot(){return {position:camera.position.clone(),quaternion:camera.quaternion.clone(),up:camera.up.clone(),fov:camera.fov,aspect:camera.aspect,zoom:camera.zoom,near:camera.near,far:camera.far,filmGauge:camera.filmGauge,filmOffset:camera.filmOffset,view:camera.view?{...camera.view}:null,projection:camera.projectionMatrix.clone(),inverse:camera.projectionMatrixInverse.clone()};}
 function restore(s){camera.position.copy(s.position);camera.quaternion.copy(s.quaternion);camera.up.copy(s.up);for(const k of ['fov','aspect','zoom','near','far','filmGauge','filmOffset'])camera[k]=s[k];camera.view=s.view?{...s.view}:null;camera.updateProjectionMatrix();camera.projectionMatrix.copy(s.projection);camera.projectionMatrixInverse.copy(s.inverse);camera.updateMatrixWorld(true);}
 function ext(o=null){const b=new T.Box3();for(const r of o?[o]:source.roots)r.traverseVisible(m=>{if(m.isMesh&&!m.userData.decoration&&m.material?.visible!==false)b.union(box(m));});return b;}
 function begin(focus=null){if(saved||!mount.healthy())return false;owner.updateWorldMatrix(true,true);const extent=ext();if(extent.isEmpty())return false;saved=snapshot();const direction=saved.position.clone().sub(extent.getCenter(V())).normalize();look={yaw:wrap(Math.atan2(direction.x,direction.z)/rad),pitch:Math.asin(clamp(direction.y,-1,1))/rad,zoom:1,focus};cache=null;revision++;return true;}
 function end(){if(!saved)return false;restore(saved);saved=null;look=null;cache=null;lock=null;revision++;return true;}
 function view(p){if(!saved||lock||!p)return false;look={...look,...p};look.yaw=wrap(look.yaw);look.pitch=phase(look.pitch);look.zoom=clamp(look.zoom,.72,1.65);revision++;cache=null;return true;}
 function front(){if(!saved)return false;const c=ext().getCenter(V()),dir=saved.position.clone().sub(c).normalize();return view({yaw:Math.atan2(dir.x,dir.z)/rad,pitch:Math.asin(clamp(dir.y,-1,1))/rad,focus:null,zoom:1});}
 function roomSurface(a){const {r,p,bar}=a??{};if(!r||!p||!bar)return null;const s={W:r.width,H:r.height,left:12,right:r.width-12,top:Math.max(12,bar.bottom-r.top+8),bottom:r.height-12};
   // In near view the panel is bottom aligned across narrow viewports;
   // wide view uses the unobstructed area left of the actual panel.
   if(p.width>=r.width*.6)s.bottom=Math.min(s.bottom,p.top-r.top-10);
   else s.right=Math.min(s.right,p.left-r.left-10);
   if(s.right-s.left<170||s.bottom-s.top<118)return null;s.key=[a.key,s.left,s.right,s.top,s.bottom].join('|');return s;}
 function safe(p,sourceBoxes,tableBoxes){const hull=mount.door,r=hull.originalRect;if(!r||p.y<.085||p.y>3.02||sourceBoxes.some(b=>b.distanceToPoint(p)<.035))return false;
   // Existing physical wall shell is .27 m; the walker classifier adds a
   // .38 m player capsule. An optical witness is not a person translating
   // around the bench, so use the actual interior and .06 m clearance.
   if(p.x<r.minX+.33||p.x>r.maxX-.33||p.z<r.minZ+.33||p.z>r.maxZ-.33)return false;
   if(tableBoxes.some(b=>b.distanceToPoint(p)<.06))return false;
   // Other known station footprints are real collision objects. Do not put
   // a close lens through a neighboring teaching table near desk level.
   if(p.y<1.65&&hull.rects.some(b=>b!==mount.footprint&&p.x>b.minX-.07&&p.x<b.maxX+.07&&p.z>b.minZ-.07&&p.z<b.maxZ+.07))return false;
   return true;}
 function blockers(){const sourceBoxes=[],tableBoxes=[];for(const root of source.roots)root.traverseVisible(o=>{if(o.isMesh&&!o.userData.decoration&&o.material?.visible!==false)sourceBoxes.push(box(o));});mount.table.root.traverseVisible(o=>{if(o.isMesh&&!owner.getObjectById(o.id)&&o.material?.visible!==false)tableBoxes.push(box(o));});return {sourceBoxes,tableBoxes};}
 function geometry(s,q){if(!s||!saved)return null;owner.updateWorldMatrix(true,true);const full=ext(),part=look.focus&&source.roots.some(r=>r===look.focus||r.getObjectById(look.focus.id)===look.focus)?look.focus:null;
   const targetBox=part?ext(part):full;if(targetBox.isEmpty())return null;const centre=full.getCenter(V()),target=targetBox.getCenter(V()),Y=look.yaw*rad,P=look.pitch*rad,sy=Math.sin(Y),cy=Math.cos(Y),sp=Math.sin(P),cp=Math.cos(P),dir=V(sy*cp,sp,cy*cp),up=V(-sy*sp,cp,-cy*sp),{tableBoxes,sourceBoxes}=blockers();
   // Keep the lower observation pole physically above the original floor.
   const upper=sp<0?Math.min(1.45,(centre.y-.09)/-sp):1.45,preferred=part?.isMesh ? .9 : 1.08;
   if(upper<.18)return null;const ds=[Math.min(upper,preferred),upper];for(let i=.22;i<=upper+1e-8;i+=.018)ds.push(i);ds.sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred));
   let partial=null;
   for(const r of ds){const p=centre.clone().addScaledVector(dir,r);if(!safe(p,sourceBoxes,tableBoxes))continue;const forward=target.clone().sub(p).normalize(),right=V().crossVectors(forward,up).normalize();if(right.lengthSq()<.5)continue;const elev=V().crossVectors(right,forward).normalize();
     let L=Infinity,R=-Infinity,B=Infinity,A=-Infinity,depth=Infinity;for(const x of [targetBox.min.x,targetBox.max.x])for(const y of [targetBox.min.y,targetBox.max.y])for(const z of [targetBox.min.z,targetBox.max.z]){const v=V(x,y,z).sub(p),D=v.dot(forward);depth=Math.min(depth,D);if(D<=camera.near*1.4)continue;const X=v.dot(right)/D,Y=v.dot(elev)/D;L=Math.min(L,X);R=Math.max(R,X);B=Math.min(B,Y);A=Math.max(A,Y);}
     if(!Number.isFinite(L)||R-L<=0||A-B<=0)continue;
     const min=s.H/(2*Math.tan(112*rad/2)),max=s.H/(2*Math.tan(13*rad/2)),fit=Math.min((s.right-s.left-12)/(R-L),(s.bottom-s.top-12)/(A-B)),focal=clamp(fit*look.zoom,min,max),fov=2*Math.atan(s.H/(2*focal))/rad;
     const a={position:p,target,up,dir,fov,W:s.W,H:s.H,offsetX:s.W/2+focal*(L+R)*.5-(s.left+s.right)*.5,offsetY:s.H/2-focal*(B+A)*.5-(s.top+s.bottom)*.5,fit:depth>camera.near*1.4&&fit>=min&&look.zoom<=1,box:targetBox};
     if(depth>camera.near*1.4&&fit>=min)return a;if(!partial)partial=a;
   }return partial;}
 function apply(a,q,frame=null){if(!saved||!mount.healthy())return false;const s=roomSurface(a);if(!s)return false;if(lock){owner.updateWorldMatrix(true,true);const {sourceBoxes,tableBoxes}=blockers();if(lock.key!==s.key||!safe(lock.pose.position,sourceBoxes,tableBoxes))return false;restore(lock.pose);return true;}
   const motion=frame&&frame.stage!=='ready'?'released':'held',follow=frame&&look.focus===source.crate?frame.travel:0,key=[revision,s.key,motion,follow].join('|');
   if(!cache||cache.key!==key||cache.q!==q)cache={key,q,value:geometry(s,q),lastFrame:frame};
   else if(frame&&cache.lastFrame!==frame){owner.updateWorldMatrix(true,true);const {sourceBoxes,tableBoxes}=blockers();if(!cache.value||!safe(cache.value.position,sourceBoxes,tableBoxes))cache.value=geometry(s,q);cache.lastFrame=frame;}
   const g=cache.value;if(!g)return false;
   camera.position.copy(g.position);camera.up.copy(g.up);camera.lookAt(g.target);camera.aspect=g.W/g.H;camera.zoom=1;camera.filmOffset=0;camera.fov=g.fov;camera.setViewOffset(g.W,g.H,g.offsetX,g.offsetY,g.W,g.H);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);return true;}
 function hold(a){const s=roomSurface(a);if(!saved||lock||!s)return false;lock={key:s.key,pose:snapshot()};return true;}
 function release(){if(!lock)return false;lock=null;cache=null;revision++;return true;}
 return Object.freeze({begin,end,view,front,apply,hold,release,surface:roomSurface,get active(){return !!saved;},get version(){return revision;},get look(){return look?{...look}:null;},get placement(){return cache?.value??null;},get locked(){return !!lock;}});
}
return Object.freeze({create});
});
