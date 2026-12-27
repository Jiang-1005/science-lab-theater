/* Pure shared donor extracted from exact original exhibits/molecules.html
 * source SHA256 35fc7df3ab9f386c5896ad949d0a183546d9fb83591f5afa41143cf8d584ffe6.
 * Keep the angle-reference geometry synchronized with the standalone page. Schematic VSEPR models only;
 * electron-domain regions, sizes and dipole arrows are not measured densities.
 * No renderer, scene, UI, clock, external resource or laboratory procedure.
 */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MoleculeExhibitApparatus=api;})(globalThis,function(){'use strict';
const DATA = {
  H2O:{name:'水',formula:'H₂O',center:'O',outer:'H',n:2,pairs:2,angle:104.5,angleName:'H—O—H',shape:'V 形',domain:'四面体',type:'AX₂E₂',pole:'有极性',polarity:'两个 O—H 键的偶极成角度，不能完全抵消。',end:'只连 O 和两个 H：V 形。'},
  CO2:{name:'二氧化碳',formula:'CO₂',center:'C',outer:'O',n:2,pairs:0,angle:180,angleName:'O＝C＝O',shape:'直线形',domain:'直线',type:'AX₂',pole:'非极性',polarity:'两个相同的 C＝O 键偶极等大反向，彼此抵消。',end:'只连 C 和两个 O：直线形。'},
  NH3:{name:'氨',formula:'NH₃',center:'N',outer:'H',n:3,pairs:1,angle:107,angleName:'H—N—H',shape:'三角锥形',domain:'四面体',type:'AX₃E',pole:'有极性',polarity:'三个 N—H 键的偶极在锥轴方向保有合分量。',end:'N 在三个 H 构成的底面之外：三角锥形。'},
  CH4:{name:'甲烷',formula:'CH₄',center:'C',outer:'H',n:4,pairs:0,angle:109.5,angleName:'H—C—H',shape:'正四面体形',domain:'四面体',type:'AX₄',pole:'非极性',polarity:'四个等价的 C—H 键正四面体对称，偶极抵消。',end:'四个 H 构成正四面体，C 在中心。'}
};
const atomColors={H:0xe4ece8,C:0x3b4c60,N:0x2e60ad,O:0xc74536}, filledAtomRadius=Object.freeze({O:.79,C:.83,H:.60,N:.82});
// These are schematic electron-domain envelopes, not measured orbital densities.
const pairShell=Object.freeze({center:1.03,radial:.30,axial:.54});
const singleBondRadius=.092, cueHead={length:.16,width:.13}, dipoleInk={bond:0x956223,left:0x1d7166,right:0xa05237};
// Both renderers depict this same schematic silhouette; these are not
// empirical atomic radii. Otherwise a renderer loss changes the overlap.
const atomRadius=(symbol,center,filled)=>filled?filledAtomRadius[symbol]:(center?.47:symbol==='H'?.295:.38);
// Keep every guide endpoint outside the actual terminal atom, using
// one reach for all directions of the same reference framework. An endpoint
// buried in H would disappear just like one buried in the terminal oxygen.
// The clearance is for the teaching guide, not a measured orbital or bond length.
const domainTipRadius=.038;
function domainReach(key,filled){
  const bond=filled?1.02:(key==='CO2'?1.41:1.38);
  return bond+atomRadius(DATA[key].outer,false,filled)+domainTipRadius+.040;
}
const rad=Math.PI/180, clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function directions(k) {
  const d=DATA[k], angle=(k==='CH4'?Math.acos(-1/3):d.angle*rad)/2, a=Math.sin(angle),b=Math.cos(angle),ds=[[-a,-b,0],[a,-b,0]];
  if (k==='CO2') return [[-1,0,0],[1,0,0]];
  if (k==='H2O') return ds.concat([[0,1/Math.sqrt(3),Math.sqrt(2/3)],[0,1/Math.sqrt(3),-Math.sqrt(2/3)]]);
  const y=-Math.cos(angle*2)/b, z=Math.sqrt(1-y*y);
  ds.push([0,y,-z]);
  if (k==='CH4') ds.push([0,y,z]);
  else { const norm=Math.hypot(2*b-y,z); ds.push([0,(2*b-y)/norm,z/norm]) }
  return ds;
}
// A chemical direction cue sits beside the original bond, not inside an
// opaque atom. The two end-on tetrahedral bonds use opposite shoulders,
// so the fixed classroom view does not stack two real directions.
function bondCue([x,y,z],filled){
  const side=Math.sign(x||z),projected=Math.hypot(x,y);
  const space=side*(filled?.73:.38+.39*Math.abs(z))/projected;
  // Lift into the other normal of the bond. Otherwise a sideways cue
  // disappears behind its own rod when the model is turned underneath.
  const lift=z<0?.16:z>0?0:.175, correction=z*lift/projected;
  const end=t=>[x*(t-correction)-y*space,y*(t-correction)+x*space,z*t+projected*lift];
  return [end(1.24),end(.54)];
}
function angleReference(ds,filled,key){
  // Only the built-in bond pair has known shaft sizes. The two-argument
  // direction probe can also measure lone pairs and needs straight marks.
  const collar=!filled&&key? (key==='CO2'?.105+.059:singleBondRadius)+.05 : 0;
  const u=ds[0],v=ds[1],dot=clamp(u.reduce((n,x,i)=>n+x*v[i],0),-1,1),theta=Math.acos(dot);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const n=cross(u,v),len=Math.hypot(...n),normal=len>1e-8?n.map(x=>x/len):[0,0,1],
    tangent=cross(normal,u),R=filled?1.865:collar?.90:1.07;
  // Space-filled terminal spheres previously swallowed both radial marks.
  // Seat the same centre-angle arc and its short end marks outside their
  // silhouettes, just beside the existing domain vertices. All remain within
  // the original paired 1.92601-radius envelope; no screen-space override.
  const lift=collar||(filled?.075:.045),markIn=filled?.025:.115,markOut=filled?.042:.12;
  const at=(dir,r)=>dir.map((x,i)=>r*x+lift*normal[i]);
  const line=[];
  for(let j=0;j<=32;j++){
    const a=theta*j/32;
    line.push(at(u.map((x,i)=>x*Math.cos(a)+tangent[i]*Math.sin(a)),R));
  }
  return [{id:'arc',r:.024,p:line},...[u,v].map((dir,i)=>{
    const id=i?'end':'start',r=.017;
    if(!collar)return {id,r,p:[at(dir,R-markIn),at(dir,R+markOut)]};
    // A transverse loop surrounds both rails of a double bond. Its first
    // point seats the arc on the shaft axis in projection, even from behind.
    const side=cross(normal,dir),p=[];
    for(let j=0;j<24;j++){
      const a=2*Math.PI*j/24;
      p.push(dir.map((x,k)=>R*x+collar*(normal[k]*Math.cos(a)+side[k]*Math.sin(a))));
    }
    p.push(p[0]);
    return {id,r,p};
  })];
}

for(const d of Object.values(DATA))Object.freeze(d);Object.freeze(DATA);
const KEYS=Object.freeze(Object.keys(DATA));
const defaults=Object.freeze({keys:Object.freeze(['H2O','CO2']),showPairs:true,showAngle:true,showDomains:false,showDipole:false,filled:false,quiz:false,choice:null});
const bools=Object.freeze(['showPairs','showAngle','showDomains','showDipole','filled','quiz']);
function solve(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=> !['keys',...bools,'choice'].includes(k)))return null;
 const raw={...defaults,...input},keys=raw.keys;
 if(!Array.isArray(keys)||keys.length!==2||keys.some(k=>!Object.hasOwn(DATA,k))||bools.some(k=>typeof raw[k]!=='boolean')||
    ![null,2,3,4].includes(raw.choice)||!raw.quiz&&raw.choice!==null||raw.quiz&&keys[0]===keys[1]||
    raw.filled&&raw.showDipole&&keys.some(k=>k==='NH3'||k==='CH4'))return null;
 return Object.freeze({...raw,keys:Object.freeze(keys.slice())});
}
function reduce(current,action,value){
 const s=solve(current);if(!s)return null;
 if(action==='reset')return solve(defaults);
 let raw={...s,keys:s.keys.slice()};
 if(action==='preset'||action==='select'){
   const keys=action==='preset'?value: Array.isArray(value)&&[0,1].includes(value[0])?raw.keys.map((k,i)=>i===value[0]?value[1]:k):null;
   if(!Array.isArray(keys)||keys.length!==2||keys.some(k=>!Object.hasOwn(DATA,k)))return null;
   raw.keys=keys;raw.quiz=false;raw.choice=null;if(raw.filled&&keys.some(k=>k==='NH3'||k==='CH4'))raw.showDipole=false;
 }else if(bools.includes(action)&&action!=='quiz'){
   raw[action]=!raw[action];if(raw.keys.some(k=>k==='NH3'||k==='CH4')){
     if(action==='showDipole'&&raw.showDipole)raw.filled=false;
     if(action==='filled'&&raw.filled)raw.showDipole=false;
   }
 }else if(action==='quiz'){
   if(!raw.quiz&&raw.keys[0]===raw.keys[1])return null;
   raw.quiz=!raw.quiz;raw.choice=null;
 }else if(action==='choice'){
   if(!raw.quiz||raw.choice!==null||![2,3,4].includes(value))return null;raw.choice=value;
 }else return null;
 return solve(raw);
}
function readings(s,side){const q=solve(s);if(!q||![0,1].includes(side))return null;
 const key=q.keys[side],d=DATA[key],hidden=q.quiz&&side===1&&q.choice===null,showAngle=q.showAngle&&!hidden,co2Local=key==='CO2'&&q.showDipole&&!hidden;
 return Object.freeze({key,formula:d.formula,name:d.name,center:d.center,hidden,showAngle,angle:showAngle?d.angle:null,angleName:showAngle?d.angleName:'',
  shape:hidden?'':d.shape,domain:hidden?'':d.domain,type:hidden?'':d.type,count:hidden?null:d.n,pairs:hidden?null:d.pairs,total:hidden?null:d.n+d.pairs,
  polarity:hidden?'':d.pole,reason:hidden?'':d.polarity,co2Local,netZero:co2Local});
}

