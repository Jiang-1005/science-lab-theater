/* Visual comparison only: identical solvent geometry, one external clock and no chemical-particle story. */
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(root);
  else root.StirDissolveStage=build(root);
})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  const FRONT_VIEW=Object.freeze({yaw:-.15,pitch:.36,zoom:1});
  const FLOOR=.732, WATER_LEVEL=3.74, CENTRES=3.83, FONT='"Noto Sans CJK SC","Noto Sans SC","Microsoft YaHei",system-ui,sans-serif';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const finite=(v,a)=>Number.isFinite(v)?v:a;
  const fold=v=>((v+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
  const visualRate=Object.freeze([0,1.05,2.05,3.00]);
  const toolSpec=Object.freeze({
    shaft:Object.freeze({radius:.079,height:4.297,y:3.83}),
    paddle:Object.freeze({width:1.614,height:.235,depth:.205,round:.082,y:1.745}),
    journal:Object.freeze({radius:.11,height:.272,y:1.79})
  });
  const rotationAt=(stir,t)=>stir?fold(t*visualRate[stir]):0;
  // Orthographic front projection of the rotating rounded-box paddle.
  // A bevel uses two quarter-arc segments in rounded(), so the x/z
  // support is the maximum of its two endpoints and 45-degree vertex.
  // This is visual pose only, never the assumed dissolution rate.
  function frontToolProjection(stir,t){
    if(!Number.isInteger(stir)||stir<0||stir>3||!Number.isFinite(t))return null;
    const angle=rotationAt(stir,t),p=toolSpec.paddle,b=Math.min(p.depth*.21,p.round*.24,p.height*.17),
      c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
    const paddleWidth=2*((p.width/2-b)*c+(p.depth/2-b)*s+b*Math.max(c,s,(c+s)*Math.SQRT1_2));
    return Object.freeze({angle,paddleWidth,shaft:toolSpec.shaft,paddle:p,journal:toolSpec.journal,floor:FLOOR,waterLevel:WATER_LEVEL});
  }


  function createRig(T,makeCanvas){
    const bag=new Set(),pool=new Map();
    function release(){
      for(const o of bag)o.dispose?.();bag.clear();pool.clear();
    }
    try{return assembleRig(T,makeCanvas,bag,pool,release);}
    catch(e){release();throw e;}
  }
  function assembleRig(T,makeCanvas,bag,pool,release){
    const pos=(o,v)=>{if(v)o.position.set(...v);return o;};
    const G=(n,p,v)=>{const o=pos(new T.Group(),v);o.name=n;p?.add(o);return o;};
    const mesh=(n,p,g,m,v)=>{const o=pos(new T.Mesh(g,m),v);o.name=n;p.add(o);bag.add(g);return o;};
    function M(c,p={}){
      const m=new T.MeshStandardMaterial({color:c,roughness:.42,metalness:.15,...p});bag.add(m);return m;
    }
    function rounded(w,h,d,r){
      const k=[w,h,d,r].join('|');if(pool.has(k))return pool.get(k);
      const b=Math.min(d*.21,r*.24,h*.17),x=w/2-b,y=h/2-b,rr=Math.min(r-b,x*.92,y*.92),s=new T.Shape();
      s.moveTo(-x+rr,-y);s.lineTo(x-rr,-y);s.quadraticCurveTo(x,-y,x,-y+rr);
      s.lineTo(x,y-rr);s.quadraticCurveTo(x,y,x-rr,y);s.lineTo(-x+rr,y);s.quadraticCurveTo(-x,y,-x,y-rr);
      s.lineTo(-x,-y+rr);s.quadraticCurveTo(-x,-y,-x+rr,-y);
      const m=new T.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:7,steps:1});
      m.translate(0,0,-(d-2*b)*.5);pool.set(k,m);return m;
    }
    const B=(n,p,w,h,d,r,m,...v)=>mesh(n,p,rounded(w,h,d,r),m,v);
    const C=(n,p,r,h,m,v,segments=36)=>mesh(n,p,new T.CylinderGeometry(r,r,h,segments),m,v);
    const L=(profile,n=96)=>new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),n);
    const white=M(0xf2ecda,{roughness:.49,metalness:.08}),
      chrome=M(0xb8c7b9,{roughness:.35,metalness:.42}),
      dull=M(0x6e9282,{roughness:.47,metalness:.27}),
      slate=M(0x6f9099,{roughness:.49,metalness:.25}),
      bronze=M(0xa88454,{roughness:.39,metalness:.37}),
      rubber=M(0x576e64,{roughness:.68,metalness:.04}),
      paddles=M(0x739a88,{roughness:.37,metalness:.36}),
      contrast=M(0xb99b62,{roughness:.45,metalness:.24});
    const glass=M(0xc6e8ec,{roughness:.21,metalness:.08,transparent:true,opacity:.194,side:T.DoubleSide,depthWrite:false});
    const glassEdge=M(0x7daca9,{roughness:.26,metalness:.11,transparent:true,opacity:.635,side:T.DoubleSide,depthWrite:false});
    const water=M(0x82bcca,{roughness:.28,metalness:.02,transparent:true,opacity:.159,side:T.DoubleSide,depthWrite:false});
    const waterTop=M(0xa2d1d7,{roughness:.24,metalness:.09,transparent:true,opacity:.169,side:T.DoubleSide,depthWrite:false});
    const wetEdge=M(0x73a5a8,{roughness:.34,metalness:.09,transparent:true,opacity:.55,side:T.DoubleSide,depthWrite:false});
    const solidMat=M(0xffffff,{roughness:.84,metalness:0,vertexColors:true});
    const rig=G('stir-dissolve-rig');
    const base=G('stir-dissolve-open-bench',rig),feet=[];
    for(const z of [-3.43,3.40]){
      B('stir-dissolve-bench-rail',base,14.20,.31,.314,.148,white,0,.043,z);
      B('stir-dissolve-bench-edge-inlay',base,13.76,.043,.041,.020,bronze,0,.118,z+(z<0?-.160:.160));
    }
    for(const x of [-6.88,0,6.88]){
      B('stir-dissolve-open-brace',base,.279,.254,6.64,.120,chrome,x,.044,0);
      for(const z of [-3.10,3.09])feet.push(B('stir-dissolve-rubber-foot',base,.46,.210,.46,.104,rubber,x,-.148,z));
    }
    // Closed *glass material* shell with a genuinely open top, actual wall and thick bottom.
    const glassGeometry=L([[0,.471],[2.50,.471],[2.69,.486],[2.767,.534],[2.792,.620],[2.831,4.970],
      [2.873,5.093],[2.865,5.172],[2.817,5.203],[2.752,5.184],[2.692,5.135],[2.638,4.971],
      [2.596,.855],[2.532,.768],[2.400,.729],[0,.729]],112);
    // A frosted graduation is a surface treatment, not a box sunk into the
    // transparent vessel. Follow the original lathe facets at their exact
    // seams and taper. All ten strokes share just two small surface meshes.
    const [lowerWall,upperWall]=glassGeometry.parameters.points.slice(4,6);
    const wallSlope=(upperWall.x-lowerWall.x)/(upperWall.y-lowerWall.y);
    const outsideAt=y=>lowerWall.x+(y-lowerWall.y)*wallSlope;
    function printedStroke(length){
      const refRadius=outsideAt(2.64),theta0=.68,step=2*Math.PI/glassGeometry.parameters.segments,
        half=length*.5,cap=.0115,positions=[],faces=[],cuts=new Set([-half,half]);
      // Round the ends in surface arclength, like a real masked glass mark.
      for(const sign of [-1,1])for(let j=1;j<=4;j++)
        cuts.add(sign*(half-cap+cap*Math.cos(j*Math.PI/8)));
      for(let k=Math.ceil((theta0-half/refRadius)/step);k*step<theta0+half/refRadius;k++)
        cuts.add((k*step-theta0)*refRadius);
      let prev=null;
      for(const s of [...cuts].sort((a,b)=>a-b)){
        const a=theta0+s/refRadius,mid=(Math.floor(a/step)+.5)*step,
          facet=Math.cos(step*.5)/Math.cos(a-mid),
          dy=Math.abs(s)>=half-1e-10?0:Math.sqrt(Math.max(0,cap*cap-Math.max(0,Math.abs(s)-half+cap)**2));
        function point(y){
          const radius=(1+y*wallSlope/refRadius)*facet+.0012/refRadius;
          const k=positions.length/3;
          positions.push(Math.sin(a)*radius,y,Math.cos(a)*radius);return k;
        }
        const low=point(-dy),high=dy===0?low:point(dy);
        if(prev){
          if(prev[0]!==prev[1])faces.push(prev[0],low,prev[1]);
          if(low!==high)faces.push(low,high,prev[1]);
        }
        prev=[low,high];
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setIndex(faces);g.computeVertexNormals();return g;
    }
    const graduation=[printedStroke(.456),printedStroke(.283)];
    const fluidGeo=L([[0,FLOOR],[2.394,FLOOR],[2.506,.761],[2.588,.853],[2.615,WATER_LEVEL]],112);
    const surfaceGeo=new T.CircleGeometry(2.615,112);
    const rimGeo=new T.TorusGeometry(2.804,.053,10,96);
    const bottomRing=new T.TorusGeometry(2.743,.042,9,96);
    const cradleGeometry=new T.TorusGeometry(2.45,.084,12,100);
    const waterLine=new T.TorusGeometry(2.606,.020,8,96);
    function bedGeometry(){
      const g=L([[0,0],[1.54,0],[1.752,.043],[1.850,.117],[1.903,.154],[1.773,.267],[1.551,.387],
        [1.30,.453],[1.045,.535],[.68,.594],[.31,.616],[0,.610]],76);
      const data=g.attributes.position,v=new T.Color(),b=new T.Color(0xb68e4e),eu=new T.Color(0xddb66f),colour=[];
      for(let i=0;i<data.count;i++){
        const x=data.getX(i), z=data.getZ(i),y=data.getY(i),a=Math.atan2(z,x),rr=Math.hypot(x,z);
        const wave=1+.057*Math.sin(3*a+.81)+.038*Math.sin(7*a-.52)+.011*Math.cos(13*a+4*y);
        const bump=(.016*Math.sin(11*a+y*16)*Math.cos(rr*7)+.013*Math.sin(7*a+y*19))*Math.min(1,rr*.85);
        data.setXYZ(i,x*wave,y+(y>.003?bump:0),z*wave);
        v.copy(b).lerp(eu,clamp(.53+.28*Math.sin(16*rr+9*a)*Math.cos(18*a+6*y)+.14*y,.08,.89));colour.push(v.r,v.g,v.b);
      }
      g.setAttribute('color',new T.Float32BufferAttribute(colour,3));g.computeVertexNormals();
      return g;
    }
    const bed=bedGeometry();

    function readFace(n,p,w,h,px,py,loc){
      const page=makeCanvas?.();let t,c;
      if(page){page.width=px;page.height=py;c=page.getContext('2d');if(c){t=new T.CanvasTexture(page);t.colorSpace=T.SRGBColorSpace;bag.add(t);}}
      const m=new T.MeshBasicMaterial({map:t||null,color:t?0xffffff:0xb3c8b3,toneMapped:false});bag.add(m);
      return {node:mesh(n,p,new T.PlaneGeometry(w,h),m,loc),ctx:c,tex:t,last:null};
    }
    function text(c,s,x,y,size,color,weight=800,align='left',max){
      // Fixed hundred-step weights also work in Canvas implementations
      // which cannot parse variable-font intermediate numeric weights.
      c.fillStyle=color;c.font=weight+' '+size+'px '+FONT;c.textAlign=align;c.textBaseline='alphabetic';
      if(max)c.fillText(s,x,y,max);else c.fillText(s,x,y);
    }
    function cup(id,x,tone,ink){
      const g=G('stir-dissolve-station-'+id,rig,[x,0,0]);
      // Each set of three rubber-topped shoes seats on an open cradle.
      // Low connector tongues transfer the load to both existing bench rails.
      const cradle=mesh('stir-dissolve-cup-cradle',g,cradleGeometry,chrome,[0,.014,0]);
      cradle.rotation.x=-Math.PI/2;
      for(const z of [-2.914,2.914])
        B('stir-dissolve-cradle-tongue',g,.326,.146,1.152,.062,chrome,0,.014,z);
      for(let i=0;i<3;i++){
        const a=(i/3)*Math.PI*2+Math.PI*.1667,xx=Math.cos(a)*2.45,zz=Math.sin(a)*2.45;
        const shoe=B('stir-dissolve-cup-open-support',g,.692,.412,.421,.182,white,xx,.255,zz);
        shoe.rotation.y=-a;C('stir-dissolve-cup-support-cushion',g,.174,.079,rubber,[xx,.449,zz],24);
      }
      const bowl=mesh('stir-dissolve-beaker-'+id,g,glassGeometry,glass);bowl.renderOrder=4;
      bowl.userData.openTop=true;bowl.userData.floor=FLOOR;
      const upper=mesh('stir-dissolve-rolled-glass-rim-'+id,g,rimGeo,glassEdge,[0,5.177,0]);
      upper.rotation.x=-Math.PI/2;upper.renderOrder=5;
      const lower=mesh('stir-dissolve-bottom-glass-ring-'+id,g,bottomRing,glassEdge,[0,.554,0]);
      lower.rotation.x=-Math.PI/2;lower.renderOrder=5;
      const fluid=mesh('stir-dissolve-liquid-'+id,g,fluidGeo,water);fluid.renderOrder=2;
      fluid.userData.level=WATER_LEVEL;
      const meniscus=mesh('stir-dissolve-flat-liquid-top-'+id,g,surfaceGeo,waterTop,[0,WATER_LEVEL,0]);
      meniscus.rotation.x=-Math.PI/2;meniscus.renderOrder=3;
      const wetBorder=mesh('stir-dissolve-liquid-perimeter-'+id,g,waterLine,wetEdge,[0,WATER_LEVEL,0]);
      wetBorder.rotation.x=-Math.PI/2;wetBorder.renderOrder=3;
      for(let i=0;i<5;i++){
        const y=1.54+i*.55,r=outsideAt(y),
          stripe=mesh('stir-dissolve-frosted-height-mark',g,graduation[i%2],glassEdge,[0,y,0]);
        stripe.scale.set(r,1,r);stripe.renderOrder=5;
      }
      const residue=mesh('stir-dissolve-solid-'+id,g,bed,solidMat,[0,FLOOR,0]);
      residue.userData.geometryPurpose='relative aggregate volume, not individual particles';

      // The rear post and its inset clear the real glass. Extend the arm
      // back to the new mounting point, while keeping the motor and shaft centered.
      B('stir-dissolve-overhead-base',g,2.01,.28,1.03,.125,white,0,.307,-3.05);
      B('stir-dissolve-back-post',g,.319,5.89,.43,.138,chrome,0,3.179,-3.17);
      B('stir-dissolve-rear-slot',g,.048,5.30,.042,.018,dull,0,3.284,-2.945);
      B('stir-dissolve-cantilever',g,.505,.302,3.14,.141,chrome,0,6.245,-1.640);
      B('stir-dissolve-drive-housing',g,1.033,.654,.909,.263,white,0,6.263,-.111);
      B('stir-dissolve-drive-trim',g,.849,.086,.88,.035,tone,0,6.011,-.104);
      // Retain the bronze outer body. Its turned bore clears the rotating
      // drive sleeve below the shoulder and the narrower spindle shaft above.
      const bearing=mesh('stir-dissolve-drive-bearing',g,L([
        [.151,-.1455],[.201,-.1455],[.201,.1455],[.088,.1455],
        [.088,.024],[.151,-.006],[.151,-.1455]
      ],28),bronze,[0,5.950,0]);
      const tool=G('stir-dissolve-tool-'+id,g,[0,0,0]);
      const spec=toolSpec;
      const shaft=C('stir-dissolve-stir-shaft',tool,spec.shaft.radius,spec.shaft.height,chrome,[0,spec.shaft.y,0],24);
      const spindle=C('stir-dissolve-stir-drive-spindle',tool,.143,.598,dull,[0,5.634,0],28);
      const rotationIndex=B('stir-dissolve-stir-rotation-index',tool,.828,.097,.145,.047,contrast,0,5.611,0);
      const paddle=B('stir-dissolve-stir-end-paddle',tool,spec.paddle.width,spec.paddle.height,spec.paddle.depth,spec.paddle.round,paddles,0,spec.paddle.y,0);
      const tip=C('stir-dissolve-stir-journal',tool,spec.journal.radius,spec.journal.height,bronze,[0,spec.journal.y,0],24);
      tip.userData.mechanical=true;

      const label=G('stir-dissolve-meter-'+id,g,[0,.251,3.359]);label.rotation.x=-.246;
      B('stir-dissolve-meter-back',label,2.940,.924,.361,.185,white,0,.140,-.025);
      B('stir-dissolve-meter-metal-inset',label,2.836,.804,.116,.126,tone,0,.140,.168);
      const readout=readFace('stir-dissolve-readout-'+id,label,2.715,.728,516,136,[0,.14,.230]);
      // The second face sits on the outside of this station's rear rail.
      // A rear observer reads it directly, not through the vessel or drive mount.
      for(const dx of [-1.66,1.66])
        B('stir-dissolve-rear-gauge-foot',g,.56,.180,.364,.072,rubber,dx,.281,-3.522);
      const rearGauge=G('stir-dissolve-rear-gauge-'+id,g,[0,1.012,-3.665]);
      rearGauge.rotation.set(.12,Math.PI,0);
      B('stir-dissolve-rear-gauge-body',rearGauge,4.919,1.480,.270,.237,white,0,0,-.025);
      B('stir-dissolve-rear-gauge-bezel',rearGauge,4.783,1.370,.100,.171,tone,0,0,.101);
      const rear=mesh('stir-dissolve-readout-rear-'+id,rearGauge,readout.node.geometry,readout.node.material,[0,0,.156]);
      rear.scale.set(4.636/2.715,1.220/.728,1);
      rear.userData=readout.node.userData;
      return {g,tool,residue,fluid,meniscus,readout,rear,id,ink,bowl,shaft,bearing,spindle,rotationIndex,paddle};
    }
    const a=cup('a',-CENTRES,dull,'#35695b'), b=cup('b',CENTRES,slate,'#52697a');
    function putReading(side,strings,raw){
      const screen=side.readout;
      screen.node.userData.solidG=raw.solidG;screen.node.userData.dissolvedG=raw.dissolvedG;
      const key=strings.solid+'|'+strings.dissolved;
      if(screen.last===key||!screen.ctx)return;screen.last=key;
      const c=screen.ctx;c.fillStyle='#213a32';c.fillRect(0,0,516,136);
      c.fillStyle=side.ink;c.fillRect(4,4,84,128);
      text(c,side.id.toUpperCase(),46,101,88,'#f7f4df',900,'center',75);
      c.fillStyle='#5c7e69';c.fillRect(304,26,2,86);
      text(c,'余',101,40,27,'#d9ebd2',700);text(c,strings.solid,100,112,55,'#f5fff0',800,'left',150);
      text(c,'溶',317,40,27,'#d9ebd2',700);text(c,strings.dissolved,317,112,55,'#f5fff0',800,'left',150);
      text(c,'g',269,110,31,'#dcedd6',700);text(c,'g',493,110,31,'#dcedd6',700);
      screen.tex.needsUpdate=true;
    }
    function update(side,f,t,total,amounts){
      const ratio=clamp(f.solidG/total,0,1);
      side.residue.scale.setScalar(Math.cbrt(ratio));
      side.residue.visible=f.solidG>0;
      side.residue.userData.solidG=f.solidG;
      side.residue.userData.volumeFraction=ratio;
      side.tool.rotation.y=rotationAt(f.stir,t);
      side.tool.userData.stir=f.stir;
      side.tool.userData.time=t;side.tool.userData.activation=f.stir>0;
      putReading(side,amounts,f);
    }
    const station=o=>Object.freeze({
      id:o.id,root:o.g,beaker:o.bowl,liquid:o.fluid,surface:o.meniscus,residue:o.residue,
      tool:o.tool,shaft:o.shaft,bearing:o.bearing,spindle:o.spindle,rotationIndex:o.rotationIndex,paddle:o.paddle,
      frontReadout:o.readout.node,rearReadout:o.rear
    });
    function apply(q,frame,strings){
      update(a,frame.a,frame.t,q.totalG,strings.a);
      update(b,frame.b,frame.t,q.totalG,strings.b);
    }
    return {root:rig,stations:Object.freeze({a:station(a),b:station(b)}),feet:Object.freeze(feet),a,b,apply,
      bag,mesh,release};
  }

  // Original detached mechanism, with no scene, renderer, optics, or timer.
  // An exact decimal source time may be needed at the strict 9 g boundary:
  // the binary view time in the original committed row alone can round across it.
  function buildApparatus({THREE:T=root.THREE,makeCanvas,core=root.StirDissolveCore,
      reading=root.StirDissolveEvidence?.reading}={}){
    if(!T?.Group||typeof makeCanvas!=='function'||typeof core?.sample!=='function'||typeof reading!=='function')return null;
    let kit;
    try{kit=createRig(T,makeCanvas);}catch(_){return null;}
    if([kit.a,kit.b].some(s=>!s.readout.tex||typeof s.readout.ctx?.fillRect!=='function'||
        typeof s.readout.ctx?.fillText!=='function')){
      kit.release();return null;
    }
    kit.a.residue.visible=kit.b.residue.visible=false;
    let dead=false,shown=null,hiddenAfterFault;
    const keys=['id','stir','solidG','dissolvedG','progress','reached','complete'];
    const same=(a,b)=>!!a&&!!b&&keys.every(k=>Object.is(a[k],b[k]));
    function applyFrame(q,frame,sourceTime=frame?.t){
      if(dead||q?.ok!==true||frame?.ok!==true||
        ![q,q.params,q.a,q.b,frame,frame.a,frame.b].every(Object.isFrozen))return false;
      let match,words;
      try{
        match=core.sample(q,sourceTime);
        if(match?.ok!==true||!Object.is(match.t,frame.t)||!same(match.a,frame.a)||!same(match.b,frame.b))return false;
        words=reading(q,frame);
        if(!['a','b'].every(k=>['solid','dissolved'].every(m=>
          typeof words?.[k]?.[m]==='string'&&words[k][m].length>0&&words[k][m]!=='—')))return false;
      }catch(_){return false;}
      try{kit.apply(q,frame,words);}
      catch(_){
        // Never display an incomplete A/B pair as the committed frame.
        shown=null;kit.a.readout.last=kit.b.readout.last=null;
        if(hiddenAfterFault===undefined)hiddenAfterFault=kit.root.visible;
        kit.root.visible=false;return false;
      }
      if(hiddenAfterFault!==undefined){kit.root.visible=hiddenAfterFault;hiddenAfterFault=undefined;}
      shown=Object.freeze({solution:q,frame,sourceTime});return true;
    }
    function dispose(){
      if(dead)return false;
      dead=true;shown=null;kit.root.removeFromParent();kit.release();return true;
    }
    return Object.freeze({root:kit.root,stations:kit.stations,feet:kit.feet,applyFrame,dispose,
      get frame(){return shown?.frame??null;},get solution(){return shown?.solution??null;},
      get sourceTime(){return shown?.sourceTime??null;}});
  }

  function createStage(canvas,opts={}){
    const T=opts.THREE||root.THREE;
    if(!T?.WebGLRenderer||!canvas?.getBoundingClientRect)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'default'});}
    catch(e){opts.onError?.(e);return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
    const doc=canvas.ownerDocument||root.document;
    const scene=new T.Scene();scene.name='stir-dissolve-scene';scene.background=new T.Color(0xf4faef);
    const camera=new T.OrthographicCamera(-10,10,7,-7,.1,160);camera.name='stir-dissolve-camera';
    scene.add(new T.HemisphereLight(0xfffaec,0xc2e3cc,2.04));
    for(const [c,q,x,y,z] of [[0xfff1d6,2.62,-6,12,8],[0xe1f9ff,1.23,8,8,-6],[0xdeffee,.51,0,-8,3]]){
      const light=new T.DirectionalLight(c,q);light.position.set(x,y,z);scene.add(light);
    }
    let kit;
    try{kit=createRig(T,()=>doc?.createElement?.('canvas'));}
    catch(e){renderer.dispose?.();throw e;}
    scene.add(kit.root);
    const {a,b,mesh,bag}=kit;

    let shadow;
    const pad=doc?.createElement?.('canvas');
    if(pad){
      pad.width=pad.height=128;const c=pad.getContext('2d');
      if(c?.createRadialGradient){
        const glare=c.createRadialGradient(64,64,7,64,64,62);
        glare.addColorStop(0,'rgba(43,73,54,.19)');glare.addColorStop(.67,'rgba(45,71,53,.086)');glare.addColorStop(1,'rgba(45,73,54,0)');
        c.fillStyle=glare;c.fillRect(0,0,128,128);
        const tx=new T.CanvasTexture(pad);tx.colorSpace=T.SRGBColorSpace;bag.add(tx);
        const m=new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false,toneMapped:false});bag.add(m);
        shadow=mesh('stir-dissolve-soft-shadow',scene,new T.PlaneGeometry(15.3,7.98),m,[0,-.269,0]);
        shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-9;
      }
    }
    const aim=new T.Vector3(0,3.17,.06), corners=[];
    for(const x of [-7.16,7.16])for(const y of [-.258,6.66])for(const z of [-3.65,3.89])corners.push(new T.Vector3(x,y,z));
    // Only residue scales and tool rotations change after the standalone rig is built.
    // Child world matrices still follow their moving parent; only local composition is skipped.
    const moving=new Set([a.residue,b.residue,a.tool,b.tool]);
    kit.root.traverse(o=>{if(!moving.has(o)){o.updateMatrix();o.matrixAutoUpdate=false;}});
    const state={contextLost:false,ready:false,time:null};
    let dead=false,lost=false,ready=false,size=null,lastView=null,drawnFrame=null,drawnSurface=null,drawnSerial=null;
    function aimCamera(rect,pose){
      const ay=fold(finite(pose.yaw,FRONT_VIEW.yaw)), ph=fold(finite(pose.pitch,FRONT_VIEW.pitch));
      const dpi=clamp(finite(root.devicePixelRatio,1),1,1.75);
      const z=clamp(finite(pose.zoom,1),.75,pose.allowCrop===true?1.65:1);
      const key=[rect.width,rect.height,dpi,ay,ph,z].join('/');
      if(key===lastView)return;
      camera.position.copy(aim).addScaledVector(new T.Vector3(Math.sin(ay)*Math.cos(ph),Math.sin(ph),Math.cos(ay)*Math.cos(ph)),48);
      camera.up.set(-Math.sin(ay)*Math.sin(ph),Math.cos(ph),-Math.cos(ay)*Math.sin(ph));camera.lookAt(aim);camera.updateMatrixWorld(true);
      if(shadow)shadow.visible=camera.position.y>aim.y-.18;
      let x=0,y=0;
      for(const p of corners){
        const k=p.clone().applyMatrix4(camera.matrixWorldInverse);x=Math.max(x,Math.abs(k.x));y=Math.max(y,Math.abs(k.y));
      }
      const a=rect.width/rect.height,h=Math.max((x+.36)/a,y+.34)*1.025/z;
      camera.left=-h*a;camera.right=h*a;camera.top=h;camera.bottom=-h;camera.updateProjectionMatrix();
      if(!size||size[0]!==rect.width||size[1]!==rect.height||size[2]!==dpi){
        renderer.setPixelRatio(dpi);renderer.setSize(rect.width,rect.height,false);size=[rect.width,rect.height,dpi];
      }
      lastView=key;
    }
    const safe=f=>f&&Number.isInteger(f.stir)&&f.stir>=0&&f.stir<=3&&Number.isFinite(f.solidG)&&Number.isFinite(f.dissolvedG);
    // An attempted WebGL call is not proof that these exact cups appeared.
    // Only the same current, readable default canvas may attest a new frame.
    function retire(){drawnFrame=drawnSurface=drawnSerial=null;ready=state.ready=false;}
    function surface(){
      const gl=renderer.getContext?.(),r=canvas.getBoundingClientRect(),sw=Math.floor((size?.[0]??0)*(size?.[2]??0)),sh=Math.floor((size?.[1]??0)*(size?.[2]??0));
      if(dead||lost||canvas.hidden||renderer.domElement!==canvas||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||
        renderer.getRenderTarget?.()!==null||renderer.getScissorTest?.()!==false||sw<30||sh<30||
        canvas.width!==sw||canvas.height!==sh||gl.drawingBufferWidth!==sw||gl.drawingBufferHeight!==sh||
        r.width!==size?.[0]||r.height!==size?.[1]||![r.left,r.top,r.width,r.height].every(Number.isFinite)||r.width<30||r.height<30)return null;
      return {gl,rect:[r.left,r.top,r.width,r.height],sw,sh};
    }
    const sameSurface=(a,b)=>!!(a&&b&&a.gl===b.gl&&a.sw===b.sw&&a.sh===b.sh&&a.rect.every((v,i)=>v===b.rect[i]));
    function currentFrame(){
      if(drawnFrame&&(!sameSurface(drawnSurface,surface())||renderer.info?.render?.frame!==drawnSerial))retire();
      return drawnFrame;
    }
    function render(q,frame,pose=FRONT_VIEW){
      retire();
      if(dead||lost||renderer.getContext?.()?.isContextLost?.())return false;
      if(!q?.ok||!frame?.ok||!safe(frame.a)||!safe(frame.b)||!Number.isFinite(q.totalG)||q.totalG<=0)return false;
      const rect=canvas.getBoundingClientRect();if(!Number.isFinite(rect.width+rect.height)||rect.width<30||rect.height<30)return true;
      const getter=opts.reading||root.StirDissolveEvidence?.reading;
      if(typeof getter!=='function')return false;
      const strings=getter(q,frame);
      aimCamera(rect,pose);
      const before=surface(),serial=renderer.info?.render?.frame;
      if(!before||!Number.isSafeInteger(serial))return true;
      kit.apply(q,frame,strings);scene.updateMatrixWorld(true);renderer.render(scene,camera);
      const after=surface(),info=renderer.info?.render;
      if(!sameSurface(before,after)||info?.frame!==serial+1||!Number.isFinite(info.triangles)||info.triangles<=0)
        return !dead&&!lost&&renderer.getContext?.()?.isContextLost?.()!==true;
      drawnFrame=frame;drawnSurface=after;drawnSerial=info.frame;
      ready=state.ready=true;state.contextLost=false;state.time=frame.t;
      return true;
    }
    const anchors={a:a.residue,b:b.residue,'readout-a':a.readout.node,'readout-b':b.readout.node};
    function project(id){
      if(!currentFrame()||!ready||lost||dead||!Object.hasOwn(anchors,id))return null;
      const r=canvas.getBoundingClientRect();if(r.width<30||r.height<30)return null;
      const p=anchors[id].localToWorld(new T.Vector3()).project(camera);
      return{x:r.left+r.width*(p.x+1)*.5,y:r.top+r.height*(1-p.y)*.5,visible:Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1};
    }
    const lostContext=e=>{e.preventDefault?.();lost=true;retire();state.contextLost=true;};
    const restore=()=>{lost=false;state.contextLost=false;size=null;lastView=null;};
    canvas.addEventListener?.('webglcontextlost',lostContext);canvas.addEventListener?.('webglcontextrestored',restore);
    function dispose(){
      if(dead)return;dead=true;retire();size=null;
      canvas.removeEventListener?.('webglcontextlost',lostContext);canvas.removeEventListener?.('webglcontextrestored',restore);
      kit.release();renderer.dispose?.();
    }
    return Object.freeze({render,project,dispose,get presentedFrame(){return currentFrame();},get stageState(){return Object.freeze({...state});}});
  }
  return Object.freeze({createStage,buildApparatus,FRONT_VIEW,frontToolProjection});
});
