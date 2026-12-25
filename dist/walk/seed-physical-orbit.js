/* Same-scene optical path for one original seed tray. Navigation around a
   native table is geometric, not a reason to mask its physical occluders. */
(function(g){'use strict';
 const P=Math.PI, PAD=.034, M=.045, MOVE=1.02, RADII=[.78,.749,.811,.70,.67,.623,.58,.545,.510,.47,.423,.37,.31,.26,.215,.859,.9];
 const finite=(...v)=>v.every(Number.isFinite), step=(v,d)=>Math.max(-d,Math.min(d,v));
 function make(T,scene,center){
  const V=(...q)=>new T.Vector3(...q),region=new T.Box3().setFromCenterAndSize(center,V(2.12,2.12,2.12)),
   box=new T.Box3(),triBox=new T.Box3(),part=new T.Box3(),pose=new T.Matrix4(),instance=new T.Matrix4(),meshes=[];
  function harvest(o,matrix){
   const geo=o.geometry,a=geo?.attributes.position,ix=geo?.index;
   if(!a)return;
   if(!geo.boundingBox)geo.computeBoundingBox();
   if(!box.copy(geo.boundingBox).applyMatrix4(matrix).intersectsBox(region))return;
   const d=geo.drawRange,last=Math.min(ix?.count??a.count,d.start+d.count),faces=[];
   for(let k=d.start;k+2<last;k+=3){
    const z=j=>V().fromBufferAttribute(a,ix?ix.getX(k+j):k+j).applyMatrix4(matrix),
     x=z(0),y=z(1),w=z(2);
    if(!triBox.setFromPoints([x,y,w]).intersectsBox(region))continue;
    faces.push({box:triBox.clone(),tri:new T.Triangle(x,y,w)});
   }
   if(faces.length)meshes.push({box:box.clone(),faces});
  }
  scene.updateMatrixWorld(true);
  scene.traverseVisible(o=>{
   if(!o.isMesh||![].concat(o.material).some(v=>v?.visible!==false&&(v?.opacity??1)>0&&v?.colorWrite!==false))return;
   if(o.isInstancedMesh){
    for(let i=0;i<o.count;i++){o.getMatrixAt(i,instance);harvest(o,pose.multiplyMatrices(o.matrixWorld,instance));}
   }else harvest(o,o.matrixWorld);
  });
  if(!meshes.length)return null;
  function boxClear(a,b){
   if(!region.containsPoint(a)||!region.containsPoint(b))return false;
   part.setFromPoints([a,b]).expandByScalar(PAD);
   if(part.min.y<=.015||part.max.y>=2.48)return false;
   // Bounds only cull candidates. A committed camera segment is certified
   // against the actual authored triangles at the expanded swept volume.
   return !meshes.some(m=>m.box.intersectsBox(part)&&m.faces.some(f=>f.box.intersectsBox(part)&&part.intersectsTriangle(f.tri)));
  }
  function clear(a,b){
   const count=Math.max(1,Math.ceil(a.distanceTo(b)/.043)),u=V(),v=V();
   for(let i=0;i<count;i++)if(!boxClear(u.copy(a).lerp(b,i/count),v.copy(a).lerp(b,(i+1)/count)))return false;
   return true;
  }
  function detour(a,b,budget=.54){
   if(clear(a,b))return [b.clone()];
   const reach=budget>.54?.40:.247,lo=a.clone().min(b).addScalar(-reach),hi=a.clone().max(b).addScalar(reach),
    size=hi.clone().sub(lo).multiplyScalar(1/M).floor(),
    key=(i,j,k)=>[i,j,k].join('|'),at=(i,j,k)=>V(lo.x+i*M,lo.y+j*M,lo.z+k*M),
    seed=a.clone().sub(lo).multiplyScalar(1/M).round(),open=[],best=new Map(),staticSafe=new Map();
   function push(c){
    let i=open.length;open.push(c);
    while(i>0){const j=(i-1)>>1;if(open[j].score<=c.score)break;open[i]=open[j];i=j;}
    open[i]=c;
   }
   function pop(){
    const a=open[0],b=open.pop();if(!open.length)return a;
    let i=0;
    for(;;){
     let k=i*2+1;if(k>=open.length)break;
     if(k+1<open.length&&open[k+1].score<open[k].score)k++;
     if(b.score<=open[k].score)break;
     open[i]=open[k];i=k;
    }
    open[i]=b;return a;
   }
   function add(i,j,k,parent){
    if(i<0||i>size.x||j<0||j>size.y||k<0||k>size.z)return;
    const id=key(i,j,k),q=at(i,j,k),z=parent?.q??a,g=(parent?.g??0)+q.distanceTo(z),score=g+q.distanceTo(b);
    if(score>budget||g>=(best.get(id)??Infinity))return;
    if(!staticSafe.has(id))staticSafe.set(id,boxClear(q,q));
    if(!staticSafe.get(id)||!clear(z,q))return;
    best.set(id,g);push({id,i,j,k,q,g,score,parent});
   }
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)add(seed.x+i,seed.y+j,seed.z+k,null);
   let tries=0;
   while(open.length&&tries<(budget>.54?5200:1320)){
    const n=pop();if(n.g!==best.get(n.id))continue;tries++;
    if(n.q.distanceTo(b)<.09&&clear(n.q,b)){
     const path=[b.clone()];let q=n;while(q){path.push(q.q);q=q.parent;}
     const list=path.reverse(),smooth=[];let old=a;
     for(let i=0;i<list.length;){
      let j=list.length-1;while(j>i&&!clear(old,list[j]))j--;
      old=list[j];smooth.push(old);i=j+1;
     }
     return smooth;
    }
    for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++)if(x||y||z)add(n.i+x,n.j+y,n.k+z,n);
   }
   return null;
  }
  return {clear,detour};
 }
 function create(T,{mount,scene,group,from,walker,layout}={}){
  const tray=mount?.apparatus?.trays?.[group],pane=mount?.desk?.root?.getObjectByName('seed viewing port '+group?.toUpperCase()+' clear safety glass');
  if(!tray?.root||!pane?.isMesh||pane.material.opacity<=0||pane.material.transparent!==true||
     pane.userData.seedViewingPort!==group.toUpperCase()||!from||!scene?.isScene||
     !mount.verify?.()||!layout?.region||!scene.getObjectById(tray.root.id))return null;
  const V=(...v)=>new T.Vector3(...v),bounds=new T.Box3().setFromObject(tray.root,true),center=bounds.getCenter(V()),
   originalMatrix=tray.root.matrixWorld.clone(),oldWalk=from.getWorldPosition(V()),collision=make(T,scene,center);
  if(!collision?.clear(oldWalk,oldWalk)||!walker)return null;
  const walkerEye=walker.getWorldPosition(V()),handback=collision.detour(oldWalk,walkerEye,2.65);
  if(!handback)return null;
  const yaw0=Math.atan2(oldWalk.x-center.x,oldWalk.z-center.z),pitch0=Math.atan2(oldWalk.y-center.y,Math.hypot(oldWalk.x-center.x,oldWalk.z-center.z));
  const eye=new T.OrthographicCamera(-1,1,1,-1,.022,35),pos=oldWalk.clone();
  eye.name='same seed tray optical observation through the real ports';
  const trail=[oldWalk.clone()];
  let yaw=yaw0,pitch=pitch0,targetYaw=yaw0,targetPitch=pitch0,queue=[],command=null,exit=false,done=false,locked=false;
  function alive(){
   tray.root.updateWorldMatrix(true,false);
   return tray.root.matrixWorld.equals(originalMatrix)&&scene.getObjectById(tray.root.id)===tray.root&&pane.parent?.visible===true;
  }
  function fix(opt){
   if(!opt?.region||!finite(opt.width,opt.height,opt.region.left,opt.region.top,opt.region.right,opt.region.bottom)||
      opt.width<320||opt.height<380)return false;
   const r=opt.region,w=r.right-r.left,h=r.bottom-r.top;
   if(w<302||h<170)return false;
   const axis=V(-Math.sin(pitch)*Math.sin(yaw),Math.cos(pitch),-Math.sin(pitch)*Math.cos(yaw));
   eye.position.copy(pos);eye.up.copy(axis);eye.lookAt(center);eye.updateMatrixWorld(true);
   const q=bounds.clone().applyMatrix4(eye.matrixWorldInverse),span=q.getSize(V()),m=q.getCenter(V()),
    scale=Math.min((w-24)/span.x,(h-24)/span.y);
   // This whole structural view never licenses a reading or an entry.
   // Only the original near front/back paths can grant the 2.5px reading.
   // At a true side view the shallow vessel's silhouette is deliberately
   // much wider than it is tall. Do not confuse that anatomy with a
   // sliver too small to inspect, or promote it to a count-eligible read.
   if(!Number.isFinite(scale)||Math.max(span.x,span.y)*scale<140||
      Math.min(span.x,span.y)*scale<42||q.max.z>-.055)return false;
   const x=m.x+(opt.width-r.left-r.right)/(2*scale),y=m.y+(r.top+r.bottom-opt.height)/(2*scale);
   eye.left=x-opt.width/(2*scale);eye.right=x+opt.width/(2*scale);
   eye.top=y+opt.height/(2*scale);eye.bottom=y-opt.height/(2*scale);
   eye.updateProjectionMatrix();return true;
  }
  function next(){
   const a=yaw+step(targetYaw-yaw,.053),b=pitch+step(targetPitch-pitch,.053);
   if(a===yaw&&b===pitch)return false;
   const n=V(Math.cos(b)*Math.sin(a),Math.sin(b),Math.cos(b)*Math.cos(a));
   const choices=RADII.map(r=>center.clone().addScaledVector(n,r))
    .filter(v=>collision.clear(v,v)).sort((u,v)=>u.distanceToSquared(pos)-v.distanceToSquared(pos));
   for(const p of choices){
    if(!collision.clear(pos,p))continue;
    queue=[p];command={a,b};return true;
   }
   for(const p of choices.slice(0,3)){
    const alt=collision.detour(pos,p);
    if(alt){queue=alt;command={a,b};return true;}
   }
   locked=true;return false;
  }
  function update(dt,layout){
   if(done||!alive())return null;
   if(!queue.length&&!exit&&!locked)next();
   if(queue.length){
    let available=MOVE*Math.max(0,Math.min(.05,dt));
    while(available>0&&queue.length){
     const q=queue[0],d=pos.distanceTo(q);
     if(d<=available){
      pos.copy(q);queue.shift();available-=d;
      if(!exit&&trail.at(-1).distanceToSquared(q)>1e-10)trail.push(q.clone());
     }
     else{pos.lerp(q,available/d);available=0;}
    }
    if(!queue.length){
     if(exit){done=true;return null;}
     if(command){yaw=command.a;pitch=command.b;command=null;}
    }
   }
   return fix(layout)?eye:null;
  }
  function orbit(du,dv){
   if(done||exit||!finite(du,dv)||(!du&&!dv))return false;
   targetYaw+=step(du,P);targetPitch+=step(dv,P);locked=false;return true;
  }
  function finish(to){
   if(done||!to)return false;
   const dest=to.getWorldPosition(V());
   if(exit&&dest.distanceToSquared(queue.at(-1)??pos)<1e-10)return true;
   let result=collision.detour(pos,dest,2.65);
   if(!result&&!exit){
    const recent=trail.slice().reverse();
    // If the short path is obstructed, reverse the actually traversed,
    // verified optical path. The original walker handoff was checked
    // before taking the view, not discovered with the eye under a desk.
    const back=dest.distanceToSquared(walkerEye)<1e-9?handback:collision.detour(oldWalk,dest,2.65);
    if(back&&collision.clear(pos,recent[0]))result=[...recent,...back];
   }
   if(!result)return false;
   queue=result;exit=true;command=null;return true;
  }
  if(!fix(layout))return null;
  return {update,orbit,finish,camera:()=>eye,parked:()=>done,routing:()=>exit||queue.length>0,
   angles:()=>({yaw,pitch,locked}),center};
 }
 g.ScienceSeedPhysicalOrbit=Object.freeze({create});
})(globalThis);
