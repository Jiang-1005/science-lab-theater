/* A ball-and-stick geometry stage, not an electron-density/size display.
 * Positions use Core's normalized frame and specimen bond-length ratio.
 * Vector glyphs use separate relative units, preserving chemical sign. */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MoleculePolarityStage=api;
})(globalThis,function build(root){
  'use strict';
  const PI=Math.PI, DIR_A=.365, MIN_GLYPH_CSS=2, DEFAULT={azimuth:338,elevation:20,zoom:1};
  const size={O:.268,C:.245,H:.168,X:.185,A:.147,B:.147};
  const atomHue={O:'#ca6145',C:'#3f6068',H:'#f0e7cc',X:'#768a86',A:'#678bb4',B:'#c3955f'};
  const ink={O:'#fff3dd',C:'#fff4de',H:'#586a68',X:'#fff3dc',A:'#fff1dd',B:'#4d594f'};
  const finite=(x,d)=>Number.isFinite(x)?x:d;
  const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const good=x=>Array.isArray(x)&&x.length===3&&x.every(Number.isFinite);
  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xf1f6ed,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const original=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 46% 37%,#fffff5 0%,#f6f8ed 52%,#e1eee5 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.02,85);
    const own=new Set(),keep=x=>{own.add(x);return x;};
    const put=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const group=(p,n,x=0,y=0,z=0)=>{const o=put(p,new T.Group(),x,y,z);o.name=n;return o;};
    const mesh=(p,g,m,x=0,y=0,z=0)=>put(p,new T.Mesh(g,m),x,y,z);
    const flat=(color,opt={})=>keep(new T.MeshBasicMaterial({color,...opt}));
    const mat=(color,opt={})=>keep(new T.MeshPhongMaterial({color,shininess:35,specular:'#b9c0ac',...opt}));
    function texture(w,h,draw){const c=root.document.createElement('canvas');c.width=w;c.height=h;if(draw)draw(c.getContext('2d'),w,h);return c;}
    function tex(w,h,draw){
      const t=keep(new T.CanvasTexture(texture(w,h,draw)));t.colorSpace=T.SRGBColorSpace;
      t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return t;
    }
    const font='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    function writ(c,x,y,t,size,color,w){
      c.font='700 '+size+'px '+font;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.fillText(t,x,y,w);
    }
    const env=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>texture(112,112,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#fcfff2');g.addColorStop(.41,'#e2ecdd');g.addColorStop(.68,'#9ab3a7');g.addColorStop(1,'#b3cbc0');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffef5';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(10+i,13,20,84);c.fillRect(75,23-i,11,54);}
    }))));
    env.colorSpace=T.SRGBColorSpace;env.needsUpdate=true;
    const polished=(color,reflectivity=.16,opt={})=>mat(color,{envMap:env,combine:T.MixOperation,reflectivity,...opt});
    scene.add(new T.HemisphereLight(0xf4feef,0xb3c7bd,1.31));
    put(scene,new T.DirectionalLight(0xffedc6,1.60),-4,6,5);
    put(scene,new T.DirectionalLight(0xd0ecf8,.91),6,1,-6);
    const registry=new Map(Object.keys(atomHue).map(k=>[k,polished(atomHue[k],k==='H'?.071:.052,
      {shininess:k==='H'?18:23,specular:k==='H'?'#82948a':'#6f8375'})]));
    const satin=polished('#a4b6ad',.35,{shininess:70}),co2Stick=polished('#9dabaa',.27,{shininess:79}),idea=polished('#a9bcae',.21,{shininess:44});
    const teal=polished('#337984',.15,{shininess:22,transparent:true}),
      // The sum is a mathematical annotation, not another physical part.
      // Keep its actual 3D direction when the model's opaque core is in front.
      accent=polished('#af5b39',.13,{shininess:19,transparent:true,depthTest:false,depthWrite:false});
    // Only the annotation shaft yields depth to atom identity ink. The tip and positive tail retain their original depth.
    const tealShaft=keep(teal.clone());tealShaft.depthWrite=false;
    const sphere=keep(new T.SphereGeometry(1,48,32)),shape=keep(new T.IcosahedronGeometry(1,2)),oct=keep(new T.OctahedronGeometry(1,2)),
      cylinder=keep(new T.CylinderGeometry(1,1,1,29)),cone=keep(new T.ConeGeometry(1,1,27)),panel=keep(new T.PlaneGeometry());
    const all=group(scene,'molecular-model'),bonds=group(all,'chemical-bonds'),sites=group(all,'atom-spheres'),
      glyphs=group(all,'chemical-polarity-glyphs'),totalGlyph=group(all,'relative-sum-glyph'),arcMount=group(all,'geometry-angle-model');
    const axisUp=new T.Vector3(0,1,0),zUp=new T.Vector3(0,0,1),origin=new T.Vector3();
    const xAxis=new T.Vector3(),yAxis=new T.Vector3(),tempA=new T.Vector3(),tempB=new T.Vector3(),cameraSide=new T.Vector3(),
      cameraTop=new T.Vector3(),cameraFront=new T.Vector3(),plateBasis=new T.Matrix4();
    // Core's right handed xy geometry rotates uniformly for a familiar
    // textbook orientation: water's H below O, CO₂ horizontal in front view.
    const rotate=(dest,src)=>dest.set(src[1],-src[0],src[2]);
    const v3=(x,y,z)=>new T.Vector3(x,y,z);
    const meta={};
    for(const k of ['center','a','b']){
      const g=group(sites,'atom-'+k),mass=mesh(g,sphere,registry.get('H'));mass.name='sphere-'+k;
      const dec=tex(160,160),label=mesh(g,panel,flat('#fff',{map:dec,transparent:true,alphaTest:.48,depthWrite:false,side:T.DoubleSide}));
      label.name='identity-'+k;label.renderOrder=13;
      meta[k]={g,mass,label,dec,position:g.position,labelSymbol:null,radius:0};
    }
    const rods={};
    for(const id of ['a','b']){
      const g=group(bonds,'bond-'+id);
      const pair=Array.from({length:2},()=>{const o=mesh(g,cylinder,satin);o.name='bond-rod';return o;});
      rods[id]={g,pair};
    }
    function segment(o,a,b,r){
      o.position.copy(a).add(b).multiplyScalar(.5);
      const d=tempB.copy(b).sub(a),distance=d.length();
      if(!distance||!Number.isFinite(distance)){o.visible=false;return;}
      o.visible=true;o.scale.set(r,distance,r);o.quaternion.setFromUnitVectors(axisUp,d.normalize());
    }
    function arrowDimensions(length,chemical){
      const R=Math.min(chemical?.024:.032,length*.088),H=Math.min(chemical?.098:.126,length*.32),
        rad=Math.min(chemical?.063:.08,length*.22),crossLength=chemical?Math.min(.102,length*.39):0;
      return {R,H,rad,crossLength,
        // The crossbar has finite thickness along the arrow axis too.
        envelope:Math.max(R,rad,Math.hypot(crossLength*.5,R*.75))};
    }
    // The two independent chemical glyphs must not become one crossed
    // solid when a long teaching arrow extends behind the centre. Translate
    // only along the original bond rays: vector direction, relative length,
    // terminal atoms and their measured angle do not change.
    function bondCueOffsets(q,len){
      if(q.params.mode!=='hypothetical'||q.bonds.some(b=>!b.polarity.draw))return [0,0];
      const seg=q.bonds.map(b=>{
        const length=DIR_A*b.polarity.magnitude,lo=(b.length*len-length)*.5;
        return {lo,hi:lo+length,r:arrowDimensions(length,true).envelope,axis:b.axis};
      }),[A,B]=seg,cos=clamp(A.axis.reduce((sum,v,i)=>sum+v*B.axis[i],0),-1,1),
        dist=(t,u)=>Math.sqrt(Math.max(0,t*t+u*u-2*t*u*cos));
      const closest=A.lo<=0&&B.lo<=0?0:Math.min(
        ...[A.lo,A.hi].map(t=>dist(t,clamp(t*cos,B.lo,B.hi))),
        ...[B.lo,B.hi].map(u=>dist(clamp(u*cos,A.lo,A.hi),u)));
      const need=A.r+B.r+.008;
      if(closest>=need)return [0,0];
      // On distinct rays, points at or beyond this common inner radius
      // remain separated by at least both complete glyph envelopes.
      const safe=need/Math.sqrt(2*(1-cos));
      return seg.map(s=>Math.max(0,safe-s.lo));
    }
    function arrow(root,n,m,chemical){
      const g=group(root,n),body=mesh(g,cylinder,chemical?tealShaft:m),head=mesh(g,cone,m),cross=chemical?mesh(g,cylinder,m):null;
      body.name='arrow-shaft';head.name='arrow-tip';if(cross)cross.name='chemical-positive-tail';
      if(!chemical){body.renderOrder=10;head.renderOrder=11;} // below the genuine atom labels
      const bounds={left:new T.Vector3(),right:new T.Vector3(),radius:0};
      const model={g,set,bounds,eligible:false,length:0};
      function set(tail,dir,strength){
        const length=DIR_A*strength;
        model.eligible=g.visible=!!dir&&strength>0&&length>0;model.length=length;
        if(!g.visible){g.userData={hidden:true};return;}
        g.position.copy(tail);g.quaternion.setFromUnitVectors(axisUp,dir);
        const {R,H,rad,crossLength}=arrowDimensions(length,chemical);
        body.position.set(0,(length-H)*.5,0);body.scale.set(R,length-H,R);
        head.position.set(0,length-H*.5,0);head.scale.set(rad,H,rad);
        if(cross){cross.position.set(0,0,0);cross.rotation.z=PI*.5;cross.scale.set(R*.75,crossLength,R*.75);}
        bounds.left.copy(tail);bounds.right.copy(tail).addScaledVector(dir,length);bounds.radius=Math.max(rad,cross?.scale.y*.5||0);
        g.userData={magnitude:strength,length,relativeUnits:true,vector:dir.clone().multiplyScalar(strength).toArray(),direction:dir.toArray(),tail:tail.toArray(),tip:bounds.right.toArray()};
      }
      return model;
    }
    const arrows={a:arrow(glyphs,'bond-arrow-a',teal,true),b:arrow(glyphs,'bond-arrow-b',teal,true),
      sum:arrow(totalGlyph,'resultant-arrow',accent,false)};
    let arc=null,angleKey=null;
    function drawnAngle(active,q,len){
      arcMount.visible=active;if(!active)return;
      const v=q.geometry.angle,key=v+':'+len;
      if(angleKey===key&&arc)return;
      if(arc){arc.geometry.dispose();own.delete(arc.geometry);arc.removeFromParent();}
      // In the hypothetical acute exercise the original small arc can be
      // buried by both bond glyphs and their displayed resultant. Move only
      // this angle annotation outward, tapering back into the original radius.
      const acute=q.params.mode==='hypothetical'?clamp((38-v)/8,0,1):0,
        rad=v*PI/180,angleCenter=-PI*.5,r=(.326+(.52-.326)*acute)*len;
      const points=Array.from({length:65},(_,i)=>{
        const θ=angleCenter-rad*.5+rad*i/64;
        return v3(Math.cos(θ)*r,Math.sin(θ)*r,.035);
      });
      arc=put(arcMount,new T.Line(keep(new T.BufferGeometry().setFromPoints(points)),angleInk));arc.computeLineDistances();arc.name='angle-arc';
      arc.userData={angle:v,sameGeometryFrame:true};angleKey=key;
    }
    const angleInk=keep(new T.LineDashedMaterial({color:'#668c83',opacity:.74,transparent:true,dashSize:.018,gapSize:.012,depthWrite:false}));
    function paintLabel(m,L){
      if(m.labelSymbol===L)return;
      m.labelSymbol=L;const im=m.dec.image,c=im.getContext('2d'),w=im.width,h=im.height;
      c.clearRect(0,0,w,h);writ(c,w*.5,h*.513,L,121,ink[L]||'#fffbed',w*.82);m.dec.needsUpdate=true;
    }
    function atom(k,d,len,imaginary){
      const m=meta[k],symbol=d?.symbol;
      if(!good(d?.position)||!registry.has(symbol)){m.g.visible=false;return;}
      m.g.visible=true;rotate(m.position,d.position).multiplyScalar(len);
      const radius=size[symbol];m.radius=radius;
      m.mass.geometry=imaginary?(k==='center'?oct:shape):sphere;m.mass.material=registry.get(symbol);m.mass.scale.setScalar(radius);
      m.g.userData={modelPosition:m.position.toArray(),symbol,radius,notAtomicRadius:true,charge:d.charge,imaginary};
      paintLabel(m,symbol);m.label.scale.set(radius*1.16,radius*1.16,1);
    }
    function update(q,showBonds,showSum,showAngle){
      const len=q.geometry.bondLengthAngstrom??1,imaginary=q.params.mode==='hypothetical',
        offsets=bondCueOffsets(q,len);
      for(const k of ['center','a','b'])atom(k,q.atoms[k],len,imaginary);
      for(const b of q.bonds){
        const key=b.id==='a'?'a':'b',main=rods[key],A=meta[b.from],B=meta[b.to];
        const axis=xAxis.copy(B.position).sub(A.position).normalize(),side=yAxis.crossVectors(zUp,axis).normalize();
        const order=b.order===2?2:1,r=order===2?.040:imaginary?.044:.061;
        for(const [j,node] of main.pair.entries()){
          if(j>=order){node.visible=false;continue;}
          const offset=order===2?(j===0?-.080:.080):0;
          const p=tempA.copy(A.position).addScaledVector(axis,A.radius*.45).addScaledVector(side,offset);
          const t=v3().copy(B.position).addScaledVector(axis,-B.radius*.42).addScaledVector(side,offset);
          segment(node,p,t,r);
        }
        main.g.userData={bondOrder:order,length:B.position.distanceTo(A.position),specimenLengthAngstrom:q.geometry.bondLengthAngstrom};
        const p=b.polarity,direction=p.draw&&good(p.direction)?rotate(v3(),p.direction).normalize():null;
        const mid=rotate(v3(),p.origin).multiplyScalar(len);
        if(direction){
          mid.addScaledVector(direction,(b.length*len-DIR_A*p.magnitude)*.5);
          mid.addScaledVector(axis,offsets[key==='a'?0:1]);
        }
        mid.z+=.312;
        arrows[key].set(mid,direction,p.magnitude);
        if(!showBonds)arrows[key].eligible=arrows[key].g.visible=false;
        arrows[key].g.userData.polarityFrom=p.from;arrows[key].g.userData.polarityTo=p.to;
      }
      const total=q.resultant,sumAxis=showSum&&!total.isZero&&good(total.direction)?rotate(v3(),total.direction).normalize():null;
      const netOrigin=v3(meta.center.position.x,meta.center.position.y,.594);
      arrows.sum.set(netOrigin,sumAxis,total.magnitude);
      if(!showSum)delete arrows.sum.g.userData.revealed;
      else arrows.sum.g.userData.revealed=true;
      drawnAngle(showAngle,q,len);
      scene.userData={mode:q.params.mode,geometryAngle:q.geometry.angle,bondLengthAngstrom:q.geometry.bondLengthAngstrom,
        coordinateMapping:'rotate Z -90 degrees',relativeVectorUnits:true,showsResult:showSum,drawsResult:arrows.sum.g.visible};
    }
    let width=1,height=1,pr=0,dead=false,prev=null,lastKey='',painted=null,held=null;
    const windowBox=()=>{const b=canvas.getBoundingClientRect?.();return b&&b.width>0&&b.height>0&&Math.abs(b.width-width)<1&&Math.abs(b.height-height)<1?[b.left,b.top,b.width,b.height]:null;};
    const sameBox=(a,b)=>a&&b&&a.every((n,i)=>Math.abs(n-b[i])<.1);
    function pickAngle(solution,x,y){
      const box=windowBox();if(dead||root.document?.hidden||canvas.hidden||!painted||painted.q!==solution||solution?.params.mode!=='hypothetical'||!sameBox(box,painted.box))return null;
      const eye=cam.clone(),ray=new T.Raycaster(),point=new T.Vector3(),plane=new T.Plane(new T.Vector3(0,0,1),0);
      function at(u,v){if(!Number.isFinite(u)||!Number.isFinite(v)||u<box[0]||v<box[1]||u>box[0]+box[2]||v>box[1]+box[3])return false;
        ray.setFromCamera({x:2*(u-box[0])/box[2]-1,y:1-2*(v-box[1])/box[3]},eye);
        return Math.abs(ray.ray.direction.z)>=.3&&!!ray.ray.intersectPlane(plane,point);}
      if(!at(x,y))return null;
      const targets=[meta.center.mass,meta.a.mass,meta.b.mass,...rods.a.pair,...rods.b.pair].filter(o=>o.visible&&o.parent.visible);
      const first=ray.intersectObjects(targets,false)[0]?.object,k=first===meta.a.mass?'a':first===meta.b.mass?'b':null;
      if(!k)return null;
      const offset=point.clone().sub(meta[k].position),sign=k==='a'?1:-1;
      const l={eye,box,pose:painted.pose,q:solution,key:lastKey,active:true};held=l;
      return {move(u,v){
        if(held!==l||!l.active)return null;
        if(root.document?.hidden||canvas.hidden||!sameBox(box,windowBox())){l.active=false;held=null;return null;}
        if(!at(u,v)||(!l.moved&&Math.hypot(u-x,v-y)<3))return null;l.moved=true;
        const a=sign*(point.x-offset.x),b=offset.y-point.y;
        if(Math.hypot(a,b)<.25||(a<0&&b<0))return null;
        return Math.max(30,Math.min(180,Math.round(Math.atan2(a,b)*720/Math.PI)/2));
      },end(){l.active=false;if(held===l)held=null;}};
    }
    const center=new T.Vector3();
    function projectedSpan(q,m){
      const dx=q.bounds.right.x-q.bounds.left.x,dy=q.bounds.right.y-q.bounds.left.y,dz=q.bounds.right.z-q.bounds.left.z;
      return Math.hypot(m[0]*dx+m[4]*dy+m[8]*dz,m[1]*dx+m[5]*dy+m[9]*dz);
    }
    function fit(a,view){
      const ratio=width/height,zoom=clamp(finite(a?.zoom,1),.74,2.4);
      if(view==='front'||view==='xy'){
        cam.position.set(0,0,12);cam.up.set(0,1,0);
      }else if(view==='side'||view==='profile'||view==='xz'){
        cam.position.set(12,0,0);cam.up.set(0,1,0);
      }else{
        const q=orbit.pose({azimuth:finite(a?.azimuth,DEFAULT.azimuth),elevation:finite(a?.elevation,DEFAULT.elevation)},[0,0,0],12);
        cam.position.set(...q.position);cam.up.set(...q.up);
      }
      cam.lookAt(origin);cam.updateMatrixWorld(true);
      const v=cam.matrixWorldInverse.elements;
      let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
      function bounds(p,r){
        for(const x of [p.x-r,p.x+r])for(const y of [p.y-r,p.y+r])for(const z of [p.z-r,p.z+r]){
          const a=v[0]*x+v[4]*y+v[8]*z+v[12],b=v[1]*x+v[5]*y+v[9]*z+v[13];
          minX=Math.min(minX,a);maxX=Math.max(maxX,a);minY=Math.min(minY,b);maxY=Math.max(maxY,b);
        }
      }
      for(const m of Object.values(meta))if(m.g.visible)bounds(m.position,m.radius*1.05);
      const fullSweep=view==='front'&&prev?.params.mode==='hypothetical';
      if(fullSweep){
        // The direct front-view grip freezes this eye for the entire gesture.
        // Fit the two actual symmetric end-centre paths for 30°–180°, not
        // merely the balls at this instant. Keep free orbit's adaptive eye.
        const lo=Math.sin(PI/12),hi=Math.cos(PI/12);
        for(const [k,sign] of [['a',1],['b',-1]]){
          const radius=meta[k].radius*1.05;
          bounds(v3(sign,0,0),radius);bounds(v3(sign*lo,-hi,0),radius);
        }
        // During a grip the result prediction is retired but any visible
        // chemical bond glyphs remain. Use their original radial length and
        // the same separation envelope as bondCueOffsets. At any half-angle
        // h in [15°,90°], the shifted tip lies no farther along the ray than
        // L+max(tail,need/(2 sin h)). Its horizontal maximum is at 90°,
        // its downward maximum at 15°. A negative unshifted tail is small
        // but still included. This changes no actual arrow or angle.
        const pair=arrows.a.eligible&&arrows.b.eligible;
        const need=pair?arrowDimensions(arrows.a.length,true).envelope+arrowDimensions(arrows.b.length,true).envelope+.008:0;
        for(const [k,sign] of [['a',1],['b',-1]]){
          const g=arrows[k];if(!g.eligible)continue;
          const L=g.length,tail=(1-L)*.5,r=g.bounds.radius,
            x=L+Math.max(tail,pair?need*.5:tail),
            far=L+Math.max(tail,pair?need/(2*lo):tail);
          bounds(v3(sign*x,0,.312),r);bounds(v3(sign*far*lo,-far*hi,.312),r);
          if(tail<0)bounds(v3(sign*tail*lo,-tail*hi,.312),r);
        }
      }
      // Numerical nonzero remains the same Core record. A vector with less
      // than 2 CSS pixels in the baseline frame does not grow the viewport
      // or receive a deceptive minimum-sized 3D mark.
      const refSafe=Math.max(((maxX-minX)*.5+.035)/ratio,(maxY-minY)*.5+.042,.54),
        refNormal=fullSweep?Math.max(refSafe,.75):Math.max(((maxX-minX)*.5+.179)/ratio,(maxY-minY)*.5+.173,.75),
        px=height/(2*Math.max(refSafe,refNormal/zoom));
      for(const q of Object.values(arrows)){
        if(!q.eligible){q.g.visible=false;continue;}
        // A chemical arrow viewed down its axis has no screen direction.
        // Apply the same resolution gate as the sum, not a floating cone cap.
        q.g.visible=projectedSpan(q,v)*px>=MIN_GLYPH_CSS;
      }
      for(const q of Object.values(arrows))if(q.g.visible){bounds(q.bounds.left,q.bounds.radius);bounds(q.bounds.right,q.bounds.radius);}
      if(!Number.isFinite(minX))minX=minY=-.5,maxX=maxY=.5;
      const mx=(minX+maxX)*.5,my=(minY+maxY)*.5;
      center.set(v[0]*mx+v[1]*my,v[4]*mx+v[5]*my,v[8]*mx+v[9]*my);
      cam.position.add(center);cam.updateMatrixWorld(true);
      const safety=Math.max(((maxX-minX)*.5+.035)/ratio,(maxY-minY)*.5+.042,.54),
        normal=fullSweep?Math.max(safety,.75):Math.max(((maxX-minX)*.5+.179)/ratio,(maxY-minY)*.5+.173,.75),fr=Math.max(safety,normal/zoom);
      cam.top=fr;cam.bottom=-fr;cam.right=fr*ratio;cam.left=-fr*ratio;cam.updateProjectionMatrix();
      // A larger vector can widen this final frame. Recheck the true CSS
      // span before drawing a direction mark, without changing the framing
      // or treating an unresolved nonzero result as cancellation.
      // The object moves under a captured fingertip, not the auto-fit camera.
      if(held)cam.copy(held.eye,false);
      const actualPx=height/(cam.top-cam.bottom);
      for(const q of Object.values(arrows)){
        if(q.g.visible&&projectedSpan(q,cam.matrixWorldInverse.elements)*actualPx<MIN_GLYPH_CSS)q.g.visible=false;
      }
      cameraSide.setFromMatrixColumn(cam.matrixWorld,0);cameraTop.setFromMatrixColumn(cam.matrixWorld,1);cameraFront.setFromMatrixColumn(cam.matrixWorld,2);
      // The bond and sum glyphs occupy disjoint world-z slabs. Keep the nearer
      // bond annotation in front from the reverse half-orbit, under the text.
      const bondLayer=cameraFront.z<0?12:9;
      for(const k of ['a','b'])for(const glyph of arrows[k].g.children)glyph.renderOrder=bondLayer;
      plateBasis.makeBasis(cameraSide,cameraTop,cameraFront);
      const labels=[];
      for(const m of Object.values(meta))if(m.g.visible){
        m.label.position.copy(cameraFront).multiplyScalar(m.radius*1.028);
        m.label.quaternion.setFromRotationMatrix(plateBasis);
        const screen=m.position.clone().project(cam);
        labels.push({m,screen});
      }
      labels.sort((a,b)=>a.screen.z-b.screen.z);
      const accepted=[];
      for(const {m,screen} of labels){
        m.label.visible=!accepted.some(({w,p})=>Math.hypot((p.x-screen.x)*cam.right,(p.y-screen.y)*cam.top)<.50*(w.radius+m.radius));
        if(m.label.visible)accepted.push({w:m,p:screen});
      }
      scene.userData.drawsResult=arrows.sum.g.visible;
      scene.userData.resultBelowDisplay=arrows.sum.eligible&&!arrows.sum.g.visible;
    }
    function render(o={}){
      if(dead||!o.solution?.ok||!o.solution?.atoms||!o.solution?.resultant)return;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1;
      const d=Math.min(root.devicePixelRatio||1,w>=920?1.40:1.67);
      if(w!==width||h!==height||pr!==d){width=w;height=h;pr=d;renderer.setPixelRatio(d);renderer.setSize(w,h,false);}
      const showBonds=o.showBonds===true||(o.showBonds===undefined&&o.showVectors===true),
        showSum=o.showResult===true||(o.showResult===undefined&&o.revealed===true),showAngle=o.showAngle===true,key=[showBonds,showSum,showAngle].join();
      if(prev!==o.solution||lastKey!==key){update(o.solution,showBonds,showSum,showAngle);prev=o.solution;lastKey=key;}
      const pose=[w,h,o.view,o.camera?.azimuth,o.camera?.elevation,o.camera?.zoom].join('|'),box=windowBox();
      if(held&&(held.pose!==pose||!sameBox(held.box,box)||o.solution.params.mode!=='hypothetical'||(!held.active&&(held.q!==o.solution||held.key!==key))))held=null;
      if(held){held.q=o.solution;held.key=key;}
      painted=null;fit(o.camera,o.view);const gl=renderer.getContext?.(),before=renderer.info?.render?.frame;renderer.render(scene,cam);
      if(!gl?.isContextLost?.()&&(!Number.isFinite(before)||renderer.info.render.frame>before))painted={q:o.solution,pose,box};
    }
    function destroy(){if(dead)return;dead=true;own.forEach(q=>q.dispose());own.clear();scene.clear();renderer.dispose();if(canvas.style)canvas.style.background=original||'';}
    return Object.freeze({render,destroy,pickAngle});
  }
  return Object.freeze({create});
});
