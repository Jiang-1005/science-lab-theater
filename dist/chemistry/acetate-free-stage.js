/* Visual bench prototype. One scene unit = 1 cm. The model's acid/base
 * result is never re-solved here; the illustrative probe does not subtract
 * from model volume. Nothing here specifies real preparation or measurement. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PhBenchStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,H=PI*.5,TAU=PI*2,N=160,CAP=500,R=4.36,
    A=N*R*R*Math.sin(TAU/N)*.50,BASE=.487,LIP=BASE+CAP/A+.66,
    LOW_SENSOR=BASE+.44,PROBE_RADIUS=.143,ACTIVE_DEPTH=.024,
    IN_TRAY=[.85,.21],PARK=[-5.06,-.25],STAND=[-5.87,-1.64];
  const level=v=>BASE+v/A;
  const probeThreshold=(LOW_SENSOR+PROBE_RADIUS+ACTIVE_DEPTH-BASE)*A;
  const defaults=Object.freeze({azimuth:347,elevation:19,zoom:1});
  const clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),finite=(v,d)=>Number.isFinite(v)?v:d;
  function snapshot(solution){
    if(!solution)return null;
    const volume=solution.v??solution.volume??solution.totalVolume;
    const empty=volume===0&&(solution.status==='empty'||solution.reason==='empty'||solution.ok===true);
    if(empty)return {volume:0,hasLiquid:false,status:'empty',pH:null,exact:solution.volumeExact??'0'};
    if(solution.ok!==true||!Number.isFinite(volume)||volume<=0||volume>CAP)return null;
    return {volume,hasLiquid:true,status:solution.status==='pure-water'||(!solution.status&&solution.Ct===0)?'pure-water':'solution',
      pH:Number.isFinite(solution.pH)?solution.pH:null,exact:solution.volumeExact??String(volume)};
  }
  // A pure host-owned scene model. No renderer, camera, frame, controls or
  // browser event listeners belong to this constructor. Hosts must separately
  // certify actual presentation before treating any model view as observed.
  const internals=new WeakMap();
  function build(T,parent,{document:doc=root.document,anisotropy=1,standalone=false}={}){
    if(!T?.Group||!parent?.isObject3D||!doc?.createElement)return null;
    const assets=new Set();let modelRoot=null,disposed=false,applied=false;
    const release=()=>{assets.forEach(g=>g.dispose());assets.clear();modelRoot?.removeFromParent();};
    try{
    const keep=o=>{assets.add(o);return o;};
    const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
    const at=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const group=(p,id,x=0,y=0,z=0)=>{const o=at(p,new T.Group(),x,y,z);o.name=id;return o;};
    const mesh=(p,id,g,m,x=0,y=0,z=0)=>{const o=at(p,new T.Mesh(g,m),x,y,z);o.name=id;return o;};
    const flat=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const matt=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,shininess:33,specular:'#a6c6b9',...o}));
    const cn='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    const mono='Consolas, "Liberation Mono", "SFMono-Regular", monospace';
    function tile(w,h,draw){
      const p=doc.createElement('canvas');p.width=w;p.height=h;
      if(draw)draw(p.getContext('2d'),w,h);
      return p;
    }
    function tex(w,h,draw){
      const t=keep(new T.CanvasTexture(tile(w,h,draw)));
      t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearFilter;t.generateMipmaps=false;
      t.anisotropy=Math.min(8,Math.max(1,finite(anisotropy,1)));return t;
    }
    function ink(c,x,y,s,z,color,font=cn){
      c.font='700 '+z+'px '+font;c.textBaseline='middle';c.textAlign='center';c.fillStyle=color;c.fillText(s,x,y);
    }
    const env=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>tile(96,96,(c,w,h)=>{
      const d=c.createLinearGradient(0,0,0,h);
      for(const [x,y] of [[0,'#fcfff9'],[.35,'#d9ebe1'],[.56,'#729187'],[.80,'#b9cdc4'],[1,'#eff6eb']])d.addColorStop(x,y);
      c.fillStyle=d;c.fillRect(0,0,w,h);c.fillStyle='#fffef1';
      if(i===2)c.fillRect(0,0,w,h);
      else{c.fillRect(13+i*3,7,19,67);c.fillRect(69,14,12,38);}
    }))));
    env.colorSpace=T.SRGBColorSpace;env.needsUpdate=true;
    const enamel=(c,r=.30,o={})=>matt(c,{envMap:env,combine:T.MixOperation,reflectivity:r,...o});
    const paper=enamel('#efece1'),steel=enamel('#a8bfba',.43,{shininess:101}),dark=enamel('#4e7771'),
      jade=enamel('#54877f'),gold=enamel('#ba9367',.37),track=enamel('#8aa5a0'),
      cap=enamel('#e8eadd'),rubber=matt('#536962'),
      majorLine=flat('#416b61'),minorLine=flat('#76998d');
    const xy=keep(new T.PlaneGeometry()),cube=keep(new T.BoxGeometry()),cyl=keep(new T.CylinderGeometry(1,1,1,36)),
      small=keep(new T.SphereGeometry(1,24,16).rotateZ(.083).rotateX(.052));
    function box(p,id,w,h,d,m,x,y,z=0){
      const n=mesh(p,id,cube,m,x,y,z);n.scale.set(w,h,d);return n;
    }
    function plane(p,id,w,h,m,x,y,z=0){
      const n=mesh(p,id,xy,m,x,y,z);n.scale.set(w,h,1);return n;
    }
    function rod(p,id,r,h,m,x,y,z=0,axis='y'){
      const n=mesh(p,id,cyl,m,x,y,z);n.scale.set(r,h,r);
      if(axis==='x')n.rotation.z=-H;
      if(axis==='z')n.rotation.x=H;
      return n;
    }
    const rCache=new Map();
    function ring(p,id,r,t,m,x,y,z=0){
      const k=r+'|'+t;
      if(!rCache.has(k))rCache.set(k,keep(new T.TorusGeometry(r,t,10,N)));
      const n=mesh(p,id,rCache.get(k),m,x,y,z);n.rotation.x=-H;return n;
    }
    function lathe(profile,spout=false){
      const start=LIP-.286, stations=[];
      for(const [i,point] of profile.entries()){
        const previous=profile[i-1];
        // Leave an undistorted ring on both sides of the calibrated cup
        // before bending the lip. Otherwise one long wall face carries
        // the bend down into the liquid, leaving a gap against the side.
        if(spout&&previous&&(previous[1]-start)*(point[1]-start)<0){
          const t=(start-previous[1])/(point[1]-previous[1]);
          stations.push([previous[0]+(point[0]-previous[0])*t,start]);
        }
        stations.push(point);
      }
      const g=keep(new T.LatheGeometry(stations.map(([x,y])=>new T.Vector2(x,y)),N));
      if(spout){
        const p=g.getAttribute('position');
        for(let i=0;i<p.count;i++){
          const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),k=Math.max(0,Math.cos(a-.60)),s=clamp((y-start)/.29,0,1);
          const u=s*s*(3-2*s)*k**27;
          // Pour lip begins above every volume graduation; the 500mL
          // cylindrical cross-section below remains undistorted.
          if(u>.000001){p.setXYZ(i,x*(1+.105*u),y-.175*u,z*(1+.105*u));}
        }
        g.computeVertexNormals();p.needsUpdate=true;
      }
      g.computeBoundingBox();g.computeBoundingSphere();return g;
    }
    function spanTube(p,id,pts,r,m){
      const g=keep(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(v=>V(...v))),40,r,8,false));
      return mesh(p,id,g,m);
    }

    const rig=modelRoot=new T.Group();rig.name='ph-bench-prototype';
    const glassBody=group(rig,'calibrated-beaker'),
      supports=group(rig,'open-sided-beaker-cradle'),solutionGroup=group(rig,'actual-liquid'),
      readLine=group(rig,'physical-volume-ruler',R+.66,0,0),
      stand=group(rig,'probe-holder'), sensing=group(rig,'virtual-ph-electrode');
    glassBody.userData={innerRadius:R,physicalAreaCm2:A,modelCapacityMl:CAP,units:'cm',
      volumeAddsLinearlyInThisIdealModel:true};
    const contact=tex(128,128,(c,w,h)=>{
      const q=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w*.5);
      q.addColorStop(0,'rgba(73,112,95,.24)');q.addColorStop(.54,'rgba(76,103,95,.11)');
      q.addColorStop(1,'rgba(78,104,99,0)');c.fillStyle=q;c.fillRect(0,0,w,h);
    });
    const shadow=plane(rig,'nonphysical-shadow',12.7,11.5,flat('#fff',{map:contact,transparent:true,depthWrite:false}),-.53,-.067,0);
    shadow.rotation.x=-H;shadow.renderOrder=-24;shadow.userData.decoration=true;
    const clearOpts={transparent:true,depthWrite:false};
    const glassRear=enamel('#d4e8de',.19,{...clearOpts,side:T.BackSide,opacity:.105,shininess:93}),
      glassFront=enamel('#c5e7e0',.30,{...clearOpts,side:T.FrontSide,opacity:.17,shininess:105}),
      glassFoot=enamel('#9dc9c2',.32,{...clearOpts,side:T.DoubleSide,forceSinglePass:true,opacity:.25,shininess:112}),
      lip=enamel('#afded4',.42,{...clearOpts,side:T.DoubleSide,forceSinglePass:true,opacity:.56,shininess:115}),
      fluidFront=enamel('#7ec2b7',.16,{...clearOpts,side:T.FrontSide,opacity:.228,shininess:134}),
      fluidRear=enamel('#a7d5c5',.12,{...clearOpts,side:T.BackSide,opacity:.13,shininess:82}),
      fluidCap=enamel('#a3d4c8',.20,{...clearOpts,side:T.DoubleSide,forceSinglePass:true,opacity:.44,shininess:154,specular:'#f4fff9'}),
      liquidLine=flat('#5daaa0',{...clearOpts,opacity:.72});
    // The same virtual cup has one physical material boundary. Keep the
    // original calibrated wet floor, cylindrical wall and deforming pour
    // lip; the previous two closed profiles crossed each other and the seat.
    // This rounded heel meets the actual two inside vertices of the existing
    // faceted cradle's upper-inner arc, without passing through its metal.
    const seatRadius=R+.118,seatTube=.126,seatY=.183,
      cradlePoint=j=>[seatRadius+seatTube*Math.cos(j*TAU/10),seatY+seatTube*Math.sin(j*TAU/10)],
      heelHigh=cradlePoint(3),heelLow=cradlePoint(4),
      cup=lathe([[0,BASE],[R,BASE],[R,BASE+.18],[R,LIP-.18],[R+.012,LIP-.078],
        [R+.056,LIP-.018],[R+.120,LIP],[R+.183,LIP-.052],[R+.182,LIP-.119],
        [R+.136,LIP-.203],[R+.131,BASE-.13],heelHigh,heelLow,[R-.02,BASE-.247],[0,BASE-.247]],true),
      cupStations=cup.parameters.points,rows=cupStations.length,segments=cup.parameters.segments,
      heelRow=cupStations.findIndex(v=>v.x===R+.131&&v.y===BASE-.13);
    // The authored lip triangulation is retained in its original order.
    // Reverse triangle winding, rather than the deformed profile, so the
    // actual rear/front glass shaders receive the proper physical face.
    const src=cup.index.array,faces=[],axis=i=>cupStations[i%rows].x===0?1:0;
    for(let i=0;i<src.length;i+=3){
      const a=src[i],b=src[i+1],c=src[i+2];
      if(axis(a)+axis(b)+axis(c)<2)faces.push(a,c,b);
    }
    cup.setIndex(faces);cup.computeVertexNormals();
    const normal=cup.getAttribute('normal'),v=V(),w=V();
    for(let i=0;i<rows;i++){
      const j=segments*rows+i;
      v.fromBufferAttribute(normal,i).add(w.fromBufferAttribute(normal,j)).normalize();
      normal.setXYZ(i,v.x,v.y,v.z);normal.setXYZ(j,v.x,v.y,v.z);
    }
    function cupPart(first,last,other=[]){
      const selected=[...Array.from({length:last-first+1},(_,i)=>first+i),...other],
        remap=new Map(),part=new T.BufferGeometry(),indices=[];
      for(let j=0;j<=segments;j++)for(const row of selected)
        remap.set(j*rows+row,remap.size);
      for(const [name,a] of Object.entries(cup.attributes)){
        const values=new a.array.constructor(remap.size*a.itemSize);
        for(const [from,to] of remap)for(let k=0;k<a.itemSize;k++)values[to*a.itemSize+k]=a.array[from*a.itemSize+k];
        part.setAttribute(name,new T.BufferAttribute(values,a.itemSize,a.normalized));
      }
      for(let i=0;i<faces.length;i+=3){
        const a=remap.get(faces[i]),b=remap.get(faces[i+1]),c=remap.get(faces[i+2]);
        if(a!==undefined&&b!==undefined&&c!==undefined)indices.push(a,b,c);
      }
      part.setIndex(indices);part.parameters={segments,points:selected.map(i=>cupStations[i])};
      part.computeBoundingBox();part.computeBoundingSphere();return keep(part);
    }
    const wallGeometry=cupPart(1,heelRow),glassBottom=cupPart(heelRow,rows-1,[0,1]);
    cup.dispose();assets.delete(cup);
    const rearWall=mesh(glassBody,'beaker-back-existing-glass',wallGeometry,glassRear);
    const pane=mesh(glassBody,'beaker-front-existing-glass',wallGeometry,glassFront);
    const bottom=mesh(glassBody,'transparent-beaker-bottom',glassBottom,glassFoot);
    rearWall.renderOrder=2;bottom.renderOrder=4;pane.renderOrder=14;
    const brightRim=lathe([[R+.039,LIP-.077],[R+.082,LIP-.032],[R+.136,LIP-.045],
      [R+.161,LIP-.092],[R+.117,LIP-.124],[R+.061,LIP-.116],[R+.039,LIP-.077]],true);
    mesh(glassBody,'beaker-open-rolled-pour-rim',brightRim,lip).renderOrder=19;
    // The former solid highlight ring lay inside the old overlapping glass
    // and protruded into its cradle. Keep the polished heel as a surface
    // glaze on the real exposed curved region above the unchanged seat.
    const glazeY0=heelHigh[1]+.008,glazeY1=BASE-.13-.008,
      glazeRadius=y=>heelHigh[0]+(R+.131-heelHigh[0])*(y-heelHigh[1])/(BASE-.13-heelHigh[1])+.0008;
    const glaze=mesh(glassBody,'lower-polished-glass-heel',lathe([
      [glazeRadius(glazeY0),glazeY0],[glazeRadius(glazeY1),glazeY1]
    ]),lip);glaze.renderOrder=17;glaze.userData.surfaceGlazeOnly=true;
    // The cradle is open underneath. Its annular rails and feet contact the
    // vessel periphery but a central underside ray reaches the glass itself.
    ring(supports,'open-beaker-cradle-seat',R+.118,.126,steel,0,.183);
    ring(supports,'thin-aqua-cradle-inlay',R+.154,.057,jade,0,.119);
    for(let i=0;i<3;i++){
      const a=TAU*(i+.18)/3,x=Math.cos(a),z=Math.sin(a),g=group(supports,'three-peripheral-feet',x*(R+.39),.07,z*(R+.39));
      g.rotation.y=-a;
      box(g,'ceramic-outer-pedestal',.73,.26,.61,paper,0,0,0);
      box(g,'foot-rubber-pad',.53,.084,.46,rubber,.018,-.164,0);
      rod(g,'underside-machined-fastener',.083,.044,gold,.132,-.212,0);
      rod(g,'pedestal-screw-head',.093,.039,steel,.133,.162,0);
    }
    // The cap and side at every volume have the same cross-section and all
    // share a single exact Floor→mL mapping. No artificial minimum liquid.
    const liquidGeometry=keep(new T.CylinderGeometry(R,R,1,N,1,false)),
      noCap=flat('#fff',{visible:false}),
      // The underside of the real closed cylinder is the liquid/glass
      // interface. Render its outward-facing bottom only when viewed from
      // below; leave the top to the exact separate meniscus disk.
      volume=mesh(solutionGroup,'calibrated-watertight-liquid',liquidGeometry,[fluidFront,noCap,fluidFront]),
      farLiquid=mesh(solutionGroup,'liquid-far-bounds',liquidGeometry,[fluidRear,noCap,noCap]),
      waterDisk=keep(new T.CircleGeometry(R,N)),
      water=mesh(solutionGroup,'exact-horizontal-liquid-surface',waterDisk,fluidCap),
      waterMark=ring(solutionGroup,'meniscus-level-guide-no-height-bias',R-.018,.017,liquidLine,0,BASE);
    water.rotation.x=-H;farLiquid.renderOrder=6;volume.renderOrder=8;water.renderOrder=7;waterMark.renderOrder=9;
    volume.userData={watertightCalibrationShape:true,noProbeDisplacementInCore:true,calibratedCrossSectionCm2:A};

    const lowRule=BASE-.29,highRule=level(CAP)+.887,ruleY=(lowRule+highRule)*.50,ruleHeight=highRule-lowRule;
    // Keep the existing closest edge and internal post; the extra scale
    // width grows away from the vessel. Approximate square printed texels
    // make the physical figures readable instead of tall squeezed bands.
    const faceX=.215,plateWidth=1.120,printWidth=1.106,legendX=.390,ruleStart=-.230,
      pointerX=ruleStart-.015,cursorBase=pointerX-.170,texHeight=1536,
      texWidth=Math.round(texHeight*printWidth/ruleHeight);
    box(readLine,'separate-scale-channel',.121,ruleHeight+.124,.058,steel,.29,ruleY,0);
    box(readLine,'graduation-enamel-backing',plateWidth,ruleHeight,.060,cap,faceX,ruleY,0);
    for(const sign of [-1,1]){
      const label=tex(texWidth,texHeight,(c,w,h)=>{
        const col=x=>w*(.5+sign*(x-faceX)/printWidth);
        const row=y=>h*(.5-(y-ruleY)/ruleHeight);
        const glyph=(text,y,size,max)=>{
          c.font='800 '+(h*size/ruleHeight)+'px '+mono;c.textBaseline='middle';c.textAlign='center';
          c.fillStyle='#294841';c.fillText(String(text),col(legendX),row(y),w*max/printWidth);
        };
        c.fillStyle='#f4f6eb';c.fillRect(0,0,w,h);
        const sideA=col(-.338),sideB=col(-.108);
        c.fillStyle='#e2ece3';c.fillRect(Math.min(sideA,sideB),0,Math.abs(sideA-sideB),h);
        c.strokeStyle='#9ab1a2';c.lineWidth=3;c.strokeRect(2,2,w-4,h-4);
        glyph('mL',level(CAP)+.55,.35,.48);
        for(let ml=0;ml<=CAP;ml+=100)glyph(ml,level(ml),.55,.640);
      });
      const badge=plane(readLine,sign===1?'ruler-front-legible':'ruler-back-legible',printWidth,ruleHeight,flat('#fff',{map:label}),faceX,ruleY,sign*.041);
      badge.rotation.y=sign>0?0:PI;
    }
    for(let ml=0;ml<=CAP;ml+=50){
      const y=level(ml),g=group(readLine,'volume-tick-'+ml,0,y,0),strong=ml%100===0,len=strong?.21:.136;
      g.userData={volume:ml,unit:'mL',geometricHeight:y};
      for(const sign of [-1,1])
        box(g,'ink-tick-'+ml,len,strong?.045:.029,.014,strong?majorLine:minorLine,ruleStart+len*.5,0,sign*.050);
    }
    const cursor=group(readLine,'physical-volume-cursor',0,BASE,0);
    const tri=new T.Shape();tri.moveTo(.170,0);tri.lineTo(0,.127);tri.lineTo(0,-.127);tri.closePath();
    const triGeo=keep(new T.ExtrudeGeometry(tri,{depth:.030,bevelEnabled:false})),cursorInk=enamel('#995e43',.19);
    // The shoe wraps the old edge of the rigid board. Both copper tips
    // share one world X/Y datum, as do the two printed tick registers.
    box(cursor,'cursor-edge-shoe',.084,.245,.181,cursorInk,-.386,0,0);
    for(const z of [-.079,.049])mesh(cursor,'graduation-cursor-tip',triGeo,cursorInk,cursorBase,0,z);
    const scaleFoot=group(readLine,'scale-support',.22,0,0);
    box(scaleFoot,'scale-slide-collar',.255,.142,.23,track,0,.208,0);
    box(scaleFoot,'scale-ceramic-foot',.47,.257,.64,paper,0,.0085,0);

    const topGuide=LIP+1.381,probeLength=topGuide-LOW_SENSOR-.16;
    // Seat the post between the washer and the end cap. The portable
    // sole must remain the bearing face, including on the hall support.
    const coverTop=.247+.205/2,postBase=.450,postEnd=topGuide+.386-.176/2;
    rod(stand,'side-stand-machine-post',.144,postEnd-postBase,steel,STAND[0],(postEnd+postBase)/2,STAND[1]);
    const standFoot=box(stand,'side-stand-portable-sole',1.86,.27,2.08,dark,STAND[0],.015,STAND[1]);
    standFoot.userData.noCupOcclusionFromBelow=true;
    box(stand,'side-stand-ceramic-cover',1.78,.205,1.98,paper,STAND[0],.247,STAND[1]);
    rod(stand,'post-mount-washer',.348,postBase-coverTop,steel,STAND[0],(postBase+coverTop)/2,STAND[1]);
    rod(stand,'stand-post-top-end',.214,.176,track,STAND[0],topGuide+.386,STAND[1]);
    box(stand,'probe-cross-arm-body',7.215,.238,.306,dark,-2.53,topGuide+.295,-.776);
    box(stand,'probe-cross-arm-enamel',7.099,.122,.207,paper,-2.53,topGuide+.421,-.777);
    // Join the same probe arm to its real upright, without moving either
    // clamp. The casting stays below the cable and above the widest cup lip.
    const armReach=-.776-STAND[1],yokeProfile=new T.Shape();
    yokeProfile.moveTo(-.077,-.137);
    yokeProfile.lineTo(-.077,.063);
    yokeProfile.quadraticCurveTo(-.064,.091,.013,.091);
    yokeProfile.lineTo(armReach+.036,.091);
    yokeProfile.quadraticCurveTo(armReach+.081,.091,armReach+.081,.05);
    yokeProfile.lineTo(armReach+.081,-.061);
    yokeProfile.quadraticCurveTo(armReach+.071,-.083,armReach+.023,-.092);
    yokeProfile.lineTo(.472,-.127);
    yokeProfile.quadraticCurveTo(.145,-.166,-.077,-.137);
    yokeProfile.closePath();
    const yokeWidth=.346;
    mesh(stand,'probe-cross-arm-post-yoke',keep(new T.ExtrudeGeometry(yokeProfile,{depth:yokeWidth,
      steps:1,bevelEnabled:true,bevelSize:.019,bevelThickness:.013,bevelSegments:2})),dark,
      STAND[0]+yokeWidth*.50,topGuide+.295,STAND[1]).rotation.y=-H;
    const dryDock=group(stand,'side-probe-storage-holder',PARK[0],LOW_SENSOR-.161,PARK[1]);
    // An open protected pocket, not a solid puck through the sensitive tip.
    mesh(dryDock,'emitter-no-measurement-dock',lathe([[0,-.2175],[.302,-.2175],
      [.325,-.194],[.325,.077],[.312,.116],[.267,.116],[.251,.095],
      [.247,.027],[.247,-.016],[.233,-.037],[0,-.037]]),jade);
    ring(dryDock,'empty-sensor-dock-insulating-ring',.282,.031,cap,0,.123,0);
    const linkX=STAND[0]-PARK[0],linkZ=STAND[1]-PARK[1],linkSpan=Math.hypot(linkX,linkZ),
      near=.264,far=linkSpan-.105,mid=(near+far)*.50/linkSpan;
    const dockArm=box(dryDock,'dock-arm',far-near,.128,.191,steel,linkX*mid,-.131,linkZ*mid);
    dockArm.rotation.y=-Math.atan2(linkZ,linkX);
    const clampBore=keep(new T.LatheGeometry([
      [.277,-.0695],[.305,-.0695],[.308,-.066],[.308,.066],
      [.305,.0695],[.277,.0695],[.277,-.0695],
    ].map(([r,y])=>new T.Vector2(r,y)),N));
    for(const [kind,[x,z]] of [['immersed',IN_TRAY],['parked',PARK]]){
      const clamp=group(stand,'probe-clamp-'+kind,x,topGuide+.31,z);
      // Keep the existing arm seat and collar centre; the ferrule passes through a true opening.
      mesh(clamp,'probe-clamp-ring-brass',clampBore,gold,0,-.029,0);
      ring(clamp,'clamp-opening',.305,.028,track,0,.064,0);
      box(clamp,'clamp-link',.376,.187,.616,dark,0,-.009,-.586);
    }
    rod(sensing,'electrode-inner-reference-stem',.142,probeLength,steel,0,LOW_SENSOR+.20+probeLength*.50,0);
    rod(sensing,'electrode-ceramic-junction',.181,.375,cap,0,LOW_SENSOR+.305,0);
    rod(sensing,'electrode-lower-boot',.157,.162,jade,0,LOW_SENSOR+.184,0);
    const gripParts=[rod(sensing,'electrode-cable-ferrule',.272,.755,paper,0,topGuide+.393,0),
      rod(sensing,'electrode-stippled-ridged-end',.196,.339,track,0,topGuide+.798,0)];
    for(let i=0;i<5;i++)gripParts.push(ring(sensing,'fine-cable-cap-ridge',.202,.018,dark,0,topGuide+.682+i*.057,0));
    if(standalone){
      // A moulded strain-relief grip extends the *existing* real head,
      // above every former contact. Keep the lower ferrule, its clamp
      // clearance, all old knurling and the axial cable path untouched.
      const seam=.798+.339/2,edge=seam+.2425,bore=.112,
        profile=[[.438,seam],[.438,seam+.015],[.416,seam+.035],
          [.416,edge-.056],[.386,edge-.027],[.29,edge],
          [bore,edge],[bore,seam]];
      const sleeve=keep(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),36));
      gripParts.push(mesh(sensing,'electrode-upper-strain-relief-grip',sleeve,track,0,topGuide,0));
      // The real annular underside closes the lower shoulder while the
      // original cable passes through its true open bore. It is not a
      // gripping face, so a visible side can be held but a bottom view
      // cannot select through the original clamp.
      mesh(sensing,'electrode-upper-grip-underside',keep(new T.RingGeometry(bore,.438,36)),track,
        0,topGuide+seam,0).rotation.x=H;
      for(let i=0;i<3;i++)gripParts.push(ring(sensing,'electrode-upper-grip-ridge',.416,.018,dark,0,topGuide+seam+.058+i*.053,0));
    }
    const tipInk=enamel('#a4d5bf',.37,{shininess:117}),parkInk=enamel('#a6b9af',.26),
      sensorTip=mesh(sensing,'actual-probe-sensitive-tip',small,parkInk,0,LOW_SENSOR,0);
    sensorTip.scale.set(PROBE_RADIUS,PROBE_RADIUS,PROBE_RADIUS);
    // Both probe positions exit axially through the same strain relief.
    const capTop=postEnd+.176,bootHeight=.232,leadMap={};
    const boot=keep(new T.LatheGeometry([[0,0],[.176,0],[.176,.052],[.131,.097],
      [.097,.218],[.087,bootHeight],[0,bootHeight]].map(([r,y])=>new T.Vector2(r,y)),32));
    mesh(stand,'probe-lead-boot',boot,rubber,STAND[0],capTop,STAND[1]);
    for(const [name,[x,z]] of [['immersed',IN_TRAY],['parked',PARK]]){
      const dx=STAND[0]-x,dz=STAND[1]-z,bend=.31/Math.hypot(dx,dz);
      const pt=(t,h)=>[x+t*dx,topGuide+h,z+t*dz];
      leadMap[name]=spanTube(stand,'probe-gentle-lead-'+name,[pt(0,.798+.339/2),pt(0,1.20),
        pt(bend,1.44),pt(.5,name==='parked'?1.39:1.12),pt(1-bend,1.26),pt(1,.96),
        [STAND[0],capTop+bootHeight,STAND[1]]],.065,dark);
    }
    const tape=tex(256,128,(c,w,h)=>{
      c.fillStyle='#eef4e9';c.fillRect(0,0,w,h);c.strokeStyle='#a6b9a8';c.lineWidth=5;c.strokeRect(3,3,w-6,h-6);
      ink(c,w*.50,h*.51,'虚拟电极',42,'#446c5f');
    });
    // The existing virtual-electrode notice is an actual backed nameplate.
    // A split-free collar matches the 36-sided upright; its flattened face
    // meets the plate's rear face without adding material through the ink.
    const tagY=topGuide-1.14,tagCollar=new T.Shape(),tagBore=new T.Path();
    for(let i=0;i<36;i++){
      const a=i*TAU/36,b=-a;
      const outer=[.178*Math.sin(a),Math.min(.153,.178*Math.cos(a))],
        inner=[.144*Math.sin(b),.144*Math.cos(b)];
      if(i===0){tagCollar.moveTo(...outer);tagBore.moveTo(...inner);}
      else{tagCollar.lineTo(...outer);tagBore.lineTo(...inner);}
    }
    tagCollar.closePath();tagBore.closePath();tagCollar.holes.push(tagBore);
    mesh(stand,'probe-nameplate-post-collar',keep(new T.ExtrudeGeometry(tagCollar,{
      depth:.192,steps:1,bevelEnabled:false})),steel,STAND[0],tagY+.096,STAND[1]).rotation.x=H;
    const tagPlate=new T.Shape();
    tagPlate.moveTo(-.645,-.178);tagPlate.lineTo(.645,-.178);
    tagPlate.lineTo(.645,.178);tagPlate.lineTo(-.645,.178);tagPlate.closePath();
    mesh(stand,'probe-nameplate-steel-backing',keep(new T.ExtrudeGeometry(tagPlate,{
      depth:.018,steps:1,bevelEnabled:true,bevelSize:.004,bevelThickness:.003,bevelSegments:2
    })),steel,STAND[0],tagY,STAND[1]+.156);
    plane(stand,'probe-virtual-only-engraving',1.29,.356,flat('#fff',{map:tape}),STAND[0],topGuide-1.14,STAND[1]+.178);

    const names=Object.create(null);
    function apply(data,probe,scale){
      const wet=data.hasLiquid,front=level(data.volume),h=front-BASE,
        immersed=wet&&h>=probeThreshold/A&&probe!=='parked',station=immersed?'immersed':'parked',
        xy=immersed?IN_TRAY:PARK;
      if(wet){
        for(const n of [volume,farLiquid]){n.scale.set(1,h,1);n.position.y=BASE+h*.50;}
        water.position.y=waterMark.position.y=front;
      }
      solutionGroup.visible=wet;
      solutionGroup.userData={volume:data.volume,volumeExact:data.exact,status:data.status,liquidVisible:wet,
        hasNoChemicalColorCode:true,hasNoModeledParticles:true};
      water.userData={height:front,volumeML:data.volume};
      readLine.visible=scale;
      cursor.position.y=front;
      cursor.userData={physicalModelVolumeMl:data.volume,height:front};
      sensing.position.set(xy[0],0,xy[1]);sensorTip.material=immersed?tipInk:parkInk;
      for(const n of Object.keys(leadMap))leadMap[n].visible=station===n;
      sensing.userData={mode:station,sensesPhysicalTipOnly:immersed,virtualOnly:true,
        minimumDrawableProbeImmersionMl:probeThreshold,notARealMeasurementProtocol:true,
        noProbeDisplacementInTheMathematics:true,modelPH:immersed?data.pH:null,showsNoPHReadout:true};
      stand.userData={probeStageOnly:true,modelIsExternal:true,showsPlaceholderInsteadOfReading:true};
      names.level=wet?[0,front,0]:null;
      names['probe-tip']=[xy[0],LOW_SENSOR,xy[1]];
      names['ruler-cursor']=[R+.66+pointerX,front,0];
      names.ruler=[R+.66,ruleY,0];names['beaker-base']=[0,BASE,0];names['beaker-rim']=[0,LIP,0];
      // On its first valid model input the donor becomes visible. Subsequent
      // applies never override the host's own visibility/placement choices.
      if(!applied){rig.visible=true;applied=true;}
    }
    function paint(o={}){
      if(disposed)return false;
      const state=snapshot(o.solution??o.result);if(!state)return false;
      apply(state,o.probe==='parked'?'parked':'auto',o.showScale!==false);return true;
    }
    function localPoint(name){const q=names[name];return !disposed&&Array.isArray(q)?Object.freeze(q.slice()):null;}
    function dispose(){if(disposed)return false;disposed=true;release();return true;}
    // Only the original solid donor is mounted. A host gets references to
    // actual grip meshes, never a hit/observation/renderer authorization.
    rig.visible=false;parent.add(rig);
    const api=Object.freeze({root:rig,apply:paint,localPoint,gripMeshes:Object.freeze(gripParts.slice()),dispose});
    internals.set(api,{apply,rig,shadow,sensing,leadMap,names,gripParts});
    return api;
    }catch(error){release();throw error;}
  }

  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O?.pose||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    if(renderer.getContext?.()?.isContextLost?.()){renderer.dispose();return null;}
    renderer.setClearColor(0xf2f8ef,0);renderer.outputColorSpace=T.SRGBColorSpace;
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const start=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 47% 31%,#fffdf4 0%,#f0f7ee 58%,#e2eee8 100%)';
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.03,114);
    const at=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    scene.add(new T.HemisphereLight(0xfffff1,0xbad5c9,1.54));
    at(scene,new T.DirectionalLight(0xfff0d7,1.34),-9,14,10);
    at(scene,new T.DirectionalLight(0xe2f9f8,.87),6,10,-9);
    at(scene,new T.DirectionalLight(0xf3fbf1,.44),5,-8,5);
    let model;
    try{model=build(T,scene,{document:root.document,anisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1,standalone:true});}
    catch(_){scene.clear();renderer.dispose();if(canvas.style)canvas.style.background=start??'';return null;}
    if(!model){scene.clear();renderer.dispose();if(canvas.style)canvas.style.background=start??'';return null;}
    const {apply,rig,shadow,sensing,leadMap,names,gripParts}=internals.get(model);
    let W=0,Ht=0,D=0,disposed=false,drawn=false,lost=false,suspended=false,fitKey='',lastApplied=null,receipt=null,pageParked=false,lastOptions=null;
    const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),tmp=V(),world=V(),aim=V(-.52,5.30,0);
    function shot(cam,view){
      const natural=view==='front'||view==='side'?{azimuth:0,elevation:0}:
        view==='top'?{azimuth:0,elevation:90}:view==='bottom'?{azimuth:0,elevation:-90}:{...defaults,...cam},
        q=O.pose(natural,aim.toArray(),39);
      camera.position.fromArray(q.position);camera.up.fromArray(q.up);camera.lookAt(aim);camera.updateMatrixWorld(true);
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      function sample(p){
        tmp.copy(p).applyMatrix4(camera.matrixWorldInverse);
        l=Math.min(l,tmp.x);r=Math.max(r,tmp.x);b=Math.min(b,tmp.y);t=Math.max(t,tmp.y);
      }
      function bounds(n,alternate=false){
        if(!n.geometry.boundingBox)n.geometry.computeBoundingBox();
        const g=n.geometry.boundingBox,X=sensing.userData.mode==='immersed'?PARK:IN_TRAY;
        for(const x of [g.min.x,g.max.x])for(const y of [g.min.y,g.max.y])for(const z of [g.min.z,g.max.z]){
          world.set(x,y,z).applyMatrix4(n.matrixWorld);sample(world);
          if(alternate){world.x+=X[0]-sensing.position.x;world.z+=X[1]-sensing.position.z;sample(world);}
        }
      }
      // Keep one projection while the same cup changes level and the probe
      // swaps docks. The displaced probe position is in frame before it moves.
      rig.traverseVisible(n=>{
        if(n.isMesh&&!n.userData.decoration)bounds(n,n.parent===sensing);
      });
      for(const q of Object.values(leadMap))if(!q.visible)bounds(q);
      const xspace=Math.max(W*.89,W-(W<440?20:54)),yspace=Math.max(Ht*.77,Ht-(W<440?37:64)),
        a=W/Ht,mx=(l+r)*.50,my=(b+t)*.50,
        base=Math.max((r-l+.21)*Ht/(2*xspace),(t-b+.25)*Ht/(2*yspace),2.4),
        safe=Math.max((r-l+.16)*Ht/(2*(W-10)),(t-b+.20)*Ht/(2*(Ht-16))),
        zoom=view==='orbit'?clamp(finite(cam?.zoom,1),.73,2.40):1,
        radius=cam?.allowCrop&&view==='orbit'?base/zoom:Math.max(safe,base/zoom);
      camera.left=mx-radius*a;camera.right=mx+radius*a;camera.bottom=my-radius;camera.top=my+radius;
      camera.updateProjectionMatrix();
      shadow.visible=camera.position.y>aim.y+.07;
    }
    const doc=canvas.ownerDocument||root.document;
    function revoke(){drawn=false;receipt=null;}
    function surface(gl){
      const r=canvas.getBoundingClientRect?.();
      if(disposed||lost||pageParked||canvas.hidden===true||doc?.hidden===true||
         !gl||gl.isContextLost?.()||renderer.domElement!==canvas||
         ![r?.left,r?.top,r?.width,r?.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(Number.isFinite)||
         Math.round(r.width)!==W||Math.round(r.height)!==Ht||
         Math.round(canvas.clientWidth)!==W||Math.round(canvas.clientHeight)!==Ht||
         W<36||Ht<36||gl.drawingBufferWidth<=0||gl.drawingBufferHeight<=0)return null;
      return [W,Ht,gl.drawingBufferWidth,gl.drawingBufferHeight].join('/');
    }
    // A probe grip is a real visual instrument, not an enlarged zone in
    // an unsubmitted view. Retain the original same-size scroll mapping;
    // a later valid draw can always regain authority.
    function presented(){
      const q=receipt,gl=renderer.getContext?.();
      if(!drawn||suspended||!q||q.gl!==gl||surface(gl)!==q.surface||
         lastApplied!==q.stateKey||fitKey!==q.key||renderer.info?.render?.frame!==q.frame||
         !(renderer.info?.render?.triangles>0)||!camera.matrixWorld.equals(q.world)||!camera.projectionMatrix.equals(q.lens)){
        revoke();return false;
      }
      return true;
    }
    function onLoss(e){e?.preventDefault?.();lost=true;revoke();}
    function onRestore(){if(!disposed){lost=false;W=Ht=D=0;fitKey='';revoke();}}
    function onHidden(){if(doc?.hidden===true)revoke();}
    function onPageHide(){pageParked=true;revoke();}
    function onPageShow(){pageParked=false;if(!disposed&&!lost&&doc?.hidden!==true&&lastOptions)render(lastOptions);}
    canvas.addEventListener?.('webglcontextlost',onLoss);
    canvas.addEventListener?.('webglcontextrestored',onRestore);
    doc?.addEventListener?.('visibilitychange',onHidden);
    root.addEventListener?.('pagehide',onPageHide);root.addEventListener?.('pageshow',onPageShow);
    function render(o={}){
      revoke();
      const gl=renderer.getContext?.();
      if(disposed||lost||!gl||gl.isContextLost?.())return false;
      const state=snapshot(o.solution??o.result);if(!state)return false;
      lastOptions=o;
      const w=Math.round(finite(canvas.clientWidth,finite(canvas.width,0))),h=Math.round(finite(canvas.clientHeight,finite(canvas.height,0)));
      if(pageParked||doc?.hidden===true||canvas.hidden===true||w<36||h<36){suspended=true;return true;}
      suspended=false;
      const dpr=Math.min(root.devicePixelRatio||1,w>=750?1.51:1.70);
      if(w!==W||h!==Ht||dpr!==D){
        if(typeof renderer.setDrawingBufferSize==='function')renderer.setDrawingBufferSize(w,h,dpr);
        else {if(dpr!==D)renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);}
        W=w;Ht=h;D=dpr;
      }
      const surfaceKey=surface(gl);
      if(!surfaceKey||renderer.getContext?.()!==gl){W=Ht=D=0;return true;}
      const view=['front','side','top','bottom'].includes(o.view)?o.view:'orbit',cam=o.camera||defaults,
        probe=o.probe==='parked'?'parked':'auto',scale=o.showScale!==false,
        stateKey=[state.volume,state.exact,state.pH,state.status,probe,scale].join('|');
      if(stateKey!==lastApplied){apply(state,probe,scale);scene.updateMatrixWorld(true);lastApplied=stateKey;}
      const key=[w,h,view,scale,cam.azimuth,cam.elevation,cam.zoom,cam.allowCrop].join('|');
      if(key!==fitKey){shot(cam,view);fitKey=key;}
      const before=renderer.info?.render?.frame;
      renderer.render(scene,camera);
      const frame=renderer.info?.render?.frame;
      if(!Number.isSafeInteger(before)||!Number.isSafeInteger(frame)||frame<=before||
         !(renderer.info?.render?.triangles>0)||renderer.getContext?.()!==gl||surface(gl)!==surfaceKey)return true;
      receipt={gl,surface:surfaceKey,stateKey,key,frame,world:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone()};
      drawn=true;return true;
    }
    function project(x,y=0,z=0){
      if(!presented())return null;
      if(typeof x==='string')x=names[x];
      if(Array.isArray(x))return project(x[0],x[1],x[2]??0);
      if(![x,y,z].every(Number.isFinite))return null;
      const p=tmp.set(x,y,z).project(camera);
      return[(p.x+1)*W*.50,(1-p.y)*Ht*.50];
    }
    // Read the last presented camera, physical cap, and foreground solids.
    // No enlarged screen rectangle: a clamp, cable or the opposite wall can occlude the cap.
    const pickRay=new T.Raycaster(),ndc=new T.Vector2();
    function hitProbeGrip(clientX,clientY){
      if(!presented()||!Number.isFinite(clientX)||!Number.isFinite(clientY))return false;
      const rect=canvas.getBoundingClientRect?.();
      if(!rect||Math.round(rect.width)!==W||Math.round(rect.height)!==Ht||
        Math.round(canvas.clientWidth)!==W||Math.round(canvas.clientHeight)!==Ht)return false;
      const x=(clientX-rect.left)/rect.width,y=(clientY-rect.top)/rect.height;
      if(!(x>=0&&x<=1&&y>=0&&y<=1))return false;
      pickRay.near=camera.near;pickRay.far=camera.far;
      pickRay.setFromCamera(ndc.set(2*x-1,1-2*y),camera);
      if(!pickRay.intersectObjects(gripParts,false).length)return false;
      const surfaces=[];
      rig.traverseVisible(o=>{if(o.isMesh&&o!==shadow&&o.material.visible&&o.material.opacity>0)surfaces.push(o);});
      const first=pickRay.intersectObjects(surfaces,false)[0];
      return !!first&&gripParts.includes(first.object);
    }
    function destroy(){
      if(disposed)return;disposed=true;revoke();lastOptions=null;
      canvas.removeEventListener?.('webglcontextlost',onLoss);
      canvas.removeEventListener?.('webglcontextrestored',onRestore);
      doc?.removeEventListener?.('visibilitychange',onHidden);
      root.removeEventListener?.('pagehide',onPageHide);root.removeEventListener?.('pageshow',onPageShow);
      model.dispose();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=start??'';
    }
    return Object.freeze({render,project,hitProbeGrip,destroy});
  }
  return Object.freeze({create,build,defaults,capacityML:CAP,areaCm2:A,radiusCm:R,
    floorY:BASE,lipY:LIP,levelForML:level,probeDrawableThresholdMl:probeThreshold});
});
