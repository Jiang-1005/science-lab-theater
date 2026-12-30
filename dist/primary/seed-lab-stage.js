/* A pair of 3D observation trays for an elementary school recording model.
 * No growth, prediction, or individual tracking. The two plates show only
 * the selected day's confirmed counts and the separately configured media.
 */
(function(root,factory){
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SeedLabStage=api;
})(globalThis,function build(root){
  'use strict';
  const TAU=Math.PI*2,HALF=Math.PI*.5;
  const OUTW=10.51,OUTD=8.49,HH=2.19,Y0=.33,TRAY_X=5.91;
  const FLOOR_DEPTH=.115,PAD_TOP=.501;
  const LIMIT=30,DEFAULT={azimuth:343,elevation:34,zoom:1};
  const palettes={a:{x:-TRAY_X,id:'A',ink:'#a2693e',pale:'#f5e5c6'},b:{x:TRAY_X,id:'B',ink:'#2f7884',pale:'#ddebeb'}};
  const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  const finite=(x,d)=>Number.isFinite(x)?x:d;
  // Geometry, local resources and the physical snapshot are shared. Only
  // the legacy independent stage can opt into its backdrop and caption rail.
  function buildParts({THREE:T,makeCanvas,maxAnisotropy,standalone=false}){
    if(!T?.Group||!T?.CanvasTexture||typeof makeCanvas!=='function')return null;
    const anisotropy=clamp(finite(maxAnisotropy,1),1,8);
    const own=new Set(),keep=a=>{own.add(a);return a;};
    let arch=null,out=null,dead=false;
    function dispose(){
      if(dead)return;
      dead=true;arch?.removeFromParent();out?.removeFromParent();
      own.forEach(x=>x.dispose());own.clear();
    }
    try{
    const add=(p,o,x=0,y=0,z=0)=>{p.add(o);o.position.set(x,y,z);return o;};
    const group=(p,n,x=0,y=0,z=0)=>{const o=add(p,new T.Group(),x,y,z);o.name=n;return o;};
    const mesh=(p,g,m,x=0,y=0,z=0)=>add(p,new T.Mesh(g,m),x,y,z);
    const flat=(color,opt={})=>keep(new T.MeshBasicMaterial({color,...opt}));
    const mat=(color,opt={})=>keep(new T.MeshPhongMaterial({color,specular:'#a5c3a6',shininess:30,...opt}));
    const font='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',num='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function tile(w,h,draw){const n=makeCanvas();n.width=w;n.height=h;if(draw)draw(n.getContext('2d'),w,h);return n;}
    function tex(w,h,draw){
      const n=keep(new T.CanvasTexture(tile(w,h,draw)));
      n.colorSpace=T.SRGBColorSpace;n.minFilter=T.LinearFilter;n.generateMipmaps=false;n.anisotropy=anisotropy;return n;
    }
    function text(c,v,x,y,size,hue,lim=Infinity,face=font){
      c.font='700 '+size+'px '+face;c.textBaseline='middle';c.textAlign='center';c.fillStyle=hue;
      if(Number.isFinite(lim))c.fillText(v,x,y,lim);else c.fillText(v,x,y);
    }
    const studio=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>tile(96,96,(c,w,h)=>{
      const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#f9fff4');g.addColorStop(.47,'#d9e9d9');g.addColorStop(.70,'#7ea493');g.addColorStop(1,'#c1d9c7');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffff2';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(8+i*2,6,18,77);c.fillRect(71,14-i,9,61);}
    }))));
    studio.colorSpace=T.SRGBColorSpace;studio.needsUpdate=true;
    const alloy=(color,reflectivity=.36,opt={})=>mat(color,{envMap:studio,combine:T.MixOperation,reflectivity,shininess:96,...opt});
    const glass=alloy('#bde3d7',.16,{transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}),
      edge=alloy('#bcf0e1',.49,{transparent:true,opacity:.59,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}),
      glassBottom=alloy('#b6dfcc',.12,{transparent:true,opacity:.19,depthWrite:false,side:T.DoubleSide,forceSinglePass:true}),
      dark=mat('#3e6665',{shininess:19});
    // A boot under an observation tray must not masquerade as an
    // un-germinated bean when a teacher tilts the tray. Use an optical
    // silicone foot at each outer edge, not a broad opaque metal stack.
    // Closed profile: flat sole, two anti-slip ribs, waist, glass seat.
    const footShape=keep(new T.LatheGeometry([
      [0,-.173],[.219,-.173],[.246,-.167],[.267,-.150],[.278,-.126],
      [.278,-.111],[.267,-.099],[.252,-.093],[.252,-.077],[.265,-.071],
      [.275,-.058],[.275,-.040],[.266,-.024],[.235,.008],[.221,.050],
      [.221,.192],[.229,.224],[.258,.249],[.271,.262],[.279,.282],
      [.279,.303],[.270,.321],[.252,Y0],[0,Y0]
    ].map(([r,y])=>new T.Vector2(r,y)),40));
    const silicone=alloy('#e0eae0',.23,{transparent:true,opacity:.26,depthWrite:false});
    const roots=[alloy('#fff0bb',.086,{vertexColors:true,shininess:24}),alloy('#fae5ab',.086,{vertexColors:true,shininess:24})];
    const beans=['#697942','#657a3b','#738643','#697d3f','#7a8850','#677838'].map(h=>alloy(h,.12,{shininess:22,specular:'#b5bf89'}));
    const paleScar=mat('#c6be80',{shininess:16}),scarEdge=mat('#56603a',{shininess:11});
    const planeUnit=keep(new T.PlaneGeometry(1,1)),cube=keep(new T.BoxGeometry(1,1,1)),rod=keep(new T.CylinderGeometry(1,1,1,37)),rounds=new Map();
    function box(p,w,h,d,m,x=0,y=0,z=0,r=0){
      let geom=cube;if(r){
        const key=[w,h,d,r].join(':');geom=rounds.get(key);
        if(!geom){
          geom=keep(new T.BoxGeometry(w,h,d,5,5,5));const {position:a,normal:b}=geom.attributes,v=new T.Vector3(),mid=new T.Vector3(),q=[w,h,d];
          for(let i=0;i<a.count;i++){
            v.fromBufferAttribute(a,i);for(let j=0;j<3;j++){
              const ix=Math.round((v.getComponent(j)/q[j]+.5)*5);
              mid.setComponent(j,(ix<3?-1:1)*(q[j]*.5-r));v.setComponent(j,ix<3?ix-2:ix-3);
            }
            v.normalize();b.setXYZ(i,v.x,v.y,v.z);v.multiplyScalar(r).add(mid);a.setXYZ(i,v.x,v.y,v.z);
          }
          rounds.set(key,geom);
        }
      }
      const o=mesh(p,geom,m,x,y,z);if(!r)o.scale.set(w,h,d);return o;
    }
    function plane(p,w,h,m,x,y,z){const o=mesh(p,planeUnit,m,x,y,z);o.scale.set(w,h,1);return o;}
    function rounded(path,w,d,r){
      const a=w*.5,b=d*.5;
      path.moveTo(-a+r,-b);path.lineTo(a-r,-b);path.quadraticCurveTo(a,-b,a,-b+r);
      path.lineTo(a,b-r);path.quadraticCurveTo(a,b,a-r,b);path.lineTo(-a+r,b);
      path.quadraticCurveTo(-a,b,-a,b-r);path.lineTo(-a,-b+r);path.quadraticCurveTo(-a,-b,-a+r,-b);path.closePath();return path;
    }
    function shell(w,d,r,th,h){
      const f=rounded(new T.Shape(),w,d,r);if(th)f.holes.push(rounded(new T.Path(),w-2*th,d-2*th,r-th));
      return keep(new T.ExtrudeGeometry(f,{depth:h,bevelEnabled:false,curveSegments:12}));
    }
    const vents=[[-4.48,.72],[4.48,-.72]],ventRX=.31,ventRY=.16;
    function ventedLid(){
      const f=rounded(new T.Shape(),OUTW+.134,OUTD+.134,.675);
      // Real through openings at the shoulders, outside the seed rows.
      // Physical ventilation cue only: no airflow or oxygen measurement.
      for(const [x,z] of vents){
        const cut=new T.Path();
        cut.absellipse(x,z,ventRX,ventRY,0,TAU,true);
        f.holes.push(cut);
      }
      return keep(new T.ExtrudeGeometry(f,{depth:.064,bevelEnabled:false,curveSegments:12}));
    }
    function flatPart(p,g,m,y){const o=mesh(p,g,m,0,y,0);o.rotation.x=-HALF;return o;}
    const shellGeo=shell(OUTW,OUTD,.61,.139,HH),glassFloor=shell(OUTW-.045,OUTD-.045,.581,0,FLOOR_DEPTH),
      upperGeo=shell(OUTW+.094,OUTD+.094,.655,.196,.079),lowerGeo=shell(OUTW+.012,OUTD+.012,.614,.158,.069),
      padGeo=shell(OUTW-.56,OUTD-.56,.385,0,PAD_TOP-Y0-FLOOR_DEPTH),
      lidPlate=ventedLid(),
      lidRim=shell(OUTW+.164,OUTD+.164,.690,.155,.027);
    // On the standalone teaching tray, the two genuine through-holes
    // need a recognizable rim. Previously both the transparent lid and
    // the openings had almost the same visual treatment. These integral
    // moulded port shoulders are outside the existing aperture and don't
    // change its nominal area, create a seal, or imply an oxygen reading.
    let portCollar=null,portUpper=null,portMaterial=null,portGuide=null;
    if(standalone){
      function portRing(outerX,outerZ,innerX,innerZ,height){
        const shape=new T.Shape(),hole=new T.Path();
        shape.absellipse(0,0,outerX,outerZ,0,TAU,false);
        hole.absellipse(0,0,innerX,innerZ,0,TAU,true);
        shape.holes.push(hole);
        return keep(new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false,curveSegments:12}));
      }
      // Broad contrast ring, followed by a shallow, lighter bevel band.
      // The opening keeps the exact original 0.31 × 0.16 radii and facets
      // throughout both layers. The layers meet at their actual faces.
      portCollar=portRing(.61,.37,ventRX,ventRY,.026);
      portUpper=portRing(.52,.286,ventRX,ventRY,.019);
      // Tinted transparent polycarbonate, not opaque ink over the seeds.
      // At full capacity a radicle can extend toward one of these ports.
      // Do not sacrifice an overhead count to make ventilation visible.
      const seeThrough={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
      portMaterial=alloy('#447d72',.15,{...seeThrough,opacity:.46,shininess:24});
      portGuide=alloy('#94b9a4',.21,{...seeThrough,opacity:.41,shininess:42});
    }
    {
      const {position:p,uv}=padGeo.attributes;
      for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/(OUTW-.56),.5+p.getY(i)/(OUTD-.56));
    }
    // A shallow textured surface only announces tray setup. It does not
    // depict a water dose or drive any recorded count or root length.
    const fiber=tex(528,440,(c,w,h)=>{
      c.fillStyle='#f7f0d9';c.fillRect(0,0,w,h);let n=0xc702233;
      const r=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
      for(let i=0;i<5250;i++){
        c.fillStyle=i%3===0?'#8a87512f':'#fffef094';c.fillRect(r()*w,r()*h,1+r()*2,.5+r()*.7);
      }
      c.strokeStyle='#acb69c55';c.lineWidth=1;
      for(let x=0;x<w;x+=9){c.beginPath();c.moveTo(x,0);c.lineTo(x+13,h);c.stroke();}
      c.strokeStyle='#ffffee81';c.lineWidth=2;for(let y=0;y<h;y+=8){c.beginPath();c.moveTo(0,y);c.lineTo(w,y+1);c.stroke();}
    });
    const shadowMap=standalone?tex(128,128,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      g.addColorStop(0,'rgba(53,90,70,.35)');g.addColorStop(.61,'rgba(53,90,70,.17)');g.addColorStop(1,'rgba(53,90,70,0)');c.fillStyle=g;c.fillRect(0,0,w,h);
    }):null;
    const shadowInk=shadowMap?flat('#fff',{map:shadowMap,transparent:true,depthWrite:false}):null;
    const beanShape=keep(new T.SphereGeometry(1,20,13));
    {
      const p=beanShape.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=1+.14*x-.065*x*x;
        p.setXYZ(i,x*.427+z*z*.032,y*.223*a+.032*x*x,z*.281*a);
      }
      beanShape.computeVertexNormals();
      // The deformed seed is one continuous coat. Its UV seam and poles
      // share physical points; accumulate their actual neighbouring face
      // normals together without welding the authored positions or UVs.
      const authored=beanShape.index,oldNormals=beanShape.attributes.normal.clone(),
        stride=21,physical=i=>{const row=Math.floor(i/stride),col=i%stride;
          return row===0||row===13||col===20?row*stride:i;};
      const joined=authored.clone();
      for(let i=0;i<joined.count;i++)joined.setX(i,physical(authored.getX(i)));
      beanShape.setIndex(joined);beanShape.computeVertexNormals();
      const smooth=beanShape.attributes.normal;
      for(let i=0;i<smooth.count;i++){
        const row=Math.floor(i/stride),col=i%stride,k=physical(i),
          source=row===0||row===13||col===0||col===20?smooth:oldNormals;
        smooth.setXYZ(i,source.getX(k),source.getY(k),source.getZ(k));
      }
      smooth.needsUpdate=true;beanShape.setIndex(authored);beanShape.computeBoundingBox();
    }
    const bulb=keep(new T.SphereGeometry(1,15,10)),rootsGeo=[];
    // Keep the solid scar ridge and the buried pale mark in their
    // original places. Give the standalone exhibit the visible patch of
    // its existing mark on the *actual ridge exterior*, with no raised
    // mesh, decal, gap or change to the donor mounted in a teaching hall.
    // Rays project the existing pale ellipsoid along its original offset.
    let hilumSurface=null;
    function exposeHilum(ridge,mark){
      if(!standalone)return;
      if(!hilumSurface){
        ridge.updateMatrix();mark.updateMatrix();
        const target=new T.Mesh(bulb,paleScar);
        target.matrixAutoUpdate=false;target.matrix.copy(mark.matrix);target.updateMatrixWorld(true);
        const inward=ridge.position.clone().sub(mark.position).normalize(),ray=new T.Raycaster(),
          geo=keep(bulb.clone()),pos=geo.attributes.position,colors=new Float32Array(pos.count*3),point=new T.Vector3();
        for(let i=0;i<pos.count;i++){
          point.fromBufferAttribute(pos,i).applyMatrix4(ridge.matrix);
          ray.set(point,inward);
          const c=ray.intersectObject(target,false).length?paleScar.color:scarEdge.color;
          c.toArray(colors,i*3);
        }
        geo.setAttribute('color',new T.BufferAttribute(colors,3));
        const surface=keep(scarEdge.clone());
        surface.color.setRGB(1,1,1);surface.vertexColors=true;
        hilumSurface={geo,surface};
      }
      ridge.geometry=hilumSurface.geo;ridge.material=hilumSurface.surface;
    }
    for(const s of [-1,1]){
      // Open the emerging root into the viewing gap, not under its bean.
      // Both variants have an identical reading length and length never uses day/k.
      const points=[[-.330,.092,.108],[-.489,.154,.144],[-.675,.191,.227+s*.024],[-.858,.145,.325+s*.041],
        [-1.046,.075,.347+s*.045],[-1.151,-.018,.289+s*.048]];
      const path=new T.CatmullRomCurve3(points.map(q=>new T.Vector3(...q)));
      // A tapered real radicle with a lightly rounded tip, not a growth animation.
      const th=new T.TubeGeometry(path,24,.083,8,false),p=th.attributes.position,tmp=new T.Vector3(),c=new Float32Array(p.count*3);
      for(let t=0;t<=24;t++){
        const centre=path.getPointAt(t/24),scale=1-.55*(t/24);
        for(let j=0;j<=8;j++){
          const i=t*9+j;tmp.fromBufferAttribute(p,i).sub(centre).multiplyScalar(scale).add(centre);p.setXYZ(i,tmp.x,tmp.y,tmp.z);
          const shade=clamp(.53+(tmp.y-centre.y)*10.5,0,1);
          c[3*i]=.79+.21*shade;c[3*i+1]=.68+.32*shade;c[3*i+2]=.48+.52*shade;
        }
      }
      // Bury the open basal rim in the coat along each original wall edge.
      // This extends the existing shaft without changing its visible taper.
      const next=new T.Vector3();
      for(let j=0;j<=8;j++){
        tmp.fromBufferAttribute(p,j);next.fromBufferAttribute(p,j+9).sub(tmp);
        tmp.addScaledVector(next,-2.15);p.setXYZ(j,tmp.x,tmp.y,tmp.z);
      }
      th.setAttribute('color',new T.BufferAttribute(c,3));th.computeVertexNormals();
      // Form the rounded tip from the actual tapered terminal ring. A
      // smaller independent sphere leaves an open annulus around the root.
      const end=path.getPointAt(1),axis=path.getTangentAt(1).normalize(),rim=[],capPositions=[],capIndices=[];
      for(let j=0;j<=8;j++)rim.push(new T.Vector3().fromBufferAttribute(p,24*9+j).sub(end));
      for(let i=0;i<=8;i++){
        const phi=(i/8-.5)*Math.PI,s=Math.sin(phi),rr=Math.cos(phi);
        for(const v of rim)capPositions.push(...v.clone().multiplyScalar(rr).addScaledVector(axis,.033*s).toArray());
      }
      const normal=new T.Vector3(),vertex=i=>new T.Vector3().fromArray(capPositions,3*i);
      const tri=(i,j,k)=>{
        const x=vertex(i),y=vertex(j),z=vertex(k);
        normal.crossVectors(y.clone().sub(x),z.clone().sub(x));
        if(normal.lengthSq()<1e-18)return;
        if(normal.dot(x.clone().add(y).add(z))<0)capIndices.push(i,k,j);else capIndices.push(i,j,k);
      };
      for(let i=0;i<8;i++)for(let j=0;j<8;j++){
        const v=i*9+j;tri(v,v+1,v+9);tri(v+1,v+10,v+9);
      }
      const cap=new T.BufferGeometry();
      cap.setAttribute('position',new T.Float32BufferAttribute(capPositions,3));cap.setIndex(capIndices);
      cap.computeVertexNormals();
      rootsGeo.push({shape:keep(th),cap:keep(cap),tip:points.at(-1)});
    }
    arch=new T.Group();arch.name='seed-instrument';
    if(standalone){out=new T.Group();out.name='seed-caption-rail';}
    function variant(key,spec){
      const tb=group(arch,'tray-'+key,spec.x,0,0),shellGroup=group(tb,'glass-'+key),sample=group(tb,'seeds-'+key),
        media=group(tb,'medium-'+key),matte=mat('#ffecc4',{map:fiber,transparent:true,opacity:.73,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,shininess:9});
      let bloom=null;
      const portFaces=[];
      if(standalone){
        bloom=plane(tb,11.6,9.55,shadowInk,0,-.319,0);bloom.rotation.x=-HALF;bloom.renderOrder=-10;bloom.name='soft-background-shadow';
      }
      const feet=[];
      for(const x of [-1,1])for(const z of [-1,1]){
        const foot=mesh(tb,footShape,silicone,x*(OUTW*.5-.34),0,z*(OUTD*.5-1.46));
        foot.name='optical-foot-'+key;feet.push(foot);
      }
      const floor=flatPart(shellGroup,glassFloor,glassBottom,Y0);floor.renderOrder=5;floor.name='clear-bottom-'+key;
      const surface=flatPart(media,padGeo,matte,Y0+FLOOR_DEPTH);surface.renderOrder=6;surface.name='substrate-'+key;
      const walls=flatPart(shellGroup,shellGeo,glass,Y0+.036);walls.renderOrder=7;walls.name='glass-wall-'+key;
      flatPart(shellGroup,lowerGeo,edge,Y0+.022).renderOrder=8;
      flatPart(shellGroup,upperGeo,edge,Y0+HH+.022).renderOrder=8;
      flatPart(shellGroup,upperGeo,glass,Y0+HH-.061).renderOrder=8;
      // Cover is a ventilation setup cue, not a simulated seal or oxygen reading.
      const cover=group(tb,'vent-cover-'+key),
        pane=flatPart(cover,lidPlate,glass,Y0+HH+.101),
        flange=flatPart(cover,lidRim,edge,Y0+HH+.151);
      pane.name='clear-vent-cover-'+key;pane.renderOrder=9;flange.renderOrder=10;
      if(standalone){
        const paneTop=Y0+HH+.101+.064;
        for(const [i,[x,z]] of vents.entries()){
          const port=group(cover,'open-lid-port-'+key+'-'+i,x,paneTop,-z);
          const lower=flatPart(port,portCollar,portMaterial,0),
            upper=flatPart(port,portUpper,portGuide,.026);
          lower.name='vent-outer-seat';upper.name='vent-through-rim';
          portFaces.push({lower,upper});
          port.userData={protocolOnly:true,apertureUnchanged:true,through:true};
        }
        // Replace the former dark bars passing through the pane with
        // soft, anti-slip ladders supported on the actual perimeter
        // flange. Keep the same visible tray footprint, away from ports.
        const flangeTop=Y0+HH+.151+.027;
        for(const sign of [-1,1]){
          const grip=group(cover,'lid-flange-grip-'+key+'-'+sign,sign*5.258,flangeTop,0);
          box(grip,.132,.048,1.19,dark,0,.024,0,.010).name='seated-lid-grip';
          for(let i=-3;i<=3;i++)box(grip,.084,.016,.039,dark,0,.056,i*.155,.0035).name='moulded-grip-rib';
        }
      }else for(const x of [-1,1])box(cover,.32,.091,1.22,dark,x*5.22,Y0+HH+.135,0,.03);
      // Re-use the existing two exterior A/B plates as physical protocol
      // tags. Light is a setup condition, not a measured illumination or a
      // reason to darken, hide, grow or otherwise alter an observed seed.
      const enamel=alloy(spec.ink,.20),badge=tex(240,176),
        badgeFace=flat('#fff',{map:badge}),idLabels=[];
      let shownLight;
      function setLight(light){
        if(shownLight===light)return;
        shownLight=light;
        const im=badge.image,c=im.getContext('2d'),w=im.width,h=im.height;
        c.save();c.fillStyle=spec.ink;c.fillRect(0,0,w,h);c.strokeStyle='#fff2d399';c.lineWidth=5;c.strokeRect(6,6,w-12,h-12);
        if(light===null){
          text(c,spec.id,w*.50,h*.52,122,'#ffffdf',w*.75,num);
        }else{
          text(c,spec.id,65,h*.51,120,'#ffffdf',105,num);
          c.strokeStyle='#fff2d399';c.lineWidth=2;c.beginPath();c.moveTo(116,19);c.lineTo(116,157);c.stroke();
          c.strokeStyle='#fff8df';c.fillStyle='#fff8df';c.lineWidth=5;c.lineCap='round';
          if(light==='shade'){
            // A solid shade symbol above a small seed: protocol only.
            c.beginPath();c.moveTo(135,48);c.lineTo(173,28);c.lineTo(211,48);c.closePath();c.fill();
            c.beginPath();c.moveTo(145,52);c.lineTo(145,88);c.moveTo(201,52);c.lineTo(201,88);c.stroke();
            c.beginPath();c.ellipse(173,86,12,6,-.18,0,TAU);c.fill();
          }else{
            // Three separated soft-light directions, not a light intensity.
            c.beginPath();c.arc(173,44,10,Math.PI,TAU);c.stroke();
            for(const x of [143,173,203]){c.beginPath();c.moveTo(x,60);c.lineTo(x+(x-173)*.23,76);c.stroke();}
            c.beginPath();c.ellipse(173,89,12,6,-.18,0,TAU);c.fill();
          }
          text(c,light==='shade'?'遮光':'散射光',173,126,light==='shade'?39:33,'#ffffdf',102,font);
        }
        c.restore();badge.needsUpdate=true;
        for(const label of idLabels)label.userData={box:spec.id,lightSetting:light,protocolOnly:true};
      }
      for(const s of [-1,1]){
        // The opaque wall badge belongs at the floor edge, under the view of the radicles.
        const y=.49,housing=box(tb,.88,.54,.194,enamel,s*4.04,y,s*(OUTD*.5+.009),.073);
        const label=plane(tb,.73,.49,badgeFace,s*4.04,y,s*(OUTD*.5+.12));label.rotation.y=s>0?0:Math.PI;
        label.name='tray-id-protocol-'+key+'-'+(s>0?'front':'back');idLabels.push(label);
        housing.name='tray-id-'+key;
      }
      // Keep the bottom ID on the right edge, opposite the extending roots.
      // The tag stays with its tray when the boxes line up vertically on screen.
      const bottomInk=tex(132,256,(c,w,h)=>{
        c.fillStyle=spec.ink;c.fillRect(0,0,w,h);
        c.strokeStyle='#fff2d3bb';c.lineWidth=5;c.strokeRect(6,6,w-12,h-12);
        text(c,spec.id,w*.5,h*.51,151,'#fffce4',w*.84,num);
      });
      const bottomId=plane(tb,.98,1.92,flat('#fff',{map:bottomInk}),4.65,Y0-.002,0);
      bottomId.rotation.x=HALF;bottomId.name='tray-underside-id-'+key;
      bottomId.userData={box:spec.id,ink:spec.ink,printedOutsideFloor:true};
      // This is the teacher's temperature SETTING, not a live thermometer.
      // Identical looking trays can represent a controlled or a confounded trial.
      // Fit the reusable marker card to the outside of the existing low glass wall.
      const pw=7.00,ph=.59,mapW=1016,mapH=140,left=465,right=969,inkZ=.052;
      const heatTicket=tex(mapW,mapH);
      heatTicket.minFilter=T.LinearMipmapLinearFilter;heatTicket.generateMipmaps=true;
      const plateMat=flat('#fff',{map:heatTicket}),clipMat=mat('#b24123',{shininess:29});
      const cursorShape=new T.Shape();
      cursorShape.moveTo(-.063,.269);cursorShape.lineTo(.063,.269);
      cursorShape.lineTo(0,ph*(.5-25/mapH));cursorShape.closePath();
      const cursorGeo=keep(new T.ExtrudeGeometry(cursorShape,{depth:.018,bevelEnabled:false}));
      const holders=[];
      for(const sign of [-1,1]){
        const holder=group(tb,'temperature-protocol-'+key+'-'+(sign>0?'front':'back'),0,.70,sign*OUTD*.5);
        holder.rotation.y=sign>0?0:Math.PI;holder.scale.y=1.5;holder.visible=false;
        const body=box(holder,pw+.09,ph+.09,.051,enamel,0,0,.0255,.012);body.name='setup-card-back';
        const face=plane(holder,pw,ph,plateMat,0,0,inkZ);face.name='setting-not-measurement';
        const runner=group(holder,'temperature-index');
        // A flush triangular tongue held captive between two narrow guide lips.
        mesh(runner,cursorGeo,clipMat,0,0,inkZ+.0005).name='temperature-tip';
        box(runner,.16,.062,.035,clipMat,0,.280,inkZ+.018,.008).name='slider-shoe';
        for(const yy of [.244,.316])
          box(holder,pw*((right-left)/mapW)+.18,.010,.054,enamel,pw*((right+left)/(2*mapW)-.5),yy,.078,.003).name='captive-guide-lip';
        holders.push({holder,runner});
      }
      // Lot is the provenance of the same kind of mung beans, not a physical
      // colour, trait, or inferred result. One handwritten lot mark on a clear
      // adhesive strip on each outer side of the original box. The lower margin
      // is free, above the desk, to leave the actual seeds/radicles unobstructed.
      // No floating label, caption or new operator panel.
      // Do not invent a batch ID for missing/illegal legacy values.
      const lotW=3.15,lotH=1.28,lotMap=tex(360,144),lotFaces=[];
      lotMap.minFilter=T.LinearMipmapLinearFilter;lotMap.generateMipmaps=true;
      const lotInk=flat('#fff',{map:lotMap,transparent:true,depthWrite:false,toneMapped:false});
      for(const sign of [-1,1]){
        // Bond to the flat wall. Both prints read from the outside; they turn
        // with the genuine box and never face the camera automatically.
        const mark=plane(tb,lotW,lotH,lotInk,sign*(OUTW/2+.003),.55,sign*(-.70));
        mark.rotation.y=sign*Math.PI*.5;
        mark.name='seed-lot-glass-ink-'+key+'-'+(sign>0?'right':'left');
        mark.renderOrder=9;mark.visible=false;lotFaces.push(mark);
      }
      let shownLot;
      function setLot(batch){
        const legend=batch==='A'?'甲':batch==='B'?'乙':batch==='C'?'丙':null;
        if(shownLot===legend)return;shownLot=legend;
        for(const m of lotFaces){m.visible=!!legend;m.userData={box:spec.id,lot:legend,provenanceOnly:true};}
        if(!legend)return;
        const im=lotMap.image,c=im.getContext('2d'),w=im.width,h=im.height;c.clearRect(0,0,w,h);
        // Faint clear-film edge makes the short free margin supported, not an
        // inscription in mid-air. The upper .82 units are adhered to true glass.
        c.save();c.strokeStyle='rgba(109,131,123,.17)';c.lineWidth=2.4;c.strokeRect(3,3,w-6,h-6);
        c.font='700 125px '+font;c.textBaseline='middle';c.textAlign='center';c.lineJoin='round';
        // Enamel pen keyline follows actual letter strokes, with no opaque panel.
        c.strokeStyle='#fff5db';c.lineWidth=7;c.strokeText('批'+legend,w/2,h*.52,w*.97);
        c.fillStyle='#304a43';c.fillText('批'+legend,w/2,h*.52,w*.97);c.restore();lotMap.needsUpdate=true;
      }
      let shownTemp;
      function setTemperature(temp){
        if(shownTemp===temp)return;
        shownTemp=temp;
        for(const {holder,runner} of holders){
          holder.visible=temp!==null;
          if(temp!==null)runner.position.x=pw*((left+(right-left)*(temp-5)/35)/mapW-.5);
        }
        if(temp===null)return;
        const im=heatTicket.image,c=im.getContext('2d');
        c.fillStyle='#fcf5d9';c.fillRect(0,0,mapW,mapH);
        c.fillStyle=spec.ink;c.fillRect(433,12,4,116);
        // At narrow classroom projection the number uses the full plate height, not a tiny second line.
        text(c,'设定',63,70,84,'#455750',111,font);
        text(c,String(temp),235,70,128,'#263f37',211,num);
        text(c,'°C',390,70,80,'#455750',65,font);
        c.strokeStyle='#463c32';c.lineWidth=2;
        c.beginPath();c.moveTo(left,54);c.lineTo(right,54);c.stroke();
        for(let i=0;i<=70;i++){
          const x=left+(right-left)*i/70,major=i%10===0;
          c.lineWidth=major?4:i%2===0?2.5:1.5;
          c.beginPath();c.moveTo(x,major?25:i%2===0?34:42);c.lineTo(x,55);c.stroke();
          if(major)text(c,String(5+i*.5),x,95,38,'#34453b',61,num);
        }
        heatTicket.needsUpdate=true;
      }
      const cells=[];
      function dul(p,m,x,y,z,sx,sy,sz){const o=mesh(p,bulb,m,x,y,z);o.scale.set(sx,sy,sz);return o;}
      for(let i=0;i<LIMIT;i++){
        const col=i%5,row=Math.floor(i/5),scale=1+((i*17)%9-4)*.025;
        // Shape and scale both affect the lowest real surface. Move the bean,
        // scar and attached root as one piece to sit on the unchanged paper top.
        const seat=PAD_TOP-beanShape.boundingBox.min.y*scale;
        const seed=group(sample,'seed-'+key+'-'+(i+1),(col-2)*1.745,seat,(2.5-row)*1.177);
        seed.rotation.y=-.09+((i*13)%18)/18*.14;
        seed.scale.setScalar(scale);
        const skin=mesh(seed,beanShape,beans[(i*7)%beans.length]);skin.name='mung-bean';
        const ridge=dul(seed,scarEdge,-.260,.134,.143,.109,.033,.071);ridge.rotation.y=-.36;
        const mark=dul(seed,paleScar,-.264,.142,.152,.087,.020,.049);mark.rotation.y=-.37;
        exposeHilum(ridge,mark);
        const sprout=group(seed,'root-'+key+'-'+(i+1));
        const fx=rootsGeo[i%2],stem=mesh(sprout,fx.shape,roots[i%2]);stem.name='radicle';
        const tip=mesh(sprout,fx.cap,paleScar,...fx.tip);tip.name='radicle-tip';
        cells.push({seed,sprout});
      }
      // Downsample the plate as a whole: linear filtering alone can miss
      // complete strokes in small Chinese text. Keep a fixed WebGL texture.
      let tMap=null,card=null;
      if(standalone){
        tMap=tex(512,128);
        tMap.minFilter=T.LinearMipmapLinearFilter;tMap.generateMipmaps=true;
        card=add(out,new T.Sprite(keep(new T.SpriteMaterial({map:tMap,transparent:true,depthTest:false,depthWrite:false}))));
        card.name='observation-'+key;card.renderOrder=112;
      }
      let last='';
      function activate(set,seen,day,source,w,h){
        const n=Number.isInteger(set?.count)&&set.count>0&&set.count<=LIMIT?set.count:0,
          observed=!!seen&&seen.total===n&&Number.isInteger(seen.germinated)&&seen.germinated>=0&&seen.germinated<=n&&n>0,
          k=observed?seen.germinated:null,wet=set?.water==='moist',isExample=source==='example'||source==='sample',
          air=set?.air==='open'||set?.air==='limited'?set.air:null,
          light=set?.light==='shade'||set?.light==='diffuse'?set.light:null,
          // Missing historic setup data is not a reading of 0 or 22 °C.
          temp=typeof set?.temp==='number'&&Number.isInteger(set.temp*2)&&set.temp>=5&&set.temp<=40?set.temp:null;
        setTemperature(temp);setLight(light);setLot(set?.batch);
        const log=[w,h,n,observed?'seen':'unknown',k,wet,air,light,day,isExample].join(':');if(log===last)return;last=log;
        cover.visible=air==='limited';
        // Center the occupied grid, not the full capacity of the tray.
        // Otherwise a ten-bean sample is pressed against the temperature
        // ticket, which hides emerging roots from the normal viewing angle.
        // Move each seated assembly intact. The layout depends only on n,
        // never on day, k or treatment. Full trays retain their layout.
        const rowCenter=(Math.ceil(n/5)-1)*.5,colCenter=(Math.min(n,5)-1)*.5;
        for(const [i,r] of cells.entries()){
          r.seed.visible=observed&&i<n;r.sprout.visible=observed&&i<k;
          if(i<n){
            r.seed.position.x=(i%5-colCenter)*1.745;
            r.seed.position.z=(rowCenter-Math.floor(i/5))*1.177;
          }
        }
        matte.color.set(wet?'#aaa984':'#efdfab');matte.shininess=wet?55:9;
        tb.userData={box:spec.id,day,total:n,germinated:k,observed,water:wet?'moist':'dry',air,example:isExample,observationOnly:true};
        sample.userData={capacity:LIMIT,visibleSeeds:observed?n:0,visibleRoots:observed?k:0,observed};
        if(!card)return; // the mounted apparatus never contains a caption sprite
        // Lay out in projected CSS pixels so the count and condition
        // stay legible and undistorted when the viewer changes shape.
        const im=tMap.image,c=im.getContext('2d'),compact=h<36,
          idW=compact?Math.min(30,Math.max(22,w*.16)):Math.min(h-8,w*.205),left=idW+8,cellW=w-left-4,
          firstHint=(wet?'湿':'干')+' · '+(air==='open'?'通气':air==='limited'?'限制通气':'通气未记'),
          lastHint=light==='shade'?'遮光':light==='diffuse'?'散射光':'光照未记',
          hint=firstHint+' · '+lastHint,
          line=observed?(isExample?'示例 ':'')+k+' / '+n:'第 '+day+' 天 · 未记录';
        c.save();c.scale(im.width/w,im.height/h);
        c.fillStyle=observed?'#f5f8e9':'#f7f5e9';c.fillRect(0,0,w,h);
        c.strokeStyle=spec.ink;c.lineWidth=1.2;c.strokeRect(.6,.6,w-1.2,h-1.2);
        c.fillStyle=spec.ink;c.fillRect(4,4,idW,h-8);
        text(c,spec.id,4+idW*.5,h*.52,Math.min(idW*.82,h*(compact?.75:.51)),'#fff',idW-2,num);
        if(compact){
          // A narrow vertical card keeps the original information but
          // uses its underused horizontal space. Do not compress the
          // already painted two-row texture: the identity and count must
          // remain useful when the cards are stacked below the trays.
          const resultW=Math.min(cellW*.43,Math.max(43,h*1.58)),conditionW=cellW-resultW-3,
            conditionX=left+conditionW/2,resultX=left+cellW-resultW/2;
          text(c,firstHint,conditionX,h*.27,h*.44,'#244744',conditionW);
          text(c,lastHint,conditionX,h*.73,h*.44,'#244744',conditionW);
          if(observed&&!isExample)text(c,k+' / '+n,resultX,h*.52,h*.72,'#14302e',resultW,num);
          else if(observed){
            text(c,'示例',resultX,h*.23,h*.38,'#14302e',resultW);
            text(c,k+' / '+n,resultX,h*.73,h*.58,'#14302e',resultW,num);
          }else{
            text(c,'第 '+day+' 天',resultX,h*.27,h*.43,'#14302e',resultW);
            text(c,'未记录',resultX,h*.73,h*.43,'#14302e',resultW);
          }
        }else{
          // The three protocol cues use the full existing row. At the wide
          // projection, squeezing them into the old 37% column would hide
          // characters. Keep the count as the more prominent second row.
          text(c,hint,left+cellW*.5,h*.27,h*.32,'#244744',cellW);
          text(c,line,left+cellW*.5,h*.73,h*(observed ? .40 : .32),'#14302e',cellW);
        }
        c.restore();
        card.userData={text:line,observed,counter:observed?[k,n]:null,lightSetting:light,protocolOnly:true};tMap.needsUpdate=true;
      }
      return{tb,sample,cover,card,bloom,matte,floor,surface,feet,portFaces,activate};
    }
    const trays={a:variant('a',palettes.a),b:variant('b',palettes.b)};
    function apply({a,b,row,day,source},w=1,h=1){
      if(dead)return null;
      trays.a.activate(a,row.a,day,source,w,h);trays.b.activate(b,row.b,day,source,w,h);
      return {day,source:source??null,onlyObserved:true,simulatesGrowth:false,counts:{a:trays.a.tb.userData.germinated,b:trays.b.tb.userData.germinated}};
    }
    function setSight(forwardY){
      if(dead||!Number.isFinite(forwardY))return false;
      const under=clamp((forwardY+.02)/.11,0,1),reveal=under*under*(3-2*under);
      for(const n of Object.values(trays)){
        // The glass and paper are depth-write-free. Apply the original
        // ordering in the *actual* caller camera's view direction, not from
        // a viewport of our own. Shading is not a growth or water estimate.
        for(const foot of n.feet)foot.renderOrder=forwardY>0?11:4;
        n.floor.renderOrder=forwardY>0?6:5;
        n.surface.renderOrder=forwardY>0?5:6;
        for(const {lower,upper} of n.portFaces){
          lower.renderOrder=forwardY>0?7.82:11;
          upper.renderOrder=forwardY>0?7.81:12;
        }
        if(n.bloom)n.bloom.visible=forwardY<-.04;
        n.matte.opacity=.76+(.177-.76)*reveal;
      }
      return true;
    }
    return {arch,out,trays,apply,setSight,dispose};
    }catch(e){dispose();throw e;}
  }

  function buildApparatus({THREE=root.THREE,makeCanvas=()=>root.document?.createElement?.('canvas'),maxAnisotropy=1}={}){
    const kit=buildParts({THREE,makeCanvas,maxAnisotropy});
    if(!kit)return null;
    const expose=k=>{const n=kit.trays[k];return Object.freeze({
      root:n.tb,seeds:n.sample,floor:n.floor,substrate:n.surface,cover:n.cover,feet:Object.freeze([...n.feet])
    });};
    const trays=Object.freeze({a:expose('a'),b:expose('b')});
    const validTray=(cfg,obs)=>
      Number.isInteger(cfg?.count)&&cfg.count>=1&&cfg.count<=LIMIT&&['dry','moist'].includes(cfg.water)&&
      ['open','limited',null].includes(cfg.air)&&
      (obs===null||obs?.total===cfg.count&&Number.isInteger(obs.germinated)&&obs.germinated>=0&&obs.germinated<=obs.total);
    let frame=null;
    // Show the genuine containers but no uncommitted seed count. The visitor
    // must never get a one-frame flash of the whole preallocated seed grid.
    kit.apply({row:{a:null,b:null},day:0});
    // Consume the original controller's committed, validated row. This
    // guard prevents impossible geometry; it is not a second ledger/solver.
    function applyFrame(next){
      if(!next||typeof next!=='object'||Array.isArray(next))return false;
      const {a,b,row,source}=next;
      if(!row||!Number.isInteger(row.day)||row.day<0||row.day>10||!['manual','sample'].includes(source)||
         !validTray(a,row.a)||!validTray(b,row.b))return false;
      const shown=kit.apply({a,b,row,day:row.day,source});
      if(!shown)return false;
      frame=Object.freeze({...shown,counts:Object.freeze(shown.counts)});return true;
    }
    return Object.freeze({root:kit.arch,trays,applyFrame,setViewDirection:kit.setSight,
      dispose(){frame=null;kit.dispose();},get frame(){return frame;}});
  }

  function create(canvas){
    const T=root.THREE,orbit=root.BuoyancyOrbit;
    if(!T||!orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe7f5ee,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const original=canvas.style?.background;
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.02,112);
    let kit;
    try{
      kit=buildParts({THREE:T,makeCanvas:()=>root.document.createElement('canvas'),
        maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1,standalone:true});
      if(!kit){renderer.dispose();return null;}
    }catch(e){renderer.dispose();throw e;}
    const addLight=(o,x,y,z)=>{scene.add(o);o.position.set(x,y,z);};
    scene.add(new T.HemisphereLight(0xf8fff1,0xc9dec9,1.61));
    addLight(new T.DirectionalLight(0xfff2d7,1.72),-8,12,7);
    addLight(new T.DirectionalLight(0xcdedf1,.79),9,6,-8);
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 44% 37%,#fffdf4 0%,#f1f7ee 60%,#e0eee7 100%)';
    const {trays,arch,out,apply,setSight,dispose}=kit;
    scene.add(arch,out);
    let width=1,height=1,dpr=0,dead=false;
    const aim=[0,1.0,0],forward=new T.Vector3(),mount=new T.Vector3(),center=new T.Vector3();
    function fit(cfg,view,labelW,labelH){
      const ratio=width/height;
      if(view==='front'||view==='side'){camera.position.set(0,13.95,28);camera.up.set(0,1,0);}
      else{
        const p=orbit.pose({azimuth:finite(cfg?.azimuth,DEFAULT.azimuth),elevation:finite(cfg?.elevation,DEFAULT.elevation)},aim,28);
        camera.position.set(...p.position);camera.up.set(...p.up);
      }
      camera.lookAt(...aim);camera.updateMatrixWorld(true);
      const m=camera.matrixWorldInverse.elements;
      let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
      for(const q of Object.values(palettes))for(const x of [q.x-5.41,q.x+5.41])for(const y of [-.19,2.70])for(const z of [-4.47,4.47]){
        const L=m[0]*x+m[4]*y+m[8]*z+m[12],Y=m[1]*x+m[5]*y+m[9]*z+m[13];l=Math.min(l,L);r=Math.max(r,L);b=Math.min(b,Y);t=Math.max(t,Y);
      }
      const padH=labelH+25,top=22,bodyH=Math.max(height*.65,height-padH-top),bodyW=Math.max(width*.85,width-(width<500?26:47)),
        zoom=clamp(finite(cfg?.zoom,1),.78,2.45),normal=Math.max((t-b)*height/(2*bodyH),(r-l)*width/(2*bodyW*ratio),3.7),
        safety=Math.max((r-l)/(1.982*ratio),(t-b)*height/(2*(bodyH+10)),3.28),fr=Math.max(safety,normal/zoom);
      const x=(l+r)*.5,y=(b+t)*.5-(padH-top)*fr/height;
      center.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);camera.position.add(center);camera.updateMatrixWorld(true);
      camera.top=fr;camera.bottom=-fr;camera.left=-fr*ratio;camera.right=fr*ratio;camera.updateProjectionMatrix();
      camera.getWorldDirection(forward);
      // The same actual pose must give the same associations, regardless
      // of which direction the teacher turned. Compare the two physically
      // projected tray centres in CSS pixels, not the last horizontal order.
      // Near a side or top view their dominant separation can be vertical.
      const u=2*fr/height,at=v=>mount.set(v,1.255,0).project(camera),
        left=at(-TRAY_X).clone(),right=at(TRAY_X).clone(),
        ax=(left.x+1)*width/2,ay=(1-left.y)*height/2,
        bx=(right.x+1)*width/2,by=(1-right.y)*height/2,
        // Neither screen axis distinguishes the trays below half a CSS
        // pixel. Use the fixed A/B order there, not a flickering sign or
        // any order inherited from the previous camera.
        separated=Math.max(Math.abs(ax-bx),Math.abs(ay-by))>=.5,
        vertical=separated&&Math.abs(ay-by)>Math.abs(ax-bx)+1e-7,aUpper=ay<=by;
      const boxLeft=width/2+(l-x)/u,boxRight=width/2+(r-x)/u,
        boxBottom=height/2-(b-y)/u,pad=4,gap=4,
        leftRoom=boxLeft,rightRoom=width-boxRight;
      let cardH=labelH,slots=null;
      if(vertical){
        // Keep both existing cards outside the authored apparatus. When
        // the actual projected side gutter can fit them, align each card's
        // row with its own tray. The camera's original framing is unchanged.
        if(Math.max(leftRoom,rightRoom)>=labelW+2*pad&&height>=2*labelH+2*pad+gap){
          const onLeft=leftRoom>=rightRoom-1e-7,cx=onLeft?boxLeft-pad-labelW/2:boxRight+pad+labelW/2,
            span=clamp(Math.abs(ay-by),labelH+gap,height-2*pad-labelH),
            upper=clamp((ay+by-span)/2,pad+labelH/2,height-pad-labelH/2-span);
          slots=[{x:cx,y:aUpper?upper:upper+span},{x:cx,y:aUpper?upper+span:upper}];
        }else{
          // Narrow windows already reserve a strip below both trays. Reflow
          // the original card art into that strip in true top/bottom order,
          // never shrink the science model or obscure its observed seeds.
          const available=(height-boxBottom-2*pad-gap)/2;
          if(available>=24){
            cardH=Math.min(labelH,available);
            const lower=height-pad-cardH/2,upper=lower-cardH-gap;
            slots=[{x:width/2,y:aUpper?upper:lower},{x:width/2,y:aUpper?lower:upper}];
          }
        }
      }
      setSight(forward.y);
      const aLeft=!separated|| (vertical?aUpper:ax<=bx);
      for(const [i,n] of Object.values(trays).entries()){
        n.card.scale.set(labelW*u,cardH*u,1);
        if(slots){
          const slot=slots[i];
          mount.set((slot.x-width/2)*u,(height/2-slot.y)*u,-9);
        }else{
          // Ordinary horizontal views keep their original card dimensions
          // and positions. If the screen cannot fit an honest vertical pair,
          // preserve the old readable cards with deterministic current order.
          mount.set(fr*ratio*((i===0)===aLeft?-.474:.474),-fr+(labelH*.5+14)*u,-9);
        }
        n.card.position.copy(mount.applyMatrix4(camera.matrixWorld));
      }
      return cardH;
    }
    // Only the independent renderer can certify this visible observation.
    // A frame counter or an object callback alone is not a positive draw.
    let presented=null,pending=null;
    const retire=()=>{presented=null;};
    const lost=()=>{try{return renderer.getContext()?.isContextLost?.()!==false;}catch(_){return true;}};
    const sameRect=(a,b)=>!!a&&!!b&&['left','top','width','height'].every(k=>a[k]===b[k]);
    function surface(){
      const r=canvas.getBoundingClientRect?.(),gl=renderer.getContext?.();
      if(dead||canvas.hidden||root.document?.hidden||!r||r.width<2||r.height<2||
         canvas.clientWidth!==width||canvas.clientHeight!==height||renderer.getRenderTarget?.()!==null||
         renderer.getScissorTest?.()!==false||!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||
         dpr!==Math.min(root.devicePixelRatio||1,width>=880?1.40:1.62))return null;
      const w=Math.floor(width*dpr),h=Math.floor(height*dpr);
      return w>=2&&h>=2&&canvas.width===w&&canvas.height===h&&
        gl.drawingBufferWidth===w&&gl.drawingBufferHeight===h?{gl,rect:r}:null;
    }
    function sameEye(f){return camera.matrixWorld.equals(f.eye.matrixWorld)&&
      camera.matrixWorldInverse.equals(f.eye.matrixWorldInverse)&&camera.layers.mask===f.eye.layers.mask&&
      camera.projectionMatrix.equals(f.eye.projectionMatrix)&&camera.projectionMatrixInverse.equals(f.eye.projectionMatrixInverse);}
    const materialKey=m=>m?[m.version,m.visible,m.opacity,m.transparent,m.side,m.depthWrite,m.colorWrite,m.map?.version].join('|'):'';
    function materials(o){return Array.isArray(o.material)?o.material:[o.material];}
    function eligible(o){return (o.isMesh||o.isSprite)&&o.geometry&&camera.layers.test(o.layers)&&materials(o).some(m=>m&&m.visible!==false);}
    function groups(o){return Array.isArray(o.material)?o.geometry.groups.filter(g=>o.material[g.materialIndex]?.visible!==false&&o.material[g.materialIndex]):[null];}
    function nonempty(o,g,group){
      const count=g.index?.count??g.attributes.position?.count??0,range=g.drawRange,
        lo=Math.max(0,range.start,group?.start??0),hi=Math.min(count,range.start+range.count,group?group.start+group.count:count);
      return hi-lo>=3&&(!o.isInstancedMesh||o.count>0);
    }
    function part(o){
      const g=o.geometry;
      return {geometry:g,material:o.material,ink:materials(o).map(materialKey).join(';'),world:o.matrixWorld.clone(),
        position:g.attributes.position?.version,index:g.index?.version,start:g.drawRange.start,count:g.drawRange.count,
        instances:o.instanceMatrix?.version,instanceCount:o.count};
    }
    function samePart(m,o){
      if(!m)return false;const g=o.geometry;
      return m.geometry===g&&m.material===o.material&&m.ink===materials(o).map(materialKey).join(';')&&m.world.equals(o.matrixWorld)&&
        m.position===g.attributes.position?.version&&m.index===g.index?.version&&m.start===g.drawRange.start&&m.count===g.drawRange.count&&
        m.instances===o.instanceMatrix?.version&&m.instanceCount===o.count;
    }
    function sameModel(f){
      if(!sameEye(f))return false;
      let count=0,ok=true;
      scene.traverseVisible(o=>{if(eligible(o)){count++;if(!samePart(f.parts.get(o),o))ok=false;}});
      return ok&&count===f.parts.size;
    }
    function note(owner,s,c,g,m,group){
      const f=pending;if(!f)return;
      const required=f.required.get(this);
      if(!f.open||owner!==renderer||s!==scene||c!==camera||!sameEye(f)||!samePart(f.parts.get(this),this)||
         g!==this.geometry||m!==(Array.isArray(this.material)?this.material[group?.materialIndex]:this.material)||
         !nonempty(this,g,group)){f.invalid=true;return;}
      if(required?.has(group))required.delete(group);
      f.drawn.add(this);
    }
    scene.onBeforeRender=(owner,s,c,target)=>{
      const f=pending;if(!f)return;
      if(f.open||f.done||owner!==renderer||s!==scene||c!==camera||target!==null||!sameModel(f))f.invalid=true;
      f.open=true;
    };
    scene.onAfterRender=(owner,s,c)=>{
      const f=pending;if(!f)return;
      f.done=f.open&&owner===renderer&&s===scene&&c===camera&&sameModel(f);f.open=false;
    };
    function drawCurrent(){
      scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
      const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)),
        f={eye:camera.clone(),parts:new Map(),required:new Map(),drawn:new Set(),invalid:false};
      scene.traverseVisible(o=>{
        if(!eligible(o))return;
        f.parts.set(o,part(o));o.onAfterRender=note;
        // Natural clipping is allowed. Every actually eligible original
        // mesh/sprite intersecting the current view must submit a nonempty
        // draw for its visible material groups, including both observations.
        if(!o.frustumCulled||(o.isSprite?frustum.intersectsSprite(o):frustum.intersectsObject(o))){
          const g=groups(o);if(!g.length||g.some(x=>!nonempty(o,o.geometry,x)))f.invalid=true;
          f.required.set(o,new Set(g));
        }
      });
      if(f.invalid)return null;
      pending=f;try{renderer.render(scene,camera);}finally{pending=null;}
      return f.done&&!f.invalid&&sameModel(f)&&[...f.required.values()].every(g=>g.size===0)&&
        f.drawn.has(trays.a.surface)&&f.drawn.has(trays.b.surface)&&f.drawn.has(trays.a.card)&&f.drawn.has(trays.b.card)?f:null;
    }
    function render(o={}){
      retire();
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(dead||lost()||w<2||h<2)return false;
      const pw=Math.min(root.devicePixelRatio||1,w>=880?1.40:1.62);
      if(w!==width||h!==height||pw!==dpr){width=w;height=h;dpr=pw;renderer.setPixelRatio(pw);renderer.setSize(w,h,false);}
      const row=o.row??{},d=Number.isInteger(row.day)?row.day:Number.isInteger(o.day)?o.day:0;
      const labelW=Math.min(width*.440,width<550?215:296),labelH=Math.min(55,Math.max(42,labelW*.234),height*.16);
      const cardH=fit(o.camera,o.view,labelW,labelH);
      scene.userData=apply({a:o.a,b:o.b,row,day:d,source:o.source},labelW,cardH);
      const before=surface(),frame=renderer.info?.render?.frame;
      if(!before||!Number.isSafeInteger(frame))return false;
      const model=drawCurrent(),after=surface(),info=renderer.info?.render;
      if(!model||!after||before.gl!==after.gl||!sameRect(before.rect,after.rect)||
         info?.frame!==frame+1||!(info.triangles>0))return false;
      presented={model,gl:after.gl,rect:after.rect,frame:info.frame,token:Object.freeze({})};return true;
    }
    function current(){
      if(!presented)return null;
      const now=surface(),f=presented;
      scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
      if(!now||now.gl!==f.gl||!sameRect(now.rect,f.rect)||renderer.info?.render?.frame!==f.frame||!sameModel(f.model)){
        retire();return null;
      }
      return f;
    }
    const contactRay=new T.Raycaster(),hitUV=new T.Vector2();
    function trayOf(o){
      for(;o;o=o.parent){if(o===trays.a.tb)return 'a';if(o===trays.b.tb)return 'b';}
      return null;
    }
    function pickVisibleTray(x,y){
      const f=current(),r=f?.rect;if(!r||!Number.isFinite(x)||!Number.isFinite(y)||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return null;
      hitUV.set(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height);
      contactRay.setFromCamera(hitUV,f.model.eye);contactRay.far=f.model.eye.far;
      if(contactRay.intersectObjects([trays.a.card,trays.b.card],false).length)return null;
      const instruments=[];
      scene.traverseVisible(o=>{
        if(o.isMesh&&f.model.drawn.has(o)&&o.material.visible&&o!==trays.a.bloom&&o!==trays.b.bloom)instruments.push(o);
      });
      const hits=contactRay.intersectObjects(instruments,false),key=trayOf(hits[0]?.object);
      return key&&!hits.some(h=>{const other=trayOf(h.object);return other&&other!==key;})?key:null;
    }
    function destroy(){
      if(dead)return;dead=true;dispose();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=original??'';
    }
    return Object.freeze({render,pickVisibleTray,destroy,retirePresentation:retire,hasLostContext:lost,get frameToken(){return current()?.token;}});
  }
  return Object.freeze({create,buildApparatus});
});
