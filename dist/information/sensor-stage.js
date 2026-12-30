/* Physical reading station for the virtual three-packet lesson; no clock or model of its own. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.SensorSampleStage = factory(root);
})(typeof globalThis === 'object' ? globalThis : this, function (root) {
  'use strict';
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
  const CONTACTS=Object.freeze([-.374,-.125,.125,.374]),CONTACT_Z=-.36;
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

  function create(canvas, opts = {}) {
    const T = opts.THREE || root.THREE;
    const orbit = opts.orbit || root.BuoyancyOrbit;
    const core = opts.core || root.SampleFreshnessCore;
    if (!T?.WebGLRenderer || !orbit?.pose || !canvas?.getBoundingClientRect) return null;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'default' });
    } catch (_) { return null; }
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    const scene = new T.Scene();
    scene.name = 'sensor-station';
    scene.background = new T.Color(0xf5faf5);
    const cam = new T.OrthographicCamera(-10, 10, 6, -6, .1, 180);
    cam.name = 'sensor-orbital-camera';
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
    scene.add(new T.HemisphereLight(0xfffaf1,0xb9d4c9,2.03));
    function dl(color,intensity,x,y,z){
      const l=new T.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);
    }
    dl(0xfff2d8,2.56,-4,10,8);
    dl(0xe5fffa,1.18,7,4,-6);
    dl(0xe2fffd,.45,0,-7,2);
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
    // Seat each fastener on the actual long rail, rather than in the
    // open truss aperture. The broad rubber foot is slightly inset so it
    // receives the underside of the same rail without widening the bench.
    for (const x of [-8.24,8.24]) for (const z of [-2.69,2.69]) {
      box('bench-rubber-foot',bench,.52,.34,.58,.145,rubber,x,-.47,z-Math.sign(z)*.12);
      tube('bench-fastener',bench,.083,.066,silver,x,.015,z);
    }
    const tray=group('sensor-sample-rack',station);
    const sampleBed=box('sample-rack-bed',tray,7.70,.19,1.74,.093,ceramic,-.57,.04,HOME_Z);
    const recvTray=group('sensor-received-rack',station);
    // Keep the original .135 contact deck at the same height; the
    // underside clears the solid frame end rail rather than cutting it.
    const receivedBed=box('receiver-rack-bed',recvTray,4.92,.125,1.74,.093,ceramic,6.47,.0725,HOME_Z);
    const dockSignal=material(0xf3a923,{roughness:.32,metalness:.08,emissive:0xbf710d,emissiveIntensity:.28});
    const dockDark=material(0x59695e,{roughness:.42,metalness:.18});
    const receiverGuides=[];
    // Mating gold pads sit in the actual six card bays. One shared small
    // chamfered geometry: a low exposed contact, not a new packet target.
    const contactPad=new T.ExtrudeGeometry(roundedShape(.138,.318,.008),{
      depth:.010,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,
      bevelSegments:1,curveSegments:2,steps:1
    });
    contactPad.translate(0,0,-.005);contactPad.rotateX(-Math.PI/2);
    function seat(x, target, i) {
      box('packet-bracket-'+IDS[i],target,1.40,.134,1.53,.065,skirting,x,.135,HOME_Z);
      for(const dx of CONTACTS)
        mesh('packet-bay-contact-'+IDS[i],target,contactPad,warm,[x+dx,.203,HOME_Z+CONTACT_Z]);
      // Preserve contact beneath the packet but leave clearance beside its metal case.
      const edges=[];
      for (const z of [HOME_Z-.75,HOME_Z+.75]) edges.push(box('packet-bay-rim',target,1.36,.073,.072,.035,silver,x,.207,z));
      for (const dx of [-.678,.678]) edges.push(box('packet-bay-rail',target,.079,.107,1.21,.048,silver,x+dx,.215,HOME_Z));
      if(target===recvTray){
        // A shallow wedge on the receiver tray's real front ledge. Its pointed
        // end faces this bay, not the arrival lane. The three quiet housings
        // remain on the rack when the display is empty. No new hit surface above
        // any card, no floating UI, no simulated measurement.
        let geo=receiverGuides[0]?.lens.geometry;
        if(!geo){
          const poly=[
            [-.35,0,.072],[.35,0,.072],[.074,0,-.067],[-.074,0,-.067],
            [-.35,.034,.072],[.35,.034,.072],[.074,.114,-.067],[-.074,.114,-.067]
          ];
          const triangles=[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],
            [2,3,7],[2,7,6],[3,0,4],[3,4,7]];
          geo=new T.BufferGeometry();
          geo.setAttribute('position',new T.Float32BufferAttribute(triangles.flatMap(f=>f.flatMap(k=>poly[k])),3));
          geo.computeVertexNormals();
        }
        const mount=[x,.134,HOME_Z+.857];
        mesh('receiver-current-bezel-'+IDS[i],target,geo,rubber,mount);
        // The lens inset follows the slope of the matte bezel. Its upper face
        // is .008 above the seat; the dark border stays legible in daylight.
        const lens=mesh('receiver-current-index-'+IDS[i],target,geo,dockDark,[x,.134+.0246,mount[2]]);
        lens.scale.set(.80,.78,.78);
        receiverGuides.push({lens,edges,id:IDS[i]});
      }
    }
    START.forEach((x,i)=>seat(x,tray,i));
    DOCK.forEach((x,i)=>seat(x,recvTray,i));
    const rail=group('sensor-transit-rail',station);
    const slotL=-5.27,slotR=4.53,slotW=slotR-slotL,slotMid=(slotL+slotR)/2,slotZ=.06;
    const chaseBed=box('data-chase',rail,slotW,.16,.78,.076,ceramic,slotMid,.015,slotZ);
    box('data-chase-groove',rail,slotW-.18,.041,.334,.018,skirting,slotMid,.102,slotZ);
    for (const z of [slotZ-.24,slotZ+.24])
      box('data-chase-bronze',rail,slotW-.20,.042,.051,.020,warm,slotMid,.119,z);
    for (const x of [-3.97,-2.65,-1.33,-.01,1.31,2.63]) {
      // Keep both arms legible on the real dark groove at the original
      // low front view. The relief still seats within the groove, not on
      // its bronze sides, and the same packet path crosses above it.
      link('signal-right-chevron',rail,[x-.17,.142,slotZ-.126],[x+.13,.142,slotZ],.036,silver);
      link('signal-right-chevron',rail,[x+.13,.142,slotZ],[x-.17,.142,slotZ+.126],.036,silver);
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

    const document = canvas.ownerDocument || root.document;
    function printed(name,par,w,h,px,py,pos,tilt=0) {
      const image=document?.createElement?.('canvas');
      let ctx=null;
      if (image) { image.width=px;image.height=py;ctx=image.getContext('2d'); }
      let texture=null, mat;
      if (ctx && T.CanvasTexture) {
        texture=new T.CanvasTexture(image);
        texture.colorSpace=T.SRGBColorSpace;
        texture.anisotropy=Math.min(6,renderer.capabilities?.getMaxAnisotropy?.()||1);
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
    const font='ui-sans-serif,system-ui,"Noto Sans SC","Microsoft YaHei",sans-serif';
    const cjkFont='"Microsoft YaHei","Noto Sans CJK SC","Noto Sans SC","PingFang SC",sans-serif';
    function text(c,s,x,y,sz,color,weight=700,align='left',maxWidth) {
      c.save();
      c.textBaseline='alphabetic';c.textAlign=align;c.fillStyle=color;
      // Canonical CSS weight buckets work even in offline Canvas
      // implementations which misread a non-hundred weight as the pixel size.
      const nativeWeight=Math.min(900,Math.max(100,Math.round(weight/100)*100));
      c.font=nativeWeight+' '+sz+'px '+(/[㐀-鿿]/u.test(s)?cjkFont:font);
      // Keep the authored digit height. Fit actual ink only if too wide;
      // never pass an optional width to a native backend that may enlarge
      // the text or scale its height, clipping the scientific readout.
      if(Number.isFinite(maxWidth)&&maxWidth>0){
        const m=c.measureText(s),span=Math.max(1,m.width||0,
          (m.actualBoundingBoxLeft||0)+(m.actualBoundingBoxRight||0));
        c.translate(x,y);c.scale(Math.min(1,maxWidth/span),1);c.fillText(s,0,0);
      }else c.fillText(s,x,y);
      c.restore();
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
      // A repeated packet ID is not a repeated receipt: sample time, last
      // delivery time and total receipts are separate Core values. Include
      // the latter two in the physical LCD stamp so each committed receipt
      // changes the visible instrument even when the source reading is held.
      const lastTime=known(last)&&receipt?.id===last.id&&Number.isFinite(receipt.receivedAt)?receipt.receivedAt:null;
      const receipts=Number.isInteger(arrivalCount)&&arrivalCount>=0?arrivalCount:null;
      const sig=[m.userData.latestId,m.userData.latest?.sampledAt,m.userData.latestValue,m.userData.lastArrivedId,m.userData.lastArrivedDuplicate,received,lastTime,receipts].join('/');
      if (screen.last===sig) return;
      screen.last=sig;
      screenLamp.material=received?lampOn:lampOff;
      const c=screen.ctx;if(!c)return;
      c.fillStyle='#142e2b';c.fillRect(0,0,736,338);
      c.fillStyle='#173a34';c.fillRect(9,9,718,320);
      c.fillStyle='#28574b';c.fillRect(32,20,672,4);
      // Align the two clocks. The existing tally fits beside the temperature,
      // leaving both times full height even on the oblique receiver view.
      text(c,'最新采样',32,83,50,'#bad9d0',700);
      text(c,known(latest)?latest.sampledAt+' ms':'—',704,83,62,'#d1eadd',700,'right',250);
      if (known(latest)) {
        const col=COLORS[IDS.indexOf(latest.id)];
        c.fillStyle=col.rgb;c.fillRect(32,111,78,90);
        text(c,latest.id,71,177,64,'#ffffff',800,'center');
        text(c,format(latest),126,183,94,'#f0fff5',750,'left',336);
      } else {
        text(c,'—',32,187,91,'#e8f8ef',750);
      }
      c.fillStyle='#32735f';c.fillRect(34,226,668,3);
      text(c,'最后到达  '+(known(last)?last.id+(m.userData.lastArrivedDuplicate?' · 重到':''):'—'),32,294,48,'#d1eadd',700,'left',402);
      text(c,lastTime===null?'—':lastTime+' ms',704,296,62,'#d1eadd',700,'right',250);
      text(c,received+'/3 包 · '+(receipts===null?'—':receipts)+' 次',704,170,43,'#cce88b',800,'right',225);
      screen.texture.needsUpdate=true;
    }

    // Print the existing packet ID onto its actual rear cap as well. No
    // extra plane, label hit area or change to the pickable case geometry.
    let rearSpineGeom=null;
    function printRear(body,front,spine,col) {
      if(!front.texture||!front.ctx?.canvas||!T.CanvasTexture)return;
      const image=document?.createElement?.('canvas');
      if(!image)return;
      image.width=512;image.height=144;
      const c=image.getContext('2d');if(!c?.drawImage)return;
      if(!rearSpineGeom){
        const g=body.geometry.clone(),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
        if(g.index||!p||!n||!uv||p.count%3){g.dispose();return;}
        let cap=0;
        g.clearGroups();
        for(let i=0;i<p.count;i+=3){
          const rear=[i,i+1,i+2].every(j=>Math.abs(p.getZ(j)+.70)<1e-6&&n.getZ(j)<-.99);
          if(rear){
            cap+=3;
            for(let j=i;j<i+3;j++)uv.setXY(j,.5-p.getX(j)/1.27,.5+p.getY(j)/.356);
          }
          const m=rear?1:0,last=g.groups.at(-1);
          if(last?.materialIndex===m)last.count+=3;
          else g.addGroup(i,3,m);
        }
        // A different authored case must not silently receive a misplaced print.
        if(cap!==90){g.dispose();return;}
        uv.needsUpdate=true;
        rearSpineGeom=g;disposable.add(g);
      }
      c.fillStyle='#'+col.dark.toString(16).padStart(6,'0');
      c.fillRect(0,0,512,144);
      c.drawImage(front.ctx.canvas,170,24);
      const texture=new T.CanvasTexture(image);
      texture.colorSpace=T.SRGBColorSpace;
      texture.anisotropy=Math.min(6,renderer.capabilities?.getMaxAnisotropy?.()||1);
      const back=spine.clone();back.color.set(0xffffff);back.map=texture;
      disposable.add(texture);disposable.add(back);
      body.geometry=rearSpineGeom;body.material=[spine,back];
    }

    const pieces=group('sensor-data-packets',station);
    const packets=IDS.map((id,i)=>{
      const node=group('sensor-packet-'+id,pieces,[START[i],HOME_Y,HOME_Z]);
      node.userData.packetId=id;
      const col=COLORS[i];
      const shell=material(col.mid,{roughness:.38,metalness:.18});
      const spine=material(col.dark,{roughness:.45,metalness:.24});
      const face=material(col.light,{roughness:.46,metalness:.06});
      const body=box('packet-metal-spine',node,1.27,.356,1.40,.15,spine,0,0,0);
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
      printRear(body,front,spine,col);
      for (const x of CONTACTS)
        box('packet-gold-contact',node,.119,.036,.31,.016,warm,x,-.178,CONTACT_Z);
      // Tactile side identifiers supplement colors and text: 1, 2, and 3 shallow ribs.
      for (let j=0;j<=i;j++)
        box('packet-tactile-rib',node,.052,.135,.122,.023,face,.628,.012,-.41+j*.22);
      return { id,i,node,title,col };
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
      c.fillStyle='#d5dfd3';c.fillRect(32,145,229,4);
      text(c,sampled&&known(rec)?format(rec):'—',27,220,80,p.col.ink,850,'left',238);
      if(sampled&&known(rec))text(c,rec.sampledAt+' ms',27,296,80,p.col.ink,690,'left',238);
      p.title.texture.needsUpdate=true;
    }

    // A soft, non-occluding contact shadow, not enclosing actual hardware from beneath.
    let shadow;
    if (document?.createElement && T.CanvasTexture) {
      const s=document.createElement('canvas');s.width=s.height=128;
      const c=s.getContext('2d');
      if(c?.createRadialGradient){
        const g=c.createRadialGradient(64,64,12,64,64,64);
        g.addColorStop(0,'rgba(49,70,53,.25)');g.addColorStop(.68,'rgba(57,77,62,.12)');g.addColorStop(1,'rgba(55,73,60,0)');
        c.fillStyle=g;c.fillRect(0,0,128,128);
        const tex=new T.CanvasTexture(s);tex.colorSpace=T.SRGBColorSpace;disposable.add(tex);
        const sm=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false});disposable.add(sm);
        shadow=mesh('sensor-soft-shadow',scene,new T.PlaneGeometry(19.8,6.91),sm,[0,-.65,0]);
        shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-5;
      }
    }
    station.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(station);
    bounds.expandByPoint(new T.Vector3(8.66,1.08,2.42)); // both receive rack extremes also fit
    const center=bounds.getCenter(new T.Vector3());
    const sourceBounds=new T.Box3().setFromObject(tray);
    for(const p of packets)sourceBounds.expandByObject(p.node);
    const sourceCenter=sourceBounds.getCenter(new T.Vector3()),sourceCorners=[];
    for(const x of [sourceBounds.min.x,sourceBounds.max.x])for(const y of [sourceBounds.min.y,sourceBounds.max.y])for(const z of [sourceBounds.min.z,sourceBounds.max.z])sourceCorners.push(new T.Vector3(x,y,z));
    const corners=[];
    for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])corners.push(new T.Vector3(x,y,z));
    let alive=true,ready=false,dimensions=null,presentedSize=null,presentedFrame=null;

    function fit(rect,o) {
      const w=rect.width,h=rect.height,requested=o.camera||{};
      // Maintain the real transport path while a packet is moving. The
      // signed receipt is drawn on the same physical LCD at both scales.
      const view=(o.view==='receiver'||o.view==='source')&&o.motion?'front':o.view;
      const close=view==='receiver',sourceClose=view==='source';
      const poseState=view==='front'?{azimuth:0,elevation:17}:
        view==='top'?{azimuth:0,elevation:90}:
          {azimuth:finite(requested.azimuth,DEFAULT.azimuth),elevation:finite(requested.elevation,DEFAULT.elevation)};
      const aim=close?receiverHead.getWorldPosition(new T.Vector3()):sourceClose?sourceCenter:center;
      const posed=orbit.pose(poseState,aim.toArray(),57);
      cam.position.set(...posed.position);cam.up.set(...posed.up);cam.lookAt(aim);cam.updateMatrixWorld(true);
      if(shadow)shadow.visible=cam.position.y>center.y-.25;
      let mx=0,my=0;
      // The rotated enclosure includes its gasket, rear and side knob.
      // Measure its actual corners in the current camera frame, with room
      // for a slight orbit. The whole bench keeps its original framing.
      let bounds=sourceClose?sourceCorners:corners;
      if(close){
        bounds=[];
        for(const x of [-2.25,2.34])for(const y of [-1.35,1.35])for(const z of [-.52,.49])
          bounds.push(new T.Vector3(x,y,z).applyMatrix4(receiverHead.matrixWorld));
      }
      for(const v of bounds) {const p=v.clone().applyMatrix4(cam.matrixWorldInverse);mx=Math.max(mx,Math.abs(p.x));my=Math.max(my,Math.abs(p.y));}
      const aspect=w/h;
      const zoom=bound(finite(requested.zoom,1),.71,requested.allowCrop===true?2.55:1);
      const sy=(close||sourceClose)?Math.max(my+.08,(mx+.08)/aspect):Math.max(my+.28,(mx+.39)/aspect)*1.039/zoom;
      cam.left=-sy*aspect;cam.right=sy*aspect;cam.top=sy;cam.bottom=-sy;cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
      const ratio=bound(finite(root.devicePixelRatio,1),1,1.75);
      if(!dimensions||dimensions[0]!==w||dimensions[1]!==h||dimensions[2]!==ratio){
        renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);dimensions=[w,h,ratio];
      }
    }

    // Exact packet ID is supplied by the controller. The trolley curve is not a network clock,
    // and nobody is added to the received rack until the same Core state says so.
    // Retransmission is another copy of the same data, not a withdrawal from receiver storage.
    // Reuse the original geometry/ink; the parked copy exists in the scene only during the retry.
    function keepReceived(packet,on) {
      if(on && !packet.parked){
        const node=packet.parked=packet.node.clone();
        node.name='receiver-stored-copy-'+packet.id;
        node.userData={...packet.node.userData,received:true,inTransit:false};
        node.position.set(DOCK[packet.i],HOME_Y,HOME_Z);node.rotation.set(0,0,0);
      }
      if(on && !packet.parked.parent)pieces.add(packet.parked);
      else if(!on && packet.parked?.parent)pieces.remove(packet.parked);
    }
    // On a repeat the input gate reads the copy instead of allocating another storage bay.
    const readJaw=gate.getObjectByName('receiver-inlet-jaw'),foot=packets[0].node.getObjectByName('packet-gold-contact');
    readJaw.geometry.computeBoundingBox();foot.geometry.computeBoundingBox();
    const readY=readJaw.position.y+readJaw.geometry.boundingBox.max.y-(foot.position.y+foot.geometry.boundingBox.min.y);
    function animatePacket(packet,motion) {
      const retry=motion.duplicate===true,from=START[packet.i],to=retry?PORT[0]:DOCK[packet.i],pr=bound(finite(motion.progress,0),0,1),
        settle=.87,carry=retry?1.06:.93,key=retry?packet.id+':retry':packet.id;
      if(pr>=settle){
        // Settle squarely on the reader or the storage bay, without entering other stored packets.
        const s=(pr-settle)/(1-settle), eased=s*s*(3-2*s);
        packet.node.position.set(to,carry+((retry?readY:HOME_Y)-carry)*eased,retry?PORT[2]:HOME_Z);
        packet.node.rotation.set(0,0,0);
        return;
      }
      if(!paths.has(key)){
        // A packet travels above the real inlet jaws, not through their metal.
        const pts=[[from,HOME_Y,HOME_Z],[from,.83,1.17],[from,.79,.15],
          [(from+PORT[0])*.5,.91,PORT[2]],[PORT[0]-.62,1.02,PORT[2]],
          [PORT[0],1.06,PORT[2]]];
        if(!retry)pts.push([PORT[0]+.57,1.04,.40],[to,.99,1.18],[to,carry,HOME_Z]);
        paths.set(key,new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)),false,'centripetal'));
      }
      const phase=pr/settle, brake=Math.max(0,(phase-.82)/.18),
        travel=phase<=.82?phase:.82+.18*brake*(1+brake-brake*brake);
      packet.node.position.copy(paths.get(key).getPointAt(travel));
      const roll=Math.sin(travel*Math.PI)*.14;
      packet.node.rotation.set(-roll*.51,roll*.64,roll*.37);
    }
    const paths=new Map();

    function bufferReady(){
      const gl=renderer.getContext?.();
      return (!renderer.getContext||!!gl)&&(!gl?.canvas||gl.canvas===canvas)&&
        (!renderer.domElement||renderer.domElement===canvas)&&
        [gl?.drawingBufferWidth,gl?.drawingBufferHeight].every(v=>v===undefined||(Number.isFinite(v)&&v>1));
    }
    function trianglesReady(){
      const n=renderer.info?.render?.triangles;
      return Number.isFinite(n)&&n>0;
    }
    function waitForFrame(){ready=false;presentedSize=null;presentedFrame=null;dimensions=null;return null;}
    function contextLost(){return lost||renderer.getContext?.()?.isContextLost?.()===true;}
    // Keep the complete printed plane as the reference, independent of a
    // temporary drawRange or material change during a render.
    const lcdGeometry=screen.mesh.geometry,lcdMaterial=screen.mesh.material;
    const lcdIndices=lcdGeometry.index.count;
    function fullDisplay(g,m) {
      return g===lcdGeometry&&g.index.count===lcdIndices&&g.drawRange.start===0&&g.drawRange.count>=lcdIndices&&
        m===lcdMaterial&&m.colorWrite===true&&!m.transparent&&m.opacity===1&&
        screen.texture&&m.map===screen.texture&&m.map.image===screen.ctx.canvas&&
        screen.ctx.canvas.width===screen.px&&screen.ctx.canvas.height===screen.py;
    }
    function fullSurface(gl) {
      if(gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||gl.isEnabled(gl.BLEND))return false;
      if(!gl.isEnabled(gl.SCISSOR_TEST))return true;
      // A full-buffer scissor is harmless. Check the live box in device pixels.
      const [x,y,w,h]=gl.getParameter(gl.SCISSOR_BOX);
      return x<=0&&y<=0&&x+w>=gl.drawingBufferWidth&&y+h>=gl.drawingBufferHeight;
    }
    // A nonempty frame can still be another scene or camera. Witness the
    // actual draw, including the receiver LCD only during its close-up.
    function submitFrame(close) {
      const panel=screen.mesh,view=cam.matrixWorldInverse.clone(),projection=cam.projectionMatrix.clone();
      const matches=(r,s,c)=>r===renderer&&s===scene&&c===cam&&r.getRenderTarget()===null&&
        view.equals(c.matrixWorldInverse)&&projection.equals(c.projectionMatrix);
      const finish=scene.onAfterRender,before=panel.onBeforeRender,after=panel.onAfterRender;
      let sceneFrame=null,screenFrame=null,start=null;
      scene.onAfterRender=function(r,s,c,...args){
        finish.call(this,r,s,c,...args);
        if(this===scene&&matches(r,s,c))sceneFrame=r.info.render.frame;
      };
      if(close){
        panel.onBeforeRender=function(r,s,c,g,m,...args){
          before.call(this,r,s,c,g,m,...args);
          start=matches(r,s,c)&&fullDisplay(g,m)?r.info.render.triangles:null;
        };
        panel.onAfterRender=function(r,s,c,g,m,...args){
          if(this===panel&&start!==null&&matches(r,s,c)&&fullDisplay(g,m)&&
             (r.info.render.triangles-start)*3===lcdIndices){
            // Inspect the actual GL write mask before the next object changes it.
            const gl=r.getContext(),mask=gl.getParameter(gl.COLOR_WRITEMASK);
            if(mask?.length===4&&mask.every(Boolean)&&fullSurface(gl))screenFrame=r.info.render.frame;
          }
          after.call(this,r,s,c,g,m,...args);
        };
      }
      try{renderer.render(scene,cam);}
      finally{
        scene.onAfterRender=finish;
        if(close){panel.onBeforeRender=before;panel.onAfterRender=after;}
      }
      return sceneFrame!==null&&sceneFrame===renderer.info.render.frame&&(!close||screenFrame===sceneFrame);
    }
    function render(o={}) {
      if(!alive||contextLost()){waitForFrame();return false;}
      const q=o.model || o.solution;
      if(!q||q.ok===false){waitForFrame();return false;}
      const rect=canvas.getBoundingClientRect();
      ready=false;presentedSize=null;presentedFrame=null;
      if(canvas.hidden||!(rect.width>=30&&rect.height>=30))return waitForFrame();
      fit(rect,o);
      if(!bufferReady())return waitForFrame();
      const sampled=idSet(q.sampled), sent=idSet(q.sent), received=idSet(q.received);
      const data=sampleMap(core?.SAMPLES || q.samples);
      for (const row of Array.isArray(q.deliveries)?q.deliveries:[]) if(known(row)) data.set(row.id,row);
      for(const row of [q.latest,q.lastArrived,q.maxReading]) if(known(row)&&!data.has(row.id)) data.set(row.id,row);
      const motion=o.motion;
      const motionId=kind(motion?.id);
      source.userData.sampledIds=Array.from(sampled);source.userData.sentIds=Array.from(sent);
      receive.userData.receivedIds=Array.from(received);
      // Display only the same committed source sample that drives the LCD.
      // A packet in flight, a retransmitted older sample, or a higher
      // temperature is never authority to select its slot.
      const selected=known(q.latest)&&received.has(q.latest.id)?q.latest.id:null;
      for(const {id,lens,edges} of receiverGuides){
        const on=selected===id;
        lens.material=on?dockSignal:dockDark;
        for(const edge of edges)edge.material=on?dockSignal:silver;
      }
      paintScreen(q.latest,q.lastArrived,received.size,q.lastReceipt,Array.isArray(q.deliveries)?q.deliveries.length:null);
      for(const p of packets) {
        const have=received.has(p.id);
        const moving=motionId===p.id&&sampled.has(p.id)&&sent.has(p.id)&&(motion.duplicate!==true||have);
        drawChip(p,data.get(p.id),sampled.has(p.id),sent.has(p.id),have,moving);
        keepReceived(p,moving && have && motion.duplicate===true);
        if(moving) animatePacket(p,motion);
        else {p.node.position.set((have?DOCK:START)[p.i],HOME_Y,HOME_Z);p.node.rotation.set(0,0,0);}
      }
      scene.updateMatrixWorld(true);
      const submitted=renderer.info?.render?.frame;
      const shown=submitFrame(o.view==='receiver'&&!motion);
      const after=canvas.getBoundingClientRect();
      if(contextLost()){waitForFrame();return false;}
      const frame=renderer.info?.render?.frame;
      if(canvas.hidden||!(after.width>=30&&after.height>=30)||
         Math.abs(after.width-rect.width)>=.5||Math.abs(after.height-rect.height)>=.5||
         !shown||!bufferReady()||!trianglesReady()||!Number.isFinite(submitted)||frame!==submitted+1)return waitForFrame();
      ready=true;presentedSize=[rect.width,rect.height];presentedFrame=frame;
      return true;
    }
    const ray=new T.Raycaster();
    function interactionReady(){
      if(!alive||!ready||contextLost()||canvas.hidden||!presentedSize||!bufferReady()||!trianglesReady()||
        !Number.isFinite(presentedFrame)||renderer.info?.render?.frame!==presentedFrame){waitForFrame();return false;}
      const r=canvas.getBoundingClientRect();
      // Translating the whole canvas changes its CSS origin, not the
      // rendered camera. Old presses separately own their original layout.
      if(!(r.width>=30&&r.height>=30&&Math.abs(r.width-presentedSize[0])<.5&&Math.abs(r.height-presentedSize[1])<.5)){waitForFrame();return false;}
      return true;
    }
    function packetHits(x,y) {
      if(!interactionReady()||!Number.isFinite(x)||!Number.isFinite(y))return [];
      const r=canvas.getBoundingClientRect();
      if(r.width<30||r.height<30||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return [];
      ray.setFromCamera(new T.Vector2((x-r.left)/r.width*2-1,1-(y-r.top)/r.height*2),cam);
      return ray.intersectObject(station,true).filter(v=>active(v.object));
    }
    function pickPacket(clientX,clientY) {
      const hit=packetHits(clientX,clientY)[0];
      for(let n=hit?.object;n;n=n.parent) if(n.userData.packetId)return n.userData.packetId;
      return null;
    }
    function projectPacket(id) {
      if(!interactionReady()||!kind(id))return null;
      const r=canvas.getBoundingClientRect();
      if(r.width<30||r.height<30)return null;
      const p=packets[IDS.indexOf(id)].node;
      const v=p.localToWorld(new T.Vector3(0,.106,.235)).project(cam);
      const x=r.left+(v.x+1)*r.width/2, y=r.top+(1-v.y)*r.height/2;
      return { x,y, visible:v.z>=-1&&v.z<=1&&Math.max(Math.abs(v.x),Math.abs(v.y))<=1&&pickPacket(x,y)===id };
    }
    let lost=false;
    function onLoss(e){e.preventDefault?.();lost=true;waitForFrame();}
    function onRestore(){lost=false;dimensions=null;}
    canvas.addEventListener?.('webglcontextlost',onLoss,false);
    canvas.addEventListener?.('webglcontextrestored',onRestore,false);
    function destroy(){
      if(!alive)return;
      alive=false;waitForFrame();
      canvas.removeEventListener?.('webglcontextlost',onLoss,false);
      canvas.removeEventListener?.('webglcontextrestored',onRestore,false);
      for(const resource of disposable)resource.dispose?.();
      disposable.clear();rounded.clear();paths.clear();
      renderer.dispose?.();
    }
    return Object.freeze({render,projectPacket,pickPacket,interactionReady,destroy});
  }
  return Object.freeze({create,DEFAULT});
});
