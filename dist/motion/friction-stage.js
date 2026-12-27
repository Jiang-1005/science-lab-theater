/* A horizontal, tension-only dynamometer. World units = metres. X is measured
 * at the block's index and at the centre of the orange handle, not the hook.
 * Camera motion cannot change a reading. No remote assets or animation loop.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FrictionStage = api;
})(globalThis, function (root) {
  'use strict';
  const PI = Math.PI, TAU = 2 * PI, H = .105, blockWidth = .202;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const standard = {azimuth:335, elevation:24, zoom:1};
  function create(canvas) {
    const T = root.THREE, orbit = root.BuoyancyOrbit, trackEnd = root.FrictionCore?.TRACK_END;
    if (!T || !orbit || !canvas || !Number.isFinite(trackEnd)) return null;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'high-performance'});
    } catch (_) { return null; }
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.setClearColor(0xe9f3f6,0);
    // Contact shading below replaces a full 1536×1024 depth pass on each drag.
    renderer.shadowMap.enabled=false;
    const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,.001,20);
    const resources = new Set(), own = a => { resources.add(a); return a; };
    function add(parent, obj, x=0, y=0, z=0) {
      obj.position.set(x,y,z);
      parent.add(obj);
      return obj;
    }
    function group(parent, name, ...p) {
      const g = add(parent, new T.Group(), ...p);
      g.name = name; return g;
    }
    const metal = (color, metalness=.22, roughness=.34, extra={}) =>
      own(new T.MeshStandardMaterial({color, metalness, roughness, ...extra}));
    const ink = (color, extra={}) => own(new T.MeshBasicMaterial({color, ...extra}));
    function mesh(parent, geometry, material, x,y,z, shadow=true) {
      const m = add(parent, new T.Mesh(own(geometry),material),x,y,z);
      m.castShadow = m.receiveShadow = false;
      return m;
    }
    function paint(w,h,draw,anisotropy=8) {
      const c = root.document.createElement('canvas'); c.width=w; c.height=h;
      draw(c.getContext('2d'),w,h);
      const map = own(new T.CanvasTexture(c));
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = Math.min(anisotropy,renderer.capabilities?.getMaxAnisotropy?.()||1);
      return map;
    }
    const plane = new T.PlaneGeometry(1,1), cylinder = new T.CylinderGeometry(1,1,1,32);
    const cube = new T.BoxGeometry(), boxes = new Map();
    // A true fillet, with planar UVs left on each face for continuous wood grain.
    function box(g,w,h,d,m,x,y,z,r=0,shadow=true) {
      let geometry = cube;
      if (r) {
        const key = [w,h,d,r].join('/');
        geometry = boxes.get(key);
        if (!geometry) {
          geometry = new T.BoxGeometry(w,h,d,7,7,7);
          const {position:p,normal:n,uv} = geometry.attributes;
          const dims=[w,h,d], s=new T.Vector3(), o=new T.Vector3(), v=new T.Vector3();
          for(let i=0;i<p.count;++i) {
            s.fromBufferAttribute(p,i); o.fromBufferAttribute(n,i);
            for(let j=0;j<3;++j) {
              const k=3.5+7*s.getComponent(j)/dims[j], sign=k<3.5?-1:1;
              v.setComponent(j,sign*(dims[j]*.5-r));
              s.setComponent(j,v.getComponent(j)+sign*r*clamp((Math.abs(k-3.5)-.5)/3,0,1));
            }
            s.sub(v).normalize(); n.setXYZ(i,s.x,s.y,s.z); s.multiplyScalar(r).add(v);
            p.setXYZ(i,s.x,s.y,s.z);
            if(o.x) uv.setXY(i,.5-o.x*s.z/d,.5+s.y/h);
            if(o.y) uv.setXY(i,.5+s.x/w,.5-o.y*s.z/d);
            if(o.z) uv.setXY(i,.5+o.z*s.x/w,.5+s.y/h);
          }
          boxes.set(key,geometry);
        }
      }
      const o = mesh(g,geometry,m,x,y,z,shadow);
      if(!r) o.scale.set(w,h,d);
      return o;
    }
    function rod(g,r,l,m,x,y,z,axis='y',shadow=true) {
      const o = mesh(g,cylinder,m,x,y,z,shadow); o.scale.set(r,l,r);
      if(axis==='x') o.rotation.z=-PI/2;
      if(axis==='z') o.rotation.x=PI/2;
      return o;
    }
    function face(g,w,h,m,x,y,z,top=false) {
      const o=mesh(g,plane,m,x,y,z,false);o.scale.set(w,h,1);
      if(top)o.rotation.x=-PI/2;
      return o;
    }
    function tube(g, pts, r, m, segments=40) {
      const curve = new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
      return mesh(g,new T.TubeGeometry(curve,segments,r,9,false),m,0,0,0);
    }
    function ring(g,r,t,m,x,y,z,axis='z') {
      const o=mesh(g,new T.TorusGeometry(r,t,8,r>.02?48:24),m,x,y,z);
      if(axis==='y')o.rotation.x=-PI/2;
      if(axis==='x')o.rotation.y=PI/2;
      return o;
    }
    // A small studio reflection map: the coils and the brass weights remain
    // legible against light timber even when viewed from behind or overhead.
    const env = paint(512,256,(c,w,h)=>{
      const grd = c.createLinearGradient(0,0,0,h);
      for (const [at,col] of [[0,'#e6fbff'],[.39,'#abc9df'],[.48,'#354453'],[.56,'#54707c'],[1,'#d6ebee']]) grd.addColorStop(at,col);
      c.fillStyle=grd;c.fillRect(0,0,w,h);c.fillStyle='#fff';
      [[5,38,70,97],[102,35,9,120],[220,19,72,92],[350,50,92,46],[470,39,9,109]].forEach(a=>c.fillRect(...a));
    });
    env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;
    scene.add(new T.HemisphereLight(0xf8fcff,0xc7d8df,1.18));
    const key=add(scene,new T.DirectionalLight(0xfff4e5,1.88),.4,3.5,2.4);
    add(scene,key.target,1.6,0,0);
    add(scene,new T.DirectionalLight(0xcce8ff,.77),1.6,1,-2.1);
    const steel=metal('#cde2ec',.79,.23), springSteel=metal('#466278',.70,.235),
      teal=metal('#107876',.24,.295),dark=metal('#223b4e',.40,.32), soft=metal('#193344',.08,.72),
      brass=metal('#e6ac41',.67,.26),gold=metal('#ffdf83',.55,.23),
      orange=metal('#fa6016',.04,.36),orangeDark=metal('#ad370e',.12,.51),
      cream=metal('#eff7f5',.07,.45);
    // Stable grain, seams, fibres and particles. No texture work on the drag path.
    let seed=203482;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    function wood(c,w,h,rich=false) {
      c.fillStyle=rich?'#d68a42':'#e8bf88';c.fillRect(0,0,w,h);
      for(let stripe=0;stripe<4;++stripe) {
        c.fillStyle=['#ffebac33','#b9602b09','#ffebac1d','#9e501709'][stripe];
        c.fillRect(0,stripe*h/4,w,h/4);
      }
      for(let i=0;i<470;++i) {
        const y=random()*h,amp=random()*2.3,f=random()*.11,p=random()*TAU;
        c.strokeStyle=i%3===0?'#8a451916':'#ffedc420';
        c.lineWidth=random()*1.6+.25;c.beginPath();
        for(let x=0;x<=w;x+=5) {
          const y1=y+amp*Math.sin(x*f+p)+3.2*Math.sin(.018*x+y*.075)+
            9*Math.exp(-Math.pow((x-w*.37)/89,2))*Math.sin(y*.082);
          if(!x)c.moveTo(x,y1);else c.lineTo(x,y1);
        }
        c.stroke();
      }
      for (let i=0;i<1500;++i) {
        c.fillStyle=i%3?'#72331117':'#ffeac533';
        c.fillRect(w*random(),h*random(),1+18*random(),.35+random());
      }
    }
    const timber=paint(640,384,(c,w,h)=>wood(c,w,h,true));
    const woodBlock=metal('#ffffff',.025,.54,{map:timber});
    const surfaces = {};
    function surface(id) {
      if (surfaces[id]) return surfaces[id];
      const map=paint(1024,384,(c,w,h)=>{
        if(id==='wood') {wood(c,w,h);return;}
        const felt=id==='felt';
        c.fillStyle=felt?'#257c78':'#6c4a40';c.fillRect(0,0,w,h);
        if(felt) {
          for(let i=0;i<24000;++i) {
            const x=random()*w,y=random()*h,a=random()*TAU,l=2+9*random();
            c.strokeStyle=['#9ae9c839','#122a3933','#83cbc52e'][i%3];
            c.lineWidth=.4+random();c.beginPath();c.moveTo(x,y);c.lineTo(x+l*Math.cos(a),y+l*Math.sin(a));c.stroke();
          }
        } else {
          const cols=['#291d1d70','#dec3aa4a','#2d222477','#ffcb8a71','#f2e9d3a1'];
          for(let i=0;i<42000;++i) {
            const x=random()*w,y=random()*h,r=1+random()*2.4;
            c.fillStyle=cols[i%cols.length];c.fillRect(x,y,r,r*.79);
          }
        }
      });
      map.wrapS=T.RepeatWrapping;map.repeat.x=3;
      return surfaces[id]=metal('#ffffff',.015,id==='wood'?.56:.88,{map,
        ...(id==='wood'?{}:{bumpMap:map,bumpScale:id==='felt'?.00018:.00035})});
    }
    const bench=group(scene,'track');
    const length=3.44, center=1.60;
    box(bench,length,.051,.419,dark,center,-.052,0,.009);
    box(bench,length-.009,.028,.409,steel,center,-.024,0,.006);
    box(bench,length-.016,.018,.288,soft,center,-.0135,0,.004);
    const insert=box(bench,length-.025,.011,.279,surface('wood'),center,-.0055,0,.0025);
    // Fill the depth buffer before shading the concealed supporting layers.
    insert.renderOrder=-1;
    insert.name='replaceable-surface';
    function ruling(c,w,h,side){
      c.fillStyle='#f1f9f7';c.fillRect(0,0,w,h);
      c.textBaseline='middle';c.textAlign='center';
      for(let i=0;i<=320;++i) {
        const datum=w*(i*.01+.1)/3.4,x=side>0?datum:w-datum;
        c.fillStyle=i%50===0?'#12716c':'#254557';
        c.fillRect(x-(i%10?1:2),0,i%10?2:4,i%10===0?34:i%5===0?24:13);
        if(i%10===0){
          c.font='bold 38px Arial,sans-serif';
          c.fillText((i/100).toFixed(1),x,57);
        }
      }
      c.font='bold 36px Arial,sans-serif';
      if(side<0){c.textBaseline='alphabetic';c.textAlign='start';}
      c.fillText('m',side>0?45:34,side>0?57:66);
    }
    const ruler=paint(4096,90,(c,w,h)=>ruling(c,w,h,1));
    const rule=ink('#fff',{map:ruler});
    for(const side of [-1,1]) {
      box(bench,length-.036,.008,.057,cream,center,-.006,.172*side,.0025);
      const ticks=face(bench,3.4,.054,rule,center,-.00175,.172*side,true);
      // Mirror positions, not the glyphs. Rebuild every tick from the shared
      // datum so the 5 cm graduations are not lost between numeral crops.
      if(side<0) {
        const back=paint(4096,90,(c,w,h)=>ruling(c,w,h,-1));
        ticks.rotation.order='YXZ'; ticks.rotation.y=PI;
        ticks.material=ink('#fff',{map:back});
      }
      box(bench,length-.018,.005,.002,teal,center,-.045,side*.2096);
      for(const x of [-.073,.76,1.60,2.44,3.273]) {
        rod(bench,.028,.017,soft,x,-.086,side*.152);
        rod(bench,.024,.01,steel,x,-.078,side*.152);
        rod(bench,.008,.003,steel,x,-.061,side*.21,'z',false);
        box(bench,.009,.0018,.001,dark,x,-.061,side*.212,0,false).rotation.z=.52;
      }
    }
    for(const x of [-.109,3.309]) {
      box(bench,.026,.073,.427,teal,x,-.036,0,.008);
      for(const z of [-.162,.162])rod(bench,.006,.003,steel,x,.001,z);
    }
    // The block's measured x is its centre. Paired jaws stop its front
    // face at TRACK_END, at the load height; the middle stays open to the
    // spring and the pull stem. The long rail still supports the handle.
    const stop=group(bench,'classroom-track-limit',trackEnd+blockWidth/2);
    const stopPads=[];
    for(const side of [-1,1]){
      box(stop,.070,.012,.086,dark,.040,.004,side*.087,.003);
      box(stop,.046,.124,.048,teal,.040,.066,side*.084,.004);
      rod(stop,.006,.004,steel,.060,.011,side*.115);
      const pad=box(stop,.024,.060,.040,cream,.012,H,side*.068,.0025);
      pad.name='classroom-stop-contact';stopPads.push(pad);
    }
    const shade=paint(128,128,(c,w,h)=>{
      const glow=c.createRadialGradient(64,64,0,64,64,64);
      glow.addColorStop(0,'rgba(19,49,60,.56)');glow.addColorStop(.62,'rgba(19,49,60,.23)');
      glow.addColorStop(1,'rgba(19,49,60,0)');c.fillStyle=glow;c.fillRect(0,0,w,h);
    });
    const contact=ink('#ffffff',{map:shade,transparent:true,depthWrite:false});
    const baseShadow=face(bench,4.68,.78,contact,center,-.099,-.027,true);
    const block=group(scene,'block');
    face(block,.36,.265,contact,0,.00052,0,true);
    const castMap=paint(256,256,c=>{
      c.shadowColor='rgba(20,39,57,.42)'; c.shadowBlur=15;
      c.shadowOffsetX=268; c.fillStyle='#000';
      c.fillRect(-245,29,189,189);
    });
    const castInk=ink('#fff',{map:castMap,transparent:true,depthWrite:false});
    face(block,.268,.227,castInk,.032,.00035,-.025,true);
    face(block,.17,.16,contact,.009,.14735,-.008,true).name='weight-shadow';
    const body=box(block,blockWidth,.147,.176,woodBlock,0,.0735,0,.009);
    body.name='wood-block';
    const mark=paint(320,120,(c,w,h)=>{
      c.fillStyle='#f7f1de'; c.fillRect(0,0,w,h);
      c.fillStyle='#584223'; c.font='bold 78px Arial,sans-serif'; c.textAlign='center';c.textBaseline='middle';c.fillText('250 g',w/2,h/2);
    });
    const massMark=ink('#fff',{map:mark});
    const index=paint(96,80,(c)=>{
      c.fillStyle='#ff6b20';c.beginPath();c.moveTo(0,0);c.lineTo(96,0);c.lineTo(48,80);c.fill();
    });
    for(const side of [-1,1]) {
      const front=group(block,'index-'+side);front.rotation.y=side===1?0:PI;
      box(front,.092,.041,.004,brass,0,.086,.088,.0017);
      face(front,.083,.031,massMark,0,.086,.0901);
      box(front,.021,.004,.052,steel,0,.011,.113,.0017);
      face(front,.019,.023,ink('#fff',{map:index,transparent:true,depthWrite:false}),0,.0132,.129,true);
      for(const x of [-.075,.075]) {
        rod(front,.006,.003,brass,x,.086,.088,'z',false);
        box(front,.008,.0016,.001,soft,x,.086,.09,0,false).rotation.z=-.66;
      }
    }
    const weights=group(block,'weights',0,.147,0);
    const stamp=paint(256,128,(c,w,h)=>{
      c.fillStyle='#f9d985';c.fillRect(0,0,w,h);
      c.fillStyle='#6c4315';c.font='bold 76px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';
      c.fillText('250 g',w/2,h/2);
    });
    const label=ink('#ffffff',{map:stamp});
    for(let i=0;i<3;++i) {
      const puck=group(weights,'weight-'+(i+1),0,i*.037,0);
      rod(puck,.060,.004,springSteel,0,.002,0);
      rod(puck,.066,.031,brass,0,.019,0);
      ring(puck,.064,.0026,gold,0,.033,0,'y');
      ring(puck,.065,.0015,gold,0,.006,0,'y');
      rod(puck,.062,.003,gold,0,.0355,0);
      ring(puck,.055,.0008,brass,0,.037,0,'y');
      face(puck,.068,.034,label,0,.0371,0,true);
      // One continuous milled knurl round the cylindrical side.
      const knurl=paint(512,32,(c,w,h)=>{
        c.fillStyle='#e7a348'; c.fillRect(0,0,w,h);
        for(let x=-20;x<w+20;x+=8) {
          c.strokeStyle='#9c5e1c';c.lineWidth=2;c.beginPath();c.moveTo(x,0);c.lineTo(x+13,h);c.stroke();
          c.strokeStyle='#ffde83';c.beginPath();c.moveTo(x+13,0);c.lineTo(x,h);c.stroke();
        }
      });
      mesh(puck,new T.CylinderGeometry(.0662,.0662,.016,64,1,true),
        metal('#fff',.45,.32,{map:knurl}),0,.019,0,false);
    }
    // A bolted side shelf stays with the rail when the wood block travels.
    // These are the original three 250 g masses; there is no second set.
    const tray=group(bench,'weight-tray',.32,0,.298);
    for(const x of [-.048,.048]){
      box(tray,.019,.018,.156,steel,x,-.038,-.076,.003);
      rod(tray,.009,.005,dark,x,-.042,-.091,'z');
    }
    rod(tray,.084,.014,steel,0,-.026,0);
    ring(tray,.081,.0025,brass,0,-.020,0,'y');
    const trayPad=rod(tray,.073,.006,soft,0,-.016,0);
    trayPad.name='weight-tray-seat';
    const parked=group(tray,'parked-weights',0,-.013,0);
    const carrier=group(scene,'weight-in-hand');
    const pucks=weights.children.slice();
    let lifting=null,loadCount=0;
    function mountPucks(n){
      loadCount=n;
      for(let i=0;i<3;i++){
        const o=pucks[i];if(lifting?.id===i)continue;
        const onBlock=i<n,g=onBlock?weights:parked;
        if(o.parent!==g)g.add(o);
        o.position.set(0,.037*(onBlock?i:2-i),0);
      }
      block.getObjectByName('weight-shadow').visible=n>0&&!(n===1&&lifting?.id===0);
    }
    // Eye bolt, swivel hook and live spring lie on one horizontal axis.
    rod(block,.018,.008,steel,.103,H,0,'x');
    rod(block,.0054,.018,springSteel,.113,H,0,'x');
    ring(block,.012,.0037,steel,.126,H,0);
    // Seat the inner return within the steel eye; the sprung axle and
    // the outside return stay on their original coordinates.
    tube(block,[[.153,H,0],[.148,H,0],[.14,H,.009],[.132,H,.009],[.13159,H,0],[.132,H,-.009],[.14,H,-.009]],.0027,springSteel);
    rod(block,.010,.010,steel,.154,H,0,'x');
    const hand=group(scene,'hand',0,H,0);
    face(hand,.223,.118,contact,.002,-H+.00039,-.049,true);
    const spring=group(scene,'spring',0,H,0);
    const springStart=.159, springEnd=.072, rest=.3-springStart-springEnd;
    const turns=8, seg=turns*24, wire=.0026, radius=.0185;
    const helix=[];
    for(let i=0;i<=seg;++i) {
      const f=i/seg,a=f*turns*TAU;
      helix.push([f*rest,Math.sin(a)*radius,Math.cos(a)*radius]);
    }
    helix.unshift([0,0,0]); helix.push([rest,0,0]);
    const coil=tube(spring,helix,wire,springSteel,176);
    const pos=coil.geometry.attributes.position, original=pos.array.slice();
    // Stretch the pitch, NOT the wire gauge. Never remake geometry in a frame.
    const station=[];
    for(let i=0;i<pos.count;i+=10) {
      let x=0;
      for(let j=0;j<9;++j)x+=original[3*(i+j)];
      station.push(clamp(x/(9*rest),0,1));
    }
    // TubeGeometry repeats its UV seam, but its two coincident edges still
    // belong to the same continuous steel surface. Keep those normals joined
    // after a pitch change without welding positions or altering the wire.
    const coilNormal=coil.geometry.attributes.normal,restNormals=coilNormal.array.slice();
    const radial=coil.geometry.parameters.radialSegments,stride=radial+1;
    const seamTotals=new Float64Array(3*pos.count/stride),seamFaces=[];
    const indices=coil.geometry.index.array;
    for(let i=0;i<indices.length;i+=3) {
      const a=indices[i],b=indices[i+1],c=indices[i+2];
      const rings=[a,b,c].filter(v=>v%stride===0||v%stride===radial).map(v=>Math.floor(v/stride));
      if(rings.length)seamFaces.push({a,b,c,rings});
    }
    const edgeA=new T.Vector3(),edgeB=new T.Vector3(),origin=new T.Vector3();
    function updateCoilNormals(length) {
      if(length===rest) {
        coilNormal.array.set(restNormals);coilNormal.needsUpdate=true;
        return;
      }
      coil.geometry.computeVertexNormals();
      seamTotals.fill(0);
      for(const {a,b,c,rings} of seamFaces) {
        origin.fromBufferAttribute(pos,a);
        edgeA.fromBufferAttribute(pos,b).sub(origin);
        edgeB.fromBufferAttribute(pos,c).sub(origin);
        edgeA.cross(edgeB);
        for(const r of rings) {
          seamTotals[3*r]+=edgeA.x;seamTotals[3*r+1]+=edgeA.y;seamTotals[3*r+2]+=edgeA.z;
        }
      }
      for(let i=0,r=0;i<pos.count;i+=stride,++r) {
        edgeA.fromArray(seamTotals,3*r).normalize();
        coilNormal.setXYZ(i,edgeA.x,edgeA.y,edgeA.z);
        coilNormal.setXYZ(i+radial,edgeA.x,edgeA.y,edgeA.z);
      }
      coilNormal.needsUpdate=true;
    }
    coil.frustumCulled=false;
    // Preserve every original centre station and cross-section radius.
    // Translating the old rings alone left them oblique to the stretched
    // centreline, so the steel actually narrowed across the local tangent.
    // Rotate the existing ring offsets into the current centreline frame;
    // no new turns, vertices, material, endpoints or per-frame topology.
    const ringCount=station.length,restCentres=[],restAxes=[],liveCentres=[];
    const ringCentre=new T.Vector3(),ringP=new T.Vector3(),ringQ=new T.Vector3(),
      ringTangent=new T.Vector3(),ringOffset=new T.Vector3(),ringTurn=new T.Quaternion();
    for(let i=0;i<ringCount;i++){
      const start=i*stride*3,c=new T.Vector3();
      for(let j=0;j<radial;j++)c.add(ringP.fromArray(original,start+j*3));
      c.divideScalar(radial);restCentres.push(c);liveCentres.push(c.clone());
      ringP.fromArray(original,start).sub(c);ringQ.fromArray(original,start+6).sub(c);
      restAxes.push(ringP.clone().cross(ringQ).normalize());
    }
    for(let i=0;i<ringCount;i++){
      ringTangent.subVectors(restCentres[Math.min(i+1,ringCount-1)],restCentres[Math.max(i-1,0)]);
      if(restAxes[i].dot(ringTangent)<0)restAxes[i].negate();
    }
    let priorLength=rest;
    function extend(length) {
      if(Math.abs(length-priorLength)<1e-7)return;
      if(length===rest)pos.array.set(original);
      else {
        const change=length-rest;
        for(let i=0;i<ringCount;i++){liveCentres[i].copy(restCentres[i]);liveCentres[i].x+=change*station[i];}
        for(let i=0;i<ringCount;i++){
          const old=restCentres[i],centre=liveCentres[i],start=i*stride;
          ringTangent.subVectors(liveCentres[Math.min(i+1,ringCount-1)],liveCentres[Math.max(i-1,0)]).normalize();
          ringTurn.setFromUnitVectors(restAxes[i],ringTangent);
          for(let j=0;j<stride;j++){
            ringOffset.fromArray(original,(start+j)*3).sub(old).applyQuaternion(ringTurn).add(centre);
            pos.setXYZ(start+j,ringOffset.x,ringOffset.y,ringOffset.z);
          }
        }
      }
      pos.needsUpdate=true;updateCoilNormals(length);coil.geometry.computeBoundingSphere();priorLength=length;
    }
    rod(hand,.012,.017,steel,-.064,0,0,'x');
    rod(hand,.023,.016,teal,-.053,0,0,'x').name='pull-stem-collar';
    rod(hand,.018,.008,gold,-.044,0,0,'x');
    const grip=group(hand,'pull-grip');
    const hoop=ring(grip,.044,.009,orange,0,0,0);
    hoop.name='orange-grip';
    rod(grip,.013,.057,orange,.04,0,0);
    for(let i=-3;i<=3;++i)ring(grip,.0129,.0011,orangeDark,.04,.007*i,0,'y');
    // A small digital head on a metal stalk, readable from both sides.
    rod(hand,.007,.058,steel,-.054,.04,0);
    const casing=group(hand,'force-meter',-.054,.079,0);
    box(casing,.131,.059,.049,teal,0,0,0,.010).name='meter-housing';
    const digits=paint(288,112,()=>{},1);
    digits.generateMipmaps=false;digits.minFilter=T.LinearFilter;
    const meter=ink('#ffffff',{map:digits});
    for(const side of [-1,1]) {
      const panel=group(casing,'display-'+side);panel.rotation.y=side<0?PI:0;
      box(panel,.121,.049,.005,dark,0,0,.024,.002);
      face(panel,.115,.044,meter,0,0,.0266);
    }
    face(casing,.103,.034,meter,0,.0297,0,true);
    let reading='';
    function readForce(value) {
      if(reading===value)return;
      reading=value;
      const c=digits.image.getContext('2d');
      c.fillStyle='#122b3b';c.fillRect(0,0,288,112);
      c.textAlign='right';c.textBaseline='middle';c.fillStyle='#d7fff1';
      c.font='bold 80px monospace';c.fillText(value,219,58,207);
      c.font='bold 54px Arial,sans-serif';c.fillStyle='#ffb456';c.fillText('N',275,60);
      digits.needsUpdate=true;
    }
    // The horizontal forces on the block are compared. All arrows
    // use the SAME scale and are identically zero when their model value is 0.
    const forces=group(scene,'forces',0,H,0);
    function labelLayout(pixel){
      // The existing labels are billboards, so separate them perpendicular
      // to the actual projected rail. A world-Y gap collapses at the poles.
      // Near a true end-on rail the projected direction is undefined;
      // the two captions fade together before the perpendicular can turn.
      const m=camera.matrixWorld.elements,dx=m[0],dy=m[4],length=Math.hypot(dx,dy);
      const t=clamp((length-.06)/.14,0,1),opacity=t*t*(3-2*t);
      const nx=length>1e-8?-dy/length:0,ny=length>1e-8?dx/length:1;
      return {pixel,nx,ny,opacity,
        x:m[0]*nx+m[4]*ny,y:m[1]*nx+m[5]*ny,z:m[2]*nx+m[6]*ny};
    }
    function vector(name,color,caption) {
      const g=group(forces,name), m=ink(color,{transparent:true,depthWrite:false,depthTest:false});
      const shaft=rod(g,.004,1,m,0,0,0,'x',false);
      const head=mesh(g,new T.ConeGeometry(1,1,28),m,0,0,0,false);head.rotation.z=-PI/2;
      shaft.renderOrder=head.renderOrder=8;
      const badge=paint(144,68,(c,w,h)=>{
        c.fillStyle=color;c.fillRect(0,0,w,h);
        c.fillStyle='#ffffff';c.font='bold 51px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
        c.fillText(caption,72,33,132);
      });
      const tag=add(g,new T.Sprite(own(new T.SpriteMaterial({map:badge,depthTest:false,depthWrite:false,transparent:true}))));
      tag.renderOrder=9;
      return (value,scale,layout)=>{
        g.visible=Math.abs(value)>1e-6;
        if(!g.visible)return;
        const len=Math.abs(value)*scale, cap=Math.min(len*.45,.022), sign=Math.sign(value);
        shaft.position.x=sign*(len-cap)/2;shaft.scale.y=len-cap;
        head.position.x=sign*(len-cap/2);head.rotation.z=-sign*PI/2;head.scale.set(.011,cap,.011);
        const w=clamp(59*layout.pixel,.078,.14),h=w*68/144;
        // The two projected rectangles have disjoint support along this
        // perpendicular, while their anchors remain the SAME arrow tips.
        const half=(Math.abs(layout.nx)*w+Math.abs(layout.ny)*h)/2,
          gap=Math.max(w*.43+.006,half+2*layout.pixel);
        tag.scale.set(w,h,1);
        tag.position.set(sign*(len+layout.x*gap),sign*layout.y*gap,sign*layout.z*gap);
        tag.material.opacity=layout.opacity;tag.visible=layout.opacity>0;
      };
    }
    const showPull=vector('pull','#d85215','拉力'),showFriction=vector('friction','#165bcc','摩擦力');
    const showStop=vector('stopReaction','#6e428f','挡板力');
    // Merge rigid pieces of the same finish once, not once per frame. Leave
    // measured parts, transparent decals and switchable weights independent.
    function batch(g,skip=[]) {
      const parts=new Map();
      g.updateMatrixWorld(true);
      function collect(node) {
        if(skip.includes(node))return;
        if(node.isMesh&&!node.material.transparent&&node.geometry.index) {
          if(!parts.has(node.material))parts.set(node.material,[]);
          parts.get(node.material).push(node);
        }
        node.children.forEach(collect);
      }
      collect(g);
      const inv=g.matrixWorld.clone().invert();
      for(const [material,pieces] of parts) {
        if(pieces.length<2)continue;
        const n=pieces.reduce((s,p)=>s+p.geometry.attributes.position.count,0),
          nIndex=pieces.reduce((s,p)=>s+p.geometry.index.count,0);
        const coords=new Float32Array(n*3),normals=new Float32Array(n*3),uv=new Float32Array(n*2);
        const index=n<65536?new Uint16Array(nIndex):new Uint32Array(nIndex);
        let base=0,k=0;
        for(const piece of pieces) {
          const tr=new T.Matrix4().multiplyMatrices(inv,piece.matrixWorld);
          const geometry=piece.geometry.clone().applyMatrix4(tr);
          const a=geometry.attributes;
          coords.set(a.position.array,3*base);normals.set(a.normal.array,3*base);uv.set(a.uv.array,2*base);
          for(const i of geometry.index.array)index[k++]=i+base;
          base+=a.position.count;
          geometry.dispose();piece.parent.remove(piece);
        }
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.BufferAttribute(coords,3));
        geo.setAttribute('normal',new T.BufferAttribute(normals,3));
        geo.setAttribute('uv',new T.BufferAttribute(uv,2));
        geo.setIndex(new T.BufferAttribute(index,1));
        mesh(g,geo,material,0,0,0,false);
      }
    }
    batch(bench,[insert,stop,tray]);batch(stop,stopPads);batch(block,[body,weights]);batch(hand,[grip,casing]);batch(grip,[hoop]);
    // The apparent grip cannot be hit through the real platform, meter or block.
    // Exclude artwork/fake shadows, then raycast the closest opaque solid.
    const opaque=[];
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{
      if(o.isMesh&&!o.material.transparent&&o.material.depthWrite!==false)opaque.push(o);
    });
    function visible(o){
      if(!o.material.visible||o.material.opacity<=0)return false;
      for(let n=o;n;n=n.parent)if(!n.visible)return false;
      return true;
    }
    function belongs(o,g){
      for(let n=o;n;n=n.parent)if(n===g)return true;
      return false;
    }
    const tmp=new T.Vector3(),cast=new T.Raycaster(),cursor=new T.Vector2();
    const rect=()=>canvas.getBoundingClientRect?.()||{left:0,top:0,width,height};
    // Actual immutable opaque envelopes of the original three physical assemblies.
    // Ignore translucent shadow decals and the interchangeable pucks; the latter
    // have their own exact axial transfer envelope, independent of current mass.
    function coverageCloud(g,omit=null){
      const inv=g.matrixWorld.clone().invert(),p=new T.Vector3(),a=[];
      g.traverse(o=>{
        if(!o.isMesh||o.material.transparent||o.material.depthWrite===false||omit&&belongs(o,omit))return;
        const b=o.geometry.attributes.position,m=inv.clone().multiply(o.matrixWorld);
        for(let i=0;i<b.count;i++){p.fromBufferAttribute(b,i).applyMatrix4(m);a.push(p.x,p.y,p.z);}
      });
      return Float64Array.from(a);
    }
    const coverage=[[block,coverageCloud(block,weights)],[hand,coverageCloud(hand)],[tray,coverageCloud(tray,parked)]];
    const puckCloud=coverageCloud(pucks[0]);
    let puckRadius=0,puckLow=Infinity,puckHigh=-Infinity;
    for(let i=0;i<puckCloud.length;i+=3){puckRadius=Math.max(puckRadius,Math.hypot(puckCloud[i],puckCloud[i+2]));
      puckLow=Math.min(puckLow,puckCloud[i+1]);puckHigh=Math.max(puckHigh,puckCloud[i+1]);}
    const coverageOrigin=new T.Vector3();
    function coverageBounds(matrix,q){
      const bounds=[];
      for(const [g,a] of coverage){
        g.getWorldPosition(coverageOrigin);
        const tx=matrix[0]*coverageOrigin.x+matrix[4]*coverageOrigin.y+matrix[8]*coverageOrigin.z+matrix[12],
          ty=matrix[1]*coverageOrigin.x+matrix[5]*coverageOrigin.y+matrix[9]*coverageOrigin.z+matrix[13];
        let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
        for(let i=0;i<a.length;i+=3){
          const x=matrix[0]*a[i]+matrix[4]*a[i+1]+matrix[8]*a[i+2]+tx,
            y=matrix[1]*a[i]+matrix[5]*a[i+1]+matrix[9]*a[i+2]+ty;
          if(x<l)l=x;if(x>r)r=x;if(y<b)b=y;if(y>t)t=y;
        }
        bounds.push({l,r,b,t});
      }
      // The original placeHeld() is piecewise quadratic. Bound its true swept
      // puck (both directions and all three heights), including the stationary
      // stacks, by testing every piece endpoint and the derivative roots.
      const cut=[0,.044,.22,.78,.956,1];
      function axis(k,from,to){
        const mx=matrix[k],my=matrix[k+4],mz=matrix[k+8],off=matrix[k+12],
          dx=to[0]-from[0],dy=to[1]-from[1],dz=to[2]-from[2],top=Math.max(from[1],to[1])+.055;
        const p0=mx*from[0]+my*from[1]+mz*from[2]+off,p1=mx*dx+my*dy+mz*dz;
        let lo=Math.min(p0,p0+p1),hi=Math.max(p0,p0+p1);
        for(let j=0;j<cut.length-1;j++){
          const a=cut[j],b=cut[j+1];
          const [ra,rb]=j===1?[0,1/.22]:j===3?[1/.22,-1/.22]:j===2?[1,0]:[.2,0];
          const k0=p0+my*(top-from[1])*ra,
            k1=p1+my*((top-from[1])*rb-dy*ra),k2=-my*dy*rb,
            vertex=k2!==0?-k1/(2*k2):null;
          for(const t of vertex!==null&&vertex>a&&vertex<b?[a,b,vertex]:[a,b]){
            const value=k0+t*(k1+t*k2);lo=Math.min(lo,value);hi=Math.max(hi,value);
          }
        }
        const rim=puckRadius*Math.hypot(mx,mz);
        return [lo-rim+Math.min(my*puckLow,my*puckHigh),hi+rim+Math.max(my*puckLow,my*puckHigh)];
      }
      for(let i=0;i<3;i++){
        const a=[q.x,.147+i*.037,0],b=[tray.position.x,-.013+(2-i)*.037,tray.position.z];
        for(const [from,to] of [[a,b],[b,a]]){
          const [l,r]=axis(0,from,to),[bottom,top]=axis(1,from,to);
          bounds.push({l,r,b:bottom,t:top});
        }
      }
      return bounds;
    }
    let coverageCache=null;
    function fitCoverage(baseSpan,aspect,matrix,q){
      const note=canvas.parentElement?.querySelector?.('.scene-note'),nr=note?.getBoundingClientRect?.(),cr=rect();
      const hasNote=!!nr&&nr.width>0&&nr.height>0&&cr.width>0&&cr.height>0&&
        [nr.left,nr.right,nr.top,cr.left,cr.top,cr.width,cr.height].every(Number.isFinite);
      const noteBounds=hasNote?[nr.left-cr.left,nr.right-cr.left,nr.top-cr.top,cr.width,cr.height]:[];
      const key=[baseSpan,aspect,height,q.x,q.hand,...matrix,...noteBounds];
      if(coverageCache&&key.every((v,i)=>v===coverageCache.key[i])&&key.length===coverageCache.key.length)return coverageCache.value;
      const bounds=coverageBounds(matrix,q),margin=2*baseSpan/height;
      // One baseline CSS pixel at a fitted boundary prevents clipping from
      // floating-point rounding. Already-in-frame views do not move.
      for(const b of bounds){b.l-=margin;b.r+=margin;b.b-=margin;b.t+=margin;}
      const top=Math.max(...bounds.map(b=>b.t)),bottom=Math.min(...bounds.map(b=>b.b));
      const left=hasNote?clamp((nr.left-cr.left)/cr.width,0,1)*2-1:2,
        right=hasNote?clamp((nr.right-cr.left)/cr.width,0,1)*2-1:2,
        noteTop=hasNote?clamp((nr.top-cr.top-3)/cr.height,.05,1):1;
      let span=Math.max(baseSpan,(top-bottom)/2,...bounds.map(b=>Math.max(-b.l,b.r)/aspect)),upper;
      // Translate the original vertical field before increasing it. Only
      // assemblies whose true horizontal envelopes overlap the actual note
      // receive the additional note clearance. No global bottom reservation.
      for(let i=0;i<=bounds.length;i++){
        upper=bottom+span;let next=span;const width=span*aspect;
        for(const b of bounds){
          if(!hasNote||b.r<left*width||b.l>right*width)continue;
          upper=Math.min(upper,b.b+span*(2*noteTop-1));
          next=Math.max(next,(top-b.b)/(2*noteTop));
        }
        if(next<=span+1e-12)break;
        span=next;
      }
      const lower=top-span;
      const value={span,offset:clamp(0,lower,Math.max(lower,upper))};
      coverageCache={key,value};return value;
    }

    let width=1,height=1,dpr=0,dead=false,moving=false,locked=null,framing=null,lastModel='';
    function project(x,y=0,z=0) {
      tmp.set(x,y,z).project(camera);
      return [(tmp.x+1)*width/2,(1-tmp.y)*height/2];
    }
    function railDelta(x0,y0,x1,y1) {
      if(dead||!framing)return null;
      const a=project(0),b=project(1),r=rect();
      const dx=(b[0]-a[0])*r.width/width,dy=(b[1]-a[1])*r.height/height;
      const d=dx*dx+dy*dy;
      if(d<64)return null;
      return ((x1-x0)*dx+(y1-y0)*dy)/d;
    }
    function castScreen(u,v){
      cursor.set(2*u-1,1-2*v);
      cast.setFromCamera(cursor,camera);
      return cast.intersectObjects(opaque.filter(visible),false)[0];
    }
    function firstSolid(x,y,omit){
      const r=rect();
      if(dead||!framing||!r.width||!r.height||x<r.left||y<r.top||
         x>r.left+r.width||y>r.top+r.height)return null;
      cursor.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      cast.setFromCamera(cursor,camera);
      return cast.intersectObjects(opaque.filter(o=>visible(o)&&(!omit||!belongs(o,omit))),false)[0]||null;
    }
    function placeHeld(t){
      const h=lifting;if(!h)return;
      const o=pucks[h.id];if(o.parent!==carrier)carrier.add(o);
      o.position.lerpVectors(h.from,h.to,t);
      // Lift above the taller of both stacks during transfer. The departure
      // lift and the bare-tray approach cannot run through the block.
      const top=Math.max(h.from.y,h.to.y)+.055;
      const rise=t<.5?Math.min(1,t/.22):Math.min(1,(1-t)/.22);
      o.position.y+=(top-o.position.y)*Math.max(.20,rise);
      o.updateMatrixWorld(true);
    }
    function holdPuck(x,y){
      if(lifting)return false;
      const hit=firstSolid(x,y),i=pucks.findIndex(o=>belongs(hit?.object,o));
      if(i<0||(i!==loadCount-1&&i!==loadCount))return false;
      const addWeight=i===loadCount,target=addWeight?weights:parked;
      const from=pucks[i].getWorldPosition(new T.Vector3());
      const to=target.localToWorld(new T.Vector3(0,.037*(addWeight?i:2-i),0));
      const r=rect(),a=project(from.x,from.y+.037,from.z),b=project(to.x,to.y+.037,to.z);
      const dx=(b[0]-a[0])*r.width/width,dy=(b[1]-a[1])*r.height/height;
      if(dx*dx+dy*dy<100)return false;
      lifting={id:i,addWeight,from,to,dx,dy,x,y,rect:[r.left,r.top,r.width,r.height]};
      placeHeld(0);mountPucks(loadCount);return true;
    }
    function movePuck(x,y){
      const h=lifting;if(!h)return;
      const t=clamp(((x-h.x)*h.dx+(y-h.y)*h.dy)/(h.dx*h.dx+h.dy*h.dy),0,1);
      placeHeld(t);
    }
    function cancelPuck(){
      if(!lifting)return;lifting=null;mountPucks(loadCount);
      block.updateMatrixWorld(true);tray.updateMatrixWorld(true);
    }
    function dropPuck(x,y){
      const h=lifting;if(!h||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const r=rect();
      if([r.left,r.top,r.width,r.height].some((v,i)=>Math.abs(v-h.rect[i])>.01)||
         Math.hypot(x-h.x,y-h.y)<4)return null;
      const hit=firstSolid(x,y,pucks[h.id]);
      if(!hit?.face)return null;
      // Blank track, a lower shelf, or the underside is not a resting face.
      const seat=h.addWeight?(loadCount?pucks[loadCount-1]:body):
                             (loadCount<3?pucks[loadCount]:trayPad);
      if(!belongs(hit.object,seat))return null;
      const norm=hit.face.normal.clone().applyMatrix3(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize();
      if(norm.y<.6||Math.hypot(hit.point.x-h.to.x,hit.point.z-h.to.z)>.082)return null;
      return (1+loadCount+(h.addWeight?1:-1))*.25;
    }
    function visibleRim(){
      for(let i=0;i<8;i++){
        const a=TAU*i/8,p=project(hand.position.x+.044*Math.cos(a),H+.044*Math.sin(a),0);
        if(p[0]<0||p[0]>width||p[1]<0||p[1]>height)continue;
        if(belongs(castScreen(p[0]/width,p[1]/height)?.object,grip))return true;
      }
      return false;
    }
    function pick(x,y){
      if(dead||!framing)return null;
      const r=rect();if(!r.width||!r.height||railDelta(x,y,x,y)===null)return null;
      const u=(x-r.left)/r.width,v=(y-r.top)/r.height;
      if(u<0||u>1||v<0||v>1)return null;
      const front=castScreen(u,v);
      if(belongs(front?.object,grip))return 'hand';
      // The actual hole is graspable only if it is not occluded and at least
      // one point of the orange rim is visible in this view.
      const ray=cast.ray;
      if(Math.abs(ray.direction.z)>1e-7){
        const t=-ray.origin.z/ray.direction.z;
        const dx=ray.origin.x+t*ray.direction.x-hand.position.x,dy=ray.origin.y+t*ray.direction.y-H;
        if(t>0&&dx*dx+dy*dy<.034**2&&(!front||front.distance>=t+.0005))
          return visibleRim()?'hand':null;
      }
      if(front)return null;
      const p=project(hand.position.x,H,0);
      const tolerance=Math.max(21,.052*r.height/(camera.top-camera.bottom));
      return Math.hypot(x-r.left-p[0]*r.width/width,y-r.top-p[1]*r.height/height)<=tolerance&&visibleRim()?'hand':null;
    }
    function frame(q,rig,side,reverse) {
      // A travelling close-up: the metre rule moves under the block rather
      // than shrinking a 20 cm object to fit the entire 3.4 m track. Freeze
      // the tracking during a drag so the handle does not chase the pointer.
      const aspect=width/height, gap=q.hand-q.x;
      const zoom=side?1:clamp(+rig.zoom||1,.72,3.2);
      const left=Math.max(.143,reverse+.083),right=gap+.079;
      const mid=q.x+(right-left)*.5;
      const aim=[mid,.082,0];
      if(side){camera.position.set(mid,.082,4);camera.up.set(0,1,0);}
      else {
        const pose=orbit.pose(rig,aim,4);
        camera.position.set(...pose.position);camera.up.set(...pose.up);
      }
      camera.lookAt(...aim);camera.updateMatrixWorld(true);
      const matrix=camera.matrixWorldInverse.elements;
      const ex=(left+right)*.5,ey=.186,ez=.132;
      const halfWidth=Math.abs(matrix[0])*ex+Math.abs(matrix[4])*ey+Math.abs(matrix[8])*ez;
      const halfHeight=Math.abs(matrix[1])*ex+Math.abs(matrix[5])*ey+Math.abs(matrix[9])*ez;
      let span=Math.max(.219,.414/aspect,(halfWidth+.026)/aspect,halfHeight+.024),offset=0;
      const near=clamp(1-(q.x-root.FrictionCore.START_X)/blockWidth,0,1);
      if(!side&&near>0&&!lifting&&!(moving&&locked)){
        const fit=fitCoverage(span,aspect,matrix,q),blend=near*near*(3-2*near);
        span+=blend*(fit.span-span);offset=blend*fit.offset;
      }
      framing=moving&&locked?locked:lifting&&framing?framing:{mid,span:span/zoom,offset:offset/zoom};
      camera.position.x+=framing.mid-mid;camera.updateMatrixWorld(true);
      camera.top=framing.offset+framing.span;camera.bottom=framing.offset-framing.span;
      camera.left=-framing.span*aspect;camera.right=framing.span*aspect;
      camera.updateProjectionMatrix();
      baseShadow.visible=camera.position.y>=0;
    }
    function render({state:q,camera:rig=standard,view='orbit',vectors=false}={}) {
      if(dead||!q)return;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(w>880?1.15:1.5,root.devicePixelRatio||1);
      if(w!==width||h!==height||pr!==dpr){
        width=w;height=h;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);
      }
      const next=[q.x,q.hand,q.mass,q.surface].join('/');
      if(next!==lastModel) {
        lastModel=next;
        block.position.x=forces.position.x=q.x;
        mountPucks(Math.round(q.mass*4)-1);
        hand.position.x=q.hand;spring.position.x=q.x+springStart;
        extend(Math.max(rest,q.hand-q.x-springStart-springEnd));
        insert.material=surface(q.surface);insert.userData.surface=q.surface;
        hand.updateMatrixWorld(true);block.updateMatrixWorld(true);spring.updateMatrixWorld(true);
      }
      readForce((Math.round(q.pull*100+1e-9)/100).toFixed(2));
      const unit=.052;
      const reverse=vectors?unit*Math.max(Math.abs(q.friction),Math.abs(q.stopReaction||0)):0;
      frame(q,rig,view==='side',reverse);
      const origin=vectors?project(q.x,H,0):null;
      // Never overlay a force on a hidden block through the opaque platform.
      forces.visible=!!origin&&belongs(castScreen(origin[0]/width,origin[1]/height)?.object,block);
      if(vectors) {
        const layout=labelLayout(2*framing.span/height);
        showPull(q.pull,unit,layout);showFriction(q.friction,unit,layout);showStop(q.stopReaction||0,unit,layout);
      }
      renderer.render(scene,camera);
    }
    function destroy(){
      if(dead)return;
      dead=true;resources.forEach(a=>a.dispose());resources.clear();
      scene.environment=null;scene.clear();renderer.dispose();
    }
    return Object.freeze({render,project,pick,railDelta,holdPuck,movePuck,dropPuck,cancelPuck,destroy,
      beginDrag(){moving=true;locked=framing;},endDrag(){moving=false;locked=null;}});
  }
  return Object.freeze({create});
});
