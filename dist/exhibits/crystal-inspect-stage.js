/* Optional 3D instrument for the free workshop. All markers are schematic, not chemical bonds. */
(function (root, make) {
  const api = make();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CrystalInspectStage = api;
})(globalThis, function () {
  'use strict';
  const rigs = new WeakMap(), sectionSegments=48, shellTint={Cl:0x318f78,Na:0xc87531,X:0x6e83c1};
  const axisIndex = a => ({x:0,y:1,z:2})[a];
  function sliceSpec(mode, scale) {
    const axis=axisIndex(mode?.axis), plane=mode?.plane, keep=mode?.keep;
    if (axis == null || !Number.isFinite(plane) || plane<-.5 || plane>.5 || !(scale>0) ||
      !['low','high'].includes(keep)) return null;
    const sign=keep==='low'?-1:1, direction=[0,0,0], point=[0,0,0];
    direction[axis]=sign;point[axis]=plane*scale;
    return {axis, plane:plane*scale, normal:direction, constant:-sign*point[axis], point};
  }
  function sectionRadius(radius, distance) {
    if (!Number.isFinite(radius)||!Number.isFinite(distance)||radius<=0||Math.abs(distance)>=radius) return 0;
    return Math.sqrt(Math.max(0,(radius-distance)*(radius+distance)));
  }
  function clear({renderer,inspectionRig,atomNodes=[]}) {
    const old=rigs.get(inspectionRig);
    if (!old) return;
    for (const n of atomNodes) {
      n.g.visible=true;
      const source=old.original.get(n.shell);
      if(source)Object.assign(n.shell,source);
    }
    for (const owned of old.owned) owned.dispose?.();
    inspectionRig.clear();
    if(renderer)renderer.localClippingEnabled=false;
    rigs.delete(inspectionRig);
  }
  function update(ctx) {
    const {T,renderer,inspectionRig,atomNodes,q,mode,scale,palette,ballScale}=ctx;
    const size=Number.isFinite(ballScale)?Math.max(.7,Math.min(1.3,ballScale)):1;
    if (!mode || !['slice','coord','pair'].includes(mode.mode)){clear(ctx);return;}
    const spec=mode.mode==='slice'?sliceSpec(mode,scale):null;
    // Slice alone requires the standalone renderer clipping owner. Local
    // coordination and distance markers contain real geometry, not planes.
    if(mode.mode==='slice'&&(!spec||!renderer)){clear(ctx);return;}
    // A frozen view-state is normally reused across camera turns. Rebuild only for
    // actual geometry or control changes; never rebuild on a drag frame.
    const signature=JSON.stringify([q.structure,q.a,mode,palette,size,atomNodes.map(n=>[n.g.id,n.g.userData.radius])]);
    if(rigs.get(inspectionRig)?.key===signature)return rigs.get(inspectionRig).contribution;
    clear(ctx);
    const owned=new Set(), original=new Map(), track=x=>(owned.add(x),x);
    rigs.set(inspectionRig,{key:signature,owned,original});
    const V=v=>new T.Vector3(...v),remember=mesh=>original.set(mesh,{material:mesh.material,geometry:mesh.geometry});
    if(mode.mode==='pair'){
      // Measurement (not a chemical bond). Coordinates below are in units of a;
      // the actual rail/indices are spaced in nm, and all geometry is depth tested.
      const fitPoints=[],result={fitPoints},tool=new T.Group();tool.name='center-distance-instrument';inspectionRig.add(tool);
      rigs.get(inspectionRig).contribution=result;
      if(!mode.a)return result;
      const A=V(mode.a.position),B=mode.b?V(mode.b.position):null,
        axisY=new T.Vector3(0,1,0),v3=(x,y,z)=>new T.Vector3(x,y,z);
      const soft=hex=>track(new T.MeshStandardMaterial({color:hex,roughness:.60,metalness:.13})),
        metal=soft(0x5b696a),enamel=soft(0xeddfba),aInk=soft(0x08745e),bInk=soft(0x9f4c29),ticks=soft(0x344746);
      const cylinder=track(new T.CylinderGeometry(1,1,1,16)),pickHalo=track(new T.TorusGeometry(1,.043,8,48));
      function rod(name,from,to,r,mat){
        const dv=to.clone().sub(from),len=dv.length();if(!(len>1e-8))return null;
        const mesh=new T.Mesh(cylinder,mat);mesh.name=name;mesh.position.copy(from).lerp(to,.5).multiplyScalar(scale);
        mesh.quaternion.setFromUnitVectors(axisY,dv.multiplyScalar(1/len));mesh.scale.set(r*scale,len*scale,r*scale);tool.add(mesh);return mesh;
      }
      const sites=atomNodes.map(k=>({site:k.g.userData.primarySiteId,p:V(k.position).multiplyScalar(1/scale),r:k.g.userData.radius/scale}));
      const actual=(id,p)=>sites.find(s=>s.site===id&&s.p.distanceToSquared(p)<1e-14);
      function hoop(point,s,side,material){
        const target=actual(s.id,point);if(!target)return;
        // Orthogonal slim collars mark the unchanged solid; both are on the real site.
        for(let i=0;i<2;i++){const g=new T.Mesh(pickHalo,material);g.name='center-collar-'+side+'-'+i;
          g.position.copy(point).multiplyScalar(scale);g.scale.setScalar((target.r+.008)*scale);
          if(i)g.rotation.y=Math.PI*.5;g.userData={primarySiteId:s.id,reference:true,side};tool.add(g);}
        fitPoints.push({p:point.toArray(),r:target.r+.018});return target;
      }
      const sA=hoop(A,mode.a,'A',aInk);if(!B||!mode.b||!mode.measurement?.ok||!sA)return result;
      const sB=hoop(B,mode.b,'B',bInk);if(!sB)return result;
      const along=B.clone().sub(A),L=along.length();if(!(L>0))return result;along.multiplyScalar(1/L);
      const ups=[v3(0,1,0),v3(0,0,1),v3(1,0,0)].sort((a,b)=>Math.abs(a.dot(along))-Math.abs(b.dot(along)));
      const basis=along.clone().cross(ups[0]).normalize(),across=along.clone().cross(basis),defV=v3(-.53,.39,.76).normalize();
      // All segment endpoints are fixed for one candidate direction. Reuse
      // their original vector arithmetic across sites; keep projection and
      // depth-score operation order unchanged (including Math.hypot).
      const segment=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
        return {a,dx,dy,dz,den:dx*dx+dy*dy+dz*dz};};
      const proj=(p,seg)=>{const {a,dx,dy,dz,den}=seg,
        u=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy+(p.z-a.z)*dz)/den));
        return Math.hypot(p.x-a.x-u*dx,p.y-a.y-u*dy,p.z-a.z-u*dz);};
      // A projection exactly along AB is genuinely end-on. Otherwise prefer
      // a visibly offset dimension line in both front and normal teaching views.
      const screenNormals=[v3(0,0,1),defV].map(view=>{
        const k=view.clone().cross(along);return k.length()>.1?k.normalize():null;
      });let best=null;
      for(let i=0;i<64;i++){
        const theta=i*Math.PI/32,n=basis.clone().multiplyScalar(Math.cos(theta)).addScaledVector(across,Math.sin(theta));
        // Put the graduated beam outside every displayed sphere, even in the
        // repeated block or under the teacher's maximum display radius.
        let support=-Infinity;for(const s of sites)support=Math.max(support,n.dot(s.p)+s.r);
        const reach=Math.max(.29,support+.062-A.dot(n)),
          ra=A.clone().addScaledVector(n,reach),rb=B.clone().addScaledVector(n,reach);
        const beamSegment=segment(ra,rb),armA=segment(A,ra),armB=segment(B,rb),
          sightSegments=[.2,.5,.8].map(k=>{const p=ra.clone().lerp(rb,k);return segment(p,p.clone().addScaledVector(defV,5));});
        let gap=Infinity,mask=0;
        for(const s of sites){
          gap=Math.min(gap,proj(s.p,beamSegment)-s.r-.027);
          if(s!==sA)gap=Math.min(gap,proj(s.p,armA)-s.r-.012);
          if(s!==sB)gap=Math.min(gap,proj(s.p,armB)-s.r-.012);
          for(const ray of sightSegments){const p=ray.a;
            if((s.p.x-p.x)*defV.x+(s.p.y-p.y)*defV.y+(s.p.z-p.z)*defV.z>0&&proj(s.p,ray)<s.r*.88)mask++;}
        }
        const frontGap=screenNormals[0]?Math.abs(reach*n.dot(screenNormals[0])):1,
          orbitGap=screenNormals[1]?Math.abs(reach*n.dot(screenNormals[1])):1,
          cost=(gap<.008?(1+.008-gap)*40:0)+reach+.18*Math.abs(n.z)+.055*mask-.075*n.y-.065*n.dot(defV)
            +8*Math.max(0,.29-frontGap)+5*Math.max(0,.23-orbitGap);
        if(!best||cost<best.cost)best={cost,gap,n,ra,rb,reach};
      }
      const {n,ra,rb}=best;
      const from=(p,v,k)=>p.clone().addScaledVector(v,k);
      // In a neighbor block a teaching witness may overlap an unrelated site.
      // Trim just that witness to each actual shell; never draw through or remove ions.
      function arm(pos,tip,s,tag,color){
        const len=pos.distanceTo(tip),blocked=[];
        for(const other of sites){
          if(other===s)continue;const delta=other.p.clone().sub(pos),t=delta.dot(n),perp=delta.lengthSq()-t*t,rad=other.r+.015;
          if(perp<rad*rad){const g=Math.sqrt(Math.max(0,rad*rad-perp));if(t+g>s.r&&t-g<len)blocked.push([Math.max(s.r,t-g),Math.min(len,t+g)]);}
        }
        blocked.sort((x,y)=>x[0]-y[0]);let walk=s.r;
        const emit=(a,b)=>{if(b>a+.0004)rod('reference-arm-'+tag,from(pos,n,a),from(pos,n,b),.010,metal);};
        for(const [l,r]of blocked){emit(walk,l);walk=Math.max(walk,r);}emit(walk,len);
        // A narrow nonworking saddle meets the marker shell (its center is never moved).
        rod('shell-contact-'+tag,from(pos,n,s.r-.0004),from(pos,n,s.r+.026),.024,color);
      }
      arm(A,ra,sA,'A',aInk);arm(B,rb,sB,'B',bInk);
      const beam=rod('calibrated-center-rail',ra,rb,.021,enamel);
      beam.userData={fromSite:mode.a.id,toSite:mode.b.id,measuredNm:mode.measurement.distanceNm,referenceIsCenters:true,notABond:true};
      const metric=a=>from(ra,along,a);
      for(let i=1;i*.05<mode.measurement.distanceNm-1e-10;i++){
        const u=i*.05/q.a,thick=(i%2?.0055:.010)*.5,r=i%2?.029:.036;
        const m=rod(i%2?'ruler-half-tenth':'ruler-tenth',metric(u-thick),metric(u+thick),r,ticks);
        m.userData={offsetNm:i*.05};
      }
      // Actual two-faced enamel plates, with rounded milled edges. Their
      // projected support/clearance is solved in the two real ruler axes.
      // No label is screen-space, and neither index nor measurement moves.
      const labelSize=1.40,hw=.092*labelSize/2,hh=.104*labelSize/2,
        thickness=.018,round=.018,bevel=.003,strokeRadius=.0048*labelSize,
        strokeZ=thickness/2+.0055,outerZ=strokeZ+strokeRadius+.002;
      const profile=new T.Shape();
      profile.moveTo(-hw+round,-hh);profile.lineTo(hw-round,-hh);profile.quadraticCurveTo(hw,-hh,hw,-hh+round);
      profile.lineTo(hw,hh-round);profile.quadraticCurveTo(hw,hh,hw-round,hh);
      profile.lineTo(-hw+round,hh);profile.quadraticCurveTo(-hw,hh,-hw,hh-round);
      profile.lineTo(-hw,-hh+round);profile.quadraticCurveTo(-hw,-hh,-hw+round,-hh);
      profile.closePath();
      const flagGeometry=track(new T.ExtrudeGeometry(profile,{depth:thickness,steps:1,curveSegments:4,
        bevelEnabled:true,bevelSize:bevel,bevelThickness:.002,bevelSegments:2}));
      flagGeometry.translate(0,0,-thickness/2);flagGeometry.scale(scale,scale,scale);
      const flagRadius=Math.hypot(hw+bevel,hh+bevel,outerZ)+.004; 
      // Keep the old compact teaching envelope. Move only a small physical
      // support when the larger plate would newly cover a primary-site centre
      // in the original teaching views; do not follow the active camera.
      function seatCompactFlag(p,sign,out,front,right,up){
        const oldCenter=from(from(p,along,sign*.095),n,.050),side=along.clone().cross(n);
        const look=[v3(0,0,1),v3(0,0,-1),defV],probes=[];
        function covers(center,site,view,w,h,z){
          const dot=view.dot(front);if(Math.abs(dot)<1e-5)return false;
          const t=center.clone().sub(site.p).dot(front)/dot;
          if(t<=site.r)return false;
          const hit=site.p.clone().addScaledVector(view,t).sub(center);
          return Math.abs(hit.dot(right))<=w+z*Math.abs(view.dot(right)/dot)&&
            Math.abs(hit.dot(up))<=h+z*Math.abs(view.dot(up)/dot);
        }
        for(const site of sites)if(site.site)for(const view of look)
          if(!covers(oldCenter,site,view,.046,.052,.014))probes.push([site,view]);
        let best=null;
        for(const lift of [.050,.060,.070,.075,.085])for(const edge of [0,-.012,.012,-.024,.024]){
          const c=from(from(from(p,along,sign*out),n,lift),side,edge);
          let added=0;for(const [site,view]of probes)if(covers(c,site,view,hw+bevel,hh+bevel,outerZ))added++;
          const cost=added*100+(lift-.050)+Math.abs(edge);
          if(!best||cost<best.cost)best={cost,c};
        }
        return best.c;
      }
      for(const [p,tag,mat,s]of[[ra,'A',aInk,mode.a],[rb,'B',bInk,mode.b]]){
        const cap=rod('ruler-index-'+tag,from(p,along,-.009),from(p,along,.009),.038,mat);cap.userData={endpointSiteId:s.id};
        // Blind-usable non-color cue: one or two ribs on each endpoint crown.
        const normal=n,side=along.clone().cross(normal),crown=from(p,normal,.046);
        rod('ruler-crown-'+tag,p,crown,.017,mat);
        for(let i=0;i<(tag==='A'?1:2);i++){const pos=from(crown,normal,.018*i);rod('index-rib-'+tag,from(pos,side,-.043),from(pos,side,.043),.008,mat);}
        // A/B are fixed, solid index flags in the same world as the instrument.
        // White plaque and actual dark enamel strokes (no always-on-top text).
        const front=v3(-.22,.2,1).normalize(),right=axisY.clone().cross(front).normalize(),up=front.clone().cross(right);
        const envelope=v=>Math.abs(right.dot(v))*(hw+bevel)+Math.abs(up.dot(v))*(hh+bevel)+Math.abs(front.dot(v))*outerZ;
        // Entire flag and raised ink remain outside the ruler's endpoint
        // and the same plane which already clears every displayed sphere.
        const center=seatCompactFlag(p,tag==='A'?-1:1,Math.max(.095,envelope(along)+.025),front,right,up),
          pt=(x,y,z)=>center.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(front,z);
        // Join the stem to a real flat edge, recessed just inside that edge.
        // A stem passing through the plate center would cover the reverse ink.
        const v=p.clone().sub(center),x=v.dot(right),y=v.dot(up),
          q=(a,l,h)=>Math.max(l,Math.min(h,a));
        const seat=Math.abs(x)/hw>=Math.abs(y)/hh
          ?pt((x<0?-1:1)*(hw-.004),q(y*(hw/Math.max(Math.abs(x),1e-8)),-hh+round,hh-round),0)
          :pt(q(x*(hh/Math.max(Math.abs(y),1e-8)),-hw+round,hw-round),(y<0?-1:1)*(hh-.004),0);
        rod('index-flag-stem-'+tag,p,seat,.012,metal);
        const flag=new T.Mesh(flagGeometry,enamel);flag.name='index-flag-'+tag;
        flag.position.copy(center).multiplyScalar(scale);flag.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,front));tool.add(flag);
        const strokes=tag==='A'?[[[-.027,-.033],[0,.033],[.027,-.033]],[[-.015,-.006],[.015,-.006]]]:
          [[[-.022,-.032],[-.022,.032],[.003,.032],[.022,.022],[.022,.012],[.006,0],[-.022,0]],[[.006,0],[.025,-.009],[.025,-.022],[.01,-.032],[-.022,-.032]]];
        for(const stroke of strokes)for(let j=1;j<stroke.length;j++){
          const at=([x,y],z)=>pt(x*labelSize,y*labelSize,z);
          rod('index-letter-'+tag,at(stroke[j-1],strokeZ),at(stroke[j],strokeZ),strokeRadius,mat);
          // Both fixed plaque faces identify this same endpoint. Reflect the
          // glyph across the plaque's vertical axis, not through the ink:
          // B reads as B from the reverse observation, never a mirrored B.
          const [x0,y0]=stroke[j-1],[x1,y1]=stroke[j];
          rod('index-letter-'+tag+'-rear',at([-x0,y0],-strokeZ),at([-x1,y1],-strokeZ),strokeRadius,mat);
        }
        fitPoints.push({p:p.toArray(),r:.12},{p:center.toArray(),r:flagRadius});
      }
      tool.userData={minimumChosenGapOverA:best.gap,referenceScope:'displayed-cell-only',scaleNmPerModelUnit:q.a/scale};
      return result;
    }
    if (spec) {
      renderer.localClippingEnabled=true;
      const {axis,plane,normal,constant,point}=spec;
      const N=V(normal),cut=new T.Plane(N,constant), surface=track(new T.CircleGeometry(1,sectionSegments));
      const materials=new Map(), faces=new Map(),partialShells=new Map(),counted=new Set(mode.countedCenterIds??[]);
      let centerStamp;
      function stamp(){
        if(centerStamp)return centerStamp;
        // A small crosshair printed on the real face, not another ion or
        // a layer facing the camera. It receives the same natural occlusion.
        const c=new T.Shape(),d=.365,b=.066;
        c.moveTo(-b,-d);
        for(const [x,y] of [[b,-d],[b,-b],[d,-b],[d,b],[b,b],[b,d],[-b,d],[-b,b],[-d,b],[-d,-b],[-b,-b]])c.lineTo(x,y);
        c.closePath();
        centerStamp={geometry:track(new T.ShapeGeometry(c)),material:track(new T.MeshBasicMaterial({
          color:0x29434a,side:T.FrontSide,depthTest:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-5,polygonOffsetUnits:-5
        }))};
        return centerStamp;
      }
      const central=new T.Vector3(0,0,1),outward=N.clone().negate(),
        sectionRotation=new T.Quaternion().setFromUnitVectors(central,outward);
      for(const n of atomNodes){
        const delta=n.position[axis]-plane,radius=n.g.userData.radius??n.radius;
        if(delta*normal[axis] < -radius){n.g.visible=false;continue;}
        const material=n.shell.material;
        if(!materials.has(material)){
          const clone=track(material.clone());clone.clippingPlanes=[cut];clone.clipShadows=true;
          materials.set(material,clone);
        }
        remember(n.shell);n.shell.material=materials.get(material);
        const r=sectionRadius(radius,delta);
        if(r>1e-5 && !n.marker){
          if(!n.cap){
            // Cut the display mesh at the same latitude and azimuth samples as
            // the analytic cap. Clipping an old, already faceted sphere leaves
            // an oversize, visibly unseated disc for almost-tangent slices.
            const cos=-delta*normal[axis]/radius;
            if(!partialShells.has(cos)){
              const theta=Math.acos(Math.max(-1,Math.min(1,cos))),
                shell=track(new T.SphereGeometry(1,sectionSegments,Math.max(4,Math.ceil(28*theta/Math.PI)),
                  0,Math.PI*2,0,theta));
              shell.rotateX(-Math.PI/2).applyQuaternion(sectionRotation);
              partialShells.set(cos,shell);
            }
            n.shell.geometry=partialShells.get(cos);
          }
          if(!faces.has(material)){
            faces.set(material,track(new T.MeshStandardMaterial({color:material.color.clone().lerp(new T.Color(0xffffff),.16),
              roughness:.7,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})));
          }
          const c=new T.Mesh(surface,faces.get(material));
          c.name='slice-face';c.position.fromArray(n.position);c.position.setComponent(axis,plane);
          c.quaternion.copy(sectionRotation);c.scale.set(r,r,1);
          c.userData={modelSection:true,axis:mode.axis,site:n.g.userData.id,distance:delta,sectionRadius:r};
          if(n.g.userData.reference&&counted.has(n.g.userData.id)){
            const style=stamp(),mark=new T.Mesh(style.geometry,style.material);
            mark.name='slice-counted-center-mark';mark.renderOrder=2;mark.rotation.z=Math.PI/4;mark.scale.setScalar(1.2);
            mark.userData={exactModelCenter:true,site:n.g.userData.id};
            c.add(mark);
          }
          inspectionRig.add(c);
        }
      }
      const frame=track(new T.PlaneGeometry(scale,scale));
      const wash=track(new T.MeshBasicMaterial({color:0x6c51aa,transparent:true,opacity:.068,side:T.DoubleSide,depthWrite:false}));
      const glass=new T.Mesh(frame,wash);glass.position.fromArray(point);glass.quaternion.setFromUnitVectors(central,N);
      glass.name='slice-plane';glass.renderOrder=1;inspectionRig.add(glass);
      const edge=track(new T.EdgesGeometry(frame)),guide=track(new T.LineBasicMaterial({color:0x7853a7,transparent:true,opacity:.92}));
      const ring=new T.LineSegments(edge,guide);
      ring.name='slice-outline'; ring.position.copy(glass.position);ring.quaternion.copy(glass.quaternion);inspectionRig.add(ring);
      // Four colored grips belong to the model's cutting guide, never to the lattice.
      const gripShape=track(new T.BoxGeometry(.125*scale,.044*scale,.037*scale)),ribShape=track(new T.BoxGeometry(.009*scale,.032*scale,.006*scale));
      // At 130% display radius, a grip sitting directly on the frame edge
      // intersects the Cl cut disc. Move it radially outward in the plane;
      // a narrow tang seats it on the original square without entering any
      // permitted sphere (including the neighboring 2×2×2 lattice).
      const gripOffset=.14, tangShape=track(new T.BoxGeometry(.036*scale,gripOffset*scale,.025*scale));
      const violet=track(new T.MeshStandardMaterial({color:0x684b98,roughness:.48})),ribInk=track(new T.MeshStandardMaterial({color:0xd4c7e8,roughness:.58}));
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2,g=new T.Mesh(gripShape,violet);
        g.name='slice-frame-grip';g.userData.sliceGrip=true;g.rotation.z=a;
        g.position.set((.24*Math.cos(a)-(.5+gripOffset)*Math.sin(a))*scale,(.24*Math.sin(a)+(.5+gripOffset)*Math.cos(a))*scale,0);ring.add(g);
        const tang=new T.Mesh(tangShape,violet);tang.name='slice-frame-grip-tang';tang.userData.sliceGrip=true;
        tang.position.y=-gripOffset*scale/2;g.add(tang);
        for(const side of [-1,1])for(const x of [-.027,0,.027]){const rib=new T.Mesh(ribShape,ribInk);rib.name='slice-grip-rib';rib.userData.sliceGrip=true;rib.position.set(x*scale,0,side*.020*scale);g.add(rib);}
      }
      return;
    }
    if(!mode.center?.position || !Array.isArray(mode.nearest))return;
    // Dim the context rather than making it translucent: it still occludes properly.
    const active=new Set([mode.center,...mode.nearest].map(site=>site.position.join(',')));
    const dim=new Map();
    for (const n of atomNodes) {
      if (active.has(n.site?.position?.join(','))){n.g.visible=false;continue;}
      const material=n.shell.material;
      if(!dim.has(material)){
        const base=track(material.clone());base.color.lerp(new T.Color(0xd9e5e4),.80);base.roughness=.9;dim.set(material,base);
      }
      remember(n.shell);n.shell.material=dim.get(material);
    }
    const sphere=track(new T.SphereGeometry(1,36,24)), cylinder=track(new T.CylinderGeometry(1,1,1,14));
    const linkMat=track(new T.MeshStandardMaterial({color:0x355873,roughness:.47,metalness:.06}));
    const center=V(mode.center.position).multiplyScalar(scale),vertical=new T.Vector3(0,1,0);
    const named=[mode.center,...mode.nearest], by=new Map();
    named.forEach((entry,i)=>{
      const p=V(entry.position).multiplyScalar(scale);
      const color=palette?.[entry.element]??shellTint[entry.element]??shellTint.X;
      if(!by.has(color))by.set(color,track(new T.MeshStandardMaterial({color,roughness:.32,metalness:.04})));
      const bead=new T.Mesh(sphere,by.get(color));bead.position.copy(p);
      // Teacher styling affects these markers, not the guide endpoints or lattice.
      const rr=(entry.element==='Cl'?.107:entry.element==='Na'?.077:.091)*(i?1:1.08)*scale*size;
      bead.scale.setScalar(rr);bead.name=i?'coordination-neighbor':'coordination-center';
      bead.userData={analysisMarker:true,site:entry.id,primarySiteId:entry.primarySiteId,element:entry.element};inspectionRig.add(bead);
      if(!i)return;
      const dir=p.clone().sub(center),ln=dir.length();if(ln<=1e-8)return;
      const link=new T.Mesh(cylinder,linkMat);
      link.name='nearest-neighbor-guide';link.position.copy(p).lerp(center,.5);
      link.quaternion.setFromUnitVectors(vertical,dir.normalize());link.scale.set(.015*scale,ln,.015*scale);
      inspectionRig.add(link);
    });
  }
  function bounds(mode) {
    if(mode?.mode!=='coord'||!mode.center?.position||!Array.isArray(mode.nearest))return [];
    return [mode.center,...mode.nearest].map(s=>({p:s.position,r:.143}));
  }
  return Object.freeze({update,clear,sliceSpec,sectionRadius,bounds});
});
