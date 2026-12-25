/* Fifth physical table only. No controls, entry, catalogue or route.
 * The later station adapter must explicitly own the actual rendered bench.
 */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.SciencePendulumHallMount=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),shown=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;};
const belongs=(o,a)=>{for(let p=o;p;p=p.parent)if(p===a)return true;return false;};
const hallOf=o=>{for(let p=o;p;p=p.parent)if(p.name==='physics pavilion')return p;return null;};
function install({T,scene,prism,lens,circuit,buoy,benchFactory,core,donor,tableFactory,renderer,canvas,root,scope,radius=.38}={}){
 const peers=[prism,lens,circuit?.station,buoy?.station],hall=hallOf(prism?.stage?.root),old=prism?.door,d=root?.ownerDocument;
 if(!hall||!d||!belongs(hall,scene)||!benchFactory?.build||typeof scope!=='function'||!Array.isArray(old?.rects)||
 peers.some(r=>hallOf(r?.stage?.root)!==hall||hallOf(r?.anchor)!==hall||r.door!==old||!shown(r.stage.root)||!shown(r.anchor)))return null;
 let station=null,door=null,bench=null,dead=false;
 const refs=peers.map(r=>({r,body:r.stage.root,anchor:r.anchor,parent:r.stage.root.parent,anchorParent:r.anchor.parent}));
 const rect=o=>{const b=o?.getBoundingClientRect?.();return b&&[b.left,b.top,b.width,b.height].every(Number.isFinite)&&b.width>0&&b.height>0?{left:b.left,top:b.top,width:b.width,height:b.height,right:b.left+b.width,bottom:b.top+b.height}:null;};
 function common(){const hull=prism?.door;return !dead&&!!door&&station?.door===hull&&bench?.mounted()&&
   hull?.toWorld===door.toWorld&&hull.toLocal===door.toLocal&&hull.classify===door.classify&&Array.isArray(hull.rects)&&
   door.rects.every(a=>hull.rects.some(b=>b.minX<=a.minX+1e-9&&b.maxX>=a.maxX-1e-9&&b.minZ<=a.minZ+1e-9&&b.maxZ>=a.maxZ-1e-9))&&
   refs.every(a=>a.r.door===hull&&a.r.stage.root===a.body&&a.r.anchor===a.anchor&&a.body.parent===a.parent&&a.anchor.parent===a.anchorParent&&belongs(a.body,scene)&&belongs(a.anchor,scene));}
 function eligible(){const s=scope(),panel=station?.controls?.element;return !!station&&common()&&!!panel&&!panel.hidden&&panel.isConnected!==false&&
   s.room===station&&s.atBench&&s.inRoom&&!s.busy&&!s.traveling&&!s.hidden&&!s.drag&&!s.screenDrag&&!s.inspection&&!s.optical&&!s.moving&&s.focused!==false&&s.renderer===renderer&&s.scene===scene;}
 function area(){
   if(!eligible()||root.hidden||canvas.hidden||root.isConnected===false||canvas.isConnected===false)return null;
   const panel=station.controls.element,win=d.defaultView,vv=win?.visualViewport;if(vv&&(vv.scale!==1||vv.offsetLeft||vv.offsetTop))return null;
   for(const n of [root,canvas,panel]){const s=win?.getComputedStyle?.(n);if(s&&(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0))return null;}
   const r=rect(root),c=rect(canvas),p=rect(panel),bar=rect(root.parentElement?.querySelector('.topbar')),gl=renderer.getContext?.();
   if(!r||!c||!p||!bar||!gl||r.left!==c.left||r.top!==c.top||r.width!==c.width||r.height!==c.height||r.width<280||r.height<260)return null;
   return {r,p,bar,key:[r.left,r.top,r.width,r.height,p.left,p.top,p.width,p.height,bar.left,bar.top,bar.width,bar.height,canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].join('|')};}
 const ray=new T.Raycaster(),solid=m=>m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.colorWrite!==false;
 function observe(eye,model){const s=area();if(!s)return false;
   for(const k of ['A','B']){const bob=model.anchors[k],world=bob.getWorldPosition(new T.Vector3()),p=world.clone().project(eye);
     if(!shown(bob)||Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>=1)return false;
     const x=s.r.left+(1+p.x)*s.r.width/2,y=s.r.top+(1-p.y)*s.r.height/2;
     if([s.p,s.bar].some(b=>x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom))return false;
     if(typeof d.elementFromPoint==='function'){const hit=d.elementFromPoint(x,y);if(hit!==root&&hit!==canvas)return false;}
     ray.setFromCamera({x:p.x,y:p.y},eye);ray.near=eye.near;ray.far=Math.min(eye.far,world.clone().sub(ray.ray.origin).dot(ray.ray.direction)+.12);
     const hit=ray.intersectObject(hall,true).find(h=>shown(h.object)&&solid(Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material));
     if(!hit||!belongs(hit.object,bob))return false;
   }return true;}
 try{
 bench=benchFactory.build({T,hall,scene,door:old,core,donor,tableFactory,renderer,canvas,document:d,surface:area,eligible,observe});if(!bench)return null;
 door=freeze({...old,rects:freeze([...old.rects,bench.footprint])});
 const free=p=>!!p&&door.classify(p)==='inside'&&!door.rects.some(a=>p.x>a.minX-radius-.04+1e-8&&p.x<a.maxX+radius+.04-1e-8&&p.z>a.minZ-radius-.04+1e-8&&p.z<a.maxZ+radius+.04-1e-8);
 if(!free(bench.seat)||peers.some(r=>!free(r.view))){bench.dispose();return null;}
 const anchor=bench.anchor,aim=()=>anchor.getWorldPosition(new T.Vector3()),stage=freeze({root:bench.table.root,anchor,getWorldAnchor:aim});
 station={name:prism.name,stationId:'physics-pendulum',labName:'单摆周期',stage,anchor,door,view:bench.seat,benchReach:p=>dist(p,bench.seat)<.43,narrowFov:79,
   get pitch(){const a=aim();return Math.atan2(a.y-1.65,dist(a,bench.seat));},approach:[],stationObject:bench.table.root,transactionalTransfer:true,controls:null,cancelBenchAction:()=>bench.revoke()};
 for(const r of peers)r.door=door;
 function dispose(){if(dead)return false;dead=true;const hull=station.door;
   if(hull===door){for(const r of peers)if(r.door===door)r.door=old;}
   else if(hull?.rects?.includes(bench.footprint)&&hull.toWorld===old.toWorld&&refs.every(a=>a.r.door===hull)){
     const rest=freeze({...hull,rects:freeze(hull.rects.filter(r=>r!==bench.footprint))});for(const r of peers)r.door=rest;
   }
   bench.dispose();return true;}
 return freeze({station,bench,get door(){return station.door;},common,eligible,dispose});
 }catch(error){for(const r of peers)if(r.door===door)r.door=old;bench?.dispose();throw error;}
}
return freeze({install});
});
