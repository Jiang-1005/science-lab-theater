/* A free-standing school thermal court. No renderer, navigation/UI, or clock.
 * metres; the host owns ground, walking authority, a solved donor state and all frame receipts. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceThermalCourt=api;})(globalThis,function(){'use strict';
 const site=Object.freeze({x:-22,z:-14,halfWidth:2.6,halfDepth:2.4,deckScale:.07});
 function create({THREE:T,mount,table,stage,makeCanvas,maxAnisotropy=1,x=site.x,z=site.z}={}){
  if(!T?.Group||!T?.InstancedMesh||!mount?.isObject3D||!table?.build||!stage?.createApparatus||typeof makeCanvas!=='function'||![x,z].every(Number.isFinite))return null;
  const root=new T.Group();root.name='Thermal court | open twin daylight wings';root.position.set(x,0,z);
  const frame=new T.Group();frame.name='thermal court light shelter';root.add(frame);
  const own=new Set(),keep=o=>(own.add(o),o);
  const M=(color,roughness,metalness=0)=>keep(new T.MeshStandardMaterial({color,roughness,metalness}));
  const steel=M(0x47655c,.52,.26),shoe=M(0xa1967f,.65,.12),stone=M(0xd4c5a7,.83),edge=M(0x9a8663,.56,.19),
   face=M(0xd9dac4,.69),timber=M(0xbfa988,.68),brass=M(0xaf9261,.46,.42),graphite=M(0x34534d,.64,.16);
  const cube=keep(new T.BoxGeometry(1,1,1)),V=(...a)=>new T.Vector3(...a),put=(n,g,m,p=frame)=>{const o=new T.Mesh(g,m);o.name=n;o.receiveShadow=true;o.castShadow=true;p.add(o);return o;};
  const box=(n,m,w,h,d,a,b,c)=>{const o=put(n,cube,m);o.scale.set(w,h,d);o.position.set(a,b,c);return o;};
  const beam=(n,m,from,to,w,d)=>{const p=V(...from),q=V(...to),v=q.clone().sub(p),o=box(n,m,w,v.length(),d,0,0,0);o.position.copy(p).lerp(q,.5);o.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return o;};
  let furniture=null,experiment=null,alive=true;
  function dispose(){if(!alive)return;alive=false;root.removeFromParent();if(experiment)experiment.destroy();if(furniture)furniture.dispose();root.clear();for(const item of own)item.dispose();own.clear();}
  try{
   const toe=[],posts=[],sides=[-1,1],ox=2.16,oz=1.77,inner=.73,outer=2.37,
    surface=u=>2.69-(u-inner)*.126;
   for(const sx of sides){for(const sz of sides){
    const px=ox*sx,pz=oz*sz,y=surface(ox);
    toe.push(box('thermal court travertine setting foot',stone,.218,.062,.216,px,.031,pz));
    box('thermal court column foot plate',shoe,.184,.018,.181,px,.071,pz);
    posts.push(box('thermal court sage column',steel,.104,y-.076,.104,px,(y+.076)/2,pz));
    box('thermal court bronze collar',brass,.115,.028,.115,px,.173,pz);
    beam('thermal court pitched cantilever',steel,[sx*.69,surface(.69)-.050,pz],[sx*2.42,surface(2.42)-.050,pz],.105,.084);
    beam('thermal court triangular brace',steel,[px,1.99,pz],[sx*1.40,surface(1.40)-.084,pz],.059,.055);
   }
   for(const u of [.77,2.32])beam('thermal court continuous blade bearer',steel,[sx*u,surface(u)+.007,-2.02],[sx*u,surface(u)+.007,2.02],.056,.064);
   }
   // Closed chamfered louvres. Shared geometry, open-ended daylight slot; no roof hiding the overhead view.
   const span=Math.hypot(outer-inner,surface(outer)-surface(inner));
   const profile=[[-.017,-.115],[-.032,.066],[-.019,.117],[.004,.128],[.020,.108],[.022,-.099],[.005,-.125]],
    N=profile.length,pos=[],norm=[],indices=[[],[],[]],tri=(a,b,c,i,desired)=>{let v=V(...b).sub(V(...a)).cross(V(...c).sub(V(...a))).normalize();if(v.dot(desired)<0){[b,c]=[c,b];v.multiplyScalar(-1);}const p=pos.length/3;pos.push(...a,...b,...c);for(let k=0;k<3;k++)norm.push(v.x,v.y,v.z);indices[i].push(p,p+1,p+2);};
   for(let n=0;n<N;n++){const m=(n+1)%N,[y,z]=profile[n],[yy,zz]=profile[m],p=[-span/2,y,z],q=[span/2,y,z],r=[span/2,yy,zz],s=[-span/2,yy,zz],normal=V(0,(y+yy)*.5,(z+zz)*.5);
    const mat=n===0?1:n===4?0:2;tri(p,q,r,mat,normal);tri(p,r,s,mat,normal);
    for(const xdir of [-1,1])tri([xdir*span/2,0,0],[xdir*span/2,y,z],[xdir*span/2,yy,zz],2,V(xdir,0,0));}
   const blade=keep(new T.BufferGeometry());blade.setAttribute('position',new T.Float32BufferAttribute(pos,3));blade.setAttribute('normal',new T.Float32BufferAttribute(norm,3));blade.setIndex(indices.flat());let start=0;
   for(let i=0;i<3;i++){blade.addGroup(start,indices[i].length,i);start+=indices[i].length;}blade.computeBoundingBox();blade.computeBoundingSphere();
   const wings=new T.InstancedMesh(blade,[face,timber,edge],26);keep(wings);wings.name='thermal court paired open daylight louvres';wings.castShadow=wings.receiveShadow=true;frame.add(wings);
   const gizmo=new T.Object3D();let j=0;
   for(const sx of sides)for(let row=0;row<13;row++){const u=(inner+outer)/2;gizmo.position.set(sx*u,surface(u)+.066,(row-6)*.308);gizmo.rotation.set(0,0,-sx*Math.atan(.126));gizmo.updateMatrix();wings.setMatrixAt(j++,gizmo.matrix);}
   wings.instanceMatrix.needsUpdate=true;wings.computeBoundingBox();wings.computeBoundingSphere();
   // One small enamel label on the approach eave; rods join the actual sloping rafter. No menu or overlay.
   const loc=1.46,sy=2.325,pz=oz+.058;
   for(const dx of [-.245,.245])beam('thermal court label pin',brass,[loc+dx,sy+.075,pz],[loc+dx,surface(loc+dx)-.052,oz+.012],.010,.010);
   box('thermal court enamel plate',graphite,.66,.165,.019,loc,sy,pz);
   const cv=makeCanvas('canvas');cv.width=512;cv.height=128;const ctx=cv.getContext('2d');
   if(ctx){ctx.fillStyle='#34534d';ctx.fillRect(0,0,512,128);ctx.strokeStyle='#d6b989';ctx.lineWidth=5;ctx.lineCap='round';
    for(let i=0;i<3;i++){const ax=39+i*13;ctx.beginPath();ctx.moveTo(ax,88);ctx.bezierCurveTo(ax+11,78,ax-8,66,ax+3,53);ctx.stroke();}
    ctx.fillStyle='#f4eedb';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 58px "Noto Sans CJK SC","Microsoft YaHei",sans-serif';ctx.fillText('热学实验台',292,68,345);
    const tx=keep(new T.CanvasTexture(cv));tx.colorSpace=T.SRGBColorSpace;const ink=put('thermal court permanent enamel lettering',keep(new T.PlaneGeometry(.628,.151)),keep(new T.MeshBasicMaterial({map:tx})));ink.position.set(loc,sy,pz+.0098);ink.castShadow=false;}
   furniture=table.build(T,root,{x:0,z:0,floorY:0,yaw:0});if(!furniture)throw Error('thermal court table could not mount');
   const carrier=new T.Group();carrier.name='thermal court calibrated instrument bearing';carrier.position.y=furniture.deckHeight+.458*site.deckScale;carrier.scale.setScalar(site.deckScale);root.add(carrier);
   experiment=stage.createApparatus({THREE:T,mount:carrier,makeCanvas,maxAnisotropy});if(!experiment)throw Error('thermal court instrument unavailable');
   mount.add(root);root.updateWorldMatrix(true,true); 
   const solids=()=>{if(!alive)return [];const b=(o)=>{const q=new T.Box3().setFromObject(o);return {minX:q.min.x,maxX:q.max.x,minZ:q.min.z,maxZ:q.max.z};};return [furniture.collisionBounds(),...toe.map(b)];};
   return Object.freeze({root,frame,furniture,experiment,toe:Object.freeze(toe),posts:Object.freeze(posts),wings,solids,
    sync:(solution,camera,bubbles=true)=>alive&&experiment.sync(solution,camera,bubbles),dispose});
  }catch(err){dispose();throw err;}
 }
 return Object.freeze({create,site});
});