function buildApparatus(THREE,parent,{side=0,document,Orbit}={}){
 if(!THREE?.Group||!parent?.isObject3D||![0,1].includes(side)||!document?.createElement||!Orbit?.apply)return null;
 const v={group:new THREE.Group(),guides:{replaceChildren(){}},labels:[]},views=[];views[side]=v;
 v.group.name='molecule-solid-model';v.group.rotation.order='YXZ';parent.add(v.group);
 let state=solve(defaults),dead=false,signature=null;
 // Original projected annotation anchors, without the independent page's
 // DOM layer. A later host may render these semantically anchored labels;
 // element and CO2 charge ink is already on the exact actual atom meshes.
 function marker(v,kind,content,pos,r=0,body=null){
   const el={textContent:content,style:{}};v.labels.push({node:el,pos,r,kind,body});return el;
 }
function mesh(v,geom,color,options={}){
  const {role='reference',...appearance}=options;
  const solid=role==='atom'||role==='bond';
  const mat=solid?new THREE.MeshPhysicalMaterial({color,roughness:role==='bond'?.37:.43,
    metalness:role==='bond'?.38:.025,clearcoat:role==='bond'?.13:.12,clearcoatRoughness:.54,
    specularIntensity:role==='bond'?.64:.55,depthTest:true,depthWrite:true}):
    new THREE.MeshBasicMaterial({color,transparent:true,opacity:.72,depthTest:true,depthWrite:false,
      toneMapped:false,...appearance});
  const object=new THREE.Mesh(geom,mat);object.name='molecule-'+role;
  object.userData={role,annotation:!solid};
  v.group.add(object);
  if(solid)(v.opaqueBodies||(v.opaqueBodies=[])).push(object);
  return object;
}
function ball(v,p,r,color,opts={}){const o=mesh(v,new THREE.SphereGeometry(r,38,28),color,opts);o.position.copy(p);return o}
function cord(v,p,q,r,color){
  const delta=q.clone().sub(p);const len=delta.length();
  if(len<1e-4)return;
  const o=mesh(v,new THREE.CylinderGeometry(r,r,len,18),color,{role:'bond'});
  o.position.lerpVectors(p,q,.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());return o;
}
function path(v,ps,color,radius=.018,opacity=1,bias=6) {
  const closed=ps.length>2&&ps[0].equals(ps[ps.length-1]);
  const spine=new THREE.CatmullRomCurve3(closed?ps.slice(0,-1):ps,closed,'centripetal');
  const o=new THREE.Mesh(new THREE.TubeGeometry(spine,Math.max(12,spine.points.length*2),radius,7,closed),
    new THREE.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthTest:true,depthWrite:false,toneMapped:false}));
  o.name='molecule-reference-line';o.userData.annotation=true;o.renderOrder=bias;v.group.add(o);return o;
}
function arrow(v,p,q,color,plus=false) {
  const delta=q.clone().sub(p),len=delta.length();if(len<.07)return;
  const a=new THREE.ArrowHelper(delta.clone().normalize(),p,len,color,Math.min(cueHead.length,len/2),cueHead.width);
  a.line.geometry=a.line.geometry.clone();a.cone.geometry=a.cone.geometry.clone();
  v.group.add(a);
  if(plus){
    const across=delta.clone().cross(new THREE.Vector3(0,0,1)).normalize().multiplyScalar(.067);
    path(v,[p.clone().sub(across),p.clone().add(across)],color,.012);
  }
}
const co2ChargeTextures=new Map();
function co2ChargeTexture(sym,charge){
  if(co2ChargeTextures.has(sym))return co2ChargeTextures.get(sym);
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=192;
  const ctx=canvas.getContext?.('2d');if(!ctx)return null;
  ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle='#fff';
  ctx.font='bold 132px Arial,sans-serif';ctx.fillText(sym,71,105);
  ctx.font='bold 91px Arial,sans-serif';ctx.fillText('δ'+charge,184,84);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  co2ChargeTextures.set(sym,texture);return texture;
}
function markCo2Surface(v,atom,sym,r,charge){
  const tex=co2ChargeTexture(sym,charge);if(!tex)return false;
  // Print on precisely the owner's rendered triangles. A raised curved
  // decal can project part of a rear oxygen label onto a nearer carbon (or
  // vice versa) where two space-filling spheres meet. Equal-depth fragments
  // belong to a visible physical surface; no displaced ink or floating tag.
  const geom=atom.geometry.clone();
  const ink=new THREE.Mesh(geom,new THREE.MeshBasicMaterial({
    map:tex,transparent:true,depthTest:true,depthFunc:THREE.EqualDepth,
    depthWrite:false,toneMapped:false,alphaTest:.02
  }));
  ink.name='molecule-partial-charge-ink';
  ink.userData={charge,annotation:true,inkWidth:r*1.66,inkHeight:r*1.02};
  atom.add(ink);v.chargeInk.push(ink);return true;
}
const elementTextures=new Map();
function markElementSurface(v,atom,sym){
  let tex=elementTextures.get(sym);
  if(!tex){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=160;
    const ctx=canvas.getContext?.('2d');if(!ctx)return false;
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 112px Arial,sans-serif';
    ctx.fillStyle=sym==='H'?'#20364b':'#fff';ctx.fillText(sym,80,80);
    tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;elementTextures.set(sym,tex);
  }
  // The element identity belongs to its own sphere, not to a screen-space
  // span visible merely because its centre happens to miss a nearer body.
  // Use the same equal-depth physical ink contract as the CO₂ charge print.
  const ink=new THREE.Mesh(atom.geometry.clone(),new THREE.MeshBasicMaterial({
    map:tex,transparent:true,depthTest:true,depthFunc:THREE.EqualDepth,
    depthWrite:false,toneMapped:false,alphaTest:.02
  }));
  ink.name='molecule-element-ink';ink.userData={element:sym,annotation:true};
  atom.add(ink);v.elementInk.push(ink);return true;
}
// One reference geometry for the actual instrument and its WebGL-less
// projection. Use the angle between the original nuclear directions (the
// classroom label is rounded), including the exact straight CO₂ case.
function addArc(v,d,ds){
  const color=v===views[1]?0xaa5533:0x257066;
  for(const {id,r,p} of angleReference(ds.map(u=>u.toArray()),state.filled,v.key)){
    const mark=path(v,p.map(q=>new THREE.Vector3(...q)),color,r,.96);
    mark.userData.anglePart=id;
  }
}
function rebuildSolid(v){
  const k=v.key,d=DATA[k],hide=state.quiz&&v===views[1]&&state.choice===null,
    co2Local=k==='CO2'&&state.showDipole&&!hide;
  v.guides.replaceChildren();v.labels=[];v.opaqueBodies=[];v.chargeInk=[];v.elementInk=[];v.pairRims=[];
  v.group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose()});v.group.clear();
  const ds=directions(k).map(a=>new THREE.Vector3(...a)),zero=new THREE.Vector3();
  const length=state.filled?1.02:(k==='CO2'?1.41:1.38);
  if(state.showDomains&&!hide){
    const verts=ds.map(u=>u.clone().multiplyScalar(domainReach(k,state.filled)));
    for(let i=0;i<verts.length;i++)for(let j=0;j<i;j++){
      const geom=new THREE.BufferGeometry().setFromPoints([verts[i],verts[j]]);
      const edge=new THREE.Line(geom,new THREE.LineDashedMaterial({color:0x6584ae,dashSize:.085,gapSize:.063,transparent:true,opacity:.56,depthTest:true,depthWrite:false,toneMapped:false}));edge.computeLineDistances();edge.renderOrder=3;v.group.add(edge);
    }
    verts.forEach((p,i)=>ball(v,p,domainTipRadius,i>=d.n?0xb67d32:0x507eac,{role:'domain-vertex',opacity:.62}));
  }
  const atom=(p,sym,center)=>{
    const r=atomRadius(sym,center,state.filled);
    const body=ball(v,p,r,atomColors[sym],{role:'atom'});
    body.userData.element=sym;body.userData.center=center;
    if(!co2Local||!markCo2Surface(v,body,sym,r,center?'+':'−')){
      const label=marker(v,'symbol',sym,p,r,body);
      // Preserve the existing label semantics and centre visibility state;
      // only the successful physically seated print takes over its pixels.
      if(markElementSurface(v,body,sym))label.style.visibility='hidden';
    }
  };
  atom(zero,d.center,true);
  for(let i=0;i<d.n;i++){
    const p=ds[i].clone().multiplyScalar(length);
    if(!state.filled){
      const offsets=k==='CO2'?[-.105,.105]:[0];
      offsets.forEach(off=>cord(v,new THREE.Vector3(0,off,0),p.clone().add(new THREE.Vector3(0,off,0)),off?.059:singleBondRadius,0x7b8d93));
    }
    atom(p,d.outer,false);
  }
  if(state.showPairs&&!hide){
    for(let j=d.n;j<ds.length;j++){
      const u=ds[j];const p=u.clone().multiplyScalar(1.12);
      // An optional orientation region, not two little material electrons.
      const lobe=ball(v,u.clone().multiplyScalar(pairShell.center),1,0xdca45c,{role:'lone-pair-region',opacity:.19});
      lobe.userData.domainIndex=j; lobe.scale.set(pairShell.radial,pairShell.axial,pairShell.radial);
      lobe.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),u);
      const contour=[];
      for(let i=0;i<=48;i++){
        const a=i*Math.PI/24;contour.push(new THREE.Vector3(Math.cos(a),Math.sin(a),0));
      }
      const outline=new THREE.Line(new THREE.BufferGeometry().setFromPoints(contour),
        new THREE.LineDashedMaterial({color:0xb57a34,dashSize:.115,gapSize:.066,transparent:true,
          opacity:.58,depthTest:true,depthWrite:false,toneMapped:false}));
      outline.name='molecule-lone-pair-region-contour';outline.userData.annotation=true;
      outline.computeLineDistances();lobe.add(outline);v.pairRims.push(outline);
      const away=new THREE.Vector3(k==='H2O'?(j%2===0?.49:-.49):.32,.16,.06);
      const tail=p.clone().add(away);
      path(v,[p,tail],0xa56827,.012,.72);
      marker(v,'cloudBadge',k==='H2O'?(j%2===0?'•• ①':'•• ②'):'••',tail,0);
    }
  }
  if(state.showAngle&&!hide)addArc(v,d,ds);
  if(state.showDipole&&!hide&&!co2Local){
    for(let i=0;i<d.n;i++){
      const [outer,inner]=bondCue(ds[i].toArray(),state.filled);
      arrow(v,new THREE.Vector3(...outer),new THREE.Vector3(...inner),dipoleInk.bond,true);
    }
    if(d.pole==='有极性'){
      const sum=ds.slice(0,d.n).reduce((x,y)=>x.sub(y),new THREE.Vector3()).normalize();
      const out=sum.clone().multiplyScalar(1.29),inward=sum.clone().multiplyScalar(.19);
      const off=new THREE.Vector3(-.24,0,.66);arrow(v,inward.add(off),out.add(off),v===views[0]?dipoleInk.left:dipoleInk.right);
    }
  }
  v.modelDirty=false;
}
function alignPairOutlines(v){
  if(!v.pairRims?.length)return;
  const c=v.rimBasis||(v.rimBasis={eye:new THREE.Vector3(),right:new THREE.Vector3(),n:new THREE.Vector3(),u:new THREE.Vector3(),v:new THREE.Vector3(),q:new THREE.Quaternion(),inv:new THREE.Matrix4(),basis:new THREE.Matrix4()});
  v.camera.getWorldQuaternion(c.q);
  c.eye.set(0,0,1).applyQuaternion(c.q);c.right.set(1,0,0).applyQuaternion(c.q);
  for(const rim of v.pairRims){
    // Lift the camera ray and screen-right into the unscaled sphere. There
    // the outline spans the plane perpendicular to the ray. Projecting
    // screen-right into that plane avoids roll seams even at an end-on view.
    c.inv.copy(rim.parent.matrixWorld).invert();
    c.n.copy(c.eye).transformDirection(c.inv);c.u.copy(c.right).transformDirection(c.inv);
    c.u.addScaledVector(c.n,-c.u.dot(c.n)).normalize();c.v.crossVectors(c.n,c.u);
    rim.quaternion.setFromRotationMatrix(c.basis.makeBasis(c.u,c.v,c.n));
  }
}

 function update(input){
   const q=solve(input);if(dead||!q)return false;
   const sig=JSON.stringify(q);if(signature===sig)return true;
   state=q;v.key=q.keys[side];rebuildSolid(v);signature=sig;return true;
 }
 function present(camera,{scale,viewportWidth,orientation=null}={}){
   if(dead||!signature||!camera?.isCamera||!Number.isFinite(scale)||scale<=0||!Number.isFinite(viewportWidth)||viewportWidth<=0)return false;
   if(orientation!==null)Orbit.apply(orientation,v.group);
   v.group.updateWorldMatrix(true,true);camera.updateWorldMatrix(true,false);
   v.camera=camera;v.scaler=scale;
  alignPairOutlines(v);
  if(v.chargeInk?.length){
    const cameraQ=v.camera.getWorldQuaternion(new THREE.Quaternion()), relative=new THREE.Quaternion(),
      right=new THREE.Vector3(),up=new THREE.Vector3(),point=new THREE.Vector3();
    for(const ink of v.chargeInk){
      ink.parent.getWorldQuaternion(relative).invert().multiply(cameraQ);
      if(ink.chargePose?.equals(relative))continue;
      (ink.chargePose||(ink.chargePose=new THREE.Quaternion())).copy(relative);
      right.set(1,0,0).applyQuaternion(relative);up.set(0,1,0).applyQuaternion(relative);
      const {position,uv}=ink.geometry.attributes,{inkWidth,inkHeight}=ink.userData;
      // Orthographic projection of the same lettering dimensions onto the
      // real sphere, rather than turning its geometry away from its owner.
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i);
        uv.setXY(i,.5+point.dot(right)/inkWidth,.5+point.dot(up)/inkHeight);
      }
      uv.needsUpdate=true;
    }
  }
  if(v.elementInk?.length){
    const cameraQ=v.camera.getWorldQuaternion(new THREE.Quaternion()),relative=new THREE.Quaternion(),
      right=new THREE.Vector3(),up=new THREE.Vector3(),written=new Map();
    // Retain the established responsive symbol sizes in CSS pixels. The
    // decal's orthographic footprint is exactly that em size on this camera.
    const vw=viewportWidth,
      em=(vw<=680?15:clamp(vw*.02,14,29))/v.scaler,span=em*160/112;
    for(const ink of v.elementInk){
      ink.parent.getWorldQuaternion(relative).invert().multiply(cameraQ);
      if(ink.elementPose?.equals(relative)&&ink.elementSpan===span)continue;
      (ink.elementPose||(ink.elementPose=new THREE.Quaternion())).copy(relative);
      ink.elementSpan=span;
      const {position,uv}=ink.geometry.attributes,radius=ink.parent.geometry.parameters.radius,
        same=written.get(radius);
      // Coincident spheres of the same radius and orientation use the
      // identical UV projection; copy the values, not a shared GPU buffer.
      if(same&&same.pose.equals(relative))uv.array.set(same.array);
      else{
        right.set(1,0,0).applyQuaternion(relative);up.set(0,1,0).applyQuaternion(relative);
        const src=position.array,dst=uv.array;
        for(let i=0,j=0;i<src.length;i+=3,j+=2){
          const x=src[i],y=src[i+1],z=src[i+2];
          dst[j]=.5+(x*right.x+y*right.y+z*right.z)/span;
          dst[j+1]=.5+(x*up.x+y*up.y+z*up.z)/span;
        }
        written.set(radius,{pose:relative.clone(),array:uv.array});
      }
      uv.needsUpdate=true;
    }
  }

   return true;
 }
 function dispose(){if(dead)return false;dead=true;v.group.removeFromParent();v.group.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});v.group.clear();
   for(const t of co2ChargeTextures.values())t.dispose();for(const t of elementTextures.values())t.dispose();co2ChargeTextures.clear();elementTextures.clear();return true;}
 try{if(!update(defaults))throw Error('invalid initial schematic');}
 catch(e){dispose();throw e;}
 return Object.freeze({root:v.group,update,present,dispose,get state(){return state;},get side(){return side;},get readings(){return readings(state,side);},
   get bodies(){return Object.freeze(v.opaqueBodies.slice());},get labels(){return Object.freeze(v.labels.map(x=>Object.freeze({kind:x.kind,text:x.node.textContent,pos:x.pos.clone(),r:x.r,body:x.body,printed:x.node.style.visibility==='hidden'})));}});
}
return Object.freeze({DATA,KEYS,defaults,solve,reduce,readings,directions,angleReference,domainReach,bondCue,buildApparatus});
});
