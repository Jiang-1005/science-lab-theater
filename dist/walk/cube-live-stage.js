/* True native tabletop view of the original default cube net. The physical
 * bevel profile below is copied from the v643 cube-net stage; exact common
 * fold frames come from CubeNetCore. This is a teaching assembly, not a
 * mechanically rated hinge or proof that thick un-bevelled boards close. */
(function(g){'use strict';
const SCALE=.29,THICK=.042,BEVEL=.017,FACE_Z=THICK*.5+.00055;
const CROSS=Object.freeze([[0,0],[0,-1],[-1,0],[1,0],[0,1],[0,2]]
 .map(([x,y],i)=>Object.freeze({id:'ABCDEF'[i],x,y})));
const colors=['#e4d6b9','#79a896','#c58963','#78a5b2','#ad8da0','#a0a7c8'];
const fixedCrossLine=/^individual rigid unfolded square|^real barrel of shared edge|^hinge leaf fastened|^net spine anchor E$/;
const CLAMP=(n,a,b)=>Math.max(a,Math.min(b,n));
function build(T,display,{core,makeCanvas=()=>g.document.createElement('canvas')}={}){
 const root=display?.root??display, support=root?.getObjectByName('grounded rear upright for the demonstration net'),A=root?.getObjectByName('net spine anchor A');
 if(!core?.pose||!A||!support)return null;
 const benchTop=root.getObjectByName('matte wood stage top');
 if(!benchTop)return null;
 const active=new T.Group();active.name='native six mathematical faces on fixed A mount';root.add(active);
 const origin=new T.Vector3(-.288,1.50,-.045);
 const anchor=new T.Object3D();anchor.name='cube folding teacher view anchor';anchor.position.set(-.188,1.50,-.045);root.add(anchor);
 const passive=root.children.filter(o=>fixedCrossLine.test(o.name));
 const props=new Map([...passive,A,support].map(o=>[o,{visible:o.visible,cast:o.castShadow,keep:o.userData.keepInstanceTransform,position:o.position.clone(),scale:o.scale.clone()}]));
 for(const o of props.keys()){
   o.userData.keepInstanceTransform=true;
   o.castShadow=false; // plaza bakes shared shadows once; suppress stale static net silhouettes.
 }
 const keepSet=new Set(),keep=x=>(keepSet.add(x),x),clamp=CLAMP;
    const panel=keep(new T.BoxGeometry(1,1,THICK,6,6,6));
    {
      const {position:p}=panel.attributes,axis=[1,1,THICK],counts=[6,6,6],a=new T.Vector3(),r=new T.Vector3(),b=new T.Vector3();
      for(let i=0;i<p.count;i++){
        a.fromBufferAttribute(p,i);r.copy(a);
        for(let k=0;k<3;k++){
          const cells=counts[k],j=Math.round((a.getComponent(k)/axis[k]+.5)*cells),t=j/(cells)-.5;
          // On each face saturate to the bevel's middle flat span, with the
          // last two vertices tracing its polished fractional edge.
          const u=k<2?Math.abs(t)>.34:Math.abs(t)>.20;
          b.setComponent(k,u?(t<0?-1:1)*(axis[k]*.5-BEVEL):t*axis[k]);
          r.setComponent(k,u?Math.sign(t)*((Math.abs(t)-.1)/.4):0);
        }
        r.normalize();
        r.multiplyScalar(BEVEL).add(b);
        // Adjacent physical boards meet at the zero-thickness hinge. A
        // 45-degree bevel on both sides keeps the two finite slabs disjoint.
        const half=.5-Math.abs(r.z);
        p.setXYZ(i,clamp(r.x,-half,half),clamp(r.y,-half,half),r.z);
      }
      panel.computeVertexNormals();panel.computeBoundingBox();
    }
    // Fit the original A clamp between its two actual mating faces. It
    // must neither penetrate the fold plate nor extend through the post.
    const post=props.get(support);
    support.geometry.computeBoundingBox();
    A.geometry.computeBoundingBox();
    const back=post.position.z+support.geometry.boundingBox.max.z*post.scale.z,
      face=origin.z+panel.boundingBox.min.z*SCALE,
      jaw=A.geometry.boundingBox,span=face-back;
    if(!(span>0&&jaw.max.z>jaw.min.z)){
      active.removeFromParent();anchor.removeFromParent();
      for(const [o,old] of props){o.castShadow=old.cast;if(old.keep===undefined)delete o.userData.keepInstanceTransform;else o.userData.keepInstanceTransform=old.keep;}
      for(const x of keepSet)x.dispose();
      return null;
    }
    const jawScale=span/(jaw.max.z-jaw.min.z),jawZ=back-jaw.min.z*jawScale;
    const labelGeo=keep(new T.PlaneGeometry(1-2*FACE_Z,1-2*FACE_Z));
    const xyz=a=>new T.Vector3(a[0],-a[1],-a[2]);
    const pieces=CROSS.map(({id},ix)=>{
      const h=new T.Group();h.name='rigid mapped facet '+id;
      h.userData.faceId=id;active.add(h);
      const material=keep(new T.MeshStandardMaterial({color:colors[ix],roughness:.60,metalness:.08}));
      const m=new T.Mesh(panel,material);m.name='actual selectable facet '+id;m.userData.faceId=id;
      m.userData.keepInstanceTransform=true;m.receiveShadow=true;h.add(m);
      // Same letters on both physical sides and no extra predicted information.
      const c=makeCanvas();c.width=c.height=196;
      const a=c.getContext('2d');
      if(a){
        a.clearRect(0,0,196,196);a.lineWidth=3;a.strokeStyle='#ffffffb3';
        a.beginPath();a.arc(98,98,44,0,Math.PI*2);a.stroke();
        a.fillStyle='#fffdf2b5';a.beginPath();a.arc(98,98,39,0,Math.PI*2);a.fill();
        a.fillStyle='#273a37';a.font='700 60px system-ui,sans-serif';a.textAlign='center';a.textBaseline='middle';a.fillText(id,98,102);
        const map=keep(new T.CanvasTexture(c));map.colorSpace=T.SRGBColorSpace;
        const ink=keep(new T.MeshBasicMaterial({map,transparent:true,alphaTest:.36,depthWrite:false}));
        for(const side of [1,-1]){
          const plane=new T.Mesh(labelGeo,ink);plane.name='actual facet '+id+' identity ink';plane.position.z=side*FACE_Z;plane.userData.keepInstanceTransform=true;
          if(side<0)plane.rotation.y=Math.PI;
          h.add(plane);
        }
      }
      return {h,m,id};
    });
    // The passive sculpture's joints are static and cannot stay in place
    // after a real plate moves. Give only the five original neighbouring
    // pairs a physical flexible joint. The existing core still produces
    // every plate matrix, including the mathematical line of its hinge.
    // These are teaching-model straps with a constant neutral-axis length,
    // not rated hardware or a claim about material elasticity.
    const topology=core.analyze?.(CROSS,'A'),pairSpec=topology?.valid&&topology.hinges?.length===5?topology.hinges:[];
    const mateList=[],foldBridges=[],s0=.095,strapHalfWidth=.078,strapOffset=[-.242,.242],
      stripDepth=.0010,strapZ=.0241,padZ=.023,segments=12;
    if(pairSpec.length){
      const railInk=keep(new T.MeshStandardMaterial({color:'#956447',roughness:.56,metalness:.29,side:T.DoubleSide}));
      const anchorInk=keep(new T.MeshStandardMaterial({color:'#aa8056',roughness:.46,metalness:.46}));
      const rivetInk=keep(new T.MeshStandardMaterial({color:'#705542',roughness:.45,metalness:.44}));
      const slot=new T.Shape(),a=.038,b=.088,r=.013;
      slot.moveTo(-a+r,-b);slot.lineTo(a-r,-b);
      slot.quadraticCurveTo(a,-b,a,-b+r);slot.lineTo(a,b-r);
      slot.quadraticCurveTo(a,b,a-r,b);slot.lineTo(-a+r,b);
      slot.quadraticCurveTo(-a,b,-a,b-r);slot.lineTo(-a,-b+r);
      slot.quadraticCurveTo(-a,-b,-a+r,-b);slot.closePath();
      const padGeometry=keep(new T.ExtrudeGeometry(slot,{depth:.0048,bevelEnabled:true,bevelSize:.001,bevelThickness:.0008,bevelSegments:2,curveSegments:6}));
      padGeometry.translate(0,0,-.0024);
      const rivetGeometry=keep(new T.CylinderGeometry(.009,.010,.0042,16));
      const poly=[],stride=(segments+1)*4;
      for(let b=0;b<strapOffset.length;b++){
        const start=b*stride,end=start+segments*4;
        for(let i=0;i<segments;i++)for(let k=0;k<4;k++){
          const x=start+i*4+k,y=start+i*4+(k+1)%4;
          poly.push(x,y,x+4,y,y+4,x+4);
        }
        poly.push(start,start+2,start+1,start,start+3,start+2,end,end+1,end+2,end,end+2,end+3);
      }
      const idx=new Uint16Array(poly),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
      // Some original face shoulders slope within an anchor footprint.
      // Locate each actual bevel surface instead of leaving a pad on a
      // nominal plane above the panel. The top is the real strap datum.
      const checkPanel=new T.Mesh(panel,anchorInk),ray=new T.Raycaster(),down=V(0,0,-1),seat=new Map();
      checkPanel.updateMatrixWorld(true);
      const padUpper=padZ+.0032,plateSeat=(point,across)=> {
        const key=[point.x,point.y,across?1:0].join('|');
        if(seat.has(key))return seat.get(key);
        let z=Infinity;
        for(const [u,v] of [[0,0],[.023,.062],[-.023,.062],[.023,-.062],[-.023,-.062]]){
          ray.set(V(point.x+(across?-v:u),point.y+(across?u:v),.12),down);
          const h=ray.intersectObject(checkPanel,false)[0];
          if(!h)return null;
          z=Math.min(z,h.point.z);
        }
        const foot=z-.00135;seat.set(key,foot);return foot;
      };
      for(const {parentId,childId,dx,dy} of pairSpec){
        const first=pieces.find(p=>p.id===parentId)?.h,next=pieces.find(p=>p.id===childId)?.h;
        if(!first||!next)continue;
        const axis=dx?V(0,1):V(1,0),depth=V(-dx,dy),name=parentId+childId;
        const feet=[[first,1],[next,-1]].flatMap(([owner,sign])=>strapOffset.map(off=>{
          const origin=depth.clone().multiplyScalar(sign*(s0-.5)).addScaledVector(axis,off);
          return {owner,sign,origin,base:plateSeat(origin,!dx)};
        }));
        if(feet.some(q=>!Number.isFinite(q.base)||q.base>=padUpper))continue;
        for(const {owner:n,sign,origin,base} of feet){
          const pad=new T.Mesh(padGeometry,anchorInk);
          pad.name='actual hinge anchor '+name;n.add(pad);
          pad.userData.keepInstanceTransform=true;
          pad.position.copy(origin);
          pad.position.z=(padUpper+base)*.5;pad.scale.z=(padUpper-base)/.0064;
          if(!dx)pad.rotation.z=Math.PI*.5;
          const rivet=new T.Mesh(rivetGeometry,rivetInk);
          rivet.name='actual hinge recessed fastener '+name;n.add(rivet);
          rivet.userData.keepInstanceTransform=true;
          rivet.position.copy(pad.position).addScaledVector(depth,sign*.024);
          rivet.position.z=.02655;rivet.rotation.x=Math.PI*.5;
        }
        const geo=keep(new T.BufferGeometry()),pos=new T.BufferAttribute(new Float32Array(stride*strapOffset.length*3),3);
        pos.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',pos);geo.setIndex(new T.BufferAttribute(idx,1));
        const mesh=new T.Mesh(geo,railInk);mesh.name='actual hinge flexible bridge '+name;mesh.frustumCulled=false;
        mesh.userData.keepInstanceTransform=true;mesh.receiveShadow=true;active.add(mesh);
        const a0=depth.clone().multiplyScalar(s0-.5),b0=a0.clone().negate();a0.z=b0.z=strapZ;
        const axisWorld=V(),aWorld=V(),bWorld=V(),delta=V(),scan=V(),n1=V(),n2=V(),bisect=V(),derivative=V(),normal=V();
        const fullLength=2*s0*SCALE,pattern=Array.from({length:segments+1},(_,i)=>4*i/segments*(1-i/segments));
        const origin=(p,j,out)=>out.copy(j).applyQuaternion(p.quaternion).multiplyScalar(SCALE).add(p.position);
        function sculpt(first,next,pos){
          axisWorld.copy(axis).applyQuaternion(first.quaternion).normalize();
          n1.set(0,0,1).applyQuaternion(first.quaternion);n2.set(0,0,1).applyQuaternion(next.quaternion);
          bisect.copy(n1).add(n2).normalize();
          origin(first,a0,aWorld);origin(next,b0,bWorld);delta.copy(bWorld).sub(aWorld);
          const stepSq=delta.lengthSq()/(segments*segments),projection=bisect.dot(delta)/segments;
          let lo=0,hi=fullLength*.5;
          // The face anchors get closer as they close. Bend only into the
          // air between their inward faces and preserve the strip length,
          // instead of linearly shrinking a straight strap as they fold.
          function length(height){
            let n=0;
            for(let i=1;i<=segments;i++){
              const rise=(pattern[i]-pattern[i-1])*height;
              n+=Math.sqrt(Math.max(0,stepSq+2*rise*projection+rise*rise));
            }
            return n;
          }
          if(delta.length()<fullLength-1e-9){
            for(let i=0;i<22;i++){const h=(lo+hi)*.5;if(length(h)<fullLength)lo=h;else hi=h;}
          }else hi=0;
          const arch=(lo+hi)*.5,half=strapHalfWidth*SCALE,skin=stripDepth*SCALE;
          for(let i=0;i<=segments;i++){
            const t=i/segments;
            scan.copy(aWorld).addScaledVector(delta,t).addScaledVector(bisect,pattern[i]*arch);
            derivative.copy(delta).addScaledVector(bisect,(4-8*t)*arch).normalize();
            normal.crossVectors(axisWorld,derivative).normalize();
            if(normal.dot(bisect)<0)normal.negate();
            let k=0;
            for(const [u,v] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
              for(let j=0;j<strapOffset.length;j++){
                const l=strapOffset[j]*SCALE+u*half,d=v*skin;
                pos.setXYZ(j*stride+i*4+k,scan.x+axisWorld.x*l+normal.x*d,scan.y+axisWorld.y*l+normal.y*d,scan.z+axisWorld.z*l+normal.z*d);
              }
              k++;
            }
          }
           }
        foldBridges.push({from:pieces.findIndex(p=>p.h===first),to:pieces.findIndex(p=>p.h===next),count:pos.count,index:geo.index,mat:railInk,sculpt});
        mateList.push(()=>{sculpt(first,next,pos);pos.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();});
      }
    }
    // The existing A-mounted demonstration remains untouched. This optional
    // magnetic workshop occupies its same left-hand bay and uses the same
    // actual bevelled plates; it is an editable mathematical teaching model,
    // not a rated mechanical assembly.
    const demoChildren=active.children.slice(),demoVisibility=new Map(demoChildren.map(o=>[o,o.visible]));
    const workshop=new T.Group();workshop.name='editable six-face magnetic folding board';active.add(workshop);workshop.visible=false;
    const ws=.12,base=new T.Vector3(origin.x,1.35,origin.z),gridN=3,extent=ws*7,
      tileRear=base.z+panel.boundingBox.min.z*ws,cellThick=.004,boardThick=.010,
      boardBack=tileRear-cellThick-boardThick;
    const boardMaterial=keep(new T.MeshStandardMaterial({color:'#8ca59e',roughness:.82,metalness:.07}));
    const cellMaterial=keep(new T.MeshStandardMaterial({color:'#d9e6de',roughness:.85}));
    const bracketMaterial=keep(new T.MeshStandardMaterial({color:'#505f59',roughness:.58,metalness:.28}));
    const box=(name,w,h,d,x,y,z,m)=>{const o=new T.Mesh(keep(new T.BoxGeometry(w,h,d)),m);o.name=name;o.position.set(x,y,z);o.userData.keepInstanceTransform=true;o.receiveShadow=true;workshop.add(o);return o;};
    // A true offset four-stage telescoping seat is stored behind the A cell.
    // Its nested sections have a clear bore through the plate rather than
    // appearing out of solid material. The A tile remains the Core anchor.
    const railOffset=-.035,railHole=.0122,railLength=.073,nearTravel=.24;
    function squarePath(w,x=0,y=0,path=new T.Shape()){
      const a=w/2;path.moveTo(x-a,y-a);path.lineTo(x+a,y-a);path.lineTo(x+a,y+a);path.lineTo(x-a,y+a);path.closePath();return path;
    }
    function squareBore(w,d,hole=railHole,offset=railOffset){
      const shape=squarePath(w),h=squarePath(hole,offset,offset,new T.Path());
      // ExtrudeGeometry triangulates the actual through bore.
      shape.holes.push(h);const geo=keep(new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,steps:1}));
      geo.translate(0,0,-d/2);geo.computeBoundingBox();return geo;
    }
    const backing=box('workshop solid grid backing',extent+.008,extent+.008,boardThick,base.x,base.y,tileRear-cellThick-boardThick/2,boardMaterial);
    backing.geometry=squareBore(extent+.008,boardThick);
    // Close the actual support-to-board gap without floating or projecting
    // through the tile plane. The original rear upright remains grounded.
    if(boardBack>back)box('workshop rear support contact',.067,.12,boardBack-back,base.x+.0065,base.y,(back+boardBack)/2,bracketMaterial);
    const cellGeo=keep(new T.BoxGeometry(ws-.003,ws-.003,cellThick)),rootCellGeo=squareBore(ws-.003,cellThick),cells=[],cellAt=new Map();
    for(let y=-gridN;y<=gridN;y++)for(let x=-gridN;x<=gridN;x++){
      const mat=keep(cellMaterial.clone()),o=new T.Mesh(x===0&&y===0?rootCellGeo:cellGeo,mat);o.name='workshop target '+x+','+y;
      o.position.set(base.x+x*ws,base.y-y*ws,tileRear-cellThick/2);
      o.userData.keepInstanceTransform=true;o.userData.workshopCell={x,y};o.receiveShadow=true;workshop.add(o);cells.push(o);cellAt.set(x+','+y,o);
    }
    // In a legal net some distal facets swing slightly behind the magnetic
    // plane at high fold angles. Pull the A holder and complete net clear
    // of the backing before that sweep, without changing any Core pose.
    // The solid holder itself bridges the actual A-to-board gap.
    const holder=box('workshop A pull-out support',.035,.035,1,base.x,base.y,tileRear,bracketMaterial);
    holder.visible=false;
    const pullout=degrees=>.008*Math.min(1,degrees/12);
    const railMat=keep(new T.MeshStandardMaterial({color:'#757d76',metalness:.54,roughness:.39})),
      railInnerMat=keep(new T.MeshStandardMaterial({color:'#b0bcb0',metalness:.44,roughness:.32})),
      railParts=[];
    function hollowSquare(width,len){
      const shape=squarePath(width),hole=squarePath(width-.0013,0,0,new T.Path());shape.holes.push(hole);
      const geo=keep(new T.ExtrudeGeometry(shape,{depth:len,bevelEnabled:false,steps:1}));
      geo.translate(0,0,-len/2);geo.computeBoundingBox();return geo;
    }
    for(let i=0;i<5;i++){
      const width=.012-i*.0016,m=railParts[i]=new T.Mesh(hollowSquare(width,railLength),i%2?railInnerMat:railMat);
      m.name='workshop telescoping seat section '+i;m.userData.keepInstanceTransform=true;m.receiveShadow=true;
      m.position.set(base.x+railOffset,base.y+railOffset,tileRear-.002-railLength/2);workshop.add(m);
    }
    // Its 12mm bore seats on the tube's outer sleeve; the board bore
    // itself allows 0.1mm clearance per side for the moving assembly.
    const collar=new T.Mesh(squareBore(.015,.003,.012,0),railMat);
    collar.name='workshop telescoping seat rear collar';collar.userData.keepInstanceTransform=true;
    collar.position.set(base.x+railOffset,base.y+railOffset,boardBack-.0015);workshop.add(collar);
    const railPad=box('workshop offset A face support pad',.0096,.0096,.002,
      base.x+railOffset,base.y+railOffset,tileRear-.001,railInnerMat);
    let extension=0,nearAmount=0;
    function placeRail(span){
      for(let i=0;i<railParts.length;i++)railParts[i].position.z=tileRear-.002+span*i/4-railLength/2;
      railPad.position.z=tileRear+span-.001;
    }
    const workFaces=pieces.map(p=>{
      const h=new T.Group();h.name='workshop mapped facet '+p.id;h.userData.faceId=p.id;workshop.add(h);
      const m=new T.Mesh(panel,keep(p.m.material.clone()));m.name='workshop selectable facet '+p.id;m.userData.faceId=p.id;m.userData.keepInstanceTransform=true;m.receiveShadow=true;h.add(m);
      for(const o of p.h.children.filter(o=>o.name.endsWith(' identity ink'))){const ink=o.clone();ink.userData.keepInstanceTransform=true;h.add(ink);}
      return {id:p.id,h,m};
    });
    // Existing Core frames give the actual shared mathematical edge. A
    // thin line on that edge is a teaching hinge datum, not rated hardware.
    const seamGeo=keep(new T.CylinderGeometry(1,1,1,10)),seamMat=keep(new T.MeshStandardMaterial({color:'#8c6a43',roughness:.58}));
    const workSeams=Array.from({length:5},(_,i)=>{const o=new T.Mesh(seamGeo,seamMat);o.name='workshop mathematical hinge '+i;o.visible=false;o.userData.keepInstanceTransform=true;workshop.add(o);return o;});
    let workState=null,pendingCell=null;
    function clearWorkshopPreview(){if(pendingCell){pendingCell.material.color.copy(cellMaterial.color);pendingCell=null;}}
    function previewWorkshop(start,hit){
      clearWorkshopPreview();if(!workState||workState.edit!=='place'||workState.angleDegrees!==0)return;
      const id=start?.kind==='tile'?start.id:workState.tile;
      if(!id||id==='A'||hit?.kind!=='cell'||workState.faces.some(f=>f.x===hit.x&&f.y===hit.y))return;
      const o=cellAt.get(hit.x+','+hit.y);if(o){o.material.color.set('#92c5a1');pendingCell=o;}
    }
    function workshopUpdate(snapshot){
      const q=snapshot?.pose;if(!q?.ok||q.rootId!=='A'||q.angleDeg!==snapshot.angleDegrees||q.faces.length!==6)return false;
      clearWorkshopPreview();
      if(snapshot.angleDegrees!==90||!snapshot.analysis.valid)nearAmount=0;
      extension=pullout(snapshot.angleDegrees)+nearAmount;
      holder.visible=extension>0&&nearAmount===0;holder.scale.z=pullout(snapshot.angleDegrees);
      holder.position.z=tileRear+pullout(snapshot.angleDegrees)/2;placeRail(extension);
      for(const part of workFaces){
        const f=q.faces.find(z=>z.id===part.id);if(!f)return false;
        basis.makeBasis(xyz(f.u),xyz(f.v).negate(),xyz(f.normal).negate());
        part.h.quaternion.setFromRotationMatrix(basis);part.h.position.copy(xyz(f.center)).multiplyScalar(ws).add(base);part.h.position.z+=extension;part.h.scale.setScalar(ws);
        const marked=snapshot.selected.includes(part.id)||snapshot.tile===part.id;
        part.m.material.emissive.set(marked?'#306847':'#000000');part.m.material.emissiveIntensity=marked ? .33 : 1;
      }
      for(let i=0;i<workSeams.length;i++){
        const seam=workSeams[i],edge=snapshot.analysis.valid?snapshot.hinges[i]:null;
        seam.visible=!!edge;if(!edge)continue;
        const p=workFaces.find(o=>o.id===edge.parentId).h,
          at=new T.Vector3(edge.dx*.5,-edge.dy*.5,0).applyQuaternion(p.quaternion).multiplyScalar(ws).add(p.position),
          axis=new T.Vector3(edge.dx?0:1,edge.dx?1:0,0).applyQuaternion(p.quaternion).normalize();
        seam.position.copy(at);seam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis);seam.scale.set(.0012,ws*.76,.0012);
      }
      workState=snapshot;return true;
    }
    function pickWorkshop(snapshot,{camera,rect,scene,x,y}={}){
      if(!active.visible||!workshop.visible||snapshot!==workState||!scene?.isScene||!camera?.isPerspectiveCamera||!rect||
         !(rect.width>0&&rect.height>0)||!Number.isFinite(x)||!Number.isFinite(y)||x<rect.left||y<rect.top||x>=rect.left+rect.width||y>=rect.top+rect.height)return null;
      if(snapshot.edit==='place'&&snapshot.angleDegrees!==0)return null;
      const ray=new T.Raycaster();ray.near=camera.near;ray.far=camera.far;
      ray.setFromCamera({x:2*(x-rect.left)/rect.width-1,y:1-2*(y-rect.top)/rect.height},camera);
      const visible=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true;};
      const solid=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material;
        return o.isMesh&&visible(o)&&m?.visible&&m.depthTest&&m.depthWrite&&m.colorWrite&&!m.transparent;};
      const hit=ray.intersectObject(workshop,true).find(solid);
      if(!hit)return null;
      ray.far=Math.min(camera.far,hit.distance+.00001);
      if(ray.intersectObject(scene,true).find(solid)?.object!==hit.object)return null;
      const part=workFaces.find(f=>f.m===hit.object);
      if(part)return {kind:'tile',id:part.id};
      if(snapshot.edit==='place'&&snapshot.angleDegrees===0&&hit.object.userData.workshopCell){
        const pos=hit.object.userData.workshopCell;
        if(!snapshot.faces.some(f=>f.x===pos.x&&f.y===pos.y))return {kind:'cell',...pos};
      }
      return null;
    }
    const hoverable=pieces.filter(p=>p.id!=='A').map(p=>p.m);
    const basis=new T.Matrix4();let angle=null,pose=null,mode='demo';
    function expose(on){
      if(on){
        for(const o of passive)o.visible=false;
        A.position.copy(props.get(A).position).add(new T.Vector3(.100,.025,0));
        A.position.z=jawZ;
        A.scale.z=jawScale;
        support.position.copy(props.get(support).position).add(new T.Vector3(.100,.0125,0));
        support.scale.y=props.get(support).scale.y*(support.geometry.parameters.height+.025)/support.geometry.parameters.height;
      }else for(const [o,old] of props){o.visible=old.visible;o.position.copy(old.position);o.scale.copy(old.scale);}
      active.visible=on;
    }
    function update(snapshot){
      if(snapshot?.mode==='workshop'){
        if(!active.visible)expose(true);
        for(const o of demoChildren)o.visible=false;
        A.visible=false;workshop.visible=true;mode='workshop';
        return workshopUpdate(snapshot);
      }
      if(mode==='workshop'){
        clearWorkshopPreview();workshop.visible=false;for(const [o,v] of demoVisibility)o.visible=v;
        A.visible=props.get(A).visible;mode='demo';
      }
      const d=typeof snapshot==='number'?snapshot:snapshot?.angleDegrees;
      if(typeof d!=='number'||!Number.isFinite(d)||d<0||d>90)return false;
      if(!active.visible)expose(true);
      if(angle===d)return true;
      const q=core.pose(CROSS,d,'A');
      if(!q.ok||!q.valid||q.faces.length!==6||q.rootId!=='A')return false;
      for(const z of q.faces){
        const part=pieces.find(p=>p.id===z.id),h=part.h;
        basis.makeBasis(xyz(z.u),xyz(z.v).negate(),xyz(z.normal).negate());
        h.quaternion.setFromRotationMatrix(basis);
        h.position.copy(xyz(z.center)).multiplyScalar(SCALE).add(origin);
        h.scale.setScalar(SCALE);
      }
      for(const solveJoint of mateList)solveJoint();
      angle=d;pose=q;return true;
    }
    // Track the point the teacher actually caught on a moving original slab.
    // Project CubeNetCore's unchanged integer-angle poses, not a horizontal
    // swipe-to-degrees gain. Fixed A and the closed reference are not handles.
    const foldPoses=new Map();
    function planFold(snapshot,{camera,rect,scene,x,y,probeOnly=false}={}){
      if(mode!=='demo'||!active.visible||snapshot?.angleDegrees!==angle||!Number.isInteger(angle)||!scene?.isScene||
         !camera?.isPerspectiveCamera||!rect||!(rect.width>0&&rect.height>0)||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const ray=new T.Raycaster(),near=camera.near,far=camera.far;
      const inside=(px,py)=>px>=rect.left&&px<rect.left+rect.width&&py>=rect.top&&py<rect.top+rect.height;
      if(!inside(x,y))return null;
      function cast(px,py,limit=far){ray.near=near;ray.far=limit;
        ray.setFromCamera({x:2*(px-rect.left)/rect.width-1,y:1-2*(py-rect.top)/rect.height},camera);}
      const visible=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true;};
      const solid=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material;
        return o.isMesh&&visible(o)&&m?.visible&&m.depthTest&&m.depthWrite&&m.colorWrite&&!m.transparent;};
      cast(x,y);
      const local=ray.intersectObject(active,true).find(solid),piece=local&&pieces.find(p=>p.m===local.object&&p.id!=='A');
      if(!piece)return null;
      ray.far=Math.min(far,local.distance+.00001);
      if(ray.intersectObject(scene,true).find(solid)?.object!==piece.m)return null;
      if(probeOnly)return {id:piece.id};
      const pLocal=piece.m.worldToLocal(local.point.clone()),anchorFrame=active.matrixWorld.clone(),start=angle,
        view=camera.matrixWorld.clone(),lens=camera.projectionMatrix.clone(),home=active.parent;
      const xyz2=a=>new T.Vector3(a[0],-a[1],-a[2]);
      const matrixOf=f=>new T.Matrix4().makeBasis(xyz2(f.u),xyz2(f.v).negate(),xyz2(f.normal).negate())
        .setPosition(xyz2(f.center).multiplyScalar(SCALE).add(origin)).scale(new T.Vector3(SCALE,SCALE,SCALE)).premultiply(anchorFrame);
      function row(i){
        let raw=foldPoses.get(i);if(!raw){raw=core.pose(CROSS,i,'A');if(!raw?.ok||!raw.valid||!Array.isArray(raw.faces))return null;foldPoses.set(i,raw);}
        return pieces.map(p=>matrixOf(raw.faces.find(f=>f.id===p.id)));
      }
      const objIndex=pieces.indexOf(piece),projections=[],opticalOrigin=camera.getWorldPosition(new T.Vector3()),bounds=new T.Box3().makeEmpty();
      bounds.expandByPoint(opticalOrigin);
      for(let i=0;i<=90;i++){
        const matrices=row(i);if(!matrices)return null;
        const p=pLocal.clone().applyMatrix4(matrices[objIndex]),u=p.clone().project(camera),pos={i,p,matrices,
          x:rect.left+(u.x+1)*.5*rect.width,y:rect.top+(1-u.y)*.5*rect.height,z:u.z};
        if(![pos.x,pos.y,pos.z].every(Number.isFinite))return null;
        bounds.expandByPoint(p);projections.push(pos);
      }
      if(projections[start].p.distanceTo(local.point)>.00001)return null;
      const arc=[0];for(let i=1;i<=90;i++)arc[i]=arc[i-1]+Math.hypot(projections[i].x-projections[i-1].x,projections[i].y-projections[i-1].y);
      if(arc[90]<5)return null; // A hinge point with no measurable leverage is not a physical handle.
      // Detached query meshes use the original bevel geometry and material.
      // They test prospective self-occlusion without mutating what is drawn.
      const rigid=[],probes=[],activeInverse=anchorFrame.clone().invert(),localFrames=pieces.map(()=>({position:new T.Vector3(),quaternion:new T.Quaternion()})),workMat=new T.Matrix4(),scratchScale=new T.Vector3();
      for(let j=0;j<pieces.length;j++){
        const p=pieces[j],inv=p.h.matrixWorld.clone().invert();
        p.h.traverse(o=>{if(!o.isMesh||!visible(o)||!o.material?.visible||o.material.transparent||!o.material.depthWrite)return;
          const clone=new T.Mesh(o.geometry,o.material);clone.matrixAutoUpdate=false;probes.push(clone);
          rigid.push({j,clone,rel:inv.clone().multiply(o.matrixWorld),original:o});
        });
      }
      const slabProbe=rigid.find(z=>z.original===piece.m)?.clone;if(!slabProbe)return null;
      // The five flexures bend, not just rotate. Reuse the SAME neutral-axis
      // length solver with a detached CPU vertex buffer; never move the room
      // or allocate a GPU resource to answer a prospective grip query.
      const flex=foldBridges.map(b=>{
        const geom=new T.BufferGeometry(),vertices=new T.BufferAttribute(new Float32Array(b.count*3),3);
        geom.setIndex(b.index);geom.setAttribute('position',vertices);
        const clone=new T.Mesh(geom,b.mat);clone.matrixAutoUpdate=false;clone.matrixWorld.copy(anchorFrame);probes.push(clone);
        return {b,geom,vertices};
      });
      const fixed=[],box=new T.Box3();bounds.expandByScalar(.001);
      function roots(o){
        if(!o?.visible||o===active)return;
        if(o.isMesh&&o.geometry){
          const holder=o.isInstancedMesh?o:o.geometry;
          if(!holder.boundingBox)holder.computeBoundingBox?.();
          if(holder.boundingBox&&box.copy(holder.boundingBox).applyMatrix4(o.matrixWorld).intersectsBox(bounds))fixed.push(o);
        }
        for(const kid of o.children)roots(kid);
      }
      roots(scene);
      const vis=new Map();
      function exposed(i){
        if(vis.has(i))return vis.get(i);
        const q=projections[i];if(q.z<=-1||q.z>=1||!inside(q.x,q.y))return false;
        const depth=opticalOrigin.distanceTo(q.p);cast(q.x,q.y,depth+.00005);
        for(const r of rigid)r.clone.matrixWorld.multiplyMatrices(q.matrices[r.j],r.rel);
        for(let j=0;j<localFrames.length;j++)workMat.multiplyMatrices(activeInverse,q.matrices[j]).decompose(localFrames[j].position,localFrames[j].quaternion,scratchScale);
        for(const {b,geom,vertices} of flex){
          b.sculpt(localFrames[b.from],localFrames[b.to],vertices);
          geom.computeBoundingBox();geom.computeBoundingSphere();
        }
        const first=ray.intersectObjects(probes,false)[0];
        const yes=first?.object===slabProbe&&Math.abs(first.distance-depth)<.00005&&
          !ray.intersectObjects(fixed,false).some(h=>solid(h)&&h.distance<depth-.000025);
        vis.set(i,!!yes);return !!yes;
      }
      if(!exposed(start))return null;
      const dt=(p0,q)=>Math.hypot(p0.x-q.x,p0.y-q.y);
      const originPx={x,y};let accepted=start,last=originPx;
      function sample(px,py,currentAngle){
        if(!Number.isFinite(px)||!Number.isFinite(py)||!inside(px,py)||!active.visible||active.parent!==home||
           !active.matrixWorld.equals(anchorFrame)||!camera.matrixWorld.equals(view)||!camera.projectionMatrix.equals(lens)||
           currentAngle!==accepted||angle!==accepted)return null;
        const at={x:px,y:py},travel=dt(at,last);if(accepted===start&&dt(at,originPx)<1.25)return accepted;
        let best=accepted,miss=Infinity;
        for(let i=0;i<=90;i++){
          // Do not flip to a distant arm of a self-crossing projected curve
          // when the same few pixels are repeated or the camera is edge-on.
          if(Math.abs(arc[i]-arc[accepted])>2.35*travel+1.5)continue;
          const gap=dt(at,projections[i]);
          if(gap<miss-.002||(Math.abs(gap-miss)<=.002&&Math.abs(i-accepted)<Math.abs(best-accepted))){best=i;miss=gap;}
        }
        if(miss>Math.max(7,Math.min(16,rect.height*.018)))return null;
        const step=Math.sign(best-accepted);
        if(step)for(let i=accepted+step;;i+=step){
          if(!exposed(i))break;
          accepted=i;if(i===best)break;
        }
        last=at;return accepted;
      }
      return {id:piece.id,start,sample};
    }
    // The optical camera never moves the original Walker or changes Core
    // coordinates. Only a closed, legal six-face assembly may extend.
    function moveObservation(amount){
      if(!workState||mode!=='workshop'||!workState.analysis.valid||workState.angleDegrees!==90||
         !Number.isFinite(amount)||amount<0||amount>nearTravel)return false;
      nearAmount=amount;return workshopUpdate(workState);
    }
    function observationCenter(){
      return workFaces.reduce((v,p)=>v.add(p.m.getWorldPosition(new T.Vector3())),new T.Vector3()).multiplyScalar(1/6);
    }
    function createObservation(walker){
      if(!active.visible||!workshop.visible||!workState?.analysis?.valid||workState.angleDegrees!==90||!walker?.isPerspectiveCamera)return null;
      const eye=walker.clone(),orbit=walker.clone(),origin=walker,center=observationCenter();
      // Use the actual mapped closed center and the original mount's world
      // transform. A direction of (0,0,1) travels along the real rail.
      center.copy(observationCenter()).add(new T.Vector3(0,0,nearTravel).applyQuaternion(root.getWorldQuaternion(new T.Quaternion())));
      const mountQ=root.getWorldQuaternion(new T.Quaternion());
      let phase='extend',progress=0,yaw=0,pitch=0,route=[],returned=false,entryFrom=walker.clone(),returnFrom=null,amount=0;
      const R=.24,TAU=2*Math.PI,deg=Math.PI/180,clearance=.0232,
        checkBoxes=[],dir=new T.Vector3(),up=new T.Vector3(),point=new T.Vector3();
      function refreshBoxes(){
        workshop.updateWorldMatrix(true,true);checkBoxes.length=0;
        for(const o of [...railParts,railPad,collar,backing,...workFaces.map(x=>x.m)])
          checkBoxes.push(new T.Box3().setFromObject(o));
      }
      function direction(a,b,out=dir){return out.set(Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)).applyQuaternion(mountQ);}
      function safe(a,b){point.copy(center).addScaledVector(direction(a,b),R);return checkBoxes.every(box=>box.distanceToPoint(point)>=clearance);}
      function safeArc(a,b,c,d){
        const n=Math.max(1,Math.ceil(Math.max(Math.abs(c-a),Math.abs(d-b))/deg));
        for(let i=1;i<=n;i++)if(!safe(a+(c-a)*i/n,b+(d-b)*i/n))return false;return true;
      }
      function lens(view,rect){
        const w=Math.max(1,rect.width),h=Math.max(1,rect.height),dock=w<=340?100:w<680?Math.max(104,Math.min(176,.26*w)):312,
          free=Math.max(70,w-dock-16),px=free/2,radius=.105,half=radius/Math.sqrt(R*R-radius*radius),
          t=Math.max(.55,half*w/Math.max(18,free-16)*1.15/(w/h),half*1.18);
        view.aspect=w/h;view.fov=2*Math.atan(t)/deg;view.near=.015;view.far=origin.far;
        view.clearViewOffset();view.filmOffset=(1-2*px/w)*t*view.aspect*view.getFilmWidth();view.updateProjectionMatrix();
      }
      function orbital(rect,a=yaw,b=pitch){
        orbit.position.copy(center).addScaledVector(direction(a,b),R);
        up.set(-Math.sin(a)*Math.sin(b),Math.cos(b),-Math.cos(a)*Math.sin(b)).applyQuaternion(mountQ);
        orbit.up.copy(up);orbit.lookAt(center);lens(orbit,rect);orbit.updateMatrixWorld(true);return orbit;
      }
      const ease=x=>x*x*(3-2*x);
      function blend(a,b,u,rect){
        eye.position.lerpVectors(a.position,b.position,u);eye.quaternion.copy(a.quaternion).slerp(b.quaternion,u);eye.up.copy(a.up).lerp(b.up,u);
        eye.aspect=Math.max(1,rect.width)/Math.max(1,rect.height);eye.fov=a.fov+(b.fov-a.fov)*u;
        eye.near=a.near+(b.near-a.near)*u;eye.far=origin.far;eye.clearViewOffset();
        eye.filmOffset=(a.filmOffset||0)+((b.filmOffset||0)-(a.filmOffset||0))*u;
        eye.updateProjectionMatrix();eye.updateMatrixWorld(true);return eye;
      }
      const wrap=a=>((a%TAU)+TAU)%TAU;
      function getRoute(){
        // Return along a continuous collision-checked 5-degree lattice,
        // not by snapping a visitor from behind the model to the seat.
        const N=72,h=TAU/N,ind=(x,y)=>((x%N+N)%N)*N+(y%N+N)%N,coords=i=>[Math.floor(i/N)*h,(i%N)*h],
          norm=a=>a>Math.PI?a-TAU:a<-Math.PI?a+TAU:a,
          firstA=Math.round(wrap(yaw)/h),firstB=Math.round(wrap(pitch)/h),starts=[];
        for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
          const k=ind(firstA+i,firstB+j),[a,b]=coords(k),aa=yaw+norm(a-wrap(yaw)),bb=pitch+norm(b-wrap(pitch));
          if(safeArc(yaw,pitch,aa,bb))starts.push({k,a:aa,b:bb,score:Math.hypot(aa-yaw,bb-pitch)});
        }
        starts.sort((a,b)=>a.score-b.score);if(!starts.length)return null;
        const prev=new Map(),can=new Map(),queue=[];
        for(const q of starts)if(!prev.has(q.k)){prev.set(q.k,q);queue.push(q.k);}
        const permitted=k=>{if(!can.has(k)){const v=coords(k);can.set(k,safe(...v));}return can.get(k);};
        for(let p=0;p<queue.length&&!prev.has(0);p++){
          const i=queue[p],x=Math.floor(i/N),y=i%N,[a,b]=coords(i);
          for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
            const k=ind(x+dx,y+dy);if(prev.has(k)||!permitted(k)||!safeArc(a,b,a+dx*h,b+dy*h))continue;
            prev.set(k,{from:i});queue.push(k);
          }
        }
        if(!prev.has(0))return null;
        let k=0,chain=[];while(prev.get(k)?.from!==undefined){chain.push(k);k=prev.get(k).from;}
        const start=prev.get(k);let a=start.a,b=start.b;const out=[[a,b]];
        for(const i of chain.reverse()){const [x,y]=coords(i);a+=norm(x-wrap(a));b+=norm(y-wrap(b));out.push([a,b]);}
        return out;
      }
      function rotate(dx,dy){
        if(phase!=='ready'||!Number.isFinite(dx)||!Number.isFinite(dy))return false;
        const a=CLAMP(dx,-TAU,TAU),b=CLAMP(dy,-TAU,TAU),n=Math.max(1,Math.ceil(Math.max(Math.abs(a),Math.abs(b))/deg));let changed=false;
        for(let i=0;i<n;i++){
          const da=a/n,db=b/n;
          if(safeArc(yaw,pitch,yaw+da,pitch+db)){yaw=wrap(yaw+da);pitch=wrap(pitch+db);changed=true;}
          else if(safeArc(yaw,pitch,yaw+da,pitch)){yaw=wrap(yaw+da);changed=true;}
          else if(safeArc(yaw,pitch,yaw,pitch+db)){pitch=wrap(pitch+db);changed=true;}
          else break;
        }
        return changed;
      }
      function requestReturn(){
        if(returned||phase==='retract'||phase==='return-seat'||phase==='return-orbit')return true;
        if(phase==='extend'){phase='retract';return true;}
        if(phase==='approach'){returnFrom=eye.clone();phase='return-seat';progress=0;return true;}
        const path=getRoute();if(!path)return false;route=path;phase='return-orbit';return true;
      }
      function frame(dt,rect){
        if(returned)return {view:origin,ready:false,done:true};
        dt=CLAMP(Number.isFinite(dt)?dt:0,0,.12);
        if(phase==='extend'){
          progress=Math.min(1,progress+dt/.58);amount=nearTravel*ease(progress);moveObservation(amount);eye.copy(origin);
          if(progress===1){refreshBoxes();phase='approach';progress=0;entryFrom=origin.clone();}
        }else if(phase==='approach'){
          progress=Math.min(1,progress+dt/.7);blend(entryFrom,orbital(rect),ease(progress),rect);if(progress===1)phase='ready';
        }else if(phase==='ready'){
          eye.copy(orbital(rect));
        }else if(phase==='return-orbit'){
          let budget=dt*4.2;
          while(route.length&&budget>0){const [a,b]=route[0],d=Math.hypot(a-yaw,b-pitch);
            if(d<1e-9){route.shift();continue;}const take=Math.min(d,budget),u=take/d;yaw+=(a-yaw)*u;pitch+=(b-pitch)*u;budget-=take;if(u===1)route.shift();}
          eye.copy(orbital(rect));if(!route.length){phase='return-seat';progress=0;returnFrom=eye.clone();}
        }else if(phase==='return-seat'){
          progress=Math.min(1,progress+dt/.7);blend(returnFrom,origin,ease(progress),rect);
          if(progress===1){phase='retract';progress=amount/nearTravel;}
        }else if(phase==='retract'){
          progress=Math.max(0,progress-dt/.58);amount=nearTravel*ease(progress);moveObservation(amount);eye.copy(origin);
          if(progress===0){returned=true;moveObservation(0);}
        }
        eye.updateMatrixWorld(true);return {view:eye,ready:phase==='ready',done:returned};
      }
      function cancel(){returned=true;moveObservation(0);}
      return {eye,frame,rotate,requestReturn,cancel,ready:()=>phase==='ready'&&!returned,phase:()=>phase};
    }
    function deactivate(){if(nearAmount){nearAmount=0;if(workState)workshopUpdate(workState);}clearWorkshopPreview();expose(false);}
    function destroy(){deactivate();for(const [o,old] of props){o.castShadow=old.cast;if(old.keep===undefined)delete o.userData.keepInstanceTransform;else o.userData.keepInstanceTransform=old.keep;}
      active.removeFromParent();anchor.removeFromParent();for(const x of keepSet)x.dispose();}
    // Half-degree slab sweep padded 2.7 mm in every direction. The distal F
    // bound is SCALE*(1+2*hypot(.5,FACE_Z)) metres/radian, i.e. at most
    // ~2.54 mm between a sample and any adjacent unsampled angle, with the
    // original label-plane offset included. Other faces have fewer turns.
    const sweep=Object.freeze({minX:-.7257,maxX:.1497,minZ:-.0538,maxZ:.4682,minY:.7723,maxY:1.9377});
    expose(false);
    return {root,active,anchor,pickables:hoverable,planFold,pickWorkshop,previewWorkshop,clearWorkshopPreview,update,deactivate,destroy,sweep,createObservation,
      getWorldAnchor:()=>anchor.getWorldPosition(new T.Vector3()),
      view:()=>mode==='workshop'?({mode,angle:workState?.angleDegrees,pose:workState?.pose,faces:workFaces.map(x=>x.m),cells:cells.slice(),workshop,extension,holder}):({angle,pose,faces:pieces.map(x=>x.m),leftPassive:passive.slice(),mountedA:A})};
}
g.ScienceLiveCubeStage=Object.freeze({build});
})(globalThis);
