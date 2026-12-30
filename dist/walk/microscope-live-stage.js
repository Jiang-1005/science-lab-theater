/* Native walk asset derived from the exact v636 closed compound light microscope.
 * Origin: dist/biology/microscope-stage.js (SHA256 098c0aa9463a79f0dc445de87feca309cd590c623e790a738f59d8d61bd4c4e9).
 * Standalone camera, lights, background and input were removed. Hardware uses the
 * original pivot/lever/slide geometry, not an optical raytrace or calibrated xyz scale. */
(function(root){'use strict';
  const PI=Math.PI,TAU=PI*2,HALF=PI/2;
  const read=(v,fallback=0)=>Number.isFinite(v)?v:fallback;
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const DECK=3.42,MOUNT=5.71,TILT=16*PI/180,PITCH=.69,LAMP_SWEEP=4.34;
  const objectives=[
    {power:4,length:1.22,radius:.313,band:'#eb4a38'},
    {power:10,length:1.55,radius:.343,band:'#ffbf20'},
    {power:40,length:1.86,radius:.351,band:'#258af5'}
  ];
  function build(T,parent,{core:C,slide:Slide,samples:Samples=null,sampleRack:Rack=null,makeCanvas=()=>root.document.createElement('canvas')}={}){
    if(!parent||!T||!C?.mount||!C?.solve)return null;
    const mount=C.mount,scene=new T.Group();
    scene.name='native compound microscope for mounted onion slide';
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
      const c = makeCanvas();
      c.width=w; c.height=h; draw(c.getContext('2d'),w,h); return c;
    }
    function texture(w,h,draw) {
      const t = own(new T.CanvasTexture(sheet(w,h,draw)));
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 2;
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
    // The shared scene supplies the shadow; no floating standalone ground decal.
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
    sole(4.22,5.79,.56,.134,shell,.143,undefined,.842);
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
    const dial=group(scene,'light-dial',-.94,.84,1.795);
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
    disc(tube,2.884,.39,.034,black); lip(tube,2.916,.356,.018,chrome);
    const optic=mesh(tube,new T.SphereGeometry(.333,48,24),glass,0,2.897,0);
    optic.scale.y=.29;
    // Keep the painted light arc on the exact same faceted glass, rather
    // than a round wire floating through the visible convex silhouette.
    const shineInk=texture(512,256,(c,w,h)=>{
      const top=h*Math.asin((.235-.016)/.333)/PI,bottom=h*Math.asin((.235+.016)/.333)/PI;
      c.fillStyle='#c0edff';c.fillRect(w*.5,top,w*1.43/TAU,bottom-top);
    });
    shineInk.minFilter=T.LinearFilter;shineInk.generateMipmaps=false;
    const shine=mesh(tube,optic.geometry,flat('#ffffff',{map:shineInk,alphaTest:.25,
      depthTest:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),0,2.897,0);
    shine.scale.y=.29;shine.name='ocular-surface-glint';shine.renderOrder=1;
    batch(body);

    // The turret axle leans forward. Each mounting hole has the inverse
    // tilt, cancelling it only for the selected objective. The other two
    // lenses swing both outwards and upwards, safely away from the slide.
    const hub=group(scene,'turret-axle',0,MOUNT+PITCH*Math.sin(TILT),-PITCH*Math.cos(TILT));
    hub.rotation.x=TILT;
    disc(hub,.52,.819,.618,ink); disc(hub,.39,1.021,.105,chrome);
    const nose=group(hub,'nosepiece');
    turn(nose,chrome,[[0,0],[0,1.056],[.042,1.125],[.117,1.154],[.269,1.154],[.355,1.058],[.355,0]]);
    disc(nose,.204,1.165,.152,ink); ribs(nose,.206,1.163,.128,80,.046,blue,.034);
    lip(nose,.095,1.144,.024,gold); disc(nose,-.03,.24,.091,steel);
    batch(nose);
    // Cut the socket shoulder parallel to the tilted turret. A flat cap
    // left daylight at the inboard heel of every objective in side view.
    // Seat it .03 into the bevel while keeping the lower barrel face fixed.
    const shoulder=own(new T.CylinderGeometry(.389,.389,1,56));
    const {position:rim,normal:face}=shoulder.attributes;
    for(let j=0;j<rim.count;j++){
      rim.setY(j,rim.getY(j)>0?(.03-rim.getZ(j)*Math.sin(TILT))/Math.cos(TILT):-.1635);
      if(face.getY(j)>0)face.setXYZ(j,0,Math.cos(TILT),Math.sin(TILT));
    }
    const objectivePower=new Map();
    objectives.forEach(({power,length:L,radius:r,band:color},i)=>{
      const slot=group(nose,'socket-'+power); slot.rotation.y=i*TAU/3;
      const lens=group(slot,'objective-'+power,0,0,PITCH); lens.rotation.x=-TILT;
      const bandMat=enamel(color,'#938866',65);
      mesh(lens,shoulder,ink); disc(lens,-.16,.374,.066,chrome);
      disc(lens,-.22,.36,.112,steel); ribs(lens,-.216,.36,.081,45,.018,chrome,.016);
      disc(lens,-.322,.329,.129,chrome);
      const tip=L-.358, bodyHeight=tip-.35;
      disc(lens,-.35-bodyHeight/2,r,bodyHeight,steel);
      band(lens,-.35-bodyHeight*.44,r+.003,.312,power+'×','#183c4b','#e6f1f2');
      disc(lens,-tip+.033,r+.008,.102,bandMat);
      turn(lens,chrome,[[-L+.083,.185],[-L+.121,.207],[-tip-.065,r*.92],[-tip-.019,r],[-tip+.009,r]]);
      disc(lens,-L+.070,.19,.092,ink); lip(lens,-L+.045,.18,.015,gold);
      disc(lens,-L+.021,.146,.041,glass);
      group(lens,'objective-tip-'+power,0,-L,0);
      batch(lens);
      lens.traverse(o=>{if(o.isMesh)objectivePower.set(o,power);});
    });

    // Matte mechanical stage, bored right through with a concentric condenser
    // beneath. All the X/Y mechanics move on top of this floating Z carriage.
    const slideY=.052,slideThickness=.079,slideHalfWidth=1.648,glassTop=slideY+slideThickness/2,buttonTop=.134;
    const slideStopWidth=1.8155-slideHalfWidth;
    const focus=group(scene,'focus-stage',0,DECK,0);
    // Keep the native round-front shoe, but relieve its back around the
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
    // Match the independently verified virtual pupil and existing movable
    // side knob. Its external end stays seated; only the visual inner
    // obstruction in this classroom model is removed.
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
      // The brass pressure foot bears on the glass instead of projecting
      // through it. Keep its existing upper engagement with the spring.
      block(carriage,sign*1.105,(glassTop+buttonTop)/2,.045,.076,buttonTop-glassTop,gold);
    }
    const slideParts=new Set();
    const plate=box(carriage,0,slideY,0,2*slideHalfWidth,slideThickness,1.456,aqua,.03);
    plate.renderOrder=2;slideParts.add(plate);
    // The transparent carrier is wider than the full allowed X travel and
    // pupil, but its two long edges can enter the wide 4× view during Y travel.
    // Measure the actual mounted glass; do not invent another specimen size.
    plate.geometry.computeBoundingBox();
    const carrierBounds=plate.geometry.boundingBox;
    const straightX=(Math.min(-carrierBounds.min.x,carrierBounds.max.x)*plate.scale.x-.03)/mount.scenePerUm;
    const longEdges=[carrierBounds.min.z,carrierBounds.max.z]
      .map(z=>-(plate.position.z+z*plate.scale.z)/mount.scenePerUm);
    const edge=enamel('#9cdeeb','#a4d8df',80);
    for(const dz of [-.722,.722])box(carriage,0,.052,dz,3.29,.052,.018,edge);
    for(const sx of [-1.638,1.638])box(carriage,sx,.052,0,.018,.053,1.441,edge);
    // The translucent mount shows the same tissue as the ocular, before
    // the image flips and without projection or focus on the physical slide.
    // A consumer with no ocular module can still show an honest plain stain.
    const atlasWidth=384,atlasHeight=Math.round(atlasWidth*mount.depthScene/mount.widthScene);
    function stainFor(id){
      const source=Samples?.provider(id)??Slide;
      if(id==='blank')return null;
      const w=atlasWidth,h=atlasHeight;
      if(typeof source?.raster!=='function')return texture(w,h,c=>{
        c.fillStyle='rgba(246,192,211,.54)'; c.fillRect(0,0,w,h);
      });
      const rgba=new Uint8ClampedArray(w*h*4);
      const W=mount.widthScene/mount.scenePerUm,H=mount.depthScene/mount.scenePerUm;
      // Take one focused, evenly lit specimen sample. The complete
      // rectangular physical mount fits well inside the circular pupil.
      const span=Math.hypot(W,H)*1.08,n=Math.ceil(span*w/W);
      const pixels=source.raster(n,{fovUm:span,fieldX:0,fieldY:0,light:75,blurRatio:0}).data;
      const axis=(i,count,size)=>(n-1)/2+(.5-(i+.5)/count)*size*n/span;
      // DataTexture starts at v=0; put the specimen's top row at v=1.
      // Upload this static material directly, not via an ocular canvas.
      for(let y=0;y<h;y++){
        const v=axis(y,h,H),j=Math.floor(v),ay=v-j;
        for(let x=0,k=(h-1-y)*w*4;x<w;x++,k+=4){
          const u=axis(x,w,W),i=Math.floor(u),ax=u-i,at=4*(j*n+i)+1;
          const a=pixels[at]*(1-ax)+pixels[at+4]*ax;
          const b=pixels[at+4*n]*(1-ax)+pixels[at+4*n+4]*ax;
          const rho=((2*u+1)/n-1)**2+((2*v+1)/n-1)**2;
          // Undo the pupil's mild radial attenuation; retain the tissue
          // pattern, not the illumination of a synthetic 2D picture.
          const shade=(a*(1-ay)+b*ay)/(1-.083*rho-.05*rho*rho);
          if(id==='onion'){
            const deposit=clamp((245-shade)/213,0,1);
            rgba[k]=247-98*deposit;rgba[k+1]=207-149*deposit;
            rgba[k+2]=226-111*deposit;rgba[k+3]=124+91*deposit;
          }else{
            // Same analytic cheek stain from the ocular provider; remove
            // pupil attenuation and leave unstained glass optically clear.
            const deposit=clamp((247-shade)/163,0,1);
            rgba[k]=247-205*deposit;rgba[k+1]=247-163*deposit;
            rgba[k+2]=247-81*deposit;rgba[k+3]=Math.round(255*clamp(deposit*2.7,0,1));
          }
        }
      }
      const map=own(new T.DataTexture(new Uint8Array(rgba.buffer),w,h));
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;map.flipY=false;
      map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;
      map.needsUpdate=true;return map;
    }
    const stains=new Map([['onion',stainFor('onion')]]),stain=stains.get('onion');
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
    const mountedTag=surface(carriage,-1.257,.095,.346,.542,.274,flat('#ffffff',{map:tag}));
    slideParts.add(mountedTag);
    batch(carriage);
    // The merged edge finish belongs to the moving glass. At a grazing
    // angle its actual triangles can be the only visible part of the slide.
    // Include those triangles as handles, not the pressure feet or rails.
    carriage.traverse(o=>{if(o.isMesh&&o.material===edge)slideParts.add(o);});

    const tags=new Map([['onion',tag]]),stockTags=new Map();
    const namedTag=(s,stock)=>texture(stock?216:288,stock?342:128,(c,w,h)=>{
      c.fillStyle='#effbfa';c.fillRect(0,0,w,h);c.fillStyle=s.id==='cheek'?'#426cab':s.id==='blank'?'#8b9290':'#13a492';c.fillRect(0,0,stock?18:26,h);
      // A portrait frost on the clear end of a stocked slide. Keep the
      // little mounted mark and the specimen itself exactly as before.
      if(stock){
        const x=117,y=185; text(c,s.code,x,73,78,'#264654',166);
        // These are printed specimen identifiers, not tissue images. Keep
        // them distinguishable even on a classroom OS without CJK fonts.
        c.strokeStyle='#264654';c.lineWidth=8;c.lineJoin=c.lineCap='round';c.fillStyle=s.id==='onion'?'#79b9a8':s.id==='cheek'?'#99b1d4':'#e5eeec';
        c.beginPath();
        if(s.id==='onion'){
          c.moveTo(x,y-65);c.bezierCurveTo(x-12,y-32,x-65,y-28,x-58,y+24);c.bezierCurveTo(x-51,y+65,x+51,y+65,x+58,y+24);c.bezierCurveTo(x+65,y-28,x+12,y-32,x,y-65);c.closePath();c.fill();c.stroke();
          c.beginPath();c.moveTo(x,y-54);c.bezierCurveTo(x-53,y-11,x-39,y+45,x,y+55);c.bezierCurveTo(x+39,y+45,x+53,y-11,x,y-54);c.stroke();
          c.beginPath();c.moveTo(x,y-51);c.quadraticCurveTo(x-21,y+6,x,y+49);c.quadraticCurveTo(x+21,y+6,x,y-51);c.stroke();
        }else if(s.id==='cheek'){
          c.moveTo(x-43,y+58);c.lineTo(x-38,y+29);c.bezierCurveTo(x-75,y-22,x-43,y-66,x,y-66);c.bezierCurveTo(x+37,y-65,x+50,y-37,x+43,y-12);c.lineTo(x+61,y+7);c.lineTo(x+42,y+11);c.lineTo(x+42,y+32);c.quadraticCurveTo(x+37,y+45,x+12,y+42);c.lineTo(x+12,y+58);c.closePath();c.fill();c.stroke();
          c.fillStyle='#426cab';c.beginPath();c.arc(x+13,y+11,13,0,Math.PI*2);c.fill();
        }else{
          c.roundRect?c.roundRect(x-59,y-42,118,84,9):c.rect(x-59,y-42,118,84);c.fill();c.stroke();
          c.beginPath();c.moveTo(x-36,y+20);c.lineTo(x+5,y-23);c.moveTo(x-6,y+22);c.lineTo(x+36,y-21);c.strokeStyle='#92afaf';c.stroke();
        }
        c.fillStyle='#264654';c.font='bold 54px Microsoft YaHei, PingFang SC, Noto Sans CJK SC, Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(s.id==='onion'?'洋葱':s.id==='cheek'?'口腔':'空片',x,302,178);
      }
      else text(c,s.code,165,h/2,95,'#264654',176);
    });
    let stock=null,sampleId='onion';
    if(Samples&&Rack){
      for(const s of Samples.specs){
        if(!stains.has(s.id))stains.set(s.id,stainFor(s.id));
        if(!tags.has(s.id))tags.set(s.id,namedTag(s,false));
        stockTags.set(s.id,namedTag(s,true));
      }
      stock=Rack.build(T,parent,{specs:Samples.specs,sole:slideY-slideThickness/2,makeLegend(){
        const t=texture(512,72,(c,w,h)=>{c.fillStyle='#426a6c';c.fillRect(0,0,w,h);text(c,'4× 换片 · 模拟标本',w/2,h/2,52,'#ffffff',w-28);});
        return new T.Mesh(quad,flat('#ffffff',{map:t,side:T.DoubleSide}));
      },makeSlide(group,id){
        const parts=[];
        for(const original of [...slideParts,mountBed]){
          const o=original.clone(false);o.name='prepared-'+id+'-'+(original.name||'carrier');
          o.userData.keepInstanceTransform=true;o.castShadow=false;
          if(original===specimen){o.material=flat('#ffffff',{map:stains.get(id),transparent:true,depthWrite:false});o.visible=id!=='blank';}
          if(original===mountedTag){o.material=flat('#ffffff',{map:stockTags.get(id)});o.name='prepared-'+id+'-frosted-label';
            // No holder pressure feet on a prepared spare. Use the original
            // glass's free left strip (-1.648…-.812); retain the true top plane.
            o.position.x=-1.23;o.position.z=0;o.scale.set(.72,1.14,1);
          }
          group.add(o);if(original!==mountBed)parts.push(o);
        }
        return parts;
      }});
      if(!stock)throw Error('Prepared specimen rack unavailable');
    }
    function choose(id){
      if(id===sampleId)return true;
      if(!stock||!Samples?.sample(id)||!stock.update(id))return false;
      sampleId=id;specimen.visible=id!=='blank';specimen.material.map=stains.get(id);specimen.material.needsUpdate=true;
      specimen.name='mounted-'+id+'-specimen';mountedTag.material.map=tags.get(id);mountedTag.material.needsUpdate=true;
      scene.name='native compound microscope for mounted '+id+' slide';
      return true;
    }
    const mountedGeometry=specimen.geometry,tagGeometry=mountedTag.geometry;
    function sampleMounted(id=sampleId){
      return id===sampleId&&(!stock||stock.active===id&&stock.root.parent===parent&&
        specimen.parent===carriage&&mountedTag.parent===carriage&&specimen.geometry===mountedGeometry&&mountedTag.geometry===tagGeometry&&
        specimen.material.visible&&mountedTag.material.visible&&specimen.material.colorWrite&&mountedTag.material.colorWrite&&specimen.material.map===stains.get(id)&&
        specimen.visible===(id!=='blank')&&mountedTag.material.map===tags.get(id)&&
        [...stock.slots].every(([k,o])=>o.visible===(k!==id)));
    }
    const dim=new T.Color('#1c3d4b'),illuminated=new T.Color('#fff4b6');
    let state=null,disposed=false;
    const anchor=group(scene,'world teacher action anchor',0,5.08,2.0);
    const ocularAnchor=group(tube,'physical eyepiece optical center outside sealed optic',0,3.081,0);
    for(const [part,power] of objectivePower)part.userData.objective=power;
    scene.traverse(o=>{
      if(!o.isMesh)return;
      o.userData.keepInstanceTransform=true;
      o.castShadow=false; // The campus uses a shared static shadow map; optics/slide move.
    });
    // Original four rubber feet are visible and physically touch the support.
    scene.scale.setScalar(.086);
    scene.position.set(0,.794-.004*.086,.037);
    parent.add(scene);
    const opening=C.solve({objective:4,x:0,y:0,z:76,light:64});
    function update(value){
      if(disposed)return false;
      const q=value?.solution??value;
      if(!q||!Number.isFinite(q.fovUm)||!objectives.some(o=>o.power===q.objective))return false;
      if(value?.sampleId!==undefined&&(q.objective!==4&&value.sampleId!==sampleId||!choose(value.sampleId)))return false;
      const ix=Math.max(0,objectives.findIndex(p=>p.power===q.objective));
      const x=clamp(read(q.x)/2400,-1,1), y=clamp(read(q.y)/1700,-1,1);
      const z=clamp(read(q.z)/200,-1,1), intensity=clamp(read(q.light,75)/100,0,1);
      nose.rotation.y=-ix*TAU/3;
      focus.position.y=DECK+.156*z;
      carriage.position.set(C.limits.x*mount.scenePerUm*x,0,-C.limits.y*mount.scenePerUm*y);
      coarse.rotation.x=z*.83; fine.rotation.x=z*8.68;
      travelX.position.set(1.91,focus.position.y-.777,-.876); travelX.rotation.y=x*5.41;
      travelY.position.set(1.91,focus.position.y-1.135,-.876); travelY.rotation.y=y*4.13;
      dial.rotation.y=(.5-intensity)*LAMP_SWEEP;
      led.color.set(intensity>0?'#77fcce':'#314e57');
      emitting.color.copy(dim).lerp(illuminated,intensity);
      beam.visible=intensity>0;
      beam.scale.y=focus.position.y-.973-1.256;
      beam.position.y=1.256+beam.scale.y/2;
      pool.opacity=intensity*.092;
      state=q;
      return true;
    }
    update(opening);
    const opticalKey=q=>[sampleId,q.objective,q.x,q.y,q.z,q.light].join('|');
    let cache=null;
    const lensMeshes=[...objectivePower.keys()],lampGrip=new Set();
    dial.traverse(o=>{if(o.isMesh)lampGrip.add(o);});
    const traverseGrips=new Map(),traverseTurns={x:5.41,y:4.13},traverseCallbacks=new Map();
    for(const [axis,node,radius] of [['x',travelX,.285],['y',travelY,.214]])
      node.traverse(o=>{if(o.isMesh)traverseGrips.set(o,{axis,node,radius});});
    let traverseToken=null,traverseProof=null;
    const focusGrips=new Map();
    for(const [knob,kind] of [[coarse,'coarse'],[fine,'fine']])
      knob.traverse(o=>{if(o.isMesh)focusGrips.set(o,{knob,kind});});
    const shown=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true;};
    const solid=hit=>{
      const o=hit.object,m=Array.isArray(o.material)?o.material[hit.face?.materialIndex]:o.material;
      return o.isMesh&&shown(o)&&m?.visible&&m.colorWrite&&m.depthTest&&m.depthWrite&&!m.transparent&&
        !(m.alphaTest>0&&(m.map||m.alphaMap));
    };
    function firstInstrumentHit(ray,renderedScene,parts){
      if(disposed||!ray?.ray||!renderedScene?.isScene||!shown(scene))return null;
      let owner=scene;while(owner.parent)owner=owner.parent;
      if(owner!==renderedScene)return null;
      const target=ray.intersectObjects(parts,false).find(solid);
      if(!target)return null;
      const far=ray.far;
      try{
        // Solid optics, casing and room take priority over a hidden grip.
        // Transparent glass, printed masks and projected shadows do not.
        ray.far=Math.min(far,target.distance+1e-7);
        return ray.intersectObject(renderedScene,true).find(solid)??null;
      }finally{ray.far=far;}
    }
    function pickObjective(ray,renderedScene){
      return objectivePower.get(firstInstrumentHit(ray,renderedScene,lensMeshes)?.object)??null;
    }
    function planIllumination(ray,renderedScene){
      const hit=firstInstrumentHit(ray,renderedScene,[...lampGrip]);
      if(!hit||!lampGrip.has(hit.object))return null;
      const frame=dial.parent.matrixWorld.clone(),inverse=frame.clone().invert(),
        contact=hit.point.clone().applyMatrix4(inverse),pivot=dial.position.clone();
      const sector=new T.Vector2(contact.x-pivot.x,contact.z-pivot.z);
      const plane=new T.Plane(new T.Vector3(0,1,0),-contact.y),work=new T.Vector3(),local=new T.Ray(),next=new T.Vector2();
      if(sector.lengthSq()<.14**2||Math.abs(local.copy(ray.ray).applyMatrix4(inverse).direction.y)<.23)return null;
      let angle=Math.atan2(sector.x,sector.y),level=state.light;
      return Object.freeze({origin:level,sample(r){
        if(disposed||!shown(dial)||!frame.equals(dial.parent.matrixWorld)||!dial.position.equals(pivot))return null;
        local.copy(r).applyMatrix4(inverse);
        if(Math.abs(local.direction.y)<.23||!local.intersectPlane(plane,work))return null;
        next.set(work.x-pivot.x,work.z-pivot.z);
        if(next.lengthSq()>1.04**2||next.lengthSq()<.12**2)return null;
        // Do not infer a half-turn from a stroke across the hub. The
        // measured contact must stay on the same side of its blind centre.
        const dx=next.x-sector.x,dy=next.y-sector.y,d2=dx*dx+dy*dy,
          t=d2?clamp(-(sector.x*dx+sector.y*dy)/d2,0,1):0;
        if((sector.x+t*dx)**2+(sector.y+t*dy)**2<.12**2)return null;
        const observed=Math.atan2(next.x,next.y),step=Math.atan2(Math.sin(observed-angle),Math.cos(observed-angle));
        sector.copy(next);angle=observed;level=clamp(level-100*step/LAMP_SWEEP,0,100);
        return Math.round(level);
      }});
    }
    // The original coaxial shafts already follow the true focus state.
    // A measured arc on their actually visible solid surface drives the
    // existing +/-20 or +/-2 um increment, not a second focus simulation.
    function planFocus(ray,renderedScene){
      const hit=firstInstrumentHit(ray,renderedScene,[...focusGrips.keys()]);
      const grip=focusGrips.get(hit?.object);
      if(!grip)return null;
      const {knob,kind}=grip,frame=knob.parent.matrixWorld.clone(),inverse=frame.clone().invert(),
        pivot=knob.position.clone(),contact=hit.point.clone().applyMatrix4(inverse).sub(pivot),
        local=new T.Ray(),work=new T.Vector3(),sector=new T.Vector2(contact.y,contact.z),next=new T.Vector2();
      const fineGrip=kind==='fine',step=fineGrip?2:20,sweep=fineGrip?8.68:.83,
        minRadius=fineGrip?.12:.25,maxRadius=fineGrip?.43:.82;
      if(sector.lengthSq()<minRadius**2||Math.abs(local.copy(ray.ray).applyMatrix4(inverse).direction.x)<.23)return null;
      const plane=new T.Plane(new T.Vector3(1,0,0),-contact.x-pivot.x),
        initial=state.z,objective=state.objective;
      let angle=Math.atan2(sector.y,sector.x),residual=0,level=initial;
      return Object.freeze({origin:initial,focusKind:kind,step,sample(r){
        if(disposed||!shown(knob)||!frame.equals(knob.parent.matrixWorld)||!knob.position.equals(pivot)||state.objective!==objective)return null;
        // High magnification keeps the original mechanical teaching lock.
        if(!fineGrip&&objective===40)return initial;
        local.copy(r).applyMatrix4(inverse);
        if(Math.abs(local.direction.x)<.23||!local.intersectPlane(plane,work))return null;
        next.set(work.y-pivot.y,work.z-pivot.z);
        if(next.lengthSq()>maxRadius**2||next.lengthSq()<minRadius**2)return null;
        const dx=next.x-sector.x,dy=next.y-sector.y,d2=dx*dx+dy*dy,
          t=d2?clamp(-(sector.x*dx+sector.y*dy)/d2,0,1):0;
        if((sector.x+t*dx)**2+(sector.y+t*dy)**2<minRadius**2)return null;
        const observed=Math.atan2(next.y,next.x),change=Math.atan2(Math.sin(observed-angle),Math.cos(observed-angle));
        sector.copy(next);angle=observed;
        residual+=change*200/sweep;
        const count=Math.round(residual/step);
        residual-=count*step;
        const target=clamp(level+count*step,-C.limits.z,C.limits.z);
        if(target!==level+count*step||target===C.limits.z&&residual>0||target===-C.limits.z&&residual<0)residual=0;
        level=target;return level;
      }});
    }
    // The original two mounted travel drums each own their actual draw.
    // No whole-scene draw may authorize a missing, covered or stale wheel.
    const traverseSolid=m=>!!(m&&m.visible&&m.colorWrite&&m.depthTest&&m.depthWrite&&!m.transparent&&m.opacity>=.98&&
      !(m.alphaTest>0&&(m.map||m.alphaMap)));
    const traverseMaterialStamp=m=>[m,m?.visible,m?.colorWrite,m?.depthTest,m?.depthWrite,m?.transparent,m?.opacity,m?.alphaTest,m?.map,m?.map?.version,m?.alphaMap,m?.alphaMap?.version,m?.version];
    const sameMesh=(o,s,view)=>!!(s&&shown(o)&&o.parent===s.parent&&o.geometry===s.geometry&&o.material===s.material&&
      o.geometry.attributes.position===s.position&&o.geometry.attributes.position?.version===s.positionVersion&&
      o.geometry.index===s.index&&o.geometry.index?.version===s.indexVersion&&o.geometry.drawRange.start===s.start&&o.geometry.drawRange.count===s.count&&
      o.matrixWorld.equals(s.matrix)&&o.layers.mask===s.layers&&o.layers.test(view.layers)&&
      s.materials.length===[].concat(o.material).length&&s.materials.every((m,i)=>m===[].concat(o.material)[i]&&
        traverseMaterialStamp(m).every((v,j)=>v===s.materialStamps[i][j])));
    function retireTraverse(){traverseToken=traverseProof=null;}
    function validTraverse(proof,mesh){
      if(!proof||proof!==traverseProof||disposed||state!==proof.q||scene.parent!==proof.parent||
        !scene.matrixWorld.equals(proof.model)||!proof.camera.matrixWorld.equals(proof.world)||
        !proof.camera.projectionMatrix.equals(proof.projection)||!shown(scene))return false;
      return mesh?proof.submitted.has(mesh)&&sameMesh(mesh,proof.stamps.get(mesh),proof.camera)&&[...(proof.materialsDrawn.get(mesh)||[])].some(traverseSolid):[...proof.submitted].some(o=>sameMesh(o,proof.stamps.get(o),proof.camera)&&[...(proof.materialsDrawn.get(o)||[])].some(traverseSolid));
    }
    for(const o of traverseGrips.keys()){
      const old=o.onAfterRender;traverseCallbacks.set(o,old);
      o.onAfterRender=function(display,world,view,geometry,material,...args){
        old?.call(this,display,world,view,geometry,material,...args);
        const t=traverseToken,s=t?.stamps.get(o);
        if(t&&display===t.display&&world===t.scene&&view===t.camera&&geometry===s?.geometry&&
           s.materials.includes(material)&&traverseSolid(material)&&sameMesh(o,s,view)){t.submitted.add(o);let mats=t.materialsDrawn.get(o);if(!mats)t.materialsDrawn.set(o,mats=new Set());mats.add(material);}
      };
    }
    function prepareTraverse(display,world,view,surface){
      retireTraverse();
      if(disposed||!shown(scene)||!display||!world?.isScene||!view?.isPerspectiveCamera||!surface)return null;
      let owner=scene;while(owner.parent)owner=owner.parent;if(owner!==world)return null;
      scene.updateWorldMatrix(true,true);view.updateMatrixWorld(true);
      const stamps=new Map();
      for(const o of traverseGrips.keys())if(shown(o)&&o.layers.test(view.layers)&&[].concat(o.material).some(traverseSolid))
        stamps.set(o,{parent:o.parent,geometry:o.geometry,position:o.geometry.attributes.position,positionVersion:o.geometry.attributes.position?.version,index:o.geometry.index,indexVersion:o.geometry.index?.version,start:o.geometry.drawRange.start,count:o.geometry.drawRange.count,material:o.material,materials:[].concat(o.material),materialStamps:[].concat(o.material).map(traverseMaterialStamp),matrix:o.matrixWorld.clone(),layers:o.layers.mask});
      if(!stamps.size)return null;
      return traverseToken={display,scene:world,camera:view,surface,q:state,parent:scene.parent,model:scene.matrixWorld.clone(),
        world:view.matrixWorld.clone(),projection:view.projectionMatrix.clone(),stamps,submitted:new Set(),materialsDrawn:new Map()};
    }
    function presentTraverse(t,surface){
      if(!t||t!==traverseToken){retireTraverse();return null;}
      traverseToken=null;
      if(!surface||surface.gl!==t.surface.gl||surface.layout!==t.surface.layout||surface.frame!==t.surface.frame+1||
        !t.display.info?.render?.triangles||state!==t.q||scene.parent!==t.parent||!scene.matrixWorld.equals(t.model)||
        !t.camera.matrixWorld.equals(t.world)||!t.camera.projectionMatrix.equals(t.projection)||!shown(scene)){
        traverseProof=null;return null;
      }
      for(const o of t.submitted)if(!sameMesh(o,t.stamps.get(o),t.camera)||![...(t.materialsDrawn.get(o)||[])].some(traverseSolid))t.submitted.delete(o);
      return traverseProof=t.submitted.size?{...t,surface}:null;
    }
    function isTraverseNearest(ray,renderedScene){return traverseGrips.has(firstInstrumentHit(ray,renderedScene,[...traverseGrips.keys()])?.object);}
    function planTraverse(ray,renderedScene,view,rect,pointer,proof){
      if(!validTraverse(proof)||proof.camera!==view||proof.scene!==renderedScene||
        ![rect?.left,rect?.top,rect?.width,rect?.height,pointer?.clientX,pointer?.clientY].every(Number.isFinite)||
        rect.width<=0||rect.height<=0)return null;
      const hit=firstInstrumentHit(ray,renderedScene,[...traverseGrips.keys()]),grip=traverseGrips.get(hit?.object);
      if(!grip||!validTraverse(proof,hit.object))return null;
      const {axis,node,radius}=grip,other=axis==='x'?'y':'x',
        frame=node.parent.matrixWorld.clone(),inverse=frame.clone().invert(),pivot=node.position.clone(),
        contact=hit.point.clone().applyMatrix4(inverse).sub(pivot),
        local=new T.Ray(),work=new T.Vector3(),sector=new T.Vector2(contact.x,contact.z),next=new T.Vector2(),
        min=.34*radius,max=2*radius,
        origin=state[axis],otherValue=state[other],objective=state.objective,z=state.z,light=state.light,
        factor=C.limits[axis]/traverseTurns[axis],viewWorld=view.matrixWorld.clone(),viewLens=view.projectionMatrix.clone();
      if(sector.lengthSq()<(.72*radius)**2)return null;
      const plane=new T.Plane(new T.Vector3(0,1,0),-contact.y-pivot.y),
        edge=Math.abs(local.copy(ray.ray).applyMatrix4(inverse).direction.y)<.25;
      let tangent=null,previous=0,angle=Math.atan2(sector.x,sector.y),sum=0;
      if(edge){
        // Perspective-correct CSS derivative of the very same contact in
        // the drum parent's local coordinates, not a guessed world ruler.
        const eps=1e-4,pixel=a=>{
          const cs=Math.cos(a),sn=Math.sin(a),p=new T.Vector3(contact.x*cs+contact.z*sn,contact.y,contact.z*cs-contact.x*sn).add(pivot).applyMatrix4(frame).project(view);
          return new T.Vector2((p.x+1)*rect.width*.5,-p.y*rect.height*.5);
        };
        tangent=pixel(eps).sub(pixel(-eps)).multiplyScalar(.5/eps);
        if(!Number.isFinite(tangent.lengthSq())||tangent.lengthSq()<4)return null;
      }
      return Object.freeze({axis,mesh:hit.object,origin,sample(r,clientX,clientY){
        if(disposed||!shown(node)||!frame.equals(node.parent.matrixWorld)||!node.position.equals(pivot)||
           !view.matrixWorld.equals(viewWorld)||!view.projectionMatrix.equals(viewLens)||
           state[other]!==otherValue||state.objective!==objective||state.z!==z||state.light!==light||
           !Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
        if(edge){
          const a=((clientX-pointer.clientX)*tangent.x+(clientY-pointer.clientY)*tangent.y)/tangent.lengthSq();
          if(!Number.isFinite(a)||Math.abs(a-previous)>=.75*PI)return null;previous=a;return a*factor;
        }
        local.copy(r).applyMatrix4(inverse);
        if(Math.abs(local.direction.y)<.25||!local.intersectPlane(plane,work))return null;
        next.set(work.x-pivot.x,work.z-pivot.z);
        if(next.lengthSq()<min**2||next.lengthSq()>max**2)return null;
        const dx=next.x-sector.x,dy=next.y-sector.y,d2=dx*dx+dy*dy,
          t=d2?clamp(-(sector.x*dx+sector.y*dy)/d2,0,1):0;
        if((sector.x+t*dx)**2+(sector.y+t*dy)**2<min**2)return null;
        const observed=Math.atan2(next.x,next.y),step=Math.atan2(Math.sin(observed-angle),Math.cos(observed-angle));
        if(Math.abs(step)>=.75*PI)return null;
        sector.copy(next);angle=observed;sum+=step;return sum*factor;
      }});
    }
    function ocularRaster(d=144){
      const source=Samples?.provider(sampleId)??Slide;
      if(!source?.raster||disposed||!sampleMounted())return null;
      const key=d+'|'+opticalKey(state);
      if(cache?.key!==key)cache={key,image:source.raster(d,state)};
      return cache.image;
    }
    function drawOcular(canvas,options){
      if(disposed||!sampleMounted()||!(Samples?.provider(sampleId)??Slide)?.draw?.(canvas,state,options))return false;
      // A soft optical cue where the existing clear carrier ends, not a
      // new wall of tissue or an extra reticle. The original cell raster,
      // its calibration and the independent microscope page stay unchanged.
      const {width:w,height:h}=canvas,d=Math.min(w,h),q=state;
      if(q.light<=0||options?.labels||typeof options?.present==='function'||
         !(Math.abs(q.fieldX)+q.fovUm*.5<straightX)||typeof C.toOcular!=='function')return true;
      const cx=Math.floor((w-d)/2)+d*.5,cy=Math.floor((h-d)/2)+d*.5,radius=d*.49,
        soft=Math.hypot(.73,q.blurRatio*d*.34),extent=soft*2.4,
        offsets=longEdges.map(y=>C.toOcular(q,q.fieldX,y,d)?.dy)
          .filter(y=>Number.isFinite(y)&&Math.abs(y)<radius+extent);
      if(!offsets.length)return true;
      const ctx=canvas.getContext('2d');
      if(!ctx?.createLinearGradient||!ctx?.clip)return true;
      ctx.save();
      try{
        ctx.setTransform(1,0,0,1,0,0);
        // Keep the cue entirely in the opaque interior of the original
        // simulated pupil; never light the dark aperture or its alpha edge.
        ctx.beginPath();ctx.arc(cx,cy,radius,0,TAU);ctx.clip();
        for(const dy of offsets){
          const at=cy+dy,fade=ctx.createLinearGradient(cx,at-extent,cx,at+extent);
          const peak=.17*.73/soft;
          for(const [k,g] of [[0,0],[.22,.235],[.40,.83],[.5,1],[.60,.83],[.78,.235],[1,0]])
            fade.addColorStop(k,'rgba(26,38,42,'+(peak*g)+')');
          ctx.fillStyle=fade;ctx.fillRect(cx-radius,at-extent,radius*2,extent*2);
        }
      }finally{ctx.restore();}
      return true;
    }
    function getWorldAnchor(){return anchor.getWorldPosition(new T.Vector3());}
    function getOcularWorldAnchor(){return ocularAnchor.getWorldPosition(new T.Vector3());}
    function dispose(){if(disposed)return;disposed=true;retireTraverse();for(const [o,old] of traverseCallbacks)o.onAfterRender=old;traverseCallbacks.clear();stock?.dispose();scene.removeFromParent();for(const x of resources)x.dispose();resources.clear();cache=null;}
    return {root:scene,anchor,ocularAnchor,stock,sampleMounted,setSampleRackVisible:v=>stock?.setVisible(v),pickables:[...lensMeshes,...slideParts],pickObjective,planIllumination,planFocus,prepareTraverse,presentTraverse,validTraverse,retireTraverse,isTraverseNearest,planTraverse,update,getWorldAnchor,getOcularWorldAnchor,ocularRaster,drawOcular,dispose,
      view(){return {state,nose,focus,carriage,ocular:ocularAnchor,illumination:beam,...(stock?{sampleId,mountedSpecimen:specimen,mountedTag}: {})};}};
  }
  root.ScienceLiveMicroscopeStage=Object.freeze({build});
})(globalThis);
