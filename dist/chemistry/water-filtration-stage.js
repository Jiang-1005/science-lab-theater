/* Virtual selective filtration. Particles depict only the suspended/retained
 * mineral batches. The dissolved salt is part of the liquid; neither this
 * picture nor the underlying ideal screen can certify drinking water. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WaterFiltrationStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,HALF=PI*.5,TAU=PI*2,R=2.15,Z=.57,H=4.32,CAP=320,F=1.62,S=-4.63,SOURCE_Y=5.22;
  const TOP=9.78,NECK=6.174,EXIT=5.51,PAPER_TOP=9.57,PAPER_BOTTOM=6.43,PP=2.64;
  // One planar support datum, taken from the original pump's rubber sole.
  const SOLE_Y=-.311;
  const CENTIGRAMS=45n,UNIT=Number(CENTIGRAMS)/100,MAX=35;
  const defaults=Object.freeze({azimuth:346,elevation:22,zoom:1});
  const colors={feed:{title:'投料杯',frame:'#965b3a',surface:'#f1e2ca'},
    filter:{title:'滤纸',frame:'#737759',surface:'#f5f2df'},filtrate:{title:'接收杯',frame:'#35717c',surface:'#dbefeb'}};
  const types={a:{symbol:'round',color:'#a98a5b'},b:{symbol:'wedge',color:'#bc8b55'},c:{symbol:'facet',color:'#716e61'}};
  const finite=(x,d)=>Number.isFinite(x)?x:d,clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const level=g=>Z+H*clamp(g,0,CAP)/CAP;
  function pebbleCount(raw){
    // The existing schematic quantum is exact, like the input ledger.
    // In particular 5.85 g is 13 slots and just below .45 g is none.
    const value=String(raw);
    if(value.length>300)return 0; // longer than two legal 60-place controls multiplied
    const fraction=/^(\d+)\/([1-9]\d*)$/.exec(value);
    let num,den;
    if(fraction){num=BigInt(fraction[1]);den=BigInt(fraction[2]);}
    else{
      const m=/^(\d+)(?:\.(\d+))?(?:e([+-]?\d{1,3}))?$/i.exec(value);
      if(!m)return 0;
      const fractional=m[2]||'',shift=fractional.length-Number(m[3]||0);
      num=BigInt(m[1]+fractional);den=1n;
      if(shift<0)num*=10n**BigInt(-shift);
      else den=10n**BigInt(shift);
    }
    const slots=(num*100n)/(den*CENTIGRAMS);
    return slots>=BigInt(MAX)?MAX:Number(slots);
  }
  const radius=d=>.025+.122*Math.sqrt(clamp(d,0,1.20)/1.20);
  function noise(i,j,k=0){
    let v=Math.imul(i+97+13*k,0x45d9f3b)^Math.imul(j+67+11*k,0x9e3779b1);
    v=Math.imul(v^(v>>>15),0x119de1f3);return ((v^(v>>>16))>>>0)/4294967296;
  }
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe8f4ea,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const original=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 47% 28%,#fffef2 0%,#f1f7ee 61%,#e1f0e8 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.025,115),saved=new Set();
    const own=a=>{saved.add(a);return a;};
    const put=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const group=(p,n,x=0,y=0,z=0)=>{const o=put(p,new T.Group(),x,y,z);o.name=n;return o;};
    const mesh=(p,geo,m,x,y,z)=>put(p,new T.Mesh(geo,m),x,y,z);
    const flat=(c,o={})=>own(new T.MeshBasicMaterial({color:c,...o}));
    const matte=(c,o={})=>own(new T.MeshPhongMaterial({color:c,shininess:27,specular:'#9bbdb5',...o}));
    const font='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
      digit='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function text(c,s,x,y,size,color,w,face=font){
      c.font='700 '+size+'px '+face;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(s,x,y,w);
    }
    function image(w,h,paint){const c=root.document.createElement('canvas');c.width=w;c.height=h;if(paint)paint(c.getContext('2d'),w,h);return c;}
    function texture(w,h,paint){
      const t=own(new T.CanvasTexture(image(w,h,paint)));t.colorSpace=T.SRGBColorSpace;
      t.generateMipmaps=false;t.minFilter=T.LinearFilter;t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return t;
    }
    const sky=own(new T.CubeTexture(Array.from({length:6},(_,i)=>image(92,92,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#fafff3');g.addColorStop(.39,'#dfebe2');
      g.addColorStop(.72,'#8caaa1');g.addColorStop(1,'#c3d6cb');c.fillStyle=g;c.fillRect(0,0,w,h);
      c.fillStyle='#fffbec';if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(6+i*4,6,21,79);c.fillRect(72,14,12,61);}
    }))));
    sky.colorSpace=T.SRGBColorSpace;sky.needsUpdate=true;
    const enamel=(c,r=.23,o={})=>matte(c,{envMap:sky,combine:T.MixOperation,reflectivity:r,...o});
    scene.add(new T.HemisphereLight(0xf8fff1,0xbad7cd,1.63));
    put(scene,new T.DirectionalLight(0xffefd0,1.77),-11,21,15);
    put(scene,new T.DirectionalLight(0xcaeff7,.77),12,8,-15);
    const transp={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
    const glass=enamel('#acdcd6',.31,{...transp,opacity:.147,shininess:88}),
      clearBase=enamel('#c0e1d6',.20,{...transp,opacity:.177,shininess:81}),
      polished=enamel('#bbede2',.36,{...transp,opacity:.59,shininess:114}),
      water=enamel('#6cbecb',.13,{...transp,opacity:.34,shininess:82,specular:'#cdf3e8'}),
      waterTop=enamel('#9bdae0',.14,{...transp,opacity:.59,shininess:118}),
      waterLine=enamel('#559fac',.17,{...transp,opacity:.65}),
      dropMat=enamel('#6dc2cd',.22,{...transp,opacity:.75,shininess:115}),
      frame=enamel('#aac6b9',.33),bright=enamel('#e4edde',.22),dark=enamel('#526d67',.16),bronze=enamel('#aa815c',.16),
      paperFiber=texture(450,640,(c,w,h)=>{
        c.fillStyle='#fff8e0';c.fillRect(0,0,w,h);
        for(let i=0;i<9200;i++){
          c.strokeStyle=i%3?'rgba(139,135,100,.13)':'rgba(255,255,250,.31)';c.lineWidth=.35;
          const x=noise(i,3)*w,y=noise(i,5)*h;
          c.beginPath();c.moveTo(x,y);c.lineTo(x+(noise(i,8)-.5)*3,y+noise(i,11)*2.9);c.stroke();
        }
      }),
      filterPaper=matte('#fff8e7',{map:paperFiber,side:T.DoubleSide,shininess:7,specular:'#e8ddbf'}),
      pleatMat=matte('#e9dfc7',{shininess:8,specular:'#f3edde'});
    const backdrop=texture(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      g.addColorStop(0,'rgba(61,103,91,.31)');g.addColorStop(.58,'rgba(61,103,91,.14)');g.addColorStop(1,'rgba(61,103,91,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    const shadowInk=flat('#fff',{map:backdrop,transparent:true,depthWrite:false});
    const cube=own(new T.BoxGeometry()),quad=own(new T.PlaneGeometry()),drum=own(new T.CylinderGeometry(1,1,1,48)),
      shapeSphere=own(new T.SphereGeometry(1,14,10)),
      liquidGeo=own(new T.CylinderGeometry(R,R,1,96,1,true)),
      liquidCap=own(new T.CircleGeometry(R,96)),rings=new Map();
    // The colour at the free boundary belongs to the very same liquid
    // surface. The former torus was both outside the calibrated radius
    // and behind the existing cap/side, drawing dyed glass and extra
    // transparent fragments. Subdivide the real 96-sided cylinder/cap
    // with a narrow perimeter finish; no additional liquid geometry.
    function wetFinish(base){
      const a=base.opacity,b=waterLine.opacity,opacity=a+b*(1-a),edge=base.color.clone().multiplyScalar(a*(1-b));
      edge.add(waterLine.color.clone().multiplyScalar(b)).multiplyScalar(1/opacity);
      const m=own(base.clone());m.opacity=opacity;m.vertexColors=true;
      return {m,plain:[1,1,1,a/opacity],edge:[edge.r/base.color.r,edge.g/base.color.g,edge.b/base.color.b,1]};
    }
    const sideFinish=wetFinish(water),capFinish=wetFinish(waterTop),edgeWidth=.032;
    function liquidSide(){
      const old=liquidGeo.attributes,count=97,geo=own(new T.BufferGeometry()),ps=[],ns=[],uv=[],rgba=[],idx=[];
      // All seam x/z, normals and UV endpoints come from the original
      // actual cylinder, not a second mathematical radius.
      for(let row=0;row<3;row++)for(let i=0;i<count;i++){
        const k=(row===2?count:0)+i;
        ps.push(old.position.getX(k),row===0?.5:-.5,old.position.getZ(k));
        ns.push(old.normal.getX(k),old.normal.getY(k),old.normal.getZ(k));
        uv.push(old.uv.getX(k),row===0?1:0);
        rgba.push(...(row===0?sideFinish.edge:sideFinish.plain));
        if(row<2&&i<count-1){const a=row*count+i,b=a+count;idx.push(a,b,a+1,b,b+1,a+1);}
      }
      geo.setAttribute('position',new T.Float32BufferAttribute(ps,3));geo.setAttribute('normal',new T.Float32BufferAttribute(ns,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4));geo.setIndex(idx);
      // Bounds are immutable: the intermediate finishing seam always
      // remains between the original exact end rings.
      geo.computeBoundingBox();geo.computeBoundingSphere();
      const p=geo.attributes.position,t=geo.attributes.uv;
      return {geo,fill(h){
        // Do not paint an entire almost-empty sample as a raised edge.
        const f=Math.min(.5,edgeWidth/h),y=.5-f;
        for(let i=count;i<2*count;i++){p.setY(i,y);t.setY(i,1-f);}
        p.needsUpdate=t.needsUpdate=true;
      }};
    }
    function liquidSurface(){
      const old=liquidCap.attributes,geo=own(new T.BufferGeometry()),count=97,
        ps=[0,0,0],ns=[0,0,1],uv=[.5,.5],rgba=[...capFinish.plain],idx=[];
      for(let row=0;row<2;row++)for(let i=0;i<count;i++){
        const f=row?1:(R-edgeWidth)/R,k=i+1,x=old.position.getX(k)*f,y=old.position.getY(k)*f;
        ps.push(x,y,0);ns.push(0,0,1);uv.push((x/R+1)*.5,(y/R+1)*.5);
        rgba.push(...(row?capFinish.edge:capFinish.plain));
        if(i<count-1){
          const a=1+i,b=a+count;
          if(!row)idx.push(0,a,a+1);else idx.push(a,b,a+1,b,b+1,a+1);
        }
      }
      geo.setAttribute('position',new T.Float32BufferAttribute(ps,3));geo.setAttribute('normal',new T.Float32BufferAttribute(ns,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4));geo.setIndex(idx);
      return geo;
    }
    const liquidTopGeo=liquidSurface();
    function block(p,w,h,d,m,x,y,z){const n=mesh(p,cube,m,x,y,z);n.scale.set(w,h,d);return n;}
    function footPad(p,w,d,m,x,top,z,parentY=0){
      // Preserve the original top mating face and footprint; add material
      // only underneath it. The receiver's parent feet are yawed, never
      // tilted, and the actual pulled cup retains the same vertical datum.
      const h=top+parentY-SOLE_Y;
      return block(p,w,h,d,m,x,top-h*.5,z);
    }
    function face(p,w,h,m,x,y,z){const n=mesh(p,quad,m,x,y,z);n.scale.set(w,h,1);return n;}
    function rod(p,r,h,m,x,y,z){const n=mesh(p,drum,m,x,y,z);n.scale.set(r,h,r);return n;}
    function ball(p,r,m,x,y,z){const n=mesh(p,shapeSphere,m,x,y,z);n.scale.setScalar(r);return n;}
    function ring(p,r,t,m,x,y,z){
      const k=r+':'+t;
      if(!rings.has(k))rings.set(k,own(new T.TorusGeometry(r,t,12,96)));
      const n=mesh(p,rings.get(k),m,x,y,z);n.rotation.x=-HALF;return n;
    }
    function spun(profile){return own(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),112));}
    function tube(p,m,pts,r,segments=32){
      const k=new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q)));
      return mesh(p,own(new T.TubeGeometry(k,segments,r,10,false)),m);
    }
    const cupRim=Z+H+.50;
    const rimWall=[R+.137,cupRim-.12],heelWall=[R+.114,Z-.079];
    // The two vessels each have one continuous physical shell. Keep the
    // calibrated interior and existing exterior from the heel to the rolled
    // rim; join the old tapered heel to the flat transparent floor without
    // a second closed wall running through it. The two appearance regions
    // share the same boundary positions and normals, but no hidden faces.
    const cupProfile=[[0,Z-.30],[R-.032,Z-.30],[R+.008,Z-.264],[R+.072,Z-.206],
      heelWall,rimWall,[R+.13,cupRim-.045],[R+.096,cupRim+.012],
      [R+.035,cupRim-.031],[R,cupRim-.10],[R,Z],[0,Z]],
      wholeCup=new T.LatheGeometry(cupProfile.map(([r,y])=>new T.Vector2(r,y)),112);
    function cupPart(rows){
      const count=cupProfile.length,segments=wholeCup.parameters.segments,
        mapping=new Map(),part=new T.BufferGeometry(),indices=[];
      for(let j=0;j<=segments;j++)for(const row of rows)
        mapping.set(j*count+row,mapping.size);
      for(const [name,a] of Object.entries(wholeCup.attributes)){
        const values=new a.array.constructor(mapping.size*a.itemSize);
        for(const [source,target] of mapping)for(let k=0;k<a.itemSize;k++)
          values[target*a.itemSize+k]=a.array[source*a.itemSize+k];
        part.setAttribute(name,new T.BufferAttribute(values,a.itemSize,a.normalized));
      }
      const src=wholeCup.index.array;
      for(let i=0;i<src.length;i+=3){
        const a=mapping.get(src[i]),b=mapping.get(src[i+1]),c=mapping.get(src[i+2]);
        if(a!==undefined&&b!==undefined&&c!==undefined)indices.push(a,b,c);
      }
      part.setIndex(indices);
      part.parameters={segments,points:rows.map(i=>wholeCup.parameters.points[i])};
      return own(part);
    }
    const beaker=cupPart([2,3,4,5,6,7,8,9,10]),
      bottom=cupPart([0,1,2,10,11]);
    wholeCup.dispose();
    // The original continuous cup already owns its rolled mouth and heel.
    // Polish the actual glass surface at the old accents' heights, without
    // placing another transparent volume inside the glass or open mouth.
    // The wall's narrow heel band lies between lathe rows, so interpolate
    // physical local height rather than making extra geometry.
    const beakerGlaze=own(glass.clone());
    beakerGlaze.customProgramCacheKey=()=> 'filtration-beaker-surface-polish-v1';
    beakerGlaze.onBeforeCompile=shader=>{
      shader.uniforms.filtrationRimY={value:cupRim-.044};
      shader.uniforms.filtrationHeelY={value:Z-.143};
      shader.uniforms.filtrationPolishAlpha={value:polished.opacity};
      shader.vertexShader=shader.vertexShader
        .replace('#include <common>','#include <common>\nvarying float vFiltrationGlassY;')
        .replace('#include <begin_vertex>','#include <begin_vertex>\nvFiltrationGlassY = position.y;');
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <common>','#include <common>\nvarying float vFiltrationGlassY;\nuniform float filtrationRimY;\nuniform float filtrationHeelY;\nuniform float filtrationPolishAlpha;')
        .replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n'
          +'float rimPolish = 1.0-smoothstep(0.023,0.061,abs(vFiltrationGlassY-filtrationRimY));\n'
          +'float heelPolish = 1.0-smoothstep(0.007,0.023,abs(vFiltrationGlassY-filtrationHeelY));\n'
          +'diffuseColor.a = mix(diffuseColor.a,filtrationPolishAlpha,max(rimPolish,heelPolish));');
    };
    // Real beakers measure volume. This pair deliberately shares a relative
    // liquid-mass scale: the model counts water + dissolved salt, not mineral.
    // Print directly on the existing tapered outer faces; no camera-facing
    // text, mass HUD, extra beaker, or opaque backing behind the liquid.
    const scaleLo=Z-.066,scaleHi=level(CAP)+.36,scaleSweep=.565;
    const massScaleTexture=texture(256,1024,(c,w,h)=>{
      const row=g=>h*(scaleHi-level(g))/(scaleHi-scaleLo);
      const ink='#214d51',guide='#376668';
      c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';
      c.font='700 43px '+font;c.fillText('模型液相 / g',w*.505,21,w*.975);
      for(let g=0;g<=CAP;g+=40){
        const y=row(g),major=g%80===0;
        c.fillStyle=major?ink:guide;
        c.fillRect(w*(major?.653:.787),y-(major?3:2),w*(major?.315:.181),major?6:4);
        if(major){
          c.textAlign='right';c.textBaseline=g===0?'bottom':'middle';c.font='700 72px '+digit;
          c.fillText(String(g),w*.615,g===0?y+3:g===CAP?y+6:y,w*.61);
        }
      }
    });
    massScaleTexture.generateMipmaps=true;massScaleTexture.minFilter=T.LinearMipmapLinearFilter;
    const scaleMat=flat(0xffffff,{map:massScaleTexture,transparent:true,depthWrite:false,side:T.FrontSide});
    function scaleSurface(theta) {
      const step=TAU/beaker.parameters.segments,lo=theta-.81*scaleSweep,hi=lo+scaleSweep;
      // Include every original lathe seam. Matching the chord plane rather
      // than a smooth mathematical cylinder avoids ink clipping into facets.
      const angles=[lo];for(let k=Math.floor(lo/step)+1;k*step<hi-1e-10;k++)angles.push(k*step);
      angles.push(hi);
      const pos=[],uv=[],indices=[];
      for(let i=0;i<angles.length;i++){
        const a=angles[i],mid=(Math.floor(a/step)+.5)*step;
        for(const y of [scaleLo,scaleHi]){
          const radius=heelWall[0]+(rimWall[0]-heelWall[0])*(y-heelWall[1])/(rimWall[1]-heelWall[1]);
          const r=radius*Math.cos(step/2)/Math.cos(a-mid)+.0016;
          pos.push(r*Math.sin(a),y,r*Math.cos(a));uv.push((a-lo)/scaleSweep,y===scaleLo?0:1);
        }
        const j=2*i;if(i+1<angles.length)indices.push(j,j+2,j+1,j+2,j+3,j+1);
      }
      const geom=own(new T.BufferGeometry());
      geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geom.setIndex(indices);geom.computeVertexNormals();return geom;
    }
    const scaleFront=scaleSurface(-.57),scaleBack=scaleSurface(PI+.57);
    const paperHem=[PP+.023,PAPER_TOP-.018],paperShoulder=[.131,PAPER_BOTTOM+.014];
    const paperBackRadius=y=>paperShoulder[0]+(paperHem[0]-paperShoulder[0])*(y-paperShoulder[1])/(paperHem[1]-paperShoulder[1]);
    const seatLow=6.72,seatHigh=9.46;
    // Seat the original paper along its working flank. Keep relief at the
    // folded tip and mouth; the glass exterior and open bore do not move.
    const outerFunnelFlare=[2.952,TOP-.135],outerFunnelHeel=[.376,NECK+.19];
    const coneGlass=spun([[.109,EXIT],[.109,NECK-.16],[.205,NECK+.13],[.28,NECK+.27],
      [paperBackRadius(seatLow),seatLow],[paperBackRadius(seatHigh),seatHigh],[2.83,TOP-.04],[2.859,TOP+.015],
      [2.928,TOP+.027],[2.987,TOP-.022],outerFunnelFlare,outerFunnelHeel,[.258,NECK-.055],
      [.226,NECK-.209],[.208,EXIT-.036],[.161,EXIT-.063],[.109,EXIT]]);
    const paperProfile=[[0,PAPER_BOTTOM],[.089,PAPER_BOTTOM+.037],[PP,PAPER_TOP],paperHem,
      paperShoulder,[.072,PAPER_BOTTOM-.029],[0,PAPER_BOTTOM-.033],[0,PAPER_BOTTOM]];
    const paper=spun(paperProfile);
    const rig=group(scene,'filtration-instrument'),fixtures=group(rig,'glassware-support'),
      funnel=group(rig,'funnel',F),def=group(funnel,'retained-mineral-filter'),ledger=group(scene,'component-captions');
    // The lathe already has a continuous thick rolled mouth and hollow
    // outlet. Give those very glass surfaces a polished edge, rather than
    // embedding a second toroidal solid inside the glass or open mouth.
    // Keep the body alpha exactly as before; only the existing edge profile
    // carries the stronger polish, fading to the unchanged transparent wall.
    const funnelGlass=own(glass.clone()),glassPos=coneGlass.attributes.position,glassColor=[];
    funnelGlass.vertexColors=true;funnelGlass.opacity=polished.opacity;
    for(let i=0;i<glassPos.count;i++){
      const y=glassPos.getY(i);
      const mouth=clamp((y-(TOP-.135))/.162,0,1),outlet=clamp((EXIT+.18-y)/.243,0,1);
      const a=(glass.opacity+(funnelGlass.opacity-glass.opacity)*Math.max(mouth,outlet))/funnelGlass.opacity;
      glassColor.push(1,1,1,a);
    }
    coneGlass.setAttribute('color',new T.Float32BufferAttribute(glassColor,4));
    const funnelBody=mesh(funnel,coneGlass,funnelGlass);funnelBody.name='thick-glass-funnel';funnelBody.renderOrder=6;
    funnelBody.userData={openAtTop:true,hollowStem:true,glassShell:true,glassOuterLipRadius:2.987,glassInnerLipRadius:2.86,
      mouthHeight:TOP,stemExit:EXIT};
    const inner=mesh(funnel,paper,filterPaper);inner.name='paper-cone';inner.userData={insideGlass:true,cone:true,retainsOnlyModelOversize:true};
    // The bottom and conical inner faces are real lathe facets, not the
    // ideal cone used by the teaching model. Use their upward normals to
    // seat the finished glyphs; they must not hover or cross the fiber.
    const sectorAngle=TAU/paper.parameters.segments,sectorSize=paperProfile.length,
      paperVertices=paper.attributes.position,probe=new T.Vector3();
    const paperFacets=Array.from({length:paper.parameters.segments},(_,i)=>{
      const v=(sector,ring)=>new T.Vector3().fromBufferAttribute(paperVertices,sector*sectorSize+ring);
      const facet=j=>{
        const p=new T.Plane().setFromCoplanarPoints(v(i,j),v(i,j+1),v(i+1,j+1));
        return p.normal.y<0?p.negate():p;
      };
      const a=(i+.5)*sectorAngle,s=Math.sin(a),c=Math.cos(a),join=v(i,1);
      return {bottom:facet(0),wall:facet(1),s,c,breakAt:join.x*s+join.z*c};
    });
    function paperSupport(geometry,matrix){
      let y=-Infinity;
      const vertices=geometry.attributes.position;
      for(let i=0;i<vertices.count;i++){
        probe.fromBufferAttribute(vertices,i).applyMatrix4(matrix);
        const a=(Math.atan2(probe.x,probe.z)+TAU)%TAU;
        const f=paperFacets[Math.min(paperFacets.length-1,Math.floor(a/sectorAngle))];
        const p=probe.x*f.s+probe.z*f.c<=f.breakAt?f.bottom:f.wall;
        // Descend along gravity until the nearest vertex is just above its
        // supporting triangle. Upward offsets are only a render seam, not
        // a physical particle size or a claimed quantity of residue.
        y=Math.max(y,(.001-p.distanceToPoint(probe))/p.normal.y);
      }
      return y;
    }
    // Each fold follows one real paper facet. Its edges meet the paper;
    // the tapered ridge stays inside the .001 render seam under the solids.
    for(const theta of [.43,.72,2.83,3.14,4.79]){
      const {wall,s,c}=paperFacets[Math.floor(theta/sectorAngle)],points=[],indices=[],
        tangent=new T.Vector3(c,0,-s),slope=-(wall.normal.x*s+wall.normal.z*c);
      for(const [y,lift] of [[PAPER_BOTTOM+.25,0],[PAPER_BOTTOM+.55,.00055],[PAPER_TOP-.22,.00055],[PAPER_TOP-.12,0]]){
        const r=wall.distanceToPoint(probe.set(0,y,0))/slope,w=Math.min(.013,.95*r*Math.tan(sectorAngle*.5)),
          p=new T.Vector3(r*s,y,r*c),i=points.length;
        points.push(p.clone().addScaledVector(tangent,-w),p.clone().addScaledVector(wall.normal,lift),p.addScaledVector(tangent,w));
        if(i)for(const j of [i-3,i-2])indices.push(j,j+3,j+1,j+1,j+3,j+4);
      }
      const fold=own(new T.BufferGeometry().setFromPoints(points).setIndex(indices));
      fold.computeVertexNormals();mesh(funnel,fold,pleatMat).name='paper-pleat';
    }
    // This flat stipple is a presence cue, never another .45 g particle.
    // It shares the real liquid or fibre rather than floating in the air.
    const traceMap=texture(128,128,(c,w,h)=>{
      const field=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.46);
      field.addColorStop(0,'rgba(116,74,42,.69)');field.addColorStop(.47,'rgba(131,91,55,.42)');
      field.addColorStop(1,'rgba(163,109,44,0)');
      c.fillStyle=field;c.fillRect(0,0,w,h);
      for(let j=0;j<138;j++){
        const radius=w*.43*Math.sqrt(noise(j,94)),theta=TAU*noise(j,95),x=w*.5+radius*Math.cos(theta),z=h*.5+radius*Math.sin(theta);
        c.fillStyle=j%3?'rgba(101,61,38,.62)':'rgba(230,182,94,.56)';
        c.beginPath();c.arc(x,z,1.2+noise(j,96)*1.9,0,TAU);c.fill();
      }
    });
    const traceInk=flat('#fff',{map:traceMap,...transp,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),
      suspendedInk=own(new T.SpriteMaterial({map:traceMap,transparent:true,opacity:.83,depthWrite:false})),
      tracePlane=own(new T.PlaneGeometry(1.36,1.36,24,24).rotateX(-HALF));
    function makeTrace(parent,region){
      const onPaper=region==='filter',geo=onPaper?own(tracePlane.clone()):tracePlane;
      if(onPaper){
        const a=geo.attributes.position;
        for(let i=0;i<a.count;i++){
          const x=a.getX(i)+.74,z=a.getZ(i)+.71,theta=(Math.atan2(x,z)+TAU)%TAU;
          const f=paperFacets[Math.min(paperFacets.length-1,Math.floor(theta/sectorAngle))];
          const p=x*f.s+z*f.c<=f.breakAt?f.bottom:f.wall;
          a.setXYZ(i,x,(.002-p.distanceToPoint(probe.set(x,0,z)))/p.normal.y,z);
        }
        a.needsUpdate=true;geo.computeVertexNormals();
      }
      const n=onPaper?mesh(parent,geo,traceInk):put(parent,new T.Sprite(suspendedInk),.63,0,.55);
      n.name='trace-mineral-'+region;n.renderOrder=7;n.visible=false;
      n.userData={conveysPresenceOnly:true,noExtraMass:true,noParticleCount:true};
      return n;
    }
    const filterTrace=makeTrace(funnel,'filter');
    let visibleFilterGrains=0;
    const dropRadius=.074,dropHalfHeight=.115,visualCyclesPerPercent=.184,flight=.835;
    const drip=ball(funnel,dropRadius,dropMat,0,EXIT-dropHalfHeight,0);
    drip.name='transfer-drop-symbol';drip.renderOrder=9;
    drip.scale.set(dropRadius,dropHalfHeight,dropRadius);drip.visible=false;
    let dropOrigin=null,dropClock=null,showMissedContact=false;
    function placeDrip(active,p,y){
      drip.visible=active;
      if(!active){dropOrigin=dropClock=null;showMissedContact=false;return null;}
      if(dropOrigin===null||(p-dropOrigin)*visualCyclesPerPercent<dropClock){
        dropOrigin=p;dropClock=null;showMissedContact=false;
      }
      const clock=(p-dropOrigin)*visualCyclesPerPercent,phase=clock%1;
      // At slow paint cadence the complete contact window can be skipped.
      // Show that latest contact only once, at *this* flask's liquid plane.
      if(clock!==dropClock)showMissedContact=dropClock!==null&&phase<flight&&
        Math.floor(clock-flight)>Math.floor(dropClock-flight);
      dropClock=clock;
      const age=showMissedContact?flight:phase,time=Math.min(age/flight,1);
      const size=1-clamp((age-flight)/(1-flight),0,1),half=dropHalfHeight*size;
      const start=EXIT-dropHalfHeight,arrival=y+half;
      // The profile remains centred on the real open funnel; visits to
      // another angle at an unchanged observation keep the same drop pose.
      drip.position.y=start+(arrival-start)*time*time;
      drip.scale.set(dropRadius*size,half,dropRadius*size);
      return age;
    }
    // Cast shoes bridge the uprights to their existing feet. The rounded
    // web is low and open-sided so the underside of each cup stays visible.
    function casting(points){
      const section=new T.Shape(),n=points.length;
      for(let i=0;i<n;i++){
        const [x,z]=points[i],[a,b]=points[(i+n-1)%n],[c,d]=points[(i+1)%n];
        const u=x+.14*(a-x),v=z+.14*(b-z);
        if(i===0)section.moveTo(u,v);else section.lineTo(u,v);
        section.quadraticCurveTo(x,z,x+.14*(c-x),z+.14*(d-z));
      }
      section.closePath();
      return own(new T.ExtrudeGeometry(section,{depth:.14,bevelThickness:.014,bevelSize:.012,
        bevelSegments:2,curveSegments:5}).rotateX(HALF));
    }
    const shoe=casting([[-.146,.384],[.146,.384],[.17,-.088],[.087,-.17],[-.087,-.17],[-.17,-.088]]);
    function claspSaddle(y){
      // Clip only the buried part of the original 12-sided cross-section.
      // The same flare profile and 112 lathe facets give a continuous
      // mating face, rather than a larger round clamp hanging in air.
      const [lo,hi]=[outerFunnelHeel,outerFunnelFlare],
        wall=h=>lo[0]+(hi[0]-lo[0])*(h-lo[1])/(hi[1]-lo[1]),
        source=Array.from({length:12},(_,i)=>{
          const a=i*TAU/12;return [1.435+.065*Math.cos(a),y+.065*Math.sin(a)];
        }),profile=[],cut=[];
      for(let i=0;i<source.length;i++){
        const a=source[i],b=source[(i+1)%source.length],d=a[0]-wall(a[1]),e=b[0]-wall(b[1]);
        if(d>=0)profile.push(a);
        if((d>=0)!==(e>=0)){
          const height=a[1]+(b[1]-a[1])*d/(d-e),p=[wall(height),height];
          cut.push(p);profile.push(p);
        }
      }
      // Put the lathe's profile seam on the straight hidden mating face,
      // keeping the unchanged exposed rounded section smoothly shaded.
      const seat=profile.findIndex((a,i)=>cut.includes(a)&&cut.includes(profile[(i+1)%profile.length]));
      if(seat<0)return spun([...profile,profile[0]]);
      const a=profile[seat],b=profile[(seat+1)%profile.length],y0=(a[1]+b[1])*.5,start=[wall(y0),y0];
      return spun([start,...profile.slice(seat+1),...profile.slice(0,seat+1),start]);
    }
    grpSupport();
    function grpSupport(){
      const stand=group(fixtures,'funnel-rack',4.90,0,-.62);
      rod(stand,.143,9.18,frame,0,4.48,0);
      rod(stand,.234,.223,dark,0,9.08,0);rod(stand,.238,.30,dark,0,.106,0);
      for(const [x,z] of [[.62,.91],[.56,-.87],[-.61,-.56]]){
        // The rear-left shoe formerly passed through the docked receiver
        // ring. Keep its outer toe and all three load paths; shorten only
        // the two overhanging inner ends, outside the casting's bearing.
        const inset=x<0?.26:0;
        block(stand,1.32-inset,.228,.51,bright,x+inset*.5,-.121,z);
        footPad(stand,1.25-inset,.47,dark,x+inset*.5,-.207,z);
      }
      const web=casting([[.070,.91],[.425,.91],[.175,.052],[.47,-.77],[.16,-.90],
        [-.045,-.309],[-.455,-.656],[-.678,-.408],[-.18,.106]]);
      mesh(stand,web,frame,0,.031,0).name='funnel-rack-spider';
      const level=7.68;
      rod(stand,.255,.48,bronze,0,level,.0);
      tube(fixtures,frame,[[4.90,level,-.62],[4.28,level,-.62],[3.74,level,-.46],[3.095,level,-.20]],.094,26);
      mesh(funnel,claspSaddle(level),frame).name='open-funnel-clasp';
      const knob=ball(stand,.136,bronze,.228,level,-.09);knob.scale.z*=1.20;
      return stand;
    }
    // A classroom go/no-go demonstrator, carried by the existing upright.
    // The interchangeable equal-diameter plug and ideal pore are NOT another mineral
    // sample or a hole punched into the working filter paper. The two share
    // one linear enlargement; the exact solver decides the equality case.
    const gaugeStand=group(fixtures.getObjectByName('funnel-rack'),'calibrated-gauge-assembly'),
      gaugeFaces=[],inspectionEnvelope=[];
    const poreComparator=(()=>{
      const stand=gaugeStand,tilt=.68,outer=.83,faceY=.079,ref=.57,segments=72,
        rack=group(stand,'ideal-pore-comparator',0,4.12,1.49);
      rack.rotation.x=tilt;
      sleeve(stand,'pore-comparator-pole-clamp',.143,.205,.13,dark,4.60);
      const seatX=0,seatY=4.12+.77*Math.sin(tilt),seatZ=1.49-.77*Math.cos(tilt);
      tube(stand,frame,[[0,4.60,.19],[0,4.60,.43],[seatX,seatY,seatZ]],.062,12).name='pore-comparator-bracket';
      // Reflect only the opening: the fixed rim and mount never scale.
      const style=[[ref,-faceY],[outer-.024,-faceY],[outer,-faceY+.021],
        [outer,faceY-.021],[outer-.024,faceY],[ref,faceY],[ref,-faceY]],
        profile=style.map(([a,b])=>new T.Vector2(a,b)),
        boreGeo=own(new T.LatheGeometry(profile,segments)),bore=mesh(rack,boreGeo,enamel('#e3d6ab',.17));
      bore.name='ideal-pore-through-gauge';
      const halfSleeve=.091,guideY=.77;
      sleeve(rack,'diameter-plug-guide',.052,.107,halfSleeve,dark,guideY);
      // Keep the fixed guide housing and its stop face. A fitted insert
      // stays concentric with the existing interchangeable thin shaft.
      const guideSegments=112,entry=.0028,linerRows=[
        [.041,-halfSleeve],[.052,-halfSleeve],[.052,halfSleeve],
        [.041,halfSleeve],[.0382,halfSleeve-.007],
        [.0382,-halfSleeve+.007],[.041,-halfSleeve]
      ],linerGeo=own(new T.LatheGeometry(linerRows.map(p=>new T.Vector2(...p)),guideSegments));
      mesh(rack,linerGeo,bright,0,guideY,0).name='diameter-plug-centering-bushing';
      tube(rack,frame,[[outer-.038,0,0],[outer+.075,.16,0],[outer+.084,.54,0],
        [outer-.05,.70,0],[.33,guideY,0],[.103,guideY,0]],.046,24).name='diameter-plug-yoke';
      const plunger=group(rack,'batch-a-diameter-plunger'),plug=mesh(plunger,
        own(new T.CylinderGeometry(1,1,.231,segments)),enamel('#b66e38',.17),0,.1155,0);
      plug.name='batch-a-matching-plug';
      const shaft=rod(plunger,.036,1.330,bright,0,.896,0);
      shaft.name='diameter-plug-bar';
      const stop=rod(plunger,.097,.102,bronze,0,1.555,0);stop.name='diameter-plug-thumb-stop';
      // The on-instrument inscription identifies the analogy even when
      // someone photographs the instrument without the rest of the page.
      // Lower the whole collar below the projected rim and turn it on the
      // post so the receiver clears its left edge in the opening view.
      // A taller face gives a larger physical target. Its reference length
      // stays at 2 * ref; match the artwork's aspect to the new enamel.
      const plate=group(stand,'pore-comparator-plate-mount',0,2.22,0),plateH=.72;
      plate.rotation.y=PI/10;
      sleeve(plate,'comparative-plate-clamp',.143,.224,.10,dark);
      const labelBase=block(plate,1.92,plateH+.04,.080,dark,0,0,.223);
      labelBase.name='pore-comparator-tally-plate';
      const legends=texture(384,150),label=face(plate,1.84,plateH,flat(0xffffff,{map:legends}),0,0,.264);
      label.name='pore-comparator-etched-key';
      gaugeFaces.push(label);
      // Two real rear inscriptions on the existing metal plate, leaving
      // the original centre clamp and upright completely exposed.
      const rearInk=[texture(224,160),texture(224,160)];
      for(const map of [legends,...rearInk]){
        map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;
      }
      for(const [i,x] of [.60,-.60].entries()){
        const mark=face(plate,.618,.490,flat(0xffffff,{map:rearInk[i]}),x,0,.182);
        mark.rotation.y=PI;mark.name=i?'pore-comparator-rear-diameters':'pore-comparator-rear-result';
        gaugeFaces.push(mark);
      }
      // Frozen measuring volume includes both mechanical stops and the nameplate.
      // Frame the same actual rack at every batch, never its current cylinder size.
      // Above the guide only the narrow stem and thumb stop can travel.
      // Include the upright collars and connecting arm in oblique views.
      for(const [node,X,Y,Z] of [[rack,[-.95,.98],[-.70,.88],[-.85,.85]],
        [rack,[-.11,.11],[.86,1.71],[-.11,.11]],
        [stand,[-.23,.23],[plate.position.y-.11,4.74],[-.23,.23]],
        [stand,[-.07,.07],[4.53,4.68],[.18,.90]],
        [plate,[-.98,.98],[-plateH/2-.06,plateH/2+.06],[.17,.32]]]){
        for(const x of X)for(const y of Y)for(const z of Z)
          inspectionEnvelope.push(node.localToWorld(new T.Vector3(x,y,z)));
      }
      let previous='';
      const labelVal=x=>x.length<=5?x:'≈'+Number(x).toFixed(3);
      return (q,show,id)=>{
        // This is a removable comparison aid, not a fourth material stock.
        // A clear salt-only lesson or deliberate particle hide stays clear.
        stand.visible=show&&q.initial.containsParticles;
        if(!stand.visible)return;
        const chosen=q.batches.find(b=>b.id===id),sample=chosen||q.batches[0],
          poreText=q.paramsExact.pore,grainText=sample.diameterExact;
        // Preserve the original A close-to-sieve illustration in the overview.
        // A/B/C inspection instead keeps the same bore, distance and engraving
        // across all three samples, even when batch C is much larger than A.
        const limit=chosen?Math.max(.10,q.params.pore,...q.params.diameters):Math.max(.10,q.params.pore,sample.diameter),
          key=[chosen?.id||'overview',poreText,grainText,limit].join(';');
        if(key===previous)return;previous=key;
        plunger.name='batch-'+sample.id+'-diameter-plunger';plug.name='batch-'+sample.id+'-matching-plug';
        const k=ref/limit,r=q.params.pore*k,g=sample.diameter*k,position=boreGeo.attributes.position;
        for(let j=0;j<=segments;j++){
          const th=j*TAU/segments,x=r*Math.sin(th),z=r*Math.cos(th),i=j*style.length;
          for(const row of [0,5,6])position.setXYZ(i+row,x,style[row][1],z);
        }
        position.needsUpdate=true;
        // The inner cylinder, axial normals and all outer bevels keep
        // their direction. No frame-by-frame tessellation or texture repaint.
        plug.scale.set(g,1,g);plunger.position.y=sample.passes?(guideY+halfSleeve)-(1.555-.051):faceY;
        const sh=Math.min(.036,g*.49,r*.43);shaft.scale.x=shaft.scale.z=sh;
        // Fit the sleeve to this shaft, not to the calibrated teaching bore.
        // Retain the original outer ring, axial faces and thumb-stop travel.
        const linerInner=sh+Math.min(.0035,Math.max(.00065,sh*.10)),
          linerPosition=linerGeo.attributes.position;
        for(let j=0;j<=guideSegments;j++){
          const th=j*TAU/guideSegments,si=Math.sin(th),co=Math.cos(th),i=j*linerRows.length;
          for(const k of [0,3,4,5,6]){
            const rad=linerInner+([0,3,6].includes(k)?entry:0);
            linerPosition.setXYZ(i+k,rad*si,linerRows[k][1],rad*co);
          }
        }
        linerPosition.needsUpdate=true;
        const c=legends.image.getContext('2d');
        c.fillStyle='#25463f';c.fillRect(0,0,384,150);
        const heading=chosen?sample.id.toUpperCase()+' 批 · '+({smaller:'小于孔，通过',equal:'等孔径，截留',larger:'大于孔，截留'})[sample.relation]:'A 批等径量规';
        text(c,heading,192,26,37,'#fff8dc',366);
        text(c,'粒 '+labelVal(grainText)+'  /  孔 '+labelVal(poreText)+' mm',192,76,34,'#f5df9b',368,digit);
        // Tick separation is a real 2*ref on the 1.84-unit nameplate.
        // Its number follows magnification; different pairs must not be
        // mistaken for absolute sizes at a fixed microscope setting.
        const half=384*ref/1.84,left=192-half,right=192+half;
        c.fillStyle='#d4e8d4';c.fillRect(left,124,192-53-left,3);
        c.fillRect(192+53,124,right-192-53,3);
        for(const x of [left,right])c.fillRect(x-1,114,2,23);
        text(c,labelVal(String(limit))+' mm',192,125,25,'#d4e8d4',100,digit);
        legends.needsUpdate=true;
        const [relationInk,diameterInk]=rearInk.map(t=>t.image.getContext('2d'));
        for(const k of [relationInk,diameterInk]){k.fillStyle='#25463f';k.fillRect(0,0,224,160);}
        text(relationInk,sample.id.toUpperCase()+' 批',112,27,49,'#fff8dc',202);
        text(relationInk,chosen?({smaller:'小于孔',equal:'等孔径',larger:'大于孔'})[sample.relation]:'等径量规',112,81,43,'#d4e8d4',202);
        text(relationInk,chosen?(sample.passes?'通过':'截留'):'',112,134,42,'#f5df9b',202);
        text(diameterInk,'粒 '+labelVal(grainText),112,32,43,'#fff8dc',204,digit);
        text(diameterInk,'孔 '+labelVal(poreText),112,89,43,'#f5df9b',204,digit);
        text(diameterInk,'mm',112,137,36,'#d4e8d4',180,digit);
        rearInk.forEach(t=>t.needsUpdate=true);
      };
    })();
    const sphere=shapeSphere,shapes={a:sphere,b:own(new T.ConeGeometry(.94,1.61,5)),c:own(new T.IcosahedronGeometry(1,0))};
    const grainMat=Object.fromEntries(Object.entries(types).map(([id,p])=>[id,matte(p.color,{shininess:13,specular:'#c6ba94'})]));
    const dummy=new T.Object3D(),check=new T.Matrix4();
    // One stable, camera-independent set of liquid sites for both cups.
    // Three interleaved lattices give 36 places per batch. Neighbouring
    // centres are at least .36 - .018√2 apart, enough for the largest cone
    // beside a round marker (.147 × 2.25); cones are never neighbours.
    const cupSites=[[],[],[]],cs=Math.cos(.23),sn=Math.sin(.23);
    for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++){
      const x=.36*(i+j*.5),z=.18*Math.sqrt(3)*j,r=Math.hypot(x,z);
      if(!r||r>1.93)continue;
      const n=(j+6)*13+i+6,u=x+(noise(n,61)-.5)*.018,v=z+(noise(n,67)-.5)*.018;
      cupSites[(i-j+12)%3].push({x:cs*u-sn*v,z:sn*u+cs*v,key:noise(n,73)});
    }
    for(const sites of cupSites)sites.sort((a,b)=>a.key-b.key);
    // Only the source cup has an intake. Keep the working rim/beaker lattice
    // everywhere else. Four conflicting slots and one neighboring slot fit
    // on the far side of the entrance plane, leaving the approach to the
    // real opening unobstructed by these markers at any facing camera angle.
    // Slots are fixed for every particle size, water level, pore and view.
    const feedSlotOverrides=[
      [[20,1.794,.771]],
      [[7,1.577,-1.145],[28,1.392,1.292]],
      [[21,1.289,-.032],[29,1.960,.107]]
    ];
    const feedSites=cupSites.map((sites,ix)=>{
      const packed=sites.slice();
      for(const [slot,x,z] of feedSlotOverrides[ix])packed[slot]={x,z};
      return packed;
    });
    function minerals(holder,region,climb){
      const Hs=Object.fromEntries(Object.entries(types).map(([id,type])=>{
        const o=own(put(holder,new T.InstancedMesh(shapes[id],grainMat[id],MAX)));
        o.count=0;o.frustumCulled=false;o.name=region+'-sand-'+id;
        o.boundingSphere=new T.Sphere(new T.Vector3(0,climb?7.8:2.3,0),6);
        return[id,o];
      }));
      const seats=climb?Object.fromEntries(Object.keys(Hs).map(id=>[id,{size:null,index:null,y:[]}])):null;
      function set(batches,waterline,show){
        holder.visible=show;
        let rendered=0;
        for(const [ix,q] of batches.entries()){
          const a=Hs[q.id],grams=q[region],n=pebbleCount(q.exact?.[region]??grams),natural=radius(q.diameter),depth=waterline-Z,
            shapeRadius=q.id==='b'?1.25:1,
            size=climb?natural:Math.min(natural,depth*.31/shapeRadius),
            envelope=size*shapeRadius,count=show&&(climb||depth>.029)?n:0;
          a.count=count;a.visible=count>0;rendered+=count;
          a.userData={batch:q.id,diameterMm:q.diameter,massG:grams,region,count,schematic:true,
            symbol:types[q.id].symbol,belowVisibleDepth:show&&n>0&&!climb&&depth<=.029,represents:'insoluble-mineral',notDissolvedSalt:true,gramsPerCompleteMarker:UNIT};
          const seat=seats?.[q.id];
          if(seat&&(seat.size!==size||seat.index!==ix)){seat.size=size;seat.index=ix;seat.y.length=0;}
          for(let i=0;i<count;i++){
            if(climb){
              const site=residueSites[i*3+ix];
              dummy.position.set(site.x,0,site.z);
            }else{
              const site=(region==='feed'?feedSites:cupSites)[ix][i],lo=Z+envelope+.004,hi=waterline-envelope-.004,
                y=lo+Math.max(0,hi-lo)*(.042+.64*noise(i,44,ix));
              dummy.position.set(site.x,y,site.z);
            }
            dummy.scale.setScalar(size);dummy.rotation.set(noise(i,1,ix)*TAU,noise(i,2,ix)*TAU,noise(i,3,ix)*TAU);
            if(seat){
              if(seat.y[i]===undefined){dummy.updateMatrix();seat.y[i]=paperSupport(a.geometry,dummy.matrix);}
              dummy.position.y=seat.y[i];
            }
            dummy.updateMatrix();check.copy(dummy.matrix);a.setMatrixAt(i,check);
          }
          a.instanceMatrix.needsUpdate=true;
        }
        return rendered;
      }
      return {set};
    }
    // Give each schematic residue marker a fixed place on the paper.
    // The jittered packing keeps the largest two marker envelopes disjoint
    // without encoding a real pore pattern, grain count or new physics.
    const residueSites=[];
    const spacing=.412, row=spacing*Math.sqrt(3)*.5, rotation=.37,
      cos=Math.cos(rotation),sin=Math.sin(rotation);
    for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++){
      const x=(i+(j&1)*.5)*spacing,z=j*row,r=Math.hypot(x,z);
      if(r<.17||r>PP-.34)continue;
      const n=(j+6)*13+i+6;
      const u=x+(noise(n,63)-.5)*.027,v=z+(noise(n,71)-.5)*.027;
      residueSites.push({x:cos*u-sin*v,z:sin*u+cos*v,key:noise(n,79)});
    }
    residueSites.sort((a,b)=>a.key-b.key);
    const paperParticles=minerals(def,'filter',true);
    const shade=face(fixtures,13.2,7.10,shadowInk,-.80,-.322,0);shade.name='soft-background-shadow';
    shade.rotation.x=-HALF;shade.renderOrder=-20;
    function beakerAssembly(id,x,y,region){
      const g=group(rig,'cup-'+id,x,y,0),shells=group(g,'glass-'+id),waterGroup=group(g,'liquid-'+id),
        contents=group(g,'visible-minerals-'+id);
      const glassN=mesh(shells,beaker,beakerGlaze);glassN.name='beaker-wall-'+id;glassN.renderOrder=10;
      const base=mesh(shells,bottom,clearBase);base.name='clear-bottom-'+id;base.renderOrder=8;
      const side=liquidSide(),v=mesh(waterGroup,side.geo,sideFinish.m);v.name='liquid-volume-'+id;v.renderOrder=4;
      const top=mesh(waterGroup,liquidTopGeo,capFinish.m);top.rotation.x=-HALF;top.name='water-plane-'+id;top.renderOrder=5;
      const bottomWater=mesh(waterGroup,liquidCap,water,0,Z,0);bottomWater.rotation.x=-HALF;bottomWater.renderOrder=4;
      for(const [side,geo] of [['front',scaleFront],['back',scaleBack]]){
        const ink=mesh(shells,geo,scaleMat);ink.name='model-liquid-scale-'+id+'-'+side;ink.renderOrder=12;
      }
      const band=enamel(colors[region].frame,.19);
      if(id!=='feed')ring(g,R+.043,.027,band,0,Z-.19,0);
      const grains=minerals(contents,region,false),hint=makeTrace(waterGroup,region);
      if(id==='feed'){
        for(const s of [-1,1]){
          const limb=group(fixtures,'raised-cup-rail',x+s*(R+.19),0,-.31);
          rod(limb,.122,SOURCE_Y+.295,frame,0,(SOURCE_Y+.14)*.5,0);
          block(limb,1.25,.208,.53,bright,-s*.30,-.109,.425);
          footPad(limb,1.21,.48,dark,-s*.30,-.2075,.425);
          mesh(limb,shoe,frame,0,.031,0).name='feed-rail-shoe';
          // Join the metal cradle from outside, never through the sealed glass.
          tube(fixtures,frame,[[x+s*(R+.19),SOURCE_Y+.20,-.29],[x+s*(R+.145),SOURCE_Y+.208,-.15],
            [x+s*(R+.092),SOURCE_Y+.24,.12]],.084,21).name='source-cradle-arm-'+(s<0?'left':'right');
        }
        // Flat, open load-bearing lip under the glass base. The outer cheek
        // reaches both raised arms below the glass heel, never through it.
        const lower=Z-.30,seat=spun([[R-.14,lower-.045],[R-.137,lower-.012],[R-.12,lower],
          [R-.032,lower],[R-.019,lower+.005],[R+.006,lower+.015],[R+.056,lower+.034],
          [R+.09,lower+.046],[R+.128,lower+.026],[R+.14,lower-.026],[R+.121,lower-.074],
          [R+.057,lower-.09],[R-.086,lower-.074],[R-.14,lower-.045]].reverse());
        mesh(g,seat,frame).name='source-annular-seat';
      }else{
        // Carry the outer band of the flat glass base to the existing ring.
        // The central sightline toward the liquid through the glass stays open.
        const seat=spun([[R-.151,Z-.318],[R-.142,Z-.334],[R+.027,.032],[R+.067,-.049],
          [R+.137,-.065],[R+.173,-.045],[R+.168,-.002],[R+.113,.014],[R+.064,.105],
          [R-.025,Z-.311],[R-.046,Z-.30],[R-.143,Z-.30],[R-.151,Z-.318]]);
        mesh(g,seat,frame).name='receiver-annular-seat';
        ring(g,R+.13,.074,bright,0,-.025,0);
        ring(g,R+.15,.049,dark,0,-.113,0);
        for(const ang of [.58,2.74,4.60]){
          const feet=group(g,'receiver-side-foot',Math.cos(ang)*(R+.31),-.048,Math.sin(ang)*(R+.31));
          feet.rotation.y=-ang;
          block(feet,.72,.237,.46,bright,0,0,0);
          footPad(feet,.63,.42,dark,.035,-.0955,0,-.048);
        }
      }
      let oldMass=-1,oldQ=null,oldShow=false,nGrains=0;
      function apply(q,batches,show){
        const g1=q.water+q.salt,y=level(g1),h=y-Z;
        if(g1!==oldMass){
          oldMass=g1;
          waterGroup.visible=h>0;v.position.y=Z+h*.5;v.scale.y=h;
          top.position.y=y;if(h>0)side.fill(h);
          waterGroup.userData={waterG:q.water,dissolvedSaltG:q.salt,liquidMassG:g1,height:y,
            wholeVessel:false,relativeMassScaleG:CAP,volumeIsNotMeasured:true};
        }else{
          waterGroup.userData.waterG=q.water;waterGroup.userData.dissolvedSaltG=q.salt;
        }
        g.userData={region,liquidMassG:g1,mineralG:q.mineral,saltG:q.salt,notFitForDrinkingClaim:true};
        if(oldQ!==q||oldShow!==show){oldQ=q;oldShow=show;nGrains=grains.set(batches,y,show);}
        hint.visible=show&&q.containsParticles&&nGrains===0&&h>.004;
        if(hint.visible){
          // Bound the whole view-facing cue by a sphere inside the actual
          // liquid; it never sits as a floating stain on the meniscus.
          const side=Math.min(1.36,.64*h);
          hint.position.y=Z+h*.5;hint.scale.set(side,side,1);
        }
        return hint.visible;
      }
      return {g,apply};
    }
    const upstream=beakerAssembly('feed',S,SOURCE_Y,'feed'),downstream=beakerAssembly('filtrate',F,0,'filtrate');
    // Keep authored receiver identities, not a same-named later substitute.
    const receiverTargets=new Map(['beaker-wall-filtrate','liquid-volume-filtrate'].map(name=>{
      const node=downstream.g.getObjectByName(name);
      return [node,{geometry:node.geometry,material:node.material,parent:node.parent}];
    }));
    // A short pull on the receiver's actual metal carrier exposes the same
    // sample beside the filter. Both ends stay on the benchtop. Only its
    // existing beaker/feet/liquid/grains group travels, never the residue.
    const drawerTravel=5.55,carrier=group(downstream.g,'sample-carrier-pull');
    for(const x of [-.63,.63]){
      tube(carrier,frame,[[x,-.008,2.15],[x,.009,2.38],[x,.22,2.60],[x,.27,2.86]],.067,24).name='carrier-shoulder';
    }
    const grip=tube(carrier,enamel('#34776d',.12),[[-.69,.27,2.86],[-.30,.27,2.86],[.30,.27,2.86],[.69,.27,2.86]],.125,20);
    grip.name='receiver-carrier-grip';
    for(const x of [-.69,.69])ball(carrier,.12,frame,x,.27,2.86).name='carrier-grip-end';
    // The supply is below the funnel rim for most of the observation. It is
    // lifted through a visible hollow feed line, not drawn uphill in open air.
    // This wet path only depicts transfer: it is not another mass stock,
    // a calculated rate, or a delayed source of material.
    const lineFloor=SOURCE_Y+Z,lineRadius=.164,lineBore=.129,lineWater=.100,
      lineSamples=128,lineSides=24,lineShift=-.78,
      pumpY=11.36,nozzleX=F+.12,nozzleZ=-.085,nozzleY=10.74;
    const feedLine=group(rig,'upstream-feed-line'),wetLine=group(feedLine,'upstream-wet-path');
    const feedPath=new T.CatmullRomCurve3([
      [S+1.08,lineFloor+.105,lineShift],[S+1.31,lineFloor+.105,lineShift],
      [S+1.53,lineFloor+.33,lineShift],[S+1.55,lineFloor+.74,lineShift],
      [S+1.55,10.69,lineShift],[S+1.52,11.00,lineShift],[S+1.64,11.23,lineShift],
      [-2.68,pumpY,lineShift],[-2.31,pumpY,lineShift],[-1.82,pumpY,lineShift],
      [-1.22,pumpY,lineShift],[-.63,pumpY,lineShift],[-.09,pumpY,lineShift],
      [.64,pumpY-.038,-.58],[1.30,pumpY-.045,-.23],[1.56,11.26,-.127],
      [nozzleX,11.10,nozzleZ],[nozzleX,10.91,nozzleZ],[nozzleX,nozzleY,nozzleZ]
    ].map(p=>new T.Vector3(...p)));
    const lineFrames=feedPath.computeFrenetFrames(lineSamples,false),
      lineCenters=Array.from({length:lineSamples+1},(_,i)=>feedPath.getPointAt(i/lineSamples));
    function lineSkin(inside,outside){
      const verts=[],idx=[],uv=[];
      const surface=(r,offset,flip)=>{
        for(let i=0;i<=lineSamples;i++){
          const c=lineCenters[i],n=lineFrames.normals[i],b=lineFrames.binormals[i];
          for(let j=0;j<lineSides;j++){
            const a=j*TAU/lineSides,p=c.clone().addScaledVector(n,r*Math.cos(a)).addScaledVector(b,r*Math.sin(a));
            // The intake shares the original cup floor. Clipping only below
            // the floor keeps the mouth open sideways, even at shallow fill.
            p.y=Math.max(lineFloor,p.y);
            verts.push(p.x,p.y,p.z);uv.push(j/lineSides,i/lineSamples);
            if(i<lineSamples){
              const k=offset+i*lineSides+j,l=offset+i*lineSides+(j+1)%lineSides;
              if(flip)idx.push(k,l,k+lineSides,l,l+lineSides,k+lineSides);
              else idx.push(k,k+lineSides,l,l,k+lineSides,l+lineSides);
            }
          }
        }
      };
      surface(outside,0,false);
      if(inside){
        const skin=(lineSamples+1)*lineSides;
        surface(inside,skin,true);
        // The two annuli are rims only. Neither crossing has a solid cap.
        for(const r of [0,lineSamples*lineSides])for(let j=0;j<lineSides;j++){
          const k=r+j,l=r+(j+1)%lineSides;
          idx.push(k,l,k+skin,l,l+skin,k+skin);
        }
      }
      // The floor clip collapses part of both bore skins into the
      // same plane. Replace only that coincident patch by its original
      // annular material boundary. Reuse every vertex and boundary edge,
      // including the mouth's end rim; the glass floor remains the floor.
      let draw=idx;
      if(inside){
        const flat=[],keep=[],onFloor=i=>verts[i*3+1]===lineFloor;
        for(let i=0;i<idx.length;i+=3){
          const tri=idx.slice(i,i+3);
          (tri.every(onFloor)?flat:keep).push(...tri);
        }
        function boundary(faces){
          const edges=new Map(),key=(a,b)=>a<b?a+':'+b:b+':'+a;
          for(let i=0;i<faces.length;i+=3)for(let j=0;j<3;j++){
            const a=faces[i+j],b=faces[i+(j+1)%3],k=key(a,b),prior=edges.get(k);
            if(prior){
              if(prior.length!==2||prior[0]!==b||prior[1]!==a)return null;
              edges.set(k,[]);
            }else edges.set(k,[a,b]);
          }
          return new Map([...edges.values()].filter(e=>e.length).map(e=>e));
        }
        const border=boundary(flat),loop=[];
        if(border&&border.size>=3){
          let i=border.keys().next().value;
          while(border.has(i)&&!loop.includes(i)){loop.push(i);i=border.get(i);}
          if(i===loop[0]&&loop.length===border.size){
            const contour=loop.map(i=>new T.Vector2(Math.fround(verts[3*i]),Math.fround(verts[3*i+2])));
            const triangles=T.ShapeUtils.triangulateShape(contour,[]),patch=triangles.flatMap(t=>t.map(i=>loop[i]));
            const test=boundary(patch),reverse=test?.get(loop[0])===loop.at(-1);
            if(reverse)for(let i=0;i<patch.length;i+=3)[patch[i+1],patch[i+2]]=[patch[i+2],patch[i+1]];
            const closed=boundary(patch),same=closed&&closed.size===border.size&&[...border].every(([a,b])=>closed.get(a)===b);
            if(same)draw=keep.concat(patch);
          }
        }
      }
      const geom=own(new T.BufferGeometry());
      geom.setAttribute('position',new T.Float32BufferAttribute(verts,3));
      geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geom.setIndex(draw);geom.computeVertexNormals();
      return geom;
    }
    const tint=texture(8,128,(c,w,h)=>{
      const gradient=c.createLinearGradient(0,0,0,h);
      for(const [f,shade] of [[0,'#bbcbd1'],[.29,'#c4d3dd'],[.43,'#f7ffff'],
        [.48,'#e3f2f3'],[.63,'#c5dbe4'],[.88,'#d4e6e7'],[1,'#bbcbd1']])gradient.addColorStop(f,shade);
      c.fillStyle=gradient;c.fillRect(0,0,w,h);
    });
    tint.wrapT=T.RepeatWrapping;tint.repeat.y=2;
    const jacket=enamel('#98c3bd',.19,{...transp,opacity:.32,shininess:105}),
      waterInk=flat('#258caa',{...transp,opacity:.88,map:tint}),
      lineShell=mesh(feedLine,lineSkin(lineBore,lineRadius),jacket);
    lineShell.name='physical-feed-bore';lineShell.renderOrder=14;
    const stockSkin=lineSkin(0,lineWater),stockMesh=mesh(wetLine,stockSkin,waterInk);
    stockMesh.name='liquid-inside-feed-bore';stockMesh.renderOrder=13;
    // The painted cross sections enter through the real glass opening. At a
    // shallow stock level, lowering only Y on the first full ring used to
    // spread a flat full-width ribbon over the narrower bottom of that bore.
    const intakeRings=4,stockPositions=stockSkin.getAttribute('position'),
      borePositions=lineShell.geometry.getAttribute('position'),boreStart=stockPositions.count;
    function inletChord(section,y){
      let left=null,right=null;
      for(let j=0;j<lineSides;j++){
        const a=section[j],b=section[(j+1)%lineSides];
        if(y<Math.min(a.y,b.y)||y>Math.max(a.y,b.y))continue;
        const crossings=a.y===b.y?[a,b]:[a.clone().lerp(b,(y-a.y)/(b.y-a.y))];
        for(const p of crossings){
          if(!left||p.z<left.z)left=p;
          if(!right||p.z>right.z)right=p;
        }
      }
      return left?[left,right]:null;
    }
    const inlet=Array.from({length:intakeRings},(_,ring)=>{
      const first=ring*lineSides,vec=(attr,i)=>new T.Vector3().fromBufferAttribute(attr,i),
        shell=Array.from({length:lineSides},(_,j)=>vec(borePositions,boreStart+first+j)),
        points=Array.from({length:lineSides},(_,j)=>vec(stockPositions,first+j)),
        min=Math.min(...points.map(p=>p.y)),max=Math.max(...points.map(p=>p.y)),
        floor=Math.min(...shell.map(p=>p.y)),ceiling=Math.max(...shell.map(p=>p.y)),
        u=ring/intakeRings,weight=1-u*u*(3-2*u);
      return {first,shell,points,min,max,floor,ceiling,weight,fractions:points.map(p=>{
        const bounds=inletChord(shell,p.y),span=bounds&&bounds[1].z-bounds[0].z;
        return span>1e-10?clamp((p.z-bounds[0].z)/span,.025,.975):.5;
      })};
    });
    let shallowIntake=false;
    function shapeIntake(surface){
      const shallow=surface<inlet[0].max;
      if(!shallow&&!shallowIntake)return;
      shallowIntake=shallow;
      for(const {first,shell,points,min,max,floor,ceiling,weight,fractions} of inlet){
        const wetTop=clamp(surface,floor,max),wetBottom=floor+Math.min(Math.max(min-floor,0),(wetTop-floor)*.06),
          lo=min+(wetBottom-min)*weight,hi=max+(wetTop-max)*weight;
        for(let j=0;j<lineSides;j++){
          const p=points[j];
          if(!shallow){stockPositions.setXYZ(first+j,p.x,p.y,p.z);continue;}
          const y=clamp(lo+(hi-lo)*(p.y-min)/(max-min),floor,ceiling),edges=inletChord(shell,y);
          if(!edges)throw new Error('A wet intake section must remain in the actual open bore.');
          const [a,b]=edges,f=fractions[j];
          stockPositions.setXYZ(first+j,a.x+(b.x-a.x)*f,y,a.z+(b.z-a.z)*f);
        }
      }
      stockPositions.needsUpdate=true;
    }
    const outletFinish=ring(feedLine,.166,.029,polished,nozzleX,nozzleY+.038,nozzleZ);
    outletFinish.name='open-feed-tip-rim';outletFinish.renderOrder=16;

    const pump=group(feedLine,'lift-pump',-1.59,pumpY,lineShift);
    function sleeve(p,name,ri,ro,half,m,y=0){
      const obj=mesh(p,spun([[ri,-half],[ro,-half],[ro,half],[ri,half],[ri,-half]]),m,0,y,0);
      obj.name=name;return obj;
    }
    const pumpBody=sleeve(pump,'lift-pump-bored-housing',.165,.309,.40,frame);
    pumpBody.rotation.z=-HALF;
    for(const x of [-.37,.37]){
      const seal=sleeve(pump,'pump-end-seat',.165,.249,.11,bright);
      seal.rotation.z=-HALF;seal.position.x=x;
    }
    const pumpActuator=group(pump,'lift-pump-actuator',0,.25,0);
    rod(pumpActuator,.110,.211,dark,0,.055,0);
    // A rounded mushroom cap is part of the original moving plunger, not an
    // invisible hit rectangle in front of the fixed pump or the glass.
    const actuatorInk=enamel('#528d80',.14),capSection=[
      // Keep the actual outside radius and rod centre. The deeper moulded
      // button has a broad side for a teacher looking across the bench;
      // its old cap silhouette is contained, not an added picking zone.
      // At full depression the rounded foot remains above the fixed pump,
      // and at rest the top remains within the original overview envelope.
      [0,-.100],[.165,-.100],[.216,-.091],[.250,-.075],[.265,-.055],[.270,-.040],
      [.270,.065],[.264,.081],[.243,.094],[.207,.104],[0,.104]
    ],head=mesh(pumpActuator,spun(capSection),actuatorInk,0,.166,0);
    head.name='transfer-pump-head';
    for(const x of [-.29,.29])block(pump,.11,.12,.19,dark,x,-.275,-.13);
    const tower=group(fixtures,'lift-pump-support',-2.09,0,-1.11);
    block(tower,.76,.206,1.04,bright,0,-.145,0);footPad(tower,.72,.98,dark,0,-.231,0);
    rod(tower,.108,10.94,frame,0,5.38,0);
    // The bracket ends inside the cross-seat, which carries both original pump feet.
    tube(tower,frame,[[0,10.735,0],[.25,10.86,.12],[.48,10.915,.20]],.105,14).name='pump-support-seat-arm';
    block(tower,.80,.22,.24,bright,pump.position.x-tower.position.x,pumpY-.275-.06-.11,lineShift-.13-tower.position.z).name='pump-two-foot-cross-seat';
    const rack=group(fixtures,'inlet-tip-support',4.90,0,-.62);
    rod(rack,.095,1.93,frame,0,10.02,0);
    const tipHolder=ring(feedLine,.207,.045,frame,nozzleX,nozzleY+.218,nozzleZ);
    tipHolder.name='inlet-tip-support-collar';
    tube(fixtures,frame,[[4.90,nozzleY+.218,-.62],[4.25,nozzleY+.218,-.64],
      [2.69,nozzleY+.218,-.43],[nozzleX+.24,nozzleY+.218,nozzleZ-.03]],.074,18);

    // Finish the falling liquid on the actual fiber faces, not an assumed
    // rim plane. The entire end ring is seated on the original cup of paper.
    funnel.updateMatrixWorld(true);
    const jet={vertices:[],indices:[],uv:[]},jetRadius=.079,jetRings=12,
      paperProbe=new T.Raycaster(),contacts=[];
    for(let j=0;j<lineSides;j++){
      const a=j*TAU/lineSides,x=nozzleX+jetRadius*Math.cos(a),z=nozzleZ+jetRadius*Math.sin(a);
      paperProbe.set(new T.Vector3(x,nozzleY,z),new T.Vector3(0,-1,0));
      const hit=paperProbe.intersectObject(inner,false)[0];
      if(!hit)throw new Error('The virtual feed tip must face an open paper surface.');
      contacts.push(hit.point.y);
    }
    for(let i=0;i<=jetRings;i++){
      const t=i/jetRings,r=lineWater+(jetRadius-lineWater)*t;
      for(let j=0;j<lineSides;j++){
        const a=j*TAU/lineSides;
        jet.vertices.push(nozzleX+r*Math.cos(a),nozzleY+(contacts[j]+.001-nozzleY)*t,nozzleZ+r*Math.sin(a));
        jet.uv.push(j/lineSides,1+t*.26);
        if(i<jetRings){
          const k=i*lineSides+j,l=i*lineSides+(j+1)%lineSides;
          jet.indices.push(k,k+lineSides,l,l,k+lineSides,l+lineSides);
        }
      }
    }
    const jetGeometry=own(new T.BufferGeometry());
    jetGeometry.setAttribute('position',new T.Float32BufferAttribute(jet.vertices,3));jetGeometry.setIndex(jet.indices);
    jetGeometry.setAttribute('uv',new T.Float32BufferAttribute(jet.uv,2));
    const falling=mesh(wetLine,jetGeometry,waterInk);
    falling.name='continuous-feed-to-filter-paper';falling.renderOrder=13;
    // Paper wetting is an observable surface cue, not a new liquid stock.
    // The old paper never changed appearance even with the real inlet
    // touching it. Re-use the original lathed fibre surface on BOTH faces.
    // The UV of a lathe is angle / turn and profile-row / (rows-1); evaluate
    // that actual authored circumferential geometry instead of sticking a
    // plane or a billboard into the funnel. Use one static damp footprint
    // centred on the very same jet termination. Its extent is illustrative,
    // not a measurement of absorption, capillary rate or saturation.
    let dampFiber=null;
    function presentDampPaper(wet){
      if(wet&&!dampFiber){
        const source=paperFiber.image;
        dampFiber=texture(source.width,source.height,(c,w,h)=>{
          const rgba=source.getContext('2d').getImageData(0,0,w,h),data=rgba.data,
            hitX=nozzleX-F,hitZ=nozzleZ,
            contact=jetRadius+.026,edge=contact+.46,rows=paperProfile.length-1;
          // Precompute longitude once per column; retain the original fibre
          // details, alpha and paper profile, with no extra draw call.
          const sin=[],cos=[];
          for(let x=0;x<w;x++){const az=TAU*(x+.5)/w;sin.push(Math.sin(az));cos.push(Math.cos(az));}
          for(let y=0;y<h;y++){
            const row=rows*(1-(y+.5)/h),lo=Math.floor(row),f=row-lo,
              radius=paperProfile[lo][0]*(1-f)+paperProfile[Math.min(rows,lo+1)][0]*f;
            for(let x=0;x<w;x++){
              const d=Math.hypot(radius*sin[x]-hitX,radius*cos[x]-hitZ),
                t=clamp((d-contact)/(edge-contact),0,1),
                factor=1-.22*(1-t*t*(3-2*t)),i=(y*w+x)*4;
              if(t===1)continue;
              data[i]=Math.round(data[i]*factor);
              data[i+1]=Math.round(data[i+1]*factor);
              data[i+2]=Math.round(data[i+2]*factor);
            }
          }
          c.putImageData(rgba,0,0);
        });
      }
      // Both maps have the identical format and filtering. The original
      // material always has a diffuse map; no shader variant or additional
      // transparent layer, hit area or rendering-authorization path.
      filterPaper.map=wet?dampFiber:paperFiber;
    }


    // Connect the observed paper and the actual open outlet on the inside
    // of the stem. This wet path is a direction cue, not another mass stock.
    const drain=group(funnel,'wet-filtrate-stem'),drainVertices=[],drainIndex=[],
      drainAtPaper=.055,drainAtExit=.043,up=new T.Vector3(0,1,0);
    for(let j=0;j<lineSides;j++){
      const angle=j*TAU/lineSides,x=Math.cos(angle),z=Math.sin(angle);
      paperProbe.set(new T.Vector3(F+x*drainAtPaper,EXIT-.08,z*drainAtPaper),up);
      const hit=paperProbe.intersectObject(inner,false)[0];
      if(!hit)throw new Error('The virtual stem must meet the actual paper underside.');
      drainVertices.push(x*drainAtPaper,hit.point.y-.001,z*drainAtPaper,x*drainAtExit,EXIT,z*drainAtExit);
      const k=j*2,l=(j+1)%lineSides*2;
      drainIndex.push(k,k+1,l,l,k+1,l+1);
    }
    const atExit=drainVertices.length/3;
    drainVertices.push(0,EXIT,0);
    for(let j=0;j<lineSides;j++)drainIndex.push(atExit,2*j+1,2*((j+1)%lineSides)+1);
    const drainGeometry=own(new T.BufferGeometry());
    drainGeometry.setAttribute('position',new T.Float32BufferAttribute(drainVertices,3));
    drainGeometry.setIndex(drainIndex);drainGeometry.computeVertexNormals();
    const drainWater=mesh(drain,drainGeometry,enamel('#4b93ad',.14,{...transp,opacity:.69,shininess:108}));
    drainWater.name='filtrate-below-paper-in-open-stem';drainWater.renderOrder=5;
    drainWater.userData={illustrationOnly:true,noExtraMass:true,notAFlowRate:true};
    drain.visible=false;
    let oldWetPlane=null,wasLifting=null;
    function liftFeed(active,sourceMass,progress){
      wetLine.visible=active;
      if(active!==wasLifting){
        wasLifting=active;pumpActuator.position.y=active?.277:.319;
        actuatorInk.color.set(active?'#2d907f':'#77795d');
      }
      if(!active)return;
      tint.offset.y=-progress*.142;
      const surface=SOURCE_Y+level(sourceMass);
      if(oldWetPlane===surface)return;
      oldWetPlane=surface;
      shapeIntake(surface);
    }
    const cards={};
    for(const [id,sty] of Object.entries(colors)){
      function paint(c,w,h,trace){
        c.fillStyle=sty.surface;c.fillRect(1,1,w-2,h-2);c.strokeStyle=sty.frame;c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);
        const n=id==='feed'?1:id==='filter'?2:3;c.fillStyle=sty.frame;
        for(let i=0;i<n;i++)c.fillRect(26+10*i,29,5,h-58);
        text(c,sty.title,w*.545,h*(trace?.355:.533),trace?50:65,sty.frame,w*.76);
        if(trace)text(c,'痕迹示意',w*.545,h*.778,42,'#63492b',w*.72);
      }
      const map=texture(322,124,paint);
      const sprite=put(ledger,new T.Sprite(own(new T.SpriteMaterial({map,transparent:true,depthWrite:false,depthTest:false}))));
      sprite.name='caption-'+id;sprite.renderOrder=105;sprite.userData={component:id,trace:false};cards[id]=sprite;
      sprite.updateTrace=trace=>{
        if(sprite.userData.trace===trace)return;
        sprite.userData.trace=trace;
        const c=map.image;paint(c.getContext('2d'),c.width,c.height,trace);map.needsUpdate=true;
      };
    }
    let w=1,h=1,dpr=0,dead=false,last=null,oldShow=true,receipt=null,parked=false,lost=false;
    let order=['feed','filter','filtrate'];
    const aim=[-.5,4.91,0],shift=new T.Vector3(),point=new T.Vector3(),look=new T.Vector3(),anchor=new T.Vector3();
    function fit(o){
      const s=o.camera??{},aspect=w/h;
      if(o.view==='top'){cam.position.set(aim[0],aim[1]+48,0);cam.up.set(0,0,-1);}
      else if(o.view==='front'||o.view==='side'){cam.position.set(aim[0],aim[1],48);cam.up.set(0,1,0);}
      else{
        const p=O.pose({azimuth:finite(s.azimuth,defaults.azimuth),elevation:finite(s.elevation,defaults.elevation)},aim,48);
        cam.position.set(...p.position);cam.up.set(...p.up);
      }
      cam.lookAt(...aim);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements;
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      function bound(xx,yy,zz){
        for(const x of xx)for(const y of yy)for(const z of zz){
          const u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13];
          l=Math.min(l,u);r=Math.max(r,u);b=Math.min(b,v);t=Math.max(t,v);
        }
      }
      const inspect=gaugeStand.visible&&['a','b','c'].includes(o.compareBatch);
      if(inspect){
        for(const p of inspectionEnvelope){
          const u=m[0]*p.x+m[4]*p.y+m[8]*p.z+m[12],v=m[1]*p.x+m[5]*p.y+m[9]*p.z+m[13];
          l=Math.min(l,u);r=Math.max(r,u);b=Math.min(b,v);t=Math.max(t,v);
        }
        const zoom=clamp(finite(s.zoom,1),.73,2.58),
          f=Math.max((r-l)/(2*aspect),(t-b)/2,.1)*1.18/(s.allowCrop===true?zoom:Math.min(1,zoom)),
          x=(l+r)/2,y=(b+t)/2;
        shift.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);cam.position.add(shift);cam.updateMatrixWorld(true);
        cam.top=f;cam.bottom=-f;cam.left=-f*aspect;cam.right=f*aspect;cam.updateProjectionMatrix();cam.getWorldDirection(look);
        shade.visible=look.y<-.039;ledger.visible=false;return;
      }
      // Preserve the same paper and receiver in the observation shortcut.
      // On a narrow view their actual geometry needs more of the viewport.
      // Blend back to the wide overview without a resize jump; explicit
      // user cropping and the independent mineral-gauge view retain control.
      const closeTop=o.view==='top'&&w<780&&!(s.allowCrop===true&&finite(s.zoom,1)>1);
      let nearFrame=null;
      if(closeTop){
        const pull=downstream.g.position.z,pumpBox=new T.Box3().setFromObject(pump);
        bound([pumpBox.min.x,pumpBox.max.x],[pumpBox.min.y,pumpBox.max.y],[pumpBox.min.z,pumpBox.max.z]);
        bound([F-3.03,F+3.03],[EXIT-.09,TOP+.125],[-3.03,3.03]);
        bound([F-2.52,F+2.52],[-.34,cupRim+.14],[-2.52+pull,Math.max(2.52,2.99+pull)]);
        nearFrame={l,r,b,t};l=Infinity;r=-Infinity;b=Infinity;t=-Infinity;
      }
      bound([S-2.83,S+2.83],[-.36,SOURCE_Y+cupRim+.112],[-2.42,2.42]);
      bound([F-2.52,F+2.52],[-.34,cupRim+.14],[-2.52+downstream.g.position.z,Math.max(2.52,2.99+downstream.g.position.z)]);
      bound([F-3.03,F+3.03],[EXIT-.09,TOP+.125],[-3.03,3.03]);
      bound([3.12,6.22],[-.36,9.27],[-1.88,1.06]);
      bound([-4.0,5.03],[9.05,11.95],[-1.26,.16]);
      const labelW=Math.min(w*.281,138),labelH=Math.min(h*.130,labelW*.385),top=w<470?13:20,bottom=labelH+23,
        visH=Math.max(h*.65,h-top-bottom),visW=Math.max(w*.89,w-(w<470?24:54)),zoom=clamp(finite(s.zoom,1),.73,2.58),
        base=Math.max((r-l)*h/(2*visW),(t-b)*h/(2*visH),4.2),
        safe=Math.max((r-l)*h/(2*Math.max(w*.94,w-11)),(t-b)*h/(2*(visH+8)),3.7),
        overviewF=s.allowCrop===true?base/zoom:Math.max(safe,base/zoom);
      let f=overviewF,x=(l+r)*.5,y=(b+t)*.5-(bottom-top)*f/h;
      if(nearFrame){
        const u=clamp((780-w)/300,0,1),mix=u*u*(3-2*u),
          closeF=Math.max((nearFrame.r-nearFrame.l)*h/(2*Math.max(w*.88,w-24)),
            (nearFrame.t-nearFrame.b)*h/(2*Math.max(h*.85,h-26)),.1);
        f+=(closeF-f)*mix;
        x+=((nearFrame.l+nearFrame.r)*.5-x)*mix;
        y+=((nearFrame.b+nearFrame.t)*.5-y)*mix;
      }
      shift.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);cam.position.add(shift);cam.updateMatrixWorld(true);
      cam.top=f;cam.bottom=-f;cam.left=-f*aspect;cam.right=f*aspect;cam.updateProjectionMatrix();cam.getWorldDirection(look);
      shade.visible=look.y<-.039;
      // These opaque overview plates would sit over the actual enlarged
      // paper and liquid. The existing bench cards remain beside the model.
      ledger.visible=!nearFrame&&!(s.allowCrop===true&&zoom>1);
      const px=2*f/h,exitY=(f-(b-y))/px,row=clamp(exitY+labelH*.5+8,h*.57,h-labelH*.5-8),
        lim=w*.5-labelW*.5-7,gap=labelW+8;
      const xPlace={feed:[S,SOURCE_Y+2.1,0],filter:[F,8.49,0],filtrate:[F,2.56,downstream.g.position.z]};
      const sorted=order.map(id=>({id,x:point.set(...xPlace[id]).project(cam).x*w*.5}));
      for(let j=0;j<2;j++)for(let i=0;i<2;i++)if(sorted[i].x>sorted[i+1].x+8)
        [sorted[i],sorted[i+1]]=[sorted[i+1],sorted[i]];
      order=sorted.map(p=>p.id);
      const slots=sorted.map(p=>clamp(p.x,-lim,lim));
      for(let i=1;i<slots.length;i++)slots[i]=Math.max(slots[i],slots[i-1]+gap);
      if(slots.at(-1)>lim){
        slots[slots.length-1]=lim;
        for(let i=slots.length-2;i>=0;i--)slots[i]=Math.min(slots[i],slots[i+1]-gap);
      }
      for(const [i,id] of order.entries()){
        const n=cards[id];
        anchor.set(slots[i]*px,f-row*px,-9).applyMatrix4(cam.matrixWorld);n.position.copy(anchor);n.scale.set(labelW*px,labelH*px,1);
      }
    }
    // Hardware picks belong to the last real frame on this canvas. Model
    // updates alone (including a new camera and moved receiver) do not make
    // an invisible handle tappable.
    const doc=canvas.ownerDocument||root.document;
    function retire(){receipt=null;}
    function surface(gl){
      const r=canvas.getBoundingClientRect?.();
      // The actual target must be the backing configured for this canvas.
      // Two self-consistent tiny positive buffer sizes are not its full view.
      const backingW=Math.floor(w*dpr),backingH=Math.floor(h*dpr);
      if(dead||parked||lost||canvas.hidden===true||doc?.hidden===true||
         !gl||gl.isContextLost?.()||renderer.domElement!==canvas||gl.canvas!==canvas||renderer.getRenderTarget?.()||
         !Number.isFinite(dpr)||dpr<=0||backingW<=0||backingH<=0||
         canvas.width!==backingW||canvas.height!==backingH||
         gl.drawingBufferWidth!==backingW||gl.drawingBufferHeight!==backingH||
         ![r?.left,r?.top,r?.width,r?.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(Number.isFinite)||
         Math.round(r.width)!==w||Math.round(r.height)!==h||
         w!==canvas.clientWidth||h!==canvas.clientHeight||w<=0||h<=0||
         gl.drawingBufferWidth<=0||gl.drawingBufferHeight<=0)return null;
      return [w,h,gl.drawingBufferWidth,gl.drawingBufferHeight].join('/');
    }
    function presented(){
      const current=receipt,gl=renderer.getContext?.();
      if(!current||current.gl!==gl||surface(gl)!==current.surface||
         renderer.info?.render?.frame!==current.frame||!(renderer.info?.render?.triangles>0)||
         !cam.matrixWorld.equals(current.world)||!cam.projectionMatrix.equals(current.lens)){
        retire();return false;
      }
      return true;
    }
    function onHidden(){if(doc?.hidden===true)retire();}
    function onPageHide(){parked=true;retire();}
    function onPageShow(){parked=false;retire();}
    function onLoss(){lost=true;retire();}
    function onRestore(){lost=false;w=h=dpr=0;retire();}
    doc?.addEventListener?.('visibilitychange',onHidden);
    root.addEventListener?.('pagehide',onPageHide);root.addEventListener?.('pageshow',onPageShow);
    canvas.addEventListener?.('webglcontextlost',onLoss);canvas.addEventListener?.('webglcontextrestored',onRestore);
    // Only the already-extracted receiver needs this extra witness for a
    // same-progress comparison. This neither changes ordinary rendering nor
    // grants a record or a new physical pick.
    function drawReceiverWitness(gl,frame){
      const key='renderBufferDirect',direct=renderer[key],own=Object.getOwnPropertyDescriptor(renderer,key),seen=new Set();
      if(receiverTargets.size!==2||typeof direct!=='function'||!Number.isSafeInteger(frame)||
         own&&(!own.configurable||!('value' in own))){renderer.render(scene,cam);return false;}
      let restored=false;
      function observe(eye,world,geometry,material,node,group){
        const target=receiverTargets.get(node);
        if(!target||this!==renderer||world!==scene||eye!==cam)return direct.apply(this,arguments);
        const draw=renderer.info?.render,stamp=draw?.frame,
          count=geometry?.index?.count??geometry?.attributes?.position?.count??0,
          start=Math.max(0,geometry?.drawRange?.start??0,group?.start??0),
          end=Math.min(count,(geometry?.drawRange?.start??0)+(geometry?.drawRange?.count??0),group?group.start+group.count:count),
          expected=Math.floor(Math.max(0,end-start)/3),
          matched=node.parent===target.parent&&target.parent.parent===downstream.g&&
            geometry===target.geometry&&geometry===node.geometry&&material===target.material&&material===node.material&&
            material.visible!==false&&material.colorWrite!==false&&
            stamp===frame+1&&Number.isSafeInteger(draw.calls)&&Number.isSafeInteger(draw.triangles)&&expected>0&&
            renderer.getContext?.()===gl&&renderer.getRenderTarget?.()===null,
          a=draw?.calls,b=draw?.triangles;
        const value=direct.apply(this,arguments);
        if(matched&&draw===renderer.info?.render&&draw.frame===stamp&&draw.calls>a&&draw.triangles>=b+expected&&
           renderer.getContext?.()===gl&&renderer.getRenderTarget?.()===null)seen.add(node);
        return value;
      }
      try{Object.defineProperty(renderer,key,own?{...own,value:observe}:{value:observe,writable:true,configurable:true});}
      catch(_){renderer.render(scene,cam);return false;}
      try{renderer.render(scene,cam);}
      finally{
        if(Object.getOwnPropertyDescriptor(renderer,key)?.value===observe){
          try{if(own)Object.defineProperty(renderer,key,own);else delete renderer[key];restored=renderer[key]===direct;}catch(_){}
        }
      }
      return restored&&seen.size===receiverTargets.size;
    }
    function receiverPresented(q,camera,view){
      const r=receipt;
      return !!r&&r.q===q&&r.sourceCamera===camera&&r.sourceView===view&&r.receiverDrawn===true&&
        downstream.g.position.z===drawerTravel&&presented();
    }
    function render(o={}){
      retire();
      const q=o.solution??o.snapshot;
      if(dead||parked||lost||canvas.hidden===true||doc?.hidden===true||
         q?.ok!==true||!q.feed||!q.filter||!q.filtrate||!Array.isArray(q.batches))return;
      const W=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,H=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,
        px=Math.min(root.devicePixelRatio||1,W>=850?1.43:1.63);
      if(W!==w||H!==h||px!==dpr){w=W;h=H;dpr=px;renderer.setPixelRatio(px);renderer.setSize(w,h,false);}
      const gl=renderer.getContext?.(),surfaceKey=surface(gl);
      if(!surfaceKey){w=h=dpr=0;return;}
      const show=o.showParticles!==false,p0=q.params.progress;
      downstream.g.position.z=o.receiverOut===true&&o.showTransfer!==true&&q.filtrate.containsLiquid?drawerTravel:0;
      poreComparator(q,show,o.compareBatch);
      const feedTrace=upstream.apply(q.feed,q.batches,show),
        filtrateTrace=downstream.apply(q.filtrate,q.batches,show);
      cards.feed.updateTrace(feedTrace);
      cards.filtrate.updateTrace(filtrateTrace);
      if(q!==last||oldShow!==show){visibleFilterGrains=paperParticles.set(q.batches,0,show);last=q;oldShow=show;}
      filterTrace.visible=show&&q.filter.containsParticles&&visibleFilterGrains===0;
      cards.filter.updateTrace(filterTrace.visible);
      const active=o.showTransfer===true&&p0>0&&p0<100&&q.filtrate.containsLiquid;
      // A held/rewound snapshot never runs the pump. At play from 0 the
      // connected inlet is already visible before the first changed ledger.
      liftFeed(o.showTransfer===true&&q.status!=='complete'&&q.feed.containsLiquid,
        q.feed.water+q.feed.salt,p0);
      drain.visible=active;
      // Follow the displayed snapshot, not wall time or camera motion.
      // Seeking to zero/reset withdraws the cue; stopped positive-progress
      // samples retain it. At a running initial zero the visible feed jet
      // already contacts the paper and is itself the wetting cue.
      presentDampPaper(wetLine.visible||q.filtrate.containsLiquid);
      const phase=placeDrip(active,p0,level(q.filtrate.water+q.filtrate.salt));
      drip.userData={illustrationOnly:true,notAFlowRate:true,active,positionBasedOnProgress:p0,phase};
      scene.userData={progress:p0,solidShownOnly:show,hasDissolvedSaltParticles:false,clarityIsNotPurity:true,
        noCloggingSimulation:true,noFlowRateSimulation:true,relativeLiquidCapacityG:CAP};
      fit(o);
      const before=renderer.info?.render?.frame;
      const receiverDrawn=downstream.g.position.z===drawerTravel&&q.filtrate.containsLiquid?
        drawReceiverWitness(gl,before):(renderer.render(scene,cam),false);
      const frame=renderer.info?.render?.frame;
      if(!Number.isSafeInteger(before)||!Number.isSafeInteger(frame)||frame<=before||
         !(renderer.info?.render?.triangles>0)||renderer.getContext?.()!==gl||surface(gl)!==surfaceKey)return;
      receipt={gl,surface:surfaceKey,frame,world:cam.matrixWorld.clone(),lens:cam.projectionMatrix.clone(),
        q,sourceCamera:o.camera,sourceView:o.view,receiverDrawn};
      // Relay the existing trace qualification only when it moved out of
      // the scene, and only after the same apparatus submitted the trace.
      if(!ledger.visible&&(feedTrace||filterTrace.visible||filtrateTrace))
        return {closeTraces:{feed:feedTrace,filter:filterTrace.visible,filtrate:filtrateTrace}};
    }
    const pumpRay=new T.Raycaster(),pointerNdc=new T.Vector2(),hits=[];
    function hitPart(clientX,clientY,part){
      const rect=canvas.getBoundingClientRect?.();
      if(!presented()||!last||!rect||!(rect.width>0&&rect.height>0)||
          w!==canvas.clientWidth||h!==canvas.clientHeight||
          !Number.isFinite(clientX)||!Number.isFinite(clientY))return false;
      pointerNdc.set(2*(clientX-rect.left)/rect.width-1,1-2*(clientY-rect.top)/rect.height);
      if(Math.abs(pointerNdc.x)>1||Math.abs(pointerNdc.y)>1)return false;
      pumpRay.setFromCamera(pointerNdc,cam);pumpRay.far=Infinity;hits.length=0;
      pumpRay.intersectObject(part,false,hits);
      if(!hits.length)return false;
      const distance=hits[0].distance;hits.length=0;
      // Overview plates render over the glass regardless of depth. A press
      // behind the receiver, the paper, or the pump shell is not a cap press.
      if(ledger.visible&&pumpRay.intersectObjects(ledger.children,false,hits).length)return false;
      pumpRay.far=distance-.00001;
      let blocked=false;
      rig.traverseVisible(n=>{
        if(!blocked&&n.isMesh&&n!==part&&n!==shade&&n.material.visible){
          hits.length=0;blocked=pumpRay.intersectObject(n,false,hits).length>0;
        }
      });
      return !blocked;
    }
    function destroy(){
      if(dead)return;dead=true;retire();
      doc?.removeEventListener?.('visibilitychange',onHidden);
      root.removeEventListener?.('pagehide',onPageHide);root.removeEventListener?.('pageshow',onPageShow);
      canvas.removeEventListener?.('webglcontextlost',onLoss);canvas.removeEventListener?.('webglcontextrestored',onRestore);
      saved.forEach(a=>a.dispose());saved.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=original??'';
    }
    return Object.freeze({render,destroy,receiverPresented,hitGauge:(x,y)=>gaugeStand.visible&&gaugeFaces.some(part=>hitPart(x,y,part)),hitPump:(x,y)=>hitPart(x,y,head),hitReceiver:(x,y)=>hitPart(x,y,grip)});
  }
  return Object.freeze({create,defaults,level,waterBase:Z,waterCapacity:CAP,particleCount:pebbleCount,particleUnitG:UNIT});
});
