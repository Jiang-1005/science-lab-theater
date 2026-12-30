/* Virtual equal-area water-level benches. One world unit is one cm.
 * Heights and actuator/sensor signals are observed from a solved snapshot.
 * The stage does not simulate a pipe, turbulence or a real controller. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WaterFeedbackStage=api;
})(globalThis,(root)=>{
  'use strict';
  // Keep each pump in its original outside bay. The narrower tank-and-ruler
  // pair leaves a side-to-side sightline to both low scales, with air
  // between the opposing outlets even at the maximum tank area.
  const PUMP_OUTSET=12.90;
  const L=80,HALF=Math.PI/2,PI=Math.PI,X=14.22,MIN_AREA=40,MAX_AREA=160,GLASS_WALL=.20,GLASS_FLOOR=.46;
  const SILL_EDGE=.08,SILL_TAPER=79.30,SILL_SHOULDER=79.969,RULER_STANDOFF=.16;
  const SPILL_GAP=1.58,SPILL_SPAN=1.08,SPILL_INSIDE=-.14,SPILL_LIP=.74,SPILL_DROP=.64;
  const DRAIN_Z=.36,DRAIN_Y=-1.94,DRAIN_LIP=2.70,DRAIN_BORE=.475,DRAIN_OUTER=.625;
  const spillLane=w=>-.36*w;
  const defaults=Object.freeze({azimuth:347,elevation:12,zoom:1});
  const roles={
    open:{x:-X,outer:-1,label:'开环',hue:'#965936',soft:'#ecd7c2',notches:1},
    feedback:{x:X,outer:1,label:'闭环',hue:'#296b79',soft:'#cce5e5',notches:2}
  };
  const finite=(x,d)=>Number.isFinite(x)?x:d,clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const dimensions=A=>({width:Math.sqrt(2*A),depth:Math.sqrt(A/2),height:L});
  const frontWallAt=y=>GLASS_WALL+(SILL_EDGE-GLASS_WALL)*clamp((y-SILL_TAPER)/(SILL_SHOULDER-SILL_TAPER),0,1);
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:!!root.WaterFeedbackCaliper,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xdcefe9,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const original=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 43% 31%,#fffdf4 0%,#f1f8f1 63%,#e2f0eb 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.16,450),assets=new Set();
    const own=x=>{assets.add(x);return x;};
    const add=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const g=(p,n,x=0,y=0,z=0)=>{const o=add(p,new T.Group(),x,y,z);o.name=n;return o;};
    const mesh=(p,j,m,x,y,z)=>add(p,new T.Mesh(j,m),x,y,z);
    const basic=(c,p={})=>own(new T.MeshBasicMaterial({color:c,...p}));
    const satin=(c,p={})=>own(new T.MeshPhongMaterial({color:c,shininess:32,specular:'#abc9c6',...p}));
    const font='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
      mono='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function text(c,v,x,y,s,color,width,fontFace=font){
      c.font='700 '+s+'px '+fontFace;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
      c.fillText(v,x,y,width);
    }
    function tile(w,h,draw){const a=root.document.createElement('canvas');a.width=w;a.height=h;if(draw)draw(a.getContext('2d'),w,h);return a;}
    function tex(w,h,draw){
      const m=own(new T.CanvasTexture(tile(w,h,draw)));m.colorSpace=T.SRGBColorSpace;
      m.generateMipmaps=false;m.minFilter=T.LinearFilter;m.anisotropy=Math.min(renderer.capabilities?.getMaxAnisotropy?.()||1,8);return m;
    }
    const studio=own(new T.CubeTexture(Array.from({length:6},(_,n)=>tile(96,96,(c,w,h)=>{
      const paint=c.createLinearGradient(0,0,w,h);
      paint.addColorStop(0,'#fffff6');paint.addColorStop(.4,'#e5efe8');paint.addColorStop(.69,'#88a9a3');paint.addColorStop(1,'#c2d7cc');
      c.fillStyle=paint;c.fillRect(0,0,w,h);c.fillStyle='#fffce9';
      if(n===2)c.fillRect(0,0,w,h);else{c.fillRect(6+3*n,9,22,77);c.fillRect(73,11,14,56);}
    }))));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const alloy=(c,reflectivity=.25,o={})=>satin(c,{envMap:studio,combine:T.MixOperation,reflectivity,...o});
    scene.add(new T.HemisphereLight(0xf5fff3,0xb3d4cf,1.60));
    add(scene,new T.DirectionalLight(0xffeed1,1.77),-55,150,95);
    add(scene,new T.DirectionalLight(0xcbeef9,.70),75,88,-90);
    const pale=alloy('#d9e8e5'),steel=alloy('#a9c7c7',.36),dark=satin('#3a6066',{shininess:18}),
      rubber=satin('#5b726f',{shininess:10}),black=satin('#354f58',{shininess:14}),
      paneglass={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true},
      // Two physical pane surfaces replace each single old visual plane.
      // Keep the broad pane's alpha budget instead of doubling the tint.
      glass=alloy('#b9ddd8',.21,{...paneglass,opacity:1-Math.sqrt(1-.136),shininess:67}),
      polished=alloy('#acd8d8',.25,{...paneglass,opacity:.45,shininess:76}),
      bottom=alloy('#b6dddd',.22,{...paneglass,opacity:.20,shininess:64}),
      seawater=satin('#46a2c1',{...paneglass,opacity:.32,shininess:38,specular:'#9be7f3'}),
      surface=satin('#66bfd2',{...paneglass,opacity:.53,shininess:111,specular:'#c0f4fa'}),
      meniscus=basic('#21859c',{...paneglass,opacity:.74}),jetInk=basic('#2b9ab8',{...paneglass,opacity:.77}),
      jetEdge=basic('#d7f7f5',{...paneglass,opacity:.72}),
      targetInk=basic('#b87538',{...paneglass,opacity:.81}),sensorGood=basic('#356e6e'),
      failure=basic('#ad4237'),active=basic('#278a71'),quiet=basic('#9da97c'),
      drainWall=alloy('#bad7d4',.25,{...paneglass,opacity:.20,shininess:74}),
      drainWater=basic('#188d9a',{...paneglass,opacity:.88});
    const d0=own(new T.PlaneGeometry()),box=own(new T.BoxGeometry()),rod=own(new T.CylinderGeometry(1,1,1,28)),
      sphere=own(new T.SphereGeometry(1,14,10)),edgePieces=new Map(),tmp=new T.Vector3(),mid=new T.Vector3();
    function cube(p,w,h,d,m,x,y,z,r=0){
      let shape=box;
      if(r){
        const key=[w,h,d,r].join(':');shape=edgePieces.get(key);
        if(!shape){
          const s=[w,h,d];shape=own(new T.BoxGeometry(w,h,d,5,5,5));
          const {position:v,normal}=shape.attributes;
          for(let i=0;i<v.count;i++){
            tmp.fromBufferAttribute(v,i);
            for(let n=0;n<3;n++){
              const j=Math.round((tmp.getComponent(n)/s[n]+.5)*5);
              mid.setComponent(n,(j<3?-1:1)*(s[n]*.5-r));tmp.setComponent(n,j<3?j-2:j-3);
            }
            tmp.normalize();normal.setXYZ(i,tmp.x,tmp.y,tmp.z);tmp.multiplyScalar(r).add(mid);v.setXYZ(i,tmp.x,tmp.y,tmp.z);
          }
          edgePieces.set(key,shape);
        }
      }
      const a=mesh(p,shape,m,x,y,z);if(!r)a.scale.set(w,h,d);return a;
    }
    function plane(p,w,h,m,x,y,z){
      const a=mesh(p,d0,m,x,y,z);a.scale.set(w,h,1);return a;
    }
    function round(p,r,h,m,x,y,z){
      const a=mesh(p,rod,m,x,y,z);a.scale.set(r,h,r);return a;
    }
    function orb(p,r,m,x,y,z){
      const a=mesh(p,sphere,m,x,y,z);a.scale.setScalar(r);return a;
    }
    // A real descending pipe and a flared open outlet. Retain the
    // inherited outlet elevation and the conceptual upstream feed line.
    const sleeve=profile=>own(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),48));
    const downpipe=sleeve([[.58/.71,-.5],[1,-.5],[1,.5],[.58/.71,.5],[.58/.71,-.5]]);
    const nozzleWall=sleeve([[.82,-1.04],[1.10,-1.04],[1.30,-.83],[1.30,.77],[1.11,1.04],
      [.60,1.04],[.60,.57],[.81,.22],[.82,-1.04]]);
    const drainSeat=sleeve([[DRAIN_BORE,-.56],[.69,-.56],[.84,-.44],[.84,-.12],[.985,-.12],
      [.985,-.018],[.76,-.018],[DRAIN_BORE,-.41],[DRAIN_BORE,-.56]]);
    const drainSaddle=sleeve([[.60,-.17],[.83,-.17],[.83,.17],[.60,.17],[.60,-.17]]);
    const drainMouth=own(new T.RingGeometry(DRAIN_BORE,DRAIN_OUTER,40));
    const A=new T.Vector3(),B=new T.Vector3(),V=new T.Vector3(),up=new T.Vector3(0,1,0);
    function segment(node,a,b,r){
      A.set(...a);B.set(...b);V.subVectors(B,A);
      const n=V.length();node.position.copy(A).addScaledVector(V,.5);
      node.scale.set(r,n,r);if(n>1e-9)node.quaternion.setFromUnitVectors(up,V.multiplyScalar(1/n));
    }
    const shadeMap=tex(128,128,(c,w,h)=>{
      const p=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      p.addColorStop(0,'rgba(58,103,90,.36)');p.addColorStop(.57,'rgba(58,103,90,.15)');p.addColorStop(1,'rgba(58,103,90,0)');
      c.fillStyle=p;c.fillRect(0,0,w,h);
    });
    const shadeInk=basic('#fff',{map:shadeMap,transparent:true,depthWrite:false});
    const rulerFaceWidth=7.28,tickEdge=.83,indexX=(tickEdge-.5)*rulerFaceWidth,
      needleInk=basic('#21859c'),indexProfile=new T.Shape();
    indexProfile.moveTo(0,0);indexProfile.lineTo(.86,-.56);
    indexProfile.lineTo(.86,.56);indexProfile.closePath();
    const indexWedge=own(new T.ExtrudeGeometry(indexProfile,{depth:.024,bevelEnabled:false})
      .translate(0,0,-.012));
    const tickLabel=(reverse)=>basic('#fff',{map:tex(336,1792,(c,w,h)=>{
      c.fillStyle='#f3f4e9';c.fillRect(0,0,w,h);
      c.strokeStyle='#adc7bf';c.lineWidth=6;c.strokeRect(3,3,w-6,h-6);
      // Each minor and major mark ends at the same cursor-side datum.
      // Flip print layout by which side of the rig the ruler is on.
      const s=reverse?1:-1,d=w*(reverse?1-tickEdge:tickEdge),yy=y=>(84.0-y)/88*h;
      // The physical target cursor moves by integer centimetres. Give
      // those steps a real engraved datum without changing the existing
      // 5/10/20 cm hierarchy or the calibrated UV-to-height mapping.
      for(let y=0;y<=80;y++){
        const major=y%20===0,semi=y%10===0,fifth=y%5===0,p=yy(y);
        c.beginPath();c.moveTo(d,p);c.lineTo(d+s*w*(major?.32:semi?.242:fifth?.145:.095),p);
        c.lineWidth=major?7:semi?5:fifth?3.6:3;c.strokeStyle=major?'#3c6669':fifth?'#688381':'#879f94';c.stroke();
        if(major)text(c,String(y),w*(reverse?.750:.250),p,62,'#305558',w*.40,mono);
      }
      text(c,'cm',w*.51,30,57,'#507477',w*.80,mono);
    })});
    const marks=[tickLabel(false),tickLabel(true)],rig=g(scene,'water-feedback-instrument'),cards=g(scene,'water-feedback-captions');
    // Only trim the blank skirt. Cropping its UV, rather than rescaling the
    // printing, keeps both original numerical faces at their exact heights.
    const ruleLower=-2.88,oldRuleLower=-4,ruleUpper=84,ruleHeight=ruleUpper-ruleLower,
      ruleMiddle=(ruleUpper+ruleLower)*.5,rulePlane=own(new T.PlaneGeometry());
    {
      const uv=rulePlane.attributes.uv,trim=(ruleLower-oldRuleLower)/(ruleUpper-oldRuleLower);
      for(let i=0;i<uv.count;i++)uv.setY(i,trim+uv.getY(i)*(1-trim));
    }
    const PARTS=10,GUIDE_HEIGHT=.25,GUIDE_CLEARANCE=.076,DASH_DUTY=.53;
    // Side glass is half as wide as front glass. Use five dashes inside
    // its clear span (past neither corner post, even at minimum area).
    // The outside face leaves a gap at the physical ruler. Its depth
    // test still respects every solid; the guide is one Y datum.
    const sideTargetInk=basic('#b87538',{...paneglass,side:T.FrontSide,opacity:.81});
    const RULE_DEPTH=.16;
    function sideTarget(outside){
      const limit=.41,gap=.07,y=GUIDE_HEIGHT*.5,positions=[],triangles=[];
      const spans=outside?[[-limit,RULE_DEPTH-gap,3],[RULE_DEPTH+gap,limit,2]]:[[-limit,limit,PARTS/2]];
      for(const [a,b,n] of spans)for(let i=0;i<n;i++){
        const step=(b-a)/n,x=(-outside||1)*(a+(i+.5)*step),r=DASH_DUTY*step*.5,k=positions.length/3;
        positions.push(x-r,-y,0,x+r,-y,0,x+r,y,0,x-r,y,0);
        triangles.push(k,k+1,k+2,k,k+2,k+3);
      }
      return own(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(positions,3)).setIndex(triangles));
    }
    const sideTargets=Object.fromEntries([-1,0,1].map(side=>[side,sideTarget(side)]));
    // Remove the +Y triangles so the level is defined by one observable
    // plane with an exact height, not epsilon-separated transparent faces.
    const waterShell=own(new T.BoxGeometry());
    {
      const i=Array.from(waterShell.index.array);
      waterShell.setIndex(i.slice(0,12).concat(i.slice(18)));
      waterShell.clearGroups();
    }
    function wallSection(w,d,edge){
      // Corner vertices match their neighbours exactly. The wet cross-section
      // keeps its original width/depth at every height. A thick front pane
      // is bevelled at the spillway to preserve the original outer datum and
      // leave the lip just inside the top stream, not blocking the water.
      const corners=(x,rear,front)=>[[-x,rear],[x,rear],[x,front],[-x,front]],b=(edge+1)%4,
        I=corners(w*.5,-d*.5-SILL_EDGE,d*.5-SILL_EDGE),
        O=y=>corners(w*.5+GLASS_WALL,-d*.5-SILL_EDGE-GLASS_WALL,d*.5-SILL_EDGE+frontWallAt(y));
      const point=([x,z],y)=>[x,y-L*.5,z],pts=[],indices=[];
      function quad(a,b,c,d){
        const n=pts.length/3;
        pts.push(...a,...b,...c,...d);indices.push(n,n+1,n+2,n,n+2,n+3);
      }
      function span(lo,hi){
        const a=O(lo),b1=O(hi);
        quad(point(a[b],lo),point(a[edge],lo),point(b1[edge],hi),point(b1[b],hi)); // dry outside
        quad(point(I[edge],lo),point(I[b],lo),point(I[b],hi),point(I[edge],hi)); // wet inside
      }
      span(0,SILL_TAPER);span(SILL_TAPER,SILL_SHOULDER);span(SILL_SHOULDER,L);
      const bottom=O(0),top=O(L);
      quad(point(top[b],L),point(top[edge],L),point(I[edge],L),point(I[b],L));
      quad(point(bottom[edge],0),point(bottom[b],0),point(I[b],0),point(I[edge],0));
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(indices);
      geo.computeVertexNormals();geo.computeBoundingSphere();
      return geo;
    }
    function makeTank(id,color){
      const tank=g(rig,'tank-'+id,color.x),fixture=g(tank,'frame-'+id),tankGlass=g(tank,'glass-'+id),
        water=g(tank,'water-body-'+id),scale=g(tank,'ruler-'+id),controls=g(tank,'actuation-'+id),
        sensing=g(tank,'sensor-device-'+id);
      const role=alloy(color.hue,.18),paleRole=alloy(color.soft,.21);
      const shadow=plane(fixture,31,22,shadeInk,0,-3.62,0);shadow.rotation.x=-HALF;shadow.renderOrder=-20;shadow.name='soft-background-shadow';
      const walls=[['front',2],['back',0],['left',3],['right',1]].map(([side,edge])=>{
        const node=mesh(tankGlass,own(new T.BufferGeometry()),glass,0,L*.5,0);
        node.renderOrder=5;node.name='tank-glass-wall-'+side+'-'+id;
        return {node,edge};
      });
      const floor=mesh(tankGlass,own(new T.BufferGeometry()),bottom,0,-GLASS_FLOOR,0);floor.rotation.x=-HALF;
      floor.renderOrder=4;floor.name='tank-glass-floor-'+id;
      const modelDims=Object.freeze({maxHeightCm:L,wallThicknessCm:GLASS_WALL,spillEdgeThicknessCm:SILL_EDGE});
      water.position.z=-SILL_EDGE;
      const waterSides=mesh(water,waterShell,seawater,0,0,0);waterSides.renderOrder=2;waterSides.name='water-volume-'+id;
      // A real horizontal surface kept independent from the tank outline.
      const waterTop=plane(water,1,1,surface,0,0,0);waterTop.rotation.x=-HALF;waterTop.renderOrder=3;waterTop.name='water-plane-'+id;
      const levelEdges=Array.from({length:2},(_,i)=>{
        const j=plane(water,1,.36,meniscus,0,0,0);j.renderOrder=6;j.name='visible-waterline-'+id;
        j.rotation.y=i?PI:0;return j;
      });
      const posts=[],rails=[],upper=[],spillRails=[];
      for(const s of [-1,1])for(const r of [-1,1]){
        const leg=g(fixture,'corner-skid-'+id,0,0,0);
        cube(leg,3.46,1.30,3.08,steel,s*.42,-1.96,r*.45,.31);
        cube(leg,3.36,.53,2.99,rubber,s*.42,-2.81,r*.45,.21);
        cube(leg,1.35,3.18,1.34,paleRole,s*.37,-.23,r*.38,.27);
        round(leg,.31,.24,role,s*1.48,-1.09,r*.47);
        const stave=cube(fixture,.68,L+.55,.68,polished,0,39.8,0);stave.renderOrder=6;
        posts.push({s,r,leg,stave});
      }
      for(const z of [-1,1])for(const y of [-.61,80.12]){
        if(z===1&&y>0){
          // The original upper front brace leaves a real exterior spill opening.
          // The glass sill below it still ends at the exact 80 cm datum.
          for(const s of [-1,1]){
            const rail=cube(fixture,1,.945,.50,polished,0,y,0);
            rail.name='spillway-rim-'+(s<0?'left':'right')+'-'+id;rail.renderOrder=6;
            spillRails.push({s,rail});
          }
          continue;
        }
        const q=cube(fixture,1,y>0?.945:1.21,.50,y>0?polished:pale,0,y,0);
        if(y>0)q.renderOrder=6;
        rails.push({z,q});
      }
      for(const x of [-1,1])for(const y of [-.61,80.12]){
        const q=cube(fixture,.49,y>0?.945:1.21,1,y>0?polished:pale,0,y,0);
        if(y>0)q.renderOrder=6;
        upper.push({x,q});
      }
      const inner=-color.outer;
      const staticRule=cube(scale,7.45,ruleHeight,.38,pale,0,ruleMiddle,0);
      staticRule.name='tank-common-ruler-'+id;staticRule.userData={lowerCm:0,upperCm:80,ticksCm:[0,20,40,60,80],unit:'cm'};
      for(const r of [-1,1]){
        const t=mesh(scale,rulePlane,marks[r===inner?0:1],0,ruleMiddle,r*.203);
        t.name='ruler-print-'+(r>0?'front':'rear')+'-'+id;
        t.scale.set(rulerFaceWidth,ruleHeight,1);t.rotation.y=r>0?0:PI;
        for(let j=0;j<color.notches;j++)cube(scale,.53,.75,.06,role,-1.5+j*1.08,83.1,r*.225);
      }
      const rulerMounts=[14,64].map(y=>{
        const mount=g(scale,'ruler-edge-mount-'+id,0,y,0),elbowX=inner*4.54,columnX=inner*(4.83-RULER_STANDOFF);
        cube(mount,.65,.94,.29,pale,inner*3.99,0,0).name='ruler-edge-seat-'+id;
        const saddle=cube(mount,.50,.92,.48,pale,columnX,0,0);
        saddle.name='ruler-column-saddle-'+id;
        const seatArm=round(mount,1,1,steel,0,0,0),columnArm=round(mount,1,1,steel,0,0,0);
        seatArm.name='ruler-seat-arm-'+id;columnArm.name='ruler-column-arm-'+id;
        // The part that crosses the cursor's x interval stays inside the
        // ruler's thickness; only after it clears the cursor may it turn.
        segment(seatArm,[inner*3.99,0,0],[elbowX,0,0],.125);
        orb(mount,.18,pale,elbowX,0,0).name='ruler-elbow-'+id;
        return {saddle,columnArm,elbowX,columnX};
      });
      const sideCursor=g(scale,'water-ruler-cursor-'+id);
      for(const s of [-1,1]){
        const side=s>0?'front':'rear';
        cube(sideCursor,.48,.33,.10,steel,inner*3.42,0,s*.237).name='ruler-slide-'+side+'-'+id;
        const index=mesh(sideCursor,indexWedge,needleInk,inner*indexX,0,s*.239);
        index.rotation.y=inner<0?PI:0;
        index.name='ruler-index-'+side+'-'+id;
      }
      // A real spring clip on the OUTSIDE ruler edge, away from the
      // measured-level cursor and its inner rail supports. Its two jaws
      // seat on the actual front/rear ruler stock. The orange index points
      // at the same Y datum without covering the blue water-level pointer.
      const targetCursor=g(scale,'target-ruler-cursor-'+id),targetMetal=alloy('#b87538',.16);
      const outward=color.outer;
      cube(targetCursor,.36,1.52,.55,steel,outward*3.93,0,0,.06).name='target-clip-bridge-'+id;
      for(const s of [-1,1]){
        const side=s>0?'front':'rear';
        cube(targetCursor,.70,1.58,.10,targetMetal,outward*3.76,0,s*.233,.035).name='target-clip-jaw-'+side+'-'+id;
        const pointer=mesh(targetCursor,indexWedge,basic('#b87538'),outward*3.10,0,s*.279);
        pointer.rotation.y=outward<0?PI:0;
        pointer.name='target-ruler-index-'+side+'-'+id;
      }
      // The feedback switch has two settings, not two water surfaces: stop at
      // target; restart at target minus band. A captive two-sided min flag
      // hangs on the outside of the existing orange setpoint clip. The lower
      // flag is a witness, not a new drag handle, sensor or flow actuator.
      let restartRegister=null,guideRod=null,lowFlag=null;
      if(id==='feedback'){
        restartRegister=g(scale,'closed-loop-restart-register');
        const plum=alloy('#734264',.20),edge=basic('#762848'),x=4.002;
        // The sampling display can reach x=4.25 relative to this ruler at
        // small tank areas. Keep every part within x=4.14, regardless of
        // the setpoint, instead of growing a flag through the real meter.
        cube(restartRegister,.24,.20,.38,steel,3.99,-.82,0,.03).name='restart-guide-top-crimp';
        guideRod=cube(restartRegister,.17,1,.24,plum,x,0,0);
        guideRod.name='restart-guide-tongue';
        lowFlag=g(restartRegister,'restart-index-carriage');
        cube(lowFlag,.28,.30,.69,steel,3.995,0,0,.035).name='restart-index-crosshead';
        const profile=new T.Shape();
        // The pointed reading edge stays on the true lower datum. The
        // enamel tail extends DOWN along the outer unprinted ruler margin;
        // it cannot cover its neighbour one centimetre above.
        profile.moveTo(3.00,0);profile.lineTo(3.49,.169);profile.lineTo(3.92,.169);
        profile.lineTo(4.11,-.019);profile.lineTo(4.11,-2.61);profile.lineTo(3.90,-2.85);
        profile.lineTo(3.13,-2.85);profile.lineTo(2.93,-2.61);profile.lineTo(2.93,-.83);
        profile.lineTo(3.28,-.33);profile.closePath();
        const sight=own(new T.ExtrudeGeometry(profile,{depth:.058,bevelEnabled:false}).translate(0,0,-.029));
        for(const face of [-1,1]){
          const blade=mesh(lowFlag,sight,edge,0,0,face*.269);
          blade.name='restart-index-'+(face>0?'front':'rear');
        }
      }
      const tgt=g(tank,'target-guide-'+id,0,0,-SILL_EDGE),dash=[];
      for(let i=0;i<PARTS;i++)for(const side of [-1,1]){
        const m=plane(tgt,1,GUIDE_HEIGHT,targetInk,0,0,0);m.rotation.y=side===1?0:PI;m.renderOrder=10;
        dash.push({i,side,m});
      }
      const sideMarks=[-1,1].map(side=>{
        const m=mesh(tgt,sideTargets[side===color.outer?side:0],sideTargetInk,0,0,0);
        m.rotation.y=side*HALF;m.renderOrder=10;
        return {side,m};
      });

      // A conceptual feed path, not assembly or plumbing guidance.
      const supply=g(controls,'virtual-feed-'+id),pump=g(controls,'pump-case-'+id),inflow=g(controls,'inflow-stream-'+id),
        overflow=g(controls,'overflow-stream-'+id);
      const pumpParts=new Set(),pumpPart=o=>(pumpParts.add(o),o);
      pumpPart(cube(pump,7.60,8.60,6.00,black,0,4.78,0,.80));
      pumpPart(cube(pump,7.26,7.94,5.89,paleRole,0,5.28,.22,.60));
      for(const side of [-1,1]){
        const door=pumpPart(round(pump,2.15,.48,role,0,5.46,side*3.22));door.rotation.x=HALF;
        const cap=pumpPart(round(pump,.86,.15,pale,0,5.46,side*3.52));cap.rotation.x=HALF;
        for(let i=0;i<color.notches;i++)pumpPart(cube(pump,.43,1.03,.12,role,-2.60+i*.63,7.62,side*3.22));
      }
      // Both housings sit on the same support plane as their tank skids.
      cube(pump,7.42,.68,5.48,paleRole,0,.18,0,.15).name='pump-saddle-'+id;
      for(const s of [-1,1]){
        cube(pump,1.62,2.46,3.84,steel,s*2.36,-1.34,0,.27).name='pump-support-'+id;
        cube(pump,1.69,.56,4.10,rubber,s*2.36,-2.795,0,.19).name='pump-sole-'+id;
      }
      // Link the original feed tube to the case without moving either its outlet or the jet.
      round(pump,1.05,.92,steel,0,9.61,0).name='pump-feed-coupler-'+id;
      const lamp=pumpPart(orb(pump,.51,quiet,2.00,8.29,2.81));
      const tubing=Array.from({length:3},()=>round(supply,1,1,steel,0,0,0));
      tubing.push(mesh(supply,downpipe,steel,0,0,0));tubing[0].name='pump-to-feed-rise-'+id;
      tubing[3].name='outlet-downpipe-'+id;
      const joints=Array.from({length:3},()=>orb(supply,.84,pale,0,0,0));
      const nozzle=mesh(supply,nozzleWall,role,0,83.72,0);
      nozzle.name='stream-nozzle-'+id;
      // Free jet below the existing mouth, not a second model for pumping or tank levels.
      // Coordinates are cm; the solver supplies measured-in-model Q (mL/s = cm³/s).
      // The original effective nozzle radius is illustrative. After release, A*v=Q
      // and v²=v0²+2*g*s give a narrowing, continuous ideal jet over the real fall.
      const writeJet=(()=>{
        const sectors=28,layers=32,count=(layers+1)*sectors,top=count,base=count+1,
          points=new T.Float32BufferAttribute(new Float32Array((count+2)*3),3).setUsage(T.DynamicDrawUsage),
          sides=[],gleam=[],xs=[],zs=[],outer=own(new T.BufferGeometry()),shine=own(new T.BufferGeometry());
        for(let j=0;j<sectors;j++){
          const next=(j+1)%sectors,angle=2*PI*j/sectors;xs[j]=Math.cos(angle);zs[j]=Math.sin(angle);
          for(let i=0;i<layers;i++){
            const a=i*sectors+j,b=i*sectors+next,c=a+sectors,d=b+sectors;
            sides.push(a,b,c,b,d,c);
            if(j===3||j===4)gleam.push(a,b,c,b,d,c);
          }
          sides.push(top,next,j,base,layers*sectors+j,layers*sectors+next);
        }
        points.setXYZ(top,0,.5,0);points.setXYZ(base,0,-.5,0);
        outer.setAttribute('position',points).setIndex(sides);shine.setAttribute('position',points).setIndex(gleam);
        const body=mesh(inflow,outer,jetInk,-.18,0,.26),light=mesh(inflow,shine,jetEdge,-.18,0,.26);
        body.name='free-jet-body-'+id;light.name='free-jet-surface-glint-'+id;
        body.renderOrder=9;light.renderOrder=10;
        let lastRate=-1,lastHeight=-1;
        return (q,waterY)=>{
          if(q===lastRate&&waterY===lastHeight)return;
          lastRate=q;lastHeight=waterY;
          const mouth=82.68,h=mouth-waterY,r0=.48+.25*Math.sqrt(q/300),v0=q/(PI*r0*r0),
            logRatio=Math.log(2*980.665*h)-2*Math.log(v0),
            span=logRatio>40?logRatio:Math.log1p(Math.exp(logRatio));
          // Log-spaced energy deposits more sections at the outlet on a slow trickle.
          // Negative exponent form remains finite for tiny, legally nonzero inputs.
          for(let i=0;i<=layers;i++){
            const u=i/layers,r=r0*Math.exp(-.25*u*span),
              f=i===0?0:i===layers?1:Math.exp(-span*(1-u))*Math.expm1(-span*u)/Math.expm1(-span);
            for(let j=0;j<sectors;j++)points.setXYZ(i*sectors+j,r*xs[j],.5-f,r*zs[j]);
          }
          points.needsUpdate=true;
          for(const node of [body,light]){
            node.scale.y=h;node.position.y=mouth-h*.5;
            const geo=node.geometry;
            if(!geo.boundingBox){geo.boundingBox=new T.Box3();geo.boundingSphere=new T.Sphere();}
            geo.boundingBox.min.set(-r0,-.5,-r0);geo.boundingBox.max.set(r0,.5,r0);
            geo.boundingSphere.radius=Math.hypot(r0,.5);
          }
        };
      })();
      const spilling=round(overflow,.60,1,jetInk,0,0,0);spilling.renderOrder=9;
      const discharge=round(overflow,.61,1,jetInk,0,0,0);discharge.renderOrder=9;
      const crest=cube(overflow,SPILL_SPAN,.20,SPILL_LIP-SPILL_INSIDE+SILL_EDGE,jetInk,0,L+.10,0);
      crest.name='overflow-crest-'+id;crest.renderOrder=9;
      // A separate metered model outlet. It is not gravity-dependent, nor
      // interchangeable with the top overflow. Its intake is a real opening.
      const drain=g(controls,'metered-outlet-'+id),outflow=g(drain,'loss-stream-'+id);
      const collar=mesh(drain,drainSeat,steel,0,0,DRAIN_Z);collar.name='loss-floor-collar-'+id;
      const saddle=mesh(drain,drainSaddle,steel,0,DRAIN_Y,0);saddle.rotation.x=HALF;saddle.name='loss-pipe-brace-'+id;
      const mouth=mesh(drain,drainMouth,polished,0,DRAIN_Y,0);mouth.name='loss-pipe-mouth-'+id;mouth.renderOrder=6;
      const trim=g(drain,'loss-gate-track-'+id),gate=g(trim,'loss-gate-'+id);
      const blade=round(gate,.50,.088,dark,0,0,0);blade.rotation.x=HALF;blade.name='loss-shutter-disc-'+id;
      for(const sign of [-1,1]){
        cube(trim,2.30,.105,.106,steel,.55,sign*.556,0,.022).name='loss-shutter-rail-'+id;
        cube(gate,.25,.17,.103,steel,0,sign*.483,0,.018);
      }
      cube(trim,.20,1.29,.21,steel,1.664,0,0,.043);
      const route=(owner,m,order,name)=>{const o=mesh(owner,own(new T.BufferGeometry()),m,0,0,0);o.renderOrder=order;o.name=name+'-'+id;return o;};
      const outer=route(drain,drainWall,6,'loss-pipe-outer'),innerPipe=route(drain,drainWall,6,'loss-pipe-inner'),
        through=route(outflow,drainWater,9,'loss-pipe-flow'),wetExit=route(outflow,drainWater,9,'loss-exit-flow'),
        dryThrough=route(outflow,drainWater,9,'loss-dry-throughput');
      const probe=g(sensing,'signal-probe-'+id);
      // The feedback head hangs from the rail saddle's arm. Its housing
      // ends ABOVE the unpierced rear glass and rim; the forward pickup
      // and the top cable gland stay at their original measured locations.
      const headTop=2.60,headBottom=id==='feedback'?-.84:-2.60;
      round(probe,1.00,headTop-headBottom,steel,0,(headTop+headBottom)*.5,0);
      if(id==='feedback'){
        // Keep the fixed rear gland and insulated signal cable. A short
        // solid boom carries the generic non-contact pickup over its own
        // tank. The recessed downward face remains dry even at 80 cm.
        const arm=round(probe,.44,2.58,steel,0,1.10,1.01);
        arm.rotation.x=HALF;arm.name='level-probe-reach-feedback';
        round(probe,.91,.98,role,0,.76,2.28).name='level-probe-cap-feedback';
        const rim=own(new T.LatheGeometry([
          [.66,-.50],[.80,-.50],[.87,-.39],[.90,.34],
          [.67,.34],[.66,-.50]
        ].map(([r,y])=>new T.Vector2(r,y)),32));
        mesh(probe,rim,steel,0,0,2.28).name='level-probe-recess-feedback';
        const pickup=mesh(probe,own(new T.CircleGeometry(.669,36)),sensorGood,0,-.37,2.28);
        pickup.rotation.x=HALF;pickup.name='level-probe-pickup-feedback';
      }else orb(probe,.80,role,0,-2.65,0);
      // The closed-loop signal is represented by a separate insulated path,
      // not a branch of the silver feed or a real wiring diagram.
      const jacket=id==='feedback'?satin('#602b85',{shininess:16,specular:'#c08ad0'}):null;
      const signal=id==='feedback'?mesh(sensing,rod,jacket,0,0,0):round(sensing,.49,1,sensorGood,0,0,0);
      signal.name='sensor-connection-'+id;
      const station=id==='feedback'?g(sensing,'sensor-station-feedback'):null;
      const probeSeatWidth=2.29,terminalSeatWidth=2.47;
      let signalTube,seatProbe,seatTerminal,brace,terminal,probeArm,probeBoot;
      if(station){
        const boot=satin('#3d2751',{shininess:10}),caseInk=alloy('#594665',.17);
        seatProbe=cube(station,probeSeatWidth,.64,1.17,pale,0,0,0,.10);
        seatProbe.name='sensor-probe-rail-saddle-feedback';
        probeArm=round(station,.38,1,steel,0,0,0);probeArm.name='sensor-probe-rail-arm-feedback';
        seatTerminal=cube(station,terminalSeatWidth,.70,1.32,pale,0,0,0,.13);
        seatTerminal.name='sensor-terminal-rail-saddle-feedback';
        brace=round(station,.40,1,steel,0,0,0);brace.name='sensor-terminal-rail-arm-feedback';
        terminal=g(station,'sensor-terminal-feedback');
        cube(terminal,2.75,2.12,1.94,caseInk,0,0,0,.21).name='sensor-terminal-housing-feedback';
        cube(terminal,2.98,.37,2.12,steel,0,-.88,0,.12).name='sensor-terminal-flange-feedback';
        round(terminal,.76,.64,boot,0,1.14,0).name='sensor-terminal-gland-feedback';
        probeBoot=round(station,.85,.74,boot,0,0,0);probeBoot.name='sensor-probe-gland-feedback';
      }
      // A real model-only readout of the sampled controller datum, not
      // the instantaneous liquid height. It sits on a narrow insulated
      // mast bolted to the existing closed-loop pump's non-fluid case.
      const readerRoot=station?g(pump,'sample-reader-case-feedback',2.0,44,3.45):null;
      let readerFace=null,readerHousing=null,readerMap=null,readerWire=null,readerStamp='';
      if(readerRoot){
        const support=g(pump,'sample-reader-support-feedback');
        cube(support,.94,.19,1.08,steel,2.81,9.34,1.45,.10).name='sample-reader-foot-feedback';
        round(support,.29,34.05,steel,2.81,26.46,1.45).name='sample-reader-mast-feedback';
        for(const dx of [-.28,.28])round(support,.08,.07,polished,2.81+dx,9.47,1.45).name='sample-reader-anchor-screw-feedback';
        const beam=round(support,.30,1,steel,0,0,0);
        segment(beam,[2.81,43.42,1.45],[2.81,43.42,2.66],.30);
        beam.name='sample-reader-support-arm-feedback';
        cube(readerRoot,1.30,1.38,.22,steel,.81,-.58,-.88,.12).name='sample-reader-back-mount-feedback';
        readerHousing=cube(readerRoot,11.0,5.60,1.70,role,0,0,0,.30);
        readerHousing.name='sample-reader-housing-feedback';
        cube(readerRoot,10.44,5.03,.15,black,0,0,.86,.16).name='sample-reader-bezel-feedback';
        readerMap=tex(800,374);
        readerFace=plane(readerRoot,9.92,4.64,basic('#ffffff',{map:readerMap}),0,0,.95);
        readerFace.name='sample-reader-face-feedback';
        const rearGland=round(readerRoot,.26,.47,satin('#3d2751',{shininess:10}),0,0,-1.05);
        rearGland.rotation.x=HALF;rearGland.name='sample-reader-input-gland-feedback';
        const terminalOutput=round(terminal,.36,.53,satin('#3d2751',{shininess:10}),1.43,-.26,.20);
        terminalOutput.rotation.z=-HALF;terminalOutput.name='sample-reader-terminal-output-feedback';
        readerWire=mesh(sensing,own(new T.BufferGeometry()),satin('#602b85',{shininess:12}),0,0,0);
        readerWire.name='sample-reader-signal-feedback';
      }
      // The rear identity bars retain their original outer stock. Narrow
      // inset mounting tongues join them to the unshifted pump case (not
      // the access doors or the front face), keeping the two bars distinct.
      for(let i=0;i<color.notches;i++)
        pumpPart(cube(pump,.12,.50,.185,role,-2.60+i*.63,7.62,-3.0775)).name='pump-rear-identity-seat-'+id+'-'+i;
      // Only the existing virtual instrument's formatted height changes.
      // Exact model volume and switching remain in Core. A displayed two-
      // decimal value which could hide a dry/threshold transition gets up to
      // six significant digits, the same scale used by the main readout.
      function sampledHeightText(value,p){
        const fixed=value.toFixed(2),rounded=Number(fixed);
        if(value===rounded)return fixed;
        const tol=8*Number.EPSILON*Math.max(1,Math.abs(value));
        const critical=value<.01||[p.target,p.target-p.band].some(n=>Number(n.toFixed(2))===rounded);
        if(!critical)return Math.abs(value-rounded)<=tol?fixed:'≈'+fixed;
        if(value<.0001)return '<0.0001';
        const compact=Number(value.toPrecision(6));
        if(compact===rounded){
          // Distinguish the numeric readout from its rounded display only
          // beyond floating projection noise; never infer the relay state.
          return (Math.abs(value-rounded)<=tol?'≈':value<rounded?'<':'>')+fixed;
        }
        return (Math.abs(value-compact)<=tol?'':'≈')+String(compact);
      }
      function paintReader(sample,p){
        if(!readerFace)return;
        const available=sample?.status==='connected'&&Number.isFinite(sample.height)&&Number.isFinite(sample.sampledAt);
        const height=available?sample.height:null,time=available?sample.sampledAt:null,status=sample?.status??'none';
        readerFace.userData={source:'sampled-controller-model',status,sampledHeightCm:height,sampledAt:time,waterlineIsNotSensorReading:true};
        const heightText=available?sampledHeightText(height,p):'—';
        const key=[status,height,time,heightText].join('|');if(readerStamp===key)return;readerStamp=key;
        const c=readerMap.image.getContext('2d');
        c.fillStyle='#132f2b';c.fillRect(0,0,800,374);
        c.fillStyle='#24483e';c.fillRect(8,8,784,358);
        text(c,status==='disconnected'?'探头断线':'探头采样',400,40,57,status==='disconnected'?'#ffcfa1':'#cee5d3',730);
        c.fillStyle='#78988b';c.fillRect(25,77,750,3);c.fillRect(25,220,750,2);
        text(c,'高度',105,145,54,'#cfe1d1',165);
        text(c,heightText,420,145,111,'#f8f6dc',heightText.length>5?450:510,mono);
        text(c,'cm',701,145,72,'#cfe1d1',130,mono);
        text(c,'时刻',105,289,54,'#cfe1d1',165);
        text(c,available?time.toFixed(2):'—',420,289,111,'#f8f6dc',510,mono);
        text(c,'s',701,289,72,'#cfe1d1',130,mono);
        readerMap.needsUpdate=true;
      }
      const fault=g(sensing,'sensor-gap-'+id),gapMark=g(fault,'sensor-gap-mark-'+id);
      const brokenEnds=station?['probe','terminal'].map(end=>{
        const cable=mesh(fault,own(new T.BufferGeometry()),jacket,0,0,0),
          face=round(fault,.63,.25,failure,0,0,0);
        cable.name='broken-sensor-cable-'+end;
        face.name='broken-sensor-end-'+end;
        return{cable,face};
      }):[];
      for(const sign of [-1,1]){
        const bar=cube(gapMark,2.30,.40,.38,failure,0,0,0,.15);bar.rotation.z=sign*.785;
      }
      // de Casteljau: these are exact pieces of the intact cable run,
      // not two decorative floating stubs or an extra conductive route.
      function splitCable(cable,t){
        const A=cable.v0.clone().lerp(cable.v1,t),B=cable.v1.clone().lerp(cable.v2,t),
          C=cable.v2.clone().lerp(cable.v3,t),a=A.clone().lerp(B,t),b=B.clone().lerp(C,t),m=a.clone().lerp(b,t);
        return [new T.CubicBezierCurve3(cable.v0,A,a,m),new T.CubicBezierCurve3(m,b,C,cable.v3)];
      }
      function showBrokenCable(cable){
        const mark=cable.getPoint(.5);
        // Keep the existing fault glyph above the unrelated front feed tube.
        // Its X/Z datum remains the real cable gap, not a camera-facing overlay.
        gapMark.position.copy(mark);gapMark.position.y+=3.3;
        const pieces=[splitCable(cable,.17)[0],splitCable(cable,.83)[1]];
        for(const [i,{cable:piece,face}] of brokenEnds.entries()){
          const path=pieces[i],end=i===0?1:0;
          geometry(piece,new T.TubeGeometry(path,20,.63,12,false));
          face.position.copy(path.getPoint(end));
          face.quaternion.setFromUnitVectors(up,path.getTangent(end));
        }
      }
      const signMap=tex(552,174),pane=own(new T.SpriteMaterial({map:signMap,transparent:true,depthWrite:false,depthTest:false})),
        card=add(cards,new T.Sprite(pane));card.name='controller-card-'+id;card.renderOrder=115;
      let A0=-1,goal=-1,h0=-1,status0='',currentWidth=1,currentDepth=1,body=null;
      function geometry(node,next){node.geometry.dispose();assets.delete(node.geometry);node.geometry=own(next);}
      function fitDrain(w,d){
        // Both real outlets discharge toward the aisle, not behind either
        // tank when the teacher rotates the rig to the opposite side.
        const x=inner*w*.26,wall=inner*w*.5,exitX=wall+inner*DRAIN_LIP,V=(a,b,c)=>new T.Vector3(a,b,c);
        const along=(s,y)=>V(x+inner*s,y,DRAIN_Z),runToLip=(exitX-x)*inner;
        const plate=new T.Shape(),hw=w*.5+GLASS_WALL,hd=d*.5+GLASS_WALL;
        plate.moveTo(-hw,-hd+SILL_EDGE);plate.lineTo(hw,-hd+SILL_EDGE);
        plate.lineTo(hw,hd+SILL_EDGE);plate.lineTo(-hw,hd+SILL_EDGE);plate.closePath();
        const hole=new T.Path();hole.absarc(x,-DRAIN_Z,.835,0,2*PI,true);plate.holes.push(hole);
        // Retain the original bottom datum and drain aperture while the
        // top reaches the liquid's y=0 and the outward panel margins.
        geometry(floor,new T.ExtrudeGeometry(plate,{depth:GLASS_FLOOR,bevelEnabled:false,curveSegments:29}));
        collar.position.x=x;saddle.position.set(wall,DRAIN_Y,DRAIN_Z);mouth.position.set(exitX,DRAIN_Y,DRAIN_Z);
        saddle.quaternion.setFromUnitVectors(up,V(inner,0,0));mouth.rotation.y=inner*HALF;
        trim.position.set(exitX+inner*.030,DRAIN_Y,DRAIN_Z);trim.rotation.y=inner*HALF;
        const yN=-.82,elbow=1.12,c=.6185595;
        const bend=new T.CurvePath();
        bend.add(new T.LineCurve3(along(0,-.50),along(0,yN)));
        bend.add(new T.CubicBezierCurve3(along(0,yN),along(0,yN-c),along(elbow-c,DRAIN_Y),along(elbow,DRAIN_Y)));
        bend.add(new T.LineCurve3(along(elbow,DRAIN_Y),along(runToLip,DRAIN_Y)));
        const paintPath=(n,curve,r,segments=48)=>geometry(n,new T.TubeGeometry(curve,segments,r,24,false));
        paintPath(outer,bend,DRAIN_OUTER);paintPath(innerPipe,bend,DRAIN_BORE);
        const flow=new T.CurvePath();
        flow.add(new T.LineCurve3(along(0,0),along(0,-.50)));
        bend.curves.forEach(seg=>flow.add(seg)); // Same physical path as the clear bore.
        flow.add(new T.LineCurve3(along(runToLip,DRAIN_Y),along(runToLip+.039,DRAIN_Y)));
        paintPath(through,flow,.43);
        paintPath(wetExit,new T.CubicBezierCurve3(along(runToLip,DRAIN_Y),along(runToLip+.36,DRAIN_Y),
          along(runToLip+.70,DRAIN_Y-.13),along(runToLip+.96,DRAIN_Y-.34)),.38,16);
        // A dry tank may pass incoming water straight through the drain
        // without any standing height. Keep the thin flow witness ON the
        // continuous floor; only turn beneath it inside the real intake.
        const approach=x-inner*.33,dryPath=new T.CurvePath(),join=V(approach,.042,DRAIN_Z);
        dryPath.add(new T.CubicBezierCurve3(V(-.18,.046,.26),V(x*.40,.044,.235),
          V(approach-inner*.24,.042,DRAIN_Z),join));
        dryPath.add(new T.CubicBezierCurve3(join,V(approach+inner*.15,.042,DRAIN_Z),
          V(x-inner*.085,-.016,DRAIN_Z),V(x,-.024,DRAIN_Z)));
        const filmSegments=32,filmSides=24,film=new T.TubeGeometry(dryPath,filmSegments,.105,filmSides,false),
          vertices=film.attributes.position,ringSize=filmSides+1;
        for(let i=0;i<=filmSegments;i++){
          const y=dryPath.getPointAt(i/filmSegments).y,first=i*ringSize,last=first+ringSize;
          let bottom=Infinity,top=-Infinity;
          for(let k=first;k<last;k++){
            const dy=vertices.getY(k);
            bottom=Math.min(bottom,dy);top=Math.max(top,dy);
          }
          for(let k=first;k<last;k++){
            const radial=Math.hypot(vertices.getX(k)-x,vertices.getZ(k)-DRAIN_Z),
              bed=.00002-.065*clamp((.335-radial)/.17,0,1),
              ratio=(vertices.getY(k)-bottom)/(top-bottom);
            vertices.setY(k,bed+Math.max(.022,2*(y-bed))*ratio);
          }
        }
        vertices.needsUpdate=true;film.computeVertexNormals();film.computeBoundingBox();film.computeBoundingSphere();
        geometry(dryThrough,film);
      }
      function shape(area){
        if(area===A0)return;
        A0=area;body=dimensions(area);
        const {width:w,depth:d}=body;currentWidth=w;currentDepth=d;
        for(const {node,edge} of walls)geometry(node,wallSection(w,d,edge));
        fitDrain(w,d);
        for(const {s,r,leg,stave} of posts){
          leg.position.set(s*w*.5,0,r*d*.5);
          stave.position.x=s*(w*.5+RULER_STANDOFF);stave.position.z=r*d*.5-(r<0?SILL_EDGE:0);
        }
        for(const {z,q} of rails){q.scale.x=w+.89;q.position.z=z*d*.5-(z<0?SILL_EDGE:0);}
        for(const {s,rail} of spillRails){
          const outer=s*(w+.89)*.5,edge=spillLane(w)+s*SPILL_GAP*.5;
          rail.scale.x=Math.abs(outer-edge);rail.position.set((outer+edge)*.5,80.12,d*.5);
        }
        for(const {x,q} of upper){q.scale.z=d+.80;q.position.x=x*w*.5;q.position.z=-SILL_EDGE;}
        waterSides.scale.x=w;waterSides.scale.z=d;
        waterTop.scale.x=w;waterTop.scale.y=d;
        for(const [i,e] of levelEdges.entries()){
          e.scale.x=w+.085;
          e.position.z=i?-d*.5-GLASS_WALL-.028:d*.5+frontWallAt(Math.max(0,h0-.36))+.028;
        }
        scale.position.set(color.outer*(w*.5+5.15),0,d*RULE_DEPTH);
        for(const q of dash){
          q.m.scale.x=w/PARTS*DASH_DUTY;q.m.position.x=(-.5+(q.i+.5)/PARTS)*w;
          q.m.position.z=q.side*(d*.5+GLASS_WALL+GUIDE_CLEARANCE);
        }
        for(const q of sideMarks){q.m.scale.x=d;q.m.position.x=q.side*(w*.5+GLASS_WALL+GUIDE_CLEARANCE);}
        const px=color.outer*(w*.5+PUMP_OUTSET),pz=-d*.62,start=[px,9.84,pz],rise=[px,88.5,pz],
          cross=[-.18,88.5,pz],tip=[-.18,88.5,.26];
        pump.position.set(px,0,pz);
        const points=[start,rise,cross,tip,[-.18,84.28,.26]];
        tubing.forEach((m,i)=>segment(m,points[i],points[i+1],.71));
        joints.forEach((j,i)=>j.position.set(...points[i+1]));
        nozzle.position.x=-.18;nozzle.position.z=.26;
        const sp=w*.32*color.outer,z0=-d*.5-.98;
        probe.position.set(sp,81.88,z0);
        if(station){
          const rear=-d*.5,rx=w*.5+2.75,rz=rear-2.99;
          // The two saddles share the rear rail. Shorten only their facing
          // ends for small tanks, keeping both arm axes and outside edges fixed.
          const braceX=w*.5-.30,terminalX=w*.5-.44,clearance=.24;
          const probeEnd=sp+probeSeatWidth*.5,terminalStart=terminalX-terminalSeatWidth*.5;
          const cutProbe=Math.max(0,probeEnd-(sp+braceX-clearance)*.5);
          const cutTerminal=Math.max(0,probeEnd-cutProbe+clearance-terminalStart);
          seatProbe.scale.x=1-cutProbe/probeSeatWidth;
          seatProbe.position.set(sp-cutProbe*.5,80.48,rear-.20);
          segment(probeArm,[sp,80.60,rear-.44],[sp,82.28,z0+.26],.37);
          seatTerminal.scale.x=1-cutTerminal/terminalSeatWidth;
          seatTerminal.position.set(terminalX+cutTerminal*.5,80.47,rear-.21);
          segment(brace,[braceX,80.67,rear-.47],[rx-.19,81.63,rz+.12],.40);
          terminal.position.set(rx,82.46,rz);
          probeBoot.position.set(sp,84.62,z0);
          // Exit both actual glands along their local axes before turning.
          // The formed cable bends behind the inlet, without sharing a water port.
          if(signalTube){signalTube.dispose();assets.delete(signalTube);}
          const signalRun=new T.CubicBezierCurve3(
            new T.Vector3(sp,84.87,z0),new T.Vector3(sp,87.22,z0),
            new T.Vector3(rx,87.77,rz),new T.Vector3(rx,83.78,rz)
          );
          signalTube=own(new T.TubeGeometry(signalRun,32,.63,12,false));
          signal.geometry=signalTube;showBrokenCable(signalRun);
          // The display is on a separate insulated readout branch from
          // the terminal's side gland; it never supplies water or changes
          // the original probe cable/disconnection event.
          const V=(x,y,z)=>new T.Vector3(x,y,z),start=V(rx+1.695,82.20,rz+.20),
            elbow=V(px+3.80,71,pz-2.1),arrival=V(px+2.0,44,pz+1.70),end=V(px+2.0,44,pz+2.17),
            route=new T.CurvePath();
          route.add(new T.CubicBezierCurve3(start,V(rx+4.4,82.2,rz+.20),V(px+3.8,78,pz-2.1),elbow));
          route.add(new T.CubicBezierCurve3(elbow,V(px+3.8,60,pz-2.1),V(px+2.0,44,pz+.55),arrival));
          route.add(new T.LineCurve3(arrival,end));
          geometry(readerWire,new T.TubeGeometry(route,56,.14,10,false));
        }else{
          segment(signal,[sp+color.outer*.6,84.84,z0],[sp+color.outer*7.5,84.84,z0],.36);
          gapMark.position.set(sp+color.outer*4.05,84.84,z0);
        }
        for(const {saddle,columnArm,elbowX,columnX} of rulerMounts){
          const stud=.34*d+.06;
          saddle.position.z=stud;
          segment(columnArm,[elbowX,0,0],[columnX,0,stud],.14);
        }
        tankGlass.userData={...modelDims,areaCm2:area,widthCm:w,depthCm:d,capacityMl:area*L};
      }
      function apply(q,p,showTarget,targetPreview,bandPreview){
        shape(p.area);const waterline=q.height;
        if(h0!==waterline){
          h0=waterline;water.visible=waterline>0;
          waterSides.scale.y=waterline;waterSides.position.y=waterline*.5;
          waterTop.position.y=waterline;
          const inkHeight=Math.min(.36,waterline);
          levelEdges.forEach(o=>{o.scale.y=inkHeight;o.position.y=waterline-inkHeight*.5;});
          levelEdges[0].position.z=currentDepth*.5+frontWallAt(waterline-inkHeight)+.028;
          sideCursor.position.y=waterline;
          water.userData={heightCm:waterline,volumeMl:q.volume,source:'snapshot',fixedArea:p.area};
        }else if(water.userData.fixedArea!==p.area){
          water.userData={heightCm:waterline,volumeMl:q.volume,source:'snapshot',fixedArea:p.area};
        }
        const preview=Number.isFinite(targetPreview),targetValue=preview?targetPreview:p.target;
        if(goal!==targetValue){goal=targetValue;tgt.position.y=goal;targetCursor.position.y=goal;}
        tgt.userData={targetCm:goal,waterSurface:false,...(preview?{preview:true}:{})};
        targetCursor.userData={targetCm:goal,waterSurface:false,...(preview?{preview:true}:{})};
        tgt.visible=targetCursor.visible=showTarget;
        if(restartRegister){
          const band=bandPreview??p.band,span=band-.82;
          restartRegister.position.y=targetValue;restartRegister.visible=showTarget;
          guideRod.scale.y=span;guideRod.position.y=-(band+.82)*.5;
          lowFlag.position.y=-band;
          lowFlag.userData={role:'configured-pump-restart',thresholdCm:targetValue-band,
            setpointCm:targetValue,hysteresisCm:band,waterSurface:false,sensorReading:false,preview:preview||bandPreview!==undefined};
        }
        const a=q.inflowRate,spill=q.overflowRate,go=a>0,pours=spill>0;
        inflow.visible=go;overflow.visible=pours;
        inflow.userData={flowMlS:a,pumpCommand:q.pumpOn,deliberateSymbol:true};
        overflow.userData={flowMlS:spill,deliberateSymbol:true};
        const loss=finite(q.actualLossRate,0);
        outflow.visible=loss>0;dryThrough.visible=outflow.visible&&q.dry&&go;
        outflow.userData={flowMlS:loss,deliberateSymbol:true};
        // Retain the hardware in both states and physically slide the valve.
        // A dry tank can have a demanded open gate without any delivered water.
        gate.position.x=p.loss>0?1.10:0;
        if(go)writeJet(a,waterline);
        if(pours){
          const x=spillLane(currentWidth),z=currentDepth*.5,
            points=[[x,L+.10,z+SPILL_DROP],[x,78.9,z+2.2],[x,68.82,z+2.2]];
          crest.position.set(x,L+.10,z+(SPILL_INSIDE+SPILL_LIP-SILL_EDGE)*.5);
          // The thin witness passes above the sill, then thickens only after
          // it clears the front rail. Geometry never determines overflow.
          segment(discharge,points[0],points[1],.56);segment(spilling,points[1],points[2],.56);
        }
        const mode=q.sensor?.status??'none',missing=mode==='disconnected';
        sensing.visible=mode!=='none';signal.visible=mode==='connected';fault.visible=missing;
        sensing.userData={status:mode,
          sampledHeightCm:q.sensor?.height??null,sampledAt:q.sensor?.sampledAt??null,waterlineIsNotSensorReading:true};
        lamp.material=missing?failure:q.pumpOn?active:quiet;
        const str=missing?'传感断开':q.pumpOn?(go?'泵开 · 进水':'泵开 · 无流'):'泵停';
        tank.userData={id,heightCm:q.height,areaCm2:p.area,volumeMl:q.volume,pumpOn:q.pumpOn,
          inflowRate:a,overflowRate:spill,sensor:mode,equalScale:true};
        paintReader(q.sensor,p);
        if(status0===str)return;status0=str;
        const tile=signMap.image,c=tile.getContext('2d'),w=tile.width,h=tile.height;
        c.fillStyle='#f8faef';c.fillRect(0,0,w,h);
        c.strokeStyle=color.hue;c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);
        c.fillStyle=color.hue;
        for(let j=0;j<color.notches;j++)c.fillRect(25+j*13,29,6,h-58);
        c.fillStyle='#aabfb3';c.fillRect(204,39,2,h-78);
        text(c,color.label,124,h*.535,66,color.hue,142);
        text(c,str,367,h*.535,go||missing?55:59,missing?'#9a4037':'#31585a',298);
        signMap.needsUpdate=true;card.userData={id,command:q.pumpOn,status:str,sensor:mode};
      }
      return {apply,shadow,card,tank,targetCursor,readerRoot,readerFace,readerHousing,restartRegister,lowFlag,pumpParts};
    }
    const machines=Object.fromEntries(Object.entries(roles).map(([id,role])=>[id,makeTank(id,role)]));
    let gauge=null;
    function mountGauge(){
      const {restartRegister:register,lowFlag:flag}=machines.feedback;
      return root.WaterFeedbackCaliper.build({T,g,cube,mesh,plane,own,tex,basic,alloy,text,register,flag,renderer,cam,scene,canvas});
    }
    const openTank=new T.Vector3(),closedTank=new T.Vector3();
    let w=1,h=1,px0=0,dead=false;
    const aim=[0,42,0],centre=new T.Vector3(),fp=new T.Vector3(),mount=new T.Vector3();
    function fit(s,view,p){
      const aspect=w/h;
      if(view==='band'&&gauge){
        gauge.aim(s,aspect);cards.visible=false;
        for(const m of Object.values(machines))m.shadow.visible=false;
        return;
      }
      if(view==='sample'){
        const anchor=machines.feedback.readerFace.getWorldPosition(new T.Vector3()),f=Math.max(7.4,8.1/aspect);
        cam.position.set(anchor.x,anchor.y,anchor.z+190);cam.up.set(0,1,0);cam.lookAt(anchor);cam.updateMatrixWorld(true);
        cam.top=f;cam.bottom=-f;cam.left=-f*aspect;cam.right=f*aspect;cam.updateProjectionMatrix();
        cards.visible=false;
        for(const m of Object.values(machines))m.shadow.visible=false;
        return;
      }
      if(view==='front'||view==='side'){cam.position.set(0,aim[1],190);cam.up.set(0,1,0);}
      else{
        const d=O.pose({azimuth:finite(s?.azimuth,defaults.azimuth),elevation:finite(s?.elevation,defaults.elevation)},aim,190);
        cam.position.set(...d.position);cam.up.set(...d.up);
      }
      cam.lookAt(...aim);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements,{width,depth}=dimensions(p.area);
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      function bound(x0,x1,y0,y1,z0,z1){
        for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1]){
          const X=m[0]*x+m[4]*y+m[8]*z+m[12],Y=m[1]*x+m[5]*y+m[9]*z+m[13];
          l=Math.min(l,X);r=Math.max(r,X);b=Math.min(b,Y);t=Math.max(t,Y);
        }
      }
      for(const [id,{x,outer}] of Object.entries(roles)){
        const ww=width*.5,dd=depth*.5,pipe=outer*(ww+PUMP_OUTSET),rule=outer*(ww+5.15);
        bound(x-ww-2.9,x+ww+2.9,-3.8,82.1,-dd-2.85,dd+2.5);
        bound(x+rule-4.3,x+rule+4.3,-4.2,84.2,depth*.16-.55,depth*.16+.55);
        bound(x+pipe-4.0,x+pipe+4.0,-3.3,89.9,-depth*.62-3.25,-depth*.62+3.65);
        bound(x+Math.min(-1.6,pipe)-1.0,x+Math.max(1.4,pipe)+1.0,82.2,89.8,-depth*.62-.93,1.02);
        if(id==='feedback'){
          bound(x+ww*.64-1,x+ww*.64+8.1,77.8,86.95,-dd-1.63,-dd-.21);
          bound(x+pipe-3.55,x+pipe+7.55,9.2,46.85,-depth*.62+1.0,-depth*.62+4.42);
        }
        const lowerOut=-outer*(ww+DRAIN_LIP+1.12);
        bound(x+Math.min(0,lowerOut),x+Math.max(0,lowerOut),-3.1,-.75,DRAIN_Z-1.9,DRAIN_Z+1.9);
        // Reserve the same space while idle or spilling. Playback must not
        // dolly the camera and mislead a viewer into seeing a fictitious rise.
        bound(x-ww*.73-1,x-ww*.73+1,68,81,dd-.3,dd+3.01);
      }
      const bandW=Math.min(w*(w<500?.399:.285),207),bandH=Math.min(h*.14,bandW*.315),
        top=w<470?14:20,bottom=bandH+23,visH=Math.max(h*.60,h-top-bottom),visW=Math.max(w*.89,w-(w<470?25:57)),
        zoom=clamp(finite(s?.zoom,1),.72,2.55),
        original=Math.max((r-l)*h/(2*visW),(t-b)*h/(2*visH),12),
        safe=Math.max((r-l)*h/(2*Math.max(w*.94,w-10)),(t-b)*h/(2*(visH+7)),10),
        f=s?.allowCrop===true?original/zoom:Math.max(safe,original/zoom),X0=(l+r)*.5,Y0=(b+t)*.5-(bottom-top)*f/h;
      centre.set(m[0]*X0+m[1]*Y0,m[4]*X0+m[5]*Y0,m[8]*X0+m[9]*Y0);
      cam.position.add(centre);cam.updateMatrixWorld(true);
      cam.top=f;cam.bottom=-f;cam.left=-f*aspect;cam.right=f*aspect;cam.updateProjectionMatrix();cam.getWorldDirection(fp);
      // In deliberate close inspection the legacy depth-disabled opaque
      // cards can paint over the scale, pump and valve. The unchanged
      // live instrument readings remain below the canvas; keep all
      // original framing, roles and card updates, but don't mask objects.
      cards.visible=!(s?.allowCrop===true&&zoom>1);
      machines.open.tank.getWorldPosition(openTank).project(cam);
      machines.feedback.tank.getWorldPosition(closedTank).project(cam);
      const s0=2*f/h,sep=(closedTank.x-openTank.x)*w*.5,bodyBottom=(f-(b-Y0))/s0;
      // Read the physical tank, not its current liquid level or the last view.
      // An end-on pair uses top-to-bottom order, and exact overlap is stable.
      const vertical=(openTank.y-closedTank.y)*h*.5;
      const leftIsOpen=Math.abs(sep)>.5?sep>0:vertical>=-.5;
      const shift=Math.min(w*.5-bandW*.5-9,Math.max(Math.abs(sep)*.5,bandW*.5+6)),y=clamp(bodyBottom+bandH*.5+9,h*.57,h-bandH*.5-7);
      for(const [id,node] of Object.entries(machines)){
        const visibleLeft=(id==='open')===leftIsOpen;
        node.shadow.visible=fp.y<-.032;
        node.card.scale.set(bandW*s0,bandH*s0,1);
        mount.set((visibleLeft?-shift:shift)*s0,f-y*s0,-17).applyMatrix4(cam.matrixWorld);
        node.card.position.copy(mount);node.card.userData.screenSide=visibleLeft?'left':'right';
      }
    }
    let paintedTarget=null;
    // Only a submitted native observation owns the corresponding target grip.
    // The real Three renderer always provides a context and render report;
    // scene-only consumers may supply a renderer without native reporting.
    const nativeReport=renderer.isWebGLRenderer===true||typeof renderer.getContext==='function';
    const context=()=>nativeReport?renderer.getContext?.():null;
    const usable=gl=>!nativeReport||!!gl&&gl.canvas===canvas&&gl===context()&&
      gl.isContextLost?.()===false&&gl.drawingBufferWidth>0&&gl.drawingBufferHeight>0;
    const targetRay=new T.Raycaster(),targetNdc=new T.Vector2();
    const rectSame=(a,b)=>a&&b&&a.left===b.left&&a.top===b.top&&a.width===b.width&&a.height===b.height;
    function beginReader(x,y,q){
      const box=canvas.getBoundingClientRect?.(),painted=paintedTarget,reader=machines.feedback.readerRoot;
      if(dead||!painted||!usable(painted.gl)||painted.snapshot!==q||!rectSame(box,painted.box)||!reader)return null;
      const matrix=cam.matrixWorld.clone(),projection=cam.projectionMatrix.clone();
      const valid=()=>!dead&&paintedTarget?.snapshot===q&&usable(paintedTarget.gl)&&rectSame(box,canvas.getBoundingClientRect?.())&&
        matrix.equals(cam.matrixWorld)&&projection.equals(cam.projectionMatrix);
      const hit=(u,v)=>{
        if(!valid()||!Number.isFinite(u)||!Number.isFinite(v)||u<box.left||u>box.left+box.width||v<box.top||v>box.top+box.height)return false;
        targetNdc.set((u-box.left)*2/box.width-1,1-(v-box.top)*2/box.height);targetRay.setFromCamera(targetNdc,cam);
        const first=targetRay.intersectObject(scene,true).find(h=>{
          const n=h.object,m=n.material;if(!n.isMesh||m?.visible===false)return false;
          for(let p=n;p;p=p.parent)if(!p.visible)return false;
          return n.name.startsWith('tank-glass-')||(!m.transparent&&m.depthWrite!==false);
        });
        if(!first)return false;
        for(let p=first.object;p;p=p.parent)if(p===reader)return true;
        return false;
      };
      return hit(x,y)?{valid,hit}:null;
    }
    // A real pump housing, not its stand, the separate sampling screen, or a
    // floating status card, is the shortcut to the original common flow setting.
    function beginPump(x,y,q){
      const box=canvas.getBoundingClientRect?.(),painted=paintedTarget;
      if(dead||!painted||!usable(painted.gl)||painted.snapshot!==q||!rectSame(box,painted.box))return null;
      const matrix=cam.matrixWorld.clone(),projection=cam.projectionMatrix.clone();
      const valid=()=>!dead&&paintedTarget?.snapshot===q&&usable(paintedTarget.gl)&&rectSame(box,canvas.getBoundingClientRect?.())&&
        matrix.equals(cam.matrixWorld)&&projection.equals(cam.projectionMatrix);
      const visible=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};
      function owner(u,v){
        if(!valid()||!Number.isFinite(u)||!Number.isFinite(v)||u<box.left||u>box.left+box.width||v<box.top||v>box.top+box.height)return null;
        targetNdc.set((u-box.left)*2/box.width-1,1-(v-box.top)*2/box.height);targetRay.setFromCamera(targetNdc,cam);
        // The status cards are depth-disabled and opaque on their actual
        // painted rectangles. They must veto a hidden pump even behind it.
        if(cards.visible&&targetRay.intersectObject(cards,true).some(h=>h.object.isSprite&&visible(h.object)))return null;
        const first=targetRay.intersectObject(scene,true).find(h=>{
          const n=h.object,m=n.material;if(!n.isMesh||!visible(n)||m?.visible===false||!cam.layers.test(n.layers))return false;
          const depth=h.point.clone().project(cam).z;if(depth<-1||depth>1)return false;
          return n.name.startsWith('tank-glass-')||(!m.transparent&&m.depthWrite!==false);
        });
        return first&&Object.values(machines).find(m=>m.pumpParts.has(first.object))||null;
      }
      const m=owner(x,y);return m?{valid,hit:(u,v)=>owner(u,v)===m}:null;
    }
    function beginTarget(x,y,q){
      const box=canvas.getBoundingClientRect?.(),painted=paintedTarget;
      if(dead||!painted||!usable(painted.gl)||painted.snapshot!==q||!rectSame(box,painted.box)||!Number.isFinite(x)||!Number.isFinite(y)||
        x<box.left||x>box.left+box.width||y<box.top||y>box.top+box.height)return null;
      const visible=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};
      targetNdc.set((x-box.left)*2/box.width-1,1-(y-box.top)*2/box.height);
      targetRay.setFromCamera(targetNdc,cam);
      // Transparent tank glass remains a physical obstacle; drawn target
      // dashes, shadows, water/pictorial streams and captions are not grips.
      const hit=targetRay.intersectObject(scene,true).find(hit=>{
        const n=hit.object,m=n.material;if(!n.isMesh||!visible(n)||m?.visible===false)return false;
        return n.name.startsWith('tank-glass-')||(!m.transparent&&m.depthWrite!==false);
      });
      if(!hit)return null;
      const owner=Object.values(machines).find(m=>{
        for(let n=hit.object;n;n=n.parent)if(n===m.targetCursor)return true;
        return false;
      });
      if(!owner)return null;
      const center=owner.targetCursor.getWorldPosition(new T.Vector3()),
        a=center.clone().project(cam),b=center.clone().add(new T.Vector3(0,1,0)).project(cam),
        dx=(b.x-a.x)*box.width*.5,dy=(a.y-b.y)*box.height*.5,sq=dx*dx+dy*dy,
        matrix=cam.matrixWorld.clone(),projection=cam.projectionMatrix.clone(),base=q.params.target;
      if(sq<.5**2)return null; // Pole views cannot resolve a vertical measurement.
      const valid=()=>!dead&&paintedTarget?.snapshot===q&&usable(paintedTarget.gl)&&rectSame(box,canvas.getBoundingClientRect?.())&&
        owner.targetCursor.visible&&matrix.equals(cam.matrixWorld)&&projection.equals(cam.projectionMatrix);
      // A ruler step is an integer displacement in centimetres, not an
      // instruction to snap the teacher's already calibrated fractional
      // target to an integer. Retain the original exact decimal through
      // the lease and clamp only at the actual legal bounds.
      const baseExact=String(q.paramsExact?.target??base),parts=/^(\d+)(?:\.(\d+))?$/.exec(baseExact);
      const stepTarget=d=>{
        if(d===0)return baseExact;
        if(!parts)return String(clamp(base+d,20,65));
        const frac=parts[2]??'',scale=frac.length,den=10n**BigInt(scale);
        const shifted=BigInt(parts[1]+frac)+BigInt(d)*den;
        if(shifted<=20n*den)return '20';
        if(shifted>=65n*den)return '65';
        if(!scale)return shifted.toString();
        const digits=shifted.toString().padStart(scale+1,'0'),tail=digits.slice(-scale).replace(/0+$/,'');
        return digits.slice(0,-scale)+(tail?'.'+tail:'');
      };
      function sampleExact(u,v){
        if(!valid()||!Number.isFinite(u)||!Number.isFinite(v)||u<box.left||u>box.left+box.width||v<box.top||v>box.top+box.height)return null;
        return stepTarget(Math.round(((u-x)*dx+(v-y)*dy)/sq));
      }
      // Keep the legacy numeric sampler as the 3D projection contract.
      return {valid,sampleExact,sample(u,v){const value=sampleExact(u,v);return value===null?null:Number(value);}};
    }
    function render(o={}){
      const q=o.snapshot??o.solution;
      paintedTarget=null;
      gauge?.activate(false);
      if(dead||q?.ok!==true||!q.groups?.open||!q.groups?.feedback)return false;
      const beforeBox=canvas.getBoundingClientRect?.();
      if(!beforeBox||!(beforeBox.width>0&&beforeBox.height>0))return null;
      if(nativeReport&&context()?.isContextLost?.())return false;
      const W=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,
        H=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,px=Math.min(root.devicePixelRatio||1,W>=870?1.40:1.64);
      if(W!==w||H!==h||px!==px0){w=W;h=H;px0=px;renderer.setPixelRatio(px);renderer.setSize(w,h,false);}
      if(!Number.isFinite(q.params.area)||q.params.area<MIN_AREA||q.params.area>MAX_AREA)return false;
      const detail=o.view==='band'&&!!root.WaterFeedbackCaliper;
      if(detail){
        if(!gauge)gauge=mountGauge();
        gauge.activate(true);
      }
      for(const id of Object.keys(machines))machines[id].apply(q.groups[id],q.params,detail||o.showTarget!==false,o.targetPreview,
        detail&&o.bandPreview!==undefined?Number(o.bandPreview):undefined);
      scene.userData={time:q.t,cmPerWorldUnit:1,modelOnly:true,sharedScaleCm:[0,80],geometryCreatesNoFlow:true};
      fit(o.camera,o.view,q.params);
      const gl=context(),before=renderer.info?.render?.frame;
      if(detail&&nativeReport)gauge.prepare(q);
      renderer.render(scene,cam);
      const b=canvas.getBoundingClientRect?.(),report=renderer.info?.render;
      if(nativeReport&&context()?.isContextLost?.())return false;
      if(!rectSame(b,beforeBox)||!usable(gl)||nativeReport&&
        (!Number.isFinite(before)||!(report?.frame>before)||!(report?.triangles>0)))return null;
      if(detail&&nativeReport)gauge.finish();
      paintedTarget={snapshot:q,gl,box:{left:b.left,top:b.top,width:b.width,height:b.height}};
      return true;
    }
    function destroy(){
      if(dead)return;dead=true;assets.forEach(a=>a.dispose());assets.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=original??'';
    }
    return Object.freeze({render,beginTarget,beginReader,beginPump,beginBand:(x,y,q)=>gauge?.begin(x,y,q),destroy});
  }
  return Object.freeze({create,dimensions,defaults});
});
