/* Virtual bell-and-membrane model. Geometry illustrates relative model volume,
 * not actual anatomy, patient measurement or a physical assembly procedure. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ChestBreathingStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,TAU=PI*2,H=PI/2,R=4.48,AREA=PI*R*R,BASE=1.19,SCALE=.45,
    CURVE_MEAN=8/15,MAX_DELTA=180,RADIAL=108,VENT_ANGLE=H+PI/24,VENT_HALF=.070,VENT_H=.342,
    SHAPE=Object.freeze([[0,0],[.028,.48],[.088,.80],[.175,.968],[.274,1],[.46,.994],
      [.60,.971],[.746,.892],[.844,.795],[.92,.664],[.963,.486],[.982,.277],[1,.124],[1,0]].map(Object.freeze)),
    UNIT=PI*SHAPE.slice(1).reduce((s,[y,r],i)=>{
      const [y0,r0]=SHAPE[i];return s+(y-y0)*(r*r+r0*r+r0*r0)/3;
    },0);
  // Preserve every authored station and the exact volume of each band.
  // The old linear profile was visibly faceted along the large oval bags.
  // A monotone Hermite profile shares a tangent at each retained body ring;
  // correct only its inserted radii with a zero-slope endpoint weight so
  // every discrete frustum integral still equals the original.
  function roundedBagProfile(){
    const source=SHAPE.slice(0,-1),last=source.length-1,fixed=last-2,
      spans=source.slice(1).map(([t,r],i)=>({h:t-source[i][0],s:(r-source[i][1])/(t-source[i][0])})),
      slopes=source.map((_,i)=>{
        if(i===0)return spans[0].s;
        if(i>=fixed)return spans[Math.min(i,spans.length-1)].s;
        const {h:a,s:u}=spans[i-1],{h:b,s:v}=spans[i];
        return u*v>0?3*(a+b)/((2*b+a)/u+(b+2*a)/v):0;
      }),profile=[];
    for(let i=0;i<last;i++){
      const [t0,r0]=source[i],[t1,r1]=source[i+1],{h}=spans[i],
        // Spend extra axial samples only on the two visible tight shoulder
        // turns, keeping the original radial resolution throughout.
        divisions=i===2||i===3?16:i===7||i===8?12:8;
      // The full original mouth-facing last two bands, and their three
      // exact ring positions, are untouched beneath the hollow coupler.
      if(i>=fixed){profile.push({t:t0,r:r0,v:i/last});continue;}
      const sample=(j,adjust)=>{
        const u=j/divisions,u2=u*u,u3=u2*u;
        return (2*u3-3*u2+1)*r0+(u3-2*u2+u)*h*slopes[i]+
          (-2*u3+3*u2)*r1+(u3-u2)*h*slopes[i+1]+adjust*16*u2*(1-u)**2;
      };
      const segment=r0*r0+r0*r1+r1*r1,
        integral=adjust=>{
          let sum=0,a=r0;
          for(let j=1;j<=divisions;j++){const b=sample(j,adjust);sum+=a*a+a*b+b*b;a=b;}
          return sum/divisions;
        };
      // A conservative bounded solve on the original monotone data. The
      // exact V=πh/3 factor cancels, including all original UNIT bands.
      let lo=-Math.abs(r1-r0),hi=Math.abs(r1-r0);
      for(let j=0;j<52;j++){const mid=(lo+hi)*.5;if(integral(mid)>segment)hi=mid;else lo=mid;}
      const fit=(lo+hi)*.5;
      for(let j=0;j<divisions;j++){
        const u=j/divisions;
        profile.push({t:j?t0+h*u:t0,r:j?sample(j,fit):r0,v:(i+u)/last});
      }
    }
    profile.push({t:source[last][0],r:source[last][1],v:1});
    return profile;
  }
  const BAG_PROFILE=roundedBagProfile();
  const arrowFloor=.024;
  const defaults=Object.freeze({azimuth:347,elevation:-16,zoom:1});
  const finite=(x,d)=>Number.isFinite(x)?x:d,clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const membraneAmplitude=delta=>-SCALE*delta/(AREA*CURVE_MEAN);
  const membraneHeight=(r,d)=>BASE+membraneAmplitude(d)*(1-clamp(r/R,0,1)**4)**2;
  const shoulder=v=>BASE+10.56+(v-300)*SCALE/AREA;
  const domeLift=1.23,mouthAbove=2.43,ventBy=b=>BASE+.24*(b-BASE);
  const bellCap=(shoulderY)=>shoulderY+domeLift;
  function bagDimensions(modelLungVolume){
    const k=Math.cbrt(modelLungVolume/160),rx=Math.min(1.80,1.55*k),rz=Math.min(3.02,2.62*k),
      amount=modelLungVolume*SCALE/2;
    return {radiusX:rx,radiusZ:rz,height:amount/(UNIT*rx*rz),visualVolume:amount};
  }
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xecf3e8,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const former=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 47% 27%,#fffef1 0%,#f0f7ee 62%,#e6f1e9 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.04,127),assets=new Set();
    const keep=x=>{assets.add(x);return x;};
    const put=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const group=(p,id,x=0,y=0,z=0)=>{const n=put(p,new T.Group(),x,y,z);n.name=id;return n;};
    const mesh=(p,g,m,id,x=0,y=0,z=0)=>{const n=put(p,new T.Mesh(g,m),x,y,z);n.name=id;return n;};
    const simple=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const matte=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,shininess:29,specular:'#bed6ca',...o}));
    const cn='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    function art(w,h,draw){
      const p=root.document.createElement('canvas');p.width=w;p.height=h;
      if(draw)draw(p.getContext('2d'),w,h);
      return p;
    }
    function tex(w,h,draw){
      const t=keep(new T.CanvasTexture(art(w,h,draw)));
      t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearFilter;t.generateMipmaps=false;
      t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return t;
    }
    function text(c,s,x,y,size,ink,w,f=cn){
      c.fillStyle=ink;c.font='700 '+size+'px '+f;c.textBaseline='middle';c.textAlign='center';c.fillText(s,x,y,w);
    }
    const env=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>art(96,96,(c,w,h)=>{
      const g=c.createLinearGradient(5,0,w,h);g.addColorStop(0,'#fffdec');g.addColorStop(.43,'#e6f1e3');
      g.addColorStop(.76,'#94afa7');g.addColorStop(1,'#bdd1c3');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffff4';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(7+i*3,5,16,77);c.fillRect(69,15,11,49);}
    }))));
    env.colorSpace=T.SRGBColorSpace;env.needsUpdate=true;
    const varnish=(c,r=.25,o={})=>matte(c,{envMap:env,combine:T.MixOperation,reflectivity:r,...o});
    scene.add(new T.HemisphereLight(0xfffff5,0xbdd7cb,1.57));
    put(scene,new T.DirectionalLight(0xffe9d1,1.65),-11,20,13);
    put(scene,new T.DirectionalLight(0xdaf6f1,.81),10,8,-13);
    const clear={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
    // Light glass face, stronger grazing edge. The two genuine glass skins
    // stay present, but their front-facing tint no longer masks the hardware.
    const glaze=Object.freeze({face:.030,edge:.236,exponent:3.6});
    const glass=varnish('#a9d0c3',.152,{...clear,opacity:glaze.face,shininess:89});
    glass.userData.chestGlazing=glaze;
    glass.customProgramCacheKey=()=> 'cb-clear-faced-glazing-v1';
    glass.onBeforeCompile=shader=>{
      shader.uniforms.chestPane={value:new T.Vector3(glaze.face,glaze.edge,glaze.exponent)};
      shader.fragmentShader='uniform vec3 chestPane;\n'+shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n'+
        'vec3 chestGlazingView = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition);\n'+
        'float chestGlancing = clamp(1.0 - abs(dot(normal, chestGlazingView)), 0.0, 1.0);\n'+
        'diffuseColor.a *= mix(chestPane.x, chestPane.y, pow(chestGlancing, chestPane.z)) / chestPane.x;');
    };
    const optical=varnish('#8cb2a6',.31,{...clear,opacity:.66,shininess:108}),
      tubular=varnish('#8dbfb7',.295,{...clear,opacity:.56,shininess:94}),
      caseInk=varnish('#d5e4d5',.22),ice=varnish('#f2edda',.21),mint=varnish('#71948a',.25),
      dark=varnish('#435d57',.26),trim=varnish('#57756b',.19),steel=varnish('#aac4b8',.38),
      warm=varnish('#c68d61',.23),brass=varnish('#b18252',.31),
      clampMetal=varnish('#34675f',.22,{shininess:52,specular:'#9fc1ae'}),
      gasketRubber=varnish('#326053',.07,{shininess:20,specular:'#82a99a'}),
      polishedEdge=varnish('#afc9b9',.29,{shininess:71,specular:'#d0dfcf'}),
      pullAmber=varnish('#b55322',.18,{shininess:37,specular:'#e7b16b'}),
      pullGroove=varnish('#7a3821',.13,{shininess:36,specular:'#cf8260'}),
      hoseWall=varnish('#548d85',.13,{...clear,opacity:.78,shininess:56,specular:'#b4dccd'}),
      hoseCollar=varnish('#395e56',.22,{shininess:62,specular:'#aacabd'});
    const box=keep(new T.BoxGeometry()),quad=keep(new T.PlaneGeometry()),cyl=keep(new T.CylinderGeometry(1,1,1,64)),
      smallCyl=keep(new T.CylinderGeometry(1,1,1,12)),
      ringCache=new Map(),arrowG=keep(new T.ConeGeometry(1,1,24)),sphere=keep(new T.SphereGeometry(1,32,20));
    function block(p,id,w,h,d,m,x,y,z=0){
      const n=mesh(p,box,m,id,x,y,z);n.scale.set(w,h,d);return n;
    }
    function plane(p,id,w,h,m,x,y,z=0){
      const n=mesh(p,quad,m,id,x,y,z);n.scale.set(w,h,1);return n;
    }
    function rod(p,id,r,h,m,x,y,z=0){
      const n=mesh(p,cyl,m,id,x,y,z);n.scale.set(r,h,r);return n;
    }
    function ring(p,id,r,t,m,x,y,z=0){
      const key=r+':'+t;
      if(!ringCache.has(key))ringCache.set(key,keep(new T.TorusGeometry(r,t,12,RADIAL)));
      const n=mesh(p,ringCache.get(key),m,id,x,y,z);n.rotation.x=-H;return n;
    }
    function repeated(parent,id,geo,material,width,height,depth,positions){
      const batch=keep(new T.InstancedMesh(geo,material,positions.length)),xform=new T.Matrix4();
      batch.name=id;
      for(const [i,[x,y,z,a=0]] of positions.entries()){
        xform.makeRotationY(a).scale(new T.Vector3(width,height,depth)).setPosition(x,y,z);
        batch.setMatrixAt(i,xform);
      }
      batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();put(parent,batch);
      return batch;
    }
    function turned(p,id,profile,m){
      return mesh(p,keep(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),RADIAL)),m,id);
    }

    const rig=group(scene,'chest-model'),support=group(rig,'perimeter-support-frame'),
      shell=group(rig,'chamber-assembly'),top=group(shell,'bell-lidded-dome'),
      valve=group(shell,'chest-vent'),duct=group(rig,'airway-assembly'),sacs=group(rig,'deforming-air-sacs');
    const shade=tex(118,118,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      g.addColorStop(0,'rgba(42,95,83,.22)');g.addColorStop(.57,'rgba(43,93,82,.12)');g.addColorStop(1,'rgba(42,95,83,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    const background=plane(support,'studio-contact-shadow',15.1,12.6,simple('#fff',{map:shade,...clear}),0,-2.72,.07);
    background.rotation.x=-H;background.renderOrder=-20;
    for(let i=0;i<3;i++){
      const a=TAU*i/3+.24,g=group(support,'perimeter-foot-'+i,5*Math.cos(a),-1.01,5*Math.sin(a));
      g.rotation.y=-a;
      // Keep the shoe joint at the same lower height; the upper end must
      // enter the actual flange rather than floating beneath the bell.
      block(g,'foot-wall',.65,3.03,.648,caseInk,-.10,.060);
      block(g,'foot-base',1.64,.29,1.145,ice,.216,-1.42);
      block(g,'anti-skid-shoe',1.58,.144,1.09,dark,.221,-1.622);
      block(g,'foot-inlay',.336,1.76,.668,mint,-.42,-.213);
      rod(g,'flange-headed-fastener',.117,.083,steel,.377,-1.23);
      block(g,'fastener-slot',.125,.014,.024,trim,.377,-1.182);
      block(g,'flange-connection',1.12,.43,.712,trim,-.17,1.72);
    }
    // A fixed split collar cradles the glass and compresses the outer
    // membrane edge. Its bore is open and the actual membrane still flexes.
    turned(support,'lower-perimeter-collar',[[R-.260,BASE-.384],[R+.115,BASE-.384],
      [R+.237,BASE-.319],[R+.281,BASE-.171],[R+.281,BASE+.064],[R+.253,BASE+.132],
      [R+.181,BASE+.187],[R-.138,BASE+.187],[R-.227,BASE+.117],[R-.253,BASE+.065],
      [R-.261,BASE-.191],[R-.260,BASE-.384]],clampMetal);
    ring(support,'lower-glazing-edge',R+.155,.042,polishedEdge,0,BASE+.143);
    ring(support,'gasket-detail',R+.023,.060,gasketRubber,0,BASE+.112);
    ring(support,'membrane-anchor-bead',R-.214,.071,gasketRubber,0,BASE-.137);
    ring(support,'membrane-compression-gasket',R-.164,.072,gasketRubber,0,BASE+.039);
    ring(support,'clamp-underside-machined-lip',R+.103,.044,polishedEdge,0,BASE-.343);
    const fasteners=Array.from({length:8},(_,i)=>{
      const a=(i+.5)*TAU/8,r=R+.18;return [r*Math.cos(a),r*Math.sin(a),-a];
    });
    const fastenerY=y=>fasteners.map(([x,z,a])=>[x,BASE+y,z,a]);
    repeated(support,'collar-fastener-washers',smallCyl,trim,.096,.031,.096,fastenerY(.188));
    repeated(support,'collar-fastener-heads',smallCyl,polishedEdge,.069,.031,.069,fastenerY(.219));
    repeated(support,'collar-fastener-slots',box,trim,.100,.012,.018,fastenerY(.239));

    // Actual bore in both layers. The hole belongs only to the outer chamber.
    // Aperture yaw is local to the cabinet; camera never changes it.
    const arcs=Array.from({length:RADIAL+1},(_,i)=>i*TAU/RADIAL).concat([VENT_ANGLE-VENT_HALF,VENT_ANGLE+VENT_HALF]).sort((a,b)=>a-b);
    const col=arcs.length,out=R+.106;
    function barrel(id,r,outer){
      const g=keep(new T.BufferGeometry()),p=new T.Float32BufferAttribute(new Float32Array(col*4*3),3),idx=[];
      for(let j=0;j<3;j++)for(let i=0;i<col-1;i++){
        const center=(arcs[i]+arcs[i+1])*.5;
        if(j===1&&center>VENT_ANGLE-VENT_HALF&&center<VENT_ANGLE+VENT_HALF)continue;
        const a=j*col+i,b=a+col;
        if(outer)idx.push(a,b,a+1,a+1,b,b+1);
        else idx.push(a,a+1,b,a+1,b+1,b);
      }
      g.setAttribute('position',p);g.setIndex(idx);
      const part=mesh(shell,g,glass,id);part.renderOrder=outer?12:11;part.frustumCulled=false;
      return {p,g,r};
    }
    const glassOuter=barrel('bell-body',out,true),glassInner=barrel('bell-interior-surface',R,false);
    const collars=[];
    const domeProfile=[[R,0],[R-.024,.21],[R-.234,.51],[R-.659,.77],[R-1.237,.98],
      [R-2.106,1.143],[.49,domeLift],[.423,domeLift+.076],[.398,domeLift+.133],[.514,domeLift+.198],
      [.71,domeLift+.184],[R-2.08,1.245],[R-1.18,1.087],[R-.602,.871],[R-.152,.585],
      [out,.269],[out,0],[R,0]];
    // Refine only the smooth shoulder bands of the same two glass meridians.
    // Retain their original stations and the original volume of every band.
    // The mouth-facing shoulders, seat and the closed skirt are untouched.
    // Keep the inner band at the original minimum glass thickness intact.
    function roundedDomeRun(source,first=1){
      const spans=source.slice(1).map(([r,y],i)=>({h:r-source[i][0],s:(y-source[i][1])/(r-source[i][0])})),
        tangent=source.map((_,i)=>{
          if(i<=first||i>=5)return spans[Math.max(0,i-1)].s;
          const {h:a,s:u}=spans[i-1],{h:b,s:v}=spans[i];
          return u*v>0?3*(a+b)/((2*b+a)/u+(b+2*a)/v):0;
        }),result=[];
      // For a linear meridian segment the signed revolved volume divided
      // by pi is dy*(r0*r0+r0*r1+r1*r1)/3. The correction has zero
      // displacement and slope at both retained stations.
      function integral(points){
        let sum=0;
        for(let i=1;i<points.length;i++){
          const [r0,y0]=points[i-1],[r1,y1]=points[i];
          sum+=(y1-y0)*(r0*r0+r0*r1+r1*r1)/3;
        }
        return sum;
      }
      for(let i=0;i<spans.length;i++){
        const [r0,y0]=source[i],[r1,y1]=source[i+1],{h}=spans[i];
        if(i<first||i>=5){result.push(source[i]);continue;}
        const steps=i>=3?12:8;
        function band(fit){
          return Array.from({length:steps+1},(_,j)=>{
            if(!j||j===steps)return source[i+(j?1:0)];
            const u=j/steps,u2=u*u,u3=u2*u;
            return [r0+h*u,(2*u3-3*u2+1)*y0+(u3-2*u2+u)*h*tangent[i]+
              (-2*u3+3*u2)*y1+(u3-u2)*h*tangent[i+1]+fit*16*u2*(1-u)**2];
          });
        }
        const zero=integral(band(0)),goal=integral([source[i],source[i+1]]),
          fit=(goal-zero)/(integral(band(1))-zero);
        result.push(...band(fit).slice(0,-1));
      }
      result.push(source[source.length-1]);return result;
    }
    const capSurface=turned(top,'bell-dome-wall',[
      ...roundedDomeRun(domeProfile.slice(0,7).reverse(),2).reverse(),
      ...domeProfile.slice(7,10),...roundedDomeRun(domeProfile.slice(10,16)),
      ...domeProfile.slice(16)],glass);
    capSurface.renderOrder=12;
    ring(top,'upper-rounded-flange',out+.029,.086,optical,0,.103).renderOrder=15;
    ring(top,'dome-heel-seam',R-.185,.025,optical,0,.49).renderOrder=14;
    ring(top,'top-outlet-seat',.482,.066,trim,0,domeLift+.170);
    // Keep the central airway open, but seal its outside to the dome seat.
    // A loose torus leaves a second, unintended opening into the outer chamber.
    turned(top,'outlet-top-grommet',[[.305,domeLift+.165],[.360,domeLift+.162],
      [.414,domeLift+.164],[.443,domeLift+.177],[.441,domeLift+.211],
      [.408,domeLift+.239],[.348,domeLift+.244],[.306,domeLift+.218],
      [.305,domeLift+.165]],brass);

    const nozzle=group(valve,'side-port-through-glass'),capsule=turned(nozzle,'vent-clear-bore',[[.315,-.172],[.321,-.117],
      [.321,.404],[.337,.436],[.395,.419],[.420,.350],[.408,-.209],[.339,-.223],[.315,-.172]],tubular);
    capsule.renderOrder=14;
    ring(nozzle,'outer-vent-open-bore-edge',.370,.040,optical,0,.416).renderOrder=15;
    // Join the round nozzle to both layers of the glass at the scupper.
    // The fitting rim alone did not cover the corners of the barrel cutout.
    turned(nozzle,'vent-annular-seat',[[.320,-.149],[.320,-.041],[.349,-.033],
      [.504,-.033],[.533,-.062],[.527,-.115],[.501,-.148],[.320,-.149]],polishedEdge);
    ring(nozzle,'vent-flange-metal',.516,.047,steel,0,-.078);
    // One captive lid in both conditions. Opening the exterior used to
    // remove its whole plug, as if the outer vent and cap were unrelated.
    // The hinge is on the outer spout, never in the Y-tube or its bags.
    const hingeX=.497,hingeY=.478,hingeAngle=-PI*2/3,
      pivot=group(nozzle,'outer-vent-lid-hinge',hingeX,hingeY),
      ventGate=group(pivot,'solid-vent-cover',-hingeX,-hingeY);
    // Two fixed cheeks straddle the moving leaf, each bored for the same
    // transverse pin. The heels overlap the nozzle wall outside its lumen.
    function leafGeometry(path,thickness){
      const hole=new T.Path();hole.absarc(0,0,.035,0,TAU,true);path.holes.push(hole);
      return keep(new T.ExtrudeGeometry(path,{
        depth:thickness,curveSegments:10,bevelEnabled:false
      }));
    }
    function cheekShape(){
      const s=new T.Shape();
      s.moveTo(-.163,-.193);s.lineTo(.027,-.193);s.lineTo(.064,-.055);
      s.lineTo(.064,0);s.absarc(0,0,.064,0,PI,false);
      s.lineTo(-.084,-.079);s.lineTo(-.163,-.149);s.closePath();return s;
    }
    const cheek=leafGeometry(cheekShape(),.060);
    for(const [i,z] of [[0,-.155],[1,.095]]){
      mesh(nozzle,cheek,clampMetal,'vent-fixed-cheek-'+i,hingeX,hingeY,z);
    }
    const tab=new T.Shape();
    tab.moveTo(-.188,-.031);tab.lineTo(-.091,-.037);tab.lineTo(0,-.063);
    tab.absarc(0,0,.063,-H,H,false);tab.lineTo(-.092,.039);
    tab.lineTo(-.188,.031);tab.closePath();
    mesh(pivot,leafGeometry(tab,.178),polishedEdge,'vent-moving-lid-leaf',0,0,-.089);
    const axleProfile=[[0,-.174],[.039,-.174],[.051,-.170],[.051,-.156],
      [.0335,-.155],[.0335,.155],[.051,.156],[.051,.170],[.039,.174],[0,.174]];
    const pin=mesh(nozzle,keep(new T.LatheGeometry(axleProfile.map(([r,z])=>new T.Vector2(r,z)),20)),
      brass,'vent-hinge-spindle',hingeX,hingeY);
    pin.rotation.x=H;
    rod(ventGate,'vent-closed-gasket',.327,.079,dark,0,.422);
    rod(ventGate,'vent-closed-plug',.382,.098,mint,0,.473);
    for(let i=0;i<8;i++){
      const a=i*TAU/8;rod(ventGate,'vent-plug-edge-ridge',.027,.093,steel,Math.cos(a)*.374,.472,Math.sin(a)*.374);
    }
    rod(ventGate,'vent-aperture-lock-disk',.173,.043,brass,0,.538);
    block(ventGate,'vent-closure-slot',.202,.015,.040,dark,0,.567);
    const noFlowHere=group(valve,'vent-port-label-hook');
    const ventFront=tex(450,118,(c,w,h)=>{
      c.fillStyle='#edf0e2';c.fillRect(0,0,w,h);c.strokeStyle='#93ada1';c.lineWidth=4;c.strokeRect(4,4,w-8,h-8);
      text(c,'外腔通气孔',w*.5,h*.52,67,'#42695f',w*.88);
    });
    const ventNormal=new T.Vector3(Math.cos(VENT_ANGLE),0,Math.sin(VENT_ANGLE)),portBase=R+.17;
    nozzle.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),ventNormal);
    // Print on the existing outer barrel facets above the vent cutout,
    // rather than putting a floating opaque card across the cap/bore.
    const halfPrint=1.94/(2*out),printLo=VENT_ANGLE-halfPrint,printHi=VENT_ANGLE+halfPrint,
      printArc=[printLo,...arcs.filter(a=>a>printLo&&a<printHi),printHi],
      printP=[],printUV=[],printI=[];
    for(const [i,a] of printArc.entries()){
      const j=arcs.findIndex(b=>b>=a),a0=arcs[j-1],a1=arcs[j],t=(a-a0)/(a1-a0),
        x=out*(Math.cos(a0)*(1-t)+Math.cos(a1)*t)-ventNormal.x*portBase,
        z=out*(Math.sin(a0)*(1-t)+Math.sin(a1)*t)-ventNormal.z*portBase;
      printP.push(x,.725-.483*.5,z,x,.725+.483*.5,z);
      const u=(printHi-a)/(printHi-printLo);printUV.push(u,0,u,1);
      if(i){const n=2*i;printI.push(n-2,n-1,n,n-1,n+1,n);}
    }
    const ventPrint=keep(new T.BufferGeometry());
    ventPrint.setAttribute('position',new T.Float32BufferAttribute(printP,3));
    ventPrint.setAttribute('uv',new T.Float32BufferAttribute(printUV,2));
    ventPrint.setIndex(printI);ventPrint.computeVertexNormals();
    mesh(noFlowHere,ventPrint,simple('#fff',{map:ventFront,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),
      'external-vent-etched-tag');
    const film=group(rig,'diaphragm-assembly');
    const FR=29,FN=RADIAL+1,total=(FR+1)*FN,mem=keep(new T.BufferGeometry()),
      fp=new T.Float32BufferAttribute(new Float32Array(total*3),3),colors=new T.Float32BufferAttribute(new Float32Array(total*3),3),
      filmNormals=new T.Float32BufferAttribute(new Float32Array(total*3),3);
    const faces=[],mist=new T.Color('#b97649'),silicone=new T.Color('#d79c65'),ink=new T.Color();
    for(let j=0;j<=FR;j++)for(let i=0;i<FN;i++){
      const f=j/FR,a=i*TAU/RADIAL,v=j*FN+i;
      ink.copy(silicone).lerp(mist,.62*f+.04*Math.sin(a*4));colors.setXYZ(v,ink.r,ink.g,ink.b);
      if(j===FR||i===RADIAL)continue;
      const outer=v+FN;faces.push(v,v+1,outer,v+1,outer+1,outer);
    }
    mem.setAttribute('position',fp);mem.setAttribute('color',colors);mem.setAttribute('normal',filmNormals);mem.setIndex(faces);
    const membrane=mesh(film,mem,varnish('#fff',.081,{vertexColors:true,side:T.DoubleSide,shininess:31,specular:'#e3a66f'}),'diaphragm-membrane');
    membrane.frustumCulled=false;
    const actuator=group(film,'membrane-handle');
    rod(actuator,'membrane-inner-contact',.347,.114,clampMetal,0,-.051);
    ring(actuator,'membrane-load-spreading-washer',.304,.060,polishedEdge,0,-.105);
    rod(actuator,'visually-isolated-axial-stem',.128,.505,polishedEdge,0,-.287);
    const gripSolid=turned(actuator,'amber-membrane-grip',[[0,-.952],[.320,-.952],[.474,-.925],
      [.567,-.871],[.648,-.781],[.680,-.711],[.680,-.558],[.644,-.509],
      [.579,-.455],[.366,-.414],[.204,-.392],[0,-.392]],pullAmber);
    ring(actuator,'membrane-grip-groove',.583,.024,pullGroove,0,-.843);
    ring(actuator,'grip-top-brass-shoulder',.470,.019,brass,0,-.441);
    const flutes=Array.from({length:22},(_,i)=>{
      const a=(i+.5)*TAU/22,r=.664;return [r*Math.cos(a),-.636,r*Math.sin(a)];
    });
    repeated(actuator,'pull-knurled-flute',smallCyl,pullGroove,.026,.168,.026,flutes.filter((_,i)=>i%3));
    repeated(actuator,'pull-knurled-flute-brass',smallCyl,brass,.026,.168,.026,flutes.filter((_,i)=>i%3===0));
    const graspable=new Set(actuator.children.slice(actuator.children.indexOf(gripSolid)));
    // Preserve the usual grab anchors. If the centre is behind the film,
    // the real lower edge can still be exposed on either side. Sample the
    // knob's bottom rim and lower bevel, from its original lathe profile.
    const lip=gripSolid.geometry.parameters.points.slice(1,3).reverse(),
      gripProbes=[[-.69,0],[-.84,0],[-.55,0],[-.73,.37],[-.73,-.37],
        ...lip.flatMap(({x:r,y})=>[-.82,.82].map(side=>[y,side*r]))];
    const gripRay=new T.Raycaster(),gripScreen=new T.Vector2(),gripTarget=new T.Vector3(),
      gripCenter=new T.Vector3(),screenRight=new T.Vector3();
    const solids=[];
    let lastDelta=Infinity;
    function setFilm(d){
      if(d===lastDelta)return;
      lastDelta=d;
      // The axisymmetric analytic film has no material crease at the
      // angular seam or singular normal at the collapsed central fan.
      // Use its existing height derivative, preserving every mesh vertex.
      const amplitude=membraneAmplitude(d);
      for(let j=0;j<=FR;j++){
        const radius=j*R/FR,u=radius/R,slope=-8*amplitude/R*u**3*(1-u**4),
          inv=1/Math.hypot(1,slope);
        for(let i=0;i<FN;i++){
          const a=i*TAU/RADIAL,p=j*FN+i,c=Math.cos(a),s=Math.sin(a);
          fp.setXYZ(p,radius*c,membraneHeight(radius,d),radius*s);
          if(slope===0)filmNormals.setXYZ(p,0,1,0);
          else filmNormals.setXYZ(p,-slope*(i===RADIAL?1:c)*inv,inv,-slope*(i===RADIAL?0:s)*inv);
        }
      }
      fp.needsUpdate=true;filmNormals.needsUpdate=true;mem.computeBoundingSphere();mem.computeBoundingBox();
      const Y=membraneHeight(0,d);actuator.position.y=Y;
      membrane.userData={deltaMl:d,lowerMeansMoreChamber:true,centerY:Y,edgeY:BASE,
        visualAddedVolume:d*SCALE,shape:'squared quartic diaphragm',actualShapeChanges:true};
    }

    // The manifold visibly ends in the lungs, never in the vent (whose hole
    // sits on the side of the exterior chamber).
    // Lower the fork under the glass, not the bags or the inlet. Both
    // branches still land on the very same cuff axes and mouth planes.
    const forkDrop=.21,slope=.14,forkY=-1.072-forkDrop,endY=-.99+forkDrop;
    const airway=group(duct,'clear-shared-airway'),
      fixedMain=turned(airway,'transparent-airway-stem',[[.226,forkY+.226],[.226,1.15],[.260,1.173],[.297,1.149],
        [.320,1.11],[.308,forkY+.236],[.265,forkY+.211],[.226,forkY+.226]],tubular);
    fixedMain.renderOrder=12;
    ring(airway,'airway-open-lip',.284,.052,optical,0,1.15).renderOrder=16;
    ring(airway,'airway-bottom-sleeve',.309,.028,steel,0,-.725);
    const Ynode=group(airway,'actual-bifurcated-airway',0,forkY);
    function openingFerrule(profile){
      // Each port is bored in the wall along the first (nearly straight) part
      // of its actual branch. A decorative lathe cylinder used to block both
      // routes inside the transparent junction. Keep the surrounding collar.
      const dense=[];
      for(let i=1;i<profile.length;i++){
        const [r0,y0]=profile[i-1],[r1,y1]=profile[i],n=Math.ceil(Math.hypot(r1-r0,y1-y0)/.020);
        for(let j=0;j<n;j++)dense.push(new T.Vector2(r0+(r1-r0)*j/n,y0+(y1-y0)*j/n));
      }
      dense.push(new T.Vector2(...profile.at(-1)));
      const shape=new T.LatheGeometry(dense,RADIAL),{position,normal}=shape.attributes,ix=shape.index,
        p=[],n=[],bore=.181;
      function point(i){
        const a=new T.Vector3().fromBufferAttribute(position,i),m=new T.Vector3().fromBufferAttribute(normal,i),
          d=Math.hypot(a.z,(a.y+slope*Math.abs(a.x))/Math.hypot(1,slope))-bore;
        return {a,m,d};
      }
      function add(x){p.push(...x.a.toArray());n.push(...x.m.toArray());}
      for(let i=0;i<ix.count;i+=3){
        const v=[point(ix.getX(i)),point(ix.getX(i+1)),point(ix.getX(i+2))],poly=[];
        let a=v.at(-1);
        for(const b of v){
          if((a.d>=0)!==(b.d>=0)){
            const t=a.d/(a.d-b.d);
            poly.push({a:a.a.clone().lerp(b.a,t),m:a.m.clone().lerp(b.m,t).normalize()});
          }
          if(b.d>=0)poly.push(b);a=b;
        }
        for(let j=1;j+1<poly.length;j++){add(poly[0]);add(poly[j]);add(poly[j+1]);}
      }
      shape.dispose();
      const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(p,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(n,3));return g;
    }
    mesh(Ynode,openingFerrule([[.213,-.310],[.314,-.310],[.368,-.251],
      [.369,-.098],[.354,.080],[.329,.205],[.305,.241],[.257,.241],[.229,.189],
      [.223,-.216],[.213,-.310]]),hoseWall,'trachea-dividing-ferrule');
    ring(Ynode,'airway-junction-seat',.321,.026,hoseCollar,0,.235);
    // Close the underside below the two bores. Room air must enter by the
    // shared inlet, not escape through a third opening into the bell.
    turned(Ynode,'airway-fork-floor',[[0,-.243],[.100,-.246],[.242,-.260],
      [.269,-.295],[.213,-.320],[.123,-.330],[0,-.334]],hoseWall);
    function forkPath(x){
      // Each port tangent eases into a quarter turn. Use a
      // bend radius larger than the hose itself and a straight tail in the cuff.
      const p=(u,y)=>new T.Vector3(Math.sign(x)*u,y,0),l=Math.abs(x),r=.27,
        u=l-r,start=.266,v=-slope*(u+start)/2,lead=4*r/3*Math.tan(H/4),
        bend=p(u,v),end=p(l,v-r),curve=new T.CurvePath();
      curve.add(new T.QuadraticBezierCurve3(p(start,-slope*start),p((start+u)/2,v),bend));
      curve.add(new T.CubicBezierCurve3(bend,p(u+lead,v),p(l,v-r+lead),end));
      curve.add(new T.LineCurve3(end,p(l,endY)));
      return curve;
    }
    const bags=[];
    const bagPaint=tex(264,402,(c,w,h)=>{
      const grad=c.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#e8b18d');grad.addColorStop(.18,'#e5af8e');
      grad.addColorStop(.42,'#dca18d');grad.addColorStop(.72,'#d89783');grad.addColorStop(1,'#d3957f');
      c.fillStyle=grad;c.fillRect(0,0,w,h);
      for(let i=0;i<560;i++){
        c.fillStyle=i%3===0?'rgba(139,71,55,.10)':'rgba(252,221,184,.18)';
        c.fillRect((i*371.26)%w,(i*679.63)%h,1+(i%2),1+(i%3));
      }
      c.fillStyle='rgba(252,223,188,.21)';c.fillRect(0,2,w,9);c.fillRect(0,h-12,w,8);
    });
    const bagM=varnish('#fff',.164,{map:bagPaint,shininess:51,specular:'#f7dbc7'});
    for(const [idx,s] of [[0,-1],[1,1]]){
      const id=idx?'b':'a',x=s*2.054;
      const branch=mesh(Ynode,keep(new T.TubeGeometry(forkPath(x),46,.219,20,false)),hoseWall,'airway-branch-'+id);
      branch.renderOrder=12;
      const chamber=group(sacs,'lung-'+id,x);
      // The upper ring seats under the hollow coupler. The final radius-zero
      // point closes only the mathematical volume convention, not the real
      // drawn bag mouth: a rendered disk here blocks both breathing directions.
      const geo=keep(new T.LatheGeometry(BAG_PROFILE.map(({t,r})=>new T.Vector2(r,t-1)),RADIAL));
      const at=geo.getAttribute('position'),uv=geo.getAttribute('uv');
      for(let i=0;i<at.count;i++){
        const y=at.getY(i),x0=at.getX(i);
        at.setX(i,x0+s*.080*Math.sin(-y*PI)*Math.sin(-y*PI));
        // Keep every original UV station and interpolate only within its
        // original band; don't stretch the bag's authored texture.
        uv.setY(i,BAG_PROFILE[i%BAG_PROFILE.length].v);
      }
      geo.computeVertexNormals();
      // Preserve the existing oval bag and UV seam. Recompute only the
      // shading at coincident vertices: the two seam edges and the closed
      // bottom pole must share the same area-weighted adjacent-face normal.
      // The mouth remains open; no vertex, triangle or volume is changed.
      const points=geo.parameters.points.length,segments=geo.parameters.segments,
        weld=Array.from({length:points},()=>new T.Vector3()),belongs=i=>{
          const row=i%points,slice=Math.floor(i/points);
          return row===0||slice===0||slice===segments?row:-1;
        },A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),ab=new T.Vector3(),cb=new T.Vector3(),indices=geo.index.array;
      for(let j=0;j<indices.length;j+=3){
        const a=indices[j],b=indices[j+1],c=indices[j+2],wa=belongs(a),wb=belongs(b),wc=belongs(c);
        if(wa<0&&wb<0&&wc<0)continue;
        A.fromBufferAttribute(at,a);B.fromBufferAttribute(at,b);C.fromBufferAttribute(at,c);
        cb.subVectors(C,B).cross(ab.subVectors(A,B));
        if(wa>=0)weld[wa].add(cb);if(wb>=0)weld[wb].add(cb);if(wc>=0)weld[wc].add(cb);
      }
      for(const n of weld)n.normalize();
      const normals=geo.getAttribute('normal');
      for(let i=0;i<normals.count;i++){
        const j=belongs(i);if(j>=0){const n=weld[j];normals.setXYZ(i,n.x,n.y,n.z);}
      }
      normals.needsUpdate=true;
      const bag=mesh(chamber,geo,bagM,'lung-envelope-'+id);
      // Open-bore hose coupler: the visible sleeve reaches up around the
      // straight tube end and below the top of the volume-preserving bag.
      // The fixed lower sealing lip also overlaps the *whole* oval bag mouth:
      // at full expansion its deep-axis radius is .124 × 3.02 = .37448.
      // Leave the .131 central bore unchanged; a center ray alone cannot
      // detect a bypass outside the cuff on either deep-axis shoulder.
      turned(chamber,'airway-bag-coupling-'+id,[[.131,-.185],[.240,-.185],
        [.316,-.137],[.356,-.080],[.397,-.041],[.400,.022],[.355,.080],[.319,.128],[.285,.258],
        [.275,.395],[.257,.441],[.204,.449],[.131,.417],[.131,-.185]],hoseCollar);
      ring(chamber,'airway-bag-collar-'+id,.317,.036,polishedEdge,0,-.089);
      ring(chamber,'gasket-bead-'+id,.300,.035,gasketRubber,0,-.154);
      ring(chamber,'airway-collar-lock-bead-'+id,.259,.027,brass,0,.327);
      bags.push({chamber,bag});
    }
    const recalc=(b)=>{
      const upper=shoulder(b),ventY=ventBy(upper),ye=[BASE,ventY-VENT_H,ventY+VENT_H,upper];
      for(const {g,p,r} of [glassOuter,glassInner]){
        for(let j=0;j<ye.length;j++)for(let i=0;i<col;i++){
          const a=arcs[i];p.setXYZ(j*col+i,r*Math.cos(a),ye[j],r*Math.sin(a));
        }
        p.needsUpdate=true;g.computeVertexNormals();
        // The first and last columns are one physical glass seam. Match
        // only their own normals on each skin, not the vent or other rows.
        const n=g.attributes.normal;
        for(let j=0;j<ye.length;j++){
          const a=j*col,b=a+col-1,x=n.getX(a)+n.getX(b),y=n.getY(a)+n.getY(b),z=n.getZ(a)+n.getZ(b),
            length=Math.hypot(x,y,z);
          if(length>0){n.setXYZ(a,x/length,y/length,z/length);n.setXYZ(b,x/length,y/length,z/length);}
        }
        n.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
      }
      top.position.y=upper; valve.position.set(ventNormal.x*portBase,ventY,ventNormal.z*portBase);
      airway.position.y=bellCap(upper)+1.065;
      valve.userData.holeInBothGlassLayers=true;valve.userData.factorDimensionless=true;
      valve.userData.rayNormal=ventNormal.toArray();valve.userData.ventY=ventY;
      shell.userData={baselineModelMl:b,relativeVolumeScale:SCALE,stageDimensionsIllustrative:true,
        chamberShoulderY:upper,ventNotAirway:true};
      return {upper,airwayY:airway.position.y,mouth:airway.position.y+1.15};
    };

    const arrows=group(duct,'airflow-arrows'),
      mintFlow=varnish('#24695b',.045,{shininess:24,specular:'#89a99d'}),
      warmFlow=varnish('#91461e',.055,{shininess:24,specular:'#bf8964'}),flowTokens=[];
    for(let i=0;i<2;i++){
      const o=group(arrows,'airflow-direction-mark-'+i);
      // Long, solid stem and a slim cone inside the real .226 bore
      // envelope. The cone tip remains at the original local y=.329.
      // These are direction marks, not a size gauge for air or lung volume.
      const head=mesh(o,arrowG,mintFlow,'air-direction-visible-tip',0,.089,0);head.scale.set(.222,.480,.222);
      const handle=rod(o,'short-flow-tail',.102,.388,mintFlow,0,-.306);
      flowTokens.push({o,head,handle});
    }
    const meter=group(scene,'mode-readout-band');
    const statusSheet=tex(576,172),mark=put(meter,new T.Sprite(keep(new T.SpriteMaterial({map:statusSheet,transparent:true,depthTest:false,depthWrite:false}))));
    mark.renderOrder=100;mark.name='chest-status-panel';
    let lastText=null;
    function paintLabel(mode,group,display){
      const d=group.direction,heading=mode==='sealed'?'外腔密封':'外腔通气',
        subtitle=d==='zero'?'稳态 · 无进出气':d==='in'?'气道 · 流入':'气道 · 流出';
      const key=heading+'|'+subtitle+'|'+display;
      if(lastText!==key){
        lastText=key;
        const im=statusSheet.image,c=im.getContext('2d'),w=im.width,h=im.height;
        c.fillStyle='#f8f7ea';c.fillRect(0,0,w,h);c.strokeStyle='#9cb5a6';c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);
        c.fillStyle=mode==='sealed'?'#e8deca':'#dcebe1';c.fillRect(10,10,130,h-20);
        c.strokeStyle=mode==='sealed'?'#a27450':'#497f6b';c.lineWidth=7;
        c.beginPath();if(mode==='sealed')c.rect(49,60,50,50);else c.arc(75,85,30,-PI*.26,PI*1.47);c.stroke();
        text(c,heading,347,57,57,'#3c6054',369);text(c,subtitle,347,126,41,'#54736a',369);
        statusSheet.needsUpdate=true;
      }
      mark.userData={mode,direction:d,steady:group.steady,exactModelFlow:group.flow,canSeeArrows:display};
    }

    // Only actual draws of this authored rig can give its physical handle
    // authority. Three can call renderObject for an empty range, or draw a
    // depth-only mesh. Neither is proof of a color-presented grip.
    const solidParts=new Set(),gripShapes=new Map([...graspable].map(o=>[o,{
      geometry:o.geometry,count:o.geometry.index?.count??o.geometry.attributes.position.count,
      instances:o.isInstancedMesh?o.count:1
    }]));
    rig.traverse(o=>{if(o.isMesh&&o.renderOrder>=0)solidParts.add(o);});
    function drawSpan(g,group){
      const n=g.index?.count??g.attributes.position?.count??0,r=g.drawRange;
      return [Math.max(0,r.start,group?.start??0),Math.min(n,r.start+r.count,group?group.start+group.count:Infinity)];
    }
    function drawWitness(g,m,o,group){
      if(!solidParts.has(o)||m.visible===false||m.transparent||m.wireframe||Array.isArray(m)||
        renderer.getRenderTarget?.()!==null)return null;
      const [start,end]=drawSpan(g,group),instances=o.isInstancedMesh?o.count:1;
      if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start%3!==0||
        end<=start||(end-start)%3!==0||!Number.isSafeInteger(instances)||instances<1)return null;
      const colored=m.colorWrite===true&&m.opacity>0;
      if(!colored&&!(m.depthWrite&&m.depthTest))return null;
      return {geometry:g,start,end,instances,side:m.side,colored,
        triangles:(end-start)/3*instances,world:o.matrixWorld.clone(),
        instanceMatrix:o.isInstancedMesh?o.instanceMatrix.clone():null};
    }
    function rayPart(o,d){
      const g=d.geometry,[start,end]=drawSpan(g,null),m=o.material,
        sameInstances=!d.instanceMatrix||o.count===d.instances&&
          o.instanceMatrix.array.every((value,i)=>value===d.instanceMatrix.array[i]);
      if(g===o.geometry&&start===d.start&&end===d.end&&m?.side===d.side&&
        o.matrixWorld.equals(d.world)&&sameInstances)return o;
      // A draw may use a temporary range, material or transform. Raycast
      // against that submitted geometry instead of a restored live object.
      // The exceptional CPU-only proxy never enters the scene or renderer.
      const geo=start===d.start&&end===d.end?g:g.clone();
      if(geo!==g)geo.setDrawRange(d.start,d.end-d.start);
      const mat={side:d.side},n=d.instanceMatrix?new T.InstancedMesh(geo,mat,d.instances):new T.Mesh(geo,mat);
      n.matrixAutoUpdate=false;n.matrixWorld.copy(d.world);
      if(d.instanceMatrix)n.instanceMatrix.copy(d.instanceMatrix);
      return n;
    }
    let w=1,h=1,dpr=0,dead=false,last=null,which=null,baseV=null,geometry=null,live=null,presented=null;
    function surface(){
      const gl=renderer.getContext?.(),rect=canvas.getBoundingClientRect?.(),dw=Math.floor(w*dpr),dh=Math.floor(h*dpr);
      if(dead||canvas.hidden||root.document?.hidden||!gl||gl.isContextLost?.()||renderer.domElement!==canvas||
         (gl.canvas&&gl.canvas!==canvas)||!rect||![rect.left,rect.top,rect.width,rect.height].every(Number.isFinite)||
         rect.width<=1||rect.height<=1||dw<=1||dh<=1||gl.drawingBufferWidth!==dw||gl.drawingBufferHeight!==dh)return null;
      // A page scroll moves the same drawing in client space. Keep the
      // exact client bounds during a draw and the document bounds afterwards.
      const bounds=(x,y)=>[x,y,rect.width,rect.height,dw,dh].join('/');
      return {gl,key:bounds(rect.left,rect.top),page:bounds(rect.left+(root.scrollX||0),rect.top+(root.scrollY||0))};
    }
    function hasPresented(){
      const p=presented,k=surface();
      if(!p||!k||p.gl!==k.gl||p.page!==k.page||renderer.info?.render?.frame!==p.frame||
         !(renderer.info?.render?.triangles>0)||!cam.matrixWorld.equals(p.world)||!cam.projectionMatrix.equals(p.lens)){
        presented=null;return false;
      }
      return true;
    }
    function hasGripPresented(){return hasPresented()&&presented.gripParts.size>0;}
    const shift=new T.Vector3(),v=new T.Vector3(),forward=new T.Vector3();
    let overheadFootprint=null;
    function pose(o){
      const c=o.camera??{},view=o.view??'orbit',aspect=w/h,
        s=geometry.mouth,aim=[.28,(s+1.23)*.42,0],topMode=view==='top',
        close=view==='front'||view==='side';
      if(topMode){cam.position.set(aim[0],aim[1]+61,0);cam.up.set(0,0,-1);}
      else if(close){
        const azimuth=view==='side'?90:0,elevation=view==='front'?defaults.elevation:0;
        const p=O.pose({azimuth,elevation},aim,61);cam.position.set(...p.position);cam.up.set(...p.up);
      }else{
        const p=O.pose({azimuth:finite(c.azimuth,defaults.azimuth),elevation:finite(c.elevation,defaults.elevation)},aim,61);
        cam.position.set(...p.position);cam.up.set(...p.up);
      }
      cam.lookAt(...aim);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements,boxes=[
        [-5.56,5.57,-2.726,BASE+.315,-5.74,5.81],
        [-R-.17,R+.17,BASE-.02,geometry.upper+.22,-R-.16,R+.16],
        [-4.2,6.32,ventBy(geometry.upper)-.54,ventBy(geometry.upper)+1.05,-4.1,3.10],
        [-2.85,2.85,geometry.upper-.64,s+2.19,-2.17,2.42]];
      // Top detent previously fitted the original, shorter nozzle. At the
      // open detent the new captive lid protrudes past that old rectangle.
      // Only this fixed overhead view needs the extra envelope. Use the
      // actual held assembly (including spindle and cover), not an arbitrary
      // world-size fudge factor. The ordinary view doesn't become smaller.
      const fitOpenTop=topMode&&which==='open';
      if(fitOpenTop){
        if(!overheadFootprint){
          // The physical outer footprint doesn't depend on the simulated
          // lung size or chamber height: the bags, airway, and membrane
          // stay inside the original circular bell. Measure the outside
          // hardware itself once in the open detent. Exclude the floor
          // shadow, which isn't a teaching object and is hidden overhead.
          const frameBox=new T.Box3();
          for(const assembly of [nozzle,support]){
            assembly.updateWorldMatrix(true,true);
            assembly.traverseVisible(n=>{
              if(n.isMesh&&n!==background)frameBox.expandByObject(n,true);
            });
          }
          const rim=R+.221;
          overheadFootprint=[Math.min(-rim,frameBox.min.x),Math.max(rim,frameBox.max.x),
            0,0,Math.min(-rim,frameBox.min.z),Math.max(rim,frameBox.max.z)];
        }
        // In an overhead orthographic camera Y is depth only. Use the
        // measured silhouette, not the old side-view reserve boxes.
        boxes.splice(0,boxes.length,overheadFootprint);
      }
      let L=Infinity,P=-Infinity,B=Infinity,U=-Infinity;
      for(const [x0,x1,y0,y1,z0,z1] of boxes)for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1]){
        const u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13];
        L=Math.min(L,u);P=Math.max(P,u);B=Math.min(B,v);U=Math.max(U,v);
      }
      const panelW=mark.visible?Math.min(220,w*.58):0,panelH=panelW*.298,
        rest=mark.visible?panelH+17:0,margin=fitOpenTop?clamp(Math.min(w,h)*.045,12,18):7,
        visibleW=fitOpenTop?Math.max(1,Math.min(w*.904,w-2*margin)):w*.904,
        visibleH=fitOpenTop?Math.max(1,h-rest-2*margin):Math.max(h*.75,h-rest-14),
        W=(P-L)*h/(2*visibleW),H=(U-B)*h/(2*visibleH),
        zoom=clamp(finite(c.zoom,1),.66,2.60),fit=Math.max(W,H),
        f=c.allowCrop?fit/zoom:Math.max(fit*(fitOpenTop?1:.963),fit/zoom),
        fitX=(L+P)*.5-(view==='orbit'?finite(o.pan?.x,0):0)*f*aspect,
        fitY=(B+U)*.5-rest*f/h-(view==='orbit'?finite(o.pan?.y,0):0)*f;
      shift.set(m[0]*fitX+m[1]*fitY,m[4]*fitX+m[5]*fitY,m[8]*fitX+m[9]*fitY);
      cam.position.add(shift);cam.updateMatrixWorld(true);cam.left=-f*aspect;cam.right=f*aspect;cam.top=f;cam.bottom=-f;
      cam.updateProjectionMatrix();cam.getWorldDirection(forward);
      background.visible=forward.y<-.045;
      const pix=2*f/h;
      v.set(0,-f+(panelH*.5+9)*pix,-9).applyMatrix4(cam.matrixWorld);
      mark.position.copy(v);mark.scale.set(panelW*pix,panelH*pix,1);
    }
    function render(o={}){
      presented=null;sight=null;solids.length=0;
      const q=o.solution??o.snapshot??o.model,
        mode=(o.mode??o.condition)==='open'?'open':'sealed',g=q?.[mode];
      if(dead||q?.ok!==true||!g||!Number.isFinite(q.params?.delta)||!Number.isFinite(g.lungVolume))return false;
      const nw=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,nh=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,
        nd=Math.min(root.devicePixelRatio||1,nw>=840?1.46:1.66);
      if(nw!==w||nh!==h||nd!==dpr){w=nw;h=nh;dpr=nd;renderer.setPixelRatio(nd);renderer.setSize(w,h,false);}
      if(q.params.outerVolume!==baseV){baseV=q.params.outerVolume;geometry=recalc(baseV);}
      if(q!==last||mode!==which){
        last=q;which=mode;setFilm(q.params.delta);
        const b=bagDimensions(g.lungVolume),topY=geometry.airwayY-1.072-.99;
        for(const [i,n] of bags.entries()){
          n.chamber.position.y=topY;n.bag.scale.set(b.radiusX,b.height,b.radiusZ);
          n.chamber.userData={oneHalfOfActualModelVolume:g.lungVolume/2,visualVolume:b.visualVolume,
            knownScale:SCALE,copiesAreModelAandB:true,inflatesFromCore:true,height:b.height,topY,
            centerX:n.chamber.position.x,myId:i===0?'a':'b'};
        }
        // Keep the same gasket, metalwork and pin on the teacher's model.
        // Only the closed gasket crosses the mouth; at the open detent the
        // complete lid is parked beside it. This is not a new simulation.
        pivot.rotation.z=mode==='open'?hingeAngle:0;
        valve.userData={...valve.userData,open:mode==='open',properVentsOnlyOuterChamber:true};
        duct.userData={outsideToBags:true,separateFromVent:true,activeDirection:g.direction,trueFlowMlPerS:g.flow};
        live={q,mode,g,b,upper:geometry.upper,mouth:geometry.mouth,ventY:ventBy(geometry.upper)};
      }
      const abs=Math.abs(g.flow),
        clearlyMoving=o.showFlow!==false&&g.direction!=='zero'&&abs>=arrowFloor,
        sign=g.direction==='in'?-1:1,
        // In the ideal model the change in bag volume is the signed integral
        // of airway flow. It is continuous through a membrane adjustment.
        // Use it as the visual displacement, not the unrelated render clock.
        positionPhase=-finite(g.x,0)/46;
      arrows.visible=clearlyMoving;
      arrows.userData={actualModelFlow:g.flow,direction:g.direction,zeroIsNeverAnimated:g.direction==='zero',
        tinyFlowBelowVisibility:abs>0&&abs<arrowFloor,widthIsOnlyAVisualCue:true,atSharedAirwayNotVent:true};
      for(const [i,part] of flowTokens.entries()){
        // Two short phase lanes on the original airway axis. Each solid
        // cue spans local y=-.500..+.329: both orientations remain above
        // the lip and separated throughout their original signed phase.
        const F=((positionPhase+i*.5)%1+1)%1;
        part.o.position.y=geometry.mouth+.60+i+F*.075;
        part.o.rotation.x=sign>0?0:PI;
        part.head.material=part.handle.material=sign>0?warmFlow:mintFlow;
        part.o.visible=clearlyMoving;
      }
      mark.visible=o.showStatus!==false;
      if(mark.visible)paintLabel(mode,g,clearlyMoving);
      pose(o);
      scene.userData={comparedMode:mode,deltaMl:q.params.delta,modelOnly:true,sceneNotHumanDimensions:true,
        flowInAirway:g.flow,inspiredStateNotFromObservedSize:true,openHoleNotAirwayClosure:true};
      const start=surface(),before=renderer.info?.render?.frame;
      if(!start){dpr=0;return null;}
      let shown=false;const prior=scene.onAfterRender;
      // The same dedicated bell scene and camera must actually be submitted.
      // A counter tick, unrelated scene, or empty buffer grants no grip.
      scene.onAfterRender=function(r,actual,eye,...rest){
        if(r===renderer&&actual===scene&&eye===cam)shown=true;
        prior?.call(this,r,actual,eye,...rest);
      };
      const direct=renderer.renderBufferDirect,draws=new Map();
      // This instance's real Three renderBufferDirect is where triangle
      // counts and material color/depth masks refer to the specific mesh.
      // Mesh onAfterRender alone can run even when drawRange is empty.
      if(typeof direct==='function')renderer.renderBufferDirect=function(eye,actual,g,m,o,group){
        const d=this===renderer&&eye===cam&&actual===scene?drawWitness(g,m,o,group):null,
          beforeDraw=renderer.info?.render?.triangles;
        const result=direct.apply(this,arguments);
        if(d&&Number.isSafeInteger(beforeDraw)&&renderer.info?.render?.triangles-beforeDraw===d.triangles)
          draws.set(o,d);
        return result;
      };
      try{renderer.render(scene,cam);}finally{
        scene.onAfterRender=prior;
        if(typeof direct==='function')renderer.renderBufferDirect=direct;
      }
      const after=surface(),frame=renderer.info?.render?.frame;
      if(!after){dpr=0;return null;}
      if(!shown||start.gl!==after.gl||start.key!==after.key||!Number.isSafeInteger(before)||
         !Number.isSafeInteger(frame)||frame<=before||!(renderer.info?.render?.triangles>0))return null;
      const gripParts=new Set();
      for(const [o,d] of draws){
        const part=rayPart(o,d);
        if(!part.geometry.boundingBox)part.geometry.computeBoundingBox();
        solids.push(part);
        // A truncated or substituted geometry cannot stand for its original
        // handle piece. Other complete original colored pieces can still
        // anchor the grab, and a held full piece can pass behind the rim.
        const shape=gripShapes.get(o);
        if(d.colored&&shape&&d.geometry===shape.geometry&&d.start===0&&
          d.end===shape.count&&d.instances===shape.instances)gripParts.add(part);
      }
      presented={...after,frame,world:cam.matrixWorld.clone(),lens:cam.projectionMatrix.clone(),gripParts};
      return true;
    }
    function project(id){
      if(dead||!live||!hasPresented())return null;
      if(id==='vent')v.set(valve.position.x,live.ventY,valve.position.z);
      else if(id==='membrane')v.set(0,membraneHeight(0,live.q.params.delta),0);
      else if(id==='handle'||id==='handle-plus-100'){
        actuator.getWorldPosition(v);
        v.y-=.69;
        if(id==='handle-plus-100')v.y+=membraneAmplitude(100);
      }
      else if(id==='airway')v.set(0,live.mouth,0);
      else if(id==='lung-a'||id==='lung-b'){
        const n=bags[id==='lung-a'?0:1];v.set(n.chamber.position.x,n.chamber.position.y-live.b.height*.46,0);
      }else return null;
      v.project(cam);const rect=canvas.getBoundingClientRect?.()??{left:0,top:0,width:w,height:h};
      return {x:rect.left+(v.x+1)*rect.width*.5,y:rect.top+(1-v.y)*rect.height*.5,
        visible:Math.abs(v.x)<=1&&Math.abs(v.y)<=1&&Math.abs(v.z)<=1};
    }
    let sight=null;
    function visibleGrip(){
      if(dead||!live||!hasGripPresented())return null;
      const rect=canvas.getBoundingClientRect?.()??{left:0,top:0,width:w,height:h};
      const client=n=>n&&({x:rect.left+(n.x+1)*rect.width*.5,y:rect.top+(1-n.y)*rect.height*.5,visible:true});
      sight=null;
      // The first submitted opaque or depth-writing part must be a
      // color-presented grip piece, not a hidden knob behind a real blocker.
      // Keep looking through the deliberately clear glass as before.
      actuator.getWorldPosition(gripCenter);screenRight.setFromMatrixColumn(cam.matrixWorld,0);
      for(const [y,x] of gripProbes){
        gripTarget.copy(gripCenter).addScaledVector(screenRight,x);
        gripTarget.y+=y;v.copy(gripTarget).project(cam);
        if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>1)continue;
        gripScreen.set(v.x,v.y);gripRay.setFromCamera(gripScreen,cam);
        gripRay.far=gripTarget.sub(gripRay.ray.origin).dot(gripRay.ray.direction);
        const first=gripRay.intersectObjects(solids,false)[0];
        if(first&&presented.gripParts.has(first.object)){sight={x:v.x,y:v.y};break;}
      }
      return client(sight);
    }
    function gripHit(clientX,clientY){
      if(dead||!sight||!hasGripPresented()||!Number.isFinite(clientX)||!Number.isFinite(clientY))return false;
      const rect=canvas.getBoundingClientRect();
      if(rect.width<=0||rect.height<=0||clientX<rect.left||clientX>rect.left+rect.width||
        clientY<rect.top||clientY>rect.top+rect.height)return false;
      gripScreen.set(2*(clientX-rect.left)/rect.width-1,1-2*(clientY-rect.top)/rect.height);
      gripRay.setFromCamera(gripScreen,cam);gripRay.far=Infinity;
      // An empty pixel can lend the real, visible knob a touch margin. Another
      // actual opaque part (collar, membrane, foot) keeps its own orbit hit.
      const first=gripRay.intersectObjects(solids,false)[0];
      return !first||presented.gripParts.has(first.object);
    }
    function destroy(){if(dead)return;dead=true;presented=null;scene.clear();assets.forEach(x=>x.dispose());assets.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=former??'';}
    return Object.freeze({render,project,visibleGrip,gripHit,hasPresented,hasGripPresented,destroy});
  }
  return Object.freeze({create,defaults,membraneHeight,membraneAmplitude,bagDimensions,visualVolumeScale:SCALE,
    chamberRadius:R,membraneBorderY:BASE,bagUnitVolume:UNIT,arrowFloor});
});
