/* Solid displacement exhibit. Geometry shares Core's applied state; no
 * spill, wet weighing, suspended float equilibrium or apparatus procedure. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DensityMeasureStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,TAU=2*PI,H=PI/2,R=2.65,AREA=PI*R*R,CX=3.9,SX=-4.45,N=104;
  const CENTER_ZERO=.89,WET=.947,DISH=.151,MEAN=2*DISH*(1-WET)*(WET/3+(1-WET)/4),
    FLOOR=CENTER_ZERO+MEAN,REST=.96,SCALE_OFFSET=3.31,POST_OFFSET=4.70;
  const defaults=Object.freeze({azimuth:351,elevation:17,zoom:1});
  const finite=(a,b)=>Number.isFinite(a)?a:b,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const level=ml=>CENTER_ZERO+ml/AREA;
  const rim=capacity=>level(capacity)+DISH; // The declared capacity is the upper valid brim, not a spill animation.
  const meniscusHeight=(r,ml)=>level(ml)+DISH*Math.pow(clamp((r/R-WET)/(1-WET),0,1),2);
  function sampleSize(volume){
    // Reserve ≥3 mL equivalent bottom clearance even at Core's 20 mL floor.
    // All dimensions are in cm. Keep the same body for every immersion of the trial.
    const r=R*Math.sqrt(volume/(volume+17));
    return {radius:r,height:volume/(PI*r*r)};
  }
  // Let the same solid travel *below* complete immersion without touching
  // the glass floor. The original minimum-valid-water clearance (3 mL of
  // the narrow bore) is a mechanical stop, not an extra displacement.
  const carriageFloor=level(3);
  function depthLimit(q){
    if(q?.immersionExact!=='100')return 0;
    const b=q.vessel==='wide'?28/25:1;
    const available=CENTER_ZERO+q.cylinderReading/(AREA*b*b)-sampleSize(q.params.volume).height-carriageFloor;
    return available>1e-9?available:0;
  }
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O||!canvas||!root.document?.createElement)return null;
    // Radius changes only for the explicitly selected wide kit. Keep the
    // original specimen, balance, physical y datum and narrow apparatus.
    let bore=1;
    const boreArea=()=>bore===1?AREA:AREA*bore*bore;
    const waterY=ml=>bore===1?level(ml):CENTER_ZERO+ml/boreArea();
    const mouthY=cap=>bore===1?rim(cap):waterY(cap)+DISH;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xecf6ed,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const previous=canvas.style?.background,originalAria=canvas.getAttribute?.('aria-label');
    let localMeniscus=false;
    function readWindow(on){
      if(on===localMeniscus)return;localMeniscus=on;
      if(canvas.dataset){if(on)canvas.dataset.meniscusWindow='local';else delete canvas.dataset.meniscusWindow;}
      if(on)canvas.setAttribute?.('aria-label','平视液面附近的原量筒刻度；显示局部，正面可看全台。');
      else if(originalAria!=null)canvas.setAttribute?.('aria-label',originalAria);
      else canvas.removeAttribute?.('aria-label');
    }
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 49% 30%,#fffef1 0%,#f1f8ee 63%,#e8f3eb 100%)';
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.031,119),assets=new Set();
    const keep=g=>{assets.add(g);return g;};
    const put=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const group=(p,id,x=0,y=0,z=0)=>{const g=put(p,new T.Group(),x,y,z);g.name=id;return g;};
    function mesh(p,g,m,id,x=0,y=0,z=0){
      const n=put(p,new T.Mesh(g,m),x,y,z);n.name=id;return n;
    }
    const simple=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const satin=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,specular:'#c0d5cf',shininess:32,...o}));
    const zh='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
      mono='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function pic(w,h,fn){
      const p=root.document.createElement('canvas');p.width=w;p.height=h;
      if(fn)fn(p.getContext('2d'),w,h);
      return p;
    }
    function map(w,h,fn){
      const t=keep(new T.CanvasTexture(pic(w,h,fn)));t.colorSpace=T.SRGBColorSpace;
      t.minFilter=T.LinearFilter;t.generateMipmaps=false;
      t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return t;
    }
    function ink(c,s,x,y,size,fill,w,f=zh,align='center'){
      c.font='700 '+size+'px '+f;c.fillStyle=fill;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y,w);
    }
    const env=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>pic(96,96,(c,w,h)=>{
      const g=c.createLinearGradient(6,2,w,h);
      g.addColorStop(0,'#fffdf0');g.addColorStop(.38,'#e5f0e5');g.addColorStop(.76,'#91ada5');g.addColorStop(1,'#b6ccc3');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffef8';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(7+i*2,2,20,82);c.fillRect(69,10,9,66);}
    }))));
    env.needsUpdate=true;env.colorSpace=T.SRGBColorSpace;
    const alloy=(c,r=.26,o={})=>satin(c,{envMap:env,combine:T.MixOperation,reflectivity:r,...o});
    scene.add(new T.HemisphereLight(0xfffff5,0xbdd8d0,1.48));
    put(scene,new T.DirectionalLight(0xffefdc,1.54),-12,19,13);
    put(scene,new T.DirectionalLight(0xdaf9fc,.89),10,11,-13);
    const clear={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
    const glass=alloy('#c2e7df',.31,{...clear,opacity:.151,shininess:113}),
      lip=alloy('#8bbfb9',.41,{...clear,opacity:.70,shininess:134}),
      footglass=alloy('#92bfb5',.29,{...clear,opacity:.253,shininess:87}),
      fluid=alloy('#64b8c8',.16,{...clear,opacity:.40,shininess:81}),
      surface=alloy('#82cbd1',.23,{...clear,opacity:.55,specular:'#effff2',shininess:100}),
      lineFluid=simple('#3a9eaf',{...clear,opacity:.74}),
      white=alloy('#e8efe1',.23), pale=alloy('#d4e3d5',.20), green=alloy('#557f77',.245),
      dark=alloy('#385d58',.27), silver=alloy('#b7cbbd',.40),
      cream=alloy('#fbf3dd',.18), warm=alloy('#a75c37',.2),
      dash=simple('#487d83',{...clear,opacity:.86});
    const box=keep(new T.BoxGeometry()),flat=keep(new T.PlaneGeometry()),cyl=keep(new T.CylinderGeometry(1,1,1,N,1)),
      side=keep(new T.CylinderGeometry(R,R,1,N,1,true)),disk=keep(new T.CircleGeometry(R,N)),rings=new Map();
    function block(p,id,w,h,d,m,x,y,z=0){
      const n=mesh(p,box,m,id,x,y,z);n.scale.set(w,h,d);return n;
    }
    function plate(p,id,w,h,m,x,y,z=0){
      const n=mesh(p,flat,m,id,x,y,z);n.scale.set(w,h,1);return n;
    }
    function rod(p,id,r,h,m,x,y,z=0){
      const n=mesh(p,cyl,m,id,x,y,z);n.scale.set(r,h,r);return n;
    }
    function ring(p,id,r,t,m,x,y,z=0){
      const k=r+':'+t;
      if(!rings.has(k))rings.set(k,keep(new T.TorusGeometry(r,t,12,N)));
      const n=mesh(p,rings.get(k),m,id,x,y,z);n.rotation.x=-H;return n;
    }
    function lathe(profile){
      const g=keep(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),N));g.computeBoundingBox();return g;
    }
    function roundedRect(w,d,round){
      const s=new T.Shape(),x=-w*.5,y=-d*.5;
      s.moveTo(x+round,y);s.lineTo(x+w-round,y);s.quadraticCurveTo(x+w,y,x+w,y+round);
      s.lineTo(x+w,y+d-round);s.quadraticCurveTo(x+w,y+d,x+w-round,y+d);
      s.lineTo(x+round,y+d);s.quadraticCurveTo(x,y+d,x,y+d-round);s.lineTo(x,y+round);s.quadraticCurveTo(x,y,x+round,y);
      return s;
    }
    function caseBase(p,id,w,d,r,depth,m,y){
      const g=keep(new T.ExtrudeGeometry(roundedRect(w,d,r),{depth,bevelEnabled:true,bevelThickness:.085,
        bevelSize:.082,bevelSegments:3,steps:1,curveSegments:10}));
      const n=mesh(p,g,m,id,0,y,0);n.rotation.x=-H;return n;
    }
    const shadowMap=map(96,96,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      g.addColorStop(0,'rgba(37,81,64,.28)');g.addColorStop(.55,'rgba(40,85,69,.13)');g.addColorStop(1,'rgba(45,85,70,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }),shadow=simple('#fff',{map:shadowMap,depthWrite:false,transparent:true});
    function shade(p,w,d){
      const n=plate(p,'studio-contact-shadow',w,d,shadow,0,-.245,0);n.rotation.x=-H;n.renderOrder=-20;return n;
    }

    const rig=group(scene,'density-rig'),scale=group(rig,'electronic-weighing-station',SX,0,0),tube=group(rig,'graduated-cylinder',CX,0,0);
    const shadeScale=shade(scale,10.3,8.7),shadeTube=shade(tube,10.1,8.8);
    // The scale, cylinder and stand share one footing, above the contact
    // shadow. Keep all three upper seating surfaces fixed.
    const benchY=-.212,soleY=benchY+.085; // caseBase has a .085 bevel on either end.
    caseBase(scale,'scale-rubber-sole',6.49,6.18,.38,.090-soleY,dark,soleY);
    caseBase(scale,'porcelain-scale-housing',6.58,6.26,.41,.52,white,.071);
    caseBase(scale,'scale-inner-gasket',5.16,4.64,.36,.115,green,.59);
    // The two actual weighing surfaces use a quiet stainless finish.
    // Longitudinal stock grain on the shoulder and turned grain on the
    // round pan, not additional ridges, calibration marks or contact solids.
    const panAtlas=map(512,256,(c,w,h)=>{
      const im=c.createImageData(w,h),hash=(x,y)=>{
        let a=Math.imul(x+173,1597334677)^Math.imul(y+97,3812015801);
        a^=a>>>13;a=Math.imul(a,1274126177);return ((a^a>>>16)>>>0)/4294967295;
      };
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const turned=x>=256,edge=turned?x>=504:x>=248;
        const base=edge?(turned?[183,195,193]:[167,180,178]):turned?[196,205,202]:[180,191,188];
        const r=Math.hypot((x-380)/120,(y-128)/120);
        const v=edge?0:turned?
          2.5*Math.sin(r*TAU*35)+1.6*(hash(Math.floor(r*240),0)-.5)+1.1*(hash(x,y)-.5):
          2.9*(hash(0,y)-.5)+1.8*Math.sin(y*.218+x*.008)+1.2*(hash(x,y)-.5);
        const i=(y*w+x)*4;
        for(let k=0;k<3;k++)im.data[i+k]=Math.round(Math.max(0,Math.min(255,base[k]+v)));
        im.data[i+3]=255;
      }
      c.putImageData(im,0,0);
    });
    panAtlas.minFilter=T.LinearMipmapLinearFilter;panAtlas.generateMipmaps=true;panAtlas.needsUpdate=true;
    // Do not change the shared silver finish on the other fittings.
    const panFinish=alloy('#fff',.40,{map:panAtlas});
    const shoulder=caseBase(scale,'brushed-weighing-pan',4.99,4.49,.31,.14,panFinish,.724);
    const shoulderGeo=shoulder.geometry;
    shoulderGeo.computeBoundingBox();
    const sp=shoulderGeo.attributes.position,suv=shoulderGeo.attributes.uv,sb=shoulderGeo.boundingBox;
    for(const gr of shoulderGeo.groups)for(let i=gr.start;i<gr.start+gr.count;i++){
      if(gr.materialIndex===0)suv.setXY(i,(4+240*(sp.getX(i)-sb.min.x)/(sb.max.x-sb.min.x))/512,
        (8+240*(sp.getY(i)-sb.min.y)/(sb.max.y-sb.min.y))/256);
      else suv.setXY(i,252/512,.5);
    }
    suv.needsUpdate=true;
    const actualPan=rod(scale,'scale-actual-pan',2.53,.041,panFinish,0,REST-.0205,0);
    // The original cylinder stock is used elsewhere. Clone its vertices and
    // triangles exactly; only the pan's cap UVs enter the radial atlas zone.
    const panGeo=keep(cyl.clone()),pn=panGeo.attributes.normal,puv=panGeo.attributes.uv;
    for(let i=0;i<puv.count;i++){
      if(Math.abs(pn.getY(i))>.999)puv.setXY(i,(260+240*puv.getX(i))/512,(8+240*puv.getY(i))/256);
      else puv.setXY(i,508/512,.5);
    }
    puv.needsUpdate=true;actualPan.geometry=panGeo;
    ring(scale,'tray-machining',2.43,.008,pale,0,REST-.006,0);
    const massFaces=new Map(),massMap=map(704,249);
    // The whole bench minifies this face by more than 20× along the tilted
    // short axis; bilinear texels alone drop strokes between pixels.
    massMap.minFilter=T.LinearMipmapLinearFilter;massMap.generateMipmaps=true;
    const massScreenMat=simple('#fff',{map:massMap,polygonOffset:true,polygonOffsetFactor:-.8,polygonOffsetUnits:-1});
    // A tilted box would stand on its lower rear corners instead of the
    // rubber sole. Chamfer those corners and extend the sloping face to the
    // LCD, with 0.01 mm of depth separation for the printing.
    const shieldDepth=.695,screenOffset=.387,caseShape=keep(box.clone()),corners=caseShape.getAttribute('position');
    for(let i=0;i<corners.count;i++){
      if(corners.getZ(i)>0)corners.setZ(i,(screenOffset-.001)/shieldDepth);
      else if(corners.getY(i)<0)corners.setY(i,-.25);
    }
    caseShape.computeVertexNormals();
    for(const sign of [-1,1]){
      const bevel=group(scale,'gauge-display-panel',0,.317,sign*3.030);
      if(sign<0)bevel.rotation.y=PI;
      const shield=mesh(bevel,caseShape,green,'gauge-display-housing',0,-.111,.083);
      shield.scale.set(4.83,.822,shieldDepth);
      shield.rotation.x=-.565;
      // Inset within the existing shield with room for tall, readable digits.
      const p=plate(bevel,'weighing-display',4.57,.772,massScreenMat,0,
        shield.position.y+screenOffset*Math.sin(.565),shield.position.z+screenOffset*Math.cos(.565));
      p.rotation.x=shield.rotation.x;
      p.renderOrder=3;
      block(bevel,'control-lip-left',.277,.127,.211,cream,-2.65,-.016,.191);
      block(bevel,'control-lip-right',.277,.127,.211,cream,2.65,-.016,.191);
      p.userData={mayReadWhenDryOnly:true};massFaces.set(sign,p);
    }
    // Match the recorded dry-mass precision; the texture is an instrument,
    // not a separately rounded observation. Keep the unloaded 0.0 notation.
    const massLabel=new Intl.NumberFormat('zh-CN',{minimumFractionDigits:1,maximumFractionDigits:3,useGrouping:false});
    let massKey=null;
    function drawMass(q,dry){
      // Keep opposite sides of an exact rounding boundary distinct even
      // when they collapse to the same IEEE Number. Only the display rounds.
      const value=dry?q.params.mass:0,source=dry?(q.paramsExact?.mass??value):0,key=source+'|'+dry;
      if(key===massKey)return;
      massKey=key;
      const im=massMap.image,c=im.getContext('2d'),w=im.width,h=im.height;
      c.fillStyle='#e4e9d8';c.fillRect(0,0,w,h);
      c.fillStyle='#eef0dd';c.fillRect(12,12,w-24,h-24);
      c.fillStyle='#b9d3c4';c.fillRect(12,12,130,h-24);
      ink(c,dry?'干样':'空秤',77,99,49,'#2b5958',114);
      ink(c,'称量台',77,168,34,'#3e6763',114);
      // Reserve vertical ink height even for the longest permitted value.
      const digits=massLabel.format(source);
      c.save();c.font='700 205px '+mono;
      c.translate(384,140);c.scale(Math.min(1,435/Math.max(1,c.measureText(digits).width)),1.27);
      c.fillStyle=c.strokeStyle='#173c3d';c.textAlign='center';c.textBaseline='middle';
      c.lineWidth=8;c.lineJoin='round';c.strokeText(digits,0,0);c.fillText(digits,0,0);c.restore();
      ink(c,'g',650,142,68,'#365e58',57,mono);
      massMap.needsUpdate=true;
      scale.userData={occupied:dry,massG:value,readingMode:dry?'dry-sample':'unloaded'};
      scale.traverse(n=>{if(n.name==='weighing-display')n.userData={massG:value,occupied:dry,mayReadWhenDryOnly:true};});
    }
    // The wide vessel moves the feet and stand outward with its larger
    // bore. These fixed cast parts still retain their original cm stock;
    // only the stand reach and height follow the selected vessel.
    const fixedStock=[];
    function keepStock(n,position=true){
      fixedStock.push({n,x:n.position.x,z:n.position.z,sx:n.scale.x,sz:n.scale.z,position});return n;
    }
    for(let i=0;i<3;i++){
      const a=(i+.20)*TAU/3,x=Math.cos(a)*3.1,z=Math.sin(a)*3.1,
        p=group(tube,'cylinder-perimeter-foot-'+i,x,.05,z);
      p.rotation.y=-a;keepStock(p,false);
      const footHeight=.114-benchY;
      block(p,'side-foot-silicone',1.55,footHeight,.86,dark,.25,.064-footHeight/2);
      block(p,'side-foot-porcelain',1.46,.38,.85,white,.26,.12);
      block(p,'side-foot-inlay',1.11,.057,.66,green,.27,.34);
    }
    for(const [r0,t,y,m] of [[R+.14,.09,.38,green],[R+.082,.099,.516,silver],[R+.098,.063,.625,lip]]){
      ring(tube,'open-cylinder-cradle',r0,t,m,0,y);
    }
    // The wall and heel are two finishes on the boundary of one glass
    // vessel, not intersecting closed shells. Keep the outer union of the
    // former profiles: their two linear heel segments meet at this datum.
    const heelSlope=(.135-.13)/(.252-.104),wallSlope=(.137-.121)/(.226-.157),
      heelJoin=(.121+wallSlope*.226-.13-heelSlope*.252)/(heelSlope-wallSlope),
      heelRadius=R+.13+heelSlope*(heelJoin+.252);
    const glassVariants=new Map();
    let baseVessel=null;
    function glassModel(capacity){
      const key=bore===1?capacity:capacity+'-wide';
      if(glassVariants.has(key))return glassVariants.get(key);
      const top=mouthY(capacity),y0=FLOOR;
      // The maximum valid fill reaches the original straight inner wall.
      // Neither the wet floor nor the mouth/lip is moved. The two material
      // meshes retain common seam vertices/normals and no internal end caps.
      const full=lathe([[0,y0-.320],[R+.026,y0-.320],[R+.13,y0-.252],
        [heelRadius,y0+heelJoin],[R+.137,y0-.157],[R+.137,top-.202],
        [R+.157,top-.104],[R+.141,top-.013],[R+.101,top+.035],[R+.052,top+.028],
        [R+.017,top+.016],[R,top+.003],[R,y0],[0,y0]]),
        points=full.parameters.points,cols=points.length,segments=full.parameters.segments,
        faces=full.index.array;
      // The fixed heel also serves the other capacity. Use the same unit
      // normal at each material seam instead of averaging a variable-length
      // neighbouring wall segment into the static bottom's shading.
      const heelN=new T.Vector2(1,-heelSlope).normalize()
        .add(new T.Vector2(1,-wallSlope).normalize()).normalize(),
        floorN=new T.Vector2(-1,1).normalize(),normals=full.getAttribute('normal');
      for(let j=0;j<=segments;j++){
        const a=j*TAU/segments,s=Math.sin(a),c=Math.cos(a);
        normals.setXYZ(j*cols+3,heelN.x*s,heelN.y,heelN.x*c);
        normals.setXYZ(j*cols+12,floorN.x*s,floorN.y,floorN.x*c);
      }
      normals.needsUpdate=true;
      function part(first,last,others=[]){
        const selected=[...Array.from({length:last-first+1},(_,i)=>first+i),...others],
          remap=new Map(),g=new T.BufferGeometry(),indices=[];
        for(let j=0;j<=segments;j++)for(const row of selected)remap.set(j*cols+row,remap.size);
        for(const [name,attribute] of Object.entries(full.attributes)){
          const data=new attribute.array.constructor(remap.size*attribute.itemSize);
          for(const [from,to] of remap)for(let k=0;k<attribute.itemSize;k++)data[to*attribute.itemSize+k]=attribute.array[from*attribute.itemSize+k];
          g.setAttribute(name,new T.BufferAttribute(data,attribute.itemSize,attribute.normalized));
        }
        const axis=i=>points[i%cols].x===0?1:0;
        for(let i=0;i<faces.length;i+=3){
          const a=remap.get(faces[i]),b=remap.get(faces[i+1]),c=remap.get(faces[i+2]);
          if(a!==undefined&&b!==undefined&&c!==undefined&&axis(faces[i])+axis(faces[i+1])+axis(faces[i+2])<2)indices.push(a,b,c);
        }
        g.setIndex(indices);g.computeBoundingBox();g.computeBoundingSphere();return keep(g);
      }
      if(!baseVessel)baseVessel=part(0,3,[12,13]);
      const wallPart=part(3,12);
      full.dispose();assets.delete(full);
      glassVariants.set(key,wallPart);return wallPart;
    }
    const firstWall=glassModel(200);
    mesh(tube,baseVessel,footglass,'cylinder-clear-bottom').renderOrder=10;
    const wall=mesh(tube,firstWall,glass,'cylinder-glass-wall');wall.renderOrder=12;
    const mouth=ring(tube,'cylinder-lip',R+.076,.029,lip,0,rim(200)+.005);mouth.renderOrder=15;
    const lowerBorder=ring(tube,'cylinder-foot-edge',R+.103,.025,lip,0,FLOOR-.09);lowerBorder.renderOrder=14;
    const liquid=group(tube,'cylinder-liquid');
    const liquidWall=mesh(liquid,side,fluid,'cylinder-liquid-wall');liquidWall.renderOrder=4;
    const floor=mesh(liquid,disk,fluid,'cylinder-liquid-floor',0,FLOOR);floor.rotation.x=-H;floor.renderOrder=4;
    const M=12,cols=N+1,mcount=1+M;
    const dishGeometry=keep(new T.BufferGeometry()),vertices=new Float32Array(mcount*cols*3),tris=[];
    for(let m=0;m<M;m++)for(let i=0;i<N;i++){
      const a=m*cols+i,b=a+cols;tris.push(a,a+1,b,a+1,b+1,b);
    }
    const verts=new T.BufferAttribute(vertices,3);
    verts.setUsage(T.DynamicDrawUsage);dishGeometry.setAttribute('position',verts);dishGeometry.setIndex(tris);
    const dishMesh=mesh(liquid,dishGeometry,surface,'cylinder-meniscus');dishMesh.renderOrder=7;
    dishMesh.frustumCulled=false;
    const centralRing=ring(liquid,'meniscus-basin-edge',R*WET,.012,lineFluid,0,0);centralRing.renderOrder=8;
    const contactInk=.013;
    const outerRing=ring(liquid,'meniscus-wall-contact',R-contactInk,contactInk,lineFluid,0,DISH);outerRing.renderOrder=8;
    let construction=-1;
    function rebuildDish(first){
      if(first===construction)return;
      construction=first;
      const cuts=[first,WET*R,...Array.from({length:M-1},(_,i)=>R*(WET+(1-WET)*(i+1)/(M-1)))];
      for(let j=0;j<cuts.length;j++){
        const r=cuts[j],y=meniscusHeight(r,0)-CENTER_ZERO;
        for(let k=0;k<cols;k++){
          const a=k*TAU/N;verts.setXYZ(j*cols+k,r*Math.cos(a),y,r*Math.sin(a));
        }
      }
      verts.needsUpdate=true;dishGeometry.computeVertexNormals();dishGeometry.computeBoundingBox();dishGeometry.computeBoundingSphere();
    }
    rebuildDish(0);
    function setLiquid(q,size,air=null,depth=0){
      // At an actual 0% first contact the liquid-solid face replaces the
      // air-liquid cap beneath the flat sample, without displacing water.
      const y=waterY(q.cylinderReading),top=y+DISH,space=top-FLOOR,hasSample=q.immersion>0||air===y;
      liquidWall.position.y=FLOOR+space*.5;liquidWall.scale.y=space;
      dishMesh.position.y=centralRing.position.y=y;outerRing.position.y=top;
      // At surface contact the specimen top replaces the central surface.
      // Once below, water covers that face. Only the actual holder crossing
      // the surface remains dry. Holder dimensions are local to the tube;
      // unlike the specimen they share its wide-kit radial transform.
      const holderRadius=depth<=.055 ? .168 : depth<=sleeveCenter+sleeveHalf ? .157 : .061;
      const opening=depth>0 ? holderRadius : hasSample ? size.radius/bore : 0;
      rebuildDish(opening);
      liquid.userData={readingMl:q.cylinderReading,initialWaterMl:q.params.water,
        displacedMl:q.displacedVolume,meniscusY:y,wallContactY:top,innerRadius:R*bore,areaCm2:boreArea(),noOverflow:true};
      dishMesh.userData={readAtLowestPoint:true,readingMl:q.cylinderReading,centerY:y,rimY:top,
        bubbleFree:true,solidOccupiesCenter:hasSample&&depth===0};
    }
    const marks=group(tube,'capacity-scale',SCALE_OFFSET,0,.505),plates=new Map();
    // Keep the glass-side edge fixed. Give the numerals room on the
    // outside, short of the upright, on both faces of the same ruler.
    const extension=.44,faceWidth=.91+extension;
    const stick=block(marks,'volume-scale-enamel',.94+extension,1,.081,cream,extension/2,0,0);
    // A double-sided scale cannot hang off its printed faces. The lower
    // cleat seats in the existing cradle; the upper stays on the outside of
    // the glass shoulder as the capacity changes. Both attach into the edge
    // of the enamel backing and stay off both printed faces.
    block(tube,'ruler-cradle-cleat',.231,.084,.070,dark,2.8195,.624,.505);
    // The moving level notch passes this height on both faces. Keep its
    // back edges out of the shoulder cleat even when they share x and y.
    const upperCleat=block(tube,'ruler-shoulder-cleat',.204,.087,.056,silver,2.828,0,.505);
    const rulers=[];
    for(const sign of [-1,1]){
      const part=plate(marks,'volume-scale-face',faceWidth,1,simple('#fff'),extension/2,0,sign*.047);
      part.rotation.y=sign>0?0:PI;rulers.push(part);
    }
    const indicator=group(marks,'bottom-meniscus-indicator');
    // On both faces, seat the mark at the outside edge of the enamel scale.
    // Its read height is unchanged; neither tip is a probe through the glass.
    for(const sign of [-1,1]){
      block(indicator,'level-tick',.20,.046,.055,warm,-.39,0,sign*.071);
      block(indicator,'level-notch',.060,.099,.075,warm,-.468,0,sign*.069);
    }
    const guide=group(tube,'parallel-sight-line');
    for(const [x,span] of [[-R-.17,.40],[R+.17,.31]]){
      block(guide,'eye-level-reference',span,.025,.013,dash,x,0,R+.20);
    }
    const ticks=new Map();
    for(let ml=0;ml<=250;ml+=5){
      const tick=group(marks,'graduation-'+ml+'ml',-.413,level(ml),.047);
      tick.userData={ml,y:level(ml),printedPosition:true};ticks.set(ml,tick);
    }
    function scaleTexture(cap,sign){
      const key=cap+':'+sign+(bore===1?'':':wide');
      if(plates.has(key))return plates.get(key);
      const height=cap/boreArea()+1.30,base=CENTER_ZERO-.37;
      const mapping=map(128,1024,(c,w,h)=>{
        const px=w/faceWidth,py=h/height,mark=sign>0 ? .078*px : w-.078*px;
        c.fillStyle='#f7f4df';c.fillRect(0,0,w,h);c.fillStyle='#e6eee2';c.fillRect(2,0,w-4,h);
        c.fillStyle='#a6bdb2';c.fillRect(sign>0?2:w-4,0,2,h);
        for(let ml=0;ml<=cap;ml+=5){
          const y=(1-(waterY(ml)-base)/height)*h,major=ml%50===0,
            mid=ml%10===0,l=(major ? .422 : mid ? .33 : .249)*px;
          c.beginPath();c.moveTo(mark,y);c.lineTo(mark+sign*l,y);
          c.strokeStyle=major?'#3f6460':'#244a46';c.lineWidth=(major ? .071 : mid ? .062 : .056)*py;c.stroke();
          if(major)ink(c,String(ml),mark+sign*.84*px,y,.656*py,'#163c39',.25*px*String(ml).length,mono);
        }
        ink(c,'mL',w*.5,.342*py,.46*py,'#214744',w*.72,mono);
      });
      // Do not drop a graduation between pixel centers in the eye-level view.
      mapping.minFilter=T.LinearMipmapLinearFilter;mapping.generateMipmaps=true;
      const material=simple('#fff',{map:mapping});plates.set(key,material);return material;
    }
    let activeCapacity=null;
    function setRuler(cap){
      const key=bore===1?cap:cap+'-wide';
      if(key===activeCapacity)return;
      activeCapacity=key;wall.geometry=glassModel(cap);mouth.position.y=mouthY(cap)+.005;
      upperCleat.position.y=mouthY(cap)-.280;
      const height=cap/boreArea()+1.30,y=CENTER_ZERO-.37+height*.5;
      stick.position.y=y;stick.scale.y=height;
      for(let i=0;i<rulers.length;i++){
        const a=rulers[i];a.position.y=y;a.scale.y=height;a.material=scaleTexture(cap,i===0?-1:1);
      }
      for(const [ml,tick] of ticks){tick.visible=ml<=cap;tick.position.y=tick.userData.y=waterY(ml);}
      marks.userData={capacityMl:cap,tickEveryMl:5,sameCmPerMl:1/boreArea(),flatPrintedScale:true};
      tube.userData={capacityMl:cap,mouthY:mouthY(cap),innerAreaCm2:boreArea(),innerFloorY:FLOOR,openGlass:true,...(bore===1?{}:{vessel:'wide',innerRadiusCm:R*bore})};
    }
    function sideMap(){
      return map(386,174,(c,w,h)=>{
        const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#ca9064');g.addColorStop(.16,'#bc8052');
        g.addColorStop(.40,'#cd9567');g.addColorStop(.75,'#bc774b');g.addColorStop(1,'#a06744');
        c.fillStyle=g;c.fillRect(0,0,w,h);
        for(let i=0;i<600;i++){
          const x=(i*547.467)%w,y=(i*751.071)%h;
          c.fillStyle=i%2?'rgba(128,69,41,.10)':'rgba(247,219,179,.18)';c.fillRect(x,y,1+(i%3),i%4?1:2);
        }
        for(const y of [11,h-14]){c.fillStyle='rgba(255,230,192,.3)';c.fillRect(0,y,w,2);}
      });
    }
    const sampleBody=alloy('#fff',.155,{map:sideMap(),shininess:27}),
      sampleEnd=alloy('#ca9066',.17,{shininess:25}),
      sampleDark=alloy('#936145',.14,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    const sample=group(rig,'density-sample'),sampleShape=mesh(sample,cyl,[sampleBody,sampleEnd,sampleEnd],'solid-sample-cylinder');
    const engraving=keep(new T.RingGeometry(.70,.716,N));
    const faceRings=[1,-1].map(k=>{const n=mesh(sample,engraving,sampleDark,'sample-face-tool-mark',0,k*.5);n.rotation.x=-k*H;return n;});
    const sampleBadge=map(160,84,(c,w,h)=>{
      c.fillStyle='#d49c73';c.fillRect(0,0,w,h);c.strokeStyle='#a76b44';c.strokeRect(2,2,w-4,h-4);
      ink(c,'样品',w*.5,h*.5,62,'#653e30',w*.86);
    });
    const decal=keep(new T.CylinderGeometry(1,1,1,28,1,true,-.44,.88));
    const decalInk=simple('#fff',{map:sampleBadge,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    const sampleTitles=[1,-1].map(k=>{const n=mesh(sample,decal,decalInk,'specimen-nameplate');if(k<0)n.rotation.y=PI;return n;});
    const pedestal=group(tube,'sample-support',POST_OFFSET,0,-.63);
    keepStock(block(pedestal,'support-base',1.66,.43,2.91,white,.233,.071));
    keepStock(block(pedestal,'support-base-edge',1.69,.114,2.95,green,.233,benchY+.057));
    // Seat the upright socket in the plinth; keep its original top and
    // clamping engagement without levitating the whole suspended assembly.
    keepStock(rod(pedestal,'support-base-socket',.503,.231,dark,0,.389));
    const column=keepStock(rod(pedestal,'support-upright',.132,1,silver,0,0)),head=group(pedestal,'support-crossarm');
    const armRail=block(head,'arm-rail-body',POST_OFFSET+.50,.204,.274,green,-POST_OFFSET*.5+.109,0),
      armCap=block(head,'arm-rail-cap',POST_OFFSET+.39,.045,.263,silver,-POST_OFFSET*.5+.09,.110);
    // The steel saddle reaches from the cantilever into the actual clamp
    // retainer; the retainer and rod still sit on the sample's vertical axis.
    block(head,'arm-clamp-saddle',.49,.168,.390,silver,-POST_OFFSET+.03,.006,.218);
    keepStock(rod(head,'stand-locking-wheel',.313,.283,dark,0,.10));
    for(let i=0;i<10;i++){
      const a=i*TAU/10;
      keepStock(rod(head,'stand-wheel-flute',.035,.173,silver,Math.cos(a)*.305,.096,Math.sin(a)*.305));
    }
    // Cantilever from outside the glass; no object under the glass center.
    // Keep the retainer's outside axis at the existing saddle and bore it
    // on the moving stem's axis. The saddle does not intersect the guide.
    const guideOffset=.135,guideDepth=.430,guideShape=new T.Shape(),guideBore=new T.Path();
    function guideCircle(shape,r,z,winding){
      for(let i=0;i<N;i++){
        const a=winding*i*TAU/N,x=r*Math.cos(a),y=z+r*Math.sin(a);
        if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);
      }
      shape.closePath();
    }
    guideCircle(guideShape,.296,0,1);
    guideCircle(guideBore,.082,-guideOffset,-1);
    guideShape.holes.push(guideBore);
    const guideGeometry=keep(new T.ExtrudeGeometry(guideShape,{depth:guideDepth,bevelEnabled:false}));
    guideGeometry.translate(0,0,-guideDepth*.5);
    const sleeveHalf=.197*.5,sleeveCenter=.117,shaftSeatOffset=.07,seat=shaftSeatOffset-sleeveCenter;
    // The moving sleeve's flat blind seat carries the stem end into the
    // contact pad. Its outer envelope and the specimen's datum are unchanged.
    const sleeveGeometry=lathe([[0,-sleeveHalf],[.157,-sleeveHalf],[.157,sleeveHalf],
      [.077,sleeveHalf],[.071,sleeveHalf-.012],[.071,seat],[0,seat]]);
    const clampGroup=group(tube,'sample-clamp',0,0,0);
    const gripHead=mesh(clampGroup,guideGeometry,dark,'clamp-retainer',0,0,-guideOffset),
      shaft=rod(clampGroup,'clamp-stem',.061,1,silver,0,0,0),
      collet=mesh(clampGroup,sleeveGeometry,green,'clamp-collar',0,0,0),
      cap=rod(clampGroup,'clamp-contact-pad',.168,.055,silver,0,0,0);
    gripHead.rotation.x=-H;
    const holderDot=rod(clampGroup,'clamp-release-marker',.092,.048,cream,0,0,0);
    let shapeKey=null;
    function setSample(q,size,air=null,depth=0){
      // The 0% control is "take out", not "place at the liquid surface".
      // Saving the initial reading must also leave the specimen over the rim.
      const dry=q.phase==='awaiting-mass',park=!dry&&q.immersion===0,
        f=q.immersion*.01,Y=waterY(q.cylinderReading),Rim=mouthY(q.params.capacity),
        bottom=dry?REST:park?(Number.isFinite(air)?clamp(air,Y,Rim+.43):Rim+.43):Y-size.height*f-depth,
        x=dry?SX:CX,heightOfArm=Rim+7.54,half=size.height*.5,top=bottom+size.height;
      sample.position.set(x,bottom+half,0);
      if(q.params.volume!==shapeKey){
        shapeKey=q.params.volume;
        sampleShape.scale.set(size.radius,size.height,size.radius);
        for(const a of faceRings){
          a.scale.set(size.radius,size.radius,1);
          a.position.y=(a.position.y>0?.5:-.5)*size.height;
        }
        // Keep the existing curved nameplate proportionate to the real specimen.
        // The short name stays upright on both sides without extending beyond
        // either end face, even for the smallest legal solid.
        const labelHeight=Math.min(size.height*.57,size.radius*.47);
        for(const label of sampleTitles)label.scale.set(size.radius+.002,labelHeight,size.radius+.002);
      }
      sample.userData={location:dry?'scale':park?(Number.isFinite(air)&&bottom<Rim+.43?'suspended-in-air':'raised-over-rim'):'cylinder',volumeCm3:q.params.volume,
        radiusCm:size.radius,heightCm:size.height,massG:q.params.mass,bottomY:bottom,topY:top,
        immersionPercent:q.immersion,notFreeFloating:true};
      column.position.y=(heightOfArm+.43)*.5;column.scale.y=heightOfArm-.43;
      head.position.y=heightOfArm;
      gripHead.position.y=heightOfArm-.01;holderDot.position.y=heightOfArm+.225;
      shaft.visible=cap.visible=collet.visible=!dry;
      shaft.position.y=(heightOfArm+top+shaftSeatOffset)*.5;shaft.scale.y=heightOfArm-top-shaftSeatOffset;
      collet.position.y=top+sleeveCenter;cap.position.y=top+.0275;
      clampGroup.userData={engaged:!dry,occupancyVolumeIgnored:true,lowerEndpointY:dry?null:top};
    }

    const spot=new T.Vector3(),shift=new T.Vector3(),viewDirection=new T.Vector3();
    let width=1,height=1,dpr=0,disposed=false,snapshot=null,readY=CENTER_ZERO;
    // Look at the actual LCD that was touched. Frame that balance and its
    // real dry specimen, without magnifying or replacing the LCD texture.
    let cachedBalanceFit=null;
    function frameBalance(sign){
      const f=massFaces.get(sign);if(!f)return false;
      rig.updateMatrixWorld(true);
      const centre=f.getWorldPosition(new T.Vector3()),axis=new T.Vector3(0,0,1).transformDirection(f.matrixWorld);
      camera.position.copy(centre).addScaledVector(axis,55);
      camera.up.set(0,1,0).transformDirection(f.matrixWorld);
      camera.lookAt(centre);camera.updateMatrixWorld(true);
      const box=new T.Box3(),v=new T.Vector3(),aspect=width/height;
      function fit(sampleCeiling){
        let L=Infinity,U=-Infinity,B=Infinity,P=-Infinity;
        for(const part of [scale,sample])part.traverseVisible(n=>{
          if(!n.isMesh||n===shadeScale||!n.geometry)return;
          if(!n.geometry.boundingBox)n.geometry.computeBoundingBox();
          box.copy(n.geometry.boundingBox);
          for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
            v.set(x,y,z).applyMatrix4(n.matrixWorld);
            if(part===sample)v.y=Math.min(v.y,sampleCeiling);
            v.applyMatrix4(camera.matrixWorldInverse);L=Math.min(L,v.x);U=Math.max(U,v.x);B=Math.min(B,v.y);P=Math.max(P,v.y);
          }
        });
        return {half:Math.max((U-L)/(1.85*aspect),(P-B)/1.85,1),x:(L+U)/2,y:(P+B)/2};
      }
      const key=[sign,width,height,sample.userData.heightCm].join('|');
      if(cachedBalanceFit?.key!==key){
        const entire=fit(Infinity);
        // Only when a very tall sample makes the LCD tiny in this close-up,
        // prioritize the intact tray, its contact and the original readout.
        // The upper specimen is naturally cropped, never hidden or resized.
        cachedBalanceFit={key,...(height/(2*entire.half)*.50>=17?entire:fit(REST+2.15))};
      }
      const {x,y,half}=cachedBalanceFit;
      camera.left=x-half*aspect;camera.right=x+half*aspect;camera.bottom=y-half;camera.top=y+half;camera.updateProjectionMatrix();
      readWindow(false);shadeScale.visible=shadeTube.visible=true;guide.visible=false;return true;
    }
    function frame(o,q){
      canvas.removeAttribute?.('data-wide-compare-scale');
      if(o.view==='balance'&&q.phase==='awaiting-mass'&&frameBalance(o.lcdSide))return;
      const c=o.camera??{},which=o.view||'orbit',cap=q.params.capacity,topY=mouthY(cap)+7.81,aspect=width/height,
        target=which==='meniscus'?[CX+1.16*bore,waterY(q.cylinderReading),0]:[.34,topY*.47,0];
      if(which==='front'||which==='side'||which==='meniscus'){
        camera.position.set(target[0],target[1],55);camera.up.set(0,1,0);
      }else if(which==='top'){
        camera.position.set(target[0],target[1]+55,target[2]);camera.up.set(0,0,-1);
      }else{
        const pose=O.pose({azimuth:finite(c.azimuth,defaults.azimuth),elevation:finite(c.elevation,defaults.elevation)},target,55);
        camera.position.set(...pose.position);camera.up.set(...pose.up);
      }
      camera.lookAt(...target);camera.updateMatrixWorld(true);
      const bounds=which==='meniscus'
        ?[[bore===1?CX-R-.52:CX-(R+.52)*bore,bore===1?CX+SCALE_OFFSET+.49+extension:CX+(SCALE_OFFSET+.49+extension)*bore,.36,mouthY(cap)+.95,-2.86*bore,2.87*bore]]
        :[[SX-3.38,SX+3.38,-.24,7.26,-3.74,3.74],
          [CX-3.69*bore,CX+3.86*bore,-.18,topY,-3.70*bore,3.70*bore],
          [CX+3.73*bore,bore===1?CX+POST_OFFSET+1.10:CX+(POST_OFFSET+1.10)*bore,-.18,topY,-2.18*bore,.84*bore]];
      const a=camera.matrixWorldInverse.elements;
      let L=Infinity,U=-Infinity,B=Infinity,P=-Infinity;
      for(const [x0,x1,y0,y1,z0,z1] of bounds)for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1]){
        const u=a[0]*x+a[4]*y+a[8]*z+a[12],v=a[1]*x+a[5]*y+a[9]*z+a[13];
        L=Math.min(L,u);U=Math.max(U,u);B=Math.min(B,v);P=Math.max(P,v);
      }
      const factor=clamp(finite(c.zoom,1),.68,2.55),
        wPad=which==='meniscus'?(.94):(width<480?.93:.91),hPad=which==='meniscus'?.89:.91,
        halfW=(U-L)/(2*aspect),halfH=(P-B)*.5,
        originalFraming=Math.max(halfW/wPad,halfH/hPad,2.0),
        minSafe=Math.max(halfW/.97,halfH/.97,1.75);
      let framing=originalFraming,local=false;
      // Keep the whole graduated cylinder on adequate displays. When its
      // real ink / 5 mL spacing would be too small, reserve a 100 mL local
      // band around the current lowest meniscus. Fit the original vessel
      // and scale horizontally, never replace their calibration or ink.
      if(which==='meniscus'&&height/(2*framing)<25){
        const lo=clamp(q.cylinderReading-50,0,cap-100),hi=lo+100,
          lowY=waterY(lo)-.70,highY=waterY(hi)+.70,
          candidate=Math.max(halfW/wPad,(highY-lowY)/(2*hPad),2.0);
        // The conservative original glyph height is .40 model cm; only
        // offer this crop if its projection can preserve at least 10 px.
        if(height/(2*candidate)>=25){
          framing=candidate;B=lowY-target[1];P=highY-target[1];local=true;
        }
      }
      if(which==='meniscus'&&bore!==1){
        // Compare the original 250 mL narrow cylinder using its ORIGINAL
        // model-centimetres-per-pixel policy, not a fresh auto-magnification
        // of the shorter wide cylinder. Only the new wide view is affected.
        // Fit the actual wide cylinder regardless; if horizontal room is
        // insufficient, present a smaller non-comparable view, never crop.
        const narrowHalfW=((CX+SCALE_OFFSET+.49+extension)-(CX-R-.52))/(2*aspect),
          narrowHalfH=(rim(cap)+.95-.36)*.5;
        let reference=Math.max(narrowHalfW/.94,narrowHalfH/.89,2);
        if(height/(2*reference)<25){
          const low=clamp(q.cylinderReading-50,0,cap-100),
            span=(level(low+100)+.70)-(level(low)-.70),
            candidate=Math.max(narrowHalfW/.94,span/(2*.89),2);
          if(height/(2*candidate)>=25)reference=candidate;
        }
        framing=Math.max(framing,reference);
        if(canvas.dataset)canvas.dataset.wideCompareScale=Math.abs(framing-reference)<1e-8?'same':'different';
      }
      readWindow(local);
      const F=which==='meniscus'?framing:c.allowCrop?framing/factor:Math.max(minSafe,framing/factor),
        screenX=(L+U)*.5,screenY=(B+P)*.5;
      const physicalLift=which==='meniscus'?0:screenY,offset=screenY-physicalLift;
      shift.set(a[0]*screenX+a[1]*physicalLift,a[4]*screenX+a[5]*physicalLift,a[8]*screenX+a[9]*physicalLift);
      camera.position.add(shift);camera.updateMatrixWorld(true);
      camera.top=F+offset;camera.bottom=-F+offset;camera.right=F*aspect;camera.left=-F*aspect;camera.updateProjectionMatrix();
      camera.getWorldDirection(viewDirection);
      shadeScale.visible=shadeTube.visible=viewDirection.y<-.045&&which!=='meniscus';
      guide.visible=which==='meniscus';
      guide.userData={eyeLevelVector:[viewDirection.x,viewDirection.y,viewDirection.z],
        referenceY:waterY(q.cylinderReading),notSurfaceRim:true};
    }
    let shownFrame=null,oldAir=null,oldDepth=0;
    function surfaceStamp(){
      const gl=renderer.getContext?.(),frame=renderer.info?.render?.frame,rect=canvas.getBoundingClientRect?.(),
        bufferWidth=gl?.drawingBufferWidth,bufferHeight=gl?.drawingBufferHeight;
      return !disposed&&gl&&gl.canvas===canvas&&gl.isContextLost?.()===false&&Number.isSafeInteger(frame)&&
        Number.isSafeInteger(bufferWidth)&&Number.isSafeInteger(bufferHeight)&&bufferWidth>=30&&bufferHeight>=30&&
        bufferWidth===Math.floor(width*dpr)&&bufferHeight===Math.floor(height*dpr)&&renderer.getRenderTarget?.()==null&&!renderer.getScissorTest?.()&&rect?.width>0&&rect?.height>0&&
        Math.abs(rect.width-width)<1&&Math.abs(rect.height-height)<1?{gl,frame,rect,bufferWidth,bufferHeight}:null;
    }
    function sameSurface(a,b){
      return !!(a&&b&&b.gl===a.gl&&b.rect.width===a.rect.width&&b.rect.height===a.rect.height&&
        b.bufferWidth===a.bufferWidth&&b.bufferHeight===a.bufferHeight);
    }
    // Bind measurement readiness to the actual scene pass and the
    // measurement-bearing geometry submitted by that pass. A renderer
    // frame containing unrelated geometry is not a liquid or scale draw.
    // Respect the real frustum: an existing oblique/top/cropped view does
    // not acquire a new requirement to draw objects outside its camera.
    const witnessParts=[sampleShape,...massFaces.values(),liquidWall,dishMesh,centralRing,outerRing,
      ...rulers,...indicator.children.filter(o=>o.isMesh)],dryParts=new Set(massFaces.values());
    const proofFrustum=new T.Frustum(),proofMatrix=new T.Matrix4(),proofViewport=new T.Vector4();
    let pendingDraw=null;
    function inScene(o){
      for(let n=o;n;n=n.parent){if(n.visible===false)return false;if(n===scene)return true;}
      return false;
    }
    function itemsFor(q){
      proofFrustum.setFromProjectionMatrix(proofMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const items=new Map();
      for(const part of witnessParts){
        if(dryParts.has(part)&&q.phase!=='awaiting-mass'||!inScene(part)||!part.layers.test(camera.layers)||
           !proofFrustum.intersectsObject(part))continue;
        const geo=part.geometry,total=geo.index?.count??geo.attributes.position.count,range=geo.drawRange,
          pose=part.matrixWorld.clone(),position=geo.attributes.position,version=position.version;
        const groups=Array.isArray(part.material)?geo.groups:[null];
        for(const group of groups){
          const mat=group===null?part.material:part.material[group.materialIndex];
          const start=Math.max(0,range.start,group?.start??0),
            end=Math.min(total,range.start+range.count,group?group.start+group.count:total);
          if(!mat||mat.visible===false||mat.colorWrite===false||end-start<3)continue;
          if(!items.has(part))items.set(part,[]);
          items.get(part).push({geo,mat,group,pose,position,version,done:false,first:null,submitted:false});
        }
      }
      return items;
    }
    function currentDraw(p,owner,world,eye){
      const s=surfaceStamp();
      if(!p||owner!==renderer||world!==scene||eye!==camera||!sameSurface(p.before,s)||
         s.frame!==p.before.frame+1||!p.eye.equals(camera.matrixWorld)||
         !p.inverse.equals(camera.matrixWorldInverse)||!p.lens.equals(camera.projectionMatrix))return false;
      if(typeof renderer.getCurrentViewport==='function'){
        const v=renderer.getCurrentViewport(proofViewport);
        if(v.x!==0||v.y!==0||v.z!==s.bufferWidth||v.w!==s.bufferHeight)return false;
      }
      return true;
    }
    function itemFor(part,p,geo,mat,group){
      const item=p.items.get(part)?.find(i=>i.geo===geo&&i.mat===mat&&i.group===(group??null));
      return item&&part.geometry===geo&&item.position===geo.attributes.position&&item.version===item.position.version&&
        item.pose.equals(part.matrixWorld)&&mat.colorWrite!==false&&mat.visible!==false?item:null;
    }
    const counters=()=>{
      const r=renderer.info?.render;
      return Number.isSafeInteger(r?.calls)&&Number.isFinite(r?.triangles)?[r.calls,r.triangles]:null;
    };
    // Three's actual draw method is the submission boundary; a pair of
    // callbacks surrounding an unrelated or skipped draw is not sufficient.
    // Controlled older geometry adapters without this method still have
    // to establish both callbacks and the positive per-item counters.
    const direct=renderer.renderBufferDirect,hasDirect=typeof direct==='function';
    if(hasDirect)renderer.renderBufferDirect=function(eye,world,geo,mat,part,group){
      const p=pendingDraw,i=currentDraw(p,this,world,eye)?itemFor(part,p,geo,mat,group):null,
        b=i?.first?counters():null;
      const result=direct.apply(this,arguments);
      const c=b?counters():null;
      if(b&&c&&currentDraw(p,this,world,eye)&&itemFor(part,p,geo,mat,group)===i&&
         c[0]>b[0]&&c[1]>b[1])i.submitted=true;
      return result;
    };
    for(const part of witnessParts){
      part.onBeforeRender=(owner,world,eye,geo,mat,group)=>{
        const p=pendingDraw;if(!currentDraw(p,owner,world,eye))return;
        const i=itemFor(part,p,geo,mat,group);if(i&&!i.done)i.first=counters();
      };
      part.onAfterRender=(owner,world,eye,geo,mat,group)=>{
        const p=pendingDraw;if(!currentDraw(p,owner,world,eye))return;
        const i=itemFor(part,p,geo,mat,group),c=counters();
        if(i?.first&&c&&c[0]>i.first[0]&&c[1]>i.first[1]&&(!hasDirect||i.submitted))i.done=true;
        if(i)i.first=null;
      };
    }
    scene.onAfterRender=(owner,world,eye)=>{
      const p=pendingDraw;
      if(currentDraw(p,owner,world,eye)&&[...p.items.values()].every(list=>list.every(i=>i.done)))p.done=true;
    };
    // The normal bench and front grip consume the same actual submission,
    // never the scene just prepared in CPU memory for an unsubmitted draw.
    function presented(q){
      const a=shownFrame;if(!a||a.q!==q||snapshot!==q)return null;
      const b=surfaceStamp();
      if(!sameSurface(a,b)||b.frame!==a.frame||!(renderer.info.render.triangles>0)||
        !a.eye.equals(camera.matrixWorld)||!a.lens.equals(camera.projectionMatrix)){shownFrame=null;return null;}
      return b;
    }
    // Hit-test only the presented scene; a rail, housing or far panel is
    // not a hit on the film. Shared draw receipt also retires stale frames.
    function balanceFaceAt(q,x,y){
      const shown=presented(q);if(!shown||q.phase!=='awaiting-mass'||![x,y].every(Number.isFinite))return 0;
      const r=shown.rect,nx=(x-r.left)/r.width,ny=(y-r.top)/r.height;
      if(nx<0||nx>=1||ny<0||ny>=1)return 0;
      const ray=new T.Raycaster();ray.setFromCamera({x:nx*2-1,y:1-ny*2},camera);
      for(const i of ray.intersectObject(scene,true)){
        const n=i.object,m=Array.isArray(n.material)?n.material[i.face?.materialIndex]:n.material;
        if(!n.isMesh||!m||!m.visible||m.transparent||m.depthWrite===false||m.colorWrite===false||m.opacity<.999)continue;
        let visible=true;for(let p=n;p;p=p.parent)if(!p.visible){visible=false;break;}if(!visible)continue;
        return n===massFaces.get(1)?1:n===massFaces.get(-1)?-1:0;
      }return 0;
    }
    function visibleBalanceFace(q){
      const d=presented(q);if(!d||q.phase!=='awaiting-mass')return 0;const r=d.rect;
      for(const [sign,f]of massFaces)for(const [x,y]of [[0,0],[-.28,0],[.28,0]]){
        const p=f.localToWorld(new T.Vector3(x,y,0)).project(camera);
        if(balanceFaceAt(q,r.left+(p.x+1)*r.width/2,r.top+(1-p.y)*r.height/2)===sign)return sign;
      }return 0;
    }
    function frontShown(q){return shownFrame?.front?presented(q):null;}
    // In free view, the original vertical carriage must have a legible travel
    // on this particular rendered camera. Near its pole keep ordinary orbit.
    function orbitAxis(q,r){
      const e=camera.matrixWorldInverse.elements,
        x=e[4]*camera.zoom*r.width/(camera.right-camera.left),
        y=-e[5]*camera.zoom*r.height/(camera.top-camera.bottom),s=Math.hypot(x,y),
        travel=sampleSize(q.params.volume).height-q.params.volume/boreArea();
      return Math.abs(e[5])>=.25&&s*travel>=7?{x,y,s}:null;
    }
    function orbitGripShown(q){
      if(!shownFrame?.orbit)return null;
      const d=presented(q);return d&&orbitAxis(q,d.rect)?d:null;
    }
    // Intersect the rendered specimen or its moving collar, not the stand,
    // a CSS halo, the through-glass ruler or the suspended sample's bounding box.
    function grabSample(q,x,y){
      const d=frontShown(q)||orbitGripShown(q);if(!d||!q.canImmerse||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const r=d.rect,nx=(x-r.left)/r.width,ny=(y-r.top)/r.height;
      if(nx<0||ny<0||nx>=1||ny>=1)return null;
      const ray=new T.Raycaster();ray.setFromCamera({x:2*nx-1,y:1-2*ny},camera);
      for(const hit of ray.intersectObject(scene,true)){
        const n=hit.object,m=Array.isArray(n.material)?n.material[hit.face?.materialIndex]:n.material;
        if(!n.isMesh||!m||m.visible===false||m.colorWrite===false||m.transparent||m.depthWrite===false||m.opacity<.999)continue;
        let shown=true,grip=n===cap||n===collet||n===shaft;for(let p=n;p;p=p.parent){if(!p.visible)shown=false;if(p===sample)grip=true;}
        if(!shown)continue;if(!grip)return null;
        // Level rises by V/A while the body lowers h - V/A from first contact
        // to full immersion. Converting screen travel only by h overstates it.
        return {bottom:sample.userData.bottomY,water:waterY(q.params.water),park:mouthY(q.params.capacity)+.43,
          floor:carriageFloor,travel:sampleSize(q.params.volume).height-q.params.volume/boreArea(),dy:(camera.top-camera.bottom)/(camera.zoom*r.height),rect:r,
          axis:shownFrame.orbit?orbitAxis(q,r):null};
      }
      return null;
    }
    function render(o={}){
      const q=o.model??o.solution??o.snapshot;
      if(disposed||!q?.params||!Number.isFinite(q.cylinderReading)||q.vessel!==undefined&&(q.vessel!=='wide'||q.params.capacity!==250))return false;
      const W=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,H=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,
        d=Math.min(root.devicePixelRatio||1,W>840?1.47:1.67);
      if(width!==W||height!==H||dpr!==d){width=W;height=H;dpr=d;renderer.setPixelRatio(d);renderer.setSize(W,H,false);}
      const nextBore=q.vessel==='wide'?28/25:1;
      if(nextBore!==bore){
        bore=nextBore;tube.scale.set(bore,1,bore);
        for(const {n,x,z,sx,sz,position} of fixedStock){
          n.scale.x=sx/bore;n.scale.z=sz/bore;
          if(position){n.position.x=x/bore;n.position.z=z/bore;}
        }
        // A longer crossarm needs the original beam cross-section and the
        // same centerline, not a thicker rail. Keep the actual saddle,
        // stem, pad and every original observation/pick surface untouched.
        armRail.scale.z=.274/bore;armCap.scale.z=.263/bore;
      }
      readY=waterY(q.cylinderReading);
      const old=snapshot;const air=q.canImmerse&&Number.isFinite(o.airBottom)&&q.immersion===0?o.airBottom:null;
      const depth=Number.isFinite(o.extraDepth)&&o.extraDepth>1e-9?Math.min(o.extraDepth,depthLimit(q)):0;
      if(q!==snapshot){
        snapshot=q;
        const s=sampleSize(q.params.volume);
        setRuler(q.params.capacity);setLiquid(q,s,air,depth);drawMass(q,q.phase==='awaiting-mass');
        indicator.position.y=guide.position.y=readY;
        indicator.userData={ml:q.cylinderReading,y:readY,meniscusLowestEdge:true};
      }
      if(q!==old||air!==oldAir||depth!==oldDepth){
        const s=sampleSize(q.params.volume);
        if(q===old&&((air===readY)!==(oldAir===readY)||depth!==oldDepth))setLiquid(q,s,air,depth);
        setSample(q,s,air,depth);oldAir=air;oldDepth=depth;
      }
      frame(o,q);
      scene.userData={phase:q.phase,readMode:o.view||'orbit',sharedCm:true,noOverflow:true,liquidVolumeMl:q.params.water};
      scene.updateMatrixWorld(true);
      const before=surfaceStamp();shownFrame=null;
      const receipt=before?{before,eye:camera.matrixWorld.clone(),inverse:camera.matrixWorldInverse.clone(),
        lens:camera.projectionMatrix.clone(),items:itemsFor(q),done:false}:null;
      pendingDraw=receipt;
      try{renderer.render(scene,camera);}finally{pendingDraw=null;}
      const after=surfaceStamp();
      if(receipt?.done&&currentDraw(receipt,renderer,scene,camera)&&sameSurface(before,after)&&
        after.frame===before.frame+1&&renderer.info.render.triangles>0){
        shownFrame={...after,q,front:o.view==='front',orbit:o.view==='orbit',eye:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone()};
      }
      return true;
    }
    function project(which){
      if(!snapshot||disposed)return null;
      if(which==='sample')spot.copy(sample.position);
      else if(which==='meniscus')spot.set(CX,readY,0);
      else if(which==='scale')spot.set(SX,REST,0);
      else return null;
      const rect=canvas.getBoundingClientRect?.()??{left:0,top:0,width,height};
      spot.project(camera);
      return {x:rect.left+(spot.x+1)*rect.width*.5,y:rect.top+(1-spot.y)*rect.height*.5,
        visible:Math.abs(spot.x)<=1&&Math.abs(spot.y)<=1&&Math.abs(spot.z)<=1};
    }
    function destroy(){if(disposed)return;disposed=true;scene.clear();assets.forEach(g=>g.dispose());assets.clear();renderer.dispose();
      readWindow(false);if(canvas.style)canvas.style.background=previous??'';}
    return Object.freeze({render,project,grabSample,frontShown,orbitGripShown,presented,balanceFaceAt,visibleBalanceFace,destroy});
  }
  return Object.freeze({create,defaults,depthLimit,level,meniscusHeight,sampleSize,rim,cylinderRadius:R,cylinderArea:AREA,cylinderFloor:FLOOR,scalePanY:REST});
});
