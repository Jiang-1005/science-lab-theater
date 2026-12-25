/* Detached native-geometry donor, not a second renderer or application.
 * A single injected canonical virtual circuit core owns every numerical answer.
 * Requires a later genuine host lease/present transaction before interactive use. */
(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceCircuitHallCompareBench=a;})(globalThis,function(){
 'use strict';
 const MODES=['series','parallel','wire'], COLORS={E:0xd74b36,R:0x207b71,S:0xb18429,W:0x37759f};
 const deepFreeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))deepFreeze(v);Object.freeze(x);}return x;};
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 function create({T,core,physical,passives,power,switches}={}){
  if(!T?.Group||!core?.preset||!core?.solve||!physical?.plan||![passives,power,switches].every(a=>typeof a?.create==='function'))throw new TypeError('Original circuit APIs required');
  let revision=0;const issued=new WeakSet();
  function frame(mode,from=null,patch={}){
   if(!MODES.includes(mode)||from!==null&&!issued.has(from))return null;
   if(!patch||Object.keys(patch).some(k=>!['volts','r1','r2','closed',...(mode==='wire'?['target']:[])].includes(k)))return null;
   const wireTarget=mode==='wire'?(own(patch,'target')?patch.target:from?.mode==='wire'?from.wireTarget:'D'):null;
   if(mode==='wire'&&!['D','E'].includes(wireTarget))return null;
   const model=core.preset(mode==='wire'?'series':mode),prior=from?.model.parts;
   if(mode==='wire')model.parts.find(p=>p.id==='R2').b=wireTarget;
   for(const x of model.parts){
    const p=prior?.find(z=>z.id===x.id&&z.t===x.t);if(!['E','R','S'].includes(x.t))continue;
    const [field,key]=x.t==='E'?['v','volts']:x.t==='S'?['closed','closed']:['r',x.id.toLowerCase()];
    const v=own(patch,key)?patch[key]:(p?p[field]:x[field]);
    if(field==='closed'?typeof v!=='boolean':!Number.isFinite(v)||(field==='v'?v<core.sourceVoltage.min||v>core.sourceVoltage.max:v<1||v>1e6))return null;
    x[field]=v;
   }
   const answer=core.solve(model),f=deepFreeze({revision:++revision,mode,model,answer,...(mode==='wire'?{wireTarget}:{})});issued.add(f);return f;
  }
  const v3=(x,y,z)=>new T.Vector3(x,y,z);
  function convex(points){
   const p=points.slice().sort((a,b)=>a.x-b.x||a.z-b.z),cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
   const half=q=>{const r=[];for(const a of q){while(r.length>1&&cross(r.at(-2),r.at(-1),a)<=1e-10)r.pop();r.push(a);}return r;};
   const ll=half(p),ur=half(p.slice().reverse());return ll.slice(0,-1).concat(ur.slice(0,-1));
  }
  function boxBounds(o){o.updateWorldMatrix(true,true);return new T.Box3().setFromObject(o,true);}
  function build(f,{scale=.070,viewPoints=[{x:18,y:11,z:0}]}={}){
   if(!issued.has(f)||!Number.isFinite(scale)||scale<=0||scale>.085||!Array.isArray(viewPoints)||viewPoints.length<1||viewPoints.length>2||viewPoints.some(eye=>!eye||![eye.x,eye.y,eye.z].every(Number.isFinite)||eye.y<=2||Math.hypot(eye.x,eye.z)<=8))return null;
   // Fixed canonical teacher bearings, not the current camera pose. Both
   // width-specific original seats can be supplied once; geometry never
   // follows live pointer/viewport changes.
   const eyes=viewPoints.map(p=>({x:p.x,y:p.y,z:p.z})),eye=eyes.reduce((a,p)=>({x:a.x+p.x/eyes.length,y:a.y+p.y/eyes.length,z:a.z+p.z/eyes.length}),{x:0,y:0,z:0});
   const model=f.model,wire=f.mode==='wire',layout=wire?{...model,parts:model.parts.map(p=>p.id==='R2'?{...p,b:'D'}:p)}:model,plan=physical.plan(layout),pass=passives.create(T),source=power.create(T),sw=switches.create(T),root=new T.Group();
   root.name='Virtual DC compare | original components';root.userData.frame=f;root.scale.setScalar(scale);
   const deck=root,materials=[],geometries=[],banks=new Map(),components=new Map(),leads=[],feet=[],labels=[],actuators=[];
   let disposed=false;const mat=(color,roughness=.62,metalness=.05)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});materials.push(m);return m;};
   const brass=mat(0xb89355,.41,.55),nylon=mat(0x3c4b48,.69,.05),ceramic=mat(0xe4e1cf,.55,0),rubber=mat(0x56655b,.84,0),plate=mat(0xf0ecdc,.78,0);
   const ink=new T.MeshBasicMaterial({color:0x26362f,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});materials.push(ink);
   const makeMesh=(name,g,m,parent,x=0,y=0,z=0)=>{geometries.push(g);const o=new T.Mesh(g,m);o.name=name;o.position.set(x,y,z);parent.add(o);return o;};
   const box=(name,w,h,d,m,parent,x,y,z)=>makeMesh(name,new T.BoxGeometry(w,h,d),m,parent,x,y,z);
   const mark=(o,tag)=>{o.userData.circuitCompare=Object.freeze(tag);return o;};
   function release(){if(disposed)return;disposed=true;root.removeFromParent();pass.dispose();source.dispose();sw.dispose();for(const a of geometries)a.dispose();for(const a of materials)a.dispose();root.clear();}
   function supportMeshes(component,names,partId){component.updateMatrixWorld(true);for(const name of names){const m=typeof name==='string'?component.getObjectByName(name):name;if(!m)throw Error('Missing original support '+partId);const b=boxBounds(m);feet.push({partId,mesh:m,kind:'original-foot',point:m.worldToLocal(v3((b.min.x+b.max.x)/2,b.min.y,(b.min.z+b.max.z)/2))});}}
   function bankFor(pin,id){
    const joins=plan.branches.filter(b=>b.part.a===id||b.part.b===id).map(b=>{
     const end=b.part.a===id?'a':'b',other=b.part.t==='W'?(end==='a'?b.b:b.a):(end==='a'?b.left:b.right);
     const dx=other.x-pin.x,dz=other.z-pin.z,r=Math.hypot(dx,dz);if(!(r>.59))throw Error('Unsupported branch geometry '+b.part.id);
     const spread=r<.8?.31:.36;
     return {branch:b.part.id,end,x:pin.x+spread*dx/r,y:pin.y,z:pin.z+spread*dz/r};
    });
    if(wire&&id==='E')joins.push({branch:'R2',end:'b',x:pin.x-.72,y:pin.y,z:pin.z-.40,spare:true});
    if(joins.length<2||joins.length>3)throw Error('Only the original preset or explicit fixed wire bank owns this site');
    for(let i=0;i<joins.length;i++)for(let j=0;j<i;j++)if(Math.hypot(joins[i].x-joins[j].x,joins[i].z-joins[j].z)<.47)throw Error('Physical sockets overlap');
    const hull=convex(joins.flatMap(q=>Array.from({length:36},(_,i)=>({x:q.x+.192*Math.cos(i*Math.PI/18),z:q.z+.192*Math.sin(i*Math.PI/18)}))));
    const shape=new T.Shape();hull.forEach((p,i)=>(i?shape.lineTo(p.x,-p.z):shape.moveTo(p.x,-p.z)));shape.closePath();
    // The reflected hull is already clockwise in the extrusion plane.
    // Counter-clockwise hole loops are required for outward solid normals
    // on each real internal bore wall, not back-facing empty-looking metal.
    for(const q of joins){const hole=new T.Path();hole.absarc(q.x,-q.z,.1286,0,Math.PI*2,false);shape.holes.push(hole);}
    const geo=new T.ExtrudeGeometry(shape,{depth:.033,bevelEnabled:false,curveSegments:32});geo.rotateX(-Math.PI/2);
    const bridge=mark(makeMesh(id+' | continuous brass bank',geo,brass,deck,0,.345,0),{kind:'bank',id});
    const sockets=[];
    for(const q of joins){
     const socket=mark(pass.terminal({color:id===model.ground?0x536375:0x217d6b}),{kind:'jack',node:id,branch:q.branch,end:q.end});deck.add(socket);
     socket.name=id+' | '+q.branch+' '+q.end+' socket';socket.position.set(q.x,0,q.z);
     const pad=makeMesh('Bored jack inlay support',new T.LatheGeometry([[.064,0],[.171,0],[.177,.004],[.177,.012],[.064,.012],[.064,0]].map(p=>new T.Vector2(...p)),32),nylon,socket);
     feet.push({partId:id,mesh:pad,kind:'socket-pad',point:v3(.12,0,0)});
     sockets.push(Object.freeze({...q,socket,pad,...(wire?{occupied:model.parts.find(p=>p.id===q.branch)?.[q.end]===id}:{})}));
    }
    const result=Object.freeze({id,bridge,sockets:Object.freeze(sockets),pin:Object.freeze({...pin})});banks.set(id,result);return result;
   }
   function socketFor(branch,end){const id=branch.part[end],b=banks.get(id),j=b.sockets.find(x=>x.branch===branch.part.id&&x.end===end);if(!j)throw Error('physical branch endpoint missing');return j;}
   function point(p){return {x:p.x,y:p.y,z:p.z};}
   function addLead(b,a,z,plugs,side,rise=null){
    const p=b.part,opts={color:wire&&p.id==='R2'&&side==='b'?0xb75b22:COLORS[p.t],rise:rise??(.17+b.clearance),plugs,bias:0,radius:.046};
    const n=mark(pass.lead(a,z,opts),{kind:'lead',branch:p.id,side});n.name=p.id+' | '+side+' lead';deck.add(n);
    if(n.userData.degenerate)throw Error('Degenerate physical lead');
    const tube=n.getObjectByName('circuit-lead-insulation');if(!tube)throw Error('No actual flexible tube');
    const g=tube.geometry,segments=g.parameters?.tubularSegments,radial=g.parameters?.radialSegments,attr=g.attributes.position;
    if(!Number.isInteger(segments)||!Number.isInteger(radial))throw Error('Original lead topology unexpectedly changed');
    const centers=[];for(let i=0;i<=segments;i++){const c=v3(0,0,0);for(let j=0;j<radial;j++){const k=i*(radial+1)+j;c.add(v3(attr.getX(k),attr.getY(k),attr.getZ(k)));}centers.push(c.divideScalar(radial));}
    const row=Object.freeze({branch:p.id,side,lead:n,tube,a:Object.freeze(point(a)),b:Object.freeze(point(z)),plugs:Object.freeze({...plugs}),centers:Object.freeze(centers)});leads.push(row);return row;
   }
   function anchor(component,p,end){
    if(p.t==='S'){const n=component.getObjectByName('terminal-'+end);if(!n)throw Error('Original knife lug missing');return n.position.clone().applyMatrix4(component.matrix);}
    const u=p.t==='E'?component.userData.anchors[end]:component.userData.contacts[end];if(!u)throw Error('Original instrument anchor missing');return v3(u.x,u.y,u.z).applyMatrix4(component.matrix);
   }
   // Current original source factory constrains glyph scale by both width
   // and height. On a long legal voltage the unused *real window* height
   // may be reclaimed by vertically stretching the same original segment
   // meshes, never by a second number, moving the panel or changing volts.
   function fitOriginalReadout(c){
    const panel=c.getObjectByName('source-recessed-setpoint-panel'),window=c.getObjectByName('source-readout-window'),digits=c.getObjectByName('source-voltage-digits');if(!panel||!window||!digits?.isInstancedMesh||digits.parent!==panel||window.parent!==panel)throw Error('Original gauge geometry missing');
    function relativeBox(o){panel.updateWorldMatrix(true,true);const inv=panel.matrixWorld.clone().invert(),b=new T.Box3(),p=v3(),mx=new T.Matrix4(),a=o.geometry.attributes.position,n=o.isInstancedMesh?o.count:1;for(let j=0;j<n;j++){const m=inv.clone().multiply(o.matrixWorld);if(o.isInstancedMesh){o.getMatrixAt(j,mx);m.multiply(mx);}for(let i=0;i<a.count;i++){p.set(a.getX(i),a.getY(i),a.getZ(i)).applyMatrix4(m);b.expandByPoint(p);}}return b;}
    const w=relativeBox(window),old=relativeBox(digits),h=w.max.y-w.min.y,dh=old.max.y-old.min.y;
    if(!(h>0&&dh>0))throw Error('Original gauge has no physical area');
    const target=.80*h;if(dh<target){const top=w.max.y-.035*h,bottom=w.min.y+.035*h,limit=Math.min(old.max.y>0?top/old.max.y:Infinity,old.min.y<0?bottom/old.min.y:Infinity);digits.scale.y*=Math.max(1,Math.min(target/dh,limit));digits.updateMatrix();panel.updateWorldMatrix(true,true);}
    const after=relativeBox(digits);if(after.min.x<w.min.x-1e-7||after.max.x>w.max.x+1e-7||after.min.y<w.min.y-1e-7||after.max.y>w.max.y+1e-7)throw Error('Source digit escapes original gauge face');
    digits.userData.originalGaugeFit=Object.freeze({windowHeight:h,oldHeight:dh,shownHeight:after.max.y-after.min.y});
   }
   function mountComponent(b){
    const p=b.part,c=mark(p.t==='E'?source.source(b.length,{volts:p.v,readoutSide:'rear'}):p.t==='R'?pass.resistor(b.length,{ohms:p.r}):sw.switchPart(b.length,{closed:p.closed}),{kind:'component',id:p.id});
    c.name=p.id+' | original compare component';deck.add(c);c.position.set(b.mid.x,0,b.mid.z);c.rotation.y=b.yaw;c.updateMatrix();if(p.t==='E')fitOriginalReadout(c);
    if(p.t==='E'||p.t==='S'){
     const originals=[];c.traverse(n=>{if(n.isMesh&&(p.t==='E'?n.name==='source-compliant-foot':n.name.startsWith('rubber-foot-')))originals.push(n);});
     if(originals.length!==4)throw Error('Original four feet not found');
     // Measured bottom of original geometry, not a nominal foot offset.
     const ys=originals.map(n=>boxBounds(n).min.y/scale);const ymin=Math.min(...ys);
     if(Math.max(...ys)-ymin>1e-6||Math.abs(ymin)>.003)throw Error('Original feet not coplanar');
     c.position.y=-ymin;c.updateMatrix();c.updateMatrixWorld(true);supportMeshes(c,originals,p.id);
    }else{
     // Original resistor is an axial body on bare wire ends. Two real
     // insulating pads support the constant-radius ceramic, at the actual
     // lowest facet; they are geometric (not an extra electrical branch).
     const body=c.getObjectByName('circuit-resistor-ceramic'),bb=boxBounds(body),r=Math.min(.186,b.length*.166),span=Math.min(b.length*.69,1.08);if(!body)throw Error('Original ceramic missing');
     const bottom=bb.min.y/scale;if(Math.abs(bottom-(.42-r))>1e-4)throw Error('Ceramic support datum changed');
     for(const side of [-1,1]){const x=side*span*.23,foot=box('Insulating resistor seated base',.21,.035,.36,ceramic,c,x,.0175,0),pad=box('Insulating resistor contact pad',.11,bottom-.035,.12,rubber,c,x,(bottom+.035)/2,0);feet.push({partId:p.id,mesh:foot,kind:'resistor-base',point:v3(0,-.0175,0),contact:pad,ceramic:body});}
    }
    c.updateMatrix();components.set(p.id,c);
    c.traverse(n=>{if(n.isMesh&&n.userData.knifeActuator){mark(n,{kind:'switch',id:p.id});actuators.push(n);}});
    const a=anchor(c,p,'a'),z=anchor(c,p,'b');return {a,z,c};
   }
   // Raised geometrical glyphs on a real insulating label block; no Sprite
   // or camera-facing label that can pass through other instruments.
   const glyphs={A:[[0,0,.5,1],[.5,1,1,0],[.2,.4,.8,.4]],B:[[0,0,0,1],[0,1,.72,1],[.72,1,1,.75],[1,.75,.72,.5],[.72,.5,0,.5],[.72,.5,1,.25],[1,.25,.72,0],[.72,0,0,0]],C:[[1,1,.2,1],[.2,1,0,.8],[0,.8,0,.2],[0,.2,.2,0],[.2,0,1,0]],D:[[0,0,0,1],[0,1,.68,1],[.68,1,1,.76],[1,.76,1,.24],[1,.24,.68,0],[.68,0,0,0]],E:[[1,1,0,1],[0,1,0,0],[0,.5,.83,.5],[0,0,1,0]],F:[[0,0,0,1],[0,1,1,1],[0,.5,.83,.5]],G:[[1,1,.2,1],[.2,1,0,.8],[0,.8,0,.2],[0,.2,.2,0],[.2,0,1,0],[1,0,1,.5],[1,.5,.55,.5]]};
   let labelComponentBounds=null;
   const labelDims={width:.72,depth:.52,low:.065,rise:.55};
   const plateRadius=Math.hypot(labelDims.width,labelDims.depth)/2;
   function labelSite(bank){
    // Place raised readable real faces on the actual free support surface.
    // A local visual pose is merely a geometry input, not a camera setter.
    const p=bank.pin,candidates=[];
    for(const radius of [.70,.86,1.04,1.22,1.40])for(let i=0;i<32;i++){
     const theta=i*Math.PI/16,x=p.x+radius*Math.cos(theta),z=p.z+radius*Math.sin(theta),yaw=Math.atan2(eye.x-x,eye.z-z);
     const dx=Math.abs(Math.cos(yaw))*labelDims.width/2+Math.abs(Math.sin(yaw))*labelDims.depth/2,dz=Math.abs(Math.sin(yaw))*labelDims.width/2+Math.abs(Math.cos(yaw))*labelDims.depth/2;
     if(Math.abs(x)+dx>1.21/(2*scale)-.13||Math.abs(z)+dz>.525/(2*scale)-.13)continue;
     let clearance=Infinity;for(const b of banks.values())for(const j of b.sockets)clearance=Math.min(clearance,Math.hypot(j.x-x,j.z-z)-.214-plateRadius);
     for(const l of leads)for(const q of l.centers)clearance=Math.min(clearance,Math.hypot(q.x-x,q.z-z)-.064-plateRadius);
     for(const q of labels)clearance=Math.min(clearance,Math.hypot(q.block.position.x-x,q.block.position.z-z)-2*plateRadius);
     for(const bb of labelComponentBounds)clearance=Math.min(clearance,Math.hypot(Math.max(bb.min.x/scale-x,0,x-bb.max.x/scale),Math.max(bb.min.z/scale-z,0,z-bb.max.z/scale))-plateRadius);
     if(clearance>.04)candidates.push({x,z,yaw,score:clearance-.16*(radius-.70)+.12*Math.cos(theta-Math.atan2(eye.z-p.z,eye.x-p.x)),clearance});
    }
    const all=[];root.traverseVisible(n=>{if(n.isMesh&&n.material?.visible!==false)all.push(n);});root.updateMatrixWorld(true);
    // Prevent new signs that are hidden behind original instruments in
    // the nominated host observation bearing. This is geometry only.
    const ray=new T.Raycaster(),origins=eyes.map(p=>root.localToWorld(v3(p.x,p.y,p.z)));
    for(const site of candidates.sort((a,b)=>b.score-a.score)){
     const {x,z,yaw}=site,theta=Math.atan2(labelDims.rise,labelDims.depth),y=labelDims.low+labelDims.rise/2,fg=new T.Matrix4().compose(v3(x,y,z),new T.Quaternion().setFromAxisAngle(v3(0,1,0),yaw).multiply(new T.Quaternion().setFromAxisAngle(v3(1,0,0),theta)),v3(1,1,1));
     let clear=true;
     outer:for(const origin of origins)for(const [u,v] of [[0,0],[-.21,-.29],[-.21,.29],[.21,-.29],[.21,.29]]){
      const target=root.localToWorld(v3(u,.012,v).applyMatrix4(fg)),delta=target.clone().sub(origin);ray.set(origin,delta.clone().normalize());ray.near=.001;ray.far=Math.max(.001,delta.length()-.001);
      if(ray.intersectObjects(all,false).some(h=>h.object.material?.transparent!==true)){clear=false;break outer;}
     }
     if(clear)return site;
    }
    return null;
   }
   function label(bank){
    const site=labelSite(bank);if(!site)throw Error('No visible physical label site '+bank.id);
    const {x,z,yaw}=site,{width:w,depth:d,low:h,rise:rise}=labelDims;
    const coords=[[-w/2,0,-d/2],[w/2,0,-d/2],[w/2,0,d/2],[-w/2,0,d/2],[-w/2,h+rise,-d/2],[w/2,h+rise,-d/2],[w/2,h,d/2],[-w/2,h,d/2]];
    const faces=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]];
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(faces.flatMap(([a,b,c,d])=>[a,b,c,a,c,d].flatMap(k=>coords[k])),3));g.computeVertexNormals();
    const block=makeMesh(bank.id+' | sloped insulating label on inlay',g,plate,deck,x,0,z);block.rotation.y=yaw;
    const marking=new T.Group();marking.name=bank.id+' | actual node identification';marking.position.set(0,h+rise/2,0);marking.rotation.x=Math.atan2(rise,d);block.add(marking);
    const powerPart=model.parts.find(p=>p.t==='E'),sign=bank.id===powerPart.a?'+':bank.id===powerPart.b?'−':null;
    const width=sign?.30:.48,height=.60,strokes=[],signStrokes=[],shift=sign?-.159:0;
    function engrave(name,ax,az,bx,bz,size,collection){const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);const q=box(name,size,.009,len+.022,ink,marking,(ax+bx)/2,.0035,(az+bz)/2);q.rotation.y=Math.atan2(dx,dz);strokes.push(q);collection?.push(q);return q;}
    for(const [u,v,s,t] of glyphs[bank.id])engrave('Engraved node '+bank.id,(u-.5)*width+shift,(.5-v)*height,(s-.5)*width+shift,(.5-t)*height,.060);
    // Independent larger polarity marks are cut on the same real node
    // placard; roles are exactly the original source endpoints, not a UI
    // guessing sign from the source current direction. Original source
    // terminal ink remains intact on the original physical component.
    if(sign){engrave('Node '+bank.id+' polarity '+sign,.037,0,.301,0,.065,signStrokes);if(sign==='+')engrave('Node '+bank.id+' polarity vertical',.169,-.215,.169,.215,.065,signStrokes);}
    mark(block,{kind:'label',id:bank.id,polarity:sign});mark(marking,{kind:'label-glyph',id:bank.id,polarity:sign});labels.push({id:bank.id,block,marking,strokes:Object.freeze(strokes),sign,signStrokes:Object.freeze(signStrokes),site});feet.push({partId:bank.id,mesh:block,kind:'label-base',point:v3(0,0,0)});
   }
   try{
    for(const [id,p] of plan.pins)bankFor(p,id);
    let alternate=null;
    for(const b of plan.branches){const a=socketFor(b,'a'),z=socketFor(b,'b');if(b.part.t==='W')addLead(b,a,z,{a:true,b:true},'continuous');else{const c=mountComponent(b);addLead(b,a,c.a,{a:true},'a');if(wire&&b.part.id==='R2'){
      const e=banks.get('E').sockets.find(j=>j.branch==='R2'&&j.end==='b'&&j.spare===true);
      if(!e)throw Error('Missing real spare return jack');
      const dLead=addLead(b,c.z,z,{b:true},'b'),eLead=addLead(b,c.z,e,{b:true},'b',.57);
      alternate=f.wireTarget==='D'?eLead:dLead;
    }else addLead(b,c.z,z,{b:true},'b');}}
    labelComponentBounds=[...components.values()].map(boxBounds);
    for(const b of banks.values())label(b);
    // Both candidate routes reserve real label sight and clearance only
    // during off-tree construction; exactly the submitted route remains.
    if(alternate){alternate.lead.removeFromParent();leads.splice(leads.indexOf(alternate),1);}
    if(!actuators.length||!components.has('E1'))throw Error('Real original actuators missing');
    return Object.freeze({root,frame:f,scale,banks,components,leads:Object.freeze(leads),feet:Object.freeze(feet),labels:Object.freeze(labels),actuators:Object.freeze(actuators),dispose:release});
   }catch(e){release();throw e;}
  }
  return Object.freeze({frame,build});
 }
 return Object.freeze({create});
});
