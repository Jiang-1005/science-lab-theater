/* Classroom equinox model: one true footprint in a real north/east frame, never a renderer shadow. */
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(root);
  else root.DayShadowStage=build(root);
})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  // A north-aligned camera preserves equal morning/afternoon screen lengths.
  // Keep enough elevation to read the north plate behind the tallest rod.
  const FRONT_VIEW=Object.freeze({yaw:0,pitch:1.21,zoom:1});
  const TOP_VIEW=Object.freeze({yaw:0,pitch:Math.PI/2,zoom:1});
  const font='ui-sans-serif,system-ui,"Noto Sans SC","Microsoft YaHei",sans-serif';
  const RAD=.292,CONE=.525,CARDINAL_R=1.24;
  const cardinal=Object.freeze({north:'北',east:'东',south:'南',west:'西'});
  const bounds=n=>((n+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
  const finite=(n,f)=>Number.isFinite(n)?n:f;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function drawable(q){
    return q?.ok&&[q.params?.rodCm,q.sun?.east,q.sun?.north,q.sun?.up,q.shadow?.eastCm,q.shadow?.northCm,q.shadow?.lengthCm]
      .every(Number.isFinite)&&q.shadow.lengthCm>0;
  }

  // The centimeter rig is shared; only the standalone stage owns lights,
  // framing, WebGL and the drawing canvas. The document is for etched labels.
  function buildApparatus(T,host,{document:doc=root.document,nativeRulerEngraving=false,standaloneCompassScale=false}={}){
    if(!T?.Group||!host?.add)return null;
    const bag=new Set();
    function place(o,v){if(v)o.position.set(...v);return o;}
    function G(n,p,v){const o=place(new T.Group(),v);o.name=n;p.add(o);return o;}
    function M(c,a={}){
      const m=new T.MeshStandardMaterial({color:c,roughness:.45,metalness:.13,...a});bag.add(m);return m;
    }
    function basic(c,a={}){
      const m=new T.MeshBasicMaterial({color:c,toneMapped:false,...a});bag.add(m);return m;
    }
    function mesh(n,p,g,m,v){
      const o=place(new T.Mesh(g,m),v);o.name=n;o.castShadow=o.receiveShadow=false;p.add(o);bag.add(g);return o;
    }
    const cly=(n,p,r,h,m,v,steps=46)=>mesh(n,p,new T.CylinderGeometry(r,r,h,steps),m,v);
    const box=(n,p,w,h,d,m,v)=>mesh(n,p,new T.BoxGeometry(w,h,d),m,v);
    const brass=M(0xb69057,{roughness:.34,metalness:.39}),
      copper=M(0xa9754c,{roughness:.37,metalness:.31}),
      chrome=M(0x76978a,{roughness:.38,metalness:.43}),
      bone=M(0xece1c2,{roughness:.53,metalness:.10}),
      dark=M(0x5a796c,{roughness:.55,metalness:.27});
    const field=G('day-shadow-apparatus',host);
    if(nativeRulerEngraving)field.userData.nativeRulerEngraving=true;
    const plate=G('day-shadow-compass-plate',field);
    // A full-pole orbit must not look through the physical measuring surface.
    const ground=mesh('day-shadow-ground-reference',field,new T.PlaneGeometry(133,113),
      basic(0xeaf1e3,{side:T.DoubleSide}),[0,-.024,-15.5]);
    ground.rotation.x=-Math.PI/2;ground.userData.oneWorldUnit='1 cm';
    const compass=mesh('day-shadow-compass-inlaid-ring',plate,new T.RingGeometry(7.60,7.86,112),basic(0xb9c5a4),[0,-.016,0]);
    compass.rotation.x=-Math.PI/2;
    const inner=mesh('day-shadow-compass-inner-ring',plate,new T.RingGeometry(6.55,6.601,112),basic(0xc3ceb6),[0,-.017,0]);
    inner.rotation.x=-Math.PI/2;
    for(let i=0;i<16;i++){
      if(i%4===0)continue;
      const a=i*Math.PI/8,r=7.31;
      const tick=mesh('day-shadow-bearing-inlay',plate,new T.PlaneGeometry(.076,i%2===0?.585:.37),
        basic(i%2===0?0x9aac91:0xbac8ad),[Math.sin(a)*r,-.013,-Math.cos(a)*r]);
      tick.rotation.x=-Math.PI/2;tick.rotateZ(-a);
    }
    function compassPointer(id,a){
      const p=G('day-shadow-'+id,plate,[Math.sin(a)*9.25,-.012,-Math.cos(a)*9.25]);
      p.userData.cardinal=id;p.userData.character=cardinal[id];
      const rim=mesh('day-shadow-compass-letter-back',p,new T.CircleGeometry(CARDINAL_R,46),basic(0xf3f5e5),[0,.001,0]);
      rim.rotation.x=-Math.PI/2;
      const decal=doc?.createElement?.('canvas');let tex;
      if(decal){
        decal.width=decal.height=200;const ctx=decal.getContext('2d');
        if(ctx){
          // A real compass needs its four Chinese directions even in
          // Canvas hosts without variable numeric weight or implicit CJK fallback.
          ctx.fillStyle='#2d594b';ctx.font='800 135px "Noto Sans CJK SC","Noto Sans SC","Microsoft YaHei",sans-serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';
          ctx.fillText(cardinal[id],100,148);
          tex=new T.CanvasTexture(decal);tex.colorSpace=T.SRGBColorSpace;bag.add(tex);
        }
      }
      const face=mesh('day-shadow-etched-'+id,p,new T.PlaneGeometry(1.94,1.94),
        basic(tex?0xffffff:0x356150,{map:tex||null,transparent:!!tex,depthWrite:!tex}),[0,.005,0]);
      face.rotation.x=-Math.PI/2;
      return p;
    }
    const north=compassPointer('north',0),east=compassPointer('east',Math.PI/2),
      south=compassPointer('south',Math.PI),west=compassPointer('west',-Math.PI/2);
    north.position.set(0,-.012,-9.25);east.position.set(9.25,-.012,0);
    south.position.set(0,-.012,9.25);west.position.set(-9.25,-.012,0);
    const arrowShape=new T.Shape();arrowShape.moveTo(-.36,0);arrowShape.lineTo(.36,0);arrowShape.lineTo(0,1.06);arrowShape.closePath();
    const nArrow=mesh('day-shadow-engraved-north-cut',plate,new T.ShapeGeometry(arrowShape),basic(0x7a977f),[0,-.013,-7.00]);
    nArrow.rotation.x=-Math.PI/2;

    const grid=G('day-shadow-cm-grid',field);
    const gridPoints=[],axes=[],ruler=[];
    // A badge is centred 9.25 cm from zero with a 1.24 cm opaque radius.
    // On the independent board its 9 and 10 cm indexes used to be buried
    // beneath that face (or exactly coplanar). Keep each longitudinal
    // coordinate true and take only the short scale rail around the badge.
    const outboard=k=>standaloneCompassScale&&(Math.abs(k)===9||Math.abs(k)===10);
    const railOffset=1.53;
    for(let x=-60;x<=60;x+=5)if(x)gridPoints.push(x,-.018,-60,x,-.018,29);
    for(let z=-60;z<=25;z+=5)if(z)gridPoints.push(-61,-.018,z,61,-.018,z);
    axes.push(-61,-.014,0,61,-.014,0,0,-.014,-62,0,-.014,29);
    for(let k=-61;k<=61;k++){
      const major=k%5===0,s=outboard(k)?railOffset:.28,
        h=outboard(k)?(major?.83:.43):major?(nativeRulerEngraving?.84:.48):.23;
      ruler.push(k,-.011,-s,k,-.011,-s-h);
    }
    for(let k=-62;k<=29;k++){
      const major=k%5===0,s=outboard(k)?railOffset:.27,
        h=outboard(k)?(major?.83:.43):major?(nativeRulerEngraving?.84:.48):.23;
      ruler.push(s,-.012,k,s+h,-.012,k);
    }
    function lines(n,pts,c){
      const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pts,3));bag.add(g);
      const m=new T.LineBasicMaterial({color:c,toneMapped:false});bag.add(m);
      const o=new T.LineSegments(g,m);o.name=n;grid.add(o);return o;
    }
    lines('day-shadow-reference-squares',gridPoints,0xd7e4d5);
    lines('day-shadow-signed-axes',axes,0xb1c9b2);
    const ruled=lines('day-shadow-centimeter-ticks',ruler,0x88a595);
    ruled.userData.unit='cm';ruled.userData.spacingCm=1;
    if(standaloneCompassScale){
      // A connected baseline makes the jog readable without inventing a
      // second scale. Each step is still exactly 1 cm along its board axis.
      const lead=[],points=ruled.geometry.getAttribute('position'),ink=new T.Color(0x526f5d),
        ordinary=ruled.material.color.clone(),tones=new Float32Array(points.count*3);
      for(let i=0;i<points.count;i+=2){
        const index=points.getX(i)===points.getX(i+1)?points.getX(i):points.getZ(i);
        const c=outboard(index)?ink:ordinary;c.toArray(tones,i*3);c.toArray(tones,(i+1)*3);
      }
      ruled.geometry.setAttribute('color',new T.BufferAttribute(tones,3));
      ruled.material.color.setHex(0xffffff);ruled.material.vertexColors=true;
      for(const sign of [-1,1])for(const k of ['east','north']){
        const p=(distance,side)=>k==='east'?[sign*distance,-.011,-side]:[side,-.012,sign*distance],
          path=[p(8,k==='east'?.28:.27),p(8.32,railOffset),p(10.54,railOffset),p(11,k==='east'?.28:.27)];
        for(let j=1;j<path.length;j++)lead.push(...path[j-1],...path[j]);
      }
      lines('day-shadow-compass-bypass-ink',lead,0x698472);
    }
    function numberLabel(txt,x,z,name){
      const page=doc?.createElement?.('canvas');let tex;
      if(page){
        page.width=132;page.height=90;const c=page.getContext('2d');
        if(c){c.fillStyle=nativeRulerEngraving?'#294638':'#4d7461';
          c.font='800 '+(nativeRulerEngraving?76:64)+'px '+font;c.textAlign='center';
          c.fillText(txt,66,nativeRulerEngraving?75:67,126);
          tex=new T.CanvasTexture(page);tex.colorSpace=T.SRGBColorSpace;bag.add(tex);}
      }
      // Only the mounted in-hall board gets the more prominent ink. The
      // centimeter coordinates and single real measuring surface do not
      // change. This is printed on that surface, not a camera-facing label.
      const p=mesh(name,grid,new T.PlaneGeometry(nativeRulerEngraving?3.64:1.88,nativeRulerEngraving?4.14:1.27),
        basic(tex?0xffffff:0xffffff,{map:tex||null,transparent:true,opacity:tex?1:0,depthWrite:false}),[x,-.007,z]);
      p.rotation.x=-Math.PI/2;return p;
    }
    // Keep each number aligned to its original graduation on the axis.
    // Separate the taller ink from tick ends and the four compass medallions.
    for(let i=-55;i<=55;i+=5)if(i&&Math.abs(i)!==10)numberLabel(String(Math.abs(i)),i,nativeRulerEngraving?2.31:.91,'day-shadow-grid-number-east');
    for(let i=-60;i<=25;i+=5)if(i&&Math.abs(i)!==10)numberLabel(String(Math.abs(i)),nativeRulerEngraving?-2.03:-.98,i,'day-shadow-grid-number-north');
    if(standaloneCompassScale)for(const k of [-10,10]){
      // Print directly on the board in the same unit and alignment as the
      // other graduations, clear of the original N/E/S/W medallions.
      numberLabel('10',k,-3.35,'day-shadow-grid-number-east');
      numberLabel('10',3.60,k,'day-shadow-grid-number-north');
    }
    // Put the unit beside the zero, not behind the rod from the rear.
    numberLabel('cm',nativeRulerEngraving?3.4:3.18,nativeRulerEngraving?5.6:.92,'day-shadow-ruler-units');
    const foot=G('day-shadow-zero-foot',field);
    foot.userData.point={eastCm:0,northCm:0,heightCm:0};
    cly('day-shadow-under-plate',foot,1.292,.238,bone,[0,-.171,0]);
    // The ink lies on y=0. Recess the socket and its exposed zero mark
    // below that datum, or the solid rim erases the first part of the shadow.
    const rimTop=-.003,rimBottom=-.0835,shaftBase=rimTop-.0015;
    cly('day-shadow-socket-rim',foot,1.163,rimTop-rimBottom,chrome,[0,(rimTop+rimBottom)/2,0]);
    const zero=mesh('day-shadow-zero-engraving',field,new T.RingGeometry(.917,1.017,56),basic(0x789786),[0,rimTop+.0015,0]);
    zero.rotation.x=-Math.PI/2;
    const pivot=G('day-shadow-gnomon',field,[0,0,0]);
    const shaft=cly('day-shadow-gnomon-brass-rod',pivot,RAD,1,brass,[0,0,0],64);
    const tip=mesh('day-shadow-gnomon-point',pivot,new T.ConeGeometry(RAD,CONE,64),copper);
    const rings=[.60,.83].map(y=>cly('day-shadow-gnomon-base-rings',pivot,RAD+.036,.082,dark,[0,y,0],45));
    const heightMarker=G('day-shadow-gnomon-true-top',pivot,[0,10,0]);

    const footprintGeom=new T.BufferGeometry();
    // Fixed upload capacity: only the current triangulation/count is live.
    // Preserve the same attribute object for the mounted classroom rig.
    const pts=new Float32Array(512*3),indices=new Uint16Array(3072);
    const footPositions=new T.BufferAttribute(pts,3).setUsage(T.DynamicDrawUsage),
      footIndices=new T.BufferAttribute(indices,1).setUsage(T.DynamicDrawUsage);
    footPositions.count=4;
    footprintGeom.setAttribute('position',footPositions);footprintGeom.setIndex(footIndices);
    footprintGeom.setDrawRange(0,0);
    const footprint=mesh('day-shadow-cast',field,footprintGeom,basic(0x294b3e,{transparent:true,opacity:.91,depthWrite:false}),[0,0,0]);
    footprint.frustumCulled=false;footprint.renderOrder=1;
    const targetTip=G('day-shadow-tip',field,[0,0,0]);
    const marker=mesh('day-shadow-tip-open-ink',targetTip,new T.RingGeometry(.48,.622,58),basic(0x695c32),[0,.009,0]);
    marker.rotation.x=-Math.PI/2;
    // Project the actually displayed convex rod, cone and two collars.
    // A horizontal slice of each projected convex polygon is one interval.
    // Their vertex and edge-crossing stations partition the board into
    // trapezoid strips, so the union is painted once, not as overlapping
    // transparent silhouettes (which would falsely darken their overlaps).
    const hullCross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
    const eps=1e-10;
    function hull(points){
      points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
      const ordered=points.filter((p,i)=>!i||Math.abs(p[0]-points[i-1][0])+Math.abs(p[1]-points[i-1][1])>eps);
      const chain=a=>{const out=[];for(const p of a){while(out.length>1&&hullCross(out.at(-2),out.at(-1),p)<=eps)out.pop();out.push(p);}return out;};
      const lo=chain(ordered),hi=chain([...ordered].reverse());return [...lo.slice(0,-1),...hi.slice(0,-1)];
    }
    function unique(values){
      values.sort((a,b)=>a-b);return values.filter((v,i)=>!i||v-values[i-1]>eps);
    }
    const bodyPieces=[shaft,tip,...rings],world=new T.Vector3();
    function shadow(q){
      const h=q.params.rodCm,d=q.shadow.lengthCm,x=q.shadow.eastCm,z=-q.shadow.northCm,ux=x/d,uz=z/d,vx=-uz,vz=ux,
        rise=d/h,stations=[0,d],edgeSets=[];
      for(const body of bodyPieces){
        body.updateMatrix();
        const a=body.geometry.getAttribute('position'),samples=[];
        for(let i=0;i<a.count;i++){
          world.fromBufferAttribute(a,i).applyMatrix4(body.matrix);
          // The vertical shaft enters its socket below the board. Clip its
          // constant cross-section to the y=0 measuring datum, not below it.
          const s=world.x*ux+world.z*uz+Math.max(0,world.y)*rise,t=world.x*vx+world.z*vz;
          // The rendered cone's Float32 apex is at the model's exact height;
          // round that single intended tip to the analytic datum, avoiding
          // a sub-micrometre Float32 seam at the explicit tip marker.
          samples.push(body===tip&&Math.hypot(world.x,world.z)<eps&&Math.abs(world.y-h)<1e-6?[d,0]:[s,t]);
        }
        const boundary=hull(samples),edges=[];
        for(let i=0;i<boundary.length;i++){
          const a=boundary[i],b=boundary[(i+1)%boundary.length],ds=b[0]-a[0];stations.push(a[0]);
          if(Math.abs(ds)<=eps)continue;
          const k=(b[1]-a[1])/ds;
          edges.push({lo:Math.min(a[0],b[0]),hi:Math.max(a[0],b[0]),k,c:a[1]-k*a[0]});
        }
        edgeSets.push(edges);
      }
      for(let i=0;i<edgeSets.length;i++)for(let j=i+1;j<edgeSets.length;j++)
        for(const a of edgeSets[i])for(const b of edgeSets[j]){
          const lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi),dk=a.k-b.k;
          if(hi-lo<=eps||Math.abs(dk)<=eps)continue;
          const s=(b.c-a.c)/dk;if(s>lo+eps&&s<hi-eps)stations.push(s);
        }
      // Preserve exact datum and rod-tip stations in the merged cut list.
      const cuts=unique(stations.map(s=>Math.abs(s)<eps?0:Math.abs(s-d)<eps?d:s));
      const at=(e,s)=>e.k*s+e.c;
      const strips=[];
      for(let i=1;i<cuts.length;i++){
        const a=cuts[i-1],b=cuts[i],m=(a+b)/2,intervals=[];
        if(b-a<=eps)continue;
        for(const edges of edgeSets){
          const active=edges.filter(e=>m>e.lo&&m<e.hi).sort((a,b)=>at(a,m)-at(b,m));
          if(active.length)intervals.push({lo:active[0],hi:active.at(-1)});
        }
        intervals.sort((a,b)=>at(a.lo,m)-at(b.lo,m));
        const merged=[];
        for(const r of intervals){
          const last=merged.at(-1);
          if(last&&at(r.lo,m)<=at(last.hi,m)+eps){
            if(at(r.hi,m)>at(last.hi,m))last.hi=r.hi;
          }else merged.push(r);
        }
        // Unchanged boundary owners do not need another edge at an
        // interior station. Preserve the two calibrated measuring sections.
        for(const r of merged){
          const last=strips.at(-1);
          if(a!==0&&a!==d&&last?.b===a&&last.lo===r.lo&&last.hi===r.hi)last.b=b;
          else strips.push({a,b,lo:r.lo,hi:r.hi});
        }
      }
      // Reserve two true section vertices at the zero station and the
      // actual ideal rod-tip point at index 3. The point is an ordinary
      // used triangulation vertex of its section, even when the finite
      // cone's shoulder projects slightly farther in steep sunlight.
      const atZero=strips.filter(r=>r.a===0||r.b===0),lo0=Math.min(...atZero.map(r=>at(r.lo,0))),hi0=Math.max(...atZero.map(r=>at(r.hi,0)));
      const names=new Map(),values=[],triangles=[];
      const key=(s,t)=>Math.round(s*1e9)+':'+Math.round(t*1e9);
      const place=(i,s,t)=>{values[i]=[s,t];names.set(key(s,t),i);};
      if(!Number.isFinite(lo0+hi0)||!strips.length)return;
      place(0,0,lo0);place(1,0,hi0);place(3,d,0);
      let next=2;
      const vertex=(s,t)=>{const k=key(s,t);if(names.has(k))return names.get(k);while(values[next])next++;const i=next++;place(i,s,t);return i;};
      function triangle(a,b,c){
        if(a===b||b===c||c===a)return;
        const cross=hullCross(values[a],values[b],values[c]);if(Math.abs(cross)<=eps)return;
        // x/z plane winding is clockwise for the original +Y ink.
        triangles.push(a,cross>0?c:b,cross>0?b:c);
      }
      for(const {a,b,lo,hi} of strips){
        const la=at(lo,a),ha=at(hi,a),lb=at(lo,b),hb=at(hi,b),
          A=vertex(a,la),B=vertex(b,lb),C=vertex(b,hb),D=vertex(a,ha);
        // Split the straight section at the *actual* ideal tip if it lies
        // inside the finite projected silhouette; retain it as a real mesh
        // point, not a second invisible shadow or an orphaned data vertex.
        if(b===d&&lb< -eps&&hb>eps){triangle(A,B,3);triangle(A,3,C);triangle(A,C,D);}
        else if(a===d&&la< -eps&&ha>eps){triangle(B,C,D);triangle(B,D,3);triangle(B,3,A);}
        else {triangle(A,B,C);triangle(A,C,D);}
      }
      if(values.length>footPositions.array.length/3||triangles.length>footIndices.array.length||
         !triangles.includes(3)||!triangles.includes(0)||!triangles.includes(1))
        throw new Error('Bad finite rod shadow triangulation');
      let remaining=0;
      for(let i=0;i<values.length;i++){
        const v=values[i];if(!v)continue;
        pts.set([v[0]*ux+v[1]*vx,0,v[0]*uz+v[1]*vz],i*3);remaining=i+1;
      }
      // Quantization to the uploaded Float32 plane can collapse a tiny
      // sliver when adjacent section stations project onto the same point.
      // Do not submit those zero/reversed tessellation faces; keep every
      // positive-area triangle and both calibrated measuring sections.
      const drawableTriangles=[];
      for(let i=0;i<triangles.length;i+=3){
        const a=triangles[i]*3,b=triangles[i+1]*3,c=triangles[i+2]*3,
          area=(pts[b+2]-pts[a+2])*(pts[c]-pts[a])-(pts[b]-pts[a])*(pts[c+2]-pts[a+2]);
        if(area>0)drawableTriangles.push(...triangles.slice(i,i+3));
      }
      if(!drawableTriangles.includes(3)||!drawableTriangles.includes(0)||!drawableTriangles.includes(1))
        throw new Error('Lost a calibrated section in finite rod shadow');
      footPositions.count=remaining;footIndices.count=drawableTriangles.length;
      // Zero unused upload tails for a deterministic, leak-free draw.
      pts.fill(0,remaining*3);indices.set(drawableTriangles);indices.fill(0,drawableTriangles.length);
      footPositions.needsUpdate=footIndices.needsUpdate=true;
      footprintGeom.setDrawRange(0,drawableTriangles.length);footprintGeom.computeBoundingBox();footprintGeom.computeBoundingSphere();
      footprint.userData.tipCm={east:q.shadow.eastCm,north:q.shadow.northCm};
      targetTip.position.set(x,0,z);
      targetTip.userData.tipCm={east:q.shadow.eastCm,north:q.shadow.northCm};
      return [x,z];
    }
    const anchors=Object.freeze({zero:foot,tip:targetTip,rod:heightMarker,north,east,south,west});
    let dead=false,key=null;
    function update(q){
      if(dead||!drawable(q))return false;
      const sig=[q.params.rodCm,q.sun.east,q.sun.north,q.sun.up,q.shadow.eastCm,q.shadow.northCm].join('|');
      if(sig===key)return true;
      key=sig;
      const h=q.params.rodCm;
      // Only the buried end moves. The cone still starts at h-CONE.
      shaft.scale.y=h-CONE-shaftBase;shaft.position.y=(h-CONE+shaftBase)*.5;tip.position.y=h-CONE*.5;
      heightMarker.position.y=h;pivot.userData.heightCm=h;
      shadow(q);
      return true;
    }
    function dispose(){
      if(dead)return;
      dead=true;field.removeFromParent();
      for(const resource of bag)resource.dispose?.();bag.clear();
    }
    return Object.freeze({root:field,anchors,update,dispose});
  }

  function createStage(canvas,opts={}){
    const T=opts.THREE||root.THREE;
    if(!T?.WebGLRenderer||!canvas?.getBoundingClientRect)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'default'});}
    catch(e){opts.onError?.(e);return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const doc=canvas.ownerDocument||root.document;
    const scene=new T.Scene();scene.name='day-shadow-scene';scene.background=new T.Color(0xf7fbef);
    const camera=new T.OrthographicCamera(-10,10,6,-6,.1,340);camera.name='day-shadow-orbit-camera';
    scene.add(new T.HemisphereLight(0xfff9e8,0xb9d6c0,1.97));
    for(const [c,a,x,y,z] of [[0xe7f9f0,1.41,7,13,8],[0xecfff7,.65,-8,-9,-2]]){
      const l=new T.DirectionalLight(c,a);l.position.set(x,y,z);l.castShadow=false;scene.add(l);
    }
    const sun=new T.DirectionalLight(0xffe8bb,1.72);sun.name='day-shadow-single-solar-direction';sun.castShadow=false;scene.add(sun);
    const rig=buildApparatus(T,scene,{document:doc,standaloneCompassScale:opts.standaloneCompassScale===true});
    if(!rig){renderer.dispose?.();return null;}
    const {anchors}=rig,{north}=anchors;
    let dead=false,ready=false,lost=false,sized=null,framing=null;
    const state={ready:false,contextLost:false};
    const rodSolids=rig.root.getObjectByName('day-shadow-gnomon').children.filter(o=>o.isMesh),
      cast=rig.root.getObjectByName('day-shadow-cast'),caster=new T.Raycaster(),v=new T.Vector3(),pos=new T.Vector3(),
      ortho=new T.Vector2(),surfaceHits=[];
    let drawn=null,evidence=null,submitted=null;
    const backing=gl=>[gl?.drawingBufferWidth,gl?.drawingBufferHeight];
    function bufferLive(gl=renderer.getContext?.()){
      return (!renderer.getContext||!!gl)&&(!gl?.canvas||gl.canvas===canvas)&&!gl?.isContextLost?.()&&
        backing(gl).every(n=>n===undefined||Number.isFinite(n)&&n>0);
    }
    function usable(r){return !doc?.hidden&&!canvas.hidden&&r.width>=30&&r.height>=30;}
    function withdraw(){
      drawn=null;evidence=null;submitted=null;ready=state.ready=false;
    }
    // Only the scene frame actually submitted to this canvas gives a
    // teacher authority to pick the apparatus or save an observation.
    function hasPresented(q=drawn){
      const r=canvas.getBoundingClientRect(),gl=renderer.getContext?.(),frame=renderer.info?.render?.frame;
      if(dead||lost||!ready||!submitted||drawn!==q||!usable(r)||!bufferLive(gl)||gl!==submitted.gl||
         r.width!==submitted.width||r.height!==submitted.height||
         backing(gl).some((n,i)=>n!==submitted.buffer[i])||
         Number.isFinite(submitted.frame)&&frame!==submitted.frame){
        if(submitted&&(!bufferLive(gl)||backing(gl).some((n,i)=>n!==submitted.buffer[i])))sized=null;
        withdraw();return false;
      }
      return true;
    }
    function fit(rect,c,q,p){
      const ang=bounds(finite(c.yaw,FRONT_VIEW.yaw)),dep=bounds(finite(c.pitch,FRONT_VIEW.pitch));
      const x0=Math.min(-11.40,p[0]-.82),x1=Math.max(11.40,p[0]+.82),
        z0=Math.min(-11.40,p[1]-.82),z1=11.40, h=q.params.rodCm;
      const aim=new T.Vector3((x0+x1)/2,Math.max(2,h*.465),(z0+z1)/2);
      camera.position.copy(aim).addScaledVector(new T.Vector3(Math.sin(ang)*Math.cos(dep),Math.sin(dep),Math.cos(ang)*Math.cos(dep)),134);
      camera.up.set(-Math.sin(ang)*Math.sin(dep),Math.cos(dep),-Math.cos(ang)*Math.sin(dep));
      camera.lookAt(aim);camera.updateMatrixWorld(true);
      let x=0,y=0;
      for(const i of [x0,x1])for(const j of [-.30,h+.43])for(const k of [z0,z1]){
        const a=new T.Vector3(i,j,k).applyMatrix4(camera.matrixWorldInverse);x=Math.max(x,Math.abs(a.x));y=Math.max(y,Math.abs(a.y));
      }
      const aspect=rect.width/rect.height,z=clamp(finite(c.zoom,1),.75,c.allowCrop===true?1.65:1);
      let hh=Math.max((x+.33)/aspect,y+.28)*1.019/z,cx=0,cy=0;
      if(z>1){
        // Crop spare grid, not the rod or either end of the shadow. Keep the
        // requested scale if a lens shift suffices; widen only for the span.
        const point=new T.Vector3(),rim=.976,pads=[[0,-.171,0,1.31],[0,h,0,.301],[p[0],.009,p[1],.632]];
        let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity;
        for(const [i,j,k,r] of pads){
          point.set(i,j,k).applyMatrix4(camera.matrixWorldInverse);
          loX=Math.min(loX,point.x-r);hiX=Math.max(hiX,point.x+r);
          loY=Math.min(loY,point.y-r);hiY=Math.max(hiY,point.y+r);
        }
        hh=Math.max(hh,(hiX-loX)/(2*rim*aspect),(hiY-loY)/(2*rim));
        const halfX=hh*aspect*rim,halfY=hh*rim;
        cx=clamp(0,hiX-halfX,loX+halfX);cy=clamp(0,hiY-halfY,loY+halfY);
        // Keep the north plaque when the above-board lens can be shifted
        // without losing a measured part or changing the selected crop scale.
        // Fade this framing near edge-on and use the closest safe framing if
        // the plaque cannot all fit, so grazing or changing time never snaps.
        const strength=clamp(Math.sin(dep)/.25,0,1);
        if(strength>0){
          north.getWorldPosition(point).applyMatrix4(camera.matrixWorldInverse);
          const m=camera.matrixWorldInverse.elements,
            rx=CARDINAL_R*Math.hypot(m[0],m[8])+.012,ry=CARDINAL_R*Math.hypot(m[1],m[9])+.012;
          function keepReference(center,span,p,r,lo,hi){
            const room=Math.max(0,span-r),ideal=clamp(center,p-room,p+room);
            return center+strength*(clamp(ideal,hi-span,lo+span)-center);
          }
          cx=keepReference(cx,halfX,point.x,rx,loX,hiX);
          cy=keepReference(cy,halfY,point.y,ry,loY,hiY);
        }
      }
      camera.left=cx-hh*aspect;camera.right=cx+hh*aspect;camera.top=cy+hh;camera.bottom=cy-hh;camera.updateProjectionMatrix();
    }
    function closerOnBoard(previousView,requested,maxHalf,h){
      camera.copy(previousView);camera.updateMatrixWorld(true);
      const aspect=(camera.right-camera.left)/(2*maxHalf),edge=.976,look=camera.matrixWorldInverse.elements,
        p=new T.Vector3(),x=(camera.left+camera.right)*.5,y=(camera.top+camera.bottom)*.5;
      const extents=[
        [p.set(0,-.171,0).applyMatrix4(camera.matrixWorldInverse).clone(),1.31,1.31],
        [p.set(0,h,0).applyMatrix4(camera.matrixWorldInverse).clone(),.301,.301]
      ];
      if(camera.getWorldDirection(p).y<-.20){
        const place=north.getWorldPosition(p).clone(),ndc=place.clone().project(camera);
        if(Math.max(Math.abs(ndc.x),Math.abs(ndc.y))<1)
          extents.push([place.applyMatrix4(camera.matrixWorldInverse),
            CARDINAL_R*Math.hypot(look[0],look[8])+.012,CARDINAL_R*Math.hypot(look[1],look[9])+.012]);
      }
      const loX=Math.min(...extents.map(([v,rx])=>v.x-rx)),hiX=Math.max(...extents.map(([v,rx])=>v.x+rx)),
        loY=Math.min(...extents.map(([v,,ry])=>v.y-ry)),hiY=Math.max(...extents.map(([v,,ry])=>v.y+ry));
      const half=Math.min(maxHalf,Math.max(requested,(hiX-loX)/(2*edge*aspect),(hiY-loY)/(2*edge)));
      // At the intended new scale, move the lens only enough to retain the
      // fixed staff and its still-visible reference. Do not include the tip.
      const choose=(focus,lo,hi,halfEdge)=>hi-lo>2*halfEdge?(lo+hi)*.5:clamp(focus,hi-halfEdge,lo+halfEdge);
      return {half,x:choose(x,loX,hiX,half*edge*aspect),y:choose(y,loY,hiY,half*edge)};
    }
    function honorZoom(previousHalf,previousZoom,nextZoom,previousView,h){
      const fitted=(camera.top-camera.bottom)*.5,requested=previousHalf*previousZoom/nextZoom;
      // Pull back at least what was requested and enough to fit the real tip.
      // Zooming in on an already cropped extreme must stay with the board.
      const keepBoard=nextZoom>previousZoom&&fitted>previousHalf;
      const crop=keepBoard?closerOnBoard(previousView,requested,previousHalf,h):{
        half:nextZoom<previousZoom?Math.max(fitted,requested):fitted,
        x:(camera.left+camera.right)*.5,y:(camera.top+camera.bottom)*.5
      };
      if(!keepBoard&&crop.half===fitted)return;
      const currentHalf=(camera.top-camera.bottom)*.5,hw=(camera.right-camera.left)*.5*crop.half/currentHalf;
      camera.left=crop.x-hw;camera.right=crop.x+hw;camera.top=crop.y+crop.half;camera.bottom=crop.y-crop.half;
      camera.updateProjectionMatrix();
    }
    function sizeFrame(rect){
      const dpi=clamp(finite(root.devicePixelRatio,1),1,1.75);
      if(!sized||sized[0]!==rect.width||sized[1]!==rect.height||sized[2]!==dpi){
        renderer.setPixelRatio(dpi);renderer.setSize(rect.width,rect.height,false);sized=[rect.width,rect.height,dpi];
      }
    }
    function render(q,c=FRONT_VIEW){
      if(dead||lost||renderer.getContext?.()?.isContextLost?.())return false;
      if(!drawable(q))return false;
      const rect=canvas.getBoundingClientRect();
      withdraw();
      if(!usable(rect))return null;
      rig.update(q);
      const sx=q.sun.east*48,sy=q.sun.up*48,sz=-q.sun.north*48;
      if(sun.position.x!==sx||sun.position.y!==sy||sun.position.z!==sz)sun.position.set(sx,sy,sz);
      // Comparing times of one unchanged experiment must retain the same
      // centimetre scale and datum. The current scene is still rendered and
      // naturally clips if the new true tip lies outside a close-up.
      const nextFrame=c.compareTime===true
        ?[rect.width,rect.height,q.params.latitudeDeg,q.params.rodCm,c.yaw,c.pitch,c.reframe].join('|')
        :null;
      const zoom=clamp(finite(c.zoom,1),.75,c.allowCrop===true?1.65:1);
      if(nextFrame===null||framing?.key!==nextFrame||framing.zoom!==zoom){
        const sameView=nextFrame!==null&&framing?.key===nextFrame,
          previousHalf=(camera.top-camera.bottom)*.5,previousView=sameView&&zoom>framing.zoom?camera.clone():null;
        fit(rect,c,q,[q.shadow.eastCm,-q.shadow.northCm]);
        if(sameView)honorZoom(previousHalf,framing.zoom,zoom,previousView,q.params.rodCm);
      }
      framing=nextFrame===null?null:{key:nextFrame,zoom};
      sizeFrame(rect);
      const gl=renderer.getContext?.(),buffer=backing(gl),before=renderer.info?.render?.frame;
      if(!bufferLive(gl)){sized=null;return null;}
      scene.updateMatrixWorld(true);renderer.render(scene,camera);
      const after=canvas.getBoundingClientRect(),n=renderer.info?.render;
      if(!usable(after)||rect.width!==after.width||rect.height!==after.height||
         renderer.getContext?.()!==gl||!bufferLive(gl)||backing(gl).some((v,i)=>v!==buffer[i])||
         Number.isFinite(before)&&(!Number.isFinite(n?.frame)||n.frame<=before)||
         Number.isFinite(n?.triangles)&&!(n.triangles>0)){
        sized=null;return null;
      }
      submitted={gl,buffer,frame:n?.frame,width:after.width,height:after.height};
      drawn=q;ready=state.ready=true;state.contextLost=false;
      return true;
    }
    function project(key){
      if(!hasPresented()||!Object.hasOwn(anchors,key))return null;
      const r=canvas.getBoundingClientRect();if(r.width<30||r.height<30)return null;
      const p=anchors[key].localToWorld(new T.Vector3()).project(camera);
      return{x:r.left+r.width*(1+p.x)*.5,y:r.top+r.height*(1-p.y)*.5,visible:Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1};
    }
    // A projected anchor can be in frame but behind the rod or the measuring
    // board. Only the independent student journal uses this test; free orbit,
    // shared geometry, unit scale and theoretical readouts stay untouched.
    function observation(q){
      if(!hasPresented(q))return 'pending';
      if(evidence!==null)return evidence;
      if(camera.getWorldDirection(v).y>=-1e-6)return evidence='back';
      if(!project('tip')?.visible)return evidence='cropped';
      const x=q.shadow.eastCm,z=-q.shadow.northCm,len=q.shadow.lengthCm;
      let onInk=false;
      // Three strokes across the actual tapered near-tip ink. Test the real
      // cast face and the original solid cone/shaft, never the guide ring.
      for(const f of [.985,.958,.925])for(const side of [0,-.78,.78]){
        const off=side*RAD*Math.min(1,(1-f)*q.params.rodCm/CONE);
        pos.set(f*x-z*off/len,0,f*z+x*off/len);v.copy(pos).project(camera);
        if(Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>1)continue;
        ortho.set(v.x,v.y);caster.setFromCamera(ortho,camera);surfaceHits.length=0;
        caster.intersectObject(cast,false,surfaceHits);
        if(!surfaceHits.length)continue;
        onInk=true;
        const groundDistance=surfaceHits[0].distance;surfaceHits.length=0;
        caster.intersectObjects(rodSolids,false,surfaceHits);
        if(!surfaceHits.length||surfaceHits[0].distance>=groundDistance-1e-5)return evidence='visible';
      }
      return evidence=onInk?'rod':'cropped';
    }
    const lose=e=>{e.preventDefault?.();lost=true;withdraw();state.contextLost=true;};
    const restore=()=>{lost=false;withdraw();state.contextLost=false;sized=null;};
    canvas.addEventListener?.('webglcontextlost',lose);canvas.addEventListener?.('webglcontextrestored',restore);
    function dispose(){
      if(dead)return;dead=true;withdraw();
      canvas.removeEventListener?.('webglcontextlost',lose);canvas.removeEventListener?.('webglcontextrestored',restore);
      rig.dispose();renderer.dispose?.();
    }
    return Object.freeze({render,project,observation,hasPresented,dispose,get stageState(){return Object.freeze({...state});}});
  }
  return Object.freeze({createStage,buildApparatus,FRONT_VIEW,TOP_VIEW,CM_PER_WORLD:1});
});
