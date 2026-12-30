/* A tangible ideal dynamics cart, not a collision simulator.
 * World units are metres. Its index (not the front axle or bumper)
 * is at the exact core x. No local time or momentum/force integration. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.AccelerationStage=api;
})(globalThis,function build(root){
  'use strict';
  const PI=Math.PI,HALF=PI/2,TAU=PI*2;
  const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
  const finite=(x,d=0)=>Number.isFinite(x)?x:d;
  const F=4,CC=2,TRACK=4.60,CART=.261, WHEEL=.0505,RZ=.109,AXLE_X=.159,TREAD=.035;
  const SIDE_SCALE_SURFACE=.26805;
  const defaultView={azimuth:345,elevation:26,zoom:1};
  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe8f5f7,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const original=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 47% 37%,#fcfefb 0%,#eaf4f0 50%,#dce9eb 100%)';
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,70);
    return assemble(T,scene,(k)=>root.document.createElement(k),renderer.capabilities?.getMaxAnisotropy?.()||1,
      {canvas,renderer,camera,orbit,original});
  }
  // Renderer-free adapter for the existing course apparatus. Attach exactly one object
  // to the caller's Group. Never allocate a scene, canvas renderer, lights or camera.
  function createApparatus({THREE:T,mount,makeCanvas,maxAnisotropy=1}={}){
    if(!T?.Group||!mount?.isObject3D||typeof makeCanvas!=='function')return null;
    const rig=new T.Group();rig.name='4 m acceleration rail | original classroom apparatus';
    // Do not partially attach a failed apparatus to the visitor's scene.
    const assets=new Set();
    try{const model=assemble(T,rig,makeCanvas,maxAnisotropy,null,assets);mount.add(rig);return model;}
    catch(_){rig.removeFromParent();assets.forEach(a=>a.dispose());assets.clear();rig.clear();return null;}
  }
  function assemble(T,scene,makeCanvas,maxAnisotropy,standalone,own=new Set()){
    const {canvas,renderer,camera,orbit,original}=standalone||{};
    const keep=o=>{own.add(o);return o;};
    const at=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const group=(p,name,...pos)=>{const o=at(p,new T.Group(),...pos);o.name=name;return o;};
    const mesh=(p,q,m,...pos)=>at(p,new T.Mesh(keep(q),m),...pos);
    const flat=(col,opt={})=>keep(new T.MeshBasicMaterial({color:col,...opt}));
    const mat=(col,spec='#6e8594',slick=49,opt={})=>keep(new T.MeshPhongMaterial({color:col,specular:spec,shininess:slick,...opt}));
    function canvasTile(w,h,draw){
      const p=makeCanvas('canvas');p.width=w;p.height=h;
      if(draw)draw(p.getContext('2d'),w,h);return p;
    }
    function paint(w,h,draw){
      const map=keep(new T.CanvasTexture(canvasTile(w,h,draw)));
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,Math.max(1,finite(maxAnisotropy,1)));return map;
    }
    function text(c,value,x,y,size,color,w=Infinity,weight='700',font='Arial, Microsoft YaHei, sans-serif'){
      c.font=weight+' '+size+'px '+font;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
      if(Number.isFinite(w))c.fillText(value,x,y,w);else c.fillText(value,x,y);
    }
    function grad(c,w,h,colors,horizontal=false){
      const g=c.createLinearGradient(0,0,horizontal?w:0,horizontal?0:h);
      for(const [i,col] of colors)g.addColorStop(i,col);
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }
    const studio=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>canvasTile(128,128,(c,w,h)=>{
      grad(c,w,h,[[0,'#faffff'],[.29,'#cce3ea'],[.43,'#8aa8b6'],[.52,'#385963'],[.62,'#a0bfc6'],[1,'#edf6f8']]);
      c.fillStyle='#fffffd';
      if(i===2)c.fillRect(0,0,w,h);
      else{c.fillRect(7+i*4,6,24,85);c.fillRect(71,15,41,43);c.fillRect(20,95,74,7);}
    }))));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const alloy=(col,reflectivity=.45,extras={})=>mat(col,'#deeff7',96,
      {envMap:studio,combine:T.MixOperation,reflectivity,...extras});
    if(standalone){
      scene.add(new T.HemisphereLight(0xf8ffff,0xc9dce0,1.62));
      at(scene,new T.DirectionalLight(0xfffbeb,1.86),-6,12,8);
      at(scene,new T.DirectionalLight(0xcbe9ff,.91),9,5,-8);
    }
    const steel=alloy('#b4c7d2'),aluminium=alloy('#88a4b2',.21),
      ice=mat('#cfdee3'),bone=mat('#e8f1f2'),white=mat('#f8fcf9'),ink=mat('#28434f'),
      rubber=mat('#233a46','#324e5a',17),acrylic=mat('#e5f8fa','#fcffff',120);
    const unit=keep(new T.PlaneGeometry(1,1)),cube=keep(new T.BoxGeometry()),
      cy=keep(new T.CylinderGeometry(1,1,1,80)),rings=new Map(),boxes=new Map();
    function box(g,w,h,d,m,x=0,y=0,z=0,r=0){
      let geo=cube;
      if(r){
        const key=[w,h,d,r].join('|');geo=boxes.get(key);
        if(!geo){
          const n=5,s=[w,h,d],v=new T.Vector3(),p=new T.Vector3();
          r=Math.min(w*.49,h*.49,d*.49,r);geo=new T.BoxGeometry(w,h,d,n,n,n);
          const {position:a,normal:b}=geo.attributes;
          for(let i=0;i<a.count;i++){
            v.fromBufferAttribute(a,i);
            for(let k=0;k<3;k++){
              const j=Math.round(n*(v.getComponent(k)/s[k]+.5));
              p.setComponent(k,(j<3?-1:1)*(s[k]*.5-r));
              v.setComponent(k,j<3?j-2:j-3);
            }
            v.normalize();b.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(p);a.setXYZ(i,v.x,v.y,v.z);
          }
          boxes.set(key,geo);
        }
      }
      const o=mesh(g,geo,m,x,y,z);
      if(!r)o.scale.set(w,h,d);
      return o;
    }
    function disc(g,r,h,m,x,y,z){
      const o=mesh(g,cy,m,x,y,z);o.scale.set(r,h,r);return o;
    }
    function ring(g,r,w,m,x,y,z){
      const k=r+':'+w;if(!rings.has(k))rings.set(k,new T.TorusGeometry(r,w,9,72));
      const o=mesh(g,rings.get(k),m,x,y,z);o.rotation.x=-HALF;return o;
    }
    function face(g,w,h,m,x,y,z,tilt=0){
      const o=mesh(g,unit,m,x,y,z);o.scale.set(w,h,1);o.rotation.x=tilt;return o;
    }
    function fastener(g,x,y,z,r=.116,under=false){
      const sign=under?-1:1;
      disc(g,r*1.12,.033,ink,x,y,z);disc(g,r,.036,steel,x,y+sign*.021,z);
      box(g,r*1.48,.008,r*.27,rubber,x,y+sign*.042,z).rotation.y=x*z>0?.7:-.56;
    }
    const shadeMap=paint(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
      for(const [a,b] of [[0,.80],[.53,.57],[.75,.17],[1,0]])g.addColorStop(a,'rgba(38,75,91,'+b+')');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    const contact=flat('#fff',{map:shadeMap,transparent:true,depthWrite:false,opacity:.55});
    const track=group(scene,'track'),body=group(track,'rail-assembly'),rulers=group(track,'rulers');
    const cart=group(scene,'cart'),loads=group(cart,'ballast',0,.159,0),vectors=group(scene,'vectors');
    const orange=alloy('#df792c',.34),amber=mat('#f0a652'),dark=alloy('#263d49',.32),
      sage=mat('#498d85'),silver=alloy('#c2d8df'),railBlue=mat('#9dbcbd'),
      black=mat('#202e3a','#48616a',34),insulator=mat('#304453'),gold=alloy('#d5a45b'),
      cadet=alloy('#6c8492',.43);
    function along(g,rad,length,m,x,y,z,axis='y'){
      const o=disc(g,rad,length,m,x,y,z);
      if(axis==='x')o.rotation.z=-HALF;
      if(axis==='z')o.rotation.x=HALF;
      return o;
    }
    const frame=group(body,'open-track-supports');
    // Two real slender rails preserve a view of the bogie bottom; there is
    // no continuous floor, invisible floating slab, or crossbeam under it.
    for(const s of [-1,1]){
      box(body,TRACK,.024,.037,steel,CC,-.012,RZ*s,.0031).name='wheel-rail';
      // Seat the running rail into its beam by 0.5 mm; keep the beam bottom
      // and the actual running surface fixed. The undercarriage stays open.
      box(frame,TRACK-.018,.041,.049,dark,CC,-.044,RZ*s,.0030);
      box(frame,TRACK-.024,.013,.048,sage,CC,-.067,RZ*s,.0024);
      box(frame,TRACK-.044,.005,.022,aluminium,CC,-.046,(RZ+.0255)*s,.00091);
      box(frame,TRACK-.051,.002,.010,railBlue,CC,-.039,(RZ+.0256)*s,.00043);
      // Each narrow beam is supported independently on its *outside*.
      for(const x of [-.237,.452,1.22,2.00,2.78,3.54,4.235]){
        const bracket=box(frame,.057,.096,.126,aluminium,x,-.101,s*.170,.0063);
        bracket.rotation.x=s*.31;
        box(frame,.098,.010,.114,dark,x,-.156,s*.204,.008);
        box(frame,.089,.010,.108,rubber,x,-.165,s*.204,.007);
        along(frame,.0086,.0074,steel,x,-.065,s*.143,'z');
        box(frame,.010,.0014,.0018,ink,x,-.065,s*.147,.00042).rotation.z=.55;
      }
      for(const x of [-.282,4.282]){
        box(frame,.038,.075,.069,sage,x,-.038,RZ*s,.0074);
        along(frame,.007,.0044,steel,x,-.019,RZ*s,'x');
        box(frame,.0019,.010,.0041,dark,x+(x<0?-.020:.020),-.019,RZ*s).rotation.x=.29;
      }
    }
    function rulerFace(s){
      const rulerU=(w,x)=>w*(s>0?x+.15:4.15-x)/4.30;
      const m=paint(4096,132,(c,w,h)=>{
        grad(c,w,h,[[0,'#ddeae7'],[.40,'#f8fbf2'],[1,'#edf5f2']]);
        const U=x=>rulerU(w,x);
        for(let i=0;i<=40;i++){
          const u=U(i/10),major=i%5===0;
          c.fillStyle=i===0||i===40?'#a95929':major?'#315765':'#7f9b93';
          // Keep the physical 0.1 m x registration, but make the tiny deck
          // engraving legible when seen from above. Separate the heavier ticks
          // from the enlarged numeral band; no change to the side graduation.
          const whole=i%10===0,stroke=whole?20:major?16:12;
          c.fillRect(u-stroke/2,0,stroke,whole?36:major?29:19);
          if(major)text(c,String(i/10),u,78,128,i===0||i===40?'#a04c21':'#315963',200);
        }
        text(c,'m',U(4.124),92,65,'#416470',66);
      });
      const o=face(rulers,4.30,.078,flat('#fff',{map:m}),CC,-.001,s*.178,-HALF);
      o.name='ruler-deck-ink';
      if(s<0){o.rotation.order='YXZ';o.rotation.y=PI;}
      box(rulers,4.31,.010,.086,aluminium,CC,-.009,s*.178,.0026);
      box(rulers,4.28,.010,.005,sage,CC,-.007,s*.219,.0015);
      box(rulers,4.25,.008,.003,cadet,CC,-.010,s*.138,.0012);
      // The original deck graduations are for looking down. The same datum
      // also wraps onto an opaque, outboard extrusion to read horizontally.
      const skirtH=.165,skirtY=-.004-skirtH*.5;
      const sideInk=paint(4096,200,(c,w,h)=>{
        grad(c,w,h,[[0,'#deeee7'],[.23,'#f2f8ee'],[.68,'#f5f9ef'],[1,'#dbeae5']]);
        function engrave(value,x,size,ink,maxWidth){
          const font=n=>'700 '+n+'px Arial, sans-serif';
          c.fillStyle=ink;c.textAlign='center';c.textBaseline='alphabetic';c.font=font(size);
          let m=c.measureText(value),height=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
          if(Number.isFinite(height)&&height>138){c.font=font(size*138/height);m=c.measureText(value);}
          c.fillText(value,x,h-9-Math.max(0,finite(m.actualBoundingBoxDescent)),maxWidth);
        }
        for(let i=0;i<=40;i++){
          const whole=i%10===0,half=i%5===0,end=i===0||i===40, u=rulerU(w,i/10);
          const stroke=whole?27:half?22:20;
          c.fillStyle=end?'#8e3d1b':whole?'#193a46':'#345965';
          c.fillRect(u-stroke/2,0,stroke,whole?47:half?38:31);
          if(whole)engrave(String(i/10),u,194,end?'#8e3d1b':'#193a46',89);
        }
        engrave('m',rulerU(w,4.108),104,'#315963',66);
      });
      box(rulers,4.30,skirtH,.010,aluminium,CC,skirtY,s*.263).name='ruler-side-backing';
      box(rulers,4.31,.006,.050,aluminium,CC,-.0065,s*.242,.0008).name='ruler-side-bracket';
      const fascia=face(rulers,4.30,skirtH,flat('#fff',{map:sideInk}),CC,skirtY,s*SIDE_SCALE_SURFACE);
      fascia.name='ruler-side-ink';if(s<0)fascia.rotation.y=PI;
      for(const x of [0,4]){
        const mark=group(rulers,'rule-'+x,x,.001,s*.175);
        box(mark,.003,.0015,.022,orange,0,0,-.025*s);
      }
    }
    rulerFace(-1);rulerFace(1);
    // Two independent runners below each original engraved fascia. Separate
    // vertical channels make a return to one coordinate visible as two marks.
    // Built on first use; the stationary tape and the moving needle are untouched.
    let tapeKit=null,shownMarks=false;
    function makeTapeKit(){
      const base=group(rulers,'observed-readers'),readers=[];
      const tone=[flat('#a44b16'),flat('#195e83')];
      const round=keep(new T.CylinderGeometry(.038,.038,.009,28)),
            lozenge=keep(new T.CylinderGeometry(.045,.045,.009,4));
      lozenge.rotateY(PI/2);
      // These passive observation markers slide on the existing groove.
      // Open the old solid saddle along its full X length, retaining the
      // physical marks and a fine clearance around the actual groove.
      // The two interior fixed risers bend behind both moving channels instead
      // of occupying the saddle when an observation lands at a riser.
      function readerStock(profile,length,z0,y0){
        const shape=new T.Shape();
        profile.forEach(([z,y],i)=>i?shape.lineTo(z-z0,y-y0):shape.moveTo(z-z0,y-y0));
        shape.closePath();
        const geo=keep(new T.ExtrudeGeometry(shape,{depth:length,bevelEnabled:false,curveSegments:1,steps:1}));
        geo.translate(0,0,-length/2);geo.rotateY(-HALF);return geo;
      }
      function clearReaderShoe(){
        // Cut the through-channel from the exact original rounded stock.
        // Preserve every exterior surface outside the removed volume;
        // only the three new internal faces form the actual guide clearance.
        const stock=box(new T.Group(),.042,.023,.014,dark,0,0,0,.002).geometry,
          p=stock.attributes.position,n=stock.attributes.normal,ix=stock.index.array,
          lo=-.00705,hi=.00705,back=-.0025,positions=[],normals=[],faces=[];
        for(let i=0;i<ix.length;i+=3)faces.push(Array.from(ix.slice(i,i+3)).map(j=>({
          p:new T.Vector3().fromBufferAttribute(p,j),n:new T.Vector3().fromBufferAttribute(n,j)
        })));
        function clip(poly,axis,limit,above){
          const out=[],inside=v=>above?v.p.getComponent(axis)>=limit:v.p.getComponent(axis)<=limit;
          for(let i=0;i<poly.length;i++){
            const a=poly[i],b=poly[(i+1)%poly.length],pa=inside(a),pb=inside(b);
            if(pa)out.push(a);
            if(pa!==pb){
              const t=(limit-a.p.getComponent(axis))/(b.p.getComponent(axis)-a.p.getComponent(axis)),
                q=a.p.clone().lerp(b.p,t);
              q.setComponent(axis,limit);out.push({p:q,n:a.n.clone().lerp(b.n,t).normalize()});
            }
          }
          return out.filter((v,i)=>v.p.distanceToSquared(out[(i+out.length-1)%out.length].p)>1e-24);
        }
        function emit(a,b,c,normal=null){
          const cross=b.p.clone().sub(a.p).cross(c.p.clone().sub(a.p));
          if(cross.lengthSq()<1e-24)return;
          if(normal&&cross.dot(normal)<0)[b,c]=[c,b];
          for(const v of [a,b,c]){positions.push(...v.p.toArray());normals.push(...(normal||v.n).toArray());}
        }
        function fan(poly){for(let i=1;i+1<poly.length;i++)emit(poly[0],poly[i],poly[i+1]);}
        for(const f of faces){
          const lower=clip(f,1,lo,false),upper=clip(f,1,hi,true),
            middle=clip(clip(f,1,lo,true),1,hi,false);
          // Split both retained end regions at the same plane, so seams
          // between removed and retained triangles have matching vertices.
          for(const poly of [lower,upper]){
            fan(clip(poly,2,back,false));fan(clip(poly,2,back,true));
          }
          fan(clip(middle,2,back,true));
        }
        function section(axis,limit,u,v){
          const points=new Map(),add=q=>points.set(q.toArray().map(x=>Math.round(x*1e10)).join(','),q);
          for(const f of faces)for(let j=0;j<3;j++){
            const a=f[j].p,b=f[(j+1)%3].p,da=a.getComponent(axis)-limit,db=b.getComponent(axis)-limit;
            if(Math.abs(da)<1e-12)add(a.clone().setComponent(axis,limit));
            if(da*db<0)add(a.clone().lerp(b,da/(da-db)).setComponent(axis,limit));
          }
          const ps=[...points.values()],center=ps.reduce((c,q)=>c.add(q),new T.Vector3()).multiplyScalar(1/ps.length);
          ps.sort((a,b)=>Math.atan2(a.getComponent(v)-center.getComponent(v),a.getComponent(u)-center.getComponent(u))-
            Math.atan2(b.getComponent(v)-center.getComponent(v),b.getComponent(u)-center.getComponent(u)));
          return ps.map(p=>({p,n:new T.Vector3()}));
        }
        function cap(poly,normal){
          const center={p:poly.reduce((q,v)=>q.add(v.p),new T.Vector3()).multiplyScalar(1/poly.length),n:normal};
          for(let i=0;i<poly.length;i++)emit(center,poly[i],poly[(i+1)%poly.length],normal);
        }
        cap(clip(section(1,lo,0,2),2,back,false),new T.Vector3(0,1,0));
        cap(clip(section(1,hi,0,2),2,back,false),new T.Vector3(0,-1,0));
        cap(clip(clip(section(2,back,0,1),1,lo,true),1,hi,false),new T.Vector3(0,0,-1));
        const geo=keep(new T.BufferGeometry());geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
      }
      const shoeStock=clearReaderShoe(),
      supportStock=readerStock([
        [.243,-.159],[.244,-.158],[.260,-.158],[.261,-.159],[.261,-.162],
        [.235,-.188],[.235,-.311],[.234,-.312],[.218,-.312],[.217,-.311],
        [.217,-.188],[.243,-.162]
      ],.022,.252,-.235);
      for(const s of [-1,1]){
        for(const x of [-.105,1.31,2.69,4.105]){
          if(x<0||x>F){box(base,.022,.154,.018,cadet,x,-.235,s*.252,.003).name='reader-support';continue;}
          const support=mesh(base,supportStock,cadet,x,-.235,s*.252);
          support.name='reader-support';support.scale.z=s;
        }
        [0,1].forEach((i)=>{
          // Keep even the proud white index inboard of the existing
          // numeric fascia: an underside orbit cannot mask its printed ink.
          const y=-.207-.095*i,z=.251;
          box(base,4.25,.013,.014,silver,CC,y,s*(z-.012),.002).name='reader-groove';
          const grip=group(base,'reader-'+(i?'two':'one'),0,y,s*(z-.003));
          const saddle=mesh(grip,shoeStock,dark,0,0,s*.001);
          saddle.name='reader-saddle';saddle.scale.z=s;
          const badge=mesh(grip,i?lozenge:round,tone[0],0,0,s*.012);
          badge.rotation.x=s*HALF;badge.name=i?'second-diamond':'first-round';
          const line=box(grip,.004,.029,.0018,white,0,.009,s*.017,.0004);
          line.name='reader-datum';
          readers.push({grip,badge,i});
        });
      }
      return {base,readers,tone};
    }
    function setReadFlags(f){
      shownMarks=!!f&&[f.one,f.two].every(x=>Number.isFinite(x)&&x>=0&&x<=F);
      if(!shownMarks){if(tapeKit)tapeKit.base.visible=false;return;}
      tapeKit??=makeTapeKit();tapeKit.base.visible=true;
      for(const {grip,badge,i} of tapeKit.readers){
        grip.position.x=i?f.two:f.one;
        badge.material=tapeKit.tone[f.ref===true?1:0];
      }
    }
    const stops={};
    for(const [key,x,sign] of [['left',0,-1],['right',4,1]]){
      const fixed=group(track,'stop-'+key,x+sign*CART,0,0);
      const p=[];
      for(const z of [-.100,.100]){
        const reshape=box(fixed,.005,.046,.051,cadet,sign*.0025,.065,z,.0014);
        reshape.name='contact-pad-'+key;p.push(reshape);
        box(fixed,.029,.059,.058,insulator,sign*.0195,.064,z,.0031);
        // Seat the stop on the running surface, with a pair of jaws against
        // the rail flanks; the height and x of the bumper face stay fixed.
        box(fixed,.038,.039,.066,sage,sign*.020,.0195,z,.0044).name='stop-mounting-shoe';
        for(const side of [-1,1])
          box(fixed,.030,.014,.0144,sage,sign*.020,-.002,Math.sign(z)*RZ+side*.0255,.00055).name='stop-mounting-jaw';
        along(fixed,.0076,.005,steel,sign*.023,.095,z);
        along(fixed,.0051,.0023,ink,sign*.023,.098,z);
      }
      const glow=flat('#e9914b');
      stops[key]={pads:p,glow};
    }
    const wheelObj=[],wheelFaces=[];
    // Four turned wheel sections share the original tyre envelope. The
    // fixed axle runs in a genuine bore; the outer cap seats in a shallow
    // counterbore beyond the axle end rather than filling the same solid.
    const wheelBore=.01350,wheelSeat=.01550,seatDepth=.0144;
    const turnedWheel=profile=>{
      const g=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),80),rows=profile.length,last=80*rows;
      // Weld the duplicated azimuth seam geometrically and omit the
      // collapsed cap petals at radius zero. Each remaining face is real.
      for(const k of ['position','normal']){
        const a=g.getAttribute(k);for(let i=0;i<rows;i++)a.setXYZ(last+i,a.getX(i),a.getY(i),a.getZ(i));
      }
      const ix=g.index.array,faces=[],axis=i=>profile[i%rows][0]===0?1:0;
      for(let i=0;i<ix.length;i+=3){const a=ix[i],b=ix[i+1],c=ix[i+2];if(axis(a)+axis(b)+axis(c)<2)faces.push(a,b,c);}
      g.setIndex(faces);return keep(g);
    };
    const wheelTyre=turnedWheel([[.042,-TREAD*.5],[WHEEL,-TREAD*.5],[WHEEL,TREAD*.5],[.042,TREAD*.5],[.042,-TREAD*.5]]),
      wheelRim=turnedWheel([[.032,-.01775],[.042,-.01775],[.042,.01775],[.032,.01775],[.032,-.01775]]),
      wheelHub=turnedWheel([[wheelBore,-.0185],[.032,-.0185],[.032,.0185],[wheelSeat,.0185],
        [wheelSeat,seatDepth],[wheelBore,seatDepth],[wheelBore,-.0185]]),
      wheelCap=turnedWheel([[0,seatDepth],[wheelSeat,seatDepth],[wheelSeat,.0185],[.011,.0185],[.011,.0205],[0,.0205]]);
    function wheelPart(g,geo,m,side,id){
      const o=mesh(g,geo,m);o.rotation.x=side*HALF;o.name=id;return o;
    }
    // One shared, depth-tested annular exposure of the index on the actual
    // hub. Used only when consecutive *visible playback* poses no longer
    // resolve which way a once-per-turn mark crossed the axle.
    const segments=48,phaseGeo=keep(new T.BufferGeometry()),tris=[];
    const phasePos=new T.BufferAttribute(new Float32Array((segments+1)*6),3);
    phasePos.setUsage(T.DynamicDrawUsage);phaseGeo.setAttribute('position',phasePos);
    for(let i=0;i<segments;i++){const k=2*i;tris.push(k,k+1,k+3,k,k+3,k+2);}
    phaseGeo.setIndex(tris);phaseGeo.boundingSphere=new T.Sphere(new T.Vector3(),.033);
    const sweptEnamel=flat('#f8fcf9',{transparent:true,depthWrite:false,side:T.DoubleSide});
    let presentedWheel=null,swept=false;
    function wheelExposure(q,recording){
      const prior=presentedWheel,delta=recording&&prior&&q.params===prior.params&&
        q.status==='running'&&q.time>prior.time ? -(q.x-prior.x)/WHEEL : 0;
      const span=Math.min(TAU,Math.abs(delta)),use=span>=(swept ? .82*PI : PI);
      if(use!==swept){
        for(const w of wheelFaces){for(const dash of w.marks)dash.visible=!use;w.trace.visible=use;}
        swept=use;
      }
      if(!use)return;
      // The sector starts on the earlier side and ends on the true current
      // index. One or more entire turns cover the full ring, not a fake
      // slowing or reversal. This is a visual exposure, not a speed sensor.
      const start=HALF-(delta>0 ? span : 0);
      for(let i=0;i<=segments;i++){
        const a=start+span*i/segments,x=Math.cos(a),y=Math.sin(a);
        phasePos.setXYZ(2*i,.0113*x,.0113*y,0);
        phasePos.setXYZ(2*i+1,.0307*x,.0307*y,0);
      }
      phasePos.needsUpdate=true;sweptEnamel.opacity=.81/span;
    }
    for(const x of [-AXLE_X,AXLE_X]){
      along(cart,.013,.245,dark,x,WHEEL,0,'z');
      for(const s of [-1,1]){
        const z=s*RZ,wheel=group(cart,'wheel',x,WHEEL,z);
        wheelPart(wheel,wheelTyre,black,1,'wheel-tyre');
        wheelPart(wheel,wheelRim,steel,1,'wheel-rim');
        wheelPart(wheel,wheelHub,ink,s,'wheel-hub');
        wheelPart(wheel,wheelCap,steel,s,'wheel-blind-cap');
        const marks=[];
        for(let j=0;j<6;j++){
          // A single wide ivory index breaks the sixfold symmetry. Identical
          // graduations alone can look stationary or backwards at classroom
          // playback rates. This is seated on the turning hub, not a second
          // clock: like the other five marks it inherits the exact wheel pose.
          const a=j*TAU/6,index=j===0,rad=index ? .021 : .0225;
          const dash=box(wheel,index ? .0175 : .004,index ? .0194 : .018,.003,
            index ? white : cadet,rad*Math.sin(a),rad*Math.cos(a),s*.0193,.0018);
          dash.rotation.z=-a;marks.push(dash);
        }
        const trace=mesh(wheel,phaseGeo,sweptEnamel,0,0,s*.02081);
        trace.name='rolling-index-exposure';trace.visible=false;wheelFaces.push({marks,trace});
        const rim=ring(wheel,.0449,.0020,cadet,0,0,s*.0183);rim.rotation.x=0;
        wheelObj.push(wheel);
      }
    }
    // The four tyres rotate around the unchanged axles. Cut actual
    // wheel pockets in both chassis layers instead of drawing a stripe
    // over the tyre intersections. The centre still carries the axles.
    function relievedLayer(w,h,y,m,id,bevel){
      const x=w*.5-bevel,z=.101-bevel,inner=RZ-TREAD*.5-.0035-bevel,
        outerX=AXLE_X+WHEEL+.0095,innerX=AXLE_X-WHEEL-.0075,corner=.0017;
      const edge=[[-x,z],[-outerX,z],[-outerX,inner],[-innerX,inner],
        [-innerX,z],[innerX,z],[innerX,inner],[outerX,inner],[outerX,z],[x,z]];
      const ring=edge.concat(edge.slice().reverse().map(([a,b])=>[a,-b]));
      const shape=new T.Shape(),p=new T.Vector2(),q=new T.Vector2(),r=new T.Vector2();
      for(let i=0;i<ring.length;i++){
        p.set(...ring[i]);
        q.set(...ring[(i+ring.length-1)%ring.length]).sub(p).setLength(corner).add(p);
        r.set(...ring[(i+1)%ring.length]).sub(p).setLength(corner).add(p);
        if(i===0)shape.moveTo(q.x,q.y);else shape.lineTo(q.x,q.y);
        shape.quadraticCurveTo(p.x,p.y,r.x,r.y);
      }
      shape.closePath();
      const geo=new T.ExtrudeGeometry(shape,{depth:h-2*bevel,bevelThickness:bevel,
        bevelSize:bevel,bevelSegments:2,steps:1,curveSegments:3});
      const layer=mesh(cart,geo,m,0,y-h*.5+bevel,0);layer.rotation.x=-HALF;layer.name=id;
    }
    relievedLayer(.461,.043,.082,dark,'car-underbody',.0028);
    relievedLayer(.464,.013,.103,cadet,'car-chassis-lip',.0018);
    box(cart,.481,.046,.228,orange,0,.129,0,.012);
    box(cart,.438,.012,.210,ice,0,.154,0,.0047);
    for(const s of [-1,1]){
      box(cart,.454,.007,.003,gold,0,.126,s*.114,.0011);
      box(cart,.367,.007,.003,ink,0,.117,s*.113,.0012).name='cart-body-stripe';
      for(const x of [-.19,.19]){
        along(cart,.0077,.005,steel,x,.130,s*.114,'z');
        box(cart,.009,.0016,.0013,insulator,x,.130,s*.118).rotation.z=.51;
      }
      const end=group(cart,'cart-bumper',s*CART,0,0);
      for(const z of [-.100,.100]){
        box(end,.006,.039,.043,black,-s*.003,.067,z,.0015).name='exact-bumper-end';
        box(end,.028,.041,.043,amber,-s*.019,.068,z,.0038);
        box(end,.028,.021,.041,steel,-s*.032,.077,z,.0036);
      }
    }
    // With the two rails separated, this real rib, bearing access, and panel
    // can still be seen when directly underneath the same cart model.
    box(cart,.253,.009,.079,aluminium,0,.056,0,.0029);
    for(const s of [-1,1]){
      box(cart,.326,.009,.025,sage,0,.055,s*.061,.0024);
      for(const x of [-.13,.13])along(cart,.007,.006,steel,x,.052,s*.053);
    }
    const baseLens=paint(448,96,(c,w,h)=>{
      c.fillStyle='#e0ebe7';c.fillRect(0,0,w,h);c.strokeStyle='#80969e';c.lineWidth=3;c.strokeRect(4,4,w-8,h-8);
      text(c,'DYNAMICS    /    C01',w*.5,h*.52,45,'#34515a',w*.93);
    });
    face(cart,.145,.031,flat('#fff',{map:baseLens}),.024,.050,0,HALF);

    const pointer=group(cart,'cart-index',0,.010,0);
    const plate=flat('#f08730'),edge=flat('#7a461f');
    const indexBaseY=pointer.position.y,tipFace=SIDE_SCALE_SURFACE+.0012,tipDepth=.009;
    function pointerSection(outline,depth){
      const form=new T.Shape();
      outline.forEach(([x,y],i)=>i?form.lineTo(x,y-indexBaseY):form.moveTo(x,y-indexBaseY));
      form.closePath();
      return keep(new T.ExtrudeGeometry(form,{depth,bevelEnabled:false}));
    }
    // The old upper wing still references the deck. A second calibrated
    // face on that same moving metal reaches the *side print's* plane.
    // At oblique angles the deck tip alone can look over one division off.
    const sideArm=pointerSection([[.165,.030],[.183,.013],[.248,.009],[tipFace-.003,.009],
      [tipFace-.003,.021],[.248,.024],[.186,.029],[.165,.042]],.036),
      sideTip=pointerSection([[0,.002],[-.027,.028],[-.020,.033],[.020,.033],[.027,.028]],tipDepth);
    // The solid bridge projects directly over the old deck wing at the
    // overhead pole. Engrave its ACTUAL exposed top at the moving centre x:
    // clip the original bridge's upward-facing triangles to its mid-plane
    // band. This has zero height/offset in the model and does not replace
    // either of the two calibrated side tips or alter bridge geometry.
    function topIndexPaint(stock){
      const a=stock.attributes.position,ids=stock.index,pts=[];
      const clip=(poly,k,value,above)=>{
        if(!poly.length)return [];
        const out=[];let before=poly.at(-1),inside=above?before.getComponent(k)>=value:before.getComponent(k)<=value;
        for(const next of poly){
          const accept=above?next.getComponent(k)>=value:next.getComponent(k)<=value;
          if(inside!==accept)out.push(before.clone().lerp(next,(value-before.getComponent(k))/(next.getComponent(k)-before.getComponent(k))));
          if(accept)out.push(next);before=next;inside=accept;
        }
        return out;
      };
      for(let i=0;i<(ids?.count??a.count);i+=3){
        const tri=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(a,ids?ids.getX(i+j):i+j));
        const normal=tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0])).normalize();
        if(normal.y<=.25)continue;
        // Local extruded z=.018 maps to world x=0 under either mirrored
        // bridge rotation/position. Both sides keep the same .012 m band.
        // Stop the engraving before the inserted side pointer's real inner
        // edge (tipFace-tipDepth). The last .003 m remains bare metal.
        const poly=clip(clip(clip(clip(tri,2,.012,true),2,.024,false),0,.190,true),0,tipFace-tipDepth-.003,false);
        for(let j=1;j+1<poly.length;j++)for(const v of [poly[0],poly[j],poly[j+1]])pts.push(v.x,v.y,v.z);
      }
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals();return g;
    }
    const indexPaint=topIndexPaint(sideArm),indexInk=flat('#f08730',{depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    for(const side of [-1,1]){
      box(pointer,.013,.009,.065,amber,0,.065,side*.132,.0025);
      box(pointer,.007,.022,.012,steel,0,.057,side*.159,.0014);
      // A real tapered wing runs off the bracket to the old exact ruler tip.
      // The two wings share the 0.1 m scale, not screen-space left/right.
      const z=side*.148,k=side*.171,tip=side*.189,y=-.008,part=(.171-.148)/(.189-.148);
      const top=.074,low=.050,topK=.070,lowK=low+(y-low)*part;
      const wing=new T.BufferGeometry();
      wing.setAttribute('position',new T.Float32BufferAttribute([
        -.031,top,z, .031,top,z, -.024,topK,k, .024,topK,k, 0,y,tip,
        -.031,low,z, .031,low,z, -.024,lowK,k, .024,lowK,k,
        -.026,top,z, .026,top,z, -.020,topK,k, .020,topK,k
      ],3));
      // Keep outward winding after the Z mirror; no double-sided/X-ray fill.
      const tris=[0,2,11, 0,11,9, 10,12,3, 10,3,1, 2,4,11, 12,4,3,
        5,6,8, 5,8,7, 7,8,4, 0,1,6, 0,6,5,
        0,5,7, 0,7,2, 2,7,4, 1,3,8, 1,8,6, 3,4,8,
        9,11,12, 9,12,10, 11,4,12];
      if(side<0)for(let i=0;i<tris.length;i+=3)[tris[i+1],tris[i+2]]=[tris[i+2],tris[i+1]];
      wing.setIndex(tris);wing.addGroup(0,51,0);wing.addGroup(51,9,1);
      mesh(pointer,wing,[edge,plate]).name='cart-index-wing';
      const bridge=mesh(pointer,sideArm,cadet,side*.018,0,0);
      bridge.rotation.y=-side*HALF;bridge.name='cart-index-side-bridge';
      // Paint sits on the original moving metal, not a billboard or another
      // measurement object. Region has the exact native geometry surface.
      mesh(bridge,indexPaint,indexInk,0,0,0).name='cart-index-top-ink';
      const index=mesh(pointer,sideTip,amber,0,0,side*(tipFace-tipDepth));
      index.scale.z=side;index.name='cart-index-side-tip';
    }

    // Continuous selectable loading is a same-footprint nested metal kit.
    // The ID plate states the *total* model mass: no assumption about steel
    // density or rounding to a count of fixed 250 g real masses.
    const shape=group(loads,'mass-stack');
    // Positive, seated registration: a male shoulder locates the next
    // weight in a blind socket. Two local milled windows allow the fit to
    // be seen at either side; the remaining land takes the vertical load.
    // This is illustrative hardware, never a second mass or force model.
    along(shape,.089,.007,dark,0,.0045,0);
    const postR=.051, boreR=.05155, steps=64, TURN=Array.from({length:steps+1},(_,i)=>{
      const a=TAU*i/steps,x=Math.sin(a),z=Math.cos(a);
      const u=clamp((Math.abs(z)-.925)/(.991-.925));
      return [x,z,u*u*(3-2*u)];
    });
    function register(parent,name,r,finish,low,high){
      // Each turned face has its own edge normals. Reuse these buffers on
      // applied mass changes; camera frames do not rebuild metal meshes.
      const geometry=keep(new T.BufferGeometry()),part=mesh(parent,geometry,finish);
      part.name=name;
      const count=5+(low?2:0)+(high?2:0), positions=new T.Float32BufferAttribute(new Float32Array(count*(steps+1)*2*3),3);
      geometry.setAttribute('position',positions);const ix=[];
      for(let edge=0;edge<count;edge++)for(let i=0;i<steps;i++){
        const k=(edge*(steps+1)+i)*2;ix.push(k,k+2,k+1,k+1,k+2,k+3);
      }
      geometry.setIndex(ix);let lastKey;
      return function size(y,h,below,above){
        part.position.y=y;
        const key=[h,below,above].join('/');if(lastKey===key)return;lastKey=key;
        const socket=below+Math.min(.00022,below*.12),bevel=Math.min(.00115,h*.12);
        for(let i=0;i<=steps;i++){
          const [x,z,window]=TURN[i],lift=socket*window;
          // Horizontal lands contact outside the windows; blind central
          // ceilings retain a small real clearance over the mating crown.
          const path=low?[[0,socket],[boreR,socket],[boreR,lift]]:[[0,0]];
          path.push([r-bevel,lift],[r,lift+bevel],[r,h-bevel],[r-bevel,h]);
          if(high)path.push([postR,h],[postR,h+above]);
          path.push([0,h+above]);
          for(let e=0;e<count;e++){
            const n=(e*(steps+1)+i)*2;
            for(let k=0;k<2;k++){const [rad,Y]=path[e+k];positions.setXYZ(n+k,rad*x,Y,rad*z);}
          }
        }
        positions.needsUpdate=true;geometry.computeVertexNormals();
        // The seam shares its position, not its indices. Average the normal
        // of the two ends to keep a continuous machined surface under orbit.
        const normal=geometry.attributes.normal,va=new T.Vector3(),vb=new T.Vector3();
        for(let e=0;e<count;e++)for(let j=0;j<2;j++){
          const a=e*(steps+1)*2+j,b=a+steps*2;
          va.fromBufferAttribute(normal,a).add(vb.fromBufferAttribute(normal,b)).normalize();
          normal.setXYZ(a,va.x,va.y,va.z);normal.setXYZ(b,va.x,va.y,va.z);
        }
        normal.needsUpdate=true;geometry.computeBoundingBox();geometry.computeBoundingSphere();
      };
    }
    const foot=register(shape,'ballast-register-foot',.081,steel,false,true);
    const pieces=Array.from({length:4},(_,i)=>{
      const p=group(shape,'ballast-layer-'+i);
      const mass=register(p,'ballast-register-weight',.077,i%2?silver:gold,true,true);
      const trim=ring(p,.0765,.00185,i%2?cadet:orange,0,0,0);
      return {p,mass,trim};
    });
    const weightTop=group(shape,'ballast-cap');
    const lid=register(weightTop,'ballast-register-lid',.082,steel,true,false);
    // Seat the rectangular badge in the machined cover, not through a
    // decorative torus. The old .066 ring crossed the real printed glyphs.
    // The outer seal stays within the existing .082 lid and below the
    // face of the new solid badge; the stack's dimensions are unchanged.
    along(weightTop,.080,.0047,silver,0,.0103,0);
    const rim=ring(weightTop,.0783,.00125,ink,0,.0120,0);
    box(weightTop,.145,.0013,.048,ink,0,.01260,0,.00025).name='ballast-top-lcd-seat';
    // Retain the earlier upper clearance datum for the original vectors.
    const rimTop=Math.max(.01425,rim.position.y+rim.geometry.parameters.tube);
    const serial=paint(594,162);serial.name='cart-mass-lcd';
    serial.generateMipmaps=false;serial.minFilter=T.LinearFilter;
    const massInk=flat('#fff',{map:serial});
    face(weightTop,.143,.046,massInk,0,.0133,0,-HALF);
    for(const s of [-1,1]){
      const flap=group(cart,'mass-label-side',0,.136,s*.118);
      flap.rotation.y=s>0?0:PI;
      box(flap,.172,.039,.006,dark,0,0,0,.004);
      face(flap,.163,.032,massInk,0,0,.0031);
    }

    let previousMass;
    function massReading(m){
      if(m===previousMass)return;previousMass=m;
      const value=clamp((m-.2)/2.8),h=.015+value*.098,per=.029;
      const lengths=pieces.map((_,i)=>clamp(h-i*per,0,per));
      const capDatum=lengths.reduce((y,n)=>y+n,.016); // preserve the original ordered SI datum exactly
      // A sub-10 μm residual belongs to the last visible weight, rather
      // than silently lifting the lid for an invisible, absent layer.
      for(let i=1;i<lengths.length;i++)if(lengths[i]>0&&lengths[i]<=1e-5){
        lengths[i-1]+=lengths[i];lengths[i]=0;
      }
      const stack=[.008,...lengths.filter(n=>n>0),.009];
      const shoulders=stack.slice(1).map((next,i)=>Math.min(.0032,stack[i]*.22,next*.22));
      foot(.008,.008,0,shoulders[0]);let cursor=.016;
      pieces.forEach((p,i)=>{
        const n=lengths[i];p.p.visible=n>0;if(!n)return;
        p.p.position.y=cursor;p.mass(0,n,shoulders[i],shoulders[i+1]);
        // The trim belongs to this drum: it may not project through the
        // next bearing plane or bridge a relief in a very thin last layer.
        const slim=Math.min(1,n/.011);p.trim.scale.z=slim;p.trim.position.y=n-.0043*slim;
        cursor+=n;
      });
      weightTop.position.y=capDatum;lid(0,.009,shoulders[shoulders.length-1],0);
      shape.userData={mass:m,height:h,illustrative:true};
      const c=serial.image.getContext('2d'),w=serial.image.width,u=serial.image.height;
      grad(c,w,u,[[0,'#f1f5e9'],[1,'#cbdcce']]);
      text(c,'m',w*.125,u*.52,71,'#315454',w*.20);
      text(c,String(Number(m.toFixed(4)))+' kg',w*.609,u*.53,116,'#213c44',w*.70,'700','Consolas, "Liberation Mono", monospace');
      serial.needsUpdate=true;
    }
    const unitFor={force:.061,velocity:.037};
    const colors={force:'#b95a29',velocity:'#25617d'},arrowLabel={force:'净力',velocity:'速度'};
    const VF=group(vectors,'cart-vector-origin');
    function captionInk(c,value,a,b,y,size,color,weight,font){
      c.save();c.font=weight+' '+size+'px '+font;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';
      // Fit the painted ink, not only the advance width. CJK fallback and
      // a measurement sign may extend past the nominal centered advance.
      const v=c.measureText(value),l=finite(v.actualBoundingBoxLeft,v.width*.5),r=finite(v.actualBoundingBoxRight,v.width*.5);
      c.translate((a+b)*.5,y);c.scale(Math.min(1,(b-a)/Math.max(1,l+r+5,v.width+3)),1);
      c.fillText(value,(l-r)*.5,0);c.restore();
    }
    function makeArrow(name,y,z){
      const active=group(VF,name+'-arrow',0,y,z),mat=flat(colors[name]);
      const line=along(active,.0045,1,mat,0,0,0,'x');
      const head=mesh(active,new T.ConeGeometry(1,1,25),mat,0,0,0);
      const wh=paint(705,193);wh.name=name+'-caption';
      wh.generateMipmaps=false;wh.minFilter=T.LinearFilter;
      const tag=at(active,new T.Sprite(keep(new T.SpriteMaterial({map:wh,transparent:true,depthTest:false,depthWrite:false}))));
      tag.name=name+'-vector-label';tag.renderOrder=64;
      let last='';
      const out={active,line,head,tag,name,level:y,at:new T.Vector3(),end:new T.Vector3(),value:0};
      out.draw=(v,on,terminal)=>{
        const visible=on&&v!==0&&Number.isFinite(v);
        active.visible=visible;out.value=v;
        active.userData={value:v,unit:name==='force'?'N':'m/s',sign:v===0?0:Math.sign(v),visible};
        if(!visible)return;
        const len=Math.abs(v)*unitFor[name],sign=Math.sign(v),nose=Math.min(.034,len*.48),w=Math.min(.0155,Math.max(len*.14,.00045));
        line.position.x=sign*(len-nose)*.5;line.scale.y=len-nose;line.scale.x=line.scale.z=w*.34;
        head.rotation.z=-sign*HALF;head.position.x=sign*(len-nose*.5);head.scale.set(w,nose,w);
        out.end.set(sign*len,active.position.y,z);
        // At the endpoint the rig records a contact, not an impact model.
        // These remain the configured drive force and the approach velocity.
        const unit=name==='force'?'N':'m/s',title=terminal?(name==='force'?'设定净力':'入端速度'):arrowLabel[name],
          digits=(v<0?'−':'+')+(Math.abs(v)<.01?'<0.01':String(Number(Math.abs(v).toFixed(2))));
        const value=title+' '+digits+' '+unit;
        if(last===value)return;last=value;
        const c=wh.image.getContext('2d'),W=wh.image.width,H=wh.image.height;
        c.fillStyle='#eff7f2';c.fillRect(0,0,W,H);c.strokeStyle=colors[name];c.lineWidth=8;c.strokeRect(4,4,W-8,H-8);
        c.fillStyle=colors[name];c.fillRect(17,26,16,H-52);
        c.fillStyle='#c4d8d6';c.fillRect(W*.449,H*.24,3,H*.52);
        captionInk(c,title,W*.084,W*.418,H*.514,85,colors[name],'700','Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif');
        captionInk(c,digits+' '+unit,W*.477,W*.934,H*.527,97,'#233e47','700','Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace');
        wh.needsUpdate=true;
      };
      return out;
    }
    const arrows={force:makeArrow('force',.326,-.012),velocity:makeArrow('velocity',.249,.002)};
    let width=1,height=1,dpr=0,dead=false,last=null,wasVectors=false,maxAx=.3,minAx=-.3,vectorLift=0,terminal=null,presentedAim=null,neededAim=false,aimDock='right';
    let nativeRollDatum=null;
    function update(q,on){
      cart.position.x=VF.position.x=q.x;
      cart.userData={x:q.x,reference:'cart-centre',terminal:q.terminal??null};
      pointer.userData={worldX:q.x};
      // The native cart is moved on this same physical rail even when the
      // teacher is setting x0, not playing science time. Anchor its visual
      // wheel phase once to the initial rail position. The independent page
      // retains its existing seat capture/parked phase exactly. This is only
      // rolling appearance; it adds no velocity, timing or observation.
      if(!standalone&&nativeRollDatum===null)nativeRollDatum=q.params.x0;
      const spoke=seatView?seatView.spin-(q.x-seatView.at)/WHEEL:parkSpin-(q.x-(standalone?q.params.x0:nativeRollDatum))/WHEEL;
      for(const w of wheelObj)w.rotation.z=spoke;
      massReading(q.params.mass);
      // Clear the real cap with the lower arrow, preserving the separation
      // between the two signs. This is geometry, not a depth-test override.
      const loadTop=loads.position.y+weightTop.position.y+rimTop;
      vectorLift=Math.max(0,loadTop+.016-arrows.velocity.level);
      for(const a of Object.values(arrows))a.active.position.y=a.level+vectorLift;
      arrows.force.draw(q.params.force,on,!!q.terminal);
      arrows.velocity.draw(q.v,on,!!q.terminal);
      const positions=[-.305,4.305,q.x];
      if(on&&q.params.force)positions.push(q.x+q.params.force*unitFor.force);
      if(on&&q.v)positions.push(q.x+q.v*unitFor.velocity);
      minAx=Math.min(...positions);maxAx=Math.max(...positions);
      for(const [k,s] of Object.entries(stops)){
        for(const p of s.pads)p.material=q.terminal?.end===(k==='left'?0:4)?s.glow:cadet;
      }
      terminal=q.terminal??null;
      scene.userData={x:q.x,time:q.time,v:q.v,a:q.a,mass:q.params.mass,force:q.params.force,status:q.status,
        terminal,units:{x:'m',v:'m/s',force:'N'},vectorUnitsSeparate:true};
    }
    // First opaque solid on the original cart; a wheel or body cannot be
    // grabbed through a rail, end stop, or the far side of the bench.
    const seatRay=new T.Raycaster(),seatCursor=new T.Vector2();
    let seatView=null,drawnRect=null,parkSpin=0;
    function freeCart(x){if(seatView&&Number.isFinite(x))parkSpin=seatView.spin-(x-seatView.at)/WHEEL;seatView=null;}
    function cartSeat(x,y){
      if(dead||seatView||!last||!drawnRect)return null;
      const r=canvas.getBoundingClientRect(),tuple=[r.left,r.top,r.width,r.height];
      if(tuple.some((v,i)=>!Number.isFinite(v)||Math.abs(v-drawnRect[i])>.1)||
         !Number.isFinite(x)||!Number.isFinite(y)||x<r.left||y<r.top||
         x>r.left+r.width||y>r.top+r.height)return null;
      seatCursor.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      seatRay.setFromCamera(seatCursor,camera);
      const solids=[];
      const collect=o=>{
        if(!o.visible||o===vectors)return;
        if(o.isMesh&&o.material.visible&&o.material.depthWrite!==false&&!o.material.transparent)solids.push(o);
        for(const child of o.children)collect(child);
      };
      collect(scene);
      let hit=seatRay.intersectObjects(solids,false)[0]?.object;
      while(hit&&hit!==cart)hit=hit.parent;
      if(hit!==cart)return null;
      const a=new T.Vector3(cart.position.x,0,0).project(camera),b=new T.Vector3(cart.position.x+1,0,0).project(camera);
      const dx=(b.x-a.x)*r.width/2,dy=(a.y-b.y)*r.height/2;
      if(dx*dx+dy*dy<24*24)return null;
      // Freeze the presented ruler, not the evolving car: at high zoom it
      // must not follow the finger as the original 4m rail is traversed.
      seatView={spin:wheelObj[0].rotation.z,at:cart.position.x,p:camera.position.clone(),q:camera.quaternion.clone(),u:camera.up.clone(),
        l:camera.left,r:camera.right,t:camera.top,b:camera.bottom};
      return {dx,dy,rect:tuple};
    }
    if(!standalone){
      // The caller owns its scene, renderer, camera, lights, navigation and observation log.
      // x, v, a, arrow lengths, wheel travel and every engraved datum stay in donor SI space.
      const pt=new T.Vector3(),qpt=new T.Vector3(),worldScale=new T.Vector3();
      function hideLabels(){for(const arrow of Object.values(arrows))arrow.tag.visible=false;}
      // There is no published frame before the first solver result. Keep the
      // caller's own visibility control (on the parent/root) independent.
      track.visible=cart.visible=vectors.visible=false;hideLabels();
      function layoutCaptions(eye,w,h){
        hideLabels();
        if(dead||!last||!eye?.isCamera||![w,h].every(v=>Number.isFinite(v)&&v>=100))return false;
        scene.updateWorldMatrix(true,true);eye.updateWorldMatrix(true,false);
        // Conservative car silhouette in the *instrument* coordinate system, not global X/Z.
        let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
        for(const dx of [-.265,.265])for(const y of [-.008,.316])for(const z of [-.271,.271]){
          pt.set(cart.position.x+dx,y,z);scene.localToWorld(pt);pt.project(eye);
          if(![pt.x,pt.y,pt.z].every(Number.isFinite)||pt.z<=-1||pt.z>=1)return false;
          const x=(pt.x+1)*w/2,y0=(1-pt.y)*h/2;l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y0);b=Math.max(b,y0);
        }
        if(r<0||l>w||b<0||t>h)return false; // no detached captions at the screen edge
        const labelH=Math.min(24,h*.078,w*.088),labelW=Math.min(w*.43,labelH*(705/193)),gap=5;
        if(!(labelW>0&&labelH>0))return false;
        const put=(lo,hi,v)=>Math.max(lo,Math.min(hi,v));
        const used=[];
        for(const a of Object.values(arrows)){
          if(!a.active.visible)continue;
          const p=pt.copy(a.end);VF.localToWorld(p);p.project(eye);
          if(![p.x,p.y,p.z].every(Number.isFinite)||p.z<=-1||p.z>=1)continue;
          const X=put(2+labelW/2,w-2-labelW/2,(1+p.x)*w/2),Y=(1-p.y)*h/2;
          const top=Math.min(t,Y)-gap-labelH/2,bottom=Math.max(b,Y)+gap+labelH/2;
          const spots=[[X,a===arrows.force?top:bottom],[X,a===arrows.force?bottom:top],
            [l-gap-labelW/2,put(2+labelH/2,h-2-labelH/2,Y)],[r+gap+labelW/2,put(2+labelH/2,h-2-labelH/2,Y)]];
          // Suppress captions that cannot fit, rather than covering a physical datum.
          const slot=spots.find(([xx,yy])=>xx-labelW/2>=1&&xx+labelW/2<=w-1&&yy-labelH/2>=1&&yy+labelH/2<=h-1&&
            !used.some(([ux,uy])=>Math.abs(xx-ux)<labelW+2&&Math.abs(yy-uy)<labelH+2));
          if(!slot)continue;used.push(slot);
          const nx=slot[0]*2/w-1,ny=1-slot[1]*2/h,z=p.z;
          pt.set(nx,ny,z).unproject(eye);qpt.set(nx+2*labelW/w,ny,z).unproject(eye);
          const worldW=pt.distanceTo(qpt);qpt.set(nx,ny+2*labelH/h,z).unproject(eye);
          const worldH=pt.distanceTo(qpt);a.active.getWorldScale(worldScale);
          if(!(worldScale.x>0&&worldScale.y>0&&worldW>0&&worldH>0))continue;
          a.tag.position.copy(a.active.worldToLocal(pt));a.tag.scale.set(worldW/worldScale.x,worldH/worldScale.y,1);a.tag.visible=true;
        }
        return true;
      }
      function applyFrame(q,opts={}){
        if(dead||!q?.ok||!q.params||!opts||typeof opts!=='object'||![q.x,q.time,q.v,q.a,q.params.mass,q.params.force,q.params.x0].every(Number.isFinite)||
           q.x<0||q.x>4||q.time<0||q.params.mass<=0)return false;
        const on=opts.showVectors===true;
        if(!last)track.visible=cart.visible=vectors.visible=true;
        if(last!==q||on!==wasVectors){update(q,on);last=q;wasVectors=on;}
        setReadFlags(opts.observedFlags??null);
        // Optional last *host-submitted* pose, for the cosmetic wheel exposure only.
        // Deliberately no clock, no interpolation, and no authority to record a measurement.
        const prev=opts.previousSubmitted;
        presentedWheel=opts.recording===true&&prev?.ok===true&&Number.isFinite(prev.x)&&Number.isFinite(prev.time)?prev:null;
        wheelExposure(q,opts.recording===true);presentedWheel=null;
        hideLabels();if(opts.camera)layoutCaptions(opts.camera,opts.width,opts.height);
        return true;
      }
      function dispose(){
        if(dead)return false;dead=true;
        scene.removeFromParent();own.forEach(a=>a.dispose());own.clear();scene.clear();return true;
      }
      return Object.freeze({root:scene,track,cart,vectors,cartIndex:pointer,rulers,applyFrame,layoutCaptions,dispose});
    }
    const centering=new T.Vector3(),local=new T.Vector3(),toward=new T.Vector3();
    function frameScene(rig,view){
      const aspect=width/height, aim=[2,.095,0];
      if(view==='side'||view==='front'){camera.position.set(2,.095,9);camera.up.set(0,1,0);}
      else {
        const r={azimuth:finite(rig?.azimuth,defaultView.azimuth),elevation:finite(rig?.elevation,defaultView.elevation)};
        const q=orbit.pose(r,aim,9);
        camera.position.set(...q.position);camera.up.set(...q.up);
      }
      camera.lookAt(...aim);camera.updateMatrixWorld(true);
      const m=camera.matrixWorldInverse.elements;
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      function projectedBox(xl,xr,yb,yt,zl,zr){
        let l=Infinity,r=-Infinity,bottom=Infinity,t=-Infinity;
        for(const x of [xl,xr])for(const y of [yb,yt])for(const z of [zl,zr]){
          const a=m[0]*x+m[4]*y+m[8]*z+m[12],b=m[1]*x+m[5]*y+m[9]*z+m[13];
          l=Math.min(l,a);r=Math.max(r,a);bottom=Math.min(bottom,b);t=Math.max(t,b);
        }
        return {l,r,b:bottom,t};
      }
      function include({l,r,b,t}){
        x0=Math.min(x0,l);x1=Math.max(x1,r);y0=Math.min(y0,b);y1=Math.max(y1,t);
      }
      const trackBox=projectedBox(-.311,4.311,shownMarks?-.350:-.202,.102,shownMarks?-.290:-.271,shownMarks?.290:.271);
      include(trackBox);
      include(projectedBox(cart.position.x-.265,cart.position.x+.265,0,.313,-.141,.141));
      // The side references take real space at oblique angles. Include
      // their low, central envelope, not a widened full-height car.
      const sideExtents=[-1,1].map(s=>projectedBox(cart.position.x-.027,cart.position.x+.027,.002,.042,
        Math.min(s*.165,s*tipFace),Math.max(s*.165,s*tipFace)));
      const withSideIndex=b=>{
        for(const p of sideExtents){
          b.l=Math.min(b.l,p.l);b.r=Math.max(b.r,p.r);b.b=Math.min(b.b,p.b);b.t=Math.max(b.t,p.t);
        }
        return b;
      };
      const body=withSideIndex(projectedBox(cart.position.x-.265,cart.position.x+.265,-.008,.315,-.178,.178));
      if(wasVectors)include(projectedBox(minAx-.025,maxAx+.025,.214,.354+vectorLift,-.035,.035));
      const zoom=clamp(finite(rig?.zoom,1),.72,2.4);
      const fit=(l,r,b,t)=>Math.max(((r-l)*.5+.106)/aspect,(t-b)*.5+(wasVectors?.199:.119),.29);
      const trackFit=fit(trackBox.l,trackBox.r,trackBox.b,trackBox.t);
      let x=(x0+x1)*.5,y=(y0+y1)*.5,fr=fit(x0,x1,y0,y1)/zoom;
      const anchor=rig?.anchor;
      if(zoom>1&&Number.isFinite(anchor?.x)&&anchor.x>=0&&anchor.x<=4&&Number.isFinite(anchor.scale)&&anchor.scale>0){
        // This target is the car position when the teacher explicitly
        // aimed; it never follows the live model or changes its data.
        const focus=projectedBox(Math.max(-.31,anchor.x-.32),Math.min(4.31,anchor.x+.32),
          -.172,.322,-.274,.274);
        x=(focus.l+focus.r)*.5;y=(focus.b+focus.t)*.5;
        const minSpan=Math.max(((focus.r-focus.l)*.5+.018)/aspect,(focus.t-focus.b)*.5+.018);
        fr=Math.max(trackFit*anchor.scale/zoom,minSpan);
      }
      const watch=withSideIndex(projectedBox(cart.position.x-.265,cart.position.x+.265,-.008,.315,-.191,.191));
      if(terminal){
        const end=terminal.end,dir=end===0?-1:1,
          stop=projectedBox(Math.min(end+dir*.261,end+dir*.268),Math.max(end+dir*.261,end+dir*.268),
            .041,.090,-.127,.127);
        watch.l=Math.min(watch.l,stop.l);watch.r=Math.max(watch.r,stop.r);
        watch.b=Math.min(watch.b,stop.b);watch.t=Math.max(watch.t,stop.t);
      }
      const hh=fr*aspect, gutter=2*fr/height*2;
      const needs=zoom>1&&(watch.l<x-hh-gutter||watch.r>x+hh+gutter||watch.b<y-fr-gutter||watch.t>y+fr+gutter);
      const aimHint=zoom>1?{x:cart.position.x,scale:fr*zoom/trackFit,
        needed:needs,dock:(watch.l+watch.r)/2>x?'left':'right'}:null;
      centering.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);
      camera.position.add(centering);camera.updateMatrixWorld(true);
      camera.top=fr;camera.bottom=-fr;camera.right=fr*aspect;camera.left=-fr*aspect;camera.updateProjectionMatrix();
      // The instrument captions are backed annotations; separate screen
      // rows remain discernible even when looking directly along the rail.
      if(seatView){
        const s=seatView;camera.position.copy(s.p);camera.quaternion.copy(s.q);camera.up.copy(s.u);
        camera.left=s.l;camera.right=s.r;camera.top=s.t;camera.bottom=s.b;
        camera.updateMatrixWorld(true);camera.updateProjectionMatrix();
      }
      const r=camera.right,b=camera.top,scale=Math.max(1,zoom);
      const L=Math.min(r*.88,Math.max(.606/scale,Math.min(110,width*.29)*2*r/width));
      const H=Math.min(b*.44,Math.max(.151/scale,Math.min(24,height*.085)*2*b/height));
      const active=Object.values(arrows).filter(a=>a.active.visible);
      let topY=-Infinity,bottomY=Infinity;
      for(const a of active){
        const beginY=local.copy(a.active.position).add(VF.position).applyMatrix4(camera.matrixWorldInverse).y;
        const endY=local.copy(a.end).add(VF.position).applyMatrix4(camera.matrixWorldInverse).y;
        topY=Math.max(topY,beginY,endY);bottomY=Math.min(bottomY,beginY,endY);
      }
      const gap=Math.max(.024,14*b/height),halfH=H*.5,halfL=L*.5;
      const bodyL=body.l-x,bodyR=body.r-x,bodyB=body.b-y,bodyT=body.t-y;
      const forceY=clamp(Math.max(topY+.64*H+.012,bodyT+halfH+gap),-b+1.67*H,b-.51*H-.009);
      const speedY=clamp(Math.min(bottomY-.64*H-.012,bodyB-halfH-gap),-b+.51*H+.009,forceY-1.15*H);
      // The scale and both optional readers sit below the car. Project one
      // transverse section in the actual camera (including a frozen drag).
      const rail=active.length&&projectedBox(0,0,shownMarks?-.350:-.170,.002,-.271,.271);
      for(const a of Object.values(arrows)){
        if(!a.active.visible)continue;
        local.copy(a.end).add(VF.position).applyMatrix4(camera.matrixWorldInverse);
        const lx=-r+halfL+.016,rx=r-halfL-.016;
        local.x=clamp(local.x,lx,rx);
        local.y=a.name==='force'?forceY:speedY;
        // Bound only the rail segment under this caption, not the full
        // diagonal track. For an end-on view all stations share a column.
        const endOn=Math.abs(m[0])<1e-8,reach=halfL+gap;
        const u=endOn?-.15:clamp((local.x-reach-rail.r)/m[0],-.15,4.15);
        const v=endOn?4.15:clamp((local.x+reach-rail.l)/m[0],-.15,4.15);
        const edge=b-.51*H-.009;
        if(a===arrows.force)
          local.y=Math.max(local.y,Math.min(edge,rail.t+Math.max(m[1]*u,m[1]*v)+gap+halfH));
        else
          local.y=Math.min(local.y,Math.max(-edge,rail.b+Math.min(m[1]*u,m[1]*v)-gap-halfH));
        // Zoom can remove the outside vertical gutter. In that case use the
        // nearest available lateral gutter rather than painting over a wheel.
        if(local.y-halfH<bodyT+gap&&local.y+halfH>bodyB-gap&&local.x+halfL>bodyL-gap&&local.x-halfL<bodyR+gap){
          const left=bodyL-halfL-gap,right=bodyR+halfL+gap,old=local.x;
          if(left>=lx&&(right>rx||Math.abs(old-left)<Math.abs(old-right)))local.x=Math.min(left,rx);
          else if(right<=rx)local.x=Math.max(right,lx);
        }
        toward.copy(local).applyMatrix4(camera.matrixWorld);
        a.tag.position.copy(toward).sub(VF.position).sub(a.active.position);
        a.tag.scale.set(L,H,1);
      }
      return aimHint;
    }
    // Do not let a failed or offscreen draw become an observed motion frame.
    function frameBuffer(){
      if(dead||root.document?.hidden||canvas.hidden||renderer.getRenderTarget?.()||renderer.getScissorTest?.())return false;
      const gl=renderer.getContext?.();
      if((typeof renderer.getContext==='function'&&!gl)||gl?.isContextLost?.()||(gl?.canvas&&gl.canvas!==canvas))return false;
      return [gl?.drawingBufferWidth,gl?.drawingBufferHeight].every(n=>n===undefined||(Number.isFinite(n)&&n>1));
    }
    function failedFrame(){
      presentedWheel=null;drawnRect=null;presentedAim=null;neededAim=false;return false;
    }
    function render(o={}){
      if(dead||!o.result?.ok)return failedFrame();
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,
        h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(root.devicePixelRatio||1,w>=880?1.35:1.6);
      if(w!==width||h!==height||pr!==dpr){width=w;height=h;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);}
      if(!frameBuffer())return failedFrame();
      const on=!!o.showVectors;
      if(last!==o.result||on!==wasVectors){update(o.result,on);last=o.result;wasVectors=on;}
      setReadFlags(o.observedFlags);
      wheelExposure(o.result,o.recording===true);
      const hint=frameScene(o.camera,o.view),frame=renderer.info?.render?.frame;
      renderer.render(scene,camera);
      const receipt=renderer.info?.render,next=receipt?.frame;
      // An advanced frame counter alone is not a visible apparatus. When
      // the renderer reports this submission, zero/invalid triangles must
      // use the original failed-frame path rather than record an observation.
      if(!frameBuffer()||(Number.isFinite(frame)&&!(Number.isFinite(next)&&next>frame))||
         (receipt&&!(Number.isFinite(receipt.triangles)&&receipt.triangles>0)))return failedFrame();
      presentedWheel=o.recording===true ? o.result : null;
      const rect=canvas.getBoundingClientRect?.();
      drawnRect=rect&&rect.width>0&&rect.height>0&&Math.abs(rect.width-w)<1&&Math.abs(rect.height-h)<1?[rect.left,rect.top,rect.width,rect.height]:null;
      presentedAim=hint&&Object.freeze({x:hint.x,scale:hint.scale});
      neededAim=hint?.needed===true;aimDock=hint?.dock??'right';
      return true;
    }
    function destroy(){
      if(dead)return;dead=true;own.forEach(a=>a.dispose());own.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=original||'';
    }
    return Object.freeze({render,destroy,cartSeat,freeCart,get presentedAim(){return presentedAim;},
      get needsAim(){return neededAim;},get aimDock(){return aimDock;}});
  }
  return Object.freeze({create,createApparatus});
});
