/* True capped lattice sites and periodic neighbors; geometry, not a material-property simulation. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CrystalFreeStage=api;
})(globalThis,function(root){
  'use strict';
  const UNIT=10, MAX_A=.80, RADIUS={Cl:.154,Na:.104,X:.135};
  const INK={Cl:[0x459c88,0x175a49,'Cl⁻'],Na:[0xe7a24e,0x85460e,'Na⁺'],X:[0x7b90bf,0x344e86,'X']};
  const KINDS=['all','corner','edge','face','body','all'], DEFAULT={azimuth:335,elevation:22,zoom:1};
  const ZERO=[0,0,0], AZIMUTH_SEGMENTS=48, POLAR_CIRCLE_SEGMENTS=56;
  const f=(n,d)=>Number.isFinite(n)?n:d, clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const vec=(x)=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]),add=(a,b)=>a.map((v,i)=>v+b[i]);
  const mul=(a,b)=>a.map(v=>v*b);
  const corners=(a,b)=>[a[0],b[0]].flatMap(x=>[a[1],b[1]].flatMap(y=>[a[2],b[2]].map(z=>[x,y,z])));
  const order=(a,b)=>a.join(',')<b.join(',')?[a,b]:[b,a], edgeKey=(a,b)=>order(a,b).map(v=>v.join(',')).join('/');
  function arc(x,z) {return x===0&&z===0?[0,2*Math.PI]:x===0?[0,Math.PI]:z===0?[-Math.PI/2,Math.PI]:[0,Math.PI/2];}
  function sector(T, side) {
    // Side numbers are inward signs in world axes. The origin is the exact
    // atom center. Shell + cap integrate to one octant/quadrant/hemisphere;
    // no material-only clip plane, hidden geometry, or displaced center.
    const soften=x=>Math.abs(x)<1e-13?0:x, signs=side.map(v=>v||1), shell=[],sn=[],caps=[],cn=[];
    function tri(out,norm,a,b,c,n) {
      const A=new T.Vector3(...a),B=new T.Vector3(...b),C=new T.Vector3(...c);
      if(B.clone().sub(A).cross(C.clone().sub(A)).lengthSq()<1e-20)return;
      if(B.sub(A).cross(C.sub(A)).dot(new T.Vector3(...(n||a)))<0)[b,c]=[c,b];
      out.push(...a,...b,...c);if(n)norm.push(...n,...n,...n);else norm.push(...a,...b,...c);
    }
    const [start,width]=arc(side[0],side[2]), rows=POLAR_CIRCLE_SEGMENTS/(side[1]?4:2),
      cols=Math.round(AZIMUTH_SEGMENTS*width/(2*Math.PI));
    const grid=[];
    for(let y=0;y<=rows;y++){
      const t=(side[1]?Math.PI/2:Math.PI)*y/rows,u=Math.sin(t),h=Math.cos(t);
      grid.push(Array.from({length:cols+1},(_,x)=>{
        const p=start+width*x/cols;
        return [u*Math.cos(p)*signs[0],h*signs[1],u*Math.sin(p)*signs[2]].map(soften);
      }));
    }
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      const a=grid[i][j],b=grid[i+1][j],c=grid[i+1][j+1],d=grid[i][j+1];
      tri(shell,sn,a,b,c);tri(shell,sn,a,c,d);
    }
    for(let axis=0;axis<3;axis++){
      if(!side[axis])continue;
      // The cut is solid only when its rim uses the same chord endpoints as
      // the shell: x/z cuts follow meridians, while a y cut follows the equator.
      const j=(axis+1)%3,k=(axis+2)%3,[a,len]=arc(side[j],side[k]),
        count=Math.round(len*(axis===1?AZIMUTH_SEGMENTS:POLAR_CIRCLE_SEGMENTS)/(2*Math.PI));
      const n=[0,0,0];n[axis]=-side[axis];let previous=null;
      for(let v=0;v<=count;v++){const p=[0,0,0],t=a+len*v/count;
        p[j]=soften(Math.cos(t)*signs[j]);p[k]=soften(Math.sin(t)*signs[k]);
        if(previous)tri(caps,cn,ZERO,previous,p,n);previous=p;
      }
    }
    function meshGeo(a,b){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(a,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(b,3));g.computeBoundingSphere();return g;}
    return {shell:meshGeo(shell,sn),cap:caps.length?meshGeo(caps,cn):null};
  }
  function studioEnvironment(T) {
    // Small equirectangular light cards only, never textures on the teaching
    // objects or a fake image of a real crystal. The material's actual normal
    // changes the highlights as the object is seen from different directions.
    const width=192,height=96,pixels=new Uint8Array(width*height*4);
    const cards=[
      [.28,.65,.094,.17,179,167,149], [.72,.57,.065,.18,107,120,135],
      [.48,.87,.17,.075,139,147,157], [.91,.34,.092,.18,33,48,57]
    ];
    const soft=(x,y,ox,oy,hx,hy)=>{
      const wrapX=Math.abs(x-ox),u=Math.min(wrapX,1-wrapX)/hx,v=(y-oy)/hy;
      return 1/(1+u**8+v**8);
    };
    for(let iy=0;iy<height;iy++)for(let ix=0;ix<width;ix++){
      const x=(ix+.5)/width,y=(iy+.5)/height,j=(iy*width+ix)*4;
      let red=34+33*y,green=43+37*y,blue=45+39*y;
      for(const [cx,cy,hw,hh,r,g,b] of cards){const w=soft(x,y,cx,cy,hw,hh);red+=r*w;green+=g*w;blue+=b*w;}
      pixels[j]=Math.min(255,Math.round(red));pixels[j+1]=Math.min(255,Math.round(green));pixels[j+2]=Math.min(255,Math.round(blue));pixels[j+3]=255;
    }
    const env=new T.DataTexture(pixels,width,height,T.RGBAFormat);
    env.name='crystal-softbox-environment';env.mapping=T.EquirectangularReflectionMapping;
    env.colorSpace=T.SRGBColorSpace;env.magFilter=env.minFilter=T.LinearFilter;env.needsUpdate=true;
    return env;
  }
  function create(canvas,opts={},host=null) {
    const T=opts.Three||root.THREE, Orbit=opts.Orbit||root.BuoyancyOrbit, Core=opts.Core||root.CrystalFreeCore,
      Inspect=opts.Inspect||root.CrystalInspectStage,InspectCore=opts.InspectCore||root.CrystalInspectCore,embedded=host!==null;
    if(!T||!Core?.layout||!Core?.share||(!embedded&&(!canvas||!Orbit?.pose))||(embedded&&host?.isObject3D!==true))return null;
    let renderer,scene,cam,wasBackground;
    if(!embedded){
      try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
      renderer.setClearColor(0xfffcf5,0);renderer.outputColorSpace=T.SRGBColorSpace;
      renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
      if(renderer.shadowMap)renderer.shadowMap.enabled=false;
      wasBackground=canvas.style?.background;
      if(canvas.style)canvas.style.background='radial-gradient(ellipse at 42% 37%, #fffefa 5%, #f4f7f4 57%, #e3edea 100%)';
      scene=new T.Scene();cam=new T.OrthographicCamera(-1,1,1,-1,.01,155);
    }
    const model=new T.Group();model.name='crystal-display';(embedded?host:scene).add(model);
    const owned=new Set(), track=x=>(owned.add(x),x), pool=new Map(), styles={};
    if(!embedded){
      scene.environment=track(studioEnvironment(T));
      scene.add(new T.HemisphereLight(0xf4faff,0x7b8c83,.86));
      function light(name,c,i,x,y,z){const l=new T.DirectionalLight(c,i);l.name=name;l.position.set(x,y,z);scene.add(l);}
      light('crystal-key',0xfff2df,2.35,-9,12,12);
      light('crystal-fill',0xddeeff,.65,10,3,7);
      light('crystal-rim',0xd2ebff,1.05,6,5,-12);
    }
    // Same axis and 12 actual boundary segments. Rounded chamfers soften the
    // highlights without adding nodes that can be mistaken for lattice sites.
    const rodGeo=track(new T.LatheGeometry([[0,-.5],[.83,-.5],[1,-.486],[1,.486],[.83,.5],[0,.5]]
      .map(([r,y])=>new T.Vector2(r,y)),16));
    const refFrame=track(new T.MeshPhysicalMaterial({color:0x25575b,metalness:.26,roughness:.33,
      clearcoat:.16,clearcoatRoughness:.53,envMapIntensity:.46}));
    const nearFrame=track(new T.MeshStandardMaterial({color:0xa5bab5,metalness:.10,roughness:.72,envMapIntensity:.22}));
    for(const [el,v] of Object.entries(INK)) {
      const shell=(quiet=false)=>track(new T.MeshPhysicalMaterial({color:v[0],metalness:.035,
        roughness:quiet?.53:.38,clearcoat:quiet?.05:.24,clearcoatRoughness:.52,envMapIntensity:quiet?.34:.58}));
      const cap=(quiet=false)=>track(new T.MeshStandardMaterial({color:v[0],metalness:0,
        roughness:quiet?.83:.76,envMapIntensity:.22}));
      styles[el]={bright:{shell:shell(),cap:cap()},quiet:{shell:shell(true),cap:cap(true)},
        hint:{shell:shell(true),cap:cap(true)}};
    }
    const palette={};
    function setPalette(colors){
      const paper=new T.Color(0xe5eee7), white=new T.Color(0xfff7e7), slate=new T.Color(0x88989b);
      for(const [el,p] of Object.entries(styles)){
        const x=colors?.[el], safe=typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)?x:INK[el][0],
          base=new T.Color(safe);
        palette[el]=base.getHex();
        p.bright.shell.color.copy(base);p.bright.cap.color.copy(base).lerp(white,.24);
        p.quiet.shell.color.copy(base).lerp(slate,.69);p.quiet.cap.color.copy(base).lerp(paper,.63);
        p.hint.shell.color.copy(base).lerp(paper,.80);p.hint.cap.color.copy(p.hint.shell.color);
      }
    }
    const group=(name,parent)=>{const g=new T.Group();g.name=name;parent.add(g);return g;};
    const frameRig=group('crystal-frames',model),atomRig=group('crystal-atoms',model),
      inspectionRig=group('crystal-inspection',model),labelRig=embedded?null:group('crystal-marks',scene);
    inspectionRig.visible=false;let previousInspection=null;
    const label={};let lastW=0,lastH=0,lastDpr=0,lastScale=null,hasFrame=false,destroyed=false,current=null,key='',currentColors='';
    let atomNodes=[],pieces=[],mergedFrame=null,currentFrameData=null;const ids=new Map();let shareBadgeMemo=null;
    function badge(el){
      const doc=root.document;if(!doc?.createElement)return null;
      const c=doc.createElement('canvas');c.width=164;c.height=64;const ctx=c.getContext?.('2d');
      if(!ctx)return null;
      ctx.fillStyle='#fbfdfa';ctx.strokeStyle='#96ada3';ctx.lineWidth=2;
      ctx.beginPath();if(ctx.roundRect)ctx.roundRect(8,5,148,54,22);else ctx.rect(8,5,148,54);ctx.fill();ctx.stroke();
      ctx.fillStyle='#'+INK[el][1].toString(16).padStart(6,'0');ctx.font='bold 45px Arial, sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(INK[el][2],82,34,125);
      const tex=track(new T.CanvasTexture(c));tex.colorSpace=T.SRGBColorSpace;
      tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
      const mat=track(new T.SpriteMaterial({map:tex,depthTest:false,depthWrite:false,transparent:true,toneMapped:false}));
      const sprite=new T.Sprite(mat);sprite.name='chem-symbol-'+el;sprite.renderOrder=4;
      sprite.userData={annotation:true,element:el,text:INK[el][2]};labelRig.add(sprite);return sprite;
    }
    if(!embedded)for(const el of Object.keys(INK))label[el]=badge(el);
    const V=(v)=>new T.Vector3(...v), Y=new T.Vector3(0,1,0);
    const dummy=new T.Object3D(), move=new T.Vector3(), vecA=new T.Vector3(), vecB=new T.Vector3(), scratch=new T.Vector3();
    const badgeRay=new T.Raycaster(),badgeNdc=new T.Vector2(),cutBadgeRay=new T.Raycaster();
    function clear(g){g.traverse(o=>{if(o.isInstancedMesh)o.dispose?.();});g.clear();}
    function frameEdges(cells,origin) {
      const named=new Map();
      for(const c of cells){
        const points=corners(sub(c.min,origin),sub(c.max,origin));
        for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
          const a=points[i],b=points[j];if(a.filter((x,k)=>x!==b[k]).length!==1)continue;
          const k=edgeKey(a,b),old=named.get(k);
          if(!old||c.primary&&!old.primary)named.set(k,{a,b,primary:c.primary===true});
        }
      }
      return Array.from(named.values());
    }
    // Always derive visible rods from the original lattice, never from the previous cut.
    const sliceSkins=new Map(),edgeCuts=new WeakMap();
    function fitEdges(out,scale,cut) {
      const key=cut?cut.normal.join(',')+'|'+cut.constant:null;
      if(edgeCuts.get(out)===key)return;
      edgeCuts.set(out,key);
      const {reference,segments}=out.userData,base=reference?refFrame:nearFrame;
      const radius=(reference?.014:.0065)*scale;
      let count=0,trimSkin=false;
      for(const e of segments){
        vecA.fromArray(e.a).multiplyScalar(scale);vecB.fromArray(e.b).multiplyScalar(scale);
        if(cut){
          const {axis,plane,normal}=cut,sign=normal[axis];
          const a=(vecA.getComponent(axis)-plane)*sign,b=(vecB.getComponent(axis)-plane)*sign;
          if(a<0&&b<0)continue;
          if(a===b&&a<radius)trimSkin=true;
          if(a<0)vecA.setComponent(axis,plane);
          if(b<0)vecB.setComponent(axis,plane);
        }
        dummy.position.copy(vecA).lerp(vecB,.5);move.subVectors(vecB,vecA);
        const len=move.length();if(!len)continue;
        dummy.quaternion.setFromUnitVectors(Y,move.multiplyScalar(1/len));
        dummy.scale.set(radius,len,radius);dummy.updateMatrix();out.setMatrixAt(count++,dummy.matrix);
      }
      // A parallel edge on the section is valid. Trim its thickness only, including in picking.
      if(trimSkin){
        if(!sliceSkins.has(base)){
          const skin=track(base.clone());skin.side=T.DoubleSide;skin.clippingPlanes=[new T.Plane()];
          sliceSkins.set(base,skin);
        }
        out.material=sliceSkins.get(base);
        out.material.clippingPlanes[0].setComponents(...cut.normal,cut.constant);
      }else out.material=base;
      out.count=count;out.instanceMatrix.needsUpdate=true;out.computeBoundingBox();out.computeBoundingSphere();
    }
    function makeFrame(parent,cells,origin,scale,groupName) {
      const g=group(groupName,parent),es=frameEdges(cells,origin);
      for(const primary of [false,true]){
        const found=es.filter(e=>e.primary===primary);if(!found.length)continue;
        const out=new T.InstancedMesh(rodGeo,primary?refFrame:nearFrame,found.length);
        out.name=primary?'reference-cell-edges':'periodic-cell-edges';
        out.userData={reference:primary,segments:found.map(({a,b})=>({a:a.slice(),b:b.slice()}))};
        fitEdges(out,scale,null);g.add(out);
      }return g;
    }
    function cache(side){const k=side.join(',');
      if(!pool.has(k)){const g=sector(T,side);track(g.shell);if(g.cap)track(g.cap);pool.set(k,g);}
      return pool.get(k);
    }
    function atom(parent,name,position,el,side,style,radius,data={}) {
      const g=group(name,parent),geo=cache(side), p=styles[el][style];
      const shell=new T.Mesh(geo.shell,p.shell);shell.name='atom-shell';g.add(shell);
      let cap=null;if(geo.cap){cap=new T.Mesh(geo.cap,p.cap);cap.name='atom-cut-faces';g.add(cap);}
      g.position.fromArray(position);g.scale.setScalar(radius);g.userData={...data,element:el,side:side.slice(),radius,physical:true};
      return {g,shell,cap,el,position:position.slice(),radius,rNorm:radius,radiusMultiplier:1,style};
    }
    function buildNormal(q,layout,focus,mode) {
      const L=Core.layout(q,layout);if(!L.ok)return false;
      const scale=q.a*UNIT, lookup=new Map(q.sites.map(s=>[s.id,s]));
      makeFrame(frameRig,L.cells,ZERO,scale,'true-cell-framework');
      currentFrameData={bounds:L.bounds,points:L.cells.flatMap(c=>corners(c.min,c.max).map(p=>({p,r:0})))};
      for(const s of L.sites){
        const p=lookup.get(s.primarySiteId), active=p&&(focus==='all'||focus===p.kind);
        const isHint=!!p&&!active, style=p?(active?'bright':'hint'):'quiet';
        const side=mode==='cut'&&p&&!isHint?p.position.map(v=>v===0?0:-Math.sign(v)):ZERO;
        // In a focused legacy step the inactive sites become hard, small
        // lattice markers, not full atoms accidentally counted into the step.
        const base=isHint?.014:RADIUS[s.element];
        const node=atom(atomRig,'crystal-site:'+s.id,mul(s.position,scale),s.element,side,style,base*scale,
          {id:s.id,primarySiteId:s.primarySiteId,interval:s.cellIds.slice(),kind:p?.kind??null,
           fraction:p?.fraction?.text??null,reference:!!p,inactive:isHint});
        node.site=s;node.primary=!!p&&active;node.rNorm=base;node.marker=isHint;
        atomNodes.push(node);ids.set(s.id,node.g);if(s.primarySiteId)ids.set(s.primarySiteId,node.g);
        currentFrameData.points.push({p:s.position,r:base*(isHint?1:1.30)});
      }return true;
    }
    function buildSharing(q,shared) {
      const scale=q.a*UNIT, origin=shared.site.position, ext=[];
      mergedFrame=makeFrame(frameRig,shared.cells,origin,scale,'shared-joined-framework');
      for(const p of shared.pieces){
        const g=group('shared-sector:'+p.cellId,model);pieces.push({g,p});
        const fr=makeFrame(g,[p.cell],origin,scale,'separate-cell-framework');
        const el=shared.site.element, radius=RADIUS[el]*scale;
        const n=atom(g,'shared-atom-sector',ZERO,el,p.side,p.primary?'bright':'quiet',radius,
          {cellId:p.cellId,reference:p.primary,fraction:p.fraction.text,siteId:shared.site.id});
        n.rNorm=RADIUS[el];n.primary=p.primary;n.site=shared.site;atomNodes.push(n);
        const delta=mul(p.side,.225);
        const pp=pieces.at(-1);pp.frame=fr;pp.node=n;pp.displacement=mul(delta,scale);
        const c=corners(sub(p.min,origin),sub(p.max,origin));ext.push(...c.map(v=>({p:add(v,delta),r:0})));
        ext.push({p:delta,r:RADIUS[el]*1.30});if(p.primary)ids.set(shared.site.id,n.g);
      }
      currentFrameData={points:ext,bounds:{min:[0,1,2].map(j=>Math.min(...ext.map(o=>o.p[j]))),
        max:[0,1,2].map(j=>Math.max(...ext.map(o=>o.p[j])))}};
      return true;
    }
    function clean(){
      clear(frameRig);clear(atomRig);for(const p of pieces){clear(p.g);model.remove(p.g);}
      atomNodes=[];pieces=[];ids.clear();mergedFrame=null;
    }
    function placeShare(t) {
      if (!pieces.length) return;
      const joined=pieces.length===1||t<=1e-6;
      if(mergedFrame)mergedFrame.visible=joined;
      for(const p of pieces){
        p.g.position.fromArray(joined?ZERO:mul(p.displacement,t));
        p.frame.visible=!joined; if(p.node.cap)p.node.cap.visible=!joined;
      }
    }
    function getRect(){
      const r=canvas.getBoundingClientRect?.();
      return {width:typeof canvas.clientWidth==='number'?canvas.clientWidth:f(r?.width,0),
        height:typeof canvas.clientHeight==='number'?canvas.clientHeight:f(r?.height,0),
        left:f(r?.left,0),top:f(r?.top,0),cssW:f(r?.width,canvas.clientWidth),cssH:f(r?.height,canvas.clientHeight)};
    }
    function fit(o,q,rs,inspectionFit=[]) {
      const a=f(o.camera?.azimuth,DEFAULT.azimuth), e=f(o.camera?.elevation,DEFAULT.elevation),
        zoom=clamp(f(o.camera?.zoom,1),.60,2.3), r=rs.width/rs.height;
      const choices={front:[0,0],side:[90,0],top:[0,90],bottom:[0,-90],rear:[180,0]};
      const [yaw,pitch]=choices[o.view]||[a,e];
      const b=currentFrameData.bounds, lo=b.min.slice(),hi=b.max.slice();
      for(const {p,r:pad} of inspectionFit)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]-pad);hi[i]=Math.max(hi[i],p[i]+pad);}
      const center=lo.map((x,i)=>(x+hi[i])*.5), target=mul(center,q.a*UNIT);
      const pose=Orbit.pose({azimuth:yaw,elevation:pitch},target,48);
      cam.position.fromArray(pose.position);cam.up.fromArray(pose.up);cam.lookAt(V(target));cam.updateMatrixWorld(true);
      const up=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1), right=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0);
      let hu=0,hv=0;
      const include=ent=>{
        scratch.fromArray(sub(ent.p,center));
        hu=Math.max(hu,Math.abs(scratch.dot(right))+ent.r);hv=Math.max(hv,Math.abs(scratch.dot(up))+ent.r);
      };
      currentFrameData.points.forEach(include);inspectionFit.forEach(include);
      const half=Math.max(hv,hu/r)*MAX_A*UNIT*1.085/zoom;
      cam.left=-half*r;cam.right=half*r;cam.top=half;cam.bottom=-half;cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
      lastScale=rs.cssH*UNIT/(2*half);
    }
    function inspectFrame(request,q,realMode,ballScale) {
      // A sector-sharing view has its own origin. Inspection coordinates stay
      // in the regular cell frame and must not silently attach to that view.
      const mode=Inspect?.update&&realMode!=='share'&&(request?.mode==='slice'||request?.mode==='coord'||request?.mode==='pair')?request:null;
      inspectionRig.visible=!!mode;
      let contribution=null;
      if(mode||previousInspection){
        contribution=Inspect.update({T,renderer,inspectionRig,atomNodes,q,mode,scale:q.a*UNIT,palette,ballScale,previousMode:previousInspection});
        if(mode?.mode==='slice'||previousInspection?.mode==='slice'){
          const cut=mode?.mode==='slice'?Inspect.sliceSpec?.(mode,q.a*UNIT):null;
          frameRig.traverse(o=>{if(o.isInstancedMesh)fitEdges(o,q.a*UNIT,cut);});
        }
        if(!mode)inspectionRig.clear();
      }
      previousInspection=mode;
      if(!mode)return {mode,fit:[]};
      const found=[];
      if(mode.mode==='coord')for(const o of [mode.center,...(Array.isArray(mode.nearest)?mode.nearest:[])]){
        if(vec(o?.position))found.push({p:o.position,r:(RADIUS[o.element]??.13)*1.45});
      }
      if(Array.isArray(contribution?.fitPoints))for(const ent of contribution.fitPoints){
        if(vec(ent?.p)&&Number.isFinite(ent.r)&&ent.r>=0)found.push(ent);
      }
      return {mode,fit:found};
    }
    function project(idOrX,y,z){
      if(!presented())return null;
      let p;
      if(typeof idOrX==='string'){const node=ids.get(idOrX);if(!node)return null;p=node.getWorldPosition(new T.Vector3());}
      else if(typeof idOrX==='number')p=V([idOrX,y,z]);
      else if(vec(idOrX))p=V(idOrX);else if(idOrX?.isVector3)p=idOrX.clone();else return null;
      if(!p.toArray().every(Number.isFinite))return null;
      const rs=getRect();if(rs.width<30||rs.height<30)return null;
      const raw=p.clone().project(cam);if(!raw.toArray().every(Number.isFinite))return null;
      return {x:rs.left+(raw.x+1)*rs.cssW*.5,y:rs.top+(1-raw.y)*rs.cssH*.5,z:raw.z,
        world:p.toArray(),visible:Math.max(Math.abs(raw.x),Math.abs(raw.y),Math.abs(raw.z))<=1};
    }
    let slicePaint=null,sharePaint=null,pickPaint=false,receipt=null;
    const rectValues=r=>[r.left,r.top,r.cssW,r.cssH,r.width,r.height];
    const sameView=(a,b)=>!!a&&!!b&&a.every((v,i)=>Math.abs(v-b[i])<1e-6);
    function retireFrame(){hasFrame=pickPaint=false;slicePaint=sharePaint=receipt=null;}
    function stamp(){
      const gl=renderer.getContext?.(),info=renderer.info?.render,rs=getRect(),box=rectValues(rs);
      if(destroyed||!gl||renderer.domElement!==canvas||gl.canvas!==canvas||gl.isContextLost?.()!==false||
         canvas.hidden||root.document?.hidden||!Number.isSafeInteger(info?.frame)||
         !box.every(Number.isFinite)||Math.min(rs.width,rs.height,rs.cssW,rs.cssH)<30||
         ![gl.drawingBufferWidth,gl.drawingBufferHeight].every(n=>Number.isFinite(n)&&n>1))return null;
      return {gl,info,frame:info.frame,box,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
    }
    function sameSurface(a,b){
      return !!a&&!!b&&a.gl===b.gl&&a.info===b.info&&sameView(a.box,b.box)&&sameView(a.buffer,b.buffer);
    }
    function presented(){
      const current=stamp();
      if(hasFrame&&sameSurface(receipt,current)&&receipt.frame===current.frame)return true;
      retireFrame();return false;
    }
    // Drag the actual solid fraction, not an axis-aligned proxy: in a
    // corner, edge or face each owner moves on its own original ray.
    // A line-of-sight pull has no measurable screen displacement.
    function beginOwnerDrag(cx,cy){
      if(contextLost()||!presented()||!sharePaint||
        !Number.isFinite(cx)||!Number.isFinite(cy))return null;
      const at=sharePaint,rect=()=>{const r=getRect();return [r.left,r.top,r.cssW,r.cssH,r.width,r.height];},
        same=(a,b)=>a.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1e-6),
        box=rect(),inside=(x,y)=>x>=box[0]&&y>=box[1]&&x<=box[0]+box[2]&&y<=box[1]+box[3];
      if(!same(at.box,box)||!inside(cx,cy))return null;
      const ray=new T.Raycaster();ray.setFromCamera({x:2*(cx-box[0])/box[2]-1,y:1-2*(cy-box[1])/box[3]},cam);
      let owner,point;
      for(const hit of ray.intersectObject(model,true)){
        const obj=hit.object,mat=Array.isArray(obj.material)?obj.material[hit.face?.materialIndex||0]:obj.material;
        if(!obj.isMesh||!mat?.visible||mat.transparent&&mat.opacity<.95)continue;
        let n=obj;while(n&&n.visible)n=n.parent;if(n)continue;
        // Opaque frame rails are foreground, never handles.
        owner=pieces.find(g=>obj===g.node.shell||obj===g.node.cap);
        if(!owner)return null;point=hit.point;break;
      }
      if(!owner||pieces.length<2)return null;
      const end=point.clone().add(V(owner.displacement)),p=project(point),q=project(end);
      const dx=q.x-p.x,dy=q.y-p.y,len=dx*dx+dy*dy;
      if(!Number.isFinite(len)||len<11*11)return null;
      const pose=cam.matrixWorld.elements.slice(),lens=cam.projectionMatrix.elements.slice(),start=at.expansion;
      let alive=true,engaged=false;
      return (x,y)=>{
        if(!alive||contextLost()||!presented()||!sharePaint||sharePaint.q!==at.q||sharePaint.ownerSet!==at.ownerSet||!same(box,rect())||
           !same(pose,cam.matrixWorld.elements)||!same(lens,cam.projectionMatrix.elements)||
           root.document?.hidden||canvas.hidden||!Number.isFinite(x)||!Number.isFinite(y)||!inside(x,y)){
          alive=false;return null;
        }
        const projected=((x-cx)*dx+(y-cy)*dy)/Math.sqrt(len);
        if(!engaged&&Math.abs(projected)<2)return start;
        engaged=true;return clamp(start+projected/Math.sqrt(len),0,1);
      };
    }
    const contextLost=()=>{
      const lost=renderer.getContext?.()?.isContextLost?.()===true;
      if(lost)retireFrame(); // only a new genuine render may grant another grip
      return lost;
    };
    function beginSliceGrip(cx,cy,request,touch=false,onUnresolved=null){
      if(contextLost()||!presented()||!slicePaint||slicePaint.mode!==request)return null;
      const axis=request.axisIndex,base=request.offset,span=current.a*UNIT,rect=()=>{const r=getRect();return [r.left,r.top,r.cssW,r.cssH,r.width,r.height];};
      const b=rect(),same=(x,y)=>x.length===y.length&&x.every((v,i)=>Math.abs(v-y[i])<1e-6);
      if(!same(b,slicePaint.box)||!Number.isFinite(cx)||!Number.isFinite(cy)||cx<b[0]||cy<b[1]||cx>b[0]+b[2]||cy>b[1]+b[3])return null;
      const ray=new T.Raycaster();
      function first(x,y){
        if(x<b[0]||y<b[1]||x>b[0]+b[2]||y>b[1]+b[3])return null;
        ray.setFromCamera({x:(x-b[0])*2/b[2]-1,y:1-(y-b[1])*2/b[3]},cam);
        for(const hit of ray.intersectObject(model,true)){
          const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex||0]:o.material;
          if(!o.isMesh||!m||!m.visible||m.transparent&&m.opacity<.95||m.clippingPlanes?.some(p=>p.distanceToPoint(hit.point)<-1e-6))continue;
          let n=o;while(n&&n.visible)n=n.parent;if(n)continue;
          return o.userData.sliceGrip?hit.point:false; // solid foreground can never be clicked through
        }return null;
      }
      let got=first(cx,cy);const direct=Boolean(got);
      if(got===null&&touch)for(const [x,y] of [[0,6],[0,-6],[6,0],[-6,0],[4,4],[-4,4],[4,-4],[-4,-4]]){
        const near=first(cx+x,cy+y);if(near){got=near;break;}
      }
      if(!got)return null;
      const end=got.clone();end.setComponent(axis,end.getComponent(axis)+span);const p=project(got),q=project(end);
      const dx=q.x-p.x,dy=q.y-p.y,len=dx*dx+dy*dy;
      // An actual handle with an unresolved screen direction is not empty space.
      // Report the direct contact only; keep the original nearby-touch tolerance.
      if(len<32*32){if(direct&&typeof onUnresolved==='function')onUnresolved();return null;}
      const pose=cam.matrixWorld.elements.slice(),lens=cam.projectionMatrix.elements.slice(),kind=slicePaint.q,side=request.keep,layout=model.userData.layout;
      let live=true,moved=false;
      return (x,y)=>{
        if(!live||contextLost()||!presented()||!slicePaint||!same(b,rect())||!same(pose,cam.matrixWorld.elements)||!same(lens,cam.projectionMatrix.elements)||slicePaint.q!==kind||model.userData.layout!==layout||previousInspection?.axisIndex!==axis||previousInspection?.keep!==side){live=false;return null;}
        if(!Number.isFinite(x)||!Number.isFinite(y)||x<b[0]||y<b[1]||x>b[0]+b[2]||y>b[1]+b[3]||!moved&&Math.hypot(x-cx,y-cy)<2)return null;
        moved=true;return Math.max(0,Math.min(100,Math.round(200*(base+((x-cx)*dx+(y-cy)*dy)/len))/2));
      };
    }
    function pickSite(clientX,clientY) {
      // A rebuilt coordination mesh is not selectable until that exact frame
      // has actually been rendered. A lost/no-op draw otherwise picks a new
      // species and changes its measured coordination beneath the old image.
      if(!presented()||!pickPaint||!current||previousInspection?.mode==='slice'||model.userData.mode==='share')return null;
      const rs=getRect();
      if(!Number.isFinite(clientX)||!Number.isFinite(clientY)||rs.cssW<30||rs.cssH<30)return null;
      const x=(clientX-rs.left)/rs.cssW,y=(clientY-rs.top)/rs.cssH;
      if(x<0||x>1||y<0||y>1)return null;
      const ray=new T.Raycaster(undefined,undefined,cam.near,cam.far);
      ray.params.Line.threshold=(cam.top-cam.bottom)/rs.cssH*1.35;
      ray.setFromCamera(new T.Vector2(x*2-1,1-y*2),cam);
      const families=previousInspection?.mode==='coord'||previousInspection?.mode==='pair'?[atomRig,inspectionRig,frameRig]:[atomRig,frameRig];
      for(const hit of ray.intersectObjects(families,true)){
        const mesh=hit.object;
        if(mesh.isSprite)continue;
        const material=Array.isArray(mesh.material)?mesh.material[hit.face?.materialIndex??0]:mesh.material;
        if(!material||material.visible===false||material.opacity<=0)continue;
        let ref=null,visible=true,annotation=false;
        for(let n=mesh;n;n=n.parent){
          if(n.visible===false){visible=false;break;}
          annotation||=n.userData.annotation===true;
          if(!ref&&n.userData.primarySiteId!=null)ref=n;
          if(n===model)break;
        }
        if(!visible||annotation)continue;
        // The nearest actual rendered object wins even when it isn't a
        // selectable site. Do not go through an atom, boundary or link.
        if(!ref||ref.userData.inactive||ref.userData.reference===false||!(mesh.isMesh||mesh.isInstancedMesh))return null;
        const id=ref.userData.primarySiteId;
        return current.sites.some(s=>s.id===id)?id:null;
      }
      return null;
    }
    function labels(rs,show,inspection,q) {
      for(const s of Object.values(label))if(s)s.visible=false;
      if(!show||!Object.values(label).some(Boolean))return;
      const camHeight=cam.top-cam.bottom,camWidth=cam.right-cam.left,onScreen=[],drawn=[];
      const density=rs.height/camHeight;
      for(const n of atomNodes) {
        if(n.g.visible===false||n.shell.visible===false)continue;
        const p=n.g.getWorldPosition(new T.Vector3()),clip=p.clone().project(cam),radius=n.radius*n.radiusMultiplier;
        if(inspection?.mode==='slice'&&Number.isFinite(inspection.plane)&&Number.isInteger(inspection.axisIndex)){
          const coordinate=p.getComponent(inspection.axisIndex)/(q.a*UNIT);
          if(inspection.keep==='high'?coordinate<inspection.plane:coordinate>inspection.plane)continue;
        }
        onScreen.push({n,p,clip,radius});
      }
      // Keep the one label near the reference owner, not the outer lattice.
      // Reserve actual swept rail/sector envelopes *relative to that owner*,
      // so the chosen safe offset follows the same physical piece smoothly
      // throughout splitting/recombining rather than jumping between slots.
      if(pieces.length){
        const ref=onScreen.find(o=>o.n.primary);
        if(!ref)return;
        const s=label[ref.n.el];if(!s)return;
        const w=clamp(ref.radius*density*1.56,36,50),h=w*64/164;
        const primary=pieces.find(p=>p.p.primary);if(!primary)return;
        const signature=[q.structure,q.aExact,ref.n.g.userData.siteId,ref.radius,rs.width,rs.height,
          ...model.matrixWorld.elements,...cam.matrixWorld.elements,...cam.projectionMatrix.elements].join('|');
        if(shareBadgeMemo?.signature!==signature){
          const point=p=>{const v=model.localToWorld(V(p)).project(cam);
            return [(v.x+1)*rs.width*.5,(1-v.y)*rs.height*.5];};
          const origin=point(ZERO),tip=point(primary.displacement),travel=[tip[0]-origin[0],tip[1]-origin[1]],
            unit=q.a*UNIT,shapes=[],hw=w/2,hh=h/2;
          // A translated rod segment sweeps its convex quadrilateral; a
          // translating whole sphere bounds its true capped sector. The
          // same separations also protect the projected rounded rail skin.
          function envelope(points,pad){
            const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
            const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
            const side=list=>{const result=[];for(const p of list){
              while(result.length>1&&cross(result.at(-2),result.at(-1),p)<=1e-9)result.pop();
              result.push(p);
            }return result;};
            const lo=side(sorted),hi=side(sorted.slice().reverse()),hull=lo.slice(0,-1).concat(hi.slice(0,-1));
            if(!hull.length)hull.push(sorted[0]);
            const axes=[[1,0],[0,1]];
            for(let i=0;i<hull.length;i++){
              const a=hull[i],b=hull[(i+1)%hull.length],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
              if(len>1e-8)axes.push([-dy/len,dx/len]);
            }
            shapes.push(axes.map(([a,b])=>{
              const v=points.map(p=>a*p[0]+b*p[1]),margin=pad+Math.abs(a)*hw+Math.abs(b)*hh;
              return [a,b,Math.min(...v)-margin,Math.max(...v)+margin];
            }));
          }
          function rails(frame,delta){
            for(const rod of frame.children){
              const data=rod.userData.segments;if(!data)continue;
              const pad=(rod.userData.reference?.014:.0065)*unit*density+2.5;
              for(const {a,b} of data){
                const p=mul(a,unit),r=mul(b,unit);
                envelope([point(p),point(r),point(add(p,delta)),point(add(r,delta))],pad);
              }
            }
          }
          if(mergedFrame)rails(mergedFrame,ZERO);
          for(const p of pieces){
            const relative=sub(p.displacement,primary.displacement);
            rails(p.frame,relative);
            envelope([origin,point(relative)],p.node.radius*p.node.radiusMultiplier*density+3);
          }
          const within=(x,y)=>x>=hw+5&&x<=rs.width-hw-5&&y>=hh+5&&y<=rs.height-hh-5;
          const valid=(x,y)=>within(x,y)&&within(x+travel[0],y+travel[1])&&
            shapes.every(shape=>shape.some(([a,b,min,max])=>a*x+b*y<min||a*x+b*y>max));
          let slot=null;
          // A few pixels of radial quantisation keep the choice stable and
          // bias equal-distance slots to the upper-right rather than hiding
          // the ion or moving its label to the far edge of the lattice.
          const nearLimit=Math.max(140,Math.min(rs.width,rs.height)*.45);
          for(let r=0;r<=nearLimit&&!slot;r+=3){
            const count=r?Math.max(12,Math.ceil(2*Math.PI*r/5)):1;
            for(let i=0;i<count;i++){
              const angle=-Math.PI/3+i*2*Math.PI/count,x=origin[0]+r*Math.cos(angle),y=origin[1]+r*Math.sin(angle);
              if(valid(x,y)){slot=[x,y];break;}
            }
          }
          // In a cramped or heavily zoomed viewport, do not cover a
          // physical object merely to force the symbol to remain visible.
          if(!slot){
            let best=Infinity;
            for(let y=hh+5;y<=rs.height-hh-5;y+=10)for(let x=hw+5;x<=rs.width-hw-5;x+=10){
              const d=Math.hypot(x-origin[0],y-origin[1]);
              if(d<best&&valid(x,y)){slot=[x,y];best=d;}
            }
            if(slot){
              const [sx,sy]=slot;
              for(let y=sy-9;y<=sy+9;y+=2)for(let x=sx-9;x<=sx+9;x+=2){
                const d=Math.hypot(x-origin[0],y-origin[1]);
                if(d<best&&valid(x,y)){slot=[x,y];best=d;}
              }
            }
          }
          shareBadgeMemo={signature,offset:slot?[slot[0]-origin[0],slot[1]-origin[1]]:null};
        }
        const offset=shareBadgeMemo.offset;if(!offset)return;
        s.position.set(ref.clip.x+2*offset[0]/rs.width,ref.clip.y-2*offset[1]/rs.height,ref.clip.z).unproject(cam);
        s.scale.set(w/density,h/density,1);s.visible=true;
        s.userData.siteId=ref.n.g.userData.siteId;
        return;
      }
      const verifyCut=model.userData.mode==='cut';
      const labelRight=verifyCut?new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0):null,
        labelUp=verifyCut?new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1):null,
        viewNormal=verifyCut?new T.Vector3().setFromMatrixColumn(cam.matrixWorld,2):null;
      const needsCutAnchor=n=>verifyCut&&n.n.g.userData.side.some((side,i)=>side!==0&&
        Math.abs(viewNormal.getComponent(i))*n.radius*rs.cssH/camHeight<=1.5);
      function cutHit(n,x,y){
        cutBadgeRay.setFromCamera(badgeNdc.set(x,y),cam);
        const eligible=[];
        for(const o of onScreen){
          const gap=Math.hypot((x-o.clip.x)*camWidth*.5,(y-o.clip.y)*camHeight*.5);
          if(gap>o.radius+1e-7)continue;
          for(const m of [o.n.shell,o.n.cap])if(m?.visible&&m.material?.visible!==false)eligible.push(m);
        }
        const hit=cutBadgeRay.intersectObjects(eligible,false).find(({object,point})=>
          !object.material.clippingPlanes?.some(plane=>plane.distanceToPoint(point)<0));
        return hit?.object.parent===n.n.g;
      }
      // A shared corner/edge can place its mathematical centre on empty
      // paper or directly above a different species. Preserve a true centre
      // whenever possible, otherwise look for nearby visible material of
      // that same particle. Never pin a chemical symbol through another ion.
      function cutAnchor(n){
        if(cutHit(n,n.clip.x,n.clip.y))return {p:n.p,clip:n.clip};
        const tryPoint=p=>{
          const clip=p.clone().project(cam);
          if(!cutHit(n,clip.x,clip.y))return null;
          // A moved anchor must lie inside the visible face, not on an
          // exact triangle seam which a raster pixel may resolve differently.
          for(const [dx,dy] of [[-.42,0],[.42,0],[0,-.42],[0,.42]])
            if(!cutHit(n,clip.x+2*dx/Math.max(1,rs.cssW),clip.y+2*dy/Math.max(1,rs.cssH)))return null;
          return {p,clip};
        };
        const inward=V(n.n.g.userData.side).normalize();
        for(const fraction of [.22,.42,.65]){
          if(inward.lengthSq()>0){const found=tryPoint(n.p.clone().addScaledVector(inward,n.radius*fraction));if(found)return found;}
          for(let i=0;i<8;i++){
            const angle=i*Math.PI/4,s=n.radius*fraction;
            const found=tryPoint(n.p.clone().addScaledVector(labelRight,s*Math.cos(angle)).addScaledVector(labelUp,s*Math.sin(angle)));
            if(found)return found;
          }
        }
        return null;
      }
      for(const [el,s] of Object.entries(label)){
        if(!s)continue;
        const nodes=onScreen.filter(o=>!o.n.marker&&o.n.el===el&&(o.n.primary||pieces.length))
          .filter(m=>Math.abs(m.clip.x)<.88&&Math.abs(m.clip.y)<.89)
          .sort((o,p)=>o.clip.z-p.clip.z);
        for(const n of nodes){
          let aimed=false;
          const occluded=onScreen.some(x=>{
            if(x===n||x.clip.z>=n.clip.z-.00001)return false;
            const gap=Math.hypot((n.clip.x-x.clip.x)*camWidth*.5,(n.clip.y-x.clip.y)*camHeight*.5);
            if(gap>=x.radius)return false;
            if(!x.n.marker&&gap<x.radius*.79)return true;
            // A nearby shell's rim can also hide this anchor. Check only
            // that small annulus against the actual shell/seated cut face,
            // so a cut-away quadrant does not become a solid obstruction.
            if(!aimed){
              badgeRay.setFromCamera(badgeNdc.set(n.clip.x,n.clip.y),cam);
              badgeRay.far=scratch.copy(n.p).sub(badgeRay.ray.origin).dot(badgeRay.ray.direction)-1e-7;
              aimed=true;
            }
            return [x.n.shell,x.n.cap].some(mesh=>{
              if(!mesh?.visible)return false;
              mesh.updateWorldMatrix(true,false);
              return badgeRay.intersectObject(mesh,false).some(({point})=>
                !mesh.material.clippingPlanes?.some(plane=>plane.distanceToPoint(point)<0));
            });
          });
          if(occluded)continue;
          const anchor=needsCutAnchor(n)?cutAnchor(n):{p:n.p,clip:n.clip};
          if(!anchor)continue;
          const w=clamp(n.radius*density*1.56,36,50),h=w*64/164;
          const x=(anchor.clip.x+1)*rs.width*.5,y=(1-anchor.clip.y)*rs.height*.5;
          if(x-w/2<4||x+w/2>rs.width-4||y-h/2<4||y+h/2>rs.height-4)continue;
          if(drawn.some(d=>Math.abs(d.x-x)<(d.w+w)/2+4&&Math.abs(d.y-y)<(d.h+h)/2+3))continue;
          drawn.push({x,y,w,h});
          s.position.copy(anchor.p);
          s.scale.set(w/density,h/density,1);s.visible=true;
          s.userData.siteId=n.n.g.userData.primarySiteId||n.n.g.userData.siteId;
          break;
        }
      }
    }
    // The original standalone and the hosted physical apparatus commit
    // exactly the same sectors, cell framework, palettes and sharing state.
    function updateGeometry(o,q){
      const focus=KINDS.includes(o.focus)?o.focus:(KINDS[o.phase]||'all'),
        mode=o.mode==='cut'||o.mode==='share'?o.mode:'whole',
        layout=Core.layoutModes.includes(o.layout)?o.layout:'single',
        site=o.siteId ?? q.samples[focus] ?? null, shared=mode==='share'&&site?Core.share(q,site):null,
        realMode=shared?.ok?'share':mode==='cut'?'cut':'whole';
      const k=[q.structure,q.a,layout,focus,realMode,shared?.ok?site:''].join('|');
      if(key!==k||!current){
        clean();if(!(realMode==='share'?buildSharing(q,shared):buildNormal(q,layout,focus,realMode)))return false;
        key=k;current=q;
      }
      // Distinguish exact input from rounded geometry even when q.a is the same double.
      model.userData={mode:realMode,layout,focus,a:q.a,aExact:q.aExact,referenceCellId:'0,0,0',selectedSite:shared?.ok?site:null};
      const colors=JSON.stringify(o.colors||{});if(colors!==currentColors){currentColors=colors;setPalette(o.colors);}
      const scale=clamp(f(o.ballScale,1),.7,1.3);
      for(const n of atomNodes){n.radiusMultiplier=n.marker?1:scale;n.g.scale.setScalar(n.radius*n.radiusMultiplier);n.g.userData.radius=n.radius*n.radiusMultiplier;}
      placeShare(clamp(f(o.expansion,0),0,1));
      return {realMode,scale};
    }
    function render(o={}) {
      retireFrame();if(destroyed||!o.solution?.ok||!Number.isFinite(o.solution.a))return false;
      const rs=getRect(),q=o.solution;if(rs.width<30||rs.height<30)return null;
      const dpr=clamp(f(root.devicePixelRatio,1),1,1.75);
      if(lastW!==rs.width||lastH!==rs.height||lastDpr!==dpr){
        if(typeof renderer.setDrawingBufferSize==='function')renderer.setDrawingBufferSize(rs.width,rs.height,dpr);
        else {renderer.setPixelRatio?.(dpr);renderer.setSize(rs.width,rs.height,false);}
        lastW=rs.width;lastH=rs.height;lastDpr=dpr;
      }
      const before=stamp();if(!before)return null;
      const state=updateGeometry(o,q);if(!state)return false;
      const {realMode,scale}=state;
      const inspection=inspectFrame(o.inspection,q,realMode,scale);
      fit(o,q,rs,inspection.fit);model.updateMatrixWorld(true);
      labels(rs,o.showLabels!==false&&inspection.mode?.mode!=='coord',inspection.mode,q);
      renderer.render(scene,cam);
      const after=stamp();
      // A prepared lattice is not a new observation. Even if the GPU has
      // not dispatched its loss event yet, expose no pick/scale authority.
      if(!sameSurface(before,after)||after.frame!==before.frame+1||
         !Number.isFinite(after.info.triangles)||after.info.triangles<=0)return null;
      hasFrame=pickPaint=true;receipt=after;
      const box=rectValues(rs);
      if(inspection.mode?.mode==='slice')slicePaint={mode:inspection.mode,q,box};
      if(!inspection.mode&&realMode==='share'&&pieces.length>1)sharePaint={q,box,ownerSet:pieces,expansion:clamp(f(o.expansion,0),0,1)};
      return true;
    }
    function destroy(){
      if(destroyed)return;destroyed=true;retireFrame();
      if(previousInspection){try{inspectFrame(null,current,'whole');}catch(_){inspectionRig.clear();}}
      clean();for(const a of owned)a.dispose();owned.clear();
      if(embedded)model.removeFromParent();
      else{scene.environment=null;if(canvas.style)canvas.style.background=wasBackground||'';renderer.dispose();}
    }
    if(embedded)return Object.freeze({root:model,update(o={}){
      // The host owns every view and frame. Only the original local nearest
      // shell is enabled; a site ID is resolved by the original known-cell
      // core, and caller-provided points or renderer clipping cannot enter.
      const q=o.solution;
      if(destroyed||!q?.ok||!Number.isFinite(q.a)||!Core.layout(q,'single')?.ok)return false;
      let request=null;
      if(o.inspection){const i=o.inspection;
        if(i.mode!=='coord'||typeof i.siteId!=='string'||Object.keys(i).some(k=>!['mode','siteId'].includes(k))||!Inspect?.update||!InspectCore?.coordination||o.mode&&o.mode!=='whole'||o.focus&&o.focus!=='all')return false;
        const shell=InspectCore.coordination(q,i.siteId);if(!shell?.ok)return false;
        const center=Object.freeze({...shell.center,primarySiteId:i.siteId});
        const nearest=Object.freeze(shell.nearest.map(p=>Object.freeze({...p,primarySiteId:q.sites.find(s=>s.position.every((v,j)=>v===p.position[j]))?.id})));
        request=Object.freeze({mode:'coord',center,nearest});
      }
      const state=updateGeometry(request?{...o,mode:'whole',focus:'all'}:o,q);if(!state)return false;
      if(request||previousInspection)inspectFrame(request,q,state.realMode,state.scale);
      model.updateWorldMatrix(true,true);return true;
    },inspection:()=>previousInspection,dispose:destroy});
    return Object.freeze({render,project,pickSite,beginSliceGrip,beginOwnerDrag,contextLost,getPixelsPerNm:()=>presented()?lastScale:null,destroy});
  }
  function buildApparatus(T,parent,{Core,Inspect,InspectCore}={}){
    if(!T||parent?.isObject3D!==true)return null;
    return create(null,{Three:T,Core,Inspect,InspectCore},parent);
  }
  return Object.freeze({create,buildApparatus,WORLD_PER_NM:UNIT});
});
