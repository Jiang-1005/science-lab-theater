/* Double-slit observation bench. Axial, screen-width and slit-separation drawing scales differ;
 * only the numerical model controls the displayed intensities and both cursor positions. */
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(root);
  else root.DoubleSlitStage=build(root);
})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  const FRONT=Object.freeze({azimuth:312,elevation:29,zoom:1});
  const READING=Object.freeze({azimuth:270,elevation:4,zoom:1});
  const AXIAL=8, SCREEN_MM=.132, SLIT_MM=1.10, HEIGHT=2.62, PROFILE_SIZE=601;
  const SCREEN_WIDTH=30*SCREEN_MM, SCREEN_HEIGHT=1.91;
  const FONT='ui-sans-serif,system-ui,"Noto Sans SC","Microsoft YaHei",sans-serif';
  const wavelengths={450:[.11,.36,.89],532:[.18,.68,.32],600:[.88,.39,.125],650:[.89,.18,.12]};
  const finite=(n,a)=>Number.isFinite(n)?n:a;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const lineByte=(v)=>Math.round(255*(v<=.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-.055));

  // The original independent view still owns its original renderer and
  // event lifecycle. Shared apparatus construction owns only the same
  // actual native rig, never a renderer, draw, camera or canvas listener.
  function build(canvas,opts={},shared=null){
    const T=opts.THREE||root.THREE, orbit=opts.orbit||root.BuoyancyOrbit;
    if(!T||!orbit?.pose||(!shared&&(!T.WebGLRenderer||!canvas?.getBoundingClientRect)))return null;
    let renderer=null;
    if(!shared){
      try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'default'});}catch(_){return null;}
      renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.09;
    }
    const doc=shared?{createElement:shared.makeCanvas}:(canvas.ownerDocument||root.document);
    const scene=shared?shared.scene:new T.Scene();
    if(!shared){scene.name='slit-experiment-scene';scene.background=new T.Color(0xf4f9ef);}
    let camera=shared?null:new T.OrthographicCamera(-10,10,7,-7,.1,165);
    if(camera)camera.name='slit-camera';
    let pendingShared=null,shownShared=null,posedSolution=null,stagedSurface=null,externalMeshes=[],sharedScale=1;
    const sharedCanvas=()=>stagedSurface?.canvas??null;
    const viewRect=()=>shared?sharedCanvas()?.getBoundingClientRect?.():canvas.getBoundingClientRect();
    const worldShown=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
    const under=(o,parent)=>{for(let p=o;p;p=p.parent)if(p===parent)return true;return false;};
    const materialSolid=m=>m&&m.visible!==false&&!m.transparent&&(m.opacity??1)>0&&m.depthWrite!==false&&m.colorWrite!==false;
    const matAt=(o,i)=>Array.isArray(o.material)?o.material[i??0]:o.material;
    const externalHit=h=>externalMeshes.includes(h.object)&&worldShown(h.object)&&materialSolid(matAt(h.object,h.face?.materialIndex));
    const extraSolidList=()=>shared?externalMeshes:[];
    const resources=new Set(),shapes=new Map();
    const put=(o,p)=>{if(p)o.position.set(...p);return o;};
    const G=(n,p,v)=>{const o=put(new T.Group(),v);o.name=n;p.add(o);return o;};
    const M=(col,alt={})=>{const m=new T.MeshStandardMaterial({color:col,roughness:.41,metalness:.15,...alt});resources.add(m);return m;};
    function mesh(n,p,g,m,v){
      const o=put(new T.Mesh(g,m),v);o.name=n;p.add(o);resources.add(g);return o;
    }
    function roundPath(Path,w,h,r){
      const c=new Path(),x=w/2,y=h/2,r0=Math.min(r,x*.9,y*.9);
      c.moveTo(-x+r0,-y);c.lineTo(x-r0,-y);c.quadraticCurveTo(x,-y,x,-y+r0);
      c.lineTo(x,y-r0);c.quadraticCurveTo(x,y,x-r0,y);c.lineTo(-x+r0,y);c.quadraticCurveTo(-x,y,-x,y-r0);
      c.lineTo(-x,-y+r0);c.quadraticCurveTo(-x,-y,-x+r0,-y);
      return c;
    }
    function softened(w,h,d,r){
      const key=[w,h,d,r].join(':');if(shapes.has(key))return shapes.get(key);
      const b=Math.min(d*.23,r*.27,h*.17);
      const o=new T.ExtrudeGeometry(roundPath(T.Shape,w-2*b,h-2*b,r-b),{depth:d-2*b,bevelEnabled:true,
        bevelThickness:b,bevelSize:b,bevelSegments:2,curveSegments:6,steps:1});
      o.translate(0,0,-(d-2*b)/2);shapes.set(key,o);return o;
    }
    const box=(n,p,w,h,d,r,m,...v)=>mesh(n,p,softened(w,h,d,r),m,v);
    const cyl=(n,p,r,h,m,v,s=24)=>mesh(n,p,new T.CylinderGeometry(r,r,h,s),m,v);
    const porcelain=M(0xf1e9d6,{roughness:.49,metalness:.10}),
      pearl=M(0xf6f0de,{roughness:.47,metalness:.07}),
      bronze=M(0xaf7d46,{roughness:.36,metalness:.39}),
      dark=M(0x4b665d,{roughness:.43,metalness:.29}),
      matSteel=M(0xa6b5a3,{roughness:.36,metalness:.44}),
      railMat=M(0xb3bcaa,{roughness:.34,metalness:.53}),
      teal=M(0x719d8a,{roughness:.43,metalness:.31}),
      blue=M(0x718d9b,{roughness:.44,metalness:.27}),
      felt=M(0x3d5651,{roughness:.70,metalness:.09}),
      shaderGlass=M(0x93b6a7,{roughness:.24,metalness:.32}),
      apertureMat=M(0x586f63,{roughness:.44,metalness:.33}),
      apertureInterior=M(0x26302e,{roughness:.84,metalness:.06}),
      rubber=M(0x5b7065,{roughness:.70,metalness:.04});
    const sa=M(0xe9ba63,{roughness:.40,metalness:.14}),sb=M(0x90cfd3,{roughness:.42,metalness:.11});
    if(!shared){
      scene.add(new T.HemisphereLight(0xfffae9,0xafcbbd,2.01));
      for(const [c,i,x,y,z] of [[0xfff4dc,2.67,-6,10,9],[0xe4f8ff,1.19,8,6,-7],[0xe5fbf1,.49,0,-7,4]]){
        const l=new T.DirectionalLight(c,i);l.position.set(x,y,z);scene.add(l);
      }
    }
    // Build in native identity coordinates before attaching to the
    // actual shared stock carrier; all native measurements stay local.
    const rig=G('slit-bench',shared?new T.Group():scene);
    const rail=G('slit-calibrated-rail',rig);
    const minRail=-4.54,maxRail=12.95, mid=(minRail+maxRail)*.5,len=maxRail-minRail;
    for(const z of [-.91,.91]){
      box('optical-bench-bearing',rail,len,.303,.32,.137,matSteel,mid,.027,z);
      box('optical-bench-metal-way',rail,len-.12,.112,.113,.049,railMat,mid,.227,z);
      box('optical-bench-side-trim',rail,len-.11,.048,.050,.021,bronze,mid,-.012,z+(z>0?.163:-.163));
    }
    for(const x of [-4.18,-1.14,2.35,6.32,10.18,12.52]){
      box('optical-bench-cross-brace',rail,.249,.239,2.78,.109,porcelain,x,-.077,0);
      for(const z of [-1.23,1.23]){
        box('optical-bench-foot',rail,.49,.23,.41,.102,rubber,x,-.287,z);
        cyl('optical-bench-rivet',rail,.058,.030,bronze,[x,.056,z],16);
      }
    }

    // The two low stops follow the existing narrow guideway footprints.
    // Their small raised nose arrests the shoe above its open guide channel,
    // while leaving the middle and the underside of the handhold open.
    for(const [sign,distance] of [[-1,.75],[1,1.5]]){
      const face=distance*AXIAL+sign*(.620+.012),stop=G('slit-travel-stop-'+(sign<0?'near':'far'),rail,[face,0,0]);
      for(const z of [-.91,.91]){
        box('slit-travel-stop-steel-clip',stop,.170,.030,.114,.008,matSteel,sign*.139,.296,z);
        box('slit-travel-stop-bumper',stop,.060,.034,.114,.007,rubber,sign*.030,.306,z);
        cyl('slit-travel-stop-seated-fastener',stop,.032,.017,bronze,[sign*.139,.3175,z],20);
      }
    }

    function printed(n,p,w,h,pw,ph,v,rotation){
      const image=doc?.createElement?.('canvas');let tex,ctx;
      if(image){
        image.width=pw;image.height=ph;ctx=image.getContext('2d');
        if(ctx){
          tex=new T.CanvasTexture(image);tex.colorSpace=T.SRGBColorSpace;
          tex.anisotropy=Math.min(6,(shared?shared.maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.())||1);
          resources.add(tex);
        }
      }
      const m=new T.MeshBasicMaterial({map:tex||null,color:tex?0xffffff:0xa6beac,toneMapped:false});
      resources.add(m);
      const o=mesh(n,p,new T.PlaneGeometry(w,h),m,v);
      if(rotation)o.rotation.set(...rotation);
      return{node:o,tex,ctx};
    }
    function ink(c,s,x,y,size,col,weight=770,align='left',max,family=FONT){
      c.textBaseline='alphabetic';c.textAlign=align;c.fillStyle=col;c.font=weight+' '+size+'px '+family;
      if(max)c.fillText(s,x,y,max);else c.fillText(s,x,y);
    }
    function namePlate(n,p,w,h,v,s,base='#3e5c51',size=.73){
      const a=printed(n,p,w,h,Math.round(250*w),Math.round(250*h),v);
      if(a.ctx){
        const c=a.ctx,image=a.tex.image;c.fillStyle=base;c.fillRect(0,0,image.width,image.height);
        const family=/[㐀-鿿]/.test(s)?'"Noto Sans CJK SC","Noto Sans SC","Microsoft YaHei",sans-serif':FONT;
        ink(c,s,image.width/2,image.height*(size>.73?.80:.77),image.height*size,'#f5f6e8',700,'center',image.width*.89,family);
        a.tex.needsUpdate=true;
      }
      return a;
    }
    // Keep the existing rail readout outboard of the blackout hood. In
    // overhead view an inboard ruler always hid its selected tick.
    const ruler=G('slit-distance-scale',rail),scaleWidth=1.24,scaleInnerZ=2.328,
      scaleX=9,scaleLength=8.08,scaleMinX=scaleX-scaleLength/2,distanceRulerZ=scaleInnerZ+scaleWidth/2;
    for(const x of [5.66,8.86,12.30]){
      box('slit-distance-scale-outrigger',ruler,.30,.086,2.46,.035,matSteel,x,.118,2.22);
    }
    box('slit-rail-scale-carrier',ruler,scaleLength+.16,.108,1.30,.051,porcelain,scaleX,.18,distanceRulerZ);
    const meterRuler=printed('slit-rail-scale-ink',ruler,scaleLength,scaleWidth,900,130,[scaleX,.238,distanceRulerZ],[-Math.PI/2,0,0]);
    if(meterRuler.ctx){
      const c=meterRuler.ctx;c.fillStyle='#e9eee2';c.fillRect(0,0,900,130);
      c.fillStyle='#9cae9e';c.fillRect(15,33,870,3);
      const tickAt=l=>(AXIAL*l-scaleMinX)/scaleLength*900;
      // Four 5 cm marks divide each 25 cm interval into five equal gaps.
      // Use real, shorter engraved strokes thick enough for the full-bench
      // top view. The taller main cuts and existing numbers stay distinct.
      c.fillStyle='#40564c';
      for(let cm=80;cm<150;cm+=5){
        if(cm%25===0)continue;
        c.fillRect(tickAt(cm/100)-5.5,17,11,19);
      }
      for(const l of [.75,1,1.25,1.5]){
        const px=tickAt(l);c.fillStyle='#29473f';c.fillRect(px-8.5,4,17,32);
        // Keep the glyph centre on its calibrated major tick. The
        // four label boxes have a 68–77 px blank gap, even when
        // the oblique camera compresses the rail's projected length.
        ink(c,String(l.toFixed(2)),px,121,110,'#31564b',800,'center',152);
      }
      meterRuler.tex.needsUpdate=true;
    }
    const slitOrigin=cyl('slit-rail-origin-inset',rail,.083,.025,bronze,[0,.246,1.18],20);
    slitOrigin.userData.origin='slit-plane';
    const shoeSeatY=.395;
    // The two constant-section guideways must pass through real open,
    // longitudinal slots, not through the metal of the movable shoe.
    // Keep the former outside dimensions/handle seat and bevel the machined
    // stock; the channel crown seats on the existing y=.283 way top.
    const slideShapes=new Map();
    function slideStock(name,parent,length,height,width,mat,x,y,z){
      const bevel=.004,key=[length,height,width,y,z].join('/');
      let geo=slideShapes.get(key);
      if(!geo){
        const lo=z-width/2+bevel,hi=z+width/2-bevel,
          bottom=y-height/2+bevel,top=y+height/2-bevel,crown=.283+bevel,
          grooves=[-.91,.91].map(c=>[Math.max(lo,c-.070),Math.min(hi,c+.070)])
            .filter(([a,b])=>b>a);
        const points=[];
        const add=(p,q)=>{if(!points.length||points.at(-1)[0]!==p||points.at(-1)[1]!==q)points.push([p,q]);};
        let left=lo;
        for(const [a,b] of grooves){
          if(a>left){add(left,bottom);add(a,bottom);}
          add(a,crown);add(b,crown);
          if(b<hi)add(b,bottom);
          left=b;
        }
        if(left<hi){add(left,bottom);add(hi,bottom);}
        add(hi,top);add(lo,top);
        const section=new T.Shape(points.map(([p,q])=>new T.Vector2(z-p,q-y)));
        geo=new T.ExtrudeGeometry(section,{depth:length-2*bevel,bevelEnabled:true,
          bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:1,steps:1});
        geo.translate(0,0,-(length-2*bevel)/2);geo.rotateY(Math.PI/2);
        slideShapes.set(key,geo);
      }
      return mesh(name,parent,geo,mat,[x,y,z]);
    }
    function shoe(name,parent,x,mat,stemHeight=HEIGHT-.68,stemX=0){
      const g=G(name,parent,[x,0,0]);
      slideStock(name+'-alloy-shoe',g,1.24,.208,2.23,mat,0,.292,0);
      for(const z of [-.82,.82]){
        slideStock(name+'-rail-clamp',g,.77,.186,.26,dark,.030,.296,z);
        cyl(name+'-seat-bolt',g,.062,.038,bronze,[.402,.412,z],16);
      }
      const stemY=stemHeight*.5+shoeSeatY;
      if(name==='slit-aperture-assembly'){
        // This particular pedestal carries the front legend below its
        // aperture saddle. The old full rectangular post ran through the
        // badge and hid the print. Its rear stepped top now supports the
        // same badge and U seat, leaving their established faces in place.
        const bevel=.012,x=.349*.5-bevel,y=stemHeight*.5-bevel,
          lowerRound=.156-bevel,upperRound=.038,notchRound=.016,
          cut=bevel,step=1.30-stemY-bevel,p=new T.Shape();
        p.moveTo(-x+lowerRound,-y);p.lineTo(x-lowerRound,-y);
        p.quadraticCurveTo(x,-y,x,-y+lowerRound);p.lineTo(x,y-upperRound);
        p.quadraticCurveTo(x,y,x-upperRound,y);p.lineTo(cut+upperRound,y);
        p.quadraticCurveTo(cut,y,cut,y-upperRound);p.lineTo(cut,step+notchRound);
        p.quadraticCurveTo(cut,step,cut-notchRound,step);p.lineTo(-x+notchRound,step);
        p.quadraticCurveTo(-x,step,-x,step-notchRound);p.lineTo(-x,-y+lowerRound);
        p.quadraticCurveTo(-x,-y,-x+lowerRound,-y);p.closePath();
        const stem=new T.ExtrudeGeometry(p,{depth:.34-2*bevel,bevelEnabled:true,
          bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:7,steps:1});
        stem.translate(0,0,-(.34-2*bevel)/2);
        mesh(name+'-upright',g,stem,mat,[stemX,stemY,0]);
      }else box(name+'-upright',g,.349,stemHeight,.34,.156,mat,stemX,stemY,0);
      return g;
    }
    const lamp=shoe('slit-source',rig,-3.10,teal);
    lamp.userData.kind='illustrated-single-source';
    const enclosure=G('slit-source-cup',lamp,[0,HEIGHT,0]);
    function turnedSource(name,finish,x,profile){
      const geo=new T.LatheGeometry(profile.map(([r,station])=>new T.Vector2(r,station-x)),48);
      const node=mesh(name,enclosure,geo,finish,[x,0,0]);node.rotation.z=-Math.PI/2;return node;
    }
    // Open the original nose and retain the original optic on a stepped
    // seat. Three coaxial joints carry on their annular shoulders instead
    // of occupying the glass or the next component's volume. The recess in
    // the casting stops ahead of its pedestal; this is only the shown housing.
    turnedSource('slit-source-cast-holder',teal,-.17,[
      [0,-.81],[.72,-.81],[.72,.47],[.659,.47],[.656,.466],[.656,.4045],
      [.451,.4045],[.447,.399],[.447,.272],[.443,.268],[0,.268]
    ]);
    const cap=cyl('slit-source-rounded-rear',enclosure,.66,.124,pearl,[-.853,0,0],48);cap.rotation.z=-Math.PI/2;
    turnedSource('slit-source-machined-nose',bronze,.53,[
      [.441,.4045],[.652,.4045],[.652,.6555],[.519,.6555],[.516,.652],
      [.516,.628],[.444,.628],[.441,.623],[.441,.4045]
    ]);
    turnedSource('slit-source-aperture-collar',dark,.668,[
      [.420,.628],[.513,.628],[.513,.708],[.445,.708],[.440,.703],
      [.440,.684],[.423,.684],[.420,.681],[.420,.628]
    ]);
    const lens=cyl('slit-source-muted-optic',enclosure,.435,.054,shaderGlass,[.711,0,0],48);lens.rotation.z=-Math.PI/2;
    // Geometry groups on the original optic: barrel, forward exit, rear.
    // An illustrative output tint only, never a claim of measured intensity.
    const exitFinish=M(0x26332f,{roughness:.28,metalness:.06,emissive:0x000000,emissiveIntensity:.82});
    lens.material=[shaderGlass,exitFinish,shaderGlass];
    // A saddle milled for the existing 0.72-radius cylindrical casting. It
    // lands ahead of the wavelength collar and behind the nose retaining lip.
    const saddleProfile=[],zs=Array.from({length:17},(_,i)=>-.43+.86*i/16);
    for(const z of zs)saddleProfile.push(new T.Vector2(-z,Math.sqrt(.72*.72-z*z)-.001));
    saddleProfile.push(new T.Vector2(-.43,.738),new T.Vector2(-.39,.762),new T.Vector2(.39,.762),new T.Vector2(.43,.738));
    const keySeatGeo=new T.ExtrudeGeometry(new T.Shape(saddleProfile),{depth:.752,bevelEnabled:false,steps:1});
    keySeatGeo.translate(0,0,-.376);keySeatGeo.rotateY(Math.PI/2);
    mesh('slit-source-wavelength-saddle',enclosure,keySeatGeo,dark,[.045,0,0]);
    // The plunger descends into an open four-sided sleeve. Even at full
    // stroke it clears both the real casting and the saddle floor below it.
    for(const side of [-1,1]){
      box('slit-source-key-side-guide',enclosure,.095,.118,.692,.032,dark,.045+side*.280,.821,0);
      box('slit-source-key-end-guide',enclosure,.458,.118,.105,.028,dark,.045,.821,side*.34);
    }
    const key=G('slit-source-wavelength-button',enclosure,[.045,.970,0]);
    box('slit-source-wavelength-plunger',key,.366,.096,.488,.029,matSteel,0,-.092,0);
    box('slit-source-wavelength-keycap',key,.653,.096,.788,.069,pearl,0,0,0);
    // Ink belongs on the physical key; only that key (not the housing) takes a press.
    const mark=printed('slit-source-wavelength-engraving',key,.510,.541,178,182,[0,.0484,0],[-Math.PI/2,0,0]);
    if(mark.ctx){const c=mark.ctx;c.fillStyle='#4c665e';c.fillRect(0,0,178,182);
      // Engraved lambda uses dimensional strokes, no platform font dependency.
      c.strokeStyle='#f7eedb';c.lineWidth=12;c.lineCap='round';c.lineJoin='round';c.beginPath();
      c.moveTo(44,37);c.quadraticCurveTo(63,25,78,65);c.lineTo(125,144);
      c.moveTo(85,77);c.lineTo(51,145);c.stroke();mark.tex.needsUpdate=true;}
    let sourceDown=false;
    function pressSource(down){down=!!down;if(down===sourceDown)return false;
      sourceDown=down;key.position.y=.970-(down ? .040 : 0);return true;}
    for(let i=0;i<7;i++){
      const x=-.71+.100*i;
      box('slit-source-slot-cooling',enclosure,.051,.084,.082,.024,dark,x,.142,.721);
    }
    const sourceBadge=G('slit-source-nameplate-seated',enclosure,[.01,-.245,.653]);
    // Mount the flat nameplate on a machined, cylindrical saddle. The old
    // flat back pierced the upper casting and left its lower edge hanging.
    // Follow the real .72-radius body with a small seated overlap and keep
    // the whole saddle within the original cast holder's axial extent.
    const badgeProfile=[],badgeHalfY=.126;
    for(let i=0;i<=16;i++){
      const y=-badgeHalfY+2*badgeHalfY*i/16;
      const bodyZ=Math.sqrt(.72*.72-(y-.245)**2)-.653-.003;
      badgeProfile.push(new T.Vector2(-bodyZ,y));
    }
    badgeProfile.push(new T.Vector2(-.073,badgeHalfY),new T.Vector2(-.073,-badgeHalfY));
    // Leave the earlier wavelength-colour collar and its sightline free.
    const badgeSeatGeo=new T.ExtrudeGeometry(new T.Shape(badgeProfile),{depth:.72,steps:1,bevelEnabled:false});
    badgeSeatGeo.translate(0,0,-.36);badgeSeatGeo.rotateY(Math.PI/2);
    mesh('slit-source-badge-saddle',sourceBadge,badgeSeatGeo,matSteel,[0,0,0]);
    box('slit-source-badge-frame',sourceBadge,.913,.317,.031,.094,pearl,0,0,.086);
    namePlate('slit-source-badge',sourceBadge,.811,.238,[0,0,.103],'单光源');
    const sourceTrim=M(0xbf7a4b,{roughness:.43,metalness:.30});
    const accent=cyl('slit-source-hue-collar',enclosure,.726,.051,sourceTrim,[-.384,0,0],48);accent.rotation.z=-Math.PI/2;
    const sourceColours={450:0x5788bc,532:0x74a173,600:0xbb8050,650:0xb56d52};

    const aperture=shoe('slit-aperture-assembly',rig,0,blue,1.25);
    const aFace=G('slit-aperture-facing',aperture,[0,HEIGHT,0]);aFace.rotation.y=-Math.PI/2;
    // Machine the lower fit as an open U saddle. The bottom of the
    // real plate seats on its floor; the two lips retain it without any
    // solid metal across the plate's full thickness.
    const seatOuter=.1015,seatInner=.061,seatBottom=-1.0845,seatFloor=-.925,seatTop=-.8395,
      seatProfile=new T.Shape([
        [-seatOuter,seatBottom+.019],[-seatOuter+.019,seatBottom],[seatOuter-.019,seatBottom],
        [seatOuter,seatBottom+.019],[seatOuter,seatTop-.012],[seatOuter-.014,seatTop],
        [seatInner,seatTop],[seatInner,seatFloor],[-seatInner,seatFloor],[-seatInner,seatTop],
        [-seatOuter+.014,seatTop],[-seatOuter,seatTop-.012]
      ].map(([z,y])=>new T.Vector2(-z,y)));
    const seatGeometry=new T.ExtrudeGeometry(seatProfile,{depth:.94,bevelEnabled:false});
    seatGeometry.translate(0,0,-.47);seatGeometry.rotateY(Math.PI/2);resources.add(seatGeometry);
    mesh('slit-aperture-lower-fit',aFace,seatGeometry,matSteel,[0,0,0]);
    // Each fixed jamb is a real open guide, not a solid block through the
    // interchangeable teaching plate. Retain the original fixed rail centres,
    // outer envelope, finish and left front relief for the existing cassette.
    // The plate spans z = +/- .059; the small bevel leaves a .063 half-slot.
    for(const x of [-1.07,1.07]){
      const bevel=.003,outline=x<0?
        [[-.075,-.117],[.075,-.117],[.075,-.066],[.008,-.066],
         [.008,.066],[.011,.066],[.011,.117],[-.075,.117]]:
        [[-.075,-.117],[.075,-.117],[.075,.117],[-.075,.117],
         [-.075,.066],[-.008,.066],[-.008,-.066],[-.075,-.066]],
        shape=new T.Shape(outline.map(([u,z])=>new T.Vector2(u,-z))),
        geo=new T.ExtrudeGeometry(shape,{depth:1.71-2*bevel,bevelEnabled:true,bevelSegments:2,bevelSize:bevel,bevelThickness:bevel});
      geo.translate(0,0,-(1.71-2*bevel)/2);geo.rotateX(-Math.PI/2);
      mesh('slit-aperture-side-grip',aFace,geo,pearl,[x,0,0]);
      const pin=cyl('slit-aperture-side-fastener',aFace,.063,.052,bronze,[x,.582,.130],16);pin.rotation.x=Math.PI/2;
    }
    const aLabel=G('slit-scale-legend-housing',aFace,[0,-1.143,.051]);
    box('slit-legend-holder',aLabel,1.43,.296,.104,.116,pearl,0,0,0);
    namePlate('slit-drawing-scale-legend',aLabel,1.322,.219,[0,0,.056],'缝距放大');
    const holeGeo=new Map();
    function plateGeometry(d,w=0){
      const key=[d,w].join('|');
      if(holeGeo.has(key))return holeGeo.get(key);
      const s=roundPath(T.Shape,2.11,1.85,.162),holeBounds=[];
      for(const sign of [-1,1]){
        const offset=sign*d*SLIT_MM*.5,slot=roundPath(T.Path,sign>0&&w?w*SLIT_MM:.075,1.36,.016);
        const h=new T.Path();
        const pts=slot.getPoints(10).slice(0,-1);
        holeBounds.push({left:Math.min(...pts.map(p=>p.x))+offset,right:Math.max(...pts.map(p=>p.x))+offset,
          bottom:Math.min(...pts.map(p=>p.y)),top:Math.max(...pts.map(p=>p.y))});
        h.moveTo(pts[0].x+offset,pts[0].y);
        for(const p of pts.slice(1))h.lineTo(p.x+offset,p.y);
        h.closePath();s.holes.push(h);
      }
      const g=new T.ExtrudeGeometry(s,{depth:.118,bevelEnabled:false,steps:1,curveSegments:7});
      g.translate(0,0,-.059);
      // Keep both original planar surfaces and the outer rounded edge.
      // Only the actual cut walls of the two holes get the matte, dark
      // interior finish, so an oblique view reads as a recess instead of
      // a bright painted line. No optical transmission is inferred from
      // this display material; the same original solver owns the light.
      const p=g.attributes.position,n=g.attributes.normal,tol=1e-6;
      let previous=-1,start=0;
      g.clearGroups();
      for(let i=0;i<p.count;i+=3){
        const inner=[i,i+1,i+2].every(j=>Math.abs(n.getZ(j))<tol)&&
          holeBounds.some(b=>[i,i+1,i+2].every(j=>p.getX(j)>=b.left-tol&&p.getX(j)<=b.right+tol&&
                                                  p.getY(j)>=b.bottom-tol&&p.getY(j)<=b.top+tol));
        const slot=inner?1:0;
        if(slot!==previous){if(previous>=0)g.addGroup(start,i-start,previous);start=i;previous=slot;}
      }
      if(previous>=0)g.addGroup(start,p.count-start,previous);
      resources.add(g);holeGeo.set(key,g);return g;
    }
    const opticalPlate=mesh('slit-aperture-plate',aFace,plateGeometry(.30),[apertureMat,apertureInterior],[0,0,0]);
    opticalPlate.userData.scaleWorldPerMm=SLIT_MM;
    // Local +z faces the existing source. The tagged removable insert rides only
    // the negative-slot rail position. Its backing is flush with the plate face
    // at z=.059, never filling the unfiltered aperture or the inter-slit gap.
    const filter=G('slit-single-side-filter',aFace,[0,0,.059]);
    const filterMaterial=M(0x53656c,{roughness:.22,metalness:0,transparent:true,opacity:.38,depthWrite:false});
    const filterGeo=new T.ExtrudeGeometry(roundPath(T.Shape,.140,1.446,.030),{depth:.022,bevelEnabled:false});
    resources.add(filterGeo);
    // Opaque, blackened blade with the same real seat as the removable pane.
    const shutterMaterial=M(0x283439,{roughness:.62,metalness:.27});
    const filterPane=mesh('slit-filter-neutral-pane',filter,filterGeo,filterMaterial,[0,0,0]);
    // A two-position captive teaching cassette: a black blade and an empty
    // or ND window share the two rails. When one station is on the negative
    // slit the other clears BOTH apertures, including the 0.12 mm single slit.
    const travel=.705,guide=G('slit-cassette-guide',aFace,[0,0,.059]),
      carrier=G('slit-shutter-slide',guide),hand=G('slit-shutter-handle',carrier,[travel*.5,0,0]),
      black=mesh('slit-shutter-parked',carrier,filterGeo,shutterMaterial,[0,0,0]);
    for(const y of [-.705,.705]){
      // Both rails clamp the lands between the ends of the blade and the aperture, outside the clear hole.
      box('slit-cassette-crossrail',carrier,travel+.14,.026,.030,.007,matSteel,travel/2,y,.025);
      // Shallow folded shoes: a clear 0.041-deep rail channel between
      // the plate and the front brass lip; all four screws miss the light.
      const sign=Math.sign(y);
      for(const x of [-.046,.046]){
        box('slit-cassette-guide-standoff',guide,.072,.045,.062,.005,matSteel,x,y+sign*.045,.031);
        box('slit-cassette-guide-lip',guide,.072,.064,.016,.005,bronze,x,y+sign*.017,.051);
      }
    }
    box('slit-cassette-grip-neck',hand,.115,.186,.054,.012,matSteel,0,.807,.033);
    box('slit-cassette-amber-thumb',hand,.38,.170,.195,.047,sa,0,.976,.075);
    for(const x of [-.102,-.034,.034,.102])
      box('slit-cassette-thumb-rib',hand,.019,.011,.116,.004,bronze,x,1.062,.075);
    filterPane.removeFromParent();filter.removeFromParent();let shutterDown=false;

    const screenRearHeight=SCREEN_HEIGHT+.547,screenRearDepth=.377,screenRearX=.240;
    // The screen stand seats against the underside of the backing, not through
    // the rear cover or its vents. Retain a small overlap at the actual joint.
    const screenSeatY=HEIGHT-screenRearHeight*.5+.015;
    const cart=shoe('slit-screen-carriage',rig,8,teal,screenSeatY-shoeSeatY,screenRearX);
    const carriageGrips=G('slit-receiver-bails',cart);
    // The teacher grasps the two returned ends above the actual slide, not
    // the fringe paper. Both bent steel bails seat on the metal shoe.
    const sleeveSection=[[.046,-.215],[.065,-.215],[.076,-.205],[.083,-.177],
      [.083,.177],[.076,.205],[.065,.215],[.046,.215],[.046,-.215]],
      cover=new T.LatheGeometry(sleeveSection.map(p=>new T.Vector2(...p)),32),
      seatSeal=new T.LatheGeometry([[.046,0],[.094,0],[.094,.020],[.088,.026],[.046,.026],[.046,0]]
        .map(p=>new T.Vector2(...p)),24);
    // Put the handholds beyond the hood in the direction of travel.
    // A pair tucked under the middle looks fine from the side but cannot
    // actually be seen or grabbed in the teacher's overhead view.
    for(const sign of [-1,1]){
      const at=(z,y,x)=>new T.Vector3(sign*x,y,z),p=new T.CurvePath();
      p.add(new T.LineCurve3(at(-.44,.388,.47),at(-.44,.455,.47)));
      p.add(new T.CubicBezierCurve3(at(-.44,.455,.47),at(-.44,.62,.47),at(-.44,.802,.87),at(-.32,.802,.87)));
      p.add(new T.LineCurve3(at(-.32,.802,.87),at(.32,.802,.87)));
      p.add(new T.CubicBezierCurve3(at(.32,.802,.87),at(.44,.802,.87),at(.44,.62,.47),at(.44,.455,.47)));
      p.add(new T.LineCurve3(at(.44,.455,.47),at(.44,.388,.47)));
      mesh('slit-carriage-bent-steel-bail',carriageGrips,new T.TubeGeometry(p,56,.048,12,false),matSteel);
      mesh('slit-carriage-rubber-grip',carriageGrips,cover,rubber,[sign*.87,.802,0]).rotation.x=Math.PI/2;
      for(const z of [-.44,.44])mesh('slit-carriage-foot-ferrule',carriageGrips,seatSeal,bronze,[sign*.47,.392,z]);
    }
    const screenPod=G('slit-screen-facing',cart,[0,HEIGHT,0]);screenPod.rotation.y=-Math.PI/2;
    const hood=G('slit-blackout-tube',screenPod);
    hood.userData.lightShield=true;
    const sw=SCREEN_WIDTH;
    box('slit-screen-rear-wall',hood,sw+.47,screenRearHeight,screenRearDepth,.208,pearl,0,0,-screenRearX);
    box('slit-screen-frame-housing',hood,sw+.42,SCREEN_HEIGHT+.50,.131,.138,dark,0,0,-.079);
    box('slit-screen-frame-inset',hood,sw+.20,SCREEN_HEIGHT+.20,.044,.082,felt,0,0,-.035);
    const topLip=box('slit-screen-lip-top',hood,sw+.45,.167,.493,.076,teal,0,1.128,.040),
      bottomLip=box('slit-screen-lip-bottom',hood,sw+.45,.167,.347,.076,teal,0,-1.126,.017);
    const lipFrontTop=.040+.493/2, lipFrontBottom=.017+.347/2;
    const sideEdges=[];
    for(const x of [-sw/2-.203,sw/2+.203]){
      sideEdges.push(box('slit-screen-edge-side',hood,.171,2.124,.309,.080,dark,x,0,-.042));
      for(const y of [-.75,.75]){
        const s=cyl('slit-screen-fitted-fastener',hood,.046,.026,matSteel,[x,y,.125],17);s.rotation.x=Math.PI/2;
      }
    }
    for(let i=0;i<9;i++)
      box('slit-screen-back-vent',hood,.206,.073,.034,.031,dark,-.865+i*.212,-.567,-.441);
    const glass=printed('slit-fringe-screen',screenPod,sw,SCREEN_HEIGHT,PROFILE_SIZE,130,[0,0,0]);
    if(glass.tex){
      glass.tex.offset.x=.5/PROFILE_SIZE;glass.tex.repeat.x=(PROFILE_SIZE-1)/PROFILE_SIZE;
      glass.tex.generateMipmaps=false;glass.tex.minFilter=glass.tex.magFilter=T.LinearFilter;
    }
    glass.node.userData.axis='world+z';
    glass.node.userData.mmPerWorldUnit=1/SCREEN_MM;
    glass.node.userData.profileWidth=PROFILE_SIZE;
    // Seat the ruler on the visible face of the lower light shield, rather
    // than behind the shield where its printed numbers cannot be seen.
    const spanTag=G('slit-screen-axis-edge',screenPod,[0,-1.098,lipFrontBottom+.006]);
    box('slit-screen-ruler-carrier',spanTag,sw+.025,.269,.047,.027,pearl,0,0,0);
    box('slit-screen-lower-tab-way',spanTag,sw+.36,.306,.046,.031,dark,0,-.239,-.004);
    const axis=printed('slit-screen-millimeter-scale',spanTag,sw,.258,860,64,[0,0,.025]);
    if(axis.ctx){
      const c=axis.ctx;c.fillStyle='#eaf1da';c.fillRect(0,0,860,64);
      for(let mm=-15;mm<=15;mm++){
        const px=(mm+15)*859/30;c.fillStyle='#163c35';
        c.fillRect(px-1,1,2,mm%5===0?17:8);
        if(mm%5===0&&mm>-15&&mm<15)ink(c,String(mm).replace('-','−'),px,62,56,'#18362e',700,'center',73);
      }
      axis.tex.needsUpdate=true;
    }
    const lateral=G('slit-rail-move-pointer',cart,[0,.307,scaleInnerZ-.037]);
    box('slit-distance-index-arm',lateral,.249,.062,1.25,.035,teal,0,-.027,-.661);
    const pPointer=new T.Shape();pPointer.moveTo(-.156,-.045);pPointer.lineTo(.156,-.045);pPointer.lineTo(0,.119);pPointer.closePath();
    const pPointerMesh=mesh('slit-live-distance-index',lateral,new T.ExtrudeGeometry(pPointer,{depth:.014,bevelEnabled:false}),bronze,[0,0,0]);
    pPointerMesh.rotation.set(-Math.PI/2,0,Math.PI);
    // The upper, ribbed stock may be held; the lower sight band and the
    // bent ruler shoe remain an unobstructed reading/rotation surface.
    const gripLow=.055,gripHigh=.827,clearGrips=[];
    let clearBlade;
    function cursor(side,col,top){
      const g=G('slit-cursor-'+side,screenPod,[0,0,.058]);g.userData.marker=side;
      const char=side.toUpperCase(),s=top?1:-1;
      if(top){
        // Leave a real sight line across both endpoints below this solid
        // index. A full-height blade can hide a whole 450 nm maximum.
        const needle=(name,w,head,tip,z,d,m)=>{
          const p=new T.Shape(),r=w/2;
          p.moveTo(-r,head);p.lineTo(r,head);p.lineTo(r,-.12);
          p.lineTo(0,tip);p.lineTo(-r,-.12);p.closePath();
          mesh(name,g,new T.ExtrudeGeometry(p,{depth:d,bevelEnabled:false}),m,[0,0,z]);
        };
        // The two slides pass on separate planes even when nearly coincident.
        needle('slit-cursor-hairline-bed',.062,.929,-.235,.021,.018,dark);
        needle('slit-cursor-solid-line',.035,.924,-.202,.037,.016,col);
        box('slit-cursor-neck-a',g,.076,.045,.196,.016,dark,0,.997,.146);
      }else{
        // One clear bent reading strip carries the seven enamel marks. Its
        // face touches their existing backs, and its toe wraps the rim to
        // land on the B slider. The scale and paper remain behind the strip.
        const h=.004,face=.008-.017/2,z0=face-h,z1=.2295-g.position.z,
          shoulderY=-.929,r1=.016,r2=.012,shelfY=shoulderY-r1,
          topOfTab=-1.405+.281/2,positions=[],indices=[];
        function ring(y,z,ny,nz,w){
          // Small real edge chamfers catch light in side view without
          // drawing an opaque full-height bar across the narrow fringes.
          const e=.002;
          for(const [x,n] of [[-w+e,-h],[-w,-h+e],[-w,h-e],[-w+e,h],
              [w-e,h],[w,h-e],[w,-h+e],[w-e,-h]]){
            positions.push(x,y+ny*n,z+nz*n);
          }
        }
        ring(.941,z0,0,1,.031);ring(.933,z0,0,1,.039);
        ring(-.785,z0,0,1,.039);ring(-.871,z0,0,1,.112);ring(shoulderY,z0,0,1,.112);
        for(let i=1;i<=5;i++){
          const a=Math.PI*i/10;
          ring(shoulderY-r1*Math.sin(a),z0+r1*(1-Math.cos(a)),Math.sin(a),Math.cos(a),.112);
        }
        ring(shelfY,z0+r1+.035,1,0,.031);ring(shelfY,z1-r2,1,0,.031);
        for(let i=1;i<=5;i++){
          const a=Math.PI*i/10;
          ring(shelfY-r2*(1-Math.cos(a)),z1-r2+r2*Math.sin(a),Math.cos(a),Math.sin(a),.031);
        }
        ring(topOfTab,z1,0,1,.031);
        const rows=positions.length/24;
        for(let k=0;k<rows-1;k++)for(let i=0;i<8;i++){
          const a=k*8+i,b=k*8+(i+1)%8;
          indices.push(a,a+8,b,b,a+8,b+8);
        }
        for(let i=1;i<7;i++)indices.push(0,i,i+1,(rows-1)*8,(rows-1)*8+i+1,(rows-1)*8+i);
        const sheet=new T.BufferGeometry();
        sheet.setAttribute('position',new T.Float32BufferAttribute(positions,3));sheet.setIndex(indices);sheet.computeVertexNormals();
        const clear=M(0xb6d9d6,{transparent:true,opacity:.12,roughness:.24,metalness:.01,depthWrite:false});
        clearBlade=mesh('slit-cursor-b-clear-blade',g,sheet,clear,[0,0,0]);
        // Two shallow moulded edges mark the grip. They touch the clear face
        // beside (not on top of) the raised enamel. Even with A and B almost
        // coincident they stay behind the genuine A blade.
        const frost=M(0xa3c7c2,{transparent:true,opacity:.33,roughness:.70,metalness:.02,depthWrite:false});
        for(const sign of [-1,1])clearGrips.push(box('slit-cursor-b-finger-rib',g,.006,gripHigh-gripLow,.004,.0015,frost,
          sign*.033,(gripHigh+gripLow)/2,.0015));
        for(let i=0;i<7;i++) box('slit-cursor-dash',g,.046,.134,.017,.008,col,0,-.870+i*.290,.008);
      }
      // The engraved carriers ride the front lip without blocking the scale
      // at a shared x position. Their fine lines stay at the receiving face,
      // registered to the same screen coordinate as before.
      const lipFace=top?lipFrontTop:lipFrontBottom;
      const tab=G('slit-cursor-tag-'+side,g,[0,top?1.112:-1.405,lipFace+.027-g.position.z]);
      box('slit-cursor-tab-enamel',tab,.342,.281,.059,.078,col,0,0,0);
      namePlate('slit-cursor-letter-'+side,tab,.263,.241,[0,0,.035],char,top?'#755727':'#2d585e',.94);
      const gPath=new T.Shape();
      if(top){
        gPath.moveTo(-.124,.051);gPath.lineTo(.124,.051);gPath.lineTo(0,-.096);
      }else{
        // Short V engraved on the widened strip above the bend. Its apex
        // keeps the old reading coordinate; no stock disappears in the lip.
        gPath.moveTo(-.109,.009);gPath.lineTo(-.095,0);gPath.lineTo(0,.036);
        gPath.lineTo(.095,0);gPath.lineTo(.109,.009);gPath.lineTo(0,.054);
      }
      gPath.closePath();
      const tip=top?new T.ExtrudeGeometry(gPath,{depth:.016,bevelEnabled:false}):new T.ShapeGeometry(gPath);
      // The B chevron is ink on the sheet, beneath the raised enamel
      // marks, not a second solid occupying the same volume as a dash.
      const finish=top?col:col.clone();
      if(!top){finish.polygonOffset=true;finish.polygonOffsetFactor=-1;finish.polygonOffsetUnits=-1;resources.add(finish);}
      mesh('slit-cursor-tip-'+side,g,tip,finish,[0,top ? .972 : -.925,top ? .045 : .008-.017/2]);
      return g;
    }
    const A=cursor('a',sa,true),B=cursor('b',sb,false);
    // Read the actual front ink at the centre of each physical cursor,
    // not the coordinate of its attachment or a parallel HUD marker.
    const indexMarks=[A.getObjectByName('slit-cursor-solid-line'),
      B.children.find(o=>o.name==='slit-cursor-dash'&&Math.abs(o.position.y)<1e-8)].map(node=>{
        node.geometry.computeBoundingBox();
        const b=node.geometry.boundingBox;
        return {node,tip:new T.Vector3(0,0,b.max.z)};
      });
    let shadow;
    const paper=shared?null:doc?.createElement?.('canvas');
    if(paper){
      paper.width=paper.height=128;const c=paper.getContext('2d');
      if(c?.createRadialGradient){
        const g=c.createRadialGradient(64,64,5,64,64,63);
        g.addColorStop(0,'rgba(38,65,49,.19)');g.addColorStop(.70,'rgba(49,69,51,.09)');g.addColorStop(1,'rgba(49,69,51,0)');
        c.fillStyle=g;c.fillRect(0,0,128,128);
        const t=new T.CanvasTexture(paper);t.colorSpace=T.SRGBColorSpace;resources.add(t);
        const m=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false});resources.add(m);
        shadow=mesh('slit-gentle-shadow',scene,new T.PlaneGeometry(18.92,5.68),m,[mid,-.424,0]);
        shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-10;
      }
    }
    // A low orthographic reading shot can start inside a long rail member.
    // In that case its exit face must still occlude paper and cursor picking.
    const closedRail=[],insideMaterials=new Map();
    rail.traverse(o=>{
      const normal=o.material;
      if(!o.isMesh||o.geometry.type==='PlaneGeometry'||normal.transparent)return;
      let inside=insideMaterials.get(normal);
      if(!inside){inside=normal.clone();inside.side=T.DoubleSide;insideMaterials.set(normal,inside);resources.add(inside);}
      closedRail.push({o,normal,inside});
    });
    let lowReading=false;
    rig.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(rig),screenExtent=new T.Box3().setFromObject(cart);
    bounds.union(screenExtent.clone().translate(new T.Vector3(4,0,0)));
    const pivot=bounds.getCenter(new T.Vector3()),corners=[];
    for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
      corners.push(new T.Vector3(x,y,z));
    }
    if(shared){shared.mount.add(rig);rig.updateWorldMatrix(true,true);}
    let alive=true,lost=false,ready=false,oldSize,lastKey=null,activeView=null,submittedSolution=null,wholeFacing=null,profileFrame=null,measurementFrame=null;
    let pixels=null,meanProfile=null,meanLevel=.5,rowReady=false,rowHasContrast=false,rowLumaRange=0,receiverReadability=null,measurementReadability=null,readingMemo=null,readingHeader=null,freezeChecked=null,immutableReading=false,proofHeavy=false;
    const receiverNormal=new T.Vector3(),receiverForward=new T.Vector3(),
      paperSight=new T.Raycaster(),paperPoint=new T.Vector3(),paperNdc=new T.Vector3(),paperHits=[],
      paperCorners=[-SCREEN_WIDTH/2,SCREEN_WIDTH/2].flatMap(x=>[-SCREEN_HEIGHT/2,SCREEN_HEIGHT/2].map(y=>[x,y]));
    const indexWorld=new T.Vector3(),indexLocal=new T.Vector3(),indexDir=new T.Vector3(),
      indexNdc=new T.Vector3(),indexPixel=new T.Vector2(),indexHit=new T.Vector3(),inversePaper=new T.Matrix4(),indexSight=new T.Raycaster();
    function indexParallax(q,r){
      if(!q.measurement?.reliable)return false;
      inversePaper.copy(glass.node.matrixWorld).invert();
      indexDir.copy(receiverForward).transformDirection(inversePaper);
      if(indexDir.z>=-1e-6)return false;
      const lines=[q.measurement.left,q.measurement.right];
      for(let i=0;i<indexMarks.length;i++){
        const {node,tip}=indexMarks[i],line=lines[i];
        indexWorld.copy(tip).applyMatrix4(node.matrixWorld);
        indexLocal.copy(indexWorld).applyMatrix4(inversePaper);
        const t=-indexLocal.z/indexDir.z,x=indexLocal.x+t*indexDir.x,y=indexLocal.y+t*indexDir.y;
        if(t<=0||Math.abs(x)>SCREEN_WIDTH*.5||Math.abs(y)>SCREEN_HEIGHT*.5)continue;
        const otherPeak=xMm=>q.peaks.some(p=>p.order!==line.nearestOrder&&
          Math.abs(xMm-p.xMm)<Math.abs(xMm-line.peakMm)-1e-8);
        // Only a different, real peak that is strictly nearer qualifies;
        // a theoretical peak outside the receiving face does not.
        if(!otherPeak(x/SCREEN_MM))continue;
        indexNdc.copy(indexWorld).project(camera);
        if(Math.max(Math.abs(indexNdc.x),Math.abs(indexNdc.y),Math.abs(indexNdc.z))>1)continue;
        const own=i===0?A:B,solid=opaque.concat(extraReadingSolids,extraSolidList());
        // Prove actual visible ink at an actual device-pixel centre near the
        // projected index. A narrow line can still cross many real pixels;
        // rejecting its geometric width alone would miss edge-on readings.
        const dpi=shared?oldSize[2]:clamp(finite(root.devicePixelRatio,1),1,1.75),
          w=Math.max(1,Math.floor(r.width*dpi)),h=Math.max(1,Math.floor(r.height*dpi)),
          px=Math.floor((indexNdc.x+1)*w*.5),py=Math.floor((1-indexNdc.y)*h*.5);
        indexSight.near=camera.near;indexSight.far=camera.far;
        for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
          if(px+dx<0||px+dx>=w||py+dy<0||py+dy>=h)continue;
          indexPixel.set(2*(px+dx+.5)/w-1,1-2*(py+dy+.5)/h);
          indexSight.setFromCamera(indexPixel,camera);
          // Cheap exact hit on the actual small mark before the full scene.
          if(!indexSight.intersectObject(node,false).length)continue;
          const paperHit=indexSight.intersectObject(glass.node,false)[0];
          if(!paperHit||!otherPeak(indexHit.copy(paperHit.point).applyMatrix4(inversePaper).x/SCREEN_MM))continue;
          proofHeavy=true;
          const hits=indexSight.intersectObjects(solid,false).filter(hit=>{
            if(shared&&externalHit(hit))return true;
            if(hit.object.material.transparent)return false;
            for(let o=hit.object;o;o=o.parent){if(!o.visible)return false;if(o===rig)return true;}
            return false;
          });
          if(hits[0]?.object!==node)continue;
          // Skip only the same caliper backing behind its own ink; an
          // intervening hood or the other caliper must not count as paper.
          const behind=hits.find(hit=>{
            for(let o=hit.object;o;o=o.parent)if(o===own)return false;
            return true;
          });
          if(behind?.object===glass.node)return true;
        }
      }
      return false;
    }
    function hoodMasksPaper(){
      // The paper's local x is world +z. A solid side wall can hide the
      // whole receiving face while its texture still resolves fringes.
      const forward=shared?receiverForward.clone().transformDirection(rig.matrixWorld.clone().invert()):receiverForward;
      const blocker=Math.abs(forward.y)>=.98?(forward.y>0?bottomLip:topLip):
        Math.abs(forward.z)>=.98?sideEdges[forward.z>0?0:1]:null;
      if(!blocker)return false;
      // Prove one convex piece shadows the entire orthographic paper.
      // Partial views and ambiguous cover by multiple parts are unchanged.
      paperSight.near=camera.near;
      for(const [x,y] of paperCorners){
        paperPoint.set(x,y,0).applyMatrix4(glass.node.matrixWorld);
        paperNdc.copy(paperPoint).project(camera);
        paperSight.setFromCamera(paperNdc,camera);
        paperSight.far=paperPoint.sub(paperSight.ray.origin).dot(paperSight.ray.direction)-1e-5*(shared?sharedScale:1);
        paperHits.length=0;
        if(!paperSight.intersectObject(blocker,false,paperHits).length)return false;
      }
      return true;
    }
    // A paper texture resolving at the current angle is not, by itself, a
    // readable receiver. In the existing orthographic view prove an open
    // band across two neighbouring physical peaks (or a patch of the one
    // remaining beam). Occluders are the actual submitted front/back faces.
    const readBands=[0,-.225,.225,-.435,.435,-.635,.635,-.805,.805].map(y=>[y-.052,y+.052]);
    const paperInverse=new T.Matrix4(),surfaceTransform=new T.Matrix4(),eyeTransform=new T.Matrix4(),
      fromEye=new T.Vector3(),extraReadingSolids=[];
    filter.traverse(o=>{if(o.isMesh)extraReadingSolids.push(o);});
    function clipObservation(poly,dim,bound,sign){
      const out=[];
      for(let i=0;i<poly.length;i++){
        const a=poly[i],b=poly[(i+1)%poly.length],u=sign*(a[dim]-bound),v=sign*(b[dim]-bound);
        if(u>=0)out.push(a);
        if((u>=0)!==(v>=0)){
          const mix=u/(u-v);
          out.push(a.map((x,j)=>x+(b[j]-x)*mix));
        }
      }
      return out;
    }
    function horizontalSpan(poly,y0,y1){
      let lo=Infinity,hi=-Infinity;
      for(let i=0;i<poly.length;i++){
        const a=poly[i],b=poly[(i+1)%poly.length],y=a[1],v=b[1];
        if(y>=y0&&y<=y1){lo=Math.min(lo,a[0]);hi=Math.max(hi,a[0]);}
        if(y===v)continue;
        if((y<y0&&v>y0)||(v<y0&&y>y0)){
          const x=a[0]+(b[0]-a[0])*(y0-y)/(v-y);lo=Math.min(lo,x);hi=Math.max(hi,x);
        }
        if((y<y1&&v>y1)||(v<y1&&y>y1)){
          const x=a[0]+(b[0]-a[0])*(y1-y)/(v-y);lo=Math.min(lo,x);hi=Math.max(hi,x);
        }
      }
      return [lo,hi];
    }
    const readingDot=(t,k,x,y,z)=>t[k]*x+t[k+1]*y+t[k+2]*z+t[k+3];
    function readingBlockers(){
      const left=-SCREEN_WIDTH*.5,right=-left,near=camera.near-1e-7,dot=readingDot;
      paperInverse.copy(glass.node.matrixWorld).invert();
      fromEye.copy(receiverForward).transformDirection(paperInverse);
      // Project the real world faces on the paper along parallel viewing
      // lines; keep paper-normal and eye depth to clip each actual face.
      const su=fromEye.x/fromEye.z,sv=fromEye.y/fromEye.z;
      const candidates=[];
      for(const mesh of [...opaque,...extraReadingSolids]){
        if(mesh===glass.node||mesh.material.transparent||mesh.material.visible===false||mesh.material.opacity<=0)continue;
        let owner=mesh;
        while(owner?.visible&&owner!==rig)owner=owner.parent;
        if(owner!==rig)continue;
        const g=mesh.geometry;
        if(!g.boundingBox)g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        const m=surfaceTransform.multiplyMatrices(paperInverse,mesh.matrixWorld).elements,
          x=(min.x+max.x)*.5,y=(min.y+max.y)*.5,z=(min.z+max.z)*.5,
          dx=max.x-x,dy=max.y-y,dz=max.z-z;
        const centerZ=m[2]*x+m[6]*y+m[10]*z+m[14],
          extentZ=Math.abs(m[2])*dx+Math.abs(m[6])*dy+Math.abs(m[10])*dz;
        if(centerZ+extentZ<=1e-7)continue;
        const e=eyeTransform.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld).elements,
          depth=-(e[2]*x+e[6]*y+e[10]*z+e[14])+Math.abs(e[2])*dx+Math.abs(e[6])*dy+Math.abs(e[10])*dz;
        if(depth<near)continue;
        const t=[m[0]-su*m[2],m[4]-su*m[6],m[8]-su*m[10],m[12]-su*m[14],
          m[1]-sv*m[2],m[5]-sv*m[6],m[9]-sv*m[10],m[13]-sv*m[14],
          m[2],m[6],m[10],m[14],-e[2],-e[6],-e[10],-e[14]];
        // Exact support values of the affine projected bounding box.
        const du=Math.abs(t[0])*dx+Math.abs(t[1])*dy+Math.abs(t[2])*dz,
          dv=Math.abs(t[4])*dx+Math.abs(t[5])*dy+Math.abs(t[6])*dz,
          centerU=dot(t,0,x,y,z),centerV=dot(t,4,x,y,z),u=centerU-du,U=centerU+du,v=centerV-dv,V=centerV+dv;
        if(u>right||U<left)continue;
        const bands=[];
        for(let i=0;i<readBands.length;i++)if(v<=readBands[i][1]&&V>=readBands[i][0]){
          bands.push(i);
        }
        if(bands.length)candidates.push({mesh,g,t,bands,u,U,v,V,breadth:(Math.min(right,U)-Math.max(left,u))*bands.length});
      }
      if(shared){
        // Same affine paper projection and actual triangle visitor; external
        // visible scene meshes are additional blockers, not replacement
        // proxies. Instanced meshes retain each real instance transform.
        // Unknown deformation is fail-closed rather than a false reading.
        for(const mesh of externalMeshes){
          if(!worldShown(mesh)||!mesh.geometry?.attributes?.position)continue;
          const g=mesh.geometry;if(!g.boundingBox)g.computeBoundingBox();
          if(!g.boundingBox||g.boundingBox.isEmpty())continue;
          const maps=[mesh.matrixWorld];
          if(mesh.isInstancedMesh){maps.length=0;for(let i=0;i<mesh.count;i++){
            const local=new T.Matrix4();mesh.getMatrixAt(i,local);maps.push(new T.Matrix4().multiplyMatrices(mesh.matrixWorld,local));
          }}
          const {min,max}=g.boundingBox,x=(min.x+max.x)*.5,y=(min.y+max.y)*.5,z=(min.z+max.z)*.5,dx=max.x-x,dy=max.y-y,dz=max.z-z;
          for(const matrix of maps){
            const m=surfaceTransform.multiplyMatrices(paperInverse,matrix).elements,
              centerZ=m[2]*x+m[6]*y+m[10]*z+m[14],extentZ=Math.abs(m[2])*dx+Math.abs(m[6])*dy+Math.abs(m[10])*dz;
            if(centerZ+extentZ<=1e-7)continue;
            const e=eyeTransform.multiplyMatrices(camera.matrixWorldInverse,matrix).elements,
              depth=-(e[2]*x+e[6]*y+e[10]*z+e[14])+Math.abs(e[2])*dx+Math.abs(e[6])*dy+Math.abs(e[10])*dz;
            if(depth<near)continue;
            const t=[m[0]-su*m[2],m[4]-su*m[6],m[8]-su*m[10],m[12]-su*m[14],
              m[1]-sv*m[2],m[5]-sv*m[6],m[9]-sv*m[10],m[13]-sv*m[14],
              m[2],m[6],m[10],m[14],-e[2],-e[6],-e[10],-e[14]],
              du=Math.abs(t[0])*dx+Math.abs(t[1])*dy+Math.abs(t[2])*dz,dv=Math.abs(t[4])*dx+Math.abs(t[5])*dy+Math.abs(t[6])*dz,
              cu=dot(t,0,x,y,z),cv=dot(t,4,x,y,z),u=cu-du,U=cu+du,v=cv-dv,V=cv+dv;
            if(u>right||U<left)continue;
            const bands=[];for(let i=0;i<readBands.length;i++)if(v<=readBands[i][1]&&V>=readBands[i][0])bands.push(i);
            if(bands.length)candidates.push({mesh,g,t,matrix,external:true,unsupported:mesh.isSkinnedMesh||mesh.morphTargetInfluences?.some(Boolean),bands,u,U,v,V,breadth:(Math.min(right,U)-Math.max(left,u))*bands.length});
          }
        }
      }
      return {candidates,normalDepth:fromEye.z};
    }
    function clearReadingBand(q,blocked,gate=null,selected=false,frameBlockers=null){
      const left=-SCREEN_WIDTH*.5,right=-left,near=camera.near-1e-7;
      let ranges;
      if(!blocked){
        const p=q.peaks??[],margin=Math.min(.013,SCREEN_MM*q.spacingMm*.09);
        if(selected){
          // Reuse the previously sealed selected-interval policy on the
          // current receiver and its newer genuine pixel/occlusion gate.
          const m=q.measurement;if(!m?.reliable)return false;
          const first=SCREEN_MM*m.left.peakMm,last=SCREEN_MM*m.right.peakMm;
          ranges=[[Math.max(left,first-margin),Math.min(right,last+margin)]];
          if(gate){
            // The ordinary gate certifies an adjacent peak pair. A selected
            // interval may contain many: certify each pair on this SAME
            // band, with the actual first peak when a margin meets an edge.
            const peaks=p.filter(v=>v.order>=m.left.nearestOrder&&v.order<=m.right.nearestOrder);
            if(peaks.length!==m.actualIntervals+1)return false;
            const oldGate=gate,pairs=peaks.slice(1).map((v,i)=>[SCREEN_MM*peaks[i].xMm,SCREEN_MM*v.xMm]);
            gate=(_u,_U,v,V)=>pairs.every(([a,b])=>oldGate(Math.max(left,a-margin),Math.min(right,b+margin),v,V,a));
          }
        }else ranges=p.slice(1).map((v,i)=>[SCREEN_MM*p[i].xMm-margin,SCREEN_MM*v.xMm+margin]);
      }else if(q.diffraction){
        const x=q.diffraction.centerMm*SCREEN_MM;ranges=[[x-.11,x+.11]];
      }else ranges=Array.from({length:37},(_,i)=>[left+i*.10,left+i*.10+.24]);
      ranges=ranges.filter(([u,v])=>selected?left-1e-8<=u&&v<=right+1e-8&&v-u>1e-6:left+1e-6<=u&&v<=right-1e-6);
      if(!ranges.length)return false;
      // Mask just the predefined useful rectangles. The first one without
      // any genuine opaque triangle in its projected footprint certifies a
      // full stripe, never an accidental sliver, without sorting all faces.
      const columns=ranges.length,admitted=new Uint8Array(columns*readBands.length),
        allowedRows=new Uint16Array(readBands.length);
      let allowed=0;
      if(!gate){
        admitted.fill(1);allowedRows.fill(columns);allowed=admitted.length;
      }else for(const [j,[v,V]] of readBands.entries())for(const [i,[u,U]] of ranges.entries()){
        if(!gate(u,U,v,V))continue;
        admitted[j*columns+i]=1;allowedRows[j]++;allowed++;
      }
      if(!allowed)return false;
      if(gate&&columns>=32)proofHeavy=true;
      function visibility(){
        return {live:admitted.slice(),row:allowedRows.slice(),total:allowed};
      }
      function hide(mask,j,lo,hi){
        if(!mask.row[j]||lo>hi)return;
        let a=0,b=columns;
        while(a<b){const m=(a+b)>>1;if(ranges[m][1]<lo-1e-6)a=m+1;else b=m;}
        for(let i=a;i<columns&&ranges[i][0]<=hi+1e-6;i++){
          const k=j*columns+i;
          if(mask.live[k]){mask.live[k]=0;mask.row[j]--;mask.total--;}
        }
      }
      const {candidates,normalDepth}=frameBlockers??readingBlockers(),coarse=visibility(),dot=readingDot;
      for(const b of candidates)for(const j of b.bands)hide(coarse,j,b.u,b.U);
      // The default reading angle usually proves a free patch from the
      // conservative convex boxes alone. Use their real triangles only
      // for ambiguous angles, trying the larger blockers first.
      if(coarse.total)return true;
      proofHeavy=true;
      function visitFaces(blocker,u,U,v,V,overlaps,inspect){
        const {mesh,g,t}=blocker,pos=g.attributes.position,index=g.index,
          projected=blocker.projected??(blocker.projected=[]);
        const start=g.drawRange.start,end=Math.min(index?.count??pos.count,start+g.drawRange.count),
          side=(Array.isArray(mesh.material)?mesh.material[0]:mesh.material).side,sign=(blocker.matrix??mesh.matrixWorld).determinant()<0?-1:1;
        if(blocker.unsupported){
          const lo=blocker.u,hi=blocker.U,low=blocker.v,high=blocker.V;
          return lo<=U&&hi>=u&&low<=V&&high>=v&&(!overlaps||overlaps(low,high))&&inspect([[lo,low,1,1],[hi,low,1,1],[hi,high,1,1],[lo,high,1,1]],low,high);
        }
        const vertex=i=>{
          const j=index?index.getX(i):i;
          if(projected[j])return projected[j];
          const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
          return projected[j]=[dot(t,0,x,y,z),dot(t,4,x,y,z),dot(t,8,x,y,z),dot(t,12,x,y,z)];
        };
        for(let i=start;i+2<end;i+=3){
          const a=vertex(i),b=vertex(i+1),c=vertex(i+2),
            cross=((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))*sign;
          let faceSide=side;
          if(blocker.external){
            const group=Array.isArray(mesh.material)?g.groups.find(a=>i>=a.start&&i<a.start+a.count):null;
            const m=matAt(mesh,group?.materialIndex??0);
            if(!materialSolid(m))continue;faceSide=m.side;
          }
          if(Math.abs(cross)<1e-12||(faceSide===T.FrontSide&&cross<0)||(faceSide===T.BackSide&&cross>0))continue;
          if(Math.max(a[2],b[2],c[2])<=1e-7||Math.max(a[3],b[3],c[3])<near||
             Math.max(a[0],b[0],c[0])<u||Math.min(a[0],b[0],c[0])>U)continue;
          const low=Math.min(a[1],b[1],c[1]),high=Math.max(a[1],b[1],c[1]);
          if(v>high||low>V||(overlaps&&!overlaps(low,high)))continue;
          let face=[a,b,c];
          if(Math.min(a[2],b[2],c[2])<1e-7)face=clipObservation(face,2,1e-7,1);
          if(Math.min(a[3],b[3],c[3])<near)face=clipObservation(face,3,near,1);
          if(face.length>=3&&inspect(face,low,high))return true;
        }
        return false;
      }
      // At a usable oblique angle a few candidates are often covered only
      // by rounded-box bounds. Certify the least crowded bands against the
      // actual triangles first. No result depends on this ordering.
      if(Math.abs(normalDepth)>.28){
        const trials=[];
        for(const [j,[v,V]] of readBands.entries())for(const [column,[u,U]] of ranges.entries()){
          if(!admitted[j*columns+column])continue;
          const by=candidates.filter(b=>b.U>=u-1e-6&&b.u<=U+1e-6&&b.V>=v&&b.v<=V);
          const trial={u,U,v,V,by};
          const i=trials.findIndex(k=>k.by.length>by.length);
          if(i>=0)trials.splice(i,0,trial);else if(trials.length<3)trials.push(trial);
          if(trials.length>3)trials.pop();
        }
        for(const {u,U,v,V,by} of trials){
          if(!by.some(blocker=>visitFaces(blocker,u-1e-6,U+1e-6,v,V,null,face=>{
            const [lo,hi]=horizontalSpan(face,v,V);
            return lo<=U+1e-6&&hi>=u-1e-6;
          })))return true;
        }
      }
      const exact=visibility();
      for(const blocker of candidates.slice().sort((a,b)=>b.breadth-a.breadth)){
        const {bands}=blocker;
        if(!bands.some(j=>exact.row[j]))continue;
        if(visitFaces(blocker,left,right,-SCREEN_HEIGHT*.5,SCREEN_HEIGHT*.5,
          (low,high)=>bands.some(j=>exact.row[j]&&readBands[j][0]<=high&&low<=readBands[j][1]),
          (face,low,high)=>{
            for(const j of bands)if(exact.row[j]){
              const [y0,y1]=readBands[j];
              if(y0>high||low>y1)continue;
              const [lo,hi]=horizontalSpan(face,y0,y1);
              hide(exact,j,lo,hi);
              if(!exact.total)return true;
            }
            return false;
          }))return false;
      }
      return exact.total>0;
    }
    const row=new Uint8ClampedArray(PROFILE_SIZE*4);
    // A readout must not call a one-code change a countable bright/dark
    // pattern. This is a conservative display-readability floor, not a
    // claim about an optical detector or human contrast sensitivity.
    const READ_CODES=8,srgbLinear=Float64Array.from({length:256},(_,i)=>{
      const t=i/255;return t<=.04045?t/12.92:((t+.055)/1.055)**2.4;
    });
    const rowLuma=(r,g,b)=>.2126*r+.7152*g+.0722*b;
    function sampledLuma(x){
      const j=clamp((x/SCREEN_WIDTH+.5)*(PROFILE_SIZE-1),0,PROFILE_SIZE-1),
        lo=Math.floor(j),hi=Math.min(PROFILE_SIZE-1,lo+1),f=j-lo;
      // The receiver texture has linear filtering, no mipmap, and SRGB
      // storage. Sample its actual already painted texels in linear light.
      const value=k=>lineByte(srgbLinear[row[lo*4+k]]*(1-f)+srgbLinear[row[hi*4+k]]*f);
      return rowLuma(value(0),value(1),value(2));
    }
    function projectedReadGate(q,r,period){
      // Broad, genuinely separated fringes use the original geometry test.
      // Near a two-pixel period, solve the actual orthographic pixel lattice
      // on this same receiver before admitting a physically clear band.
      if(period>=3)return null;
      const w=Math.floor(r.width*oldSize[2]),h=Math.floor(r.height*oldSize[2]),
        m=glass.node.matrixWorld,p=(x,y)=>{
          const a=new T.Vector3(x,y,0).applyMatrix4(m).project(camera);
          return [(a.x+1)*w*.5,(1-a.y)*h*.5];
        },o=p(0,0),a=p(1,0),b=p(0,1),
        ux=a[0]-o[0],uy=a[1]-o[1],vx=b[0]-o[0],vy=b[1]-o[1],det=ux*vy-uy*vx,
        spacing=SCREEN_MM*q.spacingMm,margin=Math.min(.013,spacing*.09);
      if(Math.abs(det)<1e-9)return ()=>false;
      const point=(x,y)=>[o[0]+x*ux+y*vx,o[1]+x*uy+y*vy];
      function pixelGate(u,U,v,V,firstPeak=u+margin){
        const corners=[point(u,v),point(u,V),point(U,v),point(U,V)],
          left=Math.max(0,Math.ceil(Math.min(...corners.map(x=>x[0]))-.5)),right=Math.min(w-1,Math.floor(Math.max(...corners.map(x=>x[0]))-.5)),
          top=Math.max(0,Math.ceil(Math.min(...corners.map(x=>x[1]))-.5)),bottom=Math.min(h-1,Math.floor(Math.max(...corners.map(x=>x[1]))-.5)),
          first=firstPeak;
        let leftBright=-Infinity,rightBright=-Infinity,dark=Infinity;
        for(let py=top;py<=bottom;py++)for(let px=left;px<=right;px++){
          const x=px+.5-o[0],y=py+.5-o[1],s=(x*vy-y*vx)/det,t=(ux*y-uy*x)/det;
          if(s<u-1e-9||s>U+1e-9||t<v-1e-9||t>V+1e-9)continue;
          const phase=(s-first)/spacing,codes=sampledLuma(s);
          if(Math.abs(phase)<=.25)leftBright=Math.max(leftBright,codes);
          else if(Math.abs(phase-1)<=.25)rightBright=Math.max(rightBright,codes);
          else if(Math.abs(phase-.5)<=.25)dark=Math.min(dark,codes);
          if(Math.min(leftBright,rightBright)-dark>=READ_CODES)return true;
        }
        return false;
      }

      // Many general adjacent peak pairs and the selected pair(s) represent
      // identical physical pixel rectangles in this same submission. Reuse
      // only exact numeric arguments; edge clamping or a rounding-bit
      // difference in the first physical peak deliberately gets a new scan.
      const selected=new Map(),measurement=q.measurement,allPeaks=q.peaks??[];
      if(measurement?.reliable){
        const lo=-SCREEN_WIDTH*.5,hi=-lo,peaks=allPeaks.filter(x=>x.order>=measurement.left.nearestOrder&&x.order<=measurement.right.nearestOrder);
        for(let i=1;i<peaks.length;i++){
          const first=SCREEN_MM*peaks[i-1].xMm,u=Math.max(lo,first-margin),U=Math.min(hi,SCREEN_MM*peaks[i].xMm+margin);
          selected.set(u,{U,first,rows:new Map()});
        }
      }
      return (u,U,v,V,firstPeak=u+margin)=>{
        const pair=selected.get(u);
        if(!pair||!Object.is(pair.U,U)||!Object.is(pair.first,firstPeak))return pixelGate(u,U,v,V,firstPeak);
        const old=pair.rows.get(v);
        if(old&&Object.is(old.V,V))return old.pass;
        const pass=pixelGate(u,U,v,V,firstPeak);pair.rows.set(v,{V,pass});return pass;
      };
    }
    const phaseCenter=new T.Vector3(),phaseTick=new T.Vector3(),stripeTop=new T.Vector3();
    function stripePitch(spacing,r){
      // In the orthographic image, resolution is measured *across* the
      // projected stripes, not along a possibly very oblique screen ruler.
      const m=glass.node.matrixWorld,
        o=phaseCenter.set(0,0,0).applyMatrix4(m).project(camera),
        u=phaseTick.set(SCREEN_MM,0,0).applyMatrix4(m).project(camera),
        v=stripeTop.set(0,1,0).applyMatrix4(m).project(camera),
        dpi=oldSize[2],w=Math.floor(r.width*dpi)/2,h=Math.floor(r.height*dpi)/2,
        ux=(u.x-o.x)*w,uy=(u.y-o.y)*h,vx=(v.x-o.x)*w,vy=(v.y-o.y)*h,
        along=Math.hypot(vx,vy);
      return along>1e-9?Math.abs(ux*vy-uy*vx)*spacing/along:0;
    }
    function fringeContrast(q,r){
      const period=stripePitch(q.spacingMm,r);
      // Below Nyquist a sharp sample invents wider stripes. Fade from the
      // mean without steps; slope is zero at both the flat and full endpoints.
      const fade=clamp((period-2)*2,0,1);
      return fade*fade*(3-2*fade);
    }
    // A sinc-squared profile has a broad central lobe as well as narrower
    // side lobes; flattening the whole pattern to its mean would erase the
    // central light patch when it is still visible. Integrate the existing
    // finite-paper profile over one projected pixel instead. Keep the exact
    // original native pixels where the lobe spacing is above three pixels.
    const profileIntegral=new Float64Array(PROFILE_SIZE);
    function integralAt(x,profile){
      const j=Math.min(PROFILE_SIZE-2,Math.floor(x)),t=x-j,a=profile[j].intensity,b=profile[j+1].intensity;
      return profileIntegral[j]+t*a+t*t*(b-a)*.5;
    }
    function singleSample(j,profile,half,weight){
      const raw=profile[j].intensity;
      if(!weight)return raw;
      const lo=Math.max(0,j-half),hi=Math.min(PROFILE_SIZE-1,j+half);
      const averaged=(integralAt(hi,profile)-integralAt(lo,profile))/(hi-lo);
      return clamp(raw+weight*(averaged-raw),0,1);
    }
    function paint(q,contrast,half=0,weight=0){
      const p=q.params, key=[p.wavelengthNm,p.screenDistanceM,p.slitGapMm,q.filter?.percent??100,q.diffraction?.widthMm??0,contrast,half,weight].join('|');
      if(lastKey===key)return;lastKey=key;
      const c=glass.ctx;if(!c)return;
      const rgb=wavelengths[p.wavelengthNm];
      if(!rgb)return;
      // Use the finite paper's mean power, not the infinite-cycle .5, so
      // minifying a truncated edge pattern doesn't change its overall light.
      if(meanProfile!==q.profile){
        meanProfile=q.profile;
        const end=PROFILE_SIZE-1;
        meanLevel=meanProfile.reduce((sum,p,j)=>sum+p.intensity*(j===0||j===end ? .5 : 1),0)/end;
        if(q.diffraction){
          profileIntegral[0]=0;
          for(let j=1;j<=end;j++)profileIntegral[j]=profileIntegral[j-1]+
            (meanProfile[j-1].intensity+meanProfile[j].intensity)*.5;
        }
      }
      const h=glass.tex.image.height,gain=[.006,.010,.011];
      let changed=!rowReady,varies=false,lo=Infinity,hi=-Infinity;
      for(let j=0;j<PROFILE_SIZE;j++){
        const raw=weight?singleSample(j,q.profile,half,weight):q.profile[j].intensity,
          level=contrast===1?raw:meanLevel+(raw-meanLevel)*contrast;
        for(let k=0;k<3;k++){
          const i=j*4+k,byte=lineByte(gain[k]+(rgb[k]-gain[k])*level);
          changed||=row[i]!==byte;row[i]=byte;
          varies||=j>0&&byte!==row[k];
        }
        row[j*4+3]=255;
        const luma=rowLuma(row[j*4],row[j*4+1],row[j*4+2]);lo=Math.min(lo,luma);hi=Math.max(hi,luma);
      }
      // A positive fade can still quantize to one color across the paper.
      rowHasContrast=varies;rowLumaRange=hi-lo;
      // Adjacent poses that map to identical bytes need no texture upload.
      if(!changed)return;
      rowReady=true;
      if(c.createImageData&&c.putImageData){
        pixels ||=c.createImageData(PROFILE_SIZE,h);
        for(let y=0;y<h;y++)pixels.data.set(row,y*row.length);
        c.putImageData(pixels,0,0);
      }else{
        for(let j=0;j<PROFILE_SIZE;j++){c.fillStyle='rgb('+row.slice(j*4,j*4+3).join(',')+')';c.fillRect(j,0,1,h);}
      }
      glass.tex.needsUpdate=true;
    }
    function fit(r,o){
      const reading=o.view==='screen',detail=o.view==='aperture',close=reading||detail,req=o.camera||(reading?READING:FRONT);
      const v=o.view==='front'?FRONT:o.view==='top'?{azimuth:FRONT.azimuth,elevation:90}:
        {azimuth:finite(req.azimuth,FRONT.azimuth),elevation:finite(req.elevation,FRONT.elevation)};
      // The carriage may just have moved. Read the new world transform even
      // on the first frame, rather than zooming to the previous screen spot.
      if(close)(detail?aFace:screenPod).updateWorldMatrix(true,true);
      const focus=close?new T.Box3().setFromObject(detail?aFace:screenPod):null,aim=focus?focus.getCenter(new T.Vector3()):pivot;
      // A reading shot is physically near the receiver, not a long-axis
      // crop through the slit plate. Normal yaw aligns the recessed screen
      // and raised scale in x; both still use their actual solid geometry.
      const p=orbit.pose(v,aim.toArray(),detail?1.92:reading?4.2:57);
      camera.position.set(...p.position);camera.up.set(...p.up);camera.lookAt(aim);camera.updateMatrixWorld(true);
      const needsClosedRail=reading&&p.position[1]<aim.y;
      if(needsClosedRail!==lowReading){
        lowReading=needsClosedRail;
        for(const entry of closedRail)entry.o.material=lowReading?entry.inside:entry.normal;
        camera.near=lowReading?0:.1;
      }
      if(shadow)shadow.visible=camera.position.y>pivot.y-.17;
      let x=0,y=0;
      const add=c=>{const k=c.clone().applyMatrix4(camera.matrixWorldInverse);x=Math.max(x,Math.abs(k.x));y=Math.max(y,Math.abs(k.y));};
      if(focus){
        for(const u of [focus.min.x,focus.max.x])for(const v of [focus.min.y,focus.max.y])for(const w of [focus.min.z,focus.max.z])add(new T.Vector3(u,v,w));
      }else for(const c of corners)add(c);
      const ast=r.width/r.height, zoom=clamp(finite(req.zoom,1),.71,req.allowCrop===true?2.55:1),
        sy=(close?Math.max((x+.16)/ast,y+.12)*1.012:Math.max((x+.38)/ast,y+.36)*1.025/zoom);
      camera.left=-sy*ast;camera.right=sy*ast;camera.top=sy;camera.bottom=-sy;camera.updateProjectionMatrix();
      const dpi=clamp(finite(root.devicePixelRatio,1),1,1.75);
      if(!oldSize||oldSize[0]!==r.width||oldSize[1]!==r.height||oldSize[2]!==dpi){
        renderer.setPixelRatio(dpi);renderer.setSize(r.width,r.height,false);oldSize=[r.width,r.height,dpi];
      }
    }
    function readingProofHeader(q,r){
      // Reuse only a *complete* proof for the same immutable actual solved
      // snapshot, same painted texel state, same camera/pixel basis, and same
      // submitted solid scene. No quantization, tolerance, or approximate
      // angle key: another actual view always receives a new proof.
      if(freezeChecked!==q){
        freezeChecked=q;const f=Object.isFrozen;
        immutableReading=f(q)&&f(q.params)&&f(q.measurement)&&f(q.measurement?.left)&&f(q.measurement?.right)&&
          Array.isArray(q.peaks)&&f(q.peaks)&&q.peaks.every(f)&&f(q.profile)&&q.profile.every(f)&&f(q.filter)&&f(q.diffraction);
      }
      if(!immutableReading)return null;
      return [q,r.width,r.height,oldSize[2],lastKey,rowHasContrast,rowLumaRange,sourceDown,lowReading,camera.near,camera.far,
        ...camera.matrixWorld.elements,...camera.projectionMatrix.elements,...glass.node.matrixWorld.elements];
    }
    function repeatedReadingKey(header){
      const k=header.slice();
      for(const mesh of [...opaque,...extraReadingSolids,...indexMarks.map(x=>x.node),glass.node,topLip,bottomLip,...sideEdges]){
        let owner=mesh;while(owner?.visible&&owner!==rig)owner=owner.parent;
        k.push(mesh,owner===rig);if(owner!==rig)continue;
        const g=mesh.geometry,a=g.attributes.position,i=g.index,m=mesh.material,mm=Array.isArray(m)?m:[m];
        k.push(g,a,a.version,i,i?.version,g.drawRange.start,g.drawRange.count,m,
          ...mesh.matrixWorld.elements);
        for(const x of mm)k.push(x,x.side,x.visible,x.transparent,x.opacity);
      }
      return k;
    }
    function sameReadingProof(a,b){
      return a&&b&&a.length===b.length&&a.every((x,i)=>Object.is(x,b[i]));
    }
    function sharedSurface(input,full=true){
      const d=input?.renderer,view=input?.camera,c=input?.canvas,r=c?.getBoundingClientRect?.(),gl=d?.getContext?.();
      if(!shared||!d||input.scene!==scene||!view?.isCamera||d.domElement!==c||!c||c.hidden||c.isConnected===false||!r||
        r.width<30||r.height<30||![r.left,r.top,r.width,r.height].every(Number.isFinite)||view.layers?.mask!==1||d.getRenderTarget?.()!=null||d.getScissorTest?.()===true||
        !gl||(gl.canvas&&gl.canvas!==c)||gl.isContextLost?.()!==false||!Number.isSafeInteger(d.info?.render?.frame)||!Number.isFinite(gl.drawingBufferWidth)||!Number.isFinite(gl.drawingBufferHeight)||gl.drawingBufferWidth<=0||gl.drawingBufferHeight<=0||
        rig.parent!==shared.mount||!worldShown(rig)||!under(rig,scene))return null;
      const dpi=Number(input.dpi);
      if(!(dpi>0&&Number.isFinite(dpi))||Math.abs(gl.drawingBufferWidth-r.width*dpi)>1.1||Math.abs(gl.drawingBufferHeight-r.height*dpi)>1.1)return null;
      const vp=typeof d.getViewport==='function'?d.getViewport(new T.Vector4()):null;
      if(vp&&(![vp.x,vp.y,vp.z,vp.w].every(Number.isFinite)||Math.abs(vp.x)>1e-8||Math.abs(vp.y)>1e-8||Math.abs(vp.z-r.width)>1.1||Math.abs(vp.w-r.height)>1.1))return null;
      view.updateMatrixWorld(true);if(full){
        scene.updateMatrixWorld(true);
        // Attached native parts are all intended to be shown. Optional
        // filters are physically detached by shapeModel, not hidden. A
        // hidden parent or omitted camera layer is not an observed screen.
        let complete=true;rig.traverse(o=>{if(!o.visible||o.isMesh&&!view.layers.test(o.layers))complete=false;});
        if(!complete)return null;
      }else rig.updateWorldMatrix(true,true);
      const size=rig.getWorldScale(new T.Vector3());
      if(!(size.x>0)||Math.abs(size.x-size.y)+Math.abs(size.x-size.z)>1e-8)return null;
      const k=[rig,c,d,gl,view,view.layers.mask,vp?.x,vp?.y,vp?.z,vp?.w,r.left,r.top,r.width,r.height,dpi,gl.drawingBufferWidth,gl.drawingBufferHeight,
        ...view.matrixWorld.elements,...view.projectionMatrix.elements,...rig.matrixWorld.elements];
      return {d,view,c,r:{left:r.left,top:r.top,width:r.width,height:r.height},gl,dpi,scale:size.x,frame:d.info.render.frame,k};
    }
    function snapshotExternal(){
      const requested=[...(shared?.opaqueRoots??[])];
      // Actual hall supplies the same scene (possibly twice). A proper
      // Three scene has one parent per child; one visible DFS yields
      // exactly the old insertion order, omitting its own native rig.
      // Nonstandard extra roots or broken parent links use the complete
      // original walk, not an approximate proof or an ignored source.
      let exactWalk=requested.every(r=>r===scene||!r),meshes=[];
      function childrenAgree(o){return o.children.every(child=>child.parent===o);}
      if(exactWalk){
        // The old external Set also deduplicated a directly corrupted
        // children array. Parent identity alone does not prove unique
        // membership. Any repeated encountered child retires this fast
        // walk; keep the whole original traversal for such a graph.
        const visited=new Set();
        rig.traverse(o=>{if(visited.has(o)||!childrenAgree(o))exactWalk=false;visited.add(o);});
        visited.clear();
        function visit(o){
          if(!exactWalk)return;
          if(visited.has(o)){exactWalk=false;return;}
          visited.add(o);
          if(!o.visible||o===rig)return;
          if(!childrenAgree(o)){exactWalk=false;return;}
          if(o.isMesh&&camera.layers.test(o.layers)&&[].concat(o.material).some(materialSolid))meshes.push(o);
          for(const child of o.children)visit(child);
        }
        if(exactWalk)visit(scene);
      }
      if(!exactWalk){
        const roots=[scene,...requested],set=new Set();
        for(const root of roots)root?.traverseVisible?.(o=>{
          if(o.isMesh&&!under(o,rig)&&worldShown(o)&&under(o,scene)&&camera.layers.test(o.layers)&&[].concat(o.material).some(materialSolid))set.add(o);
        });
        meshes=[...set];
      }
      externalMeshes=meshes;const key=[];
      function append(o,knownVisible=false){const g=o.geometry,p=g?.attributes?.position,i=g?.index;key.push(o,o.parent,o.visible,knownVisible?true:worldShown(o),o.layers.mask,g,p,p?.version,i,i?.version,o.instanceMatrix,o.instanceMatrix?.version,o.count,g?.drawRange?.start,g?.drawRange?.count,...o.matrixWorld.elements);
        if(g?.groups)for(const group of g.groups)key.push(group.start,group.count,group.materialIndex);
        for(const m of [].concat(o.material))key.push(m,m?.side,m?.transparent,m?.opacity,m?.visible,m?.depthWrite,m?.colorWrite,m?.map,m?.map?.version);
      }
      for(const o of externalMeshes)append(o,exactWalk);
      // Exact own submitted graph too: a moved cursor or changed texture
      // cannot be authorized by a stale host frame with the same root.
      rig.traverse(o=>{if(o.isMesh)append(o);});
      return key;
    }
    function externalEyeClear(view){
      const eye=view.getWorldPosition(new T.Vector3()),box=new T.Box3(),limit=1e-6;
      for(const mesh of externalMeshes){
        const g=mesh.geometry;if(!g?.attributes?.position)continue;
        if(!g.boundingBox)g.computeBoundingBox();if(!g.boundingBox)continue;
        if(mesh.isInstancedMesh){for(let i=0;i<mesh.count;i++){const m=new T.Matrix4();mesh.getMatrixAt(i,m);m.premultiply(mesh.matrixWorld);
          if(box.copy(g.boundingBox).applyMatrix4(m).distanceToPoint(eye)<=limit)return false;
        }continue;}
        if(box.copy(g.boundingBox).applyMatrix4(mesh.matrixWorld).distanceToPoint(eye)>limit)continue;
        // Immutable courtyard batches contain spatially separate original
        // objects. Validate the exact source ranges before using their
        // individual conservative eye-clearance bounds, never the
        // enormous empty enclosure of a whole valid batch.
        const meta=mesh.userData.opticalOriginalParts,pa=g.attributes.position,idx=g.index;
        if(mesh.name!=='static courtyard material batch'||!meta||!idx||meta.vertices!==pa.count||meta.indices!==idx.count||
          meta.positionVersion!==pa.version||meta.indexVersion!==idx.version||!Array.isArray(meta.parts))return false;
        let v=0,f=0;for(const part of meta.parts){
          if(part.begin!==v||part.firstFace!==f||!Number.isInteger(part.end)||part.end<=v||!Number.isInteger(part.lastFace)||part.lastFace<=f||
             !Array.isArray(part.lo)||!Array.isArray(part.hi)||part.lo.length!==3||part.hi.length!==3||![...part.lo,...part.hi].every(Number.isFinite)||part.lo.some((x,i)=>x>part.hi[i]))return false;
          box.min.fromArray(part.lo);box.max.fromArray(part.hi);box.applyMatrix4(mesh.matrixWorld).expandByScalar(2e-6);
          if(box.distanceToPoint(eye)<=limit)return false;
          v=part.end;f=part.lastFace;
        }if(v!==pa.count||f*3!==idx.count)return false;
      }return true;
    }
    function invalidateShared(resetProof=true){pendingShared=shownShared=posedSolution=null;ready=false;submittedSolution=null;if(resetProof)readingMemo=readingHeader=null;stagedSurface=null;}
    // Redraw scheduling only, never evidence. The actual action/status still
    // requires sharedPresented's complete current scene/projection snapshot.
    function sharedFrameUnchanged(q,input){
      if(!shared||!shownShared||submittedSolution!==q)return false;
      const w=sharedSurface(input,false);
      return !!(w&&w.frame===shownShared.frame&&sameReadingProof(w.k,shownShared.key));
    }
    function sharedStatus(q){
      if(!sharedPresented(q))return null;
      return Object.freeze({solution:submittedSolution,view:activeView,status:receiverReadability,sight:measurementReadability,frame:shownShared.frame});
    }
    function sharedPresented(q){
      if(!shared||!shownShared||!ready)return false;
      const now=sharedSurface(shownShared.input);
      if(!now||now.frame!==shownShared.frame||!sameReadingProof(now.k,shownShared.key)||
        !sameReadingProof(snapshotExternal(),shownShared.external)){invalidateShared();return false;}
      return q===undefined||submittedSolution===q;
    }
    function fullFrame(){
      if(shared)return sharedPresented();
      if(!alive||lost||renderer.getRenderTarget?.()||renderer.getScissorTest?.())return false;
      const gl=renderer.getContext?.();
      return !gl?.isContextLost?.()&&(gl?.drawingBufferWidth===undefined||gl.drawingBufferWidth>0)&&
        (gl?.drawingBufferHeight===undefined||gl.drawingBufferHeight>0);
    }
    function hasPresented(q){
      if(shared)return sharedPresented(q);
      const r=canvas.getBoundingClientRect();
      if(!ready||!fullFrame()||!oldSize||r.width!==oldSize[0]||r.height!==oldSize[1])return false;
      return q===undefined||submittedSolution===q;
    }
    function validateModel(o){const q=o.solution,p=q?.params;
      return q?.ok&&p&&Array.isArray(q.profile)&&q.profile.length===PROFILE_SIZE&&q.profile.every(v=>Number.isFinite(v.intensity))&&
        [p.screenDistanceM,p.slitGapMm,p.leftMm,p.rightMm].every(Number.isFinite)&&wavelengths[p.wavelengthNm];
    }
    function fitShared(r,o){
      // Camera supplied by the real host, never moved here. The low-view
      // native material rules use the real local direction and eye.
      rig.updateWorldMatrix(true,true);
      const nativeEye=rig.worldToLocal(camera.getWorldPosition(new T.Vector3())),
        nativeAim=rig.worldToLocal(new T.Box3().setFromObject(screenPod).getCenter(new T.Vector3()));
      const needsClosedRail=o.view==='screen'&&nativeEye.y<nativeAim.y;
      if(needsClosedRail!==lowReading){
        lowReading=needsClosedRail;
        for(const entry of closedRail)entry.o.material=lowReading?entry.inside:entry.normal;
      }
      oldSize=[r.width,r.height,stagedSurface.dpi];
    }
    function nativePose(o,rect){
      // Return the exact native orthographic intent transformed uniformly
      // into the actual mount. The host owns/applies its real camera.
      if(!shared||!validateModel(o)||!rect||rect.width<30||rect.height<30)return null;
      // Geometry must already represent the requested solution; no private
      // renderer, shadow, scene or camera is constructed for this proposal.
      if((posedSolution!==o.solution&&pendingShared?.m.q!==o.solution&&(!ready||submittedSolution!==o.solution))||cart.userData.distanceM!==o.solution.params.screenDistanceM)return null;
      rig.updateWorldMatrix(true,true);
      const scale=rig.getWorldScale(new T.Vector3());if(!(scale.x>0)||Math.abs(scale.x-scale.y)+Math.abs(scale.x-scale.z)>1e-8)return null;
      const inv=rig.matrixWorld.clone().invert(),reading=o.view==='screen',detail=o.view==='aperture',close=reading||detail,req=o.camera||(reading?READING:FRONT);
      const v=o.view==='front'?FRONT:o.view==='top'?{azimuth:FRONT.azimuth,elevation:90}:{azimuth:finite(req.azimuth,FRONT.azimuth),elevation:finite(req.elevation,FRONT.elevation)};
      let box=null;if(close){box=new T.Box3();(detail?aFace:screenPod).traverse(n=>{if(n.geometry){if(!n.geometry.boundingBox)n.geometry.computeBoundingBox();box.union(n.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(n.matrixWorld)));}});}
      const aim=box?box.getCenter(new T.Vector3()):pivot.clone(),p=orbit.pose(v,aim.toArray(),detail?1.92:reading?4.2:57);
      const eye=new T.Vector3(...p.position),up=new T.Vector3(...p.up),world=new T.Matrix4().lookAt(eye,aim,up);
      world.setPosition(eye);const view=world.clone().invert(),samples=[];
      if(box){for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])samples.push(new T.Vector3(x,y,z));}else samples.push(...corners);
      let xx=0,yy=0;for(const c of samples){const k=c.clone().applyMatrix4(view);xx=Math.max(xx,Math.abs(k.x));yy=Math.max(yy,Math.abs(k.y));}
      const ast=rect.width/rect.height,zoom=clamp(finite(req.zoom,1),.71,req.allowCrop===true?2.55:1),sy=(close?Math.max((xx+.16)/ast,yy+.12)*1.012:Math.max((xx+.38)/ast,yy+.36)*1.025/zoom)*scale.x;
      return Object.freeze({position:rig.localToWorld(eye).toArray(),target:rig.localToWorld(aim).toArray(),up:up.transformDirection(rig.matrixWorld).toArray(),
        left:-sy*ast,right:sy*ast,top:sy,bottom:-sy,near:(reading&&p.position[1]<(box?.getCenter(new T.Vector3()).y??p.position[1])?0:.1)*scale.x,far:165*scale.x});
    }
    function shapeModel(o){
      const q=o.solution,p=q.params;
      cart.position.x=p.screenDistanceM*AXIAL;cart.userData.distanceM=p.screenDistanceM;
      opticalPlate.geometry=plateGeometry(p.slitGapMm,q.diffraction?.widthMm);
      opticalPlate.userData.gapMm=p.slitGapMm;
      opticalPlate.userData.activeClearWidthMm=q.diffraction?.widthMm??null;
      // No filter is a genuinely open stock apparatus, including ray casts
      // that walk the mounting plate's subtree without consulting visibility.
      const blocked=q.filter?.percent===0;
      shutterDown=blocked;guide.position.x=-p.slitGapMm*SLIT_MM*.5;
      carrier.position.x=blocked?0:-travel;
      if(q.filter){
        if(!filter.parent)aFace.add(filter);
        filter.position.x=guide.position.x;filter.userData={transmission:q.filter.percent/100,side:q.filter.side};
      }else filter.removeFromParent();
      const remembered=blocked?o.clearPercent:q.filter?.percent;
      const neutral=remembered===25||remembered===50;
      if(neutral){
        const seat=blocked?carrier:filter;
        if(filterPane.parent!==seat)seat.add(filterPane);
        filterPane.position.x=blocked?travel:0;
        filterPane.name=blocked?'slit-neutral-parked':'slit-filter-neutral-pane';
        filterMaterial.opacity=remembered===25?.60:.38;
      }else if(filterPane.parent)filterPane.removeFromParent();
      const seat=blocked?filter:carrier;
      if(black.parent!==seat)seat.add(black);
      black.name=blocked?'slit-opaque-shutter':'slit-shutter-parked';
      A.position.x=p.leftMm*SCREEN_MM;A.userData.mm=p.leftMm;
      B.position.x=p.rightMm*SCREEN_MM;B.userData.mm=p.rightMm;
      glass.node.userData.screenDistanceM=p.screenDistanceM;
      glass.node.userData.wavelengthNm=p.wavelengthNm;
      glass.node.userData.spacingMm=q.spacingMm;
      glass.node.userData.diffraction=q.diffraction??null;
      sourceTrim.color.setHex(sourceColours[p.wavelengthNm]);
      exitFinish.emissive.setRGB(...wavelengths[p.wavelengthNm]);key.userData.wavelengthNm=p.wavelengthNm;
      return {q,blocked};
    }
    function prepareModel(o,r){
      const {q,blocked}=shapeModel(o);
      if(shared){fitShared(r,o);rig.updateWorldMatrix(true,true);}else{fit(r,o);scene.updateMatrixWorld(true);}
      const contrast=blocked?1:fringeContrast(q,r),
        // Neighbouring minima of the finite single slit are roughly one
        // half-central-width apart; this is also peak-to-first-minimum.
        first=q.diffraction?q.diffraction.centralWidthMm*.5:0,period=first?stripePitch(first,r):Infinity,
        fade=clamp(period-2,0,1),weight=1-fade*fade*(3-2*fade),
        half=weight?Math.min(PROFILE_SIZE-1,first/period*(PROFILE_SIZE-1)/60):0;
      paint(q,contrast,half,weight);
      return {q,blocked,contrast,period};
    }
    function finishPrepared(o,r,q,blocked,contrast,period){
      // The solved measurement and brightness mask stay unchanged. Only
      // report where this particular classroom view can show the receiving face.
      receiverReadability=measurementReadability=null;
      if(o.view==='screen'){
        const header=readingProofHeader(q,r);
        // During a genuine moving camera/parameter sequence, never build a
        // whole scene key. The first repeat is independently proven too,
        // establishing the exact scene key for any subsequent identical
        // frame. This prevents a speculative cache from taxing every drag.
        const proofKey=shared?(header&&shownShared?[...header,...shownShared.external]:null):
          sameReadingProof(header,readingHeader)?repeatedReadingKey(header):null;
        if(sameReadingProof(proofKey,readingMemo?.key)){
          receiverReadability=readingMemo.receiver;measurementReadability=readingMemo.measurement;
        }else{
          proofHeavy=false;
          receiverForward.set(0,0,-1).transformDirection(camera.matrixWorld);
          receiverNormal.set(0,0,1).transformDirection(glass.node.matrixWorld);
          const doublePitch=blocked?Infinity:stripePitch(q.spacingMm,r),
            weak=!blocked&&(contrast===0||rowLumaRange<READ_CODES),
            gate=!blocked&&!weak?projectedReadGate(q,r,doublePitch):null;
          let frameBlockers;
          receiverReadability=(receiverForward.dot(receiverNormal)>=-1e-6||hoodMasksPaper())?'not-facing':
            shared&&externalMeshes.some(m=>m.isSkinnedMesh||m.morphTargetInfluences?.some(Boolean))?'unresolved':
            (q.diffraction?(period<=2||!rowHasContrast):weak)||
            !clearReadingBand(q,blocked,gate,false,frameBlockers=readingBlockers())?'unresolved':
            q.diffraction?'single-diffraction':blocked?'no-fringes':'shown';
          if(q.measurement?.reliable){
            measurementReadability=receiverReadability==='shown'
              ? clearReadingBand(q,false,gate,true,frameBlockers)?'shown':'selected-obscured'
              : receiverReadability;
          }
          // Keep the already accepted general cursor-parallax status and its
          // separate teaching reminder. Only selected-range evidence decides
          // the restored recording gate, rather than that reminder alone.
          if(receiverReadability==='shown'&&indexParallax(q,r))receiverReadability='cursor-parallax';
          readingHeader=proofHeavy?header:null;
          readingMemo=proofHeavy&&proofKey?{key:proofKey,receiver:receiverReadability,measurement:measurementReadability}:null;
        }
      }else readingMemo=readingHeader=null;
      // The ordinary full bench keeps its model readings at facing and
      // partially visible angles. Only an actually submitted, wholly
      // non-facing single-sided paper rules out the classroom observation.
      // Do not give the shared hall or the original near-screen contrast
      // proof a different status.
      wholeFacing=null;
      if(!shared&&o.view!=='screen'&&o.view!=='aperture'){
        const frame=renderer.info?.render?.frame,gl=renderer.getContext?.();
        if(Number.isFinite(frame)&&gl){
          receiverForward.set(0,0,-1).transformDirection(camera.matrixWorld);
          receiverNormal.set(0,0,1).transformDirection(glass.node.matrixWorld);
          wholeFacing={q,frame,gl,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
            pose:camera.matrixWorld.clone(),projection:camera.projectionMatrix.clone(),paper:glass.node.matrixWorld.clone(),
            facing:receiverForward.dot(receiverNormal)<-1e-6};
        }
      }
      activeView=o.view;submittedSolution=q;ready=true;return true;
    }
    function receiverFacing(q){
      const f=wholeFacing,gl=renderer?.getContext?.();
      if(!f||!hasPresented(q)||f.q!==submittedSolution||f.frame!==renderer.info?.render?.frame||f.gl!==gl||
        f.buffer[0]!==gl.drawingBufferWidth||f.buffer[1]!==gl.drawingBufferHeight||
        !f.pose.equals(camera.matrixWorld)||!f.projection.equals(camera.projectionMatrix)||
        !f.paper.equals(glass.node.matrixWorld))return null;
      return f.facing;
    }
    // Optional original-paper profile receipt. Do not change normal draw or
    // the shared hall's renderer/measurement authority when the graph is off.
    function profileSurface(f){
      const r=canvas.getBoundingClientRect(),gl=renderer.getContext?.(),v=renderer.getCurrentViewport?.(new T.Vector4());
      const g=glass.node.geometry,m=glass.node.material;
      return !shared&&fullFrame()&&renderer.domElement===canvas&&gl===f.gl&&gl?.canvas===canvas&&
        canvas.isConnected!==false&&!canvas.hidden&&r.width===f.w&&r.height===f.h&&
        gl.drawingBufferWidth===canvas.width&&gl.drawingBufferHeight===canvas.height&&
        canvas.width===f.buffer[0]&&canvas.height===f.buffer[1]&&oldSize?.[2]===f.dpi&&
        renderer.getRenderTarget?.()===null&&renderer.getScissorTest?.()===false&&
        v&&v.x===0&&v.y===0&&v.z===canvas.width&&v.w===canvas.height&&
        worldShown(glass.node)&&under(glass.node,scene)&&camera.layers.test(glass.node.layers)&&
        camera.matrixWorld.equals(f.pose)&&camera.projectionMatrix.equals(f.projection)&&glass.node.matrixWorld.equals(f.paper)&&
        g===f.geometry&&g.attributes.position===f.position&&g.attributes.position.version===f.positionVersion&&
        g.index===f.index&&g.index?.version===f.indexVersion&&g.drawRange.start===f.start&&g.drawRange.count===f.count&&
        m===f.material&&m.visible!==false&&m.colorWrite!==false&&m.map===f.texture&&m.map.version===f.textureVersion;
    }
    function observeProfileRender(q,r,before){
      const p=glass.node,g=p.geometry,m=p.material,gl=renderer.getContext?.();
      if(!Number.isSafeInteger(before)||!g?.attributes.position||!m?.map||!worldShown(p))return null;
      const n=g.index?.count??g.attributes.position.count,span=Math.min(n-g.drawRange.start,g.drawRange.count);
      if(span<3)return null;
      const f={q,w:r.width,h:r.height,dpi:oldSize[2],gl,buffer:[canvas.width,canvas.height],pose:camera.matrixWorld.clone(),projection:camera.projectionMatrix.clone(),paper:p.matrixWorld.clone(),
        geometry:g,position:g.attributes.position,positionVersion:g.attributes.position.version,index:g.index,indexVersion:g.index?.version,start:g.drawRange.start,count:g.drawRange.count,material:m,texture:m.map,textureVersion:m.map.version};
      if(!profileSurface(f))return null;
      const old=p.onAfterRender,end=scene.onAfterRender;let paperSeen=false,sceneSeen=false;
      const hook=function(owner,origin,eye,geo,mat,...rest){
        old?.call(this,owner,origin,eye,geo,mat,...rest);
        paperSeen=owner===renderer&&origin===scene&&eye===camera&&geo===g&&mat===m&&profileSurface(f)&&renderer.info.render.frame===before+1;
      };
      const sceneHook=function(owner,origin,eye,...rest){
        end?.call(this,owner,origin,eye,...rest);
        sceneSeen=paperSeen&&owner===renderer&&origin===scene&&eye===camera&&profileSurface(f)&&renderer.info.render.frame===before+1;
      };
      p.onAfterRender=hook;scene.onAfterRender=sceneHook;
      return {restore(){if(p.onAfterRender===hook)p.onAfterRender=old;if(scene.onAfterRender===sceneHook)scene.onAfterRender=end;},
        receipt(){return sceneSeen&&paperSeen&&profileSurface(f)&&renderer.info.render.frame===before+1&&renderer.info.render.triangles>0?{...f,frame:before+1}:null;}};
    }
    function profileObservation(q){
      const f=profileFrame;
      if(!f||f.q!==q||activeView!=='screen'||!hasPresented(q)||!profileSurface(f)||renderer.info.render.frame!==f.frame||
        !['shown','no-fringes','single-diffraction'].includes(receiverReadability))return null;
      const p=glass.node,normal=new T.Vector3(0,0,1).transformDirection(p.matrixWorld);
      if(normal.dot(camera.getWorldDirection(new T.Vector3()))>-.20)return null;
      // Same real five-screen-position sweep as the optional hall profile.
      // Only original cursor occlusion may use another row. Any unrelated
      // foreground first hit rejects the graph instead of going through it.
      const g=p.geometry;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox;
      const cast=new T.Raycaster(),solids=[];scene.traverseVisible(o=>{if(o.isMesh&&camera.layers.test(o.layers)&&[].concat(o.material).some(materialSolid))solids.push(o);});
      const mid=(b.min.y+b.max.y)/2,h=b.max.y-b.min.y;
      const hitSolid=x=>materialSolid(matAt(x.object,x.face?.materialIndex))&&matAt(x.object,x.face?.materialIndex)?.depthTest!==false;
      const cursor=o=>{for(let n=o;n&&n!==rig;n=n.parent)if(/^slit-cursor-(?:a|b|solid|dash|tag|letter)/.test(n.name||''))return true;return false;};
      for(const mm of [-14,-7,0,7,14]){
        let seen=false;
        for(const t of [0,.24,-.24]){
          const k=p.localToWorld(new T.Vector3(b.min.x+(b.max.x-b.min.x)*(mm+15)/30,mid+t*h,(b.min.z+b.max.z)/2)).project(camera);
          if(![k.x,k.y,k.z].every(Number.isFinite)||Math.max(Math.abs(k.x),Math.abs(k.y),Math.abs(k.z))>=1)return null;
          cast.setFromCamera(new T.Vector2(k.x,k.y),camera);cast.near=camera.near;cast.far=camera.far;
          const hit=cast.intersectObjects(solids,false).find(hitSolid);
          if(hit?.object===p){seen=true;break;}
          if(!hit||!cursor(hit.object))return null;
        }
        if(!seen)return null;
      }
      return profileSurface(f)&&renderer.info.render.frame===f.frame?Object.freeze({solution:q,frame:f.frame}):null;
    }
    // The near-screen measurement is a reading of the physical paper and
    // its actual index ink. The optional brightness graph has its own
    // existing receipt; do not let a graph toggle or whole-scene triangle
    // count substitute for these particular submitted solids.
    const measureParts=[glass.node,indexMarks[0].node,...B.children.filter(o=>o.name==='slit-cursor-dash')];
    const measureFrustum=new T.Frustum(),measureProjection=new T.Matrix4();
    function measureSurface(f){
      if(!f||!profileSurface(f.paper)||!f.inverse.equals(camera.matrixWorldInverse)||f.layers!==camera.layers.mask)return false;
      const gl=f.paper.gl;
      if(typeof gl.getParameter==='function'&&gl.COLOR_WRITEMASK!==undefined){
        const mask=gl.getParameter(gl.COLOR_WRITEMASK);
        if(!mask||mask.length!==4||Array.from(mask).some(v=>v!==true))return false;
      }
      return true;
    }
    function measureItemCurrent(x){
      const {part,g,m}=x;
      return part.geometry===g&&part.material===m&&worldShown(part)&&under(part,scene)&&
        part.layers.test(camera.layers)&&x.pose.equals(part.matrixWorld)&&g.attributes.position===x.position&&
        x.position.version===x.version&&g.index===x.index&&g.index?.version===x.indexVersion&&
        g.drawRange.start===x.start&&g.drawRange.count===x.count&&m.visible!==false&&m.colorWrite!==false&&
        m.opacity===x.opacity&&m.side===x.side&&m.transparent===x.transparent;
    }
    function measureCounters(){
      const i=renderer.info?.render;
      return Number.isSafeInteger(i?.calls)&&Number.isFinite(i?.triangles)?[i.calls,i.triangles]:null;
    }
    function observeMeasurementRender(q,r,before,linked=false){
      const p=glass.node,g=p.geometry,m=p.material,gl=renderer.getContext?.();
      if(!Number.isSafeInteger(before)||!g?.attributes.position||!m?.map)return null;
      const paper={q,w:r.width,h:r.height,dpi:oldSize[2],gl,buffer:[canvas.width,canvas.height],pose:camera.matrixWorld.clone(),projection:camera.projectionMatrix.clone(),paper:p.matrixWorld.clone(),
        geometry:g,position:g.attributes.position,positionVersion:g.attributes.position.version,index:g.index,indexVersion:g.index?.version,start:g.drawRange.start,count:g.drawRange.count,material:m,texture:m.map,textureVersion:m.map.version};
      const f={q,paper,inverse:camera.matrixWorldInverse.clone(),layers:camera.layers.mask,items:new Map(),frame:before+1,linked};
      if(!measureSurface(f))return null;
      measureFrustum.setFromProjectionMatrix(measureProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const parts=new Set(measureParts);
      if(linked)for(const cursor of [A,B])cursor.traverseVisible(o=>{if(o.isMesh)parts.add(o);});
      for(const part of parts){
        // Preserve intentionally cropped outer marks: a primitive outside
        // the actual near camera is not an incomplete GPU submission.
        // The real selected-band occlusion and pixel rules still run.
        if(part!==p&&part.frustumCulled!==false&&!measureFrustum.intersectsObject(part))continue;
        const g=part.geometry,m=part.material,position=g?.attributes?.position,
          total=g?.index?.count??position?.count;
        if(!position||!m||Array.isArray(m)||!Number.isSafeInteger(total)||total<3||total%3||
          g.drawRange.start!==0||g.drawRange.count<total)return null;
        const item={part,g,m,pose:part.matrixWorld.clone(),position,version:position.version,index:g.index,indexVersion:g.index?.version,
          start:g.drawRange.start,count:g.drawRange.count,opacity:m.opacity,side:m.side,transparent:m.transparent,triangles:total/3,first:null,done:false,submitted:false,bad:false};
        if(!measureItemCurrent(item))return null;
        f.items.set(part,item);
      }
      if(!f.items.has(p))return null;
      const direct=renderer.renderBufferDirect,hasDirect=typeof direct==='function',hooks=[],end=scene.onAfterRender;
      let sceneSeen=false,activeNative=null,nativeRestored=!linked;
      const nativeHooks=[];
      const current=(owner,world,eye)=>owner===renderer&&world===scene&&eye===camera&&
        renderer.info?.render?.frame===f.frame&&measureSurface(f);
      function restoreNative(){
        let ok=true;for(const {name,old,own,wrap}of nativeHooks.reverse())try{
          if(gl[name]!==wrap)ok=false;if(own)Object.defineProperty(gl,name,own);else if(!Reflect.deleteProperty(gl,name))ok=false;
          if(gl[name]!==old)ok=false;
        }catch(_){ok=false;}nativeRestored=ok;return ok;
      }
      if(linked){
        if(!hasDirect||typeof gl?.getParameter!=='function'||typeof gl?.isEnabled!=='function')return null;
        try{for(const name of ['drawArrays','drawElements']){
          const old=gl[name],own=Object.getOwnPropertyDescriptor(gl,name);if(typeof old!=='function'||own&&!Object.hasOwn(own,'value'))throw Error('native draw unavailable');
          const wrap=function(...args){const i=activeNative;let done=false;
            if(i){i.nativeCalls++;const type=i.index&&({1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[i.index.array.BYTES_PER_ELEMENT]),v=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK);
              if(this!==gl||args[0]!==gl.TRIANGLES||!current(renderer,scene,camera)||!measureItemCurrent(i)||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||gl.isEnabled(gl.SCISSOR_TEST)||
                !v||Array.from(v).join(',')!=='0,0,'+canvas.width+','+canvas.height||!mask||Array.from(mask).join(',')!=='true,true,true,true'||
                !(i.index?name==='drawElements'&&args.length===4&&args[1]===i.triangles*3&&type!==undefined&&args[2]===type&&args[3]===0:
                  name==='drawArrays'&&args.length===3&&args[1]===0&&args[2]===i.triangles*3))i.bad=true;
            }
            try{const result=Reflect.apply(old,this,args);done=true;return result;}finally{if(i){if(done)i.nativeDone++;else i.bad=true;}}
          };nativeHooks.push({name,old,own,wrap});Object.defineProperty(gl,name,own?{...own,value:wrap}:{value:wrap,configurable:true,writable:true});if(gl[name]!==wrap)throw Error('native draw unavailable');
        }}catch(_){restoreNative();return null;}
      }
      const exact=(item,geo,mat,group)=>geo===item.g&&mat===item.m&&group==null&&measureItemCurrent(item);
      const advanced=(item,a,b)=>!!(a&&b&&b[0]===a[0]+1&&b[1]===a[1]+item.triangles);
      if(hasDirect)renderer.renderBufferDirect=function(eye,world,geo,mat,part,group){
        const i=f.items.get(part),valid=i&&current(this,world,eye)&&exact(i,geo,mat,group)&&i.first&&!i.done&&!i.bad,
          a=valid?measureCounters():null;
        const prior=activeNative;if(linked&&valid){i.nativeCalls=i.nativeDone=0;activeNative=i;}
        let result;try{result=direct.apply(this,arguments);}finally{activeNative=prior;}
        if(i){const b=a?measureCounters():null;
          if(!valid||!advanced(i,a,b)||!current(this,world,eye)||!exact(i,geo,mat,group)||linked&&(i.nativeCalls!==1||i.nativeDone!==1))i.bad=true;
          else i.submitted=true;
        }
        return result;
      };
      for(const i of f.items.values()){
        const part=i.part,prevBefore=part.onBeforeRender,prevAfter=part.onAfterRender;
        const first=function(owner,world,eye,geo,mat,group){
          prevBefore?.call(this,owner,world,eye,geo,mat,group);
          if(!current(owner,world,eye)||!exact(i,geo,mat,group)||i.first||i.done){i.bad=true;return;}
          i.first=measureCounters();if(!i.first)i.bad=true;
        };
        const last=function(owner,world,eye,geo,mat,group){
          prevAfter?.call(this,owner,world,eye,geo,mat,group);
          if(i.bad||!current(owner,world,eye)||!exact(i,geo,mat,group)||
            !advanced(i,i.first,measureCounters())||hasDirect&&!i.submitted)i.bad=true;
          else i.done=true;
          i.first=null;
        };
        part.onBeforeRender=first;part.onAfterRender=last;hooks.push({part,prevBefore,prevAfter,first,last});
      }
      const sceneHook=function(owner,world,eye,...rest){
        end?.call(this,owner,world,eye,...rest);
        sceneSeen=current(owner,world,eye)&&[...f.items.values()].every(i=>i.done&&!i.bad&&measureItemCurrent(i));
      };
      scene.onAfterRender=sceneHook;
      return {restore(){
        if(hasDirect)renderer.renderBufferDirect=direct;
        for(const h of hooks){if(h.part.onBeforeRender===h.first)h.part.onBeforeRender=h.prevBefore;if(h.part.onAfterRender===h.last)h.part.onAfterRender=h.prevAfter;}
        if(scene.onAfterRender===sceneHook)scene.onAfterRender=end;
        if(linked)restoreNative();
      },receipt(){return nativeRestored&&sceneSeen&&measureSurface(f)&&renderer.info.render.frame===f.frame&&renderer.info.render.triangles>0?f:null;}};
    }
    function measurementSubmitted(){
      const f=measurementFrame;
      return !!(f&&f.q===submittedSolution&&renderer.info?.render?.frame===f.frame&&
        measureSurface(f)&&[...f.items.values()].every(i=>i.done&&!i.bad&&measureItemCurrent(i)));
    }
    function render(o={}){
      if(shared||!alive||lost||renderer.getContext?.()?.isContextLost?.())return false;
      ready=false;submittedSolution=null;wholeFacing=null;profileFrame=null;measurementFrame=null;
      if(!validateModel(o))return false;
      if(o.linkWitness===true&&o.view==='screen')return renderLinked(o);
      const r=canvas.getBoundingClientRect();if(r.width<30||r.height<30){readingMemo=readingHeader=null;return true;}
      const {q,blocked,contrast,period}=prepareModel(o,r);
      if(!fullFrame()){readingMemo=readingHeader=null;return true;}
      const frame=renderer.info?.render?.frame,observation=o.profileWanted===true&&o.view==='screen'?observeProfileRender(q,r,frame):null,
        measured=o.view==='screen'&&q.measurement?.reliable?observeMeasurementRender(q,r,frame):null;
      try{renderer.render(scene,camera);}finally{measured?.restore();observation?.restore();}
      const next=renderer.info?.render?.frame;
      if(!fullFrame()||(Number.isFinite(frame)&&!(Number.isFinite(next)&&next>frame))){readingMemo=readingHeader=null;return true;}
      const result=finishPrepared(o,r,q,blocked,contrast,period);
      if(observation)profileFrame=observation.receipt();
      if(measured)measurementFrame=measured.receipt();
      return result;
    }
    // Only the explicitly linked, standalone screen reading uses this
    // expanded physical receipt; all ordinary renders and the hall remain unchanged.
    function renderLinked(o){
      const r=canvas.getBoundingClientRect();if(r.width<30||r.height<30){readingMemo=readingHeader=null;return true;}
      const {q,blocked,contrast,period}=prepareModel(o,r);
      if(!fullFrame()){readingMemo=readingHeader=null;return true;}
      const frame=renderer.info?.render?.frame,observation=o.profileWanted===true?observeProfileRender(q,r,frame):null,
        measured=observeMeasurementRender(q,r,frame,true);
      try{renderer.render(scene,camera);}finally{measured?.restore();observation?.restore();}
      const next=renderer.info?.render?.frame;
      if(!fullFrame()||(Number.isFinite(frame)&&!(Number.isFinite(next)&&next>frame))){readingMemo=readingHeader=null;return true;}
      const result=finishPrepared(o,r,q,blocked,contrast,period);
      if(observation)profileFrame=observation.receipt();if(measured)measurementFrame=measured.receipt();
      return result;
    }
    function poseShared(o,input){
      if(!shared||!alive)return null;
      invalidateShared(false);
      if(!validateModel(o)||!sharedSurface(input,false)){invalidateShared();return null;}
      shapeModel(o);rig.updateWorldMatrix(true,true);posedSolution=o.solution;
      const pose=nativePose(o,input.canvas.getBoundingClientRect());
      if(!pose)invalidateShared();
      return pose;
    }
    function prepareShared(o,input){
      if(!shared||!alive)return null;
      invalidateShared(false);if(!validateModel(o)){invalidateShared();return null;}
      let w=sharedSurface(input,false);if(!w||(o.view==='screen'||o.view==='aperture')&&!w.view.isOrthographicCamera){invalidateShared();return null;}
      camera=w.view;sharedScale=w.scale;stagedSurface={canvas:w.c,dpi:w.dpi};
      const m=prepareModel(o,w.r);w=sharedSurface(input);if(!w){invalidateShared();return null;}
      const ext=snapshotExternal();if(!externalEyeClear(w.view)){invalidateShared();return null;}
      const token=Object.freeze({solution:m.q,view:o.view});
      pendingShared={token,input,key:w.k,frame:w.frame,external:ext,o:{view:o.view},r:w.r,m};
      return token;
    }
    function commitShared(token,receipt){
      const p=pendingShared;pendingShared=null;if(!p||p.token!==token||!receipt){invalidateShared();return false;}
      const w=sharedSurface(p.input);
      if(!w||w.frame<=p.frame||receipt.renderer!==w.d||receipt.scene!==scene||receipt.camera!==w.view||receipt.gl!==w.gl||receipt.frame!==w.frame||!sameReadingProof(w.k,p.key)||!sameReadingProof(snapshotExternal(),p.external)){invalidateShared();return false;}
      shownShared={input:p.input,key:p.key,frame:w.frame,external:p.external};
      if(!finishPrepared(p.o,p.r,p.m.q,p.m.blocked,p.m.contrast,p.m.period))return false;
      // This immutable result describes only the just-completed frame, for
      // publishing the dock. It grants no later operation; sharedStatus and
      // every instrument pick independently require a current full proof.
      return Object.freeze({solution:submittedSolution,view:activeView,status:receiverReadability,sight:measurementReadability,frame:w.frame});
    }
    function presentShared(token,receipt){return !!commitShared(token,receipt);}
    function retireShared(){if(!shared)return false;pressSource(false);invalidateShared();return true;}
    const elements=Object.freeze({source:lamp,aperture:opticalPlate,screen:glass.node,
      a:A,b:B,'cursor-a':A,'cursor-b':B,'slit-fringe-screen':glass.node,
      'slit-cursor-a':A,'slit-cursor-b':B});
    function project(name){
      if(!alive||!ready||lost||!Object.hasOwn(elements,name))return null;
      const r=viewRect();if(!r||r.width<30||r.height<30||shared&&!sharedPresented())return null;
      const k=elements[name],p=k.localToWorld(new T.Vector3()).project(camera);
      return{x:r.left+(p.x+1)*r.width*.5,y:r.top+(1-p.y)*r.height*.5,visible:Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1};
    }
    const opaque=[],ray=new T.Raycaster(),mouse=new T.Vector2(),direction=new T.Vector3();
    rig.traverse(o=>{if(o.isMesh&&!o.material.transparent)opaque.push(o);});
    // The B cursor is a solid strip of clear stock with raised printed dashes.
    // A finger can grasp the exposed clear spaces between the marks. Only its
    // actual closed mesh participates; the optical depth and hood masks still
    // treat it as transparent and the carriage's original metal picks stay intact.
    const cursorSurfaces=opaque.concat(clearBlade,clearGrips),localContact=new T.Vector3();
    const carriagePresented=m=>alive&&ready&&!lost&&activeView!=='screen'&&activeView!=='aperture'&&
      (shared?sharedPresented():!renderer.getContext?.()?.isContextLost?.())&&cart.userData.distanceM===m;
    const shutterRay=new T.Raycaster();
    function pickShutter(x,y){
      if(!alive||!ready||lost||activeView==='screen'||(shared?!sharedPresented():renderer.getContext?.()?.isContextLost?.())||![x,y].every(Number.isFinite))return null;
      const r=viewRect();if(!r)return null;
      if(r.width<30||r.height<30||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return null;
      mouse.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);shutterRay.setFromCamera(mouse,camera);
      shutterRay.near=camera.near;shutterRay.far=camera.far;
      const nearest=shutterRay.intersectObjects(opaque.concat(extraSolidList()),false).find(h=>{
        if(shared&&externalMeshes.includes(h.object))return externalHit(h);
        for(let o=h.object;o;o=o.parent)if(!o.visible)return false;return true;
      });
      if(!nearest||nearest.object!==black&&nearest.object.parent!==hand)return null;
      const a=guide.localToWorld(new T.Vector3()).project(camera),
        b=guide.localToWorld(new T.Vector3(travel,0,0)).project(camera);
      return {part:'filterPercent',down:shutterDown,dx:(b.x-a.x)*r.width/2,dy:(a.y-b.y)*r.height/2};
    }
    function pickSource(x,y,held=false){
      if(!alive||!ready||lost||activeView==='screen'||activeView==='aperture'||(shared?!sharedPresented():renderer.getContext?.()?.isContextLost?.())||
        ![x,y].every(Number.isFinite))return false;
      const r=viewRect();if(!r)return null;
      if(r.width<30||r.height<30||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return false;
      mouse.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);ray.setFromCamera(mouse,camera);
      const solid=(filter.parent?opaque.concat(extraReadingSolids.filter(m=>!m.material.transparent)):opaque).concat(extraSolidList());
      const first=()=>ray.intersectObjects(solid,false).find(h=>{
        if(shared&&externalMeshes.includes(h.object))return externalHit(h);
        for(let o=h.object;o;o=o.parent)if(!o.visible)return false;return true;
      });
      if(first()?.object.parent===key)return true;
      if(!held||!sourceDown)return false;
      // The original contact can still be on a real rest-pose edge
      // when the key itself has just moved down under it. A held contact
      // may use either actual solid pose, with all real occluders. Never
      // enlarge the key's hit region by a rectangular or radius proxy.
      const pressedY=key.position.y;
      try{
        key.position.y=.970;key.updateMatrixWorld(true);
        return first()?.object.parent===key;
      }finally{
        key.position.y=pressedY;key.updateMatrixWorld(true);
      }
    }
    function pickCarriage(x,y){
      if(!carriagePresented(cart.userData.distanceM)||
        ![x,y].every(Number.isFinite))return null;
      const r=viewRect();if(!r)return null;
      if(r.width<30||r.height<30||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return null;
      mouse.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);ray.setFromCamera(mouse,camera);
      const pick=ray.intersectObjects(opaque.concat(extraSolidList()),false).find(h=>{
        if(shared&&externalMeshes.includes(h.object))return externalHit(h);
        for(let o=h.object;o;o=o.parent)if(!o.visible)return false;return true;
      })?.object;
      // No borrowed hit box on the paper, on either caliper, or on the
      // stationary distance ruler. Only the first exposed sliding metal wins.
      if(!pick||!(pick.parent===carriageGrips||pick.parent===lateral||pick.parent===cart))return null;
      const a=cart.localToWorld(new T.Vector3()).project(camera),
        b=cart.localToWorld(new T.Vector3(AXIAL,0,0)).project(camera),
        dx=(b.x-a.x)*r.width*.5,dy=(a.y-b.y)*r.height*.5;
      return Math.hypot(dx,dy)>=32?{part:'screenDistanceM',dx,dy}:null;
    }
    function pickCursor(x,y){
      if(!alive||!ready||lost||activeView!=='screen'||shared&&!sharedPresented()||![x,y].every(Number.isFinite))return null;
      const r=viewRect();if(!r)return null;if(r.width<30||r.height<30)return null;
      if(camera.getWorldDirection(direction).dot(new T.Vector3(0,0,1).transformDirection(glass.node.matrixWorld))>-.10)return null;
      mouse.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      if(Math.abs(mouse.x)>1||Math.abs(mouse.y)>1)return null;
      ray.setFromCamera(mouse,camera);
      // The first solid surface wins, including a piece of hood or a ruler
      // in front of a tag. Do not search through it for a draggable cursor.
      const nearest=ray.intersectObjects(cursorSurfaces.concat(extraSolidList()),false).find(hit=>{
        if(hit.object===clearBlade){
          B.worldToLocal(localContact.copy(hit.point));
          if(localContact.y<gripLow||localContact.y>gripHigh)return false;
        }
        for(let o=hit.object;o;o=o.parent)if(!o.visible)return false;
        return true;
      });
      let part=null;
      for(let o=nearest?.object;o;o=o.parent){if(o===A||o===B){part=o===A?'leftMm':'rightMm';break;}}
      if(!part)return null;
      const a=glass.node.localToWorld(new T.Vector3()).project(camera),
        b=glass.node.localToWorld(new T.Vector3(SCREEN_MM,0,0)).project(camera),
        dx=(b.x-a.x)*r.width/2,dy=(a.y-b.y)*r.height/2;
      if(dx*dx+dy*dy<.36)return null;
      return {part,dx,dy};
    }
    const lose=e=>{e.preventDefault?.();lost=true;ready=false;profileFrame=null;readingMemo=readingHeader=null;};
    const recover=()=>{lost=false;oldSize=null;profileFrame=null;readingMemo=readingHeader=null;};
    if(!shared){canvas.addEventListener?.('webglcontextlost',lose);canvas.addEventListener?.('webglcontextrestored',recover);}
    function destroy(){
      if(!alive)return;alive=false;ready=false;oldSize=null;profileFrame=null;pixels=null;readingMemo=readingHeader=null;freezeChecked=null;
      if(shared){retireShared();rig.removeFromParent();}
      else{canvas.removeEventListener?.('webglcontextlost',lose);canvas.removeEventListener?.('webglcontextrestored',recover);}
      for(const a of resources)a.dispose?.();resources.clear();shapes.clear();holeGeo.clear();if(!shared)renderer.dispose?.();
    }
    const readStatus=()=>hasPresented()?receiverReadability:null;
    function linkedMarkerVisible(group,part){
      const r=viewRect();if(!r)return false;let seen=false;
      group.traverseVisible(n=>{if(seen||!n.isMesh)return;const p=n.getWorldPosition(new T.Vector3()).project(camera);if(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>1)return;
        if(pickCursor(r.left+(p.x+1)*r.width/2,r.top+(1-p.y)*r.height/2)?.part===part)seen=true;
      });return seen;
    }
    const measurementSight=(linked=false)=>linked===true?
      (!shared&&activeView==='screen'&&hasPresented()&&measurementFrame?.linked&&measurementSubmitted()&&receiverReadability==='shown'&&
       (!submittedSolution.measurement.reliable||measurementReadability==='shown')&&linkedMarkerVisible(A,'leftMm')&&linkedMarkerVisible(B,'rightMm')?'shown':null):
      hasPresented()&&(shared||activeView!=='screen'||measurementReadability!=='shown'||measurementSubmitted())?measurementReadability:null;
    if(shared)return Object.freeze({root:rig,prepareShared,presentShared,commitShared,nativePose,poseShared,sharedFrameUnchanged,sharedStatus,retireShared,hasPresented,project,pickCursor,pickShutter,pickSource,
      pressSource(down){if(down&&!sharedPresented())return false;const changed=pressSource(down);if(changed)invalidateShared();return changed;},pickCarriage,carriagePresented,readStatus,measurementSight,destroy});
    return Object.freeze({render,hasPresented,project,pickCursor,pickShutter,pickSource,pressSource,pickCarriage,carriagePresented,readStatus,measurementSight,receiverFacing,profileObservation,destroy});
  }
  function create(canvas,opts={}){return build(canvas,opts);}
  function createApparatus(opts={}){
    if(!opts.scene?.isScene||!opts.mount?.isObject3D||!opts.makeCanvas||typeof opts.makeCanvas!=='function')return null;
    return build(null,opts,{scene:opts.scene,mount:opts.mount,makeCanvas:opts.makeCanvas,maxAnisotropy:opts.maxAnisotropy,opaqueRoots:opts.opaqueRoots});
  }
  return Object.freeze({create,createApparatus,FRONT,READING,SCALE:Object.freeze({AXIAL,SCREEN_MM,SLIT_MM})});
});
