/* Virtual strong monoprotic acid/base model. This stage depicts only the
 * applied Core state; optional drops are a visual cue, not a protocol/rate. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TitrationStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,TAU=2*PI,H=PI/2,N=112,CAP=60,BR=1.135,BA=PI*BR*BR,
    BOTTOM=11.57,BDISH=.071,BWET=.78,BZERO=BOTTOM+CAP/BA,BTOP=BZERO+.54,TIP=9.18,
    FB=.611,FR=3.76,FN=1.31,SHOULDER=6.88,NECK_TOP=8.154,FH=SHOULDER-FB,
    FK=(FN-FR)/FH,PX=-5.48,SCALE_X=1.87;
  const defaults=Object.freeze({azimuth:349,elevation:10,zoom:1});
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),finite=(x,d)=>Number.isFinite(x)?x:d;
  const indicatorTone=fraction=>clamp(finite(fraction,0),0,1)**.22;
  // Use the same authored visibility ramp in the flat view. These endpoints
  // are schematic inks, not photometric predictions or a second pH model.
  const fromSRGB=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
  const toSRGB=x=>x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055;
  const svgNeut=[203,232,231].map(x=>fromSRGB(x/255)),
    svgPink=[238,98,151].map(x=>fromSRGB(x/255));
  function flaskSchematicTint(indicator){
    const tone=indicatorTone(indicator?.enabled===true?indicator.level:0);
    return '#'+svgNeut.map((x,i)=>Math.round(255*toSRGB(x+(svgPink[i]-x)*tone))
      .toString(16).padStart(2,'0')).join('');
  }
  const buretteLevel=ml=>BZERO-ml/BA;
  const flaskRadiusAt=y=>FR+FK*clamp(y-FB,0,FH);
  function flaskVolumeAt(y){
    const h=clamp(y-FB,0,FH),r=FR;
    return PI*(r*r*h+r*FK*h*h+FK*FK*h*h*h/3)+PI*FN*FN*Math.max(0,y-SHOULDER);
  }
  function flaskHeightAt(v){
    if(v<=0)return FB;
    let lo=FB,hi=NECK_TOP;
    for(let i=0;i<45;i++){
      const y=(lo+hi)*.5;
      if(flaskVolumeAt(y)<v)lo=y;else hi=y;
    }
    return (lo+hi)*.5;
  }
  const liquidCurve=r=>BDISH*clamp((r/BR-BWET)/(1-BWET),0,1)**2;
  const design={
    'acid-excess':['酸过量','A','#695b44','#f0ebd4'],
    equivalence:['恰好等量','＝','#38685f','#dfece4'],
    'base-excess':['碱过量','B','#8b5364','#f2e1e3']
  };
  function create(canvas,host=null){
    const T=host?.T??root.THREE,Orbit=root.BuoyancyOrbit,mounted=host?.parent?.isObject3D===true;
    if(!T||(!mounted&&(!Orbit||!canvas))||!root.document?.createElement)return null;
    let renderer=null;
    if(!mounted){
      try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
      renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe6f0e6,0);
      if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    }
    const old=canvas?.style?.background;
    let savedPairBackdrop=null;
    if(canvas?.style)canvas.style.background='radial-gradient(ellipse at 47% 29%,#fffdf0 0%,#f1f8ef 63%,#e7f3eb 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.04,132),assets=new Set();
    const keep=x=>{assets.add(x);return x;};
    const put=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const group=(p,id,x=0,y=0,z=0)=>{const n=put(p,new T.Group(),x,y,z);n.name=id;return n;};
    const mesh=(p,g,m,id,x=0,y=0,z=0)=>{const n=put(p,new T.Mesh(g,m),x,y,z);n.name=id;return n;};
    const basic=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const satin=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,shininess:34,specular:'#b4cec0',...o}));
    const zh='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif', mono='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function art(w,h,draw){
      const im=root.document.createElement('canvas');im.width=w;im.height=h;
      if(draw)draw(im.getContext('2d'),w,h);
      return im;
    }
    function texture(w,h,draw){
      const ts=keep(new T.CanvasTexture(art(w,h,draw)));
      ts.colorSpace=T.SRGBColorSpace;ts.minFilter=T.LinearFilter;ts.generateMipmaps=false;
      ts.anisotropy=Math.min(8,renderer?.capabilities?.getMaxAnisotropy?.()||1);return ts;
    }
    function label(c,s,x,y,size,color,w,face=zh){
      c.fillStyle=color;c.font='700 '+size+'px '+face;c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,w);
    }
    const env=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>art(96,96,(c,w,h)=>{
      const g=c.createLinearGradient(0,2,w,h);g.addColorStop(0,'#fff9e7');g.addColorStop(.41,'#ddebdb');
      g.addColorStop(.77,'#8ea8a0');g.addColorStop(1,'#b6cec3');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#ffffef';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(9+3*i,0,17,76);c.fillRect(65,12,9,62);}
    }))));
    env.colorSpace=T.SRGBColorSpace;env.needsUpdate=true;
    const alloy=(c,r=.24,o={})=>satin(c,{envMap:env,combine:T.MixOperation,reflectivity:r,...o});
    scene.add(new T.HemisphereLight(0xfffff5,0xc2d9d0,1.52));
    put(scene,new T.DirectionalLight(0xffedd5,1.61),-10,23,13);
    put(scene,new T.DirectionalLight(0xc9f5f9,.82),11,9,-15);
    const transparent={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
    const glass=alloy('#bce4df',.29,{...transparent,opacity:.158,shininess:90}),
      optical=alloy('#add4cd',.39,{...transparent,opacity:.62,shininess:114}),
      floorGlass=alloy('#9fc8c2',.24,{...transparent,opacity:.227,shininess:68}),
      nozzleGlass=alloy('#bce9df',.28,{...transparent,opacity:.285,shininess:91}),
      // Indicator dye is read through the illuminated glass. An unlit,
      // still transparent liquid avoids bleaching the first pink under
      // the two bright softboxes while the glass keeps its own reflections.
      am=basic('#85bbc1',{...transparent,opacity:.28,toneMapped:false}),
      aTop=basic('#a4cdd0',{...transparent,opacity:.41,toneMapped:false}),
      bLight=alloy('#7eb7c2',.13,{...transparent,opacity:.34,shininess:76}),
      bTop=alloy('#8ac7ce',.19,{...transparent,opacity:.56,shininess:102}),
      datum=basic('#55999d',{...transparent,opacity:.80}),
      ceramic=alloy('#e9ebd9',.20), sage=alloy('#d8e7db',.19), steel=alloy('#a0b9ad',.37),
      jade=alloy('#597f74',.26), dark=alloy('#3a655c',.28), trim=alloy('#477067',.18),
      brass=alloy('#b48050',.27), warm=alloy('#f0d9ae',.17), aimInk=basic('#a96947');
    const box=keep(new T.BoxGeometry()),quad=keep(new T.PlaneGeometry()),
      rodGeo=keep(new T.CylinderGeometry(1,1,1,64)),sphereGeo=keep(new T.SphereGeometry(1,23,15)),rings=new Map();
    const fSide=new T.BufferGeometry(),fTop=new T.BufferGeometry(),fluidAttr=new T.Float32BufferAttribute(new Float32Array((N+1)*2*3),3),
      fTopAttr=new T.Float32BufferAttribute(new Float32Array((N+2)*3),3), fSideIdx=[],fTopIdx=[];
    for(let i=0;i<N;i++){
      const j=i+N+1;
      fSideIdx.push(i,j,i+1,i+1,j,j+1);fTopIdx.push(0,i+2,i+1);
    }
    fSide.setAttribute('position',fluidAttr);fSide.setIndex(fSideIdx);fTop.setAttribute('position',fTopAttr);fTop.setIndex(fTopIdx);
    keep(fSide);keep(fTop);
    function prism(p,id,w,h,d,m,x,y,z=0){
      const n=mesh(p,box,m,id,x,y,z);n.scale.set(w,h,d);return n;
    }
    function card(p,id,w,h,m,x,y,z=0){
      const n=mesh(p,quad,m,id,x,y,z);n.scale.set(w,h,1);return n;
    }
    function rod(p,id,r,h,m,x,y,z=0){
      const n=mesh(p,rodGeo,m,id,x,y,z);n.scale.set(r,h,r);return n;
    }
    function ring(p,id,r,t,m,x,y,z=0){
      const key=r+':'+t;
      if(!rings.has(key))rings.set(key,keep(new T.TorusGeometry(r,t,12,N)));
      const n=mesh(p,rings.get(key),m,id,x,y,z);n.rotation.x=-H;return n;
    }
    const bandOffset=.082,bandHalf=.030;
    function buretteClamp(p,id,r,t,m,y){
      const key='clamp:'+r+':'+t;
      if(!rings.has(key)){
        // The side and rear bearings still take the real bracket load.
        // Leave the frontal, eye-level sector open; do not hide a whole
        // support or paint a second reading on top of a solid clamp.
        // Cut along the original angular grid so the surviving cushion
        // vertices seat on exactly the same original glass facets.
        const step=TAU/N,gap=Math.ceil(N*70/360),start=N*.75+gap,length=N-2*gap,cols=length+1,radial=12,
          shell=mounted?new T.TorusGeometry(r,t,radial,N):null,
          pos=shell?.getAttribute('position'),normal=shell?.getAttribute('normal'),
          ps=[],ns=[],tex=[],idx=[];
        // Studio: a broad, flat bearing on the glass with a steel band
        // seated against its underside. Three samples round each corner.
        const band=id==='burette-retaining-band',fillet=band ? .009 : .014,
          lo=band?-bandHalf:bandHalf-bandOffset,hi=band?bandHalf:.077;
        for(let j=0;j<=radial;j++){
          const corner=Math.floor(j/3)%4,a=(corner+(j%3)/2)*H,dr=Math.cos(a),dz=Math.sin(a),
            radius=r+(corner===0||corner===3?1:-1)*(t-fillet)+fillet*dr,
            height=(corner<2?hi-fillet:lo+fillet)+fillet*dz;
          for(let i=0;i<=length;i++){
            const column=(start+i)%N;
            if(mounted){
              const at=j*(N+1)+column;
              ps.push(pos.getX(at),pos.getY(at),pos.getZ(at));ns.push(normal.getX(at),normal.getY(at),normal.getZ(at));
            }else{
              const c=Math.cos(column*step),s=Math.sin(column*step);
              ps.push(radius*c,radius*s,height);ns.push(dr*c,dr*s,dz);
            }
            tex.push(i/length,j/radial);
            if(j>0&&i>0){
              const a=cols*j+i-1,b=a-cols,c=b+1,d=a+1;
              idx.push(a,b,d,b,c,d);
            }
          }
        }
        for(const side of [0,1]){
          const angle=(start+side*length)*step,s=Math.sin(angle),c=Math.cos(angle),sign=side?1:-1,k=ps.length/3;
          ps.push(r*c,r*s,0);ns.push(-sign*s,sign*c,0);tex.push(.5,.5);
          for(let j=0;j<radial;j++){
            const i=(j*cols+side*length)*3,a=j*TAU/radial;
            ps.push(ps[i],ps[i+1],ps[i+2]);ns.push(-sign*s,sign*c,0);
            tex.push(.5+.5*Math.cos(a),.5+.5*Math.sin(a));
            const cur=k+1+j,next=k+1+(j+1)%radial;
            if(side)idx.push(k,next,cur);else idx.push(k,cur,next);
          }
        }
        shell?.dispose();
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(ps,3));
        g.setAttribute('normal',new T.Float32BufferAttribute(ns,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));g.setIndex(idx);
        rings.set(key,keep(g));
      }
      const n=mesh(p,rings.get(key),m,id,0,y);n.rotation.x=-H;return n;
    }
    function lathe(p,id,path,m){
      return mesh(p,keep(new T.LatheGeometry(path.map(([r,y])=>new T.Vector2(r,y)),N)),m,id);
    }
    function boredBarrel(radius,halfLength,bore,bearing=0){
      // Both true openings are analytic: the local vertical liquid hole,
      // and (only for the fixed housing) the horizontal plug bearing.
      const quadrant=(r,n)=>Array.from({length:n+1},(_,i)=>r*Math.sin(-H+i*PI/n));
      const rows=[...new Set([...quadrant(radius,64),...quadrant(bore,32),...(bearing?quadrant(bearing,64):[])])].sort((a,b)=>a-b);
      const ps=[],ns=[],idx=[];
      function panel(points,normals,flip=false){
        const i=ps.length/3;
        for(let j=0;j<4;j++){ps.push(...points[j]);ns.push(...normals[j]);}
        idx.push(...(flip?[i,i+2,i+1,i,i+3,i+2]:[i,i+1,i+2,i,i+2,i+3]));
      }
      // Subdivide the same 128-sided circular boundary when another
      // drill inserts a sample: fit does not depend on the two row sets.
      const radial=(r,z)=>{
        if(!r||Math.abs(z)>=r)return 0;
        const step=PI/64,j=clamp(Math.floor((Math.asin(z/r)+H)/step),0,63),
          a=-H+j*step,b=a+step,from=r*Math.sin(a),to=r*Math.sin(b);
        return r*(Math.cos(a)+(Math.cos(b)-Math.cos(a))*(z-from)/(to-from));
      },
        sample=z=>({z,y:radial(radius,z),bearing:radial(bearing,z),x:radial(bore,z)}),
        row=(r,x,side,inside=false)=>[x,side*(inside?r.bearing:r.y),r.z],
        exterior=(r,side)=>[0,side*r.y/radius,r.z/radius],
        interior=(r,side)=>[-side*r.x/bore,0,-r.z/bore],
        bearingNormal=(r,side)=>[0,-side*r.bearing/bearing,-r.z/bearing];
      for(let i=1;i<rows.length;i++){
        const a=sample(rows[i-1]),b=sample(rows[i]),inBearing=a.bearing>0||b.bearing>0;
        for(const sign of [-1,1]){
          const outer=[exterior(a,sign),exterior(b,sign),exterior(b,sign),exterior(a,sign)];
          panel([row(a,-halfLength,sign),row(b,-halfLength,sign),row(b,-b.x,sign),row(a,-a.x,sign)],outer,sign<0);
          panel([row(a,a.x,sign),row(b,b.x,sign),row(b,halfLength,sign),row(a,halfLength,sign)],outer,sign<0);
          if(inBearing){
            const inner=[bearingNormal(a,sign),bearingNormal(b,sign),bearingNormal(b,sign),bearingNormal(a,sign)];
            panel([row(a,-halfLength,sign,true),row(b,-halfLength,sign,true),row(b,-b.x,sign,true),row(a,-a.x,sign,true)],inner,sign>0);
            panel([row(a,a.x,sign,true),row(b,b.x,sign,true),row(b,halfLength,sign,true),row(a,halfLength,sign,true)],inner,sign>0);
          }
        }
        for(const sign of [-1,1]){
          const x=sign*halfLength,end=[sign,0,0],normal=[end,end,end,end];
          if(bearing){
            panel([row(a,x,-1),row(a,x,-1,true),row(b,x,-1,true),row(b,x,-1)],normal,sign<0);
            panel([row(a,x,1,true),row(a,x,1),row(b,x,1),row(b,x,1,true)],normal,sign<0);
          }else panel([row(a,x,-1),row(a,x,1),row(b,x,1),row(b,x,-1)],normal,sign<0);
          if(a.x>0||b.x>0){
            const na=interior(a,sign),nb=interior(b,sign),ins=[na,na,nb,nb];
            if(inBearing){
              panel([row(a,sign*a.x,-1),row(a,sign*a.x,-1,true),row(b,sign*b.x,-1,true),row(b,sign*b.x,-1)],ins,sign>0);
              panel([row(a,sign*a.x,1,true),row(a,sign*a.x,1),row(b,sign*b.x,1),row(b,sign*b.x,1,true)],ins,sign>0);
            }else panel([row(a,sign*a.x,-1),row(a,sign*a.x,1),row(b,sign*b.x,1),row(b,sign*b.x,-1)],ins,sign>0);
          }
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(ps,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(ns,3));g.setIndex(idx);
      return keep(g);
    }
    function along(p,id,r,m,from,to){
      const a=new T.Vector3(...from),b=new T.Vector3(...to),d=b.clone().sub(a);
      const n=rod(p,id,r,d.length(),m,0,0,0);n.position.copy(a).addScaledVector(d,.5);
      n.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return n;
    }

    const rig=group(scene,'titration-instrument'),pipe=group(rig,'titration-burette'),
      flask=group(rig,'titration-flask'),rack=group(rig,'caution-stand',PX,0,-.39);
    // The receivers' feet are external; there is real geometry and transmission under the bottle.
    const shadowMap=texture(96,96,(c,w,h)=>{
      const g=c.createRadialGradient(w*.48,h*.50,0,w*.48,h*.5,w*.48);
      g.addColorStop(0,'rgba(51,101,85,.26)');g.addColorStop(.58,'rgba(51,101,85,.13)');g.addColorStop(1,'rgba(51,101,85,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    const shadowMat=basic('#fff',{map:shadowMap,transparent:true,depthWrite:false});
    const shade=card(rig,'studio-contact-shadow',21.8,13.4,shadowMat,-.9,-.339,0);
    shade.rotation.x=-H;shade.renderOrder=-20;
    // The burette stand and the receiver's three grip soles land on one deck.
    const footY=.12,gripY=-.161,gripH=.126,deckContactY=footY+gripY-gripH*.5,standSoleTop=.15;
    for(let i=0;i<3;i++){
      const a=TAU*i/3+.30,foot=group(flask,'flask-perimeter-foot-'+i,Math.cos(a)*4.16,footY,Math.sin(a)*4.16);
      foot.rotation.y=-a;
      prism(foot,'open-cradle-shoe',1.40,.311,.791,ceramic,.31,.03);
      prism(foot,'cradle-grip',1.44,gripH,.798,dark,.32,gripY);
      // A radial felt bridge transfers the glass heel to the ceramic.
      // Its top meets the true flat clear-bottom plane; its outside end
      // remains embedded in the shoe rather than floating above it.
      const feltThickness=.093,heelPlane=FB-.275;
      prism(foot,'felt-seating-pad',1.18,feltThickness,.536,jade,.04,heelPlane-foot.position.y-feltThickness*.5);
    }
    ring(flask,'receiver-open-cradle',FR+.23,.108,jade,0,.411);
    ring(flask,'receiver-outer-pinstripe',FR+.31,.031,steel,0,.403);
    rod(rack,'stand-base-lower',1.23,standSoleTop-deckContactY,dark,0,(standSoleTop+deckContactY)*.5);
    rod(rack,'stand-base-porcelain',1.16,.299,ceramic,0,.266);
    rod(rack,'stand-post-socket',.514,.410,jade,0,.55);
    rod(rack,'stand-stainless-post',.136,BTOP-.14,steel,0,(BTOP+.42)/2);
    // Both full views have an open sight sector. Only the optical
    // sections isolate the glass and liquid from the supports.
    const holders=[rack];
    function showHolders(enabled){for(const part of holders)part.visible=enabled;}
    for(const y of [16.14,21.64]){
      const hinge=group(rack,'clamp-crossarm',0,y,0);
      rod(hinge,'bracket-guide',.385,.544,jade,0,0);
      // Seat both metal arms in the outside yoke and retaining band.
      // Neither arm nor its grip should run through the glass and the bore.
      const outsideSeat=-PX-1.27;
      along(hinge,'brushed-reach-rod',.107,steel,[.08,.030,0],[outsideSeat,.03,0]);
      along(hinge,'clamp-secondary-reach',.071,trim,[.53,-.096,0],[outsideSeat,-.096,-.035]);
      prism(hinge,'stem-grip-body',.65,.332,.383,jade,-PX-1.61,-.01,0);
      const rw=rod(hinge,'coarse-locking-screw',.283,.208,brass,-.21,.01,.363);rw.rotation.x=H;
      for(let i=0;i<9;i++){
        const a=i*TAU/9;
        rod(hinge,'head-knurl',.028,.112,warm,-.21+.282*Math.cos(a),.01+.282*Math.sin(a),.443).rotation.x=H;
      }
      // Keep the outside seat and height. The compressed cushion must
      // bear on the glass (BR + .143), not cut into it. Local Z is up.
      const yoke=buretteClamp(pipe,'burette-cushion-yoke',BR+.1935,.0505,dark,y);
      if(mounted)yoke.scale.z=.077/.0505;
      holders.push(yoke,buretteClamp(pipe,'burette-retaining-band',BR+.196,.033,steel,y-bandOffset));
      // Connect the fixed scale through its middle, clear of both sliders.
      holders.push(prism(pipe,'burette-scale-lug',.102,.08,.04,steel,1.374,y,.158));
    }

    // Share both rims just above the stopcock. Independent capped profiles
    // left an open annular path around the outlet, beside the central bore.
    const jointY=BOTTOM-.705,innerSeat=[.14,jointY],outerSeat=[.222,jointY];
    const tubeWall=lathe(pipe,'burette-wall',[innerSeat,[.288,BOTTOM-.52],[.60,BOTTOM-.355],
      [BR-.055,BOTTOM-.176],[BR,BOTTOM+BDISH],[BR,BTOP-.095],[BR+.025,BTOP-.018],[BR+.075,BTOP+.021],
      [BR+.135,BTOP-.026],[BR+.162,BTOP-.110],[BR+.143,BTOP-.205],
      [BR+.143,BOTTOM+.030],[BR+.097,BOTTOM-.19],[.711,BOTTOM-.382],
      [.403,BOTTOM-.56],outerSeat],glass);
    tubeWall.renderOrder=12;
    ring(pipe,'burette-mouth-edge',BR+.088,.026,optical,0,BTOP-.024).renderOrder=15;
    const stopY=BOTTOM-1.08,boreR=.142,plugR=.237,bearingR=plugR;
    // The glass ends seat in the fixed housing outside its swept bearing.
    // Join the upper section at the original common rim; keep the original
    // nozzle, inner tip and optical centerline below the inserted plug.
    const outerBend=[.224,BOTTOM-1.56],innerBend=[.137,TIP+.68],capY=stopY-.255,neckY=stopY+.255,
      atY=(a,b,y)=>[a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]),y];
    const lowerOuter=atY(outerSeat,outerBend,capY),lowerInner=atY(innerSeat,innerBend,capY),
      upperOuter=atY(outerSeat,outerBend,neckY),upperInner=atY(innerSeat,innerBend,neckY);
    const throat=lathe(pipe,'burette-glass-outlet',[lowerOuter,outerBend,[.17,TIP+.238],
      [.157,TIP-.01],[.127,TIP-.029],[.095,TIP],[.110,TIP+.12],innerBend,lowerInner,lowerOuter],nozzleGlass);
    const reducer=lathe(pipe,'burette-stopcock-upper-neck',[outerSeat,upperOuter,upperInner,innerSeat],nozzleGlass);
    throat.renderOrder=reducer.renderOrder=13;
    const pivot=group(pipe,'virtual-stopcock',0,stopY,0);
    mesh(pivot,boredBarrel(.358,.36,boreR,bearingR),nozzleGlass,'stopcock-clear-body');
    const rotating=group(pivot,'stopcock-quarter-turn'),
      plug=mesh(rotating,boredBarrel(plugR,.325,.127),sage,'stopcock-drilled-plug');
    plug.userData={liquidPassageRadius:.127,axis:'x',noHydraulicRate:true};
    for(const sign of [-1,1]){
      const stem=rod(rotating,'stopcock-axle-end',.097,.232,steel,sign*.407,0);stem.rotation.z=H;
    }
    const gear=rod(rotating,'stopcock-side-handle',.334,.179,jade,-.43,0);gear.rotation.z=H;
    function externalKey(){
      // The standalone working key is a solid rounded paddle on the existing
      // spindle, not a bigger invisible picking volume. Its raised shoulder
      // is seated in the same jade hub; the glass passage is untouched.
      const p=new T.Shape();
      p.moveTo(-.135,.193);p.quadraticCurveTo(-.015,.294,.157,.196);
      p.quadraticCurveTo(.213,.150,.151,-.122);p.quadraticCurveTo(.12,-.236,.23,-.539);
      p.quadraticCurveTo(.326,-.862,.070,-.954);p.quadraticCurveTo(-.125,-1.015,-.244,-.869);
      p.quadraticCurveTo(-.327,-.739,-.210,-.476);p.quadraticCurveTo(-.108,-.225,-.139,-.134);
      p.quadraticCurveTo(-.195,.094,-.135,.193);p.closePath();
      const shape=keep(new T.ExtrudeGeometry(p,{depth:.104,bevelEnabled:true,bevelThickness:.029,
        bevelSize:.024,bevelSegments:4,steps:1,curveSegments:10}));
      shape.rotateY(H);
      return mesh(rotating,shape,brass,'stopcock-gold-tab',-.587,-.027,0);
    }
    const handle=externalKey(); // the same machined key fits the same drilled plug on either bench
    handle.rotation.x=-.374;
    const other=lathe(pivot,'stopcock-check-sleeve',[[.105,-.132],[.227,-.132],[.228,-.117],[.228,.117],
      [.221,.132],[.105,.132],[.105,-.132]],sage);
    other.position.x=.463;other.rotation.z=-H;
    ring(pipe,'burette-lower-transition',BR+.095,.028,optical,0,BOTTOM-.04).renderOrder=12;
    const scale=group(pipe,'burette-graduated-scale',SCALE_X,0,.158),
      scaleY=(BZERO+BOTTOM)*.5,scaleH=(BZERO-BOTTOM)+.93;
    prism(scale,'scale-enamel',.933,scaleH,.064,sage,0,scaleY);
    for(const sign of [-1,1]){
      const paint=texture(195,1900,(c,w,h)=>{
        c.fillStyle='#f7f6e3';c.fillRect(0,0,w,h);
        c.fillStyle='#a7beb4';c.fillRect(sign>0?3:w-9,0,6,h);
        const edge=sign>0?16:w-16;
        for(let ml=0;ml<=CAP;ml++){
          const y=(.5-(buretteLevel(ml)-scaleY)/scaleH)*h,heavy=ml%10===0,medium=ml%5===0,l=heavy?80:medium?62:35;
          c.beginPath();c.moveTo(edge,y);c.lineTo(edge+sign*l,y);
          c.lineWidth=heavy?5.3:medium?4.2:2.7;c.strokeStyle=heavy?'#335d60':'#5d817b';c.stroke();
          if(heavy)label(c,String(ml),sign>0?141:49,y,55,'#305456',88,mono);
        }
        label(c,'mL',w*.49,h*.016,42,'#486a5d',118,mono);
      });
      const n=card(scale,'burette-scale-face',.905,scaleH,basic('#fff',{map:paint}),0,scaleY,sign*.038);
      if(sign<0)n.rotation.y=PI;
    }
    for(let ml=0;ml<=CAP;ml++){
      group(scale,'burette-graduation-'+ml+'ml',-.384,buretteLevel(ml),.038).userData={ml,direction:'increasing-downwards',absoluteTrueHeight:true};
    }
    scale.userData={capacityMl:CAP,units:'mL',spacingMl:1,increasingDownwards:true};
    // Both faces travel clear of the collars at every dose. The point
    // follows the bottom of the meniscus, leaving the numbers uncovered.
    const marker=group(scale,'lower-meniscus-index'),pointer=new T.Shape();
    pointer.moveTo(-.064,0);pointer.lineTo(.064,.073);pointer.lineTo(.064,-.073);pointer.closePath();
    const nib=keep(new T.ExtrudeGeometry(pointer,{depth:.054,bevelEnabled:false}).translate(0,0,-.027));
    for(const sign of [-1,1]){
      prism(marker,'index-fine-line',.124,.034,.052,aimInk,-.290,0,sign*.064);
      mesh(marker,nib,aimInk,'index-arrow-notch',-.416,0,sign*.065);
    }
    const sight=group(pipe,'true-level-sightline');
    prism(sight,'sightline-left',.25,.017,.011,datum,-BR-.127,0,BR+.16);
    prism(sight,'sightline-right',.21,.017,.011,datum,BR+.129,0,BR+.16);

    const layer=group(pipe,'burette-liquid');
    const shadeWall=mesh(layer,keep(new T.CylinderGeometry(BR,BR,1,N,1,true)),bLight,'burette-liquid-wall');shadeWall.renderOrder=3;
    const curveProfile=Array.from({length:14},(_,i)=>{
      const r=i===0?0:i===1?BR*BWET:BR*(BWET+(1-BWET)*(i-1)/12);
      return [r,liquidCurve(r)];
    });
    const curve=keep(new T.LatheGeometry(curveProfile.map(([r,y])=>new T.Vector2(r,y)),N));
    const top=mesh(layer,curve,bTop,'burette-meniscus');top.renderOrder=6;
    const liquidFoot=mesh(layer,curve,bLight,'burette-liquid-calibration-floor',0,BOTTOM);liquidFoot.renderOrder=3;
    const levelLine=ring(layer,'burette-meniscus-innerline',BR*BWET,.008,datum,0,BZERO);levelLine.renderOrder=7;
    const lipsLine=ring(layer,'burette-meniscus-wall-arc',BR-.010,.012,datum,0,BZERO+BDISH);lipsLine.renderOrder=7;

    // The 60 mL is the calibrated stroke, not the entire glass vessel.
    // A primed outlet stays wet; its static stock never enters the numeric
    // ledger. Only its plug-shaped parcel turns, on the original rotor.
    // Open-ended skins meet without painting a false air/liquid interface.
    // Both native views reuse this same primed schematic stock.
    let reserve=null,turningWet=null,closedWetFaces=null,rangeEndSurface=null;
    {
      reserve=group(pipe,'liquid-below-last-graduation');
      const tubeCell=(name,rows,parent=reserve)=>{
        const ps=[],idx=[];
        for(let j=0;j<rows.length;j++)for(let i=0;i<=N;i++){
          const t=TAU*i/N,[r,y]=rows[j](t),k=j*(N+1)+i;
          ps.push(r*Math.sin(t),y,r*Math.cos(t));
          if(j&&i)idx.push(k-N-2,k-N-1,k,k-N-2,k,k-1);
        }
        const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(ps,3));
        g.setIndex(idx);g.computeVertexNormals();
        const n=mesh(parent,g,bLight,name);n.renderOrder=3;return n;
      };
      const section=(r,y)=>()=>[r,y],
        // Same cross-section construction as the bored barrel: intersect
        // the given Z with its 128-facet cylindrical bearing, not a flat
        // join that would pass straight through the closed white plug.
        bearingY=z=>{
          const step=PI/64,j=clamp(Math.floor((Math.asin(z/plugR)+H)/step),0,63),
            a=-H+j*step,b=a+step,from=plugR*Math.sin(a),to=plugR*Math.sin(b);
          return plugR*(Math.cos(a)+(Math.cos(b)-Math.cos(a))*(z-from)/(to-from));
        },
        seat=(r,sign,relative=false)=>t=>[r,(relative?0:stopY)+sign*bearingY(r*Math.cos(t))],
        // Tiny optical inset avoids coincident wet-glass facets. The upper
        // reservoir seam itself shares the exact calibrated column radius.
        inner=r=>r*.9975, flowR=.1265,seatR=.1385;
      tubeCell('wet-burette-sump',[
        seat(flowR,1),seat(seatR,1),section(inner(upperInner[0]),neckY),section(inner(innerSeat[0]),jointY),
        section(inner(.288),BOTTOM-.52),section(inner(.60),BOTTOM-.355),section(inner(BR-.055),BOTTOM-.176),
        section(BR,BOTTOM+BDISH)]);
      turningWet=tubeCell('wet-drilled-rotor',[seat(flowR,-1,true),seat(flowR,1,true)]);
      turningWet.position.y=stopY;
      // In the closed position the trapped parcel meets the transparent
      // bearing at its two sideways ends. Leaving those end-on views bare
      // would make a filled cross-bore look like an empty passage.
      closedWetFaces=group(turningWet,'wet-rotor-bearing-interfaces');
      for(const sign of [-1,1]){
        const radii=Array.from({length:9},(_,i)=>flowR*i/8);
        if(sign>0)radii.reverse();
        tubeCell('wet-rotor-bearing-contact',radii.map(r=>seat(r,sign,true)),closedWetFaces);
      }
      tubeCell('wet-outlet-to-lip',[
        section(0,TIP-.010),section(inner(.095),TIP),section(inner(.110),TIP+.12),section(inner(innerBend[0]),innerBend[1]),
        section(inner(lowerInner[0]),capY),seat(seatR,-1),seat(flowR,-1)]);
      // Only at the end of the graduated stroke does this fixed liquid
      // actually have an upper free boundary. While dispensing the liquid
      // is contiguous and the old calibration-reference mesh is not drawn.
      liquidFoot.visible=false;
      rangeEndSurface=mesh(reserve,curve,bTop,'wet-sump-at-range-end',0,BOTTOM);
      rangeEndSurface.visible=false;rangeEndSurface.renderOrder=6;
    }

    const fWall=lathe(flask,'flask-wall',[[FR,FB],[FR-.158,FB+.406],[FN,SHOULDER],[FN,NECK_TOP-.055],
      [FN+.018,NECK_TOP+.014],[FN+.071,NECK_TOP+.063],[FN+.137,NECK_TOP+.051],
      [FN+.171,NECK_TOP-.035],[FN+.144,NECK_TOP-.130],[FN+.143,SHOULDER],
      [FR-.012,FB+.390],[FR+.114,FB+.019],[FR+.065,FB-.196],
      [FR-.010,FB-.273],[FR,FB]],glass);fWall.renderOrder=12;
    // The same physical receiving flask serves the standalone and the
    // mounted classroom view. Both use one contiguous glass heel, not an
    // interior return wall and an overlapping second exterior sleeve.
    // The calibrated inner cone, outer foot and shared rim remain unchanged.
    {
      const g=fWall.geometry,slots=g.parameters.points.length-1,strip=slots*6,
        indices=g.getIndex().array,open=[];
      // Omit the legacy closing strip from the outside heel back through
      // the solid foot to the inner floor. Both boundary loops now join the
      // lower glass piece instead. Only the shared surface is removed.
      for(let i=0;i<N;i++)open.push(...indices.subarray(i*strip,(i+1)*strip-6));
      g.setIndex(open);
    }
    const floorSection=[[FR-.010,FB-.273],[FR-.011,FB-.275],[0,FB-.275],[0,FB],[FR,FB]];
    const fFloor=lathe(flask,'flask-clear-bottom',floorSection,floorGlass);fFloor.renderOrder=10;
    {
      // One glancing highlight along the actual pressed outer bevel, not a
      // ghost highlight from the deleted return wall. The zero-radius link
      // between the two floor centres has no area and contributes no normal.
      const w=fWall.geometry,f=fFloor.geometry,wp=w.parameters.points,fp=f.parameters.points,
        arrive=wp[wp.length-2],incoming=arrive.clone().sub(wp[wp.length-3]).normalize(),
        outgoing=fp[1].clone().sub(fp[0]).normalize(),bisector=incoming.add(outgoing).normalize(),
        wn=w.getAttribute('normal'),fn=f.getAttribute('normal');
      for(let i=0;i<=N;i++){
        const phi=i*TAU/N,nx=Math.sin(phi)*bisector.y,ny=-bisector.x,nz=Math.cos(phi)*bisector.y,
          start=i*fp.length;
        wn.setXYZ(i*wp.length+wp.length-2,nx,ny,nz);fn.setXYZ(start,nx,ny,nz);
        fn.setXYZ(start+2,0,1,0);fn.setXYZ(start+3,0,-1,0);fn.setXYZ(start+4,0,-1,0);
      }
    }
    ring(flask,'flask-open-mouth',FN+.089,.035,optical,0,NECK_TOP+.012).renderOrder=15;
    ring(flask,'flask-base-glint',FR+.041,.027,optical,0,FB-.084).renderOrder=14;
    const fMat=group(flask,'flask-liquid'),fWallFluid=mesh(fMat,fSide,am,'flask-liquid-wall'),
      fMeniscus=mesh(fMat,fTop,aTop,'flask-liquid-surface');
    fWallFluid.frustumCulled=fMeniscus.frustumCulled=false;fWallFluid.renderOrder=4;fMeniscus.renderOrder=7;
    const fBottom=mesh(fMat,keep(new T.CircleGeometry(FR,N)),am,'flask-liquid-bottom',0,FB);
    fBottom.rotation.x=-H;fBottom.renderOrder=4;
    // A wet-edge highlight shares the modeled liquid envelope. A round
    // tube centered on the line drew dyed liquid inside the glass and air.
    const fEdge=keep(new T.BufferGeometry()),edgeStride=N+1,edgeApo=Math.cos(PI/N),
      edgeAttr=new T.Float32BufferAttribute(new Float32Array(9*edgeStride),3),edgeIdx=fSideIdx.slice();
    for(let i=0;i<N;i++){
      const outer=i+edgeStride,inside=outer+edgeStride;
      edgeIdx.push(outer,inside,outer+1,outer+1,inside,inside+1);
    }
    fEdge.setAttribute('position',edgeAttr);fEdge.setIndex(edgeIdx);
    const outerRing=mesh(fMat,fEdge,datum,'flask-liquid-edge');outerRing.renderOrder=8;
    // A front optical section shows the real conical liquid area when the
    // material layers would otherwise blend away a trace of indicator dye.
    // It is a model slice: (±Rfloor, floor) → (±Rsurface, real surface).
    // The main camera keeps the full bottle and its normal materials.
    const sectionMat=basic('#e0efeb',{transparent:true,side:T.DoubleSide,opacity:.94,
      depthWrite:false,depthTest:false,toneMapped:false}),
      lineMat=keep(new T.LineBasicMaterial({color:'#50908e',transparent:true,opacity:.98,depthWrite:false,depthTest:false,toneMapped:false}));
    const sectionGeo=keep(new T.BufferGeometry()),lineGeo=keep(new T.BufferGeometry()),
      waterPoints=new T.Float32BufferAttribute(new Float32Array(12),3),
      linePoints=new T.Float32BufferAttribute(new Float32Array(6),3);
    sectionGeo.setAttribute('position',waterPoints);sectionGeo.setIndex([0,1,2,0,2,3]);
    lineGeo.setAttribute('position',linePoints);
    const opticalSection=group(flask,'receiver-optical-section'),
      section=mesh(opticalSection,sectionGeo,sectionMat,'flask-cross-section-liquid'),
      sectionLevel=put(opticalSection,new T.Line(lineGeo,lineMat));
    opticalSection.visible=false;
    section.frustumCulled=sectionLevel.frustumCulled=false;
    section.renderOrder=70;sectionLevel.renderOrder=71;
    sectionLevel.name='flask-cross-section-surface-level';
    const sectionNeutral=new T.Color('#dfede8'),sectionPink=new T.Color('#ef3d8b'),
      levelNeutral=new T.Color('#589c96'),levelPink=new T.Color('#bc306c');
    const neutral=new T.Color('#b3d1d2'),acidTint=new T.Color('#e3f0ec'),pink=new T.Color('#ed3f86'),pinkTop=new T.Color('#fa64a7');
    function applyReceiverInk(hue){
      // The fraction is chemical state, not an sRGB coordinate. A perceptual
      // ramp keeps the first pink distinguishable on a projector; never
      // color the receiver until the model's indicator has actually changed.
      const tone=indicatorTone(hue);
      am.color.copy(neutral).lerp(pink,tone);aTop.color.copy(acidTint).lerp(pinkTop,tone);
      am.opacity=.28+.62*tone;aTop.opacity=.41+.54*tone;
      outerRing.material=hue>0?aTop:datum;
      sectionMat.color.copy(sectionNeutral).lerp(sectionPink,tone);
      lineMat.color.copy(levelNeutral).lerp(levelPink,tone);
    }
    let lastY=null;
    function setSurface(height,r){
      if(height===lastY)return;
      lastY=height;
      fTopAttr.setXYZ(0,0,height,0);
      const bandFloor=Math.max(FB,height-.032),lowerEdge=flaskRadiusAt(bandFloor)*edgeApo,
        upperEdge=r*edgeApo,inset=upperEdge-.048;
      for(let i=0;i<=N;i++){
        const angle=i*TAU/N,x=Math.cos(angle),z=Math.sin(angle);
        fluidAttr.setXYZ(i,FR*x,FB,FR*z);fluidAttr.setXYZ(i+N+1,r*x,height,r*z);
        fTopAttr.setXYZ(i+1,r*x,height,r*z);
        edgeAttr.setXYZ(i,lowerEdge*x,bandFloor,lowerEdge*z);
        edgeAttr.setXYZ(i+edgeStride,upperEdge*x,height,upperEdge*z);
        edgeAttr.setXYZ(i+edgeStride*2,inset*x,height,inset*z);
      }
      for(const [g,b] of [[fSide,fluidAttr],[fTop,fTopAttr],[fEdge,edgeAttr]]){
        b.needsUpdate=true;g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
      }
      waterPoints.setXYZ(0,-FR,FB,0);waterPoints.setXYZ(1,FR,FB,0);
      waterPoints.setXYZ(2,r,height,0);waterPoints.setXYZ(3,-r,height,0);
      linePoints.setXYZ(0,-r,height,.001);linePoints.setXYZ(1,r,height,.001);
      waterPoints.needsUpdate=linePoints.needsUpdate=true;
      sectionGeo.computeBoundingBox();sectionGeo.computeBoundingSphere();
    }

    const statuses=group(scene,'chemistry-overlay'),badgeImg=texture(537,180),
      badge=put(statuses,new T.Sprite(keep(new T.SpriteMaterial({map:badgeImg,transparent:true,depthWrite:false,depthTest:false}))));
    badge.name='indicator-status';badge.renderOrder=100;
    let lastLabel=null;
    function paintBadge(status,state,fraction,enabled,show){
      const key=[status,state,enabled,show].join('|');
      if(lastLabel!==key){
        lastLabel=key;
        const im=badgeImg.image,c=im.getContext('2d'),w=im.width,h=im.height,
          [word,glyph,fg,paper]=show?(design[status]??['未判定','·','#4f7166','#e7eee2']):['观察锥形瓶','·','#476b5e','#e3eee5'],
          indicatorText=!enabled?'未启用指示剂':state==='pink'?'酚酞 · 粉色':state==='transition'?'酚酞 · 渐显色':'酚酞 · 无色';
        c.fillStyle='#fbfbef';c.fillRect(0,0,w,h);c.strokeStyle='#a3bcb0';c.lineWidth=4;c.strokeRect(2,2,w-4,h-4);
        c.fillStyle=paper;c.fillRect(11,11,107,h-22);
        label(c,glyph,65,90,62,fg,77,mono);
        label(c,word,322,65,51,fg,390);
        label(c,indicatorText,322,131,39,'#4c6660',391);
        badgeImg.needsUpdate=true;
      }
      badge.userData={reactionRegion:show?status:null,indicatorState:state,indicatorStrength:fraction,
        indicatorEnabled:enabled,usesTextAndSymbol:true,notAColorClassification:true};
    }
    const drops=group(pipe,'droplet-symbols'),dropHalfY=.162,dropHalfXZ=.087,droplet=[0,1].map(i=>{
      const n=mesh(drops,sphereGeo,bTop,'illustrative-drop-'+i);n.scale.set(dropHalfXZ,dropHalfY,dropHalfXZ);n.renderOrder=11;return n;
    });
    const dropCycle=1200,dropTouch=44;
    let dropFrame=null,dropVolume=null,dropEpoch,dropArrivals=0;
    function setDrop(o,Y,baseMl){
      const elapsed=finite(o.elapsedMs,0),visualT=((elapsed%dropCycle)+dropCycle)%dropCycle,
        ok=o.showDrops===true&&elapsed>=0&&baseMl>0&&baseMl<CAP;
      const previous=ok&&dropFrame!==null&&elapsed>=dropFrame&&baseMl>=dropVolume&&dropEpoch===o.dropEpoch?dropFrame:null;
      const repeat=previous===elapsed;
      if(!repeat)dropArrivals=0;
      dropFrame=ok?elapsed:null;dropVolume=ok?baseMl:null;dropEpoch=o.dropEpoch;
      drops.visible=ok;
      drops.userData={enabled:ok,elapsedMs:ok?elapsed:null,visualPhase:ok?visualT:null,symbolsAreNotAPhysicalRate:true,unitsNone:true};
      const near=TIP-.168,far=Y+dropHalfY,gap=Math.max(near-far,0);
      // A delayed frame can miss both contacts. They arrive at the same
      // point, so a replay-per-symbol draws two translucent bodies through
      // each other. Keep at most the newest missed event, and give a real
      // current contact priority. The timestamp lease survives a redraw.
      if(!repeat&&previous!==null){
        let latest=-Infinity,liveContact=false;
        for(let i=0;i<droplet.length;i++){
          const flight=i===0?550:570,offset=i===0?0:214,age=visualT-offset;
          if(age>=flight&&age<flight+dropTouch){liveContact=true;continue;}
          const anchor=offset+flight,arrival=anchor+dropCycle*Math.floor((elapsed-anchor)/dropCycle);
          if(previous<arrival&&arrival>latest){latest=arrival;dropArrivals=1<<i;}
        }
        if(liveContact)dropArrivals=0;
      }
      droplet.forEach((n,i)=>{
        const flight=i===0?550:570,offset=i===0?0:214,age=visualT-offset,bit=1<<i;
        const shownAge=dropArrivals&bit?flight:age;
        const t=clamp(shownAge/flight,0,1),sizes=1-clamp((shownAge-flight)/dropTouch,0,1);
        n.visible=ok&&gap>0&&shownAge>=0&&sizes>0;
        // At the endpoint the symbol touches this trial's true geometry.
        // Keep its lower edge on the liquid as it shrinks away; the motion
        // neither stalls above the surface nor draws anything through it.
        n.scale.set(dropHalfXZ*sizes,dropHalfY*sizes,dropHalfXZ*sizes);
        n.position.y=t<1?near-gap*t*t:Y+dropHalfY*sizes;
        n.userData={lastShownBelowOutlet:n.visible,visual:true};
      });
      // A live, still-falling symbol may be about to touch the same liquid.
      // Do not stack the synthetic catch-up onto that real current pose.
      // This only suppresses the catch-up, never a normal flight/contact.
      if(dropArrivals&&droplet.every(n=>n.visible)){
        const [a,b]=droplet;
        if(Math.abs(a.position.y-b.position.y)<a.scale.y+b.scale.y){
          const caught=droplet[dropArrivals===1?0:1];
          caught.visible=false;caught.userData.lastShownBelowOutlet=false;
        }
      }
    }

    let W=1,He=1,Dpr=0,dead=false,snapshot=null,current=null,mainWidth=1,split=false,pickView=null;
    // Both magnifiers look at the same liquid geometry as the apparatus.
    // The burette camera tracks its true bottom meniscus; the flask camera
    // stays fixed so a change in liquid depth is an actual change of volume.
    const closeCam=new T.OrthographicCamera(-1,1,1,-1,.04,132);
    const canSplit=!mounted&&['setScissorTest','setScissor','setViewport'].every(name=>typeof renderer[name]==='function');
    function closeup(kind,y0,h,tubeY,hasLiquid){
      const w=W-mainWidth,aim=kind==='level',aspect=w/h,
        tx=aim?.475:0,ty=aim?tubeY:2.60,
        // Front projection keeps both ends of the physical fill in view.
        // The full vessel remains present in the separate rotatable pane.
        span=Math.max(aim?1.48:3.23,(aim?2.27:4.18)/aspect);
      closeCam.left=-span*aspect;closeCam.right=span*aspect;closeCam.top=span;closeCam.bottom=-span;
      closeCam.position.set(tx,ty,59);
      closeCam.up.set(0,1,0);closeCam.lookAt(tx,ty,0);closeCam.updateProjectionMatrix();closeCam.updateMatrixWorld(true);
      closeCam.name=aim?'meniscus-detail':'receiver-detail';
      pipe.visible=aim;flask.visible=!aim;shade.visible=false;sight.visible=aim&&hasLiquid;
      fMat.visible=false;opticalSection.visible=!aim;
      renderer.setViewport(mainWidth,y0,w,h);renderer.setScissor(mainWidth,y0,w,h);renderer.render(scene,closeCam);
    }
    function renderAll(tubeY){
      if(!split){renderer.render(scene,cam);return;}
      const oldShade=shade.visible,oldSight=sight.visible;
      const low=Math.floor(He/2),pad=Math.min(34,Math.floor(He*.115));
      renderer.setScissorTest(true);
      try{
        // Reserve a header for each DOM volume label. Clear it too so a
        // resized/recovered drawing buffer cannot leave a stale graduation.
        renderer.setScissor(0,0,W,He);renderer.clear?.();
        showHolders(false);
        closeup('level',low,He-low-pad,tubeY,current.remaining>0);
        closeup('flask',0,low-pad,tubeY,current.remaining>0);
        showHolders(true);pipe.visible=true;flask.visible=true;shade.visible=oldShade;sight.visible=oldSight;
        fMat.visible=true;opticalSection.visible=false;
        renderer.setViewport(0,0,mainWidth,He);renderer.setScissor(0,0,mainWidth,He);renderer.render(scene,cam);
      }finally{
        showHolders(true);pipe.visible=true;flask.visible=true;shade.visible=oldShade;sight.visible=oldSight;
        fMat.visible=true;opticalSection.visible=false;
        renderer.setScissorTest(false);renderer.setViewport(0,0,W,He);renderer.setScissor(0,0,W,He);
      }
    }
    const shift=new T.Vector3(),projected=new T.Vector3(),forward=new T.Vector3(),probe3=new T.Vector3();
    // Two matched views of the actual authored receiver. The pixels shown
    // differ ONLY in the response of the indicator at the single solved pH.
    // No duplicate apparatus, extra sample, curve, clock or invented dose.
    const pairCam=mounted?null:new T.OrthographicCamera(-1,1,1,-1,.04,132);
    function renderPair(o,originalInk){
      const ink=o.parallelDye;if(!canSplit||!ink?.enabled||!Number.isFinite(ink.level))return false;
      const edge=Math.floor(W/2), widths=[edge,W-edge],usable=Math.max(1,Math.min(...widths)-2);
      const c=o.camera??{},center=[0,4.06,0],pos=Orbit.pose({
        azimuth:finite(c.azimuth,defaults.azimuth),elevation:finite(c.elevation,defaults.elevation)},center,59);
      pairCam.up.set(...pos.up);pairCam.position.set(...pos.position);pairCam.lookAt(...center);pairCam.updateMatrixWorld(true);
      const m=pairCam.matrixWorldInverse.elements;
      // True flask+cradle envelope in the camera's vertical direction. One
      // *common* scale based on the narrower viewport also works at odd widths.
      const halfHeight=5.17*Math.hypot(m[1],m[9])+4.25*Math.abs(m[5]);
      const common=1.075*Math.max(5.17*He/usable,halfHeight)/clamp(finite(c.zoom,1),.65,2.55);
      const prev=[pipe.visible,rack.visible,shade.visible,sight.visible,statuses.visible,flask.visible,fMat.visible,opticalSection.visible];
      renderer.setScissorTest(true);
      try{
        renderer.setScissor(0,0,W,He);renderer.clear?.();
        pipe.visible=rack.visible=shade.visible=sight.visible=statuses.visible=opticalSection.visible=false;
        flask.visible=fMat.visible=true;
        for(let side=0;side<2;side++){
          const w=widths[side];
          pairCam.left=-common*w/He;pairCam.right=-pairCam.left;pairCam.top=common;pairCam.bottom=-common;
          pairCam.name=side?'parallel-indicator':'parallel-blank';pairCam.updateProjectionMatrix();
          applyReceiverInk(side?clamp(ink.level,0,1):0);
          renderer.setViewport(side?edge:0,0,w,He);renderer.setScissor(side?edge:0,0,w,He);
          renderer.render(scene,pairCam);
        }
        return true;
      }finally{
        applyReceiverInk(originalInk);
        [pipe.visible,rack.visible,shade.visible,sight.visible,statuses.visible,flask.visible,fMat.visible,opticalSection.visible]=prev;
        renderer.setScissorTest(false);renderer.setViewport(0,0,W,He);renderer.setScissor(0,0,W,He);
      }
    }
    function frame(o,tubeY,flaskY,baseMl){
      const c=o.camera??{},view=o.view??'orbit',eye=view==='meniscus',aspect=mainWidth/He,
        target=eye?[.39,tubeY,0]:[-2.02,BTOP*.473,0];
      if(view==='front'||view==='side'||eye){cam.position.set(target[0],target[1],59);cam.up.set(0,1,0);}
      else if(view==='top'){cam.position.set(target[0],target[1]+59,0);cam.up.set(0,0,-1);}
      else{
        const p=Orbit.pose({azimuth:finite(c.azimuth,defaults.azimuth),elevation:finite(c.elevation,defaults.elevation)},target,59);
        cam.position.set(...p.position);cam.up.set(...p.up);
      }
      cam.lookAt(...target);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements,focusHalf=2.30,
        topFocus=Math.min(BTOP+.25,tubeY+focusHalf),bottomFocus=Math.max(BOTTOM-.32,tubeY-focusHalf);
      const boxes=eye?[[-BR-.66,SCALE_X+.61,bottomFocus,topFocus,-BR-.28,BR+.29]]
        :[[-5.02,5.02,-.240,NECK_TOP+.21,-5.04,4.97],
          [-1.42,SCALE_X+.53,TIP-.08,BTOP+.25,-1.54,1.44],
          [PX-1.28,PX+1.25,-.239,BTOP+.12,-1.68,1.09],
          [PX-1.10,1.08,15.80,22.03,-1.35,1.31]];
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      for(const [xa,xb,ya,yb,za,zb] of boxes)for(const x of [xa,xb])for(const y of [ya,yb])for(const z of [za,zb]){
        const dx=m[0]*x+m[4]*y+m[8]*z+m[12],dy=m[1]*x+m[5]*y+m[9]*z+m[13];
        l=Math.min(l,dx);r=Math.max(r,dx);b=Math.min(b,dy);t=Math.max(t,dy);
      }
      const cardW=Math.min(W*.54,219),cardH=cardW*.335,cardSpace=eye||o.instrumentOnly?0:cardH+17,
        visibleH=Math.max(He*.78,He-cardSpace-14),visibleW=mainWidth*.91,
        base=Math.max((r-l)*He/(2*visibleW),(t-b)*He/(2*visibleH),1.5),
        safe=Math.max((r-l)/(2*aspect*.970),(t-b)*He/(2*(visibleH+5)),1.4),
        // Locked whole-apparatus views fit the complete original instrument.
        // Keep the user's free close-up and the separate meniscus view intact.
        zoom=clamp(finite(c.zoom,1),.65,2.55),f=eye||view==='front'||view==='side'||view==='top'?base:(c.allowCrop?base/zoom:Math.max(safe,base/zoom)),
        fitX=(l+r)*.5,fitY=(b+t)*.5-cardSpace*f/He,
        lift=eye?0:fitY,offset=fitY-lift;
      shift.set(m[0]*fitX+m[1]*lift,m[4]*fitX+m[5]*lift,m[8]*fitX+m[9]*lift);
      cam.position.add(shift);cam.updateMatrixWorld(true);cam.left=-f*aspect;cam.right=f*aspect;cam.top=f+offset;cam.bottom=-f+offset;
      cam.updateProjectionMatrix();cam.getWorldDirection(forward);
      shade.visible=forward.y<-.043&&!eye;
      sight.visible=eye&&baseMl<CAP;
      if(!eye&&!o.instrumentOnly){
        const px=2*f/He;
        projected.set(0,flaskY,0).project(cam);
        const x=clamp(projected.x* f*aspect,-f*aspect+(cardW*.5+11)*px,f*aspect-(cardW*.5+11)*px),y=cam.bottom+(cardH*.5+8)*px;
        projected.set(x,y,-9).applyMatrix4(cam.matrixWorld);badge.position.copy(projected);badge.scale.set(cardW*px,cardH*px,1);
      }
      showHolders(!eye);
      statuses.visible=!eye&&!o.instrumentOnly;
      sight.userData={planeY:tubeY,camY:cam.position.y,eyeLevel:eye,magnifiedView:eye,increasingDownwards:true};
    }

    // These fields are supplied by the Core; neither reaction region nor acidity
    // is inferred from a painted color or from the visual clock.
    function resolve(q){
      return {acidMl:q.params?.acidVolume,baseMl:q.addedVolume,ml:q.totalVolume,status:q.status,
        state:q.indicator.phase,fraction:clamp(finite(q.indicator.level,0),0,1),enabled:q.indicator.enabled===true};
    }
    function render(o={}){
      const q=o.solution??o.snapshot??o.model;
      if(dead||q?.ok!==true)return false;
      if(!q.indicator)return false;
      const {acidMl,baseMl,ml,status,state,fraction,enabled}=resolve(q);
      if(!Number.isFinite(acidMl)||!Number.isFinite(baseMl)||!Number.isFinite(ml))return false;
      if(!mounted&&canvas?.style){
        const pair=o.view==='pair'&&o.instrumentOnly===true;
        // Clear pixels are transparent. A page-wide radial studio gradient
        // behind the two cells is itself a different stimulus at each point.
        // Keep the comparison substrate neutral and identical, then restore
        // the actual original style when the teacher leaves the paired view.
        if(pair&&savedPairBackdrop===null){
          savedPairBackdrop=canvas.style.background??'';canvas.style.background='#f7f8f5';
        }else if(!pair&&savedPairBackdrop!==null){
          canvas.style.background=savedPairBackdrop;savedPairBackdrop=null;
        }
      }
      if(!mounted){
        const w0=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,h0=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,
          p=Math.min(root.devicePixelRatio||1,w0>=850?1.48:1.66);
        if(w0!==W||h0!==He||p!==Dpr){W=w0;He=h0;Dpr=p;renderer.setPixelRatio(p);renderer.setSize(W,He,false);}
      }
      const y=buretteLevel(baseMl),z=flaskHeightAt(ml),r=flaskRadiusAt(z);
      if(snapshot!==q){
        snapshot=q;
        const remain=CAP-baseMl,span=y-BOTTOM;
        layer.visible=remain>0;
        if(rangeEndSurface)rangeEndSurface.visible=!layer.visible;
        top.position.y=levelLine.position.y=y;lipsLine.position.y=y+BDISH;
        shadeWall.position.y=BOTTOM+BDISH+span*.5;shadeWall.scale.y=Math.max(0,span);
        marker.position.y=sight.position.y=y;
        marker.userData={modelDeliveredMl:baseMl,bottomReadY:y,meaning:remain>0?'lowest-meniscus':'empty-range-index'};
        top.userData={minimumY:y,outerY:y+BDISH,numericalDeliveredMl:baseMl,actualSurface:remain>0,lower:true};
        layer.userData={remainingMl:remain,deliveredMl:baseMl,crossSectionCm2:BA,constantScale:true,flowNotModeled:true};
        setSurface(z,r);
        const hue=enabled?fraction:0;
        applyReceiverInk(hue);
        opticalSection.userData={physicalFillSection:true,notPhotometric:true,volumeMl:ml,
          floorY:FB,surfaceY:z,baseRadius:FR,surfaceRadius:r,indicatorFraction:hue,indicatorState:state};
        fMat.userData={volumeMl:ml,volumeAtSurface:flaskVolumeAt(z),surfaceY:z,sectionRadius:r,indicatorState:state,
          indicatorFraction:hue,volumeIsNotConcentration:true,trueConicalScale:true};
      }
      if(!mounted)paintBadge(status,state,fraction,enabled,o.showChemistry!==false);
      // The existing transport action operates the actual drilled plug. Its
      // state is independent of the optional illustrative-drop preference.
      const valveOpen=o.valveOpen===undefined?o.showDrops===true:o.valveOpen===true;
      const open=valveOpen&&(typeof q.addedVolumeExact==='string'?q.addedVolumeExact!=='60':baseMl<CAP);
      rotating.rotation.x=open?0:H;
      if(turningWet){turningWet.rotation.x=rotating.rotation.x;closedWetFaces.visible=!open;}
      pivot.userData.open=open;
      setDrop(open?o:{...o,showDrops:false},z,baseMl);
      current={y,z,remaining:CAP-baseMl};
      if(mounted){
        sight.visible=false;shade.visible=false;statuses.visible=false;
        rig.userData={virtual:true,notARate:true,doseMl:baseMl,receiverMl:ml};
        return true;
      }
      if(o.view==='pair'&&o.instrumentOnly===true){
        split=false;pickView=null;mainWidth=W;
        scene.userData={virtual:true,notARate:true,purelyMechanicalViews:true,doseMl:baseMl,receiverMl:ml};
        return renderPair(o,enabled?fraction:0);
      }
      split=canSplit&&o.instrumentOnly===true&&o.liveLenses===true&&
        (o.view==='orbit'||o.view==='front')&&W>=276&&He>=204;
      mainWidth=split?Math.round(W*.53):W;
      frame(o,y,z,baseMl);
      // Remaining volume, not a rounded palette switch, determines whether any meniscus exists.
      if(current.remaining<=0)sight.visible=false;
      scene.userData={virtual:true,notARate:true,purelyMechanicalViews:true,doseMl:baseMl,receiverMl:ml};
      renderAll(y);
      pickView=o.view??'orbit';
      return true;
    }
    // Pick only painted hardware in the main pane. In particular, do not
    // project the handle through a near sleeve, flask or the read-only lenses.
    const pickRay=mounted?null:new T.Raycaster(),pickNdc=mounted?null:new T.Vector2(),pickObstacles=[],
      pickBox=mounted?null:new T.Box3(),pickCorner=mounted?null:new T.Vector3();
    if(!mounted)rig.traverse(n=>{if(n.isMesh&&n!==gear&&n!==handle&&n.parent!==reserve&&n.parent!==closedWetFaces&&n.material?.colorWrite!==false&&
       n.name!=='studio-contact-shadow')pickObstacles.push(n);});
    function hitStopcock(x,y,view,open,padding=0){
      if(dead||!pickRay||pickView===null||pickView!==view||view==='meniscus'||pivot.userData.open!==open)return false;
      const b=canvas?.getBoundingClientRect?.();
      if(!b||!Number.isFinite(x)||!Number.isFinite(y)||b.width<2||b.height<2||
         Math.abs(b.width-W)>1||Math.abs(b.height-He)>1)return false;
      const xx=(x-b.left)*W/b.width,yy=(y-b.top)*He/b.height,pad=clamp(finite(padding,0),0,10);
      if(xx<0||xx>=mainWidth||yy<0||yy>=He)return false;
      function obstacle(){
        for(const node of pickObstacles){
          let parent=node;while(parent&&parent.visible)parent=parent.parent;
          if(!parent&&pickRay.intersectObject(node,false).length)return true;
        }
        return false;
      }
      function cast(px,py){
        if(px<0||px>=mainWidth||py<0||py>=He)return 0;
        pickNdc.set(px/mainWidth*2-1,1-py/He*2);pickRay.near=0;pickRay.far=Infinity;pickRay.setFromCamera(pickNdc,cam);
        const target=pickRay.intersectObjects([handle,gear],false)[0];if(!target)return 0;
        pickRay.far=target.distance-1e-5;return obstacle()?-1:1;
      }
      const direct=cast(xx,yy);if(direct||!pad)return direct===1;
      // The touch shoulder may only expand out into empty air, and only
      // when a neighbour ray really lands on an exposed face of this key.
      // A touch on the fixed glass, nozzle or another instrument is never
      // projected through it. Keep the split's read-only lenses untouched.
      pickBox.setFromObject(handle).expandByObject(gear);
      let l=Infinity,r=-Infinity,t=Infinity,bt=-Infinity;
      for(const px of [pickBox.min.x,pickBox.max.x])for(const py of [pickBox.min.y,pickBox.max.y])
        for(const pz of [pickBox.min.z,pickBox.max.z]){
          pickCorner.set(px,py,pz).project(cam);
          const sx=(pickCorner.x+1)*mainWidth*.5,sy=(1-pickCorner.y)*He*.5;
          l=Math.min(l,sx);r=Math.max(r,sx);t=Math.min(t,sy);bt=Math.max(bt,sy);
        }
      if(xx<l-pad||xx>r+pad||yy<t-pad||yy>bt+pad||obstacle())return false;
      for(const n of [.45,1])for(let j=0;j<12;j++){
        const a=j*TAU/12;if(cast(xx+Math.cos(a)*n*pad,yy+Math.sin(a)*n*pad)===1)return true;
      }
      return false;
    }
    function project(which){
      if(mounted||dead||!current)return null;
      if(which==='meniscus')probe3.set(0,current.y,0);
      else if(which==='flask')probe3.set(0,current.z,0);
      else if(which==='outlet')probe3.set(0,TIP,0);
      else return null;
      probe3.project(cam);
      const rect=canvas.getBoundingClientRect?.()??{left:0,top:0,width:W,height:He};
      return {x:rect.left+(probe3.x+1)*rect.width*.5*mainWidth/W,y:rect.top+(1-probe3.y)*rect.height*.5,
        visible:Math.abs(probe3.x)<=1&&Math.abs(probe3.y)<=1&&Math.abs(probe3.z)<=1&&!(which==='meniscus'&&current.remaining<=0)};
    }
    function destroy(){if(dead)return;dead=true;rig.removeFromParent();scene.clear();assets.forEach(x=>x.dispose());assets.clear();renderer?.dispose();
      if(canvas?.style)canvas.style.background=old??'';}
    if(mounted){
      host.parent.add(rig);statuses.visible=false;
      return Object.freeze({root:rig,update(solution){return render({solution,showDrops:false,valveOpen:false});},
        held(solution,open,elapsedMs,epoch){return render({solution,valveOpen:open===true,showDrops:open===true,elapsedMs,dropEpoch:epoch});},destroy});
    }
    return Object.freeze({render,project,hitStopcock,destroy,lensesActive:()=>split});
  }
  return Object.freeze({create,buildInHall:(T,parent)=>create(null,{T,parent}),defaults,buretteLevel,buretteRadius:BR,buretteArea:BA,buretteBottom:BOTTOM,
    buretteCapacity:CAP,flaskRadiusAt,flaskHeightAt,flaskVolumeAt,flaskBottom:FB,flaskNeckHeight:NECK_TOP,outletY:TIP,flaskSchematicTint});
});
