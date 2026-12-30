/* Single-interface virtual ray construction. Light paths do not model laser
 * equipment, evanescent power, an optical activity protocol or real samples. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TotalReflectionStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,TAU=2*PI,H=PI/2,BX=6.42,UPPER=3.58,LOWER=3.35,DZ=2.25,
    DEPTH_ROLL=.095,CONTACT_HALF_DEPTH=DZ-DEPTH_ROLL,SOFT_VISIBLE=root.TotalReflectionCore?.visualPowerFloor??5e-5;
  const defaults=Object.freeze({azimuth:344,elevation:17,zoom:1});
  const finite=(x,d)=>Number.isFinite(x)?x:d,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const toRad=n=>n*PI/180,anglePlateWidth=w=>Math.min(70,w*.154);
  function reflectedNearCriticalLabel(q,w){
    if(anglePlateWidth(w)<70||!q.available?.critical||!Number.isFinite(q.criticalAngle)||q.regime==='threshold-unresolved')return null;
    const angle=q.reflectionAngle,brief=String(Number(angle.toFixed(1)));
    if(angle.toFixed(1)!==q.criticalAngle.toFixed(1))return null;
    const detail=String(Number(angle.toFixed(4)));
    const exact=q.mode==='manual'&&q.paramsExact?.angle===detail;
    if(exact&&detail===brief)return null;
    return (exact?'r ':'r≈')+detail+'°';
  }
  // The physical ray can be off-normal before a tenth-degree plate can
  // resolve it. Do not depict a nonzero admitted angle as exact normal.
  function nearNormalPlate(q,char,angle){
    if(!(angle>0&&angle<.1))return null;
    const shown=String(Number(angle.toFixed(3)));
    const exact=q.mode==='manual'&&(char!=='t'||q.regime==='matched-index')&&q.paramsExact?.angle===shown;
    return char+(angle<.001?'＜0.001°':(exact?' ':'≈')+shown+'°');
  }
  const directionOK=v=>Array.isArray(v)&&v.length>=2&&v.slice(0,2).every(Number.isFinite);
  function boundary(dx,dy){
    const x=Math.abs(dx)>0?BX/Math.abs(dx):Infinity,y=Math.abs(dy)>0?(dy>0?UPPER:LOWER)/Math.abs(dy):Infinity,
      n=Math.min(x,y);
    return Number.isFinite(n)?[dx*n,dy*n,0]:[0,0,0];
  }
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xecf4e9,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const background=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 46% 28%,#fffdef 0%,#f0f8ef 62%,#e6f1e9 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.025,127),assets=new Set();
    const keep=g=>{assets.add(g);return g;};
    const put=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const group=(p,id,x=0,y=0,z=0)=>{const n=put(p,new T.Group(),x,y,z);n.name=id;return n;};
    const mesh=(p,g,m,id,x=0,y=0,z=0)=>{const n=put(p,new T.Mesh(g,m),x,y,z);n.name=id;return n;};
    const basic=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const satin=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,shininess:29,specular:'#c6d9ca',...o}));
    const cn='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
      mono='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function art(w,h,fn){
      const c=root.document.createElement('canvas');c.width=w;c.height=h;if(fn)fn(c.getContext('2d'),w,h);return c;
    }
    function tex(w,h,fn){
      const t=keep(new T.CanvasTexture(art(w,h,fn)));t.colorSpace=T.SRGBColorSpace;
      t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return t;
    }
    function text(c,s,x,y,k,ink,ww,f=cn){
      c.font='700 '+k+'px '+f;c.textBaseline='middle';c.textAlign='center';c.fillStyle=ink;c.fillText(s,x,y,ww);
    }
    const env=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>art(96,96,(c,w,h)=>{
      const g=c.createLinearGradient(0,5,w,h);g.addColorStop(0,'#fffced');g.addColorStop(.36,'#dceee3');
      g.addColorStop(.72,'#91aea2');g.addColorStop(1,'#bbd1c4');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffef5';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(7+i*4,4,18,77);c.fillRect(73,13,8,57);}
    }))));
    env.colorSpace=T.SRGBColorSpace;env.needsUpdate=true;
    const alloy=(c,r=.21,o={})=>satin(c,{envMap:env,combine:T.MixOperation,reflectivity:r,...o});
    scene.add(new T.HemisphereLight(0xfefff3,0xbfdbce,1.56));
    put(scene,new T.DirectionalLight(0xffebd0,1.54),-8,13,14);
    put(scene,new T.DirectionalLight(0xd4f7f5,.91),9,6,-14);
    const clear={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
    const highMedium=alloy('#b5ded3',.26,{...clear,opacity:.112,shininess:105}),
      lowMedium=alloy('#b0d8dd',.27,{...clear,opacity:.149,shininess:103}),
      highEdge=alloy('#a2cbbd',.33,{...clear,opacity:.68,shininess:121}),
      lowEdge=alloy('#9cc7c7',.32,{...clear,opacity:.59,shininess:115}),
      interfaceMat=alloy('#a9d2c6',.14,{...clear,opacity:.141,shininess:57}),
      metallic=alloy('#aac7bc',.40,{shininess:79}),pale=alloy('#e4ede0',.24),
      moss=alloy('#6e9488',.23),dark=alloy('#4f756c',.24),ivory=alloy('#f2edda',.21),
      bronze=alloy('#b4875d',.27),normalInk=basic('#557c70',{...clear,opacity:.80}),
      inInk=basic('#bb784c',{...clear,opacity:.96}),rInk=basic('#367e73',{...clear,opacity:.90}),
      tInk=basic('#498eaa',{...clear,opacity:.90});
    const box=keep(new T.BoxGeometry()),plane=keep(new T.PlaneGeometry()),rad=keep(new T.CylinderGeometry(1,1,1,40)),
      tip=keep(new T.ConeGeometry(1,1,27)),ball=keep(new T.SphereGeometry(1,27,18)),
      rig=group(scene,'total-reflection-model'),vessel=group(rig,'transparent-medium-pair'),
      clampRig=group(rig,'open-optical-bench'),rays=group(rig,'from-core-ray-geometry'),
      arcs=group(rig,'angles-from-the-normal'),overlay=group(scene,'non-color-optical-labels');
    function block(p,id,w,h,d,m,x,y,z=0){
      const n=mesh(p,box,m,id,x,y,z);n.scale.set(w,h,d);return n;
    }
    function face(p,id,w,h,m,x,y,z=0){
      const n=mesh(p,plane,m,id,x,y,z);n.scale.set(w,h,1);return n;
    }
    function cylinder(p,id,r,h,m,x,y,z=0){
      const n=mesh(p,rad,m,id,x,y,z);n.scale.set(r,h,r);return n;
    }
    const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const up=V(0,1,0);
    const tube=(p,id,r,material,a,b)=>{
      const A=V(...a),B=V(...b),d=B.clone().sub(A),n=cylinder(p,id,r,d.length(),material,0,0,0);
      n.position.copy(A).addScaledVector(d,.5);n.quaternion.setFromUnitVectors(up,d.normalize());return n;
    };
    const shade=face(clampRig,'nonphysical-soft-contact-shadow',15.5,7.02,basic('#fff',{map:tex(100,100,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      g.addColorStop(0,'rgba(44,97,81,.25)');g.addColorStop(.65,'rgba(49,103,88,.15)');g.addColorStop(1,'rgba(49,103,88,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }),...clear}),0,-LOWER-.367,.043);shade.rotation.x=-H;shade.renderOrder=-20;
    // The contact belongs to both closed cartridges geometrically, but
    // has one visible interface sheet. Do not submit the two coincident
    // translucent mating faces as extra layers over that same sheet.
    const matedFace=basic('#ffffff',{...clear,visible:false});
    function cartridge(p,m,w,h,d){
      const g=new T.BoxGeometry(w,h,d,6,6,6),a=g.getAttribute('position'),n=g.getAttribute('normal'),v=V(),corner=V(),size=[w,h,d],
        r=DEPTH_ROLL;
      for(let i=0;i<a.count;i++){
        v.fromBufferAttribute(a,i);
        for(let j=0;j<3;j++){
          const t=Math.round((v.getComponent(j)/size[j]+.5)*5);
          corner.setComponent(j,(t<3?-1:1)*(size[j]*.5-r));
          v.setComponent(j,t<3?t-2:t-3);
        }
        v.normalize();n.setXYZ(i,v.x,v.y,v.z);
        const {x,y,z}=v;
        v.multiplyScalar(r).add(corner);
        // Where the model rays actually travel, the two cartridges have
        // a flat, joined cross-section. Round the front/back rims only;
        // rounding x/y corners here creates a false air notch beside y=0.
        if(z===0){
          if(x!==0)v.x=Math.sign(x)*w*.5;
          if(y!==0)v.y=Math.sign(y)*h*.5;
        }
        a.setXYZ(i,v.x,v.y,v.z);
      }
      // Four broad planar faces still sit at the true mathematical bounds.
      // The stored vertices are Float32. Seat the *stored* interface
      // coordinates, not the unrounded decimal half-height. Otherwise
      // the two actual faces leave a nanometric virtual gap whose
      // projection along a nearly grazing ray magnifies its endpoint.
      const half=Math.fround(h*.5),faceY=p==='medio-n1'?-half:half,
        exterior=[],mating=[],index=g.index.array,origin=V(),edgeA=V(),edgeB=V();
      for(let i=0;i<index.length;i+=3){
        const j=index[i],k=index[i+1],l=index[i+2];
        origin.fromBufferAttribute(a,j);
        edgeA.fromBufferAttribute(a,k).sub(origin);
        edgeB.fromBufferAttribute(a,l).sub(origin);
        // The original quantized rounded stock duplicates a few stations.
        // Drop only their zero-area triangles; keep every actual surface,
        // including the rolled rims, at its exact original position.
        if(edgeA.cross(edgeB).lengthSq()===0)continue;
        (a.getY(j)===faceY&&a.getY(k)===faceY&&a.getY(l)===faceY?mating:exterior).push(j,k,l);
      }
      g.setIndex(exterior.concat(mating));g.clearGroups();
      g.addGroup(0,exterior.length,0);g.addGroup(exterior.length,mating.length,1);
      return mesh(vessel,keep(g),[m,matedFace],p,0,p==='medio-n1'?half:-half,0);
    }
    const lower=cartridge('medio-n2',lowMedium,BX*2,LOWER,DZ*2);
    const upper=cartridge('medio-n1',highMedium,BX*2,UPPER,DZ*2);
    lower.renderOrder=13;upper.renderOrder=13;
    lower.userData={nRole:'n2',yMin:-LOWER,yMax:0,actualFiniteWidthCmNotAsserted:true};
    upper.userData={nRole:'n1',yMin:0,yMax:UPPER,actualFiniteWidthCmNotAsserted:true};
    // Past the rolled rims the polished glass faces separate. Keep the
    // visible contact sheet and its edge finish on the mated footprint.
    const interfacePlane=face(vessel,'shared-optical-interface-y0',BX*2,CONTACT_HALF_DEPTH*2,interfaceMat,0,0,0);
    interfacePlane.rotation.x=-H;interfacePlane.renderOrder=10;
    interfacePlane.userData={unitNormal:[0,1,0],y:0,realNoGap:true};
    for(const z of [-1,1]){
      for(const [y,ink,t] of [[UPPER,highEdge,.037],[0,highEdge,.034],[-LOWER,lowEdge,.038]]){
        const depth=z*(y===0?CONTACT_HALF_DEPTH:DZ);
        tube(vessel,'long-medial-polished-edge',t,ink,[-BX+.051,y,depth],[BX-.051,y,depth]).renderOrder=14;
      }
      for(const x of [-1,1]){
        const ends=[
          [0,UPPER,highEdge],[-LOWER,0,lowEdge]
        ];
        for(const [a,b,m] of ends)tube(vessel,'vertical-optical-polished-edge',.031,m,[x*BX,a,z*DZ],[x*BX,b,z*DZ]).renderOrder=14;
      }
    }
    for(const sign of [-1,1]){
      for(const [y,ink] of [[UPPER,highEdge],[0,highEdge],[-LOWER,lowEdge]]){
        const depth=(y===0?CONTACT_HALF_DEPTH:DZ)-.05;
        tube(vessel,'short-end-glass-edge',.034,ink,[sign*BX,y,-depth],[sign*BX,y,depth]).renderOrder=14;
      }
      for(const front of [-1,1]){
        const mount=group(clampRig,'peripheral-studio-holder',sign*6.598,-LOWER-.154,front*1.94);
        block(mount,'closed-surface-holder-foot',1.16,.25,.864,ivory,sign*.082,-.079);
        // The old side post and foot stopped short of the glass. This firm
        // gasket spans exactly from the foot's top to the lower cell, well
        // outside the central optical section at z=0.
        const footTop=-.079+.25*.5,glassBottom=.154;
        block(mount,'glass-bottom-seat-pad',.365,glassBottom-footTop,.36,dark,-sign*.308,(footTop+glassBottom)*.5);
        block(mount,'brushed-side-support',.323,1.07,.472,metallic,sign*.211,.467);
        block(mount,'anti-slip-rail',.523,.079,.708,dark,sign*.106,-.227);
        block(mount,'small-studio-inset',.244,.65,.1,pale,sign*.416,.41);
        cylinder(mount,'machined-flat-top-screw',.142,.061,bronze,sign*.226,1.011);
        block(mount,'no-fake-contact-center',.147,.011,.034,dark,sign*.225,1.048);
      }
    }
    const datum=group(rig,'real-unit-normal'),normalBasis=group(datum,'normal-line-vector');
    for(let j=-7;j<=7;j++){
      const y=j*.403;
      cylinder(normalBasis,'normal-dash',.013,.203,normalInk,0,y,.006).renderOrder=22;
    }
    const lastDash=normalBasis.children[normalBasis.children.length-1],normalTipY=3.019,normalTipH=.173;
    const nn=mesh(datum,tip,normalInk,'unit-normal-arrow-head',0,normalTipY,.006);
    nn.scale.set(.057,normalTipH,.057);nn.renderOrder=23;
    datum.userData={unitNormal:[0,1,0],otherMediumNormal:[0,-1,0],sharedOrigin:[0,0,0],forAllAngles:true,notARay:true};
    const origin=mesh(rays,ball,basic('#f7efd5',{...clear,opacity:.96}),'common-junction-of-rays',0,0,.012);
    origin.scale.setScalar(.065);origin.renderOrder=25;

    // Truly clipped geometry: every sampled shaft vertex is bounded by the
    // physical cell, not only the analytic direction or the central line.
    const PAD=21,STR=16;
    function shaftShape(){
      const g=keep(new T.BufferGeometry()),attrs=new T.Float32BufferAttribute(new Float32Array((PAD+1)*(STR+1)*3),3),ind=[];
      for(let j=0;j<PAD;j++)for(let i=0;i<STR;i++){
        const a=j*(STR+1)+i,b=a+STR+1;
        ind.push(a,b,a+1,a+1,b,b+1);
      }
      attrs.setUsage(T.DynamicDrawUsage);g.setAttribute('position',attrs);g.setIndex(ind);
      return {g,attrs};
    }
    const vectorStyles={
      incident:{ink:inInk,dir:'#8f563b',name:'入射',glyph:'Ⅰ',ySide:'n1'},
      reflected:{ink:rInk,dir:'#40756b',name:'反射',glyph:'Ⅱ',ySide:'n1'},
      transmitted:{ink:tInk,dir:'#41788c',name:'折射',glyph:'Ⅲ',ySide:'n2'}
    };
    function btn(id){
      const w=vectorStyles[id],g=group(rays,id+'-ray'),fat=shaftShape(),fine=shaftShape(),
        beam=mesh(g,fat.g,w.ink,id+'-ray-shaft'),shine=mesh(g,fine.g,basic('#fff4cf',{...clear,opacity:.61}),id+'-central-core'),
        pointer=mesh(g,tip,w.ink,id+'-real-direction-tip'),labelTexture=tex(292,106,(c,W,H)=>{
          c.fillStyle='#f7f9ee';c.fillRect(0,0,W,H);c.strokeStyle='#9abbae';c.lineWidth=4;c.strokeRect(2,2,W-4,H-4);
          c.fillStyle=w.dir;c.fillRect(8,8,72,H-16);text(c,w.glyph,44,53,50,'#fff8e7',55);
          text(c,w.name,W*.65,54,53,w.dir,177);
        }),
        label=put(overlay,new T.Sprite(keep(new T.SpriteMaterial({map:labelTexture,transparent:true,depthTest:false,depthWrite:false}))));
      beam.renderOrder=19;shine.renderOrder=21;beam.frustumCulled=shine.frustumCulled=false;
      label.renderOrder=112;label.name=id+'-identity-label';pointer.renderOrder=23;
      return {id,g,fat,fine,beam,shine,pointer,label,w,anchor:V(),valid:false};
    }
    const beams={incident:btn('incident'),reflected:btn('reflected'),transmitted:btn('transmitted')};
    function writeTube(h,p,q,r,ymin,ymax){
      const d=q.clone().sub(p).normalize(),u=V(-d.y,d.x,0);
      // The ray occupies a central XY section of the actual rectangular
      // media. Follow each longitudinal strip of its finite drawn shaft
      // to the real faces, rather than shrinking the entire rim to a point
      // just because the centre ray reaches an oblique interface.
      let low=Infinity,high=-Infinity;
      for(const x of [-BX,BX])for(const y of [ymin,ymax]){
        const v=(x-p.x)*u.x+(y-p.y)*u.y;
        low=Math.min(low,v);high=Math.max(high,v);
      }
      // Extremely grazing centre directions cannot support a large planar
      // cylinder on one side of the seam. Bound its *illustrative* planar
      // footprint (4 nominal radii on the seam); retain the independent
      // depth radius which still fits the firmly mated central faces.
      const across=Math.max(0,Math.min(r,r*4*Math.abs(d.y),.995*Math.min(-low,high))),
        depth=Math.min(r,CONTACT_HALF_DEPTH);
      for(let z=0;z<=STR;z++){
        const a=z*TAU/STR,k=across*Math.cos(a),x0=p.x+k*u.x,y0=p.y+k*u.y,zz=depth*Math.sin(a);
        let enter=-Infinity,leave=Infinity;
        for(const [base,velocity,mn,mx] of [[x0,d.x,-BX,BX],[y0,d.y,ymin,ymax]]){
          if(Math.abs(velocity)<=1e-15)continue;
          const first=(mn-base)/velocity,last=(mx-base)/velocity;
          enter=Math.max(enter,Math.min(first,last));leave=Math.min(leave,Math.max(first,last));
        }
        // The projected support bound above guarantees a real chord.
        // Non-finite/inconsistent geometry is not an unearned optical path.
        if(!Number.isFinite(enter)||!Number.isFinite(leave)||enter>leave+1e-9)
          throw new RangeError('Invalid finite virtual beam chord');
        for(let j=0;j<=PAD;j++){
          const t=enter+(leave-enter)*(j/PAD);
          h.attrs.setXYZ(j*(STR+1)+z,clamp(x0+t*d.x,-BX,BX),clamp(y0+t*d.y,ymin,ymax),zz);
        }
      }
      h.attrs.needsUpdate=true;h.g.computeBoundingSphere();h.g.computeBoundingBox();
    }
    function fitBeam(b,d,show,power,matched=false){
      const i=b.id==='incident',level=b.w.ySide;
      const rel=directionOK(d)?V(d[0],d[1],0):null;
      b.valid=b.g.visible=!!rel&&show;
      if(!b.valid){b.g.userData={participates:false,physicalPower:power,wasIntentionallyNotPainted:true};return;}
      rel.normalize();
      const outward=i?rel.clone().negate():rel,
        far=V(...boundary(outward.x,outward.y)),O=V(),p=i?far:O,q=i?O:far,
        length=p.distanceTo(q),ymin=level==='n1'?0:-LOWER,ymax=level==='n1'?UPPER:0,
        u=power===null?.47:power, width=(i||matched) ? .040 :clamp(.039*Math.pow(u,.34),0,.041);
      writeTube(b.fat,p,q,width,ymin,ymax);writeTube(b.fine,p,q,width*.29,ymin,ymax);
      const f=i?.637:b.id==='reflected'?.479:.515,line=p.clone().lerp(q,f);
      const yroom=Math.min(Math.abs(line.y-ymin),Math.abs(ymax-line.y)),xr=BX-Math.abs(line.x),
        feasible=Math.min(.078,xr*.47,yroom*.47,(i?1:Math.pow(u,.28))*.078);
      b.pointer.visible=feasible>.013;
      if(b.pointer.visible){
        b.pointer.scale.set(feasible,feasible*2.29,feasible);b.pointer.position.copy(line);
        b.pointer.quaternion.setFromUnitVectors(up,rel);
      }
      b.anchor.copy(p).lerp(q,i?.33:b.id==='reflected'?.63:.69);
      b.g.userData={participates:true,from:p.toArray(),to:q.toArray(),pathDirection:rel.toArray(),powerFraction:power,
        clippedAtPhysicalTank:true,primaryRayLength:length,medium:level,notMeasuredWatts:true};
    }
    // A removable teaching protractor on the flat front glass, outside the z=0 optical section.
    // It labels a direction. It is neither a light source nor a change of medium.
    // The fixed track rides under the outer shoulder of the movable sight.
    // A rail through R0 instead crosses the sight's central hole and masks
    // the actual incident ray precisely where the teacher aims or grasps it.
    const gauge=group(rig,'front angular teaching track',0,0,DZ),R0=2.55,trackRadius=R0+.40,
      book=mesh(gauge,keep(new T.TorusGeometry(trackRadius,.029,8,64,H)),alloy('#a89567',.19),'graduated quarter track',0,0,.044);
    book.rotation.z=H;
    for(const a of [18,62]){
      // Seat the feet under the rail, clear of both its scale and the sight bore.
      const t=toRad(a),r=trackRadius-.010,x=-r*Math.sin(t),y=r*Math.cos(t);
      const heel=cylinder(gauge,'flat front glass gauge foot',.029,.050,dark,x,y,.025);heel.rotation.x=H;
    }
    const ticks=[];
    for(let i=0;i<=90;i+=5){const a=toRad(i),s=Math.sin(a),c=Math.cos(a),r=trackRadius+(i%15===0?.19:.11);
      ticks.push(V(-s*(trackRadius+.035),c*(trackRadius+.035),.014),V(-s*r,c*r,.014));}
    const marks=put(gauge,new T.LineSegments(keep(new T.BufferGeometry().setFromPoints(ticks)),keep(new T.LineBasicMaterial({color:'#697c66'}))));
    marks.name='front printed five-degree scale';
    // The 0–90° plate on the existing quarter track is fixed: degree ticks
    // and numbers are never recomputed from the student's angle.
    const DEG=PI/180,rIn=trackRadius+.022,rOut=3.53,headroom=2.9,
      loDial=-headroom,hiDial=90+headroom,dialSections=192;
    function dialPoint(d,r,z){const a=d*DEG;return [-Math.sin(a)*r,Math.cos(a)*r,z];}
    const nums=tex(1792,176,(c,W,h)=>{
      const enamel=c.createLinearGradient(0,0,0,h);
      enamel.addColorStop(0,'#c2b69b');enamel.addColorStop(.04,'#fffbed');
      enamel.addColorStop(.78,'#f3efdf');enamel.addColorStop(1,'#d4c8ac');
      c.fillStyle=enamel;c.fillRect(0,0,W,h);
      c.fillStyle='#d7cdb6';c.fillRect(0,h*.08,W,h*.016);
      for(let d=0;d<=90;d+=5){
        const x=(hiDial-d)/(hiDial-loDial)*W;
        text(c,String(d),x,h*.33,67,'#223e3a',74,mono);
      }
    });
    if(renderer.capabilities?.isWebGL2){nums.generateMipmaps=true;nums.minFilter=T.LinearMipmapLinearFilter;}
    // The ruled insert sits on the front glass, with its own closed shallow
    // edge. Its inner lip meets the track without entering the sight bore.
    const bp=[],uv=[],bi=[];
    for(let j=0;j<=dialSections;j++){
      const t=j/dialSections,deg=loDial+(hiDial-loDial)*t;
      for(const [r,z] of [[rIn,.009],[rOut,.009],[rIn,.001],[rOut,.001]]){
        bp.push(...dialPoint(deg,r,z));uv.push(1-t,(r-rIn)/(rOut-rIn));
      }
    }
    function quad(a,b,c,d){bi.push(a,b,c,a,c,d);}
    for(let j=0;j<dialSections;j++){
      const n=4*j,v=n+4;
      quad(n,n+1,v+1,v);quad(n+2,v+2,v+3,n+3);
      quad(n+2,n,v,v+2);quad(n+1,n+3,v+3,v+1);
    }
    quad(0,2,3,1);const last=4*dialSections;quad(last,last+1,last+3,last+2);
    const bandG=keep(new T.BufferGeometry());
    bandG.setAttribute('position',new T.Float32BufferAttribute(bp,3));bandG.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    bandG.setIndex(bi);bandG.computeVertexNormals();
    // The solid printed insert must occlude the z=0 beam in both the depth
    // buffer and openIncidence's first hit. The sight itself stays open.
    const dial=mesh(gauge,bandG,basic('#fff',{map:nums,side:T.DoubleSide}),'fixed one-degree protractor scale');
    dial.renderOrder=16;
    const tickP=[],tickI=[];
    for(let d=0;d<=90;d++){
      const i=tickP.length/3,major=d%5===0,ten=d%10===0,half=ten?.14:major?.12:.092,
        inner=trackRadius+.038,outer=inner+(ten?.217:major?.160:.092);
      for(const [deg,r] of [[d-half,inner],[d-half,outer],[d+half,outer],[d+half,inner]])
        tickP.push(...dialPoint(deg,r,.019));
      tickI.push(i,i+1,i+2,i,i+2,i+3);
    }
    const tickG=keep(new T.BufferGeometry());tickG.setAttribute('position',new T.Float32BufferAttribute(tickP,3));tickG.setIndex(tickI);
    const divs=mesh(gauge,tickG,basic('#304843',{side:T.DoubleSide}),'engraved integer degree divisions');divs.renderOrder=17;
    const pivot=group(gauge,'arc-index radial carrier'),grip=group(pivot,'open bronze incidence cursor',0,R0,.112);
    const well=mesh(grip,keep(new T.TorusGeometry(.355,.062,20,80)),alloy('#c18c45',.17,{shininess:62}),'open sight ring around incident ray');
    // Opposing scalloped thumb pads leave a real through-hole and a clear sight of the ray.
    const outline=new T.Shape();outline.moveTo(-.13,-.24);outline.quadraticCurveTo(-.20,0,-.13,.24);
    outline.quadraticCurveTo(0,.34,.16,.21);outline.quadraticCurveTo(.23,0,.16,-.21);outline.quadraticCurveTo(0,-.34,-.13,-.24);
    const padG=keep(new T.ExtrudeGeometry(outline,{depth:.060,bevelEnabled:true,bevelSize:.022,bevelThickness:.022,bevelSegments:4,curveSegments:12}));
    // Widen only the outward half of each mirrored physical pad.
    const padPositions=padG.attributes.position;
    for(let i=0;i<padPositions.count;i++)if(padPositions.getX(i)>0)padPositions.setX(i,2.05*padPositions.getX(i));
    padPositions.needsUpdate=true;padG.computeVertexNormals();
    // Recess both pads and their ribs together, behind the brass rim.
    const padMat=alloy('#985634',.075,{shininess:58,specular:'#ba8656'}),padZ=-.048;
    for(const side of [-1,1]){
      const pad=mesh(grip,padG,padMat,'scalloped incidence thumb pad',side*.482,0,padZ);pad.scale.x=side;
      for(const y of [-.11,0,.11])block(grip,'three raised thumb ribs',.28,.020,.021,ivory,side*.5865,y,padZ+.079);
    }
    // The metal heel seats in the existing ring. Its open bore remains
    // clear. The fine red stripe is on the blade, not a synthetic cursor.
    const blade=new T.Shape();blade.moveTo(-.075,.339);blade.lineTo(.075,.339);
    blade.lineTo(.068,.435);blade.lineTo(.021,.513);blade.lineTo(.004,.567);
    blade.lineTo(-.004,.567);blade.lineTo(-.021,.513);blade.lineTo(-.068,.435);blade.closePath();
    const tipG=keep(new T.ExtrudeGeometry(blade,{depth:.025,bevelEnabled:false}));
    mesh(grip,tipG,alloy('#b99763',.28),'radial index with seated brass heel',0,0,.046);
    const needleG=keep(new T.BufferGeometry());needleG.setAttribute('position',new T.Float32BufferAttribute([
      -.020,.383,.0714,.020,.383,.0714,0,.567,.0714],3));
    mesh(grip,needleG,basic('#8a322a',{side:T.DoubleSide}),'fine red protractor index');
    gauge.visible=false;
    let opticalFrame=null,observedFrame=null,incidenceFrame=null;
    const incidenceMeshes=[...grip.children.filter(m=>m.isMesh),beams.incident.beam,beams.incident.shine,beams.incident.pointer];
    function liveRect(){const r=canvas.getBoundingClientRect?.();
      return r&&[r.left,r.top,r.width,r.height].every(Number.isFinite)&&r.width>0&&r.height>0&&
        canvas.clientWidth>0&&canvas.clientHeight>0&&Math.abs(r.width-width)<1&&Math.abs(r.height-height)<1?r:null;}
    const sameRect=(a,b)=>a&&b&&a.left===b.left&&a.top===b.top&&a.width===b.width&&a.height===b.height;
    function captureOptic(solution,prior,frameBefore,gl,view,draw,buffer,rawDpr){
      const rect=liveRect(),out=renderer.info?.render,ctx=renderer.getContext?.();
      if(!rect||canvas.hidden||canvas.ownerDocument?.hidden||!gl||gl!==ctx||gl.canvas!==canvas||gl.isContextLost?.()!==false||
          !Number.isFinite(frameBefore)||!(out?.frame>frameBefore)||!(out.triangles>0))return;
      // Every actually submitted observation, including orbit and top,
      // may sign the exact virtual solution. The gauge token below keeps
      // its earlier, separate camera/rect lease for the physical grip.
      observedFrame={solution,view,gl,rect,frame:out.frame,dpr:root.devicePixelRatio||1};
      if(!gauge.visible)return;
      const token=prior?.gl===gl&&sameRect(prior.rect,rect)&&prior.camera.equals(cam.matrixWorld)&&prior.lens.equals(cam.projectionMatrix)?
        prior:{gl,rect,camera:cam.matrixWorld.clone(),lens:cam.projectionMatrix.clone(),eye:cam.clone()};
      token.solution=solution;opticalFrame=token;
      if(draw&&rawDpr===(root.devicePixelRatio||1)&&buffer[0]===gl.drawingBufferWidth&&buffer[1]===gl.drawingBufferHeight&&buffer[0]>0&&buffer[1]>0)
        incidenceFrame={token,draw,gl,buffer,rawDpr,frame:out.frame};
    }
    function observationReady(solution,view){
      const t=observedFrame;
      return !!(t&&!dead&&!canvas.hidden&&!canvas.ownerDocument?.hidden&&
        t.solution===solution&&t.view===view&&t.dpr===(root.devicePixelRatio||1)&&sameRect(t.rect,liveRect())&&
        t.gl===renderer.getContext?.()&&t.gl.isContextLost?.()===false&&renderer.info?.render?.frame===t.frame);
    }
    // The original physical cursor (including its two separate pads) and
    // finite illustrative incident-ray meshes can own a grab. Bind their
    // actual complete main-pass direct draw, not aggregate scene triangles.
    const incidenceFields=['visible','colorWrite','opacity','side','transparent','depthTest','depthWrite','forceSinglePass'];
    const incidenceSurface=mesh=>{
      const g=mesh.geometry,m=mesh.material;
      return {g,m,world:mesh.matrixWorld.clone(),layers:mesh.layers.mask,size:g.index?.count??g.attributes.position?.count??0,
        position:g.attributes.position?.version,index:g.index?.version,start:g.drawRange.start,count:g.drawRange.count,
        fields:incidenceFields.map(k=>m[k])};
    };
    function sameIncidence(saved,mesh){
      const g=mesh.geometry,m=mesh.material;
      return !!(saved&&saved.g===g&&saved.m===m&&saved.world.equals(mesh.matrixWorld)&&saved.layers===mesh.layers.mask&&
        saved.position===g.attributes.position?.version&&saved.index===g.index?.version&&
        saved.size===(g.index?.count??g.attributes.position?.count??0)&&saved.start===g.drawRange.start&&saved.count===g.drawRange.count&&
        incidenceFields.every((k,i)=>Object.is(saved.fields[i],m[k])));
    }
    const incidenceEye=()=>({world:cam.matrixWorld.clone(),projection:cam.projectionMatrix.clone(),layers:cam.layers.mask});
    const sameIncidenceEye=f=>f.world.equals(cam.matrixWorld)&&f.projection.equals(cam.projectionMatrix)&&f.layers===cam.layers.mask;
    const incidenceMainPass=()=>!renderer.getRenderTarget?.()&&!renderer.getScissorTest?.();
    // Limit the mask observer to one physical surface. If another hook
    // takes ownership, leave it intact. It may hand our wrapper back on
    // a later frame, at which point we can restore the original descriptor.
    const retiredMasks=new WeakMap();
    function observeMask(gl){
      const key='colorMask',own=()=>Object.getOwnPropertyDescriptor(gl,key);
      const stale=retiredMasks.get(own()?.value);
      if(stale&&!stale())return ()=>false;
      const prior=own(),write=gl[key];
      if(typeof write!=='function')return ()=>true;
      if(prior&&!('value' in prior))return ()=>false;
      let masked=false;
      function watch(r,g,b,a){
        if(this===gl&&!(r&&g&&b&&a))masked=true;
        return write.apply(this,arguments);
      }
      const installed=prior?{...prior,value:watch}:{value:watch,configurable:true,writable:true,enumerable:false};
      if(!Reflect.defineProperty(gl,key,installed))return ()=>false;
      function release(){
        const live=own();
        if(live?.value!==watch||live.configurable!==installed.configurable||
           live.writable!==installed.writable||live.enumerable!==installed.enumerable)return false;
        return prior?Reflect.defineProperty(gl,key,prior):Reflect.deleteProperty(gl,key);
      }
      return ()=>{
        if(!release()){retiredMasks.set(watch,release);return false;}
        return !masked;
      };
    }
    function drawIncidence(){
      scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);
      const frame={camera:incidenceEye(),surfaces:new Map(incidenceMeshes.map(m=>[m,incidenceSurface(m)])),drawn:new Map()};
      const before=scene.onBeforeRender,after=scene.onAfterRender,direct=renderer.renderBufferDirect,previous=new Map();
      // Object callbacks also surround skipped or partial renderBufferDirect
      // calls. Attribute the actual renderer counters to the direct call
      // for this exact physical mesh, and inspect the GL mask before the
      // next material can change it, rather than inferring a draw from a
      // successful scene or a callback alone.
      if(typeof direct!=='function'){renderer.render(scene,cam);return null;}
      const active=new Map(),tainted=new Set(),gl=renderer.getContext?.();
      const stats=()=>{const t=renderer.info?.render;return t&&Number.isSafeInteger(t.frame)&&Number.isSafeInteger(t.calls)&&Number.isFinite(t.triangles)?
        [t.frame,t.calls,t.triangles]:null;};
      const sameStats=(a,b)=>!!(a&&b&&a.every((n,i)=>n===b[i]));
      const colorMask=()=>{try{const m=gl?.getParameter?.(gl.COLOR_WRITEMASK);
        return m?.length===4&&[0,1,2,3].every(i=>m[i]===true);}catch(_){return false;}};
      let open=false,done=false,invalid=false;
      const main=(owner,s,c)=>open&&!invalid&&owner===renderer&&s===scene&&c===cam&&incidenceMainPass()&&sameIncidenceEye(frame.camera)&&
        gl===renderer.getContext?.()&&gl?.isContextLost?.()===false;
      const complete=(mesh,g,m,group,saved)=>sameIncidence(saved,mesh)&&g===saved.g&&m===saved.m&&group===null&&
        m.visible&&m.colorWrite&&m.opacity>0&&g.drawRange.start===0&&g.drawRange.count>=saved.size&&
        Number.isInteger(saved.size)&&saved.size>=3&&saved.size%3===0;
      const reject=mesh=>{tainted.add(mesh);active.delete(mesh);frame.drawn.delete(mesh);};
      scene.onBeforeRender=function(owner,s,c,target){
        before?.apply(this,arguments);
        if(open||done||owner!==renderer||s!==scene||c!==cam||target!==null||!incidenceMainPass()||!sameIncidenceEye(frame.camera))invalid=true;
        open=true;
      };
      scene.onAfterRender=function(owner,s,c){
        done=open&&!invalid&&owner===renderer&&s===scene&&c===cam&&incidenceMainPass()&&sameIncidenceEye(frame.camera);open=false;
        after?.apply(this,arguments);
      };
      renderer.renderBufferDirect=function(c,s,g,m,mesh,group){
        const hold=active.get(mesh);
        if(!hold)return direct.apply(this,arguments);
        const saved=frame.surfaces.get(mesh),entry=stats();
        const belongs=main(this,s,c)&&complete(mesh,g,m,group,saved)&&sameStats(hold.before,entry)&&!hold.direct;
        const finish=observeMask(gl);
        let result,channelsOK;
        try{result=direct.apply(this,arguments);}
        finally{channelsOK=finish();}
        if(hold){
          const exit=stats();
          // Do not let another equally large scene draw fill a missing
          // target: the exact original mesh/geometry/material direct call
          // must submit a single complete triangle draw itself.
          if(!channelsOK||!belongs||!main(this,s,c)||!complete(mesh,g,m,group,saved)||!exit||
             exit[0]!==entry[0]||exit[1]-entry[1]!==1||exit[2]-entry[2]!==saved.size/3||!colorMask())reject(mesh);
          else hold.direct=exit;
        }
        return result;
      };
      for(const mesh of incidenceMeshes){
        const first=mesh.onBeforeRender,last=mesh.onAfterRender;previous.set(mesh,[first,last]);
        mesh.onBeforeRender=function(owner,s,c,g,m,group){
          first?.apply(this,arguments);
          const saved=frame.surfaces.get(mesh),entry=stats();
          if(this!==mesh||!main(owner,s,c)||!complete(mesh,g,m,group,saved)||!entry||tainted.has(mesh)||active.has(mesh)||frame.drawn.has(mesh))
            reject(mesh);
          else active.set(mesh,{before:entry,direct:null});
        };
        mesh.onAfterRender=function(owner,s,c,g,m,group){
          const hold=active.get(mesh),saved=frame.surfaces.get(mesh);
          const ok=this===mesh&&main(owner,s,c)&&!tainted.has(mesh)&&hold?.direct&&sameStats(hold.direct,stats())&&complete(mesh,g,m,group,saved);
          active.delete(mesh);
          last?.apply(this,arguments);
          if(ok&&main(owner,s,c)&&complete(mesh,g,m,group,saved))frame.drawn.set(mesh,saved.size);
          else reject(mesh);
        };
      }
      try{renderer.render(scene,cam);}finally{
        renderer.renderBufferDirect=direct;scene.onBeforeRender=before;scene.onAfterRender=after;
        for(const [mesh,pair] of previous){mesh.onBeforeRender=pair[0];mesh.onAfterRender=pair[1];}
      }
      return done&&!invalid&&sameIncidenceEye(frame.camera)?frame:null;
    }

    function currentIncidence(token){
      const f=incidenceFrame,p=observedFrame,gl=renderer.getContext?.();
      return f&&p&&f.token===token&&opticalFrame===token&&p.solution===token.solution&&f.frame===p.frame&&
        f.frame===renderer.info?.render?.frame&&f.gl===gl&&gl?.isContextLost?.()===false&&
        f.buffer[0]===gl.drawingBufferWidth&&f.buffer[1]===gl.drawingBufferHeight&&f.rawDpr===(root.devicePixelRatio||1)&&
        sameRect(token.rect,liveRect())&&sameIncidenceEye(f.draw.camera)&&incidenceMainPass()?f:null;
    }
    function drawnIncidence(f,mesh,hit){
      const size=f?.draw.drawn.get(mesh);
      if(!size||!sameIncidence(f.draw.surfaces.get(mesh),mesh))return false;
      for(let n=mesh;n;n=n.parent)if(!n.visible)return false;
      if(!hit)return true;
      const face=hit.faceIndex*3;return Number.isInteger(hit.faceIndex)&&face>=0&&face+3<=size;
    }
    function openIncidence(solution,x,y){
      const token=opticalFrame;
      if(!token||token.solution!==solution||!gauge.visible)return null;
      const cursorRay=new T.Raycaster(),v=V();let held=null;
      const valid=()=>!!held&&drawnIncidence(currentIncidence(token),held);
      function cast(x,y){
        const r=liveRect();if(dead||!gauge.visible||opticalFrame!==token||!sameRect(token.rect,r)||!Number.isFinite(x)||!Number.isFinite(y)||
          x<r.left||y<r.top||x>r.left+r.width||y>r.top+r.height||token.gl!==renderer.getContext?.()||
          token.gl.isContextLost?.()!==false||!token.camera.equals(cam.matrixWorld)||!token.lens.equals(cam.projectionMatrix)||
          !(held?valid():currentIncidence(token)))return null;
        cursorRay.setFromCamera({x:(x-r.left)/r.width*2-1,y:1-(y-r.top)/r.height*2},token.eye);
        cursorRay.near=token.eye.near;cursorRay.far=token.eye.far;return cursorRay;
      }
      if(!cast(x,y))return null;
      function visible(n){for(;n;n=n.parent)if(!n.visible)return false;return true;}
      const inGroup=(node,p)=>{for(;node;node=node.parent)if(node===p)return true;return false;};
      const isSpriteCover=o=>o.isSprite&&o.material.visible!==false&&o.material.depthTest===false;
      const opaque=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;return o.isMesh&&m?.visible!==false&&m?.colorWrite!==false&&!m?.transparent;};
      const first=cursorRay.intersectObject(scene,true).find(h=>visible(h.object)&&(isSpriteCover(h.object)||inGroup(h.object,grip)||
        inGroup(h.object,beams.incident.g)||opaque(h)));
      // Authored first ray wins even when that target was omitted; never
      // substitute another same-name pad or a beam behind a missing part.
      if(!first||!(inGroup(first.object,grip)||inGroup(first.object,beams.incident.g))||
        !incidenceMeshes.includes(first.object)||!drawnIncidence(currentIncidence(token),first.object,first))return null;
      held=first.object;
      function sample(x,y){
        if(!cast(x,y)||cursorRay.ray.direction.z>-.95)return null;
        const d=cursorRay.ray,t=(DZ+.112-d.origin.z)/d.direction.z;if(!(t>0))return null;
        d.at(t,v);const r=Math.hypot(v.x,v.y);
        if(r<1.05||r>6.65)return null;
        const a=Math.atan2(-v.x,v.y)*180/PI;return a< -25||a>115?null:a;
      }
      const start=sample(x,y);return start===null?null:{start,sample,valid};
    }
    const dotted=group(rays,'critical-boundary-dashed');
    for(const z of [-.008,0,.008]){
      const parts=[];
      for(let i=0;i<16;i++){
        const x=(i+.43)*BX/16;
        parts.push(V(x-.098,0,z),V(x+.098,0,z));
      }
      const g=keep(new T.BufferGeometry().setFromPoints(parts));
      // A scene-space direction stays inside the optical gear; only labels
      // are overlays. Opaque supports hide it, transparent glass still doesn't.
      const d=put(dotted,new T.LineSegments(g,keep(new T.LineBasicMaterial({color:'#4e7972',transparent:true,opacity:.94,depthWrite:false,depthTest:true}))));
      d.name='no-energy-critical-direction-dash';d.renderOrder=23;
    }
    dotted.userData={alongInterface:true,noTransmittedPower:true,noArrowhead:true,exampleDirection:[1,0,0],lineKind:'dashed'};
    const referenceTx=tex(516,113,(c,w,h)=>{
      c.fillStyle='#eef4e7';c.fillRect(0,0,w,h);c.strokeStyle='#9bb8aa';c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);
      text(c,'沿界面 · 不传入 n₂',w*.5,h*.54,61,'#48726b',w*.88);
    });
    const refLabel=put(overlay,new T.Sprite(keep(new T.SpriteMaterial({map:referenceTx,transparent:true,depthWrite:false,depthTest:false}))));
    refLabel.name='critical-reference-plain-label';refLabel.renderOrder=112;
    // In the section plane the two outgoing unit vectors are perpendicular
    // at Brewster incidence. Rotate a real, two-legged square from +X onto
    // the transmitted direction. Its other leg then lands on the reflection.
    const square=group(arcs,'Brewster right angle between visible beams');
    const cornerInk=basic('#884b28',{...clear,opacity:.97}),leg=.52;
    for(const [a,b] of [[[leg,0,0],[leg,leg,0]],[[0,leg,0],[leg,leg,0]]])
      tube(square,'right angle index',.019,cornerInk,a,b).renderOrder=31;
    square.visible=false;
    const angleTypes=[
      ['incident',-.99,1,inInk,1.20,'i'],['reflected',.99,1,rInk,1.45,'r'],
      ['transmitted',1,-1,tInk,1.74,'t']
    ];
    const angleObjects=angleTypes.map(([id,x,y,m,r,char])=>{
      const n=keep(new T.BufferGeometry()),p=new T.Float32BufferAttribute(new Float32Array(61*3),3);
      n.setAttribute('position',p);
      const l=put(arcs,new T.Line(n,keep(new T.LineBasicMaterial({color:m.color,transparent:true,opacity:.83,depthTest:true,depthWrite:false}))));
      l.name=id+'-angle-arc';l.renderOrder=31;l.frustumCulled=false;
      const map=tex(224,94),sprite=put(overlay,new T.Sprite(keep(new T.SpriteMaterial({map,transparent:true,depthTest:false,depthWrite:false}))));
      sprite.name=id+'-angle-label';sprite.renderOrder=119;
      return {id,x:Math.sign(x),y,m,r,char,l,p,map,sprite,theta:null,word:null,anchor:V()};
    });
    function setAngle(t,angle,show,kind,positiveCriticalGap=false,detail=null){
      const val=angle,yes=show&&Number.isFinite(val)&&val>=0;
      t.l.visible=yes&&val>0.000001;t.sprite.visible=yes;
      if(!yes){t.theta=null;t.l.userData={defined:false};return;}
      t.theta=angle;
      const rad=toRad(val);
      for(let i=0;i<=60;i++){
        const a=rad*i/60;t.p.setXYZ(i,t.x*t.r*Math.sin(a),t.y*t.r*Math.cos(a),.016);
      }
      t.p.needsUpdate=true;
      t.l.userData={defined:true,thetaDeg:val,relativeTo:[0,t.y,0],commonOrigin:[0,0,0],representationKind:kind};
      const overflow=t.id==='transmitted'&&kind!=='critical'&&positiveCriticalGap&&val.toFixed(1)==='90.0',
        U=overflow?'＜90.0':Number(val.toFixed(1))+'',
        word=detail??((kind==='critical'?t.char+'*':t.char)+' '+U+'°');
      if(t.word!==word){
        t.word=word;const im=t.map.image,c=im.getContext('2d'),w=im.width,h=im.height;
        c.fillStyle='#fcf9e9';c.fillRect(0,0,w,h);
        const ink='#4f796f';
        c.strokeStyle='#b2c6b7';c.lineWidth=3;c.strokeRect(2,2,w-4,h-4);
        // Precision ink stays inside the original plate and keeps its geometric reserve.
        text(c,word,w*.5,h*.53,detail?53:49,ink,w*.93,detail?cn:mono);t.map.needsUpdate=true;
      }
      const near=Math.max(t.r+.41,.85);
      t.anchor.set(t.x*near*Math.sin(rad*.45),t.y*near*Math.cos(rad*.45),.02);
      t.sprite.userData={angle:val,fromNormal:true,representationKind:kind,near90ButNotEqual:overflow};
    }
    const nCards={};
    for(const [i,name] of [['n1','入射侧'],['n2','另一侧']]){
      const map=tex(441,127),
        mark=put(overlay,new T.Sprite(keep(new T.SpriteMaterial({map,transparent:true,depthWrite:false,depthTest:false}))));
      mark.name='medium-position-label-'+i;mark.renderOrder=108;
      nCards[i]={i,name,map,mark,last:null};
    }
    function mediumNumber(card,n,exact,label){
      const word=String(Number(n.toFixed(4))),rounded=label?.rounded??(typeof exact==='string'&&exact!==word),
        shown=label?.stage??((card.i==='n1'?'n₁ ':'n₂ ')+(rounded?'≈':'')+word);
      // Reusing identical ink is safe, reusing the prior medium's values isn't.
      card.mark.userData={role:card.i,refractiveIndex:n,exactIndex:exact,roundedRead:rounded,notColorCalibrated:true};
      if(card.last===shown)return;card.last=shown;
      const im=card.map.image,c=im.getContext('2d'),w=im.width,h=im.height;
      c.fillStyle='#f5f7e9';c.fillRect(0,0,w,h);c.strokeStyle='#9db9aa';c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);
      c.fillStyle=card.i==='n1'?'#e0ece0':'#deebeb';c.fillRect(8,8,183,h-16);
      text(c,card.name,99,65,62,'#53756b',160);
      let size=61;
      if(label?.compact){
        c.font='700 '+size+'px '+mono;
        const extent=c.measureText(shown).width;
        if(extent>235)size*=235/extent;
      }
      text(c,shown,307,64,size,'#385e55',235,mono);
      card.map.needsUpdate=true;
    }
    const statusMap=tex(576,163),
      badge=put(overlay,new T.Sprite(keep(new T.SpriteMaterial({map:statusMap,transparent:true,depthWrite:false,depthTest:false}))));
    badge.renderOrder=120;badge.name='reflection-status-band';
    let previousLabel=null;
    function badgeText(state,reflect,transmit,projectionGap){
      const [first,second]={
        brewster:['无反射','布儒斯特角 · p 偏振全透射'],
        direct:['直通','同折射率，方向不变'],
        refracts:['有折射',projectionGap!==null&&projectionGap<1?'投影重叠，仍有透过':
          reflect>0&&reflect<=SOFT_VISIBLE?'极弱反射低于图示分辨':'实线进入介质 2'],
        'weak-transmission':['有极弱折射','图上难辨，仍有透过'],
        critical:['恰好临界','虚线方向，不传能至介质 2'],
        unresolved:['太靠近临界','不能按显示角判断是否透射'],
        total:['全反射','介质 2 中没有透射光路']
      }[state];
      const key=[first,second].join('|');if(key!==previousLabel){
        previousLabel=key;const im=statusMap.image,c=im.getContext('2d'),w=im.width,h=im.height;
        c.fillStyle='#f8f8ef';c.fillRect(0,0,w,h);c.strokeStyle='#a7b9aa';c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);
        c.fillStyle=state==='critical'?'#e8e8d2':'#e1eee0';c.fillRect(10,10,191,h-20);
        text(c,first,105,h*.55,55,'#3f6b60',170);text(c,second,381,h*.54,38,'#536f65',341);
        statusMap.needsUpdate=true;
      }
      badge.userData={state,reflectance:reflect,transmittance:transmit,caption:second,
        apparentSeamGapCssPixels:projectionGap,thereIsNoRealPowerMeter:true};
    }

    let width=1,height=1,dpr=0,dead=false,q0=null,active=null;
    const p=V(),w0=V(),w1=V(),shift=V();
    const screen=(point)=>{w0.copy(point).project(cam);return [(1+w0.x)*width*.5,(1-w0.y)*height*.5,w0.z];};
    function screenTarget(px,py,s,F){return w1.set((px-width*.5)*s,(height*.5-py)*s,-9).applyMatrix4(cam.matrixWorld);}
    function fit(o){
      const c=o.camera??{},view=o.view??'orbit',aspect=width/height,origin=[0,.08,0];
      if(view==='scale'){
        // A perpendicular close view of the same real meshes. During
        // drag the lens stays at the committed reading until release.
        const a=toRad(clamp(finite(o.scaleAt,o.solution?.angle??35),0,89.9)),
          x=-Math.sin(a)*2.91,y=Math.cos(a)*2.91,px=Math.max(.0051,2.60/width,1.66/height),F=height*px*.5;
        cam.position.set(x,y,42);cam.up.set(-Math.sin(a),Math.cos(a),0);cam.lookAt(x,y,0);
        cam.updateMatrixWorld(true);cam.top=F;cam.bottom=-F;cam.left=-width*px*.5;cam.right=-cam.left;cam.updateProjectionMatrix();
        shade.visible=false;return {F,px,scaleOnly:true};
      }
      if(view==='top'){cam.position.set(0,42,0);cam.up.set(0,0,-1);}
      else if(view==='front'||view==='side'){
        const a=view==='side'?H:0;cam.position.set(42*Math.sin(a),origin[1],42*Math.cos(a));cam.up.set(0,1,0);
      }else{
        const p=O.pose({azimuth:finite(c.azimuth,defaults.azimuth),elevation:finite(c.elevation,defaults.elevation)},origin,42);
        cam.position.set(...p.position);cam.up.set(...p.up);
      }
      cam.lookAt(...origin);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements;
      let L=Infinity,R=-Infinity,B=Infinity,U=-Infinity;
      for(const x of [-BX-.89,BX+.89])for(const y of [-LOWER-.444,UPPER+.087])for(const z of [-DZ-.161,DZ+.161]){
        const q=m[0]*x+m[4]*y+m[8]*z+m[12],h=m[1]*x+m[5]*y+m[9]*z+m[13];
        L=Math.min(L,q);R=Math.max(R,q);B=Math.min(B,h);U=Math.max(U,h);
      }
      const BW=Math.min(302,width*.755),BH=BW*.277,band=BH+17,
        W1=width*.934,H1=Math.max(height*.73,height-band-13),
        want=Math.max((R-L)*height/(2*W1),(U-B)*height/(2*H1)),
        zoom=clamp(finite(c.zoom,1),.66,2.48),midY=(B+U)*.5;
      // Keep the entire slab's central optical section in the drawing.
      // The badge reserve moves the camera down; a fixed minimum fit alone
      // can then shave the upper exit on short canvases. This check is
      // independent of angle and optical state, so no reframing at critical.
      let rayLo=Infinity,rayHi=-Infinity;
      for(const x of [-BX,BX])for(const y of [-LOWER,UPPER]){
        const h=m[1]*x+m[5]*y+m[13];
        rayLo=Math.min(rayLo,h);rayHi=Math.max(rayHi,h);
      }
      const reserve=Math.min(band/height,.56),margin=.98,
        F=Math.max(want*.971,want/zoom,(rayHi-midY)/(margin-reserve),(midY-rayLo)/(margin+reserve)),
        aimX=(L+R)*.5,aimY=midY-reserve*F;
      if(!Number.isFinite(F)||F<=0)return null;
      shift.set(m[0]*aimX+m[1]*aimY,m[4]*aimX+m[5]*aimY,m[8]*aimX+m[9]*aimY);
      cam.position.add(shift);cam.updateMatrixWorld(true);
      cam.top=F;cam.bottom=-F;cam.left=-F*aspect;cam.right=-cam.left;cam.updateProjectionMatrix();
      cam.getWorldDirection(p);shade.visible=p.y<-.046;
      const px=2*F/height;
      badge.scale.set(BW*px,BH*px,1);
      badge.position.copy(screenTarget(width*.5,height-BH*.5-9,px,F));
      return {F,px,band,BH};
    }
    const collision=(x,y,w,h,list)=>list.some(q=>Math.abs(q.x-x)<(q.w+w)*.5+(q.pad??4)&&Math.abs(q.y-y)<(q.h+h)*.5+(q.pad??4));
    function layoutLabels(f){
      // The paths and normal are spatial marks behind opaque screen cards.
      // Protect the entire visible section (including the direction cones),
      // not just the transmitted exit. Real hardware still occludes normally.
      const box=[],paths=[],joint=screen(V()),pad=Math.max(3,.078/f.px+1),hardware=[];
      let preserve=null,fixed=null,ink=null,quick=false;
      // The frontal bronze index is a genuine control; its projected
      // visible metal must not be painted over by screen-facing labels.
      // Keep the existing original placement first. Only if it touches
      // the actual cursor, reflow the labels that would have been shown.
      if(gauge.visible){
        // Reserve the printed five-degree numbers too. Thin projected
        // slices follow the arc without blocking its whole empty quadrant.
        gauge.updateWorldMatrix(true,false);
        for(let d=0;d<=90;d+=5){
          const corners=[];
          for(const a of [d-2.5,d,d+2.5])for(const r of [3.14,rOut])
            corners.push(screen(V(...dialPoint(a,r,.019)).applyMatrix4(gauge.matrixWorld)));
          const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
          const l=Math.min(...xs),r=Math.max(...xs),u=Math.min(...ys),b=Math.max(...ys);
          hardware.push({x:(l+r)/2,y:(u+b)/2,w:r-l,h:b-u,pad:1});
        }
        grip.updateWorldMatrix(true,true);
        grip.traverseVisible(m=>{
          if(!m.isMesh)return;
          const b=new T.Box3().setFromObject(m,true),corners=[];
          for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])corners.push(screen(V(x,y,z)));
          const L=Math.min(...corners.map(p=>p[0])),R=Math.max(...corners.map(p=>p[0])),
            U=Math.min(...corners.map(p=>p[1])),D=Math.max(...corners.map(p=>p[1]));
          hardware.push({x:(L+R)*.5,y:(U+D)*.5,w:R-L,h:D-U,pad:1.25});
        });
      }
      function reserve(point,tag){
        const [x,y]=joint,[u,v]=screen(point),dx=u-x,dy=v-y;
        paths.push({x:(x+u)/2,y:(y+v)/2,dx:dx/2,dy:dy/2,tag});
      }
      for(const ob of Object.values(beams))if(ob.valid)
        reserve(V(...(ob.id==='incident'?ob.g.userData.from:ob.g.userData.to)),ob.label);
      if(dotted.visible)reserve(V(BX,0,0),refLabel);
      if(square.visible)reserve(V(leg,leg,0).applyQuaternion(square.quaternion));
      if(datum.visible){reserve(V(0,3.106,.006));reserve(V(0,-2.923,.006));}
      // Keep the name on its own side of the projected optical section. Near
      // edge-on that section collapses: use both real 3D volumes, not "up".
      // The three projected box edges give the separating axes. Inset the
      // target by the rim radius. Allow the plate to extend beyond its host, not detach.
      const axes=[[1,0,0],[0,1,0],[0,0,1]].map(v=>{
        const [x,y]=screen(V(...v));return [x-joint[0],y-joint[1]];
      });
      const planes=axes.concat([[1,0],[0,1]]).map(([u,v])=>{
        const len=Math.hypot(u,v);if(len<1e-6)return null;
        const x=-v/len,y=u/len,[dx,dy,dz]=axes.map(([a,b])=>a*x+b*y);
        return {x,y,dy,base:Math.abs(dx)*BX+Math.abs(dz)*DZ,
          inset:DEPTH_ROLL*(Math.abs(dx)+Math.abs(dy)+Math.abs(dz))};
      }),seam=planes[0];
      function mediumGuard(sprite,W,H){
        const first=sprite===nCards.n1.mark,own=first?UPPER:-LOWER,other=first?-LOWER:UPPER;
        const bounds=planes.filter(Boolean).map(({x,y,dy,base,inset})=>{
          const s=dy*own*.5,t=dy*other*.5;
          const r=base+Math.abs(s)-inset;
          return {x,y,s,t,r,b:base+Math.abs(t)+.5,reach:r+.4*(Math.abs(x)*W+Math.abs(y)*H)};
        });
        function fits(x,y){
          let inside=true;
          for(const a of bounds){
            const d=a.x*x+a.y*y;
            if(Math.abs(d-a.t)>a.b)return true;
            if(Math.abs(d-a.s)>a.r)inside=false;
          }
          return inside;
        }
        return (u,v)=>{
          const x=u-joint[0],y=v-joint[1];
          if(seam&&Math.abs(seam.dy)*LOWER>6&&seam.dy*own*(seam.x*x+seam.y*y)<0)return false;
          for(const a of bounds)if(Math.abs(a.x*x+a.y*y-a.s)>a.reach)return false;
          // Match the role and number centres painted in mediumNumber.
          return fits(x,y)&&fits(x+W*(99/441-.5),y+H*(65/127-.5))&&fits(x+W*(307/441-.5),y+H*(64/127-.5));
        };
      }
      function coversSegment(s,x,y,a,b){
        const X=x-s.x,Y=y-s.y;
        return !(Math.abs(X)>a+Math.abs(s.dx)||Math.abs(Y)>b+Math.abs(s.dy)||
          Math.abs(X*s.dy-Y*s.dx)>a*Math.abs(s.dy)+b*Math.abs(s.dx));
      }
      function put2(sprite,anchor,W,H,tries){
        if(fixed?.has(sprite))return;
        if(preserve&&!preserve.has(sprite)){sprite.visible=false;return;}
        const [x,y]=screen(anchor),limitY=height-f.band-4-H*.5,minY=H*.5+6,
          inX=u=>clamp(u,W*.5+7,width-W*.5-7),inY=u=>clamp(u,minY,limitY),
          a=W*.5+pad,b=H*.5+pad;
        // The older light/normal clearance is unchanged; a one-pixel
        // angle engraving needs only its own ink margin, not the cone width.
        const clear=(xx,yy)=>paths.every(s=>!coversSegment(s,xx,yy,a,b))&&
          (!ink||!ink.covers(xx,yy,W,H));
        const mark=paths.find(s=>s.tag===sprite),
          medium=sprite===nCards.n1.mark||sprite===nCards.n2.mark?mediumGuard(sprite,W,H):null,
          angleCard=preserve?angleObjects.find(a=>a.sprite===sprite):null;
        // Keep a name near its own ray, including when the projection turns
        // over. Ignore the shared first fifth at the central junction.
        const distance=(s,X,Y)=>{
          const dx=X-s.x,dy=Y-s.y,t=clamp((dx*s.dx+dy*s.dy)/(s.dx*s.dx+s.dy*s.dy||1),-.6,1);
          return Math.hypot(dx-t*s.dx,dy-t*s.dy);
        };
        // Opposed incoming and returning names need different sides
        // of the path in a narrow view; the rays themselves never move.
        const bias=sprite===beams.reflected.label?-10:sprite===beams.incident.label?10:0;
        const targetY=y+Math.sign(y-joint[1])*bias;
        let best=null,score=Infinity;
        function tryAt(X,Y,localAngle=false){
          const u=inX(X),v=inY(Y),cost=(u-x)**2+(v-targetY)**2;
          if(localAngle&&angleCard&&(angleCard.x*(u-joint[0])<0||-angleCard.y*(v-joint[1])<0))return false;
          if(cost>=score||!clear(u,v)||collision(u,v,W,H,box))return false;
          if(medium&&!medium(u,v))return false;
          const d=mark?distance(mark,u,v):0;
          if(mark&&paths.some(s=>s.tag&&s!==mark&&distance(s,u,v)+8<d))return false;
          best=[u,v];score=cost;return true;
        }
        // During the small, critical-only repair, retain the last physical
        // layout wherever possible. For touched plaques try nearby edges
        // and progressively farther slide positions; ordinary frames retain
        // their original search and ray/medium/angle ownership checks.
        const orig=ink?.original.get(sprite);
        if(orig)tryAt(orig.x,orig.y,true);
        if(!best)for(const [dx,dy] of tries)if(tryAt(x+dx,y+dy))break;
        if(!best&&orig&&quick){
          const short=(u,v)=>tryAt(u,v,true),cw=W*.5,ch=H*.5,
            [lo,hi,tp,bm]=ink.bounds,air=1.28;
          for(const [u,v] of [[orig.x,bm+ch+air],[orig.x,tp-ch-air],[hi+cw+air,orig.y],[lo-cw-air,orig.y]])
            if(short(u,v))break;
          if(!best)for(const r of box){
            const dx=(r.w+W)*.5+(r.pad??4)+.02,dy=(r.h+H)*.5+(r.pad??4)+.02;
            if(short(orig.x,r.y+dy)||short(orig.x,r.y-dy)||short(r.x+dx,orig.y)||short(r.x-dx,orig.y))break;
          }
          if(!best)for(const r of [3,6,10,16,23,32,44,58,76,96]){
            if(short(orig.x,orig.y+r)||short(orig.x,orig.y-r)||short(orig.x+r,orig.y)||short(orig.x-r,orig.y)||
              short(orig.x+r,orig.y+r)||short(orig.x-r,orig.y+r)||short(orig.x+r,orig.y-r)||short(orig.x-r,orig.y-r))break;
          }
        }
        if(!best&&preserve&&!quick){
          // Most obstructed cards need only slide past an actual obstacle
          // edge. Test those exact free coordinates first, rather than
          // walking a large equal-grid ring on every pointer movement.
          const xx=new Set([inX(x)]),yy=new Set([inY(targetY)]),edge=.02;
          for(const r of box){
            const dx=(r.w+W)*.5+(r.pad??4)+edge,dy=(r.h+H)*.5+(r.pad??4)+edge;
            xx.add(inX(r.x-dx));xx.add(inX(r.x+dx));yy.add(inY(r.y-dy));yy.add(inY(r.y+dy));
          }
          for(const s of paths){
            const dx=Math.abs(s.dx)+a+edge,dy=Math.abs(s.dy)+b+edge;
            xx.add(inX(s.x-dx));xx.add(inX(s.x+dx));yy.add(inY(s.y-dy));yy.add(inY(s.y+dy));
          }
          // The candidate score separates into horizontal and vertical
          // squared distances. Keep the original X order, but visit the
          // vertical costs from nearest to farthest and stop as soon as
          // this row cannot improve the winner. Equal summed scores keep
          // the original Y insertion order, even after floating rounding.
          const sortedY=[...yy].map((v,i)=>({v,i,cost:(v-targetY)**2}))
            .sort((a,b)=>a.cost-b.cost||a.i-b.i);
          for(const u of xx){
            const costX=(u-x)**2;
            for(let i=0;i<sortedY.length;){
              const total=costX+sortedY[i].cost;if(total>=score)break;
              let end=i+1;
              while(end<sortedY.length&&costX+sortedY[end].cost===total)end++;
              if(end===i+1)tryAt(u,sortedY[i].v,true);
              else{
                let last=-1;
                for(let k=i;k<end;k++){
                  let next=-1;
                  for(let j=i;j<end;j++)if(sortedY[j].i>last&&(next<0||sortedY[j].i<sortedY[next].i))next=j;
                  if(next<0||tryAt(u,sortedY[next].v,true))break;
                  last=sortedY[next].i;
                }
              }
              i=end;
            }
          }
        }
        if(!best&&!quick&&!fixed&&(mark||medium||angleCard)){
          // Only in the necessary front-control reflow, seek a nearby
          // angle within its own quadrant or its own projected medium.
          // Preserve the original path/medium checks in both passes.
          const span=medium?Math.ceil(W*(preserve?2.10:1)/4)*4:
            angleCard?Math.min(112,Math.max(72,Math.ceil(width*.10/4)*4)):88;
          for(let r=4;r<=span;r+=4){
            for(let d=-r;d<=r;d+=4){
              tryAt(x+d,y-r,true);tryAt(x+d,y+r,true);
              if(Math.abs(d)!==r){tryAt(x-r,y+d,true);tryAt(x+r,y+d,true);}
            }
            if((r-10)**2>=score&&r>=12)break;
          }
        }
        sprite.visible=!!best;
        if(!best)return;
        const [xx,yy]=best;
        sprite.scale.set(W*f.px,H*f.px,1);
        sprite.position.copy(screenTarget(xx,yy,f.px,f.F));box.push({x:xx,y:yy,w:W,h:H,sprite});
      }
      const p1=V(-BX+.36,UPPER-.22,0),p2=V(BX-.29,-LOWER+.34,0),
        mediaW=Math.min(139,width*.321),mediaH=mediaW*.279,
        wr=Math.min(72,width*.155),hr=wr*.360,
        wa=anglePlateWidth(width),ha=wa*.393;
      let referenceFirst=false;
      function putCriticalReference(){
        if(dotted.visible){
          const br=Math.min(155,width*.40);
          put2(refLabel,V(BX*.69,0,0),br,br*.240,[[0,28],[0,-30],[-25,40],[21,-51]]);
        }else refLabel.visible=false;
      }
      function placeExisting(){
      if(referenceFirst)putCriticalReference();
      put2(nCards.n1.mark,p1,mediaW,mediaH,[[24,-9],[-9,17],[43,18]]);
      put2(nCards.n2.mark,p2,mediaW,mediaH,[[-36,12],[0,-12],[-20,-39]]);
      for(const ob of Object.values(beams)){
        if(ob.valid)put2(ob.label,ob.anchor,wr,hr,[[0,-19],[23,-13],[-17,-17],[12,19],[-29,17],[0,31]]);
        else ob.label.visible=false;
      }
      if(!referenceFirst)putCriticalReference();
      for(const n of angleObjects){
        if(n.theta===null||!n.sprite.userData?.fromNormal){n.sprite.visible=false;continue;}
        const side=n.x,dy=-n.y;
        put2(n.sprite,n.anchor,wa,ha,[[side*16,dy*14],[side*33,dy*20],[side*24,dy*37],[side*57,dy*42],[side*8,dy*55]]);
      }
      }
      placeExisting();
      if(hardware.length&&box.some(r=>collision(r.x,r.y,r.w,r.h,hardware))){
        preserve=new Set(box.map(r=>r.sprite));
        // First leave all unobstructed labels exactly where they were. If
        // their occupied space prevents an obstructed label from finding
        // any legal place, use the original full reflow as a last resort.
        const stationary=box.filter(r=>!collision(r.x,r.y,r.w,r.h,hardware));
        fixed=new Set(stationary.map(r=>r.sprite));
        box.length=0;box.push(...hardware,...stationary);placeExisting();
        if([...preserve].some(s=>!s.visible)){
          fixed=null;box.length=0;box.push(...hardware);placeExisting();
        }
      }
      // A critical ray has no transmitted power. Its existing 90-degree
      // annotation is still a real arc from the normal to the interface.
      // Only when an already-visible plate would cover this printed arc
      // move the offender; do not change the geometry, the camera, the
      // incidence control or the earlier arrangement of unrelated cards.
      const criticalArc=angleObjects[2];
      if(dotted.visible&&criticalArc.l.visible){
        const attr=criticalArc.p,points=[],stroke=[],v=V();criticalArc.l.updateWorldMatrix(true,false);
        for(let i=0;i<attr.count;i+=3)points.push(screen(v.fromBufferAttribute(attr,i).applyMatrix4(criticalArc.l.matrixWorld)));
        for(let i=1;i<points.length;i++){
          const [a,b]=[points[i-1],points[i]];
          stroke.push({x:(a[0]+b[0])*.5,y:(a[1]+b[1])*.5,dx:(b[0]-a[0])*.5,dy:(b[1]-a[1])*.5,criticalInk:true});
        }
        const xs=points.map(v=>v[0]),ys=points.map(v=>v[1]),
          bounds=[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)],
          covers=(x,y,w,h)=>{const a=w*.5+1.25,b=h*.5+1.25;
            return x+a>=bounds[0]&&x-a<=bounds[1]&&y+b>=bounds[2]&&y-b<=bounds[3]&&
              stroke.some(s=>coversSegment(s,x,y,a,b));};
        const placed=box.filter(r=>r.sprite),overArc=r=>covers(r.x,r.y,r.w,r.h);
        if(placed.some(overArc)){
          const original=placed.map(r=>[r.sprite,r.sprite.position.clone(),r.sprite.scale.clone()]);
          preserve=new Set(placed.map(r=>r.sprite));const staticCards=placed.filter(r=>!overArc(r)),
            missing=()=>[...preserve].some(s=>!s.visible);
          ink={bounds,covers,original:new Map(placed.map(r=>[r.sprite,r]))};quick=true;
          fixed=new Set(staticCards.map(r=>r.sprite));box.length=0;box.push(...hardware,...staticCards);placeExisting();
          if(missing()){
            referenceFirst=true;fixed=null;box.length=0;box.push(...hardware);placeExisting();
          }
          if(missing()){
            quick=false;box.length=0;box.push(...hardware);placeExisting();
          }
          // A very narrow edge-on view may not have room for everything.
          // Never buy an unbroken arc by discarding a previously readable
          // science label or by covering the active bronze index.
          if([...preserve].some(s=>!s.visible)){
            for(const [s,p,z] of original){s.visible=true;s.position.copy(p);s.scale.copy(z);}
          }
        }
      }
    }
    function transmittedSeamGap(){
      const beam=beams.transmitted;
      if(!beam.valid)return null;
      const point=p.fromArray(beam.g.userData.to),[x,y]=screen(point);
      point.y=0;const [ax,ay]=screen(point);
      point.x-=1;const [bx,by]=screen(point),dx=ax-bx,dy=ay-by,
        length=Math.hypot(dx,dy);
      // Orthographic projection preserves the straight physical seam. When
      // it is edge-on, compare to its projected point, not an arbitrary slope.
      return length>1e-6?Math.abs(dx*(y-ay)-dy*(x-ax))/length:Math.hypot(x-ax,y-ay);
    }
    function read(q){
      const raw=q.regime,rays=q.rays??{},energy=q.energy,
        // R_X(π) is a rigid coordinate rotation: original Core lower n1
        // appears above the interface, without changing signs of x/angles.
        pr=p=>directionOK(p)?[p[0],-p[1],-(p[2]??0)]:null;
      return {I:q.angle,R:q.reflectionAngle,A:q.transmittedAngle,c:raw==='critical',
        full:raw==='total-reflection',unresolved:raw==='threshold-unresolved',matched:raw==='matched-index',
        rp:energy?.R??null,tp:energy?.T??null,positiveCriticalGap:q.theta2GapTo90>0,
        incoming:pr(rays.incident),reflected:pr(rays.reflected),refracted:pr(rays.transmitted),raw};
    }
    function render(o={}){
      const prior=opticalFrame;opticalFrame=null;observedFrame=null;incidenceFrame=null;
      const q=o.solution??o.snapshot??o.model;
      if(dead||q?.ok!==true||!q.params)return false;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,
        d=Math.min(root.devicePixelRatio||1,w>=850?1.47:1.65);
      if(w!==width||h!==height||d!==dpr){width=w;height=h;dpr=d;renderer.setPixelRatio(d);renderer.setSize(w,h,false);}
      if(q!==q0){
        q0=q;const r=read(q),qN1=q.params.n1,qN2=q.params.n2;
        if(!Number.isFinite(r.I)||!Number.isFinite(r.R)||!Number.isFinite(qN1)||!Number.isFinite(qN2))return false;
        const goodT=!!r.refracted&&r.refracted[1]<0&&r.tp>SOFT_VISIBLE, goodR=!!r.reflected&&(r.rp===null||r.rp>SOFT_VISIBLE);
        fitBeam(beams.incident,r.incoming,true,1);
        fitBeam(beams.reflected,r.reflected,goodR,r.rp);
        fitBeam(beams.transmitted,r.refracted,goodT,r.tp,r.matched);
        dotted.visible=r.c;
        upper.userData.refractiveIndex=qN1;lower.userData.refractiveIndex=qN2;
        const labels=root.TotalReflectionEvidence?.labelMedia?.(q);
        mediumNumber(nCards.n1,qN1,q.paramsExact?.n1,labels?.n1);
        mediumNumber(nCards.n2,qN2,q.paramsExact?.n2,labels?.n2);
        const s=r.c?'critical':r.full?'total':r.unresolved?'unresolved':r.matched?'direct':goodT?'refracts':'weak-transmission';
        active={...r,visibleState:q.mode==='brewster'&&q.polarization==='p'?'brewster':s,goodR,goodT};
      }
      if(!active)return false;
      gauge.visible=o.view==='front'||o.view==='scale';pivot.rotation.z=toRad(q.angle);
      // Fit the normal tip between the sight bore (r <= 2.843 at zero)
      // and the rail (r >= 2.920), never over the ray in the open sight.
      lastDash.visible=!gauge.visible;
      nn.position.y=gauge.visible?trackRadius-.065:normalTipY;
      nn.scale.y=gauge.visible?.068:normalTipH;
      datum.visible=o.showNormal!==false;
      const opt=o.showAngles!==false;
      square.visible=opt&&q.mode==='brewster'&&active.goodR&&active.goodT;
      if(square.visible)square.rotation.z=Math.atan2(active.refracted[1],active.refracted[0]);
      setAngle(angleObjects[0],active.I,opt,'incident',false,nearNormalPlate(q,'i',active.I));
      setAngle(angleObjects[1],active.R,opt&&active.goodR,'reflected',false,reflectedNearCriticalLabel(q,width)??nearNormalPlate(q,'r',active.R));
      setAngle(angleObjects[2],active.c?90:active.A,opt&&!active.full&&(active.c||active.refracted!==null),active.c?'critical':'transmitted',active.positiveCriticalGap,nearNormalPlate(q,'t',active.A));
      const f=fit(o);if(!f)return false;
      overlay.visible=!f.scaleOnly;
      if(!f.scaleOnly)layoutLabels(f);
      const gap=active.visibleState==='refracts'?transmittedSeamGap():null;
      badgeText(active.visibleState,active.rp,active.tp,gap);
      scene.userData={status:active.visibleState,angleMeasuredFromUnitNormal:true,finiteTwoBodies:true,
        criticalIsOnlyTangentReference:true,incomingN1Upper:true,coreToStageRotation:'Rx(pi)',noReportedInstrumentOrEnergeticEmitter:true};
      const seq=renderer.info?.render?.frame,gl=renderer.getContext?.(),buffer=[gl?.drawingBufferWidth,gl?.drawingBufferHeight],rawDpr=root.devicePixelRatio||1;
      const drawn=gauge.visible?drawIncidence():(renderer.render(scene,cam),null);
      captureOptic(q,prior,seq,gl,o.view,drawn,buffer,rawDpr);return true;
    }
    // Dedicated synchronous journal replay receipt. The normal render,
    // observationReady and incidence ownership remain unchanged. Inspect
    // the actual direct primitives in this one requested same scene view.
    function replayPresent(o={}){
      const solution=o.solution,originalRender=renderer.render;
      if(dead||!solution?.ok||typeof originalRender!=='function')return false;
      let attempted=false,verified=false,retired=true;
      function ownHook(owner,name,method){
        const prev=Object.getOwnPropertyDescriptor(owner,name);
        if(prev&&!('value' in prev))return null;
        const record=prev?{...prev,value:method}:{value:method,writable:true,configurable:true,enumerable:false};
        if(!Reflect.defineProperty(owner,name,record))return null;
        return ()=>{
          const live=Object.getOwnPropertyDescriptor(owner,name);
          if(!live||live.value!==method||live.writable!==record.writable||live.configurable!==record.configurable||live.enumerable!==record.enumerable)return false;
          return prev?Reflect.defineProperty(owner,name,prev):Reflect.deleteProperty(owner,name);
        };
      }
      function renderWitnessed(s,c){
        if(attempted||this!==renderer||s!==scene||c!==cam){verified=false;return originalRender.apply(this,arguments);}
        attempted=true;
        scene.updateMatrixWorld(true);cam.updateMatrixWorld(true);
        const eye=incidenceEye(),gl=renderer.getContext?.(),rect=liveRect(),rawDpr=root.devicePixelRatio||1,
          size=[gl?.drawingBufferWidth,gl?.drawingBufferHeight],fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)),
          expected=new Map(),releases=[],direct=renderer.renderBufferDirect,sceneBefore=scene.onBeforeRender,sceneAfter=scene.onAfterRender;
        let invalid=false,begin=false,end=false,hold=null;
        const visible=n=>{for(;n;n=n.parent)if(!n.visible)return false;return true;};
        const fields=m=>[m.visible,m.colorWrite,m.opacity,m.side,m.transparent,m.depthWrite,m.depthTest,m.forceSinglePass,m.map,m.map?.version];
        const same=(a,b)=>a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
        const matrix=m=>m.matrixWorld.clone();
        const ctx=()=>!!(gl&&gl===renderer.getContext?.()&&gl.canvas===canvas&&gl.isContextLost?.()===false&&
          size.every((v,i)=>Number.isFinite(v)&&v>1&&v===[gl.drawingBufferWidth,gl.drawingBufferHeight][i])&&
          rawDpr===(root.devicePixelRatio||1)&&sameRect(rect,liveRect())&&sameIncidenceEye(eye)&&incidenceMainPass());
        const channels=()=>{
          if(!ctx())return false;
          try{const mask=gl.getParameter(gl.COLOR_WRITEMASK),vp=gl.getParameter(gl.VIEWPORT);
            return mask?.length===4&&[0,1,2,3].every(i=>mask[i]===true)&&vp?.length===4&&
              vp[0]===0&&vp[1]===0&&vp[2]===size[0]&&vp[3]===size[1]&&
              gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&!gl.isEnabled(gl.SCISSOR_TEST);
          }catch(_){return false;}
        };
        const capture=(node,g,m,part,start,count,total)=>({node,g,m,part,start,count,total,world:matrix(node),
          pv:g.attributes.position?.version,iv:g.index?.version,range:[g.drawRange.start,g.drawRange.count],
          groupRange:part?[part.start,part.count,part.materialIndex]:null,f:fields(m),seen:false,
          mode:node.isLineSegments?gl.LINES:node.isLineLoop?gl.LINE_LOOP:node.isLine?gl.LINE_STRIP:gl.TRIANGLES,
          bytes:g.index?.array?.BYTES_PER_ELEMENT??0});
        const partCurrent=(p,node,g,m,part)=>node===p.node&&g===p.g&&m===p.m&&(part??null)===p.part&&
          visible(node)&&node.layers.test(cam.layers)&&node.geometry===g&&
          (p.part?Array.isArray(node.material)&&node.material[p.part.materialIndex]===m:node.material===m)&&
          p.world.equals(node.matrixWorld)&&p.pv===g.attributes.position?.version&&p.iv===g.index?.version&&
          p.total===(g.index?.count??g.attributes.position?.count??0)&&same(p.range,[g.drawRange.start,g.drawRange.count])&&
          (!part||same(p.groupRange,[part.start,part.count,part.materialIndex]))&&same(p.f,fields(m));
        const inFrame=node=>node.frustumCulled===false||(node.isSprite?fr.intersectsSprite(node):fr.intersectsObject(node));
        // Whole visible original groups, not a convenient subset of a ray.
        scene.traverseVisible(node=>{
          if(!(node.isMesh||node.isLine||node.isSprite)||!node.layers.test(cam.layers)||!inFrame(node))return;
          const g=node.geometry,total=g?.index?.count??g?.attributes?.position?.count??0;
          if(!g||!Number.isInteger(total)||total<2||g.drawRange.start!==0||g.drawRange.count<total||node.isInstancedMesh){invalid=true;return;}
          const groups=Array.isArray(node.material)?g.groups:[null];
          if(Array.isArray(node.material)){
            let at=0;for(const p of groups){if(p.start!==at||!Number.isInteger(p.count)||p.count<0){invalid=true;return;}at+=p.count;}
            if(at!==total){invalid=true;return;}
          }
          const parts=[];
          for(const part of groups){
            const m=part?node.material[part.materialIndex]:node.material,start=part?.start??0,count=part?.count??total;
            // The intentionally invisible mating group is an authored
            // surface partition, not a missing draw. All other visible
            // original materials must use their full declared range.
            if(m===matedFace){if(m.visible)invalid=true;continue;}
            if(count===0)continue;
            if(!m?.visible||!m.colorWrite||!(m.opacity>0)||m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass){invalid=true;return;}
            if((node.isMesh||node.isSprite)&&count%3||node.isLineSegments&&count%2){invalid=true;return;}
            parts.push(capture(node,g,m,part,start,count,total));
          }
          if(parts.length)expected.set(node,parts);
        });
        const mandatory=[upper,lower,interfacePlane,origin,beams.incident.beam,beams.incident.shine];
        if(active?.goodR)mandatory.push(beams.reflected.beam,beams.reflected.shine);
        if(active?.goodT)mandatory.push(beams.transmitted.beam,beams.transmitted.shine);
        if(active?.c)mandatory.push(...dotted.children);
        if(gauge.visible)mandatory.push(book,marks,dial,...grip.children.filter(n=>n.isMesh));
        if(mandatory.some(n=>!n||!visible(n)||inFrame(n)&&!expected.has(n))||
           !fr.intersectsObject(beams.incident.beam)&&!(gauge.visible&&grip.children.some(n=>inFrame(n)&&expected.has(n))))invalid=true;
        if(typeof direct!=='function'||!ctx()||!expected.size)invalid=true;
        function hook(owner,name,fn){
          const restore=ownHook(owner,name,fn);
          if(!restore){invalid=true;return false;}releases.push(restore);return true;
        }
        if(!invalid){
          hook(scene,'onBeforeRender',function(owner,actualScene,camera,target){
            sceneBefore?.apply(this,arguments);
            if(this!==scene||begin||end||owner!==renderer||actualScene!==scene||camera!==cam||target!==null||!ctx())invalid=true;
            begin=true;
          });
          hook(scene,'onAfterRender',function(owner,actualScene,camera){
            if(this!==scene||!begin||end||owner!==renderer||actualScene!==scene||camera!==cam||!ctx()||hold)invalid=true;
            end=true;
            sceneAfter?.apply(this,arguments);
          });
          // Check the actual indexed/non-indexed GL command, including the
          // live color channels, framebuffer and viewport at submission.
          for(const kind of ['drawElements','drawArrays']){
            const prior=gl[kind];
            if(typeof prior!=='function'){invalid=true;continue;}
            hook(gl,kind,function(mode,a,b,c){
              if(hold){
                const p=hold.p,indexed=!!p.g.index;
                const type=p.bytes===1?gl.UNSIGNED_BYTE:p.bytes===2?gl.UNSIGNED_SHORT:p.bytes===4?gl.UNSIGNED_INT:null;
                if(this!==gl||!begin||end||hold.calls++!==0||!channels()||mode!==p.mode||
                   (indexed?(kind!=='drawElements'||a!==p.count||b!==type||c!==p.start*p.bytes):
                     (kind!=='drawArrays'||a!==p.start||b!==p.count)))invalid=true;
              }
              return prior.apply(this,arguments);
            });
          }
          hook(renderer,'renderBufferDirect',function(camera,actualScene,g,m,node,part){
            const parts=expected.get(node);
            if(!parts){if(hold)invalid=true;return direct.apply(this,arguments);}
            const p=parts.find(x=>x.part===(part??null));
            if(!p||p.seen||hold||!begin||end||this!==renderer||actualScene!==scene||camera!==cam||
               !ctx()||!partCurrent(p,node,g,m,part)){invalid=true;return direct.apply(this,arguments);}
            const stats=renderer.info?.render,frame=stats?.frame,calls=stats?.calls,current={p,calls:0};
            hold=current;
            const finishMask=observeMask(gl);
            try{return direct.apply(this,arguments);}
            finally{
              const untouched=finishMask();hold=null;
              const next=renderer.info?.render;
              if(!untouched||current.calls!==1||next?.frame!==frame||!Number.isFinite(calls)||next?.calls!==calls+1||
                 !channels()||!partCurrent(p,node,g,m,part))invalid=true;
              p.seen=true;
            }
          });
        }
        try{return originalRender.apply(this,arguments);}
        finally{
          for(const restore of releases.reverse())if(!restore())invalid=true;
          verified=!invalid&&begin&&end&&!hold&&ctx()&&[...expected.values()].every(parts=>parts.every(p=>p.seen&&partCurrent(p,p.node,p.g,p.m,p.part)));
        }
      }
      const restore=ownHook(renderer,'render',renderWitnessed);
      if(!restore)return false;
      let rendered=false;
      try{rendered=render(o)===true;}
      finally{retired=restore();}
      return retired&&attempted&&verified&&rendered&&observationReady(solution,o.view);
    }
    function project(id){
      if(dead||!active)return null;
      const b=beams[id],node=id==='origin'?origin.position:b?.valid?b.anchor:null;
      if(!node)return null;
      const [sx,sy,z]=screen(node),r=canvas.getBoundingClientRect?.()??{left:0,top:0,width,height};
      return {x:r.left+sx*r.width/width,y:r.top+sy*r.height/height,visible:sx>=0&&sx<=width&&sy>=0&&sy<=height&&Math.abs(z)<=1};
    }
    function destroy(){if(dead)return;dead=true;scene.clear();assets.forEach(g=>g.dispose());assets.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=background??'';}
    return Object.freeze({render,project,openIncidence,observationReady,replayPresent,destroy});
  }
  return Object.freeze({create,defaults,boundary,maxX:BX,n1Height:UPPER,n2Height:LOWER,halfDepth:DZ});
});
