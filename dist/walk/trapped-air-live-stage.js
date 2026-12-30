/* Native two independent ideal equilibrium cup treatments. Geometry and
 * contact process are derived from exact v646 trapped-air-stage.js
 * (SHA256 fd6c8a667c504aecf786caaf0b5f8c569ba9d9275d2be4549a65dbf307dd7075).
 * No tilt, bubbles, time-dependent soaking, camera shell or extra renderer. */
(function(root){'use strict';
  const PI=Math.PI,TAU=2*PI,HALF=PI/2,N=120,TX=10.4,TZ=8.64,FLOOR=-48.5,TOP=2.10,
    OUTER_LEVEL=0,GLASS_T=.215,CUP_T=.135,VENT_R=.126,VENT_SEGMENTS=64,HUD_WIDTH=235;
  // Fixed developed hose length, in the same model centimetres as the
  // cup. Shallow settings retain the spare hose on an above-bath guide.
  const HOSE_LENGTH=56.6,PIPE_OUT=.191,ELBOW=.86,LOOP=2.65,RISE=.76/TAU,
    BEND=Math.atan2(LOOP,RISE),ARC_RATE=Math.hypot(LOOP,RISE),RUNS=128;
  const defaults=Object.freeze({azimuth:344,elevation:11,zoom:1});
  const finite=(x,d)=>Number.isFinite(x)?x:d,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  // Model centimetres use one uniform display scale on both stages.
  const K=.026, groundHeight=.400, FOOT=-49.606, WORLD_Y=groundHeight-FOOT*K;
  function model(T,scene,makeCanvas,mode){
   const assets=new Set();
    const keep=x=>{assets.add(x);return x;};
    const put=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const group=(p,id,x=0,y=0,z=0)=>{const n=put(p,new T.Group(),x,y,z);n.name=id;return n;};
    const mesh=(p,g,m,id,x=0,y=0,z=0)=>{const n=put(p,new T.Mesh(g,m),x,y,z);n.name=id;return n;};
    const simple=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const shaded=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,shininess:31,specular:'#bdd4cb',...o}));
    const cn='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    function art(w,h,draw){
      const p=makeCanvas();p.width=w;p.height=h;
      if(draw)draw(p.getContext('2d'),w,h);return p;
    }
    function tex(w,h,draw){
      const t=keep(new T.CanvasTexture(art(w,h,draw)));t.colorSpace=T.SRGBColorSpace;
      t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.anisotropy=2;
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
      disc=keep(new T.CircleGeometry(1,N)),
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
        block(slab,'exterior-foot',2.07,.60,1.30,softWhite,0,-.28,0);
        block(slab,'rubber-foot',1.92,.252,1.16,dark,0,-.68,0);
        block(slab,'foot-saddle',1.15,.257,.64,metal,0,.071,0);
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
    const baseline=group(tank,'outer-surface-reference',TX+.23,0,0);
    for(const z of [-TZ-.18,TZ+.18]){
      block(baseline,'surface-index-flag',.87,.082,.126,innerDatum,-.378,0,z);
      block(baseline,'reference-index-side',.113,.365,.216,metal,-.158,0,z);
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
    const ventGasket=ring(vent,'vent-roof-gasket',.167,opticalMaterial(),0,0);ventGasket.renderOrder=17;
    // When the open cup is full, the flooded bore shares the bath's level.
    // This is geometry only: its contents are not another cup reading.
    const boreRadius=VENT_R*Math.cos(PI/VENT_SEGMENTS),bore=group(vent,'wet-vent-bore'),
      ventWater=mesh(bore,side,innerSide,'vent-liquid-column'),
      ventLevel=mesh(bore,disc,innerCap,'vent-liquid-surface');
    bore.visible=false;ventWater.renderOrder=11;ventLevel.renderOrder=12;
    ventLevel.rotation.x=-HALF;ventLevel.scale.set(boreRadius,boreRadius,1);
    function opticalMaterial(){return barPaint;}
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
    const paperSurface={side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1};
    const paperDry=simple('#fff',{map:printPaper(false),...paperSurface}),
      paperWet=simple('#fff',{map:printPaper(true),...paperSurface}),
      paper=plate(cup,'paper-at-cup-roof',1,.66,paperDry,0,0);
    paper.rotation.x=-HALF;paper.renderOrder=11;
    const ledge=group(rig,'instrument-hanger'),guideX=-8.53,guideZ=-7.02,guideStart=FLOOR+.18;
    along(ledge,'rail-and-calibrator-column',.147,metal,[guideX,guideStart,guideZ],[guideX,TOP+19.8,guideZ]);
    // The guide is floor-seated, not floating inside the glass. Measure
    // from the actual upper floor face, and carry the unchanged guide tip
    // in a blind bore. Outside the tiny seat overlap the slip fit is open.
    const glassFloorTop=floor.position.y+floor.scale.y*.5,seatY=guideStart-glassFloorTop,
      bracket=group(ledge,'seated native calibrator foot',guideX,glassFloorTop,guideZ);
    cylinder(bracket,'calibrator-glass-bearing-pad',.46,.06,dark,0,.03,0);
    const boreSeat=[[0,.049],[.325,.049],[.356,.065],[.356,.087],[.291,.102],[.242,.140],
      [.239,.256],[.222,.285],[.157,.285],[.157,seatY+.0008],[0,seatY+.0008]];
    mesh(bracket,keep(new T.LatheGeometry(boreSeat.map(([r,y])=>new T.Vector2(r,y)),48)),
      metal,'calibrator-machined-blind-socket');
    const carriage=group(ledge,'carrier-calibration-head');
    const spanning1=along(carriage,'rear-adjustment-arm',.107,barPaint,[-8.27,0,-7.02],[-3.4,0,-7.02]);
    const spanning2=along(carriage,'brushed-right-angle-support',.083,metal,[-3.4,0,-7.02],[0,0,-6.83]);
    block(carriage,'lower-visor-lock',.61,.535,.431,softTan,-3.44,0,-7.05);
    const stabilizer=along(carriage,'fine-lift-arm',.075,metal,[0,0,-6.83],[0,0,-1]),
      holdEnd=cylinder(carriage,'nonsealing-cup-holder',.21,.046,barPaint,0,-.013,-1),
      holdPad=cylinder(carriage,'cup-holder-compliant-seat',.148,.020,shaded('#49635b',{shininess:9,specular:'#213c34'}),0,-.046,-1);
    // Form the original narrow metal hanger into a flat oval strap.
    // Keep its centre and horizontal width; only the vertical section
    // clears the glass. Both existing terminal joints still engage.
    stabilizer.scale.z=.040;
    holds();
    // The liquid only ever sees the original vertical bore. The excess
    // flexible air line winds onto a real round guide on the rear column.
    // The fitted terminal stays open, rather than being hidden by a cap.
    const elbowY=ELBOW*Math.sin(BEND),elbowZ=ELBOW*(1-Math.cos(BEND)),
      elbowLength=ELBOW*BEND,axis=new T.Vector3(),outward=new T.Vector3(0,0,1);
    const coil=mode==='open'?group(ledge,'stationary vent-hose guide'):null;
    let flexible=null,flexPos=null,flexNorm=null;
    if(coil){
      const gr=LOOP-PIPE_OUT-.029; // radial running clearance in model cm
      mesh(coil,keep(new T.LatheGeometry([[gr-.18,-.17],[gr,-.17],[gr,2.75],[gr-.18,2.75],[gr-.18,-.17]]
        .map(p=>new T.Vector2(...p)),VENT_SEGMENTS)),glass,'real central spool wall');
      along(coil,'vent guide cradle supported on the rear column',.13,metal,
        [guideX+LOOP,-.33,guideZ-elbowZ],[0,-.33,0]);
      block(coil,'vent guide lower bearing rail',4.87,.20,.24,barPaint,0,-.26,0);
      const geo=keep(new T.BufferGeometry()),count=VENT_SEGMENTS,ringSize=2*count,ids=[];
      flexPos=new T.BufferAttribute(new Float32Array((RUNS+2)*ringSize*3),3).setUsage(T.DynamicDrawUsage);
      flexNorm=new T.BufferAttribute(new Float32Array(flexPos.array.length),3).setUsage(T.DynamicDrawUsage);
      geo.setAttribute('position',flexPos);geo.setAttribute('normal',flexNorm);
      for(let i=0;i<RUNS;i++)for(let j=0;j<count;j++)for(let layer=0;layer<2;layer++){
        const a=i*ringSize+j+layer*count,b=i*ringSize+(j+1)%count+layer*count;
        if(layer===0)ids.push(a,b,b+ringSize,a,b+ringSize,a+ringSize);
        else ids.push(a,b+ringSize,b,a,a+ringSize,b+ringSize);
      }
      for(let j=0,base=(RUNS+1)*ringSize;j<count;j++){
        const a=base+j,b=base+(j+1)%count;
        // Close the material's annular wall, not the actual open lumen.
        ids.push(a,b+count,a+count,a,b,b+count);
      }
      geo.setIndex(ids);
      flexible=mesh(vent,geo,pipeInk,'fixed-length flexible vent sleeve');
      flexible.renderOrder=17;
    }
    const ringCos=Array.from({length:VENT_SEGMENTS},(_,i)=>Math.cos(i*TAU/VENT_SEGMENTS)),
      ringSin=Array.from({length:VENT_SEGMENTS},(_,i)=>Math.sin(i*TAU/VENT_SEGMENTS));
    function flexHose(H,roof){
      if(!flexible)return null;
      const start=H+.03,base=Math.max(11.4,H+.85),joint=H+base-roof,
        straight=joint-start,curved=HOSE_LENGTH-straight;
      if(straight<=0||curved<elbowLength)return null;
      coil.position.set(-LOOP,base+elbowY,elbowZ);
      for(let i=0;i<=RUNS;i++){
        const s=curved*i/RUNS;
        let x,y,z,tx,ty,tz,nx,nz;
        if(s<=elbowLength){
          const theta=s/ELBOW,sin=Math.sin(theta),cos=Math.cos(theta);
          x=0;y=joint+ELBOW*sin;z=ELBOW*(1-cos);
          tx=0;ty=cos;tz=sin;nx=1;nz=0;
        }else{
          const theta=(s-elbowLength)/ARC_RATE,sin=Math.sin(theta),cos=Math.cos(theta);
          x=LOOP*(cos-1);y=joint+elbowY+RISE*theta;z=elbowZ+LOOP*sin;
          tx=-LOOP*sin/ARC_RATE;ty=RISE/ARC_RATE;tz=LOOP*cos/ARC_RATE;nx=cos;nz=sin;
        }
        // The chosen normal and tangent are continuous at the bend to
        // the helix. Each ring is perpendicular to its real centerline.
        const ax=ty*nz,ay=tz*nx-tx*nz,az=-ty*nx;
        for(let layer=0;layer<2;layer++)for(let j=0;j<VENT_SEGMENTS;j++){
          const c=ringCos[j],s=ringSin[j],dx=c*nx+s*ax,dy=s*ay,dz=c*nz+s*az,
            rr=layer===0?PIPE_OUT:VENT_R,sign=layer===0?1:-1,k=(2*i+layer)*VENT_SEGMENTS+j;
          flexPos.setXYZ(k,x+rr*dx,y+rr*dy,z+rr*dz);flexNorm.setXYZ(k,sign*dx,sign*dy,sign*dz);
          if(i===RUNS){
            const cap=k+2*VENT_SEGMENTS;
            flexPos.setXYZ(cap,x+rr*dx,y+rr*dy,z+rr*dz);flexNorm.setXYZ(cap,tx,ty,tz);
          }
        }
        if(i===RUNS){
          outletRim.position.set(x,y,z);
          outletRim.quaternion.setFromUnitVectors(outward,axis.set(tx,ty,tz));
        }
      }
      flexPos.needsUpdate=true;flexNorm.needsUpdate=true;
      flexible.geometry.computeBoundingSphere();
      return {joint,straight,curved};
    }
    function holds(){
      // The same lifting head and its lock are two bored parts on the
      // stationary guide, not solid plugs swept through that guide.
      // A closed annular profile leaves both actual ends open to the
      // shaft. The slight entry bevel preserves the old external lands.
      function sleeve(id,outer,length,m,y){
        const bore=.168,edge=.006,half=length*.5;
        const profile=[[bore+edge,-half],[outer-edge,-half],[outer,-half+edge],
          [outer,half-edge],[outer-edge,half],[bore+edge,half],
          [bore,half-edge],[bore,-half+edge],[bore+edge,-half]];
        mesh(carriage,keep(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48)),
          m,id,guideX,y,guideZ);
      }
      sleeve('carrier-sliding-seat',.328,.765,barPaint,0);
      sleeve('carrier-setton',.192,.129,brown,.427);
    }

    let cupKey='',tubeKey='',intersection=-1,intersectionFacets=0,intersectionAperture=0,world=null,last=null,cupProfile=[],tubeProfile=[];
    const diff=n=>{assets.delete(n.geometry);n.geometry.dispose();};
    function surfaceRadius(profile,y){
      let r=0;
      for(let i=1;i<profile.length;i++){
        const [r0,y0]=profile[i-1],[r1,y1]=profile[i];
        if(y<Math.min(y0,y1)||y>Math.max(y0,y1))continue;
        r=Math.max(r,y0===y1?Math.max(r0,r1):r0+(r1-r0)*(y-y0)/(y1-y0));
      }
      return r;
    }
    function updateCup(H0,r,isOpen,roofY){
      const mk=[H0,r,isOpen].join('|');
      if(cupKey!==mk){
        cupKey=mk;diff(cupWall);
        const V=isOpen?VENT_R:0,t=CUP_T;
        cupProfile=[[r,0],[r,.082],[r,H0],[V,H0],[V,H0+t],
          [r+.061,H0+t],[r+t,H0+t-.041],[r+t,.083],[r+t-.033,.021],[r+.047,-.041],[r,0]];
        cupWall.geometry=keep(new T.LatheGeometry(cupProfile.map(([r,y])=>new T.Vector2(r,y)),N));
        roofRim.scale.set(r+t-.029,r+t-.029,1);
        mouthRim.scale.set(r+.061,r+.061,1);
        paper.position.x=-r*.19;paper.position.z=-r*.47;
        paper.scale.set(Math.max(.45,r*.91),Math.max(.27,r*.40),1);
        paper.position.y=H0;
        roofRim.position.y=H0+t-.041;
        innerSheet.scale.set(r,r,1);innerLine.scale.set(r*.993,r*.993,1);
        ventGasket.position.y=H0+CUP_T+.028;
      }
      const tKey=String(roofY)+'|'+H0;
      if(isOpen&&tubeKey!==tKey){
        const fit=flexHose(H0,roofY);
        if(!fit)return false;
        tubeKey=tKey;diff(ventTube);
        tubeProfile=[[VENT_R,H0+.03],[VENT_R,fit.joint],
          [PIPE_OUT,fit.joint],[PIPE_OUT,H0+.051],[VENT_R,H0+.03]];
        ventTube.geometry=keep(new T.LatheGeometry(tubeProfile.map(([r,y])=>new T.Vector2(r,y)),VENT_SEGMENTS));
      }
      vent.visible=isOpen;
      cup.userData={trueInteriorHeightCm:H0,trueInnerRadiusCm:r,insideRoofY:roofY,
        actualClosedRoof:!isOpen,bottomOpen:true,independentTreatment:true};
    }
    function update(q,mode,g){
      const p=q.params,h=p.height,r=p.diameter*.5,y=-p.depth,top=y+h,L=g.waterHeight,open=mode==='open',
        wet=g.topContact===true,issued=updateCup(h,r,open,top),
        airH=g.airHeight,slice=OUTER_LEVEL-y,cupCut=surfaceRadius(cupProfile,slice),
        tubeCut=open?surfaceRadius(tubeProfile,slice):0,intersect=Math.max(cupCut,tubeCut),
        facets=tubeCut>cupCut?VENT_SEGMENTS:N,aperture=p.depth===0?r:0;
      if(issued===false)return false;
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
      // The unchanged broad shoe stays above the roof. The smaller fixed
      // resilient pad fits even the 2 cm cup's flat shoulder. No moving
      // the clip centre or changing the original lift calibration.
      stabilizer.scale.y=Math.max(6.83-r*.89,.15);
      stabilizer.position.z=(-6.83-r*.89)*.5;
      holdEnd.position.z=holdPad.position.z=-r*.89;
      world={q,mode,g,y,top,r,h,L};return true;
    }

    function dispose(){for(const r of assets)r.dispose();assets.clear();}
    return {rig,tank,feet,bath,cup,paper,vent,inside,air,outerSheet,innerSheet,innerLine,update,dispose,
      externalIndex:leg,firstPickMeshes:[cupWall,mouthRim,roofRim]};
  }
  function build(T,parent,{core,makeCanvas=()=>root.document?.createElement?.('canvas')}={}){
   if(!T||!parent||typeof core?.solve!=='function'||!makeCanvas?.())return null;
   const stage=new T.Group();stage.name='independent paired inverted-cup teaching rig';parent.add(stage);
   const O=(name,x,y,z,pa=stage)=>{const g=new T.Group();g.name=name;g.position.set(x,y,z);pa.add(g);return g;};
   const anchor=O('paired trapped-air camera target',.065,1.35,0);
   const support=O('genuine grounded comparison pedestal',.065,0,0);
   const stone=new T.MeshStandardMaterial({color:'#9d9c8f',roughness:.66,metalness:.04});
   const frame=new T.MeshStandardMaterial({color:'#526a64',roughness:.57,metalness:.16});
   const dark=new T.MeshStandardMaterial({color:'#445451',roughness:.74});
   const badgeMaterials=[],owned=new Set([stone,frame,dark]);
   function box(n,pa,w,h,d,m,x,y,z){
    const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.name=n;o.position.set(x,y,z);pa.add(o);owned.add(o.geometry);o.receiveShadow=true;return o;
   }
   for(const x of [-.765,.765])for(const z of [-.235,.235]){
    box('resting pedestal isolator',support,.158,.044,.135,dark,x,.022,z);
    box('physical short frame supporting bath pedestal',support,.119,.326,.101,frame,x,.207,z);
   }
   for(const z of [-.207,.207])box('under-frame hydrostatic bench apron',support,1.965,.087,.071,frame,0,.337,z);
   box('solid matte work surface under both tanks',support,1.995,.05,.582,stone,0,.375,0);
   const labels={sealed:'困气杯',open:'通气杯'},models={};
   for(const [mode,x] of [['sealed',-.53],['open',.53]]){
    const group=O(mode==='sealed'?'separate sealed equilibrium instrument':'separate vented equilibrium instrument',x,0,0);
    const apparatus=O('scaled original glass, gas and water rig',0,WORLD_Y,0,group);
    apparatus.scale.setScalar(K);models[mode]=model(T,apparatus,makeCanvas,mode);
    const name=O('fixed ceramic label on stationary support',0,2.168,-.173,group);
    // Clamp to the stationary post. Keep the arm entirely behind the backing.
    const post=models[mode].rig.getObjectByName('rail-and-calibrator-column');
    const px=post.position.x*K,pz=post.position.z*K-name.position.z,bore=post.scale.x*K+.0002;
    const sleeve=new T.LatheGeometry([[bore,-.016],[.013,-.016],[.013,.016],[bore,.016],[bore,-.016]]
      .map(([r,y])=>new T.Vector2(r,y)),24);
    const clamp=new T.Mesh(sleeve,frame);clamp.name='ceramic label post collar';
    clamp.position.set(px,0,pz);owned.add(sleeve);name.add(clamp);
    const arm=-px-.008;
    box('actual label support reaches the existing rear rail',name,arm,.024,.014,frame,-arm/2,0,-.0155);
    box('solid ceramic apparatus identity plate',name,.400,.134,.017,dark,0,0,0);
    const c=makeCanvas();c.width=384;c.height=118;
    const a=c.getContext('2d');a.fillStyle='#dfe3ce';a.fillRect(0,0,c.width,c.height);a.fillStyle='#26423e';
    a.font='700 86px "Microsoft YaHei", "Noto Sans CJK SC", system-ui,sans-serif';a.textAlign='center';a.textBaseline='middle';a.fillText(labels[mode],192,60);
    const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;owned.add(texture);
    const mat=new T.MeshBasicMaterial({map:texture});owned.add(mat);
    // An 8 mm enamel insert sits on the backing. Only its front bears ink.
    const label=box('visible actual identity '+mode,name,.384,.118,.008,mat,0,0,.0125);
    const {normal,uv}=label.geometry.attributes;
    for(let i=0;i<uv.count;i++)if(normal.getZ(i)!==1)uv.setXY(i,.02,.02);
   }
   stage.traverse(o=>{if(o.isMesh)o.userData.keepInstanceTransform=true;});
   let q=null,key=null;
   function update(input){
    const proposed=input?.solution??input,p=proposed?.paramsExact;
    if(proposed?.ok!==true||!p)return false;
    const sig=[p.depth,p.height,p.diameter,p.pressure].join('|');
    if(sig===key)return true;
    const next=core.solve(p);if(next?.ok!==true)return false;
    // A failed two-model update must not let the old key mask a partial change.
    key=null;
    for(const [mode,model] of Object.entries(models))if(model.update(next,mode,next[mode])===false)return false;
    key=sig;q=next;return true;
   }
   const grips=[...models.sealed.firstPickMeshes,...models.open.firstPickMeshes];
   const shown=n=>{for(;n;n=n.parent)if(n.visible===false)return false;return true;};
   function planCupLift(state,{camera,rect,scene,x,y}={}){
    const field=q?.paramsExact?.depth,z=q?.params?.depth;
    if(state?.depthExact!==field||!Number.isFinite(z)||!camera?.isPerspectiveCamera||!scene?.isScene||
       !rect||![x,y,rect.left,rect.top,rect.width,rect.height].every(Number.isFinite)||
       rect.width<300||rect.height<320||!stage.parent||!shown(stage))return null;
    let owner=stage;while(owner.parent)owner=owner.parent;
    if(owner!==scene)return null;
    const inside=(u,v)=>u>=rect.left&&u<rect.left+rect.width&&v>=rect.top&&v<rect.top+rect.height;
    if(!inside(x,y))return null;
    const ray=new T.Raycaster();
    ray.setFromCamera({x:(x-rect.left)*2/rect.width-1,y:1-(y-rect.top)*2/rect.height},camera);
    const hit=ray.intersectObjects(grips,false).find(h=>shown(h.object));
    if(!hit)return null;
    // The visible glass is the original movable handhold. Air, water,
    // outer tank glass and passive rulers are not physical handholds.
    // Solid room/bench parts still occlude a real cup behind them.
    ray.far=hit.distance-1e-7;
    if(ray.intersectObject(scene,true).some(h=>{
      const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material;
      return o.isMesh&&shown(o)&&m?.visible&&m.colorWrite&&m.depthTest&&m.depthWrite&&!m.transparent&&
        !(m.alphaTest>0&&(m.map||m.alphaMap));
    }))return null;
    const original=stage.matrixWorld.clone(),axis=new T.Vector3().setFromMatrixColumn(original,1).multiplyScalar(-K),
      vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),
      P=new T.Vector4(hit.point.x,hit.point.y,hit.point.z,1).applyMatrix4(vp),Q=new T.Vector4(axis.x,axis.y,axis.z,0).applyMatrix4(vp);
    if(!(P.w>camera.near&&Math.abs(P.z)<P.w))return null;
    const gainX=(Q.x-P.x/P.w*Q.w)*rect.width*.5,gainY=-(Q.y-P.y/P.w*Q.w)*rect.height*.5,
      gain=Math.hypot(gainX,gainY);
    if(!(gain/Math.max(P.w-z*Q.w,P.w+(45-z)*Q.w)>.9))return null;
    return Object.freeze({origin:z,axisX:gainX/gain,axisY:gainY/gain,sample(u,v){
     if(!inside(u,v)||!shown(stage)||!stage.matrixWorld.equals(original)||!shown(hit.object))return null;
     const along=((u-x)*gainX+(v-y)*gainY)/gain,div=gain-along*Q.w;
     if(!(div>0))return null;
     const delta=along*P.w/div;
     if(!Number.isFinite(delta))return null;
     return Math.abs(delta)<1e-8?z:clamp(Math.round((z+delta)*10+1e-9)/10,0,45);
    }});
   }
   // Optional paired-height experiment: the existing viewport, not a
   // second renderer. A full real submission of both original apparatus
   // assemblies is required before their new height can be acknowledged.
   function watchHeightFrame(display,origin,camera,canvas,rect,panel,bar){
    if(!q?.ok||!display||display.domElement!==canvas||!origin?.isScene||!camera?.isPerspectiveCamera||!rect||
       !stage.parent||!shown(stage)||![rect.left,rect.top,rect.width,rect.height,canvas.width,canvas.height].every(Number.isFinite))return null;
    let owner=stage;while(owner.parent)owner=owner.parent;if(owner!==origin)return null;
    const gl=display.getContext?.(),frame=display.info?.render?.frame,W=gl?.drawingBufferWidth,H=gl?.drawingBufferHeight;
    if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||!Number.isSafeInteger(frame)||!(W>1&&H>1)||
       display.getRenderTarget?.()!==null||display.getScissorTest?.()===true)return null;
    const rootOf=()=>{let o=stage;while(o.parent)o=o.parent;return o;};
    const projected=new T.Vector3(),inside=(x,y)=>x>=rect.left+2&&x<=rect.right-2&&y>=rect.top+2&&y<=rect.bottom-2;
    stage.updateWorldMatrix(true,true);
    const targets=new Map(),fullBox=o=>{const b=new T.Box3().setFromObject(o,true);if(b.isEmpty())return false;
      const bounds=[Infinity,Infinity,-Infinity,-Infinity];for(const x of[b.min.x,b.max.x])for(const y of[b.min.y,b.max.y])for(const z of[b.min.z,b.max.z]){projected.set(x,y,z).project(camera);
       const u=rect.left+(projected.x+1)*rect.width*.5,v=rect.top+(1-projected.y)*rect.height*.5;
       if(!inside(u,v)||Math.abs(projected.z)>=1)return null;bounds[0]=Math.min(bounds[0],u);bounds[1]=Math.min(bounds[1],v);bounds[2]=Math.max(bounds[2],u);bounds[3]=Math.max(bounds[3],v);}
      for(const p of [panel,bar])if(p&&p.width>0&&p.height>0&&bounds[0]<p.right&&bounds[2]>p.left&&bounds[1]<p.bottom&&bounds[3]>p.top)return null;return bounds;};
    // All genuine opaque foreground geometry remains a blocker. Cup glass
    // itself is the existing intentional transparent handhold, not a hole.
    function realCup(m,b){const ray=new T.Raycaster(),sx=(b[0]+b[2])*.5,sy=(b[1]+b[3])*.5;for(const yy of [sy,b[1]+(b[3]-b[1])*.32,b[1]+(b[3]-b[1])*.68]){
      ray.far=Infinity;ray.setFromCamera({x:(sx-rect.left)*2/rect.width-1,y:1-(yy-rect.top)*2/rect.height},camera);const hit=ray.intersectObjects(grips,false).find(h=>shown(h.object));if(!hit||!m.firstPickMeshes.includes(hit.object))continue;
      ray.far=hit.distance-1e-7;if(!ray.intersectObject(origin,true).some(h=>{const o=h.object,k=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;return o.isMesh&&shown(o)&&k?.visible&&k.colorWrite&&k.depthTest&&k.depthWrite&&!k.transparent&&!(k.alphaTest>0&&(k.map||k.alphaMap));}))return true;}return false;}
    const add=(n)=>{if(!n?.isMesh||!shown(n)||targets.has(n))return true;const g=n.geometry,m=n.material,p=g?.attributes?.position,i=g?.index,total=i?.count??p?.count;
      if(!p||!Number.isSafeInteger(total)||total<3||total%3||Array.isArray(m)||m?.visible===false||m.colorWrite===false||m.depthTest===false||g.drawRange.start!==0||g.drawRange.count<total)return false;
      targets.set(n,{n,g,m,p,i,pa:p.array,pv:p.version,ia:i?.array,iv:i?.version,total,world:n.matrixWorld.clone(),side:m.side,expected:m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass?2:1,seen:[]});return true;};
    for(const m of Object.values(models)){
      const bounds=fullBox(m.firstPickMeshes[0]);if(!bounds||!realCup(m,bounds))return null;
      const n=[...m.firstPickMeshes,m.paper,m.outerSheet,m.innerSheet,m.innerLine];
      for(const k of ['cup-contained-liquid-column','transparent-air-space-wall','vent-through-roof','fixed-length flexible vent sleeve','vent-open-end-glint','vent-roof-gasket','vent-liquid-column','vent-liquid-surface']){const o=m.rig.getObjectByName(k);if(o)n.push(o);}
      for(const o of n)if(!add(o))return null;
    }
    if(targets.size<8)return null;
    const solution=q,world=camera.matrixWorld.clone(),lens=camera.projectionMatrix.clone(),
      context=()=>display.getContext?.()===gl&&gl.isContextLost?.()===false&&gl.drawingBufferWidth===W&&gl.drawingBufferHeight===H&&display.getRenderTarget?.()===null&&display.getScissorTest?.()!==true,
      pins=()=>q===solution&&rootOf()===origin&&shown(stage)&&world.equals(camera.matrixWorld)&&lens.equals(camera.projectionMatrix)&&[...targets.values()].every(p=>shown(p.n)&&p.n.geometry===p.g&&p.n.material===p.m&&p.m.side===p.side&&p.m.visible!==false&&p.m.colorWrite!==false&&p.m.depthTest!==false&&p.g.drawRange.start===0&&p.g.drawRange.count>=p.total&&p.g.attributes.position===p.p&&p.p.array===p.pa&&p.p.version===p.pv&&p.g.index===p.i&&p.i?.array===p.ia&&p.i?.version===p.iv&&p.world.equals(p.n.matrixWorld));
    function borrow(o,k,make){const previous=o[k],descriptor=Object.getOwnPropertyDescriptor(o,k);if(typeof previous!=='function')return null;const wrap=make(previous);try{o[k]=wrap;}catch(_){return null;}if(o[k]!==wrap)return null;
      return ()=>{if(o[k]!==wrap)return false;try{if(descriptor)Object.defineProperty(o,k,descriptor);else delete o[k];return o[k]===previous;}catch(_){return false;}};}
    let bad=false,closed=false;
    function painted(p,invoke){let count=0,returned=0,ok=true;const side=p.m.side,guards=[];
      try{for(const name of ['drawArrays','drawElements']){const un=borrow(gl,name,old=>function(...args){count++;try{const type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[p.i?.array.BYTES_PER_ELEMENT],vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK),full=p.i?name==='drawElements'&&args.length===4&&args[1]===p.total&&args[2]===type&&type!==undefined&&args[3]===0:name==='drawArrays'&&args.length===3&&args[1]===0&&args[2]===p.total;
       if(this!==gl||!context()||args[0]!==gl.TRIANGLES||!full||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||gl.isEnabled(gl.SCISSOR_TEST)||!vp||vp.length!==4||vp[0]!==0||vp[1]!==0||vp[2]!==W||vp[3]!==H||!mask||mask.length!==4||!Array.from(mask).every(x=>x===true))ok=false;
       }catch(_){ok=false;}const value=Reflect.apply(old,this,args);returned++;return value;});if(!un){ok=false;break;}guards.push(un);}
       const before=display.info.render.calls,value=invoke();if(!ok||count!==1||returned!==1||display.info.render.calls!==before+1)bad=true;else p.seen.push(side);return value;
      }finally{for(const undo of guards.reverse())if(!undo())bad=true;}}
    const un=borrow(display,'renderBufferDirect',old=>function(c,s,g,m,n,group){const p=targets.get(n),invoke=()=>Reflect.apply(old,this,[c,s,g,m,n,group]);if(!p)return invoke();
      if(this!==display||s!==origin||c!==camera||p.g!==g||p.m!==m||group||!context()||!world.equals(c.matrixWorld)||!lens.equals(c.projectionMatrix)||!p.world.equals(n.matrixWorld)){bad=true;return invoke();}
      return painted(p,invoke);});if(!un)return null;
    function finish(drawn){if(closed)return null;closed=true;if(!un())bad=true;if(!drawn||bad||!context()||!pins()||display.info?.render?.frame!==frame+1)return null;
      for(const p of targets.values())if(p.seen.length!==p.expected||(p.expected===2&&!(p.seen.includes(T.FrontSide)&&p.seen.includes(T.BackSide))))return null;
      return Object.freeze({solution,valid:()=>context()&&pins()&&display.info?.render?.frame===frame+1,parts:targets.size});}
    return {finish};
   }
   function dispose(){stage.removeFromParent();for(const r of Object.values(models))r.dispose();for(const o of owned)o.dispose();owned.clear();}
   const base=core.solve({...core.defaults,depth:0});
   if(!update(base)){dispose();return null;}
   return {root:stage,anchor,update,dispose,planCupLift,watchHeightFrame,
    getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),
    pickables:grips,
    view:()=>({solution:q,models,groundHeight,support,scale:K})};
  }
  root.ScienceLiveTrappedAirStage=Object.freeze({build});
})(globalThis);
