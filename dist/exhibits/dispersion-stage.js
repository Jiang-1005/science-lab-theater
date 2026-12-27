/* Model-optics color dispersion. One scene unit is 25 mm. All traced
 * centre lines lie in XY. The prism, stands and same translated finite
 * detector have texture and real depth. No measured light power or speed. */
((root,factory)=>{
  const cjs=typeof module==='object'&&module.exports;
  const api=factory(root,cjs?require('./dispersion-core.js'):root.DispersionCore);
  if(cjs)module.exports=api;
  else root.DispersionStage=api;
})(globalThis,(root,C)=>{
  'use strict';
  const PI=Math.PI,TAU=PI*2,H=PI*.5,MM=25,THICK=.83;
  const defaults=Object.freeze({azimuth:345,elevation:19,zoom:1});
  const fallbackTri=[[0,2.05],[-3.3/Math.sqrt(3),-1.25],[3.3/Math.sqrt(3),-1.25]];
  const fallbackScreen={center:[4.9,-3.95],normal:[Math.cos(40*PI/180),-Math.sin(40*PI/180)],
    tangent:[Math.sin(40*PI/180),Math.cos(40*PI/180)],lo:-1.05,hi:2.65,z:.77,widthMM:92.5};
  const finite=(n,d)=>Number.isFinite(n)?n:d,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const vector=v=>Array.isArray(v)&&v.length>=2&&Number.isFinite(v[0])&&Number.isFinite(v[1]);
  const bump=(a,b,t=1)=>[a[0]+b[0]*t,a[1]+b[1]*t];
  const unit=a=>{const d=Math.hypot(...a);return d>1e-15?a.map(q=>q/d):[1,0];};
  const delta=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
  const palette=[[400,0x6f32a2],[424,0x5e35ab],[460,0x3153bb],[487,0x127cae],[516,0x168171],
    [544,0x54802e],[568,0x929129],[590,0xb58922],[622,0xb96025],[650,0xb54035],[700,0xb13235]];
  function colorFor(w) {
    const j=Math.max(1,palette.findIndex(p=>p[0]>=w)),a=palette[j-1],b=palette[j],
      t=clamp((w-a[0])/(b[0]-a[0]),0,1);
    const c=(n,k)=>n>>k&255;
    return [16,8,0].reduce((n,k)=>n+(Math.round(c(a[1],k)+(c(b[1],k)-c(a[1],k))*t)<<k),0);
  }
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!canvas||!T||!C?.detectorSolids||!O?.pose||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});}catch(_){return null;}
    if(renderer.getContext?.()?.isContextLost?.()){renderer.dispose();return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xf1f6ed,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const old=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 44% 29%,#fffdf0 0%,#f0f6ea 57%,#e3eee9 100%)';
    const assets=new Set(),hold=o=>{assets.add(o);return o;};
    const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),up=V(0,1,0);
    const scene=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,.03,135);
    const at=(g,o,x=0,y=0,z=0)=>{g.add(o);o.position.set(x,y,z);return o;};
    const named=(g,n,x=0,y=0,z=0)=>{const o=at(g,new T.Group(),x,y,z);o.name=n;return o;};
    const m=(g,name,geo,mat,...p)=>{const o=at(g,new T.Mesh(geo,mat),...p);o.name=name;return o;};
    const f=(c,o={})=>hold(new T.MeshBasicMaterial({color:c,...o}));
    const mat=(c,o={})=>hold(new T.MeshPhongMaterial({color:c,shininess:46,specular:'#a8c5c0',...o}));
    const milk=mat('#ede8d7'),frameInk=mat('#47736e'),metal=mat('#8baaa3',{shininess:84,specular:'#c4ded5'}),
      enamel=mat('#668c84'),silver=mat('#d2dfd6',{shininess:95}),olive=mat('#6a8172'),
      gold=mat('#b88955',{shininess:90,specular:'#e2b988'}),
      shadowAccent=mat('#597666'),ringInk=mat('#77988c'),
      rubber=mat('#597267',{shininess:18}),darker=f('#324e4d');
    scene.add(new T.HemisphereLight(0xffffef,0xc1d7c8,1.53));
    at(scene,new T.DirectionalLight(0xfff3dd,1.36),-8,14,10);
    at(scene,new T.DirectionalLight(0xd4f2f3,.88),9,5,-10);
    at(scene,new T.DirectionalLight(0xe9ffed,.48),3,-9,5);
    const box=hold(new T.BoxGeometry()),plane=hold(new T.PlaneGeometry()),
      cyl=hold(new T.CylinderGeometry(1,1,1,20)),smallCyl=hold(new T.CylinderGeometry(1,1,1,9)),
      capRing=hold(new T.TorusGeometry(1,.060,9,56)),
      squarePulse=hold(new T.TorusGeometry(1,.12,7,4)),
      roundClock=hold(new T.TorusGeometry(1,.15,9,56)),diamondClock=hold(new T.TorusGeometry(1,.20,9,4));
    const rig=named(scene,'dispersion-optical-rig'), hardware=named(rig,'physical-optical-hardware'),
      prism=named(hardware,'prism'), light=named(hardware,'light-source'), sourceStand=named(hardware,'dispersion-lamp-stand'),
      screen=named(hardware,'screen'),
      rails=named(hardware,'screen-translation-guides'), currentRays=named(rig,'current-optical-paths'),
      normalGroup=named(rig,'optical-normal-guides'),ghost=named(rig,'reference-optical-paths'),
      pulseGroup=named(rig,'illustrative-path-cursors');
    function block(g,n,dx,dy,dz,material,x,y,z=0){
      const o=m(g,n,box,material,x,y,z);o.scale.set(dx,dy,dz);return o;
    }
    function plate(g,n,w,h,material,x,y,z=0){
      const o=m(g,n,plane,material,x,y,z);o.scale.set(w,h,1);return o;
    }
    function rod(g,n,r,len,material,x,y,z=0,axis='Y'){
      const o=m(g,n,cyl,material,x,y,z);o.scale.set(r,len,r);
      if(axis==='X')o.rotation.z=-H;else if(axis==='Z')o.rotation.x=H;return o;
    }
    function span(o,A,B,r){
      const d=V(...B).sub(V(...A)),mag=d.length();
      o.visible=mag>1e-10;
      if(o.visible){o.position.fromArray(A).addScaledVector(d,.50);o.quaternion.setFromUnitVectors(up,d.multiplyScalar(1/mag));o.scale.set(r,mag,r);}
      return o;
    }
    function beam(g,n,r,material,a,b){
      return span(m(g,n,smallCyl,material),a,b,r);
    }
    function texture(w,h,paint){
      const c=root.document.createElement('canvas');c.width=w;c.height=h;
      paint(c.getContext('2d'),w,h);
      const t=hold(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);
      return t;
    }
    function type(ctx,label,x,y,k,c){
      ctx.font='700 '+k+'px Arial, "Microsoft YaHei","Noto Sans CJK SC", sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=c;ctx.fillText(label,x,y);
    }
    const shadowTexture=texture(96,96,(c,w,h)=>{
      const d=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.5);
      for(const [x,s] of [[0,'rgba(69,105,89,.24)'],[.7,'rgba(75,101,86,.11)'],[1,'rgba(74,106,89,0)']])d.addColorStop(x,s);
      c.fillStyle=d;c.fillRect(0,0,w,h);
    });
    const shadowMat=f('#fff',{map:shadowTexture,transparent:true,opacity:.76,depthWrite:false}),
      prismShadowY=-1.91,prismShadow=plate(rig,'nonphysical-prism-contact-shadow',5.3,3.43,shadowMat,0,prismShadowY,0);
    prismShadow.rotation.x=-H;prismShadow.renderOrder=-23;prismShadow.userData.decoration=true;

    const glass=hold(new T.ShaderMaterial({
      side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,
      uniforms:{prismEdgePlanes:{value:[V(),V(),V()]},halfDepth:{value:THICK}},
      vertexShader:`
        varying vec3 pointIn;
        varying vec3 vn;
        varying float endFace;
        void main(){
          pointIn=position;vn=normalize(normalMatrix*normal);endFace=abs(normal.z);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 pointIn;
        varying vec3 vn;
        varying float endFace;
        uniform vec3 prismEdgePlanes[3];
        uniform float halfDepth;
        void main(){
          vec3 side=normalize(vn);
          float rim=pow(1.0-abs(side.z),2.1);
          float stripe=exp(-16.0*pow(pointIn.x-.47*pointIn.y+.41*side.x+.53,2.0));
          float shine=pow(abs(dot(side,normalize(vec3(.30,.66,.71)))),23.);
          vec3 tint=mix(vec3(.66,.64,.34),vec3(.21,.54,.53),.49+.26*rim);
          vec3 spec=vec3(1.0,.99,.88);
          // A narrow polished finish on the real glass surface, not a
          // separate rod, displaced face, or physical light/refraction model.
          vec3 d=vec3(dot(prismEdgePlanes[0].xy,pointIn.xy)+prismEdgePlanes[0].z,
                      dot(prismEdgePlanes[1].xy,pointIn.xy)+prismEdgePlanes[1].z,
                      dot(prismEdgePlanes[2].xy,pointIn.xy)+prismEdgePlanes[2].z);
          float nearest=min(d.x,min(d.y,d.z));
          float second=max(min(d.x,d.y),min(max(d.x,d.y),d.z));
          float sideEdge=min(halfDepth-abs(pointIn.z),second*1.154700538);
          float polished=1.0-smoothstep(.012,.072,max(0.0,mix(sideEdge,nearest,step(.5,endFace))));
          vec3 body=mix(tint,spec,.20+stripe*.59+shine*.21);
          float bodyAlpha=.092+rim*.15+shine*.07+stripe*.13;
          vec3 finish=mix(vec3(.085,.245,.238),spec,.11+shine*.14);
          gl_FragColor=vec4(mix(body,finish,polished*.91),mix(bodyAlpha,.72,polished));
          #include <colorspace_fragment>
        }`,
    }));
    function prismGeometry(points){
      const p=new T.Shape(points.map(p=>new T.Vector2(...p)));
      const g=hold(new T.ExtrudeGeometry(p,{depth:2*THICK,bevelEnabled:false,steps:1}));
      g.translate(0,0,-THICK);return g;
    }
    const crystal=m(prism,'equilateral-prism-glass',prismGeometry(fallbackTri),glass);
    crystal.renderOrder=18;
    const edges=named(prism,'polished-prism-rims');
    let prismSignature='';
    function positionCrystal(points){
      const next=points.map(p=>p.join(',')).join('|');
      if(prismSignature===next)return;
      prismSignature=next;
      const old=crystal.geometry;old.dispose();assets.delete(old);
      crystal.geometry=prismGeometry(points);
      crystal.userData={triangularSection:points,threePhysicallyPlanarSides:true,teachingGlass:true,notPowerMeasurement:true};
      // Derive the three inward distances from the exact original solver
      // planes. On the side faces skip their own distance (zero); the two
      // end planes and the other edges delimit the same closed crystal.
      const winding=Math.sign(points.reduce((s,p,i)=>{
        const b=points[(i+1)%3];return s+p[0]*b[1]-p[1]*b[0];
      },0));
      for(let i=0;i<3;i++){
        const [x,y]=points[i],[a,b]=points[(i+1)%3],l=Math.hypot(a-x,b-y);
        const nx=winding*(y-b)/l,ny=winding*(a-x)/l;
        glass.uniforms.prismEdgePlanes.value[i].set(nx,ny,-nx*x-ny*y);
      }
    }
    positionCrystal(fallbackTri);
    const footThreadY=-1.714,footThreadLength=.055,footDatum=footThreadY-footThreadLength*.5;
    // Flat soles extend the existing feet to the floor datum, not just to a
    // shadow. Leave the middle unobstructed for the original bottom view.
    const restProfile=[[0,prismShadowY],[.102,prismShadowY],[.113,prismShadowY+.013],
      [.113,footDatum-.025],[.105,footDatum-.008],[.102,footDatum],[0,footDatum]];
    const prismRest=hold(new T.LatheGeometry(restProfile.map(([r,y])=>new T.Vector2(r,y)),32));
    for(const z of [-.72,.72]){
      block(prism,'prism-cradle-lip',4.18,.116,.207,silver,0,-1.299,z);
      block(prism,'white-ceramic-prism-cradle',4.18,.155,.243,milk,0,-1.434,z);
      for(const x of [-1.28,1.29]){
        rod(prism,'detached-prism-foot',.20,.222,olive,x,-1.588,z);
        rod(prism,'prism-foot-thread',.084,footThreadLength,gold,x,footThreadY,z);
        m(prism,'physical-prism-flat-soled-foot',prismRest,rubber,x,0,z);
      }
    }
    for(const x of [-1.83,1.83])block(prism,'prism-underside-cross-tie',.169,.084,1.57,metal,x,-1.46,0);

    const lampBody=named(light,'white-light-emitter-housing');
    rod(lampBody,'ceramic-emitter-cylinder',.409,1.06,milk,-.606,0,0,'X');
    rod(lampBody,'light-source-back-cap',.432,.098,frameInk,-1.166,0,0,'X');
    rod(lampBody,'source-rubber-grip',.421,.48,shadowAccent,-.757,0,0,'X');
    for(let j=0;j<7;j++)rod(lampBody,'emitter-machined-ring',.429,.027,metal,-.522-j*.059,0,0,'X');
    rod(lampBody,'emission-collar',.430,.161,gold,-.137,0,0,'X');
    // A through-bore, not a solid cylinder: the rim can protrude 0.007
    // beyond the launch plane without hiding the luminous substrate at 0.
    const barrelSection=[[.259,-.095],[.322,-.095],[.333,-.084],[.333,-.005],
      [.321,.007],[.270,.007],[.259,-.004],[.259,-.095]];
    const port=m(lampBody,'source-port-dark-ring',hold(new T.LatheGeometry(
      barrelSection.map(([r,x])=>new T.Vector2(r,x)),64)),darker);
    port.rotation.z=-H;
    rod(lampBody,'actual-emitter-face',.254,.018,f('#fff0c5'),-.009,0,0,'X');
    const lampRing=m(lampBody,'source-front-bezel',capRing,silver,-.011,0,0);
    lampRing.rotation.y=H;lampRing.scale.setScalar(.290);
    // The lamp tilts about the collar's transverse pin. Its mount stays
    // upright: the post sets pivot height and the whole stand can be placed
    // sideways for the same prescribed incident-ray origin.
    const collarX=-.72,postX=.375,postZ=-.641,baseY=-4.158,
      footH=.068,deckH=.064,deckBottom=baseY+footH,deckTop=deckBottom+deckH,postTop=.445;
    function annulus(profile){
      return hold(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),36));
    }
    const clampRing=m(light,'source-housing-pivot-collar',annulus([
      [.417,-.088],[.473,-.088],[.488,-.066],[.488,.066],[.473,.088],[.417,.088],[.417,-.088],
    ]),metal,collarX,0,0);
    clampRing.rotation.z=-H;
    rod(light,'source-trunnion-pin',.109,.232,gold,collarX,0,-.534,'Z');

    // This small portable slab represents an actual horizontal mounting
    // surface, not a sprite under the lamp. Its flat top is the foot datum.
    const r=.088,xb=.39,zb=.746,slab=new T.Shape();
    slab.moveTo(-xb+r,-zb);slab.lineTo(xb-r,-zb);
    slab.quadraticCurveTo(xb,-zb,xb,-zb+r);slab.lineTo(xb,zb-r);
    slab.quadraticCurveTo(xb,zb,xb-r,zb);slab.lineTo(-xb+r,zb);
    slab.quadraticCurveTo(-xb,zb,-xb,zb-r);slab.lineTo(-xb,-zb+r);
    slab.quadraticCurveTo(-xb,-zb,-xb+r,-zb);
    const bevel=.013,slabThickness=.093,
      slabSolid=hold(new T.ExtrudeGeometry(slab,{depth:slabThickness,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:6}));
    slabSolid.rotateX(-H);slabSolid.translate(0,baseY-slabThickness-bevel,0);
    m(sourceStand,'physical-source-slab',slabSolid,milk,.578,0,-.051);
    // Seat the complete circular post socket on the existing deck. A
    // local rounded rear ear reaches its footprint without squaring off
    // the slab or changing the stand's existing outer footprint/datum.
    const deckCx=.578,deckCz=-.025,rear=-.702,
      earX=postX,earZ=-.635,earRx=.177,earRz=.175,
      earA=Math.asin((rear-earZ)/earRz),
      deckOutline=[[.195,.652],[.961,.652],[.961,rear]];
    for(let j=0;j<=96;j++){
      const a=earA+(-PI-2*earA)*j/96;
      deckOutline.push([earX+earRx*Math.cos(a),earZ+earRz*Math.sin(a)]);
    }
    deckOutline.push([.195,rear]);
    const deckShape=new T.Shape(deckOutline.map(([x,z])=>new T.Vector2(x-deckCx,deckCz-z))),
      deckSolid=hold(new T.ExtrudeGeometry(deckShape,{depth:deckH,bevelEnabled:false,steps:1}));
    deckSolid.rotateX(-H);deckSolid.translate(0,-deckH*.5,0);
    m(sourceStand,'source-stand-deck',deckSolid,enamel,deckCx,deckBottom+deckH*.5,deckCz);
    for(const x of [.331,.818])for(const z of [-.49,.49]){
      rod(sourceStand,'source-foot',.102,footH,rubber,x,baseY+footH*.5,z);
      rod(sourceStand,'source-deck-bolt',.045,.026,metal,x,deckTop+.010,z);
    }

    const socketH=.139;
    rod(sourceStand,'source-upright-socket',.169,socketH,frameInk,postX,deckTop+socketH*.5,postZ);
    const rodBottom=deckTop+socketH-.029;
    rod(sourceStand,'source-fixed-upright',.103,postTop-rodBottom,metal,postX,(rodBottom+postTop)*.5,postZ);
    rod(sourceStand,'source-upright-stop',.128,.067,frameInk,postX,postTop+.007,postZ);
    const slide=named(sourceStand,'source-height-slider');
    m(slide,'source-upright-sleeve',annulus([
      [.1045,-.121],[.160,-.121],[.177,-.098],[.177,.098],[.160,.121],[.1045,.121],[.1045,-.121],
    ]),enamel,postX,0,postZ);
    // Stand-local world units: keep the lamp-bearing end at x=.120.
    // The post end seats in the sleeve wall; it must stay outside the
    // .1045-radius slide bore, not occupy the same solid as the upright.
    const armLampEnd=.120,armPostEnd=postX-.120;
    block(slide,'source-pivot-arm',armPostEnd-armLampEnd,.167,.184,frameInk,
      (armLampEnd+armPostEnd)*.5,0,postZ);
    const pivotBearing=m(slide,'source-pin-bearing',annulus([
      [.114,-.0475],[.135,-.0475],[.135,.0475],[.114,.0475],[.114,-.0475],
    ]),metal,0,0,-.667);
    pivotBearing.rotation.x=H;
    rod(slide,'source-bearing-back-cap',.132,.014,metal,0,0,-.715,'Z');
    rod(slide,'source-bearing-bolt',.062,.036,gold,0,0,-.72,'Z');
    rod(slide,'source-height-lock',.069,.104,gold,postX,.001,postZ-.180,'Z');
    function alignLamp(a,d){
      const theta=Math.atan2(d[1],d[0]);
      light.position.set(...a,0);light.rotation.z=theta;
      sourceStand.position.x=a[0]+collarX*Math.cos(theta);
      slide.position.y=a[1]+collarX*Math.sin(theta);
    }

    const screenFace=plate(screen,'actual-receiving-surface',2*fallbackScreen.z,fallbackScreen.hi-fallbackScreen.lo,
      f('#fbf5e5'),0,(fallbackScreen.hi+fallbackScreen.lo)*.5,0);
    screenFace.rotation.y=-H;
    const rulerArt=texture(256,1024,(c,w,h)=>{
      // Artwork is drawn on a real moving substrate. The 0 tick sits at
      // the actual lower end; the final quarter-step is intentionally
      // present because the physical ruler is 92.5 mm.
      const t=c.createLinearGradient(0,0,w,h);
      t.addColorStop(0,'#f8f4dc');t.addColorStop(.6,'#f8faed');t.addColorStop(1,'#dce5d8');
      c.fillStyle=t;c.fillRect(0,0,w,h);
      c.strokeStyle='#a1b9aa';c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
      const col='#46695d';
      for(let value=0;value<=92.5;value+=2.5){
        const y=(92.5-value)*h/92.5;
        const key=value%15===0;const run=key?31:value%5===0?20:10;
        c.strokeStyle='#486c60';c.lineWidth=key?3:1.7;
        for(const side of [-1,1]){
          const x=side<0?26:w-26;
          c.beginPath();c.moveTo(x,y);c.lineTo(x-side*run,y);c.stroke();
        }
        if(key&&value>0&&value<92.5)type(c,value,76,y,24,col);
      }
      type(c,'mm',180,22,18,col);
      type(c,'0',76,h-18,24,col);
    });
    screenFace.material.map=rulerArt;screenFace.material.needsUpdate=true;
    const opaqueSection=C.detectorSolids(fallbackScreen).map(o=>block(screen,o.name,o.dx,o.dy,o.dz,
      ({ 'physical-screen-backing':enamel,'back-of-screen-inset':milk,'screen-analysis-handle':gold })[o.name],o.x,o.y,0));
    for(const z of [-1,1])for(const y of [-1,1]){
      rod(screen,'screen-back-fastener',.071,.054,metal,.249,.80+y*1.642,z*.674,'X');
    }
    const baseLow=named(screen,'physical-screen-carriage',0,fallbackScreen.lo,0),
      guideLength=.55,guideCenterX=.078,stopLength=.167,stopClearance=.006,
      travel=root.DispersionCore?.limits?.d??[-30,90];
    const guideProfile=new T.Shape(),guideBore=new T.Path(),guideRadius=.088,bearingRadius=.072,bearingHalf=guideLength*.5-.003;
    guideProfile.moveTo(-.1125,-.114);guideProfile.lineTo(.1125,-.114);
    guideProfile.lineTo(.1125,.116);guideProfile.lineTo(-.1125,.116);guideProfile.closePath();
    guideBore.absarc(0,0,guideRadius,0,2*Math.PI,true);guideProfile.holes.push(guideBore);
    const boredGuide=hold(new T.ExtrudeGeometry(guideProfile,{depth:guideLength,bevelEnabled:false,curveSegments:32}));
    boredGuide.translate(0,0,-guideLength*.5);boredGuide.rotateY(H);
    const bearingSleeve=annulus([[bearingRadius,-bearingHalf],[.095,-bearingHalf],[.095,bearingHalf],[bearingRadius,bearingHalf],[bearingRadius,-bearingHalf]]);
    for(const z of [-.61,.61]){
      // Two saddles carry the frame to the rails. The gap through their
      // centres is real, so a ray missing below the screen in z=0 does not
      // draw through a cosmetic crosspiece or appear caught by a second screen.
      block(baseLow,'screen-lower-lip',.235,.130,.362,metal,.083,-.065,z);
      // The steel rail runs through both bores. The shortened ceramic
      // sits on the guide shoulders, leaving the actual rail profile open.
      block(baseLow,'ceramic-screen-carriage',.475,.1845,.343,milk,.074,-.21975,z);
      m(baseLow,'guide-block',boredGuide,frameInk,guideCenterX,-.386,z);
      const sleeve=m(baseLow,'track-bearing-nut',bearingSleeve,gold,guideCenterX,-.386,z);
      sleeve.rotation.z=-H;
    }
    // Mechanical witness for the translated screen, in the existing carriage
    // frame. Each rigid copper index is seated on the outer ceramic saddle and
    // reaches above the ruler, not through its graduated solid.
    const pointerShape=new T.Shape();
    pointerShape.moveTo(-.104,-.307);pointerShape.lineTo(.104,-.307);
    pointerShape.lineTo(0,-.386);pointerShape.closePath();
    const indexTip=hold(new T.ExtrudeGeometry(pointerShape,{depth:.018,bevelEnabled:false}));
    const gaugeInk=mat('#ac4932',{shininess:28});
    const gaugeZ=1.110,gaugeThickness=.070,gaugeTop=-.360,gaugeBottom=-.700;
    const dialFaceZ=gaugeZ+gaugeThickness*.5+.001;
    for(const sign of [-1,1]){
      const pointer=named(baseLow,sign<0?'rear-screen-travel-index':'front-screen-travel-index');
      block(pointer,'screen-travel-index-foot',.094,.124,.060,metal,0,-.275,sign*.768);
      block(pointer,'screen-travel-index-crossarm',.060,.036,.405,metal,0,-.333,sign*.97);
      block(pointer,'screen-travel-index-upright',.058,.030,.027,gold,0,-.348,sign*1.175);
      const tip=m(pointer,'calibrated-screen-travel-index-tip',indexTip,gaugeInk,0,0,sign*1.164);
      if(sign<0)tip.position.z-=.018;
      // tip.x=0 lies on the same screen translation datum, not on the
      // offset bearing center or the front glass.
      tip.userData.scaleIndex=true;
    }
    for(const z of [-1,1])frameLink(z);
    function frameLink(sign){
      block(screen,'screen-frame-side',.145,3.72,.047,metal,.068,.80,sign*.792);
    }
    const routeGuides=[-.61,.61].map(z=>{
      // A separate outboard skid supports each tilted rail at both fixed
      // stops. Nothing new occupies the central optical plane or the sweep
      // of the two travelling ceramic carriage saddles.
      const sign=Math.sign(z),sideZ=sign*.957,stand=named(rails,sign<0?'rear-detector-rail-stand':'front-detector-rail-stand'),
        skid=m(stand,'detector-guide-fixed-skid',box,frameInk),
        // A separate enamel tape fixed to the two rail stop saddles,
        // outboard of all moving carriage solids. Opposite sides are
        // printed independently so the signed scale never reads backwards.
        scale=named(stand,sign<0?'rear-fixed-screen-displacement-scale':'front-fixed-screen-displacement-scale'),
        rulerBody=m(scale,'screen-travel-ruler-solid',box,frameInk),
        rulerFace=m(scale,'screen-travel-ruler-engraving',plane,f('#fff')),
        scaleMounts=[-1,1].map(()=>m(scale,'screen-travel-ruler-stop-mount',box,metal)),
        soles=[-1,1].map(()=>m(stand,'detector-skid-flat-sole',box,rubber)),
        brackets=[-1,1].map(()=>({
          cap:m(stand,'detector-stop-outboard-saddle',box,metal),
          post:m(stand,'detector-stand-upright',hold(new T.BoxGeometry(.092,1,.133)),enamel)
        }));
      return {z,sideZ,skid,soles,brackets,scale,rulerBody,rulerFace,scaleMounts,body:m(rails,'true-screen-translation-rail',cyl,metal),
        ends:[-1,1].map(()=>m(rails,'screen-rail-end-shoe',box,rubber))};
    });
    function standGuide(g,x0,x1,n,t){
      const floor=Math.min(x0[1],x1[1])-.32,seatDepth=.056,seatInset=.110,
        z=g.sideZ,g0=x0[0]-.152,g1=x1[0]+.152;
      g.skid.position.set((g0+g1)*.5,floor+.045,z);
      g.skid.scale.set(g1-g0,.09,.229);
      for(const [i,p] of [x0,x1].entries()){
        const {cap,post}=g.brackets[i],q=bump(p,t,-seatInset);
        // Keep the rail-side edge and underside of the original saddle.
        // Its outboard face had ended partway across the actual upright,
        // leaving a large portion of the inclined column top visibly bare.
        // Carry that face just beyond the same column while leaving the
        // fixed scale body and travelling screen clear.
        const sign=Math.sign(z),inner=Math.abs(g.z)+.128-.390*.5,
          outer=Math.abs(z)+.133*.5+.006,depth=outer-inner,
          // A sloping underside shifts the upright's top corners along
          // the rail axis too. Extend that end only, within the original
          // stop's face, instead of leaving a second exposed top edge.
          back=-.066,front=.083,center=bump(q,n,(back+front)*.5);
        cap.position.set(...center,sign*(inner+outer)*.5);
        cap.rotation.z=Math.atan2(n[1],n[0]);cap.scale.set(front-back,seatDepth,depth);
        // Cut the upright top to the saddle's actual underside. The rod
        // stays a vertical column, and its complete upper rim seats in metal.
        post.position.set(q[0],0,z);
        const v=post.geometry.getAttribute('position'),top=q[1]-seatDepth*.5/n[0]+.009;
        const tops=post.userData.topVertices??(post.userData.topVertices=Array.from({length:v.count},(_,j)=>j)
          .filter(j=>v.getY(j)===.5));
        for(let j=0;j<v.count;j++)v.setY(j,tops.includes(j)?top+v.getX(j)*n[1]/n[0]:floor+.078);
        v.needsUpdate=true;post.geometry.computeVertexNormals();
        post.geometry.computeBoundingBox();post.geometry.computeBoundingSphere();
        const sole=g.soles[i];sole.position.set(q[0],floor-.019,z);sole.scale.set(.259,.056,.245);
      }
    }
    const scaleStart=travel[0]/MM+guideCenterX-(guideLength+stopLength)*.5-stopClearance-.080,
      scaleEnd=travel[1]/MM+guideCenterX+(guideLength+stopLength)*.5+stopClearance+.080,
      scaleMid=(scaleStart+scaleEnd)*.5,scaleLen=scaleEnd-scaleStart;
    const labelMM=d=>d>0?'+'+d:String(d).replace('-','−');
    function travelTexture(sign){
      return texture(2048,144,(c,w,h)=>{
        const x=d=>w*(sign>0?(d/MM-scaleStart)/scaleLen:(scaleEnd-d/MM)/scaleLen);
        c.fillStyle='#f3f2de';c.fillRect(0,0,w,h);
        c.strokeStyle='#9db4a4';c.lineWidth=3;c.strokeRect(3,3,w-6,h-6);
        c.strokeStyle='#617d70';c.lineWidth=3;
        c.beginPath();c.moveTo(x(travel[0]),8);c.lineTo(x(travel[1]),8);c.stroke();
        for(let d=travel[0];d<=travel[1];d+=5){
          const major=d%30===0,px=x(d);
          c.strokeStyle=d===0?'#ac4932':'#355750';c.lineWidth=major?5:3;
          c.beginPath();c.moveTo(px,8);c.lineTo(px,major?49:31);c.stroke();
          if(major)type(c,labelMM(d),px,95,70,d===0?'#a74732':'#284a43');
        }
        type(c,'mm',sign>0?w-64:64,95,40,'#44675c');
      });
    }
    for(const g of routeGuides){
      const sign=Math.sign(g.z);
      g.rulerBody.scale.set(scaleLen,gaugeTop-gaugeBottom,gaugeThickness);
      g.rulerBody.position.set(scaleMid,(gaugeTop+gaugeBottom)*.5,sign*gaugeZ);
      g.rulerFace.scale.set(scaleLen,gaugeTop-gaugeBottom,1);
      g.rulerFace.position.set(scaleMid,(gaugeTop+gaugeBottom)*.5,sign*dialFaceZ);
      if(sign<0)g.rulerFace.rotation.y=PI;
      g.rulerFace.material.map=travelTexture(sign);g.rulerFace.material.needsUpdate=true;
      g.rulerFace.userData={units:'mm',range:travel.slice(),minorStepMM:5,majorStepMM:30,
        localZeroX:0,localStartX:scaleStart,localEndX:scaleEnd,facesOutward:sign};
      for(const [j,stop] of [scaleStart+.080,scaleEnd-.080].entries()){
        const mount=g.scaleMounts[j];
        // Inner end overlaps the original stop saddle's outer margin by
        // 0.015; outer end seats 0.015 into the solid ruler.
        mount.position.set(stop,-.493,sign*1.0035);
        mount.scale.set(.116,.036,.173);
      }
    }
    let lastGuide='';
    function moveScreen(s,d){
      const c=s.center,n=s.normal,t=s.tangent,z=s.z;
      screen.position.set(...c,0);screen.rotation.z=Math.atan2(n[1],n[0]);
      screenFace.position.y=(s.lo+s.hi)*.50;
      screenFace.scale.set(z*2,s.hi-s.lo,1);
      C.detectorSolids(s).forEach((o,j)=>{
        opaqueSection[j].position.set(o.x,o.y,0);
        opaqueSection[j].scale.set(o.dx,o.dy,o.dz);
      });
      baseLow.position.y=s.lo;
      screen.userData={physicalFaceCenter:c,normal:n,tangent:t,zero:s.low||bump(c,t,s.lo),
        scaleWidthMM:s.widthMM,translationMM:d,rulerMovesWithScreen:true};
      screenFace.userData={physical:true,planeAtLocalX:0,low:s.low,high:s.high,zero:s.low,widthMM:s.widthMM};
      const fixed=bump(c,n,-d/MM),zero=bump(fixed,t,s.lo),k=zero.join(':')+n.join(':');
      if(lastGuide===k)return;lastGuide=k;
      for(const g of routeGuides){
        const target=bump(zero,t,-.386),endOffset=(guideLength+stopLength)*.5+stopClearance;
        // A real stop must sit beyond the leading edge of the travelling
        // carriage at either calibrated limit, not inside that solid body.
        const x0=bump(target,n,travel[0]/MM+guideCenterX-endOffset),
          x1=bump(target,n,travel[1]/MM+guideCenterX+endOffset);
        span(g.body,[...x0,g.z],[...x1,g.z],.063);
        standGuide(g,x0,x1,n,t);
        g.scale.position.set(...zero,0);
        g.scale.rotation.z=Math.atan2(n[1],n[0]);
        for(const [i,p] of [x0,x1].entries()){
          const o=g.ends[i];o.position.set(...p,g.z);o.rotation.z=Math.atan2(n[1],n[0]);
          o.scale.set(stopLength,.176,.250);
        }
      }
    }

    const publicDepth=-H, materialForMark=o=>f('#fff',{
      side:T.FrontSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,
      depthWrite:false,transparent:true,...o
    });
    const markMaterial=materialForMark({opacity:.88}),refMarkMat=materialForMark({opacity:.62});
    const markGroup=named(screen,'actual-current-detector-spots');
    const refMarks=named(screen,'same-plane-reference-detector-spots');
    function batch(parent,n,geo,material,capacity){
      const o=new T.InstancedMesh(geo,material,capacity);o.capacity=capacity;o.count=0;o.name=n;
      o.instanceMatrix.setUsage(T.DynamicDrawUsage);o.frustumCulled=false;parent.add(o);return o;
    }
    const spectrumDots=batch(markGroup,'actual-multispectral-detector-ticks',plane,markMaterial,80);
    spectrumDots.renderOrder=31;
    const blackOutline=materialForMark({color:'#516d62'});
    const square=hold(new T.RingGeometry(.075,.112,4,1,PI/4)),circle=hold(new T.RingGeometry(.072,.112,24));
    const tokens={},spotParts=new WeakMap();
    function spot(k,col,shape,reference=false){
      const g=named(reference?refMarks:markGroup,k), draw=m(g,'screen-printed-solid-spot',plane,reference?refMarkMat:materialForMark({color:col}));
      draw.rotation.y=publicDepth;draw.scale.set(.195,.035,1);draw.renderOrder=reference?29:35;
      // Distinct target outlines remain distinguishable without hue.
      const outline=m(g,'screen-printed-distinctive-symbol',shape,reference?refMarkMat:blackOutline);
      outline.rotation.y=publicDepth;outline.renderOrder=reference?30:36;
      const cropped=hold(new T.BufferGeometry());
      cropped.setAttribute('position',new T.BufferAttribute(new Float32Array(shape.index.count*6),3).setUsage(T.DynamicDrawUsage));
      shape.computeBoundingBox();shape.computeBoundingSphere();
      cropped.boundingBox=shape.boundingBox;cropped.boundingSphere=shape.boundingSphere;
      spotParts.set(g,{draw,outline,shape,cropped});
      if(reference)g.scale.set(.85,.85,.85);
      g.visible=false;return g;
    }
    tokens.v=spot('screen-hit-violet','#7038a0',square);
    tokens.r=spot('screen-hit-red','#b13a33',circle);
    tokens.c=spot('screen-hit-overlap-neutral','#79704d',circle);
    tokens.rv=spot('same-screen-reference-violet','#fff',square,true);
    tokens.rr=spot('same-screen-reference-red','#fff',circle,true);
    refMarkMat.color.set('#967a4c');
    const beamInk=f('#ffffff');
    const sampleBatch=batch(currentRays,'wavelength-ray-segments',smallCyl,beamInk,520);
    const incidentShell=f('#a08355',{transparent:true,opacity:.48,depthWrite:false});
    const incomingFrame=beam(currentRays,'actual-incident-beam-outline',.046,incidentShell,[0,0,0],[1,0,0]),
      incoming=beam(currentRays,'actual-incident-beam',.031,f('#fcf0b8'),[0,0,0],[1,0,0]);
    incomingFrame.renderOrder=12;
    for(const beam of [incoming,incomingFrame])beam.geometry=hold(smallCyl.clone());
    // The finite display tube meets the same plane as its optical center.
    // Stretch only the entry ring along the ray; nothing inside the crystal
    // or at the emitter is retraced or moved.
    const capTemplate=smallCyl.attributes.position;
    const capOffset=V();
    function seatIncidentCap(beam,normal){
      if(!beam.visible||!normal)return;
      const axis=V(0,1,0).applyQuaternion(beam.quaternion);
      const denominator=(axis.x*normal[0]+axis.y*normal[1])*beam.scale.y;
      if(Math.abs(denominator)<1e-9)return;
      const pos=beam.geometry.attributes.position;
      for(let i=0;i<pos.count;i++){
        const y=capTemplate.getY(i);
        if(y<.49)continue;
        capOffset.set(capTemplate.getX(i)*beam.scale.x,0,capTemplate.getZ(i)*beam.scale.z)
          .applyQuaternion(beam.quaternion);
        pos.setY(i,y-(capOffset.x*normal[0]+capOffset.y*normal[1])/denominator);
      }
      pos.needsUpdate=true;
      beam.geometry.computeVertexNormals();
      beam.geometry.computeBoundingSphere();
    }
    const glyphs=[['violet-ray','#713aa8'],['red-ray','#b13733'],['coincident-ray','#837047']].map(([nm,c])=>{
      const p=named(currentRays,nm),ink=f(c),outlineInk=f('#f8eed7',{transparent:true,opacity:.30,depthWrite:false});
      const nodes=Array.from({length:6},(_,i)=>({
          edge:m(p,nm+'-edge-'+i,smallCyl,outlineInk),
          core:m(p,nm+'-segment-'+i,smallCyl,ink)
        }));
      return {p,nodes};
    });
    function dashedGroup(g,n,color,opacity){
      const coords=new Float32Array(3*1536),geo=hold(new T.BufferGeometry());
      geo.setAttribute('position',new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage));
      const ink=hold(new T.LineBasicMaterial({color,opacity,transparent:true,depthWrite:false})),
        o=at(g,new T.LineSegments(geo,ink));
      o.name=n;o.frustumCulled=false;return {o,geo,coords};
    }
    const normals=dashedGroup(normalGroup,'normal-at-actual-prism-contact','#456761',.67),
      refPaths=dashedGroup(ghost,'fixed-reference-path-dashes','#9a794b',.80);
    normals.o.renderOrder=26;refPaths.o.renderOrder=25;
    function writeDashes(to,lines,step=.17){
      let i=0;
      for(const [a,b] of lines){
        const L=Math.hypot(b[0]-a[0],b[1]-a[1]);
        const count=Math.min(80,Math.max(1,Math.ceil(L/step)));
        const p=delta(b,a);
        for(let j=0;j<count&&i+6<=to.coords.length;j++){
          for(const t of [j/count,(j+.55)/count]){
            to.coords[i++]=a[0]+p[0]*t;to.coords[i++]=a[1]+p[1]*t;to.coords[i++]=0;
          }
        }
      }
      to.geo.attributes.position.needsUpdate=true;to.geo.setDrawRange(0,i/3);to.o.visible=i>0;
    }

    const pseudoCursor=[['violet',0x6c35a4,squarePulse,diamondClock],['red',0xb23937,capRing,roundClock]].map(([n,c,rest,base])=>{
      const node=m(pulseGroup,'normalized-'+n+'-ray-cursor',rest,f(c),0,0,0);
      node.scale.setScalar(.092);node.visible=false;node.renderOrder=27;
      // A triangle clipped by the three convex glass faces has at most
      // six vertices (four triangles). Allocate once, not per playback frame.
      const clipped=hold(new T.BufferGeometry()),vertices=base.getAttribute('position'),index=base.index,
        sourceCount=index?.count??vertices.count;
      const position=new T.BufferAttribute(new Float32Array(12*sourceCount),3).setUsage(T.DynamicDrawUsage);
      clipped.setAttribute('position',position);clipped.setDrawRange(0,0);
      if(!base.boundingSphere)base.computeBoundingSphere();
      clipped.boundingSphere=base.boundingSphere.clone();
      return {node,rest,base,clipped,vertices,index,sourceCount,position,polygon:new Float64Array(24),next:new Float64Array(24),last:''};
    });
    function fitCursorToGlass(part,centre,faces){
      const {node,base,clipped,vertices,index,sourceCount,position}=part,scale=node.scale.x;
      // Only the marker's finite width changes. Its centre and the
      // solved reflected segment remain exactly the original geometry.
      const planes=[];
      for(const face of faces){
        const [nx,ny]=face.normal,offset=dot(delta(centre,face.from),face.normal)/scale,
          local=V(nx,ny,0).applyQuaternion(node.quaternion.clone().invert());
        if(offset+base.boundingSphere.radius>0)planes.push([local.x,local.y,local.z,offset]);
      }
      if(!planes.length){node.geometry=base;return;}
      const key=centre.join(':')+'|'+planes.map(p=>p.join(':')).join('|');
      if(key===part.last){node.geometry=clipped;return;}
      let written=0;
      for(let ix=0;ix<sourceCount;ix+=3){
        let a=part.polygon,b=part.next,n=3;
        for(let j=0;j<3;j++){
          const i=index?.getX(ix+j)??ix+j,k=3*j;
          a[k]=vertices.getX(i);a[k+1]=vertices.getY(i);a[k+2]=vertices.getZ(i);
        }
        for(const [nx,ny,nz,d] of planes){
          if(!n)break;
          let nn=0;
          for(let j=0;j<n;j++){
            const p=3*j,q=3*((j+1)%n),dp=nx*a[p]+ny*a[p+1]+nz*a[p+2]+d,dq=nx*a[q]+ny*a[q+1]+nz*a[q+2]+d;
            if(dp<=0){b[nn++]=a[p];b[nn++]=a[p+1];b[nn++]=a[p+2];}
            if((dp<=0)!==(dq<=0)){
              const t=dp/(dp-dq);
              for(let k=0;k<3;k++)b[nn++]=a[p+k]+(a[q+k]-a[p+k])*t;
            }
          }
          n=nn/3;const swap=a;a=b;b=swap;
        }
        for(let j=1;j<n-1;j++)for(const i of [0,j,j+1]){
          const k=3*i;position.setXYZ(written++,a[k],a[k+1],a[k+2]);
        }
      }
      clipped.setDrawRange(0,written);
      position.clearUpdateRanges();position.addUpdateRange(0,written*3);position.needsUpdate=true;
      part.last=key;node.geometry=clipped;
    }
    const tr=new T.Object3D(),col=new T.Color();
    const xyz=a=>[a[0],a[1],0];
    function sampleSegment(s){
      if(!vector(s?.from)||!vector(s?.to))return null;
      // Core supplies finite draw endpoints independent of the mathematical
      // screen-plane intercept for missed/parallel rays.
      return {kind:s.kind,from:s.from,to:s.to,notMeasured:s.notMeasured};
    }
    function segments(ray){
      return Array.isArray(ray?.segments)?ray.segments.map(sampleSegment).filter(Boolean):[];
    }
    function useSegmentBatch(target,data) {
      let at=0;
      for(const item of data){
        if(at>=target.capacity)break;
        const a=V(...xyz(item.from)),b=V(...xyz(item.to)),dir=b.clone().sub(a),L=dir.length();
        if(L<1e-11)continue;
        tr.position.copy(a).lerp(b,.5);tr.quaternion.setFromUnitVectors(up,dir.normalize());tr.scale.set(item.radius,L,item.radius);tr.updateMatrix();
        target.setMatrixAt(at,tr.matrix);target.setColorAt(at,col.set(item.color));at++;
      }
      target.count=at;target.instanceMatrix.needsUpdate=true;if(target.instanceColor)target.instanceColor.needsUpdate=true;
      target.userData.pieces=data;target.visible=at>0;
    }
    // A reflected path is two complete chords of the actual triangular
    // prism. Give each longitudinal strip its own two face intersections:
    // cutting a broad tube square at its centreline makes light stick out
    // through a reflecting face. Units and optical centre lines stay put.
    const tirBases=new WeakMap(),tirPos=smallCyl.getAttribute('position');
    function seatedY(x,z,upper,transform,faceData){
      const e=transform.elements,ox=e[0]*x+e[8]*z,oy=e[1]*x+e[9]*z;
      let lo=-Infinity,hi=Infinity;
      for(const f of faceData){
        const d=f.nx*ox+f.ny*oy+f.c;
        if(f.rate>1e-12)hi=Math.min(hi,-d/f.rate);
        else if(f.rate< -1e-12)lo=Math.max(lo,-d/f.rate);
      }
      return upper?hi:lo;
    }
    function materialPlanes(matrix,faces){
      const e=matrix.elements;
      return faces.map(face=>{
        const [nx,ny]=face.normal,[x,y]=face.from;
        return {nx,ny,c:nx*(e[12]-x)+ny*(e[13]-y),rate:nx*e[4]+ny*e[5]};
      });
    }
    function glassStroke(node,faces){
      if(!faces){node.geometry=smallCyl;return;}
      let tuned=tirBases.get(node);
      if(!tuned){tuned=hold(smallCyl.clone());tirBases.set(node,tuned);}
      node.updateMatrix();
      const mesh=tuned.getAttribute('position'),faceData=materialPlanes(node.matrix,faces);
      for(let j=0;j<tirPos.count;j++)
        mesh.setY(j,seatedY(tirPos.getX(j),tirPos.getZ(j),tirPos.getY(j)>0,node.matrix,faceData));
      mesh.needsUpdate=true;tuned.computeBoundingSphere();node.geometry=tuned;
    }
    // Every glass chord, transmitted OR internally reflected, has the
    // true face intersections of its own finite drawing stock.
    const cutGeo=hold(new T.BufferGeometry()),
      cutInk=f(0xffffff,{vertexColors:true}),cutBatch=m(currentRays,'glass-confined-spectrum-strokes',cutGeo,cutInk);
    cutBatch.frustumCulled=false;cutBatch.visible=false;
    const baseIndex=smallCyl.index,footprint=baseIndex.count,stockCount=tirPos.count,tirVertex=V();
    let cutCapacity=0;
    function reflectedSpectrum(rows,faces){
      if(rows.length>cutCapacity){
        // There are two glass pieces per TIR wavelength. Allocate only
        // when needed and reuse this single draw call for the whole class.
        cutCapacity=Math.max(rows.length,(C.wavelengths?.length??61)*2);
        const index=new Uint16Array(cutCapacity*footprint);
        for(let i=0;i<cutCapacity;i++)for(let j=0;j<footprint;j++)
          index[i*footprint+j]=i*stockCount+baseIndex.getX(j);
        cutGeo.setIndex(new T.BufferAttribute(index,1));
        for(const name of ['position','color'])cutGeo.setAttribute(name,
          new T.BufferAttribute(new Float32Array(3*cutCapacity*stockCount),3).setUsage(T.DynamicDrawUsage));
      }
      const offsets=cutBatch.userData.indexOffsets??(cutBatch.userData.indexOffsets=[]);
      offsets.length=rows.length+1;offsets[0]=0;cutBatch.userData.pieces=rows;
      cutBatch.visible=rows.length>0;cutGeo.setDrawRange(0,rows.length*footprint);
      if(!rows.length)return;
      const pos=cutGeo.getAttribute('position'),rgb=cutGeo.getAttribute('color');
      for(let i=0;i<rows.length;i++){
        const piece=rows[i],a=V(...xyz(piece.from)),b=V(...xyz(piece.to)),dir=b.clone().sub(a),len=dir.length();
        tr.position.copy(a).lerp(b,.5);tr.quaternion.setFromUnitVectors(up,dir.normalize());
        tr.scale.set(piece.radius,len,piece.radius);tr.updateMatrix();
        const faceData=materialPlanes(tr.matrix,faces);col.set(piece.color);
        for(let j=0;j<stockCount;j++){
          const x=tirPos.getX(j),z=tirPos.getZ(j),y=seatedY(x,z,tirPos.getY(j)>0,tr.matrix,faceData);
          tirVertex.set(x,y,z).applyMatrix4(tr.matrix);
          const k=i*stockCount+j;pos.setXYZ(k,tirVertex.x,tirVertex.y,tirVertex.z);rgb.setXYZ(k,col.r,col.g,col.b);
        }
        offsets[i+1]=(i+1)*footprint;
      }
      for(const a of [pos,rgb]){a.clearUpdateRanges();a.addUpdateRange(0,3*rows.length*stockCount);a.needsUpdate=true;}
    }
    // The outgoing air cylinder must start on the actual exit face, and
    // end on the actual detector/struck frame if present. Its width is
    // illustrative, not a beam-power variable. Very near grazing, taper
    // just the relevant rim so it cannot stretch unboundedly along a face
    // or cross the opposing plane. The mathematical axis never moves.
    const airBases=new WeakMap(),terminalNormals=new WeakMap(),contactNormalMatrix=new T.Matrix3();
    function airNormals(ray,piece,s){
      const begin=ray.exitNormal?[...ray.exitNormal,0]:null;
      let end=terminalNormals.get(piece)??null;
      if(!end&&(ray.screenHit||ray.status==='screen-edge'&&vector(ray.planeHit)&&Math.hypot(...delta(piece.to,ray.planeHit))<1e-7))
        end=[...s.normal,0];
      return {begin,end};
    }
    function airRims(matrix,normal){
      const e=matrix.elements,axis=[e[4],e[5],e[6]],L=Math.hypot(...axis),radial=(x,z)=>[e[0]*x+e[8]*z,e[1]*x+e[9]*z,e[2]*x+e[10]*z],
        dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
        along=n=>n&&dot3(axis,n)<0?n.map(x=>-x):n,
        // The core already supplies the physical outward crystal normal.
        // Never flip that sign on a Float64-near-tangent direction.
        begin=normal.begin,end=along(normal.end),
        // All normal optical planes are in XY. Preserve the independent
        // depth width when it is truly tangent to both physical planes.
        depthAxis=[e[8],e[9],e[10]],keepDepth=[begin,end].every(n=>!n||Math.abs(dot3(depthAxis,n))<1e-12),
        sum=(a,b,k)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
      const out=[];
      for(const upper of [false,true]){
        const face=upper?end:begin,other=upper?begin:end,dir=face?dot3(axis,face):0,
          // Both cap centres remain on the original mathematical segment.
          // Opposite-face clearance is signed actual centre-to-plane length.
          spare=other?Math.max(0,dot3(axis,other)):Infinity,
          maxY=Math.min(.22,.18/Math.max(L,1e-8)),ring=[],towardOther=upper?1:-1;
        let width=1;
        for(let j=0;j<tirPos.count;j++){
          if((tirPos.getY(j)>0)!==upper)continue;
          const x=tirPos.getX(j),z=tirPos.getZ(j),r=radial(x,z),offset=face?dot3(r,face):0;
          let dy=0;
          if(face){
            if(Math.abs(dir)<1e-12){
              if(Math.abs(offset)>1e-14)width=0;
            }else{
              dy=-offset/dir;
              if(Math.abs(dy)>maxY)width=Math.min(width,maxY/Math.abs(dy));
            }
          }
          // Linear halfspaces and convex tube faces: if both cap rings
          // are admitted, their entire triangle surfaces are admitted.
          if(other){
            const loss=-towardOther*dot3(sum(r,axis,dy),other);
            if(loss>spare&&loss>0)width=Math.min(width,spare/loss);
          }
          ring.push({j,x,z,dy});
        }
        for(const {j,x,z,dy} of ring)out[j]=[x*width,(upper?.5:-.5)+dy*width,z*(keepDepth?1:width)];
      }
      return out;
    }
    function airStroke(node,normal){
      let tuned=airBases.get(node);
      if(!tuned){tuned=hold(smallCyl.clone());airBases.set(node,tuned);}
      node.updateMatrix();
      const pos=tuned.getAttribute('position'),rim=airRims(node.matrix,normal);
      for(let j=0;j<rim.length;j++)pos.setXYZ(j,...rim[j]);
      pos.needsUpdate=true;tuned.computeBoundingSphere();node.geometry=tuned;
    }
    const airGeo=hold(new T.BufferGeometry()),airInk=f(0xffffff,{vertexColors:true}),
      outgoingBatch=m(currentRays,'air-seated-spectrum-strokes',airGeo,airInk);
    outgoingBatch.frustumCulled=false;outgoingBatch.visible=false;
    let airCapacity=0;
    function outgoingSpectrum(rows){
      if(rows.length>airCapacity){
        airCapacity=Math.max(rows.length,C.wavelengths?.length??61);
        const index=new Uint16Array(airCapacity*footprint);
        for(let i=0;i<airCapacity;i++)for(let j=0;j<footprint;j++)
          index[i*footprint+j]=i*stockCount+baseIndex.getX(j);
        airGeo.setIndex(new T.BufferAttribute(index,1));
        for(const name of ['position','color'])airGeo.setAttribute(name,new T.BufferAttribute(new Float32Array(3*airCapacity*stockCount),3).setUsage(T.DynamicDrawUsage));
      }
      outgoingBatch.visible=rows.length>0;outgoingBatch.userData.pieces=rows;
      airGeo.setDrawRange(0,rows.length*footprint);
      if(!rows.length)return;
      const pos=airGeo.getAttribute('position'),rgb=airGeo.getAttribute('color');
      for(let i=0;i<rows.length;i++){
        const piece=rows[i],a=V(...xyz(piece.from)),b=V(...xyz(piece.to)),dir=b.clone().sub(a),len=dir.length();
        tr.position.copy(a).lerp(b,.5);tr.quaternion.setFromUnitVectors(up,dir.normalize());tr.scale.set(piece.radius,len,piece.radius);tr.updateMatrix();
        const rims=airRims(tr.matrix,piece.airCaps);col.set(piece.color);
        for(let j=0;j<stockCount;j++){
          tirVertex.set(...rims[j]).applyMatrix4(tr.matrix);
          const n=i*stockCount+j;pos.setXYZ(n,tirVertex.x,tirVertex.y,tirVertex.z);rgb.setXYZ(n,col.r,col.g,col.b);
        }
      }
      for(const a of [pos,rgb]){a.clearUpdateRanges();a.addUpdateRange(0,3*rows.length*stockCount);a.needsUpdate=true;}
    }
    function useGlyph(g,ray,available,stroke,drawn,faces,detector){
      const path=drawn.filter(z=>z.kind!=='incident');
      g.p.visible=available&&path.length>0;
      g.p.userData={wavelength:ray?.w,status:ray?.status,segments:path};
      for(let ix=0;ix<g.nodes.length;ix++){
        const o=g.nodes[ix],x=path[ix];
        if(g.p.visible&&x){
          span(o.edge,xyz(x.from),xyz(x.to),stroke*1.72);
          span(o.core,xyz(x.from),xyz(x.to),stroke);
          if(x.kind==='emergent'){
            const planes=airNormals(ray,x,detector);
            airStroke(o.core,planes);airStroke(o.edge,planes);
          }else{
            const inside=(x.kind==='internal'||x.kind==='reflected')?faces:null;
            glassStroke(o.core,inside);glassStroke(o.edge,inside);
          }
          o.edge.userData.decoration=true;o.edge.renderOrder=11;
          o.core.userData={from:x.from,to:x.to,kind:x.kind,wavelength:ray.w,clippedBy:x.clippedBy??null};
        }else{o.edge.visible=o.core.visible=false;}
      }
    }
    function localHit(ray,s){
      const hit=ray?.screenHit;
      if(!vector(hit))return null;
      const d=delta(hit,s.center),y=dot(d,s.tangent);
      return Math.abs(dot(d,s.normal))<=2e-6&&y>=s.lo-2e-6&&y<=s.hi+2e-6?y:null;
    }
    function clipSpotOutline(part,edge,sign){
      const {outline,shape,cropped}=part,base=shape.attributes.position,idx=shape.index,out=cropped.attributes.position;
      let n=0;
      // The two detector edges are farther apart than this symbol, so at
      // most one can cross any triangle. Clip only that side, not the hit.
      for(let i=0;i<idx.count;i+=3){
        const ring=[];
        for(let j=0;j<3;j++){
          const a=idx.getX(i+j),b=idx.getX(i+(j+1)%3);
          const ay=base.getY(a),by=base.getY(b),ax=base.getX(a),bx=base.getX(b);
          const aIn=(ay-edge)*sign>=0,bIn=(by-edge)*sign>=0;
          if(aIn)ring.push([ax,ay]);
          if(aIn!==bIn)ring.push([ax+(bx-ax)*(edge-ay)/(by-ay),edge]);
        }
        for(let j=1;j+1<ring.length;j++)for(const k of [0,j,j+1])out.setXYZ(n++,...ring[k],0);
      }
      cropped.setDrawRange(0,n);out.needsUpdate=true;outline.geometry=cropped;
    }
    function placeMark(token,ray,s,focus){
      const y=localHit(ray,s);
      token.visible=focus&&y!==null;
      if(token.visible){
        const scale=.94,part=spotParts.get(token),{draw,outline,shape}=part;
        const lo=(s.lo-y)/scale,hi=(s.hi-y)/scale;
        token.position.set(0,y,0);token.scale.setScalar(scale);
        // Like the white-light ticks, keep the in-paper part of the
        // symbol. A genuinely close hit is not a vanishing squeezed oval.
        const inkLo=Math.max(lo,-.0175),inkHi=Math.min(hi,.0175);
        draw.position.y=(inkLo+inkHi)*.5;draw.scale.y=inkHi-inkLo;
        if(lo>shape.boundingBox.min.y)clipSpotOutline(part,lo,1);
        else if(hi<shape.boundingBox.max.y)clipSpotOutline(part,hi,-1);
        else outline.geometry=shape;
        token.userData={physicalPoint:ray.screenHit,screenMM:ray.screenMM,wavelength:ray.w,onOneDetector:true};
      }
    }
    function spectrumMarks(fans,s) {
      let counter=0;
      const rot=new T.Quaternion().setFromEuler(new T.Euler(0,-H,0)),rows=[],ordered=[],groups=[],paintCells=[];
      for(const l of fans){
        const v=localHit(l,s);
        if(v===null)continue;
        const row={point:l.screenHit,wavelength:l.w,screenMM:l.screenMM};
        rows.push(row);ordered.push({v,row});
      }
      // The spectrum is a set of identification marks, not a power plot.
      // Prevent neighbouring marks on the *same physical paper* from
      // overpainting one another's measured ordinate. Keep the original
      // 61 measured rows, even if the Float32 instance transform cannot
      // reliably represent distinct strips at their sub-resolution spacing.
      const span=s.hi-s.lo,extent=Math.max(1,Math.abs(s.lo),Math.abs(s.hi));
      // Put the batch into the paper's [0,1] measuring coordinate. Both
      // real edges are now exact binary ends for its Float32 instances;
      // its parent restores the original physical centimetre geometry.
      spectrumDots.position.y=s.lo;spectrumDots.scale.y=span;
      const guard=2**-22*extent,grid=2**-23,
        fraction=y=>clamp((y-s.lo)/span,0,1),snap=t=>clamp(Math.round(t/grid)*grid,0,1);
      ordered.sort((a,b)=>a.v-b.v||a.row.wavelength-b.row.wavelength);
      for(const sample of ordered){
        const last=groups.at(-1);
        if(last&&sample.v-last.hi<=8*guard){last.hi=sample.v;last.samples.push(sample);}
        else groups.push({lo:sample.v,hi:sample.v,samples:[sample]});
      }
      const consecutive=(a,b)=>a&&b&&Math.abs(a.samples.at(-1).row.wavelength-b.samples[0].row.wavelength)===5;
      for(const [i,g] of groups.entries()){
        if(counter>=spectrumDots.capacity)break;
        const before=groups[i-1],after=groups[i+1];
        // Midpoint partitions in the physical measuring direction. Adjacent
        // observed 5 nm samples make one uninterrupted identification band;
        // do not extend the old end caps across an absent sample. Shared
        // edges use the same Float32-exact binary grid, avoiding both colour
        // overlap and hairline gaps caused by independent instance rounding.
        const rawLow=Math.max(s.lo,consecutive(before,g)?-Infinity:g.lo-.0235,
            before?(before.hi+g.lo)*.5:-Infinity),
          rawHigh=Math.min(s.hi,consecutive(g,after)?Infinity:g.hi+.0235,
            after?(g.hi+after.lo)*.5:Infinity);
        let lowT=snap(fraction(rawLow)),highT=snap(fraction(rawHigh));
        // A genuine last-division hit is still on the paper. Round toward
        // its point only when necessary, never outside the two exact ends.
        if(lowT>fraction(g.lo))lowT=clamp(Math.floor(fraction(g.lo)/grid)*grid,0,1);
        if(highT<fraction(g.hi))highT=clamp(Math.ceil(fraction(g.hi)/grid)*grid,0,1);
        if(!(highT>lowT))continue;
        const low=s.lo+span*lowT,high=s.lo+span*highT;
        const waves=g.samples.map(o=>o.row.wavelength);
        // A group that cannot be separately drawn uses the existing neutral
        // identification ink, not an invented representative optical hue.
        const tone=waves.length===1?colorFor(waves[0]):0x79704d;
        // Broaden only across the unmeasured axis of the receiving paper;
        // the two calibrated edges, true ray spots and ruler stay where
        // they were. The wider stripe remains in the central blank panel.
        tr.position.set(0,(lowT+highT)*.5,0);tr.quaternion.copy(rot);tr.scale.set(.38,highT-lowT,1);tr.updateMatrix();
        spectrumDots.setMatrixAt(counter,tr.matrix);spectrumDots.setColorAt(counter,col.set(tone));
        paintCells.push({wavelengths:waves,low,high,displayUnresolved:waves.length>1,ink:tone});counter++;
      }
      spectrumDots.count=counter;spectrumDots.instanceMatrix.needsUpdate=true;
      if(spectrumDots.instanceColor)spectrumDots.instanceColor.needsUpdate=true;
      spectrumDots.visible=counter>0;spectrumDots.userData={onlyActualHits:true,rows,paintCells};
    }
    function edgeNormal(p,t){
      let closest,lowest=Infinity;
      for(let i=0;i<t.length;i++){
        const a=t[i],d=delta(t[(i+1)%t.length],a),along=delta(p,a),d2=dot(d,d);
        const projection=clamp(dot(d,along)/d2,0,1),dist=Math.hypot(...delta(along,d.map(v=>v*projection)));
        if(dist<lowest){lowest=dist;closest=unit([-d[1],d[0]]);}
      }
      return closest;
    }
    let W=1,Ht=1,dpr=0,dead=false,contextLost=false,suspended=false,drawn=false,
      qNow=null,refNow=null,qStamp='',rStamp='',key='',poseKey='',
      boundsPaths=[],anchors=Object.create(null),paths2=[[],[]],refitAfterGrip=false,
      grabbable=[],travelReceipt=null;
    const travelFaces=routeGuides.map(g=>g.rulerFace),travelInks=new Map(travelFaces.map(face=>[face,face.material.map]));
    const picker=new T.Raycaster(),pointerNdc=new T.Vector2(),screenBodies=new WeakSet(),
      lampBodies=new WeakSet(),screenSolids=[],stopRay=new T.Raycaster(),stopFrom=V(),stopDirection=V();
    function displayedSegments(ray){
      const path=segments(ray);
      if(ray?.status!=='off-screen')return path;
      for(const piece of path){
        if(piece.kind!=='emergent')continue;
        stopFrom.set(...piece.from,0);stopDirection.set(...piece.to,0).sub(stopFrom);
        const extent=stopDirection.length();if(extent<1e-10)continue;
        stopRay.set(stopFrom,stopDirection.normalize());stopRay.near=1e-7;stopRay.far=extent;
        const contact=stopRay.intersectObjects(screenSolids,false)[0];
        if(contact){
          piece.to=[contact.point.x,contact.point.y];
          piece.clippedBy=contact.object.name;
          if(contact.face?.normal){
            const normal=contact.face.normal.clone().applyNormalMatrix(contactNormalMatrix.getNormalMatrix(contact.object.matrixWorld));
            terminalNormals.set(piece,normal.toArray());
          }
        }
      }
      return path;
    }
    function handleContextLost(e){
      e?.preventDefault?.();contextLost=true;drawn=false;travelReceipt=null;
    }
    function handleContextRestored(){
      if(dead)return;
      contextLost=false;W=0;Ht=0;dpr=0;poseKey='';drawn=false;
    }
    canvas.addEventListener?.('webglcontextlost',handleContextLost);
    canvas.addEventListener?.('webglcontextrestored',handleContextRestored);
    function exactStamp(q){
      if(!valid(q)||!q.paramsExact)return '';
      const p=q.paramsExact,keys=['i','a','b','d'];
      return keys.every(k=>typeof p[k]==='string')?
        keys.map(k=>p[k]).join('')+'|'+q.rays.length:'';
    }
    function optics(q,ref,mode,showNormal,showRef){
      const geometry=q.geometry,s=geometry.screen,tri=geometry.vertices;
      const rayList=q.rays,white=mode!=='pair'&&mode!=='red-violet',
        zero=q.paramsExact?.b!==undefined?String(q.paramsExact.b)==='0':q.params.b===0,
        red=q.red??q.r??rayList.at(-1),violet=q.violet??q.v??rayList[0];
      positionCrystal(tri);moveScreen(s,finite(q.params.d,0));
      if(!grabbable.length){
        // Only solid instrument surfaces can start a grab. Spectral marks,
        // glows and copper guides cannot invent a draggable screen.
        for(const part of [screen,prism,light,sourceStand,rails])part.traverseVisible(mesh=>{
          if(!mesh.isMesh||mesh.isInstancedMesh||mesh.userData.decoration||mesh.parent===edges||
             mesh.material?.transparent&&mesh!==crystal)return;
          grabbable.push(mesh);
          if(part===light&&/^(?:source-rubber-grip|emitter-machined-ring|light-source-back-cap|ceramic-emitter-cylinder)$/.test(mesh.name))lampBodies.add(mesh);
          if(part===screen){
            screenBodies.add(mesh);
            if(mesh.material?.transparent!==true)screenSolids.push(mesh);
          }
        });
      }
      const first=segments(red).find(p=>p.kind==='incident')||segments(violet).find(p=>p.kind==='incident');
      if(first){
        const a=first.from,d=delta(first.to,first.from);
        alignLamp(a,d);
        span(incoming,xyz(first.from),xyz(first.to),.033);
        span(incomingFrame,xyz(first.from),xyz(first.to),.053);
        const entryNormal=edgeNormal(first.to,tri);
        seatIncidentCap(incoming,entryNormal);
        seatIncidentCap(incomingFrame,entryNormal);
      }else{incoming.visible=incomingFrame.visible=false;}
      screen.updateWorldMatrix(true,true);
      const prepared=new Map(rayList.map(l=>[l,displayedSegments(l)])),
        shown=l=>prepared.get(l)??displayedSegments(l);
      useGlyph(glyphs[0],violet,!zero,white?.025:.034,shown(violet),geometry.faces,s);
      useGlyph(glyphs[1],red,!zero,white?.025:.034,shown(red),geometry.faces,s);
      useGlyph(glyphs[2],red,zero,.030,shown(red),geometry.faces,s);
      // In the white-light setting all actual 5 nm samples are considered;
      // path status is not interpolated between wavelengths.
      const entries=[];
      if(white&&!zero)for(const l of rayList)if(l!==violet&&l!==red)
        for(const piece of shown(l))if(piece.kind!=='incident')
          entries.push({...piece,color:colorFor(l.w),radius:piece.kind==='emergent'?.017:.015,wavelength:l.w,screenStatus:l.status,
            ...(piece.kind==='emergent'?{airCaps:airNormals(l,piece,s)}:{})});
      const glassPieces=[],airPieces=[],ordinary=[];
      for(const e of entries)(e.kind==='internal'||e.kind==='reflected'?glassPieces:e.kind==='emergent'?airPieces:ordinary).push(e);
      useSegmentBatch(sampleBatch,ordinary);reflectedSpectrum(glassPieces,geometry.faces);outgoingSpectrum(airPieces);
      spectrumMarks(white&&!zero?rayList:[],s);
      placeMark(tokens.v,violet,s,!zero);placeMark(tokens.r,red,s,!zero);placeMark(tokens.c,red,s,zero);
      const retained=showRef&&ref?.geometry&&Array.isArray(ref.rays),
        rv=retained?(ref.violet??ref.v??ref.rays[0]):null,rr=retained?(ref.red??ref.r??ref.rays.at(-1)):null;
      const refs=retained?[rv,rr].flatMap(shown).filter(l=>l.kind!=='incident'):[];
      writeDashes(refPaths,refs.map(p=>[p.from,p.to]),.199);
      ghost.visible=!!retained;
      const refZero=retained&&(ref.paramsExact?.b!==undefined?String(ref.paramsExact.b)==='0':ref.params.b===0);
      placeMark(tokens.rv,rv,s,!!retained&&!refZero);placeMark(tokens.rr,rr,s,!!retained);
      const firstContact=geometry.entry??first?.to,normAt=[];
      if(showNormal&&vector(firstContact))normAt.push({p:firstContact,n:edgeNormal(firstContact,tri)});
      if(showNormal)for(const l of [red,violet]) {
        const pp=segments(l).find(p=>p.kind==='internal')?.to;
        if(vector(pp)&&!normAt.some(x=>Math.hypot(...delta(pp,x.p))<.025))
          normAt.push({p:pp,n:vector(l.exitNormal)?l.exitNormal:edgeNormal(pp,tri)});
      }
      const normalPieces=normAt.map(({p,n})=>[bump(p,n,-.73),bump(p,n,.73)]);
      writeDashes(normals,normalPieces,.152);normalGroup.visible=!!showNormal;
      normalGroup.userData={contacts:normAt.map(x=>x.p),normals:normAt.map(x=>x.n),onlyActualBoundaryNormals:true};
      const displayRays=white?rayList:[violet,red];
      boundsPaths=[...(first?[first]:[]),...displayRays.flatMap(shown),...refs].flatMap(p=>[p.from,p.to]);
      boundsPaths.push(...normalPieces.flat());
      paths2=[shown(violet),shown(red)];
      anchors={source:first?.from,entry:firstContact,prism:tri[0],screen:s.center,'screen-low':s.low,'screen-high':s.high,
        light:first?.from,red:red?.screenHit,violet:violet?.screenHit,'red-exit':red?.exit,'violet-exit':violet?.exit};
      scene.userData={geometricRayModel:true,measurementUnitMM:MM,
        showsLightPower:false,screenShownAt:q.params.d,noDispersion:zero,mode:white?'spectrum':'pair'};
    }
    function paintCursor(options){
      let count=0;
      for(const [j,part] of pseudoCursor.entries()){
        const {node,base}=part,key=j?'red':'violet',a=options?.[key];
        // The app controls progress; a stale pointer from a previous optic
        // cannot create an animated beam outside the current physical path.
        const path=vector(a)&&paths2[j].find(p=>{
          const d=delta(p.to,p.from),x=delta(a,p.from),L2=dot(d,d);
          if(L2<1e-15)return false;
          const t=dot(d,x)/L2;
          return t>=-2e-8&&t<=1+2e-8&&Math.hypot(x[0]-d[0]*t,x[1]-d[1]*t)<2e-6;
        });
        node.visible=!!path;
        if(path){
          node.position.set(...a,0);
          // These are optical-clock symbols, not the width of light.
          // Keep actual centres and ordinary opaque-geometry occlusion,
          // but turn their existing outlines toward the viewer so a lawful
          // full orbit does not collapse them to a line. Nested circular
          // and diamond radii also keep both at one true common centre.
          node.quaternion.copy(eye.quaternion);
          const pixel=(eye.top-eye.bottom)/Ht;
          node.scale.setScalar(Math.min(.65,pixel*(key==='red'?6:3.5)));
          const ray=qNow?.[key];
          if(ray?.status==='tir'&&(path.kind==='internal'||path.kind==='reflected')&&Array.isArray(qNow.geometry.faces))
            fitCursorToGlass(part,a,qNow.geometry.faces);
          else node.geometry=base;
          node.userData={currentPathPoint:a,visualClockOnly:true,notMeasuredGroupDelay:true};
          count++;
        }else{
          node.geometry=part.rest;node.quaternion.identity();node.scale.setScalar(.092);
        }
      }
      pulseGroup.visible=count>0;
    }

    // A local close look may start only on the actual currently drawn
    // signed displacement ruler. The general full-rail camera and grip
    // fitting rules do not participate in this optional read view.
    const travelFields=['visible','colorWrite','opacity','side','transparent','depthTest','depthWrite'];
    const travelBox=()=>{
      const r=canvas.getBoundingClientRect?.();
      return r&&[r.left,r.top,r.width,r.height,canvas.clientWidth,canvas.clientHeight].every(Number.isFinite)&&
        r.width>36&&r.height>36?{left:r.left,top:r.top,width:r.width,height:r.height,w:canvas.clientWidth,h:canvas.clientHeight}:null;
    };
    const sameTravelSize=(a,b)=>a&&b&&a.width===b.width&&a.height===b.height&&a.w===b.w&&a.h===b.h;
    const travelEye=()=>({world:eye.matrixWorld.clone(),projection:eye.projectionMatrix.clone(),layers:eye.layers.mask});
    const sameTravelEye=f=>f.world.equals(eye.matrixWorld)&&f.projection.equals(eye.projectionMatrix)&&f.layers===eye.layers.mask;
    const travelMain=()=>!renderer.getRenderTarget?.()&&!renderer.getScissorTest?.();
    function travelSurface(face){
      const g=face.geometry,m=face.material;
      return {g,m,ink:m.map,inkVersion:m.map?.version,world:face.matrixWorld.clone(),layers:face.layers.mask,
        position:g.attributes.position?.version,index:g.index?.version,size:g.index?.count??g.attributes.position?.count??0,
        start:g.drawRange.start,count:g.drawRange.count,fields:travelFields.map(k=>m[k])};
    }
    function sameTravelSurface(f,face){
      const g=face.geometry,m=face.material;
      return !!(f&&f.g===g&&f.m===m&&f.ink===m.map&&m.map===travelInks.get(face)&&f.inkVersion===m.map.version&&
        f.world.equals(face.matrixWorld)&&f.layers===face.layers.mask&&f.position===g.attributes.position?.version&&
        f.index===g.index?.version&&f.size===(g.index?.count??g.attributes.position?.count??0)&&
        f.start===g.drawRange.start&&f.count===g.drawRange.count&&travelFields.every((k,i)=>Object.is(f.fields[i],m[k])));
    }
    function drawTravelRuler(){
      scene.updateMatrixWorld(true);eye.updateMatrixWorld(true);
      const f={camera:travelEye(),surfaces:new Map(travelFaces.map(face=>[face,travelSurface(face)])),drawn:new Map()};
      const before=scene.onBeforeRender,after=scene.onAfterRender,previous=new Map();
      let open=false,done=false,invalid=false;
      scene.onBeforeRender=function(owner,s,c,target){
        before?.apply(this,arguments);
        if(open||done||owner!==renderer||s!==scene||c!==eye||target!==null||!travelMain()||!sameTravelEye(f.camera))invalid=true;
        open=true;
      };
      scene.onAfterRender=function(owner,s,c){
        done=open&&!invalid&&owner===renderer&&s===scene&&c===eye&&travelMain()&&sameTravelEye(f.camera);open=false;
        after?.apply(this,arguments);
      };
      for(const face of travelFaces){
        const prior=face.onAfterRender;previous.set(face,prior);
        face.onAfterRender=function(owner,s,c,g,m,group){
          prior?.apply(this,arguments);
          const state=f.surfaces.get(face);
          if(this!==face||!open||invalid||owner!==renderer||s!==scene||c!==eye||!travelMain()||
             !sameTravelEye(f.camera)||!sameTravelSurface(state,face)||g!==state.g||m!==state.m||group!==null||
             !m.visible||!m.colorWrite||!(m.opacity>0)||g.drawRange.start!==0||!(g.drawRange.count>=state.size)||
             !Number.isInteger(state.size)||state.size<3)return;
          f.drawn.set(face,state.size);
        };
      }
      try{renderer.render(scene,eye);}finally{
        scene.onBeforeRender=before;scene.onAfterRender=after;
        for(const [face,fn] of previous)face.onAfterRender=fn;
      }
      return done&&!invalid&&sameTravelEye(f.camera)?f:null;
    }
    const travelPicker=new T.Raycaster();
    function travelRulerFocusAt(q,clientX,clientY){
      const f=travelReceipt,r=travelBox(),gl=renderer.getContext?.();
      if(!f||!screenGripReady()||f.q!==q||qNow!==q||f.gl!==gl||gl?.canvas!==canvas||
         gl.isContextLost?.()!==false||renderer.info?.render?.frame!==f.frame||
         f.buffer[0]!==gl.drawingBufferWidth||f.buffer[1]!==gl.drawingBufferHeight||f.dpr!==(root.devicePixelRatio||1)||
         !sameTravelSize(f.box,r)||!sameTravelEye(f.draw.camera)||!travelMain()||
         canvas.ownerDocument?.hidden||![clientX,clientY].every(Number.isFinite))return null;
      const u=(clientX-r.left)/r.width,v=(clientY-r.top)/r.height;
      if(u<0||u>1||v<0||v>1)return null;
      travelPicker.setFromCamera({x:2*u-1,y:1-2*v},eye);travelPicker.near=eye.near;travelPicker.far=eye.far;
      const solids=[];scene.traverseVisible(o=>{const m=o.material;if(o.isMesh&&m&&!Array.isArray(m)&&
        !m.transparent&&m.visible!==false&&m.colorWrite!==false&&m.depthWrite!==false)solids.push(o);});
      const hit=travelPicker.intersectObjects(solids,false)[0],face=hit?.object,count=f.draw.drawn.get(face);
      if(!count||!sameTravelSurface(f.draw.surfaces.get(face),face)||!Number.isInteger(hit.faceIndex)||
         hit.faceIndex<0||hit.faceIndex*3+3>count)return null;
      const dir=eye.getWorldDirection(V()),normal=V(0,0,1).transformDirection(face.matrixWorld),
        upright=V(0,1,0).transformDirection(face.matrixWorld);
      if(dir.dot(normal)>=-.38||Math.abs(dir.dot(upright))>.82)return null;
      const startScale=(eye.top-eye.bottom)/r.height,minScale=.0105;
      if(!(startScale>minScale*1.04))return null;
      return {side:travelFaces.indexOf(face),point:face.parent.worldToLocal(hit.point.clone()).toArray(),
        startScale,minScale,scale:startScale,anchorX:2*u-1,anchorY:1-2*v};
    }
    const temp=V(),p1=V();
    function frame(o,view){
      const a=view==='front'||view==='side'?{azimuth:0,elevation:0}:view==='top'?{azimuth:0,elevation:90}:
        view==='bottom'?{azimuth:0,elevation:-90}: {...defaults,...o},
        shot=O.pose(a,[.65,-1.08,0],28);
      eye.position.fromArray(shot.position);eye.up.fromArray(shot.up);eye.lookAt(.65,-1.08,0);eye.updateMatrixWorld(true);
      let left=Infinity,right=-Infinity,lo=Infinity,hi=-Infinity;
      function point(u){
        temp.copy(u).applyMatrix4(eye.matrixWorldInverse);
        left=Math.min(left,temp.x);right=Math.max(right,temp.x);lo=Math.min(lo,temp.y);hi=Math.max(hi,temp.y);
      }
      hardware.traverseVisible(n=>{
        if(!n.isMesh||n.isInstancedMesh||n.userData.decoration)return;
        if(!n.geometry.boundingBox)n.geometry.computeBoundingBox();
        const b=n.geometry.boundingBox;
        for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
          p1.set(x,y,z).applyMatrix4(n.matrixWorld);point(p1);
        }
      });
      for(const [x,y] of boundsPaths)point(p1.set(x,y,0));
      const aspect=W/Ht,usableW=Math.max(W*.86,W-(W<460?27:59)),
        usableH=Math.max(Ht*.71,Ht-(W<460?48:63)), zoom=view==='orbit'?clamp(finite(o?.zoom,1),.70,2.55):1,
        wide=Math.max((right-left+.34)*Ht/(2*usableW),(hi-lo+.36)*Ht/(2*usableH),1.36),
        safe=Math.max((right-left+.20)*Ht/(2*Math.max(W*.95,W-10)),(hi-lo+.23)*Ht/(2*Math.max(Ht*.90,Ht-17))),
        crops=o?.allowCrop===true&&view==='orbit';
      let radius=crops?wide/zoom:Math.max(safe,wide/zoom),mx=(right+left)*.5,my=(hi+lo)*.5;
      if(!crops){
        // Gripping freezes the CSS projection so the detector stays under
        // the pointer. Fit its actual receiving surface over the whole rail
        // before the grab, not just over the currently selected position.
        const s=qNow.geometry.screen,d=qNow.params.d;
        for(const at of travel)for(const y of [s.lo,s.hi])for(const z of [-s.z,s.z]){
          const [x,y0]=bump(bump(s.center,s.normal,(at-d)/MM),s.tangent,y);
          point(p1.set(x,y0,z));
        }
        const rim=.085;
        radius=Math.max(radius,(right-left+2*rim)/(2*aspect),(hi-lo+2*rim)/2);
        mx=clamp(mx,right+rim-radius*aspect,left-rim+radius*aspect);
        my=clamp(my,hi+rim-radius,lo-rim+radius);
      }
      const focus=view==='orbit'?o?.travelFocus:null,r=focus?travelBox():null,face=focus?travelFaces[focus.side]:null;
      if(face&&r&&Array.isArray(focus.point)&&focus.point.length===3&&focus.point.every(Number.isFinite)&&
          Number.isFinite(focus.scale)&&focus.startScale>focus.minScale&&focus.minScale>0){
        // Keep this specific original local scale contact, not the global
        // rig's crop option. A narrow viewport reads a local signed segment.
        face.parent.updateWorldMatrix(true,true);
        const p=face.parent.localToWorld(temp.fromArray(focus.point)).applyMatrix4(eye.matrixWorldInverse),
          remaining=clamp(Math.log(focus.scale/focus.minScale)/Math.log(focus.startScale/focus.minScale),0,1);
        radius=focus.scale*r.height*.5;
        mx=p.x-focus.anchorX*remaining*radius*aspect;
        my=p.y-focus.anchorY*remaining*radius;
      }
      eye.left=mx-radius*aspect;eye.right=mx+radius*aspect;eye.bottom=my-radius;eye.top=my+radius;
      eye.updateProjectionMatrix();
      prismShadow.visible=eye.position.y>0;
    }
    function valid(q){
      return q&&q.ok!==false&&q.params&&q.geometry&&Array.isArray(q.rays)&&
        q.rays.length>0&&Array.isArray(q.geometry.vertices)&&q.geometry.vertices.length===3&&
        q.geometry.vertices.every(vector)&&vector(q.geometry.screen?.center)&&vector(q.geometry.screen?.normal)&&vector(q.geometry.screen?.tangent);
    }
    function render(o={}){
      travelReceipt=null;
      if(dead||contextLost||!valid(o.solution))return false;
      const q=o.solution,view=o.view==='front'||o.view==='side'||o.view==='top'||o.view==='bottom'?o.view:'orbit',
        camera=o.camera||defaults;
      const size=(client,parent,backing)=>Math.round(finite(client,finite(parent,finite(backing,0))));
      const w=size(canvas.clientWidth,canvas.parentElement?.clientWidth,canvas.width),
        h=size(canvas.clientHeight,canvas.parentElement?.clientHeight,canvas.height);
      // A real zero layout measurement means hidden, not "use the old
      // backing size". During fullscreen it can also be transiently tiny.
      // Keep valid optical state, but no GPU work or stale pixel coordinates.
      if(canvas.hidden===true||w<36||h<36){suspended=true;return true;}
      suspended=false;
      const pr=Math.min(root.devicePixelRatio||1,w>=750?1.51:1.70);
      if(w!==W||h!==Ht||pr!==dpr){
        if(typeof renderer.setDrawingBufferSize==='function')renderer.setDrawingBufferSize(w,h,pr);
        else {if(pr!==dpr)renderer.setPixelRatio(pr);renderer.setSize(w,h,false);}
        W=w;Ht=h;dpr=pr;
      }
      const nowStamp=q===qNow?qStamp:exactStamp(q),refStamp=o.reference===refNow?rStamp:exactStamp(o.reference),
        drawKey=[o.mode,o.showNormals,o.showReference].join('|'),
        changed=(!qNow||(q!==qNow&&(!nowStamp||nowStamp!==qStamp)))||
          (o.reference!==refNow&&(!refStamp||refStamp!==rStamp))||drawKey!==key;
      if(changed){
        optics(q,o.reference,o.mode,o.showNormals,o.showReference);
        key=drawKey;scene.updateMatrixWorld(true);
      }
      qNow=q;refNow=o.reference;qStamp=nowStamp;rStamp=refStamp;
      const focus=Array.isArray(camera.travelFocus?.point)&&camera.travelFocus.point.length===3?camera.travelFocus:null;
      const viewKey=[view,w,h,camera.azimuth,camera.elevation,camera.zoom,camera.allowCrop,
        focus?[focus.side,...focus.point,focus.scale].join(':'):''].join('|');
      if(o.holdFrame===true&&viewKey===poseKey){
        if(changed)refitAfterGrip=true;
      }else if(changed||viewKey!==poseKey||refitAfterGrip){
        frame(camera,view);poseKey=viewKey;refitAfterGrip=false;
      }
      paintCursor(o.pulse);
      if(view==='orbit'&&!focus){
        const gl=renderer.getContext?.(),before=renderer.info?.render?.frame,box=travelBox(),ratio=root.devicePixelRatio||1,
          buffer=[gl?.drawingBufferWidth,gl?.drawingBufferHeight],draw=drawTravelRuler(),after=renderer.info?.render?.frame,nextBox=travelBox();
        if(draw&&gl&&renderer.getContext?.()===gl&&gl.canvas===canvas&&gl.isContextLost?.()===false&&
            Number.isFinite(before)&&Number.isFinite(after)&&after>before&&renderer.info?.render?.triangles>0&&
            sameTravelSize(box,nextBox)&&box.left===nextBox.left&&box.top===nextBox.top&&ratio===(root.devicePixelRatio||1)&&
            buffer[0]>1&&buffer[1]>1&&buffer[0]===gl.drawingBufferWidth&&buffer[1]===gl.drawingBufferHeight)
          travelReceipt={q,gl,frame:after,box,buffer,dpr:ratio,draw};
      }else renderer.render(scene,eye);
      drawn=true;return true;
    }
    function project(x,y=0,z=0){
      if(dead||contextLost||suspended||!drawn)return null;
      if(typeof x==='string')x=anchors[x];
      if(Array.isArray(x))return project(x[0],x[1],x[2]??0);
      if(![x,y,z].every(Number.isFinite))return null;
      const p=temp.set(x,y,z).project(eye);
      return [(p.x+1)*W/2,(1-p.y)*Ht/2];
    }
    function screenGripReady(){
      return !dead&&!contextLost&&!suspended&&drawn&&!canvas.hidden&&
        W===canvas.clientWidth&&Ht===canvas.clientHeight&&!renderer.getContext?.()?.isContextLost?.();
    }
    function pickScreen(clientX,clientY){
      if(!screenGripReady()||![clientX,clientY].every(Number.isFinite))return null;
      const rect=canvas.getBoundingClientRect?.();
      if(!rect||!(rect.width>0&&rect.height>0))return null;
      const u=(clientX-rect.left)/rect.width,v=(clientY-rect.top)/rect.height;
      if(u<0||u>1||v<0||v>1)return null;
      const {center,normal}=qNow.geometry.screen;
      // CSS pixels, not GPU pixels. Orthographic projection has the same
      // spindle vector at every point on the rigid detector carriage.
      const p=project(center),r=project(bump(center,normal));
      const dx=(r[0]-p[0])*rect.width/W,dy=(r[1]-p[1])*rect.height/Ht,d=dx*dx+dy*dy;
      if(d<4)return null; // camera looking along the travel axis
      picker.setFromCamera(pointerNdc.set(u*2-1,1-v*2),eye);
      const front=picker.intersectObjects(grabbable,false)[0];
      return screenBodies.has(front?.object)?{kind:'screen',x:MM*dx/d,y:MM*dy/d,sample:qNow,
        left:rect.left,top:rect.top,width:rect.width,height:rect.height,layoutW:W,layoutH:Ht}:null;
    }
    // Translate a visible physical grip along its actual optical arc. It
    // circles the fixed first-face entry (not the screen centre or the moving
    // lamp pivot). Restrict picking to the exposed barrel, never through glass,
    // a lamp mounting post, or the front lens.
    function pickLamp(clientX,clientY){
      if(dead||contextLost||suspended||!drawn||canvas.hidden||W!==canvas.clientWidth||Ht!==canvas.clientHeight||
        ![clientX,clientY].every(Number.isFinite))return null;
      const rect=canvas.getBoundingClientRect?.(),entry=qNow?.red?.entry;
      if(!rect||!(rect.width>0&&rect.height>0)||!vector(entry))return null;
      const u=(clientX-rect.left)/rect.width,v=(clientY-rect.top)/rect.height;
      if(u<0||u>1||v<0||v>1)return null;
      picker.setFromCamera(pointerNdc.set(u*2-1,1-v*2),eye);
      const hit=picker.intersectObjects(grabbable,false)[0];
      if(!lampBodies.has(hit?.object))return null;
      const h=hit.point,b=project(h.x,h.y,h.z),px=project(h.x+1,h.y,h.z),py=project(h.x,h.y+1,h.z),
        ax=(px[0]-b[0])*rect.width/W,ay=(px[1]-b[1])*rect.height/Ht,
        bx=(py[0]-b[0])*rect.width/W,by=(py[1]-b[1])*rect.height/Ht,det=ax*by-ay*bx,
        trace=ax*ax+ay*ay+bx*bx+by*by,maxSq=(trace+Math.sqrt(Math.max(0,trace*trace-4*det*det)))*.5,
        minScale=maxSq>0?Math.abs(det)/Math.sqrt(maxSq):0; // singular values in CSS px/unit
      const rx=h.x-entry[0],ry=h.y-entry[1];
      if(minScale<4||minScale<.18*Math.sqrt(maxSq)||Math.hypot(rx*ax+ry*bx,rx*ay+ry*by)<22)return null;
      return {kind:'lamp',sample:qNow,rx,ry,xx:by/det,xy:-bx/det,yx:-ay/det,yy:ax/det,
        left:rect.left,top:rect.top,width:rect.width,height:rect.height,layoutW:W,layoutH:Ht};
    }
    function destroy(){
      if(dead)return;dead=true;drawn=false;travelReceipt=null;
      canvas.removeEventListener?.('webglcontextlost',handleContextLost);
      canvas.removeEventListener?.('webglcontextrestored',handleContextRestored);
      qNow=refNow=null;boundsPaths=[];paths2=[[],[]];anchors=Object.create(null);grabbable=[];screenSolids.length=0;
      scene.traverse(n=>{if(n.isInstancedMesh)n.dispose();});
      for(const a of assets)a.dispose();assets.clear();scene.clear();
      renderer.dispose();
      if(canvas.style)canvas.style.background=old??'';
    }
    return Object.freeze({render,project,pickScreen,pickLamp,screenGripReady,travelRulerFocusAt,destroy});
  }
  return Object.freeze({create,defaults,scaleMM:MM,halfPrismDepth:THICK});
});
