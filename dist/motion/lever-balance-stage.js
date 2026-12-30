/* Horizontal instantaneous lever display. World units are centimetres.
 * Loads can share the very same x; different z slots are for visibility
 * and hardware clearance, not a change to any lever arm or moment. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LeverBalanceStage=api;
})(globalThis,function build(root){
  'use strict';
  const PI=Math.PI,HALF=PI*.5,TAU=2*PI,BEAM_Y=14.5,BEAM_H=1.36,LOAD_TOP=10.57,FORCE_SCALE=.52;
  // Keep the default sightline outside the stand's tapered forks when
  // equal full-scale loads all hang at zero. Oblique side/depth cues remain
  // physical; after a free orbit normal occlusion is deliberate.
  const defaultCamera=Object.freeze({azimuth:351,elevation:36,zoom:1});
  const INPUTS={a:{z:2.54,name:'A',hue:'#a46740',tone:'#edc99e'},b:{z:-2.54,name:'B',hue:'#337889',tone:'#9cd5d8'},c:{z:0,name:'C',hue:'#78688e',tone:'#c5b5d1'}};
  const finite=(x,d)=>Number.isFinite(x)?x:d,clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const shortMass=value=>{
    if(value>0&&value<.001)return '<0.001';
    const displayed=Number(value.toPrecision(6));
    return (displayed===value?'':'≈')+displayed;
  };
  const options=q=>['a','b','c'].map(t=>q?.loads?.[t]).filter(Boolean);
  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe9f5ee,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const original=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 47% 35%,#fffef3 0%,#f5f8ef 54%,#e0ede8 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.02,230),keepSet=new Set();
    const keep=q=>{keepSet.add(q);return q;};
    const put=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const group=(p,n,x=0,y=0,z=0)=>{const o=put(p,new T.Group(),x,y,z);o.name=n;return o;};
    const mesh=(p,g,m,x=0,y=0,z=0)=>put(p,new T.Mesh(g,m),x,y,z);
    const flat=(color,o={})=>keep(new T.MeshBasicMaterial({color,...o}));
    const mat=(color,o={})=>keep(new T.MeshPhongMaterial({color,shininess:58,specular:'#9bbcb9',...o}));
    const mono='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function tile(w,h,draw){const c=root.document.createElement('canvas');c.width=w;c.height=h;if(draw)draw(c.getContext('2d'),w,h);return c;}
    function tex(w,h,draw){
      const t=keep(new T.CanvasTexture(tile(w,h,draw)));t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearFilter;t.generateMipmaps=false;
      t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return t;
    }
    function writ(c,t,x,y,s,hue,max=Infinity){
      c.font='700 '+s+'px '+mono;c.textAlign='center';c.textBaseline='middle';c.fillStyle=hue;
      if(Number.isFinite(max))c.fillText(t,x,y,max);else c.fillText(t,x,y);
    }
    const studio=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>tile(112,112,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#fcfff3');g.addColorStop(.41,'#dbe9dd');g.addColorStop(.66,'#88a8a3');g.addColorStop(1,'#b8d2c6');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffdf3';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(8+i,7,21,92);c.fillRect(84,15,10,58);}
    }))));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const alloy=(color,reflect=.25,opt={})=>mat(color,{envMap:studio,combine:T.MixOperation,reflectivity:reflect,...opt});
    scene.add(new T.HemisphereLight(0xf9fff1,0xc3d5cc,1.45));
    put(scene,new T.DirectionalLight(0xfff0cd,1.60),-15,24,20);
    put(scene,new T.DirectionalLight(0xccf1fa,.72),17,9,-23);
    const alum=alloy('#a4c4ce',.35),blue=alloy('#638f9c',.32),pale=alloy('#c8ddd8',.36),
      ivory=mat('#e8ede0'),steel=alloy('#aec2be',.43),graphite=mat('#38595d',{shininess:19}),
      baseInk=mat('#273d43',{shininess:17}),brass=alloy('#c4ae79',.17),walnut=mat('#937a5e',{shininess:28});
    const cube=keep(new T.BoxGeometry()),sphere=keep(new T.SphereGeometry(1,22,12)),patch=keep(new T.PlaneGeometry()),
      rod=keep(new T.CylinderGeometry(1,1,1,68)),cone=keep(new T.ConeGeometry(1,1,24)),boxes=new Map();
    function block(p,w,h,d,m,x=0,y=0,z=0,r=0){
      let geo=cube;
      if(r){
        const key=[w,h,d,r].join(':');geo=boxes.get(key);
        if(!geo){
          geo=keep(new T.BoxGeometry(w,h,d,5,5,5));
          const {position:a,normal:b}=geo.attributes,s=[w,h,d],p=new T.Vector3(),q=new T.Vector3();
          for(let i=0;i<a.count;i++){
            p.fromBufferAttribute(a,i);
            for(let k=0;k<3;k++){
              const j=Math.round((p.getComponent(k)/s[k]+.5)*5);
              q.setComponent(k,(j<3?-1:1)*(s[k]*.5-r));p.setComponent(k,j<3?j-2:j-3);
            }
            p.normalize();b.setXYZ(i,p.x,p.y,p.z);p.multiplyScalar(r).add(q);a.setXYZ(i,p.x,p.y,p.z);
          }
          boxes.set(key,geo);
        }
      }
      const o=mesh(p,geo,m,x,y,z);if(!r)o.scale.set(w,h,d);return o;
    }
    function plane(p,w,h,m,x,y,z){const o=mesh(p,patch,m,x,y,z);o.scale.set(w,h,1);return o;}
    function axis(p,r,l,m,x,y,z,along='y'){
      const o=mesh(p,rod,m,x,y,z);o.scale.set(r,l,r);if(along==='x')o.rotation.z=-HALF;if(along==='z')o.rotation.x=HALF;return o;
    }
    function roundWire(p,pts,rad,m,id){
      const curve=new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q))),g=keep(new T.TubeGeometry(curve,34,rad,9,false)),o=mesh(p,g,m);
      if(id)o.name=id;return o;
    }
    function ring(p,r,t,m,x,y,z,tilt){const o=mesh(p,keep(new T.TorusGeometry(r,t,12,56)),m,x,y,z);if(tilt)o.rotation.y=tilt;return o;}
    function bolt(g,x,y,z,size=.16){
      axis(g,size*1.22,.028,baseInk,x,y,z);axis(g,size,.052,steel,x,y+.033,z);
      block(g,size*1.27,.008,.023,graphite,x,y+.063,z).rotation.y=.81;
    }
    const fade=tex(180,130,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.47);
      g.addColorStop(0,'rgba(49,89,73,0.41)');g.addColorStop(.51,'rgba(49,89,73,0.23)');g.addColorStop(1,'rgba(49,89,73,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    const shadow=flat('#fff',{map:fade,transparent:true,depthWrite:false});
    const rig=group(scene,'lever-rig'),stand=group(rig,'open-stand'),beam=group(rig,'level-beam',0,BEAM_Y,0),fixtures=group(rig,'load-carriages');
    const faces=[];
    const bearingZ=5.3*1.045,bearingRadius=.204,bearingDepth=.265,
      journalZ=3.90,journalRadius=.286,journalLength=1.78,sleeveR=.495,coverR=.377;
    function bearingPart(n,m,sign,z,profile){
      const g=keep(new T.LatheGeometry(profile.map(([r,slot])=>new T.Vector2(r,slot-z)),68));
      const o=mesh(stand,g,m,0,BEAM_Y,sign*z);o.rotation.x=sign*HALF;o.name=n;return o;
    }
    for(const s of [-1,1]){
      const z=s*5.3;
      const soft=plane(stand,23,8.9,shadow,0,-.26,z);soft.rotation.x=-HALF;soft.renderOrder=-20;soft.name='decorative-shadow';faces.push(soft);
      const foot=group(stand,'support-skid',0,0,z);
      block(foot,15.4,.53,2.25,baseInk,0,.02,0,.20);
      block(foot,14.94,.408,2.19,walnut,0,.37,0,.158);
      block(foot,14.42,.229,2.14,pale,0,.666,0,.083);
      // A sloping tube has an angled end ring. Cut that ring parallel to the
      // skid, inside the top plate, so the higher lip cannot hang in mid-air.
      function socket(points,r,finish,flange,name){
        const tube=roundWire(stand,points,r,finish,name);
        const {path,radialSegments}=tube.geometry.parameters,dir=path.getTangentAt(0);
        const pos=tube.geometry.attributes.position,seat=.735; // plate .5515 ... .7805 cm
        for(let i=0;i<=radialSegments;i++){
          pos.setX(i,pos.getX(i)+(seat-pos.getY(i))*dir.x/dir.y);
          pos.setY(i,seat);
        }
        const [x,y,z0]=points[0];
        if(name==='tapered-fork'){
          // Seat the complete upper rim under the original bearing shell.
          // Bend only the last part: the foot, brace junction and slot stay put.
          const end=BEAM_Y-.58,start=end-1.37,lift=.052,inward=-s*.255;
          const n=tube.geometry.attributes.normal,normal=new T.Vector3();
          for(let i=radialSegments+1;i<pos.count;i++){
            const y=pos.getY(i),t=clamp((y-start)/(end-start),0,1);
            if(t===0)continue;
            const mix=t*t*(3-2*t),rate=6*t*(1-t)/(end-start);
            pos.setY(i,y+lift*mix);pos.setZ(i,pos.getZ(i)+inward*mix);
            normal.fromBufferAttribute(n,i);
            normal.y=(normal.y-inward*rate*normal.z)/(1+lift*rate);
            normal.normalize();n.setXYZ(i,normal.x,normal.y,normal.z);
          }
        }
        axis(foot,flange,.098,brass,x+(.816-y)*dir.x/dir.y,.816,z0-z).name='fork-ferrule';
      }
      for(const x of [-5.62,5.62]){
        const zLocal=z+s*.05;
        const lower=x>0?2.29:-2.29;
        socket([[x,.88,zLocal],[lower,4.32,zLocal],[0,10.9,zLocal],[0,BEAM_Y-.58,zLocal]],.371,alum,.63,'tapered-fork');
        // Terminate the inner brace inside the outer leg at the bend.
        socket([[x*.77,.82,zLocal],[lower*1.465,2.36,zLocal],[lower,4.32,zLocal]],.209,graphite,.34,'inner-brace');
      }
      const station=s*z,housingZ=station*.885,sleeveZ=station*.853,coverZ=station*1.033,
        housingNear=housingZ-.875,housingFar=housingZ+.875,
        sleeveNear=sleeveZ-1.06,sleeveFar=sleeveZ+1.06,coverNear=coverZ-.115,coverFar=coverZ+.115,
        journalBore=journalRadius+.007,journalStop=journalZ+journalLength*.5+.033,
        capSeat=bearingZ-bearingDepth*.5;
      // The stationary outer casting grips the journal sleeve, not the
      // journal itself. Keep its original exterior and welded fork seats.
      bearingPart('fixed-pivot-housing',ivory,s,housingZ,[
        [sleeveR+.015,housingNear],[.70,housingNear],[.70,housingNear+.006],
        [.70,housingFar-.006],[.70,housingFar],[sleeveR+.015,housingFar],
        [sleeveR,housingFar-.018],[sleeveR,housingNear+.018],[sleeveR+.015,housingNear]
      ]);
      // Two coaxial blind seats separated by an intact web. The journal
      // never runs into the steel; the far cap joins the existing cover.
      bearingPart('fixed-pivot-sleeve',steel,s,sleeveZ,[
        [0,journalStop],[journalBore-.005,journalStop],[journalBore,journalStop-.012],
        [journalBore,sleeveNear+.031],[journalBore+.012,sleeveNear],
        [sleeveR,sleeveNear],[sleeveR,sleeveNear+.006],[sleeveR,sleeveFar-.006],[sleeveR,sleeveFar],
        [coverR+.010,sleeveFar],[coverR+.004,sleeveFar-.020],[coverR+.004,coverNear],[0,coverNear]
      ]);
      bearingPart('fixed-pivot-cover',blue,s,coverZ,[
        [0,coverNear],[coverR,coverNear],[coverR,coverNear+.006],
        [coverR,coverFar-.006],[coverR,coverFar],[bearingRadius+.012,coverFar],
        [bearingRadius+.004,coverFar-.014],[bearingRadius+.004,capSeat],[0,capSeat]
      ]);
      axis(stand,bearingRadius,bearingDepth,brass,0,BEAM_Y,s*bearingZ,'z').name='fixed-pivot-cap';
    }
    const pivot=group(rig,'pivot-datum',0,BEAM_Y,0);
    // Two coaxial stub journals reach the same bearing housings and carry
    // the outer beam walls. Nothing crosses the three moving hangers at x=0.
    const pivotStub=rod.clone().scale(journalRadius,journalLength,journalRadius).rotateX(HALF),pivotFaces=pivotStub.toNonIndexed();
    const pivotPos=[],pivotNormals=[],pivotVerts=pivotFaces.attributes.position,pivotNorm=pivotFaces.attributes.normal;
    for(const s of [-1,1])for(let k=0;k<pivotVerts.count;k++){
      pivotPos.push(pivotVerts.getX(k),pivotVerts.getY(k),pivotVerts.getZ(k)+s*journalZ);
      pivotNormals.push(pivotNorm.getX(k),pivotNorm.getY(k),pivotNorm.getZ(k));
    }
    pivotStub.dispose();pivotFaces.dispose();
    const pivotGeo=keep(new T.BufferGeometry());
    pivotGeo.setAttribute('position',new T.Float32BufferAttribute(pivotPos,3));
    pivotGeo.setAttribute('normal',new T.Float32BufferAttribute(pivotNormals,3));
    mesh(pivot,pivotGeo,steel).name='pivot-axis';
    const peak=new T.Shape();peak.moveTo(0,.00);peak.lineTo(-.54,-.67);peak.lineTo(.54,-.67);peak.closePath();
    const peakGeo=keep(new T.ExtrudeGeometry(peak,{depth:.034,bevelEnabled:false}));
    for(const s of [-1,1]){
      // Tie the stationary zero index to the lower lip of its sleeve.
      // Keep the moving axle and all three hanger tracks clear.
      block(stand,.30,.864,.192,blue,0,13.706,s*3.595,.045).name='pivot-sight-seat';
      const marker=mesh(rig,peakGeo,flat('#b28252'),0,BEAM_Y-.98,s*3.67);marker.name='pivot-sight';if(s<0)marker.rotation.y=PI;
    }
    const lanes=Object.values(INPUTS).map(v=>v.z);
    function roundedProfile(path,l,r,b,t,c){
      path.moveTo(l+c,b);path.lineTo(r-c,b);path.quadraticCurveTo(r,b,r,b+c);
      path.lineTo(r,t-c);path.quadraticCurveTo(r,t,r-c,t);
      path.lineTo(l+c,t);path.quadraticCurveTo(l,t,l,t-c);
      path.lineTo(l,b+c);path.quadraticCurveTo(l,b,l+c,b);path.closePath();
      return path;
    }
    function slottedBeamLayer(w,h,d,m,y,id){
      const bevel=Math.min(.047,h*.17),X=w/2-bevel,Z=d/2-bevel;
      const outline=roundedProfile(new T.Shape(),-X,X,-Z,Z,.10);
      // The edges and both end bridges are part of the same solid; these are
      // actual holes through each layer, rather than dark stripes on a beam.
      for(const dz of lanes)outline.holes.push(roundedProfile(new T.Path(),-30.52,30.52,-dz-.310,-dz+.310,.059));
      const geo=keep(new T.ExtrudeGeometry(outline,{depth:h-2*bevel,bevelThickness:bevel,
        bevelSize:bevel,bevelSegments:2,curveSegments:5,steps:1}));
      const part=mesh(beam,geo,m,0,y-h/2+bevel,0);part.rotation.x=-HALF;part.name=id;
    }
    slottedBeamLayer(63.17,BEAM_H,6.68,alum,0,'suspended-horizontal-beam');
    slottedBeamLayer(62.80,.277,6.47,pale,.696,'slotted-upper-facing');
    slottedBeamLayer(62.80,.198,6.58,blue,-.606,'slotted-under-facing');
    for(const z of lanes){
      for(const side of [-1,1]){
        block(beam,61.0,.11,.25,graphite,0,.834,z+side*.445,.028);
        block(beam,61.0,.118,.134,steel,0,.901,z+side*.290,.03).name='continuous-slot';
      }
      for(const x of [-30,-25,-20,-15,-10,-5,0,5,10,15,20,25,30]){
        const detent=group(beam,'engraved-slot-detent',x,.915,z);
        axis(detent,.091,.039,baseInk,0,0,-.451);
        axis(detent,.091,.039,baseInk,0,0,.451);
      }
    }
    for(const z of [-1.42,1.42])for(const x of [-30.99,30.99])bolt(beam,x,.839,z,.17);
    const rulerWidth=61.75,rulerY=.061,endInk=new Map(),lowerInk=new Map();
    const lowerY=-.713,lowerDepth=1.82,lowerZ=1.27,lowerFaceOn=.91;
    const upperY=.841,upperDepth=1.02,upperZ=1.27;
    function signed(x){return x<0?'−'+Math.abs(x):x>0?'+'+x:'0';}
    function ruler(back,under=false){return tex(2048,142,(c,w,h)=>{
      c.fillStyle='#e3f0e9';c.fillRect(0,0,w,h);
      c.fillStyle='#deebdf';c.fillRect(0,h*.61,w,h*.39);
      c.strokeStyle='#617e82';c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);
      for(let i=-30;i<=30;i++){
        const u=(i/rulerWidth+.5),X=(back?1-u:u)*w,main=i%10===0,mid=i%5===0;
        // Only 29 texels separate the ±30 ticks from the rim. Keep the
        // sign and both digits over the same physical x, with their own
        // lettering band below each stroke. The wider original marking
        // clipped '+30' to '−30' on the back of the beam.
        const end=Math.abs(i)===30;
        c.fillStyle=i===0?'#9c4c37':'#406467';c.fillRect(X-(main?2.3:1.15),6,main?4.6:2.3,h*(end?.365:main?.47:mid?.32:.18));
        if(end){
          const text=signed(i),baseline=h*.713,width=46;
          writ(c,text,X,baseline,under?72:86,'#244953',width);
          // Front and back use the same font. Keep the real signed text
          // extent (one texel of rounding); do not move the scale itself.
          if(!back){
            const ink=c.measureText?.(text),half=width*rulerWidth/(2*w);
            if(under){
              const glyphBottom=.5-(baseline+finite(ink?.actualBoundingBoxDescent,h*.24)+1)/h;
              // The actual terminal tick begins at texel row 6. Keep both
              // it and the complete signed ink as one physical datum.
              const px=rulerWidth/w,physicalZ=row=>lowerZ+(.5-row/h)*lowerDepth;
              const condense=Math.min(1,width/Math.max(1,finite(ink?.width,width)));
              const left=clamp(finite(ink?.actualBoundingBoxLeft,width/2)*condense+1,0,width/2+1)*px,
                right=clamp(finite(ink?.actualBoundingBoxRight,width/2)*condense+1,0,width/2+1)*px;
              const low=lowerZ+glyphBottom*lowerDepth,high=physicalZ(6);
              // Test the signed text and the narrow witness separately.
              // The empty corners between their two outlines aren't ink.
              const regions=[[-left,right,low,physicalZ(baseline-finite(ink?.actualBoundingBoxAscent,h*.24)-1)],
                [-2.3*px,2.3*px,physicalZ(6+h*.365),high]];
              lowerInk.set(i,{half,low,high,regions});
            }else{
              const centre=rulerY+.5-baseline/h;
              endInk.set(i,{half,low:centre-(finite(ink?.actualBoundingBoxDescent,h*.24)+1)/h,
                high:centre+(finite(ink?.actualBoundingBoxAscent,h*.24)+1)/h});
            }
          }
        }else if(main)writ(c,signed(i),X,h*.75,under?70:53,i===0?'#9c4c37':'#244953',116);
      }
    });}
    for(const s of [-1,1]){
      const m=flat('#fff',{map:ruler(s<0)}),plate=plane(beam,rulerWidth,1.00,m,0,rulerY,s*3.351);plate.name=s>0?'engraved-front-scale':'engraved-reverse-scale';plate.rotation.y=s<0?PI:0;
      for(const x of [-30,0,30]){
        const d=group(beam,'mark-'+x,x,0,s*3.359);d.userData={xCm:x};
        // Stop the metal index at the bottom of each terminal stroke.
        block(d,.026,x===0?BEAM_H*.70:.330,.018,x===0?brass:graphite,0,x===0?.009:.320,0).name='measuring-witness';
      }
    }
    // Both vertical gauges are edge-on at the bottom pole. Give the same
    // signed x datum a real lower face; no camera-facing label or new datum.
    const lowerMap=ruler(false,true);
    const underGauge=plane(beam,rulerWidth,lowerDepth,flat('#fff',{map:lowerMap}),0,lowerY,lowerZ);
    underGauge.name='engraved-under-scale';underGauge.rotation.x=HALF;
    // Both side rulers disappear at the overhead study view. Inlay the
    // same signed world x on the clear flats between the three rails;
    // facing the other edge reverses the artwork, not the scale itself.
    for(const sign of [1,-1]){
      const m=flat('#fff',{map:sign>0?lowerMap:ruler(true,true)});
      const gauge=plane(beam,rulerWidth,upperDepth,m,0,upperY,sign*upperZ);
      gauge.rotation.x=-HALF;if(sign<0)gauge.rotateZ(PI);
      gauge.name=sign>0?'engraved-upper-near-scale':'engraved-upper-far-scale';
    }
    const topShape=keep(new T.LatheGeometry([[0,0],[.81,0],[.965,.04],[1,.12],[1,.87],[.946,.97],[.81,1],[0,1]].map(p=>new T.Vector2(...p)),64));
    // Print both labels onto the parallel barrel of the weight, not onto
    // tangent plates floating over its curved edges. Match the body's 64
    // angular facets and use one geometry for all six sides.
    const barrelPrint=keep(new T.CylinderGeometry(1,1,.674,24,1,true,-3*PI/8,3*PI/4));
    const weighBox={};
    for(const [id,look] of Object.entries(INPUTS)){
      const g=group(fixtures,'load-'+id,0,0,look.z),swatch=alloy(look.hue,.26),colored=alloy(look.tone,.31);
      const hanger=group(g,'scaled-hanger-'+id);
      const seat=group(hanger,'carriage-on-slot-rails',0,.165,0);
      const collar=block(seat,1.20,.40,1.50,swatch,0,BEAM_Y+.995,0,.134);collar.name='carriage-grip-'+id;
      block(seat,.835,.30,.91,colored,0,BEAM_Y+1.225,0,.099);
      for(const z of [-.42,.42])bolt(seat,0,BEAM_Y+1.224,z,.122);
      block(hanger,.421,2.113,.338,steel,0,BEAM_Y-.0735,0,.071).name='sliding-hanger-stem';
      ring(hanger,.37,.091,swatch,0,BEAM_Y-1.47,0,HALF).name='hanging-eye-'+id;
      // Shape the bow through the open weight eye. Its upper surface
      // carries the eye on the gravity line rather than on the stem.
      roundWire(hanger,[[0,BEAM_Y-1.77,.02],[0,12.40,-.21],[0,11.66,-.28],
        [0,11.49,-.135],[0,11.480,0],[0,11.496,.145],[0,11.59,.321],[0,11.83,.28]],.103,steel,'actual-weight-hook');
      const mass=group(g,'mass-'+id,0,LOAD_TOP,0),massTop=mesh(mass,topShape,swatch);massTop.name='physical-mass-'+id;
      const topCap=axis(mass,.619,.213,colored,0,0,0);
      // Seat the eye's threaded shank in its lower metal, not halfway
      // through the aperture where it would cross the hook.
      axis(mass,.136,.520,steel,0,.205,0);ring(mass,.305,.08,steel,0,.781,0).name='weight-eye-'+id;
      const canv=tex(320,156),label=flat('#fff',{map:canv});
      const planes=[];
      for(const s of [-1,1]){
        const d=mesh(mass,barrelPrint,label,0,-.53,0);d.rotation.y=s<0?PI:0;planes.push(d);d.name='weight-numberplate';
      }
      const arrow=group(g,'weight-vector-'+id,0,LOAD_TOP,0),shaft=mesh(arrow,rod,swatch),head=mesh(arrow,cone,swatch);
      shaft.name='weight-arrow-shaft';head.name='weight-arrow-tip';head.rotation.z=PI;let last=null;
      function enable(q,draw){
        g.visible=!!q;if(!q)return;
        g.position.x=q.position;
        const r=.805+.00069*q.mass,H=.94+.00435*q.mass;
        mass.visible=q.mass>0;massTop.scale.set(r,H,r);massTop.position.y=-H;topCap.scale.x=topCap.scale.z=r*.72;
        for(const d of planes){d.position.y=-H*.49;d.scale.x=d.scale.z=r+.002;}
        const level=q.mass+':'+q.position;
        if(last!==level){
          last=level;const d=canv.image,c=d.getContext('2d'),w=d.width,h=d.height;
          c.fillStyle='#fff4d8';c.fillRect(0,0,w,h);c.strokeStyle=look.hue;c.lineWidth=8;c.strokeRect(5,5,w-10,h-10);
          writ(c,look.name,w*.25,h*.53,72,look.hue,w*.20);c.fillStyle='#bfbaa2';c.fillRect(w*.37,22,2,h-44);
          writ(c,shortMass(q.mass)+'g',w*.681,h*.53,61,'#284b50',w*.53);canv.needsUpdate=true;
        }
        const length=q.weight*FORCE_SCALE,point=Math.min(.83,length*.26),wide=Math.min(.42,length*.18),sth=Math.min(.103,length*.05);
        arrow.visible=draw&&length>0;
        // Continue down the load's true line of action from just beyond
        // its bottom. A side-offset glyph could run into its own cone or
        // through a neighbour when X is shared by multiple carriages.
        arrow.position.y=LOAD_TOP-H-.045;
        shaft.position.y=-(length-point)*.5;shaft.scale.set(sth,length-point,sth);
        head.position.y=-length+point*.5;head.scale.set(wide,point,wide);
        g.userData={id,position:q.position,mass:q.mass,weight:q.weight,torque:q.torque,slotZ:look.z};
        arrow.userData={weight:q.weight,axis:'-y',worldX:q.position,displayLengthCm:length,measurementGlyph:true};
      }
      weighBox[id]={g,hanger,collar,mass,arrow,enable};
    }
    let w=1,h=1,dpr=0,dead=false,drawn=false,snapshot=null,drawing=false,massFrame=null;
    const a=new T.Vector3(),b=new T.Vector3(),cc=new T.Vector3(),target=[0,7.87,0],ray=new T.Raycaster(),pnt=new T.Vector2();
    function lowerPair(id,x,m){
      const {g,collar}=weighBox[id],ink=lowerInk.get(x);
      let left=Infinity,right=-Infinity,low=Infinity,high=-Infinity;
      function see(x,y,z){
        const u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13];
        left=Math.min(left,u);right=Math.max(right,u);low=Math.min(low,v);high=Math.max(high,v);
      }
      collar.updateWorldMatrix(true,false);
      const attr=collar.geometry.attributes.position;
      for(let i=0;i<attr.count;i++){
        a.fromBufferAttribute(attr,i).applyMatrix4(collar.matrixWorld);
        // Fit the settled grasp, not the position of a later live drag.
        see(a.x+x-g.position.x,a.y,a.z);
      }
      for(const [l,r,b,t] of ink.regions)for(const d of [l,r])for(const z of [b,t])see(x+d,BEAM_Y+lowerY,z);
      return {left,right,low,high};
    }
    function fit(camera,view,inspect,stableOverview=false){
      const aspect=w/h,zoom=clamp(finite(camera?.zoom,1),.71,9);
      if(view==='front'||view==='side'){cam.position.set(0,7.87,83);cam.up.set(0,1,0);}
      else{
        const p=orbit.pose({azimuth:finite(camera?.azimuth,defaultCamera.azimuth),elevation:finite(camera?.elevation,defaultCamera.elevation)},target,83);
        cam.position.set(...p.position);cam.up.set(...p.up);
      }
      cam.lookAt(...target);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements;let l=Infinity,r=-Infinity,bot=Infinity,top=-Infinity;
      function box(xl,xr,y0,y1,z0,z1){
        for(const x of [xl,xr])for(const y of [y0,y1])for(const z of [z0,z1]){
          const p=m[0]*x+m[4]*y+m[8]*z+m[12],q=m[1]*x+m[5]*y+m[9]*z+m[13];
          l=Math.min(l,p);r=Math.max(r,p);bot=Math.min(bot,q);top=Math.max(top,q);
        }
      }
      box(-31.60,31.60,BEAM_Y-1.07,BEAM_Y+.94,-3.58,3.58);
      box(-7.77,7.77,-.29,BEAM_Y+.78,-6.43,6.43);
      for(const x of Object.values(weighBox))if(x.g.visible){
        const X=(camera?.allowCrop&&zoom>1?inspect?.span?.[x.g.userData.id]:null)??x.g.position.x,z=x.g.position.z;
        const travel=stableOverview===true&&!(camera?.allowCrop===true&&zoom>1),lo=travel?-30:X,hi=travel?30:X;
        box(lo-1.24,hi+1.24,7.3,BEAM_Y+1.57,z-1.28,z+1.28);
        if(x.arrow.visible)box(lo-.44,hi+.44,x.arrow.position.y-x.arrow.userData.displayLengthCm, x.arrow.position.y,z+x.arrow.position.z-.46,z+x.arrow.position.z+.46);
      }
      let x0=(l+r)*.5,y0=(bot+top)*.5,detail=0,preferX,preferY;
      const lowerRelease=camera?.allowCrop===true&&zoom>1&&Number.isFinite(inspect?.lowerAfter)&&
        weighBox[inspect.id]?.g.visible&&lowerInk.has(inspect.x)&&-m[6]>=lowerFaceOn;
      // Zoom around an actual tick and the carriage on the same vertical.
      // Do not retarget when merely moving that carriage during a drag.
      if(camera?.allowCrop===true&&zoom>1&&inspect&&weighBox[inspect.id]?.g.visible){
        // Bound the actual 1.2 x .4 x 1.5 grip and the signed engraving
        // band. Interpolate through grazing views (no face-swap camera pop).
        // Keep the pre-release frame until the exact bottom geometry
        // says how much translation, if any, is actually necessary.
        const anchor=lowerRelease?inspect.lowerAfter:inspect.x,z=INPUTS[inspect.id].z,side=clamp(m[10]/.16,-1,1);
        const under=clamp(-m[6],0,1)*(1-Math.abs(side));
        const upperBlend=clamp((m[6]-.74)/.20,0,1),above=upperBlend*upperBlend*(3-2*upperBlend);
        const face=(1-above)*(3.351*side+lowerZ*under)+above*(z<0?-upperZ:upperZ);
        const u=clamp(zoom-1,0,1),follow=u*(2-u);
        // A zero-arm close-up needs the real near brass cap as well as
        // the grip. Fade across the half-width of the pivot sight + grip.
        // The last explicit frame fixes the envelope through each slide.
        const arm=inspect.span?.[inspect.id]??anchor,atPivot=clamp((.54+.60-Math.abs(arm))/.60,0,1);
        // Pitch past the bottom pole can make a vertical face's normal
        // change sign while the underside is still almost square to view.
        // Near the terminal scale, follow the actual engraved lower face
        // and real grip rather than that side's approximate label band.
        const stop=anchor<0?-30:30,terminal=lowerInk.get(stop),fade=t=>t*t*(3-2*t);
        // The last five-centimetre major intervals are the lower end
        // close-up. Hold its actual terminal tick and slide path together
        // in a fixed frame (even when the active grip moves to the stop).
        const lastGap=5,entry=Math.sign(stop)*clamp(Math.abs(arm),30-lastGap,30);
        // Use the frozen frame anchor only. A released x at the stop must
        // not silently enable an end close-up (and shrink the already-fitted ruler).
        const bottom=terminal?fade(clamp((-m[6]-.74)/(lowerFaceOn-.74),0,1))*
          fade(clamp((Math.abs(arm)-(30-lastGap-.8))/1.6,0,1)):0;
        // Only the nearer cap is required head-on. Bring the other into
        // frame as their depth separation drops below the slot spread;
        // looking exactly along the beam needs both, with no centre jump.
        const depth=clamp(2*bearingZ*Math.abs(m[10])/(INPUTS.a.z-INPUTS.b.z),0,1);
        const both=1-depth*depth*(3-2*depth);
        function range(i,x=anchor){
          const grip=m[i]*x+m[i+4]*(BEAM_Y+1.16)+m[i+8]*z+m[i+12];
          const markY=BEAM_Y+(-.15-.56*under)*(1-above)+upperY*above;
          const mark=m[i]*x+m[i+4]*markY+m[i+8]*face+m[i+12];
          const handle=.6*Math.abs(m[i])+.2*Math.abs(m[i+4])+.75*Math.abs(m[i+8]);
          const label=.76*Math.abs(m[i])+.24*(1-above)*Math.abs(m[i+4])+
            (.91*under*(1-above)+upperDepth*.5*above)*Math.abs(m[i+8]);
          let low=Math.min(grip-handle,mark-label),high=Math.max(grip+handle,mark+label);
          if(bottom>0){
            const lower=m[i]*stop+m[i+4]*(BEAM_Y+lowerY)+m[i+8]*(terminal.low+terminal.high)/2+m[i+12];
            const extent=Math.abs(m[i])*terminal.half+Math.abs(m[i+8])*(terminal.high-terminal.low)/2;
            const startGrip=grip+m[i]*(entry-x),stopGrip=grip+m[i]*(stop-x);
            low+=bottom*(Math.min(startGrip-handle,stopGrip-handle,lower-extent)-low);
            high+=bottom*(Math.max(startGrip+handle,stopGrip+handle,lower+extent)-high);
          }
          if(atPivot>0){
            const axis=m[i]*(x-arm)+m[i+4]*BEAM_Y+m[i+12],offset=m[i+8]*bearingZ*(m[10]<0?-1:1);
            const rim=bearingRadius*Math.hypot(m[i],m[i+4])+Math.abs(m[i+8])*bearingDepth/2;
            const nearLow=Math.min(low,axis,axis+offset-rim),nearHigh=Math.max(high,axis,axis+offset+rim);
            low+=atPivot*(nearLow+both*Math.min(0,axis-offset-rim-nearLow)-low);
            high+=atPivot*(nearHigh+both*Math.max(0,axis-offset+rim-nearHigh)-high);
          }
          return {mid:(low+high)*.5,half:(high-low)*.52};
        }
        const sx=range(0),sy=range(1);
        if(lowerRelease){
          preferX=x0+(range(0,inspect.x).mid-x0)*follow;
          preferY=y0+(range(1,inspect.x).mid-y0)*follow;
        }
        x0+=(sx.mid-x0)*follow;y0+=(sy.mid-y0)*follow;
        detail=Math.max(sx.half/aspect,sy.half);
      }
      const base=Math.max(((r-l)*.5+2.15)/aspect,(top-bot)*.5+2.22,7.6),safe=Math.max(((r-l)*.5+.42)/aspect,(top-bot)*.5+.50,5.2),
        // Spread the available close-up travel across the controls. No dead
        // wheel/button steps beyond the last complete tick + grip framing.
        limit=detail>0?clamp(base/detail,2,9):9,
        magnification=zoom>2?2+(zoom-2)*(limit-2)/7:zoom;
      let fr=camera?.allowCrop===true?base/magnification:Math.max(safe,base/zoom);
      if(lowerRelease){
        const f=lowerPair(inspect.id,inspect.x,m);
        const needed=Math.max((f.right-f.left)/(2*aspect),(f.high-f.low)/2);
        // Never zoom merely to move a complete physical packet. If the
        // two solids really exceed the frame at this scale, shrink only
        // enough to fit both, with a minimal anti-aliasing safety margin.
        if(needed>fr+1e-8)fr=needed*1.012;
        const closest=(prior,min,max,half)=>{
          const pad=Math.max(0,Math.min(half*.008,half-(max-min)*.5));
          return clamp(prior,max-half+pad,min+half-pad);
        };
        x0=closest(preferX,f.left,f.right,fr*aspect);
        y0=closest(preferY,f.low,f.high,fr);
      }
      cc.set(m[0]*x0+m[1]*y0,m[4]*x0+m[5]*y0,m[8]*x0+m[9]*y0);cam.position.add(cc);
      cam.updateMatrixWorld(true);cam.getWorldDirection(a);for(const h of faces)h.visible=a.y<-.045;
      cam.top=fr;cam.bottom=-fr;cam.right=fr*aspect;cam.left=-fr*aspect;cam.updateProjectionMatrix();return base/fr;
    }
    function render(o={}){
      if(dead||!o.solution?.ok)return;
      const X=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,Y=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const s=Math.min(root.devicePixelRatio||1,X>=870?1.42:1.62);
      if(X!==w||Y!==h||s!==dpr){w=X;h=Y;dpr=s;renderer.setPixelRatio(s);renderer.setSize(w,h,false);}
      const q=o.solution,force=o.showForces===true;
      if(snapshot!==q||drawing!==force){
        for(const [id,g] of Object.entries(weighBox))g.enable(q.loads[id],force);
        beam.userData={isLevel:true,angle:0,pivot:[0,BEAM_Y,0],cmPerUnit:1,levelSnapshot:true};
        scene.userData={model:'horizontal-instantaneous',noFinalAngle:true,noSimulation:true,pivotX:0,unit:'cm',net:q.net,sign:q.sign};
        snapshot=q;drawing=force;
      }
      const magnification=fit(o.camera,o.view,o.inspect,o.stableOverview),before=renderer.info?.render?.frame;
      massFrame=null;renderer.render(scene,cam);drawn=true;
      const surface=massSurface();
      if(surface&&Number.isFinite(before)&&surface.frame>before)
        massFrame={surface,solution:q,eye:cam.matrixWorld.clone(),lens:cam.projectionMatrix.clone()};
      return magnification;
    }
    function projectLoad(id){
      const g=weighBox[id];if(!g?.g.visible||dead||!drawn)return null;
      g.collar.getWorldPosition(a).project(cam);
      return{ x:(a.x+1)*w*.5,y:(1-a.y)*h*.5 };
    }
    function lowerTerminal(id){
      return !dead&&drawn&&weighBox[id]?.g.visible&&lowerInk.has(weighBox[id].g.position.x)&&
        -cam.matrixWorldInverse.elements[6]>=lowerFaceOn;
    }
    function atEdge(id){
      // The real metal grip and half a centimetre of travel on either side.
      // Only turn the page on release, never during a captured movement.
      const mesh=weighBox[id]?.collar;
      if(!mesh||dead||!drawn)return false;
      const m=cam.matrixWorldInverse.elements;
      const x=weighBox[id].g.position.x,underside=lowerInk.get(x),ink=endInk.get(x);
      const lowerStop=lowerTerminal(id);
      // At a hard lower stop there is no further outward grip travel.
      // Judge real hardware, not the optional half-centimetre reserve.
      const dx=lowerStop?0:.5*Math.abs(m[0])/cam.right,dy=lowerStop?0:.5*Math.abs(m[1])/cam.top;
      // The rounded corners are not metal. An enclosing cuboid would
      // unnecessarily snap a short precision drag back to the centre.
      const attr=mesh.geometry.attributes.position;
      const matrix=new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(mesh.matrixWorld);
      for(let i=0;i<attr.count;i++){
        a.fromBufferAttribute(attr,i).applyMatrix4(matrix);
        if(lowerStop?Math.abs(a.x)>1+1e-9||Math.abs(a.y)>1+1e-9:
           Math.abs(a.x)+dx>=1||Math.abs(a.y)+dy>=1)return true;
      }
      // At a physical stop the handle may fit while the signed end
      // number on the opposite rail is still cut off by the frame.
      if(lowerStop){
        for(const [a0,a1,z0,z1] of underside.regions)for(const d of [a0,a1])for(const z of [z0,z1]){
          a.set(x+d,BEAM_Y+lowerY,z).project(cam);
          if(Math.abs(a.x)>1+1e-9||Math.abs(a.y)>1+1e-9)return true;
        }
        return false;
      }
      if(ink&&Math.abs(m[10])>=.16){
        const face=Math.sign(m[10])*3.351;
        for(const d of [-ink.half,ink.half])for(const y of [ink.low,ink.high]){
          a.set(x+d,BEAM_Y+y,face).project(cam);
          if(Math.abs(a.x)>=1||Math.abs(a.y)>=1)return true;
        }
      }
      return false;
    }
    function rayLoad(clientX,clientY,r,massOnly=false){
      ray.setFromCamera(pnt.set((clientX-r.left)*2/r.width-1,1-(clientY-r.top)*2/r.height),cam);
      let glyphOnly=false;
      for(const {object} of ray.intersectObject(rig,true)){
        if(object.material.transparent||massOnly&&object.material.visible===false)continue;
        let shown=true,glyph=false,load=null,mass=null;
        for(let g=object;g;g=g.parent){
          if(!g.visible){shown=false;break;}
          glyph||=g.userData.measurementGlyph===true;
          if(g===weighBox.a.g||g===weighBox.b.g||g===weighBox.c.g)load=g.userData.id;
          if(massOnly)for(const id of ['a','b','c'])if(g===weighBox[id].mass)mass=id;
        }
        if(!shown)continue;
        // A drawn force describes the load; it is not a part of the rig.
        // Continue to the first actual surface, but don't borrow a nearby
        // grip's touch envelope through a glyph with nothing behind it.
        if(glyph){glyphOnly=true;continue;}
        if(massOnly&&object.material.colorWrite===false)return false;
        return (massOnly?mass:load)??false;
      }
      return glyphOnly?false:null;
    }
    // This separate short-tap lease only locates the existing mass input.
    // It is never a position drag, measurement or notebook authorization.
    // Keep the original pick() proximity envelope out of this operation.
    function massSurface(withRect=false){
      const r=withRect?canvas.getBoundingClientRect?.():null,report=renderer.info?.render,
        native=renderer.isWebGLRenderer===true||typeof renderer.getContext==='function',
        gl=native?renderer.getContext?.():null;
      if(dead||root.document?.hidden||(withRect&&(!r||![r.left,r.top,r.width,r.height].every(Number.isFinite)||
         !(r.width>0&&r.height>0)))||canvas.clientWidth!==w||canvas.clientHeight!==h||
         !Number.isFinite(report?.frame)||!(report?.triangles>0)||
         (native&&(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||
           !(gl.drawingBufferWidth>0&&gl.drawingBufferHeight>0))))return null;
      return {gl,frame:report.frame,rect:r&&{left:r.left,top:r.top,width:r.width,height:r.height},
        width:canvas.width,height:canvas.height,dpr:root.devicePixelRatio};
    }
    function beginMassEdit(x,y){
      const receipt=massFrame,first=massSurface(true);
      const valid=()=>{
        const s=massSurface(true),p=receipt?.surface;
        return !!(drawn&&receipt===massFrame&&receipt?.solution===snapshot&&s&&p&&first&&
          s.gl===p.gl&&s.frame===p.frame&&s.width===p.width&&s.height===p.height&&s.dpr===p.dpr&&
          ['left','top','width','height'].every(k=>s.rect[k]===first.rect[k])&&
          receipt.eye.equals(cam.matrixWorld)&&receipt.lens.equals(cam.projectionMatrix));
      };
      const at=(u,v)=>{
        if(!valid()||!Number.isFinite(u)||!Number.isFinite(v))return null;
        const r=first.rect;
        return u>=r.left&&u<=r.left+r.width&&v>=r.top&&v<=r.top+r.height?rayLoad(u,v,r,true):null;
      };
      const id=at(x,y);
      return id&&snapshot.loads[id]?.mass>0?{id,valid,hit:(u,v)=>at(u,v)===id}:null;
    }
    function pick(clientX,clientY){
      if(dead||!drawn)return null;
      const r=canvas.getBoundingClientRect?.();if(!r?.width||!r?.height||clientX<r.left||clientX>r.left+r.width||clientY<r.top||clientY>r.top+r.height)return null;
      const direct=rayLoad(clientX,clientY,r);if(direct!==null)return direct||null;
      // A 34px touch envelope is granted only around an actually visible
      // carriage. It cannot select a hidden weight through the beam or stand.
      const near=[];
      for(const id of ['a','b','c']){
        const p=projectLoad(id);if(!p||p.x<0||p.y<0||p.x>=w||p.y>=h)continue;
        const x=r.left+p.x*r.width/w,y=r.top+p.y*r.height/h,d=Math.hypot(clientX-x,clientY-y);
        if(d<=17)near.push({id,x,y,d});
      }
      near.sort((a,b)=>a.d-b.d);
      return near.find(p=>rayLoad(p.x,p.y,r)===p.id)?.id??null;
    }
    function horizontalDelta(x0,y0,x1,y1){
      const r=canvas.getBoundingClientRect?.();if(!drawn||dead||!r?.width||!r?.height)return null;
      a.set(0,BEAM_Y,0).project(cam);b.set(1,BEAM_Y,0).project(cam);
      const dx=(b.x-a.x)*r.width*.5,dy=(a.y-b.y)*r.height*.5,N=dx*dx+dy*dy;
      if(N<1.25**2)return null;
      return ((x1-x0)*dx+(y1-y0)*dy)/N;
    }
    function destroy(){if(dead)return;dead=true;keepSet.forEach(a=>a.dispose());keepSet.clear();scene.clear();renderer.dispose();if(canvas.style)canvas.style.background=original||'';}
    return Object.freeze({render,pick,projectLoad,horizontalDelta,atEdge,lowerTerminal,beginMassEdit,destroy});
  }
  const NS='http://www.w3.org/2000/svg',font='system-ui, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x])),n=x=>Number(x.toFixed(9));
  const at=(k,v)=>` ${k}="${esc(v)}"`;
  function evidence(host,o={}){
    if(!host||typeof host!=='object')return null;
    const q=o.solution??o.live,ww=host.clientWidth||host.parentElement?.clientWidth,mobile=typeof o.compact==='boolean'?o.compact:ww>0&&ww<540,
      W=mobile?414:788,H=mobile?319:328,L=mobile?32:59,R=W-L,Y=70,
      u=(R-L)/60,X=t=>L+(t+30)*u,show=o.showForces===true;
    // A shared, fixed ruler across trials: 0–10 N maps to 0–55 viewBox units.
    // Even the third arrow stops above the footer at the full model range.
    const scale=5.5;
    function txt(x,y,s,a={},h='#355b61',fs=mobile?13.2:16.2){return `<text x="${n(x)}" y="${n(y)}" text-anchor="${a.anchor||'middle'}" font-size="${fs}" font-weight="${a.weight||670}" fill="${h}"${a.data||''}>${esc(s)}</text>`;}
    function line(x,y,x2,y2,c='#729491',w=1.2,data=''){return `<line x1="${n(x)}" y1="${n(y)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${data}/>`;}
    let m=`<rect x="1" y="1" width="${W-2}" height="${H-2}" rx="${mobile?13:16}" fill="#f6faef" stroke="#dce9de"/>`;
    if(q?.ok){
      m+=txt(L,29,'正视：支点与挂点共用同一 x 轴',{anchor:'start'},'#264f55',mobile?17.4:22.0);
      m+=line(L,Y,R,Y,'#57838b',3.8,at('data-lever-scale','cm')+at('data-pixel-per-cm',u));
      for(let i=-30;i<=30;i+=5){
        const p=X(i);m+=line(p,Y-5,p,Y+7,i===0?'#96553c':'#507c80',i%10===0?1.53:1.02,at('data-tick-cm',i));
        if(i%10===0)m+=txt(p,Y-10,i>0?'+'+i:i,{},'#486d6b',mobile?13.2:15.0);
      }
      m+=`<path data-pivot="true" data-world-x="0" d="M${n(X(0))} ${Y+4}l-7 10h14Z" fill="#b18456"/>`;
      m+=txt(R,Y+25,'cm',{anchor:'end'},'#526d68',mobile?12:15);
      for(const [i,a] of options(q).entries()){
        const p=INPUTS[a.id];if(!p)continue;
        const yy=116+i*58,px=X(a.position),unit=a.weight*scale,
          right=px<=W*.5,offset=mobile?10:18,lx=px+(right?offset:-offset),textAnchor=right?'start':'end';
        m+=`<g data-load="${a.id}" data-world-x="${a.position}" data-mass-g="${a.mass}">`;
        m+=line(px,Y,px,yy,p.hue,1.02,at('stroke-dasharray','3 4'));
        m+=`<circle data-anchor="${a.id}" cx="${n(px)}" cy="${yy}" r="${mobile?4.1:5.4}" fill="#fff8e0" stroke="${p.hue}" stroke-width="2.2"/>`;
        m+=txt(lx,yy+(mobile?4:5),`${p.name} · ${shortMass(a.mass)} g`,{anchor:textAnchor},p.hue,mobile?14.5:17);
        if(show&&unit>0){
          const end=yy+unit,sh=Math.min(2.35,unit*.12),hw=Math.min(5.6,unit*.22),hh=Math.min(9,unit*.35),start=yy;
          const points=[[px-sh,start],[px+sh,start],[px+sh,end-hh],[px+hw,end-hh],[px,end],[px-hw,end-hh],[px-sh,end-hh]].map(([x,y])=>`${n(x)},${n(y)}`).join(' ');
          m+=`<polygon data-force="${a.id}" data-force-n="${a.weight}" data-start-y="${start}" data-tip-y="${n(end)}" data-x="${n(px)}" data-px-per-n="${scale}" points="${points}" fill="${p.hue}"/>`;
          const nn=a.weight>0&&a.weight<.001?'<0.001':String(Number(a.weight.toPrecision(5)));
          m+=txt(lx,yy+(mobile?22:24),`↓ ${nn} N`,{anchor:textAnchor},p.hue,mobile?12.3:14.4);
        }
        m+='</g>';
      }
      m+=txt(W*.5,H-12,show?'力箭共尺；竖向错开只标注，不移动挂点':'竖向错开只用于标注，不移动挂点',{weight:620},'#557472',mobile?12.5:15.3);
    }else m+=txt(W*.5,H*.5,'请应用有效的挂点与质量');
    const a={viewBox:`0 0 ${W} ${H}`,preserveAspectRatio:'xMidYMid meet','font-family':font,role:'img','aria-label':'杠杆正视图。右方为正，支点在零厘米，砝码挂点保持实际位置。'},
      svg=String(host.tagName||host.nodeName||'').toLowerCase()==='svg'||host.namespaceURI===NS;
    if(svg){for(const [k,v] of Object.entries(a))host.setAttribute?.(k,v);host.innerHTML=m;}
    else host.innerHTML=`<svg xmlns="${NS}"${Object.entries(a).map(([x,v])=>at(x,v)).join('')}>${m}</svg>`;
    return{unit:u,compact:mobile};
  }
  return Object.freeze({create,renderEvidence:evidence,defaultCamera});
});
