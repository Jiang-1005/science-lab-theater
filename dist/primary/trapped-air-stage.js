/* Inverted-cylinder classroom model, not a physical build or use guide.
 * One scene shows an independently calculated treatment at a time. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TrappedAirStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,TAU=2*PI,HALF=PI/2,N=120,TX=10.4,TZ=8.64,FLOOR=-48.5,TOP=2.10,
    OUTER_LEVEL=0,GLASS_T=.215,CUP_T=.135,VENT_R=.126,VENT_SEGMENTS=64,VENT_TOP_OFFSET=1.73,HUD_WIDTH=235;
  // The vent bore, outer tube and receiving seat are three distinct radii.
  const VENT_BODY=VENT_R+.069,VENT_SEAT=VENT_BODY+.0008;
  const defaults=Object.freeze({azimuth:344,elevation:11,zoom:1});
  const finite=(x,d)=>Number.isFinite(x)?x:d,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const cupMeridian=(h,r,open)=>{const v=open?VENT_SEAT:0,t=CUP_T;
    return [[r,0],[r,.082],[r,h],[v,h],[v,h+t],
      [r+.061,h+t],[r+t,h+t-.041],[r+t,.083],[r+t-.033,.021],[r+.047,-.041],[r,0]];
  };
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xecf5ef,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const former=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 48% 24%,#fffcef 0%,#edf7ee 63%,#e5f2eb 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.075,310),assets=new Set();
    const keep=x=>{assets.add(x);return x;};
    const put=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const group=(p,id,x=0,y=0,z=0)=>{const n=put(p,new T.Group(),x,y,z);n.name=id;return n;};
    const mesh=(p,g,m,id,x=0,y=0,z=0)=>{const n=put(p,new T.Mesh(g,m),x,y,z);n.name=id;return n;};
    const simple=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const shaded=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,shininess:31,specular:'#bdd4cb',...o}));
    const cn='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    function art(w,h,draw){
      const p=root.document.createElement('canvas');p.width=w;p.height=h;
      if(draw)draw(p.getContext('2d'),w,h);return p;
    }
    function tex(w,h,draw){
      const t=keep(new T.CanvasTexture(art(w,h,draw)));t.colorSpace=T.SRGBColorSpace;
      t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);
      return t;
    }
    function text(c,s,x,y,size,color,w,f=cn){
      c.fillStyle=color;c.font='700 '+size+'px '+f;c.textBaseline='middle';c.textAlign='center';c.fillText(s,x,y,w);
    }
    const env=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>art(96,96,(c,w,h)=>{
      const g=c.createLinearGradient(3,5,w,h);g.addColorStop(0,'#fffced');g.addColorStop(.39,'#dceee4');
      g.addColorStop(.73,'#94aea7');g.addColorStop(1,'#bacdc5');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffefa';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(6+i*4,4,17,80);c.fillRect(71,9,8,60);}
    }))));
    env.colorSpace=T.SRGBColorSpace;env.needsUpdate=true;
    const alloy=(c,r=.20,o={})=>shaded(c,{envMap:env,combine:T.MixOperation,reflectivity:r,...o});
    scene.add(new T.HemisphereLight(0xfffff5,0xc7ddd2,1.46));
    put(scene,new T.DirectionalLight(0xffedd1,1.65),-30,37,33);
    put(scene,new T.DirectionalLight(0xcaf5fc,.83),20,19,-27);
    const transparent={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
    const glass=alloy('#c4e4dd',.31,{...transparent,opacity:.106,shininess:95}),
      cusp=alloy('#9dcac0',.34,{...transparent,opacity:.58,shininess:112}),
      glassFloor=alloy('#a6cfc4',.27,{...transparent,opacity:.146,shininess:91}),
      cupGlass=alloy('#b8e3dc',.33,{...transparent,opacity:.194,shininess:107}),
      cupRim=alloy('#8fc6bc',.39,{...transparent,opacity:.70,shininess:114}),
      pipeInk=alloy('#94cfca',.30,{...transparent,opacity:.67,shininess:97}),
      outerTint=alloy('#98d0cd',.14,{...transparent,opacity:.18,shininess:66}),
      outerCap=alloy('#b3e1da',.17,{...transparent,opacity:.37,shininess:94}),
      innerSide=alloy('#79c1ca',.27,{...transparent,opacity:.333,shininess:96}),
      innerCap=alloy('#8ed1d6',.20,{...transparent,opacity:.58,shininess:112}),
      airTint=alloy('#f2edcb',.08,{...transparent,opacity:.08,shininess:32}),
      outerDatum=simple('#4a999b',{...transparent,opacity:.73}),
      innerDatum=simple('#397f90',{...transparent,opacity:.90}),
      barPaint=alloy('#76a29a',.29),softWhite=alloy('#e7eee2',.22),metal=alloy('#a6c5bb',.42),
      brown=alloy('#b58258',.26),softTan=alloy('#f1e8cf',.16),dark=alloy('#4c6f65',.18);
    const box=keep(new T.BoxGeometry()),plane=keep(new T.PlaneGeometry()),
      side=keep(new T.CylinderGeometry(1,1,1,N,1,true)),solid=keep(new T.CylinderGeometry(1,1,1,48)),
      globe=keep(new T.SphereGeometry(1,25,18)),disc=keep(new T.CircleGeometry(1,N)),
      torus=keep(new T.TorusGeometry(1,.0095,10,N));
    function block(p,id,w,h,d,m,x,y,z=0){const n=mesh(p,box,m,id,x,y,z);n.scale.set(w,h,d);return n;}
    function plate(p,id,w,h,m,x,y,z=0){const n=mesh(p,plane,m,id,x,y,z);n.scale.set(w,h,1);return n;}
    function cylinder(p,id,r,h,m,x,y,z=0){const n=mesh(p,solid,m,id,x,y,z);n.scale.set(r,h,r);return n;}
    function ring(p,id,r,m,x,y,z=0){const n=mesh(p,torus,m,id,x,y,z);n.scale.set(r,r,1);n.rotation.x=-HALF;return n;}
    function along(p,id,r,m,from,to){
      const a=new T.Vector3(...from),b=new T.Vector3(...to),d=b.clone().sub(a),
        n=cylinder(p,id,r,d.length(),m,0,0,0);
      n.position.copy(a).addScaledVector(d,.5);n.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return n;
    }
    const rig=group(scene,'trapped-air-rig'),tank=group(rig,'tank-glass-shell'),
      feet=group(rig,'open-tank-perimeter-support'),bath=group(rig,'bath-liquid'),
      cup=group(rig,'inverted-cup'),inside=group(cup,'cup-inner-liquid'),air=group(cup,'cup-air'),vent=group(cup,'open-cup-vent-tube');
    const floor=block(tank,'tank-clear-bottom',2*TX+.23,.37,2*TZ+.21,glassFloor,0,FLOOR-.169,0);
    floor.renderOrder=5;
    const sy=(FLOOR+TOP)*.5,sh=TOP-FLOOR;
    for(const u of [-1,1]){
      const wallX=block(tank,'tank-side-glass-x',GLASS_T,sh,2*TZ+.28,glass,u*(TX+GLASS_T*.5),sy,0),
        wallZ=block(tank,'tank-side-glass-z',2*TX,sh,GLASS_T,glass,0,sy,u*(TZ+GLASS_T*.5));
      wallX.renderOrder=14;wallZ.renderOrder=14;
      for(const y of [FLOOR,TOP]){
        along(tank,'tank-edge-cap',.12,cusp,[u*(TX+.109),y,-TZ-.10],[u*(TX+.109),y,TZ+.10]).renderOrder=15;
        along(tank,'tank-edge-cap',.12,cusp,[-TX-.107,y,u*(TZ+.112)],[TX+.108,y,u*(TZ+.112)]).renderOrder=15;
      }
      for(const s of [-1,1]){
        along(tank,'tank-edge-patina',.078,cusp,[u*(TX+.114),FLOOR,s*(TZ+.117)],[u*(TX+.114),TOP,s*(TZ+.117)]).renderOrder=15;
        const slab=group(feet,'corner-bolster',u*(TX-.31),FLOOR-.30,s*(TZ-.26));
        // Seat the clear floor on a machined corner shoe. Previously the
        // white foot and most of its metal saddle occupied the .37 cm
        // glass itself. Preserve the outsole datum; move only their upper
        // mating planes onto the actual underside of the unchanged floor.
        const floorUnderside=-.169-.37*.5,shoeThickness=.120,
          shoeTop=floorUnderside+.30,shoeBottom=shoeTop-shoeThickness,
          bodyBottom=-.58,bodyHeight=shoeBottom-bodyBottom;
        block(slab,'exterior-foot',2.07,bodyHeight,1.30,softWhite,0,(shoeBottom+bodyBottom)*.5,0);
        block(slab,'rubber-foot',1.92,.252,1.16,dark,0,-.68,0);
        block(slab,'foot-saddle',1.15,shoeThickness,.96,metal,0,(shoeTop+shoeBottom)*.5,0);
        // Two slim exterior lips retain the bottom plate, with a real
        // .006 cm clearance to its clear face and no intrusion through the
        // side glass or the water volume. Each bears on the shoe below.
        const lip=.10,clearance=.006,lipLow=shoeTop-.006,lipHigh=.267,
          lipY=(lipHigh+lipLow)*.5,lipH=lipHigh-lipLow;
        block(slab,'foot-side-retaining-lip',lip,lipH,.62,metal,
          u*(.31+.23*.5+clearance+lip*.5),lipY,0);
        block(slab,'foot-end-retaining-lip',.72,lipH,lip,metal,
          0,lipY,s*(.26+.21*.5+clearance+lip*.5));
      }
    }
    // Lit tank sides are separate from the real water-air surface and never
    // mean that the trapped internal air has been replaced by a painted slab.
    for(const s of [-1,1]){
      const wallX=plate(bath,'outside-water-side-x',2*TZ,-FLOOR,outerTint,s*TX,FLOOR*.5,0);wallX.rotation.y=s*HALF;wallX.renderOrder=2;
      const wallZ=plate(bath,'outside-water-side-z',2*TX,-FLOOR,outerTint,0,FLOOR*.5,s*TZ);if(s<0)wallZ.rotation.y=PI;wallZ.renderOrder=2;
    }
    for(const s of [-1,1]){
      along(bath,'outer-water-line',.035,outerDatum,[s*TX,0,-TZ],[s*TX,0,TZ]).renderOrder=8;
      along(bath,'outer-water-line',.035,outerDatum,[-TX,0,s*TZ],[TX,0,s*TZ]).renderOrder=8;
    }
    function surfaceLoop(path,r,facets){
      path.moveTo(0,-r);
      // Match the physical lathe cross section at the bath plane.
      for(let i=1;i<facets;i++){const a=TAU*i/facets;path.lineTo(r*Math.sin(a),-r*Math.cos(a));}
      path.closePath();return path;
    }
    function surfaceGeometry(r,facets=N,aperture=0){
      const g=new T.Shape();g.moveTo(-TX,-TZ);g.lineTo(TX,-TZ);g.lineTo(TX,TZ);g.lineTo(-TX,TZ);g.closePath();
      if(r>0)g.holes.push(surfaceLoop(new T.Path(),r,facets));
      // At exact mouth contact the same bath face spans the open middle
      // but leaves the real glass annulus unpainted. No overlapping mesh
      // or positive depth of liquid has entered the cup.
      return keep(new T.ShapeGeometry(aperture>0?[g,surfaceLoop(new T.Shape(),aperture,facets)]:g));
    }
    const outerSheet=mesh(bath,surfaceGeometry(0),outerCap,'outer-liquid-surface');outerSheet.rotation.x=-HALF;outerSheet.renderOrder=7;
    const baseline=group(rig,'outer-surface-reference',TX-2.62,0,0);
    // The waterline witness is an exterior, two-sided pointer, not ink
    // suspended inside the glass. Its tip is exactly at the bath datum.
    // Seat each pad on the outside pane and put the index outside the pad,
    // inboard of the separate depth scale so the ruler cannot hide it.
    const surfaceIndex=new T.Shape();
    surfaceIndex.moveTo(-.90,0);surfaceIndex.lineTo(.060,-.185);
    surfaceIndex.lineTo(.060,.185);surfaceIndex.closePath();
    const surfaceIndexGeom=keep(new T.ExtrudeGeometry(surfaceIndex,{depth:.080,bevelEnabled:false}));
    surfaceIndexGeom.translate(0,0,-.040);
    const surfaceIndexInk=simple('#397f90'),paneOut=TZ+GLASS_T;
    for(const sign of [-1,1]){
      block(baseline,'reference-index-side',.113,.365,.100,metal,0,0,sign*(paneOut+.050));
      mesh(baseline,surfaceIndexGeom,surfaceIndexInk,'surface-index-flag',0,0,sign*(paneOut+.139));
    }
    // The moving witness is an exterior clamp, clear of the glass.
    // Keep the complete 0–45 cm ink inside the real scale on both sides.
    const gauge=group(rig,'vertical-depth-scale',TX+.36,0,TZ+.475);
    // Widen the engraved number band outboard, not the original
    // witness slot. The metre scale itself remains 1 World Unit/cm.
    const gH=49.8,gY=-22.15,gW=7.00,gX=(gW-1.410)*.5;
    block(gauge,'independent-enamel-ruler',gW,gH,.104,softTan,gX,gY,0);
    for(const y of [1.70,-45.48]){
      // The elastomer pad abuts the front pane, and the spacer seats on it.
      block(tank,'ruler-pane-pad',.22,.46,.046,dark,TX-.203,y,TZ+.238);
      block(gauge,'ruler-standoff',.246,.39,.168,metal,-.563,y,-.134);
    }
    // Ruler lettering uses a fixed-width engraved stroke in model centimetres.
    // The same dies print each face upright; only the tick edge is reversed.
    function die(c,d,x,y){
      c.save();c.translate(x,y);c.beginPath();
      c.lineWidth=.45;c.lineJoin='round';c.lineCap='round';c.strokeStyle='#264e4a';
      if(d==='0'){
        c.moveTo(0,-1.58);c.bezierCurveTo(-1.17,-1.58,-1.17,1.58,0,1.58);
        c.bezierCurveTo(1.17,1.58,1.17,-1.58,0,-1.58);
      }else if(d==='1'){
        c.moveTo(-.72,-.96);c.lineTo(.06,-1.58);c.lineTo(.06,1.58);
        c.moveTo(-.82,1.58);c.lineTo(.82,1.58);
      }else if(d==='2'){
        c.moveTo(-.84,-.89);c.bezierCurveTo(-.59,-2.02,.87,-1.67,.87,-.78);
        c.bezierCurveTo(.87,-.02,-.43,.58,-.86,1.58);c.lineTo(.88,1.58);
      }else if(d==='3'){
        c.moveTo(-.84,-1.58);c.lineTo(.77,-1.58);c.lineTo(-.25,-.17);
        c.bezierCurveTo(1.61,-.34,.9,2.53,-.88,1.28);
      }else if(d==='4'){
        c.moveTo(.47,1.58);c.lineTo(.47,-1.58);c.lineTo(-.92,.54);c.lineTo(.92,.54);
      }else if(d==='5'){
        c.moveTo(.8,-1.58);c.lineTo(-.72,-1.58);c.lineTo(-.82,-.14);
        c.bezierCurveTo(1.29,-1.12,1.42,2.63,-.84,1.31);
      }
      c.stroke();c.restore();
    }
    for(const side of [1,-1]){
      const ticks=tex(384,2000,(c,w,h)=>{
        const width=gW-.046,X=x=>side===1?x:width-x,center=X(4.14);
        c.fillStyle='#f5f2da';c.fillRect(0,0,w,h);c.fillStyle='#e8f0e4';c.fillRect(8,5,w-16,h-10);
        c.save();c.scale(w/width,h/gH);c.fillStyle='#94b9a9';c.fillRect(X(.23)-.061,0,.122,gH);
        for(let z=0;z<=45;z++){
          const major=z%5===0,k=gH*.5+gY+z;
          c.strokeStyle=major?'#3b6661':'#72948a';c.lineWidth=major?.44:.31;
          c.beginPath();c.moveTo(X(.54),k);c.lineTo(X(major?1.42:1.01),k);c.stroke();
          if(!major)continue;
          const s=String(z);
          for(let i=0;i<s.length;i++)die(c,s[i],center+(s.length===1&&z!==0?0:(i-.5)*2.72),k);
          if(z===0){
            c.save();c.translate(center+1.29,k+.55);c.scale(width/w,gH/h);
            text(c,'cm',0,0,110,'#3f685f',2.59*w/width);c.restore();
          }
        }
        c.restore();
      });
      const calibrate=plate(gauge,side===1?'visible-depth-ruler':'visible-depth-ruler-reverse',
        gW-.046,gH,simple('#fff',{map:ticks}),gX,gY,.054*side);
      if(side<0)calibrate.rotation.y=PI;
      calibrate.renderOrder=5;
    }
    for(const n of [0,5,10,15,20,25,30,35,40,45]){
      group(gauge,'depth-witness-'+n+'cm',-.57,-n,.055).userData={depthCm:n};
    }
    const leg=group(rig,'vertical-position-indicator');
    // The solid copper cheeks taper into a fine, tick-aligned index. Their
    // shoulders stop outside the ruler and clear both standoffs at full travel.
    const guideMaterial=simple('#a44325'),cheek=new T.Shape();
    cheek.moveTo(-2.52,-.86);cheek.lineTo(-2.20,-.86);cheek.lineTo(-.735,-.15);
    cheek.lineTo(-.735,.15);cheek.lineTo(-2.20,.86);cheek.lineTo(-2.52,.86);cheek.closePath();
    const flag=keep(new T.ExtrudeGeometry(cheek,{depth:.08,bevelEnabled:false}));
    flag.translate(0,0,-.04);
    for(const side of [1,-1]){
      const suffix=side===1?'':'-reverse';
      block(leg,'mouth-depth-index'+suffix,.52,.30,.08,guideMaterial,-.475,0,.096*side).renderOrder=9;
      mesh(leg,flag,guideMaterial,'mouth-depth-tag'+suffix,0,0,.096*side);
    }
    // Join the two sides just beyond the ruler edge without filling its slot.
    block(leg,'mouth-depth-index-bridge',.245,1.62,.113,brown,-2.36,0,0);
    leg.position.set(gauge.position.x,0,gauge.position.z);

    // This open-ended virtual cylinder is always vertical. Its walls and roof
    // have actual thickness; the removable visual treatment does not conserve
    // history because the two cases are independently modelled specimens.
    const CupGeometry=()=>{
      const g=keep(new T.BufferGeometry());return g;
    };
    const cupWall=mesh(cup,CupGeometry(),cupGlass,'inverted-cup-wall');cupWall.renderOrder=13;cupWall.frustumCulled=false;
    const roofRim=ring(cup,'cup-top-polished-rim',1,cupRim,0,0);roofRim.renderOrder=16;
    const mouthRim=ring(cup,'open-cup-bottom-rim',1,cupRim,0,0);mouthRim.renderOrder=16;
    const innerWall=mesh(inside,side,innerSide,'cup-contained-liquid-column');innerWall.renderOrder=4;
    const innerSheet=mesh(inside,disc,innerCap,'inner-liquid-surface');innerSheet.rotation.x=-HALF;innerSheet.renderOrder=9;
    const innerLine=ring(inside,'inner-water-line',1,innerDatum,0,0);innerLine.renderOrder=10;
    const airWall=mesh(air,side,airTint,'transparent-air-space-wall');airWall.renderOrder=5;
    const ventTube=mesh(vent,CupGeometry(),pipeInk,'vent-through-roof');ventTube.renderOrder=17;ventTube.frustumCulled=false;
    const outletRim=ring(vent,'vent-open-end-glint',.168,cupRim,0,0);outletRim.renderOrder=18;
    // An exterior collar spans the real cap-to-tube junction, not the bore.
    // The same revolved section also trims the bath when its surface crosses the collar.
    const collarProfile=[[VENT_BODY-.001,-.002],[VENT_BODY+.040,-.002],[VENT_BODY+.062,.004],
      [VENT_BODY+.063,.014],[VENT_BODY+.051,.031],[VENT_BODY+.023,.043],[VENT_BODY-.001,.043],[VENT_BODY-.001,-.002]];
    const ventGasket=mesh(vent,keep(new T.LatheGeometry(collarProfile.map(([r,y])=>new T.Vector2(r,y)),VENT_SEGMENTS)),
      barPaint,'vent-roof-gasket');ventGasket.renderOrder=17;
    // When the open cup is full, the flooded bore shares the bath's level.
    // This is geometry only: its contents are not another cup reading.
    const boreRadius=VENT_R*Math.cos(PI/VENT_SEGMENTS),bore=group(vent,'wet-vent-bore'),
      ventWater=mesh(bore,side,innerSide,'vent-liquid-column'),
      ventLevel=mesh(bore,disc,innerCap,'vent-liquid-surface');
    bore.visible=false;ventWater.renderOrder=11;ventLevel.renderOrder=12;
    ventLevel.rotation.x=-HALF;ventLevel.scale.set(boreRadius,boreRadius,1);
    // Color and text mark current water contact, not the paper's moisture history.
    function printPaper(wet){
      return tex(267,139,(c,w,h)=>{
        const grad=c.createLinearGradient(0,0,w,h);
        grad.addColorStop(0,wet?'#8bc5c9':'#faf2d9');grad.addColorStop(.52,wet?'#70b2b9':'#f6edcf');
        grad.addColorStop(1,wet?'#a0ced0':'#ded3ac');c.fillStyle=grad;c.fillRect(0,0,w,h);
        for(let i=0;i<440;i++){
          c.fillStyle=i%2?'rgba(88,107,70,.10)':'rgba(255,255,226,.14)';c.fillRect((i*351.337)%w,(i*631.24)%h,2+i%5,1);
        }
        c.strokeStyle=wet?'#457e8a':'#b3a577';c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);
        text(c,wet?'正触水':'未触水',w*.50,h*.52,61,wet?'#2d6b76':'#6c6c49',w*.80);
      });
    }
    // Use opposing printed faces on the exact contact plane. Back-face
    // rendering one copy of the ink mirrors the words from the cup mouth.
    // No paper thickness or second contact threshold belongs in this model.
    const paperFaces=keep(new T.BufferGeometry()), pp=plane.attributes.position, pu=plane.attributes.uv,
      front=plane.index.array, back=[];
    for(let i=0;i<front.length;i+=3)back.push(pp.count+front[i],pp.count+front[i+2],pp.count+front[i+1]);
    paperFaces.setAttribute('position',new T.Float32BufferAttribute([...pp.array,...pp.array],3));
    paperFaces.setAttribute('uv',new T.Float32BufferAttribute([...pu.array,...pu.array.map((v,i)=>i%2?1-v:v)],2));
    paperFaces.setIndex([...front,...back]);paperFaces.computeVertexNormals();
    const paperSurface={side:T.FrontSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1};
    const paperDry=simple('#fff',{map:printPaper(false),...paperSurface}),
      paperWet=simple('#fff',{map:printPaper(true),...paperSurface}),
      paper=mesh(cup,paperFaces,paperDry,'paper-at-cup-roof');
    paper.scale.set(1,.66,1);
    paper.rotation.x=-HALF;paper.renderOrder=11;
    const ledge=group(rig,'instrument-hanger'),guideX=-8.53,guideZ=-7.02,guideBase=.18,guideR=.147;
    along(ledge,'rail-and-calibrator-column',guideR,metal,[guideX,FLOOR+guideBase,guideZ],[guideX,TOP+19.8,guideZ]);
    // Fixed guide bears on the existing glass floor. The elastomer pad
    // meets that floor; a machined blind socket seats the original rod
    // without occupying the bore above its lower end or the moving collar.
    const footing=group(ledge,'calibrator-floor-footing',guideX,FLOOR,guideZ);
    cylinder(footing,'calibrator-suction-pad',.46,.070,dark,0,.041,0);
    const socket=[[0,.052],[.356,.052],[.386,.077],[.386,.109],[.332,.145],
      [.246,.181],[.237,.295],[.218,.330],[.163,.330],[.153,.315],
      [.153,guideBase+.002],[0,guideBase+.002]];
    mesh(footing,new T.LatheGeometry(socket.map(([r,y])=>new T.Vector2(r,y)),48),metal,'calibrator-blind-seat');
    const carriage=group(ledge,'carrier-calibration-head');
    const spanning1=along(carriage,'rear-adjustment-arm',.107,barPaint,[-8.27,0,-7.02],[-3.4,0,-7.02]);
    const spanning2=along(carriage,'brushed-right-angle-support',.083,metal,[-3.4,0,-7.02],[0,0,-6.83]);
    block(carriage,'lower-visor-lock',.61,.535,.431,softTan,-3.44,0,-7.05);
    const stabilizer=along(carriage,'fine-lift-arm',.075,metal,[0,0,-6.83],[0,0,-1]),
      holdEnd=cylinder(carriage,'nonsealing-cup-holder',.21,.092,barPaint,0,-.022,-1);
    // Only the padded holder seats on the roof. The slim lift arm clears
    // the glass along its entire adjustable span, while both metal joints
    // retain their engagement with the original carriage and holder.
    stabilizer.position.y=.055;
    // The carriage and lock ring slide around the fixed .147-radius rod.
    // Revolve closed wall sections instead of drawing solid heads through it.
    function guideCollar(id,r,h,m,y){
      const bore=.158,half=h*.5;
      const profile=[[r,-half],[r,half],[bore,half],[bore,-half],[r,-half]];
      const geometry=keep(new T.LatheGeometry(profile.map(([radius,level])=>new T.Vector2(radius,level)),48));
      return mesh(carriage,geometry,m,id,-8.53,y,-7.02);
    }
    guideCollar('carrier-sliding-seat',.328,.765,barPaint,0);
    guideCollar('carrier-setton',.192,.129,brown,.427);
    const signalBubble=mesh(vent,globe,simple('#f8fff6',{...transparent,opacity:.68}),'explicit-release-visual-symbol');
    signalBubble.scale.set(.073,.114,.073);signalBubble.renderOrder=20;signalBubble.visible=false;

    let cupKey='',tubeKey='',intersection=-1,intersectionFacets=0,intersectionAperture=0,world=null,last=null,cupProfile=[],tubeProfile=[];
    const diff=n=>{assets.delete(n.geometry);n.geometry.dispose();};
    function surfaceRadius(profile,y){
      let r=0;
      for(let i=1;i<profile.length;i++){
        const [r0,authored0]=profile[i-1],[r1,authored1]=profile[i];
        // LatheGeometry stores its actual vertical vertices in Float32.
        // Slice those real mesh elevations, including the ring end face:
        // decimal condition arithmetic can otherwise put a nominally
        // coincident water plane outside the authored double endpoint.
        const y0=Math.fround(authored0),y1=Math.fround(authored1);
        if(y<Math.min(y0,y1)||y>Math.max(y0,y1))continue;
        r=Math.max(r,y0===y1?Math.max(r0,r1):r0+(r1-r0)*(y-y0)/(y1-y0));
      }
      return r;
    }
    // The large tank ruler reads the *depth of the mouth*. This separate,
    // specimen-mounted print reads the *height of liquid inside* from that
    // mouth. Short ochre strokes (never a blue circumferential waterline)
    // stay fixed to the real glass when height, diameter or depth change.
    // Both opposing faces carry the same scale and orientation for an
    // observer on that side. The scale is a witness, not an interaction.
    const cupInk=simple('#573d29',{side:T.FrontSide,transparent:true,opacity:.98,depthWrite:false}),
      bands=['whole-cm','half-cm','near-mouth-mm','numerals'].map(id=>{
        const n=mesh(cup,CupGeometry(),cupInk,'inner-rise-scale-'+id);
        n.renderOrder=17;n.raycast=()=>{};return n;
      });
    let scaleKey='',digitH=0;
    function graduateCup(height,r){
      const key=height+'|'+r;if(scaleKey===key)return;scaleKey=key;
      const data=bands.map(()=>[]),levels=bands.map(()=>[]),radius=r+CUP_T,
        rim=torus.parameters,mouthScale=r+.061,
        rimProfile=Array.from({length:rim.radialSegments+1},(_,i)=>{
          const t=TAU*i/rim.radialSegments;
          return [mouthScale*Math.fround(rim.radius+rim.tube*Math.cos(t)),Math.fround(rim.tube*Math.sin(t))];
        }),
        // 1 cm = one scene unit, for every cup. Only the artwork's width
        // adapts to diameter; never stretch the vertical measuring scale.
        length=clamp(r*.34,.31,.74),sideRatio=.72;
      digitH=clamp(r*.19,.23,.46);
      const onGlass=(x,y,face)=>{
        const a=face-.87+x/radius,sector=TAU/N,
          fraction=a/sector-Math.floor(a/sector),
          // Follow the *faceted* and bevelled meridian, down to zero
          // near the lip. About 0.03 mm of ink avoids coincident surfaces.
          envelope=Math.max(surfaceRadius(cupProfile,y),Math.abs(y)<.01?surfaceRadius(rimProfile,y):0),
          rr=envelope*Math.cos(sector/2)/Math.cos((fraction-.5)*sector)+.003;
        return [rr*Math.sin(a),y,rr*Math.cos(a)];
      };
      function stroke(dst,x0,y0,x1,y1,width){
        const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy);
        if(!len)return;
        const nx=-dy/len*width*.5,ny=dx/len*width*.5;
        for(const face of [0,PI]){
          // Split curved strokes across facets, rather than chords through
          // the glass. Front-only triangles hide mirrored far-side ink.
          const parts=Math.max(1,Math.ceil(Math.abs(dx)/(radius*.032)));
          const pair=f=>{const x=x0+dx*f,y=y0+dy*f;return [onGlass(x-nx,y-ny,face),onGlass(x+nx,y+ny,face)];};
          let [l,u]=pair(0);
          for(let j=1;j<=parts;j++){
            const [v,z]=pair(j/parts);dst.push(...l,...v,...z,...l,...z,...u);l=v;u=z;
          }
        }
      }
      // Stroke glyphs stay crisp when the teacher zooms in, without a font
      // fetch or a camera-facing label. Coordinates increase *up* the cup.
      const paths={
        '0':[[[.18,0],[.04,.13],[.04,.87],[.18,1],[.48,1],[.61,.87],[.61,.13],[.48,0],[.18,0]]],
        '1':[[[.09,.78],[.34,1],[.34,0]],[[.09,0],[.59,0]]],
        '2':[[[.04,.8],[.15,1],[.49,1],[.62,.83],[.61,.61],[.05,.06],[.05,0],[.63,0]]],
        '3':[[[.05,.97],[.49,.97],[.61,.82],[.59,.61],[.40,.50],[.18,.50]],[[.40,.50],[.61,.39],[.61,.16],[.48,.02],[.05,.02]]],
        '4':[[[.5,0],[.5,1],[.02,.33],[.64,.33]]],
        '5':[[[.6,.98],[.09,.98],[.07,.54],[.44,.54],[.6,.40],[.6,.15],[.46,.02],[.04,.02]]],
        '6':[[[.54,1],[.21,.89],[.07,.57],[.07,.17],[.21,.02],[.47,.02],[.61,.17],[.6,.45],[.45,.57],[.08,.55]]],
        '7':[[[.04,.98],[.63,.98],[.22,.01]]],
        '8':[[[.19,.52],[.05,.69],[.05,.85],[.18,.98],[.48,.98],[.60,.85],[.60,.69],[.46,.51],[.18,.51],[.04,.37],[.04,.16],[.18,.02],[.48,.02],[.61,.16],[.61,.37],[.46,.51]]],
        '9':[[[.10,.02],[.46,.14],[.6,.42],[.6,.84],[.45,.98],[.2,.98],[.06,.85],[.06,.64],[.20,.51],[.59,.51]]],
        'c':[[[.53,.67],[.21,.67],[.06,.51],[.06,.18],[.20,.04],[.54,.04]]],
        'm':[[[.04,0],[.04,.67],[.27,.67],[.39,.56],[.39,0]],[[.39,.56],[.49,.67],[.68,.67],[.75,.56],[.75,0]]]
      };
      function label(s,x,y,size){
        for(const ch of s){
          if(ch!==' ')for(const path of paths[ch])for(let i=1;i<path.length;i++){
            const a=path[i-1],b=path[i];stroke(data[3],x+a[0]*size,y+a[1]*size,x+b[0]*size,y+b[1]*size,size*.112);
          }
          x+=size*(ch===' '?.32:ch==='m'?1:.85);
        }
      }
      // The first 2 cm are divided to 1 mm: this covers the entire
      // constrained sealed-cup ingress, without pretending a tiny rise
      // is larger than it is. Top-contact paper stays independently visible.
      for(let mm=0;mm/10<height-.12;mm++){
        const cm=mm/10,type=mm%10===0?0:mm%5===0?1:2;
        if(type===2&&mm>20)continue;
        const span=length*(type===0?1:type===1?sideRatio:.41),t=mm===0?.030:type===0?.054:type===1?.037:.020;
        levels[type].push(cm);
        if(mm===0){
          // Larger specimens have a protruding polished mouth rim. Fold the
          // zero stroke over its real torus cross-section instead of burying
          // its centre inside the lip. The folded edge is the same short
          // tick as the higher marks, not a loop or a false water surface.
          const byY=(a,b)=>a-b,uniq=a=>a.sort(byY).filter((v,i)=>!i||v-a[i-1]>1e-7),
            knots=uniq([-t/2,t/2,0,...rimProfile.map(s=>s[1])]),
            relief=y=>surfaceRadius(rimProfile,y)-surfaceRadius(cupProfile,y);
          let edges=[-t/2,t/2];
          if(knots.some(y=>relief(y)>0)){
            // The two physical profiles are piecewise linear. Split only at
            // their real vertices and crossings; a smaller cup whose lip
            // stays under the wall requires no additional triangles.
            edges=knots.slice();
            for(let k=1;k<knots.length;k++){
              const a=knots[k-1]+1e-8,b=knots[k]-1e-8,fa=relief(a),fb=relief(b);
              if(fa*fb<0)edges.push(a+(b-a)*fa/(fa-fb));
            }
            edges=uniq(edges);
          }
          for(let i=1;i<edges.length;i++)if(edges[i]-edges[i-1]>1e-7){
            const y=(edges[i-1]+edges[i])*.5;stroke(data[0],0,y,span,y,edges[i]-edges[i-1]);
          }
        }else stroke(data[type],0,cm,span,cm,t);
        if(type===0){
          const y=cm===0?.14:cm-digitH*.5;
          if(y+digitH+.03>height)continue;
          label(cm===0?'0 cm':String(cm),length+digitH*.35,y,digitH);
          levels[3].push(cm);
        }
      }
      bands.forEach((n,i)=>{
        diff(n);const geo=keep(new T.BufferGeometry());
        geo.setAttribute('position',new T.Float32BufferAttribute(data[i],3));
        geo.computeBoundingSphere();n.geometry=geo;
        n.userData={measures:'internal-water-height-cm',origin:'cup-mouth',levelsCm:levels[i]};
      });
    }
    function gradeDetail(){
      // Use real projected eye-space scale, not panel width or scene mode:
      // the fine division needs at least four CSS pixels; a top-down or
      // stock view should not paint a compressed comb over the specimen.
      const m=cam.matrixWorldInverse.elements,
        px=h/(cam.top-cam.bottom)*Math.hypot(m[4],m[5]);
      bands[0].visible=!stockMode&&px>=5;
      bands[1].visible=!stockMode&&px*.5>=5;
      bands[2].visible=!stockMode&&px*.1>=4;
      bands[3].visible=!stockMode&&px*digitH>=10;
    }
    function updateCup(H0,r,isOpen,roofY){
      const mk=[H0,r,isOpen].join('|');
      if(cupKey!==mk){
        cupKey=mk;diff(cupWall);
        const t=CUP_T;
        cupProfile=cupMeridian(H0,r,isOpen);
        graduateCup(H0,r);
        cupWall.geometry=keep(new T.LatheGeometry(cupProfile.map(([r,y])=>new T.Vector2(r,y)),N));
        roofRim.scale.set(r+t-.029,r+t-.029,1);
        mouthRim.scale.set(r+.061,r+.061,1);
        paper.position.x=-r*.19;paper.position.z=-r*.47;
        paper.scale.set(Math.max(.45,r*.91),Math.max(.27,r*.40),1);
        paper.position.y=H0;
        roofRim.position.y=H0+t-.041;
        innerSheet.scale.set(r,r,1);
        ventGasket.position.y=H0+CUP_T;
      }
      const pipeHeight=Math.max(roofY+.6,OUTER_LEVEL+VENT_TOP_OFFSET)-roofY,
        tKey=String(pipeHeight)+'|'+H0;
      if(tubeKey!==tKey){
        tubeKey=tKey;diff(ventTube);
        tubeProfile=[[VENT_R,H0],[VENT_R,H0+pipeHeight-.06],
          [VENT_R+.022,H0+pipeHeight],[VENT_R+.065,H0+pipeHeight-.023],
          [VENT_BODY,H0+CUP_T+.060],[VENT_BODY,H0],[VENT_R,H0]];
        ventTube.geometry=keep(new T.LatheGeometry(tubeProfile.map(([r,y])=>new T.Vector2(r,y)),VENT_SEGMENTS));
        outletRim.position.y=H0+pipeHeight-.033;
      }
      vent.visible=isOpen;
      cup.userData={trueInteriorHeightCm:H0,trueInnerRadiusCm:r,insideRoofY:roofY,
        actualClosedRoof:!isOpen,bottomOpen:true,independentTreatment:true};
      return pipeHeight;
    }
    function update(q,mode,g){
      const p=q.params,h=p.height,r=p.diameter*.5,y=-p.depth,top=y+h,L=g.waterHeight,open=mode==='open',
        wet=g.topContact===true,pH=updateCup(h,r,open,top),
        airH=g.airHeight,slice=OUTER_LEVEL-y,cupCut=surfaceRadius(cupProfile,slice),
        tubeCut=open?Math.max(surfaceRadius(tubeProfile,slice),surfaceRadius(collarProfile,OUTER_LEVEL-(y+ventGasket.position.y))):0,intersect=Math.max(cupCut,tubeCut),
        facets=tubeCut>cupCut?VENT_SEGMENTS:N,aperture=p.depth===0?r:0;
      cup.position.y=y;leg.position.y=y;
      if(intersect!==intersection||facets!==intersectionFacets||aperture!==intersectionAperture){
        intersection=intersect;intersectionFacets=facets;intersectionAperture=aperture;
        diff(outerSheet);outerSheet.geometry=surfaceGeometry(intersect,facets,aperture);
      }
      outerSheet.userData={surfaceY:OUTER_LEVEL,cutOutRadius:intersect,
        fullTankSurface:intersect===0,onlyTubePiercesPlane:tubeCut>0&&cupCut===0,cupNeverGetsPaintedThroughAtOuterLine:true};
      inside.visible=L>0;
      innerWall.position.y=L*.5;innerWall.scale.set(r,L,r);
      innerSheet.position.y=innerLine.position.y=L;
      innerSheet.visible=innerLine.visible=L>0&&!wet;
      // Centre the witness on the computed interface. Its outer edge meets
      // the inner glass, and thin layers leave room on both sides of the mark.
      // Two Float32 ulps cover the independently rounded wall and torus.
      const {radius,tube}=torus.parameters,markR=r*(1-2**-22)/(radius+tube);
      innerLine.scale.set(markR,markR,innerLine.visible?Math.min(1,L/(2*tube),airH/(2*tube)):1);
      innerSheet.userData={absoluteY:y+L,localHeightCm:L,realAirLiquidBoundary:L>0&&!wet,
        depthCm:g.interfaceDepth,fullHasNoInternalAirWaterInterface:wet};
      inside.userData={heightCm:L,volumeMl:g.waterVolume,waterBoundaryY:y+L,endingAtRoof:wet};
      bore.visible=open&&wet;
      if(bore.visible){
        const boreHeight=Math.max(0,OUTER_LEVEL-top);
        ventWater.visible=boreHeight>0;
        ventWater.position.y=h+boreHeight*.5;ventWater.scale.set(boreRadius,boreHeight,boreRadius);
        ventLevel.position.y=OUTER_LEVEL-y;
      }
      air.visible=airH>0&&!wet;
      airWall.position.y=(L+h)*.5;airWall.scale.set(r,airH,r);
      air.userData={heightCm:airH,volumeMl:g.airVolume,notAColorMeasurement:true,containsAir:air.visible};
      paper.material=wet?paperWet:paperDry;
      paper.userData={actuallyContacted:wet,notBasedOnAColorGuess:true,physicalPlaneY:top};
      carriage.position.y=top+.187;
      stabilizer.scale.y=Math.max(6.83-r*.89,.15);
      stabilizer.position.z=(-6.83-r*.89)*.5;
      holdEnd.position.z=-r*.89;holdEnd.position.y=-.036;
      world={q,mode,g,y,top,r,h,L,pipeHeight:pH};
    }
    const field=group(scene,'stage-readout-overlay'),
      txt=tex(575,180),badge=put(field,new T.Sprite(keep(new T.SpriteMaterial({map:txt,transparent:true,depthWrite:false,depthTest:false}))));
    badge.name='trapped-air-treatment-card';badge.renderOrder=110;
    let lastTag=null;
    function paint(){
      const {mode,g}=world,tiny=!g.topContact&&g.airHeight>0&&g.airHeight<.025,k=[mode,g.topContact,tiny].join('|');
      if(k!==lastTag){
        lastTag=k;const im=txt.image,c=im.getContext('2d'),w=im.width,h=im.height,
          s=mode==='sealed'?'甲 · 困住空气':'乙 · 顶部通气',
          sub=g.topContact?'纸片正触水':tiny?'未触水 · 间隙太小':'纸片未触水',
          shade=mode==='open'?'#d9eee6':'#e9e5d1';
        c.fillStyle='#f9f8ed';c.fillRect(0,0,w,h);c.strokeStyle='#a1b7ac';c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);
        c.fillStyle=shade;c.fillRect(10,10,128,h-20);
        c.strokeStyle=mode==='open'?'#51897d':'#a88355';c.lineWidth=8;
        c.beginPath();if(mode==='open'){c.arc(74,91,27,-.19*PI,1.55*PI);}else c.rect(50,67,49,49);c.stroke();
        text(c,s,354,64,55,'#365c55',400);text(c,sub,355,133,41,'#536d65',408);
        txt.needsUpdate=true;
      }
      badge.userData={mode:world.mode,topContact:world.g.topContact,
        comparisonIsIndependent:true,numericGasVolume:world.g.airVolume,tinyGapNotVisuallyResolvable:tiny};
    }
    let w=1,h=1,dpr=0,dead=false,modeCache=null,depthReceipt=null;
    const p3=new T.Vector3(),shift=new T.Vector3(),direction=new T.Vector3();
    let paperInk=null;
    function paperFit(){
      if(dead||!world||w<280||h<232)return null;
      // Verify the actual two contact-label textures, not enlarged overlay text.
      if(!paperInk){
        const read=(mat,rgb)=>{
          const im=mat.map.image,c=im?.getContext?.('2d');if(!c||im.width!==267||im.height!==139)return null;
          let data;try{data=c.getImageData(0,0,267,139).data;}catch(_){return null;}
          let x0=267,x1=-1,y0=139,y1=-1;
          for(let y=15;y<124;y++)for(let x=12;x<255;x++){
            const i=(y*267+x)*4;
            if(data[i+3]>=245&&rgb.every((v,j)=>Math.abs(data[i+j]-v)<=3)){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
          }
          return x1>x0&&y1>y0?[(x1-x0)/267/3,(y1-y0)/139]:null;
        };
        paperInk=[read(paperDry,[108,108,73]),read(paperWet,[45,107,118])];
      }
      const cardW=Math.min(w*.63,HUD_WIDTH),cardH=cardW*.31,rest=cardH+17,R=world.r+CUP_T,
        availH=h-rest-4,availW=w-12;
      const lens=Math.max(R*h/availW,R*h/availH),pixel=h/(2*lens);
      if(!paperInk.every(a=>a&&Math.min(a[0]*paper.scale.x,a[1]*paper.scale.y)*pixel>=10))return null;
      return {lens,cardW,cardH,rest};
    }
    const canPaperFocus=()=>!!paperFit();
    function waterFit(){
      if(dead||!world||w<280||h<232)return null;
      const cardW=Math.min(w*.63,HUD_WIDTH),cardH=cardW*.31,rest=cardH+17,
        // One physical 2 cm window around the mouth, for both treatments.
        // Retain the complete rim; the open cup's upper waterline may
        // legitimately be outside this local observation.
        R=world.r+CUP_T+.12,availW=w-16,availH=h-rest-10,
        lens=Math.max(R*h/availW,h/availH);
      return {lens,cardW,cardH,rest};
    }
    const canWaterFocus=()=>!!waterFit();
    function frame(o){
      const water=o.view==='front'&&o.waterFocus===true?waterFit():null;
      if(water){
        const {lens,cardW,cardH,rest}=water,offset=-rest*lens/h,pixel=2*lens/h,y=world.y+.58;
        cam.position.set(0,y,111);cam.up.set(0,1,0);cam.lookAt(0,y,0);cam.updateMatrixWorld(true);
        cam.left=-lens*w/h;cam.right=lens*w/h;cam.top=lens+offset;cam.bottom=-lens+offset;
        cam.updateProjectionMatrix();cam.getWorldDirection(direction);
        p3.set(0,cam.bottom+(cardH*.5+8)*pixel,-9).applyMatrix4(cam.matrixWorld);badge.position.copy(p3);badge.scale.set(cardW*pixel,cardH*pixel,1);
        scene.userData.wholeTankFraming=false;scene.userData.eyeLevelRead=true;scene.userData.waterClose=true;
        return;
      }
      const close=o.view==='top'&&o.paperFocus===true?paperFit():null;
      if(close){
        // Same original cup, same contact plane and scale in both treatments.
        // Deliberately keep its entire roof/mouth projection above the
        // existing treatment card; the normal whole-tank view is untouched.
        const {lens,cardW,cardH,rest}=close,offset=-rest*lens/h,pixel=2*lens/h;
        cam.position.set(0,world.top+111,0);cam.up.set(0,0,-1);cam.lookAt(0,world.top,0);cam.updateMatrixWorld(true);
        cam.left=-lens*w/h;cam.right=lens*w/h;cam.top=lens+offset;cam.bottom=-lens+offset;
        cam.updateProjectionMatrix();cam.getWorldDirection(direction);
        p3.set(0,cam.bottom+(cardH*.5+8)*pixel,-9).applyMatrix4(cam.matrixWorld);badge.position.copy(p3);badge.scale.set(cardW*pixel,cardH*pixel,1);
        scene.userData.wholeTankFraming=false;scene.userData.eyeLevelRead=false;scene.userData.paperClose=true;
        return;
      }
      const c=o.camera??{},view=o.view??'orbit',complete=c.fitTank===true||view==='overview',
        viewTop=view==='top',front=view==='front'||view==='read'||view==='side',
        lookDepth=complete?FLOOR*.45:(Math.min(world.y,0)+Math.max(world.top,0))*.5,
        target=[.36,lookDepth,0],aspect=w/h;
      if(viewTop){cam.position.set(target[0],target[1]+111,0);cam.up.set(0,0,-1);}
      else if(front){
        let y=view==='read'?(world.g.topContact?world.top:world.y+world.L):target[1],a=view==='side'?PI*.5:0;
        cam.position.set(target[0]+111*Math.sin(a),y,111*Math.cos(a));target[1]=y;cam.up.set(0,1,0);
      }else{
        const p=O.pose({azimuth:finite(c.azimuth,defaults.azimuth),elevation:finite(c.elevation,defaults.elevation)},target,111);
        cam.position.set(...p.position);cam.up.set(...p.up);
      }
      cam.lookAt(...target);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements,ly=complete?FLOOR-1.15:Math.min(world.y-2.38,-5.3),
        hy=complete?Math.max(TOP+.39,world.top+world.pipeHeight+.37):Math.max(2.4,world.top+world.pipeHeight+.49);
      // The large tank is a fixed instrument. Near-view framing is naturally
      // allowed to cut its redundant deep base, never the active specimen.
      const boxes=[[-TX-.31,TX+1.14,complete?ly:Math.max(ly,-3),complete?TOP+.39:TOP+.3,-TZ-.43,TZ+.41],
        [-world.r-.38,world.r+.38,world.y-.45,hy,-world.r-.43,world.r+.43],
        [-8.96,TX+.36+gX+gW*.5+.09,complete?ly:Math.max(ly,world.y-1.9),hy,-7.43,TZ+.67]];
      if(complete){
        boxes.push([-TX-1.18,TX+.92,FLOOR-1.16,TOP+.34,-TZ-.91,TZ+1.0]);
        boxes.push([-8.81,-8.25,FLOOR+.17,TOP+19.82,-7.34,-6.71]);
      }
      let L=Infinity,R=-Infinity,B=Infinity,U=-Infinity;
      for(const [a,b,y0,y1,z0,z1] of boxes)for(const x of [a,b])for(const y of [y0,y1])for(const z of [z0,z1]){
        const s=m[0]*x+m[4]*y+m[8]*z+m[12],t=m[1]*x+m[5]*y+m[9]*z+m[13];
        L=Math.min(L,s);R=Math.max(R,s);B=Math.min(B,t);U=Math.max(U,t);
      }
      const cardW=Math.min(w*.63,HUD_WIDTH),cardH=cardW*.31,cardRest=cardH+17,
        // Keep the zero and the 45 cm end inside the field above the existing card.
        useH=Math.min(Math.max(h*.72,h-cardRest-13),Math.max(h*.53,h-cardRest-6)),useW=w*.914,
        W=(R-L)*h/(2*useW),H=(U-B)*h/(2*useH),
        zoom=clamp(finite(c.zoom,1),.63,2.58),adapt=Math.max(W,H);
      let frontBracket=null;
      if(view==='front'&&!complete){
        // Keep both neighbouring 5 cm engravings readable on the real
        // depth ruler. Only when the ordinary front fit clips the next
        // ink band: preserve the original specimen upper screen margin,
        // then solve for the smallest downward fit that keeps that ink
        // above the screen edge. The existing centre treatment card does
        // not belong to this outboard ruler; no extra bottom band is added.
        const next=Math.min(45,5*(Math.floor(Math.max(0,-world.y)/5)+1)),
          inkBottom=m[5]*(-next-2.10)+m[13],
          usualCenter=(B+U)*.5-cardRest*adapt/h,
          upperMargin=(U-usualCenter)/adapt;
        const fitted=margin=>{
          if(inkBottom>=usualCenter-adapt*margin)return {span:adapt,center:usualCenter};
          const span=Math.max(adapt,(U-inkBottom)/(upperMargin+margin));
          return Number.isFinite(span)&&span>adapt?{span,center:U-upperMargin*span}:{span:adapt,center:usualCenter};
        };
        let fit=fitted(1-6/h);
        // At a narrow aspect the outboard number can reach under the
        // original opaque centre badge. Only apply its top limit if the
        // actual engraving's physical x band intersects that rectangle
        // in the currently proposed fit. Ordinary wide front views retain
        // the smaller screen-edge adjustment and the badge itself is untouched.
        const half=next>=10?1.36:0,numberX=dx=>{
          p3.set(gX-(gW-.046)*.5+4.14+dx,-next,.054);gauge.localToWorld(p3);
          const u=m[0]*p3.x+m[4]*p3.y+m[8]*p3.z+m[12];
          return w*.5*(1+(u-(L+R)*.5)/(fit.span*aspect));
        },left=numberX(-half-1.50),right=numberX(half+1.50),
          badgeLeft=(w-cardW)*.5,badgeRight=(w+cardW)*.5;
        if(left<badgeRight+3&&right>badgeLeft-3){
          const aboveBadge=1-2*(cardH+11)/h;
          if(inkBottom<fit.center-fit.span*aboveBadge)fit=fitted(aboveBadge);
        }
        if(fit.span>adapt)frontBracket=fit;
      }
      // Fixed teaching views frame their complete witness independently.
      // A free close-up must not crop the named waterline/scale in Front.
      // Leave the saved free-orbit zoom intact for returning to the cup.
      const f=viewTop||view==='front'?(frontBracket?.span??adapt):c.allowCrop?adapt/zoom:Math.max(adapt*.967,adapt/zoom),
        fitX=(L+R)*.5,fitY=frontBracket?.center??((B+U)*.5-cardRest*f/h),
        Y=view==='read'?0:fitY,shiftFrustum=fitY-Y;
      shift.set(m[0]*fitX+m[1]*Y,m[4]*fitX+m[5]*Y,m[8]*fitX+m[9]*Y);
      cam.position.add(shift);cam.updateMatrixWorld(true);cam.left=-f*aspect;cam.right=f*aspect;cam.top=f+shiftFrustum;cam.bottom=-f+shiftFrustum;
      cam.updateProjectionMatrix();cam.getWorldDirection(direction);
      const pix=2*f/h;
      p3.set(0,cam.bottom+(cardH*.5+8)*pix,-9).applyMatrix4(cam.matrixWorld);badge.position.copy(p3);
      badge.scale.set(cardW*pix,cardH*pix,1);
      scene.userData.wholeTankFraming=complete;scene.userData.eyeLevelRead=view==='read';
    }
    // The same scrolled image can be gripped, but only its own complete,
    // visible native index/carriage submission owns the actual pointer.
    const gripDraws=new Map(),gripMeshes=new Set(),borrowedMethods=new WeakMap();
    for(const part of [leg,carriage])part.traverse(n=>{if(n.isMesh)gripMeshes.add(n);});
    const nativeGL=renderer.getContext?.(),nativeMethods=new Map(['drawArrays','drawElements'].map(n=>[n,nativeGL?.[n]]));
    const own=(o,n)=>Object.getOwnPropertyDescriptor(o,n),
      sameDescriptor=(a,b)=>a===undefined?b===undefined:!!b&&Reflect.ownKeys(a).length===Reflect.ownKeys(b).length&&Reflect.ownKeys(a).every(k=>a[k]===b[k]);
    function restore(b){
      if(!b||b.owner[b.name]!==b.wrapper||own(b.owner,b.name)?.value!==b.wrapper)return false;
      try{
        if(b.descriptor)Object.defineProperty(b.owner,b.name,b.descriptor);
        else if(!Reflect.deleteProperty(b.owner,b.name))return false;
        return b.owner[b.name]===b.original&&sameDescriptor(b.descriptor,own(b.owner,b.name));
      }catch(_){return false;}
    }
    function retire(b){if(!b)return false;b.active=false;return restore(b);}
    function clean(owner,name){
      const seen=new Set();
      for(;;){
        const b=borrowedMethods.get(owner[name]);
        if(!b||b.owner!==owner||b.name!==name)return true;
        if(b.active||seen.has(b.wrapper)||!restore(b))return false;seen.add(b.wrapper);
      }
    }
    function borrow(owner,name,call,expected=null){
      if(!clean(owner,name))return null;
      const original=owner[name],descriptor=own(owner,name);
      if(typeof original!=='function'||expected&&original!==expected)return null;
      const b={owner,name,original,descriptor,active:true,wrapper:null};
      const wrapper=function(...args){
        if(!b.active){if(owner[name]===wrapper)restore(b);return Reflect.apply(original,this,args);}
        return call(original,this,args);
      };
      b.wrapper=wrapper;
      try{
        const d=descriptor&&Object.hasOwn(descriptor,'value')?{...descriptor,value:wrapper}:{value:wrapper,writable:true,configurable:true,enumerable:descriptor?.enumerable??false};
        Object.defineProperty(owner,name,d);
        if(owner[name]!==wrapper)return null;
        borrowedMethods.set(wrapper,b);return b;
      }catch(_){return null;}
    }
    function partStamp(n){
      const g=n?.geometry,m=n?.material,d=g?.drawRange,a=g?.attributes,total=g?.index?.count??a?.position?.count;
      if(!gripMeshes.has(n)||n.isInstancedMesh||!g?.isBufferGeometry||Array.isArray(m)||!m||
         m.visible!==true||m.colorWrite!==true||m.depthTest!==true||m.depthWrite!==true||m.transparent!==false||
         m.opacity!==1||m.wireframe||!Number.isSafeInteger(total)||total<=0||total%3||d?.start!==0||!(d.count>=total)||!a?.position)return null;
      let member=false;
      for(let o=n;o;o=o.parent){if(o.visible===false)return null;if(o===leg||o===carriage)member=true;}
      if(!member||!n.layers.test(cam.layers))return null;
      return {n,g,m,total,index:g.index,iv:g.index?.version,ia:g.index?.array,start:d.start,count:d.count,parent:n.parent,layers:n.layers.mask,eyeLayers:cam.layers.mask,
        attributes:Object.entries(a).map(([k,v])=>[k,v,v.version,v.array,v.count]),world:n.matrixWorld.clone(),
        ink:[m.version,m.side,m.alphaTest,m.alphaHash,m.opacity,m.color?.getHex()].join('|')};
    }
    function samePart(p){
      const q=partStamp(p.n);
      return !!q&&p.world.equals(q.world)&&Object.keys(p).every(k=>k==='world'||k==='attributes'||p[k]===q[k])&&
        p.attributes.length===q.attributes.length&&p.attributes.every((a,i)=>a.every((v,j)=>v===q.attributes[i][j]));
    }
    function paintedPrimitive(gl,p,width,height,invoke){
      const guards=[];let valid=true,calls=0,completed=0,value,returned=false;
      function primitive(name,original,self,args){
        calls++;
        try{
          const type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[p.index?.array?.BYTES_PER_ELEMENT],
            full=p.index?name==='drawElements'&&args.length===4&&args[1]===p.total&&type!==undefined&&args[2]===type&&args[3]===0:
              name==='drawArrays'&&args.length===3&&args[1]===0&&args[2]===p.total,
            vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK);
          if(self!==gl||args[0]!==gl.TRIANGLES||!full||renderer.getContext?.()!==gl||gl.isContextLost?.()!==false||
             renderer.getRenderTarget?.()!==null||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||
             !vp||vp.length!==4||vp[0]!==0||vp[1]!==0||vp[2]!==width||vp[3]!==height||
             !mask||mask.length!==4||!Array.from(mask).every(x=>x===true))valid=false;
          if(p.stock&&(gl.isEnabled(gl.DEPTH_TEST)!==p.m.depthTest||
             gl.getParameter(gl.DEPTH_WRITEMASK)!==p.m.depthWrite))valid=false;
          if(gl.isEnabled(gl.SCISSOR_TEST)){
            const s=gl.getParameter(gl.SCISSOR_BOX);
            if(!s||s.length!==4||s[0]>0||s[1]>0||s[0]+s[2]<width||s[1]+s[3]<height)valid=false;
          }
        }catch(_){valid=false;}
        let done=false;try{const r=Reflect.apply(original,self,args);done=true;return r;}
        finally{if(done)completed++;else valid=false;}
      }
      try{
        for(const name of ['drawArrays','drawElements']){
          const b=borrow(gl,name,(original,self,args)=>primitive(name,original,self,args),nativeMethods.get(name));
          if(!b){valid=false;break;}guards.push(b);
        }
        value=invoke();returned=true;
      }finally{for(const b of guards.reverse())if(!retire(b))valid=false;}
      return {value,valid:returned&&valid&&calls===1&&completed===1};
    }
    // Three actual prepared size samples occupy a supported side bench.
    // These are upright sizing specimens, not a third experiment or a
    // simulation of opening/closing an already submerged cup.
    const sizes=Object.freeze([[5,3],[8,5],[12,7]].map(x=>Object.freeze(x))),
      stockTickets=new WeakMap(),stockRay=new T.Raycaster(),stockNdc=new T.Vector2();
    let stock=null,stockReceipt=null,stockTx=null,stockMode=false;
    function makeStock(){
      if(stock)return stock;
      const stand=group(scene,'prepared-cup-size-bench',26,-14,0),floorDatum=FLOOR-1.106,
        deck=block(stand,'cup-stock-supported-deck',12.6,.65,26,softWhite,0,-.325,0),slots=[],parts=new Map();
      for(const x of [-5.7,5.7])for(const z of [-11.9,11.9]){
        const bottom=floorDatum-stand.position.y,top=-.65;
        block(stand,'cup-stock-support-leg',.55,top-bottom,.55,metal,x,(top+bottom)/2,z);
      }
      for(const [i,[h,d]] of sizes.entries()){
        const r=d/2,z=-8.3+i*8.3,key=h+'×'+d,u=group(stand,'stock-size-'+key,0,h+CUP_T,z);
        u.rotation.x=PI;
        const glass=mesh(u,keep(new T.LatheGeometry(cupMeridian(h,r,false).map(([r,y])=>new T.Vector2(r,y)),N)),
          cupGlass,'stock-size-glass-'+key,0,0);glass.renderOrder=13;
        const crown=ring(u,'stock-size-base-rim-'+key,r+CUP_T-.029,cupRim,0,h+CUP_T-.041);
        const mouth=ring(u,'stock-size-mouth-rim-'+key,r+.061,cupRim,0,0);
        crown.renderOrder=mouth.renderOrder=16;
        const plaque=block(stand,'stock-size-plaque-'+key,2.2,.18,4.4,softTan,4.9,.09,z);
        const map=tex(256,512,(c,w,h0)=>{
          c.fillStyle='#f5f2e6';c.fillRect(0,0,w,h0);c.strokeStyle='#7c9793';c.lineWidth=7;c.strokeRect(14,14,w-28,h0-28);
          c.save();c.translate(w/2,h0/2);c.rotate(-HALF);
          text(c,key,0,0,178,'#23484b',h0*.88);c.restore();
        });
        const name=plate(stand,'stock-size-printed-label-'+key,2.2,4.4,simple('#ffffff',{map}),4.9,.182,z);
        name.rotation.x=-HALF;
        const slot=Object.freeze({key,height:h,diameter:d,pieces:Object.freeze([glass,crown,mouth,plaque,name]),u,plaque,name});
        slots.push(slot);for(const n of slot.pieces)parts.set(n,slot);
      }
      stand.visible=false;
      const identity=new Map([...parts.keys()].map(n=>[n,{g:n.geometry,m:n.material,map:n.material.map}]));
      stock={stand,deck,slots,parts,identity};return stock;
    }
    function stockFrame(){
      stock.stand.updateMatrixWorld(true);
      const focus=new T.Vector3(26,-8,0),dir=new T.Vector3(.50,.85,.17).normalize();
      cam.position.copy(focus).addScaledVector(dir,65);cam.up.set(0,1,0);cam.lookAt(focus);cam.updateMatrixWorld(true);
      let ex=0,ey=0;
      for(const s of stock.slots)for(const n of [s.u,s.plaque,s.name]){
        const b=new T.Box3().setFromObject(n);
        for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
          const v=new T.Vector3(x,y,z).applyMatrix4(cam.matrixWorldInverse);ex=Math.max(ex,Math.abs(v.x));ey=Math.max(ey,Math.abs(v.y));
        }
      }
      const f=Math.max(ey,ex*h/w)*1.13;
      cam.left=-f*w/h;cam.right=f*w/h;cam.top=f;cam.bottom=-f;cam.updateProjectionMatrix();
    }
    const mountParts=()=>[cupWall,roofRim,mouthRim,paper,airWall,...(world.mode==='open'?[ventTube,outletRim,ventGasket]:[])];
    const mountIdentity=new Map([roofRim,mouthRim,paper,airWall,ventTube,outletRim,ventGasket,cupWall].map(n=>[n,n.material]));
    function stockStamp(n){
      const g=n?.geometry,m=n?.material,d=g?.drawRange,a=g?.attributes,total=g?.index?.count??a?.position?.count,
        id=stockMode?stock?.identity.get(n):null;
      if(stockMode?(!id||id.g!==g||id.m!==m||id.map!==m?.map):!mountParts().includes(n)||
          (n===paper?m!==paperDry:mountIdentity.get(n)!==m))return null;
      if(!n?.isMesh||!g?.isBufferGeometry||Array.isArray(m)||!m?.visible||!m.colorWrite||m.wireframe||
          !(m.opacity>0)||!Number.isSafeInteger(total)||total<=0||total%3||d.start!==0||d.count<total||!a?.position||
          !n.layers.test(cam.layers))return null;
      for(let o=n;o;o=o.parent)if(!o.visible)return null;
      return {stock:true,n,g,m,total,parent:n.parent,index:g.index,iv:g.index?.version,ia:g.index?.array,
        world:n.matrixWorld.clone(),attributes:Object.entries(a).map(([k,v])=>[k,v,v.version,v.array,v.count]),
        stamp:[m.version,m.map,m.map?.version,m.side,m.alphaTest,m.opacity,m.transparent,m.depthTest,m.depthWrite,m.color?.getHex()]};
    }
    function sameStock(p){
      const q=p&&stockStamp(p.n);
      return !!q&&p.g===q.g&&p.m===q.m&&p.total===q.total&&p.parent===q.parent&&p.index===q.index&&p.iv===q.iv&&p.ia===q.ia&&
        p.world.equals(q.world)&&p.stamp.every((x,i)=>x===q.stamp[i])&&p.attributes.length===q.attributes.length&&
        p.attributes.every((a,i)=>a.every((v,j)=>v===q.attributes[i][j]));
    }
    function stockDraw(gl,width,height,q){
      stockReceipt=null;scene.updateMatrixWorld(true);
      const selected=stockMode?[...stock.parts.keys()]:mountParts(),
        expected=new Map(selected.map(n=>[n,stockStamp(n)])),drawn=new Map(),box=canvas.getBoundingClientRect(),
        worldCam=cam.matrixWorld.clone(),lens=cam.projectionMatrix.clone(),beforeFrame=renderer.info.render.frame;
      if(gl!==nativeGL||!gl||gl.isContextLost?.()){renderer.render(scene,cam);return;}
      const receipt=borrow(renderer,'renderBufferDirect',(original,self,args)=>{
        const [c,s,g,m,n,part]=args,p=expected.get(n),invoke=()=>Reflect.apply(original,self,args);
        if(self!==renderer||s!==scene||c!==cam||!p||g!==p.g||m!==p.m||part||!sameStock(p))return invoke();
        const before=renderer.info.render.calls,result=paintedPrimitive(gl,p,width,height,invoke);
        if(result.valid&&renderer.info.render.calls===before+1&&sameStock(p))drawn.set(n,p);
        return result.value;
      });
      let restored=false;try{renderer.render(scene,cam);}finally{restored=retire(receipt);}
      const now=canvas.getBoundingClientRect();
      if(!restored||!worldCam.equals(cam.matrixWorld)||!lens.equals(cam.projectionMatrix)||gl!==renderer.getContext()||
          gl.isContextLost?.()||renderer.getRenderTarget()!==null||renderer.info.render.frame<=beforeFrame||
          !['left','top','width','height'].every(k=>box[k]===now[k])||canvas.width!==width||canvas.height!==height)return;
      stockReceipt={q,mode:world.mode,gl,frame:renderer.info.render.frame,box,worldCam,lens,drawn,stockMode,
        width,height,bufferW:gl.drawingBufferWidth,bufferH:gl.drawingBufferHeight};
    }
    function stockCurrent(q){
      const s=stockReceipt,r=canvas.getBoundingClientRect();
      return !!s&&s.q===q&&world.q===q&&s.mode===world.mode&&s.stockMode===stockMode&&!canvas.hidden&&!root.document.hidden&&
        s.gl===renderer.getContext()&&!s.gl.isContextLost()&&renderer.getRenderTarget()===null&&renderer.info.render.frame===s.frame&&
        s.width===canvas.width&&s.height===canvas.height&&s.bufferW===s.gl.drawingBufferWidth&&s.bufferH===s.gl.drawingBufferHeight&&
        s.worldCam.equals(cam.matrixWorld)&&s.lens.equals(cam.projectionMatrix)&&['left','top','width','height'].every(k=>s.box[k]===r[k]);
    }
    const stockComplete=s=>s.pieces.every(n=>stockReceipt?.drawn.has(n)&&sameStock(stockReceipt.drawn.get(n)));
    function stockReady(q){return stockMode&&stockCurrent(q)&&stock.slots.some(stockComplete);}
    function stockPick(q,x,y){
      if(!stockReady(q)||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const b=stockReceipt.box;if(x<b.left||x>b.right||y<b.top||y>b.bottom)return null;
      stockRay.setFromCamera(stockNdc.set((x-b.left)*2/b.width-1,1-(y-b.top)*2/b.height),cam);
      const meshes=[];scene.traverseVisible(n=>{if(n.isMesh&&n.material?.visible!==false)meshes.push(n);});
      const n=stockRay.intersectObjects(meshes,false)[0]?.object,slot=stock.parts.get(n);
      if(!slot||!stockComplete(slot))return null;
      const ticket=Object.freeze({key:slot.key,height:slot.height,diameter:slot.diameter});
      stockTickets.set(ticket,{slot,receipt:stockReceipt});return ticket;
    }
    function stockBegin(ticket,before,after,mode){
      const t=stockTickets.get(ticket),a=after?.paramsExact,b=before?.paramsExact;
      if(stockTx||!t||!stockReady(before)||t.receipt!==stockReceipt||!stockComplete(t.slot)||before.params.depth!==0||
        after.ok!==true||a.height!==String(t.slot.height)||a.diameter!==String(t.slot.diameter)||a.depth!==b.depth||
        a.pressure!==b.pressure||mode!==world.mode)return null;
      stockTx={before,after,mode};stockReceipt=null;const tx=stockTx;
      const verified=()=>stockTx===tx&&!stockMode&&stockCurrent(after)&&world.mode===mode&&
        cup.userData.trueInteriorHeightCm===after.params.height&&cup.userData.trueInnerRadiusCm===after.params.diameter/2&&
        cup.userData.actualClosedRoof===(mode==='sealed')&&mountParts().every(n=>stockReceipt.drawn.has(n)&&sameStock(stockReceipt.drawn.get(n)));
      return Object.freeze({verified,commit(){if(!verified())return false;stockTx=null;stockReceipt=null;return true;},
        rollback(){if(stockTx!==tx)return false;stockTx=null;stockReceipt=null;return true;}});
    }
    function drawDepthWitness(gl,width,height,enabled){
      if(!enabled||gl!==nativeGL||!gl||typeof gl.getParameter!=='function'||typeof gl.isEnabled!=='function'){
        renderer.render(scene,cam);return;
      }
      const receipt=borrow(renderer,'renderBufferDirect',(original,self,args)=>{
        const [c,s,g,m,n,group]=args,p=partStamp(n),invoke=()=>Reflect.apply(original,self,args);
        if(self!==renderer||s!==scene||c!==cam||!p||p.g!==g||p.m!==m||group)return invoke();
        const world=c.matrixWorld.clone(),lens=c.projectionMatrix.clone(),before=renderer.info.render.calls,
          result=paintedPrimitive(gl,p,width,height,invoke),after=renderer.info.render.calls;
        if(result.valid&&after===before+1&&samePart(p)&&world.equals(c.matrixWorld)&&lens.equals(c.projectionMatrix))
          gripDraws.set(n,{p,frame:renderer.info.render.frame,world,lens});
        return result.value;
      });
      try{renderer.render(scene,cam);}
      finally{if(!retire(receipt))gripDraws.clear();}
    }
    function gripPresented(n){
      const d=depthReceipt,draw=gripDraws.get(n);
      return !!d&&!!draw&&draw.frame===d.frame&&draw.frame===renderer.info.render.frame&&samePart(draw.p)&&
        draw.world.equals(cam.matrixWorld)&&draw.lens.equals(cam.projectionMatrix);
    }
    function render(o={}){
      const q=o.solution??o.snapshot??o.model,
        mode=(o.mode??o.condition)==='open'||(o.mode??o.condition)==='vented'?'open':'sealed',g=q?.[mode];
      if(dead||q?.ok!==true||!g||!Number.isFinite(q.params?.depth))return false;
      const nw=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,nh=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,
        nd=Math.min(root.devicePixelRatio||1,nw>=840?1.45:1.65);
      const resized=nw!==w||nh!==h||nd!==dpr;
      if(resized){w=nw;h=nh;dpr=nd;renderer.setPixelRatio(nd);renderer.setSize(w,h,false);}
      if(q!==last||mode!==modeCache){last=q;modeCache=mode;update(q,mode,g);}
      const tr=o.releaseProgress,display=o.showRelease===true&&mode==='open'&&q.params.depth>0&&Number.isFinite(tr)&&tr>0&&tr<1;
      signalBubble.visible=display;
      if(display)signalBubble.position.y=world.h+tr*world.pipeHeight;
      signalBubble.userData={explicitPlayback:display,notARateOrBubbleCount:true,onlyInVentedBore:true};
      paint();
      scene.userData={virtualOnly:true,waterlineY:0,conditionsIndependent:true,treatment:mode,
        oneCentimeterPerWorldUnit:true,notActualProcedure:true,neverBubbleInSteadyModel:!display};
      // Keep the actual camera/scale fixed only while a teacher is holding
      // the physical depth indicator. Automatic refitting mid-drag would turn
      // screen displacement into a different number of centimetres.
      stockMode=o.stockMode===true&&q.params.depth===0;
      if(stockMode){makeStock().stand.visible=true;field.visible=false;stockFrame();}
      else{if(stock)stock.stand.visible=false;field.visible=true;
        if(!o.holdDepthFrame||resized||!depthReceipt)frame(o);}
      gradeDetail();
      depthReceipt=null;gripDraws.clear();stockReceipt=null;
      const scrollX=root.scrollX,scrollY=root.scrollY;
      const gl=renderer.getContext?.(),rect=canvas.getBoundingClientRect?.(),counter=renderer.info?.render?.frame,
        width=canvas.width,height=canvas.height,bufferW=gl?.drawingBufferWidth,bufferH=gl?.drawingBufferHeight;
      if(stockMode||stockTx){stockDraw(gl,bufferW,bufferH,q);return true;}
      drawDepthWitness(gl,bufferW,bufferH,o.view!=='top'&&!scene.userData.waterClose);
      if(rect&&rect.width>1&&rect.height>1&&!canvas.hidden&&!root.document.hidden&&
        [width,height,bufferW,bufferH].every(n=>Number.isFinite(n)&&n>1)&&!gl.isContextLost?.()&&
        canvas.width===width&&canvas.height===height&&gl.drawingBufferWidth===bufferW&&gl.drawingBufferHeight===bufferH&&
        Number.isFinite(counter)&&renderer.info?.render?.frame>counter&&renderer.info?.render?.triangles>0){
        depthReceipt={solution:q,rect:{left:rect.left,top:rect.top,width:rect.width,height:rect.height},
          width,height,bufferW,bufferH,gl,scrollX,scrollY,frame:renderer.info.render.frame};
      }
      return true;
    }
    function depthPresented(solution){
      const d=depthReceipt,r=canvas.getBoundingClientRect?.();
      return !!d&&d.solution===solution&&!root.document.hidden&&!canvas.hidden&&
        canvas.width===d.width&&canvas.height===d.height&&d.gl.drawingBufferWidth===d.bufferW&&
        d.gl.drawingBufferHeight===d.bufferH&&!d.gl.isContextLost?.()&&d.gl===renderer.getContext?.()&&
        renderer.info.render.frame===d.frame&&renderer.getRenderTarget?.()===null&&!!r&&['width','height'].every(k=>Math.abs(r[k]-d.rect[k])<.1)&&
        (['left','top'].every(k=>Math.abs(r[k]-d.rect[k])<.1)||
          (Math.abs(r.left+root.scrollX-d.rect.left-d.scrollX)<.1&&
           Math.abs(r.top+root.scrollY-d.rect.top-d.scrollY)<.1));
    }
    const depthRay=new T.Raycaster();
    function depthGrip(solution,x,y){
      if(scene.userData.waterClose||!depthPresented(solution)||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const r=canvas.getBoundingClientRect(),screen=point=>{
        const v=point.clone().project(cam);
        return {x:r.left+(v.x+1)*r.width*.5,y:r.top+(1-v.y)*r.height*.5};
      };
      if(x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return null;
      // The existing opaque treatment card is not a see-through grab zone.
      const b=screen(badge.position),s=2*cam.top-2*cam.bottom,
        bx=badge.scale.x*r.height/s,by=badge.scale.y*r.height/s;
      if(Math.abs(x-b.x)<=bx&&Math.abs(y-b.y)<=by)return null;
      depthRay.setFromCamera(new T.Vector2((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height),cam);
      const solids=[];
      scene.traverseVisible(n=>{
        if(n.isMesh&&n.material?.visible!==false&&!n.material?.transparent)solids.push(n);
      });
      const hit=depthRay.intersectObjects(solids,false)[0];if(!hit)return null;
      // Only actual moving cheeks, index bridge and instrument-carriage
      // metal may be held. A transparent bath is not an invisible handle.
      const n=hit.object;
      if(!gripPresented(n))return null;
      const at=screen(hit.point),below=screen(hit.point.clone().add(new T.Vector3(0,-1,0))),
        dx=below.x-at.x,dy=below.y-at.y,norm=Math.hypot(dx,dy);
      // In a nearly overhead view the vertical motion is unobservable.
      if(norm<.75)return null;
      return {dx,dy,norm,target:n};
    }
    const depthGripPresented=(solution,target)=>depthPresented(solution)&&gripPresented(target);
    function project(id){
      if(dead||!world)return null;
      if(id==='outer')p3.set(world.r+1.17,0,0);
      else if(id==='inner')p3.set(0,world.y+world.L,0);
      else if(id==='paper')p3.set(paper.position.x,world.top,paper.position.z);
      else if(id==='mouth')p3.set(0,world.y,0);
      else if(id==='vent')p3.set(0,world.top+world.pipeHeight,0);
      else return null;
      p3.project(cam);const rect=canvas.getBoundingClientRect?.()??{left:0,top:0,width:w,height:h};
      return {x:rect.left+(p3.x+1)*rect.width*.5,y:rect.top+(1-p3.y)*rect.height*.5,
        visible:Math.abs(p3.x)<=1&&Math.abs(p3.y)<=1&&Math.abs(p3.z)<=1};
    }
    function destroy(){if(dead)return;dead=true;scene.clear();assets.forEach(x=>x.dispose());assets.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=former??'';}
    return Object.freeze({render,project,depthGrip,depthPresented,depthGripPresented,canPaperFocus,canWaterFocus,destroy,
      stockReady,stockPick,stockBegin});
  }
  return Object.freeze({create,defaults,outerLevel:OUTER_LEVEL,tankFloor:FLOOR,cupWallThickness:CUP_T});
});
