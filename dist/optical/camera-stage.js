/* Optical axis in cm: the plate is at -u, lens at 0, ground glass at +s.
 * Viewed along +X (from the subject), +Z goes right, +Y goes up.
 * Canvas artwork is not re-flipped: the projection already rotates it by 180°.
 * This is a sectional bellows camera. Only the back and bottom bellows panels
 * are shown so the focal plane stays visible from outside the model.
 */
(function(root) {
  'use strict';
  const PI=Math.PI, TAU=2*PI;
  const floorY=-7.02, defaultA=1.30, glassRadius=1.835, half=3.60;
  const defaultPose=Object.freeze({azimuth:328,elevation:24,zoom:1});
  function create(canvas, projectionCanvas, targetCanvas) {
    const T=root.THREE, orbit=root.BuoyancyOrbit;
    if(!T || !canvas || !orbit?.pose || !projectionCanvas) return null;
    let renderer;
    try { renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'}); }
    catch (_) { return null; }
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.setClearColor(0xeef7fb,0);
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;
    const scene=new T.Scene(), eye=new T.OrthographicCamera(-1,1,1,-1,.1,240);
    const resources=new Set(), hold=o=>{resources.add(o);return o;};
    const add=(parent,o,x=0,y=0,z=0)=>{o.position.set(x,y,z);parent.add(o);return o;};
    const group=(parent,name,x,y,z)=>{const g=add(parent,new T.Group(),x,y,z);g.name=name;return g;};
    const mesh=(g,geo,m,x,y,z,shadow=true)=>{
      const o=add(g,new T.Mesh(hold(geo),hold(m)),x,y,z);
      o.castShadow=o.receiveShadow=shadow;return o;
    };
    function blank(w,h) {
      const c=document.createElement('canvas');c.width=w;c.height=h;return c;
    }
    function texture(c) {
      const t=hold(new T.CanvasTexture(c)); t.colorSpace=T.SRGBColorSpace;
      t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);
      return t;
    }
    const metal=(color,metalness=.21,roughness=.31,extras={})=>
      hold(new T.MeshStandardMaterial({color,metalness,roughness,...extras}));
    const ink=(color,extras={})=>hold(new T.MeshBasicMaterial({color,...extras}));
    const navy=metal('#152e49',.32), azure=metal('#137ca9',.33), cyan=metal('#17ada7'),
      blue=metal('#196bc1',.35), teal=metal('#066776',.28), black=metal('#122433',.1,.62),
      brass=metal('#e6aa4a',.6,.23), alloy=metal('#a4bfce',.69,.28), silver=metal('#deeaf1',.81,.18),
      ceramic=metal('#e7f2f3',.15), orange=metal('#ef7023'), gold=ink('#ffb545'),
      bellowLight=metal('#345367',0,.82,{side:T.DoubleSide,flatShading:true}),
      bellowDark=metal('#293e53',0,.86,{side:T.DoubleSide,flatShading:true});
    // A matte light-tight fabric finish for the virtual section, not an
    // additional optical model. Keep the two pleat tones for teaching.
    if(T.DataTexture){
      const size=128,data=new Uint8Array(size*size*4);let seed=27851;
      const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const u=x/size,v=y/size,warp=Math.cos(TAU*16*u),weft=Math.cos(TAU*16*v);
        const over=Math.cos(TAU*8*u)*Math.cos(TAU*8*v),grain=warp*(1+over)*.5+weft*(1-over)*.5,
          val=Math.round(242+8*grain+(rand()-.5)*5),i=(y*size+x)*4;
        data[i]=data[i+1]=data[i+2]=Math.max(0,Math.min(255,val));data[i+3]=255;
      }
      const cloth=hold(new T.DataTexture(data,size,size));cloth.colorSpace=T.SRGBColorSpace;
      cloth.wrapS=cloth.wrapT=T.RepeatWrapping;cloth.magFilter=T.LinearFilter;
      cloth.minFilter=T.LinearMipmapLinearFilter;cloth.generateMipmaps=true;
      cloth.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);
      cloth.needsUpdate=true;bellowLight.map=cloth;bellowDark.map=cloth;
    }
    const cube=new T.BoxGeometry(), spindle=new T.CylinderGeometry(1,1,1,24),
      pea=new T.SphereGeometry(1,16,12), quad=new T.PlaneGeometry(1,1);
    function box(g,w,h,d,m,x=0,y=0,z=0,shadow=true) {
      const o=mesh(g,cube,m,x,y,z,shadow);o.scale.set(w,h,d);return o;
    }
    function rod(g,r,len,m,x=0,y=0,z=0,axis='y',shadow=true) {
      const o=mesh(g,spindle,m,x,y,z,shadow);o.scale.set(r,len,r);
      if(axis==='z')o.rotation.x=PI/2;else if(axis==='x')o.rotation.z=PI/2;
      return o;
    }
    function bead(g,r,m,x=0,y=0,z=0) {
      const o=mesh(g,pea,m,x,y,z,false);o.scale.setScalar(r);return o;
    }
    function face(g,w,h,m,x,y,z,axis='z') {
      const o=mesh(g,quad,m,x,y,z,false);o.scale.set(w,h,1);
      if(axis==='y')o.rotation.x=-PI/2;else if(axis==='-x')o.rotation.y=-PI/2;else if(axis==='x')o.rotation.y=PI/2;
      return o;
    }
    function plate(g,w,h,d,r,m,x=0,y=0,z=0,bevel=.035,hole=0) {
      const p=new T.Shape(),a=w*.5-bevel,b=h*.5-bevel;
      p.moveTo(r-a,-b);p.lineTo(a-r,-b);p.quadraticCurveTo(a,-b,a,r-b);
      p.lineTo(a,b-r);p.quadraticCurveTo(a,b,a-r,b);p.lineTo(r-a,b);p.quadraticCurveTo(-a,b,-a,b-r);
      p.lineTo(-a,r-b);p.quadraticCurveTo(-a,-b,r-a,-b);
      if(hole) {const cut=new T.Path();cut.absarc(0,0,hole+bevel,0,TAU,true);p.holes.push(cut);}
      const geo=new T.ExtrudeGeometry(p,{depth:d-2*bevel,bevelThickness:bevel,bevelSize:bevel,
        bevelSegments:2,curveSegments:hole?28:5});
      geo.translate(0,0,bevel-d/2);return mesh(g,geo,m,x,y,z);
    }
    function hoop(g,r,t,m,x,y=0,z=0) {
      const o=mesh(g,new T.TorusGeometry(r,t,8,84),m,x,y,z);o.rotation.y=PI/2;return o;
    }
    // Lathed rings remain open all the way through the aperture.
    function barrel(g,r0,r1,len,m,x) {
      const d=len/2,edge=Math.min(.045,d*.4,(r1-r0)*.35);
      const corners=[[r0,-d],[r0,d],[r1-edge,d],[r1,d-edge],[r1,edge-d],[r1-edge,-d],[r0,-d]];
      const shape=corners.reverse().map(p=>new T.Vector2(...p));
      const o=mesh(g,new T.LatheGeometry(shape,96),m,x,0,0);
      o.rotation.z=PI/2;return o;
    }
    // A studio light box reflected by the machined edges and glass.
    const env=blank(512,256),ec=env.getContext('2d');
    const sky=ec.createLinearGradient(0,0,0,256);
    for(const [at,c] of [[0,'#e8fcff'],[.35,'#aed1e4'],[.47,'#708c9e'],[.55,'#304862'],[1,'#acc1cb']])sky.addColorStop(at,c);
    ec.fillStyle=sky;ec.fillRect(0,0,512,256);ec.fillStyle='white';
    for(const a of [[22,18,62,90],[126,68,142,10],[306,19,64,102],[392,56,74,22]])ec.fillRect(...a);
    scene.environment=texture(env);scene.environment.mapping=T.EquirectangularReflectionMapping;
    scene.add(new T.HemisphereLight(0xf4fbff,0xb9d1e3,1.37));
    const key=add(scene,new T.DirectionalLight(0xfff7e8,2.15),-26,44,23);
    key.castShadow=true;key.shadow.mapSize.set(1536,1024);
    Object.assign(key.shadow.camera,{left:-38,right:38,top:34,bottom:-34,near:.5,far:118});
    key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.027;key.shadow.bias=-.00024;
    add(scene,new T.DirectionalLight(0xc4f2ff,1.12),24,10,-20);
    add(scene,new T.DirectionalLight(0xc9dad9,.46),15,-22,12);
    const ground=group(scene,'drafting-table');
    const grid=blank(256,256),gc=grid.getContext('2d');
    gc.fillStyle='#ecf5f8';gc.fillRect(0,0,256,256);
    gc.fillStyle='#d4e6ee';gc.fillRect(0,0,2,256);gc.fillRect(0,0,256,2);
    gc.fillStyle='#afd0df';for(const i of [0,1]) {
      gc.fillRect(248*i,0,8,3);gc.fillRect(0,248*i,3,8);
    }
    const gridTex=texture(grid);gridTex.wrapS=gridTex.wrapT=T.RepeatWrapping;gridTex.repeat.set(40,40);
    face(ground,200,200,ink('#ffffff',{map:gridTex}),0,floorY,0,'y');
    const shade=face(ground,200,200,new T.ShadowMaterial({color:0x27435e,opacity:.15}),0,floorY+.007,0,'y');
    shade.receiveShadow=true;
    const contact=blank(128,128),cc=contact.getContext('2d'),fade=cc.createRadialGradient(64,64,0,64,64,64);
    fade.addColorStop(0,'rgba(13,55,83,.30)');fade.addColorStop(.52,'rgba(24,64,99,.12)');fade.addColorStop(1,'rgba(18,51,85,0)');
    cc.fillStyle=fade;cc.fillRect(0,0,128,128);
    const shadowInk=ink('#ffffff',{map:texture(contact),transparent:true,depthWrite:false});
    face(ground,75,8,shadowInk,-9.5,floorY+.023,0,'y');
    const shadowBox=face(ground,19,14,shadowInk,4.8,floorY+.027,0,'y');
    const rail=group(scene,'rail'),riderWidth=1.65;
    // Both edges are engraved relative to the fixed optical centre, not
    // relative to the moving subject or the rear carriage.
    plate(rail,55.85,1.02,2.31,.145,navy,-9.5,-6.17,0,.063).name='solid-fixed-runner';
    box(rail,55.72,.115,2.48,alloy,-9.5,-5.686,0);
    box(rail,55.65,.083,2.36,teal,-9.5,-6.638,0);
    for(const j of [-1,1]) {
      rod(rail,.133,55.55,silver,-9.5,-5.53,.89*j,'x');
      box(rail,55,.11,.23,black,-9.5,-5.59,.62*j);
    }
    for(const x of [-37.05,18.05]) {
      plate(rail,.7,1.23,2.53,.105,teal,x,-6.11,0,.045).name='rail-end-stop-'+x;
      // The low end casting sits below the rider. This raised solid dog
      // mates with it and meets the rider at the actual calibrated limit.
      const end=x<0?-(root.CameraTransferCore?.limits?.u?.[1]??36):
        root.CameraTransferCore?.limits?.s?.[1]??17;
      const direction=Math.sign(x),riderHalf=riderWidth*.5,stopWidth=.24;
      box(rail,stopWidth,.36,.55,silver,end+direction*(riderHalf+stopWidth*.5),-5.495,0)
        .name=x<0?'camera-travel-shoulder-object':'camera-travel-shoulder-sensor';
      for(const j of [-1,1]) {
        rod(rail,.31,.315,black,x,-6.862,j*.82);
        rod(rail,.128,.064,silver,x,-6.16,1.27*j,'z');
        box(rail,.144,.03,.022,navy,x,-6.16,1.303*j);
      }
      face(ground,5,5,shadowInk,x,floorY+.019,0,'y');
    }
    const rulerFaces=[];
    function ruler(reverse,top) {
      const strip=blank(4096,80), c=strip.getContext('2d');
      c.fillStyle='#f6fcfb';c.fillRect(0,0,4096,80);c.textAlign='center';c.font='bold 34px sans-serif';
      for(let i=-360;i<=170;i++) {
        const p=(reverse ? -i/10+17.4:i/10+36.4)*4096/53.8;
        c.fillStyle=i===0?'#dc4f22':i<0?'#664923':'#1a4766';
        const w=i%10===0?4:2;
        c.fillRect(p-w/2,0,w,i%10===0?30:i%5===0?21:12);
        if(i%10===0)c.fillText(String(Math.abs(i/10)),p,69);
      }
      const o=face(rail,53.8,top?.764:.761,ink('#ffffff',{map:texture(strip)}),-9.5,top?-5.622:-6.172,top?0:reverse?-1.158:1.158,top?'y':'z');
      if(reverse)o.rotation.y=PI;
      rulerFaces.push(o);
    }
    ruler(false,false);ruler(true,false);ruler(false,true);
    // A folded metal hairline: the head bears on the carriage skirt; the
    // dogleg clears the fixed rail lip before its thin toe reaches the ink.
    // The same real datum x=0 is read on both sides at every carriage position.
    // Do not move/project the ruler or turn the index towards the viewer.
    const indexBlade=(()=>{
      // y, half-width, back z, front z. The unit is centimetres.
      const ribs=[[-5.364,.030,1.3695,1.4105],[-5.385,.0425,1.3695,1.4105],
        [-5.705,.0425,1.3695,1.4105],[-5.759,.033,1.355,1.386],
        [-5.821,.014,1.185,1.200],[-5.834,.004,1.1625,1.1665]];
      const xyz=[],indices=[];
      for(const [y,half,inside,outside] of ribs){
        xyz.push(-half,y,inside, half,y,inside, half,y,outside, -half,y,outside);
      }
      indices.push(0,2,1,0,3,2);
      for(let k=0;k<ribs.length-1;k++)for(let j=0;j<4;j++){
        const a=4*k+j,b=4*k+(j+1)%4;indices.push(a,b,b+4,a,b+4,a+4);
      }
      const i=4*(ribs.length-1);indices.push(i,i+1,i+2,i,i+2,i+3);
      const geom=new T.BufferGeometry();
      geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geom.setIndex(indices);
      geom.computeVertexNormals();return geom;
    })();
    const saddleY=-4.976,saddleHeight=.19;
    // Two shallow, through-going bearing ways in the original bevelled
    // carriage. Work in the plate's native coordinates: z becomes the
    // installed height and +/- .89 is the fixed runner's transverse datum.
    // Match the existing 24-sided .133 rail, including its actual crown.
    // A small transverse relief eases insertion; the central crest retains
    // its real bearing line. The upper seat and all untouched bevels stay.
    function machineRailShoe(geo) {
      const bottom=-.205,blend=-.125,r=.133,railAxis=-.29,relief=.004,
        crown=railAxis+r-bottom,profile=[[0,crown],[relief,crown]];
      for(let j=1;j<=6;j++){
        const a=j*TAU/24,x=relief+r*Math.sin(a),rise=railAxis+r*Math.cos(a)-bottom,
          prev=profile.at(-1);
        if(rise<=0){
          profile.push([prev[0]+(x-prev[0])*prev[1]/(prev[1]-rise),0]);break;
        }
        profile.push([x,rise]);
      }
      const cuts=[-.89,.89].flatMap(c=>profile.slice(1).flatMap(([x])=>[c-x,c+x])).sort((a,b)=>a-b);
      const riseAt=y=>{
        const x=Math.min(Math.abs(y-.89),Math.abs(y+.89));
        for(let j=1;j<profile.length;j++){
          const a=profile[j-1],b=profile[j];
          if(x<=b[0])return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
        }
        return 0;
      };
      // Subdivide the actual old triangles at the profile stations, not
      // a second stock laid on top. This keeps the rounded ends continuous
      // with the relieved underside. Blend within the bottom .08 cm only.
      const pos=geo.attributes.position,uv=geo.attributes.uv,xyz=[],tex=[],groups=[];
      const vertex=i=>[pos.getX(i),pos.getY(i),pos.getZ(i),uv.getX(i),uv.getY(i)];
      function clip(poly,y,side) {
        const out=[];
        for(let j=0;j<poly.length;j++){
          const a=poly[j],b=poly[(j+1)%poly.length],ina=side*(a[1]-y)>=0,inb=side*(b[1]-y)>=0;
          if(ina)out.push(a);
          if(ina!==inb){
            const t=(y-a[1])/(b[1]-a[1]);
            if(t>0&&t<1){const p=a.map((v,k)=>v+(b[k]-v)*t);p[1]=y;out.push(p);}
          }
        }
        return out;
      }
      function emit(a,b,c) {
        const points=[a,b,c].map(p=>[p[0],p[1],p[2]+riseAt(p[1])*Math.max(0,(blend-p[2])/(blend-bottom))]),
          ab=new T.Vector3(...points[1]).sub(new T.Vector3(...points[0])),
          ac=new T.Vector3(...points[2]).sub(new T.Vector3(...points[0]));
        if(ab.cross(ac).lengthSq()<1e-24)return;
        for(let j=0;j<3;j++){xyz.push(...points[j]);tex.push(...[a,b,c][j].slice(3));}
      }
      for(const group of geo.groups){
        const start=xyz.length/3;
        for(let i=group.start;i<group.start+group.count;i+=3){
          let pieces=[[vertex(i),vertex(i+1),vertex(i+2)]];
          const lo=Math.min(...pieces[0].map(p=>p[1])),hi=Math.max(...pieces[0].map(p=>p[1]));
          for(const y of cuts)if(lo<y&&y<hi)
            pieces=pieces.flatMap(p=>Math.min(...p.map(q=>q[1]))<y&&y<Math.max(...p.map(q=>q[1]))?[clip(p,y,-1),clip(p,y,1)]:[p]);
          for(const p of pieces)for(let j=1;j+1<p.length;j++)emit(p[0],p[j],p[j+1]);
        }
        groups.push([start,xyz.length/3-start,group.materialIndex]);
      }
      geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
      geo.deleteAttribute('normal');geo.computeVertexNormals();
      geo.clearGroups();for(const g of groups)geo.addGroup(...g);
      geo.computeBoundingBox();geo.computeBoundingSphere();
    }
    function rider(name,m) {
      const base=group(scene,name);
      const shoe=plate(base,riderWidth,2.69,.41,.16,m,0,-5.24,0,.044);
      machineRailShoe(shoe.geometry);shoe.rotation.x=-PI/2;
      plate(base,1.43,saddleHeight,2.55,.067,navy,0,saddleY,0,.029);
      for(const j of [-1,1]) {
        box(base,1.1,.32,.11,m,0,-5.548,1.32*j);
        const witness=mesh(base,indexBlade,gold,0,0,0,false);
        witness.name='camera-rider-index-'+(j>0?'front':'rear');witness.scale.z=j;
      }
      return base;
    }
    const subject=rider('object',orange),sensor=rider('screen',blue),standard=rider('lens',cyan);
    const target=group(subject,'amber-slide');target.rotation.y=-PI/2;
    rod(subject,.207,2.91,silver,0,-3.52);rod(subject,.342,.84,navy,0,-4.507);
    rod(subject,.352,.12,brass,0,-4.116);rod(subject,.32,.47,alloy,0,-2.115);
    const subjectHandle=box(subject,.62,.22,1.17,orange,0,-2.084,0);
    subjectHandle.name='subject-grip';
    plate(target,3.97,3.97,.274,.29,orange,0,0,.189);
    plate(target,3.66,3.66,.347,.20,ceramic,0,0,.1785);
    if(!targetCanvas) {
      targetCanvas=blank(512,512);
      if (root.CameraProjection?.drawTarget) root.CameraProjection.drawTarget(targetCanvas);
      else {
        const ctx=targetCanvas.getContext('2d');ctx.fillStyle='#fff9e9';ctx.fillRect(0,0,512,512);
        ctx.fillStyle='#ee7824';ctx.font='bold 480px sans-serif';ctx.textAlign='center';ctx.fillText('R',256,422);
      }
    }
    const targetMap=texture(targetCanvas), targetInk=ink('#ffffff',{map:targetMap});
    const targetFront=face(target,3.4,3.4,targetInk,0,0,.357);
    // Rear printing, visible from inside, follows the same physical coordinates.
    const active=face(target,3.4,3.4,ink('#ffffff',{map:targetMap,side:T.DoubleSide}),0,0,0);
    active.name='subject-plane';
    target.userData.targetKind='r';
    // Front standard: field camera body, a real aperture through the barrel,
    // a convex crown, engraved lens bezel and a raised brass shutter button.
    const front=group(standard,'front-standard');front.rotation.y=-PI/2;
    const limits=root.CameraTransferCore?.limits,maxPupil=limits?.a?.[1]??1.7,
      objectNear=limits?.u?.[0]??3,screenNear=limits?.s?.[0]??6,
      targetCorner=(root.CameraProjection?.targetSpan??3.4)*Math.SQRT1_2,screenCorner=half*Math.SQRT2;
    // Preserve the ideal aperture only at x=0. The decorative shell
    // clears the envelope from the full object card to the finite sensor.
    const fieldRadius=(a,x)=>a+Math.abs(x)*(x<0?(targetCorner-a)/objectNear:(screenCorner-a)/screenNear);
    const bore=(x,len)=>fieldRadius(maxPupil,x-len*.5)+.007;
    const innerGateHeight=7.75,frontApertures=[
      plate(front,7.84,innerGateHeight,.515,.48,teal,0,0,-.13,.085,fieldRadius(maxPupil,.13+.515*.5)+.007),
      plate(front,7.57,7.46,.245,.43,cyan,0,0,.169,.055,1.89),
      plate(front,6.86,6.76,.112,.34,azure,0,0,.291,.039,1.87),
      plate(front,6.60,6.50,.109,.28,navy,0,0,.36,.036,1.86)
    ];
    frontApertures.forEach((n,i)=>{n.name='fixed-optical-gate-'+i;});
    for(const a of [-1,1])for(const b of [-1,1]) {
      rod(front,.144,.062,silver,2.94*a,2.90*b,.439,'z');
      box(front,.168,.041,.013,teal,2.94*a,2.90*b,.474).rotation.z=a*b*PI*.25;
    }
    barrel(standard,bore(-.52,.285),2.78,.285,alloy,-.52).name='fixed-barrel-front-ring';
    barrel(standard,bore(-.831,.525),2.595,.525,navy,-.831).name='fixed-barrel-wall';
    barrel(standard,bore(-1.158,.205),2.295,.205,black,-1.158).name='fixed-barrel-mouth';
    hoop(standard,2.61,.057,silver,-.769);hoop(standard,2.49,.06,brass,-1.103);
    hoop(standard,2.203,.045,azure,-1.25);
    hoop(standard,fieldRadius(maxPupil,-1.29)+.047,.040,silver,-1.25);
    // A real tube with an adjustable empty radial throat at the lens
    // reference plane. The glazing itself is not resized with the pupil.
    const irisSides=192,irisProfileCount=8,irisPos=new Float32Array(irisSides*irisProfileCount*3),
      irisIndex=[],irisGeometry=new T.BufferGeometry();
    irisGeometry.setAttribute('position',new T.BufferAttribute(irisPos,3).setUsage(T.DynamicDrawUsage));
    for(let j=0;j<irisProfileCount;j++)for(let i=0;i<irisSides;i++){
      const k=(i+1)%irisSides,n=(j+1)%irisProfileCount;
      irisIndex.push(j*irisSides+i,j*irisSides+k,n*irisSides+i,j*irisSides+k,n*irisSides+k,n*irisSides+i);
    }
    irisGeometry.setIndex(irisIndex);
    const iris=mesh(standard,irisGeometry,metal('#304157',.47,.44,{side:T.DoubleSide}),0,0,0,true);
    iris.name='adjustable-pupil'; iris.frustumCulled=false;
    const irisLip=hoop(standard,1,.019,metal('#bfc6a1',.36,.30),-.092);
    irisLip.name='pupil-open-chamfer';
    const ringZero=-PI/6,ringStep=PI/18,rotor=group(standard,'working-aperture-ring'),angleFor=a=>ringZero+((a-.5)/.1)*ringStep;
    function setPupil(a){
      rotor.rotation.x=angleFor(a);rotor.userData.radiusCm=a;
      const bevel=x=>fieldRadius(a,x)+.004*Math.min(1,Math.abs(x)/.047);
      const path=[[-.081,bevel(-.081)],[-.048,bevel(-.048)],[0,a],
        [.047,bevel(.047)],[.093,bevel(.093)],[.093,1.979],[-.081,1.979],[-.091,1.938]];
      for(let j=0,k=0;j<path.length;j++){
        const [x,r]=path[j];
        for(let i=0;i<irisSides;i++){
          const t=(i+.23)*TAU/irisSides;
          irisPos[k++]=x;irisPos[k++]=r*Math.cos(t);irisPos[k++]=r*Math.sin(t);
        }
      }
      irisGeometry.attributes.position.needsUpdate=true;
      irisGeometry.computeVertexNormals();irisGeometry.computeBoundingSphere();irisGeometry.computeBoundingBox();
      // The thin highlight follows the mouth; its inside edge never masks
      // any part of the actual working pupil.
      const lip=(fieldRadius(a,-.111)+.004)/(1-.019);
      irisLip.scale.set(lip,lip,1);
      iris.userData={radius:a,diameter:2*a,referenceX:0,realClearOpening:true,notExposure:true};
    }
    setPupil(defaultA);
    // Knurl ring as one indexed mesh, not dozens of tiny draw calls.
    const knurlPositions=[],knurlIndices=[];
    for(let i=0;i<=224;i++) {
      const a=TAU*i/224,r=(i%2?2.61:2.694);
      const ry=Math.cos(a),rz=Math.sin(a),land=2.606+(r-2.61)*.47;
      for(const [x,R] of [[-1.035,2.589],[-1.035,land],[-1.011,r],[-.851,r],[-.828,land],[-.828,2.589]])
        knurlPositions.push(x,ry*R,rz*R);
      if(i)for(let j=0;j<6;j++){const n=i*6+j,k=i*6+(j+1)%6;knurlIndices.push(n-6,n,k-6,k-6,n,k);}
    }
    const knurlGeometry=new T.BufferGeometry();
    knurlGeometry.setAttribute('position',new T.Float32BufferAttribute(knurlPositions,3));
    knurlGeometry.setIndex(knurlIndices);knurlGeometry.computeVertexNormals();
    const band=mesh(rotor,knurlGeometry,metal('#42728a',.48,.29,{side:T.DoubleSide,flatShading:true}),0,0,0,false);band.name='aperture-knurled-sleeve';
    const thumb=plate(rotor,.84,.79,.164,.12,brass,-.931,2.936,0,.027);
    thumb.rotation.y=-PI/2;thumb.name='brass-aperture-thumb-tab';
    const insert=plate(rotor,.55,.38,.033,.071,teal,-1.021,3.019,0,.011);
    insert.rotation.y=-PI/2;insert.name='aperture-thumb-enamel';
    const bridge=box(rotor,.268,.104,.134,brass,-.805,3.165,0,false);bridge.name='aperture-index-bridge';
    const arrow=new T.Shape();arrow.moveTo(-.116,-.021);arrow.lineTo(.116,-.021);arrow.lineTo(0,.277);arrow.closePath();
    const tabTip=mesh(rotor,new T.ExtrudeGeometry(arrow,{depth:.033,bevelEnabled:false}),brass,-.669,3.165,0,false);
    tabTip.rotation.y=-PI/2;tabTip.name='aperture-witness-tip';
    // This fixed crescent is seated on the front barrel. Every line represents one millimetre of aperture *radius*, not an exposure stop.
    // Old digits at r=3.215 lay under the solid thumb when selected.
    // Carry them outside the 3.442 pointer tip and the full tick band.
    const scale=new T.Shape(),r0=2.74,r1=4.10,amin=ringZero-.092,amax=angleFor(1.7)+.092;
    const poly=(a,r)=>[Math.sin(a)*r,Math.cos(a)*r];
    for(let i=0;i<=76;i++){const a=amin+(amax-amin)*i/76;scale[i?'lineTo':'moveTo'](...poly(a,r1));}
    for(let i=76;i>=0;i--){const a=amin+(amax-amin)*i/76;scale.lineTo(...poly(a,r0));}scale.closePath();
    const gauge=mesh(standard,new T.ExtrudeGeometry(scale,{depth:.078,bevelEnabled:false}),navy,-.573,0,0,false);
    gauge.rotation.y=-PI/2;gauge.name='fixed-pupil-radius-scale';
    const tickpos=[],ticknorm=[];
    for(let i=0;i<13;i++){const a=ringZero+i*ringStep,r=i%3===0?3.442:3.503,da=i%3===0?.010:.0065;
      const corners=[[a-da,r],[a+da,r],[a+da,3.621],[a-da,3.621]];
      for(const k of [0,1,2,0,2,3]){const [j,d]=corners[k];tickpos.push(-.6527,Math.cos(j)*d,Math.sin(j)*d);ticknorm.push(-1,0,0);}}
    const seg={a:[-.079,.147,.079,.147],b:[.079,.138,.079,.012],c:[.079,-.012,.079,-.138],d:[-.079,-.147,.079,-.147],e:[-.079,-.138,-.079,-.012],f:[-.079,.012,-.079,.138],g:[-.079,0,.079,0]};
    for(const [idx,word] of [[0,'5'],[3,'8'],[6,'11'],[9,'14'],[12,'17']]){
      const a=ringZero+idx*ringStep,Y=Math.cos(a),Z=Math.sin(a);
      [...word].forEach((c,i)=>{const x0=(i-(word.length-1)/2)*.215;
        for(const j of ({'5':'afgcd','1':'bc','4':'fgbc','7':'abc','8':'abcdefg'}[c])){
          const [x,y,X,Q]=seg[j],dx=X-x,dy=Q-y,len=Math.hypot(dx,dy),u=-.023*dy/len,v=.023*dx/len;
          const xy=[[x+u,y+v],[X+u,Q+v],[X-u,Q-v],[x-u,y-v]];
          for(const k of [0,1,2,0,2,3]){const [h,b]=xy[k],r=3.858,t=x0+h-(c==='1'?.055:0);tickpos.push(-.6527,r*Y+.91*b,r*Z+.91*t);ticknorm.push(-1,0,0);}
        }
      });
    }
    const tickg=new T.BufferGeometry();tickg.setAttribute('position',new T.Float32BufferAttribute(tickpos,3));tickg.setAttribute('normal',new T.Float32BufferAttribute(ticknorm,3));
    const tick=mesh(standard,tickg,ink('#f8e9bc',{side:T.DoubleSide}),0,0,0,false);tick.name='aperture-mm-radius-notches';
    const etching=blank(512,512),etch=etching.getContext('2d');
    const etchMap=texture(etching);
    function etchSpec(f,a){
      etch.clearRect(0,0,etching.width,etching.height);
      etch.textAlign='center';etch.font='bold 20px sans-serif';etch.fillStyle='#e1f4fa';
      function inscription(chars,start,step) {
        [...chars].forEach((char,i)=>{
          etch.save();etch.translate(256,256);etch.rotate(start+i*step);etch.fillText(char,0,-214);etch.restore();
        });
      }
      const mm=n=>String(+(10*n).toFixed(2));
      const u='f = '+mm(f)+' mm',v='a = '+mm(a)+' mm';
      inscription(u,-.038*(u.length-1),.076);
      inscription(v,PI-.038*(v.length-1),.076);
      for(const j of [-1,1])for(let i=-9;i<=9;i++) {
        etch.save();etch.translate(256,256);etch.rotate(j*(PI/2+.051*i));etch.fillStyle=i===0?'#ffb744':'#c0dde3';
        etch.fillRect(-1.5,-238,3,i%3===0?16:7);etch.restore();
      }
      etchMap.needsUpdate=true;
      lensEngraving.userData={focalLength:f,pupilRadius:a,units:'cm',idealThinLens:true};
    }
    const lensEngraving=face(front,4.55,4.55,ink('#ffffff',{map:etchMap,transparent:true,depthWrite:false}),0,0,1.276);
    lensEngraving.name='current-lens-engraving';etchSpec(6,defaultA);
    // Two closed glass elements retain the original axial outside faces.
    // Their planar inner faces leave an air gap for the diaphragm at x=0,
    // including its separate front lip. This is the illustrative optical
    // hardware, not a new thick-lens prescription or a new ray solver.
    const frontAir=.124,rearAir=.116,rimAxial=.172,glassFacets=88;
    const crown=side=>{
      const gap=side<0?frontAir:rearAir,curve=[];
      for(let j=0;j<=25;j++){
        const t=(side<0?25-j:j)/25;
        curve.push([t*glassRadius,side*(rimAxial+(.388-rimAxial)*(1-t*t))]);
      }
      curve.unshift(...(side<0?[[0,side*gap],[glassRadius,side*gap]]:[]));
      if(side>0)curve.push([glassRadius,side*gap],[0,side*gap]);
      // Local +Y is world -X. The lower profile comes first, so
      // both closed elements have outward-facing surfaces.
      return new T.LatheGeometry(curve.map(([r,x])=>new T.Vector2(r,-x)),glassFacets);
    };
    const glassSeat=(side,gap,name,finish)=>{
      // The stepped shoulder shares the glass rim and its inner face.
      // The opaque collar ends before the limiting field at the widest stop.
      const profile=[[1.821,gap-.016],[1.821,gap],[glassRadius,gap],
        [glassRadius,rimAxial+.006],[1.976,rimAxial+.006],[2.009,rimAxial-.013],
        [2.009,gap-.012],[1.987,gap-.016],[1.821,gap-.016]];
      if(side<0)profile.reverse();
      const geo=new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,-side*x)),glassFacets);
      const seat=mesh(standard,geo,finish);seat.name=name;seat.rotation.z=PI/2;
    };
    glassSeat(-1,frontAir,'front-glass-seat',navy);
    glassSeat(1,rearAir,'rear-glass-seat',navy);
    const glass=hold(new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.FrontSide,
      vertexShader:'varying vec3 n;varying vec3 p;void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader:
        'varying vec3 n;varying vec3 p;void main(){vec3 v=normalize(n);float edge=pow(1.-abs(v.z),2.);'+
        'float rim=smoothstep(1.66,1.835,length(p.xz));float stripe=1.-smoothstep(.015,.085,abs(dot(v.xy,vec2(.86,.5))+.44));'+
        'float glint=pow(max(0.,dot(v,normalize(vec3(-.55,.29,.78)))),87.);vec3 c=mix(vec3(.025,.65,.79),vec3(.009,.12,.28),edge*.42+.4*rim);'+
        'float t=clamp(.48*stripe+.91*glint,0.,1.);float a=min(.85,.29+.30*edge+.15*rim+.21*t);'+
        'gl_FragColor=vec4(mix(c,vec3(.9,1.,1.),t),1.-sqrt(1.-a));\n'+
        '#include <colorspace_fragment>\n}'
    }));
    const lenses=[[-1,'convex-crown'],[1,'rear-convex-cell']].map(([side,name])=>{
      const optic=mesh(standard,crown(side),glass,0,0,0,false);
      optic.name=name;optic.rotation.z=PI/2;
      optic.userData={physicalIllustration:true,glassRadius,focalLengthNotEncodedByDecorativeCurvature:true};
      return optic;
    });
    plate(front,2.16,.66,1.06,.14,navy,-1.60,4.08,-.06);
    plate(front,1.73,.377,1.145,.105,alloy,-1.60,4.084,-.06);
    plate(front,1.42,.286,1.227,.067,teal,-1.60,4.084,-.06);
    const releaseGuide=barrel(front,.449,.524,.189,navy,2.49),
      plunger=rod(front,.437,.31,brass,2.49,4.122,0), releaseCap=rod(front,.334,.094,orange,2.49,4.321,0);
    releaseGuide.rotation.z=0;releaseGuide.position.y=3.925;
    releaseGuide.name='fixed-shutter-release-guide';plunger.name='shutter-release-plunger';releaseCap.name='shutter-release-cap';
    function stroke(down){
      // The actual existing plunger slides 0.8 mm in its fixed guide. This
      // records the ideal sensor; it does not simulate exposure or a diaphragm.
      const d=down ? .080 : 0;if(releaseCap.position.y===4.321-d)return;
      plunger.position.y=4.122-d;releaseCap.position.y=4.321-d;
      renderer.shadowMap.needsUpdate=true;
    }
    // Seat the original post slightly into both flat mating lands; its
    // visible side walls must not stop before the saddle or the fixed gate.
    const postBase=saddleY+saddleHeight*.5-.010,postTop=-innerGateHeight*.5+.009;
    box(standard,.99,postTop-postBase,3.26,navy,0,(postTop+postBase)*.5,0).name='fixed-standard-support';
    box(standard,1.25,.165,3.5,alloy,0,-4.696,0);
    // The back is a double-sided translucent plate, not two independent
    // pictures: the rear observer sees the physically correct lateral reversal.
    const back=group(sensor,'sliding-back');back.rotation.y=-PI/2;
    const projectionMap=texture(projectionCanvas);
    const surface=face(back,7.2,7.2,ink('#ffffff',{map:projectionMap,side:T.DoubleSide}),0,0,0);
    surface.name='receiving-surface';
    surface.userData={normalWorld:[-1,0,0],half,actualSize:[2*half,2*half],cameraNeverRotatesSensor:true};
    // Preserve the outer bevel, but keep every trim's inner edge clear of
    // the actual 7.2 cm receiving window by a small geometry tolerance.
    const clearEdge=half+.002, edgeSize=outer=>outer-clearEdge, edgeCenter=outer=>(outer+clearEdge)/2;
    for(const j of [-1,1]) {
      plate(back,8.39,edgeSize(4.119),.61,.135,blue,0,edgeCenter(4.119)*j,-.18,.046);
      plate(back,edgeSize(4.120),7.44,.61,.13,blue,edgeCenter(4.120)*j,0,-.18,.043);
      box(back,7.31,edgeSize(3.652),.665,silver,0,edgeCenter(3.652)*j,-.18);
      box(back,edgeSize(3.652),7.25,.665,silver,edgeCenter(3.652)*j,0,-.18);
      for(const k of [-1,1]) {
        rod(back,.134,.71,brass,3.867*j,3.858*k,-.18,'z');
        box(back,.142,.035,.016,navy,3.867*j,3.858*k,.181).rotation.z=j*k*PI*.25;
      }
    }
    box(sensor,.97,.92,3.26,navy,0,-4.46,0);
    box(sensor,1.2,.17,3.57,blue,0,-4.72,0);
    // Ridged pull handle, solid top grip and independent fine adjustment screw.
    const sensorHandle=plate(back,2.29,.57,.69,.15,azure,0,4.343,-.215);
    sensorHandle.name='screen-pull-handle';
    plate(back,1.98,.25,.745,.079,cyan,0,4.395,-.22);
    for(let j=-3;j<=3;j++) box(back,.056,.194,.75,ceramic,.218*j,4.394,-.22,false);
    rod(back,.43,.78,navy,4.265,-3.106,-.18,'x');
    rod(back,.526,.32,blue,4.597,-3.106,-.18,'x');
    rod(back,.313,.064,brass,4.788,-3.106,-.18,'x');
    const N=10, bellowsStart=.358, bellowsGap=.49, bellowsWall=.050;
    const folds=group(scene,'sectioned-bellows',bellowsStart,0,0);
    // Bottom and far wall form one watertight L section. Preserve the
    // original interior planes so the admitted optical envelope is unchanged.
    const pleatRadius=i=>i%2?3.82:half+.055;
    const bellowsCut=(r,t)=>[[-r,r],[-r,-r],[r,-r],[r,-r-t],[-r-t,-r-t],[-r-t,r]];
    function cutSpan(verts,x0,l,x1,r,capStart,capEnd,fabric=null) {
      const vertex=(x,[y,z])=>[x,y,z];
      // The weave follows the original surface: longitudinal material
      // coordinate and the cumulative perimeter of each L-section. Adjacent
      // pleats share the same endpoint coordinates even as the rig extends.
      function perimeter(p){const s=[0];for(let i=0;i<p.length;i++){const q=p[(i+1)%p.length];s.push(s[i]+Math.hypot(q[0]-p[i][0],q[1]-p[i][1]));}return s;}
      const L=fabric?perimeter(l):null,R=fabric?perimeter(r):null;
      for(let i=0;i<l.length;i++){
        const j=(i+1)%l.length,a=vertex(x0,l[i]),b=vertex(x1,r[i]),
          c=vertex(x1,r[j]),d=vertex(x0,l[j]);
        verts.push(...a,...b,...c,...a,...c,...d);
        if(fabric){
          const u=x0*N,v=x1*N,ls=16/L[L.length-1],rs=16/R[R.length-1],
            m=L[i]*ls,n=L[i+1]*ls,p=R[i]*rs,q=R[i+1]*rs;
          fabric.push(u,m,v,p,v,q,u,m,v,q,u,n);
        }
      }
      function cap(x,line,sign){
        const nodes=line.map(([y,z])=>new T.Vector2(y,z));
        for(let [i,j,k] of T.ShapeUtils.triangulateShape(nodes,[])){
          const [a,b,c]=[nodes[i],nodes[j],nodes[k]];
          if(((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))*sign<0)[j,k]=[k,j];
          verts.push(...vertex(x,line[i]),...vertex(x,line[j]),...vertex(x,line[k]));
          if(fabric)for(const p of [line[i],line[j],line[k]])fabric.push(p[0]*.5,p[1]*.5);
        }
      }
      if(capStart)cap(x0,l,-1);
      if(capEnd)cap(x1,r,1);
    }
    function cutMesh(parent,name,verts,m) {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.computeVertexNormals();
      const part=mesh(parent,geo,m);part.name=name;return part;
    }
    const pleats=[[],[]],clothUV=[[],[]];
    for(let i=0;i<2*N;i++)
      cutSpan(pleats[i%2],i/(2*N),bellowsCut(pleatRadius(i),bellowsWall),
        (i+1)/(2*N),bellowsCut(pleatRadius(i+1),bellowsWall),i===0,i===2*N-1,clothUV[i%2]);
    for(const [i,verts] of pleats.entries()){
      const part=cutMesh(folds,'bellows-fold-section-'+i,verts,i?bellowDark:bellowLight);
      part.geometry.setAttribute('uv',new T.Float32BufferAttribute(clothUV[i],2));
    }
    // Fixed to the moving rear standard, outside the original .055 cm
    // optical clearance. Its two joined lips grip the outside of the
    // last pleat rather than creating a wall over the receiving surface.
    const rearBellowsSeat=bellowsCut(half+.068,.117),rearBellowsMetal=[];
    cutSpan(rearBellowsMetal,-.148,rearBellowsSeat,-.014,rearBellowsSeat,true,true);
    cutMesh(sensor,'rear-bellows-retaining-angle',rearBellowsMetal,teal);
    const track=group(scene,'focusing-track'),trackY=-4.325,trackSides=96;
    // The rear frame sits on open, keyed bushes, not across the metal
    // guide. Both the cylinder and its offset silver rib fit the through
    // opening with clearance. Rotate the extruded XY ring along X.
    const sleeve=new T.Shape(),cut=new T.Path();
    for(let i=0;i<trackSides;i++) {
      const t=TAU*i/trackSides,u=Math.cos(t),v=Math.sin(t);
      const out=i===0?'moveTo':'lineTo';
      sleeve[out](.244*u,.244*v);
      const proj=-.086*u+.097*v,dr2=.086**2+.097**2-proj**2;
      const r=Math.max(.143,dr2<.066**2?proj+Math.sqrt(.066**2-dr2):0);
      cut[out](r*u,r*v);
    }
    sleeve.closePath();cut.closePath();sleeve.holes.push(cut);
    const sleeveMesh=new T.ExtrudeGeometry(sleeve,{depth:.717,bevelEnabled:false});
    sleeveMesh.translate(0,0,-.717*.5);sleeveMesh.rotateY(PI/2);
    for(const z of [-3.0,3.0]) {
      rod(track,.137,1,alloy,.5,trackY,z,'x').name='focus-guide-rod';
      rod(track,.06,1,silver,.5,trackY+.097,z+.086,'x').name='focus-guide-rib';
      for(const g of [standard,sensor])
        mesh(g,sleeveMesh,teal,0,trackY,z).name='open-focus-guide-bush';
      // Metal section above each bore connects it to the actual body.
      // The guide passes below these straps and below the ground glass.
      box(standard,.32,.346,.32,teal,.16,-3.963,z).name='front-guide-bearing-strap';
      box(sensor,.29,.114,.31,blue,.14,-4.10,z).name='rear-guide-bearing-strap';
    }
    // F points move along the engraved world rail, not on the screen.
    const marks=group(scene,'cardinal-focus-markers');
    const fPlaque=metal('#ffedc6',.16,.56),fLetter=ink('#50381f');
    const letter=new T.Shape();
    for(const [i,[x,y]] of [[-.283,-.502],[-.118,-.502],[-.118,-.043],[.158,-.043],[.158,.108],
      [-.118,.108],[-.118,.375],[.275,.375],[.275,.536],[-.283,.536]].entries())
      if(i)letter.lineTo(x,y);else letter.moveTo(x,y);
    letter.closePath();
    const stampedF=hold(new T.ExtrudeGeometry(letter,{depth:.015,bevelEnabled:false}));
    const foci=[-1,1].map(s=>{
      const g=group(marks,'rail-focus-'+(s<0?'object':'image'));
      g.userData={focusSign:s,realRailMark:true};
      for(const k of [-1,1]){
        // Seat the bracket in the runner's lower lip. Two outboard uprights
        // carry the plaque above the scale with an open centre at the tick.
        // Keep the marker on its focal coordinate, but outside the moving
        // sleeve and keyed guide. Extend only the clip's outer end.
        const outboard=3.42;
        box(g,.73,.118,2.40,alloy,0,-6.623,2.312*k,false).name='focus-runner-clip';
        for(const j of [-1,1])
          box(g,.113,1.071,.138,brass,.277*j,-6.0955,outboard*k,false).name='focus-plaque-post';
        const badge=group(g,'focus-outward-plaque',0,-5.05,outboard*k);
        badge.rotation.y=k<0?PI:0;
        const body=plate(badge,.943,1.466,.111,.089,fPlaque,0,0,0,.031);
        body.name='focus-plaque-solid';body.castShadow=body.receiveShadow=false;
        mesh(badge,stampedF,fLetter,0,-.012,.052,false).name='focus-stamped-F';
      }
      box(g,.041,.026,.48,brass,0,-5.618,0,false).name='focus-runner-fiducial';
      return g;
    });
    // A fiducial for the theoretical image location, not a second sensor.
    // Every line endpoint lies in the solved plane x=v. It neither catches
    // light nor participates in picking, even when it crosses the screen.
    const imagePlane=group(scene,'theoretical-image-plane');
    imagePlane.visible=false;
    const guideBounds={real:[6,17],virtual:[-36,0]};
    const guideCorners=[[-4.17,-4.32],[-4.17,4.32],[4.17,4.32],[4.17,-4.32]];
    const guideGeometry=hold(new T.BufferGeometry().setFromPoints(guideCorners.flatMap(([y,z],i)=>{
      const [b,c]=guideCorners[(i+1)%4];return [new T.Vector3(0,y,z),new T.Vector3(0,b,c)];
    })));
    const guideArt=(label,color)=>{
      const art=blank(210,86),c=art.getContext('2d');
      c.fillStyle='#f6fcfa';c.fillRect(0,0,210,86);
      c.strokeStyle=color;c.lineWidth=6;c.strokeRect(3,3,204,80);
      c.fillStyle=color;c.font='700 53px "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
      c.textAlign='center';c.textBaseline='middle';c.fillText(label,105,45);
      return ink('#fff',{map:texture(art)});
    };
    const guides=[['real','实像面','#11675a',.54,.28],['virtual','虚像位','#654083',.24,.31]]
      .map(([kind,label,color,dashSize,gapSize])=>{
        const lines=add(imagePlane,new T.LineSegments(guideGeometry,hold(new T.LineDashedMaterial({
          color,dashSize,gapSize,depthWrite:false,transparent:true,opacity:.95,toneMapped:false
        }))));
        lines.name='fidu-'+kind;lines.computeLineDistances();lines.renderOrder=4;
        const art=guideArt(label,color);
        const tags=[-1,1].map(z=>{
          const faceLabel=face(imagePlane,2.49,1.01,art,0,4.69,4.32*z);
          faceLabel.rotation.y=z<0?PI:0;return faceLabel;
        });
        return {kind,lines,tags};
      });
    function markImage(q,wanted,view){
      // Do not drag the camera or the guide off the apparatus chasing the
      // pole at u=f. An explicit text reading still explains out-of-range
      // cases; the rear view is intentionally just the receiving surface.
      const range=guideBounds[q.kind];
      const visible=wanted&&view!=='rear'&&range&&Number.isFinite(q.v)&&q.v>=range[0]&&q.v<=range[1]&&
        q.reach!=='out-of-range';
      imagePlane.visible=!!visible;
      imagePlane.userData={physical:false,kind:q.kind,worldPosition:visible?q.v:null,showsExposure:false};
      if(!visible)return;
      imagePlane.position.x=q.v;
      for(const g of guides){g.lines.visible=g.kind===q.kind;for(const tag of g.tags)tag.visible=g.lines.visible;}
    }
    const rays=group(scene,'rays'),up=new T.Vector3(0,1,0),dir=new T.Vector3();
    const stock=spindle.attributes.position, cap=[], base=[], radial=new T.Vector3(),
      contactNormal=new T.Vector3(),capNormal=new T.Vector3(),capInverse=new T.Quaternion(),
      contactMatrix=new T.Matrix3(),objectNormal=new T.Vector3(1,0,0);
    for(let i=0;i<stock.count;i++){
      if(stock.getY(i)>.25)cap.push(i);
      else if(stock.getY(i)<-.25)base.push(i);
    }
    const paths=['#ef6221','#167ae4','#079879'].map((color,i)=>{
      const m=ink(color,{transparent:true,opacity:.93,depthWrite:false});
      const incoming=rod(rays,.046,1,m,0,0,0,'y',false),outgoing=rod(rays,.046,1,m,0,0,0,'y',false);
      for(const mesh of [incoming,outgoing]){
        mesh.geometry=hold(spindle.clone());
        mesh.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
      }
      incoming.name='incoming-'+i;outgoing.name='outgoing-'+i;
      incoming.renderOrder=outgoing.renderOrder=3;
      // Finite tubes illustrate an ideal line. When their rim is absorbed
      // earlier than the axis, keep the exact optical path as a fine line
      // from the safe tube cut to the originally solved contact point.
      const continuationGeometry=hold(new T.BufferGeometry());
      continuationGeometry.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3).setUsage(T.DynamicDrawUsage));
      const continuation=add(rays,new T.Line(continuationGeometry,hold(new T.LineBasicMaterial({
        color,transparent:true,opacity:.93,depthWrite:false}))));
      continuation.name='outgoing-axis-continuation-'+i;continuation.renderOrder=3;continuation.visible=false;
      return {incoming,outgoing,continuation,beamRadius:.046};
    });
    function span(o,a,b) {
      dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const l=dir.length();
      o.visible=l>.000001;if(!o.visible)return;
      o.scale.y=l;o.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
      o.quaternion.setFromUnitVectors(up,dir.normalize());
    }
    // 0.004 cm keeps the schematic mesh outside the orthographic depth
    // quantization band. The computed ray endpoint and image stay on the film.
    const sensorDepthMarginCm=.004;
    function trimSensorCap(o, lands) {
      const pos=o.geometry.attributes.position;
      // A perpendicular decorative cap straddles the real screen even
      // when its centreline ends there. Cut the solid on the entry side.
      const depth=o.scale.y*dir.x;
      for(const i of cap){
        let y=stock.getY(i);
        if(lands&&depth>0){
          radial.set(stock.getX(i)*o.scale.x,0,stock.getZ(i)*o.scale.z).applyQuaternion(o.quaternion);
          y-=(radial.x+sensorDepthMarginCm)/depth;
        }
        pos.setXYZ(i,stock.getX(i),y,stock.getZ(i));
      }
      capChanged(o);
    }
    function capChanged(o){
      o.geometry.attributes.position.needsUpdate=true;
      o.geometry.computeBoundingSphere();
      if(o.geometry.boundingBox)o.geometry.computeBoundingBox();
    }
    // Cut back only the part of the decorative tube that crossed the physical
    // plate. The source, impact and thin-lens centreline do not move.
    function trimContactCap(o,vertices,normal,clearance){
      const pos=o.geometry.attributes.position;
      capNormal.copy(normal).applyQuaternion(capInverse.copy(o.quaternion).invert());
      const sx=capNormal.x*o.scale.x,sy=capNormal.y*o.scale.y,sz=capNormal.z*o.scale.z;
      for(const i of vertices){
        let x=stock.getX(i),y=stock.getY(i),z=stock.getZ(i);
        const pen=clearance-x*sx-z*sz;
        if(pen>0){
          const move=Math.abs(sy)>1e-10?Math.max(-.49,Math.min(.49,pen/sy)):0;
          y+=move;
          // Near grazing, also pull the rim onto the interior half-space
          // instead of stretching a pointed cap past the middle of the tube.
          const remaining=pen-move*sy,radialNorm=sx*sx+sz*sz;
          if(remaining>1e-9&&radialNorm>1e-15){
            x+=remaining*sx/radialNorm;
            z+=remaining*sz/radialNorm;
          }
        }
        pos.setXYZ(i,x,y,z);
      }
      capChanged(o);
    }
    // Check the *entire* convex schematic beam volume against actual
    // hardware triangles, not only the centreline or its longitudinal rims.
    // This catches a neighboring fold that intersects between two rim
    // vertices, including the concave cap that a per-rim clip would form.
    const surround=[];
    sensor.traverse(o=>{if(o.isMesh&&o!==surface)surround.push(o);});
    const foldSolids=folds.children.filter(o=>o.isMesh);
    const tubeBounds=new T.Box3(),wallBounds=new T.Box3(),invTube=new T.Matrix4(),wallToTube=new T.Matrix4(),
      cutPoint=new T.Vector3(),cutN=new T.Vector3(),
      polyNormals=Array.from({length:spindle.parameters.radialSegments},(_,j)=>{
        const segments=spindle.parameters.radialSegments,t=(j+.5)*TAU/segments;
        // CylinderGeometry's ring starts at +Z; this is the exact chord
        // half-space of that 24-facet reference radius-one tube.
        return [Math.sin(t),0,Math.cos(t),Math.cos(PI/segments)];
      });
    const clip=(poly,n)=>{
      if(!poly.length)return poly;
      const out=[];
      for(let j=0;j<poly.length;j++){
        const a=poly[j],b=poly[(j+1)%poly.length],
          u=n[0]*a.x+n[1]*a.y+n[2]*a.z-n[3],v=n[0]*b.x+n[1]*b.y+n[2]*b.z-n[3];
        if(u<=1e-10)out.push(a);
        if((u<=1e-10)!==(v<=1e-10))out.push(a.clone().lerp(b,u/(u-v)));
      }
      return out;
    };
    function trimOccludedTube(o,continuation,q,normal,end,landed){
      continuation.visible=false;continuation.userData={idealAxis:true,absorbedIllustrativeRim:false};
      o.updateWorldMatrix(true,false);
      tubeBounds.setFromObject(o,true);invTube.copy(o.matrixWorld).invert();
      // Both complete convex tube bounds fit within the smallest inner
      // pleat in the common case; no visit to the triangles is necessary.
      const wallCandidates=[];
      if(tubeBounds.min.y<=-(half+.055)+1e-7||tubeBounds.min.z<=-(half+.055)+1e-7){
        folds.updateWorldMatrix(true,true);wallCandidates.push(...foldSolids);
      }
      // The original finite sensor opening is clear. Reject its rear
      // surround if the complete tube is entirely inside that square.
      if(tubeBounds.max.x>=q.s-.75&&Math.max(Math.abs(tubeBounds.min.y),Math.abs(tubeBounds.max.y),
        Math.abs(tubeBounds.min.z),Math.abs(tubeBounds.max.z))>=half-.005)wallCandidates.push(...surround);
      if(!wallCandidates.length)return false;
      const plane=normal.lengthSq()>0?normal:landed?cutN.set(-1,0,0):null,
        planes=[...polyNormals,[0,1,0,.5],[0,-1,0,.5]];
      if(plane){
        // The original end/contact trim is a rear half-space in local
        // coordinates. Intersect with it so a valid existing end cap
        // is never mistaken for penetration of the illustrative tube.
        cutPoint.copy(plane).applyQuaternion(capInverse.copy(o.quaternion).invert()).multiply(o.scale);
        planes.push([-cutPoint.x,-cutPoint.y,-cutPoint.z,
          plane.dot(o.position)-plane.x*end[0]-plane.y*end[1]-plane.z*end[2]-sensorDepthMarginCm]);
      }
      let first=Infinity;
      for(const wall of wallCandidates){
        if(!wall.geometry.boundingBox)wall.geometry.computeBoundingBox();
        wallBounds.copy(wall.geometry.boundingBox).applyMatrix4(wall.matrixWorld);
        if(!wallBounds.intersectsBox(tubeBounds))continue;
        wallToTube.multiplyMatrices(invTube,wall.matrixWorld);
        const p=wall.geometry.attributes.position,index=wall.geometry.index,
          points=Array.from({length:p.count},(_,j)=>new T.Vector3().fromBufferAttribute(p,j).applyMatrix4(wallToTube)),
          count=index?.count??p.count;
        for(let j=0;j<count;j+=3){
          const a=points[index?index.getX(j):j],b=points[index?index.getX(j+1):j+1],c=points[index?index.getX(j+2):j+2];
          if(Math.min(a.x,b.x,c.x)>1||Math.max(a.x,b.x,c.x)<-1||Math.min(a.z,b.z,c.z)>1||
            Math.max(a.z,b.z,c.z)<-1||Math.min(a.y,b.y,c.y)>.5||Math.max(a.y,b.y,c.y)<-.5)continue;
          let poly=[a,b,c];for(const n of planes){poly=clip(poly,n);if(!poly.length)break;}
          for(const point of poly)first=Math.min(first,point.y);
        }
      }
      if(!Number.isFinite(first))return false;
      // The remaining finite cylinder is a convex subset of the original
      // volume. A uniform section cut before the FIRST intersecting solid
      // cannot bridge the concavity of two adjoining folds.
      const p=o.geometry.attributes.position;
      let safe=first-sensorDepthMarginCm/o.scale.y;
      for(const j of cap)safe=Math.min(safe,p.getY(j));
      // Reset a regular finite cross-section only when it is also inside
      // the original contact half-space, including near-grazing cuts.
      if(plane){
        const n=planes[planes.length-1];
        for(const j of cap){
          const k=n[3]-n[0]*stock.getX(j)-n[2]*stock.getZ(j);
          if(n[1]>1e-10)safe=Math.min(safe,k/n[1]);
          else if(n[1]*safe>k+1e-10)safe=-.5;
        }
      }
      safe=Math.max(-.5,safe);
      if(safe<=-.499999)o.visible=false;
      for(const j of cap)p.setXYZ(j,stock.getX(j),safe,stock.getZ(j));
      capChanged(o);
      cutPoint.set(0,safe,0).multiply(o.scale).applyQuaternion(o.quaternion).add(o.position);
      const actual=continuation.geometry.attributes.position;
      actual.setXYZ(0,cutPoint.x,cutPoint.y,cutPoint.z);actual.setXYZ(1,...end);
      actual.needsUpdate=true;continuation.geometry.computeBoundingSphere();
      continuation.userData={idealAxis:true,absorbedIllustrativeRim:true,endpoint:end.slice()};
      continuation.visible=true;
      return true;
    }
    const surroundCast=new T.Raycaster(), rayOrigin=new T.Vector3(), rayDirection=new T.Vector3();
    function trace(q,a) {
      sensor.updateWorldMatrix(true,true);
      // The amber dot is the same point present in the ground-glass
      // projection. A central and two off-centre sample rays mark the
      // pupil, not three separate apparent points or exposure measurements.
      const {y,z}=root.CameraTransferCore?.targetMark??{y:1.26,z:1.30}, bellowsSpan=q.s-bellowsGap,
        yCore=root.CameraTransferCore?.project(q,y),zCore=root.CameraTransferCore?.project(q,z);
      const slope=(height,at,snap)=>{
        // Thin-lens slope is affine across each meridian. Interpolate the
        // Core's exact axial/rim readings for this off-axis sampled pupil.
        if(snap?.ok&&snap.rays?.length===3){
          const [lo,center,hi]=snap.rays;
          return center.transmittedSlope+(at/a)*(hi.transmittedSlope-lo.transmittedSlope)*.50;
        }
        return (at-height)/q.u-at/q.f; // compatibility with the old classroom snapshot
      };
      paths.forEach((path,i)=>{
        const {incoming,outgoing,continuation,beamRadius}=path;
        const p=a/defaultA,ay=[.91,0,-.91][i]*p,az=[-.39,0,.39][i]*p;
        span(incoming,[-q.u,y,z],[0,ay,az]);
        trimContactCap(incoming,base,objectNormal,sensorDepthMarginCm);
        const sy=slope(y,ay,yCore),sz=slope(z,az,zCore);
        let stop=q.s, kind='open-cutaway-end';
        contactNormal.set(0,0,0);
        for(let j=0;j<2*N;j++){
          const ia=bellowsStart+bellowsSpan*j/(2*N),ib=bellowsStart+bellowsSpan*(j+1)/(2*N),
            ra=pleatRadius(j),dr=(pleatRadius(j+1)-ra)/(ib-ia);
          for(const [k,p0,v0,p1,v1] of [['bottom',ay,sy,az,sz],['back',az,sz,ay,sy]]){
            if(v0+dr >= -1e-10)continue; // no crossing from the inside
            const t=(-ra+dr*ia-p0)/(v0+dr);
            if(t<ia-1e-9||t>ib+1e-9||t>=stop)continue;
            const w=p1+v1*t,r=ra+dr*(t-ia);
            if(Math.abs(w)<=r+1e-9){
              stop=t;kind='physical-bellows-'+k;
              contactNormal.set(dr,k==='bottom'?1:0,k==='back'?1:0).normalize();
            }
          }
        }
        // An outside-window ray may meet the solid rear carriage instead
        // of ending in the cutaway's empty space. Never draw through it.
        rayOrigin.set(0,ay,az);rayDirection.set(1,sy,sz);
        surroundCast.set(rayOrigin,rayDirection.normalize());
        surroundCast.near=1e-7;surroundCast.far=stop*Math.hypot(1,sy,sz);
        const blocked=surroundCast.intersectObjects(surround,false)[0];
        if(blocked){
          stop=blocked.point.x;kind='physical-sensor-surround';
          contactNormal.set(0,0,0);
          if(blocked.face){
            contactNormal.copy(blocked.face.normal).applyNormalMatrix(contactMatrix.getNormalMatrix(blocked.object.matrixWorld));
            if(contactNormal.dot(rayDirection)>0)contactNormal.negate();
          }
        }
        const by=ay+stop*sy,bz=az+stop*sz;
        if(kind==='open-cutaway-end'&&Math.abs(by)<=half&&Math.abs(bz)<=half)kind='actual-sensor';
        span(outgoing,[0,ay,az],[stop,by,bz]);const hasOutput=outgoing.visible;
        if(contactNormal.lengthSq()>0)trimContactCap(outgoing,cap,contactNormal,sensorDepthMarginCm);
        else trimSensorCap(outgoing,kind==='actual-sensor');
        path.continues=hasOutput&&trimOccludedTube(outgoing,continuation,q,contactNormal,[stop,by,bz],kind==='actual-sensor');
        outgoing.userData={endKind:kind,focusCm:q.f,pupilRadius:a,sourcePupil:[0,ay,az],direction:[1,sy,sz]};
        // From the straight rear camera the Y/Z projection is orthogonal.
        // If each end (with a tube-radius guard) is within the opaque window,
        // convexity means the whole tube is behind that window. Do not hand
        // physically occluded overlays to the transparent render pass.
        path.inputBehindWindow=Math.max(Math.abs(y),Math.abs(z),Math.abs(ay),Math.abs(az))+beamRadius<half;
        path.outputBehindWindow=Math.max(Math.abs(ay),Math.abs(az),Math.abs(by),Math.abs(bz))+beamRadius<half;
        path.inputHasLength=incoming.visible; path.outputHasLength=hasOutput;path.finiteVisible=outgoing.visible;
      });
    }
    const tmp=new T.Vector3(),caster=new T.Raycaster(),cursor=new T.Vector2();
    let width=1,height=1,dpr=0,dead=false,moving=false,painted=false,lastBody='',lastRevision,lastTargetKind='r',activeView='orbit',current=null;
    const axisDirection=new T.Vector3(),physicalRayPoint=new T.Vector3();
    function project(x,y=0,z=0) {
      tmp.set(x,y,z).project(eye);
      return [(tmp.x+1)*width/2,(1-tmp.y)*height/2];
    }
    const rect=()=>canvas.getBoundingClientRect?.()||{left:0,top:0,width,height};
    function railStep(){
      const p=project(0),b=project(1),r=rect(),dx=(b[0]-p[0])*r.width/width,dy=(b[1]-p[1])*r.height/height;
      return {dx,dy,d:dx*dx+dy*dy};
    }
    function canDrag(){
      if(dead||!painted||activeView==='rear'||activeView==='top'||activeView==='bottom')return false;
      eye.getWorldDirection(axisDirection);
      return Math.abs(axisDirection.x)<.987&&Math.abs(axisDirection.y)<.982&&railStep().d>=.32;
    }
    function railDelta(x0,y0,x1,y1) {
      if(![x0,y0,x1,y1].every(Number.isFinite)||!canDrag())return null;
      const {dx,dy,d}=railStep();
      return ((x1-x0)*dx+(y1-y0)*dy)/d;
    }
    // The inlaid rail markers are passive metal, not a through-grab for a
    // subject or sensor carriage visually hidden by the plaque.
    const selectables=[subject,sensor,standard,folds,rail,track,marks];
    function pick(x,y) {
      if(!canDrag()||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const r=rect();if(!r.width||!r.height)return null;
      cursor.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      if(Math.abs(cursor.x)>1||Math.abs(cursor.y)>1)return null;
      caster.setFromCamera(cursor,eye);
      const hit=caster.intersectObjects(selectables,true).find(hit=>{
        for(let o=hit.object;o;o=o.parent) if(o.visible===false)return false;
        const material=Array.isArray(hit.object.material)?hit.object.material[hit.face?.materialIndex||0]:hit.object.material;
        return !material?.transparent;
      });
      // Raycaster may miss the shared diagonal of two coplanar triangles.
      // Check only the mathematical plane of the real glass, with its exact
      // square edges and all nearer rendered blockers still accountable.
      if(current&&Math.abs(caster.ray.direction.x)>.045){
        const t=(current.s-caster.ray.origin.x)/caster.ray.direction.x;
        if(t>=0&&(!hit||t<hit.distance+1e-7)){
          caster.ray.at(t,physicalRayPoint);
          if(Math.abs(physicalRayPoint.y)<=half&&Math.abs(physicalRayPoint.z)<=half)return 's';
        }
      }
      for(let e=hit?.object;e;e=e.parent) {
        if(e===subject)return 'u';
        if(e===sensor)return 's';
      }
      return null;
    }
    function frame(q,rig,view,resized=false,theory=false){
      // A drag leases a fixed projection: changing the specimen/paste
      // won't repaint the fiducial ruler underneath the pointer.
      if(moving&&!resized)return;
      if(view==='pupil'){
        // Inspection eye in the real gap between the card (u >= 3 cm)
        // and the front bezel (x >= -1.36 cm). Picking uses this same
        // orthographic eye; do not hide the target or bypass occlusion.
        const span=4.62,px=Math.min(width,height)/(2*span);
        eye.position.set(-1.9,0,0);eye.up.set(0,1,0);eye.lookAt(0,0,0);
        eye.left=-width/(2*px);eye.right=-eye.left;
        eye.bottom=-height/(2*px);eye.top=-eye.bottom;
        eye.updateMatrixWorld(true);eye.updateProjectionMatrix();
        ground.visible=false;return;
      }
      const side=view==='side',rear=view==='rear',top=view==='top',bottom=view==='bottom',
        conf=rear?{azimuth:90,elevation:0}:side?{azimuth:0,elevation:0}:top?{azimuth:0,elevation:90}:
          bottom?{azimuth:0,elevation:-90}:rig,
        shot=orbit.pose(conf,[0,0,0],86);
      eye.position.fromArray(shot.position);eye.up.fromArray(shot.up);
      eye.lookAt(0,0,0);eye.updateMatrixWorld(true);
      ground.visible=eye.position.y>=0;
      let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
      const include=(a,b,lo,hi,d,weight=1)=>{
        let ex0=Infinity,ey0=Infinity,ex1=-Infinity,ey1=-Infinity;
        for(const x of [a,b])for(const y of [lo,hi])for(const z of [-d,d]) {
          tmp.set(x,y,z).applyMatrix4(eye.matrixWorldInverse);
          if(weight===1){x0=Math.min(x0,tmp.x);x1=Math.max(x1,tmp.x);y0=Math.min(y0,tmp.y);y1=Math.max(y1,tmp.y);}
          else{
            // Repeated corners must not repeatedly consume the same margin.
            ex0=Math.min(ex0,tmp.x);ex1=Math.max(ex1,tmp.x);ey0=Math.min(ey0,tmp.y);ey1=Math.max(ey1,tmp.y);
          }
        }
        if(weight<1){x0+=weight*Math.min(0,ex0-x0);x1+=weight*Math.max(0,ex1-x1);y0+=weight*Math.min(0,ey0-y0);y1+=weight*Math.max(0,ey1-y1);}
      };
      if(rear) include(q.s-.45,q.s+.68,-4.45,4.78,4.95);
      else {
        include(-q.u-1.08,q.s+1.0,floorY,-4.82,1.55);
        include(-q.u-.40,-q.u+.065,-2.31,2.05,2.07);
        include(-1.36,.64,-4.91,4.58,4.01);
        include(q.s-.45,q.s+.72,-4.91,4.72,4.96);
        include(.352,q.s,-4.26,3.87,3.99);
        if(marks.visible)for(const mark of foci) {
          const x=mark.position.x;
          // Bound the actual three-part assembly rather than fitting the
          // former flat sticker. Leave the optical path and other fit modes intact.
          include(x-.365,x+.365,-6.682,-6.564,3.262);
          include(x-.334,x+.334,-6.631,-5.56,3.239);
          include(x-.472,x+.472,-5.783,-4.317,3.237);
        }
        // Keep the optical apparatus close in orbit, but an underside/top
        // inspection (or opting into rail fit) actually shows both feet.
        const full=rig.fitRail===true?1:Math.max(0,Math.min(1,(Math.abs(eye.position.y)/86-.92)/.08));
        include((-q.u-1.08)*(1-full)-37.54*full,(q.s+1.0)*(1-full)+18.47*full,floorY,-5.47,1.48);
        const range=guideBounds[q.kind];
        if(theory&&range&&Number.isFinite(q.v)){
          // The exact physics gate still hides off-bench marks immediately.
          // Only the camera's padding continues briefly past each stop;
          // crossing it must never move the unchanged receiving surface.
          const edge=Math.min(range[1],Math.max(range[0],q.v)),outside=Math.abs(q.v-edge),t=Math.max(0,1-outside/8);
          if(t>0)include(edge-1.25,edge+1.25,-4.18,5.20,4.33,t*t*(3-2*t));
        }
      }
      const aspect=width/height,zoom=side||rear||top||bottom?1:Math.max(.72,Math.min(3.2,Number(rig.zoom)||1));
      let radius=Math.max((x1-x0+(rear?.85:2.37))/(2*aspect),(y1-y0+(rear?.85:1.95))/2)/zoom;
      let mx=(x0+x1)/2,my=(y0+y1)/2;
      const focus=view==='orbit'?rig.railFocus:null;
      if(focus&&Number.isFinite(focus.scale)&&focus.point?.length===3&&focus.point.every(Number.isFinite)){
        // Read the original ruler at its actual world contact. Orthographic
        // projection changes only; no scaled or duplicated instrument.
        tmp.fromArray(focus.point).applyMatrix4(eye.matrixWorldInverse);
        radius=Math.max(focus.scale*rect().width/(2*aspect),1.55);
        const remaining=Math.max(0,Math.min(1,Math.log(focus.scale/focus.minScale)/Math.log(focus.startScale/focus.minScale)));
        mx=tmp.x-focus.anchorX*remaining*radius*aspect;my=tmp.y-focus.anchorY*remaining*radius;
      }
      eye.left=mx-radius*aspect;eye.right=mx+radius*aspect;eye.top=my+radius;eye.bottom=my-radius;
      eye.updateProjectionMatrix();
    }
    let dialFrame=null,observationFrame=null,shutterFrame=null;
    const sameBox=(a,b)=>a&&b&&a.left===b.left&&a.top===b.top&&a.width===b.width&&a.height===b.height;
    // The immutable observation token belongs to a genuinely submitted
    // receiver frame. The instrument hand may retain its older calibrated
    // camera lease across a drag; a new photograph must not reuse it.
    function hasPresented(q,revision,view,targetKind=lastTargetKind){
      const p=observationFrame,gl=renderer.getContext?.(),r=rect();
      return !!(p&&!dead&&painted&&p.dial===dialFrame&&p.dial.q===q&&current===q&&p.q===q&&p.revision===revision&&p.targetKind===targetKind&&
        p.view===view&&activeView===view&&p.frame===renderer.info?.render?.frame&&p.gl===gl&&gl?.canvas===canvas&&
        gl.isContextLost?.()===false&&gl.drawingBufferWidth>1&&gl.drawingBufferHeight>1&&
        p.dpr===(root.devicePixelRatio||1)&&!canvas.hidden&&!canvas.ownerDocument?.hidden&&!root.document?.hidden&&
        r.width>28&&r.height>28&&sameBox(r,p.dial.box)&&p.dial.eye.matrixWorld.equals(eye.matrixWorld)&&
        p.dial.eye.projectionMatrix.equals(eye.projectionMatrix));
    }
    function railFocusAt(q,revision,x,y){
      if(activeView!=='orbit'||!hasPresented(q,revision,'orbit')||moving||![x,y].every(Number.isFinite))return null;
      const r=rect();if(x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return null;
      const ray=new T.Raycaster();
      ray.setFromCamera({x:(x-r.left)/r.width*2-1,y:1-(y-r.top)/r.height*2},eye);ray.near=eye.near;ray.far=eye.far;
      const hit=ray.intersectObject(scene,true).find(h=>{
        for(let o=h.object;o;o=o.parent)if(!o.visible)return false;
        const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex||0]:h.object.material;
        return h.object.isMesh&&m?.visible!==false&&m?.colorWrite!==false&&m?.depthWrite!==false&&!m?.transparent;
      });
      if(!hit||!rulerFaces.includes(hit.object)&&!['camera-rider-index-front','camera-rider-index-rear'].includes(hit.object.name))return null;
      const scale=(eye.right-eye.left)/r.width,minScale=7.4/345;
      if(!(scale>Math.max(minScale,3.1/r.height)))return null;
      return {point:hit.point.toArray(),scale,startScale:scale,minScale,anchorX:(x-r.left)/r.width*2-1,anchorY:1-(y-r.top)/r.height*2};
    }
    function railGrip(q,x,y){
      // A carriage contact is leased from the same actually submitted
      // projection as the aperture and shutter. The camera stays fixed
      // while the physical specimen moves; its current solution may change.
      const t=dialFrame,dprAt=root.devicePixelRatio||1;
      if(!t||t.q!==q||current!==q)return null;
      const valid=()=>!dead&&painted&&dialFrame===t&&!canvas.hidden&&!canvas.ownerDocument?.hidden&&
        sameBox(rect(),t.box)&&dprAt===(root.devicePixelRatio||1)&&t.eye.matrixWorld.equals(eye.matrixWorld)&&
        t.eye.projectionMatrix.equals(eye.projectionMatrix)&&t.gl===renderer.getContext?.()&&
        t.gl.isContextLost?.()===false&&canDrag();
      if(!valid())return null;
      const key=pick(x,y);
      if(key!=='u'&&key!=='s')return null;
      return {key,valid,
        delta(x0,y0,x1,y1){return valid()&&moving?railDelta(x0,y0,x1,y1):null;},
        acquire(){if(moving||!valid()||t.q!==q||current!==q)return false;moving=true;return true;},
        release(){moving=false;}};
    }
    const apertureMeshes=[band,thumb,insert,bridge,tabTip];
    function apertureGrip(q,x,y){
      const t=dialFrame;if(!t||t.q!==q||current!==q||(activeView!=='orbit'&&activeView!=='pupil'))return null;
      const ray=new T.Raycaster(),v=new T.Vector3(),box=t.box;
      let held=null;
      const validFrame=()=>!dead&&painted&&dialFrame===t&&t.q===current&&!canvas.hidden&&!canvas.ownerDocument?.hidden&&sameBox(rect(),box)&&t.eye.matrixWorld.equals(eye.matrixWorld)&&t.eye.projectionMatrix.equals(eye.projectionMatrix)&&
        t.gl===renderer.getContext?.()&&t.gl.isContextLost?.()===false?currentShutter(t):null;
      // Follow the same original physical piece on every submitted frame.
      // Its world transform may legitimately rotate with the pupil preview;
      // another rotor piece or the rest of the painted bench cannot sign it.
      const valid=()=>!!held&&drawnShutter(validFrame(),held);
      function aim(u,w){if(!(held?valid():validFrame())||!Number.isFinite(u)||!Number.isFinite(w)||u<box.left||w<box.top||u>box.left+box.width||w>box.top+box.height)return false;
        ray.setFromCamera({x:(u-box.left)/box.width*2-1,y:1-(w-box.top)/box.height*2},t.eye);
        ray.near=t.eye.near;ray.far=t.eye.far;return true;}
      if(!aim(x,y)||Math.abs(ray.ray.direction.x)<.27)return null;
      const hit=ray.intersectObject(scene,true).find(h=>{for(let n=h.object;n;n=n.parent)if(!n.visible)return false;
        const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex||0]:h.object.material;return m?.visible!==false&&!m?.transparent;});
      let o=hit?.object;while(o&&o!==rotor)o=o.parent;
      // The authored foremost object wins the ray even if its draw is
      // missing; do not pick through an omitted thumb to material behind it.
      if(!o||!apertureMeshes.includes(hit.object)||!drawnShutter(validFrame(),hit.object,hit))return null;
      held=hit.object;
      const sensorAt=(q.s-ray.ray.origin.x)/ray.ray.direction.x;if(sensorAt>=0&&sensorAt<hit.distance-.00001){
        ray.ray.at(sensorAt,v);if(Math.abs(v.y)<=half&&Math.abs(v.z)<=half)return null;
      }
      const px=hit.point.x,R=Math.hypot(hit.point.y,hit.point.z);
      const at=(u,w)=>{if(!aim(u,w))return null;const d=(px-ray.ray.origin.x)/ray.ray.direction.x;if(!(d>0))return null;
        ray.ray.at(d,v);const r=Math.hypot(v.y,v.z);return r>R*.54&&r<R*1.52?Math.atan2(v.z,v.y):null;};
      const first=at(x,y);return first===null?null:{valid,at,first,cmPerRadian:.1/ringStep,acquire(){if(!valid()||moving)return false;moving=true;return true;},release(){moving=false;}};
    }
    // The physical release and aperture share a main-pass surface receipt.
    // A successful scene frame or visible sensor bitmap cannot authorize an
    // omitted button or rotor piece. Preserve separate first-ray ownership.
    const targetFaces=[targetFront,active];
    const shutterMeshes=[releaseCap,plunger],instrumentMeshes=[...shutterMeshes,...apertureMeshes,...targetFaces],shutterFields=['visible','colorWrite','opacity','side','transparent','depthTest','depthWrite'];
    const shutterSurface=mesh=>{
      const g=mesh.geometry,m=mesh.material;
      return {g,m,world:mesh.matrixWorld.clone(),layers:mesh.layers.mask,size:g.index?.count??g.attributes.position?.count??0,
        position:g.attributes.position?.version,index:g.index?.version,start:g.drawRange.start,count:g.drawRange.count,
        fields:shutterFields.map(k=>m[k])};
    };
    function sameShutter(saved,mesh){
      const g=mesh.geometry,m=mesh.material;
      return !!(saved&&saved.g===g&&saved.m===m&&saved.world.equals(mesh.matrixWorld)&&saved.layers===mesh.layers.mask&&
        saved.position===g.attributes.position?.version&&saved.index===g.index?.version&&
        saved.size===(g.index?.count??g.attributes.position?.count??0)&&saved.start===g.drawRange.start&&saved.count===g.drawRange.count&&
        shutterFields.every((k,i)=>Object.is(saved.fields[i],m[k])));
    }
    const shutterEye=()=>({world:eye.matrixWorld.clone(),projection:eye.projectionMatrix.clone(),layers:eye.layers.mask});
    const sameShutterEye=f=>f.world.equals(eye.matrixWorld)&&f.projection.equals(eye.projectionMatrix)&&f.layers===eye.layers.mask;
    const shutterMainPass=()=>!renderer.getRenderTarget?.()&&!renderer.getScissorTest?.();
    // Only restore a method while we own its exact descriptor. A later
    // hook may return the saved wrapper after this frame has finished.
    const retiredMasks=new WeakMap();
    const ownMask=gl=>Object.getOwnPropertyDescriptor(gl,'colorMask');
    const sameMask=(a,b)=>a===b||!!(a&&b&&'value' in a&&'value' in b&&a.value===b.value&&
      a.configurable===b.configurable&&a.enumerable===b.enumerable&&a.writable===b.writable);
    function maskOwner(gl){
      if(!gl)return null;
      const stale=retiredMasks.get(ownMask(gl)?.value);
      if(stale&&!stale())return null;
      const prior=ownMask(gl);
      if(prior&&!('value' in prior))return null;
      const write=gl.colorMask;
      return {prior,write,current:()=>sameMask(ownMask(gl),prior)&&gl.colorMask===write};
    }
    function observeMask(gl,owner){
      const {prior,write}=owner;
      if(typeof write!=='function')return ()=>!('colorMask' in gl);
      let masked=false;
      function watch(r,g,b,a){
        if(this===gl&&!(r&&g&&b&&a))masked=true;
        return write.apply(this,arguments);
      }
      const installed=prior?{...prior,value:watch}:{value:watch,configurable:true,writable:true,enumerable:false};
      if(!Reflect.defineProperty(gl,'colorMask',installed))return ()=>false;
      function release(){
        if(!sameMask(ownMask(gl),installed))return false;
        return prior?Reflect.defineProperty(gl,'colorMask',prior):Reflect.deleteProperty(gl,'colorMask');
      }
      return ()=>{
        if(!release()){retiredMasks.set(watch,release);return false;}
        return !masked;
      };
    }
    // Count actual ordinary primitive entry points within this exact target
    // direct call. The mask may already be false before the direct method
    // starts, and may be restored before it returns.
    const primitiveNames=['drawArrays','drawElements'],retiredPrimitives=new WeakMap();
    function primitiveOwner(gl,name){
      if(!gl)return null;
      const own=()=>Object.getOwnPropertyDescriptor(gl,name);
      const stale=retiredPrimitives.get(own()?.value);
      if(stale&&!stale())return null;
      const prior=own(),write=gl[name];
      if(prior&&!('value' in prior)||typeof write!=='function')return null;
      return {name,prior,write,current:()=>sameMask(own(),prior)&&gl[name]===write};
    }
    function observePrimitives(gl,owners,inspect){
      let calls=0,completed=0,bad=false;
      const borrowed=[];
      function close(){
        let restored=true;
        for(const entry of borrowed.slice().reverse()){
          if(!entry.release()){
            retiredPrimitives.set(entry.watch,entry.release);
            restored=false;
          }
        }
        return restored&&!bad&&calls===1&&completed===1;
      }
      try{
        for(const {name,prior,write,current} of owners){
          if(!current())throw Error('primitive owner changed');
          function watch(...args){
            calls++;
            try{if(!inspect(name,this,args))bad=true;}catch(_){bad=true;}
            try{const result=Reflect.apply(write,this,args);completed++;return result;}
            catch(error){bad=true;throw error;}
          }
          const installed=prior?{...prior,value:watch}:{value:watch,configurable:true,writable:true,enumerable:false};
          const release=()=>{
            try{
              if(!sameMask(Object.getOwnPropertyDescriptor(gl,name),installed))return false;
              return (prior?Reflect.defineProperty(gl,name,prior):Reflect.deleteProperty(gl,name))&&current();
            }catch(_){return false;}
          };
          if(!Reflect.defineProperty(gl,name,installed))throw Error('primitive observer not installed');
          borrowed.push({watch,release});
          if(!sameMask(Object.getOwnPropertyDescriptor(gl,name),installed)||gl[name]!==watch)
            throw Error('primitive observer changed');
        }
      }catch(_){bad=true;}
      return close;
    }
    function drawShutter(){
      scene.updateMatrixWorld(true);eye.updateMatrixWorld(true);
      const frame={camera:shutterEye(),surfaces:new Map(instrumentMeshes.map(m=>[m,shutterSurface(m)])),drawn:new Map()};
      const before=scene.onBeforeRender,after=scene.onAfterRender,direct=renderer.renderBufferDirect,previous=new Map();
      // Object callbacks also surround skipped or partial renderBufferDirect
      // calls. Attribute the actual renderer counters to the direct call
      // for this exact physical mesh, and inspect the GL mask before the
      // next material can change it, rather than inferring a draw from a
      // successful scene or a callback alone.
      if(typeof direct!=='function'){renderer.render(scene,eye);return null;}
      const active=new Map(),tainted=new Set(),gl=renderer.getContext?.();
      frame.mask=maskOwner(gl);
      frame.primitives=primitiveNames.map(name=>primitiveOwner(gl,name));
      const stats=()=>{const t=renderer.info?.render;return t&&Number.isSafeInteger(t.frame)&&Number.isSafeInteger(t.calls)&&Number.isFinite(t.triangles)?
        [t.frame,t.calls,t.triangles]:null;};
      const sameStats=(a,b)=>!!(a&&b&&a.every((n,i)=>n===b[i]));
      const colorMask=()=>{try{const m=gl?.getParameter?.(gl.COLOR_WRITEMASK);
        return m?.length===4&&[0,1,2,3].every(i=>m[i]===true);}catch(_){return false;}};
      let open=false,done=false,invalid=false;
      const main=(owner,s,c)=>open&&!invalid&&owner===renderer&&s===scene&&c===eye&&shutterMainPass()&&sameShutterEye(frame.camera)&&
        gl===renderer.getContext?.()&&gl?.isContextLost?.()===false;
      const complete=(mesh,g,m,group,saved)=>sameShutter(saved,mesh)&&g===saved.g&&m===saved.m&&group===null&&
        m.visible&&m.colorWrite&&m.opacity>0&&g.drawRange.start===0&&g.drawRange.count>=saved.size&&
        Number.isInteger(saved.size)&&saved.size>=3&&saved.size%3===0;
      const reject=mesh=>{tainted.add(mesh);active.delete(mesh);frame.drawn.delete(mesh);};
      scene.onBeforeRender=function(owner,s,c,target){
        before?.apply(this,arguments);
        if(open||done||owner!==renderer||s!==scene||c!==eye||target!==null||!shutterMainPass()||!sameShutterEye(frame.camera))invalid=true;
        open=true;
      };
      scene.onAfterRender=function(owner,s,c){
        done=open&&!invalid&&owner===renderer&&s===scene&&c===eye&&shutterMainPass()&&sameShutterEye(frame.camera);open=false;
        after?.apply(this,arguments);
      };
      renderer.renderBufferDirect=function(c,s,g,m,mesh,group){
        const hold=active.get(mesh);
        if(!hold)return direct.apply(this,arguments);
        const saved=frame.surfaces.get(mesh),entry=stats();
        const belongs=main(this,s,c)&&complete(mesh,g,m,group,saved)&&sameStats(hold.before,entry)&&!hold.direct;
        const primitiveCurrent=()=>frame.primitives.every(o=>o?.current());
        if(!frame.mask?.current()||!primitiveCurrent()){invalid=true;return direct.apply(this,arguments);}
        const finish=observeMask(gl,frame.mask);
        const finishPrimitive=observePrimitives(gl,frame.primitives,(name,self,args)=>{
          if(!belongs||self!==gl||!main(this,s,c)||!complete(mesh,g,m,group,saved)||!colorMask())return false;
          const vp=gl.getParameter(gl.VIEWPORT),width=gl.drawingBufferWidth,height=gl.drawingBufferHeight;
          if(gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||!vp||vp.length!==4||
             vp[0]!==0||vp[1]!==0||vp[2]!==width||vp[3]!==height)return false;
          if(gl.isEnabled(gl.SCISSOR_TEST)){
            const box=gl.getParameter(gl.SCISSOR_BOX);
            if(!box||box.length!==4||box[0]>0||box[1]>0||
               box[0]+box[2]<width||box[1]+box[3]<height)return false;
          }
          if(args[0]!==gl.TRIANGLES)return false;
          if(!g.index)return name==='drawArrays'&&args.length===3&&args[1]===0&&args[2]===saved.size;
          const type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[g.index.array.BYTES_PER_ELEMENT];
          return name==='drawElements'&&args.length===4&&args[1]===saved.size&&type!==undefined&&args[2]===type&&args[3]===0;
        });
        let result,channelsOK,primitiveOK;
        try{result=direct.apply(this,arguments);}
        finally{
          primitiveOK=finishPrimitive();
          channelsOK=finish();
          if(!frame.mask.current()||!primitiveCurrent())invalid=true;
        }
        if(hold){
          const exit=stats();
          // Do not let another equally large scene draw fill a missing
          // target: the exact original mesh/geometry/material direct call
          // must submit a single complete triangle draw itself.
          if(!channelsOK||!primitiveOK||!belongs||!main(this,s,c)||!complete(mesh,g,m,group,saved)||!exit||
             exit[0]!==entry[0]||exit[1]-entry[1]!==1||exit[2]-entry[2]!==saved.size/3||!colorMask())reject(mesh);
          else hold.direct=exit;
        }
        return result;
      };
      for(const mesh of instrumentMeshes){
        const first=mesh.onBeforeRender,last=mesh.onAfterRender;previous.set(mesh,[first,last]);
        mesh.onBeforeRender=function(owner,s,c,g,m,group){
          first?.apply(this,arguments);
          const saved=frame.surfaces.get(mesh),entry=stats();
          if(this!==mesh||!main(owner,s,c)||!complete(mesh,g,m,group,saved)||!entry||tainted.has(mesh)||active.has(mesh)||frame.drawn.has(mesh))
            reject(mesh);
          else active.set(mesh,{before:entry,direct:null});
        };
        mesh.onAfterRender=function(owner,s,c,g,m,group){
          const hold=active.get(mesh),saved=frame.surfaces.get(mesh);
          const ok=this===mesh&&main(owner,s,c)&&!tainted.has(mesh)&&hold?.direct&&sameStats(hold.direct,stats())&&complete(mesh,g,m,group,saved);
          active.delete(mesh);
          last?.apply(this,arguments);
          if(ok&&main(owner,s,c)&&complete(mesh,g,m,group,saved))frame.drawn.set(mesh,saved.size);
          else reject(mesh);
        };
      }
      try{renderer.render(scene,eye);}finally{
        renderer.renderBufferDirect=direct;scene.onBeforeRender=before;scene.onAfterRender=after;
        for(const [mesh,pair] of previous){mesh.onBeforeRender=pair[0];mesh.onAfterRender=pair[1];}
      }
      return done&&!invalid&&sameShutterEye(frame.camera)?frame:null;
    }
    function currentShutter(t){
      const f=shutterFrame,p=observationFrame,gl=renderer.getContext?.();
      return f&&p&&p.dial===t&&f.dial===t&&f.frame===p.frame&&f.frame===renderer.info?.render?.frame&&
        f.gl===gl&&gl?.isContextLost?.()===false&&f.buffer[0]===gl.drawingBufferWidth&&f.buffer[1]===gl.drawingBufferHeight&&
        f.dpr===(root.devicePixelRatio||1)&&sameShutterEye(f.draw.camera)&&shutterMainPass()&&f.draw.mask?.current()&&
        f.draw.primitives?.every(o=>o?.current())?f:null;
    }
    function drawnShutter(f,mesh,hit){
      const size=f?.draw.drawn.get(mesh);
      if(!size||!sameShutter(f.draw.surfaces.get(mesh),mesh))return false;
      for(let n=mesh;n;n=n.parent)if(!n.visible)return false;
      if(!hit)return true;
      const face=hit.faceIndex*3;return Number.isInteger(hit.faceIndex)&&face>=0&&face+3<=size;
    }
    // Open the existing material selector only from the actual printed target.
    // The same main-pass surface receipt must prove the visible face itself.
    function targetAt(q,revision,targetKind,x,y){
      const t=dialFrame,f=currentShutter(t),box=t?.box;
      if(!f||!hasPresented(q,revision,activeView,targetKind)||!Number.isFinite(x)||!Number.isFinite(y)||
         x<box.left||x>box.left+box.width||y<box.top||y>box.top+box.height)return null;
      const ray=new T.Raycaster();
      ray.setFromCamera({x:(x-box.left)/box.width*2-1,y:1-(y-box.top)/box.height*2},t.eye);
      ray.near=t.eye.near;ray.far=t.eye.far;
      const hit=ray.intersectObject(scene,true).find(h=>{
        for(let o=h.object;o;o=o.parent)if(!o.visible)return false;
        const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex||0]:h.object.material;
        return h.object.isMesh&&m?.visible!==false&&m?.colorWrite!==false&&!m?.transparent;
      });
      if(!targetFaces.includes(hit?.object)||!drawnShutter(f,hit.object,hit))return null;
      const dx=ray.ray.direction.x;
      if(Math.abs(dx)>1e-8){
        const d=(q.s-ray.ray.origin.x)/dx;
        if(d>=0&&d<hit.distance-1e-6){
          const v=ray.ray.at(d,new T.Vector3());
          if(Math.abs(v.y)<=half&&Math.abs(v.z)<=half)return null;
        }
      }
      return hit.object;
    }
    function shutterGrip(q,x,y){
      const t=dialFrame;if(!t||t.q!==q)return null;
      const ray=new T.Raycaster(),v=new T.Vector3(),box=t.box;
      const validFrame=()=>!dead&&painted&&dialFrame===t&&t.q===q&&current===q&&!canvas.hidden&&!canvas.ownerDocument?.hidden&&
        sameBox(rect(),box)&&t.eye.matrixWorld.equals(eye.matrixWorld)&&t.eye.projectionMatrix.equals(eye.projectionMatrix)&&
        t.gl===renderer.getContext?.()&&t.gl.isContextLost?.()===false?currentShutter(t):null;
      const over=(u,w)=>{
        const f=validFrame();
        if(!f||!Number.isFinite(u)||!Number.isFinite(w)||u<box.left||w<box.top||u>box.left+box.width||w>box.top+box.height)return false;
        ray.setFromCamera({x:(u-box.left)/box.width*2-1,y:1-(w-box.top)/box.height*2},t.eye);
        ray.near=t.eye.near;ray.far=t.eye.far;
        if(!ray.intersectObjects(shutterMeshes,false).length)return false;
        const h=ray.intersectObject(scene,true).find(h=>{for(let o=h.object;o;o=o.parent)if(!o.visible)return false;
          const m=Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex||0]:h.object.material;
          return h.object.isMesh&&m?.visible!==false&&m?.colorWrite!==false&&!m?.transparent;});
        if(!shutterMeshes.includes(h?.object)||!drawnShutter(f,h.object,h))return false;
        // The actual receiving surface is double-sided. Do not capture
        // through it even on the numerical seam shared by its two triangles.
        const dx=ray.ray.direction.x;
        if(Math.abs(dx)>1e-8){const d=(q.s-ray.ray.origin.x)/dx;
          if(d>=0&&d<h.distance-1e-6){ray.ray.at(d,v);if(Math.abs(v.y)<=half&&Math.abs(v.z)<=half)return false;}}
        return h.object;
      };
      const held=over(x,y);
      // Even an unmoved finger must have the same real part submitted in
      // the actual depressed release frame, not merely the old cap pose.
      return held?{valid:()=>drawnShutter(validFrame(),held),over:(u,w)=>!!over(u,w)}:null;
    }
    function render({solution:q,camera=defaultPose,view='orbit',rays:show=false,showFoci,projectionRevision,shutterDown=false,targetKind='r'}={}) {
      const prev=dialFrame;dialFrame=null;observationFrame=null;shutterFrame=null;
      if(dead||!q||q.ok===false||![q.u,q.s,q.f].every(Number.isFinite))return false;
      if(!['r','arrow'].includes(targetKind)||(targetCanvas.cameraTargetKind??'r')!==targetKind||
         (projectionCanvas.cameraTargetKind??'r')!==targetKind)return false;
      const a=q.a??defaultA;
      if(!Number.isFinite(a)||a<=0||a>1.7)return false;
      current=q;stroke(shutterDown===true);
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1;
      const h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const pr=Math.min(w>850?1.48:1.75,root.devicePixelRatio||1);
      const resized=w!==width||h!==height||pr!==dpr;
      if(resized) {
        width=w;height=h;dpr=pr;renderer.setPixelRatio(pr);renderer.setSize(w,h,false);
      }
      const body=[q.u,q.s,q.f,a].join(':');
      if(body!==lastBody) {
        subject.position.x=-q.u;sensor.position.x=q.s;folds.scale.x=q.s-bellowsGap;track.scale.x=q.s;
        shadowBox.position.x=q.s*.5;shadowBox.scale.x=q.s+11;
        if(iris.userData.radius!==a)setPupil(a);
        if(lensEngraving.userData.focalLength!==q.f||lensEngraving.userData.pupilRadius!==a)etchSpec(q.f,a);
        for(const o of foci)o.position.x=o.userData.focusSign*q.f;
        for(const optic of lenses)optic.userData.focalLength=q.f;
        trace(q,a);renderer.shadowMap.needsUpdate=true;lastBody=body;
        scene.updateMatrixWorld(true);
      }
      // Exact phase can change at the same floating point geometry without
      // generating a new housing mesh or leaving the sensor semantics stale.
      surface.userData.position=q.s;
      surface.userData.focused=q.focus===true;
      surface.userData.exactFocus=q.exactFocus===true;
      surface.userData.blurRadius=q.blurRadius;
      surface.userData.sensorPositionExact=q.paramsExact?.s??String(q.s);
      iris.userData.radiusExact=q.paramsExact?.a??String(a);
      const revision=projectionRevision??body;
      if(lastRevision!==revision||lastTargetKind!==targetKind) {projectionMap.needsUpdate=true;lastRevision=revision;}
      if(lastTargetKind!==targetKind){targetMap.needsUpdate=true;lastTargetKind=targetKind;target.userData.targetKind=targetKind;}
      rays.visible=!!show;
      for(const ray of paths){
        ray.incoming.visible=ray.inputHasLength&&!(view==='rear'&&ray.inputBehindWindow);
        const outputVisible=ray.outputHasLength&&!(view==='rear'&&ray.outputBehindWindow);
        ray.outgoing.visible=outputVisible&&ray.finiteVisible;
        ray.continuation.visible=!!ray.continues&&outputVisible;
      }
      marks.visible=showFoci===undefined?!!show:showFoci===true;
      markImage(q,showFoci===true,view);
      activeView=view;frame(q,camera,view,resized,showFoci===true);
      // Composite first the element farther along the actual camera depth.
      const lookFromFront=eye.position.x<=0;
      lenses[0].renderOrder=lookFromFront?2:1;lenses[1].renderOrder=lookFromFront?1:2;
      const gl=renderer.getContext?.(),n=renderer.info?.render,seq=n?.frame,box=rect(),
        shutterBuffer=[gl?.drawingBufferWidth,gl?.drawingBufferHeight],shutterDpr=root.devicePixelRatio||1;
      const shutterDraw=drawShutter();painted=true;
      if(gl&&gl.canvas===canvas&&gl===renderer.getContext?.()&&gl.isContextLost?.()===false&&!canvas.hidden&&box.width>28&&box.height>28&&
        sameBox(rect(),box)&&Number.isFinite(seq)&&n.frame>seq&&n.triangles>0){
        const prior=prev&&sameBox(prev.box,box)&&prev.gl===gl&&prev.eye.matrixWorld.equals(eye.matrixWorld)&&prev.eye.projectionMatrix.equals(eye.projectionMatrix);
        dialFrame=prior?prev:{box,gl,eye:eye.clone()};dialFrame.q=q;
        if(gl.drawingBufferWidth>1&&gl.drawingBufferHeight>1){
          observationFrame={dial:dialFrame,q,revision,view,targetKind,frame:n.frame,gl,dpr:root.devicePixelRatio||1};
          if(shutterDraw&&shutterDpr===(root.devicePixelRatio||1)&&
             shutterBuffer[0]===gl.drawingBufferWidth&&shutterBuffer[1]===gl.drawingBufferHeight)
            shutterFrame={dial:dialFrame,draw:shutterDraw,frame:n.frame,gl,dpr:shutterDpr,buffer:shutterBuffer};
        }
      }
      return true;
    }
    function destroy() {
      if(dead)return;dead=true;resources.forEach(o=>o.dispose());resources.clear();
      key.shadow.dispose?.();scene.clear();renderer.dispose();
    }
    return Object.freeze({render,destroy,project,pick,railDelta,canDrag,railGrip,railFocusAt,apertureGrip,shutterGrip,targetAt,hasPresented,
      beginDrag(){moving=canDrag();return moving;},endDrag(){moving=false;}});
  }
  const api=Object.freeze({create,defaults:defaultPose,defaultA,glassRadius,sensorHalf:half});
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CameraStage=api;
})(globalThis);
