/* Ideal, open-beaker lesson. Water mass and model temperature share Core.
 * The bubble symbols are not molecular counts, steam clouds or an apparatus
 * plan; there is intentionally no visible smoke or simulated open flame. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.BoilingWaterStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,HALF=PI*.5,TAU=2*PI,R=2.41,ZERO=.69,HH=7.56,CAP=250,RIM=ZERO+HH+.60,HALFSPAN=4.53;
  const THERMO_START=.765,THERMO_HEIGHT=7.64,THERMO_MAX=110,MAX_BUBBLES=37;
  const SENSE_HEIGHT=.272,SENSE_Y=ZERO+.289,SENSE_TOP=SENSE_Y+SENSE_HEIGHT*.5,SENSE_BOTTOM=SENSE_Y-SENSE_HEIGHT*.5;
  const defaults=Object.freeze({azimuth:344,elevation:22,zoom:1});
  const style={
    a:{id:'A',label:'A 杯',x:-HALFSPAN,out:-1,hue:'#955d40',pale:'#efdfc6',notches:1},
    b:{id:'B',label:'B 杯',x:HALFSPAN,out:1,hue:'#306e7a',pale:'#daeae9',notches:2}
  };
  const stateName={unpowered:'不加热',heating:'未沸腾','at-boil':'刚到沸点',boiling:'正在沸腾',dry:'无液水'};
  const finite=(v,d)=>Number.isFinite(v)?v:d,clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
  const waterline=g=>ZERO+clamp(g,0,CAP)*HH/CAP;
  // Shared by the rendered card and the existing accessible readout.
  const probeExposed=q=>q?.temperature!=null&&q.remainingMass>0&&waterline(q.remainingMass)<=SENSE_TOP;
  const temperatureLine=t=>THERMO_START+t*THERMO_HEIGHT/THERMO_MAX;
  // The same printed scale and actual two-sided pointer calibration.
  const airAngle=kPa=>(-140+(kPa-65)*7)*PI/180,pressureNeedleAngle=kPa=>-airAngle(kPa);
  // Match the live panel's decimal precision so a distinct plateau is not
  // silently turned into a tie on the apparatus itself.
  const displayTemperature=new Intl.NumberFormat('zh-CN',{minimumFractionDigits:1,maximumFractionDigits:2,useGrouping:false});
  function reading(q){
    if(q.temperature===null)return '—';
    const numeric=displayTemperature.format(q.temperature),near=q.phase==='heating'&&numeric===displayTemperature.format(q.boilingPoint);
    // A rounded-down plateau is not an upper bound. Only attach '<' to
    // an actually exact displayed plateau; '未沸腾' already states the phase.
    const prefix=!near?'':q.boilingPointExact===String(Number(numeric))?'<':'≈';
    return prefix+numeric+' °C';
  }
  const deterministic=(index,k)=>{
    const v=Math.imul(index+83,0x45d9f3b)^Math.imul(k+13,0x9e3779b1);
    const x=Math.imul(v^(v>>>13),0x119de1f3);
    return ((x^(x>>>16))>>>0)/4294967296;
  };
  function create(canvas){return build(canvas,null);}
  function createApparatus(owner){
    if(!owner?.THREE||!owner.mount?.isObject3D||typeof owner.makeCanvas!=='function')return null;
    return build(null,owner);
  }
  function build(canvas,owner){
    const T=owner?owner.THREE:root.THREE,O=root.BuoyancyOrbit;
    if(!owner&&(!T||!O||!canvas||!root.document?.createElement))return null;
    let renderer,cam,old;
    if(!owner){
      try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
      renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe8f3ec,0);
      if(renderer.shadowMap)renderer.shadowMap.enabled=false;
      old=canvas.style?.background;
      if(canvas.style)canvas.style.background='radial-gradient(ellipse at 45% 29%,#fffdf1 0%,#f0f8f0 64%,#e2efea 100%)';
      cam=new T.OrthographicCamera(-1,1,1,-1,.023,90);
    }
    const scene=owner?new T.Group():new T.Scene(),assets=new Set();
    const keep=a=>{assets.add(a);return a;};
    const put=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const grp=(p,id,x=0,y=0,z=0)=>{const a=put(p,new T.Group(),x,y,z);a.name=id;return a;};
    const mesh=(p,g,m,x,y,z)=>put(p,new T.Mesh(g,m),x,y,z);
    const base=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const sat=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,shininess:32,specular:'#aac3b9',...o}));
    const zh='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
      digits='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function text(c,s,x,y,h,fill,w,face=zh){
      c.font='700 '+h+'px '+face;c.textBaseline='middle';c.textAlign='center';c.fillStyle=fill;c.fillText(s,x,y,w);
    }
    function pic(w,h,send){const p=owner?owner.makeCanvas('canvas'):root.document.createElement('canvas');p.width=w;p.height=h;if(send)send(p.getContext('2d'),w,h);return p;}
    function map(w,h,draw){
      const a=keep(new T.CanvasTexture(pic(w,h,draw)));
      a.colorSpace=T.SRGBColorSpace;a.minFilter=T.LinearFilter;a.generateMipmaps=false;
      a.anisotropy=Math.min(8,owner?Math.max(1,finite(owner.maxAnisotropy,1)):(renderer.capabilities?.getMaxAnisotropy?.()||1));return a;
    }
    const sky=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>pic(92,92,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#fffff3');g.addColorStop(.42,'#dcebe3');
      g.addColorStop(.72,'#859e97');g.addColorStop(1,'#bacfc8');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffceb';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(7+i*4,7,21,76);c.fillRect(72,14,12,56);}
    }))));
    sky.colorSpace=T.SRGBColorSpace;sky.needsUpdate=true;
    const alloy=(c,r=.28,o={})=>sat(c,{envMap:sky,combine:T.MixOperation,reflectivity:r,...o});
    if(!owner){
      scene.add(new T.HemisphereLight(0xf7fff1,0xbedbd5,1.62));
      put(scene,new T.DirectionalLight(0xffedd2,1.72),-9,19,11);
      put(scene,new T.DirectionalLight(0xceeff8,.75),8,7,-11);
    }
    const clear={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
    const glass=alloy('#aadad3',.30,{...clear,opacity:.15,shininess:79}),
      edge=alloy('#b8ece0',.36,{...clear,opacity:.61,shininess:112}),
      glassFloor=alloy('#afd9ce',.19,{...clear,opacity:.19,shininess:65}),
      fluid=alloy('#5eacc3',.13,{...clear,opacity:.35,specular:'#a5e5ec',shininess:83}),
      surface=alloy('#86ccd6',.16,{...clear,opacity:.61,specular:'#d6fff5',shininess:120}),
      lipInk=alloy('#449baa',.18,{...clear,opacity:.67}),fluidRipple=base('#a3e1e5',{...clear,opacity:.59}),
      bubblesMat=alloy('#80c7d7',.31,{...clear,opacity:.49,specular:'#dffff6',shininess:119}),
      steel=alloy('#b4cbc4',.35),milk=alloy('#e4ede0',.20),ramp=alloy('#557879',.19),hard=alloy('#4a6769',.25),
      // Keep the optical weight of the old glass across the two thinner walls.
      ink=base('#ba4f38'),barGlass=alloy('#b7e3dc',.17,{...clear,opacity:1-Math.sqrt(.60),shininess:77}),
      lampOn=base('#d77f39'),lampOff=base('#95a89d');
    const shadeMap=map(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      g.addColorStop(0,'rgba(58,108,95,.34)');g.addColorStop(.63,'rgba(58,108,95,.17)');g.addColorStop(1,'rgba(58,108,95,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }),shadeInk=base('#fff',{map:shadeMap,transparent:true,depthWrite:false});
    const box=keep(new T.BoxGeometry()),quad=keep(new T.PlaneGeometry()),rad=keep(new T.CylinderGeometry(1,1,1,50)),
      ball=keep(new T.SphereGeometry(1,16,11)),fluidWall=keep(new T.CylinderGeometry(R,R,1,80,1,true)),
      fluidDisc=keep(new T.CircleGeometry(R,80)),rings=new Map();
    function block(p,w,h,d,m,x,y,z){const n=mesh(p,box,m,x,y,z);n.scale.set(w,h,d);return n;}
    function face(p,w,h,m,x,y,z){const n=mesh(p,quad,m,x,y,z);n.scale.set(w,h,1);return n;}
    function rod(p,r,h,m,x,y,z){const n=mesh(p,rad,m,x,y,z);n.scale.set(r,h,r);return n;}
    function sphere(p,r,m,x,y,z){const n=mesh(p,ball,m,x,y,z);n.scale.setScalar(r);return n;}
    function ring(p,r,t,m,x,y,z){
      const k=r+':'+t;
      if(!rings.has(k))rings.set(k,keep(new T.TorusGeometry(r,t,12,96)));
      const n=mesh(p,rings.get(k),m,x,y,z);n.rotation.x=-HALF;return n;
    }
    const lipAngle=.54;
    function spout(theta,y){
      const d=Math.atan2(Math.sin(theta-lipAngle),Math.cos(theta-lipAngle));
      const s=clamp((y-(RIM-.48))/.44,0,1);
      return {extension:Math.exp(-d*d*80)*s*s*.266,rise:Math.exp(-d*d*101)*s*.054};
    }
    function turned(points,bend=false){
      // Keep an actual straight glass ring at the pour-lip deformation
      // datum. A single long triangle below it must not carry the bent lip
      // into the calibrated liquid column on either face of the glass.
      const profile=[],start=RIM-.48;
      for(const [i,point] of points.entries()){
        const before=points[i-1];
        if(bend&&before&&(before[1]-start)*(point[1]-start)<0){
          const f=(start-before[1])/(point[1]-before[1]);
          profile.push([before[0]+(point[0]-before[0])*f,start]);
        }
        profile.push(point);
      }
      const n=keep(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),112));
      if(bend){
        const p=n.getAttribute('position');
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),z=p.getZ(i),y=p.getY(i),r=Math.hypot(x,z),a=Math.atan2(x,z),k=spout(a,y);
          if(r>.1)p.setXYZ(i,x*(1+k.extension/r),y+k.rise,z*(1+k.extension/r));
        }
        n.computeVertexNormals();
      }
      return n;
    }
    const glassBearingY=ZERO-.349;
    // One continuous physical cup boundary. The old lower wall and bottom
    // occupied the same annulus: keep their true outer envelope, but not
    // the two transparent surfaces inside the glass. The wet floor and
    // inner wall meet at the unchanged R and ZERO.
    const lowerR=R-.016,sideR=R+.013,sideY=ZERO-.31,
      floorSlope=((R+.095)-lowerR)/((ZERO-.236)-glassBearingY),
      sideSlope=((R+.091)-sideR)/((ZERO-.268)-sideY),
      jointY=sideY+(lowerR+(sideY-glassBearingY)*floorSlope-sideR)/(sideSlope-floorSlope),
      jointR=sideR+(jointY-sideY)*sideSlope;
    const vesselBoundary=turned([[0,ZERO],[R,ZERO],[R,ZERO+.11],[R,RIM-.11],
      [R+.039,RIM-.023],[R+.101,RIM+.013],[R+.142,RIM-.036],[R+.157,RIM-.105],
      [R+.129,RIM-.24],[R+.129,ZERO-.13],[R+.091,ZERO-.268],
      [jointR,jointY],[lowerR,glassBearingY],[0,glassBearingY]],true);
    // Preserve the two existing physical material/draw-order regions and
    // names. Their disjoint boundary patches form one closed solid together;
    // neither submits a face buried in the other region.
    const profile=vesselBoundary.parameters.points,span=profile.length-1,
      joint=profile.findIndex(p=>p.x===jointR&&p.y===jointY),
      boundaryP=vesselBoundary.attributes.position,boundaryUV=vesselBoundary.attributes.uv,
      boundaryI=vesselBoundary.index,va=new T.Vector3(),vb=new T.Vector3(),vc=new T.Vector3();
    function vesselPatch(isBottom){
      const remap=new Map(),positions=[],uvs=[],indices=[];
      const vertex=i=>{
        if(!remap.has(i)){
          remap.set(i,positions.length/3);
          positions.push(boundaryP.getX(i),boundaryP.getY(i),boundaryP.getZ(i));
          uvs.push(boundaryUV.getX(i),boundaryUV.getY(i));
        }
        return remap.get(i);
      };
      for(let i=0;i<boundaryI.count;i+=3){
        const band=Math.floor(i/6)%span;
        if((band===0||band>=joint)!==isBottom)continue;
        const a=boundaryI.getX(i),b=boundaryI.getX(i+1),c=boundaryI.getX(i+2);
        va.fromBufferAttribute(boundaryP,a);vb.fromBufferAttribute(boundaryP,b).sub(va);
        vc.fromBufferAttribute(boundaryP,c).sub(va);
        // Remove collapsed lathe apex petals. Reverse this clockwise
        // section's triangles so the real closed boundary faces outward.
        if(vb.cross(vc).lengthSq()<1e-20)continue;
        indices.push(vertex(a),vertex(c),vertex(b));
      }
      const part=keep(new T.BufferGeometry());
      part.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      part.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));part.setIndex(indices);
      part.computeVertexNormals();
      // Join the normal field across the duplicated angular seam. The two
      // material patches keep their own sharp inner-floor contact surfaces.
      const p=part.attributes.position,n=part.attributes.normal,groups=new Map();
      for(let i=0;i<p.count;i++){
        const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e8)).join(',');
        const q=groups.get(key)||[];q.push(i);groups.set(key,q);
      }
      for(const q of groups.values())if(q.length>1){
        const avg=new T.Vector3();
        for(const i of q)avg.add(va.fromBufferAttribute(n,i));
        avg.normalize();for(const i of q)n.setXYZ(i,avg.x,avg.y,avg.z);
      }
      n.needsUpdate=true;part.computeBoundingBox();part.computeBoundingSphere();return part;
    }
    const beaker=vesselPatch(false),bottom=vesselPatch(true);
    assets.delete(vesselBoundary);vesselBoundary.dispose();
    // The circular tube misses the glass bevel. Use the flat bearing surface
    // of the glass, leaving the center open for viewing the liquid from below.
    const seatProfile=turned([[2.25,.287],[2.29,.198],[2.541,.198],[2.552,glassBearingY-.037],
      [2.503,glassBearingY],[2.267,glassBearingY],[2.25,glassBearingY-.009],[2.25,.287]]);
    const rimPath=new T.CatmullRomCurve3(Array.from({length:112},(_,i)=>{
      const a=i*TAU/112,k=spout(a,RIM-.047),r=R+.085+k.extension;
      return new T.Vector3(r*Math.sin(a),RIM-.047+k.rise,r*Math.cos(a));
    }),true);
    const rimTube=keep(new T.TubeGeometry(rimPath,128,.060,11,true));
    // Rolled down from the gripped knob, not a screen overlay: the last
    // millimetres of the same index sweep just clear of the printed scale.
    // Its leading edge reaches a minor tick, so reading from either side
    // no longer projects the much taller hub stripe onto the wrong mark.
    const readingTip=(()=>{
      // Rotor-local radius, half width, back, front. Mirrored cheeks keep
      // the spoke stiff as it leaves the rim and falls towards the plate.
      const profile=[[.348,.0265,.133,.155],[.378,.0255,.134,.151],
        [.394,.024,.131,.144],[.438,.020,.035,.055],
        [.497,.015,-.019,-.007],[.531,.012,-.021,-.016],
        [.603,.005,-.021,-.018],[.612,.002,-.021,-.018]];
      const xyz=[],idx=[];
      for(const [r,w,back,front] of profile)xyz.push(-w,r,front,w,r,front,w,r,back,-w,r,back);
      for(let i=0;i<profile.length-1;i++)for(let j=0;j<4;j++){
        const a=4*i+j,b=4*i+((j+1)%4);idx.push(a,b,b+4,a,b+4,a+4);
      }
      const e=4*(profile.length-1);
      idx.push(0,3,2,0,2,1,e,e+1,e+2,e,e+2,e+3);
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(idx);g.computeVertexNormals();
      // Pale inset on the dark grip, dark enamel only on the light scale.
      g.addGroup(0,4*24,0);g.addGroup(4*24,3*24,1);
      g.addGroup(7*24,6,0);g.addGroup(7*24+6,6,1);
      return keep(g);
    })();
    const rig=grp(scene,'boiling-instrument'),cards=owner?null:grp(scene,'beaker-temperature-captions');
    const mt=(o,m,id)=>{const q=put(o,new T.Sprite(keep(new T.SpriteMaterial({map:m,transparent:true,depthWrite:false,depthTest:false}))));
      q.name=id;q.renderOrder=105;return q;};
    const thermoTop=THERMO_START+THERMO_HEIGHT+.075,bulbY=THERMO_START-.041,
      gaugeAxis=.262,glassBulbRadius=.103,glassNeckRadius=.069,
      thermometerWidth=.750,columnOffset=.154;
    function marks(reverse,isTemperature){
      return base('#fff',{map:map(151,1152,(c,w,h)=>{
        const n=isTemperature?110:250,maxY=isTemperature?.921:.937,minY=isTemperature?.058:.072;
        c.fillStyle=isTemperature?'#f2f4ea':'#e8f5e9';c.fillRect(0,0,w,h);
        c.strokeStyle='#a6c5bd';c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);
        for(let i=0;i<=n;i+=isTemperature?1:25){
          const y=h*(maxY-(maxY-minY)*i/n),major=isTemperature?i%10===0:i%50===0;
          let start,end,ink,weight;
          if(isTemperature){
            // Graduate the strip outside the real glass silhouette. Zero
            // borders the wider bulb. Mirror positions only, never digits.
            const r=i===0?glassBulbRadius:glassNeckRadius,
              clear=w*(.5-(columnOffset+r)/thermometerWidth)-1.5,
              inset=major?6:i%5===0?11:17;
            start=reverse?clear:w-clear;end=reverse?inset:w-inset;
            ink=major?'#254747':i%5===0?'#395e64':'#597371';
            weight=major?4.2:i%5===0?3.4:2.6;
          }else{
            start=w*(reverse?.21:.79);end=start+(reverse?1:-1)*w*(major?.26:.16);
            ink=major?'#395e64':'#739490';weight=major?4.0:2.9;
          }
          c.beginPath();c.moveTo(start,y);c.lineTo(end,y);c.strokeStyle=ink;c.lineWidth=weight;c.stroke();
          if(major)text(c,String(i),w*(isTemperature?(reverse?.72:.265):(reverse?.75:.25)),y,36,'#324f56',w*.516,digits);
        }
        text(c,isTemperature?'°C':'g',w*.493,h*.025,38,'#416a70',w*.70,digits);
      })});
    }
    const tempRulers=[marks(false,true),marks(true,true)],massRulers=[marks(false,false),marks(true,false)];
    function bulbMeridian(radius,neck){
      const end=Math.acos(neck/radius);
      return Array.from({length:25},(_,i)=>{
        const a=-HALF+(end+HALF)*i/24;
        return [i?radius*Math.cos(a):0,bulbY+radius*Math.sin(a)];
      });
    }
    // Two closed surfaces delimit the glass wall and the sealed, connected
    // bulb-and-bore cavity. No glass material occupies the red liquid.
    const capillary=turned([
      ...bulbMeridian(glassBulbRadius,glassNeckRadius),
      [glassNeckRadius,thermoTop-.018],[.064,thermoTop-.009],[.054,thermoTop],[0,thermoTop],
      [0,thermoTop-.021],[.048,thermoTop-.024],[.051,thermoTop-.035],
      ...bulbMeridian(.086,.051).reverse(),
    ]);
    // Separate teaching stations represent independently specified atmospheres.
    // Each vented instrument reads outside air, never pressure inside the water.
    const airRadius=.84,airHeight=1.28,airZ=.30,airOffset=3.52;
    const dialPaper=keep(new T.CircleGeometry(.78,64));
    const airPointer=new T.Shape();
    airPointer.moveTo(0,.493);airPointer.lineTo(.028,.19);airPointer.lineTo(.037,-.14);
    airPointer.lineTo(-.037,-.14);airPointer.lineTo(-.028,.19);airPointer.closePath();
    const airNeedle=keep(new T.ExtrudeGeometry(airPointer,{depth:.010,bevelEnabled:false})),
      airNeedleInk=base('#8e3e2d');
    function airGauge(parent,id,sty){
      const x=-sty.out*airOffset;
      // Bolt the stem to the existing heater ring; no part enters the beaker.
      block(parent,1.15,.14,.25,steel,-sty.out*3.01,.083,airZ).name='barometer-bracket-'+id;
      rod(parent,.095,.51,steel,x,.337,airZ).name='barometer-stem-'+id;
      const casing=grp(parent,'ambient-barometer-'+id,x,airHeight,airZ),hands=[];casing.userData.airTarget=id;
      // Two face covers with spacing posts leave an actual outside-air gap.
      for(let i=0;i<3;i++){const a=TAU*i/3;
        const pin=rod(casing,.056,.18,steel,.69*Math.sin(a),.69*Math.cos(a),0);pin.rotation.x=HALF;}
      const diaphragm=rod(casing,.43,.075,hard,0,0,0);diaphragm.rotation.x=HALF;
      const printed=base('#fff',{map:map(384,384,(c,w,h)=>{
        const mid=w*.5;c.fillStyle='#f6f5e9';c.fillRect(0,0,w,h);
        for(let k=65;k<=105;k++){
          const angle=airAngle(k),sx=Math.sin(angle),sy=-Math.cos(angle),major=k%5===0;
          c.beginPath();c.moveTo(mid+sx*128,mid+sy*128);
          c.lineTo(mid+sx*(major?106:115),mid+sy*(major?106:115));
          c.lineWidth=major?3.6:2;c.strokeStyle=major?'#2d4847':'#587473';c.stroke();
          if(k%10===0)text(c,String(k),mid+sx*163,mid+sy*163,31,'#233f3e',69,digits);
        }
        text(c,'kPa',mid,267,35,'#294e4f',90,digits);
        text(c,sty.id+' · 环境气压',mid,312,28,sty.hue,185);
      })});
      for(const sign of [1,-1]){
        const sideName=sign===1?'front':'back',head=grp(casing,'barometer-'+sideName+'-'+id,0,0,sign*.070);
        if(sign<0)head.rotation.y=PI;
        const cover=rod(head,airRadius,.062,hard,0,0,.030);cover.rotation.x=HALF;
        const scaleFace=mesh(head,dialPaper,printed,0,0,.063);scaleFace.name='barometer-scale-'+id+'-'+sideName;
        const hand=grp(head,'barometer-hand-'+id+'-'+sideName,0,0,.072);
        mesh(hand,airNeedle,airNeedleInk).name='barometer-needle-'+id+'-'+sideName;hands.push(hand);
        const cap=rod(head,.065,.030,steel,0,0,.093);cap.rotation.x=HALF;
      }
      // Locate the central capsule against the rear cover with one short support.
      // The peripheral air gap remains open; this is a teaching model, not a working aneroid mechanism.
      const capsuleSeat=rod(casing,.075,.0375,steel,0,0,-.05325);
      capsuleSeat.name='barometer-capsule-rear-seat-'+id;capsuleSeat.rotation.x=HALF;
      return hands;
    }
    const indexProfile=new T.Shape();
    indexProfile.moveTo(0,0);indexProfile.lineTo(-.155,-.076);indexProfile.lineTo(-.155,.076);indexProfile.closePath();
    const indexSolid=keep(new T.ExtrudeGeometry(indexProfile,{depth:.018,bevelEnabled:false}).translate(0,0,-.009));
    const matrix=new T.Matrix4(),particle=new T.Object3D();
    function buildCup(id,sty){
      const unit=grp(rig,'cup-'+id,sty.x),support=grp(unit,'heater-rest-'+id),vessel=grp(unit,'glass-'+id),
        body=grp(unit,'water-'+id),evap=grp(unit,'boiling-bubbles-'+id),thermo=grp(unit,'thermometer-'+id,sty.out*3.62,0,-.07),
        scale=grp(unit,'water-mass-scale-'+id,sty.out*2.87,0,.36);
      const hue=alloy(sty.hue,.23),pale=alloy(sty.pale,.20),airHands=airGauge(support,id,sty);
      const shade=face(support,6.97,5.95,shadeInk,0,-.46,0);shade.rotation.x=-HALF;shade.renderOrder=-20;shade.name='soft-background-shadow';
      for(const [r,t,y,m] of [[2.61,.096,-.082,hard],[2.53,.119,.111,steel],[2.61,.033,-.161,ramp]]){
        ring(support,r,t,m,0,y,0);
      }
      const seat=mesh(support,seatProfile,milk);seat.name='annular-contact-seat-'+id;
      for(let i=0;i<3;i++){
        const a=TAU*i/3+.35,x=Math.cos(a),z=Math.sin(a),foot=grp(support,'heater-side-foot-'+id,x*2.92,-.135,z*2.92);
        foot.rotation.y=-a;block(foot,1.22,.292,.638,steel,.036,-.052,0);
        block(foot,1.05,.18,.514,hard,.052,-.233,0);block(foot,.973,.078,.532,pale,.035,.115,0);
        rod(foot,.115,.038,hue,.252,.172,0);block(foot,.119,.010,.014,milk,.252,.199,0);
      }
      const sideBadge=grp(support,'heater-status-'+id,0,0,2.60);
      block(sideBadge,.94,.394,.33,ramp,0,-.016,0);
      const bulb=sphere(sideBadge,.099,lampOff,.19,.013,.192);bulb.name='heater-light-'+id;
      block(sideBadge,.279,.055,.022,milk,-.171,.010,.181);
      // Sloped front panel is bolted to this heater, separate from the lamp and vessel.
      const arm=grp(support,'heater-dial-mount-'+id,sty.out*1.76,-.105,2.20);
      arm.rotation.y=Math.atan2(sty.out*2.48,3.10);
      block(arm,.39,.164,1.55,steel,0,0,0);
      const pedestal=grp(support,'heater-control-foot-'+id,sty.out*2.48,0,3.10);
      block(pedestal,1.71,.28,1.12,hard,0,-.318,-.04);
      const panelSupport=block(pedestal,1.56,.34,.47,steel,0,-.015,-.29);
      const dial=grp(pedestal,'heater-power-dial-'+id,0,.245,.084);dial.rotation.x=-.9;
      dial.userData.powerTarget=id;
      const panelBack=block(dial,1.82,1.65,.118,hue,0,0,-.075);
      // Retain the existing foot and connector. Fit the top of its solid
      // backing to the actual sloping rear plate, under the face and pointer.
      // The lower foot, panel pose and printed reading do not move.
      const seatGeometry=keep(new T.BoxGeometry()),seatPosition=seatGeometry.attributes.position,
        slope=Math.cos(dial.rotation.x)/Math.sin(dial.rotation.x),
        backZ=panelBack.position.z-panelBack.scale.z*.5;
      for(let i=0;i<seatPosition.count;i++)if(seatPosition.getY(i)>0){
        const z=panelSupport.position.z+seatPosition.getZ(i)*panelSupport.scale.z,
          y=dial.position.y+slope*(z-dial.position.z)-backZ/Math.sin(dial.rotation.x)+.012;
        seatPosition.setY(i,(y-panelSupport.position.y)/panelSupport.scale.y);
      }
      seatPosition.needsUpdate=true;seatGeometry.computeVertexNormals();
      seatGeometry.computeBoundingBox();seatGeometry.computeBoundingSphere();panelSupport.geometry=seatGeometry;
      const grad=base('#fff',{map:map(512,512,(c,w,h)=>{
        c.fillStyle='#f1eee0';c.fillRect(0,0,w,h);c.strokeStyle='#354c50';
        for(let i=0;i<=50;i++){const a=(-135+i*5.4)*PI/180,X=Math.sin(a),Y=-Math.cos(a),major=i%10===0;
          c.lineWidth=major?6:2.8;c.beginPath();c.moveTo(256+X*198,256+Y*198);c.lineTo(256+X*(major?168:184),256+Y*(major?168:184));c.stroke();
          // Separate the original six numerals from the physical ticks;
          // keep the same numeral height and reserve the face-edge margin.
          if(major)text(c,String(i*10),Math.max(32,Math.min(480,256+X*234)),256+Y*234,35,'#263f40',52,digits);
        }
        // The rotor and both input methods already select half-divisions (5 W).
        // Use a shorter outer witness: even a selected mark has a small visible
        // tail beyond the real metal tip. All fifty-one original graduations stay.
        c.strokeStyle='#415b60';c.lineWidth=2.4;
        for(let step=1;step<100;step+=2){
          const a=(-135+step*2.7)*PI/180,X=Math.sin(a),Y=-Math.cos(a);
          c.beginPath();c.moveTo(256+X*192,256+Y*192);c.lineTo(256+X*202,256+Y*202);c.stroke();
        }
        text(c,'净功率  W',256,465,39,'#31474c',240);
      })});const faceplate=face(dial,1.58,1.58,grad,0,0,-.013);faceplate.name='heater-engraved-scale-'+id;
      const rotor=grp(dial,'heater-power-rotor-'+id,0,0,.01);
      // Keep the original grip diameter. A lower crown lets
      // the far-side tip clear the knob in the horizontal bench view.
      const body0=rod(rotor,.388,.129,hard,0,0,.073);body0.rotation.x=HALF;body0.name='heater-power-hub-'+id;
      for(let j=0;j<24;j++){const a=j*TAU/24,rr=block(rotor,.027,.045,.090,pale,.38*Math.sin(a),.38*Math.cos(a),.0725);rr.rotation.z=-a;}
      const baton=block(rotor,.053,.264,.022,milk,0,.216,.144);baton.name='heater-power-index-'+id;
      mesh(rotor,readingTip,[milk,hard]).name='heater-power-reading-tip-'+id;
      for(const X of [-.827,.827])for(const Y of [-.736,.736]){const bolt=rod(dial,.034,.022,steel,X,Y,-.006);bolt.rotation.x=HALF;}
      // The original raised grip has a deliberate running clearance from
      // the printed plate. Carry it on a seated, genuinely bored bronze/steel
      // collar and a short coaxial shaft; the collar is fixed and only the
      // shaft follows the existing calibrated rotor. Nothing changes the
      // reach, pose or angle of that knob, its pointer or the scale.
      const powerSleeve=keep(new T.LatheGeometry([
        [.104,-.023],[.217,-.023],[.237,-.014],[.237,.006],
        [.217,.014],[.104,.014],[.104,-.023]
      ].map(([r,z])=>new T.Vector2(r,z)),40));
      const powerBore=mesh(dial,powerSleeve,ramp,0,0,0);
      powerBore.rotation.x=HALF;powerBore.name='heater-power-spindle-bushing-'+id;
      const powerShaft=rod(rotor,.095,.075,steel,0,0,0);
      powerShaft.rotation.x=HALF;powerShaft.name='heater-power-spindle-'+id;
      const case0=mesh(vessel,beaker,glass);case0.name='beaker-wall-'+id;case0.renderOrder=9;
      const plate=mesh(vessel,bottom,glassFloor);plate.renderOrder=7;plate.name='clear-bottom-'+id;
      mesh(vessel,rimTube,edge).renderOrder=10;
      ring(vessel,R+.079,.026,edge,0,ZERO-.15,0).renderOrder=8;
      ring(vessel,R+.126,.026,edge,0,ZERO+.061,0).renderOrder=9;
      const side=mesh(body,fluidWall,fluid);side.name='water-volume-'+id;side.renderOrder=3;
      const cap=mesh(body,fluidDisc,surface);cap.rotation.x=-HALF;cap.name='water-plane-'+id;cap.renderOrder=5;
      const meniscus=ring(body,R,.018,lipInk,0,ZERO,0);meniscus.name='meniscus-'+id;meniscus.renderOrder=6;
      const liquidBottom=mesh(body,fluidDisc,fluid,0,ZERO,0);liquidBottom.rotation.x=-HALF;liquidBottom.renderOrder=3;
      const particles=keep(put(evap,new T.InstancedMesh(ball,bubblesMat,MAX_BUBBLES)));
      particles.name='individual-bubble-symbols-'+id;particles.frustumCulled=false;particles.count=0;particles.renderOrder=7;
      particles.boundingSphere=new T.Sphere(new T.Vector3(0,ZERO+HH*.5,0),R+HH*.5);
      const ripples=Array.from({length:3},(_,j)=>{
        const g=ring(evap,1,.017,fluidRipple,0,ZERO+.008,0);g.name='boiling-surface-ripple-'+j;g.renderOrder=7;return g;
      });
      const scaleBack=HH/.865,scaleBase=ZERO-(1-.937)*scaleBack,massCenter=scaleBase+scaleBack*.5;
      // Keep both g-scale pointers outside the glass foot and rolled rim.
      // The external scale sits on a shoe tied to the steel heater ring.
      block(support,.606,.096,.187,ramp,sty.out*2.84,scaleBase-.043,.36).name='mass-scale-shoe-'+id;
      block(scale,.54,scaleBack,.051,milk,0,massCenter,0);
      const massFaces=[],massPointers=[];
      for(const sign of [-1,1]){
        // The common bookend of every tick faces its own cup. Turn the
        // printed arrangement, not the glyphs, to keep both faces readable.
        const q=face(scale,.515,scaleBack,massRulers[sign===sty.out?1:0],0,massCenter,sign*.032);
        q.rotation.y=sign>0?0:PI;massFaces.push(q);
      }
      const floatArrow=grp(scale,'mass-indicator-'+id);
      for(const sign of [-1,1]){
        // The tip just meets the shared tick edge; the solid body sits on
        // the backing, outside both the ticks and the printed numerals.
        const arrow=mesh(floatArrow,indexSolid,hue,-sty.out*.145,0,sign*.0327);
        if(sty.out<0)arrow.rotation.y=PI;
        arrow.name='mass-pointer-'+id+(sign>0?'-front':'-rear');massPointers.push(arrow);
      }
      const tempH=THERMO_HEIGHT/.863,tempBase=THERMO_START-(1-.921)*tempH,tempCenter=tempBase+tempH*.5;
      block(thermo,.89,tempH,.193,steel,0,tempCenter,0);
      block(thermo,.77,tempH,.092,milk,0,tempCenter,.094);
      // The rear printed face has the same solid case backing as the front.
      block(thermo,.77,tempH,.092,milk,0,tempCenter,-.094).name='thermometer-rear-backing-'+id;
      // The external temperature case stands on the heater rim, not the cup.
      const gaugeMount=grp(unit,'thermometer-mount-'+id);
      block(gaugeMount,1.21,.152,.31,ramp,sty.out*3.155,-.113,-.07).name='thermometer-outrigger';
      block(gaugeMount,.314,.28,.25,hard,sty.out*3.51,.01,-.07).name='thermometer-case-saddle';

      // A fixed virtual probe, not the readout's painted red column. Its
      // visible conduit rises from the case and crosses above the open rim.
      const probe=grp(unit,'thermometer-probe-'+id),probeX=sty.out*.43,probeZ=-.07,
        caseX=sty.out*3.62,caseTop=tempBase+tempH,boomY=RIM+.231,
        upper=boomY-.092,stemFloor=SENSE_TOP-.022;
      const cableMaterial=alloy('#57746d',.15),
        copper=alloy('#994523',.09,{shininess:43,specular:'#e0a075'}),
        brass=alloy('#f7c977',.12,{shininess:49,specular:'#f4dcb1'}),
        xyz=(x,y)=>new T.Vector3(x,y,probeZ),path=new T.CurvePath(),sign=sty.out;
      path.add(new T.LineCurve3(xyz(caseX,caseTop-.025),xyz(caseX,boomY-.077)));
      path.add(new T.QuadraticBezierCurve3(xyz(caseX,boomY-.077),xyz(caseX,boomY),xyz(caseX-sign*.094,boomY)));
      path.add(new T.LineCurve3(xyz(caseX-sign*.094,boomY),xyz(probeX+sign*.111,boomY)));
      path.add(new T.QuadraticBezierCurve3(xyz(probeX+sign*.111,boomY),xyz(probeX,boomY),xyz(probeX,upper)));
      mesh(probe,keep(new T.TubeGeometry(path,56,.039,10,false)),cableMaterial,0,0,0).name='probe-over-rim-conduit-'+id;
      rod(probe,.122,.098,ramp,caseX,caseTop+.016,probeZ).name='probe-case-feedthrough-'+id;
      rod(probe,.053,.161,steel,probeX,upper-.043,probeZ).name='probe-upper-coupling-'+id;
      rod(probe,.046,upper-stemFloor,steel,probeX,(stemFloor+upper)*.5,probeZ).name='probe-wetted-stem-'+id;
      // Two contiguous metal surfaces on one short, round sensing sleeve.
      // The machined shoulder provides a contrast cue, not an overlay or light.
      const sensorProfiles=new WeakMap(),sensing=grp(probe,'probe-sensing-tip-'+id,probeX,SENSE_Y,probeZ),
        turn=(profile)=>{const g=keep(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),36));sensorProfiles.set(g,profile.length);return g;},
        seam=[.109,.036];
      mesh(sensing,turn([[0,-.136],[.046,-.132],[.075,-.118],[.094,-.097],[.106,-.069],[.109,-.038],seam]),copper).name='probe-tip-copper-'+id;
      // A flat brass shoulder is the liquid-contact boundary. Keep the collar's
      // upper face fixed, but seat its underside on (not over) that shoulder.
      const shoulder=SENSE_HEIGHT*.5,collarH=.0635;
      mesh(sensing,turn([seam,[.106,.065],[.093,.090],[.075,.111],[.068,.126],[.063,shoulder],[0,shoulder]]),brass).name='probe-tip-brass-'+id;
      rod(probe,.058,collarH,milk,probeX,SENSE_TOP+collarH*.5,probeZ).name='probe-tip-collar-'+id;

      // The air–water interface ends on the actual metal thermometer,
      // particularly while the falling water reveals the brass sensing
      // head. This geometric clearance leaves the ideal mass/heat model
      // and its prescribed water level untouched.
      unit.updateWorldMatrix(true,true);
      const cupInverse=unit.matrixWorld.clone().invert(),surfaceParts=[],cutEps=1e-8;
      probe.traverse(n=>{
        if(!n.isMesh||!/^probe-(?:wetted-stem|tip-copper|tip-brass|tip-collar)-/.test(n.name))return;
        const g=n.geometry,local=new T.Matrix4().multiplyMatrices(cupInverse,n.matrixWorld);
        if(!g.boundingBox)g.computeBoundingBox();
        const bounds=g.boundingBox.clone().applyMatrix4(local);
        surfaceParts.push({g,local,lo:bounds.min.y,hi:bounds.max.y,triangles:null,profileCount:sensorProfiles.get(g),rings:null});
      });
      const turnCross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      // Cache the authored ring vertices in cup coordinates. A
      // vertical cut of a turned conic frustum interpolates those planar
      // quadrilateral strips exactly; their triangle diagonal contributes
      // no extra corner. The straight cylinders use their actual end ring.
      function fastSection(part,y){
        if(!part.rings){
          const p=part.g.attributes.position,v=new T.Vector3(),rows=[];
          if(part.profileCount){
            for(let j=0;j<part.profileCount;j++)rows.push(Array.from({length:36},(_,i)=>v.fromBufferAttribute(p,i*part.profileCount+j).applyMatrix4(part.local).toArray()));
          }else if(part.g===rad){
            const ring=Array.from({length:50},(_,i)=>v.fromBufferAttribute(p,i).applyMatrix4(part.local).toArray());
            rows.push(ring,ring.map(([x,_,z])=>[x,part.lo,z]));
          }else return null;
          part.rings=rows;
        }
        // Adjacent actual rings are planar and have a shared horizontal
        // centre; the outermost one is the complete solid section.
        let best=[],max=-1;
        function take(row){
          const area=Math.abs(row.reduce((n,p,i)=>{const q=row[(i+1)%row.length];return n+p[0]*q[1]-p[1]*q[0];},0));
          if(area>max){best=row;max=area;}
        }
        for(let j=1;j<part.rings.length;j++){
          const a=part.rings[j-1],b=part.rings[j],ya=a[0][1],yb=b[0][1];
          if(y<Math.min(ya,yb)-cutEps||y>Math.max(ya,yb)+cutEps)continue;
          if(Math.abs(ya-y)<=cutEps)take(a.map(v=>[v[0],v[2]]));
          if(Math.abs(yb-y)<=cutEps)take(b.map(v=>[v[0],v[2]]));
          if((ya-y)*(yb-y)<0){
            const t=(y-ya)/(yb-ya);take(a.map((p,i)=>[p[0]+(b[i][0]-p[0])*t,p[2]+(b[i][2]-p[2])*t]));
          }
        }
        if(max<1e-15)return [];
        // Both cylinder and lathe ring winding can be reversed in world
        // xz; the union containment expects counter-clockwise polygons.
        const sign=best.reduce((n,p,i)=>{const q=best[(i+1)%best.length];return n+p[0]*q[1]-p[1]*q[0];},0);
        return sign<0?best.reverse():best;
      }
      function solidSection(part,y){
        if(y<part.lo-cutEps||y>part.hi+cutEps)return [];
        const m=part.local.elements;
        if(Math.abs(m[1])+Math.abs(m[9])<1e-10&&Math.abs(m[5])>1e-8){
          const fast=fastSection(part,y);if(fast)return fast;
        }
        if(!part.triangles){
          const p=part.g.attributes.position,k=part.g.index,v=new T.Vector3(),
            vertices=Array.from({length:p.count},(_,i)=>v.fromBufferAttribute(p,i).applyMatrix4(part.local).toArray());
          part.triangles=Array.from({length:(k?.count??p.count)/3},(_,i)=>{
            const tri=[0,1,2].map(j=>vertices[k?k.getX(3*i+j):3*i+j]);
            return {tri,lo:Math.min(...tri.map(v=>v[1])),hi:Math.max(...tri.map(v=>v[1]))};
          });
        }
        const points=new Map(),add=(x,z)=>points.set(Math.round(x/cutEps)+','+Math.round(z/cutEps),[x,z]);
        for(const {tri,lo,hi} of part.triangles){
          if(y<lo-cutEps||y>hi+cutEps)continue;
          for(let i=0;i<3;i++){
            const a=tri[i],b=tri[(i+1)%3],da=a[1]-y,db=b[1]-y;
            if(Math.abs(da)<=cutEps)add(a[0],a[2]);
            else if(da*db<0&&Math.abs(db)>cutEps){
              const t=da/(da-db);add(a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t);
            }
          }
        }
        const points2=[...points.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
        if(points2.length<3)return [];
        // Individual solid, concentric probe parts have convex sections.
        // Retain the actual polygon chords, not a guessed circular radius.
        const chain=rows=>{const h=[];for(const p of rows){while(h.length>1&&turnCross(h.at(-2),h.at(-1),p)<=1e-13)h.pop();h.push(p);}h.pop();return h;};
        const hull=[...chain(points2),...chain(points2.slice().reverse())];
        return hull.length>=3?hull:[];
      }
      function solidUnion(y){
        const polys=surfaceParts.map(p=>solidSection(p,y)).filter(p=>p.length>=3);
        if(!polys.length)return [];
        // Most sections are a single rod or nested concentric fittings.
        // Verify nesting against every actual corner before choosing it.
        const contains=(poly,p)=>poly.every((a,i)=>turnCross(a,poly[(i+1)%poly.length],p)>=-cutEps);
        const outer=polys.find(p=>polys.every(q=>q.every(v=>contains(p,v))));
        if(outer)return outer;
        // If an exact shoulder has two different tessellations, union its
        // star-shaped outlines at all corner angles and edge crossings.
        const cx=probeX,cz=probeZ,angles=[],angle=p=>Math.atan2(p[1]-cz,p[0]-cx);
        const det=(a,b)=>a[0]*b[1]-a[1]*b[0],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
        for(const p of polys)for(const v of p)angles.push(angle(v));
        for(let i=0;i<polys.length;i++)for(let j=i+1;j<polys.length;j++){
          const P=polys[i],Q=polys[j];
          for(let a=0;a<P.length;a++)for(let b=0;b<Q.length;b++){
            const p=P[a],q=Q[b],u=sub(P[(a+1)%P.length],p),v=sub(Q[(b+1)%Q.length],q),d=det(u,v);
            if(Math.abs(d)<1e-13)continue;
            const delta=sub(q,p),t=det(delta,v)/d,k=det(delta,u)/d;
            if(t>0&&t<1&&k>0&&k<1)angles.push(angle([p[0]+u[0]*t,p[1]+u[1]*t]));
          }
        }
        return angles.sort((a,b)=>a-b).filter((a,i,v)=>!i||a-v[i-1]>1e-9).map(a=>{
          const d=[Math.cos(a),Math.sin(a)];let r=0;
          for(const p of polys)for(let i=0;i<p.length;i++){
            const v=sub(p[(i+1)%p.length],p[i]),w=sub(p[i],[cx,cz]),den=det(d,v);
            if(Math.abs(den)<1e-13)continue;
            const t=det(w,v)/den,k=det(w,d)/den;
            if(t>=0&&k>=-1e-9&&k<=1+1e-9)r=Math.max(r,t);
          }
          return [cx+d[0]*r,cz+d[1]*r];
        });
      }
      const discPositions=fluidDisc.attributes.position,
        discBoundary=Array.from({length:discPositions.count-2},(_,i)=>[discPositions.getX(i+1),discPositions.getY(i+1)]);
      let stemSurface=null,tipSurface=null,surfaceKey=null,tipSignature=null;
      function diskWithOpening(hole){
        if(hole.length<3)return fluidDisc;
        const outline=discBoundary.map(([x,y])=>new T.Vector2(x,y)),opening=hole.map(([x,z])=>new T.Vector2(x,-z)),
          faces=T.ShapeUtils.triangulateShape(outline,[opening]),vertices=[...outline,...opening],position=[],normal=[],uv=[],indices=[];
        for(const v of vertices){position.push(v.x,v.y,0);normal.push(0,0,1);uv.push(v.x/(2*R)+.5,v.y/(2*R)+.5);}
        for(const [i,j,k] of faces){
          const a=vertices[i],b=vertices[j],c=vertices[k];
          if((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)<0)indices.push(i,k,j);else indices.push(i,j,k);
        }
        const geom=keep(new T.BufferGeometry());
        geom.setAttribute('position',new T.Float32BufferAttribute(position,3));
        geom.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
        geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(indices);
        geom.computeBoundingBox();geom.computeBoundingSphere();return geom;
      }
      function setFreeSurface(y){
        const key=y<SENSE_BOTTOM-cutEps?'clear':y>SENSE_TOP+collarH+cutEps?'stem':y;
        if(key===surfaceKey)return;surfaceKey=key;
        // Most of evaporation crosses a straight, stationary stem.
        // Its true hole is constant and can move with the water surface.
        if(key==='stem'){
          if(!stemSurface)stemSurface=diskWithOpening(solidUnion((SENSE_TOP+collarH+upper)*.5));
          cap.geometry=stemSurface;return;
        }
        if(key==='clear'){cap.geometry=fluidDisc;return;}
        const hole=solidUnion(y),
          signature=hole.map(p=>p.map(v=>Math.round(v/cutEps)).join(',')).join(';');
        // Vertical portions of the sensing envelope also retain one
        // exact hole across successive water levels.
        if(signature!==tipSignature){
          if(tipSurface&&tipSurface!==fluidDisc){assets.delete(tipSurface);tipSurface.dispose();}
          tipSurface=diskWithOpening(hole);tipSignature=signature;
        }
        cap.geometry=tipSurface;
      }
      const readX=-sty.out*columnOffset,readingNode=grp(thermo,'temperature-column-'+id),tubes=[],temperatureFaces=[];
      for(const sign of [-1,1]){
        // The columns face inward on opposite sides. Match each printed tick edge
        // to its column, without mirroring the glyphs on either face.
        const p=face(thermo,thermometerWidth,tempH,tempRulers[sign===sty.out?1:0],0,tempCenter,sign*.149);
        p.rotation.y=sign>0?0:PI;temperatureFaces.push(p);
        mesh(thermo,capillary,barGlass,readX,0,sign*gaugeAxis).name='temperature-capillary-glass-'+id+'-'+sign;
        // Seat the envelope on the original case, below zero and above the
        // last graduation, so neither support crosses the live scale or bore.
        for(const [kind,y,r,h] of [['bulb',bulbY,glassBulbRadius,.037],['neck',thermoTop-.032,glassNeckRadius,.024]]){
          const back=.089,front=gaugeAxis-r+.007;
          block(thermo,.053,h,front-back,steel,readX,y,sign*(back+front)*.5).name='temperature-capillary-seat-'+kind+'-'+id+'-'+sign;
        }
        tubes.push(rod(readingNode,.042,1,ink,readX,THERMO_START,sign*gaugeAxis));
        sphere(readingNode,.078,ink,readX,bulbY,sign*gaugeAxis);
        block(thermo,.31,.063,.098,pale,0,tempBase+.073,sign*.206);
      }
      const Tmap=map(482,172);
      let card;
      if(owner){
        // The housing carries its own two opaque faces. No camera-space labels.
        const x=sty.out*.60;
        block(thermo,.18,.20,.16,steel,sty.out*.535,caseTop-.53,0).name='readout-clamp-'+id;
        block(thermo,.16,1.19,.14,steel,x,caseTop+.165,0).name='readout-stem-'+id;
        card=grp(thermo,'thermometer-card-'+id,x,caseTop+1.30,0);
        block(card,2.80,1.08,.16,hard,0,0,0).name='readout-case-'+id;
        const paper=base('#fff',{map:Tmap});
        for(const sign of [1,-1]){
          const pane=face(card,2.66,.95,paper,0,0,sign*.083);
          pane.name='readout-'+(sign===1?'front-':'back-')+id;
          if(sign<0)pane.rotation.y=PI;
        }
      }else card=mt(cards,Tmap,'thermometer-card-'+id);
      let prec=null,oldCard=null,oldDepth=null,oldTemp=undefined,oldPressure;
      function paint(q,probeExposed,force=false){
        const value=reading(q),phase=stateName[q.phase]??'',
          s=phase+(probeExposed&&q.temperature!==null?' · 探头露出':''),key=value+'|'+s;
        // The printed two-decimal plaque can stay the same while a lawful
        // exact source changes. Do not leave its source metadata stale.
        const source={device:id,phase:q.phase,modelTemperature:q.temperature,formatted:value,probeExposed};
        if(!force&&key===oldCard){if(card.userData.modelTemperature!==q.temperature)card.userData=source;return;}
        oldCard=key;
        const im=Tmap.image,c=im.getContext('2d'),w=im.width,h=im.height;
        c.fillStyle='#f8faec';c.fillRect(1,1,w-2,h-2);c.strokeStyle=sty.hue;c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);
        c.fillStyle=sty.pale;c.fillRect(8,8,128,h-16);
        c.fillStyle=sty.hue;for(let i=0;i<sty.notches;i++)c.fillRect(24+12*i,30,6,h-60);
        text(c,sty.label,83,h*.526,45,sty.hue,96);
        text(c,value,311,h*.358,60,'#294e53',316,digits);
        text(c,s,310,h*.761,39,q.phase==='dry'?'#875744':'#476f70',300);
        Tmap.needsUpdate=true;
        card.userData=source;
      }
      // Prepare steady emission sites once. The old visual rates set the
      // illustrative transit, not a measured bubble speed or a steam count.
      // The old random seeds can place two intact bubbles in virtually
      // the same column. Keep their timing and sizes, but reserve disjoint
      // horizontal swept envelopes before assigning emission sites. A
      // ripple must also stay clear of the metal probe even as it grows.
      const wobble=Math.hypot(.035,.03),maxBubble=.126,clearance=.012;
      const probeExtent=(()=>{
        let largest=0;const v=new T.Vector3();
        for(const p of surfaceParts){
          const a=p.g.attributes.position;
          for(let i=0;i<a.count;i++){
            v.fromBufferAttribute(a,i).applyMatrix4(p.local);
            largest=Math.max(largest,Math.hypot(v.x-probeX,v.z-probeZ));
          }
        }
        return Math.ceil(largest*1e6)/1e6;
      })();
      const rippleReach=(.06+.49*.55)*1.017+wobble+probeExtent+clearance;
      const sites=[];
      function clearSite(x,z,extent){
        if(Math.hypot(x,z)+extent+clearance>R)return false;
        // Use the same bank in both cups: the probes are mirrored, so
        // even equal-condition comparisons keep the same illustrative paths.
        for(const px of [-Math.abs(probeX),Math.abs(probeX)])
          if(Math.hypot(x-px,z-probeZ)<rippleReach)return false;
        return sites.every(s=>Math.hypot(x-s.x,z-s.z)>=extent+s.extent+clearance);
      }
      for(let i=0;i<MAX_BUBBLES;i++){
        const a=TAU*deterministic(i,19),r=(.18+.77*Math.sqrt(deterministic(i,42)))*(R-.114),
          rate=.96+.65*deterministic(i,71),size=.60+.40*deterministic(i,50),extent=maxBubble*size+wobble,
          x0=r*Math.cos(a),z0=r*Math.sin(a);
        let x=x0,z=z0;
        if(!clearSite(x,z,extent)){
          // Preserve every already usable seed; for a conflicting one,
          // find the nearest available sampled offset in a stable order.
          const start=TAU*deterministic(i,123);let found=false;
          for(let j=1;j<=Math.ceil(2*R/.035)&&!found;j++){
            const d=j*.035;
            for(let k=0;k<48;k++){
              const a0=start+TAU*k/48,xx=x0+d*Math.cos(a0),zz=z0+d*Math.sin(a0);
              if(clearSite(xx,zz,extent)){x=xx;z=zz;found=true;break;}
            }
          }
          if(!found)throw new Error('Boiling symbol packing unavailable');
        }
        sites.push({x,z,extent,rate,delay:i===0?0:(.07+.76*deterministic(i,86))/rate,
          size,exitX:x+Math.sin(2*i)*.035,exitZ:z+Math.cos(i)*.03});
      }
      function updateParticles(q,time,wline,show){
        const physical=q.phase==='boiling'&&q.vaporMass>0&&q.vaporRate>0&&q.remainingMass>0,
          layerH=wline-ZERO,ok=physical&&show&&layerH>=.039,
          strength=clamp(Math.sqrt(q.vaporRate/.222),0,1),
          streams=ok?Math.min(MAX_BUBBLES,2+Math.floor(35*strength)):0;
        evap.visible=ok;
        if(!streams){particles.count=0;}
        else if(!prec||prec.t!==time||prec.key!==q||!prec.show){
          // P is constant during the model plateau. Q_latent/P gives
          // elapsed boiling time *in this cup*, even when adjacent exact
          // time inputs have rounded to the same binary stopwatch time.
          const age=q.latentEnergy/q.power,rBase=Math.min(maxBubble,layerH*.219),
            skin=Math.min(.001,layerH*.005);
          let count=0;
          for(let i=0;i<streams;i++){
            const s=sites[i],cycles=(age-s.delay)*s.rate;
            if(cycles<0)continue;
            const f=cycles-Math.floor(cycles),r=rBase*s.size*(.65+.35*f)*Math.sqrt(Math.min(1,6*f)),
              y=ZERO+skin+r+f*Math.max(0,layerH-2*(r+skin));
            particle.position.set(s.x+Math.sin(f*TAU+2*i)*.035,y,s.z+Math.cos(f*TAU+i)*.03);
            particle.scale.setScalar(r);particle.updateMatrix();matrix.copy(particle.matrix);
            particles.setMatrixAt(count++,matrix);
          }
          particles.count=count;particles.instanceMatrix.needsUpdate=true;
          for(const [j,n] of ripples.entries()){
            // Follow one actual stream per reused ring; the ring only
            // begins when that site's first bubble has reached this surface.
            const s=sites[Math.floor(j*streams/3)],cycles=(age-s.delay)*s.rate,
              f=cycles-Math.floor(cycles),quota=Math.max(1,Math.floor(strength*3.99));
            n.visible=layerH>.13&&j<quota&&cycles>=1&&f<.55;
            if(!n.visible)continue;
            n.scale.setScalar(Math.min(.06+.49*f,(R-Math.hypot(s.exitX,s.exitZ)-.012)/1.017));
            n.position.set(s.exitX,wline+.007,s.exitZ);
          }
        }
        evap.userData={enabled:ok,physicalBoiling:physical,count:particles.count,vaporRate:q.vaporRate,
          staticTime:time,notAMoleculeCount:true,belowVisibleDepth:show&&physical&&!ok};
      }
      function apply(q,t,show,force=false){
        const Y=waterline(q.remainingMass),h=Y-ZERO;
        if(force||oldPressure!==q.pressure){
          oldPressure=q.pressure;
          for(const hand of airHands)hand.rotation.z=pressureNeedleAngle(q.pressure);
        }
        if(force||oldDepth!==q.remainingMass){
          oldDepth=q.remainingMass;body.visible=h>0;
          side.position.y=ZERO+h*.5;side.scale.y=h;cap.position.y=floatArrow.position.y=Y;setFreeSurface(Y);
          const thin=Math.min(1,h/.036);
          meniscus.scale.z=thin;meniscus.position.y=Y-.018*thin;
          body.userData={heightCm:h,waterline:Y,massG:q.remainingMass,massCapacityG:CAP,sameScale:true};
        }
        if(force||oldTemp!==q.temperature){
          oldTemp=q.temperature;
          readingNode.visible=q.temperature!==null;
          if(q.temperature!==null){
            const top=temperatureLine(q.temperature),length=top-THERMO_START;
            tubes.forEach(n=>{n.position.y=(THERMO_START+top)*.5;n.scale.y=length;});
            readingNode.userData={temperature:q.temperature,topY:top,accurate:true,units:'°C'};
          }else readingNode.userData={temperature:null,topY:null,accurate:true,units:'°C'};
        }
        bulb.material=q.heaterOn?lampOn:lampOff;bulb.userData={heaterOn:q.heaterOn,signalOnly:true};
        unit.userData={id,temperature:q.temperature,temperatureUnit:'°C',waterMassG:q.remainingMass,phase:q.phase,
          pressureKPa:q.pressure,powerW:q.power,heaterOn:q.heaterOn,openModelVessel:true};
        const exposed=probeExposed(q);
        probe.userData={modelOnly:true,tipImmersed:q.temperature!==null&&!exposed,tipTopCm:SENSE_TOP,tipBottomCm:SENSE_BOTTOM,
          immersionCm:Math.max(0,Math.min(SENSE_HEIGHT,Y-SENSE_BOTTOM))};
        paint(q,exposed,force);updateParticles(q,t,Y,show);
        prec={t,key:q,show};
      }
      // Three resets render-list group priority at each nested Group.
      const renderGroups=[];
      unit.traverse(n=>{if(n.isGroup)renderGroups.push(n);});
      return {unit,card,shade,apply,renderGroups,dial,rotor,thermo,temperatureFaces,tubes,readingNode,massScale:scale,massFaces,massPointers};
    }
    const cups=Object.fromEntries(Object.entries(style).map(([k,v])=>[k,buildCup(k,v)]));
    if(owner){
      scene.name='boiling-water-apparatus';scene.visible=false;owner.mount.add(scene);
      let disposed=false,lastOrder='';
      const depthA=new T.Vector3(),depthB=new T.Vector3();
      // This only stages the model. The host owns every draw and its evidence receipt.
      function sync(q,camera,showBubbles=true,force=false){
        if(disposed)return false;
        if(q?.ok!==true||!q.groups?.a||!q.groups?.b||!Number.isFinite(q.t)||!camera?.isCamera){
          scene.visible=false;return false;
        }
        camera.updateWorldMatrix(true,false);scene.updateWorldMatrix(true,true);
        const far=cups.a.unit.getWorldPosition(depthA).applyMatrix4(camera.matrixWorldInverse).z<
          cups.b.unit.getWorldPosition(depthB).applyMatrix4(camera.matrixWorldInverse).z?'a':'b';
        for(const [id,n] of Object.entries(cups)){
          n.apply(q.groups[id],q.t,showBubbles!==false,force);
          if(lastOrder!==far)for(const g of n.renderGroups)g.renderOrder=id===far?-1:0;
          const watts=q.groups[id].power;
          n.rotor.rotation.z=(135-watts*270/500)*PI/180;n.rotor.userData={watts,committedW:watts,preview:false};
          n.shade.visible=false;
        }
        lastOrder=far;scene.userData={t:q.t,idealModel:true,noSteamClouds:true,oneWaterScaleInG:true,illustratesBubblesOnly:true};
        scene.visible=true;return true;
      }
      function destroy(){if(disposed)return;disposed=true;scene.removeFromParent();scene.clear();assets.forEach(x=>x.dispose());assets.clear();}
      return Object.freeze({root:scene,sync,destroy});
    }
    // The pitch poles expose the real angled feet, which can project beyond
    // the nominal beaker envelope. Cache their static world vertices once;
    // don't enlarge the front view using a larger rectangular prism.
    const feet=[];
    rig.updateMatrixWorld(true);
    rig.traverse(n=>{
      if(!n.isMesh||!n.parent.name.startsWith('heater-side-foot-'))return;
      const p=n.geometry.attributes.position,v=new T.Vector3();
      for(let i=0;i<p.count;i++)feet.push(...v.fromBufferAttribute(p,i).applyMatrix4(n.matrixWorld).toArray());
    });
    const knobBounds=[];
    for(const c of Object.values(cups)){
      const b=new T.Box3().setFromObject(c.dial.parent,true);
      for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])knobBounds.push(x,y,z);
    }
    const aim=[0,4.10,0],shift=new T.Vector3(),forward=new T.Vector3(),mark=new T.Vector3();
    const cupA=new T.Vector3(),cupB=new T.Vector3();
    let width=1,height=1,px0=0,dead=false,farCup=null;
    function fit(o){
      const c=o.camera??{},aspect=width/height;
      if(o.view==='top'){cam.position.set(0,aim[1]+51,0);cam.up.set(0,0,-1);}
      else if(o.view==='front'||o.view==='side'){cam.position.set(0,aim[1],51);cam.up.set(0,1,0);}
      else{
        const p=O.pose({azimuth:finite(c.azimuth,defaults.azimuth),elevation:finite(c.elevation,defaults.elevation)},aim,51);
        cam.position.set(...p.position);cam.up.set(...p.up);
      }
      cam.lookAt(...aim);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements;
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      function consider(x,y,z){
        const a=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13];
        l=Math.min(l,a);r=Math.max(r,a);b=Math.min(b,v);t=Math.max(t,v);
      }
      for(const q of Object.values(style))for(const x of [q.x-4.18,q.x+4.18])
        for(const y of [-.43,RIM+.362])for(const z of [-3.07,3.07])consider(x,y,z);
      for(let i=0;i<feet.length;i+=3)consider(feet[i],feet[i+1],feet[i+2]);
      const bandW=Math.min(width*.41,205),bandH=Math.min(height*.136,bandW*.352),
        top=width<470?13:20,bottom=bandH+23,visH=Math.max(height*.63,height-top-bottom),
        visW=Math.max(width*.89,width-(width<470?24:54)),zoom=clamp(finite(c.zoom,1),.74,2.55),
        base=Math.max((r-l)*height/(2*visW),(t-b)*height/(2*visH),4.0),
        safe=Math.max((r-l)*height/(2*Math.max(width*.94,width-10)),(t-b)*height/(2*(visH+7)),3.5),
        F=c.allowCrop===true?base/zoom:Math.max(safe,base/zoom),
        x=(l+r)*.5,y=(b+t)*.5-(bottom-top)*F/height;
      shift.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);
      cam.position.add(shift);cam.updateMatrixWorld(true);
      // Preserve the original optical axis and scale unless a real control could clip.
      let framed=F,low=b-y;
      if(c.allowCrop!==true)for(let i=0;i<knobBounds.length;i+=3){
        const X=knobBounds[i],Y=knobBounds[i+1],Z=knobBounds[i+2];
        const vertical=m[1]*X+m[5]*Y+m[9]*Z+m[13];
        low=Math.min(low,vertical);
        framed=Math.max(framed,Math.abs(m[0]*X+m[4]*Y+m[8]*Z+m[12])/(aspect*.96),Math.abs(vertical)/.96);
      }
      // Reserve one bottom row for the existing temperature readouts, not only the glass.
      if(c.allowCrop!==true)framed=Math.max(framed,-low/(Math.max(.35,1-2*(bandH+16)/height)));
      cam.top=framed;cam.bottom=-framed;cam.left=-framed*aspect;cam.right=framed*aspect;cam.updateProjectionMatrix();cam.getWorldDirection(forward);
      // The two instruments occupy disjoint world-X slabs. An orthographic
      // ray that crosses both must encounter the slabs in this order. Draw
      // the whole far instrument first without changing any local glass,
      // liquid or bubble priorities. Keep the external captions above both.
      const far=forward.x>0?'b':'a';
      if(far!==farCup){
        farCup=far;
        for(const [id,n] of Object.entries(cups))for(const g of n.renderGroups)g.renderOrder=id===far?-1:0;
      }
      cups.a.unit.getWorldPosition(cupA).project(cam);
      cups.b.unit.getWorldPosition(cupB).project(cam);
      const px=2*framed/height,separation=(cupB.x-cupA.x)*width*.5,bodyBottom=(framed-low)/px;
      // At a near-vertical alignment, read the upper vessel first.
      // Prior views must never assign this frame's captions to the wrong side.
      const vertical=(cupA.y-cupB.y)*height*.5;
      const aLeft=Math.abs(separation)>.5?separation>0:vertical>=-.5;
      const dx=Math.min(width*.5-bandW*.5-9,Math.max(Math.abs(separation)*.5,bandW*.5+6)),row=clamp(bodyBottom+bandH*.5+9,height*.56,height-bandH*.5-7);
      for(const [id,n] of Object.entries(cups)){
        const left=(id==='a')===aLeft;
        n.shade.visible=forward.y<-.037;
        n.card.scale.set(bandW*px,bandH*px,1);
        mark.set((left?-dx:dx)*px,framed-row*px,-10).applyMatrix4(cam.matrixWorld);
        n.card.position.copy(mark);n.card.userData.screenSide=left?'left':'right';
      }
    }
    let paint=null;
    const rect=()=>{const r=canvas.getBoundingClientRect?.();return r?[r.left,r.top,r.width,r.height,canvas.clientWidth,canvas.clientHeight]:null;};
    // A dial or journal receipt belongs to one actual sufficiently sized
    // surface of this exact renderer. Three's setSize rounds backing pixels
    // down after applying the same capped pixel ratio used by render below.
    function surfaceWitness(){
      const gl=renderer.getContext?.(),b=rect(),seq=renderer.info?.render?.frame,
        ratio=Math.min(root.devicePixelRatio||1,width>=850?1.47:1.65);
      if(dead||canvas.hidden||root.document?.hidden||renderer.domElement!==canvas||
        gl?.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(seq)||seq<0||
        !b||!b.every(Number.isFinite)||b[2]<32||b[3]<32||b[4]!==width||b[5]!==height||
        !Number.isFinite(ratio)||ratio<=0||ratio!==px0||renderer.getPixelRatio?.()!==ratio)return null;
      const W=Math.floor(width*ratio),H=Math.floor(height*ratio);
      if(W<32||H<32||canvas.width!==W||canvas.height!==H||
        gl.drawingBufferWidth!==W||gl.drawingBufferHeight!==H)return null;
      return {gl,b,seq,ratio,W,H};
    }
    function sameSurface(a,b){
      return !!(a&&b&&a.gl===b.gl&&a.ratio===b.ratio&&a.W===b.W&&a.H===b.H&&
        a.b.slice(2).every((v,i)=>v===b.b[i+2]));
    }
    function currentSurface(){
      const s=surfaceWitness();
      // A rejected surface retires this receipt; restoring the extent or
      // its binding by itself cannot re-issue an earlier observation.
      if(!sameSurface(paint?.surface,s)||s.seq!==paint.frame||
        !(renderer.info?.render?.triangles>0)){paint=null;return null;}
      return s;
    }
    // Only an intact presentation can be refreshed for a new gesture.
    // A size, frame or context change is not a translation.
    function originMoved(snap){
      const s=currentSurface();
      return !!s&&paint.q===snap&&!!paint.b&&(paint.b[0]!==s.b[0]||paint.b[1]!==s.b[1]);
    }
    function powerGripReady(snap,focus){
      const s=currentSurface();
      return !!(s&&paint.q===snap&&paint.f===focus&&!paint.temperature&&
        paint.b?.every((v,i)=>v===s.b[i]));
    }
    function observationReady(snap){
      // Scientific readout identity, not the screen-origin lease used by a
      // pointer grip. An ordinary scroll can move the same submitted view.
      return !!(currentSurface()&&paint.q===snap);
    }
    function powerPick(x,y,snap,focus,touch=false,airOnly=false){
      if(!powerGripReady(snap,focus))return null;
      const b=rect();if(!Number.isFinite(x)||!Number.isFinite(y)||x<b[0]||y<b[1]||x>b[0]+b[2]||y>b[1]+b[3])return null;
      const ray=new T.Raycaster(),V=()=>new T.Vector3();
      function first(s,t){
        if(s<b[0]||t<b[1]||s>b[0]+b[2]||t>b[1]+b[3])return null;
        ray.setFromCamera({x:(s-b[0])*2/b[2]-1,y:1-(t-b[1])*2/b[3]},cam);
        for(const h of ray.intersectObject(scene,true)){
          const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex||0]:o.material;
          if((!o.isMesh&&!o.isSprite)||!m||!m.visible||m.transparent&&m.opacity<.94)continue;
          let target='',p=o;for(;p&&p.visible;p=p.parent){
            const id=airOnly?p.userData.airTarget:p.userData.powerTarget;if(id)target=id;
          }
          if(p)continue;if(airOnly)return target?{id:target}:false;
          if(!target||focus&&target!==focus)return false;
          const panel=cups[target].dial,normal=V().set(0,0,1).transformDirection(panel.matrixWorld),ctr=panel.getWorldPosition(V());
          if(normal.dot(ray.ray.direction)>-.2)return false;
          const dst=ray.ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(normal,ctr),V());if(!dst)return false;
          const k=panel.worldToLocal(dst),r=Math.hypot(k.x,k.y),theta=Math.atan2(k.x,k.y)*180/PI;
          return {id:target,w:r<.16||Math.abs(theta)>139?null:Math.max(0,Math.min(500,Math.round((theta+135)/270*100)*5))};
        }return null;
      }
      const hit=first(x,y);if(hit||hit===false||focus||!touch)return hit||null;
      for(const [a,c] of [[0,5],[0,-5],[5,0],[-5,0]]){const h=first(x+a,y+c);if(h)return h;}
      return null;
    }
    // A separate observation uses only the original mounted instrument,
    // current normal-camera first solid and current native frame. No extra
    // renderer, scale texture, label or duplicate model is created.
    function firstTemperatureSolid(ray){
      const hits=ray.intersectObject(scene,true);
      // The existing screen-facing numeric plaque is visibly drawn above
      // solids (depthTest=false). A tap on its actual painted texel is not
      // permission to grab a temperature case behind the plaque.
      const displayed=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
      for(const h of hits){
        const o=h.object,m=o.material;if(!o.isSprite||!m||m.depthTest!==false||m.visible===false||m.opacity<.94||!displayed(o))continue;
        const im=m.map?.image;
        if(h.uv&&im?.width>0&&im.height>0&&im.getContext)try{
          const x=clamp(Math.floor(h.uv.x*im.width),0,im.width-1),y=clamp(Math.floor((1-h.uv.y)*im.height),0,im.height-1);
          if(im.getContext('2d').getImageData(x,y,1,1).data[3]===0)continue;
        }catch(_){}
        return o;
      }
      for(const h of hits){
        const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex||0]:o.material;
        if(!o.isMesh||!m||m.visible===false||m.transparent&&m.opacity<.94||m.colorWrite===false||m.depthWrite===false)continue;
        let p=o;for(;p&&p.visible;p=p.parent){}if(!p)return o;
      }return null;
    }
    function strictTemperatureFrame(snap){
      const gl=renderer.getContext?.(),b=rect();
      return !!(paint?.strict&&paint.q===snap&&paint.gl===gl&&gl?.canvas===canvas&&gl.isContextLost?.()===false&&
        gl.drawingBufferWidth>1&&gl.drawingBufferHeight>1&&renderer.info?.render?.frame===paint.frame&&
        b&&b[2]>=32&&b[3]>=32&&paint.b?.every((v,i)=>v===b[i])&&!root.document?.hidden&&!canvas.hidden);
    }
    // A near-view gauge press can only locate its existing condition input.
    // Keep the exact presented surface and first painted physical casing;
    // this is not authority to change pressure or record a new observation.
    function beginAirEdit(x,y,snap){
      const receipt=paint,valid=()=>!!receipt&&paint===receipt&&receipt.view==='barometers'&&
        powerGripReady(snap,'')&&strictTemperatureFrame(snap);
      function hit(x,y){
        if(!valid()||![x,y].every(Number.isFinite))return '';
        const b=receipt.b;if(x<b[0]||x>b[0]+b[2]||y<b[1]||y>b[1]+b[3])return '';
        const ray=new T.Raycaster();ray.setFromCamera({x:(x-b[0])*2/b[2]-1,y:1-(y-b[1])*2/b[3]},cam);
        ray.near=cam.near;ray.far=cam.far;
        for(let p=firstTemperatureSolid(ray);p;p=p.parent){
          if(p.userData.airTarget==='a'||p.userData.airTarget==='b')return p.userData.airTarget;
        }
        return '';
      }
      const id=hit(x,y);
      return id?Object.freeze({id,valid,hit}):null;
    }
    function temperaturePick(x,y,snap){
      if(!strictTemperatureFrame(snap)||paint.f||paint.temperature||paint.view==='barometers'||![x,y].every(Number.isFinite))return null;
      const b=rect();if(x<b[0]||x>b[0]+b[2]||y<b[1]||y>b[1]+b[3])return null;
      const ray=new T.Raycaster();ray.setFromCamera({x:(x-b[0])*2/b[2]-1,y:1-(y-b[1])*2/b[3]},cam);
      ray.near=cam.near;ray.far=cam.far;
      const hit=firstTemperatureSolid(ray);if(!hit)return null;
      for(const [id,n] of Object.entries(cups)){
        let p=hit;while(p&&p!==n.thermo)p=p.parent;if(!p)continue;
        for(const sign of [-1,1]){
          const face=n.temperatureFaces[sign>0?1:0],normal=new T.Vector3(0,0,1).transformDirection(face.matrixWorld);
          if(normal.dot(ray.ray.direction)<-.22)return {id,sign};
        }
      }return null;
    }
    function fitTemperature(request){
      const n=cups[request?.id],sign=request?.sign;if(!n||(sign!==1&&sign!==-1)||width<200||height<460)return false;
      const face=n.temperatureFaces[sign>0?1:0],bounds=new T.Box3().setFromObject(n.thermo,true),ctr=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3()),a=width/height;
      const normal=new T.Vector3(0,0,1).transformDirection(face.matrixWorld);
      cam.up.set(0,1,0).transformDirection(face.matrixWorld);cam.position.copy(ctr).addScaledVector(normal,24);cam.lookAt(ctr);
      const F=Math.max(size.y*.5+.19,(size.x*.5+.19)/a);cam.top=F;cam.bottom=-F;cam.left=-F*a;cam.right=F*a;
      cam.updateMatrixWorld(true);cam.updateProjectionMatrix();
      const point=(x,y)=>face.localToWorld(new T.Vector3(x,y,0));
      for(const x of [-.5,.5])for(const y of [-.5,.5]){
        const p=point(x,y).project(cam);if(Math.abs(p.x)>.97||Math.abs(p.y)>.97)return false;
      }
      const span=Math.abs(point(0,.5).project(cam).y-point(0,-.5).project(cam).y)*height*.5;
      if(span<440)return false;
      const ray=new T.Raycaster();
      function exposed(world,body){
        const p=world.project(cam);if(Math.abs(p.x)>1||Math.abs(p.y)>1)return false;
        ray.setFromCamera(new T.Vector2(p.x,p.y),cam);ray.near=cam.near;ray.far=cam.far;
        return firstTemperatureSolid(ray)===body;
      }
      const reverse=sign===style[request.id].out;
      for(const tick of [0,20,40,60,80,100,110]){
        if(!exposed(point((reverse?.72:.265)-.5,.5-(.921-.863*tick/110)),face))return false;
      }
      // The actual red liquid column, not a proxy indicator, must also be
      // seen when it exists. At dry state the original empty bore is valid.
      const tube=n.tubes[sign>0?1:0];
      if(n.readingNode.visible&&!exposed(tube.localToWorld(new T.Vector3(0,.49,sign)),tube))return false;
      return true;
    }
    // A fixed 100 g reading window on the actual mounted mass ruler.
    // The original 0–250 g instrument and model level are untouched.
    // Check the same real first-opaque surfaces as the existing temperature
    // observation. The lower front scale may be blocked by the heater dial;
    // only the other actual printed face is a legitimate alternative.
    function fitMass(request,eye=cam,requirePointer=false){
      const n=cups[request?.id],sign=request?.sign,center=request?.center;
      if(!n||(sign!==1&&sign!==-1)||!Number.isInteger(center)||center<50||center>200||center%25!==0||width<200||height<280)return false;
      const face=n.massFaces[sign>0?1:0],at=face.getWorldPosition(new T.Vector3()),normal=new T.Vector3(0,0,1).transformDirection(face.matrixWorld);
      at.y=waterline(center);
      eye.up.set(0,1,0).transformDirection(face.matrixWorld);eye.position.copy(at).addScaledVector(normal,24);eye.lookAt(at);
      const F=(waterline(center+50)-waterline(center-50))*.5+.19,a=width/height;
      eye.top=F;eye.bottom=-F;eye.left=-F*a;eye.right=F*a;eye.updateMatrixWorld(true);eye.updateProjectionMatrix();
      const point=(x,y)=>face.localToWorld(new T.Vector3(x,y,0)),ray=new T.Raycaster();
      const span=Math.abs(point(0,.5).project(eye).y-point(0,-.5).project(eye).y)*height*.5;
      // The original native label's measured ink is at least 21 texels of
      // 1152. Refuse a view too small to read the actual printed numerals.
      if(span*21/1152<10)return false;
      function exposed(world,body){
        const z=world.project(eye);if(Math.abs(z.x)>.98||Math.abs(z.y)>.98)return false;
        ray.setFromCamera(new T.Vector2(z.x,z.y),eye);ray.near=eye.near;ray.far=eye.far;
        return firstTemperatureSolid(ray)===body;
      }
      const reverse=sign===style[request.id].out,tx=(reverse?.75:.25)-.5;
      let ticks=0;
      for(let tick=0;tick<=250;tick+=50){
        if(tick<center-50||tick>center+50)continue;
        const y=.5-(.937-.865*tick/250);ticks++;
        for(const x of [tx-.25,tx+.25])for(const dy of [-.014,.014]){
          const z=point(x,y+dy).project(eye);if(Math.abs(z.x)>.98||Math.abs(z.y)>.98)return false;
        }
        if(!exposed(point(tx,y),face))return false;
      }
      if(ticks<2)return false;
      if(!requirePointer)return true; // while time changes do not chase the pointer
      const pointer=n.massPointers[sign>0?1:0],P=pointer.geometry.attributes.position,I=pointer.geometry.index;
      for(let i=0;i+2<(I?.count??P.count);i+=3){
        const center=new T.Vector3();
        for(let j=0;j<3;j++)center.add(new T.Vector3().fromBufferAttribute(P,I?I.getX(i+j):i+j));
        if(exposed(pointer.localToWorld(center.multiplyScalar(1/3)),pointer))return true;
      }
      return false;
    }
    function massPick(x,y,snap){
      if(!strictTemperatureFrame(snap)||paint.f||paint.temperature||paint.view==='barometers'||![x,y].every(Number.isFinite))return null;
      const b=rect();if(x<b[0]||x>b[0]+b[2]||y<b[1]||y>b[1]+b[3])return null;
      const ray=new T.Raycaster();ray.setFromCamera({x:(x-b[0])*2/b[2]-1,y:1-(y-b[1])*2/b[3]},cam);
      ray.near=cam.near;ray.far=cam.far;const hit=firstTemperatureSolid(ray);if(!hit)return null;
      for(const [id,n] of Object.entries(cups)){
        let p=hit;while(p&&p!==n.massScale)p=p.parent;if(!p)continue;
        const first=[1,-1].find(sign=>new T.Vector3(0,0,1).transformDirection(n.massFaces[sign>0?1:0].matrixWorld).dot(ray.ray.direction)<-.22);
        if(!first)return null;
        const center=clamp(Math.round(snap.groups[id].remainingMass/25)*25,50,200),prior=Object.values(cups).map(n=>n.card.visible);
        try{
          for(const n of Object.values(cups))n.card.visible=false;
          for(const sign of [first,-first]){
            const target={kind:'mass',id,sign,center};
            if(fitMass(target,cam.clone(),true))return target;
          }
        }finally{Object.values(cups).forEach((n,i)=>{n.card.visible=prior[i];});}
        return null;
      }return null;
    }
    function temperatureReady(snap,focus){
      return strictTemperatureFrame(snap)&&!!paint.temperature&&paint.temperature.id===focus?.id&&paint.temperature.sign===focus?.sign&&
        (focus?.kind==='mass'?paint.temperature.kind==='mass'&&paint.temperature.center===focus.center:paint.temperature.kind!=='mass');
    }
    function fitDial(id){
      const d=cups[id].dial,at=d.getWorldPosition(new T.Vector3()),normal=new T.Vector3(0,0,1).transformDirection(d.matrixWorld);
      cam.up.set(0,1,0).transformDirection(d.matrixWorld);cam.position.copy(at).addScaledVector(normal,24);cam.lookAt(at);
      const a=width/height,F=Math.max(1.19,1.26/a);cam.left=-F*a;cam.right=F*a;cam.top=F;cam.bottom=-F;cam.updateMatrixWorld(true);cam.updateProjectionMatrix();
    }
    // Same camera and same mounted hands; a fixed face-on view removes
    // parallax without substituting a HUD or ever changing the experiment.
    function fitAirGauges(){
      const a=width/height,F=Math.max(1.03,2.08/a);
      cam.up.set(0,1,0);cam.position.set(0,airHeight,airZ+24);cam.lookAt(0,airHeight,airZ);
      cam.left=-F*a;cam.right=F*a;cam.top=F;cam.bottom=-F;cam.updateMatrixWorld(true);cam.updateProjectionMatrix();
    }
    function render(o={}){paint=null;
      const q=o.solution??o.snapshot;
      if(dead||q?.ok!==true||!q.groups?.a||!q.groups?.b)return;
      const W=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,H=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,
        p=Math.min(root.devicePixelRatio||1,W>=850?1.47:1.65);
      if(W!==width||H!==height||p!==px0){width=W;height=H;px0=p;renderer.setPixelRatio(p);renderer.setSize(width,height,false);}
      const bubbles=o.showBubbles!==false;
      for(const [id,n] of Object.entries(cups))n.apply(q.groups[id],q.t,bubbles);
      scene.userData={t:q.t,idealModel:true,noSteamClouds:true,oneWaterScaleInG:true,illustratesBubblesOnly:true};
      const f=cups[o.powerFocus]?o.powerFocus:'';
      for(const [id,n] of Object.entries(cups)){const v=f===id&&Number.isFinite(o.powerPreview)?o.powerPreview:q.groups[id].power;
        n.rotor.rotation.z=(135-v*270/500)*PI/180;n.rotor.userData={watts:v,committedW:q.groups[id].power,preview:v!==q.groups[id].power};n.card.visible=!f&&o.view!=='barometers';}
      fit(o);let temperature=null;
      if(f)fitDial(f);else if(o.view==='barometers')fitAirGauges();else if(o.temperatureFocus){
        // Preserve the ordinary framing as the exact fallback. Only the
        // existing external captions are hidden while inspecting the real
        // scale; no opaque physical apparatus is removed.
        for(const n of Object.values(cups))n.card.visible=false;
        scene.updateMatrixWorld(true);
        const focus=o.temperatureFocus;
        if(focus.kind==='mass'?fitMass(focus):fitTemperature(focus)){
          temperature=focus.kind==='mass'?{kind:'mass',id:focus.id,sign:focus.sign,center:focus.center}:{id:focus.id,sign:focus.sign};
        }else{for(const n of Object.values(cups))n.card.visible=true;fit(o);}
      }
      const frame=renderer.info?.render?.frame,before=surfaceWitness();renderer.render(scene,cam);
      const gl=renderer.getContext?.(),next=renderer.info?.render?.frame,after=surfaceWitness();
      if(!gl?.isContextLost?.()&&(!Number.isFinite(frame)||next>frame))paint={q,f,temperature,view:o.view,b:rect(),gl,frame:next,
        strict:gl?.canvas===canvas&&gl.isContextLost?.()===false&&Number.isFinite(frame)&&Number.isFinite(next)&&next>frame&&renderer.info?.render?.triangles>0,
        surface:sameSurface(before,after)&&before.seq===frame&&after.seq===next&&next===frame+1&&
          renderer.info?.render?.triangles>0?after:null};
    }
    function destroy(){
      if(dead)return;
      dead=true;assets.forEach(x=>x.dispose());assets.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=old??'';
    }
    return Object.freeze({render,destroy,observationReady,originMoved,powerGripReady,powerPick,temperaturePick,massPick,temperatureReady,beginAirEdit,airPick:(x,y,q)=>powerPick(x,y,q,'',false,true)?.id||''});
  }
  return Object.freeze({create,createApparatus,defaults,waterline,temperatureLine,pressureNeedleAngle,probeExposed,capacity:CAP,waterBase:ZERO,radius:R});
});
