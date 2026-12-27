/* Native local sensor sampling/receipt tabletop, derived from exact v645
 * sensor-stage.js SHA256 8665e530be3aff01228faa0310a988695a6bbb62ec0be691b7a21dff71fefff1.
 * No renderer, orbit, network, electrical schematic, or independent clock. */
(function(root){'use strict';
  const IDS = Object.freeze(['A', 'B', 'C']);
  const DEFAULT = Object.freeze({ azimuth: 343, elevation: 25, zoom: 1 });
  const COLORS = Object.freeze([
    { dark: 0x287568, mid: 0x529580, light: 0xf1f9e9, ink: '#20594c', rgb: '#398771' },
    { dark: 0xbb572f, mid: 0xd58257, light: 0xfff5e7, ink: '#843f28', rgb: '#bc603a' },
    { dark: 0x425993, mid: 0x7586ba, light: 0xf1f2ff, ink: '#354672', rgb: '#5267a4' }
  ]);
  const START = Object.freeze([-3.22, -0.57, 2.08]);
  const DOCK = Object.freeze([4.96, 6.47, 7.98]);
  const HOME_Z = 1.65, HOME_Y = .40;
  const PORT = Object.freeze([4.23, .77, .06]);
  const finite = (v, fallback) => Number.isFinite(v) ? v : fallback;
  const bound = (v, a, b) => Math.min(b, Math.max(a, v));
  const kind = id => IDS.includes(id) ? id : null;
  const known = x => x && kind(x.id) && Number.isFinite(x.value) && Number.isFinite(x.sampledAt);
  const unit = rec => typeof rec?.unit === 'string' ? rec.unit : '';
  const sampleMap = rows => new Map((Array.isArray(rows) ? rows : []).filter(known).map(x => [x.id, x]));
  const idSet = rows => new Set((Array.isArray(rows) ? rows : []).map(kind).filter(Boolean));
  const format = rec => known(rec) ? rec.value.toFixed(1) + ' ' + unit(rec) : '—';
  const active = node => { for (let n = node; n; n = n.parent) if (!n.visible) return false; return true; };

  function build(T,parent,{core,makeCanvas=()=>root.document?.createElement?.('canvas')}={}){
    if(!T||!parent||!core?.model)return null;
    const scene=new T.Group();parent.add(scene);scene.name='native local sample tabletop';
    const disposable = new Set();
    const material = (color, p = {}) => {
      const m = new T.MeshStandardMaterial({ color, roughness: .4, metalness: .12, ...p });
      disposable.add(m); return m;
    };
    const group = (name, par, xyz) => {
      const n = new T.Group(); n.name = name;
      if (xyz) n.position.set(...xyz);
      par.add(n); return n;
    };
    const mesh = (name, par, geometry, mat, pos) => {
      const m = new T.Mesh(geometry, mat); m.name = name;
      if (pos) m.position.set(...pos);
      par.add(m); disposable.add(geometry); return m;
    };
    const rounded = new Map();
    function roundedShape(w, h, r) {
      const shape = new T.Shape(), x = -w / 2, y = -h / 2;
      r = Math.min(r, w * .49, h * .49);
      shape.moveTo(x + r, y); shape.lineTo(x + w - r, y);
      shape.quadraticCurveTo(x + w, y, x + w, y + r);
      shape.lineTo(x + w, y + h - r); shape.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
      shape.lineTo(x+r,y+h); shape.quadraticCurveTo(x,y+h,x,y+h-r);
      shape.lineTo(x,y+r); shape.quadraticCurveTo(x,y,x+r,y);
      return shape;
    }
    function bodyGeom(w,h,d,r) {
      const key=[w,h,d,r].join(',');
      let g=rounded.get(key);
      if (g) return g;
      const b = Math.min(r * .27, d * .23, h * .18, w * .1);
      g = new T.ExtrudeGeometry(roundedShape(w-2*b,h-2*b,r-b),{
        depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:7,steps:1
      });
      g.translate(0,0,-(d-2*b)/2);
      rounded.set(key,g);
      return g;
    }
    const box = (name,p,w,h,d,r,mat,x,y,z) => mesh(name,p,bodyGeom(w,h,d,r),mat,[x,y,z]);
    function tube(name,p,r,l,mat,x,y,z,seg=32) {
      return mesh(name,p,new T.CylinderGeometry(r,r,l,seg,1,false),mat,[x,y,z]);
    }
    function link(name,p,a,b,r,mat) {
      const va=new T.Vector3(...a), vb=new T.Vector3(...b), d=vb.clone().sub(va);
      const m=tube(name,p,r,d.length(),mat,...va.clone().lerp(vb,.5).toArray(),16);
      m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());
      return m;
    }
    const ceramic=material(0xf5eddf,{roughness:.42,metalness:.05});
    const softWhite=material(0xf6f3e8,{roughness:.43,metalness:.02});
    const frame=material(0x9db8ac,{roughness:.42,metalness:.32});
    const silver=material(0xc5cfc1,{roughness:.33,metalness:.54});
    const steel=material(0x849d92,{roughness:.32,metalness:.39});
    const warm=material(0xa4744b,{roughness:.36,metalness:.34});
    const skirting=material(0x647b72,{roughness:.61,metalness:.12});
    const rubber=material(0x435c56,{roughness:.68,metalness:.02});
    const ink=material(0x243d36,{roughness:.54,metalness:.05});
    const displayShade=material(0x2d5147,{roughness:.38,metalness:.2});
    const glassHint=material(0x7aa18c,{roughness:.26,metalness:.26});
    const probeAccent=material(0x7f9d4d,{roughness:.42,metalness:.24});
    const lampOff=material(0x718879,{roughness:.55,metalness:.06});
    const lampOn=material(0x98bd62,{roughness:.33,metalness:.05,emissive:0x294219,emissiveIntensity:.35});
    const station = group('sensor-model',scene);
    const bench=group('sensor-open-bench',station);
    // Open truss, not a depthless card. Its central apertures expose the underside from below.
    for (const z of [-2.69,2.69]) {
      box('bench-long-rail',bench,17.76,.36,.28,.15,ceramic,0,-.18,z);
      box('bench-inlaid-trim',bench,17.33,.072,.055,.029,warm,0,-.097,z + (z<0?-.147:.147));
    }
    for (const x of [-8.72,8.72]) box('bench-end-rail',bench,.35,.36,5.56,.15,ceramic,x,-.18,0);
    const rearBeam=box('bench-internal-support',bench,17.22,.174,.25,.081,frame,0,-.17,-1.05);
    box('bench-internal-support',bench,17.22,.174,.25,.081,frame,0,-.17,1.05);
    const under=new Map();
    for (const x of [-7.88,-4.92,4.28,8.01])
      under.set(x,box('bench-under-brace',bench,.22,.155,5.10,.07,frame,x,-.21,0));
    const cornerSeats=[];
    for (const x of [-8.24,8.24]) for (const z of [-2.31,2.31]) {
      const foot=box('bench-rubber-foot',bench,.52,.34,.58,.145,rubber,x,-.47,z);
      const bolt=tube('bench-fastener',bench,.083,.066,silver,x,.015,z);
      cornerSeats.push({foot,bolt,x,z});
    }
    const tray=group('sensor-sample-rack',station);
    const sampleBed=box('sample-rack-bed',tray,7.70,.19,1.74,.093,ceramic,-.57,.04,HOME_Z);
    const recvTray=group('sensor-received-rack',station);
    // Keep the original .135 contact deck at the same height; the
    // underside clears the solid frame end rail rather than cutting it.
    const receivedBed=box('receiver-rack-bed',recvTray,4.92,.125,1.74,.093,ceramic,6.47,.0725,HOME_Z);
    function seat(x, target, i) {
      box('packet-bracket-'+IDS[i],target,1.40,.134,1.53,.065,skirting,x,.135,HOME_Z);
      // Preserve contact beneath the packet but leave clearance beside its metal case.
      for (const z of [HOME_Z-.75,HOME_Z+.75]) box('packet-bay-rim',target,1.36,.073,.072,.035,silver,x,.207,z);
      for (const dx of [-.678,.678]) box('packet-bay-rail',target,.079,.107,1.21,.048,silver,x+dx,.215,HOME_Z);
    }
    START.forEach((x,i)=>seat(x,tray,i));
    DOCK.forEach((x,i)=>seat(x,recvTray,i));
    const rail=group('sensor-transit-rail',station);
    const slotL=-5.27,slotR=4.53,slotW=slotR-slotL,slotMid=(slotL+slotR)/2,slotZ=.06;
    const chaseBed=box('data-chase',rail,slotW,.16,.78,.076,ceramic,slotMid,.015,slotZ);
    box('data-chase-groove',rail,slotW-.18,.041,.334,.018,skirting,slotMid,.102,slotZ);
    for (const z of [slotZ-.24,slotZ+.24])
      box('data-chase-bronze',rail,slotW-.20,.042,.051,.020,warm,slotMid,.119,z);
    // The six original marks sit on low, dark inclined seats inside
    // the same groove. Thin silver ribs read as a true chevron from the
    // low teaching seat as well as above; their supports stay under the
    // original packet clearance and do not encode another transport state.
    const cueY=z=>.135+.178*bound((slotZ+.163-z)/.326,0,1);
    const cueSeat=new T.BoxGeometry(.72,.1,.326);
    const cueVertices=cueSeat.attributes.position;
    for(let j=0;j<cueVertices.count;j++){
      const z=cueVertices.getZ(j);
      cueVertices.setY(j,cueVertices.getY(j)<0?.119:cueY(z+slotZ));
    }
    cueVertices.needsUpdate=true;cueSeat.computeVertexNormals();cueSeat.computeBoundingBox();
    for (const x of [-3.97,-2.65,-1.33,-.01,1.31,2.63]) {
      const foot=mesh('grounded rail direction seat',rail,cueSeat,skirting,[x,0,slotZ]);
      const a=slotZ-.121,b=slotZ+.121,t=slotZ,r=.034;
      link('signal-right-chevron',rail,[x-.29,cueY(a)+.014,a],[x+.26,cueY(t)+.014,t],r,silver);
      link('signal-right-chevron',rail,[x+.26,cueY(t)+.014,t],[x-.29,cueY(b)+.014,b],r,silver);
    }
    const source=group('sensor-source',station,[-6.72,0,-.70]);
    source.userData.kind='simulated-temperature-sensor';
    const probeBed=box('probe-pedestal',source,3.63,.27,2.36,.132,ceramic,0,.11,0);
    for (const x of [-1.34,1.34]) box('probe-pedestal-shoe',source,.40,.15,1.59,.074,steel,x,.276,0);
    box('sensor-back-guard',source,2.73,1.82,1.76,.256,probeAccent,0,1.17,-.255);
    box('sensor-shell',source,2.78,1.83,1.56,.30,softWhite,0,1.19,.087);
    box('sensor-face-bezel',source,1.96,.86,.095,.20,displayShade,0,1.33,.903);
    box('sensor-face-window',source,1.74,.65,.031,.16,glassHint,0,1.33,.955);
    // Simple relief of a thermometric bulb, not an electrified meter or a fictional sample.
    const bulb=tube('probe-glyph-bulb',source,.117,.040,softWhite,-.24,1.225,.988,24);
    bulb.rotation.x=Math.PI/2;
    box('probe-glyph-stem',source,.098,.32,.040,.046,softWhite,-.24,1.405,.988);
    for (const x of [.105,.324,.543]) box('probe-signal-notch',source,.105,.091,.021,.036,silver,x,1.33,.982);
    for (const x of [-1.10,1.10]) for (const y of [.66,1.72]) {
      const screw=tube('probe-shell-fastener',source,.067,.032,steel,x,y,.885,16); screw.rotation.x=Math.PI/2;
    }
    for (let j=0;j<4;j++) box('probe-rear-vent',source,.94,.058,.027,.026,rubber,.19,1.09+j*.135,-1.146);
    tube('sensor-stem-seat',source,.30,.18,silver,-.62,2.155,-.08);
    tube('sensor-stem-grip',source,.183,.69,steel,-.62,2.53,-.08);
    tube('sensor-steel-probe',source,.116,1.29,silver,-.62,3.44,-.08,36);
    mesh('sensor-probe-tip',source,new T.SphereGeometry(.116,24,12),silver,[-.62,4.083,-.08]);
    for (const y of [2.266,2.34,2.414]) tube('probe-grip-ring',source,.193,.035,rubber,-.62,y,-.08);
    box('sensor-feed-block',source,.43,.41,.81,.155,steel,1.48,.47,.76);

    const receive=group('sensor-receiver',station,[6.43,0,-1.40]);
    receive.userData.kind='simulated-packet-receiver';
    const receiverBed=box('receiver-pedestal',receive,4.78,.284,2.13,.139,ceramic,0,.122,-.06);
    for (const x of [-1.53,1.53]){
      box('receiver-shoe',receive,.45,.19,1.42,.082,frame,x,.314,-.10);
      box('receiver-braced-stand',receive,.31,1.13,.75,.15,steel,x,.88,-.15);
    }
    const receiverHead=group('receiver-tilted-housing',receive,[0,2.45,-.01]);
    receiverHead.rotation.x=-.15;
    box('receiver-rear-enclosure',receiverHead,4.43,2.67,.62,.29,frame,0,0,-.14);
    box('receiver-front-enclosure',receiverHead,4.43,2.67,.31,.28,softWhite,0,0,.224);
    box('receiver-screen-gasket',receiverHead,3.98,2.01,.097,.18,displayShade,0,.093,.399);
    box('receiver-screen-inset',receiverHead,3.77,1.80,.041,.145,ink,0,.092,.450);
    box('receiver-side-button',receiverHead,.21,.46,.24,.096,steel,2.208,-.24,-.02);
    for (const x of [-1.70,-1.46,-1.22,-.98,-.74,-.50,-.26,-.02]) {
      box('receiver-rear-seam-vent',receiverHead,.145,.066,.035,.028,rubber,x,-.55,-.468);
    }
    for (const x of [-1.84,1.84]) for(const y of [-.925,.926]) {
      const screw=tube('receiver-rear-fastener',receiverHead,.067,.031,silver,x,y,-.47,18); screw.rotation.x=Math.PI/2;
    }
    const screenLamp=tube('receiver-physical-indicator',receiverHead,.067,.025,lampOff,1.61,-1.085,.393,24);
    screenLamp.rotation.x=Math.PI/2;
    // The rail feeds a bracket openly set forward of the monitor; no package travels through a screen.
    const gate=group('sensor-input-bracket',station,[PORT[0],0,PORT[2]]);
    for (const z of [-.49,.49]) box('receiver-inlet-jaw',gate,.449,.48,.16,.079,silver,0,.32,z);
    box('receiver-inlet-apron',gate,1.17,.13,.92,.063,frame,.29,.123,0);

    // These chassis are above an open truss, not the tabletop plane.
    // Machined feet transfer their load to actual beam surfaces. Use the
    // original housings and beams as the vertical datums for each seat.
    function supportFoot(id,bed,beam,x,z){
      bed.geometry.computeBoundingBox();beam.geometry.computeBoundingBox();
      const parent=bed.parent,lo=beam.position.y+beam.geometry.boundingBox.max.y,
        hi=parent.position.y+bed.position.y+bed.geometry.boundingBox.min.y;
      if(!(hi>lo))return;
      box('sensor-supported-'+id,parent,beam===rearBeam?.246:.174,hi-lo,.218,.031,steel,
        x-parent.position.x,(lo+hi)*.5-parent.position.y,z-parent.position.z);
    }
    // Three noncollinear support points for the offset source and four
    // under the wide receiver. The guide lands on two crossmembers.
    supportFoot('probe-aft-low',probeBed,under.get(-7.88),-7.88,-1.50);
    supportFoot('probe-aft-high',probeBed,under.get(-7.88),-7.88,.11);
    supportFoot('probe-inboard',probeBed,rearBeam,-5.31,rearBeam.position.z);
    for(const [x,side] of [[4.28,'left'],[8.01,'right']]){
      supportFoot('receiver-'+side+'-back',receiverBed,under.get(x),x,-2.00);
      supportFoot('receiver-'+side+'-front',receiverBed,under.get(x),x,-.78);
    }
    supportFoot('guide-source',chaseBed,under.get(-4.92),-4.92,slotZ);
    supportFoot('guide-receiver',chaseBed,under.get(4.28),4.28,slotZ);
    // Carry both card racks at four actual feet. The sender's ties reach
    // the inner and outer front rails; the received rack uses its nearby
    // existing crossmembers. These parts stop beneath the packet seats.
    for(const [x,side] of [[-3.22,'left'],[2.08,'right']]){
      const tie=box('sample-rack '+side+' cross tie',bench,.22,.155,1.62,.069,frame,x,-.21,1.84);
      for(const [z,leg] of [[1.36,'inner'],[2.24,'outer']])
        supportFoot('sample-rack-'+side+'-'+leg,sampleBed,tie,x,z);
    }
    for(const [x,side] of [[4.28,'left'],[8.01,'right']])
      for(const [z,leg] of [[1.36,'inner'],[2.24,'outer']])
        supportFoot('received-rack-'+side+'-'+leg,receivedBed,under.get(x),x,z);

    // Integral open metal saddles carry the original corner fastening points.
    // The bottom plates bear on the real rubber soles; two tapered webs rise
    // to a flush upper plate and meet the original long rail's inner side.
    // No plate is laid across an open bay or through an existing crossmember.
    const saddleWebs=new Map();
    receiverBed.geometry.computeBoundingBox();
    for(const {foot,bolt,x,z} of cornerSeats){
      foot.geometry.computeBoundingBox();bolt.geometry.computeBoundingBox();
      const sx=Math.sign(x),sz=Math.sign(z),
        soleTop=foot.position.y+foot.geometry.boundingBox.max.y,
        baseTop=soleTop+.026,boltBottom=bolt.position.y+bolt.geometry.boundingBox.min.y;
      // At the received rear corner the original fixing already reaches into
      // the receiver pedestal. Seat beneath its original lower face rather
      // than putting even a thin new plate through that solid body.
      const upper=sx>0&&sz<0?Math.min(boltBottom,receive.position.y+receiverBed.position.y+receiverBed.geometry.boundingBox.min.y):boltBottom,
        capBottom=upper-.040,railSide=Math.abs(z)-2.55;
      box('sensor corner saddle bottom shoe',bench,.20,.026,.43,.010,frame,x+sx*.015,(soleTop+baseTop)*.5,z);
      box('sensor corner saddle upper seat',bench,.28,.040,.26,.013,silver,x,(capBottom+upper)*.5,z);
      const key=[sz,baseTop,capBottom].join(',');
      let g=saddleWebs.get(key);
      if(!g){
        const shape=new T.Shape(),points=[[-.18,baseTop],[.20,baseTop],[-railSide,-.235],[-railSide,-.095],[.10,capBottom],[-.12,capBottom]];
        points.forEach(([u,v],i)=>i?shape.lineTo(sz*u,v):shape.moveTo(sz*u,v));shape.closePath();
        g=new T.ExtrudeGeometry(shape,{depth:.040,bevelEnabled:false,steps:1,curveSegments:1});
        g.translate(0,0,-.020);g.rotateY(-Math.PI/2);saddleWebs.set(key,g);
      }
      for(const dx of [-.055,.075])mesh('sensor corner saddle tapered web',bench,g,steel,[x+sx*dx,0,z]);
    }

    function printed(name,par,w,h,px,py,pos,tilt=0) {
      const image=makeCanvas?.();
      let ctx=null;
      if (image) { image.width=px;image.height=py;ctx=image.getContext('2d'); }
      let texture=null, mat;
      if (ctx && T.CanvasTexture) {
        texture=new T.CanvasTexture(image);
        texture.colorSpace=T.SRGBColorSpace;
        texture.anisotropy=2;
        disposable.add(texture);
        mat=new T.MeshBasicMaterial({map:texture,color:0xffffff,toneMapped:false});
      } else mat=new T.MeshBasicMaterial({color:0xa5c0aa,toneMapped:false});
      disposable.add(mat);
      const m=mesh(name,par,new T.PlaneGeometry(w,h),mat,pos);
      m.rotation.x=tilt;
      m.userData.printed=true;
      return { mesh:m,ctx,texture, px,py, last:'' };
    }
    const screen=printed('sensor-receiver-screen',receiverHead,3.68,1.69,736,338,[0,.091,.475]);
    // A reading is the face of the existing physical monitor in the same
    // room: neither its material nor the sample state belongs to the camera.
    let readView=null,readKey='';
    function receiverReading({w,h,zones,inside,opaqueRoot}={}){
      const m=screen.mesh;
      if(!m.material?.map||!active(m)||!(w>=320&&h>=380)||!inside||!zones?.length)return null;
      const key=[w,h,...zones.flatMap(({left,right,top,bottom})=>[left,right,top,bottom])].join('|');
      if(key===readKey)return readView;
      readKey=key;readView=null;
      scene.updateWorldMatrix(true,true);
      const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),physical=(x,y)=>m.localToWorld(V(x,y));
      const center=physical(0,0),orientation=m.getWorldQuaternion(new T.Quaternion()),
        normal=V(0,0,1).applyQuaternion(orientation),up=V(0,1,0).applyQuaternion(orientation);
      // Actual world distances are independent of the profile of the browser.
      // This fixes the lens in the student's aisle, clear of the whole table.
      const distance=1.32,eye=center.clone().addScaledVector(normal,distance);
      if(!inside(eye))return null;
      const face=[];
      for(const x of [-1.78,0,1.78])for(const y of [-.79,0,.79])face.push(physical(x,y));
      const frame=[];
      // Original metal enclosure, not a border pasted onto the screen.
      receiverHead.updateWorldMatrix(true,false);
      for(const x of [-2.215,2.215])for(const y of [-1.335,1.335])
        for(const z of [-.45,.48])frame.push(receiverHead.localToWorld(V(x,y,z)));
      const blockers=[],ray=new T.Raycaster(),intersect=V(),nearby=.24;
      const walk=opaqueRoot??scene;
      walk.traverse(o=>{
        if(!o.isMesh||o===m||!active(o)||!o.geometry?.attributes?.position)return;
        const materials=Array.isArray(o.material)?o.material:[o.material];
        if(!materials.some(a=>a&&a.visible!==false&&a.opacity!==0&&a.transparent!==true&&a.depthWrite!==false))return;
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
        const bounds=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
        blockers.push([o,bounds,bounds.distanceToPoint(eye)]);
      });
      // Material batches span several buildings. Their bounding box is
      // only a broad-phase; prove the actual local triangle clearance.
      const tri=new T.Triangle(),nearest=V(),c0=V(),c1=V(),m0=new T.Matrix4();
      let airGap=nearby;
      function nearestTriangles(o,wm){
        const g=o.geometry,p=g.attributes.position,indices=g.index,count=indices?.count??p.count;
        const corner=(i,v)=>v.fromBufferAttribute(p,indices?indices.getX(i):i).applyMatrix4(wm);
        const x=eye.x,y=eye.y,z=eye.z;
        for(let i=0;i+2<count;i+=3){
          const a=corner(i,tri.a),b=corner(i+1,tri.b),c=corner(i+2,tri.c);
          c0.set(Math.min(a.x,b.x,c.x),Math.min(a.y,b.y,c.y),Math.min(a.z,b.z,c.z));
          c1.set(Math.max(a.x,b.x,c.x),Math.max(a.y,b.y,c.y),Math.max(a.z,b.z,c.z));
          if(x<c0.x-airGap||x>c1.x+airGap||y<c0.y-airGap||y>c1.y+airGap||z<c0.z-airGap||z>c1.z+airGap)continue;
          tri.closestPointToPoint(eye,nearest);airGap=Math.min(airGap,nearest.distanceTo(eye));
        }
      }
      for(const [mesh,,d] of blockers){
        if(d>=airGap)continue;
        if(!mesh.isInstancedMesh){nearestTriangles(mesh,mesh.matrixWorld);continue;}
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,m0);m0.premultiply(mesh.matrixWorld);nearestTriangles(mesh,m0);
        }
      }
      for(const p of face){
        ray.set(eye,p.clone().sub(eye).normalize());ray.far=eye.distanceTo(p)+.00005;
        for(const [obj,bounds] of blockers){
          const hit=ray.ray.intersectBox(bounds,intersect);
          if(!hit||hit.distanceTo(eye)>ray.far)continue;
          if(ray.intersectObject(obj,false).some(h=>h.distance<ray.far-.0001))return null;
        }
        if(!ray.intersectObject(m,false).length)return null;
      }
      const measure=(c,points)=>{
        const b={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
        for(const v of points){
          const p=v.clone().project(c),x=(1+p.x)*w*.5,y=(1-p.y)*h*.5;
          if(Math.abs(p.z)>=1)return null;
          b.left=Math.min(b.left,x);b.right=Math.max(b.right,x);
          b.top=Math.min(b.top,y);b.bottom=Math.max(b.bottom,y);
        }
        return b;
      };
      for(const z of zones){
        const ww=z.right-z.left,hh=z.bottom-z.top;
        if(!(ww>=180&&hh>=130))continue;
        const targetX=(z.left+z.right)*.5,targetY=(z.top+z.bottom)*.5;
        // Choose the tightest true perspective that keeps the original
        // chassis and the sample times legible, not just the room outline.
        for(let fov=22;fov<=76;fov+=2){
          const camera=new T.PerspectiveCamera(fov,w/h,.055,120);
          camera.position.copy(eye);camera.up.copy(up);
          camera.lookAt(center);camera.updateMatrixWorld(true);
          camera.setViewOffset(w,h,w*.5-targetX,h*.5-targetY,w,h);
          const clearance=Math.max(...[-1,1].flatMap(x=>[-1,1].map(y=>V(x,y,-1).unproject(camera).distanceTo(eye))));
          if(clearance+.005>=airGap)break;
          const b=measure(camera,frame);
          if(!b||b.left<z.left+3||b.right>z.right-3||b.top<z.top+3||b.bottom>z.bottom-3)continue;
          const pix=measure(camera,face);
          if(!pix||pix.bottom-pix.top<77||pix.right-pix.left<166)break;
          return readView=camera;
        }
      }
      return null;
    }
    const font='"Noto Sans CJK SC","Microsoft YaHei","PingFang SC","Noto Sans SC",Arial,sans-serif';
    function text(c,s,x,y,sz,color,weight=700,align='left',maxWidth) {
      // Stick to the portable CSS font slots. Some device/bitmap engines
      // treat intermediate variable weights as a size and clip the glyph.
      const inkWeight=Math.max(100,Math.min(900,Math.round(weight/100)*100));
      c.textBaseline='alphabetic'; c.textAlign=align; c.fillStyle=color; c.font=inkWeight+' '+sz+'px '+font;
      if (maxWidth) c.fillText(s,x,y,maxWidth); else c.fillText(s,x,y);
    }
    // The sender's original prepared records are already on the packet tops,
    // but those engraved surfaces are nearly tangent at the legal teaching
    // seat. Mount matching physical records on the rear beam, behind (not on)
    // the existing pickable cards and transit corridor. These identify the
    // source slots only; the receiver still starts blank and changes only
    // when the original transport commits an arrival.
    const originPlateBack=rearBeam.position.z,originPlateY=1.72,originPlateHeight=2.38,
      originPlateFloor=originPlateY-originPlateHeight*.5,originFaceInset=-.086;
    rearBeam.geometry.computeBoundingBox();
    const originSupportBase=rearBeam.position.y+rearBeam.geometry.boundingBox.max.y-.0015;
    const originLegTop=originPlateFloor+.047;
    function sourcePlate(id,i){
      const carrier=group('prepared source plate '+id,station,[START[i],0,originPlateBack]);
      for(const x of [-.85,.85]){
        box('prepared source plate '+id+' real support',carrier,.164,originLegTop-originSupportBase,.154,.032,
          steel,x,(originSupportBase+originLegTop)*.5,-.057);
      }
      box('prepared source plate '+id+' porcelain back',carrier,2.395,originPlateHeight,.130,.123,softWhite,0,originPlateY,originFaceInset+.002);
      box('prepared source plate '+id+' bronze inset',carrier,2.307,originPlateHeight-.088,.048,.103,warm,0,originPlateY,originFaceInset+.068);
      return printed('prepared source record '+id,carrier,2.245,originPlateHeight-.159,516,426,[0,originPlateY,originFaceInset+.093]);
    }
    function paintSource(plate,id,col,record,sampled){
      const has=sampled&&known(record);
      const stamp=has?[record.id,record.sampledAt,record.value,unit(record)].join('|'):'unsampled';
      if(plate.last===stamp)return;
      plate.last=stamp;
      plate.mesh.userData.preparedSource=has?
        {id,sampledAt:record.sampledAt,value:record.value,unit:unit(record)}:null;
      const c=plate.ctx;if(!c)return;
      c.fillStyle='#f4f0e3';c.fillRect(0,0,516,426);
      c.fillStyle=col.rgb;c.fillRect(0,0,516,21);
      c.fillStyle=col.ink;c.fillRect(18,32,99,174);
      text(c,id,68,167,147,'#f8f6eb',900,'center',95);
      c.fillStyle='#aab8a7';c.fillRect(24,225,468,5);
      text(c,has?record.sampledAt+' ms':'—',496,188,209,'#213c36',900,'right',364);
      text(c,has?record.value+' '+unit(record):'—',486,394,193,'#24423c',800,'right',454);
      plate.texture.needsUpdate=true;
    }
    function paintScreen(latest,last,received,receipt,arrivalCount) {
      const m=screen.mesh;
      m.userData.latestId=known(latest)?latest.id:null;
      m.userData.lastArrivedId=known(last)?last.id:null;
      m.userData.lastArrivedDuplicate=known(last)&&receipt?.id===last.id&&receipt.duplicate===true;
      m.userData.latest=known(latest)?{id:latest.id,sampledAt:latest.sampledAt,value:latest.value,unit:unit(latest)}:null;
      m.userData.latestValue=known(latest)?latest.value:null;
      m.userData.latestUnit=known(latest)?unit(latest):null;
      m.userData.receivedCount=received;
      // The sample keeps its acquisition time even on a later or repeated delivery.
      // In the hall, the original transport's committed receipt time and count
      // distinguish consecutive arrivals of the same physical packet.
      const arrivalAt=known(last)&&receipt?.id===last.id&&Number.isFinite(receipt.receivedAt)?receipt.receivedAt:null;
      const receipts=Number.isInteger(arrivalCount)&&arrivalCount>=0?arrivalCount:null;
      const sig=[m.userData.latestId,m.userData.latest?.sampledAt,m.userData.latestValue,m.userData.lastArrivedId,last?.sampledAt,last?.value,m.userData.lastArrivedDuplicate,received,arrivalAt,receipts].join('/');
      if (screen.last===sig) return;
      screen.last=sig;
      screenLamp.material=received?lampOn:lampOff;
      const c=screen.ctx;if(!c)return;
      c.fillStyle='#142e2b';c.fillRect(0,0,736,338);
      c.fillStyle='#173a34';c.fillRect(9,9,718,320);
      c.fillStyle='#28574b';c.fillRect(32,31,672,4);
      text(c,'已收最新',43,75,48,'#bad9d0',740,'left',222);
      text(c,'已收 '+received+'/3',393,72,35,'#cce88b',780,'right',148);
      text(c,'采样时间',690,72,39,'#bad9d0',730,'right',190);
      if (known(latest)) {
        const col=COLORS[IDS.indexOf(latest.id)];
        c.fillStyle=col.rgb;c.fillRect(43,94,78,89);
        text(c,latest.id,82,161,63,'#ffffff',800,'center');
        text(c,format(latest),145,160,75,'#f0fff5',750,'left',257);
        text(c,latest.sampledAt+' ms',687,160,82,'#ecfff3',790,'right',278);
      } else {
        text(c,'—',45,161,82,'#e8f8ef',750);
      }
      c.fillStyle='#32735f';c.fillRect(34,191,668,3);
      text(c,'最后到达  '+(known(last)?last.id+(m.userData.lastArrivedDuplicate?' · 重到':''):'—'),45,241,45,'#d1eadd',720,'left',385);
      text(c,'累计 '+(receipts===null?'—':receipts)+' 次',690,241,45,'#cce88b',780,'right',225);
      if(known(last)){
        text(c,format(last),45,315,64,'#d1eadd',750,'left',192);
        text(c,'采样 '+last.sampledAt+'ms',440,313,49,'#ecfff3',790,'right',195);
        text(c,'到达 '+(arrivalAt===null?'—':arrivalAt+'ms'),690,313,49,'#ecfff3',790,'right',225);
      }
      screen.texture.needsUpdate=true;
    }

    const pieces=group('sensor-data-packets',station);
    const packets=IDS.map((id,i)=>{
      const node=group('sensor-packet-'+id,pieces,[START[i],HOME_Y,HOME_Z]);
      node.userData.packetId=id;
      const col=COLORS[i];
      const shell=material(col.mid,{roughness:.38,metalness:.18});
      const spine=material(col.dark,{roughness:.45,metalness:.24});
      const face=material(col.light,{roughness:.46,metalness:.06});
      box('packet-metal-spine',node,1.27,.356,1.40,.15,spine,0,0,0);
      box('packet-beveled-sleeve',node,1.23,.225,1.36,.105,shell,0,.041,0);
      box('packet-top-label-holder',node,1.10,.095,1.18,.046,face,0,.163,0);
      const title=printed('packet-top-label-'+id,node,1.044,1.125,292,316,[0,.214,0],-Math.PI/2);
      // Front letter stays legible during near-horizontal looking. The top label is not a floating HUD.
      const front=printed('packet-face-letter-'+id,node,.429,.192,172,77,[0,.024,.704]);
      if(front.ctx){
        front.ctx.fillStyle=col.ink;front.ctx.fillRect(0,0,172,77);
        text(front.ctx,id,86,60,59,'#ffffff',900,'center');
        front.texture.needsUpdate=true;
      }
      for (const x of [-.374,-.125,.125,.374])
        box('packet-gold-contact',node,.119,.036,.31,.016,warm,x,-.178,-.36);
      // Tactile side identifiers supplement colors and text: 1, 2, and 3 shallow ribs.
      for (let j=0;j<=i;j++)
        box('packet-tactile-rib',node,.052,.135,.122,.023,face,.628,.012,-.41+j*.22);
      return { id,i,node,title,col,originPlate:sourcePlate(id,i) };
    });
    function drawChip(p,rec,sampled,sent,received,inTransit) {
      const m=p.node;
      m.userData.sampled=sampled;m.userData.sent=sent;m.userData.received=received;m.userData.inTransit=inTransit;
      m.userData.sampledAt=sampled&&known(rec)?rec.sampledAt:null;
      m.userData.value=sampled&&known(rec)?rec.value:null;
      m.userData.unit=sampled&&known(rec)?unit(rec):null;
      const stamp=[m.userData.sampledAt,m.userData.value,sampled,sent,received].join('/');
      if(p.title.last===stamp)return;
      p.title.last=stamp;
      const c=p.title.ctx;if(!c)return;
      c.fillStyle='#f4f6ec';c.fillRect(0,0,292,316);
      c.fillStyle=p.col.rgb;c.fillRect(0,0,292,23);
      text(c,p.id,33,131,115,p.col.ink,900);
      c.strokeStyle=p.col.ink;c.fillStyle=p.col.ink;c.lineWidth=10;
      c.beginPath();
      if(p.i===0)c.arc(230,90,24,0,2*Math.PI);
      if(p.i===1){c.moveTo(230,66);c.lineTo(255,89);c.lineTo(230,114);c.lineTo(205,89);c.closePath();}
      if(p.i===2){c.moveTo(230,66);c.lineTo(254,108);c.lineTo(206,108);c.closePath();}
      c.stroke();
      c.fillStyle='#d5dfd3';c.fillRect(32,164,229,4);
      text(c,sampled&&known(rec)?format(rec):'—',31,233,58,p.col.ink,850,'left',231);
      if(sampled&&known(rec))text(c,rec.sampledAt+' ms',34,287,34,p.col.ink,690);
      p.title.texture.needsUpdate=true;
    }

    function animatePacket(packet,motion) {
      const from=START[packet.i], to=DOCK[packet.i], pr=bound(finite(motion.progress,0),0,1),
        settle=.87, carry=.93, key=packet.id;
      if(pr>=settle){
        // Enter the storage bay vertically, already square to its retaining rails.
        const s=(pr-settle)/(1-settle), eased=s*s*(3-2*s);
        packet.node.position.set(to,carry+(HOME_Y-carry)*eased,HOME_Z);
        packet.node.rotation.set(0,0,0);
        return;
      }
      if(!paths.has(key)){
        // A packet travels above the real inlet jaws, not through their metal.
        const pts=[[from,HOME_Y,HOME_Z],[from,.83,1.17],[from,.79,.15],
          [(from+PORT[0])*.5,.91,PORT[2]],[PORT[0]-.62,1.02,PORT[2]],
          [PORT[0],1.06,PORT[2]],[PORT[0]+.57,1.04,.40],
          [to,.99,1.18],[to,carry,HOME_Z]];
        paths.set(key,new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),false,'centripetal'));
      }
      const phase=pr/settle, brake=Math.max(0,(phase-.82)/.18),
        travel=phase<=.82?phase:.82+.18*brake*(1+brake-brake*brake);
      packet.node.position.copy(paths.get(key).getPointAt(travel));
      const roll=Math.sin(travel*Math.PI)*.14;
      packet.node.rotation.set(-roll*.51,roll*.64,roll*.37);
    }
    const paths=new Map();


    const pedestal=group('grounded support for original sensor tabletop',scene);
    const supportGraphite=material(0x34464a,{roughness:.78,metalness:.17});
    const supportFinish=material(0xafb7b2,{roughness:.74,metalness:.04});
    const supportPads=material(0x4c5659,{roughness:.88,metalness:.04});
    for(const x of [-1.19,1.19])for(const z of [-.252,.252]){
      box('floor seated bench rubber pad',pedestal,.177,.044,.129,.012,supportPads,x,.022,z);
      box('graphite bench support',pedestal,.142,.739,.115,.012,supportGraphite,x,.4135,z);
    }
    for(const z of [-.25,.25])box('front or rear actual beneath tabletop brace',pedestal,2.59,.105,.088,.013,supportGraphite,0,.7415,z);
    box('grounded matte porcelain tabletop',pedestal,2.74,.05,.825,.012,supportFinish,0,.801,0);
    station.position.y=.826+.64*.14;
    station.scale.setScalar(.14);
    const anchor=group('native sensor center teacher anchor',scene,[0,1.15,0]);
    const packetMesh=packets.flatMap(({node})=>{const r=[];node.traverse(o=>{if(o.isMesh)r.push(o);});return r;});
    // Animated parts cannot be baked into the static scenery batch.
    scene.traverse(o=>{if(o.isMesh)o.userData.keepInstanceTransform=true;});
    let current=null,activeView=true,disposed=false,proved=null,transit=null;
    const ticketShape=t=>Object.isFrozen(t)&&IDS.includes(t?.id)&&typeof t.duplicate==='boolean'&&
      Number.isSafeInteger(t.generation)&&t.generation>0;
    const locals=new T.Matrix4(),vertex=new T.Vector3();
    function extent(o){
      o.updateWorldMatrix(true,false);
      locals.multiplyMatrices(station.matrixWorld.clone().invert(),o.matrixWorld);
      const v=o.geometry.attributes.position,box=new T.Box3();
      for(let i=0;i<v.count;i++)box.expandByPoint(vertex.fromBufferAttribute(v,i).applyMatrix4(locals));
      return box;
    }
    const docks=packets.map(p=>{
      const x=DOCK[p.i], deck=recvTray.getObjectByName('packet-bracket-'+p.id),
        lips=recvTray.children.filter(o=>o.name==='packet-bay-rim'&&Math.abs(o.position.x-x)<1e-9),
        rails=recvTray.children.filter(o=>o.name==='packet-bay-rail'&&Math.abs(o.position.x-x)<.70),
        feet=p.node.children.filter(o=>o.name==='packet-gold-contact');
      return {deck,lips,rails,feet};
    });
    function seatCard(p){
      const dk=docks[p.i];p.node.rotation.set(0,0,0);
      p.node.position.set(DOCK[p.i],HOME_Y,HOME_Z);
      station.updateWorldMatrix(true,true);
      const floor=extent(dk.deck).max.y,offset=Math.min(...dk.feet.map(o=>extent(o).min.y))-floor;
      p.node.position.y-=offset;
      p.node.updateWorldMatrix(true,true);
    }
    function correctDock(p){
      const d=docks[p.i],n=p.node,e=2e-6;
      if(!active(n)||d.feet.length!==4||d.lips.length!==2||d.rails.length!==2||
       Math.abs(n.position.x-DOCK[p.i])>e||Math.abs(n.position.z-HOME_Z)>e||
       Math.max(...[n.rotation.x,n.rotation.y,n.rotation.z].map(Math.abs))>e)return false;
      station.updateWorldMatrix(true,true);
      const floor=extent(d.deck);
      for(const o of d.feet){
        const b=extent(o);
        if(Math.abs(b.min.y-floor.max.y)>e||b.min.x<floor.min.x-e||b.max.x>floor.max.x+e||
            b.min.z<floor.min.z-e||b.max.z>floor.max.z+e)return false;
      }
      // The solid card must actually sit inside its own authored bay.
      // Bottom gold pads can touch the bracket but nothing overlaps side rails.
      const collision=[...d.lips,...d.rails].map(extent);
      const overlaps=(a,b)=>['x','y','z'].every(k=>Math.min(a.max[k],b.max[k])-Math.max(a.min[k],b.min[k])>e);
      const b=p.node.children.filter(m=>m.isMesh&&!m.userData.printed).map(extent);
      return b.every(a=>collision.every(z=>!overlaps(a,z)));
    }
    function prepareSeat(ticket,{reducedMotion=false}={}){
      if(disposed||!activeView||!current||!ticketShape(ticket)||proved&&proved.ticket!==ticket)return false;
      const p=packets.find(v=>v.id===ticket.id);
      if(ticket.duplicate){
        if(!current.received.includes(ticket.id)||!correctDock(p))return false;
      }else{
        const ready=transit?.ticket===ticket&&transit.state===current&&transit.progress===1;
        if(!current.pending.includes(ticket.id)||!current.sent.includes(ticket.id)||!current.sampled.includes(ticket.id)||
            current.received.includes(ticket.id)||(!ready&&reducedMotion!==true))return false;
        const state={position:p.node.position.clone(),rotation:p.node.rotation.clone()};
        seatCard(p);
        if(!correctDock(p)){p.node.position.copy(state.position);p.node.rotation.copy(state.rotation);return false;}
      }
      proved={ticket,state:current};
      // No receiver state, screen, history, or duplicated card is changed here.
      return true;
    }
    function isSeated(ticket){return proved?.ticket===ticket&&proved.state===current&&correctDock(packets.find(p=>p.id===ticket.id));}
    function update(snapshot,{motion:supplied}={}){
      const q=core.model(snapshot?.solution??snapshot);
      if(disposed||!q)return false;
      proved=null;transit=null;
      current=q;
      const sampled=idSet(q.sampled),sent=idSet(q.sent),received=idSet(q.received),pending=idSet(q.pending);
      const data=sampleMap(core.SAMPLES);
      const motion=supplied??snapshot?.motion;
      source.userData.sampledIds=Array.from(sampled);source.userData.sentIds=Array.from(sent);
      receive.userData.receivedIds=Array.from(received);
      paintScreen(q.latest,q.lastArrived,received.size,q.lastReceipt,Array.isArray(q.deliveries)?q.deliveries.length:null);
      for(const p of packets){
        const have=received.has(p.id);
        const moving=motion?.id===p.id&&motion.duplicate!==true&&motion.preCommit===true&&
         Number.isFinite(motion.progress)&&motion.progress>=0&&motion.progress<=1&&
         sampled.has(p.id)&&sent.has(p.id)&&pending.has(p.id)&&!have;
        const prepared=data.get(p.id),hasSample=sampled.has(p.id);
        drawChip(p,prepared,hasSample,sent.has(p.id),have,moving);
        paintSource(p.originPlate,p.id,p.col,prepared,hasSample);
        // Pre-commit card is still visibly above the authored dock.
        if(moving){
          animatePacket(p,{...motion,progress:Math.min(.99,motion.progress)});
          if(ticketShape(motion.ticket)&&motion.ticket.id===p.id&&!motion.ticket.duplicate)
            transit={ticket:motion.ticket,state:q,progress:motion.progress};
        }else if(have)seatCard(p);
        else{p.node.position.set(START[p.i],HOME_Y,HOME_Z);p.node.rotation.set(0,0,0);}
      }
      return true;
    }
    function pickPacket(ray,{opaqueRoots=[]}={}){
      if(disposed||!current||!activeView||!ray?.ray)return null;
      scene.updateWorldMatrix(true,true);
      const h=ray.intersectObjects(packetMesh,false).find(q=>active(q.object));
      if(!h)return null;
      const blockers=new Set();
      for(const p of [scene,...opaqueRoots])p?.traverse(o=>{
        if(o.isMesh&&!packetMesh.includes(o)&&active(o)&&(Array.isArray(o.material)?o.material:[o.material])
            .some(m=>m&&m.transparent!==true&&m.depthWrite!==false&&m.visible!==false))blockers.add(o);
      });
      if(ray.intersectObjects([...blockers],false).some(q=>q.distance<h.distance-.0004))return null;
      for(let o=h.object;o;o=o.parent)if(o.userData.packetId){return o.userData.inTransit?null:o.userData.packetId;}
      return null;
    }
    function setVisible(on){if(disposed)return;scene.visible=activeView=on===true;}
    function dispose(){if(disposed)return;disposed=true;scene.removeFromParent();for(const o of disposable)o.dispose();disposable.clear();}
    return {root:scene,station,anchor,update,pickables:packetMesh,pickPacket,setVisible,dispose,prepareSeat,isSeated,receiverReading,
      getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),view:()=>({state:current,packets:packets.map(p=>p.node),screen:screen.mesh,source,receive,pedestal,
        dockBounds:id=>{const d=docks[IDS.indexOf(id)];return d?{deck:extent(d.deck),rails:d.rails.map(extent),lips:d.lips.map(extent),feet:d.feet.map(extent)}:null;}})};
  }
  root.ScienceLiveSensorStage=Object.freeze({build});
})(globalThis);
