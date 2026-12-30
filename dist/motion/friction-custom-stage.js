/* A horizontal, tension-only dynamometer. World units = metres. X is measured
 * at the block's index and at the centre of the orange handle, not the hook.
 * Camera motion cannot change a reading. No remote assets or animation loop.
 * Calibrated moving parts use the solver snapshot, never the current pointer.
 * The longer base supports the softest valid spring, but block travel is fixed.
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FrictionStage = api;
})(globalThis, function (root) {
  'use strict';
  const PI = Math.PI, TAU = 2 * PI, H = .105;
  const BLOCK_X=.202, TRACK_START=.30, TRACK_END=2.40, REST=.30, MAX_PULL=10;
  const VALUE_A = 215*PI/180, VALUE_B = -35*PI/180;
  const angleFor=n=>VALUE_A+(VALUE_B-VALUE_A)*n/MAX_PULL;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const standard = {azimuth:335, elevation:24, zoom:1};
  function create(canvas) {
    const T = root.THREE, orbit = root.BuoyancyOrbit;
    if (!T || !orbit || !canvas) return null;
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
        if(id==='custom') {
          // A neutral interchangeable insert, not a material claim for entered coefficients.
          const bg=c.createLinearGradient(0,0,0,h);
          bg.addColorStop(0,'#c8dde0');bg.addColorStop(.17,'#d9e6e8');
          bg.addColorStop(.53,'#c4d9dd');bg.addColorStop(.9,'#d1e4e7');
          c.fillStyle=bg;c.fillRect(0,0,w,h);
          for(let i=0;i<4100;++i) {
            c.fillStyle=['#42717e11','#ffffff33','#6d969b0e'][i%3];
            c.fillRect(w*random(),h*random(),1+6*random(),.3+1.45*random());
          }
          c.strokeStyle='#edf8f8';c.lineWidth=2;
          for(const y of [19,h-19]){c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke();}
          return;
        }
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
      return surfaces[id]=metal('#ffffff',.015,id==='wood'?.56:id==='custom'?.66:.88,{map,
        ...(id==='wood'||id==='custom'?{}:{bumpMap:map,bumpScale:id==='felt'?.00018:.00035})});
    }
    const bench=group(scene,'track');
    const length=3.76, center=1.76;
    const shell=box(bench,length,.051,.419,dark,center,-.052,0,.009);
    shell.name='track-body';
    box(bench,length-.009,.028,.409,steel,center,-.024,0,.006);
    box(bench,length-.016,.018,.288,soft,center,-.0135,0,.004);
    const insert=box(bench,length-.025,.011,.279,surface('wood'),center,-.0055,0,.0025);
    // Fill the depth buffer before shading the concealed supporting layers.
    insert.renderOrder=-1;
    insert.name='replaceable-surface';
    // The metre scales are mirrored by layout, not by mirroring the glyphs.
    // Their zero datum and the block's position markers share world X.
    function rulerMap(side) {
      return paint(4096,110,(c,w,h)=>{
        c.fillStyle='#f1f9f7';c.fillRect(0,0,w,h);
        c.textBaseline='middle';c.textAlign='center';
        const at=x=>w*(side>0?(x+.10)/3.72:1-(x+.10)/3.72);
        for(let i=0;i<=360;++i) {
          const x=at(i*.01);
          c.fillStyle=i===30||i===240?'#bb551d':i%50===0?'#12716c':'#254557';
          c.fillRect(x-(i%10?1:2),0,i%10?2:4,i%10===0?36:i%5===0?23:12);
          if(i%10===0) {
            c.font='bold 40px Arial,sans-serif';
            c.fillText((i/100).toFixed(1),x,60);
          }
        }
        c.font='bold 31px Arial,sans-serif';c.fillStyle='#254557';
        c.fillText('m',at(-.067),56);
      });
    }
    for(const side of [-1,1]) {
      box(bench,length-.036,.008,.057,cream,center,-.006,.172*side,.0025);
      const ticks=face(bench,3.72,.054,ink('#fff',{map:rulerMap(side)}),center,-.00175,.172*side,true);
      if(side<0){ticks.rotation.order='YXZ';ticks.rotation.y=PI;}
      box(bench,length-.018,.005,.002,teal,center,-.045,side*.2096);
      for(const x of [-.071,.73,1.60,2.53,3.58]) {
        rod(bench,.028,.017,soft,x,-.088,side*.152).name='isolation-foot';
        rod(bench,.024,.01,steel,x,-.079,side*.152);
        rod(bench,.008,.003,steel,x,-.061,side*.21,'z',false);
        box(bench,.009,.0018,.001,dark,x,-.061,side*.212,0,false).rotation.z=.52;
      }
    }
    const housingEnds=[center-length/2+.015,center+length/2-.015];
    for(const x of housingEnds) {
      box(bench,.026,.073,.427,teal,x,-.036,0,.008);
      for(const z of [-.162,.162])rod(bench,.006,.003,steel,x,.001,z);
    }
    // Deliberately built underside: bonded ribs need no photographic floor
    // and the track can pass both polar views. Keep this thin in side view.
    const backbone=group(bench,'underbody-bracing');
    for(const z of [-.112,.112])box(backbone,length-.112,.017,.016,steel,center,-.083,z,.0032);
    for(const x of [-.065,.76,1.60,2.46,3.55]) {
      box(backbone,.021,.013,.332,teal,x,-.0835,0,.0023);
      for(const z of [-.112,0,.112]) {
        rod(backbone,.0066,.0038,brass,x,-.0918,z);
        box(backbone,.0038,.0010,.0017,soft,x,-.0942,z,0,false).rotation.y=.61;
      }
    }
    const tag=paint(512,96,(c,w,h)=>{
      c.fillStyle='#e2eaeb';c.fillRect(0,0,w,h);c.fillStyle='#34545d';
      c.strokeStyle='#a2b8bd';c.lineWidth=3;c.strokeRect?.(6,6,w-12,h-12);
      c.font='bold 58px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';
      c.fillText('M–07  /  TRACK',w*.5,h*.52);
    });
    face(backbone,.304,.061,ink('#fff',{map:tag}),1.70,-.0782,0,true).rotation.x=PI/2;
    // Twin low stops meet the front wall of the block at x=2.40 m, where
    // the ideal model redirects the instrument tension into stop reaction.
    // Real centre slot between stops leaves the aligned spring unobstructed.
    const stops=group(bench,'track-stops',TRACK_END+BLOCK_X/2,0,0);
    for(const z of [-.065,.065]){
      box(stops,.051,.053,.040,orange,.0285,.0265,z,.0044);
      const pad=box(stops,.003,.032,.030,orangeDark,.0015,.027,z,.00065);
      pad.name='limit-pad';
      box(stops,.075,.007,.050,steel,.038,-.0035,z,.0023);
      rod(stops,.006,.004,steel,.037,.054,z);
      rod(stops,.0023,.0028,dark,.037,.056,z);
    }
    const startDatum=group(bench,'track-start-datum',TRACK_START,0,0);
    for(const z of [-.128,.128])box(startDatum,.0023,.0006,.0237,orange,0,.00040,z);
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
    const body=box(block,BLOCK_X,.147,.176,woodBlock,0,.0735,0,.009);
    body.name='wood-block';
    const mark=paint(432,130,()=>{},2), massMark=ink('#fff',{map:mark});
    mark.generateMipmaps=false;mark.minFilter=T.LinearFilter;
    let lastMass=NaN;
    function markMass(mass) {
      if(mass===lastMass)return;
      lastMass=mass;
      const c=mark.image.getContext('2d'),w=mark.image.width,h=mark.image.height;
      c.fillStyle='#f7f1de';c.fillRect(0,0,w,h);
      c.fillStyle='#514027';c.font='bold 78px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';
      const grams=mass*1000;
      c.fillText(String(Math.round(grams*100)/100)+' g',w/2,h*.53,w*.92);
      mark.needsUpdate=true;
    }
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
    // For freely edited values this single identically shaped cartridge
    // indicates a continuously chosen *total* mass without implying that the
    // wooden body's density is known or discrete pucks can give every value.
    const ballast=group(block,'variable-ballast',0,.147,0);
    rod(ballast,.060,.004,springSteel,0,.002,0);
    rod(ballast,.063,.034,metal('#adaa99',.62,.27),0,.0205,0);
    ring(ballast,.061,.0019,brass,0,.006,0,'y');
    rod(ballast,.062,.009,brass,0,.041,0);
    ring(ballast,.057,.00125,gold,0,.0464,0,'y');
    box(ballast,.084,.0014,.032,brass,0,.0461,0,.00015).name='variable-ballast-mass-label-seat';
    face(ballast,.084,.032,massMark,0,.0469,0,true);
    for(let i=0;i<16;++i) {
      const a=TAU*i/16,x=.0626*Math.sin(a),z=.0626*Math.cos(a);
      const cut=box(ballast,.0016,.0179,.0010,i%2?springSteel:gold,x,.023,z,0,false);
      cut.rotation.y=a;
    }
    // Eye bolt, swivel hook and live spring lie on one horizontal axis.
    rod(block,.018,.008,steel,.103,H,0,'x');
    rod(block,.0054,.018,springSteel,.113,H,0,'x');
    ring(block,.012,.0037,steel,.126,H,0);
    tube(block,[[.153,H,0],[.148,H,0],[.14,H,.009],[.132,H,.009],[.13159,H,0],[.132,H,-.009],[.14,H,-.009]],.0027,springSteel);
    rod(block,.010,.010,steel,.154,H,0,'x');
    const hand=group(scene,'hand',0,H,0);
    const handShadow=face(hand,.223,.118,contact,.002,-H+.00039,-.049,true);
    const spring=group(scene,'spring',0,H,0);
    const springStart=.159, springEnd=.072, rest=REST-springStart-springEnd;
    const turns=8, seg=turns*24, wire=.0026, radius=.0185;
    const helix=[];
    for(let i=0;i<=seg;++i) {
      const f=i/seg,a=f*turns*TAU;
      helix.push([f*rest,Math.sin(a)*radius,Math.cos(a)*radius]);
    }
    helix.unshift([0,0,0]); helix.push([rest,0,0]);
    const coil=tube(spring,helix,wire,springSteel,176);
    coil.name='extension-spring';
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
      pos.needsUpdate=true;updateCoilNormals(length);coilBounds(length);priorLength=length;
    }
    // The stretched coil is a real occluder. Keep its broad phase current
    // without walking the deforming vertices again during every frame.
    function coilBounds(length) {
      coil.geometry.boundingBox??=new T.Box3();
      coil.geometry.boundingBox.min.set(-.004,-.023,-.023);
      coil.geometry.boundingBox.max.set(length+.004,.023,.023);
      coil.geometry.boundingSphere??=new T.Sphere();
      coil.geometry.boundingSphere.center.set(length*.5,0,0);
      coil.geometry.boundingSphere.radius=Math.hypot(length*.5+.004,.023);
    }
    coilBounds(rest);
    rod(hand,.012,.017,steel,-.064,0,0,'x');
    rod(hand,.023,.016,teal,-.053,0,0,'x');
    rod(hand,.018,.008,gold,-.044,0,0,'x');
    const grip=group(hand,'grip');
    const hoop=ring(grip,.044,.009,orange,0,0,0);hoop.name='orange-grip';
    const gripBar=rod(grip,.013,.057,orange,.04,0,0);gripBar.name='orange-grip-ribbed-edge';
    for(let i=-3;i<=3;++i)ring(grip,.0129,.0011,orangeDark,.04,.007*i,0,'y');
    // Real 0–10 N analogue dial, duplicated on opposites of the same meter.
    // Its angular ticks and its independently moving needle share angleFor.
    const stem=rod(hand,.008,.061,steel,-.067,.041,0);
    // Increase the physical dial, not an overlay. The body rests above the
    // finger loop; its mounting stem still joins the two solids.
    const casing=group(hand,'force-meter',-.095,.151,0);
    casing.scale.set(1.58,1.58,1);
    const meterBody=box(casing,.170,.119,.062,teal,0,0,0,.011);
    meterBody.name='calibrated-meter-housing';
    const dialSize={w:.156,h:.108};
    const dial=paint(832,576,(c,w,h)=>{
      const bg=c.createLinearGradient(0,0,0,h);
      bg.addColorStop(0,'#fdfffd');bg.addColorStop(.92,'#dfedeb');
      c.fillStyle=bg;c.fillRect(0,0,w,h);
      const unit=w/dialSize.w,cy=h*.5,cx=w*.5,arc=.043*unit;
      c.strokeStyle='#204f61';c.lineWidth=3.8;c.beginPath();
      c.arc(cx,cy,arc,-VALUE_A,-VALUE_B);c.stroke();
      c.textAlign='center';c.textBaseline='middle';
      for(let t=0;t<=50;++t) {
        const n=t/5,a=angleFor(n),major=t%5===0,number=t===0||t===25||t===50;
        const st=arc-(number?24:major?17:11);
        c.strokeStyle=n===MAX_PULL?'#b5481e':number?'#17495c':'#53808a';
        c.lineWidth=number?5.3:major?3.6:2.7;c.beginPath();
        c.moveTo(cx+st*Math.cos(a),cy-st*Math.sin(a));
        c.lineTo(cx+arc*Math.cos(a),cy-arc*Math.sin(a));c.stroke();
        if(number) {
          const rad=.054*unit;
          c.font='bold 76px Arial,sans-serif';
          c.fillStyle=n===MAX_PULL?'#ae4215':'#234857';
          let y=cy-rad*Math.sin(a);
          if(n===5){
            // The middle numeral sits at the top of the physical face.
            // Fit its ink into the actual gap above the original radial
            // graduation, using this canvas's font metrics. Keep the
            // other numerals, the engraved arc, ticks and needle unchanged.
            const top=1,bottom=cy-arc-c.lineWidth/2-1;
            for(let size=76;size>=73;size--){
              c.font='bold '+size+'px Arial,sans-serif';
              const mark=c.measureText(String(n)),up=mark.actualBoundingBoxAscent,down=mark.actualBoundingBoxDescent;
              if(!Number.isFinite(up)||!Number.isFinite(down)||up<0||down<0){
                c.font='bold 73px Arial,sans-serif';y=(top+bottom)/2;break;
              }
              y=top+up;
              if(y+down<=bottom)break;
              if(size===73)y=(top+bottom+up-down)/2;
            }
          }
          c.fillText(n,cx+rad*Math.cos(a),y);
        }
      }
      c.fillStyle='#286675';c.font='bold 31px Arial,sans-serif';
      c.fillText('N',cx,cy-67);
      c.fillStyle='#6d8586';c.font='bold 23px Arial,sans-serif';
      c.fillText('0–10 N',cx,cy+91);
    });
    const sideDial=ink('#ffffff',{map:dial});
    const digits=paint(384,102,()=>{},2);
    digits.generateMipmaps=false;digits.minFilter=T.LinearFilter;
    digits.name='force-digits';
    const meter=ink('#ffffff',{map:digits}), needles=[];
    const needleShape=new T.Shape();
    needleShape.moveTo(-.0032,-.011);needleShape.lineTo(-.00205,.006);
    needleShape.lineTo(0,.0416);needleShape.lineTo(.00205,.006);
    needleShape.lineTo(.0032,-.011);needleShape.closePath();
    // A shallow solid enamel pointer, only a small working clearance
    // above the engraved dial. The former raised plane read several
    // minor ticks off when seen obliquely, even on otherwise readable faces.
    const pointerMat=ink('#df481d',{side:T.DoubleSide}),
      needleGeometry=new T.ExtrudeGeometry(needleShape,{depth:.00012,bevelEnabled:false});
    for(const side of [-1,1]) {
      const panel=group(casing,'display-'+side);panel.rotation.y=side<0?PI:0;
      box(panel,.161,.110,.006,dark,0,0,.0307,.0041);
      face(panel,dialSize.w,dialSize.h,sideDial,0,0,.034).name='force-dial-face';
      const needle=mesh(panel,needleGeometry,pointerMat,0,0,.03424);
      needle.name='analogue-needle';needles.push(needle);
      // The existing pivot retains its external cap height and reaches
      // down to its seat through the pointer, instead of hovering above it.
      rod(panel,.00415,.00670,brass,0,0,.03700,'z');
      rod(panel,.0016,.0018,dark,0,0,.041,'z');
      // Repeat the exact index as a separate LCD visible on either side and overhead.
      // Leave physical room for the low pointer at both ends of the scale.
      // The same LCD and bezel remain fully seated on the original panel.
      box(panel,.073,.028,.004,dark,0,-.041,.0344,.0022);
      face(panel,.069,.024,meter,0,-.041,.03655).name='force-readout-face';
      for(const dx of [-.066,.066])rod(panel,.00175,.0017,steel,dx,-.040,.0348,'z');
    }
    box(casing,.116,.004,.036,dark,0,.0598,0,.0011);
    face(casing,.111,.032,meter,0,.06195,0,true);
    let reading='';
    function readForce(value) {
      const physical=clamp(value,0,MAX_PULL);
      for(const needle of needles) {
        needle.rotation.z=angleFor(physical)-PI/2;
        needle.userData.reading=physical;
      }
      const rounded=Math.round(physical*100+1e-9)/100;
      const valueText=physical>0&&physical<.01?'<0.01':
        physical<MAX_PULL&&rounded>=MAX_PULL?'<10.00':rounded.toFixed(2);
      if(reading===valueText)return;
      reading=valueText;
      const c=digits.image.getContext('2d'),w=digits.image.width,h=digits.image.height;
      c.fillStyle='#142f3a';c.fillRect(0,0,w,h);
      c.textBaseline='middle';c.textAlign='right';c.fillStyle='#def9ef';
      c.font='bold 76px monospace';c.fillText(valueText,w*.78,h*.538,w*.756);
      c.font='bold 60px Arial,sans-serif';c.fillStyle='#ffc063';c.fillText('N',w*.95,h*.55);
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
    batch(bench,[insert,shell,backbone,stops]);batch(backbone);
    batch(block,[body,weights,ballast]);batch(ballast);batch(hand,[grip,casing,stem]);
    const opaque=[];
    scene.updateMatrixWorld(true);
    scene.traverse(o=>{
      if(o.isMesh&&!o.material.transparent&&o.material.depthWrite!==false) {
        if(o!==coil&&!o.geometry.boundingBox)o.geometry.computeBoundingBox();
        opaque.push(o);
      }
    });
    const visual=o=>{
      if(!o.material.visible||o.material.opacity<=0)return false;
      for(let n=o;n;n=n.parent)if(!n.visible)return false;
      return true;
    };
    const belongs=(o,group)=>{
      for(let n=o;n;n=n.parent)if(n===group)return true;
      return false;
    };
    const tmp=new T.Vector3(),cast=new T.Raycaster(),cursor=new T.Vector2();
    const firstSolid=()=>cast.intersectObjects(opaque.filter(visual),false)[0];
    function castScreen(x,y) {
      cursor.set(2*x-1,1-2*y);
      cast.setFromCamera(cursor,camera);
      return firstSolid();
    }
    function visibleRim() {
      for(let i=0;i<8;i++) {
        const a=TAU*i/8,p=project(hand.position.x+.044*Math.cos(a),H+.044*Math.sin(a),0);
        if(p[0]<0||p[0]>width||p[1]<0||p[1]>height)continue;
        if(belongs(castScreen(p[0]/width,p[1]/height)?.object,grip))return true;
      }
      return false;
    }
    const rect=()=>canvas.getBoundingClientRect?.()||{left:0,top:0,width,height};
    let width=1,height=1,dpr=0,dead=false,moving=false,locked=null,framing=null,lastModel='',massFrame=null;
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
    function pick(x,y) {
      if(dead||!framing)return null;
      const r=rect();if(!r.width||!r.height||railDelta(x,y,x,y)===null)return null;
      const u=(x-r.left)/r.width,v=(y-r.top)/r.height;
      if(u<0||u>1||v<0||v>1)return null;
      const front=castScreen(u,v);
      if(belongs(front?.object,grip))return 'hand';

      // The circular hole is part of the grasp even if the real track is
      // visible behind it. The rest of that track must not become a handle.
      const ray=cast.ray;
      if(Math.abs(ray.direction.z)>1e-7) {
        const t=-ray.origin.z/ray.direction.z;
        const dx=ray.origin.x+t*ray.direction.x-hand.position.x,dy=ray.origin.y+t*ray.direction.y-H;
        if(t>0&&dx*dx+dy*dy<.034**2&&(!front||front.distance>=t+.0005))
          return visibleRim()?'hand':null;
      }
      if(front)return null;
      // Keep the small touch allowance, but only in empty pixels next to
      // visible orange geometry. No click-through on the stand or meter.
      const p=project(hand.position.x,H,0);
      const pad=Math.max(16,.050*r.height/(camera.top-camera.bottom));
      return Math.hypot(x-r.left-p[0]*r.width/width,y-r.top-p[1]*r.height/height)<=pad&&visibleRim()?'hand':null;
    }
    // A read-only teacher shortcut: only the current, unobstructed stock
    // ballast is a mass control. It cannot borrow the hand's touch margin
    // or create a measurement receipt.
    const massPose=(rig,view)=>[rig?.azimuth,rig?.elevation,rig?.zoom,rig?.fitTrack===true,view];
    function pickBallast(x,y,q,rig,view){
      const r=rect(),gl=renderer.getContext?.(),pose=massPose(rig,view);
      if(dead||moving||!massFrame||massFrame.q!==q||massFrame.frame!==renderer.info?.render?.frame||
        view!=='orbit'||!pose.every((n,i)=>n===massFrame.pose[i])||
        gl!==massFrame.gl||gl?.isContextLost?.()!==false||gl.canvas!==canvas||renderer.domElement!==canvas||
        renderer.getRenderTarget?.()!==null||
        gl.drawingBufferWidth!==canvas.width||gl.drawingBufferHeight!==canvas.height||
        canvas.hidden||root.document.hidden||!ballast.visible||
        massFrame.w!==canvas.clientWidth||massFrame.h!==canvas.clientHeight||
        !r.width||!r.height||![x,y].every(Number.isFinite))return false;
      const u=(x-r.left)/r.width,v=(y-r.top)/r.height;
      return u>=0&&u<=1&&v>=0&&v<=1&&belongs(castScreen(u,v)?.object,ballast);
    }
    function frame(q,rig,side,reverse,forward) {
      // Fit the real local apparatus plus the remaining 10N local range so a
      // teacher can reach full scale in one pull (including K=12 on mobile).
      // Never fit along the full rail merely to show the entire support board.
      const aspect=width/height, gap=q.hand-q.x,fitTrack=rig.fitTrack===true;
      const zoom=side?1:clamp(+rig.zoom||1,.72,fitTrack?1:3.2);
      const maxLocal=REST+MAX_PULL/(Number.isFinite(q.K)&&q.K>0?q.K:20);
      let left=Math.max(.153,reverse+.100),right=Math.max(gap+.076,maxLocal+.086,forward+.115);
      if(fitTrack) {
        // Whole-track guarantees both physical ends, not unused motion
        // forecasts past the end, so students can see where travel stops.
        const margin=.031;
        left=Math.max(left,q.x-(center-length/2)+margin);
        right=Math.max(gap+.076,forward+.115,center+length/2-q.x+margin);
      }
      const mid=q.x+(right-left)*.5;
      const aimY=.129,aim=[mid,aimY,0];
      if(side) {
        camera.position.set(mid,aimY,4);
        camera.up.set(0,1,0);
      } else {
        const pose=orbit.pose(rig,aim,4);
        camera.position.set(...pose.position);camera.up.set(...pose.up);
      }
      camera.lookAt(...aim);camera.updateMatrixWorld(true);
      const matrix=camera.matrixWorldInverse.elements;
      const ex=(left+right)*.5,ey=.233,ez=.220;
      const halfWidth=Math.abs(matrix[0])*ex+Math.abs(matrix[4])*ey+Math.abs(matrix[8])*ez;
      const halfHeight=Math.abs(matrix[1])*ex+Math.abs(matrix[5])*ey+Math.abs(matrix[9])*ez;
      const span=Math.max(.220,.414/aspect,(halfWidth+.028)/aspect,halfHeight+.021)/zoom;
      framing=moving&&locked&&locked.fitTrack===fitTrack?locked:{mid,span,fitTrack};
      camera.position.x+=framing.mid-mid;camera.updateMatrixWorld(true);
      camera.top=framing.span;camera.bottom=-framing.span;
      camera.left=-framing.span*aspect;camera.right=framing.span*aspect;
      camera.updateProjectionMatrix();
      baseShadow.visible=camera.position.y>=0;
      baseShadow.scale.x=fitTrack?length+.13:4.68;
    }
    function render({state:q,camera:rig=standard,view='orbit',vectors=false}={}) {
      massFrame=null;
      if(dead||!q)return;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(w>880?1.15:1.5,root.devicePixelRatio||1);
      if(w!==width||h!==height||pr!==dpr){
        width=w;height=h;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);
      }
      const next=[q.x,q.hand,q.mass,q.surface,!!q.params].join('/');
      if(next!==lastModel) {
        lastModel=next;
        block.position.x=forces.position.x=q.x;
        const fixedPucks=!q.params&&q.surface!=='custom'&&Number.isInteger(q.mass*4)&&q.mass>=.25&&q.mass<=1;
        weights.visible=fixedPucks;
        weights.children.forEach((weight,i)=>weight.visible=i<Math.round(q.mass*4)-1);
        ballast.visible=!fixedPucks;
        block.getObjectByName('weight-shadow').visible=!fixedPucks||weights.children[0].visible;
        markMass(q.mass);
        hand.position.x=q.hand;spring.position.x=q.x+springStart;
        const extension=Math.max(0,q.hand-q.x-REST);
        coil.userData.extension=extension;
        extend(rest+extension);
        insert.material=surface(q.surface);insert.userData.surface=q.surface;
        hand.updateMatrixWorld(true);block.updateMatrixWorld(true);spring.updateMatrixWorld(true);
      }
      readForce(q.pull);
      const unit=.052;
      const reverse=vectors?unit*Math.max(Math.abs(q.friction),Math.abs(q.stopReaction||0)):0;
      frame(q,rig,view==='side',reverse,vectors?unit*Math.abs(q.pull):0);
      const origin=vectors?project(q.x,H,0):null;
      // Screen-facing force labels are useful from a clear view of the
      // block, but may not appear to act on an opaque track from below.
      forces.visible=!!origin&&belongs(castScreen(origin[0]/width,origin[1]/height)?.object,block);
      if(vectors) {
        const layout=labelLayout(2*framing.span/height);
        showPull(q.pull,unit,layout);showFriction(q.friction,unit,layout);showStop(q.stopReaction||0,unit,layout);
      }
      const before=renderer.info?.render?.frame,gl=renderer.getContext?.();
      renderer.render(scene,camera);
      if(Number.isSafeInteger(before)&&renderer.info.render.frame===before+1&&gl?.canvas===canvas&&
        gl===renderer.getContext?.()&&gl.isContextLost?.()===false&&renderer.getRenderTarget?.()===null)
        massFrame={q,pose:massPose(rig,view),frame:before+1,gl,w:canvas.clientWidth,h:canvas.clientHeight};
    }
    function destroy(){
      if(dead)return;
      dead=true;resources.forEach(a=>a.dispose());resources.clear();
      scene.environment=null;scene.clear();renderer.dispose();
    }
    return Object.freeze({render,project,pick,pickBallast,railDelta,destroy,
      beginDrag(){moving=true;locked=framing;},endDrag(){moving=false;locked=null;}});
  }
  return Object.freeze({create});
});
