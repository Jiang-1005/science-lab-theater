/* A renderer-neutral, staged fifth biology display. No navigation, input,
 * receipt or renderer ownership. Mount only after the host atomically
 * registers the proposed collision hull with all original biology seats. */
(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceCirculationHallMount=a;})(globalThis,function(){
'use strict';
const F=Object.freeze,finite=(...x)=>x.every(Number.isFinite),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const D=F({x:-1.19,z:1.15,width:.56,length:1.32,deck:.84,thickness:.046,scale:.245,seatX:.14,seatZ:.64,reach:.25,clearance:.022,
  minX:-2.2352802753448486,maxX:2.6250774753841384,minY:-1.8091232776641863,maxY:2.000000009536742,minZ:-.8333692400010886,maxZ:.6811923384666452});
const contacts=F([F([-.48,-.20]),F([.40,-.20]),F([-.16,-.44])]);
const overlaps=(a,b)=>a.minX<b.maxX&&a.maxX>b.minX&&a.minZ<b.maxZ&&a.maxZ>b.minZ;
function plan({T,scene,hall,micro,flower,leaf,cell,motion,bounds,radius}={}){
 if(!T?.Vector3||!scene?.isScene||!hall?.isGroup||scene.getObjectById(hall.id)!==hall||
    !motion?.step||!bounds||!finite(radius)||radius<=0||!leaf?.station||!cell?.station||!cell.mounted)return null;
 const peers=[micro,flower,leaf.station,cell.station],door=micro?.door;
 if(!door?.toWorld||!door?.classify||!Array.isArray(door.rects)||!peers.every(p=>p&&p.door===door&&cell.mounted(p)))return null;
 hall.updateWorldMatrix(true,false);
 for(const [x,z] of [[D.x,D.z],[D.seatX,D.seatZ],[0,0]]){
   const p=door.toWorld(x,z),q=hall.localToWorld(new T.Vector3(x,0,z));
   if(!finite(p.x,p.z)||Math.hypot(p.x-q.x,p.z-q.z)>1e-7)return null;
 }
 const a=door.toWorld(D.x-D.width/2,D.z-D.length/2),b=door.toWorld(D.x+D.width/2,D.z+D.length/2),
   rect=F({minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minZ:Math.min(a.z,b.z),maxZ:Math.max(a.z,b.z)});
 if(door.rects.some(r=>overlaps(rect,r)))return null;
 const rects=F([...door.rects,rect]),view=F(door.toWorld(D.seatX,D.seatZ)),via=F(door.toWorld(.02,.36)),margin=radius+.012;
 const free=(p,list=rects,entry=false)=>finite(p?.x,p?.z)&&(door.classify(p)==='inside'||entry&&door.classify(p)==='doorway')&&
   !list.some(r=>p.x>r.minX-margin+1e-9&&p.x<r.maxX+margin-1e-9&&p.z>r.minZ-margin+1e-9&&p.z<r.maxZ+margin-1e-9);
 function line(a,b,list=rects,entry=false){
   if(!free(a,list,entry)||!free(b,list,entry))return false;
   const n=Math.max(1,Math.ceil(dist(a,b)/.04));let p=a;
   for(let i=1;i<=n;i++){
     const q={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};
     p=motion.step(p,{dx:q.x-p.x,dz:q.z-p.z},list,bounds,margin);
     if(dist(p,q)>2e-6||!free(p,list,entry))return false;
   }
   return true;
 }
 const route=(a,b,list=rects,entry=false)=>line(a,b,list,entry)?[b]:line(a,via,list,entry)&&line(via,b,list,entry)?[via,b]:null;
 function preserves(a,path,list=rects){let p=a;return !!path&&path.every(q=>{const ok=line(p,q,list);p=q;return ok;});}
 if(!free(view)||!free(via)||peers.some(r=>dist(view,r.view)<.60))return null;
 const previous=[],future=[];
 for(const from of peers)for(const to of peers){
   if(from===to)continue;
   const old=cell.connected(from,to)?cell.plan(from,to,from.view):
     leaf.connected(from,to)?leaf.plan(from,to,from.view):route(from.view,to.view,door.rects);
   if(!preserves(from.view,old))return null;
   previous.push(F({from,to,points:F(old.slice())}));
 }
 for(const p of peers){
   const out=route(p.view,view),back=route(view,p.view);
   if(!out||!back)return null;
   future.push(F({peer:p,toSeat:F(out),toPeer:F(back)}));
 }
 const entry=door.toWorld(0,3.75);
 if(![...peers.map(p=>p.view),view].every(q=>route(entry,q,rects,true)))return null;
 return F({door,rect,rects,view,via,peers:F(peers),previous:F(previous),future:F(future),
   // Planning uses the proposed hull, not the live movement/collision owner.
   planPath:(from,to)=>route(from,to),free:p=>free(p)});
}
// The hall merges many disjoint beams and plant pieces into large buffers.
// A broad-phase box alone is not a collision. Test the real triangles
// against the entire proposed instrument envelope above its floor bearings.
function vacant(T,hall){
 hall.updateWorldMatrix(true,true);
 const V=(...x)=>new T.Vector3(...x),inv=hall.matrixWorld.clone().invert(),
   box=new T.Box3(V(D.x-D.width/2,.034,D.z-D.length/2),V(D.x+D.width/2,1.806,D.z+D.length/2)),
   tri=new T.Triangle(),m=new T.Matrix4(),instance=new T.Matrix4(),bb=new T.Box3();
 let hit=false;
 hall.traverseVisible(o=>{
   if(hit||!o.isMesh)return;
   const g=o.geometry,p=g?.attributes?.position,index=g?.index;
   if(!p?.count)return;
   if(!g.boundingBox)g.computeBoundingBox();
   for(let k=0;k<(o.isInstancedMesh?o.count:1)&&!hit;k++){
     m.multiplyMatrices(inv,o.matrixWorld);if(o.isInstancedMesh){o.getMatrixAt(k,instance);m.multiply(instance);}
     bb.copy(g.boundingBox).applyMatrix4(m);if(!bb.intersectsBox(box))continue;
     for(let i=0,n=index?.count??p.count;i+2<n;i+=3){
       tri.a.fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(m);
       tri.b.fromBufferAttribute(p,index?index.getX(i+1):i+1).applyMatrix4(m);
       tri.c.fromBufferAttribute(p,index?index.getX(i+2):i+2).applyMatrix4(m);
       if(box.intersectsTriangle(tri)){hit=true;break;}
     }
   }
 });
 return !hit;
}
function build(opts={}){
 const {T,scene,hall,renderer,canvas,core,donor,orbit}=opts,placement=plan(opts);
 if(!placement||renderer?.domElement!==canvas||!core?.solve||!donor?.buildInHall||!orbit?.pose||!vacant(T,hall))return null;
 const owned=new Set(),keep=o=>(owned.add(o),o),V=(...x)=>new T.Vector3(...x);
 const root=new T.Group();root.name='circulation | supported anatomical teaching apparatus';root.position.set(D.x,0,D.z);
 // Deliberately detached: a partially installed fifth hull must never be
 // visible or claimed by the existing hall lifecycle.
 const rig=new T.Group();rig.name='circulation | original uniformly scaled anatomy datum';
 rig.rotation.y=Math.PI/2;rig.scale.setScalar(D.scale);
 rig.position.set(-(D.minZ+D.maxZ)*D.scale/2,D.deck+D.clearance-D.minY*D.scale,(D.minX+D.maxX)*D.scale/2);root.add(rig);
 let model,dead=false;
 const reject=()=>{model?.dispose();root.removeFromParent();for(const x of owned)x.dispose?.();owned.clear();return null;};
 const mat=(c,r,m=0)=>keep(new T.MeshStandardMaterial({color:c,roughness:r,metalness:m}));
 const oak=mat(0xc3aa83,.66),steel=mat(0x414f4e,.42,.32),rubber=mat(0x4c5e57,.85),shoe=mat(0xa7bcb8,.51,.19);
 function mesh(name,parent,geo,material,x=0,y=0,z=0){const o=new T.Mesh(keep(geo),material);o.name=name;o.position.set(x,y,z);parent.add(o);return o;}
 const block=(n,p,w,h,d,m,x,y,z)=>mesh(n,p,new T.BoxGeometry(w,h,d),m,x,y,z);
 const cyl=(n,p,r,h,m,x,y,z,r2=r)=>mesh(n,p,new T.CylinderGeometry(r,r2,h,32),m,x,y,z);
 const bevel=.006,bottom=D.deck-D.thickness,a=D.width/2-bevel,b=D.length/2-bevel,rr=.020;
 const edge=new T.Shape();edge.moveTo(-a+rr,-b);edge.lineTo(a-rr,-b);edge.quadraticCurveTo(a,-b,a,-b+rr);
 edge.lineTo(a,b-rr);edge.quadraticCurveTo(a,b,a-rr,b);edge.lineTo(-a+rr,b);edge.quadraticCurveTo(-a,b,-a,b-rr);
 edge.lineTo(-a,-b+rr);edge.quadraticCurveTo(-a,-b,-a+rr,-b);edge.closePath();
 const worktop=mesh('circulation | closed laminated worktop',root,new T.ExtrudeGeometry(edge,{depth:D.thickness-2*bevel,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:8}),oak,0,bottom+bevel,0);
 worktop.rotation.x=-Math.PI/2;
 const feet=[],legs=[];
 for(const x of [-.202,.202])for(const z of [-.564,.564]){
   feet.push(block('circulation | solid floor bearing',root,.078,.028,.078,rubber,x,.014,z));
   legs.push(block('circulation | square steel upright',root,.044,bottom-.028,.044,steel,x,(bottom+.028)/2,z));
 }
 for(const x of [-.202,.202])block('circulation | long apron',root,.046,.055,1.128,steel,x,bottom-.0275,0);
 for(const z of [-.564,.564])block('circulation | end apron',root,.404,.055,.046,steel,0,bottom-.0275,z);
 block('circulation | rear stiffener',root,.038,.038,1.128,steel,-.202,.254,0);
 try{
   model=donor.buildInHall(T,rig,{Core:core,Orbit:orbit});
   const initial=core.solve();
   if(!model||!initial?.ok||!model.prepare({solution:initial,mode:'section',progress:0}))return reject();
   root.updateWorldMatrix(true,true);
   const anatomy=model.root.getObjectByName('circulation-teaching-model'),visible=[];
   if(!anatomy)return reject();
   anatomy.traverseVisible(o=>{if(o.isMesh&&o.material?.visible!==false)visible.push(o);});
   const ray=new T.Raycaster(),datum=(D.deck-rig.position.y)/D.scale,up=V(0,1,0).transformDirection(rig.matrixWorld);
   function heightAt(x,z){
     const origin=rig.localToWorld(V(x,datum-.15,z));
     ray.set(origin,up);ray.near=0;ray.far=D.scale*4;
     const hit=ray.intersectObjects(visible,false)[0];
     if(hit?.object.name!=='myocardium-outer-surface')return null;
     const p=rig.worldToLocal(hit.point.clone());
     return finite(p.y)&&p.y>datum+.032/D.scale?p.y:null;
   }
   const supports=[],N=24,R=.012/D.scale,relief=.00035/D.scale;
   const outer=visible.find(o=>o.name==='myocardium-outer-surface');
   if(!outer)return reject();
   const inverse=new T.Matrix4().copy(rig.matrixWorld).invert(),localMatrix=inverse.multiply(outer.matrixWorld),
     source=outer.geometry.attributes.position,triIndex=outer.geometry.index;
   const unpack=i=>V().fromBufferAttribute(source,triIndex?triIndex.getX(i):i).applyMatrix4(localMatrix),
     xz=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x),
     area=points=>points.reduce((n,a,i)=>{const b=points[(i+1)%points.length];return n+a.x*b.z-a.z*b.x;},0)*.5;
   // Round a contact pole down by one Float32 ULP after putting its x/z
   // in the same representation. This seats it to the authored mesh's
   // precision without allowing numerical overlap at the tangent.
   const f32=new Float32Array(1),u32=new Uint32Array(f32.buffer);
   const below=v=>{f32[0]=v;if(f32[0]<v)return f32[0];if(f32[0]===0){u32[0]=0x80000001;return f32[0];}
     u32[0]+=f32[0]>0?-1:1;return f32[0];};
   for(const [cx,cz] of contacts){
     const x=Math.fround(cx),z=Math.fround(cz),contact=heightAt(x,z);if(contact===null)return reject();
     const centre=below(contact),boundary=Array.from({length:N},(_,j)=>{const a=j*2*Math.PI/N;return V(x+R*Math.cos(a),0,z+R*Math.sin(a));}),
       pos=[],indices=[],weld=new Map(),tolerance=1e-7;
     let centreIndex=-1,covered=0,low=Infinity,centrePieces=0;
     // Clip the ACTUAL downward-facing retained outer-wall triangles to
     // the convex shoe footprint. This preserves every real break in
     // the authored surface, unlike interpolating a few sampled rings.
     // The shallow relief makes the non-contact surface non-coplanar.
     const vertex=(v,y=v.y-relief)=>{
       const key=Math.round(v.x/tolerance)+':'+Math.round(v.z/tolerance);
       let i=weld.get(key);
       if(i===undefined){i=pos.length/3;weld.set(key,i);pos.push(v.x,y,v.z);}
       else pos[i*3+1]=Math.min(pos[i*3+1],y);
       low=Math.min(low,y);return i;
     };
     const face=(a,b,c,sign)=>{if(a===b||b===c||a===c)return;if(sign>0)indices.push(a,c,b);else indices.push(a,b,c);};
     function clip(points,a,b){
       const out=[];
       for(let i=0;i<points.length;i++){
         const p=points[i],q=points[(i+1)%points.length],u=xz(a,b,p),v=xz(a,b,q);
         if(u>=-1e-12)out.push(p);
         if((u>0&&v<0)||(u<0&&v>0))out.push(p.clone().lerp(q,u/(u-v)));
       }
       return out;
     }
     for(let i=0,n=triIndex?.count??source.count;i+2<n;i+=3){
       const a=unpack(i),b=unpack(i+1),c=unpack(i+2);
       if(xz(a,b,c)<=1e-13||Math.min(a.x,b.x,c.x)>x+R||Math.max(a.x,b.x,c.x)<x-R||
          Math.min(a.z,b.z,c.z)>z+R||Math.max(a.z,b.z,c.z)<z-R)continue;
       let poly=[a,b,c];for(let j=0;j<N&&poly.length>=3;j++)poly=clip(poly,boundary[j],boundary[(j+1)%N]);
       if(poly.length<3)continue;const sign=area(poly);
       if(Math.abs(sign)<1e-12)continue;covered+=Math.abs(sign);
       const ids=poly.map(p=>vertex(p)),pole=V(x,contact,z),
         inside=poly.every((p,j)=>xz(p,poly[(j+1)%poly.length],pole)*Math.sign(sign)>1e-12);
       if(inside){centrePieces++;centreIndex=vertex(pole,centre);for(let j=0;j<ids.length;j++)face(centreIndex,ids[j],ids[(j+1)%ids.length],sign);}
       else for(let j=1;j<ids.length-1;j++)face(ids[0],ids[j],ids[j+1],sign);
     }
     const expected=Math.abs(area(boundary));
     // A single-sheet projected partition, and one true contact face.
     // Otherwise the existing skin is unsuitable: do not invent a stand.
     if(centrePieces!==1||centreIndex<0||Math.abs(covered-expected)>expected*2e-4)return reject();
     const topCount=pos.length/3,baseY=low-.015/D.scale;
     if(!(baseY>datum+.013/D.scale))return reject();
     const edges=new Map();
     for(let j=0;j<indices.length;j+=3)for(let k=0;k<3;k++){
       const a=indices[j+k],b=indices[j+(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);
       const record=edges.get(key);if(record){if(record.n!==1||record.a!==b||record.b!==a)return reject();record.n++;}
       else edges.set(key,{a,b,n:1});
     }
     const rim=[...edges.values()].filter(e=>e.n===1),outerIDs=new Map(),degree=new Map();
     for(const e of rim)for(const i of [e.a,e.b]){
       degree.set(i,(degree.get(i)??0)+1);
       if(!outerIDs.has(i)){outerIDs.set(i,pos.length/3);pos.push(pos[i*3],baseY,pos[i*3+2]);}
     }
     if(!rim.length||[...degree.values()].some(n=>n!==2))return reject();
     const next=new Map(rim.map(e=>[e.a,e.b]));let k=rim[0].a,count=0;
     do{k=next.get(k);count++;if(k===undefined||count>rim.length)return reject();}while(k!==rim[0].a);
     if(count!==rim.length)return reject();
     const hub=pos.length/3;pos.push(x,baseY,z);
     for(const {a,b} of rim){const u=outerIDs.get(a),v=outerIDs.get(b);indices.push(b,a,u,b,u,v,hub,v,u);}
     const shape=new T.BufferGeometry();shape.setAttribute('position',new T.Float32BufferAttribute(pos,3));shape.setIndex(indices);shape.computeVertexNormals();shape.computeBoundingSphere();
     // Verify the actual Float32 top vertices against the first real
     // surface, including the quantized point of contact.
     const ring=[];
     for(let j=0;j<topCount;j++){const p=V().fromBufferAttribute(shape.attributes.position,j),surface=heightAt(p.x,p.z);if(surface===null||p.y>surface+2e-7||surface-p.y>relief+2e-6){shape.dispose();return reject();}
       ring.push(F({x:p.x,y:p.y,z:p.z,surface}));}
     const pad=mesh('circulation | fitted myocardial cradle shoe',rig,shape,shoe);
     const footH=.007/D.scale,foot=cyl('circulation | bolted cradle foot',rig,.026/D.scale,footH,steel,x,datum+footH/2,z);
     const lower=datum+footH,stem=cyl('circulation | real cradle column',rig,.010/D.scale,baseY-lower,steel,x,(baseY+lower)/2,z);
     supports.push(F({x,z,centre,centreIndex,topCount,baseY,ring:F(ring),pad,foot,stem}));
   }
   const anchor=new T.Object3D();anchor.name='circulation | physical observation centre';
   anchor.position.set(0,rig.position.y+(D.minY+D.maxY)*D.scale/2,0);root.add(anchor);
   // No light, camera, renderer, canvas, label or interaction authority is
   // created by this assembly. Only the host may attach this staged group.
   const aim=()=>anchor.getWorldPosition(V());
   const dispose=()=>{if(dead)return;dead=true;model.dispose();root.removeFromParent();for(const x of owned)x.dispose?.();owned.clear();};
   return F({root,rig,model,worktop,feet:F(feet),legs:F(legs),supports:F(supports),anchor,placement,
     getWorldAnchor:aim,prepare:o=>!dead&&model.prepare(o),intersectValve:r=>dead?null:model.intersectValve(r),dispose,narrowFov:76});
 }catch(_){return reject();}
}
return F({dimensions:D,plan,build,vacant});
});
