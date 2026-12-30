/* Abstract photoelectric tube, not a circuit, emission setup or radiometry.
 * Track symbols use Core's state and a schematic retarding potential. They
 * do not count collected particles, give measured trajectories or read µA. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PhotoelectricStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,HALF=PI*.5,TAU=PI*2,CATH=-4.239,RING=4.022,GLASS=2.24,NS=27,NE=10,NP=14;
  const defaults=Object.freeze({azimuth:347,elevation:32,zoom:1});
  const labels={
    'no-light':'无光照 · 未逸出','below-threshold':'低于阈值 · 未逸出',
    'at-threshold':'恰达阈值 · 不画飞线','emitted-blocked':'已逸出 · 未被收集','collected':'已逸出 · 可收集'
  };
  const finite=(v,d)=>Number.isFinite(v)?v:d,clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  function lightBand(nm){
    if(nm<380)return 'uv';
    if(nm>780)return 'ir';
    return 'illustrative';
  }
  function cathodeFace(r){
    const p=[[0,CATH],[.48,-4.233],[.97,-4.175],[1.36,-4.153],[1.55,-4.11]];
    for(let i=1;i<p.length;i++)if(r<=p[i][0]){
      const [a,b]=p[i-1],[c,d]=p[i];
      return b+(d-b)*clamp((r-a)/(c-a),0,1);
    }
    return p.at(-1)[1];
  }
  function readableK(k){
    if(k===null)return '';
    if(k>0&&k<.001)return 'K<0.001 eV';
    return 'Kmax '+k.toFixed(3)+' eV';
  }
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xeaf3eb,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const old=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 47% 33%,#fffdf0 0%,#f1f7ee 58%,#e1efea 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.021,120),owned=new Set();
    const keep=o=>{owned.add(o);return o;};
    const add=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const group=(p,id,x=0,y=0,z=0)=>{const n=add(p,new T.Group(),x,y,z);n.name=id;return n;};
    const mesh=(p,g,m,x,y,z)=>add(p,new T.Mesh(g,m),x,y,z);
    const base=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const matte=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,shininess:28,specular:'#9ebbb5',...o}));
    const fonts='Arial,"Microsoft YaHei","Noto Sans CJK SC",sans-serif',
      code='Consolas,"Liberation Mono","Noto Sans CJK SC",monospace';
    function word(c,s,x,y,h,hue,w,f=fonts){
      c.font='700 '+h+'px '+f;c.textAlign='center';c.textBaseline='middle';c.fillStyle=hue;c.fillText(s,x,y,w);
    }
    function image(w,h,paint){const c=root.document.createElement('canvas');c.width=w;c.height=h;if(paint)paint(c.getContext('2d'),w,h);return c;}
    function tex(w,h,paint){
      const t=keep(new T.CanvasTexture(image(w,h,paint)));
      t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearFilter;t.generateMipmaps=false;
      t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return t;
    }
    const sky=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>image(90,90,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#fafff5');g.addColorStop(.40,'#deebe4');g.addColorStop(.71,'#839f98');g.addColorStop(1,'#c2d7cc');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffaf0';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(6+4*i,7,19,74);c.fillRect(67,14,13,51);}
    }))));
    sky.colorSpace=T.SRGBColorSpace;sky.needsUpdate=true;
    const alloy=(c,r=.30,o={})=>matte(c,{envMap:sky,combine:T.MixOperation,reflectivity:r,...o});
    scene.add(new T.HemisphereLight(0xf8fff0,0xc1dbd3,1.65));
    add(scene,new T.DirectionalLight(0xffefcc,1.73),-13,23,15);
    add(scene,new T.DirectionalLight(0xc5edf8,.76),14,9,-13);
    const clear={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true},
      glass=alloy('#abdad7',.24,{...clear,opacity:.122,shininess:80}),
      rim=alloy('#97cfc9',.33,{...clear,opacity:.53,shininess:103}),
      nickel=alloy('#a5b9bb',.37),bright=alloy('#dde7df',.31),bronze=alloy('#ae8062',.33),
      dark=alloy('#425f63',.22),teal=alloy('#65a09c',.26),porcelain=alloy('#d9ddd0',.19),
      lightTint=base('#d8a13f',{transparent:true,opacity:.58,depthWrite:false}),
      invisibleTint=base('#7e9e9b',{transparent:true,opacity:.68,depthWrite:false}),
      goodInk=base('#248376',{transparent:true,opacity:.77,depthWrite:false}),
      returnInk=base('#b76740',{transparent:true,opacity:.79,depthWrite:false}),
      goodDot=base('#178074'),badDot=base('#a65535'),
      lensOff=alloy('#93a59d',.34),lensOn=alloy('#eecc82',.22),lensGhost=alloy('#a3bbb0',.21);
    const glowTex=tex(128,128,(c,w,h)=>{
      const k=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      k.addColorStop(0,'rgba(52,100,89,.32)');k.addColorStop(.60,'rgba(52,100,89,.16)');k.addColorStop(1,'rgba(52,100,89,0)');
      c.fillStyle=k;c.fillRect(0,0,w,h);
    }),fade=base('#fff',{map:glowTex,transparent:true,depthWrite:false});
    const C=keep(new T.BoxGeometry()),P=keep(new T.PlaneGeometry()),S=keep(new T.SphereGeometry(1,16,12)),
      exposedDot=keep(new T.SphereGeometry(1,16,12,HALF,PI)),
      D=keep(new T.CylinderGeometry(1,1,1,48)),tubeBit=keep(new T.CylinderGeometry(1,1,1,10)),
      arrowBit=keep(new T.ConeGeometry(1,1,16)),
      lightBit=keep(new T.LatheGeometry([[0,-.5],[1,-.5],[1,.463],[0,.5]].map(p=>new T.Vector2(...p)),10)),
      rings=new Map();
    function box(p,w,h,d,m,x,y,z){const o=mesh(p,C,m,x,y,z);o.scale.set(w,h,d);return o;}
    function plate(p,w,h,m,x,y,z){const o=mesh(p,P,m,x,y,z);o.scale.set(w,h,1);return o;}
    function disk(p,r,h,m,x,y,z){const o=mesh(p,D,m,x,y,z);o.scale.set(r,h,r);return o;}
    function orb(p,r,m,x,y,z){const o=mesh(p,S,m,x,y,z);o.scale.setScalar(r);return o;}
    function loop(p,r,h,m,x,y,z){
      const a=r+':'+h;
      if(!rings.has(a))rings.set(a,keep(new T.TorusGeometry(r,h,12,90)));
      const o=mesh(p,rings.get(a),m,x,y,z);o.rotation.y=HALF;return o;
    }
    function turned(profile){return keep(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),112));}
    function axial(p,g,m,x,y,z){const n=mesh(p,g,m,x,y,z);n.rotation.z=-HALF;return n;}
    function cable(p,points,r,m,segments=32){
      const k=new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q)));
      return mesh(p,keep(new T.TubeGeometry(k,segments,r,12,false)),m);
    }
    function terminalEngraving(label,hue,pale,polarity=0){
      return base('#fff',{map:tex(324,142,(c,w,h)=>{
        c.fillStyle=pale;c.fillRect(0,0,w,h);c.strokeStyle=hue;c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
        word(c,label,w*(polarity?.346:.5),h*.545,82,hue,w*(polarity?.615:.89));
        if(polarity){
          c.fillStyle='#f4f8ef';c.fillRect(w*.686,h*.137,w*.281,h*.717);
          c.fillStyle='#183e39';
          c.fillRect(w*.826-w*.118,h*.53-h*.071,w*.236,h*.142);
          if(polarity>0)c.fillRect(w*.826-w*.023,h*.53-h*.30,w*.055,h*.60);
        }
      })});
    }
    const rig=group(scene,'photoelectric-instrument'),vessel=group(rig,'vacuum-tube'),fixtures=group(rig,'underframe'),
      emitter=group(rig,'virtual-light-emitter',-2.76,3.49,2.61),photons=group(rig,'incident-light-symbols'),
      electrons=group(rig,'electron-paths'),captions=group(scene,'model-captions');
    const tubeShell=turned([[.40,-5.51],[.40,-5.19],[.79,-5.11],[1.45,-4.87],[1.92,-4.56],[2.071,-4.08],
      [2.088,-2.12],[2.088,2.12],[2.071,4.04],[1.94,4.50],[1.51,4.86],[.82,5.12],[.40,5.22],[.40,5.52],
      [.535,5.55],[.565,5.21],[.93,5.26],[1.64,4.97],[2.08,4.62],[GLASS,4.11],[GLASS,2.13],[GLASS,-2.13],[2.233,-4.14],
      [2.06,-4.66],[1.57,-5.00],[.93,-5.26],[.55,-5.27],[.544,-5.53],[.40,-5.51]].reverse());
    const vesselGlass=axial(vessel,tubeShell,glass,0,0,0);
    vesselGlass.renderOrder=9;vesselGlass.name='thick-vacuum-glass';vesselGlass.userData={outerRadius:GLASS,innerRadius:2.088,transparent:true,physicalTubeSimulation:false};
    for(const sign of [-1,1]){
      loop(vessel,.52,.037,rim,sign*5.45,0,0).renderOrder=10;
      loop(vessel,.80,.021,rim,sign*5.20,0,0).renderOrder=10;
      loop(vessel,2.193,.025,rim,sign*3.68,0,0).renderOrder=10;
    }
    const cathode=axial(vessel,turned([[0,-4.39],[1.51,-4.39],[1.62,-4.32],[1.62,-4.18],
      [1.55,-4.11],[1.36,-4.153],[.97,-4.175],[.48,-4.233],[0,-4.239]]),nickel,0,0,0);
    cathode.name='metal-cathode';cathode.userData={emittingSurfaceFaces:'+x',probeX:CATH,part:'metal'};
    loop(vessel,1.577,.036,teal,-4.18,0,0);
    const anode=axial(vessel,turned([[1.00,RING],[1.00,4.278],[1.07,4.35],[1.51,4.35],[1.59,4.268],[1.59,4.056],
      [1.53,RING],[1.00,RING]].reverse()),bronze,0,0,0);
    anode.name='collector-ring';anode.userData={innerRadius:1.00,outerRadius:1.59,faceX:RING,condition:'collectedOnlyFromCore'};
    loop(vessel,1.57,.029,bright,4.259,0,0);
    // Seated at each glass neck: a bored ceramic sleeve separates the
    // glass-side collar from the continuous pin and its existing metal cap.
    // These are modelled connections, not an electrical circuit or seal.
    const sleeve=turned([[.193,5.22],[.397,5.22],[.409,5.242],[.409,5.499],
      [.442,5.515],[.442,5.525],[.426,5.533],[.193,5.533],[.193,5.22]]);
    const pinInner=4.37,pinOuter=5.549;
    // The collecting lip is still an annulus. Its conductive braces join
    // the rear ONLY, leaving the electron landing face and aperture open.
    for(const s of [-1,1]){
      const arm=cable(vessel,[[4.287,s*1.31,0],[4.465,s*1.18,.028*s],
        [4.705,s*.49,.017*s],[4.91,s*.115,0]],.056,bronze,25);
      arm.name=s>0?'collector-lead-brace-upper':'collector-lead-brace-lower';
      const terminal=s>0?'collector-terminal':'cathode-terminal';
      const ins=mesh(vessel,sleeve,porcelain);ins.rotation.z=-s*HALF;
      ins.name=terminal+'-ceramic';
      const contact=disk(vessel,.190,pinOuter-pinInner,dark,s*(pinInner+pinOuter)*.5,0,0);
      contact.rotation.z=-HALF;contact.name=terminal+'-feedthrough';
      const flange=disk(vessel,.324,.117,nickel,s*5.587,0,0);flange.rotation.z=-HALF;
      flange.name=terminal+'-cap';
    }
    // Two insulating shoes cradle the actual bottle neck from below.
    // The inside wall follows the adjacent glass lathe segment rather than
    // intersecting the shoulder. The original anode and cathode stay untouched.
    function neckShoe(s){
      const v=[],ii=[],first=11,last=45;
      for(let i=first;i<=last;i++){
        const th=i*TAU/112;
        for(const x of [5.315,5.405]){
          const r=(s>0?.565-(x-5.21)*.030/.34:.55-(x-5.27)*.006/.26)+.001;
          for(const d of [0,.318])v.push(s*(x-5.32),-1*(r+d)*Math.sin(th)+1.95,(r+d)*Math.cos(th));
        }
      }
      const quad=(a,b,c,d)=>ii.push(a,b,c,a,c,d);
      for(let j=0;j<last-first;j++){
        const a=4*j,b=a+4;
        quad(a,b,b+2,a+2);quad(a+1,a+3,b+3,b+1);
        quad(a,a+1,b+1,b);quad(a+2,b+2,b+3,a+3);
      }
      quad(0,2,3,1);const end=4*(last-first);quad(end,end+1,end+3,end+2);
      if(s>0)for(let i=0;i<ii.length;i+=3)[ii[i+1],ii[i+2]]=[ii[i+2],ii[i+1]];
      const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(v,3));
      g.setIndex(ii);g.computeVertexNormals();return g;
    }
    const shade=plate(fixtures,15.9,7.16,fade,0,-3.10,0);shade.rotation.x=-HALF;shade.name='soft-background-shadow';shade.renderOrder=-20;
    const poleFaces=[];
    for(const [i,s] of [-1,1].entries()){
      const y=-1.95,x=s*5.32,support=group(fixtures,'terminal-stand-'+i,x,y,0);
      box(support,1.99,.294,2.81,bright,0,-.862,0);
      box(support,1.87,.155,2.71,dark,0,-1.072,0);
      box(support,1.42,.188,2.33,porcelain,0,-.68,0);
      const shoe=mesh(support,neckShoe(s),porcelain);shoe.name='external-insulating-neck-saddle';
      for(const r of [-1,1]){
        const shaft=cable(support,[[0,-.63,r*.98],[0,-.229,r*.73],[s*.03,.85,r*.617],[s*.04,1.318,r*.507]],.082,nickel);
        // Flatten the last five rings into a narrow tang that seats inside
        // the shoe. The lower round shaft and its pedestal stay unchanged.
        const g=shaft.geometry,p=g.attributes.position,path=g.parameters.path;
        for(let step=27;step<=32;step++){
          const center=path.getPointAt(step/32).x,k=1-.65*(step-26)/6;
          for(let j=0;j<=12;j++){const n=13*step+j;p.setX(n,center+(p.getX(n)-center)*k);}
        }
        p.needsUpdate=true;g.computeVertexNormals();
        shaft.name='outside-support-arm';
      }
      const rr=disk(support,.225,.256,nickel,s*.48,-.501,.360);
      const a0=orb(support,.091,bronze,s*.48,-.356,.36);a0.scale.y=.029;
      const role=i===0?'cathode':'collector',label=i===0?'阴极':'接收极',
        hue=i===0?'#426f70':'#8b674f',pale=i===0?'#e1eee2':'#f2e3d4',sign=i===0?1:-1,
        neutral=terminalEngraving(label,hue,pale),retarding=terminalEngraving(label,hue,pale,sign);
      for(const face of [-1,1]){
        box(support,1.92,.57,.120,dark,0,-.80,face*1.383).name='photoelectric-'+role+'-plate-seat';
        const mark=plate(support,1.865,.528,neutral,0,-.80,face*1.444);
        if(face<0)mark.rotation.y=PI;
        mark.name='photoelectric-'+role+'-plate-'+(face>0?'front':'rear');
        mark.userData={role,label,relativeBias:0,absolutePotentialNotShown:true};
        poleFaces.push({mark,neutral,retarding,sign,key:role+'-'+(face>0?'front':'rear')});
      }
      void rr;
    }
    const origin=new T.Vector3(-2.76,3.49,2.61),strike=new T.Vector3(CATH,.37,.05),
      towards=strike.clone().sub(origin).normalize(),UP=new T.Vector3(0,1,0);
    emitter.quaternion.setFromUnitVectors(UP,towards);
    const lampBody=disk(emitter,.594,1.29,teal,0,-.78,0);lampBody.name='opaque-virtual-source-shell';
    disk(emitter,.636,.104,bright,0,-.141,0);
    const lens=disk(emitter,.503,.077,lensOff,0,-.035,0);lens.name='virtual-source-window';
    disk(emitter,.554,.098,dark,0,-1.47,0);
    // A control on the back of the *virtual* source. The degree sweep
    // denotes frequency, not intensity or a physical radiation instrument.
    const nuLo=350,nuHi=1100,nuStart=-3*PI/4,nuSweep=3*PI/2;
    const frequencyAngle=f=>nuStart+nuSweep*(f-nuLo)/(nuHi-nuLo);
    const dialFaceY=-1.674,dialGroup=group(emitter,'frequency-selector');
    const bezel=mesh(dialGroup,turned([[0,-1.519],[.51,-1.519],[.58,-1.533],[.895,-1.58],[.94,-1.62],[.94,-1.647],[.914,-1.674],[0,-1.674]].reverse()),dark);
    bezel.name='frequency-bezel';
    const enamel=base('#ffffff',{map:tex(672,672,(c,w,h)=>{
      c.fillStyle='#f2efd9';c.fillRect(0,0,w,h);
      for(let n=350;n<=1100;n+=10){
        const a=frequencyAngle(n),bold=n%50===0;
        const X=r=>w*.5+Math.sin(a)*r,Y=r=>h*.5-Math.cos(a)*r;
        c.beginPath();c.moveTo(X(bold?202:225),Y(bold?202:225));c.lineTo(X(246),Y(246));
        c.lineWidth=bold?7:3;c.strokeStyle=bold?'#153f41':'#557977';c.stroke();
        if([350,500,700,900,1100].includes(n)){
          c.save();c.translate(X(286),Y(286));c.rotate(a+(Math.abs(a)>HALF?PI:0));
          word(c,String(n),0,0,66,'#183f40',156,code);c.restore();
        }
      }
      word(c,'THz',w*.5,h*.874,58,'#254c49',142,code);
    })});
    const freqFace=mesh(dialGroup,keep(new T.CircleGeometry(.912,97,.037)),enamel,0,dialFaceY-.001,0);
    freqFace.name='frequency-graduated-face';freqFace.rotation.x=HALF;
    const rotor=group(dialGroup,'frequency-rotor',0,dialFaceY-.001,0);
    disk(rotor,.399,.108,dark,0,-.055,0).name='frequency-hub';
    disk(rotor,.36,.029,teal,0,-.121,0).name='frequency-hub-inset';
    const brass=matte('#b95526',{shininess:13});
    // A flat hand over the enamel. It meets the hub, without hiding the
    // labelled numbers around the rim. Its tip reaches the graduated arc.
    // The old .562-radius tip ended before the fine engraved divisions
    // (inner radius .912 * 225 / 336). Keep a slim lowered pointer that
    // reaches that true ink, but leaves the outer tick and numbers clear.
    const handTip=.625;
    const handProfile=[new T.Vector2(-.054,.20),new T.Vector2(.054,.20),new T.Vector2(.05,.35),
      new T.Vector2(.034,.563),new T.Vector2(0,handTip),new T.Vector2(-.034,.563),
      new T.Vector2(-.05,.35)];
    const handThickness=.014;
    const needle=keep(new T.ExtrudeGeometry(new T.Shape(handProfile),{depth:handThickness,bevelEnabled:false}));
    // Keep each cap triangle on one side of the .35 bend. An unconstrained
    // cap triangulation crosses that bend and sinks inside the hub after
    // the tip deformation. Preserve the perimeter, side walls and count.
    const vertices=needle.attributes.position,uv=needle.attributes.uv;
    const capTriangles=[[0,1,2],[0,2,6],[6,2,3],[6,3,4],[6,4,5]];
    for(let face=0;face<2;face++)for(let tri=0;tri<capTriangles.length;tri++){
      const winding=face?capTriangles[tri]:[...capTriangles[tri]].reverse();
      for(let j=0;j<3;j++){
        const p=handProfile[winding[j]],i=(face*capTriangles.length+tri)*3+j;
        vertices.setXYZ(i,p.x,p.y,face?handThickness:0);
        uv.setXY(i,p.x,p.y);
      }
    }
    uv.needsUpdate=true;
    // Drop the cantilever tip to the engraved scale. A long flat raised
    // pointer parallax-covers the number it is supposed to indicate.
    for(let i=0;i<vertices.count;i++){
      vertices.setZ(i,vertices.getZ(i)-.112*clamp((vertices.getY(i)-.35)/(handTip-.35),0,1));
    }
    vertices.needsUpdate=true;needle.computeVertexNormals();needle.computeBoundingSphere();
    const hand=mesh(rotor,needle,brass,0,-.134,0);
    hand.name='frequency-index-hand';hand.rotation.x=HALF;
    for(let j=0;j<24;j++){const a=j*TAU/24,b=box(rotor,.022,.061,.029,nickel,.397*Math.sin(a),-.055,.397*Math.cos(a));b.rotation.y=a;b.name='frequency-grip-flute';}
    // Seat the existing virtual source window against its front housing.
    // This small, genuinely hollow retaining ring bridges the original
    // clearance at the rear circumference only. The full emitting face,
    // original window transform and calibrated illustrative light paths
    // remain untouched. It is an apparatus model, not a real source design.
    const windowRetainer=mesh(emitter,keep(new T.LatheGeometry([
      [.483,-.097],[.565,-.097],[.583,-.089],[.583,-.066],
      [.551,-.060],[.483,-.060],[.483,-.097]
    ].map(([r,y])=>new T.Vector2(r,y)),48)),nickel,0,0,0);
    windowRetainer.name='virtual-source-window-retaining-ring';
    // A virtual setting console attached to the existing collector's
    // porcelain mounting plate, not a voltage measurement, circuit or
    // depiction of real high-voltage wiring. Keep the optical chamber,
    // both original terminals, their markings and the lamp unaltered.
    const biasModel=group(fixtures,'virtual-bias-setting-console'),
      biasShoe=box(biasModel,.54,.046,.44,porcelain,5.755,-2.513,.94);
    biasShoe.name='bias-console-mounting-shoe';
    const outline=new T.Shape(),by0=-2.475,by1=-1.310,bz0=.69,bz1=1.22,bx=5.937;
    for(const [i,a] of [[bz0,by0],[bz1,by0],[bz1,-2.425],[.835,by1],[bz0,by1]].entries()){
      if(i===0)outline.moveTo(...a);else outline.lineTo(...a);
    }
    outline.closePath();
    const biasWidth=.945,stock=keep(new T.ExtrudeGeometry(outline,{depth:biasWidth,bevelEnabled:true,bevelThickness:.025,bevelSize:.025,bevelSegments:3,steps:1,curveSegments:1}));
    stock.translate(0,0,-biasWidth*.5);
    const biasBody=mesh(biasModel,stock,dark,bx,0,0);biasBody.rotation.y=-HALF;biasBody.name='virtual-bias-console-housing';
    const bUp=new T.Vector3(0,1.115,-.385).normalize(),bRight=new T.Vector3(1,0,0),bNormal=new T.Vector3().crossVectors(bRight,bUp).normalize(),
      bMiddle=new T.Vector3(bx,(-2.425+by1)*.5,(bz1+.835)*.5);
    biasBody.updateWorldMatrix(true,false);
    const bSeat=new T.Raycaster(bMiddle.clone().addScaledVector(bNormal,1),bNormal.clone().negate()).intersectObject(biasBody,false)[0];
    if(!bSeat)throw Error('bias setting panel seat');
    const biasPanel=group(biasModel,'virtual-bias-console-sloped-panel');
    biasPanel.position.copy(bSeat.point).addScaledVector(bNormal,.004);
    biasPanel.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(bRight,bUp,bNormal));
    const deck=box(biasPanel,.924,1.135,.022,porcelain,0,0,.013);deck.name='bias-console-enamel-panel';
    const dialC=group(biasPanel,'virtual-bias-dial',0,.125,.026),biasR=.360,biasStart=-3*PI/4,biasSweep=3*PI/2,
      biasAngle=n=>biasStart+biasSweep*n/3;
    const collar=mesh(dialC,keep(new T.LatheGeometry([
      [biasR-.004,-.004],[biasR+.038,-.004],[biasR+.038,.014],
      [biasR+.031,.018],[biasR-.004,.018],[biasR-.004,-.004]
    ].map(v=>new T.Vector2(...v)),72)),nickel,0,0,0);
    collar.rotation.x=HALF;collar.name='bias-dial-metal-rim';
    const biasInk=tex(512,512,(c,w,h)=>{
      c.fillStyle='#e9ede0';c.fillRect(0,0,w,h);
      for(let j=0;j<=15;j++){const a=biasAngle(j/5),major=j%5===0;
        const X=r=>w*.5+Math.sin(a)*r,Y=r=>h*.5-Math.cos(a)*r;
        c.beginPath();c.moveTo(X(major?184:200),Y(major?184:200));c.lineTo(X(218),Y(218));c.lineWidth=major?6:3;c.strokeStyle='#355e5d';c.stroke();
        if(major){c.save();c.translate(X(157),Y(157));word(c,String(j/5),0,0,50,'#294e50',60,code);c.restore();}
      }
      word(c,'反压设定',w*.5,h*.89,52,'#3c6260',w*.46);
    }),biasFace=mesh(dialC,keep(new T.CircleGeometry(biasR,73,.037)),base('#fff',{map:biasInk}),0,0,.003);
    biasFace.name='virtual-bias-graduated-control';
    const biasRotor=group(dialC,'virtual-bias-rotor',0,0,.008);
    const biasSpindle=disk(dialC,.073,.026,nickel,0,0,.013);biasSpindle.rotation.x=HALF;biasSpindle.name='bias-dial-supported-spindle';
    const biasGrip=disk(biasRotor,.112,.060,teal,0,0,.042);biasGrip.rotation.x=HALF;biasGrip.name='virtual-bias-rotary-grip';
    const biasHand=box(biasRotor,.037,.143,.032,brass,0,.164,.045);biasHand.name='virtual-bias-control-index';
    const setInk=tex(416,176),setMat=base('#fff',{map:setInk}),setDisplay=plate(biasPanel,.82,.31,setMat,0,-.40,.027);
    setDisplay.name='bias-model-setting-readout';
    let biasKey=null;
    function setBias(q){
      const raw=q.paramsExact?.reverseVoltage??String(q.params.reverseVoltage);
      if(raw===biasKey)return;biasKey=raw;
      const n=q.params.reverseVoltage,sharp=Number(n.toFixed(2)),exact=String(sharp)===String(raw),
        c=setInk.image.getContext('2d'),w=setInk.image.width,h=setInk.image.height;
      c.fillStyle='#e4ede2';c.fillRect(0,0,w,h);c.strokeStyle='#a2b0a2';c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);
      const val=n>0&&n<.005?'＜0.01':(exact?'':'≈')+sharp.toFixed(2);
      word(c,'设 '+val+' V',w*.5,h*.52,140,'#173d3d',w*.92,code);
      setInk.needsUpdate=true;
      biasRotor.rotation.z=-biasAngle(n);
      biasModel.userData={kind:'virtual model setting',reverseVoltage:n,reverseVoltageExact:String(raw),notMeasured:true};
    }
    const rigSolids=[];
    // Only the foremost opaque part can own a press. Rays through the back
    // of the lamp, or through its support, never activate the hidden wheel.
    const dialRay=new T.Raycaster(),point2=new T.Vector2(),localRay=new T.Ray(),
      lampInverse=new T.Matrix4(),samplePt=new T.Vector3();
    let dialFitted=null;
    const equalArray=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i]);
    // A physical control owns only its complete coloured primitive submission
    // in this exact stage, not a callback or another mesh's frame counters.
    let submitting=null,drawAuditBroken=false;
    const controls=new Map([freqFace,...rotor.children,...poleFaces.map(p=>p.mark),
      biasFace,biasGrip,biasHand,setDisplay].map(part=>{
      const geometry=part.geometry,index=geometry.index,position=geometry.attributes.position,plane=poleFaces.find(p=>p.mark===part);
      return [part,{geometry,index,position,indexArray:index?.array,positionArray:position.array,indexVersion:index?.version,
        positionVersion:position.version,indexCount:index?.count,positionCount:position.count,count:index?.count??position.count,
        materials:plane?[plane.neutral,plane.retarding]:[part.material]}];
    }));
    function sameView(shot){
      return equalArray(shot.pose,cam.matrixWorld.elements)&&equalArray(shot.projection,cam.projectionMatrix.elements);
    }
    function intact(part,g,m){
      const a=controls.get(part);
      return !!a&&part.geometry===a.geometry&&g===a.geometry&&part.material===m&&a.materials.includes(m)&&
        m.visible===true&&m.colorWrite===true&&m.opacity===1&&m.transparent===false&&m.alphaTest===0&&m.wireframe!==true&&
        g.index===a.index&&g.attributes.position===a.position&&g.index?.array===a.indexArray&&
        g.attributes.position.array===a.positionArray&&g.index?.version===a.indexVersion&&g.attributes.position.version===a.positionVersion&&
        g.index?.count===a.indexCount&&g.attributes.position.count===a.positionCount&&
        a.count>0&&a.count%3===0&&g.drawRange.start===0&&Math.min(a.count,g.drawRange.count)===a.count;
    }
    function fullSurface(gl,buffer,ink=false){
      try{
        if(renderer.getContext?.()!==gl||renderer.getRenderTarget?.()!==null||typeof gl.getParameter!=='function'||
          typeof gl.isEnabled!=='function'||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||gl.isContextLost?.())return false;
        const vp=gl.getParameter(gl.VIEWPORT);
        return !!vp&&vp.length===4&&vp[0]===0&&vp[1]===0&&vp[2]===buffer[0]&&vp[3]===buffer[1]&&
          !gl.isEnabled(gl.SCISSOR_TEST)&&(!ink||Array.from(gl.getParameter(gl.COLOR_WRITEMASK)??[]).join(',')==='true,true,true,true');
      }catch(_){return false;}
    }
    function belongs(shot,r,s,c){
      return submitting===shot&&r===renderer&&s===scene&&c===cam&&r.info?.render?.frame===shot.frame&&sameView(shot);
    }
    for(const [part,a] of controls){
      part.onBeforeRender=function(r,s,c,g,m,group){
        const shot=submitting;if(!shot)return;
        if(shot.open){shot.open.bad=true;return;}
        if(!belongs(shot,r,s,c)||group!=null||!intact(part,g,m)||shot.seen.has(part)){shot.seen.add(part);shot.parts.delete(part);return;}
        shot.seen.add(part);
        shot.open={part,g,m,world:part.matrixWorld.elements.slice(),calls:r.info.render.calls,
          triangles:r.info.render.triangles,direct:0,primitives:0,completed:0,bad:false};
      };
      part.onAfterRender=function(r,s,c,g,m,group){
        const shot=submitting,t=shot?.open;if(!t)return;
        if(t.part!==part){t.bad=true;return;}
        shot.open=null;
        if(!t.bad&&belongs(shot,r,s,c)&&group==null&&g===t.g&&m===t.m&&intact(part,g,m)&&
          equalArray(t.world,part.matrixWorld.elements)&&t.direct===1&&t.primitives===1&&t.completed===1&&
          r.info.render.calls===t.calls+1&&r.info.render.triangles===t.triangles+a.count/3)
          shot.parts.set(part,{frame:shot.frame,world:t.world,g,m});
      };
    }
    function wasDrawn(part){
      const a=dialFitted?.parts.get(part);
      if(!a||a.frame!==dialFitted.frame||!intact(part,a.g,a.m)||!equalArray(a.world,part.matrixWorld.elements))return false;
      for(let p=part;p;p=p.parent)if(!p.visible)return false;
      return true;
    }
    // Borrow only this renderer and context's instance methods for the
    // synchronous original render. Restore exact own/inherited descriptors.
    function auditDraws(shot){
      const gl=shot.gl,entries=[];let open=true,primitive=null;
      const same=(a,b)=>a===undefined?b===undefined:!!b&&Reflect.ownKeys(a).length===Reflect.ownKeys(b).length&&
        Reflect.ownKeys(a).every(k=>a[k]===b[k]);
      function restore(){
        open=false;primitive=null;let ok=true;
        for(const {obj,name,own,original} of entries.slice().reverse()){
          try{if(own)Object.defineProperty(obj,name,own);else if(!Reflect.deleteProperty(obj,name))ok=false;
            if(!same(own,Object.getOwnPropertyDescriptor(obj,name))||obj[name]!==original)ok=false;
          }catch(_){ok=false;}
        }
        if(!ok)drawAuditBroken=true;
        return ok;
      }
      function borrow(obj,name,make){
        const own=Object.getOwnPropertyDescriptor(obj,name),original=obj[name];
        if(typeof original!=='function')throw Error('draw audit unavailable');
        const wrap=make(original);entries.push({obj,name,own,original,wrap});
        const desc=own&&Object.hasOwn(own,'value')?{...own,value:wrap}:{value:wrap,writable:true,enumerable:own?.enumerable??false,configurable:true};
        Object.defineProperty(obj,name,desc);
        if(obj[name]!==wrap||Object.getOwnPropertyDescriptor(obj,name)?.value!==wrap)throw Error('draw audit unavailable');
      }
      try{
        for(const name of ['drawArrays','drawElements'])borrow(gl,name,original=>function(...args){
          const t=open?primitive:null;let completed=false;
          if(t){
            t.primitives++;
            try{
              const a=controls.get(t.part),idx=a.index,type=idx&&({1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[idx.array.BYTES_PER_ELEMENT]);
              if(this!==gl||args[0]!==gl.TRIANGLES||!intact(t.part,t.g,t.m)||!belongs(shot,renderer,scene,cam)||
                !fullSurface(gl,shot.buffer,true)||!(idx?name==='drawElements'&&args.length===4&&args[1]===a.count&&type!==undefined&&args[2]===type&&args[3]===0:
                name==='drawArrays'&&args.length===3&&args[1]===0&&args[2]===a.count))t.bad=true;
            }catch(_){t.bad=true;}
          }
          try{const out=Reflect.apply(original,this,args);completed=true;return out;}
          finally{if(t){if(completed)t.completed++;else t.bad=true;}}
        });
        borrow(renderer,'renderBufferDirect',original=>function(c,s,g,m,part,group){
          if(!open)return Reflect.apply(original,this,arguments);
          const previous=primitive,t=shot.open;primitive=null;
          if(t){
            if(this===renderer&&t.part===part&&t.g===g&&t.m===m&&group==null&&belongs(shot,this,s,c)&&intact(part,g,m)&&!previous){
              t.direct++;primitive=t;
            }else t.bad=true;
          }else if(controls.has(part))shot.parts.delete(part);
          try{return Reflect.apply(original,this,arguments);}
          finally{primitive=previous;}
        });
        return {restore,intact:()=>entries.every(t=>t.obj[t.name]===t.wrap&&Object.getOwnPropertyDescriptor(t.obj,t.name)?.value===t.wrap)};
      }catch(_){restore();return null;}
    }
    function dialSurface(){
      const rect=canvas.getBoundingClientRect?.(),gl=renderer.getContext?.();
      if(!rect||![rect.left,rect.top,rect.width,rect.height].every(Number.isFinite)||rect.width<1||rect.height<1||
        canvas.hidden||root.document.hidden||root.document.hasFocus?.()===false||!gl||gl.canvas!==canvas||gl.isContextLost?.()||
        !(gl.drawingBufferWidth>1&&gl.drawingBufferHeight>1))return null;
      return {rect:[rect.left,rect.top,rect.width,rect.height],gl,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
    }
    function retireDial(){dialFitted=null;}
    function dialCurrent(expectedView){
      const p=dialFitted,c=dialSurface(),info=renderer.info?.render;
      return p&&c&&p.gl===c.gl&&equalArray(p.rect,c.rect)&&equalArray(p.buffer,c.buffer)&&
        p.frame===info?.frame&&info.triangles>0&&(expectedView===undefined||expectedView===p.view)&&
        equalArray(p.pose,cam.matrixWorld.elements)&&equalArray(p.projection,cam.projectionMatrix.elements);
    }
    // Share the submitted-frame receipt, never the coordinates of a past frame.
    function terminalAt(x,y,expectedView,near=null){
      const r=canvas.getBoundingClientRect?.();
      if(dead||!dialCurrent(expectedView)||dialFitted.terminal!==near||!r||
          !Number.isFinite(x)||!Number.isFinite(y)||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return null;
      point2.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);dialRay.setFromCamera(point2,cam);
      if(captions.visible&&dialRay.intersectObjects(captions.children,false).some(hit=>{
        const tex=hit.object.material?.map,img=tex?.image,uv=hit.uv;
        if(!img||!uv)return true;
        // The existing caption card is opaque except for its clear outer margin.
        const ix=clamp(Math.floor(uv.x*img.width),0,img.width-1),iy=clamp(Math.floor((tex.flipY?1-uv.y:uv.y)*img.height),0,img.height-1);
        return img.getContext('2d').getImageData(ix,iy,1,1).data[3]>0;
      }))return null;
      if(!rigSolids.length)rig.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.material.transparent&&o.renderOrder>=0)rigSolids.push(o);});
      const first=dialRay.intersectObjects(rigSolids,false).find(hit=>{
        for(let e=hit.object;e;e=e.parent)if(!e.visible)return false;
        return hit.object.material?.visible!==false;
      });
      if(!wasDrawn(first?.object))return null;
      return poleFaces.find(p=>p.mark===first.object)?.key??null;
    }
    // A short click on the actual visible graduated area, not the housing
    // or a halo. Only the explicit coarse .2 V physical detents are set;
    // the original exact slider and value fields remain the primary precision input.
    function biasPoint(x,y,expectedView,near=null){
      const r=canvas.getBoundingClientRect?.();
      if(dead||expectedView==='dial'||(near!==null&&near!=='collector-front')||
         !dialCurrent(expectedView)||dialFitted.terminal!==near||!r||
         ![x,y].every(Number.isFinite)||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height||
         ![biasFace,biasGrip,biasHand,setDisplay].every(wasDrawn)||biasFace.material.map!==biasInk||setDisplay.material.map!==setInk)return null;
      point2.set((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height);
      dialRay.setFromCamera(point2,cam);
      if(captions.visible&&dialRay.intersectObjects(captions.children,false).length)return null;
      if(!rigSolids.length)rig.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.material.transparent&&o.renderOrder>=0)rigSolids.push(o);});
      const hit=dialRay.intersectObjects(rigSolids,false).find(h=>{
        for(let p=h.object;p;p=p.parent)if(!p.visible)return false;return h.object.material?.visible!==false;
      });
      if(hit?.object!==biasFace||!wasDrawn(biasFace))return null;
      const inv=new T.Matrix4().copy(dialC.matrixWorld).invert(),dir=dialRay.ray.direction.clone().transformDirection(inv),
        point=hit.point.clone().applyMatrix4(inv),rad=Math.hypot(point.x,point.y),angle=Math.atan2(point.x,point.y);
      if(dir.z>=-.18||rad<.150||rad>biasR-.004||angle<biasStart-.022||angle>biasStart+biasSweep+.022)return null;
      const value=Math.round(15*clamp((angle-biasStart)/biasSweep,0,1))/5;
      return {value,angle,rect:[r.left,r.top,r.width,r.height]};
    }
    function frequencyPoint(x,y,initial=false,planeY=dialFaceY-.001,expectedView){
      const b=canvas.getBoundingClientRect?.();
      if(dead||!dialCurrent(expectedView)||dialFitted.terminal||!wasDrawn(freqFace)||!wasDrawn(hand)||!b||b.width<1||b.height<1||!Number.isFinite(x)||!Number.isFinite(y)||
        x<b.left||y<b.top||x>b.left+b.width||y>b.top+b.height)return null;
      point2.set((x-b.left)*2/b.width-1,1-(y-b.top)*2/b.height);
      dialRay.setFromCamera(point2,cam);
      lampInverse.copy(emitter.matrixWorld).invert();localRay.copy(dialRay.ray).applyMatrix4(lampInverse);
      if(localRay.direction.y<.18)return null;
      let onScale=false;
      if(initial){
        // Screen-space caption plates are opaque to interaction as well as
        // to the eye. The same ray is cast against the actual camera sprites.
        if(captions.visible&&dialRay.intersectObjects(captions.children,false).length)return null;
        if(!rigSolids.length)rig.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.material.transparent&&o.renderOrder>=0)rigSolids.push(o);});
        const first=dialRay.intersectObjects(rigSolids,false)[0],obj=first?.object;
        if(!wasDrawn(obj))return null;
        onScale=obj===freqFace;
        if(!onScale&&obj.parent!==rotor)return null;
        if(!onScale)planeY=dialFaceY-.138;
      }
      const t=(planeY-localRay.origin.y)/localRay.direction.y;if(t<=0)return null;
      const local=localRay.at(t,samplePt),r=Math.hypot(local.x,local.z);
      if(r<.14||r>(initial?1.04:1.85))return null;
      const a=Math.atan2(local.x,local.z);
      if(initial&&onScale&&(a<nuStart-.018||a>nuStart+nuSweep+.018))return null;
      return {angle:a,onScale,planeY,rect:[b.left,b.top,b.width,b.height]};
    }
    for(let i=0;i<8;i++){
      const a=i*TAU/8,q=orb(emitter,.064,nickel,.562*Math.cos(a),-.091,.562*Math.sin(a));q.scale.y=.023;
    }
    // Bound the real back dial at every camera pose, rather than letting
    // a caption or the viewport edge clip its lowest graduations at the top pole.
    const rimX=new T.Vector3(1,0,0).applyQuaternion(emitter.quaternion),
      rimZ=new T.Vector3(0,0,1).applyQuaternion(emitter.quaternion),
      dialEnvelopes=[[-1.62,.941],[-1.675,.914],[-1.812,.708]].map(([y,r])=>[
        new T.Vector3(0,y,0).applyQuaternion(emitter.quaternion).add(emitter.position),r]);
    // Approximate display hues only. Invisible bands keep the original
    // neutral diagram material. No monitor can reproduce monochromatic light.
    const displayHues=[[380,0x7953ac],[430,0x724dbd],[460,0x466ed1],[490,0x309ea8],
      [520,0x4c9860],[555,0x86a337],[580,0xceae32],[600,0xe39a36],
      [640,0xc5543c],[700,0x9d4b45],[780,0x875854]].map(([nm,c])=>[nm,new T.Color(c)]);
    function visibleHue(nm){
      const j=displayHues.findIndex(entry=>entry[0]>=nm);
      if(j<=0)return lensOn.color.copy(displayHues[j===0?0:displayHues.length-1][1]);
      const [a,x]=displayHues[j-1],[b,y]=displayHues[j];
      return lensOn.color.lerpColors(x,y,(nm-a)/(b-a));
    }
    // The stand keys into the rear housing in lamp coordinates; it does
    // not hang short of the body or run in front of the source window.
    const holderSeat=new T.Vector3(.032,-1.10,.522).applyQuaternion(emitter.quaternion).add(emitter.position);
    const supportU=cable(fixtures,[[-5.57,-2.69,-.98],[-6.18,.66,-.98],[-6.2,4.56,-.68],[-5.86,4.91,.38],holderSeat.toArray()],.107,nickel,36);
    supportU.name='virtual-source-holder';
    const o=new T.Object3D(),W0=new T.Vector3(),W1=new T.Vector3(),V=new T.Vector3();
    function inst(parent,geo,m,count,name,renderOrder){
      const n=keep(add(parent,new T.InstancedMesh(geo,m,count)));n.name=name;n.count=0;n.frustumCulled=false;n.renderOrder=renderOrder;
      n.boundingSphere=new T.Sphere(new T.Vector3(0,0,0),22);return n;
    }
    const Pbeam=inst(photons,lightBit,lightTint,NP,'photon-guide-strands',6),
      Phead=inst(photons,arrowBit,lightTint,NP,'photon-guide-tips',7),
      Epath=inst(electrons,tubeBit,goodInk,NE*NS*2,'electron-track-segments',8),
      Ehead=inst(electrons,arrowBit,goodInk,NE,'electron-direction-tips',8),
      Econtact=inst(electrons,arrowBit,goodInk,NE,'electron-contact-segments',8),
      Emark=inst(electrons,exposedDot,goodDot,NE,'emission-origin-symbols',10),
      Pflight=inst(photons,S,lightTint,NP,'photon-motion-symbols',8),
      Eflight=inst(electrons,S,goodDot,NE,'electron-motion-symbols',10);
    let opticalPaths=[],representativePaths=[];
    function bar(n,i,p,q,r){
      V.subVectors(q,p);const l=V.length();
      o.position.copy(p).addScaledVector(V,.5);o.scale.set(r,l,r);
      if(l>1e-8)o.quaternion.setFromUnitVectors(UP,V.multiplyScalar(1/l));else o.quaternion.identity();
      o.updateMatrix();n.setMatrixAt(i,o.matrix);
    }
    function spot(n,i,p,r){
      o.position.copy(p);o.scale.setScalar(r);o.quaternion.identity();
      o.updateMatrix();n.setMatrixAt(i,o.matrix);
    }
    const normA=new T.Vector3().crossVectors(towards,UP).normalize(),normB=new T.Vector3().crossVectors(towards,normA).normalize();
    cathode.updateWorldMatrix(true,false);
    lens.updateWorldMatrix(true,false);
    // Source starts must be on the outward face of the actual opaque
    // virtual window, not in its disk. The same ideal incoming axis and
    // exact cathode hit remain unchanged. Use the finite guide's widest
    // illustrative radius to keep its entire oblique base outside.
    lens.geometry.computeBoundingBox();
    const sourceFront=lens.localToWorld(new T.Vector3(0,lens.geometry.boundingBox.max.y,0)),
      sourceNormal=UP.clone().transformDirection(lens.matrixWorld),
      sourceClearance=.0005,sourceGuideRadius=.018,sourceRay=new T.Raycaster();
    const incomingRay=new T.Raycaster(),lightAim=Array.from({length:NP},(_,i)=>{
      const s=(i===0?0:Math.sqrt(i/(NP-1)))*.33,a=i*2.39996323,c=s*Math.cos(a),d=s*Math.sin(a),
        start=origin.clone().addScaledVector(normA,c).addScaledVector(normB,d),
        end=strike.clone().addScaledVector(normA,c).addScaledVector(normB,d);
      end.x=cathodeFace(Math.hypot(end.y,end.z))+.012;
      const direction=end.clone().sub(start).normalize();
      incomingRay.set(start,direction);
      const contact=incomingRay.intersectObject(cathode,false)[0];
      // Same illustrative direction and source; taper the final mesh
      // rather than letting its oblique tube cap cut through the cathode.
      if(contact)end.copy(contact.point).addScaledVector(direction,-.002);
      const approach=direction.dot(sourceNormal);
      sourceRay.set(start.clone().addScaledVector(direction,.12),direction.clone().negate());
      sourceRay.near=0;sourceRay.far=.24;
      const windowHit=sourceRay.intersectObject(lens,false)[0];
      // The radial field fits well inside the real flat cap. Its exact
      // face plane also covers a floating-point hit on a shared triangle edge.
      const exit=windowHit?.point??start.clone().addScaledVector(direction,
        sourceFront.clone().sub(start).dot(sourceNormal)/approach);
      const guard=sourceGuideRadius*Math.sqrt(Math.max(0,1-approach*approach));
      start.copy(exit).addScaledVector(direction,(sourceClearance+guard)/approach);
      return [start,end,contact?.point??end,exit];
    });
    function setPhotons(q,show,band){
      const n=show&&q.hasLight?Math.max(1,Math.round(NP*q.params.flux*.01)):0;
      const m=band==='illustrative'?lightTint:invisibleTint;
      Pbeam.material=Phead.material=Pflight.material=m;
      Pbeam.count=Phead.count=n;photons.visible=n>0;opticalPaths=lightAim.slice(0,n);
      photons.userData={count:n,representedFlux:q.params.flux,band,invisible:band!=='illustrative',beamIsSymbol:true};
      for(let i=0;i<n;i++){
        const [start,end]=opticalPaths[i];
        bar(Pbeam,i,start,end,band==='illustrative'?.017:.018);
        const p0=end.clone().lerp(start,.31),q0=p0.clone().addScaledVector(end.clone().sub(start).normalize(),.178);
        bar(Phead,i,p0,q0,.061);
      }
      Pbeam.instanceMatrix.needsUpdate=Phead.instanceMatrix.needsUpdate=true;
    }
    // A guide and its icon have finite thickness even though the model's
    // tracks meet ideal interfaces as lines. Keep their drawn hulls in the gap.
    const visualClearance=.0005,flightRadius=.078;
    function guideRadius(a,b,r,margin=visualClearance){
      const surface=cathodeFace(Math.max(Math.hypot(a.y,a.z),Math.hypot(b.y,b.z)));
      // The steepest radial slope of this machined face is under 1/4.
      return Math.max(0,Math.min(r,(Math.min(a.x,b.x)-surface-margin)/1.25,
        RING-Math.max(a.x,b.x)-margin));
    }
    function setE(q,show){
      const caught=q.collected===true,can=show&&q.emitted===true,k=q.kMax??0,volt=q.params.reverseVoltage;
      const n=can?Math.max(1,Math.round(NE*q.params.flux*.01)):0;
      // Normalize the axial transit time in a uniform retarding field.
      // The transverse offsets only separate schematic paths. The core's
      // exact comparison alone decides which trajectories reach the ring.
      const finalSpeed=caught&&k>0?Math.sqrt(clamp(1-volt/k,0,1)):0;
      const decision=caught?'collector':'returned',lim=caught?1:(volt>0?clamp(k/volt,0,1):0),
        fraction=caught?1:Math.min(.991,lim),tiny=!caught&&(RING-CATH)*fraction<.166;
      Epath.material=Ehead.material=Econtact.material=caught?goodInk:returnInk;
      Emark.material=Eflight.material=caught?goodDot:badDot;representativePaths=[];
      electrons.visible=n>0;Emark.count=n;Econtact.count=tiny?0:n;
      let used=0,tips=0,sampleRoutes=[];
      for(let i=0;i<n;i++){
        // NP >= NE at the same flux. Sample from the actual light hits,
        // not the visibility-filtered paths: hiding the beam cannot move them.
        const hit=lightAim[i][2],phi=(i-4.5)*.237+(-.38),
          yy=hit.y,zz=hit.z,x=hit.x+.013,
          ca=new T.Vector3(x,yy,zz),reach=x+(RING-x)*fraction,
          turn=new T.Vector3(reach,yy+.19,zz+.03);
        spot(Emark,i,ca,.083);
        if(tiny)continue;
        const ri=1.15+.19*(i%4)/3,endY=ri*Math.sin(phi),endZ=ri*Math.cos(phi);
        const path=[];
        if(caught){
          for(let j=0;j<=NS;j++){
            const t=j/NS,arch=Math.sin(t*PI)*.15;
            const axial=t*(2-(1-finalSpeed)*t)/(1+finalSpeed);
            path.push(new T.Vector3(x+(RING-x)*axial,yy*(1-t)+endY*t+arch,zz*(1-t)+endZ*t+arch*.40));
          }
        }else{
          for(let j=0;j<=NS;j++){
            const t=j/NS;
            path.push(new T.Vector3(x+(reach-x)*t*(2-t),yy+.19*t,zz+.03*t));
          }
          for(let j=1;j<=NS;j++){
            const t=j/NS,y=turn.y+.21*t,z=turn.z-.18*t;
            // Points return to the curved surface at their actual landing
            // radius, not to the x value of a different point of the metal.
            const landing=cathodeFace(Math.hypot(y,z))+.001;
            path.push(new T.Vector3(landing+(reach-landing)*(1-t*t),y,z));
          }
        }
        const width=i===0?.030:.022;
        for(let j=1;j<path.length-1;j++){
          const a=path[j-1],b=path[j];
          bar(Epath,used++,a,b,guideRadius(a,b,width));
        }
        const penultimate=path.at(-2),landing=path.at(-1);
        // The solid cap tapers to the original exact interface endpoint.
        bar(Econtact,i,penultimate,landing,guideRadius(penultimate,penultimate,width));
        const a=path[Math.floor(path.length*(caught?.68:.80))],b=path[Math.min(path.length-1,Math.floor(path.length*(caught?.68:.80))+1)],
          u=b.clone().sub(a).normalize(),tail=a.clone().addScaledVector(u,-.078),
          point=a.clone().addScaledVector(u,.084),r=guideRadius(tail,point,.064);
        if(r>.001)bar(Ehead,tips++,tail,point,r);
        representativePaths.push(path);
        sampleRoutes.push({first:ca.toArray(),furthestX:reach,last:path.at(-1).toArray(),collected:caught});
      }
      Epath.count=used;Ehead.count=tips;
      electrons.userData={emitted:q.emitted,collected:caught,visibleSymbols:n,
        outcome:q.emitted?decision:'none',maximumK:k===0?q.kMax:k,repeatFluxOnly:q.params.flux,falseCurrentReading:false,
        visibleReturnTooShort:n>0&&tiny,paths:sampleRoutes,modelUniformRetardingIllustration:true,stoppingRelation:q.stoppingRelation};
      Epath.instanceMatrix.needsUpdate=Ehead.instanceMatrix.needsUpdate=Econtact.instanceMatrix.needsUpdate=Emark.instanceMatrix.needsUpdate=true;
    }
    function visualMotion(ms){
      const on=Number.isFinite(ms)&&ms>=0;
      Pflight.count=on?opticalPaths.length:0;Eflight.count=on?representativePaths.length:0;
      if(!on)return;
      for(let i=0;i<opticalPaths.length;i++){
        const path=opticalPaths[i],t=(ms/1760+i*.117)%1;
        W0.copy(path[0]).lerp(path[1],t);
        // A moving marker is only a symbol of arrival. Taper its visible
        // hull just before absorption, so the real cathode never clips
        // through the glyph. Keep its centre on the exact original ray.
        // This moving glyph grows out of the real opaque window. Its
        // centre follows the very same incident axis; only the symbol's
        // finite outline shrinks until it is wholly outside the front face.
        const sourceGap=W1.copy(W0).sub(path[3]).dot(sourceNormal)-sourceClearance;
        spot(Pflight,i,W0,Math.min(guideRadius(W0,W0,.048),Math.max(0,sourceGap)));
      }
      for(let i=0;i<representativePaths.length;i++){
        const path=representativePaths[i],m=(path.length-1)*((ms/2510+i*.121)%1),j=Math.floor(m);
        W0.copy(path[j]).lerp(path[Math.min(path.length-1,j+1)],m-j);
        // Keep the centre on this collected or returning trajectory, even
        // at the electrodes. Only its illustrative radius tapers; moving
        // the centre away makes collection and near-stopping look identical.
        spot(Eflight,i,W0,guideRadius(W0,W0,flightRadius));
      }
      Pflight.instanceMatrix.needsUpdate=true;Eflight.instanceMatrix.needsUpdate=true;
    }
    function card(name){
      const map=tex(526,182),n=add(captions,new T.Sprite(keep(new T.SpriteMaterial({map,transparent:true,depthWrite:false,depthTest:false}))));
      n.name=name;n.renderOrder=111;return {map,n};
    }
    const chart=card('emission-state-card'),lightCard=card('light-band-card');
    function print(node,title,details,accent){
      const c=node.map.image.getContext('2d'),w=node.map.image.width,h=node.map.image.height;
      c.fillStyle='#f7f9ec';c.fillRect(1,1,w-2,h-2);c.strokeStyle=accent;c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);
      c.fillStyle=accent;c.fillRect(24,34,7,h-68);
      word(c,title,w*.529,h*.359,60,accent,w*.858);
      word(c,details,w*.523,h*.767,40,'#416767',w*.86);
      node.map.needsUpdate=true;
    }
    const cameraU=new T.Vector3(),cameraV=new T.Vector3();
    const aim=[0,.88,0],shift=new T.Vector3(),tail=new T.Vector3(),towardView=new T.Vector3();
    let w=1,h=1,pixel=0,dead=false,last=null,oldPhotons=null,oldElectrons=null,previousCard=null,previousBand=null;
    function fit(o){
      const c=o.camera??{},aspect=w/h;
      const terminal=o.terminalPlate&&poleFaces.find(p=>p.key===o.terminalPlate);
      if(terminal){
        // Inspect this same engraving with its feedthrough, neck and supporting shoe.
        // No duplicate text, no change to the apparatus, circuit or particle state.
        const mark=terminal.mark,centre=mark.getWorldPosition(new T.Vector3());
        centre.x-=Math.sign(centre.x)*.72;centre.y+=1.46;
        const normal=new T.Vector3(0,0,1).transformDirection(mark.matrixWorld);
        cam.position.copy(centre).addScaledVector(normal,52);cam.up.set(0,1,0);cam.lookAt(centre);cam.updateMatrixWorld(true);
        const F=Math.max(1.98,2.32/aspect);
        cam.top=F;cam.bottom=-F;cam.left=-F*aspect;cam.right=F*aspect;cam.updateProjectionMatrix();
        captions.visible=false;shade.visible=false;return;
      }
      if(o.view==='dial'){
        // Look squarely at the existing engraved face of the actual lamp.
        // No duplicate dial, texture overlay or alternate apparatus.
        const centre=freqFace.getWorldPosition(new T.Vector3()),n=new T.Vector3(0,0,1).transformDirection(freqFace.matrixWorld),
          up=new T.Vector3(0,1,0).transformDirection(freqFace.matrixWorld);
        cam.position.copy(centre).addScaledVector(n,52);cam.up.copy(up);cam.lookAt(centre);cam.updateMatrixWorld(true);
        const F=Math.max(1.02,1.02/aspect);
        cam.top=F;cam.bottom=-F;cam.left=-F*aspect;cam.right=F*aspect;cam.updateProjectionMatrix();
        captions.visible=false;shade.visible=false;
        return;
      }
      if(o.view==='top'){cam.position.set(0,aim[1]+52,0);cam.up.set(0,0,-1);}
      else if(o.view==='front'||o.view==='side'){cam.position.set(0,aim[1],52);cam.up.set(0,1,0);}
      else{
        const n=O.pose({azimuth:finite(c.azimuth,defaults.azimuth),elevation:finite(c.elevation,defaults.elevation)},aim,52);
        cam.position.set(...n.position);cam.up.set(...n.up);
      }
      cam.lookAt(...aim);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements;
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      function box(xx,yy,zz){
        for(const x of xx)for(const y of yy)for(const z of zz){
          const u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13];
          l=Math.min(l,u);r=Math.max(r,u);b=Math.min(b,v);t=Math.max(t,v);
        }
      }
      box([-6.45,6.45],[-3.15,2.35],[-2.34,2.34]);
      box([-6.32,-2.09],[2.82,5.20],[-1.37,3.74]);
      box([-6.47,-5.15],[-3.15,4.98],[-1.25,-.62]);
      cameraU.set(m[0],m[4],m[8]);cameraV.set(m[1],m[5],m[9]);
      for(const [center,rad] of dialEnvelopes){
        const u=center.dot(cameraU)+m[12],v=center.dot(cameraV)+m[13],
          hu=rad*Math.hypot(rimX.dot(cameraU),rimZ.dot(cameraU)),hv=rad*Math.hypot(rimX.dot(cameraV),rimZ.dot(cameraV));
        l=Math.min(l,u-hu);r=Math.max(r,u+hu);b=Math.min(b,v-hv);t=Math.max(t,v+hv);
      }
      const cardW=Math.min(w*.427,237),cardH=Math.min(h*.152,cardW*.345),top=w<480?13:20,bottom=cardH+23,
        W=Math.max(w*.89,w-(w<470?24:53)),H=Math.max(h*.63,h-bottom-top),zoom=clamp(finite(c.zoom,1),.73,2.55),
        base=Math.max((r-l)*h/(2*W),(t-b)*h/(2*H),4.5),
        safety=Math.max((r-l)*h/(2*Math.max(w*.94,w-11)),(t-b)*h/(2*(H+8)),4.1),
        F=c.allowCrop===true?base/zoom:Math.max(safety,base/zoom),
        x=(l+r)*.5,y=(b+t)*.5-(bottom-top)*F/h;
      shift.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);cam.position.add(shift);cam.updateMatrixWorld(true);
      cam.top=F;cam.bottom=-F;cam.left=-F*aspect;cam.right=F*aspect;cam.updateProjectionMatrix();cam.getWorldDirection(towardView);
      shade.visible=towardView.y<-.041;
      // A deliberate close crop can place an electrode under the opaque,
      // camera-facing cards. The original panel already carries the model
      // readings; during inspection keep the real tube and traces unobstructed.
      // Retain the same projection and automatically return the captions when
      // the viewer zooms back out.
      captions.visible=!(c.allowCrop===true&&zoom>1);
      const z=2*F/h,yb=(F-(b-y))/z,row=clamp(yb+cardH*.5+9,h*.55,h-cardH*.5-8),xx=Math.min(w*.25,(w-cardW)*.5-8);
      for(const [i,x0] of [lightCard,chart].entries()){
        tail.set((i?1:-1)*xx*z,F-row*z,-9).applyMatrix4(cam.matrixWorld);
        x0.n.position.copy(tail);x0.n.scale.set(cardW*z,cardH*z,1);
      }
    }
    function render(o={}){
      retireDial();
      const q=o.solution??o.snapshot;
      if(dead||q?.ok!==true||!q.params)return;
      const W=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,H=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,
        d=Math.min(root.devicePixelRatio||1,W>=850?1.45:1.65);
      if(W!==w||H!==h||d!==pixel){w=W;h=H;pixel=d;renderer.setPixelRatio(d);renderer.setSize(W,H,false);}
      const showP=o.showPhotons!==false,showE=o.showElectrons!==false,nm=q.wavelengthNm??299792.458/q.params.frequency,band=lightBand(nm);
      if(last!==q||oldPhotons!==showP)setPhotons(q,showP,band);
      if(last!==q||oldElectrons!==showE)setE(q,showE);
      if(last!==q){
        // The knob sets a nonnegative retarding magnitude. An electron
        // loses energy going to the lower-potential collector; the signs
        // describe a difference, not a connection to a ground.
        rotor.rotation.y=frequencyAngle(q.params.frequency);
        setBias(q);
        if(band==='illustrative')lightTint.color.copy(visibleHue(nm));
        const biased=q.params.reverseVoltage>0;
        for(const {mark,neutral,retarding,sign} of poleFaces){
          mark.material=biased?retarding:neutral;
          mark.userData.relativeBias=biased?sign:0;
        }
      }
      visualMotion(o.elapsedMs);
      const title=q.stoppingRelation==='equal'?'恰好遏止 · 未收集':labels[q.status]??'理想光电效应',text=readableK(q.kMax);
      const k2=title+'|'+text;
      if(k2!==previousCard){previousCard=k2;print(chart,title,text||'光电子路径为示意',q.status==='emitted-blocked'?'#90583c':'#2f726e');}
      const s=band==='uv'?'紫外不可见':band==='ir'?'红外不可见':'虚拟光束';
      const rounded=Number(q.params.frequency.toFixed(2));
      const freqText=(String(rounded)!==String(q.paramsExact?.frequency??q.params.frequency)?'约 ':'')+rounded+' THz';
      const line=freqText+(q.hasLight?' · 示意':' · 无照射'),k=s+'|'+line;
      if(k!==previousBand){previousBand=k;print(lightCard,s,line,'#59766d');}
      lens.material=!q.hasLight?lensOff:band==='illustrative'?lensOn:lensGhost;
      chart.n.userData={status:q.status,caption:title,kMax:q.kMax,notAMeasuredCurrent:true};
      lightCard.n.userData={band,caption:s,frequencyReadout:freqText,wavelengthNm:nm,hasLight:q.hasLight,unrealColors:true};
      scene.userData={virtualOnly:true,currentIsNotRead:true,status:q.status,noRealVoltageDesign:true,noRealRadiation:true};
      last=q;oldPhotons=showP;oldElectrons=showE;
      fit(o);
      const before=renderer.info?.render?.frame,host=dialSurface();
      const shot=host&&!drawAuditBroken&&Number.isFinite(before)?{...host,frame:before+1,pose:cam.matrixWorld.elements.slice(),
        projection:cam.projectionMatrix.elements.slice(),parts:new Map(),seen:new Set(),open:null,ended:false}:null;
      const audit=shot?auditDraws(shot):null,oldEnd=scene.onAfterRender;
      let verified=false,restored=false;
      if(audit){
        submitting=shot;
        scene.onAfterRender=function(r,s,c){
          if(belongs(shot,r,s,c)&&!shot.open&&fullSurface(shot.gl,shot.buffer))shot.ended=true;
          oldEnd?.apply(this,arguments);
        };
      }
      try{renderer.render(scene,cam);verified=audit?.intact()===true;}
      finally{submitting=null;scene.onAfterRender=oldEnd;restored=audit?.restore()===true;}
      const actual=dialSurface(),info=renderer.info?.render;
      if(verified&&restored&&shot.ended&&actual&&host.gl===actual.gl&&equalArray(host.rect,actual.rect)&&equalArray(host.buffer,actual.buffer)&&
        info?.frame===shot.frame&&info.triangles>0&&sameView(shot)){
        dialFitted={...actual,frame:info.frame,view:o.view,terminal:o.terminalPlate??null,pose:shot.pose,projection:shot.projection,parts:shot.parts};
      }
    }
    function destroy(){
      if(dead)return;dead=true;owned.forEach(x=>x.dispose());owned.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=old??'';
    }
    return Object.freeze({render,destroy,frequencyPoint,biasPoint,retireDial,terminalAt});
  }
  return Object.freeze({create,defaults,lightBand,cathodeFace,cathodeX:CATH,collectorX:RING});
});
