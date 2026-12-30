/* A compound light microscope, modeled in instrument coordinates. Only the
 * current controller state determines position. Travel and defocus offsets
 * are exaggerated for visibility; these meshes are not a calibration scale.
 * The field itself is computed independently in microscope-core/slide. */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MicroscopeStage = api;
})(globalThis, function (root) {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, HALF = PI / 2;
  const focusWheels={coarse:{turn:.83,rim:.275,hub:.112},fine:{turn:8.68,rim:.104,hub:.056}};
  const read = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // In the neutral position the optical axis passes through world X=Z=0.
  const DECK = 3.42, MOUNT = 5.71, TILT = 16 * PI / 180, PITCH = .69;
  const objectives = [
    {power:4,  length:1.22, radius:.313, band:'#eb4a38'},
    {power:10, length:1.55, radius:.343, band:'#ffbf20'},
    {power:40, length:1.86, radius:.351, band:'#258af5'}
  ];

  function create(canvas,preparedOptions={}) {
    const T=root.THREE, orbit=root.BuoyancyOrbit, C=root.MicroscopeCore;
    if (!T || !orbit || !C?.mount || !canvas || !root.document?.createElement) return null;
    const mount=C.mount;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'high-performance'});
    } catch (_) { return null; }
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.setClearColor(0xeaf5f6, 0);
    if (renderer.shadowMap) renderer.shadowMap.enabled = false;
    const oldBackground = canvas.style?.background;
    if (canvas.style) canvas.style.background =
      'radial-gradient(ellipse at 46% 32%, #ffffff 0%, #f1faf9 38%, #e1f0f3 76%, #d5e8ee 100%)';
    const scene = new T.Scene(), eye = new T.OrthographicCamera(-1,1,1,-1,.1,80);
    const resources = new Set();
    function own(o) { resources.add(o); return o; }
    function put(parent, o, x=0, y=0, z=0) {
      o.position.set(x,y,z); parent.add(o); return o;
    }
    function group(parent, name, ...p) {
      const o = put(parent,new T.Group(),...p); o.name = name; return o;
    }
    const mesh = (g,geo,m,...p) => put(g,new T.Mesh(own(geo),m),...p);
    const flat = (color,opt={}) => own(new T.MeshBasicMaterial({color,...opt}));
    const enamel = (color,specular='#4f626b',shininess=61,opt={}) =>
      own(new T.MeshPhongMaterial({color,specular,shininess,...opt}));
    function sheet(w,h,draw) {
      const c = root.document.createElement('canvas');
      c.width=w; c.height=h; draw(c.getContext('2d'),w,h); return c;
    }
    function texture(w,h,draw) {
      const t = own(new T.CanvasTexture(sheet(w,h,draw)));
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = Math.min(8,renderer.capabilities?.getMaxAnisotropy?.() || 1);
      return t;
    }
    function text(c,s,x,y,size,color,max) {
      c.fillStyle=color; c.font='bold '+size+'px Arial, sans-serif';
      c.textAlign='center'; c.textBaseline='middle'; c.fillText(s,x,y,max);
    }
    // Six little studio cards in one reflection probe. No ray tracing, server
    // textures, frame loop, or dynamic shadow-map passes on a classroom PC.
    const studio = own(new T.CubeTexture(Array.from({length:6},(_,i)=>sheet(128,128,(c,w,h)=>{
      const a=c.createLinearGradient(0,0,0,h);
      for (const [k,col] of [[0,'#ffffff'],[.30,'#b2d7e1'],[.42,'#7090a2'],
        [.51,'#283946'],[.68,'#98aeb3'],[.77,'#e3f1f9'],[1,'#fff8ea']]) a.addColorStop(k,col);
      c.fillStyle=a; c.fillRect(0,0,w,h); c.fillStyle='#ffffff';
      if(i===2)c.fillRect(0,0,w,h);
      else {c.fillRect(6+i*3,7,20,112); c.fillRect(30+i*3,7,4,112); c.fillRect(78,8,36,48);}
    }))));
    studio.colorSpace=T.SRGBColorSpace; studio.needsUpdate=true;
    const metal = (color,reflectivity=.43) => enamel(color,'#ecf9ff',108,
      {envMap:studio,combine:T.MixOperation,reflectivity});
    const shell=enamel('#eff6f7','#a6baba',92), pearl=enamel('#c4dce3','#7f959f',73),
      sea=enamel('#127e81','#89b3ba',96), mint=enamel('#56cabc','#7aa6a8',65),
      ink=enamel('#182f3c','#324854',40), blue=enamel('#38576a','#536979',52),
      rubber=enamel('#16232b','#273c45',24), black=flat('#0b1a24'),
      steel=metal('#cbd8de'), chrome=metal('#8aa8b9',.62), gold=metal('#e8b150',.20),
      glass=enamel('#0b4159','#a6d6f8',90,{envMap:studio,combine:T.MixOperation,reflectivity:.19}),
      aqua=enamel('#82dbec','#e1feff',76,{envMap:studio,combine:T.MixOperation,reflectivity:.15,
        transparent:true,opacity:.29,depthWrite:false});
    scene.add(new T.HemisphereLight(0xf5fbff,0xc9dce4,1.57));
    put(scene,new T.DirectionalLight(0xfff8ee,1.96),-5,8,4);
    put(scene,new T.DirectionalLight(0xb6dfff,.89),4,4,-5);
    const quad=own(new T.PlaneGeometry()), cube=own(new T.BoxGeometry());
    const cylinder=own(new T.CylinderGeometry(1,1,1,56)), bevels=new Map();
    function box(g,x,y,z,w,h,d,m,r=0) {
      if (!r) {
        const o=mesh(g,cube,m,x,y,z); o.scale.set(w,h,d); return o;
      }
      const key=[w,h,d,r].join(':');
      if(!bevels.has(key)) {
        const geo=own(new T.BoxGeometry(w,h,d,5,5,5)), dim=[w,h,d];
        const p=geo.attributes.position, n=geo.attributes.normal, u=new T.Vector3(), v=u.clone();
        r=Math.min(r,.499*w,.499*h,.499*d);
        for(let i=0;i<p.count;i++) {
          u.fromBufferAttribute(p,i);
          for(let j=0;j<3;j++) {
            const k=Math.round((u.getComponent(j)/dim[j]+.5)*5);
            v.setComponent(j,(k<3?-1:1)*(dim[j]/2-r));
            u.setComponent(j,k<3?k-2:k-3);
          }
          u.normalize(); n.setXYZ(i,u.x,u.y,u.z);
          u.multiplyScalar(r).add(v); p.setXYZ(i,u.x,u.y,u.z);
        }
        bevels.set(key,geo);
      }
      return mesh(g,bevels.get(key),m,x,y,z);
    }
    function block(g,x,y,z,r,h,m) {
      const o=mesh(g,cylinder,m,x,y,z); o.scale.set(r,h,r); return o;
    }
    const disc = (g,y,r,h,m) => block(g,0,y,0,r,h,m);
    function lip(g,y,r,wire,m) {
      const o=mesh(g,new T.TorusGeometry(r,wire,8,56),m,0,y,0);
      o.rotation.x=HALF; return o;
    }
    // Turned profiles in [height,radius], bottom to top. Open ends can
    // receive a real optical surface or a second retaining cylinder.
    function turn(g,m,points) {
      const path=points.map(([h,r])=>new T.Vector2(r,h));
      return mesh(g,new T.LatheGeometry(path,64),m);
    }
    function surface(g,x,y,z,w,h,m) {
      const o=mesh(g,quad,m,x,y,z); o.scale.set(w,h,1); o.rotation.x=-HALF; return o;
    }
    function band(g,y,r,h,label,color,bg,ocular=false) {
      const map=texture(768,128,(c,w,H)=>{
        c.fillStyle=bg; c.fillRect(0,0,w,H);
        // Cylinder seam is at the back (-π); the eyepiece has its own swivel.
        for (const a of (ocular?[.25,.75]:[.157,.49,.823]))
          text(c,label,a*w,H/2+4,91,color,208);
      });
      return mesh(g,new T.CylinderGeometry(r,r,h,64,1,true,-PI-(ocular?0:.415)),
        enamel('#ffffff','#263d4a',42,{map}),0,y,0);
    }
    function ribs(g,y,r,h,n,w,m,depth=.024) {
      for(let j=0;j<n;j++) {
        const a=TAU*j/n;
        box(g,r*Math.sin(a),y,r*Math.cos(a),w,h,depth,m).rotation.y=a;
      }
    }
    function screw(g,x,y,z,r=.067) {
      block(g,x,y,z,r*1.18,.008,ink);
      block(g,x,y+.012,z,r,.025,steel);
      box(g,x,y+.025,z,r*1.50,.005,r*.276,ink).rotation.y=x>.1?.57:-.72;
    }
    const shadeMap=texture(128,128,c=>{
      const a=c.createRadialGradient(64,64,0,64,64,64);
      for (const [p,k] of [[0,.93],[.35,.69],[.6,.40],[.82,.10],[1,0]])
        a.addColorStop(p,'rgba(27,63,82,'+k+')');
      c.fillStyle=a; c.fillRect(0,0,128,128);
    });
    function shade(g,x,y,z,w,d,opacity) {
      const o=surface(g,x,y,z,w,d,flat('#ffffff',{map:shadeMap,opacity,transparent:true,depthWrite:false}));
      o.renderOrder=-4; return o;
    }
    // Bake all opaque pieces with the same finish in an articulation into
    // one geometry. Different pivots, optical surfaces and decals stay live.
    function batch(g) {
      g.updateWorldMatrix(true,true);
      const inv=g.matrixWorld.clone().invert(), packs=new Map();
      g.traverse(o=>{
        if(!o.isMesh || o.material.transparent || o.name)return;
        if(!packs.has(o.material))packs.set(o.material,[]);
        packs.get(o.material).push(o);
      });
      for(const [finish,parts] of packs) {
        if(parts.length<2)continue;
        const count=parts.reduce((a,o)=>a+o.geometry.attributes.position.count,0);
        const size=parts.reduce((a,o)=>a+(o.geometry.index?.count ?? o.geometry.attributes.position.count),0);
        const geo=new T.BufferGeometry(), arrays={};
        for(const [k,n] of [['position',3],['normal',3],['uv',2]]) {
          arrays[k]=new Float32Array(count*n);
          geo.setAttribute(k,new T.BufferAttribute(arrays[k],n));
        }
        const index=count>65535 ? new Uint32Array(size) : new Uint16Array(size);
        const matrix=new T.Matrix4();
        let base=0,at=0;
        for(const o of parts) {
          const piece=o.geometry.clone().applyMatrix4(matrix.multiplyMatrices(inv,o.matrixWorld));
          for(const k of Object.keys(arrays))arrays[k].set(piece.attributes[k].array,base*piece.attributes[k].itemSize);
          if(piece.index)for(const i of piece.index.array)index[at++]=base+i;
          else for(let i=0;i<piece.attributes.position.count;i++)index[at++]=base+i;
          base+=piece.attributes.position.count; piece.dispose(); o.removeFromParent();
        }
        geo.setIndex(new T.BufferAttribute(index,1)); mesh(g,geo,finish).name='finish-'+finish.id;
      }
    }

    // Die-cast foot, bright lacquered gasket and the raised, curved C arm.
    const body=group(scene,'microscope-body');
    const floorShadow=shade(body,.13,.002,-.38,7.7,9.5,.54);
    for(const x of [-1.66,1.66])for(const z of [-2.86,2.04]) {
      block(body,x,.126,z,.268,.244,rubber); block(body,x,.17,z,.275,.045,blue);
    }
    function sole(w,d,y,h,m,r,fillet,crownY) {
      const a=w/2,b=d/2, s=new T.Shape();
      s.moveTo(-a+r,-b); s.lineTo(a-r,-b); s.quadraticCurveTo(a,-b,a,-b+r);
      s.lineTo(.86*a,b-r); s.quadraticCurveTo(.86*a,b,.86*a-r,b);
      s.lineTo(-.86*a+r,b); s.quadraticCurveTo(-.86*a,b,-.86*a,b-r);
      s.lineTo(-a,-b+r); s.quadraticCurveTo(-a,-b,-a+r,-b);
      const geo=new T.ExtrudeGeometry(s,{depth:h,bevelThickness:fillet,bevelSize:fillet,bevelSegments:5});
      if(Number.isFinite(crownY)) {
        // The default upper fillet of the lacquered shell rose over the
        // designed top datum and buried the fixed ink and scale. Keep its
        // original footprint, bottom fillet and nominal wall. Compress only
        // the upper bevel to the actual instrument support plane.
        geo.computeBoundingBox();
        const oldTop=geo.boundingBox.max.z, newTop=crownY-y, k=(newTop-h)/(oldTop-h),
          p=geo.attributes.position,n=geo.attributes.normal,normal=new T.Vector3();
        // ExtrudeGeometry is non-indexed; every upper-bevel triangle
        // shares the same affine transform and its inverse-transpose
        // normal. Lower triangles (including their normals) stay exact.
        if(k>0&&k<1)for(let i=0;i<p.count;i+=3) {
          if(Math.max(p.getZ(i),p.getZ(i+1),p.getZ(i+2))<=h+1e-7)continue;
          for(let j=i;j<i+3;j++){
            const z=p.getZ(j);
            if(z>h)p.setZ(j,h+(z-h)*k);
            normal.set(n.getX(j),n.getY(j),n.getZ(j)/k).normalize();
            n.setXYZ(j,normal.x,normal.y,normal.z);
          }
        }
        p.needsUpdate=true;n.needsUpdate=true;geo.computeBoundingBox();geo.computeBoundingSphere();
      }
      mesh(body,geo,m,0,y,-.47).rotation.x=-HALF;
    }
    sole(4.32,5.9,.225,.15,ink,.046);
    sole(4.39,5.94,.385,.066,sea,.035);
    sole(4.22,5.79,.56,.134,shell,.143,undefined,.840);
    for(const s of [-1,1]) {
      for(let j=0;j<7;j++)box(body,s*1.19,.84,-2.78+j*.146,.46,.017,.061,blue,.008);
      screw(body,s*1.86,.840,1.96);
    }
    shade(body,0,.84,-2.13,3.9,3.16,.47);
    shade(body,0,.84,0,3.10,2.57,.59);
    // Die-cast enamel follows the continuous original bevel and curved
    // side: weld normals, not position/UV/index. Never blend across the
    // actual sharp moulding/docking creases. The planar casting faces
    // retain their exact outward normals.
    function castFinish(geo) {
      const p=geo.attributes.position,n=geo.attributes.normal,
        prior=n.clone(),keys=[],corners=new Map(),cosLimit=Math.cos(28*PI/180),
        P=i=>new T.Vector3().fromBufferAttribute(p,i),
        N=i=>new T.Vector3().fromBufferAttribute(prior,i);
      for(let i=0;i<p.count;i++) {
        const key=P(i).toArray().map(v=>Math.round(v*1e7)).join(':');
        keys.push(key);if(!corners.has(key))corners.set(key,[]);corners.get(key).push(i);
      }
      const others=i=>{const a=i-i%3;return [a+(i%3+1)%3,a+(i%3+2)%3];};
      const adjacent=(i,j)=>others(i).some(a=>others(j).some(b=>keys[a]===keys[b]));
      for(const list of corners.values()){
        // At a moulding corner keep the original sharp split at every
        // incident endpoint, even if the other side of the fan is smooth.
        if(list.some(i=>list.some(j=>adjacent(i,j)&&N(i).dot(N(j))<cosLimit)))continue;
        const pending=new Set(list);
        while(pending.size){
          const seed=pending.values().next().value,cluster=[seed];pending.delete(seed);
          for(let k=0;k<cluster.length;k++)for(const j of pending){
            const i=cluster[k];if(adjacent(i,j)&&N(i).dot(N(j))>=cosLimit){cluster.push(j);pending.delete(j);}
          }
          const cap=cluster.find(i=>Math.abs(prior.getZ(i))>.999999);
          const avg=new T.Vector3();
          if(cap!==undefined)avg.copy(N(cap));
          else for(const i of cluster){
            const [a,b]=others(i),v=P(i);
            avg.addScaledVector(N(i),P(a).sub(v).angleTo(P(b).sub(v)));
          }
          if(avg.lengthSq()<1e-12)continue;
          avg.normalize();for(const i of cluster)n.setXYZ(i,avg.x,avg.y,avg.z);
        }
      }
      n.needsUpdate=true;
    }
    function cheeks(shape,x,depth,bevel,m,cast=false) {
      const geo=new T.ExtrudeGeometry(shape,{depth,curveSegments:20,bevelThickness:bevel,
        bevelSize:bevel,bevelSegments:6});
      if(cast)castFinish(geo);
      return mesh(body,geo,m,x,0,0).rotateY(-HALF);
    }
    const arm=new T.Shape();
    arm.moveTo(-3.10,.79); arm.lineTo(-3.13,1.86);
    arm.bezierCurveTo(-3.17,3.42,-3.54,4.92,-3.23,5.98);
    arm.bezierCurveTo(-2.85,7.41,-1.78,7.57,-.12,7.55);
    arm.lineTo(.08,7.55); arm.lineTo(.08,6.70); arm.lineTo(-.79,6.70);
    arm.bezierCurveTo(-1.91,6.70,-2.33,6.23,-2.31,5.37);
    arm.bezierCurveTo(-2.24,3.84,-1.98,2.23,-1.32,.79); arm.closePath();
    cheeks(arm,.70,1.40,.145,shell,true);
    const trim=new T.Shape();
    trim.moveTo(-2.96,1.09); trim.bezierCurveTo(-2.98,3.27,-3.48,5.39,-2.87,6.42);
    trim.bezierCurveTo(-2.46,7.14,-1.95,7.26,-1.29,7.30);
    trim.bezierCurveTo(-2.28,7.01,-2.97,6.17,-2.71,4.47);
    trim.bezierCurveTo(-2.55,3.12,-2.11,1.62,-1.85,1.09); trim.closePath();
    for(const sign of [-1,1])cheeks(trim,sign*.848+.015,.03,.011,sea);
    box(body,0,1.01,-2.32,1.94,.36,1.96,pearl,.16);
    box(body,0,1.128,-2.34,1.84,.135,1.82,sea,.065);
    // Vertical dovetail behind the condenser. Its moving shoe stays engaged
    // even at the two extremes of the visual focus excursion.
    box(body,0,3.02,-1.972,1.29,2.64,.41,blue,.071);
    for(const x of [-.49,.49])box(body,x,3.03,-1.73,.13,2.45,.15,chrome,.037);

    const lamp=group(body,'transmitted-light');
    disc(lamp,.902,.989,.118,ink); disc(lamp,.998,.902,.113,chrome);
    disc(lamp,1.115,.851,.139,blue); ribs(lamp,1.11,.851,.107,68,.037,ink);
    disc(lamp,1.193,.786,.049,gold); disc(lamp,1.226,.761,.048,ink);
    lip(lamp,1.247,.682,.026,chrome);
    const emitting=flat('#fff3c0');
    const source=disc(lamp,1.250,.645,.018,emitting); source.name='illumination-disc';
    const pool=flat('#ffe799',{transparent:true,opacity:.07,blending:T.AdditiveBlending,depthWrite:false});
    const beam=mesh(scene,new T.CylinderGeometry(.419,.633,1,48,1,true),pool);
    beam.name='illumination-path';
    const dial=group(scene,'light-dial',-.94,.84,1.795),LAMP_SWEEP=4.34;
    const lampMarks=texture(256,256,c=>{
      for(let i=0;i<=20;i++) {
        const a=(i-10)*.217, r=i%5?97:82;
        c.beginPath();c.moveTo(128+Math.sin(a)*r,128-Math.cos(a)*r);
        c.lineTo(128+Math.sin(a)*115,128-Math.cos(a)*115);
        c.strokeStyle='#284b5e'; c.lineWidth=i%5?3:6; c.stroke();
      }
    });
    surface(body,-.94,.843,1.795,1.15,1.15,flat('#ffffff',{map:lampMarks,transparent:true,depthWrite:false}));
    disc(dial,.042,.393,.08,chrome); disc(dial,.132,.351,.122,ink);
    ribs(dial,.130,.352,.102,36,.035,blue);
    disc(dial,.197,.334,.039,sea);
    box(dial,0,.22,-.222,.047,.014,.186,shell);
    batch(dial);
    const led=flat('#65ebc9');
    block(body,1.48,.855,1.96,.094,.041,ink);
    block(body,1.48,.88,1.96,.066,.021,led);
    const identity=texture(512,128,c=>{
      c.fillStyle='#166d72'; c.fillRect(0,0,512,128);
      text(c,'M I C R O',256,68,80,'#ffffff',440);
    });
    surface(body,.533,.843,1.96,1.29,.322,flat('#ffffff',{map:identity}));

    // Two coaxial focusing shafts. Teeth and index dots make even very small
    // steps readable in a magnified side view.
    const coarse=group(scene,'focus-coarse',0,2.375,-2.398);
    const fine=group(scene,'focus-fine',0,2.375,-2.398);
    for(const side of [-1,1]) {
      const axle=group(body,'shaft',0,2.375,-2.398);
      const hand=group(coarse,'grip'), vernier=group(fine,'vernier');
      for(const o of [axle,hand,vernier])o.rotation.z=-side*HALF;
      disc(axle,.89,.808,.187,pearl); disc(axle,.996,.739,.078,chrome);
      disc(hand,1.204,.707,.36,ink); ribs(hand,1.18,.709,.321,62,.043,blue,.044);
      disc(hand,1.402,.658,.055,rubber); disc(hand,1.439,.571,.028,sea);
      lip(hand,1.452,.557,.015,mint);
      for(let i=0;i<44;i++) {
        const a=TAU*i/44, r=i%11?.492:.46;
        box(hand,r*Math.sin(a),1.456,r*Math.cos(a),i%11?.013:.025,.014,i%11?.067:.131,
          i%11?pearl:shell).rotation.y=a;
      }
      disc(vernier,1.50,.356,.102,chrome); disc(vernier,1.646,.336,.231,rubber);
      ribs(vernier,1.648,.335,.199,36,.029,blue);
      disc(vernier,1.779,.306,.052,gold); disc(vernier,1.812,.258,.041,ink);
      lip(vernier,1.831,.231,.012,chrome);
      block(vernier,0,1.838,.149,.052,.013,shell);
      block(vernier,0,1.838,0,.061,.015,steel);
    }
    batch(coarse); batch(fine);

    // Rotatable monocular head and a rubber eyecup around a convex, coated
    // lens. Its glass and double reflection are geometry, visible from above.
    const head=group(body,'observation-head');
    turn(head,shell,[[6.19,.09],[6.19,.672],[6.24,.827],[6.41,.971],[6.52,.984],
      [7.38,.984],[7.51,.96],[7.624,.826],[7.662,.706],[7.662,0]]);
    disc(head,6.409,.977,.065,sea); disc(head,6.467,.99,.033,chrome);
    lip(head,7.432,.966,.019,pearl);
    const crest=texture(512,144,(c,w,h)=>{
      c.fillStyle='#126e73'; c.fillRect(0,0,w,h); text(c,'B I O',w/2,h*.54,90,'#effffa',375);
    });
    mesh(head,new T.CylinderGeometry(.988,.988,.291,46,1,true,-1.025,1.036),
      enamel('#ffffff','#284d5d',55,{map:crest}),0,7.03,0);
    const swivel=group(head,'eyepiece-swivel',0,7.537,0); swivel.rotation.y=.577;
    const tube=group(swivel,'ocular-10'); tube.rotation.x=.613;
    turn(tube,shell,[[-.36,0],[-.36,.49],[-.29,.65],[.39,.706],[.51,.674],[.9,.504],[.946,.48],[.946,0]]);
    disc(tube,.979,.513,.13,sea); lip(tube,1.039,.469,.024,chrome);
    disc(tube,1.526,.447,.977,ink); disc(tube,1.098,.465,.063,chrome);
    disc(tube,1.96,.458,.092,gold); disc(tube,2.121,.501,.274,ink);
    ribs(tube,2.096,.498,.176,60,.024,blue);
    disc(tube,2.469,.492,.459,rubber);
    band(tube,2.482,.497,.34,'10×','#f2fcff','#1c3647',true);
    lip(tube,2.695,.501,.029,blue);
    turn(tube,rubber,[[2.67,.442],[2.692,.514],[2.92,.562],[3.01,.557],[3.073,.518],[3.08,.449],
      [3.05,.42],[2.911,.392],[2.904,.365],[2.877,.35]]);
    const ocularR=.333,ocularY=2.897,ocularAspect=.29,around=48,across=24;
    const lensRim=i=>{
      const a=PI*i/across;
      return [ocularR*Math.sin(a),ocularY+ocularR*ocularAspect*Math.cos(a)];
    };
    const [shoulderR,shoulderY]=lensRim(14),[reliefR,reliefY]=lensRim(13);
    // The black retainer keeps its outline, with a turned open throat.
    // Bearing on one real latitude of the convex glass leaves clearance
    // on either side, rather than passing a solid disc through its pupil.
    const lipProfile=[[.319,2.867],[.39,2.867],[.39,2.901],[.336,2.901],
      [.336,ocularY],[reliefR+.0025,reliefY],[shoulderR,shoulderY],[.319,2.867]];
    mesh(tube,new T.LatheGeometry(lipProfile.map(([r,y])=>new T.Vector2(r,y)),around),black).name='ocular-annular-lens-seat';
    lip(tube,2.916,.356,.018,chrome);
    const optic=mesh(tube,new T.SphereGeometry(ocularR,around,across),glass,0,ocularY,0);
    optic.scale.y=ocularAspect;
    // Preserve the original schematic reflection arc as surface color,
    // not a round wire that rises through the curved glass silhouette.
    // The UV strip is on the exact same faceted convex surface and stays
    // behind any nearer opaque housing; no optical ray model is added.
    const shineInk=texture(512,256,(c,w,h)=>{
      const top=h*Math.asin((.235-.016)/ocularR)/PI,bottom=h*Math.asin((.235+.016)/ocularR)/PI;
      c.fillStyle='#c0edff';c.fillRect(w*.5,top,w*1.43/TAU,bottom-top);
    });
    shineInk.minFilter=T.LinearFilter;shineInk.generateMipmaps=false;
    const shine=mesh(tube,optic.geometry,flat('#ffffff',{map:shineInk,alphaTest:.25,
      depthTest:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),0,ocularY,0);
    shine.scale.y=ocularAspect;shine.name='ocular-surface-glint';shine.renderOrder=1;
    batch(body);

    // The turret axle leans forward. Each mounting hole has the inverse
    // tilt, cancelling it only for the selected objective. The other two
    // lenses swing both outwards and upwards, safely away from the slide.
    const hub=group(scene,'turret-axle',0,MOUNT+PITCH*Math.sin(TILT),-PITCH*Math.cos(TILT));
    hub.rotation.x=TILT;
    const bore=.155;
    // Three drilled seats turn with the nosepiece. Only the chosen seat
    // aligns with the single fixed port at the entrance to the head.
    function casting(g,m,profile,slots,n){
      const roll=(k,N)=>TAU*k/N, rise=Math.tan(TILT), stretch=1/Math.cos(TILT), seg=56;
      const y0=profile[0][0],y1=profile[profile.length-1][0];
      mesh(g,new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),n),m);
      const loop=(y,phi)=>Array.from({length:seg},(_,k)=>{
        const t=roll(k,seg),rad=PITCH-y*rise+bore*stretch*Math.cos(t),tan=bore*Math.sin(t),
          s=Math.sin(phi),c=Math.cos(phi);
        return new T.Vector2(rad*s+tan*c,rad*c-tan*s);
      });
      const bottom=slots.map(phi=>loop(y0,phi)),top=slots.map(phi=>loop(y1,phi)),xyz=[];
      const emit=(p,y)=>xyz.push(p.x,y,p.y);
      function cap(i,r,holes,up){
        const circle=Array.from({length:n},(_,k)=>new T.Vector2(r*Math.sin(roll(k,n)),r*Math.cos(roll(k,n))));
        const tris=T.ShapeUtils.triangulateShape(circle,holes),points=circle.concat(...holes);
        for(const [ia,ib,ic] of tris){
          const a=points[ia],b=points[ib],c=points[ic],area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
          emit(a,i);if((area<0)===up){emit(b,i);emit(c,i);}else{emit(c,i);emit(b,i);}
        }
      }
      cap(y0,profile[0][1],bottom,false);cap(y1,profile[profile.length-1][1],top,true);
      for(let i=0;i<slots.length;i++)for(let j=0;j<seg;j++){
        const k=(j+1)%seg,a=bottom[i],b=top[i];
        emit(a[j],y0);emit(b[j],y1);emit(a[k],y0);
        emit(a[k],y0);emit(b[j],y1);emit(b[k],y1);
      }
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(xyz.length/3*2),2));
      geo.computeVertexNormals();mesh(g,geo,m);
    }
    // The decorative bands wrap the castings; they are not diaphragms.
    function ring(g,y,r,h,clear,m){
      const lo=y-h/2,hi=y+h/2,p=[[lo,clear],[lo,r],[hi,r],[hi,clear],[lo,clear]];
      return mesh(g,new T.LatheGeometry(p.map(([v,u])=>new T.Vector2(u,v)),56),m);
    }
    casting(hub,ink,[[.211,.819],[.829,.819]],[0],56);
    ring(hub,.39,1.021,.105,.79,chrome);batch(hub);
    const nose=group(hub,'nosepiece');
    casting(nose,chrome,[[0,1.056],[.042,1.125],[.117,1.154],[.269,1.154],[.355,1.058]],[0,TAU/3,2*TAU/3],64);
    ring(nose,.204,1.165,.152,.94,ink); ribs(nose,.206,1.163,.128,80,.046,blue,.034);
    lip(nose,.095,1.144,.024,gold); disc(nose,-.03,.24,.091,steel);
    batch(nose);
    // Cut the socket shoulder parallel to the tilted turret. A flat cap
    // left daylight at the inboard heel of every objective in side view.
    // Seat it .03 into the bevel while keeping the lower barrel face fixed.
    const pupil=.134, edgeR=.146, crown=.0415, edgeY=.024;
    const revolve=p=>own(new T.LatheGeometry(p.map(([r,y])=>new T.Vector2(r,y)),56));
    const annulus=(clear,r,a,b)=>[[clear,a],[r,a],[r,b],[clear,b],[clear,a]];
    const sleeve=(g,y,r,h,m)=>mesh(g,revolve(annulus(bore,r,-h/2,h/2)),m,0,y,0);
    const shoulder=revolve(annulus(bore,.389,-1,1)),rim=shoulder.attributes.position;
    for(let j=0;j<rim.count;j++)rim.setY(j,rim.getY(j)>0?(.03-rim.getZ(j)*Math.sin(TILT))/Math.cos(TILT):-.1635);
    shoulder.computeVertexNormals();
    // A schematic plano-convex front element: preserve the original flat
    // object-facing vertex and working clearance. Its narrow peripheral
    // seat follows the same back surface without plugging the optical pupil.
    const sag=crown-edgeY,R=(edgeR*edgeR+sag*sag)/(2*sag);
    const backY=r=>crown-r*r/(R+Math.sqrt(R*R-r*r));
    const lensBack=[edgeR,.140,pupil,.117,.099,.078,.054,.027,0];
    const element=revolve([[0,.0005],[edgeR,.0005],...lensBack.map(r=>[r,backY(r)])]);
    const seat=revolve([[edgeR,edgeY],[.19,edgeY],[.19,.116],[pupil,.116],
      ...lensBack.slice(0,3).reverse().map(r=>[r,backY(r)])]);
    const coated=own(glass.clone());coated.transparent=true;coated.opacity=.62;coated.depthWrite=false;
    const objectivePower=new Map(),frontElements=[];
    objectives.forEach(({power,length:L,radius:r,band:color},i)=>{
      const slot=group(nose,'socket-'+power); slot.rotation.y=i*TAU/3;
      const lens=group(slot,'objective-'+power,0,0,PITCH); lens.rotation.x=-TILT;
      const bandMat=enamel(color,'#938866',65);
      mesh(lens,shoulder,ink); sleeve(lens,-.16,.374,.066,chrome);
      sleeve(lens,-.22,.36,.112,steel); ribs(lens,-.216,.36,.081,45,.018,chrome,.016);
      sleeve(lens,-.322,.329,.129,chrome);
      const tip=L-.358, bodyHeight=tip-.35;
      sleeve(lens,-.35-bodyHeight/2,r,bodyHeight,steel);
      band(lens,-.35-bodyHeight*.44,r+.003,.312,power+'×','#183c4b','#e6f1f2');
      sleeve(lens,-tip+.033,r+.008,.102,bandMat);
      turn(lens,chrome,[[-L+.083,.185],[-L+.121,.207],[-tip-.065,r*.92],[-tip-.019,r],[-tip+.009,r]]);
      mesh(lens,seat,ink,0,-L,0); lip(lens,-L+.045,.18,.015,gold);
      const front=mesh(lens,element,coated,0,-L,0);front.name='objective-front-element';frontElements.push(front);
      group(lens,'objective-tip-'+power,0,-L,0);
      batch(lens);
      lens.traverse(o=>{if(o.isMesh)objectivePower.set(o,power);});
    });

    // Matte mechanical stage, bored right through with a concentric condenser
    // beneath. All the X/Y mechanics move on top of this floating Z carriage.
    const slideY=.052,slideThickness=.079,slideHalfWidth=1.648,glassTop=slideY+slideThickness/2,buttonTop=.134;
    const slideStopWidth=1.8155-slideHalfWidth;
    const focus=group(scene,'focus-stage',0,DECK,0);
    // Keep the original round-front shoe, but relieve its back around the
    // fixed guide body and cut both running channels right through the shoe.
    // In instrument coordinates the guide ends at z=-1.767, the two rails
    // at -1.655. The finished grooves allow for the machined edge bevel.
    const shoe=new T.Shape(),shoeBevel=.018,halfShoe=.812-shoeBevel,corner=.053,
      front=-1.476-shoeBevel,rear=-1.884+shoeBevel,
      railInner=.425-shoeBevel-.004,railOuter=.555+shoeBevel+.004,
      slotZ=-1.655+shoeBevel+.004,mountX=.645+shoeBevel+.003,mountZ=-1.767+shoeBevel+.003;
    shoe.moveTo(-halfShoe+corner,-front);
    shoe.lineTo(halfShoe-corner,-front);
    shoe.quadraticCurveTo(halfShoe,-front,halfShoe,-front+corner);
    shoe.lineTo(halfShoe,-rear-corner);
    shoe.quadraticCurveTo(halfShoe,-rear,halfShoe-corner,-rear);
    for(const [x,z] of [[mountX,rear],[mountX,mountZ],[railOuter,mountZ],[railOuter,slotZ],
      [railInner,slotZ],[railInner,mountZ],[-railInner,mountZ],[-railInner,slotZ],[-railOuter,slotZ],
      [-railOuter,mountZ],[-mountX,mountZ],[-mountX,rear],[-halfShoe+corner,rear]])shoe.lineTo(x,-z);
    shoe.quadraticCurveTo(-halfShoe,-rear,-halfShoe,-rear-corner);
    shoe.lineTo(-halfShoe,-front+corner);
    shoe.quadraticCurveTo(-halfShoe,-front,-halfShoe+corner,-front);
    shoe.closePath();
    const shoeGeo=new T.ExtrudeGeometry(shoe,{depth:.954-2*shoeBevel,bevelSize:shoeBevel,
      bevelThickness:shoeBevel,bevelSegments:3,curveSegments:8});
    const movingShoe=mesh(focus,shoeGeo,ink,0,-.352-.477+shoeBevel,0);
    movingShoe.name='focus-moving-guide-shoe';movingShoe.rotation.x=-HALF;
    // Keep the same front face behind the condenser bore. The cantilever
    // bolts into the shoe's solid front, not through its new guide slots.
    const supportFront=-.444,supportRear=-1.602;
    box(focus,0,-.49,(supportFront+supportRear)/2,1.44,.433,supportFront-supportRear,blue,.093);
    function platform(w,d,h,y,r,m) {
      const a=w/2,b=d/2, f=new T.Shape();
      f.moveTo(-a+r,-b); f.lineTo(a-r,-b); f.quadraticCurveTo(a,-b,a,-b+r);
      f.lineTo(a,b-r); f.quadraticCurveTo(a,b,a-r,b);
      f.lineTo(-a+r,b); f.quadraticCurveTo(-a,b,-a,b-r);
      f.lineTo(-a,-b+r); f.quadraticCurveTo(-a,-b,-a+r,-b);
      const hole=new T.Path(); hole.absarc(0,0,.467,0,TAU,true); f.holes.push(hole);
      const geo=new T.ExtrudeGeometry(f,{depth:h,bevelSize:.022,bevelThickness:.022,bevelSegments:3,curveSegments:24});
      mesh(focus,geo,m,0,y-h-.022,0).rotation.x=-HALF;
    }
    platform(4.75,3.217,.228,-.098,.212,ink);
    platform(4.781,3.24,.074,0,.209,blue);
    // The slide sits on real wear strips to either side of the light path,
    // not on the condenser's metal lip. Their tops share its existing sole
    // height even at the full XY travel; the dark casting supports the strips.
    const slideSole=slideY-slideThickness/2;
    for(const x of [-.63,.63])
      box(focus,x,slideSole-.0175,0,.112,.035,1.28,steel).name='slide-bearing-strip';
    const condenser=group(focus,'condenser');
    // Recess only the existing metal bezel below the moving slide. Its
    // radius, glass seat, condenser optics and clear bore are unchanged.
    lip(condenser,-.014,.464,.022,chrome);
    disc(condenser,-.067,.452,.084,emitting);
    // Retain the external finish and seat the two optical elements, but
    // the metal housing must have the same open bore as the stage.
    function condenserRing(y,r,h,material) {
      const a=y-h/2,b=y+h/2,opening=.432;
      return turn(condenser,material,[[a,opening],[a,r],[b,r],[b,opening],[a,opening]]);
    }
    condenserRing(-.421,.754,.105,chrome); condenserRing(-.632,.713,.337,ink);
    ribs(condenser,-.651,.705,.167,58,.035,blue,.042);
    condenserRing(-.800,.651,.088,chrome); condenserRing(-.895,.55,.123,blue);
    lip(condenser,-.954,.481,.025,gold); disc(condenser,-.943,.445,.058,glass);
    // Leave the actual inner opening unobstructed by the side lever.
    // Shorten only its inboard end; the unchanged external end still
    // reaches the original knob, and the lever remains seated in the ring.
    const leverYaw=.673,inset=.064;
    box(condenser,-.619-inset*Math.cos(leverYaw),-.657,.489+inset*Math.sin(leverYaw),.740,.082,.112,chrome,.04).rotation.y=leverYaw;
    block(condenser,-.941,-.657,.742,.096,.125,ink);
    // Keep the rear fasteners on the deck but clear of the carriage tracks.
    for(const x of [-2.093,2.093])for(const z of [-1.47,1.321])screw(focus,x,.002,z,.087);
    // The fixed central guide leaves a corridor for each steel side runner.
    // Its cap stays below the moving rear bridge at the full rear travel.
    box(focus,0,.023,-1.345,2.1,.060,.212,chrome,.022);
    box(focus,0,.048,-1.34,2.02,.024,.083,ink,.011);
    const ticks=texture(1024,96,(c,w,h)=>{
      c.fillStyle='#d0e0e3'; c.fillRect(0,0,w,h);
      for(let i=-40;i<=40;i++) {
        const x=w/2+i*12;
        c.fillStyle='#213a46'; c.fillRect(x-1,0,i%5?2:4,i%5?24:40);
        if(i%10===0)text(c,String(i/10),x,68,39,'#182e36',74);
      }
    });
    surface(focus,0,.006,1.343,3.32,.309,flat('#ffffff',{map:ticks}));
    // Twin vernierwheels below the table on the operator's right.
    block(focus,1.91,-.495,-.876,.238,.282,chrome);
    const travelX=group(scene,'traverse-x'), travelY=group(scene,'traverse-y');
    for(const [wheel,r] of [[travelX,.285],[travelY,.214]]) {
      disc(wheel,0,r,.325,ink); ribs(wheel,0,r,.272,30,.031,blue);
      disc(wheel,-.169,r*.904,.042,chrome);
      box(wheel,0,0,r+.012,.043,.24,.021,mint);
      batch(wheel);
    }
    batch(focus);
    const carriage=group(focus,'slide-carriage');
    // A formed spring rests on the brass foot and the higher steel runner.
    // Keep both lands flat. The bend starts beyond the foot and ends before
    // the runner, leaving the glass clear throughout the carriage travel.
    const runnerY=.094,runnerH=.151,runnerTop=runnerY+runnerH/2;
    function springProfile(){
      const spring=new T.Shape(),corner=.010,bevel=.006;
      const halfWidth=.136/2-bevel,halfHeight=.058/2-bevel;
      const a=halfWidth-corner,b=halfHeight-corner;
      spring.moveTo(-a,-halfHeight);spring.lineTo(a,-halfHeight);
      spring.quadraticCurveTo(halfWidth,-halfHeight,halfWidth,-b);
      spring.lineTo(halfWidth,b);spring.quadraticCurveTo(halfWidth,halfHeight,a,halfHeight);
      spring.lineTo(-a,halfHeight);spring.quadraticCurveTo(-halfWidth,halfHeight,-halfWidth,b);
      spring.lineTo(-halfWidth,-b);spring.quadraticCurveTo(-halfWidth,-halfHeight,-a,-halfHeight);
      const finger=new T.ExtrudeGeometry(spring,{depth:.69,steps:16,curveSegments:2,
        bevelThickness:bevel,bevelSize:bevel,bevelSegments:2});
      finger.rotateY(HALF);finger.translate(1.06,0,0);
      // Lift each complete cross-section together, preserving the stock gauge.
      const strip=finger.attributes.position,sole=new T.Box3().setFromBufferAttribute(strip).min.y;
      for(let i=0;i<strip.count;i++){
        const u=clamp((strip.getX(i)-1.21)/.41,0,1);
        const seat=buttonTop+(runnerTop-buttonTop)*u*u*(3-2*u);
        strip.setY(i,strip.getY(i)-sole+seat);
      }
      finger.computeVertexNormals();
      return finger;
    }
    const finger=springProfile();
    box(carriage,0,.135,-.918,3.828,.107,.196,ink,.026);
    for(const sign of [-1,1]) {
      const x=sign*1.715;
      box(carriage,x,runnerY,-.206,.132,runnerH,1.476,steel,.037);
      // The runner's side stop meets the straight slide edge below its bevel,
      // never projecting into the glass. Keep its outside face and top edge.
      box(carriage,sign*(slideHalfWidth+slideStopWidth/2),.1165,.471,slideStopWidth,.172,.168,blue,.020);
      screw(carriage,x,.188,-.937,.062);
      // Rotate the shared profile so the batched triangles retain their winding.
      mesh(carriage,finger,chrome,0,0,.045).rotation.y=sign<0?PI:0;
      block(carriage,sign*1.105,(glassTop+buttonTop)/2,.045,.076,buttonTop-glassTop,gold);
    }
    const slideParts=new Set();
    const plate=box(carriage,0,slideY,0,2*slideHalfWidth,slideThickness,1.456,aqua,.03);
    plate.renderOrder=2;slideParts.add(plate);
    const edge=enamel('#9cdeeb','#a4d8df',80);
    for(const dz of [-.722,.722])box(carriage,0,.052,dz,3.29,.052,.018,edge);
    for(const sx of [-1.638,1.638])box(carriage,sx,.052,0,.018,.053,1.441,edge);
    // The translucent mount shows the same tissue as the ocular, before
    // the image flips and without projection or focus on the physical slide.
    // A consumer with no ocular module can still show an honest plain stain.
    const atlasWidth=384,atlasHeight=Math.round(atlasWidth*mount.depthScene/mount.widthScene);
    const stain=texture(atlasWidth,atlasHeight,(c,w,h)=>{
      const image=c.createImageData?.(w,h);
      if(!image?.data||!root.MicroscopeSlide?.raster){
        c.fillStyle='rgba(246,192,211,.54)'; c.fillRect(0,0,w,h);return;
      }
      const W=mount.widthScene/mount.scenePerUm,H=mount.depthScene/mount.scenePerUm;
      // Take one focused, evenly lit specimen sample. The complete
      // rectangular physical mount fits well inside the circular pupil.
      const span=Math.hypot(W,H)*1.08,n=Math.ceil(span*w/W);
      const pixels=root.MicroscopeSlide.raster(n,{fovUm:span,fieldX:0,fieldY:0,light:75,blurRatio:0}).data;
      const axis=(i,count,size)=>(n-1)/2+(.5-(i+.5)/count)*size*n/span;
      for(let y=0,k=0;y<h;y++){
        const v=axis(y,h,H),j=Math.floor(v),ay=v-j;
        for(let x=0;x<w;x++,k+=4){
          const u=axis(x,w,W),i=Math.floor(u),ax=u-i,at=4*(j*n+i)+1;
          const a=pixels[at]*(1-ax)+pixels[at+4]*ax;
          const b=pixels[at+4*n]*(1-ax)+pixels[at+4*n+4]*ax;
          const rho=((2*u+1)/n-1)**2+((2*v+1)/n-1)**2;
          // Undo the pupil's mild radial attenuation; retain the tissue
          // pattern, not the illumination of a synthetic 2D picture.
          const deposit=clamp((245-(a*(1-ay)+b*ay)/(1-.083*rho-.05*rho*rho))/213,0,1);
          image.data[k]=247-98*deposit;image.data[k+1]=207-149*deposit;
          image.data[k+2]=226-111*deposit;image.data[k+3]=124+91*deposit;
        }
      }
      c.putImageData(image,0,0);
    });
    const specimen=surface(carriage,0,.097,0,mount.widthScene,mount.depthScene,flat('#ffffff',{map:stain,transparent:true,depthWrite:false}));
    specimen.name='mounted-onion-specimen';specimen.renderOrder=3;slideParts.add(specimen);
    const coverY=.119, coverThickness=.032, coverBottom=coverY-coverThickness/2;
    // The illustrative transparent mounting bed contacts both glass surfaces.
    // The existing specimen artwork stays at the same optical plane inside it.
    const mountBed=box(carriage,0,(glassTop+coverBottom)/2,0,mount.widthScene+.032,coverBottom-glassTop,
      mount.depthScene+.032,flat('#e4eff0',{transparent:true,opacity:.19,depthWrite:false}),.003);
    mountBed.name='specimen-mount-bed';mountBed.renderOrder=2.5;
    const coverslip=box(carriage,0,coverY,0,1.624,coverThickness,1.124,aqua,.014);
    coverslip.renderOrder=4;slideParts.add(coverslip);
    for(const z of [-.556,.556])box(carriage,0,.124,z,1.623,.016,.014,edge);
    for(const x of [-.804,.804])box(carriage,x,.124,0,.015,.017,1.117,edge);
    const tag=texture(288,128,(c,w,h)=>{
      c.fillStyle='#effbfa';c.fillRect(0,0,w,h); c.fillStyle='#13a492'; c.fillRect(0,0,32,h);
      text(c,'01',165,h/2,95,'#264654',176);
    });
    const mountedTag=surface(carriage,-1.257,.095,.346,.542,.274,flat('#ffffff',{map:tag}));slideParts.add(mountedTag);
    batch(carriage);
    // The merged edge finish belongs to the moving glass. At a grazing
    // angle its actual triangles can be the only visible part of the slide.
    // Include those triangles as handles, not the pressure feet or rails.
    carriage.traverse(o=>{if(o.isMesh&&o.material===edge)slideParts.add(o);});
    // Pick the actual slide, cover and label; an opaque lens or deck blocks
    // a rearward ray. Ignore lighting and soft shadows, not physical solids.
    const gripMeshes=[...slideParts],occluders=[];
    scene.traverse(o=>{if(o.isMesh&&!slideParts.has(o)&&(o.material.depthWrite!==false||objectivePower.has(o)))occluders.push(o);});
    const grabRay=new T.Raycaster(),ndc=new T.Vector2();
    function visible(o){for(;o;o=o.parent)if(!o.visible)return false;return true;}
    const lensMeshes=[...objectivePower.keys()], lensBlockers=[...gripMeshes,...occluders.filter(o=>!objectivePower.has(o))];
    const wheels=new Map();
    for(const [name,node] of [['coarse',coarse],['fine',fine]]){
      const handle={...focusWheels[name],name,node};
      node.traverse(o=>{if(o.isMesh)wheels.set(o,handle);});
    }
    const wheelMeshes=[...wheels.keys()],wheelBlockers=[...gripMeshes,...occluders.filter(o=>!wheels.has(o))];
    const traverseGrips=new Map(),traverseTurns={x:5.41,y:4.13};
    for(const [kind,node,radius] of [['x',travelX,.285],['y',travelY,.214]]){
      const grip={kind,node,radius};node.traverse(o=>{if(o.isMesh)traverseGrips.set(o,grip);});
    }
    const traverseMeshes=[...traverseGrips.keys()],traverseBlockers=[...gripMeshes,...occluders.filter(o=>!traverseGrips.has(o))];
    function aimPointer(clientX,clientY) {
      const rect=canvas.getBoundingClientRect?.();
      if(preparedExchange?.open||!hasPresented()||!width||!height||!rect?.width||!rect.height||clientX<rect.left||clientX>rect.left+rect.width||clientY<rect.top||clientY>rect.top+rect.height)return null;
      ndc.set(2*(clientX-rect.left)/rect.width-1,1-2*(clientY-rect.top)/rect.height);
      grabRay.setFromCamera(ndc,eye);
      grabRay.far=Infinity;
      return rect;
    }
    function pickObjective(clientX,clientY) {
      if(!aimPointer(clientX,clientY))return null;
      const showing=hit=>hit.object.material.visible&&visible(hit.object);
      const hit=grabRay.intersectObjects(lensMeshes,false).find(showing);
      if(!hit||!wasDrawnFace(hit))return null;
      grabRay.far=hit.distance;
      // Even see-through specimen glass is a real pointer target in front.
      // Never select the silhouette of a lens through another apparatus part.
      return grabRay.intersectObjects(lensBlockers,false).some(showing)?null:objectivePower.get(hit.object);
    }
    function beginFocus(clientX,clientY) {
      const rect=aimPointer(clientX,clientY),sight=grabRay.ray.direction;
      // The rim must present a resolvable wheel plane. A nearly edge-on
      // view has no unambiguous rotational handle; the normal buttons stay.
      if(!rect||Math.abs(sight.x)<.25)return null;
      const showing=hit=>hit.object.material.visible&&visible(hit.object),
        hit=grabRay.intersectObjects(wheelMeshes,false).find(showing);
      if(!hit)return null;
      const spec=wheels.get(hit.object),cy=spec.node.position.y,cz=spec.node.position.z,
        y0=hit.point.y-cy,z0=hit.point.z-cz;
      if(Math.hypot(y0,z0)<spec.rim)return null;
      grabRay.far=hit.distance;
      if(grabRay.intersectObjects(wheelBlockers,false).some(showing))return null;
      const along=(i,scale)=>{
        const v=new T.Vector3().setFromMatrixColumn(eye.matrixWorld,i);
        return v.addScaledVector(sight,-v.x/sight.x).multiplyScalar(scale);
      };
      const right=along(0,(eye.right-eye.left)/rect.width),up=along(1,(eye.top-eye.bottom)/rect.height);
      let prior=Math.atan2(z0,y0),accumulated=0;
      function travel(x,y){
        const now=canvas.getBoundingClientRect?.();
        if(dead||!now||now.width!==rect.width||now.height!==rect.height||
           now.left!==rect.left||now.top!==rect.top||!Number.isFinite(x)||!Number.isFinite(y))return null;
        const u=x-clientX,v=clientY-y,yy=y0+u*right.y+v*up.y,zz=z0+u*right.z+v*up.z;
        if(Math.hypot(yy,zz)<spec.hub)prior=null;
        else {
          const angle=Math.atan2(zz,yy);
          if(prior!==null){
            const turn=Math.atan2(Math.sin(angle-prior),Math.cos(angle-prior));
            // A straight jump across the hub is not a fast half-turn.
            if(Math.abs(turn)<PI*.75)accumulated+=turn;
          }
          prior=angle;
        }
        return accumulated*200/spec.turn;
      }
      return {kind:spec.name,travel};
    }
    // Direct drive for the real coaxial X/Y stage drums. A ray that hits the
    // deck, a different component or the hub cannot turn a hidden rim.
    function beginTraverse(clientX,clientY) {
      const rect=aimPointer(clientX,clientY);
      if(!rect)return null;
      const showing=hit=>hit.object.material.visible&&visible(hit.object);
      const hit=grabRay.intersectObjects(traverseMeshes,false).find(showing);
      if(!hit)return null;
      const {kind,node,radius}=traverseGrips.get(hit.object),
        xx=hit.point.x-node.position.x,zz=hit.point.z-node.position.z;
      if(Math.hypot(xx,zz)<.72*radius)return null;
      grabRay.far=hit.distance;
      if(grabRay.intersectObjects(traverseBlockers,false).some(showing))return null;
      const sight=grabRay.ray.direction.clone(),right=new T.Vector3().setFromMatrixColumn(eye.matrixWorld,0),
        up=new T.Vector3().setFromMatrixColumn(eye.matrixWorld,1),
        sx=(eye.right-eye.left)/rect.width,sy=(eye.top-eye.bottom)/rect.height,
        tan=new T.Vector3(zz,0,-xx),tx=tan.dot(right)/sx,ty=-tan.dot(up)/sy,
        tangentSq=tx*tx+ty*ty,side=Math.abs(sight.y)<.25,
        factor=C.limits[kind]/traverseTurns[kind];
      if(side&&tangentSq<4)return null;
      let prior=Math.atan2(xx,zz),sum=0;
      return {kind,travel(x,y){
        const box=canvas.getBoundingClientRect?.();
        if(dead||!box||box.width!==rect.width||box.height!==rect.height||
            box.left!==rect.left||box.top!==rect.top||!Number.isFinite(x)||!Number.isFinite(y))return null;
        const dx=x-clientX,dy=y-clientY;
        // When the circular sweep is edge-on only a tangential roll is
        // measurable. Never divide by a nearly horizontal line of sight.
        if(side)return factor*(dx*tx+dy*ty)/tangentSq;
        const delta=right.clone().multiplyScalar(dx*sx).addScaledVector(up,-dy*sy);
        delta.addScaledVector(sight,-delta.y/sight.y);
        const rx=xx+delta.x,rz=zz+delta.z;
        if(Math.hypot(rx,rz)<.34*radius)prior=null;
        else{
          const now=Math.atan2(rx,rz);
          if(prior!==null){
            const turn=Math.atan2(Math.sin(now-prior),Math.cos(now-prior));
            if(Math.abs(turn)<.75*PI)sum+=turn;
          }
          prior=now;
        }
        return sum*factor;
      }};
    }
    // The independent bench already has an actual illumination dial.
    // Reuse the visible-rim / finite-arc contract of the native instrument,
    // in this page's own camera and control coordinates.
    const lampMeshes=[];dial.traverse(o=>{if(o.isMesh)lampMeshes.push(o);});
    const lampBlockers=[...gripMeshes,...occluders.filter(o=>!lampMeshes.includes(o))];
    let paintedLamp=null,submitted=null,pendingDraw=null;
    // The stage and camera requested by the controller do not by themselves
    // prove what Three submitted. Bind the real draw callbacks to this frame
    // and individual objective and dial faces.
    const lensMaterialFields=['visible','colorWrite','opacity','side','transparent','depthTest','depthWrite'];
    const cameraState=()=>({world:eye.matrixWorld.clone(),projection:eye.projectionMatrix.clone(),layers:eye.layers.mask});
    const sameEye=f=>f.world.equals(eye.matrixWorld)&&f.projection.equals(eye.projectionMatrix)&&f.layers===eye.layers.mask;
    function lensState(mesh){
      const g=mesh.geometry,m=mesh.material;
      return {geometry:g,material:m,world:mesh.matrixWorld.clone(),layers:mesh.layers.mask,
        position:g.attributes.position?.version,index:g.index?.version,start:g.drawRange.start,count:g.drawRange.count,
        fields:lensMaterialFields.map(k=>m[k])};
    }
    // New ocular measurement pan uses its own current mounted-glass
    // receipt.  Ordinary lens/wheel and prepared-rack behavior is unchanged.
    const measureParts=[...slideParts,mountBed],measureIdentity=new Map(measureParts.map(o=>[o,{
      geometry:o.geometry,material:o.material,index:o.geometry.index,indexArray:o.geometry.index?.array,indexVersion:o.geometry.index?.version,
      attrs:Object.entries(o.geometry.attributes).map(([k,a])=>[k,a,a.array,a.version]),
      map:o.material.map
    }])),measureGL=renderer.getContext?.(),measureMethods=new Map(['drawArrays','drawElements'].map(k=>[k,measureGL?.[k]]));
    function measurePart(o){
      const a=measureIdentity.get(o),g=o.geometry,m=o.material,total=g.index?.count??g.attributes.position?.count;
      if(!a||o.parent!==carriage||g!==a.geometry||m!==a.material||g.index!==a.index||g.index?.array!==a.indexArray||g.index?.version!==a.indexVersion||Object.keys(g.attributes).length!==a.attrs.length||
        a.attrs.some(([k,v,arr,version])=>g.attributes[k]!==v||v.array!==arr||v.version!==version)||
        !o.visible||!eye.layers.test(o.layers)||!m.visible||!m.colorWrite||!(m.opacity>0)||m.wireframe||
        g.drawRange.start!==0||g.drawRange.count<total||!Number.isSafeInteger(total)||total<3||total%3||
        (o!==specimen&&o!==mountedTag&&m.map!==a.map))return null;
      return {part:lensState(o),total,map:m.map,mapVersion:m.map?.version,indexVersion:g.index?.version};
    }
    function measureSame(o,p){
      return !!p&&!!measurePart(o)&&sameLens(p.part,o)&&p.map===o.material.map&&p.mapVersion===o.material.map?.version&&
        p.indexVersion===o.geometry.index?.version;
    }
    function measureSample(){
      const sample=preparedExchange?.active??'onion';
      return sample!=='blank'&&(preparedExchange?preparedExchange.mark(sample):
        specimen.visible&&specimen.material.map===stain&&mountedTag.material.map===tag)?sample:null;
    }
    function measureBorrow(owner,key,make,expected){
      const old=owner[key],d=Object.getOwnPropertyDescriptor(owner,key);
      if(typeof old!=='function'||expected!==undefined&&old!==expected)return null;
      const token={active:true},fn=make(old,token);
      try{Object.defineProperty(owner,key,d&&Object.hasOwn(d,'value')?{...d,value:fn}:{value:fn,writable:true,configurable:true,enumerable:d?.enumerable??false});}
      catch(_){return null;}
      if(owner[key]!==fn)return null;
      token.restore=()=>{token.active=false;if(owner[key]!==fn)return false;
        try{if(d)Object.defineProperty(owner,key,d);else if(!Reflect.deleteProperty(owner,key))return false;return owner[key]===old;}catch(_){return false;}};
      return token;
    }
    function measurePrimitive(o,p,call){
      const gl=renderer.getContext?.(),g=o.geometry,guards=[];
      let good=!!gl&&gl===measureGL&&[...measureMethods.values()].every(m=>typeof m==='function'),attempts=0,done=0;
      try{
        if(good)for(const k of ['drawElements','drawArrays']){
          const token=measureBorrow(gl,k,(old,t)=>function(...args){
            if(!t.active)return old.apply(this,args);
            attempts++;let valid=false;
            try{
              const vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK),
                type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[g.index?.array?.BYTES_PER_ELEMENT];
              valid=this===gl&&args[0]===gl.TRIANGLES&&
                (g.index?k==='drawElements'&&args.length===4&&args[1]===p.total&&args[2]===type&&args[3]===0:
                  k==='drawArrays'&&args.length===3&&args[1]===0&&args[2]===p.total)&&measureSame(o,p)&&
                renderer.getRenderTarget?.()===null&&gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&!gl.isContextLost()&&
                !gl.isEnabled(gl.SCISSOR_TEST)&&gl.isEnabled(gl.DEPTH_TEST)===o.material.depthTest&&
                gl.getParameter(gl.DEPTH_WRITEMASK)===o.material.depthWrite&&mask?.length===4&&Array.from(mask).every(v=>v===true)&&
                vp?.length===4&&vp[0]===0&&vp[1]===0&&vp[2]===canvas.width&&vp[3]===canvas.height;
            }catch(_){}
            const value=old.apply(this,args);if(valid)done++;return value;
          },measureMethods.get(k));
          if(!token){good=false;break;}guards.push(token);
        }
        return {value:call(),get valid(){return good&&attempts===1&&done===1&&measureSame(o,p);}};
      }finally{for(const t of guards.reverse())if(!t.restore())good=false;}
    }
    function measureDraw(f,q,draw){
      const sample=measureSample();
      if(!sample){draw();return;}
      const required=new Map(measureParts.map(o=>[o,measurePart(o)])),painted=new Set(),seen=new Set();let fault=false;
      if([...required.values()].some(p=>!p)){draw();return;}
      const token=measureBorrow(renderer,'renderBufferDirect',(old,t)=>function(c,s,g,m,o,part){
        const p=required.get(o),call=()=>old.apply(this,arguments);
        if(!t.active||!p)return call();
        if(seen.has(o)||!f.open||f.invalid||this!==renderer||c!==eye||s!==scene||
          !sameEye(f.camera)||g!==o.geometry||m!==o.material||part!==null||!measureSame(o,p)){fault=true;return call();}
        seen.add(o);
        const calls=renderer.info.render.calls,d=measurePrimitive(o,p,call);
        if(d.valid&&renderer.info.render.calls===calls+1)painted.add(o);else fault=true;
        return d.value;
      });
      let restored=false;
      try{draw();}finally{restored=token?.restore()===true;}
      if(restored&&!fault&&f.done&&!f.invalid&&sameEye(f.camera)&&sample===measureSample()&&
        [...required].every(([o,p])=>painted.has(o)&&measureSame(o,p)))f.measure={q,sample,required};
    }
    function measurementReady(q,sample){
      if(!hasPresented())return false;
      scene.updateMatrixWorld(true);
      const m=submitted?.draw.measure;
      return !!m&&m.q===q&&m.sample===sample&&sample===measureSample()&&
        Math.abs(carriage.position.x-q.x*mount.scenePerUm)<1e-12&&Math.abs(carriage.position.z+q.y*mount.scenePerUm)<1e-12&&
        [...m.required].every(([o,p])=>measureSame(o,p));
    }
    function sameLens(saved,mesh){
      if(!saved)return false;
      const g=mesh.geometry,m=mesh.material;
      return saved.geometry===g&&saved.material===m&&saved.world.equals(mesh.matrixWorld)&&saved.layers===mesh.layers.mask&&
        saved.position===g.attributes.position?.version&&saved.index===g.index?.version&&
        saved.start===g.drawRange.start&&saved.count===g.drawRange.count&&
        lensMaterialFields.every((k,i)=>Object.is(saved.fields[i],m[k]));
    }
    scene.onBeforeRender=(owner,s,c,target)=>{
      const f=pendingDraw;if(!f)return;
      if(f.open||f.done||owner!==renderer||s!==scene||c!==eye||target!==null||!sameEye(f.camera))f.invalid=true;
      f.open=true;
    };
    scene.onAfterRender=(owner,s,c)=>{
      const f=pendingDraw;if(!f)return;
      f.done=f.open&&owner===renderer&&s===scene&&c===eye&&sameEye(f.camera);
      f.open=false;
    };
    function noteFace(owner,s,c,g,m,group){
      const f=pendingDraw;if(!f)return;
      const expected=f.lenses.get(this);
      if(!f.open||owner!==renderer||s!==scene||c!==eye||!sameEye(f.camera)||
          !sameLens(expected,this)||g!==expected.geometry||m!==expected.material||group!==null){f.invalid=true;return;}
      if(!m.visible||!m.colorWrite||!(m.opacity>0))return;
      const start=Math.max(0,g.drawRange.start),end=Math.min(g.index?.count??g.attributes.position?.count??0,start+g.drawRange.count);
      if(end-start>=3)f.drawn.set(this,{start,end});
    }
    lensMeshes.forEach(mesh=>{mesh.onAfterRender=noteFace;});
    const trackedMeshes=lensMeshes.concat(lampMeshes);
    // Three can run onAfterRender even when the mesh draw was skipped.
    // Count only the single solid draw bracketed by this dial mesh's hooks.
    for(const mesh of lampMeshes){
      mesh.onBeforeRender=function(owner){
        const f=pendingDraw,r=owner.info?.render;
        if(f&&r)f.lamp={mesh:this,calls:r.calls,triangles:r.triangles};
      };
      mesh.onAfterRender=function(owner,s,c,g,m,group){
        const a=pendingDraw?.lamp,r=owner.info?.render;
        if(!r||a?.mesh!==this||r.calls!==a.calls+1)return;
        const start=Math.max(0,g.drawRange.start),end=Math.min(g.index?.count??g.attributes.position.count,start+g.drawRange.count);
        if((r.triangles-a.triangles)*3!==end-start)return;
        noteFace.call(this,owner,s,c,g,m,group);
      };
    }
    function wasDrawnFace(hit){
      const f=submitted?.draw,drawn=f?.drawn.get(hit.object),face=hit.faceIndex*3;
      return !!(drawn&&sameLens(f.lenses.get(hit.object),hit.object)&&Number.isInteger(hit.faceIndex)&&face>=drawn.start&&face+3<=drawn.end);
    }
    function drawInstrument(measure,q){
      scene.updateMatrixWorld(true);
      const f={camera:cameraState(),lenses:new Map(trackedMeshes.map(mesh=>[mesh,lensState(mesh)])),drawn:new Map()};
      pendingDraw=f;
      const draw=()=>{if(preparedExchange)preparedExchange.capture(()=>renderer.render(scene,eye));else renderer.render(scene,eye);};
      try{if(measure&&!preparedExchange?.open&&!preparedExchange?.pending)measureDraw(f,q,draw);else draw();}finally{pendingDraw=null;}
      return f.done&&!f.invalid&&sameEye(f.camera)?f:null;
    }
    const sameRect=(a,b)=>a&&b&&a.left===b.left&&a.top===b.top&&a.width===b.width&&a.height===b.height;
    const surfaceRect=()=>canvas.getBoundingClientRect?canvas.getBoundingClientRect():{left:0,top:0,width:canvas.clientWidth,height:canvas.clientHeight};
    const buffer=gl=>[gl?.drawingBufferWidth,gl?.drawingBufferHeight];
    const contextLive=gl=>(!renderer.getContext||!!gl)&&(!gl?.canvas||gl.canvas===canvas)&&!gl?.isContextLost?.();
    const contextReady=gl=>contextLive(gl)&&buffer(gl).every(v=>v===undefined||Number.isFinite(v)&&v>1);
    const invalidatePresentation=()=>{submitted=null;paintedLamp=null;preparedExchange?.invalidate();};
    // A CSS-sized instrument is not necessarily a submitted WebGL frame.
    // Keep the exact last accepted surface/scene ownership for its handles.
    function hasPresented(){
      const gl=renderer.getContext?.(),box=surfaceRect();
      if(!submitted||dead||gl!==submitted.gl||!contextReady(gl)||!box||!sameEye(submitted.draw.camera)||
        submitted.box.width!==box.width||submitted.box.height!==box.height||
        buffer(gl).some((v,i)=>v!==submitted.buffer[i])||
        Number.isFinite(submitted.frame)&&renderer.info?.render?.frame!==submitted.frame){
        invalidatePresentation();return false;
      }
      return true;
    }
    function beginIllumination(clientX,clientY,q,rig,view){
      const painted=paintedLamp,rect=aimPointer(clientX,clientY);
      if(!rect||!painted||painted.q!==q||painted.rig!==rig||painted.view!==view||
        Math.abs(grabRay.ray.direction.y)<.23)return null;
      const showing=hit=>hit.object.material.visible&&visible(hit.object);
      const hit=grabRay.intersectObjects(lampMeshes,false).find(showing);
      if(!hit)return null;
      grabRay.far=hit.distance;
      if(grabRay.intersectObjects(lampBlockers,false).some(showing))return null;
      // A geometric hit with no matching submission is blocked even if
      // scrolling would otherwise allow a fresh lamp render at this point.
      if(!wasDrawnFace(hit))return false;
      if(!sameRect(painted.box,rect))return null;
      const pivot=dial.getWorldPosition(new T.Vector3()),sector=new T.Vector2(hit.point.x-pivot.x,hit.point.z-pivot.z),
        plane=new T.Plane(new T.Vector3(0,1,0),-hit.point.y),work=new T.Vector3(),next=new T.Vector2(),
        matrix=eye.matrixWorld.clone(),projection=eye.projectionMatrix.clone();
      if(sector.lengthSq()<.14**2)return null;
      let angle=Math.atan2(sector.x,sector.y),level=q.light;
      return {kind:'light',travel(x,y){
        if(dead||!paintedLamp||paintedLamp.rig!==rig||paintedLamp.view!==view||
          !sameRect(rect,canvas.getBoundingClientRect?.())||!matrix.equals(eye.matrixWorld)||
          !projection.equals(eye.projectionMatrix)||!aimPointer(x,y)||!wasDrawnFace(hit))return null;
        const ray=grabRay.ray;
        if(Math.abs(ray.direction.y)<.23||!ray.intersectPlane(plane,work))return null;
        next.set(work.x-pivot.x,work.z-pivot.z);
        if(next.lengthSq()>1.04**2||next.lengthSq()<.12**2)return null;
        const dx=next.x-sector.x,dy=next.y-sector.y,d2=dx*dx+dy*dy,
          t=d2?clamp(-(sector.x*dx+sector.y*dy)/d2,0,1):0;
        // A path through the unresolvable centre is not a half-turn.
        if((sector.x+t*dx)**2+(sector.y+t*dy)**2<.12**2)return null;
        const now=Math.atan2(next.x,next.y),step=Math.atan2(Math.sin(now-angle),Math.cos(now-angle));
        sector.copy(next);angle=now;level=clamp(level-100*step/LAMP_SWEEP,0,100);
        return Math.round(level);
      }};
    }
    function beginSlide(clientX,clientY) {
      const rect=aimPointer(clientX,clientY);
      if(!rect)return null;
      const nearest=grabRay.intersectObjects(gripMeshes,false)[0];
      if(!nearest)return null;
      grabRay.far=nearest.distance;
      if(grabRay.intersectObjects(occluders,false).some(hit=>visible(hit.object)))return null;
      const right=new T.Vector3().setFromMatrixColumn(eye.matrixWorld,0);
      const up=new T.Vector3().setFromMatrixColumn(eye.matrixWorld,1);
      const sight=grabRay.ray.direction.clone();
      const sx=(eye.right-eye.left)/rect.width,sy=(eye.top-eye.bottom)/rect.height;
      const lateral=right.clone().setY(0).normalize();
      const inclination=Math.abs(sight.y),fraction=clamp((inclination-.18)/(.35-.18),0,1),
        depthGain=fraction*fraction*(3-2*fraction);
      return (x,y)=>{
        const delta=right.clone().multiplyScalar((x-clientX)*sx).addScaledVector(up,(clientY-y)*sy);
        // The screen's lateral direction stays mechanically observable.
        // Introduce only its ambiguous depth component gradually near the
        // slide plane. The exact inverse is unchanged once legible; no jump
        // to a many-field displacement when crossing one inclination.
        if(depthGain===1)delta.addScaledVector(sight,-delta.y/sight.y);
        else if(depthGain===0)delta.projectOnVector(lateral);
        else{
          const across=delta.clone().projectOnVector(lateral);
          delta.addScaledVector(sight,-delta.y/sight.y).lerp(across,1-depthGain);
        }
        return {x:delta.x/mount.scenePerUm,y:-delta.z/mount.scenePerUm};
      };
    }

    // A small support envelope gives consistent optical framing without
    // walking the vertex buffers while dragging or changing magnification.
    // It includes the lens rim and rubber feet but excludes the soft shadow.
    const envelope=[];
    const support=(x,y,z)=>envelope.push(new T.Vector3(x,y,z));
    scene.updateMatrixWorld(true);
    for(const s of [-1,1]) {
      for(const y of [.10,.85]) {
        support(s*2.24,y,2.17); support(s*1.92,y,2.61);
        support(s*1.92,y,-3.27); support(s*1.67,y,-3.53);
      }
      for(const z of [-1.65,1.65])for(const y of [2.88,3.80])support(s*2.48,y,z);
      for(const [y,z] of [[1.9,-3.30],[4.86,-3.53],[6.15,-3.39],[6.91,-3.00],
        [7.44,-2.33],[7.67,-1.57],[7.72,-.15]])support(s*.846,y,z);
      support(s*1.86,2.37,-2.39); support(s*1.49,2.3,-3.18);
    }
    for(let i=0;i<32;i++) {
      const a=TAU*i/32, x=Math.sin(a), z=Math.cos(a);
      support(x,7.59,z); support(x*1.21,6.05,z*1.21-.64);
      envelope.push(new T.Vector3(.57*x,3.09,.57*z).applyMatrix4(tube.matrixWorld));
    }
    let width=0,height=0,dpr=0,dead=false,preparedExchange=null;
    function frame(rig,side) {
      const azimuth=side?270:read(rig?.azimuth,329);
      const elevation=side?0:read(rig?.elevation,31);
      const zoom=side?1:clamp(read(rig?.zoom,1),.72,3.2);
      const center=[0,DECK+.35,0];
      const pose=orbit.pose({azimuth,elevation},center,27);
      eye.position.fromArray(pose.position);
      eye.up.fromArray(pose.up);eye.lookAt(...center);eye.updateMatrixWorld(true);
      let right=-Infinity, left=Infinity, top=-Infinity, bottom=Infinity;
      const m=eye.matrixWorldInverse.elements;
      for(const p of envelope) {
        const x=m[0]*p.x+m[4]*p.y+m[8]*p.z+m[12], y=m[1]*p.x+m[5]*p.y+m[9]*p.z+m[13];
        right=Math.max(right,x); left=Math.min(left,x);
        top=Math.max(top,y); bottom=Math.min(bottom,y);
      }
      // Gradually center the slide/objective gap as the teacher zooms in.
      const aspect=width/height, extent=Math.max(top-bottom,(right-left)/aspect)*.544/zoom;
      const recenter=.5*clamp(2-zoom,0,1);
      const x=(right+left)*recenter, y=(top+bottom)*recenter;
      eye.left=x-extent*aspect; eye.right=x+extent*aspect;
      eye.top=y+extent; eye.bottom=y-extent; eye.updateProjectionMatrix();
      const above=pose.position[1]-center[1];
      floorShadow.visible=above>1e-7;
      floorShadow.material.opacity=.54*clamp(above/(27*Math.sin(12*PI/180)),0,1);
    }
    const dim=new T.Color('#1c3d4b'), illuminated=new T.Color('#fff4b6');
    const preparedAvailable=()=>!!(preparedOptions.samples&&root.MicroscopeIndependentExchange?.create&&root.ScienceMicroscopeSampleRack?.build);
    function prepareExchange(){
      if(preparedExchange||!preparedAvailable())return preparedExchange;
      try{preparedExchange=root.MicroscopeIndependentExchange.create(T,{
        scene,renderer,eye,canvas,core:C,samples:preparedOptions.samples(),Rack:root.ScienceMicroscopeSampleRack,
        carriage,slideParts,mountBed,specimen,mountedTag,plate,coverslip,texture,flat,group,mesh,box,pearl,ink
      });}catch(_){preparedExchange=null;}
      return preparedExchange;
    }
    function render(options={}) {
      invalidatePresentation();
      if(dead)return false;
      const gl=renderer.getContext?.();
      if(!contextLive(gl)){dpr=0;return false;}
      const o=options||{}, q=o.solution||{};
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const ratio=Math.min(w>1100?1.6:2,root.devicePixelRatio||1);
      if(w!==width||h!==height||ratio!==dpr) {
        width=w; height=h; dpr=ratio;
        renderer.setPixelRatio(ratio); renderer.setSize(w,h,false);
      }
      const initialBox=surfaceRect();
      if(!(initialBox?.width>1&&initialBox.height>1)||!contextReady(gl)||renderer.getContext?.()!==gl){dpr=0;return false;}
      const ix=Math.max(0,objectives.findIndex(p=>p.power===q.objective));
      const x=clamp(read(q.x)/2400,-1,1), y=clamp(read(q.y)/1700,-1,1);
      const z=clamp(read(q.z)/200,-1,1), intensity=clamp(read(q.light,75)/100,0,1);
      nose.rotation.y=-ix*TAU/3;
      focus.position.y=DECK+.156*z;
      carriage.position.set(C.limits.x*mount.scenePerUm*x,0,-C.limits.y*mount.scenePerUm*y);
      coarse.rotation.x=z*focusWheels.coarse.turn; fine.rotation.x=z*focusWheels.fine.turn;
      travelX.position.set(1.91,focus.position.y-.777,-.876); travelX.rotation.y=x*traverseTurns.x;
      travelY.position.set(1.91,focus.position.y-1.135,-.876); travelY.rotation.y=y*traverseTurns.y;
      dial.rotation.y=(.5-intensity)*LAMP_SWEEP;
      led.color.set(intensity>0?'#77fcce':'#314e57');
      emitting.color.copy(dim).lerp(illuminated,intensity);
      beam.visible=intensity>0;
      beam.scale.y=focus.position.y-.973-1.256;
      beam.position.y=1.256+beam.scale.y/2;
      pool.opacity=intensity*.092;
      frame(o.camera,o.view==='side');
      if(o.exchange===true&&q.objective===4)prepareExchange();
      if(preparedExchange?.setFrame(o.exchange===true,q))preparedExchange.frame(width,height);
      // All three objective elements are physically above the complete
      // mounted slide, including at maximum visual focus travel. From
      // above, their transparent front faces must composite AFTER the
      // specimen and cover glass. From below, retain the earlier depth
      // order. Use the actual camera direction, not the requested orbit
      // angle or a special-case view; opaque hardware still depth-tests.
      const frontOrder=eye.matrixWorld.elements[9]>1e-9?5:0;
      for(const front of frontElements)front.renderOrder=frontOrder;
      const before=renderer.info?.render?.frame;
      const draw=drawInstrument(o.measure===true&&o.exchange!==true,q);
      const after=renderer.info?.render?.frame,box=surfaceRect();
      if(!draw||renderer.getContext?.()!==gl||!contextReady(gl)||!sameRect(initialBox,box)||
        Number.isFinite(before)&&(!Number.isFinite(after)||after<=before)){dpr=0;return false;}
      const bounds={left:box.left,top:box.top,width:box.width,height:box.height};
      submitted={gl,frame:after,buffer:buffer(gl),box:bounds,draw};
      paintedLamp=preparedExchange?.open?null:{q,rig:o.camera,view:o.view,box:bounds};
      return true;
    }
    function destroy() {
      if(dead)return;
      dead=true;invalidatePresentation();preparedExchange?.dispose();preparedExchange=null;
      if(canvas.style)canvas.style.background=oldBackground||'';
      for(const r of resources)r.dispose();
      resources.clear(); scene.clear(); renderer.dispose();
    }
    return Object.freeze({render,hasPresented,measurementReady,invalidatePresentation,beginSlide,beginFocus,beginTraverse,beginIllumination,pickObjective,destroy,
      preparedAvailable,preparedReady:()=>hasPresented()&&preparedExchange?.ready()===true,
      pickPreparedSlide:(x,y)=>hasPresented()?preparedExchange?.pick(x,y)??null:null,
      beginPreparedExchange:(ticket,q)=>hasPresented()?preparedExchange?.begin(ticket,q)??null:null,
      preparedSample:()=>preparedExchange?.active??'onion'});
  }
  return Object.freeze({create});
});
