/* Installs the original detached stirring comparison, in metres, on one
 * real west-rear Science Gallery worktop. No routing, controls or renderer. */
(function(g,make){
 'use strict';const api=make(g);
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceStirDissolveMount=api;
})(globalThis,function(g){'use strict';
 const freeze=Object.freeze,occupied=new WeakSet(),certified=new WeakSet();
 const L=freeze({x:-4.95,z:-2.65,worldZ:-25.65,hallZ:-23,floorY:0,deckY:.84,width:1,depth:.70,scale:.05,
   yaw:Math.PI/2,seat:freeze({x:-3.83,z:-2.65})});
 const footprint=freeze({minX:-5.30,maxX:-4.60,minZ:-26.15,maxZ:-25.15});
 const keys=['a','b'],fields=['minX','maxX','minZ','maxZ'],eps=2e-6,contact=5e-6,
  tag='scienceStirDissolvePhysicalMount',rigName='stir-dissolve-rig',
  hallName='science pavilion',campusName='walk-science-campus',
  shell='Science Hall | limestone natural-history gallery and low octagonal lantern',
  tableName='force-meter table | open school workbench';
 const near=(a,b,e=eps)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=e;
 const rect=b=>({minX:b.min.x,maxX:b.max.x,minZ:b.min.z,maxZ:b.max.z});
 const agrees=(a,b)=>!!a&&!!b&&fields.every(k=>near(a[k],b[k]));
 const row=(x,y,z,s=1,rotate=false)=>rotate?
   [0,0,-s,0,0,s,0,0,s,0,0,0,x,y,z,1]:[s,0,0,0,0,s,0,0,0,0,s,0,x,y,z,1];
 function pose(o,p,tol=eps){o.updateWorldMatrix(true,false);return o.matrixWorld.elements.every((v,i)=>near(v,p[i],tol));}
 function under(o,root){if(root)for(;o;o=o.parent)if(o===root)return true;return false;}
 function sceneOf(o){for(;o;o=o.parent)if(o.isScene)return o;return null;}
 function shown(o){if(!o)return false;for(;o;o=o.parent)if(o.visible===false)return false;return true;}
 const paints=m=>!!m&&m.visible!==false&&m.colorWrite!==false&&(m.opacity??1)>0;
 const opaque=m=>paints(m)&&!m.transparent&&m.depthWrite!==false&&(m.opacity??1)>=.999;
 function mesh(o,condition=paints,needVisible=true){
  return o?.isMesh&&!o.isInstancedMesh&&(!needVisible||shown(o))&&o.geometry?.getAttribute?.('position')?.count>0&&
   [].concat(o.material||[]).some(condition);
 }
 const material=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
 const box=(T,o)=>new T.Box3().setFromObject(o,true);
 function hallOK(hall,campus){
  return hall?.isGroup&&hall.name===hallName&&hall.parent===campus&&campus?.isGroup&&campus.name===campusName&&
   !!sceneOf(campus)&&shown(hall)&&campus.children.filter(n=>n.name===hallName).length===1&&
   hall.children.some(n=>n.isGroup&&n.name===shell)&&pose(hall,row(0,0,L.hallZ));
 }
 function floorOK(T,floor,campus){
  if(!mesh(floor,opaque)||floor.parent!==campus)return false;
  // The 61m original slab may have been merged with visibly taller stone.
  // Verify the eight original corners at the two floor planes, not maxY.
  const a=floor.geometry.getAttribute('position'),v=new T.Vector3(),seen=new Set();
  floor.updateWorldMatrix(true,false);
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i).applyMatrix4(floor.matrixWorld);
   if(!near(Math.abs(v.x),30.5)||!near(Math.abs(v.z),30.5))continue;
   const y=near(v.y,0)?0:near(v.y,-.16)?1:null;
   if(y!==null)seen.add(Math.sign(v.x)+':'+Math.sign(v.z)+':'+y);
   if(seen.size===8)return true;
  }
  return false;
 }
 const samples=freeze([[.10,.075],[-.13,-.085],[.11,-.084],[-.09,.13]].map(freeze));
 function vertical(T,obj,x,y,z,sign){
  const cast=new T.Raycaster(new T.Vector3(x,y-.019*sign,z),new T.Vector3(0,sign,0),0,.038),
    normal=new T.Matrix3().getNormalMatrix(obj.matrixWorld);
  return cast.intersectObject(obj,false).find(h=>h.face&&opaque(material(h))&&
   h.face.normal.clone().applyNormalMatrix(normal).y*sign<-.99);
 }
 function contacts(T,feet,support,y){
  if(!mesh(support,opaque))return null;
  let maxGapM=0;const marks=[];
  for(const foot of feet){
   if(!mesh(foot,opaque))return null;
   const b=box(T,foot),p=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3()),points=[];
   if(!near(b.min.y,y,contact)||s.x<=.001||s.z<=.001||s.y<=.001)return null;
   for(const [u,v] of samples){
    const x=p.x+u*s.x,z=p.z+v*s.z,a=vertical(T,foot,x,y,z,1),b0=vertical(T,support,x,y,z,-1);
    if(!a||!b0||a.object!==foot||b0.object!==support||
       !near(a.point.y,y,contact)||!near(b0.point.y,y,contact)||!near(a.point.y,b0.point.y,contact))return null;
    maxGapM=Math.max(maxGapM,Math.abs(a.point.y-b0.point.y));
    points.push(freeze({x,z,footFace:a.faceIndex,supportFace:b0.faceIndex}));
   }
   marks.push(freeze({foot,support,points:freeze(points)}));
  }
  return {proof:freeze({feet:feet.length,samples:feet.length*samples.length,maxGapM}),marks:freeze(marks)};
 }
 function originalBearing(T,o){
  if(!mesh(o,opaque)||o.geometry.type!=='LatheGeometry'||o.geometry.parameters?.segments!==28||
     !near(o.position.x,0)||!near(o.position.y,5.95)||!near(o.position.z,0))return false;
  o.geometry.computeBoundingBox();const b=o.geometry.boundingBox,sz=b.getSize(new T.Vector3());
  if(!near(sz.x,.402)||!near(sz.y,.291)||!near(sz.z,.402))return false;
  // Certify the real stationary annulus on the detached original, not a tag
  // or a same-size plugged object. Probe both bore diameters and both ends.
  o.updateWorldMatrix(true,false);
  const world=(x,y,z)=>o.localToWorld(new T.Vector3(x,y,z));
  const hits=(a,b)=>{
   const d=b.clone().sub(a),length=d.length();
   return new T.Raycaster(a,d.normalize(),0,length).intersectObject(o,false);
  };
  for(const [h,r] of [[-.10,.151],[.09,.088]])for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const c=world(0,h,0),edge=world(.25*x,h,.25*z),inner=hits(c,edge)[0],outer=hits(edge,c)[0];
   if(!inner||!outer||!opaque(material(inner))||!opaque(material(outer))||
      !near(c.distanceTo(inner.point),r)||!near(c.distanceTo(outer.point),.201))return false;
  }
  for(const [x,z] of [[0,0],[.026,.017]]){
   const a=world(x,-.18,z),b=world(x,.18,z);
   if(hits(a,b).length||hits(b,a).length)return false;
  }
  return true;
 }
 function original(T,kit){
  if(!kit?.root?.isGroup||kit.root.parent!==null||kit.root.name!==rigName||!pose(kit.root,row(0,0,0))||
     typeof kit.dispose!=='function'||typeof kit.applyFrame!=='function'||!Object.isFrozen(kit.stations)||
     !Array.isArray(kit.feet)||kit.feet.length!==6||new Set(kit.feet).size!==6||kit.frame!==null)return null;
  const bench=kit.root.children.find(n=>n.name==='stir-dissolve-open-bench'),soles=new Set();
  let unsupported=false;
  kit.root.traverse(n=>{if(n.isCamera||n.isScene||n.isLight||n.isSprite||n.name==='stir-dissolve-soft-shadow')unsupported=true;});
  if(unsupported||!bench?.isGroup||kit.root.children.length!==3)return null;
  for(const f of kit.feet){
   if(!mesh(f,opaque)||f.parent!==bench||f.name!=='stir-dissolve-rubber-foot'||
      f.geometry.type!=='ExtrudeGeometry'||!near(f.position.y,-.148))return null;
   const x=[-6.88,0,6.88].find(v=>near(v,f.position.x)),z=[-3.10,3.09].find(v=>near(v,f.position.z));
   if(x===undefined||z===undefined||!near(box(T,f).min.y,-.253))return null;
   soles.add(x+':'+z);
  }
  if(soles.size!==6||new Set(kit.feet.map(f=>f.geometry)).size!==1)return null;
  const staticNodes=[bench,...kit.feet],gaugeMaps=new Set();
  for(const id of keys){
   const s=kit.stations[id],root=s?.root,name=k=>'stir-dissolve-'+k;
   if(!Object.isFrozen(s)||s.id!==id||!root?.isGroup||root.parent!==kit.root||root.name!==name('station-'+id)||
      !near(root.position.x,id==='a'?-3.83:3.83)||!near(root.position.y,0)||!near(root.position.z,0)||
      !s.tool?.isGroup||s.tool.parent!==root||s.tool.name!==name('tool-'+id))return null;
   for(const [k,n,p,type] of [
    ['beaker','beaker-'+id,root,'LatheGeometry'],['liquid','liquid-'+id,root,'LatheGeometry'],['surface','flat-liquid-top-'+id,root,'CircleGeometry'],
    ['shaft','stir-shaft',s.tool,'CylinderGeometry'],['bearing','drive-bearing',root,'LatheGeometry'],
    ['spindle','stir-drive-spindle',s.tool,'CylinderGeometry'],['rotationIndex','stir-rotation-index',s.tool,'ExtrudeGeometry'],
    ['paddle','stir-end-paddle',s.tool,'ExtrudeGeometry']
   ])if(!mesh(s[k])||s[k].name!==name(n)||s[k].parent!==p||s[k].geometry.type!==type)return null;
   if(!originalBearing(T,s.bearing))return null;
   const a=s.frontReadout,b=s.rearReadout;
   if(!mesh(s.residue,paints,false)||s.residue.parent!==root||s.residue.name!==name('solid-'+id)||s.residue.visible!==false||
      !mesh(a,opaque)||!mesh(b,opaque)||a.name!==name('readout-'+id)||b.name!==name('readout-rear-'+id)||
      a.parent?.parent!==root||b.parent?.parent!==root||a.geometry.type!=='PlaneGeometry'||
      a.geometry!==b.geometry||a.material!==b.material||!a.material?.map?.isCanvasTexture||
      a.material.map.image?.width!==516||a.material.map.image?.height!==136||
      s.beaker.geometry.parameters?.segments!==112||s.beaker.userData.openTop!==true)return null;
   gaugeMaps.add(a.material.map);
   staticNodes.push(root,s.beaker,s.liquid,s.surface,a.parent,b.parent,a,b,s.bearing);
   for(const part of ['overhead-base','back-post','cantilever','drive-housing']){
    const p=root.getObjectByName(name(part));if(!mesh(p,opaque)||p.parent!==root)return null;staticNodes.push(p);
   }
  }
  return gaugeMaps.size===2?staticNodes:null;
 }
 function plates(T,kit){
  const result={};
  for(const key of keys){
   const faces={};
   for(const [id,part,sign] of [
    ['front',kit.stations[key].frontReadout,1],['rear',kit.stations[key].rearReadout,-1]
   ]){
    if(!mesh(part,opaque))return null;
    const at=part.localToWorld(new T.Vector3(.113,.06,0)),normal=new T.Vector3(0,0,1)
     .applyNormalMatrix(new T.Matrix3().getNormalMatrix(part.matrixWorld));
    const cast=(side)=>new T.Raycaster(at.clone().addScaledVector(normal,side*.041),
     normal.clone().multiplyScalar(-side),0,.08).intersectObject(part,false);
    const hits=cast(1),actual=hits[0],reverse=cast(-1);
    const toward=actual?.face?.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(part.matrixWorld));
    if(!actual||!toward||actual.object!==part||!opaque(material(actual))||actual.point.distanceTo(at)>contact||
       !near(toward.dot(normal),1)||sign*toward.x<.96||reverse.length)return null;
    faces[id]=freeze({side:id,normal:freeze(toward.toArray()),point:freeze(actual.point.toArray()),face:actual.faceIndex});
   }
   result[key]=freeze(faces);
  }
  return freeze(result);
 }
 function snapshot(nodes){
  const saved=new Map();
  const resolve=a=>a?{current:a,version:a.version,data:a.array.slice()}:null;
  const records=Array.from(new Set(nodes),n=>{
   n.updateWorldMatrix(true,false);const geo=n.geometry;
   if(geo&&!saved.has(geo))saved.set(geo,{position:resolve(geo.getAttribute('position')),index:resolve(geo.index),
    morphPosition:(geo.morphAttributes.position||[]).map(resolve),morphNormal:(geo.morphAttributes.normal||[]).map(resolve)});
   return {node:n,parent:n.parent,world:n.matrixWorld.elements.slice(),geo,mat:n.material};
  });
  const same=(at,q,deep)=>q?at===q.current&&at.version===q.version&&
    (!deep||(q.data.length===at.array.length&&q.data.every((v,i)=>v===at.array[i]))):!at;
  return (deep)=>records.every(({node,parent,world,geo,mat})=>node.parent===parent&&node.geometry===geo&&node.material===mat&&
   (!deep||(geo?mesh(node):shown(node)))&&pose(node,world,1e-8))&&
   [...saved].every(([geo,v])=>same(geo.getAttribute('position'),v.position,deep)&&same(geo.index,v.index,deep)&&
    ['position','normal'].every(k=>{const x=geo.morphAttributes[k]||[],y=k==='position'?v.morphPosition:v.morphNormal;
     return x.length===y.length&&x.every((at,i)=>same(at,y[i],deep));}));
 }
 // One tip of each existing submerged paddle is a different finish. A
 // symmetric unmarked paddle looks identical half a turn later. Keep the
 // actual geometry and ray intersections, and keep the independent lesson
 // and the shared donor materials unchanged.
 function markPaddleTips(T,kit){
  const paddles=keys.map(k=>kit.stations[k].paddle),{geometry:shape,material:finish}=paddles[0];
  if(!finish?.isMeshStandardMaterial||finish.vertexColors||finish.map||
     paddles.some(p=>p.geometry!==shape||p.material!==finish)||shape.hasAttribute('color'))return null;
  const g=shape.clone(),m=finish.clone(),p=g.getAttribute('position'),
   warm=new T.Color(0xf6df9e),c=new T.Color(),rgb=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
   const weight=Math.max(0,Math.min(1,p.getX(i)/.52));
   c.copy(finish.color).lerp(warm,weight).toArray(rgb,3*i);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  m.color.set(0xffffff);m.vertexColors=true;
  for(const part of paddles){part.geometry=g;part.material=m;}
  return ()=>{
   for(const part of paddles){part.geometry=shape;part.material=finish;}
   try{g.dispose();}finally{m.dispose();}
  };
 }

  // One connected free surface on the existing water, not particles or another
  // clock. A shallow bowl is a qualitative sign of stirring, not a measured
  // vortex, a concentration map, or an input into the dissolution calculation.
  function mountedCupSurface(T,scene){
    scene.updateWorldMatrix(true,false);
    // This bench is installed in metres and rotated. Evaluate the exact original
    // optical studio reference in the rig model frame, not global hall metres.
    const rigFromWorld=scene.matrixWorld.clone().invert();
    const prefix='stir-dissolve-',slots=['a','b'].map(id=>({
      top:scene.getObjectByName(prefix+'flat-liquid-top-'+id),
      edge:scene.getObjectByName(prefix+'liquid-perimeter-'+id),tool:scene.getObjectByName(prefix+'tool-'+id),previous:[NaN,NaN,NaN]
    }));
    if(slots.some(({top,edge,tool})=>!top?.geometry||!edge||!tool))throw Error('Missing real cup surface.');
    const original=slots[0].top.geometry.parameters,R=original.radius,N=original.segments;
    // All angles are points of the *original* 112-sided water boundary.
    // Use fewer sectors near the shaft. Boundary/side share positions; side
    // normals are deliberately separate from the free-surface normals.
    const pos=[],norm=[],uv=[],idx=[],U=[],K=[],wave=[],baseZ=slots.map(s=>s.edge.position.y);
    function point(u,a,kind){
      const ca=Math.cos(a),sa=Math.sin(a),i=U.length;U.push(u*u);K.push(kind);
      wave.push(Math.cos(2*a),Math.sin(2*a));
      pos.push(R*u*ca,R*u*sa,0);norm.push(kind?ca:0,kind?sa:0,kind?0:1);uv.push((1+u*ca)/2,(1+u*sa)/2);return i;
    }
    function ring(u,n,kind=0){const out=[];for(let i=0;i<n;i++)out.push(point(u,i*2*Math.PI/n,kind));return out;}
    const origin=point(0,0,0);let pr=null;
    for(const [u,n] of [[.2,N/8],[.4,N/4],[.61,N/2],[.82,N/2],[1,N]]){
      const out=ring(u,n);
      if(!pr){for(let i=0;i<n;i++)idx.push(origin,out[i],out[(i+1)%n]);}
      else for(let j=0;j<pr.length;j++){
        const a=pr[j],b=pr[(j+1)%pr.length],k=j*n/pr.length,x=out[k],y=out[(k+1)%n];
        if(n===pr.length)idx.push(a,x,y,a,y,b);
        else{const z=out[(k+2)%n];idx.push(a,x,y,a,y,b,b,y,z);}
      }
      pr=out;
    }
    // The true rendered triangulation, not the continuous disk approximation:
    // subtract its area-weighted mean. Integrating any of the three displacement
    // fields across the polygon then adds zero volume, at every frame/phase.
    let area=0,mean=0,cmean=0,smean=0;
    const waveAt=i=>4*U[i]*(1-U[i]);
    for(let j=0;j<idx.length;j+=3){
      const a=idx[j],b=idx[j+1],c=idx[j+2],X=i=>pos[3*i],Y=i=>pos[3*i+1],
        A=(X(b)-X(a))*(Y(c)-Y(a))-(Y(b)-Y(a))*(X(c)-X(a));
      area+=A;for(const i of [a,b,c]){mean+=A*U[i]/3;cmean+=A*waveAt(i)*wave[2*i]/3;smean+=A*waveAt(i)*wave[2*i+1]/3;}
    }
    mean/=area;cmean/=area;smean/=area;
    // The fourfold-symmetric rings have exactly zero angular mean. Remove
    // only round-off, so a steady perimeter does not update on ripple frames.
    if(Math.abs(cmean)<1e-12)cmean=0;if(Math.abs(smean)<1e-12)smean=0;
    const side=ring(1,N,1),bottom=ring(1,N,2);
    for(let i=0;i<N;i++){const j=(i+1)%N;idx.push(side[i],bottom[i],bottom[j],side[i],bottom[j],side[j]);}
    const g=new T.BufferGeometry(),f=a=>new T.Float32BufferAttribute(a,3),
      dz=[[],[],[]],dn=[[],[],[]];
    for(let i=0;i<U.length;i++){
      const level=U[i],bottom=K[i]===2,wall=K[i]!==0,cc=wave[2*i],ss=wave[2*i+1],b=waveAt(i),
        x=pos[3*i]/R,y=pos[3*i+1]/R,xx=x*x-y*y,xy=2*x*y,k=4/R;
      const height=[level-mean,b*cc-cmean,b*ss-smean],
        // Derivatives of 4(1-u^2)(x^2-y^2) and 4(1-u^2)2xy, in scene units.
        dx=[2*x/R,k*(-2*x*xx+2*x*(1-level)),k*(-2*x*xy+2*y*(1-level))],
        dy=[2*y/R,k*(-2*y*xx-2*y*(1-level)),k*(-2*y*xy+2*x*(1-level))];
      for(let j=0;j<3;j++){dz[j].push(0,0,bottom?0:height[j]);dn[j].push(wall?0:-dx[j],wall?0:-dy[j],0);}
    }
    g.setIndex(idx);g.setAttribute('position',f(pos));g.setAttribute('normal',f(norm));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.morphTargetsRelative=true;
    g.morphAttributes.position=dz.map(f);g.morphAttributes.normal=dn.map(f);g.computeBoundingSphere();
    // A small immutable view-normal LUT for the tank's soft studio reflections.
    // Both cups share this *same* optical material. No dye, opacity increase by
    // gear, particles, second water sheet, external texture or lighting pass.
    const sz=128,pixels=new Uint8Array(sz*sz*4),sat=x=>Math.max(0,Math.min(1,x)),
      soften=x=>{const u=sat(x);return u*u*(3-2*u);},
      beam=(x,margin,fall)=>soften((margin+fall-Math.abs(x))/fall);
    for(let j=0;j<sz;j++)for(let i=0;i<sz;i++){
      let nx=((i+.5)/sz-.5)/.495,ny=((j+.5)/sz-.5)/.495;
      const d=Math.hypot(nx,ny);if(d>.999){nx*=.999/d;ny*=.999/d;}
      const nz=Math.sqrt(1-nx*nx-ny*ny),x=2*nx*nz,y=2*ny*nz,z=2*nz*nz-1,
        far=soften(-z/.49),upper=soften(z/.45),
        l1=beam(x+.34-.12*(y-.52),.105,.12)*beam(y-.53,.30,.14),
        l2=beam(x-.38-.16*(y-.52),.07,.105)*beam(y-.53,.22,.16),
        ceiling=beam(y-.17+.22*x,.09,.13)*beam(x+.12,.61,.19),
        flash=sat(far*(l1+.73*l2)+upper*.79*ceiling),
        sky=sat(.25+.21*y+.10*z+.06*x),a=(j*sz+i)*4;
      const near=[109+29*sky,160+31*sky,172+32*sky],light=[250,253,241];
      for(let k=0;k<3;k++)pixels[a+k]=Math.round(near[k]+(light[k]-near[k])*flash);
      pixels[a+3]=255;
    }
    const optic=new T.DataTexture(pixels,sz,sz,T.RGBAFormat);
    optic.magFilter=T.LinearFilter;optic.minFilter=T.LinearFilter;optic.generateMipmaps=false;
    optic.colorSpace=T.SRGBColorSpace;optic.needsUpdate=true;
    const cap=new T.MeshMatcapMaterial({color:0xffffff,matcap:optic,transparent:true,opacity:.48,
      depthWrite:false,side:T.DoubleSide,toneMapped:false});
    // A finite ceiling strip gives the eye a reference: straight on still
    // water, bent on the existing sloping surface. This is a reflection of
    // the classroom light, not a painted streak or a flow/velocity vector.
    const lightProject='vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;';
    cap.onBeforeCompile=shader=>{
      shader.uniforms.cupRigFromWorld={value:rigFromWorld};
      // r160 declares FOUR legacy position/normal pairs although these
      // two cup surfaces always have exactly three. Omit only the unused
      // fourth term: the full shape then fits the ES2 minimum of 8 vertex
      // attribute slots; ES3's texture-backed path stays unchanged.
      const threeOnly=(chunk,term)=>T.ShaderChunk[chunk].replace(term,'');
      shader.vertexShader=shader.vertexShader
        .replace('#include <morphtarget_vertex>',threeOnly('morphtarget_vertex','transformed += morphTarget3 * morphTargetInfluences[ 3 ];'))
        .replace('#include <morphnormal_vertex>',threeOnly('morphnormal_vertex','objectNormal += morphNormal3 * morphTargetInfluences[ 3 ];'))
        .replace('#include <common>','#include <common>\nvarying vec3 vCupWorld;\nuniform mat4 cupRigFromWorld;')
        .replace('#include <project_vertex>','#include <project_vertex>\nvCupWorld=(cupRigFromWorld*modelMatrix*vec4(transformed,1.0)).xyz;');
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\nvarying vec3 vCupWorld;\nuniform mat4 cupRigFromWorld;')
        .replace(lightProject,lightProject+
          '\nvec3 worldCupRay=inverseTransformDirection(reflect(isOrthographic?vec3(0.,0.,-1.):-normalize(vViewPosition),normal),viewMatrix);vec3 cupRay=normalize(mat3(cupRigFromWorld)*worldCupRay);'+
          '\nvec2 skyPoint=vCupWorld.xz+cupRay.xz*(10.8-vCupWorld.y)/max(.16,cupRay.y);'+
          '\nfloat strip=(fract((skyPoint.x+.19*skyPoint.y+.43)/7.66)-.5)*7.66, band=abs(strip);'+
          '\nfloat shine=smoothstep(.10,.28,cupRay.y)*(.18*(1.-smoothstep(.50,.82,band))+.62*(1.-smoothstep(.055,.18,band))+.18*(1.-smoothstep(.04,.13,abs(strip-.42))));'+
          '\noutgoingLight=mix(outgoingLight,vec3(.98,1.0,.93),shine);diffuseColor.a+=shine*.25;');
    };
    cap.customProgramCacheKey=()=>'stir-water-studio-v1-rig-space';
    cap.userData.studioSurface=true;
    for(const s of slots){s.top.geometry=g;s.top.material=cap;s.top.updateMorphTargets();}
    const sweep=[0,.105,.278,.54],ripple=[0,.008,.020,.034];
    function update(f,t,i){
      const k=f.stir,s=slots[i],u=Math.min(1,Math.max(0,t/2.4)),start=u*u*(3-2*u),z=sweep[k]*start,
        a=z?2*s.tool.rotation.y:0,c=ripple[k]*start*Math.cos(a),sn=ripple[k]*start*Math.sin(a),m=s.top.morphTargetInfluences;
      // Scrubbing backwards reconstructs the same shape. Paused views do
      // not move on wall time; the 0 gear and a new run are exactly flat.
      const edgeY=baseZ[i]+(1-mean)*z-cmean*c-smean*sn;
      if(z===s.previous[0]&&c===s.previous[1]&&sn===s.previous[2]&&m[0]===z&&m[1]===c&&m[2]===sn&&s.edge.position.y===edgeY)return;
      m[0]=s.previous[0]=z;m[1]=s.previous[1]=c;m[2]=s.previous[2]=sn;
      if(s.edge.position.y!==edgeY){s.edge.position.y=edgeY;s.edge.updateMatrix();}
    }
    function owns(n){
      const i=slots.findIndex(s=>s.top===n);if(i<0||n.geometry!==g||n.material!==cap)return false;
      const s=slots[i],m=n.morphTargetInfluences,p=s.previous,initial=p.every(Number.isNaN),values=initial?[0,0,0]:p;
      if(!m||m.length!==3||!values.every((v,k)=>Number.isFinite(v)&&v===m[k]))return false;
      const [z,c,sn]=values;
      return s.edge.position.y===baseZ[i]+(1-mean)*z-cmean*c-smean*sn;
    }
    return {apply(frame){update(frame.a,frame.t,0);update(frame.b,frame.t,1);},owns,invalidate(){for(const s of slots)s.previous.fill(NaN);},dispose(){g.dispose();cap.dispose();optic.dispose();}};
  }

 // Reuse the independent teaching model's authored coarse-solid mesh on
 // the existing pair. No new apparatus, chemistry, particle count or clock.
 function mountedCoarseResidue(T,kit){
    const beds=keys.map(id=>kit.stations[id].residue),saved=beds.map(bed=>({bed,geometry:bed.geometry,material:bed.material,y:bed.position.y,purpose:bed.userData.geometryPurpose}));
    let geometry,material,closed=false;
    function dispose(){
      if(closed)return;closed=true;
      for(const s of saved){
        s.bed.geometry=s.geometry;s.bed.material=s.material;s.bed.position.y=s.y;
        s.bed.userData.geometryPurpose=s.purpose;s.bed.updateMorphTargets();
      }
      try{geometry?.dispose();}finally{material?.dispose();}
    }
    try{
      // A small clipped cube models visible coarse salt, not ions. One indexed
      // mesh per original cup; grain count and positions are schematic, never mass inputs.
      const rim=.435,c=.08,outline=new T.Shape(),points=[[-rim+c,-rim],[rim-c,-rim],[rim,-rim+c],
        [rim,rim-c],[rim-c,rim],[-rim+c,rim],[-rim,rim-c],[-rim,-rim+c]];
      points.forEach(([x,y],i)=>i?outline.lineTo(x,y):outline.moveTo(x,y));outline.closePath();
      const crystal=new T.ExtrudeGeometry(outline,{depth:.86,bevelEnabled:true,bevelThickness:.07,
        bevelSize:.065,bevelSegments:1,steps:1,curveSegments:1});
      const points3=[],tri=[],dedupe=new Map();
      try{
        crystal.translate(0,0,-.43);crystal.rotateX(-Math.PI/2);crystal.computeBoundingBox();
        const v=crystal.attributes.position,n=crystal.attributes.normal,y0=crystal.boundingBox.min.y;
        for(let j=0;j<v.count;j++){
          const p=[v.getX(j),v.getY(j)-y0,v.getZ(j),n.getX(j),n.getY(j),n.getZ(j)],key=p.join('/');
          if(!dedupe.has(key)){dedupe.set(key,points3.length);points3.push(p);}
          tri.push(dedupe.get(key));
        }
      }finally{crystal.dispose();}
      const grains=[[.018,-.048,.59,.56,.54,-.22]],shades=[0xffffff,0xf1f2ec,0xe9efef,0xf7f8ef];
      for(const [count,r,start] of [[6,.84,.24],[11,1.64,.037]])for(let i=0;i<count;i++){
        const a=start+2*Math.PI*i/count+.032*Math.sin(2.2*i),d=r+.038*Math.cos(3.1*i);
        grains.push([d*Math.cos(a),d*Math.sin(a),.46+.09*Math.cos(i*2.1+r),
          .44+.095*Math.sin(i*1.9+r),.46+.07*Math.sin(i*2.7+r),a+.34*Math.sin(1.9*i)]);
      }
      const position=[],normal=[],anchor=[],colour=[],indices=[],n=new T.Vector3(),tint=new T.Color();
      for(let i=0;i<grains.length;i++){
        const [x,z,w,h,d,a]=grains[i],cs=Math.cos(a),sn=Math.sin(a),start=position.length/3;
        tint.setHex(shades[i%shades.length]);
        for(const [u,v,k,nx,ny,nz] of points3){
          position.push(x+cs*w*u+sn*d*k,h*v,z-sn*w*u+cs*d*k);
          n.set(cs*nx/w+sn*nz/d,ny/h,-sn*nx/w+cs*nz/d).normalize();normal.push(n.x,n.y,n.z);
          // Keep the crystalline top pale. The side facets receive less
          // overhead light, especially at the contact with the cup floor.
          // Bake this into the existing mesh so it follows the shrinking
          // bevels without an outline, a second bed or a per-frame effect.
          const sky=Math.max(0,n.y),height=Math.min(1,Math.max(0,v)),
            light=.16+.22*height+.62*sky*sky,waterShade=1-sky;
          anchor.push(x,0,z);
          colour.push(tint.r*light*(1-.22*waterShade),tint.g*light,tint.b*light*(1+.08*waterShade));
        }
        for(const j of tri)indices.push(start+j);
      }
      geometry=new T.BufferGeometry();const attr=a=>new T.Float32BufferAttribute(a,3);
      geometry.setAttribute('position',attr(position));geometry.setAttribute('normal',attr(normal));
      geometry.setAttribute('color',attr(colour));geometry.setIndex(indices);
      geometry.morphTargetsRelative=true;geometry.morphAttributes.position=[attr(anchor)];
      geometry.boundingBox=new T.Box3();geometry.boundingSphere=new T.Sphere();
      material=new T.MeshStandardMaterial({color:0xf5f6ef,vertexColors:true,roughness:.42,metalness:0,flatShading:true});
      for(const bed of beds){
        const glass=bed.parent.getObjectByName('stir-dissolve-beaker-'+bed.name.slice(-1));
        bed.position.y=glass.geometry.parameters.points.at(-1).y; // glass's real inside floor
        bed.geometry=geometry;bed.material=material;bed.updateMorphTargets();
        bed.userData.geometryPurpose='enlarged visible coarse solid; positions and count are schematic';
      }
      return {apply(solution,frame){
        if(closed||!beds.every(b=>b.geometry===geometry&&b.material===material&&b.morphTargetInfluences?.length===1&&b.position.y===b.parent.getObjectByName('stir-dissolve-beaker-'+b.name.slice(-1)).geometry.parameters.points.at(-1).y))throw Error('Missing current coarse solid');
          // Parent scale s is the original cube-root mass fraction. Offset only
          // each grain's floor anchor by (1/s - 1)*anchor so it shrinks in place.
          // Geometry, normal, color and target buffers stay immutable at every tick.
          let min=1;for(let i=0;i<2;i++){
            const s=Math.cbrt(frame[i?'b':'a'].solidG/solution.totalG);
            if(s>0){beds[i].morphTargetInfluences[0]=1/s-1;min=Math.min(min,s);}
          }
          // Three's default morph bounds assume weights near 0..1; supply the
          // correct current envelope so off-centre late grains still draw and raycast.
          const b=1.69/min+.50;geometry.boundingBox.min.set(-b,0,-b);geometry.boundingBox.max.set(b,.62,b);
          geometry.boundingSphere.center.set(0,.29,0);geometry.boundingSphere.radius=b+.04;
      },dispose};
    }catch(err){dispose();throw err;}
  }

 function mount(T,hall,{floor,table=g.ScienceForceMeterTable,stirStage=g.StirDissolveStage,core=g.StirDissolveCore,
   reading=g.StirDissolveEvidence?.reading,document=g.document,makeCanvas=()=>document?.createElement?.('canvas')}={}){
  const campus=hall?.parent,scene=sceneOf(hall);
  if(!T?.Box3||!T?.Raycaster||!T?.Matrix3||!hallOK(hall,campus)||occupied.has(hall)||
     hall.children.some(n=>n.userData?.[tag]===true)||typeof table?.build!=='function'||typeof stirStage?.buildApparatus!=='function'||
     typeof core?.sample!=='function'||typeof reading!=='function'||typeof makeCanvas!=='function')return null;
  const floors=campus.children.filter(o=>floorOK(T,o,campus));
  if(floors.length!==1||(floor!==undefined&&floors[0]!==floor))return null;
  floor=floors[0];occupied.add(hall);
  let desk,kit,outline,origin,raw,rest,result,retireMark,flow,grains,flowHidden=null,accepted=false,dead=false;
  function release(owner){if(owner)try{owner.dispose();}catch(_){}finally{owner.root?.removeFromParent();}}
  function dispose(){
   if(dead)return false;dead=true;certified.delete(result);
   try{retireMark?.();}catch(_){}finally{
    try{flow?.dispose();}catch(_){}finally{try{grains?.dispose();}finally{try{release(kit);}finally{try{release(desk);}finally{occupied.delete(hall);}}}}
   }
   return true;
  }
  function aligned(deep){
   // A failed bitmap draw may hide the owned rig until kit.applyFrame can
   // recover. It cannot certify a visible display, but a complete retry
   // may use the exact unchanged physical frame. No triangles per tick.
   return !dead&&rest&&(!deep||shown(kit.root))&&sceneOf(hall)===scene&&hallOK(hall,campus)&&
    floor.parent===campus&&desk.root.parent===hall&&kit.root.parent===desk.root&&
    pose(desk.root,row(L.x,L.floorY,L.worldZ,1,true),1e-8)&&
    pose(kit.root,row(origin.x,origin.y,origin.z,L.scale,true),1e-8)&&rest(deep);
  }
  function inspect(){
   if(!aligned(true)||!floorOK(T,floor,campus)||!agrees(desk.collisionBounds(),outline))return null;
   const d=box(T,desk.deck),r=box(T,desk.root),p=box(T,kit.root);
   if(!agrees(rect(d),outline)||!agrees(rect(r),outline)||!near(d.max.y,L.deckY,contact)||
      !near(r.min.y,L.floorY,contact)||!near(p.min.y,L.deckY,contact))return null;
   const margins=freeze({west:p.min.x-d.min.x,east:d.max.x-p.max.x,north:p.min.z-d.min.z,south:d.max.z-p.max.z});
   if(!Object.values(margins).every(v=>Number.isFinite(v)&&v>.14))return null;
   const floorProof=contacts(T,desk.feet,floor,L.floorY),deckProof=contacts(T,kit.feet,desk.deck,L.deckY),faces=plates(T,kit);
   if(!floorProof||!deckProof||!faces)return null;
   const certificate=freeze({floor:floorProof.proof,deck:deckProof.proof,deckY:L.deckY,scale:L.scale,origin,
    rawSoleY:raw.min.y,donorMinY:p.min.y,donorMaxY:p.max.y,margins,faces});
   return {certificate,supports:freeze({floor:floorProof.marks,deck:deckProof.marks})};
  }
  function verify(){try{return inspect()?.certificate??null;}catch(_){return null;}}
  try{
   const d=table.build(T,null,{x:L.x,z:L.z,floorY:L.floorY,yaw:L.yaw,floor});
   if(!d?.root?.isGroup||d.root.parent!==null||typeof d.dispose!=='function')return null;
   desk=d;
   if(d.root.name!==tableName||d.floor!==floor||!mesh(d.deck,opaque)||!under(d.deck,d.root)||
      d.anchor?.parent!==d.root||!near(d.deckHeight,L.deckY)||typeof d.collisionBounds!=='function'||
      !Array.isArray(d.feet)||d.feet.length!==4||new Set(d.feet).size!==4||
      !d.feet.every(n=>under(n,d.root)&&mesh(n,opaque)))return null;
   d.root.name='stir-dissolve table | open school workbench';d.root.userData[tag]=true;hall.add(d.root);
   outline=d.collisionBounds();
   if(!Object.isFrozen(outline)||!agrees(outline,footprint)||
      !near(d.anchor.getWorldPosition(new T.Vector3()).y,L.deckY))return null;
   const k=stirStage.buildApparatus({THREE:T,makeCanvas,core,reading});
   if(!k?.root?.isGroup||k.root.parent!==null||typeof k.dispose!=='function')return null;
   kit=k;const originalNodes=original(T,kit);if(!originalNodes)return null;
   raw=box(T,kit.root);const c=raw.getCenter(new T.Vector3()),s=raw.getSize(new T.Vector3());
   if(!near(raw.min.y,-.253)||!near(s.x,14.22)||!near(s.y,6.843)||!near(s.z,7.53102859481))return null;
   kit.root.position.set(-L.scale*c.x,L.deckY-L.scale*raw.min.y,-L.scale*c.z);
   kit.root.scale.setScalar(L.scale);d.root.add(kit.root);
   const p=kit.root.getWorldPosition(new T.Vector3());origin=freeze({x:p.x,y:p.y,z:p.z});
   // The original detached donor, sole/deck, geometry type and physical seat
   // have already been checked. Install the same qualitative free surface
   // before taking the immutable mounted geometry certificate, not another rig.
   flow=mountedCupSurface(T,kit.root);
   if(!flow)return null;
   grains=mountedCoarseResidue(T,kit);
   rest=snapshot([floor,d.root,d.deck,d.anchor,...d.feet,kit.root,...originalNodes]);
   const proof=inspect();if(!proof)return null;
   retireMark=markPaddleTips(T,kit);
   const stage=freeze({root:kit.root,anchor:d.anchor,stations:kit.stations,
    getWorldAnchor:()=>d.anchor.getWorldPosition(new T.Vector3()),
    update(q,frame,sourceTime=frame?.t){
     // No separate clock and no inferred state. Update only the accepted
     // native physical pair before the existing shared renderer proves it.
     // A surface failure is a failed whole-frame transaction, never a
     // receipt for a partially updated visible A/B pair.
     try{if(!aligned(false)||kit.applyFrame(q,frame,sourceTime)!==true)return false;
      try{grains.apply(q,frame);flow.apply(frame);}catch(_){if(flowHidden===null)flowHidden=kit.root.visible;kit.root.visible=false;flow.invalidate();return false;}
      if(flowHidden!==null){kit.root.visible=flowHidden;flowHidden=null;}
      return true;
     }catch(_){return false;}
    }
   });
   result=freeze({root:d.root,stationObject:d.root,desk:freeze({...d,footprint:outline}),floor,stage,anchor:d.anchor,
    physicalFootprint:outline,apparatus:kit,certificate:proof.certificate,supports:proof.supports,verify,dispose,
    isWaterSurface:n=>!dead&&flow.owns(n)});
   certified.add(result);accepted=true;return result;
  }catch(_){return null;}
  finally{if(!accepted)dispose();}
 }
 // Identity is not a current support or render witness; use verify for geometry.
 return freeze({mount,layout:L,isCertified:n=>certified.has(n)});
});
