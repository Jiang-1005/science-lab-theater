/* A static hydrostatics instrument. World units: cm. The tank, membrane
 * position and both reference rulers share the same surveyed datum.
 * No fluid motion, clock, or inference of a valid instrument reading. */
(function (root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PressureStage=api;
})(globalThis,function build(root){
  'use strict';
  const PI=Math.PI,HALF=PI/2,TAU=2*PI;
  const clamp=(x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x));
  const finite=(x,d=0)=>Number.isFinite(x)?x:d;
  const W=20.6,D=11.18,H=18,X=4.35,RX=12.24,BRX=13.31,TZ=.68,RZ=1.15,GANTRY=20.52;
  const BW=28.15,BD=17.66;
  const STANDARD={azimuth:340,elevation:24,zoom:1};
  const palette={a:'#d75a22',b:'#3262b1'};
  const pointToRight=theta=>[Math.cos(theta),Math.sin(theta),0];
  // Build the original instrument exactly once for either host. All authored
  // geometry stays in cm. This function has no renderer, camera, frame loop,
  // host DOM controls or render-target ownership.
  function makeInstrument(T,scene,doc,maxAnisotropy,own){
    const keep=o=>{own.add(o);return o;};
    const at=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const group=(p,name,...pos)=>{const o=at(p,new T.Group(),...pos);o.name=name;return o;};
    const mesh=(p,q,m,...pos)=>at(p,new T.Mesh(keep(q),m),...pos);
    const flat=(col,opt={})=>keep(new T.MeshBasicMaterial({color:col,...opt}));
    const mat=(col,spec='#6e8594',slick=49,opt={})=>keep(new T.MeshPhongMaterial({color:col,specular:spec,shininess:slick,...opt}));
    function canvasTile(w,h,draw){
      const p=doc.createElement('canvas');p.width=w;p.height=h;
      if(draw)draw(p.getContext('2d'),w,h);return p;
    }
    function paint(w,h,draw){
      const map=keep(new T.CanvasTexture(canvasTile(w,h,draw)));
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=maxAnisotropy;return map;
    }
    // Preserve the ordinary Latin engraving face. Chinese instrument labels
    // also need an explicit CJK fallback in systems without Microsoft YaHei.
    const chineseFace='Arial, Microsoft YaHei, "Noto Sans CJK SC", "PingFang SC", sans-serif';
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
    const bench=group(scene,'pressure-bench'),rails=group(scene,'pressure-rails'),tank=group(scene,'tank');
    box(bench,BW-.21,.64,BD-.20,ink,0,-1.21,0,.21).name='opaque-deck';
    box(bench,BW,.53,BD,white,0,-.698,0,.23);
    box(bench,BW-.12,.079,BD-.13,aluminium,0,-.903,0,.032);
    box(bench,BW-.69,.18,BD-.69,ice,0,-1.59,0,.064);
    const grain=paint(1520,960,(c,w,h)=>{
      grad(c,w,h,[[0,'#fafffe'],[.53,'#e3f0ef'],[1,'#dbe9e9']]);
      c.strokeStyle='#a7c4c9';c.lineWidth=1.5;c.strokeRect(11,11,w-22,h-22);
      for(let i=0;i<64;i++)for(let j=0;j<39;j++){
        c.fillStyle=i%5===0&&j%5===0?'#62929e83':'#7999a745';c.fillRect(28+i*23,26+j*24,1.6,1.6);
      }
    });
    face(bench,BW-.20,BD-.24,flat('#fff',{map:grain}),0,-.430,0,-HALF);
    for(const x of [-12.76,12.76])for(const z of [-7.62,7.62]){
      disc(bench,.455,.34,rubber,x,-1.765,z);disc(bench,.322,.075,steel,x,-1.922,z);
      // Seat the washer by .001 into the solid deck; the three screw parts
      // retain their original spacing and orientation above its surface.
      fastener(bench,x,-.4175,z,.156);
    }
    for(const z of [-5.65,-.61,4.47]){
      // Seat this underside rib into the plate while retaining its original lower face and bevel.
      box(bench,24.12,.145,.412,aluminium,0,-1.736,z,.05537);
      for(const x of [-10.63,-5.61,0,5.61,10.63])fastener(bench,x,-1.805,z,.111,true);
    }
    const plaque=paint(576,120,(c,w,h)=>{
      c.fillStyle='#dbe9e8';c.fillRect(0,0,w,h);c.strokeStyle='#708e99';c.lineWidth=3;c.strokeRect(7,7,w-14,h-14);
      text(c,'H–30  •  HYDROSTATICS',w*.5,h*.52,40,'#355b6e',w*.91);
    });
    face(bench,3.57,.72,flat('#fff',{map:plaque}),0,-1.686,0,HALF);
    // The glass floor bears on a solid bed. The upper two moldings
    // are open collars, not opaque plates passing through the glass.
    const glassFloorW=W+.27,glassFloorD=D+.26,pocketGap=.018,
      pocketX=glassFloorW*.5+pocketGap,pocketZ=glassFloorD*.5+pocketGap;
    function seatBand(name,w,h,d,finish,y,r){
      const band=box(bench,w,h,d,finish,0,y,0,r),stock=band.geometry,
        {position:pos,normal}=stock.attributes,index=stock.index,half=h*.5,xyz=[],norm=[];
      // Keep the authored beveled outside and remove only its two flat caps.
      for(let i=0;i<index.count;i+=3){
        const tri=[index.getX(i),index.getX(i+1),index.getX(i+2)];
        if([-half,half].some(cap=>tri.every(j=>Math.abs(pos.getY(j)-cap)<1e-7)))continue;
        for(const j of tri){
          xyz.push(pos.getX(j),pos.getY(j),pos.getZ(j));
          norm.push(normal.getX(j),normal.getY(j),normal.getZ(j));
        }
      }
      const corners=(x,z,level)=>[[-x,level,-z],[-x,level,z],[x,level,z],[x,level,-z]];
      const hole=[corners(pocketX,pocketZ,-half),corners(pocketX,pocketZ,half)];
      function quad(a,b,c,d,axis,reverse=false){
        for(const p of reverse?[a,c,b,a,d,c]:[a,b,c,a,c,d]){
          xyz.push(...p);norm.push(...axis);
        }
      }
      for(let face=0;face<2;face++){
        const sign=face===0?-1:1,out=corners(w*.5-r,d*.5-r,half*sign),inside=hole[face];
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          quad(out[i],out[j],inside[j],inside[i],[0,sign,0],sign<0);
        }
      }
      const inward=[[1,0,0],[0,0,-1],[-1,0,0],[0,0,1]];
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        quad(hole[0][i],hole[1][i],hole[1][j],hole[0][j],inward[i]);
      }
      const geometry=keep(new T.BufferGeometry());
      geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      geometry.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
      band.geometry=geometry;band.name=name;
    }
    box(bench,W+.91,.264,D+.91,aluminium,0,-.332,0,.092).name='tank-seat-bed';
    seatBand('tank-seat-dark-band',W+.73,.17,D+.73,ink,-.233,.056);
    seatBand('tank-seat-upper-band',W+.62,.118,D+.62,ice,-.147,.032);
    const shadow=face(bench,W+.95,D+.92,contact,.12,-.425,.17,-HALF);shadow.renderOrder=-2;

    const glassTint=mat('#badee4','#f2ffff',119,{transparent:true,opacity:.17,depthWrite:false,
      envMap:studio,reflectivity:.21,combine:T.MixOperation});
    const glassBack=mat('#c5e6e9','#fcffff',112,{transparent:true,opacity:.11,depthWrite:false,
      envMap:studio,reflectivity:.17,combine:T.MixOperation});
    const glassRim=mat('#83b3bd','#eafffd',131,{transparent:true,opacity:.72,depthWrite:false,
      envMap:studio,reflectivity:.24,combine:T.MixOperation});
    const gfloor=box(tank,glassFloorW,.20,glassFloorD,acrylic,0,-.100,0,.040);gfloor.name='glass-floor';
    const panes=[],vesselShell=[];
    for(const s of [-1,1]){
      const side=box(tank,.19,H,D+.34,glassTint,s*(W*.5+.095),H*.5,0,.022);
      side.name='glass-side-'+s;panes.push({part:side,key:'x',s});vesselShell.push(side);
      const end=box(tank,W,H,.19,glassTint,0,H*.5,s*(D*.5+.095),.022);
      end.name='glass-end-'+s;panes.push({part:end,key:'z',s});vesselShell.push(end);
      const rimZ=box(tank,W+.38,.116,.203,glassRim,0,H-.026,s*(D*.5+.092),.026);rimZ.renderOrder=8;vesselShell.push(rimZ);
      const rimX=box(tank,.203,.116,D+.34,glassRim,s*(W*.5+.093),H-.026,0,.026);rimX.renderOrder=8;vesselShell.push(rimX);
      for(const t of [-1,1]){
        const corner=box(tank,.135,H+.027,.131,glassRim,s*(W*.5+.155),H*.5,t*(D*.5+.153),.022);corner.renderOrder=8;vesselShell.push(corner);
        box(tank,.52,.08,.40,steel,s*(W*.5+.074),-.067,t*(D*.5+.114),.022);
      }
    }
    const waterFar=mat('#84c6d8','#d7f8fa',102,{transparent:true,opacity:.105,depthWrite:false,side:T.BackSide});
    const waterNear=mat('#67b5cf','#eeffff',104,{transparent:true,opacity:.225,depthWrite:false,side:T.FrontSide});
    const waterFace=mat('#91cfdc','#f5ffff',115,{transparent:true,opacity:.42,depthWrite:false,
      envMap:studio,reflectivity:.15,combine:T.MixOperation,side:T.DoubleSide});
    // The separate horizontal cap is the only air–liquid interface.
    // Keep only the four vertical faces in the two transparent passes.
    const verticalWater=new T.BoxGeometry(1,1,1);
    const sideIndices=Array.from(verticalWater.index.array);
    sideIndices.splice(12,12); // +Y and −Y faces; the real tank bottom is glass.
    verticalWater.clearGroups();verticalWater.setIndex(sideIndices);
    const farFill=mesh(tank,verticalWater,waterFar,0,.5,0);farFill.renderOrder=2;
    const fill=mesh(tank,verticalWater,waterNear,0,.5,0);fill.name='liquid-fill';fill.renderOrder=4;
    farFill.scale.set(W,1,D);fill.scale.set(W,1,D);
    const waterline=group(tank,'waterline');
    const cap=face(waterline,W-.012,D-.012,waterFace,0,0,0,-HALF);
    cap.name='water-surface';cap.renderOrder=5;
    const line=flat('#408c9e',{transparent:true,opacity:.75,depthWrite:false}),meniscus=[];
    for(const s of [-1,1]){
      const a=box(waterline,W-.015,.036,.035,line,0,.009,s*(D*.5-.022));a.renderOrder=7;
      const b=box(waterline,.035,.036,D-.025,line,s*(W*.5-.022),.009,0);b.renderOrder=7;
      meniscus.push(a,b);
    }
    // Virtual alternative vessel: same bottom and depth datum; only the
    // transverse section narrows upwards. It changes capacity, not the
    // pressure at any fixed depth. The original rectangular stock, meshes,
    // material leases and probe locations remain exactly reusable.
    const taper=.28,wallStock=new Map(vesselShell.map(o=>[o,o.geometry])),
      meniscusStock=meniscus.map(o=>({o,x:o.position.x,scale:o.scale.x}));
    let vesselShape='rectangular',taperedWater=null,waterLevelForShape=NaN;
    const taperedWall=new Map(),factor=(y)=>1-taper*clamp(y/H,0,1);
    function deformWall(part,stock){
      // Apply the same continuous physical-space map to every original
      // closed pane/rim/corner triangle so old shared seams stay together.
      part.updateMatrix();const matrix=part.matrix,inverse=matrix.clone().invert(),normalMatrix=new T.Matrix3().getNormalMatrix(matrix),
        inverseNormal=normalMatrix.clone().invert(),geo=keep(stock.clone()),p=geo.attributes.position,n=geo.attributes.normal,
        v=new T.Vector3(),q=new T.Vector3();
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(stock.attributes.position,i).applyMatrix4(matrix);
        const f=factor(v.y),df=v.y>0&&v.y<H?-taper/H:0;
        q.fromBufferAttribute(stock.attributes.normal,i).applyMatrix3(normalMatrix).normalize();
        q.set(q.x/f,q.y-df*v.x*q.x/f,q.z).applyMatrix3(inverseNormal).normalize();n.setXYZ(i,q.x,q.y,q.z);
        v.x*=f;v.applyMatrix4(inverse);p.setXYZ(i,v.x,v.y,v.z);
      }
      p.needsUpdate=n.needsUpdate=true;geo.computeBoundingBox();geo.computeBoundingSphere();return geo;
    }
    function alternateLiquid(level){
      if(!taperedWater)taperedWater=keep(verticalWater.clone());
      const p=taperedWater.attributes.position,n=taperedWater.attributes.normal,
        P=verticalWater.attributes.position,N=verticalWater.attributes.normal,
        slope=-taper*level/H,tmp=new T.Vector3();
      for(let i=0;i<p.count;i++){
        const x=P.getX(i),y=P.getY(i),f=factor((y+.5)*level),nx=N.getX(i);
        p.setXYZ(i,x*f,y,P.getZ(i));
        tmp.set(nx/f,N.getY(i)-slope*x*nx/f,N.getZ(i)).normalize();n.setXYZ(i,tmp.x,tmp.y,tmp.z);
      }
      p.needsUpdate=n.needsUpdate=true;taperedWater.computeBoundingBox();taperedWater.computeBoundingSphere();
      return taperedWater;
    }
    function refreshVessel(level){
      if(vesselShape==='rectangular'){
        if(farFill.geometry!==verticalWater){farFill.geometry=fill.geometry=verticalWater;cap.scale.x=W-.012;
          for(const {o,x,scale} of meniscusStock){o.position.x=x;o.scale.x=scale;}}
        surfaceW=W-.012;
      }else if(level!==waterLevelForShape){
        const f=factor(level);farFill.geometry=fill.geometry=alternateLiquid(level);surfaceW=(W-.012)*f;cap.scale.x=surfaceW;
        for(const {o,x,scale} of meniscusStock){o.position.x=x*f;o.scale.x=scale*f;}
      }
      waterLevelForShape=level;
    }
    function useVesselShape(next,q,selected){
      if(!['rectangular','tapered'].includes(next)||!q?.ok)return false;
      if(next===vesselShape)return true;
      if(next==='tapered')for(const [o,stock] of wallStock){
        if(!taperedWall.has(o))taperedWall.set(o,deformWall(o,stock));
      }
      for(const [o,stock] of wallStock)o.geometry=next==='tapered'?taperedWall.get(o):stock;
      vesselShape=next;waterLevelForShape=NaN;surfaceKey='';update(q,selected);return true;
    }
    function vesselProfile(level){
      if(!Number.isFinite(level)||level<0||level>H)return null;
      const f=vesselShape==='tapered'?factor(level):1;
      // Gross vessel envelope, before probe displacement. Not the actual
      // water inventory or a claim that the two shapes hold equal volume.
      const gross=W*D*level*(vesselShape==='tapered'?(1-taper*level/(2*H)):1);
      return Object.freeze({shape:vesselShape,level,widthAtSurface:W*f,depth:D,grossVolume:gross});
    }


    // Small duplicate faces make the rulers readable from the back without
    // ever swapping the y datum. Style alone distinguishes fixed vs moving 0.
    const SCALE_MIN=-.24,SCALE_MAX=18.61,SL=SCALE_MAX-SCALE_MIN;
    const rulerTickX=.5*(SCALE_MIN+SCALE_MAX),rearLow=-.183,rearInkZ=-.131;
    // The rear heel is relieved to -.19. Trim only the unprinted bleed;
    // preserve the same UV-to-world-height registration on both faces.
    const rearPrint=keep(unit.clone()),rearUv=rearPrint.attributes.uv,
      rearV=(rearLow-SCALE_MIN)/SL;
    for(let i=0;i<rearUv.count;i++)rearUv.setY(i,rearV+(1-rearV)*rearUv.getY(i));
    function rulerPrinted(map,depth,datum){
      const c=map.image.getContext('2d'),w=map.image.width,h=map.image.height;
      grad(c,w,h,[[0,'#eef7f6'],[.49,'#f9fcf9'],[1,'#deedef']]);
      const Y=y=>h*(SCALE_MAX-y)/SL;
      c.strokeStyle='#9ab8c1';c.lineWidth=3;c.strokeRect(5,5,w-10,h-10);
      const maximum=depth?Math.floor(datum+1e-9):H;
      for(let i=0;i<=maximum;i++){
        if(i===0&&depth)continue;
        const y=Y(depth?datum-i:i),major=i%2===0;
        c.fillStyle=major?'#24566d':'#72919d';c.fillRect(w*.09,y-2,w*(major?.208:.125),major?4:3);
        // Larger engraved numerals on the same real tick datum. The bottom
        // bleed is physically trimmed on the back plate, so use a smaller
        // end character there instead of clipping even a partial number.
        if(major)text(c,String(i),w*.65,clamp(y,30,h-28),y>h-45?48:68,'#214c5b',w*.54);
      }
      if(depth){
        const y=Y(datum);
        c.fillStyle='#167a83';c.fillRect(w*.06,y-3,w*.83,7);
        // Keep the reference line itself fixed; the larger zero sits just
        // above that engraved line with its own clear ink margin.
        text(c,'0',w*.66,Math.max(30,y-32),56,'#136a73',w*.45);
      }
      map.needsUpdate=true;
    }
    function makeRuler(depth,x,key){
      const g=group(scene,key,x,0,D*.5+.48);
      const body=box(g,1.16,SL+.16,.26,aluminium,0,rulerTickX,0,.061);
      // Relieve the rear heel above the raised glass-tank frame. The front
      // of the unchanged ruler face has its own positively seated metal shoe.
      const shell=body.geometry=keep(body.geometry.clone()),verts=shell.attributes.position;
      for(let i=0;i<verts.count;i++){
        const heel=-.32+.13*clamp((.09-verts.getZ(i))/.095);
        if(verts.getY(i)+rulerTickX<heel)verts.setY(i,heel-rulerTickX);
      }
      verts.needsUpdate=true;shell.computeVertexNormals();shell.computeBoundingBox();shell.computeBoundingSphere();
      const shoe=box(g,1.31,.135,.436,aluminium,0,-.3745,.290,.015);
      shoe.name='ruler-bench-shoe-'+(depth?'depth':'height');
      const collar=box(g,1.12,.046,.083,aluminium,0,-.300,.117,.006);
      collar.name='ruler-shoe-seat-'+(depth?'depth':'height');
      for(const dx of [-.34,.34])fastener(g,dx,-.308,.392,.078);
      box(g,1.07,SL+.08,.082,ice,0,rulerTickX,.155,.024);
      const map=paint(172,1880);map.name=key+'-map';
      const decal=flat('#fff',{map});
      const front=face(g,.992,SL,decal,0,rulerTickX,.202);
      // Laminate the original rear graduations directly to the casing.
      // The front has a raised molding; the back does not.
      const rear=mesh(g,rearPrint,decal,0,(rearLow+SCALE_MAX)*.5,rearInkZ);
      rear.scale.set(.992,SCALE_MAX-rearLow,1);rear.rotation.y=PI;
      const nameMap=paint(520,145,(c,w,h)=>{
        c.fillStyle=depth?'#1c6974':'#355565';c.fillRect(0,0,w,h);
        // The shifted rear height plate has a narrower visible strip.
        // Bound both height-name engravings even if CJK fallback metrics vary.
        text(c,depth?'液面深度  cm':'槽底高度  cm',w*.5,h*.53,65,'#effcf7',w*(depth?.92:.75),'700',chineseFace);
      });
      box(g,2.54,.63,.32,depth?mat('#226875'):ink,0,H+1.01,0,.093);
      for(const side of [-1,1]){
        const plate=face(g,2.42,.58,flat('#fff',{map:nameMap}),0,H+1.01,side*.171);
        plate.rotation.y=side===1?0:PI;
        if(!depth&&side===-1){
          // The nearby mast masks the outer edge in the calibrated rear view.
          // Shift only this static rear engraving inside its exposed plate.
          // The shared texture's outer bleed is a solid field; the ruler's
          // physical height/depth scale and its two datum faces stay put.
          const geometry=keep(unit.clone()),uv=geometry.attributes.uv;
          for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)+.108);
          plate.geometry=geometry;
        }
      }
      const datum=group(g,key+'-zero');
      const triangle=new T.Shape();triangle.moveTo(0,0);triangle.lineTo(.44,.185);triangle.lineTo(.44,-.185);triangle.closePath();
      const markInk=flat(depth?'#147f8e':'#465f6b',{side:T.DoubleSide});
      const mark=mesh(datum,new T.ShapeGeometry(triangle),markInk,depth?-.55:-.62,0,.216);
      if(depth){
        // The moving zero is registered once. Its low relief on the rear
        // stays over the actual scale rather than behind the aluminum.
        mesh(datum,new T.ExtrudeGeometry(triangle,{depth:.020,bevelEnabled:false}),markInk,
          mark.position.x,0,rearInkZ-.018).name='depth-zero-rear-index';
      }else mark.rotation.y=PI;
      if(!depth)rulerPrinted(map,false,0);
      return {g,map,datum,front,rear};
    }
    const height=makeRuler(false,-10.952,'height-rule'),depth=makeRuler(true,10.77,'depth-rule');

    const things={};
    const sleeve=alloy('#bbd1db',.46),ferrous=alloy('#496b7a',.29),trackSkin=mat('#457883');
    const zAxis=new T.Vector3(0,0,1),qy=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),HALF);
    const bearing=keep(new T.SphereGeometry(.265,24,16));
    // A real sight mark on the outboard boss: its sphere centre sits 0.055 cm
    // ABOVE the tap. Print the stripe on the ORIGINAL machined triangles at
    // tap height, not at the sphere equator or on a camera-facing floating tag.
    function witnessBand(stock,lower,upper){
      const pos=stock.attributes.position,idx=stock.index,points=[];
      function clip(poly,y,ge){
        if(!poly.length)return [];
        const out=[];let a=poly[poly.length-1],inside=ge?a.y>=y:a.y<=y;
        for(const b of poly){
          const next=ge?b.y>=y:b.y<=y;
          if(next!==inside)out.push(a.clone().lerp(b,(y-a.y)/(b.y-a.y)));
          if(next)out.push(b);
          a=b;inside=next;
        }
        return out;
      }
      for(let k=0;k<(idx?idx.count:pos.count);k+=3){
        const tri=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(pos,idx?idx.getX(k+j):k+j));
        const p=clip(clip(tri,lower,true),upper,false);
        for(let j=1;j+1<p.length;j++)for(const v of [p[0],p[j],p[j+1]])points.push(v.x,v.y,v.z);
      }
      const g=keep(new T.BufferGeometry());
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));return g;
    }
    const witnessGeometry=witnessBand(bearing,-.055-.047,-.055+.047),
      witnessInk=flat('#193843',{depthTest:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
    function trayDial(g,key,x){
      const hue=alloy(palette[key],.23),m=paint(816,218);m.name='pressure-reading-'+key;
      m.generateMipmaps=false;m.minFilter=T.LinearFilter;
      const holder=group(g,'reading-'+key,x,.43,D*.5+1.39);
      holder.rotation.x=-.47;
      box(holder,8.35,1.77,.518,hue,0,0,0,.19);
      box(holder,8.05,1.56,.179,ink,0,0,.269,.071);
      face(holder,7.87,1.42,flat('#fff',{map:m}),0,0,.364).name='lcd-'+key;
      for(const offset of [-2.68,2.68])box(g,.34,.86,.586,steel,x+offset,-.014,D*.5+1.34,.043);
      // Each gauge has a grounded rear repeater, never a face mirrored
      // through the opaque tank/deck. The same LCD texture keeps both ends in step.
      const rear=group(g,'reading-rear-'+key,x,.43,-(D*.5+1.39));
      rear.rotation.y=PI;rear.rotation.x=.47;
      box(rear,8.35,1.77,.518,hue,0,0,0,.19);
      box(rear,8.05,1.56,.179,ink,0,0,.269,.071);
      face(rear,7.87,1.42,flat('#fff',{map:m}),0,0,.364).name='lcd-rear-'+key;
      for(const offset of [-2.68,2.68]){
        const foot=box(g,.34,.86,.586,steel,x+offset,-.014,-(D*.5+1.34),.043);
        foot.name='reading-rear-foot-'+key;
      }
      let signature='';
      function paintReading(probe,rangeRelation){
        const n=probe.readingPa,kind=probe.status;
        const has=Number.isFinite(n)&&(kind==='reading'||kind==='surface');
        const rounded=has?Math.round(n*10+1e-10)/10:null;
        const reading=has?(n>0&&n<.1?'<0.1':rangeRelation==='below'&&rounded>=3000?'<3000':String(rounded)):kind==='overrange'?'OL':'—';
        const label=kind==='dry'?'未测':kind==='surface'?'液面':kind==='overrange'?'超量程':'压强读数';
        const k=label+'/'+reading;
        holder.userData=rear.userData={readingPa:has?n:null,status:kind,display:reading};
        if(k===signature)return;signature=k;
        const c=m.image.getContext('2d'),w=m.image.width,h=m.image.height;
        grad(c,w,h,[[0,'#153941'],[.54,'#1b4b50'],[1,'#15343f']]);
        c.fillStyle='#78b4b444';c.fillRect(14,15,w-28,2);
        text(c,key.toUpperCase(),w*.103,h*.31,66,key==='a'?'#ffd1a5':'#c2e0ff',w*.16);
        text(c,label,w*.187,h*.724,72,kind==='overrange'?'#ffcfaa':'#a4ccd0',w*.30,'700',chineseFace);
        text(c,reading,w*.604,h*.545,133,kind==='overrange'?'#ffc99d':'#e4fff0',w*.51,'700','monospace');
        if(has)text(c,'Pa',w*.915,h*.64,52,'#d6d1b2',w*.142);
        m.needsUpdate=true;
      }
      return paintReading;
    }
    function boredSleeve(outer,inner){
      const bore=inner/outer, bevel=(1-bore)*.24;
      const profile=[[bore+bevel,-.5],[1-bevel*.55,-.5],[1,-.483],[1,.483],
        [1-bevel*.55,.5],[bore+bevel,.5],[bore,.462],[bore,-.462],[bore+bevel,-.5]];
      return keep(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),80));
    }
    const outerCasing=boredSleeve(.293,.225),innerCasing=boredSleeve(.210,.168);
    // The fixed guide has an underside socket, not a solid disc occupying
    // the upper casing's mounting overlap. The tube rim bears at y=guideHi;
    // the remainder of this flange stays solid toward the crossbar.
    const guideHi=GANTRY-.43,guideCenter=GANTRY-.315,guideHalf=.345,
      shoulder=guideHi-guideCenter,
      guideSocket=keep(new T.LatheGeometry([
        [0,shoulder],[.296,shoulder],[.303,shoulder-.007],
        [.303,-guideHalf+.017],[.312,-guideHalf],
        [.329,-guideHalf],[.337,-guideHalf+.008],[.337,guideHalf],[0,guideHalf]
      ].map(([r,y])=>new T.Vector2(r,y)),80));
    // A captive through-slider around the fixed post and both exposed
    // guide-rail crescents. Keep the relief even at the beveled ends, so
    // traveling the guide never puts solid carriage material inside it.
    function slidingCollar(){
      const outline=new T.Shape(),opening=new T.Path(),
        x=.738,back=-.561,front=.631,c=.052,mastX=.402,mastZ=.498,
        railX=.43,railZ=.22,bore=.202,turn=Math.acos((mastX-railX)/bore);
      outline.moveTo(-x+c,-back);outline.lineTo(x-c,-back);
      outline.quadraticCurveTo(x,-back,x,-back-c);outline.lineTo(x,-front+c);
      outline.quadraticCurveTo(x,-front,x-c,-front);outline.lineTo(-x+c,-front);
      outline.quadraticCurveTo(-x,-front,-x,-front+c);outline.lineTo(-x,-back-c);
      outline.quadraticCurveTo(-x,-back,-x+c,-back);
      opening.moveTo(mastX,mastZ);
      for(let i=0;i<=32;i++){
        const a=-turn+2*turn*i/32;opening.lineTo(railX+bore*Math.cos(a),-railZ-bore*Math.sin(a));
      }
      opening.lineTo(mastX,-mastZ);opening.lineTo(-mastX,-mastZ);
      for(let i=0;i<=32;i++){
        const a=turn-2*turn*i/32;opening.lineTo(-railX-bore*Math.cos(a),-railZ-bore*Math.sin(a));
      }
      opening.lineTo(-mastX,mastZ);opening.closePath();outline.holes.push(opening);
      const g=new T.ExtrudeGeometry(outline,{depth:.695,bevelEnabled:true,
        bevelThickness:.011,bevelSize:.008,bevelSegments:2,steps:1,curveSegments:5});
      g.rotateX(-HALF);g.translate(0,-.172,0);return keep(g);
    }
    // The low tap can disappear behind a real gauge housing. Its moving
    // carriage has the very same datum and remains visible outside the tank;
    // index its actual metal faces, including the back, rather than x-raying
    // the hidden tap or inventing a reading.
    const collarBody=slidingCollar(),carriageWitness=witnessBand(collarBody,-.047,.047);
    // Keep a continuous fixed footing under the moving wheel. The depressed
    // pocket is open upward, with a real front guard beyond the wheel sweep.
    function mastFoot(width){
      const form=new T.Shape();
      const profile=[[-1.053,-.351],[1.202,-.351],[1.221,-.331],[1.221,.078],
        [1.202,.098],[1.141,.098],[1.133,.084],[1.133,-.190],[1.120,-.203],
        [.656,-.203],[.644,-.190],[.644,.085],[.628,.098],[-1.036,.098],[-1.053,.080]];
      profile.forEach(([z,y],i)=>i===0?form.moveTo(z,y):form.lineTo(z,y));form.closePath();
      const d=width-.014,g=new T.ExtrudeGeometry(form,{depth:d,bevelEnabled:true,
        bevelThickness:.007,bevelSize:.006,bevelSegments:2,steps:1});
      g.rotateY(-HALF);g.translate(d*.5,0,0);return keep(g);
    }
    const mastFootA=mastFoot(1.76),mastFootB=mastFoot(1.48);
    function gripCheek(sign){
      const profile=new T.Shape(),rim=.624,edge=.666,lo=-.138,hi=.514,
        x=y=>Math.sqrt(rim*rim-y*y);
      profile.moveTo(sign*x(lo),lo);profile.lineTo(sign*(edge-.014),lo);
      profile.quadraticCurveTo(sign*edge,lo,sign*edge,lo+.017);
      profile.lineTo(sign*edge,hi-.027);profile.quadraticCurveTo(sign*edge,hi,sign*(edge-.027),hi);
      profile.lineTo(sign*x(hi),hi);
      for(let i=1;i<=32;i++){const y=hi+(lo-hi)*i/32;profile.lineTo(sign*x(y),y);}
      profile.closePath();
      return keep(new T.ExtrudeGeometry(profile,{depth:.213,bevelEnabled:true,
        bevelThickness:.004,bevelSize:.003,bevelSegments:2,steps:1}));
    }
    const gripCheeks=[gripCheek(-1),gripCheek(1)];
    function makeProbe(key,side){
      const col=alloy(palette[key],.22),bright=mat(key==='a'?'#ef8737':'#69a4e5');
      const gx=side<0?-RX:BRX,tx=side*X;
      // Suspend the carrier outboard of the diaphragm, so the bearing and
      // stem never become solid objects in the circular sensing aperture.
      const offset=.66,guideZ=TZ+offset,journalInner=.368;
      const mast=group(rails,'mast-'+key,gx,0,RZ);
      box(mast,.76,20.89,.948,trackSkin,0,9.93,0,.126);
      mesh(mast,key==='b'?mastFootB:mastFootA,ink).name='fixed-wheel-pocket-'+key;
      box(mast,key==='b'?1.44:1.68,.24,1.606,aluminium,0,.19,-.227,.058).name='fixed-upper-shoe-'+key;
      for(const b of [-1,1]){
        disc(mast,.183,20.57,sleeve,b*.43,10.16,.22);
        fastener(mast,b*.605,.30,-.54,.103);
      }
      box(mast,1.49,.59,1.46,col,0,GANTRY+.145,0,.176);
      box(mast,1.24,.114,1.44,ferrous,0,GANTRY-.171,0,.047);
      const span=Math.abs(gx-tx);
      box(rails,span+.95,.615,.675,col,(gx+tx)*.5,GANTRY,guideZ,.14);
      box(rails,span+.57,.194,.361,ferrous,(gx+tx)*.5,GANTRY+.343,guideZ,.083);
      box(rails,1.08,.55,.62,ferrous,tx,GANTRY,guideZ,.11);
      mesh(rails,guideSocket,col,tx,guideCenter,guideZ).name='probe-guide-collar-'+key;
      box(rails,.44,.73,.400,ice,tx,GANTRY+.383,guideZ,.101);
      const arm=group(scene,'probe-arm-'+key,tx,0,TZ);
      // These two axially overlapping stages must be hollow: their
      // smaller neighbors extend through the machined ends, not the metal.
      const large=mesh(arm,outerCasing,ferrous,0,GANTRY-1,offset);
      large.scale.set(.293,1,.293);large.name='probe-outer-casing-'+key;
      const inner=disc(arm,.154,1,sleeve,0,1,offset);
      const sheath=mesh(arm,innerCasing,col,0,1,offset);
      sheath.scale.set(.210,1,.210);sheath.name='probe-intermediate-casing-'+key;
      inner.name='probe-moving-stem-'+key;
      const gimbal=group(arm,'probe-tip-'+key);
      const boss=mesh(gimbal,bearing,sleeve,0,.055,offset);boss.name='probe-outboard-bearing-'+key;
      const sightMark=mesh(boss,witnessGeometry,witnessInk);sightMark.name='probe-sight-witness-'+key;sightMark.renderOrder=1;
      box(gimbal,.329,.218,.31,ferrous,0,.205,offset,.059);
      const spindle=disc(gimbal,.071,offset-journalInner,steel,0,0,(offset+journalInner)*.5);
      spindle.rotation.x=HALF;spindle.name='probe-side-spindle-'+key;
      const rotor=group(gimbal,'probe-orientation-'+key);
      const sideDisk=(parent,r,h,m,z)=>{
        const o=disc(parent,r,h,m,0,0,z);o.rotation.x=HALF;return o;
      };
      sideDisk(rotor,.372,.147,ferrous,-.101);
      sideDisk(rotor,.401,.090,col,-.050).name='probe-head-rim-'+key;
      // The front circular face, not the centre of its metal thickness,
      // defines the exact tap point for every orientation.
      sideDisk(rotor,.309,.026,bright,-.013).name='membrane-face-'+key;
      const trim=keep(new T.TorusGeometry(.337,.030,8,40));
      mesh(rotor,trim,steel,0,0,.037);
      // Direction glyph only. It has no pressure magnitude, and is never
      // extended through the floor even if the membrane faces downward.
      const arrow=group(rotor,'normal-'+key,0,0,.04);
      sideDisk(arrow,.038,.53,bright,.267);
      const nose=mesh(arrow,new T.ConeGeometry(.092,.246,16),bright,0,0,.631);nose.rotation.x=HALF;
      const slider=group(scene,'slider-'+key,gx,0,RZ);
      const slideGuide=mesh(slider,collarBody,col);
      slideGuide.name='probe-slide-bearing-'+key;
      const gaugeMark=mesh(slideGuide,carriageWitness,witnessInk);gaugeMark.name='carriage-sight-witness-'+key;gaugeMark.renderOrder=1;
      // The two cheek pieces leave a mechanical aperture around the wheel;
      // the hub and captive shaft support it at the original grasp point.
      gripCheeks.forEach((geo,i)=>{mesh(slider,geo,ferrous,0,0,.603).name='probe-slide-cheek-'+key+'-'+i;});
      const hub=disc(slider,.205,.072,ferrous,0,0,.639);
      hub.rotation.x=HALF;hub.name='probe-slide-handle-seat-'+key;
      const wheelAxle=disc(slider,.158,.091,steel,0,0,.6805);
      wheelAxle.rotation.x=HALF;wheelAxle.name='probe-slide-handle-axle-'+key;
      const grip=group(slider,'grip-'+key,0,0,.864);
      const knob=disc(grip,.596,.373,bright,0,0,0);knob.rotation.x=HALF;
      const core=disc(grip,.455,.051,col,0,0,.205);core.rotation.x=HALF;
      const texture=paint(148,148,(c,w,h)=>{
        c.clearRect(0,0,w,h);c.fillStyle='#ffffff';c.beginPath();c.arc(w/2,h/2,w*.467,0,TAU);c.fill();
        // Two fine index marks straddle the letter on the real handle print.
        c.fillStyle='#193843';c.fillRect(.055*w,.465*h,.18*w,.07*h);c.fillRect(.765*w,.465*h,.18*w,.07*h);
        text(c,key.toUpperCase(),w*.5,h*.54,105,palette[key],w*.79);
      });
      face(grip,.718,.718,flat('#fff',{map:texture,transparent:true,depthWrite:false}),0,0,.243);
      for(let i=0;i<12;i++){
        const th=i*TAU/12;
        box(grip,.068,.11,.28,col,.575*Math.cos(th),.575*Math.sin(th),.01,.013).rotation.z=th;
      }
      const highlight=mesh(grip,keep(new T.TorusGeometry(.635,.036,8,45)),flat('#ffe08f'),0,0,.123);
      const dial=trayDial(bench,key,tx);
      return {arm,large,inner,sheath,gimbal,rotor,arrow,slider,slideGuide,grip,highlight,dial,tx};
    }
    things.a=makeProbe('a',-1);things.b=makeProbe('b',1);

    // The free liquid surface must stop at the actual solid probe sections,
    // not draw a translucent sheet *through* the telescoping sleeves or
    // rotating membrane. This is a geometric clearance only; the teacher's
    // prescribed level and point-pressure model are deliberately unchanged.
    // The direction arrow and painted witness are annotations, not solids.
    const surfaceSolids={a:[],b:[]},surfaceHalves={};
    for(const [id,m] of Object.entries(things))m.arm.traverse(o=>{
      if(!o.isMesh||o.name==='probe-sight-witness-'+id)return;
      for(let n=o;n&&n!==m.arm;n=n.parent)if(n===m.arrow)return;
      surfaceSolids[id].push(o);
    });
    const surfaceBase=cap.geometry,sectionTol=1e-7,surfaceD=D-.012;
    let surfaceW=W-.012;
    let surfaceCut=null,surfaceCapacity=0,surfaceKey='';
    const sectionCache=new WeakMap();
    function meshTopology(g){
      let c=sectionCache.get(g);if(c)return c;
      const raw=g.attributes.position.array,idx=g.index?.array??Array.from({length:raw.length/3},(_,i)=>i),
        unique=new Map(),vertices=[],vertexIds=new Int32Array(raw.length/3),edges=[],edgeIds=new Map();
      for(let i=0;i<raw.length;i+=3){
        const k=Math.round(raw[i]*1e9)+','+Math.round(raw[i+1]*1e9)+','+Math.round(raw[i+2]*1e9);
        let id=unique.get(k);
        if(id===undefined){id=vertices.length/3;unique.set(k,id);vertices.push(raw[i],raw[i+1],raw[i+2]);}
        vertexIds[i/3]=id;
      }
      const n=vertices.length/3,triangles=new Int32Array(idx.length*2);
      for(let i=0;i<idx.length;i+=3){
        const a=vertexIds[idx[i]],b=vertexIds[idx[i+1]],c=vertexIds[idx[i+2]],v=[a,b,c];
        triangles.set(v,i*2);
        for(let j=0;j<3;j++){
          const u=v[j],w=v[(j+1)%3],lo=Math.min(u,w),hi=Math.max(u,w),key=lo*n+hi;
          let id=edgeIds.get(key);
          if(id===undefined){id=edges.length/2;edgeIds.set(key,id);edges.push(lo,hi);}
          triangles[i*2+3+j]=id;
        }
      }
      c={vertices:new Float64Array(vertices),triangles,edges:new Int32Array(edges),n,
        y:new Float64Array(n),point:new Float64Array(2*(n+edges.length/2)),
        ready:new Uint8Array(n+edges.length/2)};
      sectionCache.set(g,c);return c;
    }
    const sectionLocal=new T.Matrix4(),sectionParts=[];
    function sectionAt(part,y){
      let matrix=part.matrixWorld;
      if(!scene.isScene){
        sectionParts.length=0;
        for(let n=part;n&&n!==scene;n=n.parent)sectionParts.push(n);
        sectionLocal.identity();
        for(let i=sectionParts.length-1;i>=0;i--)sectionLocal.multiply(sectionParts[i].matrix);
        matrix=sectionLocal;
      }
      const g=part.geometry,m=matrix.elements;
      if(!g.boundingBox)g.computeBoundingBox();
      const bounds=g.boundingBox.clone().applyMatrix4(matrix);
      if(y<bounds.min.y-sectionTol||y>bounds.max.y+sectionTol)return [];
      const {vertices:v,triangles:tri,edges:e,n,y:ys,point:pt,ready}=meshTopology(g),
        size=ready.length,segments=new Set(),out=[];
      for(let i=0,j=0;i<v.length;i+=3,j++)ys[j]=m[1]*v[i]+m[5]*v[i+1]+m[9]*v[i+2]+m[13]-y;
      ready.fill(0);
      // Each shared mesh edge crosses the plane once. Reuse that exact
      // endpoint for both incident triangles; no string hashing or
      // geometric re-transformation inside the moving triangle sweep.
      function vertexPoint(id){
        if(!ready[id]){
          const i=3*id,x=v[i],u=v[i+1],z=v[i+2];pt[2*id]=m[0]*x+m[4]*u+m[8]*z+m[12];
          pt[2*id+1]=m[2]*x+m[6]*u+m[10]*z+m[14];ready[id]=1;
        }
      }
      function edgePoint(k,a,b){
        const da=ys[a],db=ys[b];
        if(Math.abs(da)<=sectionTol){vertexPoint(a);return a;}
        if(da*db>=0||Math.abs(db)<=sectionTol)return -1;
        const id=n+k;
        if(!ready[id]){
          vertexPoint(a);vertexPoint(b);const t=da/(da-db),i=2*a,j=2*b,h=2*id;
          pt[h]=pt[i]+(pt[j]-pt[i])*t;pt[h+1]=pt[i+1]+(pt[j+1]-pt[i+1])*t;ready[id]=1;
        }
        return id;
      }
      for(let i=0;i<tri.length;i+=6){
        const a=tri[i],b=tri[i+1],c=tri[i+2],da=ys[a],db=ys[b],dc=ys[c],
          lo=Math.min(da,db,dc),hi=Math.max(da,db,dc);
        if(lo>sectionTol||hi<-sectionTol||hi-lo<sectionTol)continue;
        const p=edgePoint(tri[i+3],a,b),q=edgePoint(tri[i+4],b,c),r=edgePoint(tri[i+5],c,a);
        let u=-1,w=-1,third=false;
        for(const id of [p,q,r])if(id>=0){if(u<0)u=id;else if(w<0&&id!==u)w=id;else if(id!==u&&id!==w)third=true;}
        if(w<0||third)continue;
        const l=Math.min(u,w),h=Math.max(u,w),k=l*size+h;
        if(segments.has(k))continue;segments.add(k);
        out.push([[pt[2*u],pt[2*u+1]],[pt[2*w],pt[2*w+1]]]);
      }
      return out;
    }
    function exposedSurface(outlines,left,right){
      // Only edges whose x intervals overlap can cross. Sweep their
      // starts/ends together with those crossings; this avoids checking
      // every triangle edge for every strip during a teacher's drag.
      const cuts=[left,right],low=-surfaceD/2,high=surfaceD/2,lines=[];
      for(let group=0;group<outlines.length;group++)for(const [a,b] of outlines[group]){
        const l=a[0]<=b[0]?a:b,r=l===a?b:a;cuts.push(l[0],r[0]);
        if(r[0]-l[0]<=sectionTol)continue;
        const slope=(r[1]-l[1])/(r[0]-l[0]);lines.push({l:l[0],r:r[0],slope,c:l[1]-slope*l[0],group});
      }
      lines.sort((a,b)=>a.l-b.l);
      for(let i=0;i<lines.length;i++){
        const a=lines[i];
        for(let j=i+1;j<lines.length&&lines[j].l<a.r-sectionTol;j++){
          const b=lines[j];
          if(a.group===b.group||Math.abs(a.slope-b.slope)<1e-14)continue;
          const x=(b.c-a.c)/(a.slope-b.slope);
          if(x>b.l+sectionTol&&x<Math.min(a.r,b.r)-sectionTol)cuts.push(x);
        }
      }
      const xs=cuts.sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>sectionTol),
        at=(line,x)=>line.slope*x+line.c,flat=z=>({slope:0,c:z}),quads=[];
      const groups=Array.from({length:outlines.length},()=>[]),active=[];let next=0;
      for(let i=1;i<xs.length;i++){
        const l=xs[i-1],r=xs[i],mid=(l+r)/2,z=line=>at(line,mid),occupied=[];
        while(next<lines.length&&lines[next].l<mid)active.push(lines[next++]);
        for(let j=active.length-1;j>=0;j--)if(active[j].r<=mid)active.splice(j,1);
        for(const list of groups)list.length=0;
        for(const e of active)groups[e.group].push(e);
        for(const cross of groups){
          cross.sort((a,b)=>z(a)-z(b));
          for(let j=0;j+1<cross.length;j+=2)if(z(cross[j+1])-z(cross[j])>sectionTol)
            occupied.push([cross[j],cross[j+1]]);
        }
        occupied.sort((a,b)=>z(a[0])-z(b[0]));
        const emit=(lo,hi)=>{if(z(hi)-z(lo)>sectionTol)quads.push([[l,at(lo,l)],[r,at(lo,r)],[r,at(hi,r)],[l,at(hi,l)]]);};
        let edge=flat(low);
        for(const [a,b] of occupied){emit(edge,a);if(z(b)>z(edge))edge=b;}
        emit(edge,flat(high));
      }
      return quads;
    }
    function updateSurface(q){
      const y=q.params.level,key=[vesselShape,y,...['a','b'].flatMap(id=>[q.probes[id].height,q.probes[id].angle])].join('|');
      if(key===surfaceKey)return;surfaceKey=key;
      // The two probe assemblies never cross the tank centre (their
      // axes are ±4.35 cm apart). Cache each exact half independently:
      // dragging A does not recut unchanged B; a level change recuts both.
      for(const id of ['a','b']){
        const partKey=[vesselShape,y,q.probes[id].height,q.probes[id].angle].join('|');
        if(surfaceHalves[id]?.key===partKey)continue;
        things[id].arm.updateMatrixWorld(true);
        const cuts=surfaceSolids[id].map(part=>sectionAt(part,y)).filter(e=>e.length),
          left=id==='a'?-surfaceW/2:0,right=id==='a'?0:surfaceW/2;
        surfaceHalves[id]={key:partKey,cut:cuts.length>0,quads:exposedSurface(cuts,left,right)};
      }
      if(!surfaceHalves.a.cut&&!surfaceHalves.b.cut){cap.geometry=surfaceBase;return;}
      const quads=[...surfaceHalves.a.quads,...surfaceHalves.b.quads],count=quads.length*6;
      if(count>surfaceCapacity){
        if(surfaceCut){own.delete(surfaceCut);surfaceCut.dispose();}
        surfaceCapacity=Math.max(240,2**Math.ceil(Math.log2(count)));
        surfaceCut=keep(new T.BufferGeometry());
        surfaceCut.setAttribute('position',new T.BufferAttribute(new Float32Array(surfaceCapacity*3),3).setUsage(T.DynamicDrawUsage));
        surfaceCut.setAttribute('uv',new T.BufferAttribute(new Float32Array(surfaceCapacity*2),2).setUsage(T.DynamicDrawUsage));
        const normals=new Float32Array(surfaceCapacity*3);
        for(let i=2;i<normals.length;i+=3)normals[i]=1;
        surfaceCut.setAttribute('normal',new T.BufferAttribute(normals,3));
        surfaceCut.boundingBox=new T.Box3(new T.Vector3(-.5,-.5,0),new T.Vector3(.5,.5,0));
        surfaceCut.boundingSphere=new T.Sphere(new T.Vector3(),Math.SQRT1_2);
      }
      const pos=surfaceCut.attributes.position,uv=surfaceCut.attributes.uv;let i=0;
      for(const quad of quads)for(const k of [0,2,1,0,3,2]){
        const [x,z]=quad[k],u=x/surfaceW,v=-z/surfaceD;
        pos.setXYZ(i,u,v,0);uv.setXY(i++,.5+u,.5+v);
      }
      surfaceCut.setDrawRange(0,count);pos.needsUpdate=uv.needsUpdate=true;cap.geometry=surfaceCut;
    }

    // Keep the static inventory, test actual visible depth on each click.
    // Glass, the liquid, and the printed transparent face on the knob
    // do not mask a solid behind them; the actual knob cap still does.
    const opaque=[];
    scene.traverse(o=>{
      if(o.isMesh&&!o.material.transparent&&o.material.depthWrite!==false)opaque.push(o);
    });
    const gripOwner=o=>o?.parent===things.a.grip?'a':o?.parent===things.b.grip?'b':null;
    // The captive rear sleeve is an occluding guard around the guide.
    // Only the exposed carriage cheeks, axle and actual wheel can be grasped.
    const sliderOwner=o=>o?.parent===things.a.slider&&o!==things.a.slideGuide?'a':
      o?.parent===things.b.slider&&o!==things.b.slideGuide?'b':null;

    function placeProbe(m,probe){
      const bottom=probe.height,angle=probe.angle*PI/180,normal=pointToRight(angle);
      m.gimbal.position.y=bottom;
      m.rotor.quaternion.setFromAxisAngle(zAxis,angle).multiply(qy);
      // A compact sleeve telescopes around the moving stem; all members
      // meet along the same axis, no arm is drawn through a glass wall.
      const upper=guideHi,goal=bottom+.267,gap=upper-goal;
      const stage1=Math.min(4.42,gap*.53),stage2=Math.min(3.94,(gap-stage1)*.60);
      function segment(mesh,hi,len){
        mesh.position.y=hi-len*.5;mesh.scale.y=len;
      }
      segment(m.large,upper,stage1);
      segment(m.sheath,upper-stage1+.21,stage2+.23);
      segment(m.inner,upper-stage1-stage2+.15,gap-stage1-stage2+.15);
      m.slider.position.y=bottom;
      const anyDown=Math.max(0,-normal[1]);
      m.arrow.scale.z=anyDown>1e-8?clamp((bottom-.095)/(anyDown*.80),.43,1):1;
      return normal;
    }

    function update(q,selected){
      const yy=q.params.level;refreshVessel(yy);
      for(const mesh of [farFill,fill]){mesh.position.y=yy*.5;mesh.scale.y=yy;}
      waterline.position.y=yy;
      fill.userData={level:yy,rho:q.params.rho};
      depth.datum.position.y=yy;depth.g.userData={datum:yy};
      height.datum.position.y=0;height.g.userData={datum:0};
      if(depth.map.userData.last!==yy){
        rulerPrinted(depth.map,true,yy);depth.map.userData.last=yy;
      }
      for(const id of ['a','b']){
        const m=things[id],probe=q.probes[id],normal=placeProbe(m,probe);
        m.gimbal.userData={height:probe.height,depth:probe.depth,normal,status:probe.status,readingPa:probe.readingPa};
        m.highlight.visible=id===selected;
        m.dial(probe,q.precision?.rangeRelation?.[id]);
      }
      updateSurface(q);
      scene.userData={level:yy,g:q.params.g,rho:q.params.rho,probeA:q.probes.a,probeB:q.probes.b,selected};
    }

    // Only a native owner that explicitly installs comparison samples uses
    // these representative identification colors. The original independent
    // experiment retains its original water material at every density.
    const setSampleTint=rho=>{
      const swatch=rho===800?['#dbc38b','#c8a064','#e5ce9e','#b28b42']:rho===1200?['#afd0c8','#75aaa0','#b7d8d0','#508b83']:['#84c6d8','#67b5cf','#91cfdc','#408c9e'];
      [waterFar,waterNear,waterFace,line].forEach((m,i)=>m.color.set(swatch[i]));
    };
    return {things,height,depth,opaque,gripOwner,sliderOwner,placeProbe,panes,glassTint,glassBack,update,useVesselShape,vesselProfile,setSampleTint,
      vesselParts:Object.freeze([...vesselShell,gfloor,farFill,fill,cap,...meniscus]),get vesselShape(){return vesselShape;}};
  }
  function buildComparisonTray(T,r,document){
 const root=new T.Group();root.name='comparison-liquid horizontal sample tray';root.position.set(0,-1.9595,9.98);r.add(root);const mats=[],geos=[];
 const mat=(color,opts={})=>{const m=new T.MeshStandardMaterial({color,roughness:.46,metalness:.13,...opts});mats.push(m);return m;};
 const ivory=mat('#e6efeb'),steel=mat('#9caeb0',{metalness:.45}),dark=mat('#26464c'),rubber=mat('#25343c',{roughness:.88}),samples=[];
 function mesh(p,name,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.name=name;o.position.set(x,y,z);p.add(o);geos.push(g);return o;}
 function box(p,name,w,h,d,m,x=0,y=0,z=0){return mesh(p,name,new T.BoxGeometry(w,h,d),m,x,y,z);}
 const base=box(root,'comparison tray seated body',10.0,.14,2.15,ivory,0,.11,0);
 for(const z of [-.74,.74])for(const x of [-4.30,0,4.30])box(root,'tray non-slip footing',.70,.04,.42,rubber,x,.02,z);
 for(const z of [-.95,.95])box(root,'tray raised keeper rail',9.84,.14,.19,dark,0,.22,z);
 for(const x of [-4.92,4.92])box(root,'tray end rim',.14,.14,1.85,steel,x,.22,0);
 const rhos=[800,1000,1200],colors=['#cfa46b','#74bcd6','#7ca9a0'];
 for(let i=0;i<3;i++){
  const x=[-3.25,0,3.25][i],rho=rhos[i],g=new T.Group();g.name='comparison sample '+rho;g.position.x=x;root.add(g);
  // Two actual concave rubber saddles: a circular relief seats the
  // horizontal vial without a solid box occupying its lower body.
  for(const dx of [-.64,.57]){
    const groove=.3595,y0=.55,top=.44,baseY=.18,half=.48,alpha=Math.asin((top-y0)/groove),shape=new T.Shape();
    const xL=-groove*Math.cos(alpha),xR=-xL;shape.moveTo(-half,baseY);shape.lineTo(-half,top);shape.lineTo(xL,top);
    for(let k=0;k<=40;k++){const a=Math.PI-alpha+(Math.PI+2*alpha)*k/40;shape.lineTo(groove*Math.cos(a),y0+groove*Math.sin(a));}
    shape.lineTo(half,top);shape.lineTo(half,baseY);shape.closePath();
    const saddle=new T.ExtrudeGeometry(shape,{depth:.27,steps:1,bevelEnabled:false});saddle.translate(0,0,-.135);saddle.rotateY(Math.PI/2);
    mesh(g,'closed concave rubber vial cradle',saddle,rubber,dx,0,-.26);
  }
  const glass=mat('#e7f5fb',{transparent:true,opacity:.32,depthWrite:false,roughness:.13,metalness:0});
  const profile=[[0,-1.03],[.31,-1.03],[.36,-.93],[.36,.67],[.31,.82],[.24,.91],[.24,1.12],[0,1.12]].map(([x,y])=>new T.Vector2(x,y));
  const bottle=mesh(g,'real closed horizontal vial',new T.LatheGeometry(profile,48),glass,0,.55,-.26);bottle.rotation.z=-Math.PI/2;
  // Actual horizontal fluid in the sealed reference sample. The fill
  // occupies a circular-segment cross-section, with a real flat chord.
  const R=.29,alpha=Math.asin(.05/R),shape=new T.Shape();for(let k=0;k<=48;k++){const t=Math.PI-alpha+(Math.PI+2*alpha)*k/48,x=R*Math.cos(t),y=R*Math.sin(t);if(k===0)shape.moveTo(x,y);else shape.lineTo(x,y);}shape.closePath();
  const liquidGeo=new T.ExtrudeGeometry(shape,{depth:1.78,steps:1,bevelEnabled:false});liquidGeo.translate(0,0,-.89);liquidGeo.rotateY(Math.PI/2);
  const liquid=mesh(g,'actual sample liquid horizontal level',liquidGeo,mat(colors[i],{transparent:true,opacity:.58,depthWrite:false,roughness:.19,metalness:0}),-.10,.55,-.26);
  const cap=mesh(g,'closed horizontal sample cap',new T.CylinderGeometry(.285,.285,.33,40),dark,1.16,.55,-.26);cap.rotation.z=-Math.PI/2;
  for(let k=0;k<24;k++){const t=k*Math.PI*2/24,o=box(g,'cap machined grip',.24,.026,.036,steel,1.16,.55+.287*Math.sin(t),-.26+.287*Math.cos(t));o.rotation.x=-t;}
  // An actual low supported label plaque in each tray bay is readable
  // without falsely treating the representative liquid hue as density.
  const glyph=document.createElement('canvas');glyph.width=520;glyph.height=158;const ctx=glyph.getContext('2d');ctx.fillStyle='#e5efeb';ctx.fillRect(0,0,520,158);ctx.strokeStyle='#9eaead';ctx.lineWidth=4;ctx.strokeRect(4,4,512,150);ctx.fillStyle='#173e49';ctx.font='bold 112px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(rho),200,71,350);ctx.font='bold 47px Arial,sans-serif';ctx.fillText('kg/m³',423,83,150);
  const map=new T.CanvasTexture(glyph);map.colorSpace=T.SRGBColorSpace;const ink=new T.MeshBasicMaterial({map});mats.push(ink);
  // Seed the ink on the real inclined physical plaque, seated on its heel.
  const y=.35,z=.61,plate=box(g,'sample density engraved plaque '+rho,2.8,.48,.07,ivory,0,y,z);plate.rotation.x=-.55;
  const plaqueFace=mesh(plate,'actual sample density ink '+rho,new T.PlaneGeometry(2.68,.43),ink,0,0,.037);
  for(const dx of [-1.13,1.13])box(g,'label heel seat',.23,.16,.20,steel,dx,.24,.73);
  const essential=Object.freeze([bottle,cap,liquid,plate,plaqueFace]);
  samples.push(Object.freeze({rho,group:g,cap,plate,liquid,bottle,essential}));
 }
 const handle=box(root,'comparison tray front physical grasp rail',9.40,.17,.13,steel,0,.31,1.00);
 const selectedMat=mat('#b9dfce',{roughness:.48}),parts=[],owners=new Map();
 root.traverse(o=>{if(o.isMesh)parts.push(o);});
 for(const sample of samples)sample.group.traverse(o=>{if(o.isMesh)owners.set(o,sample);});
 const bounds=new T.Box3();root.updateWorldMatrix(true,true);
 for(const o of parts){const p=o.geometry.attributes.position,v=new T.Vector3();for(let i=0;i<p.count;i++)bounds.expandByPoint(r.worldToLocal(o.localToWorld(v.fromBufferAttribute(p,i))));}
 const select=rho=>{for(const sample of samples)sample.plate.material=rho===sample.rho?selectedMat:ivory;};
 return Object.freeze({root,samples:Object.freeze(samples),base,handle,parts:Object.freeze(parts),bounds,owner:o=>owners.get(o)??null,select,
   dispose(){root.removeFromParent();geos.forEach(g=>g.dispose());mats.forEach(m=>{m.map?.dispose?.();m.dispose();});}});
  }

  function fitLocalCamera(target,rig,view,w,h,orbit,aimShift){
    const aspect=w/h,aim=[0,9.57,0];
    if(view==='front'||view==='side'){
      target.position.set(0,aim[1],52);target.up.set(0,1,0);
    }else if(view==='top'||view==='overhead'){
      target.position.set(0,52+aim[1],0);target.up.set(0,0,-1);
    }else{
      const s={azimuth:finite(rig?.azimuth,STANDARD.azimuth),elevation:finite(rig?.elevation,STANDARD.elevation)},
        pose=orbit.pose(s,aim,52);
      target.position.set(...pose.position);target.up.set(...pose.up);
    }
    target.lookAt(...aim);target.updateMatrixWorld(true);
    const m=target.matrixWorldInverse.elements;
    let loX=Infinity,loY=Infinity,hiX=-Infinity,hiY=-Infinity;
    function frameBox(x0,x1,y0,y1,z0,z1){
      for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1]){
        const a=m[0]*x+m[4]*y+m[8]*z+m[12],b=m[1]*x+m[5]*y+m[9]*z+m[13];
        loX=Math.min(loX,a);hiX=Math.max(hiX,a);loY=Math.min(loY,b);hiY=Math.max(hiY,b);
      }
    }
    frameBox(-BW*.5,BW*.5,-2.0,1.53,-BD*.5,BD*.5);
    frameBox(-W*.5-.4,W*.5+.4,-.13,H+.10,-D*.5-.29,D*.5+.77);
    frameBox(-13.14,14.09,-.49,21.19,.22,2.54);
    frameBox(-12.24,12.24,H-.15,H+1.36,D*.5+.27,D*.5+.72);
    const dx=(loX+hiX)*.5,dy=(loY+hiY)*.5;
    aimShift.set(m[0]*dx+m[1]*dy,m[4]*dx+m[5]*dy,m[8]*dx+m[9]*dy);
    target.position.add(aimShift);target.updateMatrixWorld(true);
    const zoom=clamp(finite(rig?.zoom,1),.72,2.45);
    const fr=Math.max(((hiX-loX)*.5+.28)/aspect,(hiY-loY)*.5+.27)/zoom;
    // Translate the orthographic window, not the instrument or its measured
    // coordinates. A zero offset is the original full-workbench camera.
    const limit=Math.max(0,zoom-1),sx=clamp(finite(rig?.frameX),-limit,limit),
      sy=clamp(finite(rig?.frameY),-limit,limit);
    target.top=fr*(1-sy);target.bottom=fr*(-1-sy);
    target.right=fr*aspect*(1-sx);target.left=fr*aspect*(-1-sx);
    target.updateProjectionMatrix();
  }

  // Owner-supplied Three and document; the only canvases are the authored
  // 2D engraving textures. No hidden renderer, iframe, animation clock,
  // global lights, or read/save authority is created or borrowed here.
  function buildApparatus(T,{parent=null,document:doc=root.document,core=root.PressureCore,
      orbit=root.BuoyancyOrbit,maxAnisotropy=1,comparisonSamples=false}={}){
    if(!T?.Group||!doc?.createElement||!core?.solve||!core?.observationKey||!orbit?.pose||
      (parent!==null&&!parent?.isObject3D))return null;
    const rig=new T.Group(),own=new Set();rig.name='pressure apparatus | original dual hydrostatic probes (cm)';
    let body,sampleTray=null,current=null,selection=null,disposed=false;
    function dispose(){
      if(disposed)return false;disposed=true;sampleTray?.dispose();rig.removeFromParent();
      for(const asset of own)asset.dispose?.();
      own.clear();rig.clear();return true;
    }
    const V=(...a)=>new T.Vector3(...a),localAxes=new T.Matrix4(),basisX=V(),basisY=V(),basisZ=V(),
      sceneQ=new T.Quaternion(),offset=V(),eyeLocal=V(),inverse=new T.Matrix4(),shift=V(),
      ray=new T.Raycaster(),point=V(),ndc=V(),nm=new T.Vector2();
    const shown=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true;};
    const under=(o,ancestor)=>{for(let p=o;p;p=p.parent)if(p===ancestor)return true;return false;};
    const shownMaterial=m=>m?.visible!==false&&m?.colorWrite!==false;
    const materialAt=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
    const solid=m=>m&&m.visible!==false&&m.depthWrite!==false&&(!m.transparent||(m.opacity??1)>=.999);
    // Uniform scale / rigid orientation is required to preserve the surveyed
    // depths, circles, normal vectors and pressure readouts of this instrument.
    function scaleNow(){
      rig.updateWorldMatrix(true,false);const m=rig.matrixWorld;
      if(!m.elements.every(Number.isFinite)||!(m.determinant()>0))return null;
      basisX.setFromMatrixColumn(m,0);basisY.setFromMatrixColumn(m,1);basisZ.setFromMatrixColumn(m,2);
      const k=basisX.length(),e=k*1e-7;
      if(k<1e-7||Math.abs(basisY.length()-k)>e||Math.abs(basisZ.length()-k)>e||
        Math.abs(basisX.dot(basisY))>k*e||Math.abs(basisX.dot(basisZ))>k*e||Math.abs(basisY.dot(basisZ))>k*e)return null;
      return k;
    }
    function applySolution(raw=core.defaults,selected=null){
      if(disposed||!raw||!['a','b',null].includes(selected)||!scaleNow())return false;
      // Recompute from original exact-decimal source, never trust supplied
      // probe numbers. A solved PressureCore object retains its exact params.
      if('ok' in Object(raw)&&(!raw.ok||!core.observationKey(raw.params)))return false;
      const q=core.solve(raw.ok===true?raw.params:raw);if(!q?.ok)return false;
      const key=core.observationKey(q.params);
      if(!current||key!==core.observationKey(current.params)||selected!==selection)body.update(q,selected);
      if(sampleTray){sampleTray.select(q.params.rho);body.setSampleTint(q.params.rho);}
      current=q;selection=selected;rig.updateWorldMatrix(true,true);return true;
    }
    // Geometry only: any UI owner must still authorize the exact fresh draw.
    function setVesselShape(shape){
      if(disposed||!current||!scaleNow()||!body.useVesselShape(shape,current,selection))return false;
      rig.updateWorldMatrix(true,true);return true;
    }
    // Pose an *owner-provided* free-standing orthographic inspection camera
    // to the original rig's framing. The camera is not stored, added, drawn
    // or disposed by the apparatus. The gallery's own renderer submits it.
    function poseNear(camera,view={},w,h){
      if(disposed||!current||!camera?.isOrthographicCamera||camera.parent||
        !Number.isFinite(w)||!Number.isFinite(h)||w<30||h<30||!shown(rig))return false;
      const k=scaleNow();if(!k)return false;
      fitLocalCamera(camera,view,'orbit',w,h,orbit,shift);
      // Donor fit is orthographic; shorten the 52 cm-unit eye distance to
      // 25 1/3 units (0.76 m at the proposed .030 mount), without enlarging
      // or recropping the LCD. This avoids the pavilion's rear wall.
      offset.set(0,0,-(52-76/3)).applyQuaternion(camera.quaternion);
      camera.position.add(offset).applyMatrix4(rig.matrixWorld);
      sceneQ.setFromRotationMatrix(localAxes.extractRotation(rig.matrixWorld));
      camera.quaternion.premultiply(sceneQ);camera.up.applyQuaternion(sceneQ);
      camera.left*=k;camera.right*=k;camera.top*=k;camera.bottom*=k;
      camera.near=.01*k;camera.far=130*k;camera.zoom=1;camera.updateMatrixWorld(true);camera.updateProjectionMatrix();
      return true;
    }
    // Same actual orthographic eye, same rig and scene; a temporary close
    // crop of the real sample tray. No independent renderer, fake image or
    // overlay target. Original full-orbit camera stays owned by the hall.
    function poseSampleNear(camera,view={},w,h){
      if(!sampleTray||disposed||!current||!camera?.isOrthographicCamera||camera.parent||![w,h].every(Number.isFinite)||w<30||h<30||!shown(rig))return false;
      const k=scaleNow();if(!k)return false;
      const aim=sampleTray.bounds.getCenter(V()),pose=orbit.pose(view,aim.toArray(),76/3);
      camera.position.set(...pose.position);camera.up.set(...pose.up);camera.lookAt(aim);camera.updateMatrixWorld(true);
      // The tray shell is immutable. Conservatively frame its exact
      // rig-local bounds once rather than traversing every mesh each frame.
      const b=new T.Box2(),z=sampleTray.bounds;for(const x of [z.min.x,z.max.x])for(const y of [z.min.y,z.max.y])for(const q of [z.min.z,z.max.z]){const v=V(x,y,q).applyMatrix4(camera.matrixWorldInverse);b.expandByPoint(new T.Vector2(v.x,v.y));}
      const centre=b.getCenter(new T.Vector2()),size=b.getSize(new T.Vector2()),m=camera.matrixWorldInverse.elements;
      shift.set(m[0]*centre.x+m[1]*centre.y,m[4]*centre.x+m[5]*centre.y,m[8]*centre.x+m[9]*centre.y);
      camera.position.add(shift).applyMatrix4(rig.matrixWorld);sceneQ.setFromRotationMatrix(localAxes.extractRotation(rig.matrixWorld));
      camera.quaternion.premultiply(sceneQ);camera.up.applyQuaternion(sceneQ);
      const unit=Math.max((size.x+.46)/w,(size.y+.46)/h)*k;camera.left=-w*unit/2;camera.right=w*unit/2;camera.top=h*unit/2;camera.bottom=-h*unit/2;
      camera.near=.01*k;camera.far=130*k;camera.zoom=1;camera.updateMatrixWorld(true);camera.updateProjectionMatrix();return true;
    }
    // Pane sorting follows the actual outside camera, in instrument space.
    function faceCamera(camera){
      if(disposed||!current||!camera?.isCamera||!shown(rig)||!scaleNow())return false;
      camera.updateWorldMatrix(true,false);camera.getWorldPosition(eyeLocal);
      eyeLocal.applyMatrix4(inverse.copy(rig.matrixWorld).invert());
      if(!eyeLocal.toArray().every(Number.isFinite))return false;
      const view=body.vesselShape==='tapered'&&camera.isOrthographicCamera?camera.getWorldDirection(V()).transformDirection(inverse).negate():null;
      for(const p of body.panes){let front=Math.sign(eyeLocal[p.key])===p.s;
        if(body.vesselShape==='tapered'&&p.key==='x'){
          const edge=W/2+.19,slope=.28*edge/H;
          front=view?p.s*view.x+slope*view.y>0:p.s*eyeLocal.x+slope*eyeLocal.y>edge;
        }
        p.part.renderOrder=front?6:1;p.part.material=front?body.glassTint:body.glassBack;}
      return true;
    }
    const meters={};
    function inspectMeters(camera,world){
      // This is an explicit, geometric sight test, not a GPU frame receipt.
      // A host that wants to enable "record" must additionally attest its
      // actual submitted, visible frame for exactly the current state.
      if(disposed||!current||!camera?.isCamera||!world?.isScene||!under(rig,world)||
        !shown(rig)||!scaleNow()||!camera.projectionMatrix.elements.every(Number.isFinite))return null;
      world.updateMatrixWorld(true);camera.updateWorldMatrix(true,false);
      const blockers=[];world.traverseVisible(o=>{if(o.isMesh&&o.layers.test(camera.layers)&&
        [].concat(o.material||[]).some(solid))blockers.push(o);});
      const result={front:{},rear:{}};
      for(const end of ['front','rear'])for(const id of ['a','b']){
        const lcd=meters[end+id];let clear=0;
        if(under(lcd,rig)&&shown(lcd)&&lcd.layers.test(camera.layers)&&shownMaterial(lcd.material)){
          for(const x of [-.33,0,.33])for(const y of [-.27,0,.27]){
            // The authored LCD uses a unit plane scaled by its actual face.
            lcd.localToWorld(point.set(x,y,0));ndc.copy(point).project(camera);
            if(!ndc.toArray().every(Number.isFinite)||Math.abs(ndc.x)>=1||Math.abs(ndc.y)>=1||Math.abs(ndc.z)>=1)continue;
            ray.setFromCamera(nm.set(ndc.x,ndc.y),camera);ray.layers.mask=camera.layers.mask;
            ray.near=0;ray.far=Infinity;
            const self=ray.intersectObject(lcd,false)[0];
            if(!self||self.point.distanceToSquared(point)>1e-11)continue;
            ray.far=self.distance-Math.max(1e-7,1e-6*self.distance);
            if(!ray.intersectObjects(blockers,false).some(hit=>hit.object!==lcd&&solid(materialAt(hit))))clear++;
          }
        }
        result[end][id]=Object.freeze({clear,samples:9,all:clear===9});
      }
      return Object.freeze({kind:'geometry-only',front:Object.freeze(result.front),rear:Object.freeze(result.rear)});
    }

    // Geometry-only controls for the shared hall. Reuse the canonical
    // donor grips, exposed slider pieces, rotating membrane and liquid
    // datum. The owner still has to establish actual frame/DOM/readout
    // authority; the factory neither grants edits nor stores a journal.
    let controls=[];
    function purpose(o){
      if(!o?.isMesh)return null;
      for(const id of ['a','b'])if(o===body.things[id].highlight)return null;
      const grip=body.gripOwner(o)??body.sliderOwner(o);
      if(grip)return {kind:'height',id:grip,key:grip+'Height'};
      if(o.parent===body.depth.datum)return {kind:'level',id:null,key:'level'};
      for(let n=o;n&&n!==rig;n=n.parent)
        for(const id of ['a','b'])if(n===body.things[id].rotor)return {kind:'angle',id,key:id+'Angle'};
      return null;
    }
    const controlRay=new T.Raycaster(),controlNdc=new T.Vector2(),controlProj=new T.Vector3(),
      controlView=new T.Frustum(),controlMatrix=new T.Matrix4();
    const controlSolid=m=>solid(m)&&m.colorWrite!==false;
    function screenOf(w,c,b){
      controlProj.copy(w).project(c);
      if(!controlProj.toArray().every(Number.isFinite)||Math.abs(controlProj.z)>=1||
          Math.abs(controlProj.x)>=1||Math.abs(controlProj.y)>=1)return null;
      return {x:b.left+(controlProj.x+1)*b.width*.5,y:b.top+(1-controlProj.y)*b.height*.5};
    }
    function validBox(b){return b&&[b.left,b.top,b.width,b.height].every(Number.isFinite)&&b.width>=30&&b.height>=30;}
    function firstShared(c,w,b,x,y){
      if(!validBox(b)||![x,y].every(Number.isFinite)||x<b.left||x>b.left+b.width||y<b.top||y>b.top+b.height)return null;
      w.updateMatrixWorld(true);c.updateWorldMatrix(true,false);
      controlRay.layers.mask=c.layers.mask;controlRay.near=0;controlRay.far=Infinity;
      controlRay.setFromCamera(controlNdc.set(2*(x-b.left)/b.width-1,1-2*(y-b.top)/b.height),c);
      controlView.setFromProjectionMatrix(controlMatrix.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
      const blockers=[];
      w.traverseVisible(o=>{if(o.isMesh&&o.layers.test(c.layers)&&[].concat(o.material||[]).some(controlSolid)&&controlView.intersectsObject(o))blockers.push(o);});
      return controlRay.intersectObjects(blockers,false).find(h=>controlSolid(materialAt(h))&&screenOf(h.point,c,b))??null;
    }
    // Return only the actual solid first hit. The hall still owns all
    // camera/frame authorization, pointer capture, tap and sample commit.
    function sampleAt(camera,world,box,x,y){
      if(!sampleTray||disposed||!current||!camera?.isOrthographicCamera||!world?.isScene||!under(rig,world)||!shown(rig)||!scaleNow())return null;
      if(!validBox(box)||![x,y].every(Number.isFinite))return null;
      const edge=sampleTray.bounds,area=new T.Box2();
      // Exact projected conservative local bounds only reject distant
      // points. Actual authority remains the same current first-solid ray.
      rig.updateWorldMatrix(true,false);camera.updateWorldMatrix(true,false);
      let complete=true;
      for(const a of [edge.min.x,edge.max.x])for(const b of [edge.min.y,edge.max.y])for(const c of [edge.min.z,edge.max.z]){
        const v=rig.localToWorld(V(a,b,c)).project(camera);if(!v.toArray().every(Number.isFinite)||Math.abs(v.z)>=1){complete=false;continue;}
        area.expandByPoint(new T.Vector2(box.left+(v.x+1)*box.width*.5,box.top+(1-v.y)*box.height*.5));
      }
      if(complete&&(x<area.min.x||x>area.max.x||y<area.min.y||y>area.max.y))return null;
      const direct=firstShared(camera,world,box,x,y),own=h=>!!h&&under(h.object,sampleTray.root);
      if(own(direct)){const sample=sampleTray.owner(direct.object);return Object.freeze({part:direct.object,sample,rho:sample?.rho??null,x,y});}
      // The separate accessible density-row entry makes opening a thin
      // physical tray possible without enlarging a hit region through a
      // neighbouring instrument or supporting bench. No offset rays.
      return null;
    }
    // A teaching sample may be physically reachable from its unprinted
    // back, but that does not make its density identifiable. Authorize a
    // visible numeral only on the real current label, with front-facing
    // physical geometry, enough projected size and the true first rays.
    function sampleIdentity(camera,world,box,sample){
      if(!sampleTray?.samples.includes(sample)||disposed||!current||!camera?.isOrthographicCamera||!world?.isScene||
        !under(rig,world)||!shown(rig)||!validBox(box)||!scaleNow())return null;
      const ink=sample.essential[4],geo=ink?.geometry,mat=ink?.material;
      if(!ink?.isMesh||!geo?.attributes?.position?.count||!mat?.map||!shown(ink)||!controlSolid(mat))return null;
      world.updateMatrixWorld(true);camera.updateWorldMatrix(true,false);
      const normal=V(0,0,1).transformDirection(ink.matrixWorld),toward=camera.getWorldDirection(V()).negate();
      if(normal.dot(toward)<.35)return null;
      geo.computeBoundingBox();const z=geo.boundingBox;if(!z||!z.min.toArray().every(Number.isFinite)||!z.max.toArray().every(Number.isFinite))return null;
      const point=(x,y)=>screenOf(ink.localToWorld(V(z.min.x+(z.max.x-z.min.x)*x,z.min.y+(z.max.y-z.min.y)*y,0)),camera,box),
        corners=[[0,0],[1,0],[1,1],[0,1]].map(p=>point(...p));
      if(corners.some(x=>!x))return null;
      const [a,b,c]=corners,w=Math.hypot(b.x-a.x,b.y-a.y),h=Math.hypot(c.x-b.x,c.y-b.y),
        area=Math.abs((b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x));
      if(w<36||h<10||area<340)return null;
      // All rays in this operation share one exact, immutable current
      // scene/camera candidate list. No reuse across draws or gestures.
      controlRay.layers.mask=camera.layers.mask;controlRay.near=0;controlRay.far=Infinity;
      controlView.setFromProjectionMatrix(controlMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));const blockers=[];
      world.traverseVisible(o=>{if(o.isMesh&&o.layers.test(camera.layers)&&[].concat(o.material||[]).some(controlSolid)&&controlView.intersectsObject(o))blockers.push(o);});
      const points=[];
      for(const x of [.18,.38,.57])for(const y of [.30,.70]){
        const p=point(x,y);if(!p)return null;
        controlRay.setFromCamera(controlNdc.set(2*(p.x-box.left)/box.width-1,1-2*(p.y-box.top)/box.height),camera);
        const h=controlRay.intersectObjects(blockers,false).find(v=>controlSolid(materialAt(v))&&screenOf(v.point,camera,box));
        if(h?.object!==ink)return null;points.push(p);
      }
      return Object.freeze({ink,points:Object.freeze([...corners,...points]),width:w,height:h,area});
    }
    function beginSharedControl(camera,world,box,x,y){
      if(disposed||!current||!camera?.isOrthographicCamera||!world?.isScene||!under(rig,world)||!shown(rig)||!scaleNow()||!validBox(box))return null;
      const b=Object.freeze({left:box.left,top:box.top,width:box.width,height:box.height});
      const hit=firstShared(camera,world,b,x,y),kind=purpose(hit?.object);
      if(!kind||!under(hit.object,rig)||!controls.includes(hit.object))return null;
      rig.updateWorldMatrix(true,false);camera.updateWorldMatrix(true,false);
      const matrix=rig.matrixWorld.clone(),inv=matrix.clone().invert(),eyeMatrix=camera.matrixWorld.clone(),lens=camera.projectionMatrix.clone();
      const part=hit.object,grasp=part.worldToLocal(hit.point.clone()),owner=kind.id?body.things[kind.id]:body.depth,
        from=owner===body.depth?owner.datum.getWorldPosition(V()):owner.gimbal.getWorldPosition(V()),localFrom=from.clone().applyMatrix4(inv);
      // Projection measures one actual authored centimetre, not screen Y.
      // A marker near a viewport edge may still have a valid vertical axis;
      // derive it directly from the projection even if the extrapolated cm
      // falls outside the clipping rectangle.
      const coords=p=>{const n=p.clone().project(camera);return[(n.x+1)*b.width/2,(1-n.y)*b.height/2];};
      const ca=coords(from),cb=coords(localFrom.clone().add(V(0,1,0)).applyMatrix4(matrix)),
        dx=cb[0]-ca[0],dy=cb[1]-ca[1],d=dx*dx+dy*dy;
      const localDirection=controlRay.ray.direction.clone().transformDirection(inv);
      if(kind.kind==='height'&&d<2.10||kind.kind==='level'&&(d<6.25||Math.abs(localDirection.z)<.15)||
         kind.kind==='angle'&&Math.abs(localDirection.z)<.35)return null;
      const source=current.params[kind.key],height=kind.id?current.probes[kind.id].height:null;
      function valid(c=camera,w=world,r=b){
        rig.updateWorldMatrix(true,false);camera.updateWorldMatrix(true,false);
        return !disposed&&current&&c===camera&&w===world&&shown(rig)&&under(rig,world)&&scaleNow()&&
          matrix.equals(rig.matrixWorld)&&eyeMatrix.equals(camera.matrixWorld)&&lens.equals(camera.projectionMatrix)&&
          validBox(r)&&r.left===b.left&&r.top===b.top&&r.width===b.width&&r.height===b.height&&
          (kind.kind!=='angle'||current.probes[kind.id].height===height);
      }
      function directionAt(u,v){
        controlRay.setFromCamera(controlNdc.set(2*(u-b.left)/b.width-1,1-2*(v-b.top)/b.height),camera);
        const o=controlRay.ray.origin.clone().applyMatrix4(inv),dir=controlRay.ray.direction.clone().transformDirection(inv);
        if(Math.abs(dir.z)<.35)return null;
        const t=(localFrom.z-o.z)/dir.z;if(!(t>0))return null;
        const p=o.addScaledVector(dir,t).sub(localFrom);return Math.hypot(p.x,p.y)<.18?null:Math.atan2(p.y,p.x)*180/PI;
      }
      const pressed=kind.kind==='angle'?directionAt(x,y):null;
      const inside=(u,v)=>[u,v].every(Number.isFinite)&&u>=b.left&&u<=b.left+b.width&&v>=b.top&&v<=b.top+b.height;
      function sample(u,v){
        if(!valid()||!inside(u,v))return null;
        if(kind.kind==='angle'){
          const direction=directionAt(u,v);if(direction===null)return null;
          const angle=pressed===null?direction:source+direction-pressed;return (Math.round(angle)%360+360)%360;
        }
        const vx=u-x,vy=v-y;
        if(kind.kind==='level'&&Math.abs(vx*dy-vy*dx)/Math.sqrt(d)>Math.max(18,Math.sqrt(d)*.55))return null;
        const delta=(vx*dx+vy*dy)/d;if(!Number.isFinite(delta))return null;
        const ends=core.limits[kind.key];return clamp(source+delta,ends[0],ends[1]);
      }
      function witness(c,w,r){
        if(!valid(c,w,r)||!shown(part)||!under(part,rig))return null;
        // The exact originally grasped point rides the real moving mesh.
        // Other material of the same physical control may be in front,
        // but a ruler, guard, tank, another probe or any external obstacle
        // cannot silently turn the old grasp into a new command.
        const at=screenOf(part.localToWorld(grasp.clone()),c,r);if(!at)return null;
        const front=firstShared(c,w,r,at.x,at.y),p=purpose(front?.object);
        return p&&p.kind===kind.kind&&p.id===kind.id&&under(front.object,rig)&&controls.includes(front.object)?
          Object.freeze({part:front.object,x:at.x,y:at.y}):null;
      }
      return Object.freeze({...kind,part,source,valid,sample,witness});
    }

    try{
      body=makeInstrument(T,rig,doc,Math.min(8,Math.max(1,finite(maxAnisotropy,1))),own);
      if(comparisonSamples===true)sampleTray=buildComparisonTray(T,rig,doc);
      for(const end of ['front','rear'])for(const id of ['a','b'])
        meters[end+id]=rig.getObjectByName('lcd-'+(end==='rear'?'rear-':'')+id);
      controls=Object.freeze(body.opaque.filter(o=>purpose(o)));
      if(parent)parent.add(rig);
      if(!applySolution(core.defaults)){dispose();return null;}
    }catch(error){dispose();throw error;}
    return Object.freeze({root:rig,applySolution,poseNear,faceCamera,inspectMeters,beginSharedControl,controlParts:controls,dispose,
      setVesselShape,vesselParts:body.vesselParts,vesselProfile:()=>current?body.vesselProfile(current.params.level):null,
      sampleTray,poseSampleNear,sampleAt,sampleIdentity,
      get vesselShape(){return body.vesselShape;},get solution(){return current;},get disposed(){return disposed;}});
  }

  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe8f5f7,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const original=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 42% 34%, #faffff 0%, #eef7f8 50%, #dbe9ef 100%)';
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,130);
    scene.add(new T.HemisphereLight(0xf8ffff,0xc9dce0,1.62));
    const key=new T.DirectionalLight(0xfffbeb,1.86),fillLight=new T.DirectionalLight(0xcbe9ff,.91);
    key.position.set(-6,12,8);fillLight.position.set(9,5,-8);scene.add(key,fillLight);
    const own=new Set();
    const body=makeInstrument(T,scene,root.document,Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1),own),
      {things,height,depth,opaque,gripOwner,sliderOwner,placeProbe,panes,glassTint,glassBack,update}=body;
    const cursor=new T.Vector2(),temp=new T.Vector3(),ray=new T.Raycaster(),aimShift=new T.Vector3();
    // One synchronous pointer contact can query the same original ray for
    // grip, turn, ruler and datum. Keep full sorted hits, not one filtered hit.
    // No hit cache survives a pointer handler, scene preview or render.
    let contactHits=null;
    function withContactHits(callback){
      const previous=contactHits;contactHits=[];
      try{return callback();}
      finally{if(previous)previous.length=0;contactHits=previous;}
    }
    function opaqueHits(){
      if(!contactHits)return ray.intersectObjects(opaque,false);
      const key=[...ray.ray.origin.toArray(),...ray.ray.direction.toArray(),ray.near,ray.far,ray.layers.mask,ray.camera];
      const cached=contactHits.find(r=>r.key.every((v,i)=>Object.is(v,key[i])));
      if(cached)return cached.hits;
      const hits=ray.intersectObjects(opaque,false);contactHits.push({key,hits});return hits;
    }
    const firstSolid=()=>opaqueHits().find(hit=>hit.object.visible)?.object;
    let width=1,heightPx=1,dpr=0,dead=false,last=null,selectedLast=null,isReady=false;
    const fitCamera=(target,rig,view,w,h)=>fitLocalCamera(target,rig,view,w,h,orbit,aimShift);
    function frame(rig,view){
      fitCamera(camera,rig,view,width,heightPx);
      const tapered=body.vesselShape==='tapered',axis=tapered?camera.getWorldDirection(new T.Vector3()).negate():null;
      for(const pane of panes){
        let facing=Math.sign(camera.position[pane.key])===pane.s;
        // Same actual sloped-side normal rule as the native donor.
        if(tapered&&pane.key==='x')facing=pane.s*axis.x+.28*(W/2+.19)/H*axis.y>0;
        pane.part.renderOrder=facing?6:1;pane.part.material=facing?glassTint:glassBack;
      }
      isReady=true;
    }
    function projectPoint(p){
      temp.copy(p).project(camera);return[(temp.x+1)*width*.5,(1-temp.y)*heightPx*.5];
    }
    const projected=new T.Vector3();
    function projectProbe(id){
      if(dead||!isReady||!things[id])return null;
      return projectPoint(things[id].gimbal.getWorldPosition(projected));
    }
    function projectGrip(id){
      if(dead||!isReady||!things[id])return null;
      return projectPoint(things[id].grip.getWorldPosition(projected));
    }
    const from=new T.Vector3(),to=new T.Vector3();
    const rect=()=>canvas.getBoundingClientRect?.()||{left:0,top:0,width,height:heightPx};
    function verticalDelta(x0,y0,x1,y1){
      if(dead||!isReady)return null;
      const a=projectPoint(from.set(0,0,0)),b=projectPoint(to.set(0,1,0)),r=rect();
      const dx=(b[0]-a[0])*r.width/width,dy=(b[1]-a[1])*r.height/heightPx,d=dx*dx+dy*dy;
      if(d<2.10||![x0,y0,x1,y1].every(Number.isFinite))return null;
      return ((x1-x0)*dx+(y1-y0)*dy)/d;
    }
    // The diaphragm turns on the actual Z spindle. The projected direction can
    // be dragged out into the water; do not force a finger to trace a tiny rim.
    function openHeadTurn(x,y){
      if(dead||!isReady||!last||![x,y].every(Number.isFinite))return null;
      const box=rect(),inside=(u,v)=>u>=box.left&&v>=box.top&&u<=box.left+box.width&&v<=box.top+box.height;
      if(box.width<30||box.height<30||!inside(x,y))return null;
      const aim=(u,v)=>{cursor.set((u-box.left)*2/box.width-1,1-(v-box.top)*2/box.height);ray.setFromCamera(cursor,camera);};
      aim(x,y);
      // Edge-on projections collapse different physical angles onto one line.
      if(Math.abs(ray.ray.direction.z)<.35)return null;
      const headOf=o=>{
        for(let p=o;p;p=p.parent){
          if(p===things.a.rotor)return 'a';
          if(p===things.b.rotor)return 'b';
        }
        return null;
      };
      const visible=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
      const first=opaqueHits().find(h=>visible(h.object))?.object;
      const id=headOf(first);if(!id)return null; // real head or its visible normal arrow, never an occluded/invisible handle
      const center=things[id].gimbal.getWorldPosition(new T.Vector3()),at=new T.Vector3(),
        world=camera.matrixWorld.clone(),projection=camera.projectionMatrix.clone(),sourceHeight=last.probes[id].height;
      const valid=()=>{const r=rect();return !dead&&isReady&&r.left===box.left&&r.top===box.top&&r.width===box.width&&r.height===box.height&&
        world.equals(camera.matrixWorld)&&projection.equals(camera.projectionMatrix)&&last?.probes[id].height===sourceHeight;};
      function directionAt(u,v){
        if(!valid()||!inside(u,v))return null;
        aim(u,v);const d=(center.z-ray.ray.origin.z)/ray.ray.direction.z;if(!(d>0))return null;
        ray.ray.at(d,at).sub(center);if(Math.hypot(at.x,at.y)<.18)return null;
        return Math.atan2(at.y,at.x)*180/PI;
      }
      // A teacher can hold the outer metal rim as well as the direction
      // arrow. Their physical grasp is not necessarily the facing normal:
      // retain its initial angular offset rather than turning the membrane
      // abruptly toward the pressed side on the first movement. A central
      // grasp has no polar bearing, so keep its original point-to-face mode.
      const pressed=directionAt(x,y),original=last.probes[id].angle;
      return {id,valid,inside,angleAt(u,v){
        const direction=directionAt(u,v);if(direction===null)return null;
        const angle=pressed===null?direction:original+direction-pressed;
        return (Math.round(angle)%360+360)%360;
      }};
    }
    function pick(clientX,clientY){
      if(dead||!isReady||verticalDelta(clientX,clientY,clientX,clientY)===null)return null;
      const r=rect(),x=clientX-r.left,y=clientY-r.top;
      if(x<0||x>r.width||y<0||y>r.height)return null;
      cursor.set(2*x/r.width-1,1-2*y/r.height);ray.setFromCamera(cursor,camera);
      const first=firstSolid();
      // Its visible moving carriage is part of the same control. A ruler,
      // rail or any other solid in front still blocks the gesture.
      if(first)return gripOwner(first)??sliderOwner(first);
      // A small touch allowance may extend into empty canvas beside a
      // visible grip, never onto the nearest opaque rail, stand, or dial.
      const space=Math.min(14,Math.max(8,r.height/(camera.top-camera.bottom)*.78));
      let chosen=null,distance=Infinity;
      for(const id of ['a','b']){
        const cv=projectPoint(things[id].grip.getWorldPosition(projected));
        const sx=cv[0]*r.width/width,sy=cv[1]*r.height/heightPx,n=Math.hypot(x-sx,y-sy);
        if(n>space||n>=distance)continue;
        cursor.set(2*sx/r.width-1,1-2*sy/r.height);ray.setFromCamera(cursor,camera);
        if(gripOwner(firstSolid())===id){chosen=id;distance=n;}
      }
      return chosen;
    }
    // Let the instructor sight the actual surveyed scale at eye level. Do
    // not mistake a mast, a knob or the reverse of an opaque scale for ink.
    // The sliding liquid-zero pointer is on the real depth ruler. Capture
    // its original projected vertical axis, not screen-space up/down.
    function openLevelSlide(x,y){
      if(dead||!isReady||!last?.ok||![x,y].every(Number.isFinite))return null;
      const b=rect(),inside=(u,v)=>u>=b.left&&u<=b.left+b.width&&v>=b.top&&v<=b.top+b.height;
      if(b.width<30||b.height<30||!inside(x,y))return null;
      cursor.set(2*(x-b.left)/b.width-1,1-2*(y-b.top)/b.height);ray.setFromCamera(cursor,camera);
      if(Math.abs(ray.ray.direction.z)<.15)return null;
      const picked=firstSolid();
      if(!picked||picked.parent!==depth.datum)return null;
      const a=projectPoint(new T.Vector3(0,0,0)),q=projectPoint(new T.Vector3(0,1,0)),
        dx=(q[0]-a[0])*b.width/width,dy=(q[1]-a[1])*b.height/heightPx,d=dx*dx+dy*dy;
      if(d<6.25)return null;
      const m=camera.matrixWorld.clone(),p=camera.projectionMatrix.clone(),source=last.params.level;
      const valid=()=>{const r=rect();return !dead&&isReady&&r.width>=30&&r.height>=30&&b.left===r.left&&
        b.top===r.top&&b.width===r.width&&b.height===r.height&&m.equals(camera.matrixWorld)&&p.equals(camera.projectionMatrix);};
      return {valid,inside,levelAt(u,v){
        if(!valid()||!inside(u,v))return null;
        const vx=u-x,vy=v-y,cross=Math.abs(vx*dy-vy*dx)/Math.sqrt(d);
        if(cross>Math.max(18,Math.sqrt(d)*.55))return null;
        const level=source+(vx*dx+vy*dy)/d;
        return Number.isFinite(level)?clamp(level,3,18):null;
      }};
    }
    function rulerFaceAt(x,y){
      if(dead||!isReady||![x,y].every(Number.isFinite))return null;
      const b=rect(),u=(x-b.left)/b.width,v=(y-b.top)/b.height;
      if(!(b.width>0&&b.height>0&&u>=0&&u<=1&&v>=0&&v<=1))return null;
      cursor.set(2*u-1,1-2*v);ray.setFromCamera(cursor,camera);
      if(Math.abs(ray.ray.direction.z)<.15)return null;
      const nearest=firstSolid();if(!nearest)return null;
      for(const [id,ruler] of [['depth',depth],['height',height]]){
        if(nearest===ruler.front)return id+':front';
        if(nearest===ruler.rear)return id+':rear';
        if(nearest.parent===ruler.datum)return id+':'+(ray.ray.direction.z<0?'front':'rear');
      }
      return null;
    }
    const sceneSize=()=>[canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,
      canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1];
    const nextProjection=new T.OrthographicCamera(-1,1,1,-1,camera.near,camera.far);
    function canBeginProbeAt(id,x,y,o={}){
      const q=o.result;
      if(dead||!isReady||!last||!q?.ok||!things[id]||last.probes[id].height!==q.probes[id].height)return false;
      const size=sceneSize();
      fitCamera(nextProjection,o.camera,o.view,...size);
      if(!camera.matrixWorld.equals(nextProjection.matrixWorld)||
         !camera.projectionMatrix.equals(nextProjection.projectionMatrix))return false;
      // The same camera plus CSS box uses the same signed drag axis.
      // Check actual occlusion as well: the depth ruler's opaque pointer
      // and either probe can move, but gauge digits and fluid tint don't.
      const peers=['a','b'].filter(k=>last.probes[k].height!==q.probes[k].height||
        last.probes[k].angle!==q.probes[k].angle);
      const movedDatum=last.params.level!==q.params.level, changedMark=selectedLast!==o.selected;
      if(!peers.length&&!movedDatum&&!changedMark)return pick(x,y)===id;
      function positions(snapshot,selection){
        if(movedDatum)depth.datum.position.y=snapshot.params.level;
        for(const k of peers)placeProbe(things[k],snapshot.probes[k]);
        if(changedMark)for(const k of ['a','b'])things[k].highlight.visible=k===selection;
        scene.updateMatrixWorld(true);
      }
      // Preview only mesh transforms for the ray; do not render or modify
      // meter data, materials or the accepted measurements in this check.
      const previous=contactHits;contactHits=null;
      try{positions(q,o.selected);return pick(x,y)===id;}
      finally{try{positions(last,selectedLast);}finally{if(previous)previous.length=0;contactHits=previous;}}
    }
    const contextLost=()=>dead||renderer.getContext?.()?.isContextLost?.()===true;
    // Only the new container exchange and the alternative-vessel evidence
    // use this witness. The original ordinary rectangular workflow retains
    // its previous renderer and numerical permission.
    let vesselReceipt=null;
    const vesselV=(...a)=>new T.Vector3(...a),vesselRay=new T.Raycaster();
    const vesselShown=o=>{for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p===scene)return true;}return false;};
    const vesselSolid=m=>m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false&&m.colorWrite!==false&&(m.opacity??1)>.999;
    const vesselMat=h=>Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex??0]:h.object.material;
    const vesselAxis=()=>camera.getWorldDirection(vesselV());
    const vesselFacing=()=>Math.abs(vesselAxis().z)>=.45;
    function vesselColor(gl){
      try{const m=Array.from(gl.getParameter(gl.COLOR_WRITEMASK)),v=Array.from(gl.getParameter(gl.VIEWPORT));
        return m.length===4&&m.every(k=>k===true)&&v.length===4&&v.every((k,i)=>k===[0,0,gl.drawingBufferWidth,gl.drawingBufferHeight][i])&&
          typeof gl.isEnabled==='function'&&!gl.isEnabled(gl.SCISSOR_TEST);
      }catch(_){return false;}
    }
    function vesselSurface(s,frameNo){
      const gl=renderer.getContext?.(),r=rect(),v=renderer.getCurrentViewport?.(new T.Vector4()),css=root.getComputedStyle?.(canvas);
      return !!(s&&!contextLost()&&css?.display!=='none'&&css?.visibility!=='hidden'&&css?.opacity!=='0'&&renderer.domElement===canvas&&canvas.isConnected!==false&&!canvas.hidden&&
        gl===s.gl&&gl?.canvas===canvas&&gl.drawingBufferWidth===canvas.width&&gl.drawingBufferHeight===canvas.height&&canvas.width===s.bw&&canvas.height===s.bh&&
        r.width>=30&&r.height>=30&&r.left===s.left&&r.top===s.top&&r.width===s.w&&r.height===s.h&&
        dpr===s.dpr&&Math.min(root.devicePixelRatio||1,width>=880?1.32:1.6)===s.dpr&&
        renderer.getRenderTarget?.()==null&&renderer.getScissorTest?.()===false&&v?.x===0&&v.y===0&&v.z===canvas.width&&v.w===canvas.height&&
        renderer.info?.render?.frame===frameNo&&vesselColor(gl)&&camera.layers.mask===s.layers&&
        camera.matrixWorld.equals(s.pose)&&camera.matrixWorldInverse.equals(s.inverse)&&camera.projectionMatrix.equals(s.projection)&&
        camera.near===s.near&&camera.far===s.far);
    }
    function vesselMeshVisible(o){
      if(!o?.isMesh||!vesselShown(o)||!o.layers.test(camera.layers))return false;
      // Sample the real submitted mesh inside its projected bounds. Each
      // sample still needs an actual triangle hit, never a bounds hit.
      const p=o.geometry.attributes.position,lo=new T.Vector2(Infinity,Infinity),hi=new T.Vector2(-Infinity,-Infinity);
      for(let i=0;i<p.count;i++){
        const a=o.localToWorld(vesselV().fromBufferAttribute(p,i)).project(camera);
        if(!a.toArray().every(Number.isFinite))return false;
        lo.min(a);hi.max(a);
      }
      for(const y of [.5,.28,.72,.16,.84])for(const x of [.5,.28,.72,.16,.84]){
        const b=new T.Vector2(lo.x+(hi.x-lo.x)*x,lo.y+(hi.y-lo.y)*y);
        if(Math.max(Math.abs(b.x),Math.abs(b.y))>=.999)continue;
        vesselRay.setFromCamera(b,camera);vesselRay.near=camera.near;vesselRay.far=camera.far;
        const hit=vesselRay.intersectObject(o,false)[0];if(!hit)continue;
        const length=hit.distance;if(Math.abs(hit.point.clone().project(camera).z)>=.999)continue;
        vesselRay.far=Math.min(camera.far,length+.00015);
        if(!vesselRay.intersectObjects(opaque,false).some(h=>h.distance<length-.00015&&vesselShown(h.object)&&vesselSolid(vesselMat(h))))return true;
      }
      return false;
    }
    function vesselView(){
      if(!vesselFacing())return null;
      const front=vesselAxis().z<0,suffix=front?'':'rear-',pane=scene.getObjectByName('glass-end-'+(front?1:-1)),fill=scene.getObjectByName('liquid-fill'),
        meters=['a','b'].map(id=>scene.getObjectByName('lcd-'+suffix+id));
      if(!vesselMeshVisible(pane)||!vesselMeshVisible(fill)||!meters.every(vesselMeshVisible))return null;
      // Require the actual two wall envelopes to be in the current frame.
      // A clipped close-up is useful for the original ruler but is not
      // authority to replace the entire physical vessel.
      for(const {part} of panes){
        const p=part.geometry.attributes.position;
        for(let i=0;i<p.count;i++){
          const a=part.localToWorld(vesselV().fromBufferAttribute(p,i)).project(camera);
          if(!a.toArray().every(Number.isFinite)||Math.max(Math.abs(a.x),Math.abs(a.y),Math.abs(a.z))>1.00001)return null;
        }
      }
      return meters;
    }
    function vesselWatch(result,before){
      const gl=renderer.getContext?.(),r=rect();
      if(!Number.isSafeInteger(before))return null;
      const s={q:result,shape:body.vesselShape,gl,frame:before+1,left:r.left,top:r.top,w:r.width,h:r.height,bw:canvas.width,bh:canvas.height,
        dpr,pose:camera.matrixWorld.clone(),inverse:camera.matrixWorldInverse.clone(),projection:camera.projectionMatrix.clone(),
        near:camera.near,far:camera.far,layers:camera.layers.mask,targets:new Map()};
      if(!vesselSurface(s,before))return null;
      const meters=vesselView();if(!meters)return null;
      const parts=[...new Set([...body.vesselParts,...['a','b'].flatMap(id=>['probe-outboard-bearing-'+id,'probe-head-rim-'+id,'membrane-face-'+id].map(k=>scene.getObjectByName(k))),...meters])];
      if(!parts.length||parts.some(o=>!o?.isMesh||!vesselShown(o)||o.isInstancedMesh||Array.isArray(o.material)))return null;
      const seen=new Set(),saved=[],frameInfo=()=>renderer.info?.render;
      let active=null,bad=false,closed=false,sceneSeen=false;
      for(const o of parts){
        const g=o.geometry,m=o.material,p=g.attributes.position,i=g.index,start=g.drawRange.start,count=Math.min((i?.count??p.count)-start,g.drawRange.count);
        if(!Number.isSafeInteger(start)||start<0||!Number.isSafeInteger(count)||count<3||count%3||m.visible===false||m.colorWrite===false||m.opacity<=0)return null;
        s.targets.set(o,{g,m,p,i,pVersion:p.version,iVersion:i?.version,start,count,matrix:o.matrixWorld.clone(),
          side:m.side,opacity:m.opacity,map:m.map,mapVersion:m.map?.version,first:false,done:false});
      }
      const current=(o,t)=>o.geometry===t.g&&o.material===t.m&&o.matrixWorld.equals(t.matrix)&&t.g.attributes.position===t.p&&t.p.version===t.pVersion&&
        t.g.index===t.i&&t.i?.version===t.iVersion&&t.g.drawRange.start===t.start&&Math.min((t.i?.count??t.p.count)-t.start,t.g.drawRange.count)===t.count&&
        vesselShown(o)&&o.layers.test(camera.layers)&&t.m.visible!==false&&t.m.colorWrite!==false&&t.m.opacity===t.opacity&&
        t.m.side===t.side&&t.m.map===t.map&&t.map?.version===t.mapVersion;
      s.current=current;
      const present=()=>vesselSurface(s,s.frame),correct=(owner,world,eye,o,t,g,m,group)=>owner===renderer&&world===scene&&eye===camera&&
        g===t.g&&m===t.m&&group==null&&current(o,t)&&present();
      function borrow(o,k,fn){const d=Object.getOwnPropertyDescriptor(o,k),old=o[k];if(typeof old!=='function'||d&&!('value' in d))throw Error('vessel witness');
        const wrap=fn(old);if(!Reflect.defineProperty(o,k,d?{...d,value:wrap}:{value:wrap,writable:true,configurable:true}))throw Error('vessel witness');
        saved.push({o,k,d,wrap});}
      function restore(){if(closed)return !bad;closed=true;for(const {o,k,d,wrap} of saved.reverse()){
        if(o[k]!==wrap)bad=true;if(!(d?Reflect.defineProperty(o,k,d):Reflect.deleteProperty(o,k)))bad=true;}return !bad;}
      try{
        for(const k of ['drawArrays','drawElements'])borrow(gl,k,old=>function(...args){
          const a=active;if(a){a.calls++;const t=a.t,i=t.i,ty=i&&({1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[i.array.BYTES_PER_ELEMENT]);
            if(this!==gl||!present()||args[0]!==gl.TRIANGLES||
              (i?k!=='drawElements'||args[1]!==t.count||args[2]!==ty||args[3]!==t.start*i.array.BYTES_PER_ELEMENT:k!=='drawArrays'||args[1]!==t.start||args[2]!==t.count))a.ok=false;}
          const ret=Reflect.apply(old,this,args);if(a)a.done++;return ret;});
        borrow(renderer,'renderBufferDirect',old=>function(eye,world,g,m,o,group){
          const t=s.targets.get(o);if(!t)return Reflect.apply(old,this,arguments);
          if(active||!t.first||t.done||!correct(this,world,eye,o,t,g,m,group)){bad=true;return Reflect.apply(old,this,arguments);}
          const f=frameInfo(),a={t,calls:0,done:0,ok:true},tri=f.triangles,calls=f.calls;active=a;
          try{return Reflect.apply(old,this,arguments);}finally{active=null;const now=frameInfo();
            if(a.ok&&a.calls===1&&a.done===1&&now.calls===calls+1&&now.triangles===tri+t.count/3&&correct(this,world,eye,o,t,g,m,group)){seen.add(o);t.done=true;}else bad=true;}
        });
        for(const [o,t] of s.targets){
          borrow(o,'onBeforeRender',old=>function(owner,world,eye,g,m,group){
            old.apply(this,arguments);if(t.first||!correct(owner,world,eye,this,t,g,m,group))bad=true;else t.first=true;});
          borrow(o,'onAfterRender',old=>function(owner,world,eye,g,m,group){
            old.apply(this,arguments);if(!t.done||!correct(owner,world,eye,this,t,g,m,group))bad=true;});
        }
        borrow(scene,'onAfterRender',old=>function(owner,world,eye,...args){
          old.call(this,owner,world,eye,...args);sceneSeen=owner===renderer&&world===scene&&eye===camera&&present();});
      }catch(_){restore();return null;}
      return {restore,receipt:()=>closed&&!bad&&sceneSeen&&seen.size===s.targets.size&&present()&&[...s.targets].every(([o,t])=>current(o,t))?s:null};
    }
    function hasVesselObservation(q,shape){
      const s=vesselReceipt;
      if(!s||s.q!==q||last!==q||s.shape!==shape||body.vesselShape!==shape)return false;
      camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);
      return vesselSurface(s,s.frame)&&[...s.targets].every(([o,t])=>s.current(o,t));
    }
    function changeVesselShape(shape,o){
      const old=body.vesselShape,q=o?.result;
      if(!['rectangular','tapered'].includes(shape)||!hasVesselObservation(q,old)||o.selected!==selectedLast)return false;
      if(shape===old)return true;
      if(!body.useVesselShape(shape,q,selectedLast))return false;
      try{if(render({...o,vesselShape:shape,shapeProof:true})&&hasVesselObservation(q,shape))return true;}catch(_){}
      // A failed target draw leaves the original actual instrument and
      // numerical conditions, even when the renderer itself was lost.
      vesselReceipt=null;body.useVesselShape(old,q,selectedLast);
      try{render({...o,vesselShape:old,shapeProof:true});}catch(_){}
      return false;
    }
    function render(o={}){
      if(contactHits)contactHits.length=0;
      vesselReceipt=null;
      if(contextLost())return false;
      const result=o.result?.ok?o.result:last;
      if(!result)return false;
      const [w,h]=sceneSize();
      const ratio=Math.min(root.devicePixelRatio||1,w>=880?1.32:1.6);
      if(w!==width||h!==heightPx||ratio!==dpr){
        width=w;heightPx=h;dpr=ratio;renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
      }
      if(result!==last||o.selected!==selectedLast){update(result,o.selected);last=result;selectedLast=o.selected;}
      if(o.vesselShape!==undefined&&o.vesselShape!==body.vesselShape&&!body.useVesselShape(o.vesselShape,result,o.selected))return false;
      frame(o.camera,o.view);
      // A dropped native frame is not a new observation of the probes.
      const before=renderer.info?.render?.frame;
      let watch=null;
      if(o.shapeProof===true){scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);watch=vesselWatch(result,before);}
      try{renderer.render(scene,camera);}finally{watch?.restore();}
      if(watch)vesselReceipt=watch.receipt();
      return !contextLost()&&(!Number.isFinite(before)||renderer.info.render.frame>before);
    }
    function destroy(){
      if(contactHits)contactHits.length=0;
      if(dead)return;
      dead=true;own.forEach(o=>o.dispose());own.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=original||'';
    }
    return Object.freeze({render,contextLost,projectProbe,projectGrip,pick,openHeadTurn,openLevelSlide,rulerFaceAt,verticalDelta,canBeginProbeAt,withContactHits,hasVesselObservation,changeVesselShape,beginDrag(){},endDrag(){},destroy});
  }
  return Object.freeze({create,buildApparatus});
});
