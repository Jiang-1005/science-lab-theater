/* Visible speaker cutaway and an unconnected microphone model.
   The controller alone owns playback and the visual demonstration clock. */
(function(root, build) {
  'use strict';
  const api = build();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SoundWaveInstrument = api;
})(typeof globalThis === 'object' ? globalThis : this, function() {
  'use strict';
  const TAU = 2*Math.PI, SLOW = 220, TRAVEL = .108, CENTER = 1.56;
  const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n));
  // The manual control already supplies a positive angle within one turn.
  // Adding a redundant full turn first perturbs legal 30/135/210° nulls.
  const wrap = n => {const r=n%TAU;return r===0?0:r<0?r+TAU:r;};
  const isColor = c => typeof c === 'number' || typeof c === 'string' || c?.isColor;

  function create(T, opts={}) {
    if (!T?.Group || !T?.BufferGeometry || !T?.MeshStandardMaterial || !T?.TubeGeometry)
      throw new TypeError('SoundWaveInstrument needs Three.js geometry and standard materials.');
    const objects = new T.Group(), geometry = new Set(), materials = new Set(), flexes = [];
    objects.name = 'sound-wave-listening-rig';
    function group(name,parent,xyz) {
      const g=new T.Group();g.name=name;
      if(xyz)g.position.set(...xyz);
      parent.add(g);return g;
    }
    const v=(x,y,z)=>new T.Vector3(x,y,z);
    function mat(tint,roughness,metalness,extra={}) {
      const m=new T.MeshStandardMaterial({color:tint,roughness,metalness,...extra});
      materials.add(m);return m;
    }
    function mesh(name,parent,g,m,xyz) {
      geometry.add(g);
      const o=new T.Mesh(g,m);o.name=name;
      if(xyz)o.position.set(...xyz);
      parent.add(o);return o;
    }
    const speakerAccent=mat(isColor(opts.speakerColor)?opts.speakerColor:0x6bada5,.40,.19);
    const frameMat=mat(0xced9d2,.41,.22), lacquer=mat(0xe9e6d9,.36,.16);
    const tin=mat(0xc7cfcc,.30,.68), satin=mat(0xaebfc0,.36,.48);
    const warmMetal=mat(0xcca86b,.34,.42), rubber=mat(0x4e5859,.78,.03);
    const darkFasteners=mat(0x5f747b,.47,.46), steelMagnet=mat(0x506174,.73,.15);
    const paper=mat(0xffffff,.89,.015,{vertexColors:true,side:T.DoubleSide});
    const foam=mat(0x627273,.78,.015,{side:T.DoubleSide});
    const spiderFabric=mat(0xffffff,.94,.015,{vertexColors:true});
    const textile=mat(0x2e3b3e,.84,.035);
    const grilleMat=mat(0xc8d3cf,.53,.48);
    const micAccent=mat(isColor(opts.microphoneColor)?opts.microphoneColor:0xb8c8c1,.40,.27);
    const ink=mat(0x40535e,.51,.22);

    function box(name,parent,w,h,d,r,m,xyz) {
      const b=Math.min(r*.29,d*.22,h*.18),x=w/2-b,y=h/2-b,s=Math.min(r,x/2,y/2),k=new T.Shape();
      k.moveTo(-x+s,-y);k.lineTo(x-s,-y);k.quadraticCurveTo(x,-y,x,-y+s);
      k.lineTo(x,y-s);k.quadraticCurveTo(x,y,x-s,y);k.lineTo(-x+s,y);k.quadraticCurveTo(-x,y,-x,y-s);
      k.lineTo(-x,-y+s);k.quadraticCurveTo(-x,-y,-x+s,-y);
      const g=new T.ExtrudeGeometry(k,{depth:d-2*b,steps:1,curveSegments:5,
        bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2});
      g.translate(0,0,-(d-2*b)/2);
      return mesh(name,parent,g,m,xyz);
    }
    function drum(name,parent,radiusA,radiusB,depth,z,m,segments=48) {
      const o=mesh(name,parent,new T.CylinderGeometry(radiusA,radiusB,depth,segments),m,[0,0,z]);
      o.rotation.x=Math.PI/2;return o;
    }
    function ring(name,parent,r,tube,z,m,segments=72) {
      return mesh(name,parent,new T.TorusGeometry(r,tube,10,segments),m,[0,0,z]);
    }
    function trace(name,parent,points,tube,m,segments=20) {
      return mesh(name,parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(x=>v(...x))),segments,tube,8,false),m);
    }
    function bolt(name,parent,radius,x,y,z,m=tin,back=false) {
      const o=drum(name,parent,radius,radius,.044,z,m,8);o.position.x=x;o.position.y=y;
      const slot=box(name+'-slot',parent,radius*1.13,.014,.006,.007,darkFasteners,[x,y,z+(back?-.024:.024)]);
      slot.rotation.z=Math.atan2(y,x)+.63;return o;
    }
    const polar=(radius,theta,z)=>[radius*Math.cos(theta),radius*Math.sin(theta),z];

    // Repeated vertices at a closed azimuth have one physical normal.
    // Retain their original buffer layout and all triangular surfaces, but
    // sum their actual incident face areas together, including each face
    // only once at a collapsed axial row.  The other vertices keep the
    // existing Three.js normals; no smoothing across radial material edges.
    function sharedFlexNormals(geo,groups) {
      const p=geo.attributes.position.array,indices=geo.index.array,n=geo.attributes.normal;
      for(const {vertices,faces} of groups) {
        let x=0,y=0,z=0;
        for(const j of faces) {
          const a=3*indices[j],b=3*indices[j+1],c=3*indices[j+2],
            ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],
            vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2];
          x+=uy*vz-uz*vy;y+=uz*vx-ux*vz;z+=ux*vy-uy*vx;
        }
        const len=Math.hypot(x,y,z);
        if(len>0)for(const v of vertices)n.setXYZ(v,x/len,y/len,z/len);
      }
      n.needsUpdate=true;
    }
    // The joined radial profiles share both position and displacement weight
    // at their seam. The surround anchors at w=0 at the fixed outer frame.
    function skin(name,parent,rows,m,front=true,shade=null,N=88) {
      const data=[],rest=[],weights=[],co=[],index=[],a=new T.Color(),b=new T.Color(),ramp=new T.Color();
      if(shade){a.set(shade[0]);b.set(shade[1]);}
      for(let i=0;i<rows.length;i++){
        const [r,z,w]=rows[i];
        for(let j=0;j<=N;j++){
          const theta=j===N?0:TAU*j/N;
          data.push(r*Math.cos(theta),r*Math.sin(theta),z);
          rest.push(z);weights.push(w);
          if(shade){
            // Direction-independent low-contrast paper grain in actual
            // vertex colors, not moving stripes or counted fibers.
            // At the coincident axial point the circular grain has one
            // mean value, not 88 direction-dependent copies of that point.
            const grain=r===0?.51:.51+.31*(r/.98)+.053*Math.sin(theta*19+i*1.7)+.035*Math.sin(theta*31+i*.9);
            ramp.copy(a).lerp(b,clamp(grain,0,1));co.push(ramp.r,ramp.g,ramp.b);
          }
          if(i>0&&j<N){
            const u=(i-1)*(N+1)+j,x=i*(N+1)+j;
            if(front)index.push(u,x,x+1,u,x+1,u+1);
            else index.push(u,x+1,x,u,u+1,x+1);
          }
        }
      }
      const geo=new T.BufferGeometry(),pos=new T.Float32BufferAttribute(data,3);
      if(T.DynamicDrawUsage!==undefined)pos.setUsage(T.DynamicDrawUsage);
      geo.setAttribute('position',pos);
      if(shade)geo.setAttribute('color',new T.Float32BufferAttribute(co,3));
      geo.setIndex(index);
      const groups=[],groupOf=new Int32Array(rest.length).fill(-1);
      for(let i=0;i<rows.length;i++) {
        const first=i*(N+1),vertices=rows[i][0]===0?
          Array.from({length:N+1},(_,j)=>first+j):[first,first+N];
        for(const v of vertices)groupOf[v]=groups.length;
        groups.push({vertices,faces:[]});
      }
      for(let j=0;j<index.length;j+=3) {
        const a=groupOf[index[j]],b=groupOf[index[j+1]],c=groupOf[index[j+2]];
        if(a>=0)groups[a].faces.push(j);
        if(b>=0&&b!==a)groups[b].faces.push(j);
        if(c>=0&&c!==a&&c!==b)groups[c].faces.push(j);
      }
      geo.computeVertexNormals();sharedFlexNormals(geo,groups);
      geo.computeBoundingSphere();geo.boundingSphere.radius+=TRAVEL;
      const out=mesh(name,parent,geo,m);
      out.userData.radialSegments=N;
      out.userData.profiles=rows.map(row=>row.slice());
      flexes.push({out,geo,pos,rest,weights,groups});
      return out;
    }

    const speaker=group('sound-wave-speaker',objects), microphone=group('sound-wave-microphone-model',objects);
    const spread=clamp(Number.isFinite(opts.spacing)?opts.spacing:3.9,3.15,6.2),angle=.73;
    const dx=Math.sin(angle)*spread/2,dz=Math.cos(angle)*spread/2;
    speaker.position.set(-dx,0,-dz);microphone.position.set(dx,0,dz);
    speaker.rotation.y=angle;microphone.rotation.y=angle+Math.PI;
    Object.assign(speaker.userData,{kind:'loudspeaker',axis:'+Z',centerHeight:CENTER});
    Object.assign(microphone.userData,{kind:'unconnected-model-microphone',axis:'+Z',capture:false,centerHeight:CENTER});

    // Broad ivory cradle, rubber feet and rear-side through-brackets.
    box('sound-wave-speaker-base',speaker,2.25,.17,1.65,.12,lacquer,[0,.117,-.26]);
    for(const x of [-.78,.78])for(const z of [-.80,.29])
      box('sound-wave-speaker-foot',speaker,.28,.055,.30,.031,rubber,[x,.028,z]);
    for(const x of [-1.0,1.0]) {
      const xsign=Math.sign(x);
      const contact = [xsign*1.114/Math.SQRT2,CENTER-1.114/Math.SQRT2,.382];
      trace('sound-wave-speaker-cradle-arm',speaker,[[x*.83,.19,-.55],[x,.35,-.43],[x*1.06,.57,-.24],
        [x*.89,.714,-.04],[x*.80,.752,.172],contact],.068,frameMat,24);
      box('sound-wave-speaker-cradle-bolt-seat',speaker,.26,.061,.22,.041,speakerAccent,[xsign*.84,.228,-.52]);
    }
    const driver=group('sound-wave-speaker-driver',speaker,[0,CENTER,0]);
    const coreProfile=[
      [0,.215,1],[.10,.204,1],[.18,.16,1],[.245,.096,1],[.292,.092,1],[.34,.107,1],
      [.42,.141,.997],[.51,.188,.984],[.59,.232,.965],[.70,.275,.93],[.80,.327,.88],[.89,.366,.83],[.915,.377,.80]
    ];
    const surround=[
      [.915,.377,.80],[.935,.402,.72],[.955,.437,.58],[.982,.451,.36],[1.012,.441,.155],
      [1.032,.410,.047],[1.051,.387,0],[1.075,.387,0]
    ];
    // Keep the dome, its rolled adhesive joint and the pressed paper in one
    // continuous radial surface. Subdivide only between original stations.
    // The two shallow beads share the paper's local stroke and thickness.
    const paperDepth=.019;
    const rearProfile=coreProfile.map(([r,z,w])=>[r,z-paperDepth,w]);
    const formed=[coreProfile[0],[.052,.2126,1],coreProfile[1],[.14,.187,1],
      coreProfile[2],[.216,.130,1],[.235,.107,1],coreProfile[3]];
    const domeEnd=formed.length-1;
    function roll(i,points){
      const [a,z,u]=coreProfile[i],[b,h,v]=coreProfile[i+1];
      for(const [t,lift] of points)formed.push([a+(b-a)*t,z+(h-z)*t+lift,u+(v-u)*t]);
      formed.push(coreProfile[i+1]);
    }
    // The glue builds up only on the front. Keep the underside seated
    // along the original voice-coil former, including its two end rings.
    roll(3,[[.10,.003],[.24,.008],[.43,.008],[.62,.002],[.70,0]]);
    const jointEnd=formed.length-2;
    formed.push(coreProfile[5],coreProfile[6]);
    const bead=[[.15,0],[.28,.003],[.43,.012],[.57,.012],[.72,.003],[.85,0]];
    roll(6,bead);formed.push(coreProfile[8]);roll(8,bead);
    formed.push(...coreProfile.slice(10));
    const cone=skin('sound-wave-paper-cone',driver,formed,paper,true,[0x28373a,0x5c7471]);
    const satinCap=mat(0xe9cda0,.43,.23,{side:T.DoubleSide});
    const adhesive=mat(0x221f1c,.54,.06,{side:T.DoubleSide});
    const strip=6*cone.userData.radialSegments;
    cone.material=[satinCap,adhesive,paper];
    cone.geometry.addGroup(0,domeEnd*strip,0);
    cone.geometry.addGroup(domeEnd*strip,(jointEnd-domeEnd)*strip,1);
    cone.geometry.addGroup(jointEnd*strip,(formed.length-1-jointEnd)*strip,2);
    const inside=formed.map(([r,z,w],i)=>{
      if(i>domeEnd&&i<=jointEnd){
        const [a,h]=coreProfile[3],[b,k]=coreProfile[4];
        z=h+(k-h)*(r-a)/(b-a);
      }
      return [r,z-paperDepth,w];
    });
    skin('sound-wave-paper-cone-rear',driver,inside,paper,false,[0x52635d,0x777b6a]);
    skin('sound-wave-paper-edge',driver,[[.915,.358,.80],[.915,.377,.80]],paper,true,[0x374441,0x616756]);
    skin('sound-wave-clamped-surround',driver,surround,foam);
    const frameFront=ring('sound-wave-fixed-rim',driver,1.114,.079,.382,speakerAccent);
    ring('sound-wave-fixed-rim-inner-gasket',driver,1.068,.034,.391,rubber);
    ring('sound-wave-brushed-front-edge',driver,1.166,.019,.435,tin);
    ring('sound-wave-front-grille-frame',driver,1.091,.032,.545,tin);
    // Three narrow spring tabs seat the guard on the fixed rim. They
    // straddle only the outer rings, clear the full cone stroke and leave
    // the front and the rear air gaps open.
    const clipFace=new T.Shape();
    clipFace.moveTo(1.104,.413);clipFace.lineTo(1.153,.413);
    clipFace.quadraticCurveTo(1.164,.419,1.164,.434);
    clipFace.lineTo(1.156,.486);
    clipFace.quadraticCurveTo(1.150,.541,1.111,.556);
    clipFace.lineTo(1.092,.554);clipFace.lineTo(1.092,.532);
    clipFace.quadraticCurveTo(1.124,.530,1.128,.490);
    clipFace.lineTo(1.133,.448);clipFace.lineTo(1.106,.448);clipFace.closePath();
    const clipGeo=new T.ExtrudeGeometry(clipFace,{depth:.052,steps:1,curveSegments:8,
      bevelEnabled:true,bevelThickness:.009,bevelSize:.005,bevelSegments:2});
    clipGeo.translate(0,0,-.026);clipGeo.rotateX(Math.PI/2);
    for(let i=0;i<3;i++){
      const tab=mesh('sound-wave-front-grille-mount-'+i,driver,clipGeo,satin);
      tab.rotation.z=i*TAU/3;
    }
    frameFront.userData.fixedFrame=true;
    // These original narrow metal guards are solid rods, not hollow
    // tubes. Close their existing end rings in place with flat metal
    // faces: no extra radius, axial length or new object above the cone.
    function closeGuardEnds(g) {
      const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,
        positions=Array.from(p.array),normals=Array.from(n.array),
        tex=Array.from(uv.array),indices=Array.from(g.index.array),
        {tubularSegments:N,radialSegments:S}=g.parameters;
      for(const [i,sign] of [[0,-1],[N,1]]) {
        const rim=Array.from({length:S},(_,j)=>v().fromBufferAttribute(p,i*(S+1)+j)),center=v(0,0,0),
          normal=g.tangents[i].clone().multiplyScalar(sign),base=positions.length/3;
        for(const q of rim)center.add(q);center.multiplyScalar(1/S);
        positions.push(...center.toArray());normals.push(...normal.toArray());tex.push(.5,.5);
        for(let j=0;j<S;j++) {
          positions.push(...rim[j].toArray());normals.push(...normal.toArray());
          tex.push(.5+.5*Math.cos(j*TAU/S),.5+.5*Math.sin(j*TAU/S));
        }
        for(let j=0;j<S;j++) {
          const k=(j+1)%S,a=base+1+j,b=base+1+k;
          if(rim[j].clone().sub(center).cross(rim[k].clone().sub(center)).dot(normal)>0)
            indices.push(base,a,b);
          else indices.push(base,b,a);
        }
      }
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
      g.setIndex(indices);
    }
    for(let i=0;i<6;i++){
      const t=i*TAU/6+Math.PI/6;
      // From the rear these are a cast basket with open vents, not a can.
      trace('sound-wave-open-basket-spoke-'+i,driver,[polar(1.124,t,.375),polar(1.105,t,.245),
        polar(.965,t,.045),polar(.688,t,-.195),polar(.423,t,-.265)],.061,frameMat,24);
      const guard=trace('sound-wave-front-grille-guard-'+i,driver,[polar(1.093,t,.545),polar(.993,t+.006,.573),
        polar(.890,t+.024,.579),polar(.743,t+.059,.552)],.021,satin,13);
      closeGuardEnds(guard.geometry);
      const [x,y]=polar(1.144,t,.47);
      bolt('sound-wave-screw-'+i,driver,.034,x,y,.454);
    }
    ring('sound-wave-basket-rear-retaining-ring',driver,.435,.046,-.258,satin);
    // The former follows the paper around a fixed pole; it is not a solid
    // bobbin floating behind the diaphragm when viewed through the basket.
    const [[ri,zi],[ro,zo]]=rearProfile.slice(3,5); // both paper rows travel with w=1
    const tail=-.437,seat=.003; // Same moving former extends into the rear magnet gap.
    const former=mesh('sound-wave-voice-coil-former',driver,new T.LatheGeometry(
      [[ri,tail],[ro-.018,tail],[ro,tail+.012],[ro,zo+seat],[ri,zi+seat],[ri,tail]]
        .map(([r,z])=>new T.Vector2(r,z)),88),warmMetal);
    former.rotation.x=Math.PI/2;

    // One continuous enamelled wire, from the first existing flexible braid
    // to the second. Its coarsened turns show the construction, not the
    // real appliance's turn count, current, field strength or output.
    // Route the two insulated tails inside the sleeve past the spider bond;
    // only the winding below that bond sits proud of the moving former.
    const wireR=.2945,wireRad=.00455,low=-.413,high=-.376;
    const startPhi=Math.atan2(-.229,-.171),endPhi=Math.atan2(-.229,.171);
    const spanPhi=3*TAU+endPhi-startPhi,wirePoint=(r,a,z)=>v(r*Math.cos(a),r*Math.sin(a),z);
    const wrappedWire=new T.Curve();
    wrappedWire.getPoint=(t,out=new T.Vector3())=>{
      const a=startPhi+spanPhi*t;
      return out.set(wireR*Math.cos(a),wireR*Math.sin(a),low+(high-low)*t);
    };
    const windingPath=new T.CurvePath(),loEnd=wrappedWire.getPoint(0),hiEnd=wrappedWire.getPoint(1);
    const localTangent=a=>v(-wireR*spanPhi*Math.sin(a),wireR*spanPhi*Math.cos(a),high-low).normalize();
    const firstTail=wirePoint(.269,startPhi,-.028),lastTail=wirePoint(.269,endPhi,-.028);
    const lowInset=wirePoint(.269,startPhi-.22,low-.010),highInset=wirePoint(.269,endPhi+.22,high+.008);
    windingPath.add(new T.CubicBezierCurve3(v(-.171,-.229,-.006),wirePoint(.279,startPhi,-.009),
      wirePoint(.269,startPhi,-.020),firstTail));
    windingPath.add(new T.CubicBezierCurve3(firstTail,wirePoint(.266,startPhi,-.23),
      wirePoint(.266,startPhi-.22,low-.007),lowInset));
    windingPath.add(new T.CubicBezierCurve3(lowInset,wirePoint(.278,startPhi-.16,low-.011),
      loEnd.clone().addScaledVector(localTangent(startPhi),-.018),loEnd));
    windingPath.add(wrappedWire);
    windingPath.add(new T.CubicBezierCurve3(hiEnd,
      hiEnd.clone().addScaledVector(localTangent(endPhi),.016),wirePoint(.279,endPhi+.16,high+.008),highInset));
    windingPath.add(new T.CubicBezierCurve3(highInset,wirePoint(.267,endPhi+.22,high+.010),
      wirePoint(.266,endPhi,-.22),lastTail));
    windingPath.add(new T.CubicBezierCurve3(lastTail,wirePoint(.269,endPhi,-.019),
      wirePoint(.279,endPhi,-.009),v(.171,-.229,-.006)));
    // Sample each design segment directly. The central helix has constant
    // pitch. Avoid repeated arc-length searches when the teacher opens the
    // page; no per-frame remeshing and just one draw call for the winding.
    const stations=[];
    for(const [i,segment] of windingPath.curves.entries()){
      const count=segment===wrappedWire?224:10;
      for(let j=i?1:0;j<=count;j++)stations.push(segment.getPoint(j/count));
    }
    const rings=stations.length,sides=8,wireVertices=[],wireNormals=[],wireFaces=[];
    const direction=v(),radial=v(),across=v(),surfaceNormal=v();
    for(let i=0;i<rings;i++){
      const point=stations[i],back=stations[Math.max(0,i-1)],front=stations[Math.min(rings-1,i+1)];
      direction.subVectors(front,back).normalize();
      radial.set(point.x,point.y,0).normalize();
      radial.addScaledVector(direction,-radial.dot(direction)).normalize();
      across.crossVectors(direction,radial).normalize();
      for(let j=0;j<=sides;j++){
        const phase=j===sides?0:j*TAU/sides;
        surfaceNormal.copy(radial).multiplyScalar(Math.cos(phase)).addScaledVector(across,Math.sin(phase));
        wireVertices.push(point.x+wireRad*surfaceNormal.x,point.y+wireRad*surfaceNormal.y,point.z+wireRad*surfaceNormal.z);
        wireNormals.push(surfaceNormal.x,surfaceNormal.y,surfaceNormal.z);
        if(i<rings-1&&j<sides){
          const k=i*(sides+1)+j;
          wireFaces.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);
        }
      }
    }
    const windingGeo=new T.BufferGeometry();
    windingGeo.setAttribute('position',new T.Float32BufferAttribute(wireVertices,3));
    windingGeo.setAttribute('normal',new T.Float32BufferAttribute(wireNormals,3));windingGeo.setIndex(wireFaces);
    // Build in driver coordinates, then attach to the existing single
    // moving carrier: no second animation, no per-frame geometry rebuild.
    windingGeo.rotateX(-Math.PI/2);
    mesh('sound-wave-voice-coil-winding',former,windingGeo,mat(0xa54b2c,.31,.49));

    // Corrugated rear suspension: its collar is bonded to the traveling
    // former, while its broad outer lip rests on the basket's fixed seat.
    // This uses the illustrative cone stroke, not a force/stiffness solver.
    const spiderFace=[
      [.287,-.074,1],[.308,-.074,1],[.328,-.057,.93],[.348,-.082,.85],
      [.367,-.114,.73],[.386,-.098,.64],[.406,-.078,.54],[.426,-.107,.43],
      [.446,-.141,.35],[.465,-.131,.27],[.482,-.113,.18],[.502,-.148,.095],
      [.521,-.158,.04],[.548,-.164,0],[.557,-.182,0],[.576,-.182,0]
    ];
    const spiderProfile=[...spiderFace,...spiderFace.slice().reverse().map(([r,z,w])=>[r,z-.008,w]),spiderFace[0]];
    skin('sound-wave-centering-spider',driver,spiderProfile,spiderFabric,true,[0x916039,0xd2a76d],64);
    const spiderSeat=mesh('sound-wave-fixed-spider-seat',driver,new T.LatheGeometry(
      [[.552,-.174],[.585,-.174],[.598,-.190],[.595,-.225],[.579,-.239],
        [.559,-.230],[.550,-.209],[.552,-.174]].map(([r,z])=>new T.Vector2(r,z)),72),frameMat);
    spiderSeat.rotation.x=Math.PI/2;
    // A vented-pole cutaway: the stationary parts share a genuine coaxial
    // opening to the back of the sealed paper cone. This is only apparatus
    // geometry; it does not calculate airflow, pressure or acoustic output.
    const bore=.084;
    // In the original stack neighbouring faces seat slightly into each
    // other. Step their inner diameters so two different materials never
    // share the same surface at those seated joints.
    function axialProfile(name,rows,material,z=0){
      const g=new T.LatheGeometry(rows.map(([r,h])=>new T.Vector2(r,h)),48),
        body=mesh(name,driver,g,material,[0,0,z]);
      body.rotation.x=Math.PI/2;return body;
    }
    function ventedDrum(name,r,depth,z,material,inner=bore){
      const h=depth*.5;
      return axialProfile(name,[[inner,-h],[r,-h],[r,h],[inner,h],[inner,-h]],material,z);
    }
    // Illustrative underhung motor: the original short winding travels
    // inside a real radial gap for the entire enlarged display stroke.
    // Central pole joins the back steel, and the opposing outer pole is
    // joined to the annular magnet at its front. These are geometric
    // relationships, not a field/performance or real-size design solver.
    const gapInner=.218,gapOuter=.312;
    axialProfile('sound-wave-fixed-center-pole',
      [[bore,-.562],[gapInner,-.562],[gapInner,-.028],[bore,-.028],[bore,-.562]],satin);
    const frontRows=[[gapOuter,-.535],[.345,-.535],[.345,-.342],
      [.445,-.342],[.445,-.270],[.345,-.270],[.345,-.255],[gapOuter,-.255],[gapOuter,-.535]];
    const magnetRows=[[.350,-.562],[.418,-.562],[.418,-.342],[.350,-.342],[.350,-.562]];
    const frontMotor=axialProfile('sound-wave-magnet-front-steel',frontRows,tin);
    const ferriteMotor=axialProfile('sound-wave-ferrite-magnet',magnetRows,steelMagnet);
    axialProfile('sound-wave-magnet-rear-steel',
      [[.093,-.640],[.436,-.640],[.436,-.562],[.093,-.562],[.093,-.640]],satin);
    // The existing coil inspection is a real capped section of these
    // same two pieces, not invisible blockers or a second motor. Keep
    // the full normal assembly in the hall and before/after inspection.
    function cappedSection(rows) {
      const start=300*Math.PI/180,length=240*Math.PI/180,end=start+length;
      const original=new T.LatheGeometry(rows.map(([r,z])=>new T.Vector2(r,z)),32,start,length);
      const body=original.toNonIndexed();original.dispose();
      const positions=Array.from(body.attributes.position.array),normals=Array.from(body.attributes.normal.array);
      body.dispose();
      const polygon=rows.slice(0,-1).map(([r,z])=>new T.Vector2(r,z));
      const faces=T.ShapeUtils.triangulateShape(polygon,[]);
      for(const [phi,sign] of [[start,-1],[end,1]]) {
        const normal=v(sign*Math.cos(phi),0,-sign*Math.sin(phi));
        const cap=polygon.map(p=>v(p.x*Math.sin(phi),p.y,p.x*Math.cos(phi)));
        for(const face of faces){
          let [a,b,c]=face.map(i=>cap[i]);
          if(v().subVectors(b,a).cross(v().subVectors(c,a)).dot(normal)<0)[b,c]=[c,b];
          for(const point of [a,b,c]){positions.push(point.x,point.y,point.z);normals.push(normal.x,normal.y,normal.z);}
        }
      }
      const cut=new T.BufferGeometry();cut.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      cut.setAttribute('normal',new T.Float32BufferAttribute(normals,3));cut.computeBoundingSphere();geometry.add(cut);
      return cut;
    }
    const motorSections=[[frontMotor,frontMotor.geometry,cappedSection(frontRows)],
      [ferriteMotor,ferriteMotor.geometry,cappedSection(magnetRows)]];
    ring('sound-wave-magnet-rear-machined-ring',driver,.351,.013,-.647,tin);
    // The former decorative dark disc becomes a flared sleeve. Its flange
    // supports the existing outside ring, and its inner end seats in the plate.
    axialProfile('sound-wave-magnet-vent-sleeve',[[.104,-.674],[.126,-.674],[.129,-.665],[.124,-.653],
      [.113,-.641],[.111,-.628],[bore,-.628],[bore,-.647],[.094,-.662],[.104,-.674]],ink);
    ring('sound-wave-magnet-vent-surround',driver,.112,.014,-.665,darkFasteners,40);
    for(let i=0;i<3;i++){
      const [x,y]=polar(.321,i*TAU/3+.39,0);bolt('sound-wave-motor-rear-bolt-'+i,driver,.029,x,y,-.655,tin,true);
    }
    // Two modeled terminal cups are fixed to the frame, separate from the
    // paper, and don't imply the page is measuring a real circuit.
    // The insulated bridge is seated into the lower cast web by one
    // fixed, rounded stud. It does not travel with or touch the paper.
    box('sound-wave-terminal-basket-standoff',driver,.108,.102,.196,.026,frameMat,[0,-.82,-.208]);
    box('sound-wave-terminal-insulating-bridge',driver,.43,.18,.105,.041,lacquer,[0,-.82,-.327]);
    for(const x of [-.13,.13]){
      const o=drum('sound-wave-speaker-solder-tab',driver,.052,.052,.101,-.405,warmMetal,20);
      o.position.x=x;o.position.y=-.82;
    }

    // The rear cutaway exposes both soldered flexible leads. Their fixed
    // ends seat in the tabs; their inner ends follow the real moving former.
    // This is mechanical presentation only, not a second electrical solver.
    const wireSteps=48,wireSides=8,wireRadius=.020,wirePositions=[],wireIndices=[];
    const leadCurve=new T.CatmullRomCurve3([
      [.13,-.82,-.438],[.20,-.801,-.452],[.33,-.742,-.379],[.37,-.646,-.168],
      [.355,-.526,.054],[.321,-.423,.064],[.248,-.343,.028],[.171,-.229,-.006]
    ].map(p=>v(...p)));
    const leadStations=Array.from({length:wireSteps+1},(_,i)=>{
      const t=i/wireSteps,u=clamp((t-.21)/.68,0,1),b=clamp((t-.045)/.32,0,1);
      const p=leadCurve.getPointAt(t);
      return {x:p.x,y:p.y,z:p.z,weight:u*u*(3-2*u),slack:Math.sin(Math.PI*b)**2};
    });
    const zAt=(p,stroke,slack)=>p.z+stroke*p.weight-slack*p.slack;
    const leadSpans=leadStations.slice(1).map((q,i)=>{
      const p=leadStations[i],x=q.x-p.x,y=q.y-p.y;
      return {xy:x*x+y*y,z:q.z-p.z,w:q.weight-p.weight,s:q.slack-p.slack};
    });
    function leadLength(stroke,slack){
      let length=0;
      for(const p of leadSpans){
        const z=p.z+stroke*p.w-slack*p.s;
        length+=Math.sqrt(p.xy+z*z);
      }
      return length;
    }
    // Changing the rear bend pays out the same length; the cable does not
    // stretch with the demo's enlarged paper travel. Solve once, not while
    // rendering playback: smoothly interpolate the small table of bends.
    const fixedLength=leadLength(TRAVEL,0)+.012,slackSteps=64;
    const slackByStroke=Array.from({length:slackSteps+1},(_,j)=>{
      const stroke=TRAVEL*(2*j/slackSteps-1);let lo=0,hi=.21;
      for(let i=0;i<14;i++){
        const s=(lo+hi)*.5;
        if(leadLength(stroke,s)<fixedLength)lo=s;else hi=s;
      }
      return (lo+hi)*.5;
    });
    const capStart=(wireSteps+1)*wireSides,capEnd=capStart+1;
    const edge=Array.from({length:wireSides},(_,i)=>[Math.cos(i*TAU/wireSides),Math.sin(i*TAU/wireSides)]);
    for(let j=0;j<wireSides;j++){
      const k=(j+1)%wireSides;
      for(let i=0;i<wireSteps;i++){
        const a=i*wireSides+j,b=i*wireSides+k;
        wireIndices.push(a,b,a+wireSides,b,b+wireSides,a+wireSides);
      }
      wireIndices.push(capStart,k,j,capEnd,wireSteps*wireSides+j,wireSteps*wireSides+k);
    }
    const leads=[-1,1].map((sign,i)=>{
      const geo=new T.BufferGeometry(),attr=new T.BufferAttribute(new Float32Array((capEnd+1)*3),3);
      attr.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',attr);
      geo.setIndex(sign===1?wireIndices:wireIndices.map((n,j)=>j%3===1?wireIndices[j+1]:j%3===2?wireIndices[j-1]:n));
      wirePositions.push(attr);
      return mesh('sound-wave-flexible-feed-'+(i===0?'a':'b'),driver,geo,warmMetal);
    });
    const lineTangent=v(0,0,0),sideAxis=v(1,0,0),lineNormal=v(0,0,0),lineBinormal=v(0,0,0);
    function shapeLeads(stroke){
      const index=clamp((stroke/TRAVEL+1)*slackSteps/2,0,slackSteps),i=Math.min(slackSteps-1,Math.floor(index)),
        slack=slackByStroke[i]+(slackByStroke[i+1]-slackByStroke[i])*(index-i);
      for(let i=0;i<=wireSteps;i++){
        const a=leadStations[Math.max(0,i-1)],b=leadStations[Math.min(wireSteps,i+1)],p=leadStations[i],z=zAt(p,stroke,slack);
        lineTangent.set(b.x-a.x,b.y-a.y,zAt(b,stroke,slack)-zAt(a,stroke,slack)).normalize();
        lineNormal.crossVectors(lineTangent,sideAxis).normalize();
        lineBinormal.crossVectors(lineTangent,lineNormal);
        for(let j=0;j<wireSides;j++){
          const [c,s]=edge[j];
          const x=p.x+wireRadius*(lineNormal.x*c+lineBinormal.x*s),y=p.y+wireRadius*(lineNormal.y*c+lineBinormal.y*s),
            zz=z+wireRadius*(lineNormal.z*c+lineBinormal.z*s),k=i*wireSides+j;
          wirePositions[0].setXYZ(k,-x,y,zz);wirePositions[1].setXYZ(k,x,y,zz);
        }
        if(i===0||i===wireSteps){
          const k=i===0?capStart:capEnd;
          wirePositions[0].setXYZ(k,-p.x,p.y,z);wirePositions[1].setXYZ(k,p.x,p.y,z);
        }
      }
      for(const [i,lead] of leads.entries()){
        wirePositions[i].needsUpdate=true;
        lead.geometry.computeVertexNormals();
      }
    }
    shapeLeads(0);
    for(const lead of leads){lead.geometry.computeBoundingSphere();lead.geometry.boundingSphere.radius+=.23;}

    // The pickup is visible for apparatus identification only (no WebAudio
    // input, pressure propagation or a remote/microphone permission).
    box('sound-wave-mic-foot',microphone,1.34,.14,1.08,.105,lacquer,[0,.103,-.326]);
    for(const x of [-.39,.39])for(const z of [-.62,.03])
      box('sound-wave-mic-rubber-pad',microphone,.23,.038,.20,.027,rubber,[x,.025,z]);
    const column=mesh('sound-wave-mic-stand',microphone,new T.CylinderGeometry(.068,.1,1.208,24),satin,[0,.771,-.40]);
    column.userData.mountHeight=1.208;
    mesh('sound-wave-mic-stand-collar',microphone,new T.CylinderGeometry(.140,.140,.14,32),micAccent,[0,.235,-.399]);
    const pickup=group('sound-wave-mic-capsule',microphone,[0,CENTER,0]);
    // A real U-shaped cradle clears the tapered handle. The two side
    // pivots are its only casing contacts; the lower bridge seats on the
    // existing stand. The old .187-deep bend intersected the handle by
    // .032 at its centre, since the tube itself has .041 radius.
    trace('sound-wave-mic-support-yoke',pickup,[[-.238,-.046,-.39],[-.238,-.145,-.39],
      [-.173,-.204,-.392],[0,-.235,-.4],[.173,-.204,-.392],[.238,-.145,-.39],[.238,-.046,-.39]],.041,frameMat,30);
    for(const x of [-.205,.205])
      mesh('sound-wave-mic-yoke-hinge',pickup,new T.CylinderGeometry(.043,.043,.146,24),tin,[x,-.046,-.390]).rotation.z = Math.PI/2;
    drum('sound-wave-mic-handle',pickup,.169,.191,.578,-.454,micAccent);
    ring('sound-wave-mic-head-neck',pickup,.168,.027,-.14,tin,54);
    ring('sound-wave-mic-rear-collar',pickup,.174,.022,-.729,darkFasteners,48);
    // The unconnected output at the rear is an actual shrouded plug,
    // not a solid painted end cap or a microphone input to the page.
    // Keep the existing case envelope and attachment to the handle.
    const plug=group('sound-wave-mic-output-plug',pickup);
    const axisPart=(name,profile,material,x=0,y=0)=>{
      const o=mesh(name,plug,new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),48),material,[x,y,0]);
      o.rotation.x=Math.PI/2;return o;
    };
    axisPart('sound-wave-mic-output-shell',[[.074,-.881],[.09,-.881],[.093,-.875],
      [.093,-.737],[.088,-.727],[.063,-.727],[.069,-.759],[.0705,-.867],[.074,-.881]],ink);
    drum('sound-wave-mic-rear-connector',plug,.0715,.0715,.018,-.760,textile,48);
    ring('sound-wave-mic-output-rim',plug,.083,.004,-.877,satin,48);
    // One real locator rib seats into the inner wall, clear of all pins.
    box('sound-wave-mic-output-key',plug,.014,.014,.049,.004,ink,[0,.067,-.835]);
    for(const [i,[x,y]] of [[-.038,.019],[.037,.020],[-.004,-.039]].entries()){
      const pad=drum('sound-wave-mic-contact-insulator-'+i,plug,.0155,.0155,.016,-.762,ink,24);
      pad.position.x=x;pad.position.y=y;
      axisPart('sound-wave-mic-output-pin-'+i,[[0,-.857],[.0087,-.857],[.011,-.850],
        [.011,-.769],[.0094,-.754],[0,-.754]],tin,x,y);
    }
    const cage=[[-.145,.172],[-.070,.229],[.04,.250],[.179,.238],[.278,.195],[.345,.138],[.376,.085],[.384,.029]];
    const capsuleShape=new T.LatheGeometry([new T.Vector2(0,-.135),...cage.map(([z,r])=>new T.Vector2(r*.84,z-.017)),
      new T.Vector2(0,.367)],52);
    const inner=mesh('sound-wave-mic-dark-acoustic-capsule',pickup,capsuleShape,textile);
    inner.rotation.x=Math.PI/2;
    // Keep the acoustic lining and case. Seat the first exposed hoop on
    // the rolled neck instead of burying it entirely inside that collar.
    const seats=cage.slice();seats[0]=[-.117,.192];
    const profile=seats.map(([z,r])=>v(r,0,z)),bow=new T.CatmullRomCurve3(profile);
    for(let j=0;j<seats.length;j++)ring('sound-wave-mic-grille-hoop-'+j,pickup,seats[j][1],.009,seats[j][0],grilleMat,48);
    // Weld each span into the flanks of the hoops. The contoured ends
    // sit just inside the .009 round stock, including its faceted sides.
    // Halve the wire count at each of the last two hoops. At the cap
    // 36 wires had only .0051 pitch for .0134 diameter.
    function guardWire(last){
      const positions=[],normals=[],indices=[],wire=.0067;
      function section(p,u,sign){
        for(let k=0;k<8;k++){
          const a=k*TAU/8,b=Math.sin(a),y=Math.cos(a);
          const inset=sign*Math.sqrt(.0075**2-(wire*b)**2);
          positions.push(p.x+u.x*inset-u.z*wire*b,wire*y,p.z+u.z*inset+u.x*wire*b);
          normals.push(-u.z*b,y,u.x*b);
        }
      }
      for(let j=0;j<last;j++){
        const p=profile[j],q=profile[j+1],m=bow.getPoint((j+.5)/(profile.length-1)),start=positions.length/3;
        section(p,m.clone().sub(p).normalize(),1);
        section(m,q.clone().sub(p).normalize(),0);
        section(q,q.clone().sub(m).normalize(),-1);
        for(const base of [start,start+8])for(let k=0;k<8;k++){
          const a=base+k,b=base+(k+1)%8;
          indices.push(a,b,a+8,a+8,b,b+8);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      g.setIndex(indices);return g;
    }
    const wires=[guardWire(5),guardWire(6),guardWire(7)];
    for(let i=0;i<36;i++){
      const rib=mesh('sound-wave-mic-grille-woven-rib-'+i,pickup,wires[i%2?0:i%4?1:2],grilleMat);
      rib.rotation.z=i*TAU/36;
    }
    drum('sound-wave-mic-front-cap-pin',pickup,.029,.029,.019,.391,tin,20);
    const anchors = Object.freeze({
      speaker:group('sound-wave-anchor-source',driver,[0,0,.45]),
      microphone:group('sound-wave-anchor-pickup',pickup,[0,0,.392]),
      magnet:group('sound-wave-anchor-back-motor',driver,[0,0,-.669]),
      frame:group('sound-wave-anchor-rim',driver,[0,1.113,.382])
    });

    // The four deformable membrane surfaces share one z at each
    // radial station. Check their actual Float32 position buffers, not
    // an arbitrary numerical tolerance, for a nonzero sub-resolution
    // stroke. This does not classify the former, lead or rendered pixels.
    const membraneRings=flexes.filter(({out})=>/^sound-wave-(?:paper-cone(?:-rear)?|paper-edge|clamped-surround)$/.test(out.name))
      .map(({out,pos,rest})=>({pos,rest,stride:out.userData.radialSegments+1}));
    const membraneAtBalance=()=>membraneRings.length===4&&membraneRings.every(({pos,rest,stride})=>{
      for(let i=0;i<rest.length;i+=stride)if(pos.getZ(i)!==Math.fround(rest[i]))return false;
      return true;
    });
    let disposed=false,last=0,readout=null;
    // The intact driver deliberately hides most of its coil. The optional
    // close-up isolates the *same* carrier, moving braids and fixed pole;
    // the teacher can use the original phase dial and full orbit in both.
    // Nothing is detached during normal use, and the audio never changes.
    let focused=false,saved=null;
    function inspectCoil(on){
      on=on===true;if(disposed||on===focused)return;
      focused=on;
      for(const [part,whole,section] of motorSections)part.geometry=on?section:whole;
      if(on){
        const original=[microphone,...speaker.children.filter(n=>n!==driver),...driver.children];
        saved={p:speaker.position.clone(),s:speaker.scale.clone(),visibility:original.map(n=>[n,n.visible])};
        // Retain the original terminal block and its two solder cups as
        // well as the complete fixed motor. Neither braid ends in mid-air;
        // the magnet may honestly obscure the winding from directly behind.
        const fixed=driver.children.filter(n=>/^sound-wave-(?:fixed-center-pole|ferrite-magnet|magnet-|motor-rear-bolt|terminal-|speaker-solder-tab)/.test(n.name));
        const keep=new Set([former,...leads,...fixed]);
        for(const [n,wasVisible] of saved.visibility)n.visible=wasVisible&&keep.has(n);
        // Centre the complete exposed assembly, including the fixed terminal
        // bridge and both braids, on the ordinary orbit target. The old
        // pole-centred 8.4× crop removed the very ends being demonstrated.
        // Across the full ±.108 illustrative stroke its actual envelope is
        // centred at (0, CENTER-.2325, -.247), with radius <.776. A 3.6×
        // close-up fits within the unchanged 3.35-radius perspective rig at
        // 1× zoom, including rear and pole views; teachers can zoom further.
        const mag=3.6,about=v(0,CENTER-.2325,-.247).multiplyScalar(mag).applyQuaternion(speaker.quaternion);
        speaker.scale.setScalar(mag);speaker.position.copy(v(0,.73,0).sub(about));
      }else{
        speaker.position.copy(saved.p);speaker.scale.copy(saved.s);
        for(const [n,yes] of saved.visibility)n.visible=yes;
        saved=null;
      }
      objects.updateMatrixWorld(true);
    }
    function setFrame(frame={}) {
      if(disposed)return readout;
      const a=frame.amplitude, f=frame.frequency;
      const inspect=frame.status==='inspect'&&Number.isFinite(frame.phase)&&
        Number.isFinite(f)&&f>=120&&f<=880&&Number.isFinite(a)&&a>=0&&a<=1;
      const playing=frame.status==='playing'&&Number.isFinite(f)&&f>=120&&f<=880&&Number.isFinite(a)&&a>0&&a<=1;
      const angle=inspect?wrap(frame.phase):playing?(Number.isFinite(frame.phase)?wrap(frame.phase):
        Number.isFinite(frame.elapsed)?wrap(TAU*(f/SLOW)*Math.max(0,frame.elapsed)):0):0;
      // The optional cursor is an existing digital sample, not a microphone reading.
      const exact=inspect&&Number.isFinite(frame.sampleValue)&&Math.abs(frame.sampleValue)<=1;
      const value=exact?frame.sampleValue:(playing||inspect)&&a!==0?(frame.signal&&typeof frame.sampleSignal==='function'
        ?frame.sampleSignal(frame.signal,angle/TAU):(inspect&&(angle===0||angle===Math.PI)?0:a*Math.sin(angle))):0;
      const d=TRAVEL*value;
      if(d!==last){
        for(const {geo,pos,rest,weights,groups} of flexes){
          for(let i=0;i<rest.length;i++)pos.setZ(i,rest[i]+weights[i]*d);
          pos.needsUpdate=true;
          geo.computeVertexNormals();sharedFlexNormals(geo,groups);
        }
        former.position.z=d;shapeLeads(d);
        last=d;
      }
      readout = Object.freeze({mode:inspect?'manual-model-phase':'illustrative-slow-motion',motionScale:inspect?null:1/SLOW,
        playing, displayHz:playing?f/SLOW:0, phase:angle, displacement:d,...(inspect?{value,...(value!==0&&membraneAtBalance()?{membraneBelowGeometryPrecision:true}:{})}:{})});
      speaker.userData.visualState=readout;
      return readout;
    }
    function dispose() {
      if(disposed)return;
      disposed=true;objects.removeFromParent();
      for(const g of geometry)g.dispose();
      for(const m of materials)m.dispose();
      geometry.clear();materials.clear();flexes.length=0;
    }
    setFrame();
    return Object.freeze({object:objects,speaker,microphone,anchors,setFrame,inspectCoil,dispose});
  }
  return Object.freeze({create,slowMotionFactor:SLOW});
});
