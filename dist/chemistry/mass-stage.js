/* A diagram in the shape of a laboratory workbench, not a real reaction
 * procedure. The dashed counting boundaries are virtual and always open.
 * All balance readings use the same immutable MassCore snapshot.
 */
(function attach(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MassStage=api;
})(globalThis,function build(root){
  'use strict';
  const PI=Math.PI,HALF=PI/2,TAU=2*PI;
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const finite=(x,d=0)=>Number.isFinite(x)?x:d;
  const lerp=(a,b,t)=>a+(b-a)*t;
  const STANDARD={azimuth:344,elevation:28,zoom:1};
  const WIDTH=25.30,DEPTH=12.30,X=6.05;
  const PAN_Y=1.260,CUP_Z=-.57,BOUND_Y=6.14,BOUND_X=4.00,BOUND_Z=3.23,SKY=8.53;
  const PAN_DECK_Y=1.245,PAN_DECK_DEPTH=.083,GLASS_FOOT_Y=.050,SURFACE_SKIN=.025;
  const BASE=-.64,FLOOR=.30,MOUTH=2.790,RELEASE=PAN_Y+MOUTH,EXIT=BOUND_Y+.867;
  // Same inner profile as the glass Lathe below. Renderer dimensions only,
  // not a measured volume or a claim that gas is produced at this speed.
  const innerProfile=[[1.94,.30],[2.08,.36],[2.17,.55],[2.33,2.56],[2.39,2.66],[2.39,2.75]];
  function innerRadius(y){
    for(let i=1;i<innerProfile.length;i++){
      const [a,ya]=innerProfile[i-1],[b,yb]=innerProfile[i];
      if(y<=yb)return lerp(a,b,clamp((y-ya)/(yb-ya)));
    }
    return innerProfile.at(-1)[0];
  }
  const captions={retained:'留在称量边界',open:'气体可离开边界'};
  const C={retained:'#136f67',open:'#28648c'};
  const frac=x=>x-Math.floor(x);
  function balanceFaces(q){
    const a=q?.retained?.onScale,b=q?.open?.onScale,short='模型读数',less='比甲秤低';
    if(!Number.isFinite(a)||!Number.isFinite(b))return {retained:{value:'—',note:short},open:{value:'—',note:short}};
    let ua=a.toFixed(3),ub=b.toFixed(3),note=short;
    // Preserve normal scale precision except when equal rounded displays
    // would conceal a genuine mass transfer already present in the ledger.
    if(q.open.escaped>0&&ua===ub){
      for(let digits=4;digits<=6;digits++){
        const left=a.toFixed(digits),right=b.toFixed(digits);
        if(left!==right){ua=left;ub=right;break;}
      }
      // Below the DOM ledger's decimal precision, convey the known direction
      // without forcing another digit or claiming less than a rounded number.
      if(ua===ub)note=less;
    }
    return {retained:{value:ua,note:short},open:{value:ub,note}};
  }
    function fullScale(q){
      const n=Math.max(q?.params?.bicarbonate||0,q?.params?.acid||0);
      if(!n)return 1;
      const pot=10**Math.floor(Math.log10(n));
      for(const f of [1,2,5,10])if(n<=pot*f)return Math.min(150,pot*f);
      return Math.min(150,pot*10);
    }
  // One geometry factory for the independent page and the externally hosted
  // mathematical model. A hosted apparatus owns no WebGLRenderer, no camera,
  // no lighting, no source tab, and no simulation clock.
  function create(canvas){
    return construct(canvas,null);
  }
  function createApparatus(host){
    if(!host?.T||!host?.document?.createElement||!host?.renderer?.domElement||
       !host?.core?.scaleChange||!host?.parent?.isObject3D)return null;
    return construct(host.renderer.domElement,host);
  }
  function construct(canvas,host){
    const T=host?.T??root.THREE,orbit=root.BuoyancyOrbit,doc=host?.document??root.document;
    if(!T||(!host&&!orbit)||!canvas||!doc?.createElement)return null;
    let renderer=host?.renderer;
    if(!host){
      try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});}catch(_){return null;}
      renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe8f5f7,0);
      renderer.localClippingEnabled=true;
      if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    }
    const original=host?null:canvas.style?.background;
    if(!host&&canvas.style)canvas.style.background='radial-gradient(ellipse at 42% 34%, #faffff 0%, #eef7f8 50%, #dbe9ef 100%)';
    const scene=host?new T.Group():new T.Scene(),camera=host?null:new T.OrthographicCamera(-1,1,1,-1,.01,70);
    if(host)scene.name='Mass model | original dual balance geometry';
    const own=new Set(),keep=o=>{own.add(o);return o;};
    const at=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const group=(p,name,...pos)=>{const o=at(p,new T.Group(),...pos);o.name=name;return o;};
    const mesh=(p,q,m,...pos)=>at(p,new T.Mesh(keep(q),m),...pos);
    const flat=(col,opt={})=>keep(new T.MeshBasicMaterial({color:col,...opt}));
    const mat=(col,spec='#6e8594',slick=49,opt={})=>keep(new T.MeshPhongMaterial({color:col,specular:spec,shininess:slick,...opt}));
    function canvasTile(w,h,draw){
      const p=doc.createElement('canvas');p.width=w;p.height=h;
      if(draw)draw(p.getContext('2d'),w,h);return p;
    }
    function paint(w,h,draw){
      const map=keep(new T.CanvasTexture(canvasTile(w,h,draw)));
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return map;
    }
    function text(c,value,x,y,size,color,w=Infinity,weight='700',font='Arial, Microsoft YaHei, sans-serif'){
      c.font=weight+' '+size+'px '+font;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
      if(Number.isFinite(w))c.fillText(value,x,y,w);else c.fillText(value,x,y);
    }
    function grad(c,w,h,colors,horizontal=false){
      const g=c.createLinearGradient(0,0,horizontal?w:0,horizontal?0:h);
      for(const [i,col] of colors)g.addColorStop(i,col);
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }
    const studio=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>canvasTile(128,128,(c,w,h)=>{
      grad(c,w,h,[[0,'#faffff'],[.29,'#cce3ea'],[.43,'#8aa8b6'],[.52,'#385963'],[.62,'#a0bfc6'],[1,'#edf6f8']]);
      c.fillStyle='#fffffd';
      if(i===2)c.fillRect(0,0,w,h);
      else{c.fillRect(7+i*4,6,24,85);c.fillRect(71,15,41,43);c.fillRect(20,95,74,7);}
    }))));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const alloy=(col,reflectivity=.45,extras={})=>mat(col,'#deeff7',96,
      {envMap:studio,combine:T.MixOperation,reflectivity,...extras});
    if(!host){
      scene.add(new T.HemisphereLight(0xf8ffff,0xc9dce0,1.62));
      at(scene,new T.DirectionalLight(0xfffbeb,1.86),-6,12,8);
      at(scene,new T.DirectionalLight(0xcbe9ff,.91),9,5,-8);
    }
    const steel=alloy('#b4c7d2'),aluminium=alloy('#88a4b2',.21),
      ice=mat('#cfdee3'),bone=mat('#e8f1f2'),white=mat('#f8fcf9'),ink=mat('#28434f'),
      rubber=mat('#233a46','#324e5a',17),acrylic=mat('#e5f8fa','#fcffff',120);
    const unit=keep(new T.PlaneGeometry(1,1)),cube=keep(new T.BoxGeometry()),
      cy=keep(new T.CylinderGeometry(1,1,1,80)),rings=new Map(),boxes=new Map();
    function box(g,w,h,d,m,x=0,y=0,z=0,r=0){
      let geo=cube;
      if(r){
        const key=[w,h,d,r].join('|');geo=boxes.get(key);
        if(!geo){
          const n=5,s=[w,h,d],v=new T.Vector3(),p=new T.Vector3();
          r=Math.min(w*.49,h*.49,d*.49,r);geo=new T.BoxGeometry(w,h,d,n,n,n);
          const {position:a,normal:b}=geo.attributes;
          for(let i=0;i<a.count;i++){
            v.fromBufferAttribute(a,i);
            for(let k=0;k<3;k++){
              const j=Math.round(n*(v.getComponent(k)/s[k]+.5));
              p.setComponent(k,(j<3?-1:1)*(s[k]*.5-r));
              v.setComponent(k,j<3?j-2:j-3);
            }
            v.normalize();b.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(p);a.setXYZ(i,v.x,v.y,v.z);
          }
          boxes.set(key,geo);
        }
      }
      const o=mesh(g,geo,m,x,y,z);
      if(!r)o.scale.set(w,h,d);
      return o;
    }
    // A tilted display's enclosure has a diagonal rear bearing face. Make
    // the existing aluminium support follow that actual triangulated face;
    // preserve its original foot, footprint and the uncovered inner toe.
    function displayShoe(g,panel,housing,x,side,material){
      panel.updateMatrix();housing.updateMatrix();
      const matrix=new T.Matrix4().multiplyMatrices(panel.matrix,housing.matrix),
        p=housing.geometry.attributes.position,I=housing.geometry.index,points=[];
      for(let i=0;i<I.count;i+=3){
        const tri=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,I.getX(i+k)).applyMatrix4(matrix));
        for(let j=0;j<3;j++){
          const a=tri[j],b=tri[(j+1)%3];
          if(Math.abs(a.x-x)<1e-9)points.push([side*a.z,a.y]);
          if((a.x-x)*(b.x-x)<0){
            const t=(x-a.x)/(b.x-a.x);
            points.push([side*(a.z+(b.z-a.z)*t),a.y+(b.y-a.y)*t]);
          }
        }
      }
      const unique=new Map();
      for(const p of points)unique.set(p.map(a=>Math.round(a*1e8)).join(','),p);
      const sorted=[...unique.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),lower=[];
      const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      for(const p of sorted){
        while(lower.length>1&&cross(lower.at(-2),lower.at(-1),p)<=1e-9)lower.pop();
        lower.push(p);
      }
      const z=4.685,half=.38,bottom=.29,toeTop=.90,front=z+half,rear=z-half,
        start=Math.max(rear,lower[0]?.[0]??Infinity),end=Math.min(front,lower.at(-1)?.[0]??-Infinity);
      const height=d=>{
        for(let i=1;i<lower.length;i++)if(d<=lower[i][0]){
          const [a,y]=lower[i-1],[b,h]=lower[i];return y+(h-y)*(d-a)/(b-a);
        }
        return lower.at(-1)?.[1];
      };
      if(!Number.isFinite(start)||!Number.isFinite(end)||!(start<end)||end!==front)
        throw new Error('The original display bearing profile is unavailable');
      // The integral toe remains the original .90 high until the beginning
      // of the housing. The very small contact allowance is hidden in the
      // rear casing, never the display's face or its painted window.
      const roof=[[start,height(start)+.001],
        ...lower.filter(p=>start<p[0]&&p[0]<end).map(([z,y])=>[z,y+.001]),
        [end,height(end)+.001]];
      const contour=[[rear,bottom],[front,bottom],...roof.reverse(),
        ...(start>rear?[[start,toeTop],[rear,toeTop]]:[])],shape=new T.Shape();
      contour.forEach(([u,v],i)=>i?shape.lineTo(-side*(u-z),v-.595):shape.moveTo(-side*(u-z),v-.595));
      shape.closePath();
      const geo=new T.ExtrudeGeometry(shape,{depth:.33,steps:1,curveSegments:1,bevelEnabled:false});
      geo.translate(0,0,-.165);geo.rotateY(HALF);
      const o=mesh(g,geo,material,x,.595,side*z);o.name='display-bearing-shoe';
      return o;
    }
    function disc(g,r,h,m,x,y,z){
      const o=mesh(g,cy,m,x,y,z);o.scale.set(r,h,r);return o;
    }
    function ring(g,r,w,m,x,y,z){
      const k=r+':'+w;if(!rings.has(k))rings.set(k,new T.TorusGeometry(r,w,9,72));
      const o=mesh(g,rings.get(k),m,x,y,z);o.rotation.x=-HALF;return o;
    }
    function face(g,w,h,m,x,y,z,tilt=0){
      const o=mesh(g,unit,m,x,y,z);o.scale.set(w,h,1);o.rotation.x=tilt;return o;
    }
    function fastener(g,x,y,z,r=.116,under=false){
      const sign=under?-1:1;
      disc(g,r*1.12,.033,ink,x,y,z);disc(g,r,.036,steel,x,y+sign*.021,z);
      box(g,r*1.48,.008,r*.27,rubber,x,y+sign*.042,z).rotation.y=x*z>0?.7:-.56;
    }
    const shadeMap=paint(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
      for(const [a,b] of [[0,.80],[.53,.57],[.75,.17],[1,0]])g.addColorStop(a,'rgba(38,75,91,'+b+')');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    const contact=flat('#fff',{map:shadeMap,transparent:true,depthWrite:false,opacity:.55});
    const bench=group(scene,'mass-bench');
    box(bench,WIDTH-.20,.38,DEPTH-.18,aluminium,0,-.28,0,.17);
    box(bench,WIDTH,.25,DEPTH,white,0,-.102,0,.12);
    const pattern=paint(1600,800,(c,w,h)=>{
      grad(c,w,h,[[0,'#f6fbfb'],[.65,'#e6f0f1'],[1,'#dbe9eb']]);
      c.strokeStyle='#c4d8de';c.lineWidth=2;c.strokeRect(9,9,w-18,h-18);
      for(let j=0;j<20;j++)for(let i=0;i<39;i++){
        c.fillStyle=(i%5===0&&j%5===0)?'#6c9eab53':'#8eb1b834';
        c.fillRect(40+i*40,31+j*38,1.8,1.8);
      }
      c.strokeStyle='#c2d4da';c.lineWidth=1.5;
      c.beginPath();c.moveTo(w*.5,h*.13);c.lineTo(w*.5,h*.87);c.stroke();
    });
    face(bench,WIDTH-.35,DEPTH-.35,flat('#fff',{map:pattern}),0,.024,0,-HALF);
    box(bench,WIDTH-.95,.08,DEPTH-.91,ice,0,-.496,0,.036);
    for(const x of [-11.58,11.58])for(const z of [-5.18,5.18]){
      disc(bench,.32,.18,rubber,x,-.545,z);disc(bench,.23,.06,steel,x,-.596,z);
      fastener(bench,x,.036,z,.112);
    }
    for(const z of [-2.67,2.67]){
      box(bench,22.32,.070,.229,aluminium,0,-.533,z,.028);
      for(const x of [-10.56,-5.10,0,5.10,10.56])fastener(bench,x,-.571,z,.074,true);
    }
    const foil=paint(448,105,(c,w,h)=>{
      c.fillStyle='#d7e3e1';c.fillRect(0,0,w,h);c.strokeStyle='#78939e';c.lineWidth=3;c.strokeRect(5,5,w-10,h-10);
      text(c,'M–12  •  MASS BALANCE',w*.5,h*.52,36,'#315566',w*.93);
    });
    face(bench,2.78,.66,flat('#fff',{map:foil}),0,-.54,0,HALF);
    const roundPan=paint(384,384,(c,w,h)=>{
      const g=c.createRadialGradient(w*.49,h*.52,4,w*.50,h*.51,w*.49);
      for(const [i,col] of [[0,'#d9e4e7'],[.58,'#c4d4d9'],[.71,'#f4faf9'],[.86,'#a0b6bf'],[.97,'#e8f3f6'],[1,'#bccdd2']])g.addColorStop(i,col);
      c.fillStyle=g;c.fillRect(0,0,w,h);
      for(let i=31;i<192;i+=2.5){
        c.strokeStyle=i%4<2?'#546e7d21':'#effcfc37';c.lineWidth=.7;c.beginPath();c.arc(w/2,h/2,i,0,TAU);c.stroke();
      }
    });
    const panFinish=alloy('#dae7e6',.20,{map:roundPan});
    const glassBack=mat('#bbdfeb','#f9ffff',108,{transparent:true,opacity:.23,depthWrite:false,side:T.BackSide,envMap:studio,reflectivity:.29,combine:T.MixOperation});
    const glassFront=mat('#d5f1f4','#fcffff',106,{transparent:true,opacity:.19,depthWrite:false,side:T.FrontSide,envMap:studio,reflectivity:.23,combine:T.MixOperation});
    const thickGlass=mat('#83adb8','#eeffff',130,{transparent:true,opacity:.85,depthWrite:false,envMap:studio,reflectivity:.26,combine:T.MixOperation});
    const liquid=mat('#a6d9de','#f8ffff',104,{transparent:true,opacity:.64,depthWrite:false});
    const meniscus=mat('#c7eef0','#fbffff',151,{transparent:true,opacity:.83,depthWrite:false});
    const salt=mat('#eee9bf','#fff2d1',22);
    // Use the same bubble mesh on either side of the true meniscus.
    // A submerged facet must blend through liquid; an exposed cap must not.
    const underwater=new T.Plane(new T.Vector3(0,-1,0)),inAir=new T.Plane(new T.Vector3(0,1,0));
    const foam=mat('#e7f8ee','#fffdf4',42,{transparent:true,opacity:.32,depthWrite:false,clippingPlanes:[underwater]}),
      exposedFoam=keep(foam.clone());
    exposedFoam.clippingPlanes=[inAir];
    const wall=keep(new T.LatheGeometry([
      [0,GLASS_FOOT_Y],[1.93,GLASS_FOOT_Y],[2.15,.12],[2.22,.24],[2.31,.59],[2.47,2.56],[2.53,2.68],[2.52,2.76],
      [2.45,2.79],[2.39,2.75],[2.39,2.66],[2.33,2.56],[2.17,.55],[2.08,.36],[1.94,.30],[0,.30]
    ].map(([x,y])=>new T.Vector2(x,y)),96));
    const SEGMENTS=96,BOWL_CLEARANCE=.025;
    function fluidProfile(top){
      const bottom=FLOOR+.006;
      const r=innerRadius(top)-BOWL_CLEARANCE;
      // One liquid envelope in the independent bench. Preserve the whole
      // original lower wall and extend its last strip to the old visible
      // surface; the separately sorted top meets this same 96-facet rim.
      // The hosted original is intentionally unchanged.
      return [[0,bottom],[innerRadius(bottom)-BOWL_CLEARANCE,bottom],
        [innerRadius(.36)-BOWL_CLEARANCE,.36],[innerRadius(.55)-BOWL_CLEARANCE,.55],
        [r,top],host?[0,top]:[r,top+SURFACE_SKIN*.5]];
    }
    function fluidGeo(top){
      return new T.LatheGeometry(fluidProfile(top).map(([r,y])=>new T.Vector2(r,y)),SEGMENTS);
    }
    function shapeFluid(object,top){
      const profile=fluidProfile(top),v=object.geometry.attributes.position;
      for(let i=0;i<=SEGMENTS;i++){
        const a=i/SEGMENTS*TAU,sa=Math.sin(a),ca=Math.cos(a);
        for(let k=0;k<profile.length;k++){
          const [r,y]=profile[k];v.setXYZ(i*profile.length+k,r*sa,y,r*ca);
        }
      }
      v.needsUpdate=true;object.geometry.computeVertexNormals();
      object.geometry.computeBoundingBox();object.geometry.computeBoundingSphere();
      object.userData={realInterior:true,bottom:FLOOR+.006,surface:top,notAVolumeReading:true};
    }
    // The original lathe already owns the thick rolled rim and heel. Keep
    // the real back/front glass passes, but put the stronger polish on the
    // front-facing surface rather than adding closed toroidal volumes in it.
    glassFront.customProgramCacheKey=()=> 'mass-basin-surface-polish-v1';
    glassFront.onBeforeCompile=shader=>{
      shader.uniforms.massRimY={value:2.743};
      shader.uniforms.massHeelY={value:.138};
      shader.uniforms.massPolishAlpha={value:thickGlass.opacity};
      shader.uniforms.massPolishTint={value:thickGlass.color};
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>','#include <common>\nvarying float vMassGlassY;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvMassGlassY = position.y;');
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\nvarying float vMassGlassY;\nuniform float massRimY;\nuniform float massHeelY;\nuniform float massPolishAlpha;\nuniform vec3 massPolishTint;')
        .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n'
          +'float rimPolish = 1.0-smoothstep(0.028,0.072,abs(vMassGlassY-massRimY));\n'
          +'float heelPolish = 1.0-smoothstep(0.012,0.042,abs(vMassGlassY-massHeelY));\n'
          +'float glassPolish = max(rimPolish,heelPolish);\n'
          +'diffuseColor.a = mix(diffuseColor.a,massPolishAlpha,glassPolish);\n'
          +'diffuseColor.rgb = mix(diffuseColor.rgb,massPolishTint,glassPolish);');
    };
    const particleSphere=keep(new T.SphereGeometry(1,10,8));
    const powderSphere=keep(new T.DodecahedronGeometry(1,0));
    powderSphere.computeBoundingBox();
    const grainBottom=powderSphere.boundingBox.min.y;
    const sample=new T.Object3D();
    let randSeed=30124;
    const rand=()=>((randSeed=(Math.imul(randSeed,1664525)+1013904223)>>>0)/4294967296);
    const fizzSeeds=Array.from({length:29},()=>[rand(),rand(),rand(),rand()]);
    const gasSeeds=Array.from({length:20},()=>[rand(),rand(),rand(),rand()]);
    const powderSeeds=Array.from({length:23},()=>[rand(),rand(),rand()]);
    // Fixed, slightly irregular centres on the actual flat cup floor. The same set of
    // representative clumps is used for both pans; the total 3-D solid volume, not
    // the count of clumps, compares the *absolute* bicarbonate remaining in mmol.
    const powderBed=powderSeeds.map(([u,v,n],i)=>{
      const a=i*PI*(3-Math.sqrt(5))+(u-.5)*.12;
      const r=1.70*Math.sqrt((i+.4)/powderSeeds.length)+(v-.5)*.032;
      return {x:r*Math.cos(a),z:r*Math.sin(a),yaw:TAU*u,n};
    });
    for(const grain of powderBed){
      const nearest=Math.min(...powderBed.filter(o=>o!==grain).map(o=>Math.hypot(o.x-grain.x,o.z-grain.z)));
      const rim=innerRadius(FLOOR)-Math.hypot(grain.x,grain.z);
      grain.radius=Math.min(.285,.44*nearest,.83*rim)*(.90+.10*grain.n);
      grain.height=grain.radius*(.64+.20*grain.n);
    }
    // The displayed bubbles are separate illustrative blisters, not a
    // fluid-dynamics prediction or a second measure of gas. Their original
    // y, size and timing stay unchanged. Reserve disjoint lateral lanes on
    // the *fullest* powder bed, so two solid bubble envelopes cannot pass
    // through one another (or a grain) at a different observation fraction.
    const bubbleWander=.018,bubbleLaneGap=.012;
    const sites=[];
    for(let i=0;i<521;i++){
      const theta=i*PI*(3-Math.sqrt(5)),r=1.73*Math.sqrt((i+.5)/521),
        x=r*Math.cos(theta),z=r*Math.sin(theta);
      sites.push({x,z,clear:Math.min(...powderBed.map(o=>Math.hypot(x-o.x,z-o.z)-o.radius))});
    }
    const bubbleLanes=[];
    // Assign the largest authored envelopes first. Return to the seed's
    // original index; neither count nor progress-dependent size changes.
    for(const {i,c,d,rmax} of fizzSeeds.map(([,,c,d],i)=>({i,c,d,rmax:.054+.105*c})).sort((a,b)=>b.rmax-a.rmax)){
      const a=TAU*c,rad=1.73*Math.sqrt(d),x=rad*Math.cos(a),z=rad*Math.sin(a);
      let best=null,score=Infinity;
      for(const p of sites){
        if(p.clear<rmax+bubbleWander+.018||Math.hypot(p.x,p.z)+rmax+bubbleWander>innerRadius(FLOOR)-.025)continue;
        if(bubbleLanes.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<rmax+q.rmax+2*bubbleWander+bubbleLaneGap))continue;
        const dist=(p.x-x)**2+(p.z-z)**2;
        if(dist<score){best=p;score=dist;}
      }
      if(!best)throw new Error('No disjoint illustrative bubble lane');
      bubbleLanes[i]={x:best.x,z:best.z,rmax};
    }
    function instances(parent,name,geometry,material,count,y=0,z=0){
      const o=at(parent,new T.InstancedMesh(geometry,material,count),0,y,z);
      o.name=name;o.frustumCulled=false;o.instanceMatrix.setUsage(T.DynamicDrawUsage);return o;
    }
    function particle(mesh,n,x,y,z,r,h=r,rx=0){
      sample.position.set(x,y,z);sample.scale.set(r,h,r);sample.rotation.set(0,rx,0);sample.updateMatrix();
      mesh.setMatrixAt(n,sample.matrix);
    }
    function boundary(parent,key,color){
      const g=group(parent,'boundary-'+key,0,0,CUP_Z);
      const lineMat=keep(new T.LineBasicMaterial({color,transparent:true,opacity:.93,depthWrite:false}));
      const pts=[];
      const verts=[];
      for(const y of [PAN_Y+.02,BOUND_Y])for(const [x,z] of [[-BOUND_X,-BOUND_Z],[BOUND_X,-BOUND_Z],[BOUND_X,BOUND_Z],[-BOUND_X,BOUND_Z]])verts.push(new T.Vector3(x,y,z));
      function dash(a,b){
        const count=Math.ceil(a.distanceTo(b)/.49);
        for(let i=0;i<count;i++){
          const x=a.clone().lerp(b,i/count),y=a.clone().lerp(b,(i+.60)/count);
          pts.push(x.x,x.y,x.z,y.x,y.y,y.z);
        }
      }
      for(let i=0;i<4;i++) {dash(verts[i],verts[(i+1)%4]);dash(verts[i+4],verts[4+(i+1)%4]);dash(verts[i],verts[i+4]);}
      const geo=keep(new T.BufferGeometry());geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
      const rail=at(g,new T.LineSegments(geo,lineMat));rail.renderOrder=14;
      g.userData={roof:BOUND_Y,lower:PAN_Y+.02,virtual:true};
      // Small axial registration beads, not walls or seals.
      const butt=flat(color,{transparent:true,opacity:.67,depthWrite:false});
      for(const n of verts)mesh(g,particleSphere,butt,n.x,n.y,n.z).scale.setScalar(.067);
      return g;
    }
    // One genuine rounded pocket, not a solid box hidden behind a moving key.
    // Both the inner wall and the closed flat seat are part of this housing.
    // Keep the original outer footprint/rim height; the rubber bottom sits
    // on the pocket floor and the original cap can travel inside the opening.
    function zeroKeyPocket(){
      function ringAt(w,d,r,y){
        const pts=[],corners=[[w*.5-r,d*.5-r],[-w*.5+r,d*.5-r],[-w*.5+r,-d*.5+r],[w*.5-r,-d*.5+r]];
        for(let i=0;i<4;i++)for(let j=0;j<=8;j++){
          const t=(i+j/8)*HALF,c=corners[i];
          pts.push([c[0]+r*Math.cos(t),y,c[1]+r*Math.sin(t)]);
        }
        return pts;
      }
      const low=ringAt(2.09,1.20,.057,-.074),lower=ringAt(2.11,1.22,.067,-.064),
        upper=ringAt(2.11,1.22,.067,.064),high=ringAt(2.09,1.20,.057,.074),
        lip=ringAt(1.98,1.10,.049,.074),throat=ringAt(1.97,1.09,.044,.068),seat=ringAt(1.97,1.09,.044,.022);
      const vertices=[],indices=[],n=low.length;
      function add(points){const start=vertices.length/3;for(const v of points)vertices.push(...v);return start;}
      function tri(a,b,c,reverse){indices.push(a,...(reverse?[c,b]:[b,c]));}
      function band(a,b,reverse=false){
        const x=add(a),y=add(b);
        for(let i=0;i<n;i++){const j=(i+1)%n;tri(x+i,y+i,y+j,reverse);tri(x+i,y+j,x+j,reverse);}
      }
      function disk(a,y,reverse=false){
        const start=add(a),center=add([[0,y,0]]);
        for(let i=0;i<n;i++)tri(center,start+i,start+(i+1)%n,reverse);
      }
      band(low,lower);band(lower,upper);band(upper,high);band(high,lip);
      band(throat,lip,true);band(seat,throat,true);disk(low,-.074);disk(seat,.022,true);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();
      return geo;
    }
    function scale(key,sign){
      const g=group(scene,'scale-'+key,sign*X,0,0);
      const skin=alloy(C[key],.24),ringColor=alloy(C[key],.29);
      const base=box(g,10.74,.45,10.03,skin,0,.335,0,.19);base.name='base-'+key;
      box(g,10.81,.082,10.08,ink,0,.551,0,.036);
      box(g,10.68,.211,9.93,white,0,.670,0,.091);
      for(const x of [-4.57,4.57])for(const z of [-4.17,4.17]){
        const foot=disc(g,.272,.180,rubber,x,.101,z),insert=disc(g,.219,.035,steel,x,.064,z);
        if(host){foot.name='original balance support '+key;insert.name='original foot insert '+key;}
      }
      for(const z of [-3.47,3.47])for(const x of [-5.35,5.35]){
        box(g,.054,.116,.618,rubber,x,.318,z,.013);
        for(let n=-2;n<=2;n++)box(g,.019,.068,.064,aluminium,x*1.006,.324,z+n*.095,.006);
      }
      face(g,11.22,10.31,contact,.066,.028,.031,-HALF).renderOrder=-1;
      disc(g,3.71,.152,ink,0,.821,CUP_Z);
      disc(g,3.58,.194,aluminium,0,.931,CUP_Z);
      disc(g,3.83,.124,steel,0,1.064,CUP_Z);
      disc(g,3.80,.103,panFinish,0,1.154,CUP_Z);
      disc(g,3.58,PAN_DECK_DEPTH,panFinish,0,PAN_DECK_Y,CUP_Z).name='pan-contact-'+key;
      ring(g,3.71,.039,ringColor,0,1.214,CUP_Z);
      ring(g,3.52,.028,ice,0,1.287,CUP_Z);
      for(const x of [-4.20,4.20])for(const z of [-3.99,3.99])fastener(g,x,.765,z,.123);
      // Linked zero/reference key on the original balance deck. A/B samples have
      // the same observation instant; this is a simulated weighing display.
      // At the first lower orbit step (24°) the LCD used to cover the
      // lower legend. Seat the entire pocket above the deck, including
      // its .048 stroke. The fixed pedestal is not part of the pickable key.
      const keyX=key==='open'?-3:3,deckTop=.670+.211*.5,pedestalH=.30;
      if(!host)box(g,2.02,pedestalH,1.13,aluminium,keyX,deckTop+pedestalH*.5,3.47,.038).name='zero-key-pedestal-'+key;
      const linked=group(g,'linked-zero-'+key,keyX,host ? .827 : deckTop+pedestalH+.074,3.47);
      const surround=mesh(linked,zeroKeyPocket(),ink);surround.name='zero-key-bezel-'+key;
      const boot=box(linked,1.93,.072,1.046,rubber,0,.058,0,.035);boot.name='zero-key-bellows-'+key;
      const thumb=box(linked,1.83,.148,1.00,white,0,.168,0,.060);thumb.name='zero-key-cap-'+key;
      const legend=paint(320,166,(c,w,h)=>{
        c.fillStyle='#f5efe1';c.fillRect(0,0,w,h);c.fillStyle='#184750';c.fillRect(18,18,8,h-36);
        text(c,'Δ0',w*.52,h*.41,76,'#123d47',w*.77);
        text(c,'两秤同置零',w*.52,h*.78,31,'#234e51',w*.84,'700','"Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif');
      });legend.name='balance-reference-key-ink-'+key;
      const faceInk=face(linked,1.68,.887,flat('#ffffff',{map:legend}),0,.246,0,-HALF);faceInk.name='zero-key-legend-'+key;
      linked.userData.linkedZeroKey=key;
      function pressZero(down){
        boot.scale.y=down ? 1/3 : 1;boot.position.y=down ? .034 : .058;
        thumb.position.y=down ? .120 : .168;faceInk.position.y=down ? .198 : .246;
      }
      const LCD=paint(902,241);LCD.name='mass-'+key;
      LCD.generateMipmaps=false;LCD.minFilter=T.LinearFilter;
      const read=flat('#fff',{map:LCD}),displayPlanes=[];
      for(const side of [-1,1]){
        // Moulded meter fascia projects forward of the pan housing. Its
        // entire text plane is physically clear, not a depth-test override.
        const faceGroup=group(g,'display-'+key+'-'+side,0,.915,side*5.018);
        faceGroup.rotation.y=side===1?0:PI;
        faceGroup.rotation.x=side===1?-.615:.615;
        const housing=box(faceGroup,8.42,1.49,.385,skin,0,0,0,.124);
        for(const x of [-3.02,3.02])displayShoe(g,faceGroup,housing,x,side,aluminium);
        box(faceGroup,8.16,1.37,.167,ink,0,0,.200,.072);
        displayPlanes.push(face(faceGroup,7.94,1.24,read,0,0,.287));
        for(const x of [-4.12,4.12])box(faceGroup,.090,.372,.049,steel,x,0,.226,.022);
      }
      const prop=group(g,'open-basin-'+key,0,PAN_Y,CUP_Z);
      face(prop,5.39,5.39,contact,.03,.011,.046,-HALF).renderOrder=-1;
      // A continuous depiction of the pan carrying the cup: the pad is
      // tangent to the real pan deck and glass foot, with neither overlap.
      const contactBottom=PAN_DECK_Y+PAN_DECK_DEPTH*.5-PAN_Y;
      disc(prop,2.12,GLASS_FOOT_Y-contactBottom,acrylic,0,(contactBottom+GLASS_FOOT_Y)*.5,0).name='load-pad-'+key;
      mesh(prop,wall,glassBack,0,0,0).renderOrder=2;
      mesh(prop,wall,glassFront,0,0,0).renderOrder=9;
      const fill=mesh(prop,fluidGeo(.9),liquid,0,0,0);fill.renderOrder=5;fill.name='liquid-'+key;
      const skinTop=host?disc(prop,2.155,SURFACE_SKIN,meniscus,0,1.08,0):
        mesh(prop,keep(new T.CircleGeometry(1,SEGMENTS)),meniscus,0,1.08,0);
      if(!host){skinTop.rotation.x=-HALF;skinTop.name='single-liquid-meniscus-'+key;}
      skinTop.renderOrder=7;
      // A raised torus through the liquid cap suggested a solid ring and
      // made a second liquid surface. In the independent view the actual
      // single top retains its reflective ink while the real bubbles move.
      const ripple=host?ring(prop,2.14,.026,meniscus,0,1.104,0):null;
      if(ripple)ripple.renderOrder=8;
      const grit=instances(prop,'powder-'+key,powderSphere,salt,powderSeeds.length,FLOOR+.0000002);
      // Transforms are filled from the same remaining solid inventory as both balances.
      const bubbles=instances(g,'bubbles-'+key,particleSphere,foam,fizzSeeds.length,PAN_Y,CUP_Z),
        caps=instances(g,'bubble-caps-'+key,particleSphere,exposedFoam,fizzSeeds.length,PAN_Y,CUP_Z);
      caps.instanceMatrix=bubbles.instanceMatrix;
      caps.visible=false;
      const tracersMat=mat('#abf1ec','#fcffff',121,{transparent:true,depthWrite:false,opacity:.45,envMap:studio,reflectivity:.13,combine:T.MixOperation});
      const outerMat=mat('#64baf0','#f8feff',99,{transparent:true,depthWrite:false,opacity:.68,envMap:studio,reflectivity:.16,combine:T.MixOperation});
      const inside=instances(g,'gas-'+key,particleSphere,tracersMat,gasSeeds.length,0,CUP_Z),outside=instances(g,'escape-'+key,particleSphere,outerMat,gasSeeds.length,0,CUP_Z);
      inside.renderOrder=12;outside.renderOrder=13;
      const trace=group(g,'boundary-crossing-'+key,0,0,CUP_Z);
      const ribbon=flat('#247c98',{transparent:true,opacity:.81,depthWrite:false});
      // A light visual direction marker crosses the virtual plane and does
      // not encode a second mass, particle count or a continuously timed rate.
      const rise=EXIT-RELEASE;
      const p=new T.Vector3(.14,RELEASE,.30),q=new T.Vector3(.62,EXIT,1.13);
      const path=new T.CubicBezierCurve3(p,new T.Vector3(p.x,RELEASE+rise/3,p.z),
        new T.Vector3(.39,RELEASE+2*rise/3,.79),q);
      trace.userData={startsAtCupMouth:true,mouthY:PAN_Y+MOUTH,
        virtualBoundaryY:BOUND_Y,illustrative:true,notASecondMass:true};
      const arrow=mesh(trace,new T.TubeGeometry(path,32,.028,8,false),ribbon,0,0,0);arrow.renderOrder=15;
      const point=mesh(trace,new T.ConeGeometry(.132,.33,16),ribbon,q.x,q.y,q.z);
      point.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),path.getTangent(1));point.renderOrder=15;
      const spark=mesh(trace,particleSphere,mat('#aef7e4','#ffffff',115,{transparent:true,opacity:.72,depthWrite:false}),0,0,0);
      spark.scale.setScalar(.100);spark.renderOrder=16;
      boundary(g,key,C[key]);
      let last='',viewBounds=null;
      function observingBounds(){
        // Only the explicit standalone A/B near-view uses this static
        // geometry. The hall donor, other cameras and ordinary zoom do not.
        if(!viewBounds){
          g.updateWorldMatrix(true,true);
          const cup=new T.Box3().setFromObject(prop);
          const displays=displayPlanes.map(panel=>({
            normal:new T.Vector3(0,0,1).transformDirection(panel.matrixWorld),
            corners:[[-.5,-.5],[-.5,.5],[.5,-.5],[.5,.5]].map(([u,v])=>panel.localToWorld(new T.Vector3(u,v,0)))
          }));
          viewBounds={cup,displays};
        }
        return viewBounds;
      }
      return {g,pressZero,fill,skinTop,ripple,grit,bubbles,caps,inside,outside,trace,path,spark,observingBounds,readout(value,screen){
        // The string texture can stay cached when the next actual model
        // reading differs below the display precision. The model value cannot.
        g.userData.reading=Number.isFinite(value)?value:null;g.userData.referenceDeltaG=Number.isFinite(screen.delta)?screen.delta:null;
        const output=screen.value,paintKey=output+'|'+screen.note;
        if(paintKey===last)return;last=paintKey;
        const c=LCD.image.getContext('2d'),w=LCD.image.width,h=LCD.image.height;
        grad(c,w,h,[[0,'#103642'],[.48,'#184b57'],[1,'#102d38']]);
        c.fillStyle='#7db6b27b';c.fillRect(16,16,w-32,2);
        // Separate the two small descriptions above the reading, and
        // reserve a dedicated gutter for the unit at every precision.
        // Use more of the existing LCD ink area, not a larger fascia or
        // a new viewing angle. Leave dedicated caption, note and unit gutters.
        text(c,captions[key],w*.263,h*.195,63,'#ceefe7',w*.470,'700','"Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif');
        text(c,screen.note,w*.795,h*.195,55,screen.note==='模型读数'?'#99c1c5':'#f1dcaa',w*.340,'700','"Noto Sans CJK SC", "Microsoft YaHei", "PingFang SC", sans-serif');
        text(c,output,w*.434,h*.645,180,'#f1fff2',w*.780,'700','monospace');
        text(c,'g',w*.915,h*.680,82,'#dfceb0',w*.098);
        LCD.needsUpdate=true;
      }};
    }
    const ready={retained:scale('retained',-1),open:scale('open',1)};
    ready.open.grit.instanceMatrix=ready.retained.grit.instanceMatrix;
    let lastPowderAmount=null,bedScale=0;
    function shapePowder(q){
      const amount=Math.max(0,finite(q?.remaining?.bicarbonate));
      const grit=ready.retained.grit;
      grit.visible=ready.open.grit.visible=amount>0;
      if(amount===lastPowderAmount)return;
      lastPowderAmount=amount;bedScale=Math.cbrt(amount/150);
      if(!amount)return;
      // A fixed teaching-scale reference; no per-batch normalization or visible
      // minimum. Uniform cube-root shrinkage makes total solid mesh volume linear
      // in mmol. Grains stay put on the glass as they recede instead of sliding
      // together into a large artificial patch just before the solid disappears.
      const k=bedScale;
      for(let i=0;i<powderBed.length;i++){
        const {x,z,yaw,radius,height}=powderBed[i],h=height*k;
        particle(grit,i,x,-grainBottom*h,z,radius*k,h,yaw);
      }
      grit.instanceMatrix.needsUpdate=true;
    }
    function appearance(node,key,q,screen){
      const valid=q?.ok===true,p=clamp(finite(q?.progress)),g=valid?finite(q.gasProduced):0,escaped=valid?finite(q.open?.escaped):0;
      const gas=g>0;
      const liquidHere=valid&&(q.params.acid>0||q.products?.water>0);
      const sampleHeight=.39+clamp((finite(q?.params?.acid)+finite(q?.products?.water))/280)*.76;
      const fluidTop=.270+sampleHeight,rad=innerRadius(fluidTop)-BOWL_CLEARANCE,
        visibleSurface=fluidTop+SURFACE_SKIN*.5;
      underwater.constant=PAN_Y+visibleSurface;inAir.constant=-underwater.constant;
      node.fill.visible=node.skinTop.visible=liquidHere;
      if(node.ripple)node.ripple.visible=liquidHere;
      if(liquidHere){
        if(node.fill.userData.surface!==fluidTop)shapeFluid(node.fill,fluidTop);
        if(host){
          node.skinTop.position.y=fluidTop;
          node.skinTop.scale.x=node.skinTop.scale.z=rad;
          node.ripple.position.y=fluidTop+.011;
          node.ripple.scale.x=node.ripple.scale.y=(rad-.026)/2.14*(1+(gas?.003*Math.sin(p*TAU*4):0));
        }else{
          node.skinTop.position.y=visibleSurface;
          node.skinTop.scale.x=node.skinTop.scale.y=rad;
        }
      }
      // The exact-decimal model may retain a positive trace even when gas
      // and escaped have the same Float64 value. Never magnify that trace
      // into the fixed-size schematic cloud (this is not a volume scale).
      const held=valid?(key==='open'?finite(q.openGasRetained,Math.max(0,g-escaped)):g):0;
      const traceOmitted=key==='open'&&held>0&&held<=g*Number.EPSILON,reacting=gas&&q.status==='partial';
      node.bubbles.visible=reacting;node.caps.visible=false;
      node.inside.visible=held>0&&!traceOmitted;
      node.outside.visible=key==='open'&&escaped>0;
      node.trace.visible=node.outside.visible;
      node.spark.visible=reacting&&node.trace.visible;
      if(node.spark.visible)node.spark.position.copy(node.path.getPoint(frac(p*3.85)));
      node.inside.userData={retainedMass:held,visibleMass:node.inside.visible?held:0,traceOmitted,illustrative:true,upper:BOUND_Y};
      node.outside.userData={visibleMass:key==='open'?escaped:0,illustrative:true,lower:BOUND_Y,upper:SKY};
      // The instance counts are fixed. Their density/downsampling is NOT a
      // scale reading. Geometry is keyed to reaction fraction, not a clock.
      if(gas){
        const strength=.43+.57*Math.sqrt(clamp(g/5.0));
        node.inside.material.opacity=.28+.26*strength;
        node.outside.material.opacity=.52+.20*strength;
        // The two illustrative clouds keep their original particle layout.
        // Use a qualitative visibility cue only for the accepted shares in
        // the independent open balance; do not encode mass in particle count.
        if(!host&&key==='open'){
          const shade=share=>.30+.70*Math.sqrt(clamp(share));
          if(node.inside.visible)node.inside.material.opacity*=shade(held/g);
          if(node.outside.visible)node.outside.material.opacity*=shade(escaped/g);
        }
        for(let i=0;i<fizzSeeds.length;i++){
          const [a,b,c]=fizzSeeds[i],tick=frac(p*(3.7+b*3.4)+a),angle=TAU*(c+.085*tick);
          const r=(.054+c*.105)*strength*(.61+.39*Math.sin(PI*tick)),v=r*1.18;
          const y=lerp(FLOOR+v+.034,fluidTop-v*.38,tick);
          const lane=bubbleLanes[i];
          // Subtle continuous curvature stays inside its reserved lane at
          // every snapshot, including pause, reverse and repeated render.
          const x=lane.x+bubbleWander*Math.cos(angle),z=lane.z+bubbleWander*Math.sin(angle);
          particle(node.bubbles,i,x,y,z,r,v);
          if(reacting&&y+v>visibleSurface)node.caps.visible=true;
        }
        for(let i=0;i<gasSeeds.length;i++){
          const [a,b,c,d]=gasSeeds[i],tick=frac(p*(2.15+.88*d)+b),angle=TAU*(a+.19*tick);
          const width=1.03+2.12*Math.sqrt(c);
          const radius=(.092+.115*d)*strength*(.68+.32*Math.sin(PI*tick));
          const v=radius*1.07,y=lerp(PAN_Y+fluidTop+v+.057,BOUND_Y-.30,tick);
          const edge=innerRadius(y-PAN_Y-v)-radius-.085;
          const t=clamp((y-RELEASE-v-.07)/1.17);
          const spread=lerp(Math.min(width,edge),width,t*t*(3-2*t));
          particle(node.inside,i,spread*Math.cos(angle),y,spread*.73*Math.sin(angle),radius,v);
          if(node.outside.visible){
            const run=frac(p*(1.83+.74*d)+a),lift=lerp(BOUND_Y+.28,escapeTop(p),run);
            const fly=node.path.getPoint(clamp((lift-RELEASE)/(EXIT-RELEASE)));
            const above=clamp((lift-BOUND_Y-.22)/(SKY-BOUND_Y-.22));
            const curve=(.13+1.88*above)*Math.sqrt(c),spiral=TAU*(b+.22*run);
            particle(node.outside,i,fly.x+curve*Math.cos(spiral),lift,fly.z+curve*.71*Math.sin(spiral),radius*.92,radius*1.12);
          }
        }
        node.bubbles.instanceMatrix.needsUpdate=node.inside.instanceMatrix.needsUpdate=true;
        if(node.outside.visible)node.outside.instanceMatrix.needsUpdate=true;
      }
      node.readout(valid?q[key].onScale:null,screen);
    }
    const escapeTop=p=>lerp(BOUND_Y+.92,SKY,Math.sqrt(clamp(p)));
    const offset=new T.Vector3(),pickRay=new T.Raycaster(),pickUv=new T.Vector2(),pickables=[];
    // Only actual solid instrument/bench surfaces and the transparent glass walls
    // can pick a pan. Gas, the dashed virtual border and contact shadows are not lids.
    scene.traverse(o=>{
      if(o.isMesh&&!o.isInstancedMesh&&(o.geometry===wall||o.material?.depthWrite!==false))pickables.push(o);
    });
    function hitBalance(x,y){
      if(dead||!scene.userData.ready||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const b=canvas.getBoundingClientRect?.();
      if(!b||width!==canvas.clientWidth||height!==canvas.clientHeight||!(b.width>1&&b.height>1)||
         x<b.left||y<b.top||x>b.left+b.width||y>b.top+b.height)return null;
      pickUv.set(2*(x-b.left)/b.width-1,1-2*(y-b.top)/b.height);
      pickRay.setFromCamera(pickUv,camera);
      return pickRay.intersectObjects(pickables,false).find(h=>{for(let o=h.object;o;o=o.parent)if(!o.visible)return false;return true;})?.object||null;
    }
    const setZeroKeyPressed=k=>{ready.retained.pressZero(k==='retained');ready.open.pressZero(k==='open');};
    function zeroKeyAt(x,y){
      if(ruleOn||renderer.getContext?.()?.isContextLost?.())return null;
      for(let o=hitBalance(x,y);o;o=o.parent)if(o.userData?.linkedZeroKey)return o.userData.linkedZeroKey;return null;
    }
    function balanceAt(x,y){
      for(let o=hitBalance(x,y);o;o=o.parent){
        if(o===ready.retained.g)return 'retained';
        if(o===ready.open.g)return 'open';
      }
      return null;
    }
    let width=1,height=1,dpr=0,dead=false,lastResult=null,lastRefKey='',submission=null,ruleSubmission=null;
    function surfaceSize(){
      const b=canvas.getBoundingClientRect?.(),w=b?.width??canvas.clientWidth??canvas.width,
        h=b?.height??canvas.clientHeight??canvas.height;
      return !canvas.hidden&&w>1&&h>1?[w,h]:null;
    }
    function surfaceReady(){
      const gl=renderer.getContext?.();
      return !dead&&!gl?.isContextLost?.()&&gl?.drawingBufferWidth!==0&&gl?.drawingBufferHeight!==0;
    }
    function hasPresented(q){
      const size=surfaceSize(),n=renderer.info?.render?.frame,s=submission;
      return !!(s&&s.q===q&&size&&s.w===size[0]&&s.h===size[1]&&surfaceReady()&&
        (!Number.isFinite(s.frame)||n===s.frame));
    }
    function frame(rig,view){
      const aspect=width/height,aim=[0,2.97,-.060];
      if(view==='top'||view==='overhead'){camera.position.set(0,35+aim[1],-.060);camera.up.set(0,0,-1);}
      else if(view==='side'||view==='front'){camera.position.set(0,aim[1]+2,35);camera.up.set(0,1,0);}
      else {
        const r={azimuth:finite(rig?.azimuth,STANDARD.azimuth),elevation:finite(rig?.elevation,STANDARD.elevation)};
        const pose=orbit.pose(r,aim,35);
        camera.position.set(...pose.position);camera.up.set(...pose.up);
      }
      camera.lookAt(...aim);camera.updateMatrixWorld(true);
      const m=camera.matrixWorldInverse.elements;
      let lowX=Infinity,lowY=Infinity,highX=-Infinity,highY=-Infinity;
      function include(x0,x1,y0,y1,z0,z1){
        for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1]){
          const a=m[0]*x+m[4]*y+m[8]*z+m[12],b=m[1]*x+m[5]*y+m[9]*z+m[13];
          lowX=Math.min(lowX,a);highX=Math.max(highX,a);lowY=Math.min(lowY,b);highY=Math.max(highY,b);
        }
      }
      // Fit actual levels separately. A tall volume does NOT exist over the
      // far corners of the table, so fitting it leaves gratuitous whitespace.
      include(-WIDTH*.5,WIDTH*.5,BASE,.025,-DEPTH*.5,DEPTH*.5);
      for(const x of [-X,X]){
        include(x-5.49,x+5.49,.025,1.73,-5.71,5.71);
        include(x-BOUND_X-.08,x+BOUND_X+.08,PAN_Y,BOUND_Y+.08,CUP_Z-BOUND_Z-.08,CUP_Z+BOUND_Z+.08);
      }
      const anchorX=(lowX+highX)*.5,anchorY=(lowY+highY)*.5;
      // Reserve the full illustration envelope at every phase so the
      // virtual gas cannot reframe the stationary pans as it appears.
      include(X-2.60,X+2.86,BOUND_Y-.90,SKY+.26,CUP_Z-2.05,CUP_Z+2.05);
      const ex=(highX-lowX)*.5+.25,ey=(highY-lowY)*.5+.25;
      const fit=Math.max(ex/aspect,ey);
      let dx=clamp(anchorX,highX+.25-fit*aspect,lowX-.25+fit*aspect);
      let dy=clamp(anchorY,highY+.25-fit,lowY-.25+fit);
      const zoom=view==='top'||view==='side'||view==='front'?1:clamp(finite(rig?.zoom,1),.76,2.4);
      let lim=fit/zoom;
      if(zoom>1&&(rig?.balance==='retained'||rig?.balance==='open')){
        // Interpolate the framing only. Both original pans, cups and gas keep
        // their world coordinates. At full magnification the selected cup and
        // its virtual counting space rotate about their own common centre.
        const x=ready[rig.balance].g.position.x,y=(PAN_Y+BOUND_Y)*.5,z=CUP_Z,
          k=(1-1/zoom)/(1-1/2.4);
        let nearX=m[0]*x+m[4]*y+m[8]*z+m[12],nearY=m[1]*x+m[5]*y+m[9]*z+m[13];
        if(rig.fitApparatus===true){
          const bounds=ready[rig.balance].observingBounds();
          let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
          const project=(px,py,pz)=>{
            const u=m[0]*px+m[4]*py+m[8]*pz+m[12],v=m[1]*px+m[5]*py+m[9]*pz+m[13];
            left=Math.min(left,u);right=Math.max(right,u);bottom=Math.min(bottom,v);top=Math.max(top,v);
          };
          const box=(x0,x1,y0,y1,z0,z1)=>{
            for(const xx of [x0,x1])for(const yy of [y0,y1])for(const zz of [z0,z1])project(xx,yy,zz);
          };
          const c=bounds.cup;
          box(c.min.x,c.max.x,c.min.y,c.max.y,c.min.z,c.max.z);
          // Fit the real screen plane on whichever side faces the eye.
          // A screen viewed edge-on or from below remains naturally hidden.
          for(const panel of bounds.displays){
            const n=panel.normal;
            if(n.x*m[2]+n.y*m[6]+n.z*m[10]>0)
              for(const v of panel.corners)project(v.x,v.y,v.z);
          }
          const nearLim=fit/2.4;
          if(left<nearX-nearLim*aspect||right>nearX+nearLim*aspect||
             bottom<nearY-nearLim||top>nearY+nearLim){
            // Keep the counting boundary too when adjusting a clipped
            // near-view. Preserve the existing view verbatim when it fits.
            box(x-BOUND_X-.08,x+BOUND_X+.08,PAN_Y,BOUND_Y+.08,CUP_Z-BOUND_Z-.08,CUP_Z+BOUND_Z+.08);
            const pad=.09,target=Math.max(nearLim,(right-left+2*pad)/(2*aspect),(top-bottom+2*pad)/2);
            nearX=clamp(nearX,right+pad-target*aspect,left-pad+target*aspect);
            nearY=clamp(nearY,top+pad-target,bottom-pad+target);
            // Linear in the old zoom interpolation: a manual zoom out
            // cannot jump into a larger crop after the automatic near fit.
            lim=lerp(fit,target,k);
          }
        }
        dx=lerp(dx,nearX,k);
        dy=lerp(dy,nearY,k);
      }
      offset.set(m[0]*dx+m[1]*dy,m[4]*dx+m[5]*dy,m[8]*dx+m[9]*dy);
      camera.position.add(offset);camera.updateMatrixWorld(true);
      camera.top=lim;camera.bottom=-lim;camera.left=-lim*aspect;camera.right=lim*aspect;
      camera.updateProjectionMatrix();
    }
    // Optional teaching instrument on the front of the same bench. The two bars use one
    // **amount** scale (mmol), not mass, and do not simulate actual laboratory hardware.
    // The amount already reacted in each row is the one MassCore extent. No clock or solver here.
    let rule=null,ruleLast=null,ruleOn=false,ruleRange=1;
    const RX=-2.67,RL=7.56,RY=[.48,-.34],HANDLE_Y=-1.72,RULE_TILT=-.48,
      READING_THICKNESS=.036,STOP_WIDTH=.073;
    const rulePos=new T.Vector3(),ruleAxis=new T.Vector3(),rulePlane=new T.Plane(),ruleToView=new T.Matrix4();
    function amountText(n){
      if(!(n>0))return '0';
      return (n<.001?Number(n.toPrecision(4)).toExponential():String(Number(n.toPrecision(5)))).replace('e+','e');
    }
    function buildRule(){
      const base=group(bench,'stoich-amount-station'),board=group(base,'stoich-amount-rule',0,2.42,7.84);
      board.rotation.x=RULE_TILT;
      const teal=mat('#196958','#729589',34),dark=mat('#234a44','#618078',31),
        linen=mat('#f0efdc','#d4d9c6',25),ochre=mat('#fff','#e7c68a',31,{map:paint(106,38,(c,w,h)=>{
          c.fillStyle='#ebb66b';c.fillRect(0,0,w,h);c.strokeStyle='#99703d';c.lineWidth=2.1;
          for(let j=-h;j<w+h;j+=14){c.beginPath();c.moveTo(j,0);c.lineTo(j+h,h);c.stroke();}
        })}),
        plum=mat('#a75767','#dda1a6',36),blue=mat('#187b91','#80b3ba',38);
      // Rigid shelf cheeks return the tilted reader to the original front beam.
      for(const x of [-3.96,3.96]){
        box(base,.32,.18,3.03,dark,x,-.20,7.52,.055);
        box(base,.50,.23,.70,ice,x,-.12,6.20,.07);
        const top=board.localToWorld(new T.Vector3(x,-2.63,-.066));
        box(base,.36,Math.max(.06,top.y+.14),.43,ice,x,(top.y-.14)/2,top.z,.05);
      }
      box(board,10.86,4.85,.32,dark,0,-.47,-.09,.14).name='stoich-reader-case';
      box(board,10.69,4.72,.094,linen,0,-.45,.095,.07).name='stoich-inset-deck';
      const boardMap=paint(1460,635),deck=flat('#fff',{map:boardMap});
      face(board,10.56,4.60,deck,0,-.43,.144);
      const rows=RY.map((y,j)=>{
        const bed=box(board,RL+.105,.397,.059,dark,RX+RL*.5,y,.177,.025);
        bed.name='stoich-track-'+j;
        const active=box(board,1,.271,.040,ochre,0,y,.228),remaining=box(board,1,.271,.043,j?plum:blue,0,y,.230);
        active.name='stoich-reacted-'+j;remaining.name='stoich-remaining-'+j;
        return {active,remaining};
      });
      // A real T-section: seat on the existing deck, use a narrow stem
      // and a beveled crown. The moving shoes engage under the crown;
      // the original front handle remains an independent solid.
      function extrudeGuide(parent,profile,length,material,x,y,name){
        const shape=new T.Shape();
        for(const [i,[u,v]] of profile.entries())i?shape.lineTo(u,v):shape.moveTo(u,v);
        shape.closePath();
        const geo=new T.ExtrudeGeometry(shape,{depth:length,bevelEnabled:false,curveSegments:1});
        geo.applyMatrix4(new T.Matrix4().set(0,0,1,-length/2, 1,0,0,0, 0,1,0,0, 0,0,0,1));
        const part=mesh(parent,geo,material,x,y,0);part.name=name;return part;
      }
      const railProfile=[[-.047,.142],[.047,.142],[.052,.147],[.052,.156],[.047,.161],
        [.031,.161],[.031,.179],[.058,.179],[.063,.184],[.063,.198],[.058,.203],
        [-.058,.203],[-.063,.198],[-.063,.184],[-.058,.179],[-.031,.179],[-.031,.161],
        [-.047,.161],[-.052,.156],[-.052,.147]];
      extrudeGuide(board,railProfile,RL+.38,steel,RX+RL*.5,HANDLE_Y,'stoich-handle-rail');
      // The large hand grip sweeps past this station long before the
      // final extent. Align the actual stop with the narrow reading link
      // in the clear band between the lower row and hand grip instead.
      // Embed its foot in the existing deck; never pass through the grip.
      const stop=box(board,STOP_WIDTH,.20,.178,plum,0,-.75,.215,.012);stop.name='stoich-limit-stop';
      const carriage=group(board,'stoich-linked-cursor',RX,0,0);
      const line=box(carriage,READING_THICKNESS,2.295,.073,teal,0,-.48,.298);
      line.name='stoich-pair-reading-line';
      for(const y of RY){
        box(carriage,.182,.056,.078,teal,0,y+.20,.298);
        box(carriage,.182,.056,.078,teal,0,y-.20,.298);
      }
      const grip=group(carriage,'stoich-grip',0,HANDLE_Y,0),body=box(grip,1.73,1.63,.24,teal,0,0,.325,.137);
      body.name='stoich-slider-handle';
      // Shoes are physical moving carriage parts, not extra hand targets.
      // Their hooks leave the stem/head clear while their top faces seat
      // against the original knob's flat rear face.
      const guides=group(carriage,'stoich-slider-guide-shoes',0,HANDLE_Y,0),
        shoeProfile=[[.038,.164],[.080,.164],[.128,.166],[.132,.171],[.132,.205],
          [.069,.205],[.067,.201],[.067,.175],[.038,.175],[.035,.172],[.035,.167]];
      for(const side of [-1,1])extrudeGuide(guides,shoeProfile.map(([y,z])=>[side*y,z]),1.73,dark,0,0,'stoich-guide-hook-'+side);
      for(const x of [-.23,-.116,0,.116,.23])box(grip,.035,.57,.023,linen,x,0,.450,.012);
      const screw=dark;
      for(const x of [-5.13,5.13])for(const y of [-2.64,1.58]){
        const n=disc(board,.072,.035,screw,x,y,.176);n.rotation.x=HALF;
        const s=box(board,.070,.016,.015,ice,x,y,.197);s.rotation.z=x*y>0?.5:-.5;
      }
      const occluders=[];scene.traverse(n=>{if(n.isMesh&&!n.isInstancedMesh&&!n.material?.transparent&&n.material?.depthWrite!==false)occluders.push(n);});
      // Frame the entire physical reader and the full lawful sweep of its
      // carriage, independently of the current amount. Fixed fit values
      // alone crop the reader when an orbit rotates its width into height.
      const framePoints=[],rowParts=new Set(rows.flatMap(r=>[r.active,r.remaining]));
      board.updateWorldMatrix(true,true);
      const inv=new T.Matrix4().copy(board.matrixWorld).invert(),toBoard=new T.Matrix4();
      board.traverse(n=>{
        if(!n.isMesh)return;
        n.geometry.computeBoundingBox();const b=n.geometry.boundingBox;
        toBoard.multiplyMatrices(inv,n.matrixWorld);
        let cursor=false;for(let a=n;a!==board;a=a.parent)if(a===carriage)cursor=true;
        for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
          const v=new T.Vector3(x,y,z).applyMatrix4(toBoard);
          if(rowParts.has(n))framePoints.push(v.clone().setX(RX),v.setX(RX+RL));
          else if(cursor)framePoints.push(v.clone(),v.setX(v.x+RL));
          else if(n===stop){const o=READING_THICKNESS*.5+STOP_WIDTH*.5;framePoints.push(v.clone().setX(v.x+RX+o),v.setX(v.x+RX+RL+o));}
          else framePoints.push(v);
        }
      });
      return {base,board,boardMap,rows,carriage,grip,guides,stop,occluders,framePoints,handle:body,handleGeometry:body.geometry,handleMaterial:body.material,handleIndex:body.geometry.index,
        handlePosition:body.geometry.attributes.position,handleCount:body.geometry.index.count,
        handleIndexVersion:body.geometry.index.version,handlePositionVersion:body.geometry.attributes.position.version,
        handleFields:ruleFields.map(k=>body.material[k]),scale:null,dim:null};
    }
    function rulerPrint(scale){
      const im=rule.boardMap.image,c=im.getContext('2d'),ww=im.width,hh=im.height;
      const x=v=>(v/10.56+.5)*ww, y=v=>(.5-(v+.43)/4.60)*hh;
      c.fillStyle='#eef0de';c.fillRect(0,0,ww,hh);
      function write(v,px,py,fs,ink,align='left'){
        c.font='bold '+fs+'px Arial,"Noto Sans CJK SC","Microsoft YaHei",sans-serif';c.textAlign=align;c.textBaseline='middle';c.fillStyle=ink;c.fillText(v,x(px),y(py));
      }
      write('1:1 配对尺',-5.04,1.37,56,'#214b43');write('已反应  /  剩余',.22,1.42,45,'#565d45','center');write('mmol',4.88,1.42,40,'#385c55','right');
      for(let i=0;i<=20;i++){
        const xx=x(RX+i/20*RL),anchor=y(.88),major=i%5===0;
        c.fillStyle=major?'#294d47':'#81928b';c.fillRect(xx-1.3,anchor,major?3:2,major?17:9);
        if(major){
          const at=RX+i/20*RL,cx=x(at),room=Math.min(238,2*Math.min(cx,ww-cx)-6);
          c.font='bold 52px Arial,"Noto Sans CJK SC","Microsoft YaHei",sans-serif';
          c.textAlign='center';c.textBaseline='middle';c.fillStyle='#24473f';
          c.fillText(amountText(scale*i/20),cx,y(1.045)-3,room);
        }
      }
      // Use ordinary glyph 3 lowered on the board: a rare Unicode subscript may be missing
      // even in otherwise complete classroom Chinese fonts. The strings are chemical formulas.
      function formula(parts,py,fs,ink){
        let xx=x(-5.03);const yy=y(py);c.textAlign='left';c.textBaseline='middle';c.fillStyle=ink;
        for(const [s,sub] of parts){
          c.font='bold '+Math.round(fs*(sub ? .73 : 1))+'px Arial,"Noto Sans CJK SC","Microsoft YaHei",sans-serif';
          c.fillText(s,xx,yy+(sub?fs*.25:0));xx+=c.measureText(s).width+1.8;
        }
      }
      formula([['NaHCO',false],['3',true]],RY[0],53,'#0c6679');
      formula([['CH',false],['3',true],['COOH',false]],RY[1],48,'#854452');
      write('反应进度',-5.01,HANDLE_Y,43,'#355d53');
      rule.boardMap.needsUpdate=true;
    }
    function showRule(q,on){
      ruleOn=on&&!!q;if(!ruleOn){if(rule)rule.base.visible=false;return;}
      if(!rule)rule=buildRule();rule.base.visible=true;
      if(ruleLast===q)return;ruleLast=q;ruleRange=fullScale(q);
      if(rule.scale!==ruleRange){rule.scale=ruleRange;rulerPrint(ruleRange);}
      const factor=RL/ruleRange,cut=q.extent*factor;
      const remainders=[q.remaining.bicarbonate,q.remaining.acid];
      for(const [i,r] of rule.rows.entries()){
        const a=r.active,b=r.remaining,len=remainders[i]*factor;
        a.visible=q.extent>0;a.scale.x=cut;a.position.x=RX+cut*.5;
        b.visible=remainders[i]>0;b.scale.x=len;b.position.x=RX+cut+len*.5;
      }
      rule.carriage.position.x=RX+cut;
      // At the exact chemical limit the link's right face contacts the
      // stop's left face. The reading line centre and all scale ticks
      // still represent the original exact reaction extent.
      rule.stop.position.x=RX+q.maxExtent*factor+READING_THICKNESS*.5+STOP_WIDTH*.5;
      const dim=q.maxExtent===0;rule.grip.visible=!dim;rule.guides.visible=!dim;rule.stop.visible=!dim;
    }
    function frameRule(r){
      const target=rule.board.localToWorld(rulePos.set(0,-.43,.1)).toArray(),s=orbit.pose({azimuth:finite(r?.azimuth,0),elevation:finite(r?.elevation,27.5)},target,27);
      camera.position.set(...s.position);camera.up.set(...s.up);camera.lookAt(...target);camera.updateMatrixWorld(true);
      const aspect=width/height;
      ruleToView.multiplyMatrices(camera.matrixWorldInverse,rule.board.matrixWorld);
      let need=0;
      for(const p of rule.framePoints){
        rulePos.copy(p).applyMatrix4(ruleToView);
        need=Math.max(need,Math.abs(rulePos.x)/aspect,Math.abs(rulePos.y));
      }
      const fit=Math.max(2.72,5.74/aspect,need/.976)/clamp(finite(r?.zoom,1),.68,2.35);
      camera.top=fit;camera.bottom=-fit;camera.left=-fit*aspect;camera.right=fit*aspect;camera.updateProjectionMatrix();
    }
    function ruleDragAt(x,y,initial=false,reportShort=false){
      if(!ruleOn||!rule||!(ruleLast?.maxExtent>0)||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const b=canvas.getBoundingClientRect?.();if(!b||!(b.width>1&&b.height>1)||width!==canvas.clientWidth||height!==canvas.clientHeight)return null;
      if(initial&&(x<b.left||x>b.left+b.width||y<b.top||y>b.top+b.height))return null;
      pickUv.set(2*(x-b.left)/b.width-1,1-2*(y-b.top)/b.height);pickRay.setFromCamera(pickUv,camera);
      ruleAxis.set(0,0,1).transformDirection(rule.board.matrixWorld);
      // An edge-on or backside grip cannot be pulled through the real housing.
      if(pickRay.ray.direction.dot(ruleAxis)>-.22)return null;
      if(initial){
        const x0=rule.board.localToWorld(rulePos.set(RX,HANDLE_Y,.45)).project(camera);
        const ux=x0.x,uy=x0.y;
        const hi=rule.board.localToWorld(rulePos.set(RX+RL*ruleLast.maxExtent/ruleRange,HANDLE_Y,.45)).project(camera);
        const tooShort=Math.hypot((hi.x-ux)*width*.5,(hi.y-uy)*height*.5)<7;
        if(tooShort&&!reportShort)return null; // original percent slider stays available
        // Transparent gas/markings aren't solid; opaque original apparatus in front is.
        const first=pickRay.intersectObjects(rule.occluders,false).find(h=>{for(let n=h.object;n;n=n.parent)if(!n.visible)return false;return true;});
        let n=first?.object;while(n&&n!==rule.grip)n=n.parent;if(!n)return null;
        // Preserve the 7px safety threshold; a genuine physical grip must
        // not become an unexpected orbit when its travel is too short.
        if(tooShort)return 'short';
      }
      rulePlane.setFromNormalAndCoplanarPoint(ruleAxis,rule.board.localToWorld(rulePos.set(0,HANDLE_Y,.45)));
      if(!pickRay.ray.intersectPlane(rulePlane,rulePos))return null;
      return (rule.board.worldToLocal(rulePos).x-RX)/RL*(ruleRange/ruleLast.maxExtent);
    }
    function applyReading(result,ref){
      const refKey=ref?ref.pct+'|'+ref.retained.value+'|'+ref.retained.note+'|'+ref.open.value+'|'+ref.open.note:'';
      if(lastResult!==result||scene.userData.ready!==true||refKey!==lastRefKey){
        lastResult=result;lastRefKey=refKey;
        const screen=ref||balanceFaces(result);
        shapePowder(result);
        appearance(ready.retained,'retained',result,screen.retained);appearance(ready.open,'open',result,screen.open);
        scene.userData={ready:true,progress:result?.progress??0,status:result?.status??null,
          before:result?.before??null,gasProduced:result?.gasProduced??0,
          retained:result?.retained??null,open:result?.open??null};
      }
    }
    // The independent physical pairing handle needs its own completed
    // primitive, not merely the shared frame counter used by other views.
    // No renderer or GL prototype is patched; temporary methods belong only
    // to this renderer and its current context.
    const ruleMethodRetired=new WeakMap(),ruleFields=['visible','colorWrite','opacity','side','transparent','depthTest','depthWrite'];
    const sameRuleDescriptor=(a,b)=>a===b||!!(a&&b&&'value'in a&&'value'in b&&a.value===b.value&&
      a.writable===b.writable&&a.enumerable===b.enumerable&&a.configurable===b.configurable);
    function borrowRuleMethod(object,key,build){
      try{
        const own=()=>Object.getOwnPropertyDescriptor(object,key),retired=ruleMethodRetired.get(own()?.value);
        if(retired&&!retired())return null;
        const prior=own(),original=object[key];if(prior&&!('value'in prior)||typeof original!=='function')return null;
        const watch=build(original),installed=prior?{...prior,value:watch}:{value:watch,writable:true,configurable:true,enumerable:false};
        if(!Reflect.defineProperty(object,key,installed))return null;
        const release=()=>{
          try{
            if(!sameRuleDescriptor(own(),installed)||object[key]!==watch)return false;
            return (prior?Reflect.defineProperty(object,key,prior):Reflect.deleteProperty(object,key))&&
              sameRuleDescriptor(own(),prior)&&object[key]===original;
          }catch(_){return false;}
        };
        if(!sameRuleDescriptor(own(),installed)||object[key]!==watch){ruleMethodRetired.set(watch,release);return null;}
        return {release(){if(release())return true;ruleMethodRetired.set(watch,release);return false;}};
      }catch(_){return null;}
    }
    const ruleStats=()=>{
      const r=renderer.info?.render;return r&&Number.isSafeInteger(r.frame)&&Number.isSafeInteger(r.calls)&&Number.isFinite(r.triangles)?
        [r.frame,r.calls,r.triangles]:null;
    };
    const equalRuleStats=(a,b)=>!!(a&&b&&a.every((n,i)=>n===b[i]));
    const mainRuleSurface=()=>renderer.getRenderTarget?.()===null&&!renderer.getScissorTest?.();
    const ruleEye=f=>f.world.equals(camera.matrixWorld)&&f.lens.equals(camera.projectionMatrix)&&f.layers===camera.layers.mask;
    function sameRuleHandle(f){
      const n=rule?.handle,g=n?.geometry,m=n?.material;
      if(!f||n!==f.n||g!==f.g||m!==f.m||g!==rule.handleGeometry||m!==rule.handleMaterial||g.index!==rule.handleIndex||g.attributes.position!==rule.handlePosition||
         g.index?.count!==rule.handleCount||g.index?.version!==rule.handleIndexVersion||g.attributes.position?.version!==rule.handlePositionVersion||
         !ruleFields.every((k,i)=>Object.is(m[k],rule.handleFields[i]))||
         g.index!==f.index||g.attributes.position!==f.position||g.index?.version!==f.iv||g.attributes.position?.version!==f.pv||
         g.index?.count!==f.count||g.drawRange.start!==0||g.drawRange.count<f.count||m.version!==f.mv||
         !ruleFields.every((k,i)=>Object.is(m[k],f.fields[i]))||!m.visible||!m.colorWrite||!(m.opacity>0)||m.transparent||
         !n.matrixWorld.equals(f.pose)||n.layers.mask!==f.objectLayers)return false;
      for(let p=n;p;p=p.parent)if(!p.visible)return false;
      return true;
    }
    function rulePrimitiveSurface(gl){
      try{
        const mask=gl.getParameter(gl.COLOR_WRITEMASK),vp=gl.getParameter(gl.VIEWPORT),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
        if(!mask||mask.length!==4||!Array.from(mask).every(v=>v===true)||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||
           !vp||vp.length!==4||vp[0]!==0||vp[1]!==0||vp[2]!==w||vp[3]!==h||!(w>0&&h>0))return false;
        if(gl.isEnabled(gl.SCISSOR_TEST)){
          const s=gl.getParameter(gl.SCISSOR_BOX);if(!s||s.length!==4||s[0]>0||s[1]>0||s[0]+s[2]<w||s[1]+s[3]<h)return false;
        }
        return true;
      }catch(_){return false;}
    }
    function drawRuleHandle(q){
      scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
      const n=rule.handle,g=n.geometry,m=n.material,gl=renderer.getContext?.();
      const f={q,n,g,m,index:g.index,position:g.attributes.position,iv:g.index?.version,pv:g.attributes.position?.version,
        count:g.index?.count,mv:m.version,fields:ruleFields.map(k=>m[k]),pose:n.matrixWorld.clone(),objectLayers:n.layers.mask,
        world:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone(),layers:camera.layers.mask,
        gl,buffer:[gl?.drawingBufferWidth,gl?.drawingBufferHeight],dpr:root.devicePixelRatio||1,frame:null};
      if(!gl||!Number.isInteger(f.count)||f.count<3||f.count%3||!sameRuleHandle(f)||!mainRuleSurface()){
        renderer.render(scene,camera);return null;
      }
      const hooks=[];let invalid=false,open=false,done=false,hold=null,proved=false,insideTarget=false;
      const put=(object,key,make,target=hooks)=>{
        const h=borrowRuleMethod(object,key,make);if(h)target.push(h);else invalid=true;
      };
      const restore=target=>{for(const h of target.slice().reverse())if(!h.release())invalid=true;};
      const main=(owner,s,c)=>open&&!invalid&&owner===renderer&&s===scene&&c===camera&&
        gl===renderer.getContext?.()&&gl.isContextLost?.()===false&&mainRuleSurface()&&ruleEye(f);
      const complete=(gg,mm,group)=>gg===g&&mm===m&&group===null&&sameRuleHandle(f);
      put(scene,'onBeforeRender',original=>function(owner,s,c,target){
        const x=Reflect.apply(original,this,arguments);
        if(this!==scene||owner!==renderer||s!==scene||c!==camera||target!==null||open||done||!ruleEye(f)||!mainRuleSurface())invalid=true;
        open=true;return x;
      });
      put(scene,'onAfterRender',original=>function(owner,s,c){
        if(this!==scene||!main(owner,s,c)||hold)invalid=true;
        open=false;done=true;return Reflect.apply(original,this,arguments);
      });
      put(n,'onBeforeRender',original=>function(owner,s,c,gg,mm,group){
        const x=Reflect.apply(original,this,arguments),entry=ruleStats();
        if(this!==n||!main(owner,s,c)||!complete(gg,mm,group)||hold||proved||!entry)invalid=true;
        else hold={entry,direct:null};
        return x;
      });
      put(renderer,'renderBufferDirect',original=>function(c,s,gg,mm,mesh,group){
        if(mesh!==n||insideTarget){if(insideTarget)invalid=true;return Reflect.apply(original,this,arguments);}
        insideTarget=true;
        const entry=ruleStats(),belongs=!!hold&&!hold.direct&&main(this,s,c)&&complete(gg,mm,group)&&equalRuleStats(hold.entry,entry);
        let calls=0,finished=0,bad=false;const borrowed=[];
        const names=['drawElements','drawArrays',...['drawElementsInstanced','drawArraysInstanced'].filter(k=>typeof gl[k]==='function')];
        for(const name of names)put(gl,name,write=>function(...args){
          calls++;
          try{
            const type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[g.index.array.BYTES_PER_ELEMENT];
            if(!belongs||this!==gl||!main(renderer,s,c)||!complete(gg,mm,group)||!rulePrimitiveSurface(gl)||
               name!=='drawElements'||args.length!==4||args[0]!==gl.TRIANGLES||args[1]!==f.count||
               type===undefined||args[2]!==type||args[3]!==0)bad=true;
          }catch(_){bad=true;}
          const x=Reflect.apply(write,this,args);finished++;return x;
        },borrowed);
        try{return Reflect.apply(original,this,arguments);}
        finally{
          restore(borrowed);insideTarget=false;
          const exit=ruleStats();
          if(!belongs||bad||calls!==1||finished!==1||!main(this,s,c)||!complete(gg,mm,group)||!exit||
             exit[0]!==entry[0]||exit[1]-entry[1]!==1||exit[2]-entry[2]!==f.count/3)invalid=true;
          else hold.direct=exit;
        }
      });
      put(n,'onAfterRender',original=>function(owner,s,c,gg,mm,group){
        const okay=this===n&&main(owner,s,c)&&complete(gg,mm,group)&&hold?.direct&&equalRuleStats(hold.direct,ruleStats());
        hold=null;const x=Reflect.apply(original,this,arguments);
        if(!okay||!main(owner,s,c)||!complete(gg,mm,group)||proved)invalid=true;else proved=true;
        return x;
      });
      try{renderer.render(scene,camera);}finally{restore(hooks);}
      const stats=ruleStats();
      if(!done||invalid||!proved||!stats||!ruleEye(f)||!sameRuleHandle(f)||!mainRuleSurface())return null;
      f.frame=stats[0];return f;
    }
    function hasRulePresented(q){
      const f=ruleSubmission,gl=renderer.getContext?.();
      return !!(ruleOn&&q?.maxExtent>0&&f?.q===q&&hasPresented(q)&&ruleEye(f)&&sameRuleHandle(f)&&mainRuleSurface()&&
        f.gl===gl&&gl?.isContextLost?.()===false&&f.frame===renderer.info?.render?.frame&&
        f.buffer[0]===gl.drawingBufferWidth&&f.buffer[1]===gl.drawingBufferHeight&&f.dpr===(root.devicePixelRatio||1));
    }
    function render(o={}){
      submission=null;ruleSubmission=null;
      if(dead||renderer.getContext?.()?.isContextLost?.())return false;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(root.devicePixelRatio||1,w>=880?1.35:1.65);
      if(w!==width||h!==height||pr!==dpr){width=w;height=h;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);}
      const result=o.result?.ok===true?o.result:null;
      const ref=o.scaleReference&&typeof o.scaleReference.pct==='string'&&o.scaleReference.retained&&o.scaleReference.open?o.scaleReference:null;
      applyReading(result,ref);
      showRule(result,o.amountRule===true);
      if(ruleOn)frameRule(o.camera);else frame(o.camera,o.view);
      const above=camera.getWorldDirection(offset).y<=0;
      for(const node of [ready.retained,ready.open]){
        node.bubbles.renderOrder=above?4:8;
        node.caps.renderOrder=above?8:4;
      }
      const before=renderer.info?.render?.frame;
      if(ruleOn&&result?.maxExtent>0)ruleSubmission=drawRuleHandle(result);else renderer.render(scene,camera);
      if(renderer.getContext?.()?.isContextLost?.())return false;
      const after=renderer.info?.render?.frame,size=surfaceSize();
      // A silent render return is not a submitted observation. Keep the 3D
      // route available for recovery; only explicit loss selects data view.
      if(!size||!surfaceReady()||(Number.isFinite(before)&&!(after>before)))return null;
      submission={q:result,w:size[0],h:size[1],frame:after};
      return true;
    }
    if(host){
      const core=host.core,hostParent=host.parent;
      const wUnder=underwater.clone(),wAir=inAir.clone();
      foam.clippingPlanes=[wUnder];exposedFoam.clippingPlanes=[wAir];
      let qNow=null,referenceNow=null,closed=false,revision=0;
      const direction=new T.Vector3(),vertical=new T.Vector3(),normalMatrix=new T.Matrix3();
      const real=x=>!!x&&core.scaleChange(x,x).ok;
      function referenceFrame(ref,q){
        if(ref===null)return null;
        const delta=core.scaleChange(ref,q);
        if(!delta.ok)return null;
        const pct=String(Number((ref.progress*100).toFixed(3))),s={pct};
        for(const key of ['retained','open']){
          const v=delta[key],sign=delta[key+'Sign'],n=Math.abs(v);
          const small=sign&&n<.000001?(sign<0?'微减':'微增'):'';
          const digits=n<.001&&n>0?Math.min(6,Math.max(3,Math.ceil(-Math.log10(n)))):3;
          const value=!sign?'0.000':small?'<0.000001':(sign<0?'−':'+')+n.toFixed(digits);
          s[key]={value,note:(small?small+' · ':'')+'相对 '+pct+'%',delta:v,small};
        }
        return s;
      }
      function update(q,ref=null){
        if(closed||!real(q)||ref!==null&&!real(ref))return false;
        const f=referenceFrame(ref,q);if(ref!==null&&!f)return false;
        const changed=q!==qNow||ref!==referenceNow;
        applyReading(q,f);qNow=q;referenceNow=ref;
        if(changed)revision++;
        return true;
      }
      function visibleInHost(){
        let world=null;
        for(let n=scene;n;n=n.parent){if(n.visible===false)return false;if(n.isScene)world=n;}
        return !!world&&scene.parent===hostParent&&world.getObjectById(scene.id)===scene;
      }
      // Two transformed shared clipping planes preserve the original local
      // virtual liquid boundary even after the host rotates/scales the donor.
      // Local clipping must be enabled by the owner for its own render; this
      // donor never changes the shared renderer's settings.
      function prepare(eye){
        const gl=renderer.getContext?.();
        if(closed||!qNow||!eye?.isCamera||!visibleInHost()||!gl||
           renderer.domElement!==canvas||renderer.localClippingEnabled!==true||gl.isContextLost?.()||
           !(gl.drawingBufferWidth>0&&gl.drawingBufferHeight>0)||!surfaceReady())return null;
        scene.updateWorldMatrix(true,true);eye.updateWorldMatrix(true,false);
        if(!scene.matrixWorld.elements.every(Number.isFinite)||!Number.isFinite(scene.matrixWorld.determinant())||
           Math.abs(scene.matrixWorld.determinant())<1e-12)return null;
        normalMatrix.getNormalMatrix(scene.matrixWorld);
        wUnder.copy(underwater).applyMatrix4(scene.matrixWorld,normalMatrix);
        wAir.copy(inAir).applyMatrix4(scene.matrixWorld,normalMatrix);
        const upper=vertical.set(0,1,0).transformDirection(scene.matrixWorld);
        const above=eye.getWorldDirection(direction).dot(upper)<=0;
        for(const node of [ready.retained,ready.open]){
          node.bubbles.renderOrder=above?4:8;node.caps.renderOrder=above?8:4;
        }
        // A preparation is not a submission receipt and grants no record
        // authority. The hall host must later check an actual renderer frame.
        const faceObjects=Object.freeze(['retained','open'].map(key=>{
          const sides=[-1,1].map(side=>scene.getObjectByName('display-'+key+'-'+side)?.children.find(o=>o.material?.map?.name==='mass-'+key));
          return Object.freeze(sides);
        }));
        if(faceObjects.some(x=>x.some(y=>!y?.isMesh)))return null;
        return Object.freeze({root:scene,model:qNow,reference:referenceNow,revision,eye,prepared:true,submitted:false,
          faces:faceObjects});
      }
      function setReferenceKey(key){
        if(closed||key!==null&&key!=='retained'&&key!=='open')return false;
        setZeroKeyPressed(key);return true;
      }
      function show(flag){if(closed)return false;scene.visible=flag===true;if(!flag)setZeroKeyPressed(null);return true;}
      function destroyHosted(){
        if(closed)return false;closed=true;qNow=referenceNow=null;
        scene.removeFromParent();own.forEach(x=>x.dispose());own.clear();scene.clear();return true;
      }
      hostParent.add(scene);scene.updateWorldMatrix(true,true);
      return Object.freeze({root:scene,update,prepare,setReferenceKey,show,destroy:destroyHosted,
        snapshot:()=>closed?null:qNow,reference:()=>closed?null:referenceNow,isDisposed:()=>closed});
    }
    function destroy(){
      if(dead)return;
      dead=true;own.forEach(x=>x.dispose());own.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=original||'';
    }
    return Object.freeze({render,hasPresented,hasRulePresented,balanceAt,zeroKeyAt,setZeroKeyPressed,ruleDragAt,destroy});
  }
  return Object.freeze({create,createApparatus,amountRange:fullScale});
});
