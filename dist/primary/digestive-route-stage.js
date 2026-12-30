/* A virtual anatomy cutaway. The teaching marker follows only the anatomical model's sampled route. */
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(root);
  else root.DigestiveRouteStage=build(root);
})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  const FRONT=Object.freeze({yaw:349,pitch:8});
  const STEP=.57, DRAG=5;
  const RAD=Math.PI/180,TAU=2*Math.PI;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), wrap=v=>((v%360)+360)%360;
  const phase=v=>wrap(v+180)-180;
  const pt=a=>Array.isArray(a)&&a.length>=3&&a.slice(0,3).every(Number.isFinite);
  const finite=(n,f)=>Number.isFinite(n)?n:f;
  const palette={mouth:0xb8806e,esophagus:0xc18b7e,stomach:0xc98a70,small:0xd3a083,large:0xa9829d,rectum:0xb5839c,
    liver:0xae6756,pancreas:0xdca65a};
  function supported(model){
    return Array.isArray(model?.organs)&&model.organs.length>0&&Array.isArray(model.helpers)
      &&model.organs.every(o=>typeof o.id==='string'&&Number.isFinite(o.radius)&&o.radius>0&&Array.isArray(o.points)
        &&o.points.length>=2&&o.points.every(pt))&&model.helpers.every(o=>typeof o.id==='string'&&pt(o.center)&&pt(o.size)&&o.size.every(x=>x>0));
  }

  function geometry(T,host,model,native=false){
    const bag=new Set(), choices=new Map(), targets=[], pickSurfaces=[];
    const front=new T.Vector3(0,0,1);
    const V=x=>new T.Vector3(...x);
    function G(n,p,v){const o=new T.Group();o.name=n;if(v)o.position.set(...v);p.add(o);return o;}
    function mat(c,a={}){
      const o=new T.MeshStandardMaterial({color:c,roughness:.48,metalness:.04,...a});bag.add(o);return o;
    }
    function basic(c,a={}){
      const o=new T.MeshBasicMaterial({color:c,toneMapped:false,...a});bag.add(o);return o;
    }
    function mesh(n,p,g,m,v){
      const o=new T.Mesh(g,m);o.name=n;if(v)o.position.set(...v);p.add(o);bag.add(g);return o;
    }
    function bulb(p,n,vec,scale,m){
      const g=mesh(n,p,new T.SphereGeometry(1,27,20),m,vec);g.scale.set(...scale);return g;
    }
    const exhibit=G('digestive-teaching-model',host),
      backdrop=G('digestive-body-reference',exhibit),
      routeRig=G('digestive-route-organs',exhibit),
      accessory=G('digestive-helper-organs',exhibit);
    const tissueBounds=new T.Box3();
    const cutMaterials=[],helperMaterials=[],helperBodies=new Map();
    const outlineMat=mat(0xa5b9ad,{roughness:.54,metalness:.14,transparent:true,opacity:.54,depthWrite:false});
    const torsoMat=basic(0xe3ebda,{transparent:true,opacity:.29,depthWrite:false,side:T.DoubleSide});
    const platformMat=mat(0xece3ca,{roughness:.62,metalness:.07}),
      frameMat=mat(0x9ab2a0,{roughness:.46,metalness:.28});
    function selectMesh(o,id){
      o.userData.organId=id;
      targets.push(o);pickSurfaces.push(o);
    }
    // Reserve space around the actual transverse-colon centerline when sculpting the
    // wide stomach flank. Prevent visual union of two physically distinct routes.
    const colon=model.organs.find(o=>o.id==='large'),rectum=model.organs.find(o=>o.id==='rectum');
    const avoid=colon?colon.points.slice(1).map((b,i)=>{
      const a=colon.points[i];return {a,b,dx:b[0]-a[0],dy:b[1]-a[1],dz:b[2]-a[2]};
    }):[];
    const guard=(colon?.radius||0)*1.052+.012;
    const guard2=guard*guard;
    // The pancreas retains its Core centre and its sculpted mesh, within this envelope.
    // Reserve a local posterior gap as part of the stomach surface itself, not transparency.
    const pancreas=model.helpers.find(o=>o.id==='pancreas');
    const pancreasClearance=.010;
    const pancreasBounds=pancreas?{at:V(pancreas.center),r:V(pancreas.size).addScalar(pancreasClearance)}:null;
    function pointTo(ax,ay,az,bx,by,bz,dx,dy,dz){
      const ux=ax-bx,uy=ay-by,uz=az-bz,ll=dx*dx+dy*dy+dz*dz;
      const u=ll>1e-18?clamp((ux*dx+uy*dy+uz*dz)/ll,0,1):0;
      return (ux-u*dx)**2+(uy-u*dy)**2+(uz-u*dz)**2;
    }
    function occupied(center,d,step){
      const ux=d.x*step,uy=d.y*step,uz=d.z*step;
      const u2=ux*ux+uy*uy+uz*uz,cx=center.x,cy=center.y,cz=center.z;
      if(pancreasBounds){
        const {at,r}=pancreasBounds;
        const e=(cx-at.x)/r.x,f=(cy-at.y)/r.y,g=(cz-at.z)/r.z,
          dx=ux/r.x,dy=uy/r.y,dz=uz/r.z;
        const d2=dx*dx+dy*dy+dz*dz;
        const along=d2>1e-18?clamp(-(e*dx+f*dy+g*dz)/d2,0,1):0;
        if((e+along*dx)**2+(f+along*dy)**2+(g+along*dz)**2<1)return true;
      }
      for(const q of avoid){
        const ax=q.a[0],ay=q.a[1],az=q.a[2],bx=q.b[0],by=q.b[1],bz=q.b[2],vx=q.dx,vy=q.dy,vz=q.dz;
        if(cx+Math.min(0,ux)>Math.max(ax,bx)+guard||cx+Math.max(0,ux)<Math.min(ax,bx)-guard||
           cy+Math.min(0,uy)>Math.max(ay,by)+guard||cy+Math.max(0,uy)<Math.min(ay,by)-guard||
           cz+Math.min(0,uz)>Math.max(az,bz)+guard||cz+Math.max(0,uz)<Math.min(az,bz)-guard)continue;
        let best=Math.min(pointTo(cx,cy,cz,ax,ay,az,vx,vy,vz),pointTo(cx+ux,cy+uy,cz+uz,ax,ay,az,vx,vy,vz),
          pointTo(ax,ay,az,cx,cy,cz,ux,uy,uz),pointTo(bx,by,bz,cx,cy,cz,ux,uy,uz));
        const xy=ux*vx+uy*vy+uz*vz,v2=vx*vx+vy*vy+vz*vz,den=u2*v2-xy*xy;
        if(den>1e-23){
          const x=cx-ax,y=cy-ay,z=cz-az,I=x*ux+y*uy+z*uz,J=x*vx+y*vy+z*vz;
          const p=(xy*J-v2*I)/den,r=(u2*J-xy*I)/den;
          if(p>=0&&p<=1&&r>=0&&r<=1)
            best=Math.min(best,(x+p*ux-r*vx)**2+(y+p*uy-r*vy)**2+(z+p*uz-r*vz)**2);
        }
        if(best<guard2)return true;
      }
      return false;
    }
    // Transport one continuous aperture frame along the actual complete Core route.
    // At the mouth the tangent can nearly equal the viewing axis: a direct projected
    // front vector would instantaneously flip a cut edge across the lumen.
    const routeFrames=new Map();
    if(Array.isArray(model.route)){
      const points=model.route.map(V);
      let last=null;
      for(let i=0;i<points.length;i++){
        const p=points[Math.max(0,i-1)],q=points[Math.min(points.length-1,i+1)];
        let tangent=q.clone().sub(p).normalize();
        if(tangent.lengthSq()<.1)tangent=last?.tangent.clone()||new T.Vector3(0,-1,0);
        const desired=front.clone().addScaledVector(tangent,-front.dot(tangent));
        let normal;
        if(last){
          normal=last.normal.clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(last.tangent,tangent));
          normal.addScaledVector(tangent,-normal.dot(tangent)).normalize();
        }else{
          normal=desired.lengthSq()>.25?desired.clone().normalize():new T.Vector3(0,1,0);
          normal.addScaledVector(tangent,-normal.dot(tangent)).normalize();
        }
        if(last&&desired.lengthSq()>.16){
          desired.normalize();
          const step=Math.atan2(tangent.dot(new T.Vector3().crossVectors(normal,desired)),normal.dot(desired));
          const maxTurn=clamp(points[i].distanceTo(points[i-1])*4,.034,.095);
          normal.applyAxisAngle(tangent,clamp(step,-maxTurn,maxTurn));
        }
        last={tangent,normal};routeFrames.set(model.route[i],last);
      }
    }
    function radiusAt(o,i){
      const r=Array.isArray(o.radii)?o.radii[i]:null;
      return Number.isFinite(r)&&r>0?r:o.radius;
    }

    // Aim the confirmed acute bowel turns along short, arc-symmetric chords.
    // The rings keep their radii, centreline and opening. The previous most
    // acute small-bowel turn retains its own blend; the additional three
    // proven self-intersections are away from either shared organ join.
    function bowelBendSweep(o,points,arcs,confirmed){
      const r=o.radius, extent=r*2.6,full=arcs.at(-1);
      let peak=1,apex=null;
      if(o.id==='small')for(let i=1;i<points.length;i++){
        const s=(arcs[i]+arcs[i-1])/2;
        if(s<=extent||full-s<=extent)continue;
        const a=routeFrames.get(o.points[i-1]),b=routeFrames.get(o.points[i]);
        if(!a||!b)continue;
        const strain=b.tangent.distanceTo(a.tangent)*r/(arcs[i]-arcs[i-1]);
        if(strain>peak){peak=strain;apex=s;}
      }
      const apices=confirmed.map(i=>(arcs[i]+arcs[i+1])/2);
      if(apex!==null)apices.push(apex);
      if(!apices.length)return null;
      function at(s){
        if(s<=0)return points[0];
        if(s>=full)return points.at(-1);
        let lo=0,hi=points.length-1;
        while(lo+1<hi){const i=(lo+hi)>>1;if(arcs[i]<=s)lo=i;else hi=i;}
        return points[lo].clone().lerp(points[hi],(s-arcs[lo])/(arcs[hi]-arcs[lo]));
      }
      return (s,tangent)=>{
        const d=Math.min(...apices.map(at=>Math.abs(s-at)));
        if(d>=extent)return null;
        const half=r*.85,w=1-T.MathUtils.smoothstep(d,r*.8,extent);
        const chord=at(s+half).clone().sub(at(s-half)).normalize();
        return chord.dot(tangent)>0?tangent.clone().lerp(chord,w).normalize():null;
      };
    }
    function ilealSweep(o,arcs){
      // Anchor the true shared outlet. Limit each preceding ring's direction
      // change by the supported tube radius and real travelled arc length:
      // beyond that curvature the inside wall folds back over the next ring.
      const n=o.points.length,end=arcs.at(-1),aims=new Map(),
        across=new T.Quaternion(), partial=new T.Quaternion();
      let next=routeFrames.get(o.points.at(-1))?.tangent;
      for(let i=n-2;next&&i>=0&&end-arcs[i]<o.radius*1.6;i--){
        const preferred=routeFrames.get(o.points[i])?.tangent;
        if(!preferred)break;
        const limit=(arcs[i+1]-arcs[i])*.80/o.radius,turn=next.angleTo(preferred);
        if(turn<=limit){next=preferred;continue;}
        across.setFromUnitVectors(next,preferred);
        next=next.clone().applyQuaternion(partial.identity().slerp(across,limit/turn)).normalize();
        aims.set(i,next);
      }
      return aims;
    }

    // Use one arc-symmetric aperture frame through the joined pelvic
    // bend: the immutable Core centreline and radii stay exactly as given.
    // The short chord avoids reversing the inner wall as the route turns
    // through this narrow junction. Both organs take the same shared frame.
    const pelvicFrames=new Map();
    if(colon&&rectum&&colon.points.at(-1)===rectum.points[0]){
      const source=[...colon.points,...rectum.points.slice(1)],pts=source.map(V),arc=[0];
      for(let i=1;i<pts.length;i++)arc.push(arc[i-1]+pts[i].distanceTo(pts[i-1]));
      const joint=arc[colon.points.length-1],half=.12,extent=.33;
      const at=s=>{
        if(s<=0)return pts[0];if(s>=arc.at(-1))return pts.at(-1);
        let a=0,b=arc.length-1;
        while(a+1<b){const k=(a+b)>>1;if(arc[k]<=s)a=k;else b=k;}
        return pts[a].clone().lerp(pts[b],(s-arc[a])/(arc[b]-arc[a]));
      };
      for(let i=0;i<source.length;i++){
        const d=Math.abs(arc[i]-joint);if(d>=extent)continue;
        const base=routeFrames.get(source[i])?.tangent;
        const chord=at(arc[i]+half).clone().sub(at(arc[i]-half)).normalize();
        if(base&&base.dot(chord)>0){
          const blend=1-T.MathUtils.smoothstep(d,.10,extent);
          pelvicFrames.set(source[i],base.clone().lerp(chord,blend).normalize());
        }
      }
    }
    function buildShell(o){
      const group=G('digestive-organ-'+o.id,routeRig);group.userData.organId=o.id;
      const normalColour=new T.Color(o.color||palette[o.id]||0xca957c);
      const edge=normalColour.clone().lerp(new T.Color(0xffdfb8),.54);
      const tissue=mat(normalColour.clone(),{vertexColors:true,roughness:.49,side:T.DoubleSide,transparent:true,depthWrite:true});
      const lumen=mat(edge,{roughness:.61,side:T.DoubleSide,transparent:true,depthWrite:true});
      const cutEdge=mat(edge.clone().lerp(new T.Color(0xbb765d),.31),{roughness:.55,side:T.DoubleSide,transparent:true,depthWrite:true});
      cutMaterials.push([tissue,lumen,cutEdge]);
      choices.set(o.id,{meshes:[tissue,lumen,cutEdge],original:[tissue.color.clone(),lumen.color.clone(),cutEdge.color.clone()].filter(Boolean),group});

      const mouth=model.organs.find(g=>g.id==='mouth'),esophagus=model.organs.find(g=>g.id==='esophagus'),
        stomach=model.organs.find(g=>g.id==='stomach'),small=model.organs.find(g=>g.id==='small'),
        joinedMouth=!!mouth&&!!esophagus&&mouth.points.at(-1)===esophagus.points[0],
        joinedEsophagus=!!esophagus&&!!stomach&&esophagus.points.at(-1)===stomach.points[0],
        linked=!!small&&!!stomach&&stomach.points.at(-1)===small.points[0],
        joinedColon=!!small&&!!colon&&small.points.at(-1)===colon.points[0],
        joinedRectum=!!colon&&!!rectum&&colon.points.at(-1)===rectum.points[0];
      const points=o.points.map(V),n=points.length,arcs=[0];
      for(let i=1;i<n;i++)arcs.push(arcs[i-1]+points[i].distanceTo(points[i-1]));
      const full=arcs[n-1]||1,segments=20,sweep=o.id==='small'?bowelBendSweep(o,points,arcs,[72,113]):
        o.id==='large'?bowelBendSweep(o,points,arcs,[54]):null,
        approachAxes=joinedColon&&o===small?ilealSweep(o,arcs):null;
      const rings=[],cut=.80,phaseJitter=o.id==='large'?1:.45;
      for(let i=0;i<n;i++){
        const before=points[Math.max(0,i-1)],after=points[Math.min(n-1,i+1)];
        const basis=routeFrames.get(o.points[i]);
        let tangent=basis?.tangent.clone()||after.clone().sub(before).normalize();
        if(tangent.lengthSq()<.1)tangent=new T.Vector3(0,-1,0);
        let f=basis?.normal.clone()||front.clone().addScaledVector(tangent,-front.dot(tangent)).normalize();
        if(f.lengthSq()<.1)f=new T.Vector3(0,1,0).addScaledVector(tangent,-tangent.y).normalize();
        const smooth=pelvicFrames.get(o.points[i])||approachAxes?.get(i)||sweep?.(arcs[i],tangent);
        if(smooth){
          f.applyQuaternion(new T.Quaternion().setFromUnitVectors(tangent,smooth));
          tangent=smooth;
        }
        const cross=new T.Vector3().crossVectors(tangent,f).normalize();
        const u=arcs[i]/full,envelope=Math.sin(u*Math.PI)**.8;
        let bulge=1,dshape=1;
        if(o.id==='mouth'){bulge=1+.30*envelope;dshape=.81+.22*envelope;}
        if(o.id==='stomach'){bulge=1+.59*envelope;dshape=1+.33*envelope;}
        if(o.id==='large')bulge=.983+.061*Math.cos(arcs[i]*20)*envelope;
        if(o.id==='small'){
          bulge=.991+envelope*(.031*Math.sin(arcs[i]*14)+.013*Math.cos(arcs[i]*23));
          dshape=1+.025*Math.sin(arcs[i]*12)*envelope;
        }
        if(o.id==='rectum')bulge=.98+.045*Math.sin(2*Math.PI*u);
        const baseR=radiusAt(o,i);
        // The same core node must also be one open throat, not two disconnected rings.
        const entry=joinedEsophagus&&o===stomach?clamp(1-arcs[i]/.32,0,1):0,
          cardia=entry*entry*(3-2*entry),
          inletR=cardia>0?radiusAt(esophagus,esophagus.points.length-1):baseR;
        // Taper the gastric outlet onto the very same first small-intestinal ring.
        // The food path and the frame at the shared junction are not modified.
        const fraction=linked&&o===stomach?clamp(1-(full-arcs[i])/.34,0,1):0,
          joint=fraction*fraction*(3-2*fraction);
        // The wider colon leaves the shared ileal outlet continuously, rather
        // than starting on a detached, wider ring around the same route point.
        const inlet=joinedColon&&o===colon?clamp(1-arcs[i]/.30,0,1):0,
          ileal=inlet*inlet*(3-2*inlet),ilealExit=joinedColon&&o===small&&i===n-1,
          smallR=small?small.radius*.991:0,
          bodyRadius=ilealExit?smallR:((baseR*bulge*(1-cardia)+inletR*cardia)*(1-joint)+smallR*joint)*(1-ileal)+smallR*ileal;
        // Rectum is the terminal region of the same colon lumen. Match its
        // first ring without changing the rectum shape or the food path.
        const approach=joinedRectum&&o===colon?clamp(1-(full-arcs[i])/.30,0,1):0,
          pelvic=approach*approach*(3-2*approach), rectalInset=pelvic>0?radiusAt(rectum,0)*.98:0,
          // Use the same real aperture at the mouth-to-esophagus node;
          // this is still one simplified teaching path, not a new organ.
          outgoing=joinedMouth&&o===mouth?clamp(1-(full-arcs[i])/.20,0,1):0,
          swallow=outgoing*outgoing*(3-2*outgoing),throatR=swallow>0?radiusAt(esophagus,0):0,
          radial=(bodyRadius*(1-pelvic)+rectalInset*pelvic)*(1-swallow)+throatR*swallow,center=points[i];
        dshape=(ilealExit?1:((dshape*(1-cardia)+cardia)*(1-joint)+joint)*(1-ileal)+ileal)*(1-swallow)+swallow;
        rings.push({center,tangent,f,cross,r:radial,dshape,u,joint,ileal,cardia,pelvic,swallow,s:arcs[i],radialCache:new Map()});
        tissueBounds.expandByPoint(center.clone().addScalar(radial*Math.max(1,dshape)));
        tissueBounds.expandByPoint(center.clone().addScalar(-radial*Math.max(1,dshape)));
      }
      // At a tight bend, a swept offset d starts to fold backwards when
      // d · (dt/ds) reaches one. Reserve headroom on the lesser curvature
      // only; soften each local limit over one nominal gastric radius so
      // the wall, lumen and cut surface share a smooth, open inside turn.
      const bends=o.id==='stomach'?rings.slice(1).map((r,i)=>{
        const prev=rings[i],ds=r.s-prev.s;
        return {s:(prev.s+r.s)/2,k:r.tangent.clone().sub(prev.tangent).multiplyScalar(ds>1e-9?1/ds:0)};
      }):null;
      const po=[],pi=[],fshore=[],outerTone=[],indices=[],innerIndices=[];
      const angle=i=>cut+(TAU-2*cut)*i/segments;
      function ringPoint(r,theta,fraction){
        let d=r.radialCache.get(theta);
        if(!d){
          const waveGain=(phaseJitter*(1-r.ileal)+.45*r.ileal)*(1-r.pelvic)+.45*r.pelvic,
            wavePhase=((r.u*(1-r.cardia)+r.cardia)*14*(1-r.joint)*(1-r.ileal)+14*r.ileal)*(1-r.pelvic)*(1-r.swallow),
            wave=1+.010*waveGain*Math.sin(theta*3+wavePhase);
          d=r.f.clone().multiplyScalar(r.r*wave*Math.cos(theta)*r.dshape)
            .addScaledVector(r.cross,r.r*wave*Math.sin(theta));
          if(bends&&!r.cardia&&!r.joint){
            // Smooth positive peak (L8) rather than snapping between two
            // competing bends. Leave both fitted junctions untouched.
            let sum=0;
            for(const bend of bends){
              const offset=(r.s-bend.s)/o.radius;
              sum+=(Math.max(0,d.dot(bend.k))*Math.exp(-offset*offset))**8;
            }
            const strain=sum**(1/8);
            // Match the original slope at .55 and approach .80 smoothly.
            if(strain>.55)d.multiplyScalar((.80-.25*Math.exp((.55-strain)/.25))/strain);
          }
          if(o.id==='stomach'&&occupied(r.center,d,1)){
            let a=0,b=1;
            for(let i=0;i<11;i++){const step=(a+b)*.5;if(occupied(r.center,d,step))b=step;else a=step;}
            d.multiplyScalar(a);
          }
          r.radialCache.set(theta,d);
        }
        return r.center.clone().addScaledVector(d,fraction);
      }
      for(let i=0;i<n;i++)for(let j=0;j<=segments;j++){
        const a=angle(j),r=rings[i];po.push(...ringPoint(r,a,1).toArray());
        const dim=o.id==='large'?.070*Math.cos(r.s*20):o.id==='small'?.045*Math.sin(r.s*14):.045*Math.cos(r.u*8);
        const sideShade=.864+.105*Math.sin(a+.63)+dim;
        outerTone.push(sideShade,sideShade*.985,sideShade*.957);
        pi.push(...ringPoint(rings[i],a,.83).toArray());
        if(i<n-1&&j<segments){
          const a=i*(segments+1)+j,b=a+1,c=a+segments+1,d=c+1;
          indices.push(a,b,c,b,d,c);innerIndices.push(a,c,b,b,c,d);
        }
      }
      function side(a,b,c,d){fshore.push(...a.toArray(),...b.toArray(),...c.toArray(),...c.toArray(),...b.toArray(),...d.toArray());}
      for(const edgeId of [0,segments])for(let i=0;i<n-1;i++){
        const a=angle(edgeId),m=rings[i],n=rings[i+1];
        side(ringPoint(m,a,1),ringPoint(m,a,.83),ringPoint(n,a,1),ringPoint(n,a,.83));
      }
      // The joined seam is no longer an exposed end: two superimposed lips
      // would flicker. Other open specimen ends retain their annular cut lips.
      const joinsStart=joinedMouth&&o===esophagus||joinedEsophagus&&o===stomach||linked&&o===small||joinedColon&&o===colon||joinedRectum&&o===rectum,
        joinsEnd=joinedMouth&&o===mouth||joinedEsophagus&&o===esophagus||linked&&o===stomach||joinedColon&&o===small||joinedRectum&&o===colon;
      const ends=[...(joinsStart?[]:[0]),...(joinsEnd?[]:[n-1])];
      for(const i of ends)for(let j=0;j<segments;j++){
        const a=angle(j),b=angle(j+1),r=rings[i];
        side(ringPoint(r,a,1),ringPoint(r,a,.83),ringPoint(r,b,1),ringPoint(r,b,.83));
      }
      function solid(name,pts,ind,m){
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
        if(ind)g.setIndex(ind);
        if(pts===po)g.setAttribute('color',new T.Float32BufferAttribute(outerTone,3));
        g.computeVertexNormals();
        if((o.id==='large'||!native&&o.id==='small')&&pts===fshore){
          // The two manufactured cut strips are continuous surfaces. Join
          // normals only at their exact existing duplicate positions, using
          // actual adjacent triangle area. Keep both strips, the wall/lumen
          // crease, and any separate end lips independent.
          const p=g.attributes.position,norm=g.attributes.normal,span=(n-1)*6,
            A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),face=new T.Vector3();
          const key=i=>[p.getX(i),p.getY(i),p.getZ(i)].join('|');
          for(const start of [0,span]){
            const sum=new Map(),end=start+span;
            for(let i=start;i<end;i+=3){
              A.fromBufferAttribute(p,i);B.fromBufferAttribute(p,i+1).sub(A);C.fromBufferAttribute(p,i+2).sub(A);
              face.crossVectors(B,C);
              for(let j=i;j<i+3;j++){
                const k=key(j);let v=sum.get(k);if(!v)sum.set(k,v=new T.Vector3());
                v.add(face);
              }
            }
            for(const v of sum.values())v.normalize();
            for(let i=start;i<end;i++){
              const v=sum.get(key(i));
              if(v.lengthSq()>.99)norm.setXYZ(i,v.x,v.y,v.z);
            }
          }
          norm.needsUpdate=true;
        }
        const a=mesh(name,group,g,m);
        selectMesh(a,o.id);return a;
      }
      const wall=solid('digestive-wall-'+o.id,po,indices,tissue);
      wall.userData.centerline=o.points;
      solid('digestive-lumen-'+o.id,pi,innerIndices,lumen);
      solid('digestive-cut-lip-'+o.id,fshore,null,cutEdge);
      // The stomach is this physically swept, open J-shaped wall alone.
      // No decorative shell cross-sections are allowed to cut its own transit lumen.
      return group;
    }
    for(const o of model.organs)buildShell(o);
    function helper(o){
      const g=G('digestive-helper-'+o.id,accessory,o.center);
      g.userData.organId=o.id;g.userData.conduit=false;
      const around=46,vertical=32,geometry=new T.SphereGeometry(1,around,vertical),pts=geometry.attributes.position,vcol=[];
      const base=new T.Color(o.id==='liver'?0xb37654:0xd5ab61),
        dark=base.clone().lerp(new T.Color(o.id==='liver'?0x875645:0x9f7845),.34),
        highlight=base.clone().lerp(new T.Color(0xffe2aa),.35),tmp=new T.Color();
      for(let i=0;i<pts.count;i++){
        const x=pts.getX(i),y=pts.getY(i),z=pts.getZ(i);
        let X,Y,Z;
        if(o.id==='liver'){
          // Broad dome on the viewer's left; wedge and faint actual division toward the smaller lobe.
          const u=clamp((x+.18)/1.10,0,1), small=u*u*(3-2*u), width=Math.max(0,z);
          const cleft=Math.exp(-Math.pow((x-.20+.14*y)/.185,2))*Math.pow(width,1.24);
          X=x*.976-.055*y;
          Y=(y>=0?y*(.82-.38*small):y*(.98-.56*small))+.105*x-.074*(1-x*x);
          Z=z*(.94-.23*small)+.041*(1-y*y)-.187*cleft;
          tmp.copy(dark).lerp(highlight,clamp(.48+.24*y+.10*Math.cos(x*8+z*3)-.39*cleft,.08,.83));
        }else{
          const lobe=1+.070*Math.sin(x*15+.65)*Math.cos(2*z)+.030*Math.cos(x*25+y*4);
          X=x;Y=(y+.14*Math.sin(2.6*x+.31))*lobe*(.93-.16*Math.max(0,x));
          Z=z*lobe*(.93+.16*x);
          tmp.copy(dark).lerp(highlight,clamp(.60+.15*y+.175*Math.cos(x*13+z*8),.12,.94));
        }
        // Visual sculpting never crosses the Core helper envelope into the transit route.
        const extent=Math.max(1,Math.hypot(X,Y,Z));pts.setXYZ(i,X/extent,Y/extent,Z/extent);
        vcol.push(tmp.r,tmp.g,tmp.b);
      }
      geometry.setAttribute('color',new T.Float32BufferAttribute(vcol,3));
      // The sculpted helper is one continuous surface. Keep the original UV
      // duplicates and triangle topology, but accumulate normals from both
      // sides of the longitude seam and around each shared pole.
      const originalIndex=geometry.index,stride=around+1;
      const physical=i=>{
        const row=Math.floor(i/stride),col=i%stride;
        return row===0||row===vertical||col===around?row*stride:i;
      };
      geometry.setIndex(Array.from(originalIndex.array,physical));
      geometry.computeVertexNormals();
      const normal=geometry.attributes.normal;
      for(let i=0;i<pts.count;i++){
        const j=physical(i);
        if(j!==i)normal.setXYZ(i,normal.getX(j),normal.getY(j),normal.getZ(j));
      }
      geometry.setIndex(originalIndex);
      const mask=mat(0xffffff,{vertexColors:true,roughness:.57,transparent:true,depthWrite:true});
      helperMaterials.push(mask);
      const shape=mesh('digestive-helper-body-'+o.id,g,geometry,mask);
      shape.scale.set(...o.size);selectMesh(shape,o.id);helperBodies.set(o.id,{shape,info:o});
      choices.set(o.id,{meshes:[mask],original:[mask.color.clone()],group:g});
      tissueBounds.expandByPoint(V(o.center).addScaledVector(V(o.size),1.2));
      tissueBounds.expandByPoint(V(o.center).addScaledVector(V(o.size),-1.2));
    }
    for(const h of model.helpers)helper(h);

    // Muted outline of a durable classroom cutaway frame. The sheet is not an organ
    // and never becomes an opaque substitute for the side or rear view.
    const mid=tissueBounds.getCenter(new T.Vector3()),sz=tissueBounds.getSize(new T.Vector3());
    const y0=tissueBounds.min.y,y1=tissueBounds.max.y,H=y1-y0;
    const bw=Math.max(1.67,sz.x*.625),back=tissueBounds.min.z-.28;
    const torso=new T.Shape();
    torso.moveTo(-.24*bw,y1+.32);
    torso.bezierCurveTo(-.49*bw,y1+.25,-.56*bw,y1-.16,-.39*bw,y1-.56);
    torso.bezierCurveTo(-.34*bw,y1-.68,-.34*bw,y1-.82,-.37*bw,y1-.92);
    torso.bezierCurveTo(-.53*bw,y1-H*.27,-1.06*bw,y1-H*.22,-1.03*bw,y1-H*.40);
    torso.bezierCurveTo(-.90*bw,y1-H*.59,-.87*bw,y1-H*.71,-.86*bw,y0+.29);
    torso.bezierCurveTo(-.85*bw,y0-.29,-.60*bw,y0-.35,-.43*bw,y0-.40);
    torso.bezierCurveTo(-.17*bw,y0-.49,.19*bw,y0-.49,.43*bw,y0-.40);
    torso.bezierCurveTo(.63*bw,y0-.35,.85*bw,y0-.29,.86*bw,y0+.29);
    torso.bezierCurveTo(.87*bw,y1-H*.71,.90*bw,y1-H*.59,1.03*bw,y1-H*.40);
    torso.bezierCurveTo(1.06*bw,y1-H*.22,.53*bw,y1-H*.27,.37*bw,y1-.92);
    torso.bezierCurveTo(.34*bw,y1-.82,.34*bw,y1-.68,.39*bw,y1-.56);
    torso.bezierCurveTo(.56*bw,y1-.16,.49*bw,y1+.25,.24*bw,y1+.32);
    torso.bezierCurveTo(.12*bw,y1+.40,-.12*bw,y1+.40,-.24*bw,y1+.32);torso.closePath();
    const frame=mesh('digestive-outline-faint-volume',backdrop,new T.ShapeGeometry(torso,28),torsoMat,[0,0,back]);
    frame.renderOrder=-5;
    const contour=[...torso.getPoints(16)];contour.pop();
    const curve=new T.CatmullRomCurve3(contour.map(p=>new T.Vector3(p.x,p.y,back)),true,'centripetal');
    mesh('digestive-outline-contour',backdrop,new T.TubeGeometry(curve,160,.023,6,true),outlineMat);
    const low=y0-.54,stands=[];
    const standMaterial=m=>{const out=m.clone();bag.add(out);return out;};
    for(const x of [-bw*.54,bw*.54]){
      const bed=mesh('digestive-display-foot',backdrop,new T.BoxGeometry(.48,.16,1.03),standMaterial(platformMat),[x,low-.085,back+.20]);
      const inlay=mesh('digestive-display-foot-inlay',backdrop,new T.BoxGeometry(.35,.055,.87),standMaterial(frameMat),[x,low+.014,back+.20]);
      const strut=mesh('digestive-display-strut',backdrop,new T.CylinderGeometry(.037,.042,.55,16),standMaterial(frameMat),[x,low+.25,back]);
      strut.userData.fixture=true;
      // Every support still blocks a click on anatomy behind it. Temporary
      // optical relief for the single route bead does not change picking.
      stands.push(bed,inlay,strut);pickSurfaces.push(bed,inlay,strut);
    }

    const marker=G('digestive-food-marker',exhibit);
    const bead=bulb(marker,'digestive-food-bead',[0,0,0],[1,1,1],mat(0x426d58,{roughness:.33,metalness:.16,emissive:0x244338,emissiveIntensity:.18}));
    const band=mesh('digestive-food-bead-band',marker,new T.TorusGeometry(.998,.034,7,30),
      mat(0xe9c985,{roughness:.48,metalness:.14}),[0,0,0]);
    band.rotation.x=Math.PI/2;
    marker.userData.routeMarker=true;
    const FOOD_RADIUS=.047;
    return {exhibit,bag,targets,pickSurfaces,stands,bead,band,marker,choices,cutMaterials,helperMaterials,helperBodies,FOOD_RADIUS};
  }

  function create(canvas,options={}){
    const T=options.THREE||root.THREE,C=options.core||root.DigestiveRouteCore,model=options.model;
    if(!T?.WebGLRenderer||!C?.sample||!supported(model)||!canvas?.getBoundingClientRect)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'default'});}
    catch(e){options.onError?.(e);return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const scene=new T.Scene();scene.name='digestive-route-scene';scene.background=new T.Color(0xf7faf1);
    const camera=new T.OrthographicCamera(-3,3,4,-4,.1,90);camera.name='digestive-route-camera';
    scene.add(new T.HemisphereLight(0xfff8e6,0xc7dfd1,1.77));
    for(const [c,y,x,z,p] of [[0xffead4,6,-4,7,2.61],[0xe4f7ff,3,5,-4,1.03],[0xf4ffee,-5,1,3,.51]]){
      const l=new T.DirectionalLight(c,p);l.position.set(x,y,z);scene.add(l);
    }
    const {exhibit,bag,targets,pickSurfaces,stands,bead,band,marker,choices,cutMaterials,helperMaterials,helperBodies,FOOD_RADIUS}=geometry(T,scene,model);
    exhibit.updateMatrixWorld(true);
    const frameBounds=new T.Box3().setFromObject(exhibit);
    // Copy fixed anatomy bounds before marker scaling and never allow a camera move to alter source data.
    const aim=frameBounds.getCenter(new T.Vector3()),corners=[];
    for(const x of [frameBounds.min.x,frameBounds.max.x])for(const y of [frameBounds.min.y,frameBounds.max.y])for(const z of [frameBounds.min.z,frameBounds.max.z]){
      corners.push(new T.Vector3(x,y,z));
    }
    let selected=null, current, yaw=FRONT.yaw,pitch=FRONT.pitch, dead=false,lost=false,ready=false,sized=null,active=null,presented=null,parked=false;
    const touches=new Set(),touchPositions=new Map(),pan=new T.Vector3();
    let zoom=1,pinch=null;
    // The route clock uses a stricter receipt than the general organ-pick
    // surface: both parts of this one physical food marker must participate.
    let routeDrawing=false,routeMask=0,routeFrame=-1,routeDirectMask=0,routeDirectFrame=-1;
    // A manually proposed camera frame is committed only after a genuine
    // authored part submits its complete native primitive in that same
    // scene/camera. This is not a new route/organ selection authority.
    const viewParts=new Set([...targets,...stands,bead,band]),initialGL=renderer.getContext?.(),
      nativeViews=new Map(['drawElements','drawArrays'].map(k=>[k,initialGL?.[k]]));
    let viewProof=null;
    function borrowViewNative(gl,key,call){
      const original=gl[key],descriptor=Object.getOwnPropertyDescriptor(gl,key);
      if(original!==nativeViews.get(key)||typeof original!=='function')return null;
      const token={active:true};
      const wrapper=function(...args){if(!token.active)return original.apply(this,args);return call(original,this,args);};
      try{Object.defineProperty(gl,key,descriptor&&Object.hasOwn(descriptor,'value')?{...descriptor,value:wrapper}:
        {value:wrapper,writable:true,configurable:true,enumerable:descriptor?.enumerable??false});}
      catch(_){return null;}
      if(gl[key]!==wrapper)return null;
      return ()=>{token.active=false;if(gl[key]!==wrapper)return false;
        try{if(descriptor)Object.defineProperty(gl,key,descriptor);else if(!Reflect.deleteProperty(gl,key))return false;
          return gl[key]===original;}catch(_){return false;}};
    }
    function nativeView(g,m,part,group,invoke){
      const gl=renderer.getContext?.(),n=g?.index?.count??g?.attributes?.position?.count;
      if(gl!==initialGL||!gl||gl.isContextLost?.()||group||!Number.isSafeInteger(n)||n<=0||n%3||
        g.drawRange.start!==0||g.drawRange.count<n||m.visible!==true||m.colorWrite!==true||m.wireframe||!(m.opacity>0)||
        !part.visible||!part.layers.test(camera.layers))return {out:invoke(),ok:false};
      const restore=[],width=canvas.width,height=canvas.height,world=camera.matrixWorld.clone(),lens=camera.projectionMatrix.clone();
      let ok=true,calls=0,done=0,out;
      const check=(name,original,self,args)=>{
        calls++;
        try{
          const type={1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[g.index?.array?.BYTES_PER_ELEMENT],
            full=g.index?name==='drawElements'&&args.length===4&&args[1]===n&&args[2]===type&&args[3]===0:
              name==='drawArrays'&&args.length===3&&args[1]===0&&args[2]===n,
            vp=gl.getParameter(gl.VIEWPORT),mask=gl.getParameter(gl.COLOR_WRITEMASK);
          if(self!==gl||!full||args[0]!==gl.TRIANGLES||renderer.getContext()!==gl||gl.isContextLost()||
            renderer.getRenderTarget()!==null||gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||gl.isEnabled(gl.SCISSOR_TEST)||
            gl.isEnabled(gl.DEPTH_TEST)!==m.depthTest||gl.getParameter(gl.DEPTH_WRITEMASK)!==m.depthWrite||
            !vp||vp.length!==4||vp[0]!==0||vp[1]!==0||vp[2]!==width||vp[3]!==height||
            !mask||mask.length!==4||!Array.from(mask).every(x=>x===true))ok=false;
        }catch(_){ok=false;}
        const result=original.apply(self,args);done++;return result;
      };
      const before=renderer.info.render.calls;
      try{
        for(const key of ['drawElements','drawArrays']){
          const give=borrowViewNative(gl,key,(original,self,args)=>check(key,original,self,args));
          if(!give){ok=false;break;}restore.push(give);
        }
        out=invoke();
      }finally{for(const give of restore.reverse())if(!give())ok=false;}
      return {out,ok:ok&&calls===1&&done===1&&renderer.info.render.calls===before+1&&part.geometry===g&&part.material===m&&
        world.equals(camera.matrixWorld)&&lens.equals(camera.projectionMatrix)};
    }
    const direct=renderer.renderBufferDirect;
    if(typeof direct==='function')renderer.renderBufferDirect=function(c,s,g,m,part,group){
      const i=part===bead?0:part===band?1:-1,wantView=!!viewProof&&!viewProof.ok&&viewParts.has(part);
      if(!routeDrawing||i<0&&!wantView||this!==renderer||s!==scene||c!==camera||g!==part.geometry||m!==part.material)
        return direct.apply(this,arguments);
      const before=renderer.info?.render?.triangles,f=renderer.info?.render?.frame,invoke=()=>direct.apply(this,arguments);
      let out;
      if(wantView){const q=nativeView(g,m,part,group,invoke);out=q.out;
        if(q.ok&&renderer.info.render.frame===f){viewProof.ok=true;viewProof.frame=f;}}
      else out=invoke();
      const after=renderer.info?.render?.triangles;
      if(i>=0&&Number.isSafeInteger(f)&&renderer.info?.render?.frame===f&&Number.isFinite(before)&&after>before){
        if(routeDirectFrame!==f){routeDirectFrame=f;routeDirectMask=0;}
        routeDirectMask|=1<<i;
      }
      return out;
    };
    for(const [i,part] of [bead,band].entries()){
      part.onAfterRender=(r,s,c,g,m,group)=>{
        if(!routeDrawing||r!==renderer||s!==scene||c!==camera||g!==part.geometry||
           m!==part.material||!part.visible||!marker.visible||m.visible===false||
           m.colorWrite===false||!(m.opacity>0)||!part.layers.test(camera.layers))return;
        const n=g.index?.count??g.attributes.position?.count??0,
          lo=Math.max(g.drawRange.start,group?.start??0),
          hi=Math.min(n,g.drawRange.start+g.drawRange.count,group?group.start+group.count:n),
          f=renderer.info?.render?.frame;
        if(!(hi-lo>=3)||!Number.isSafeInteger(f))return;
        if(routeFrame!==f){routeFrame=f;routeMask=0;}
        routeMask|=1<<i;
      };
    }
    const ray=new T.Raycaster(),occlusionRay=new T.Raycaster(), sightDir=new T.Vector3(),foodPos=new T.Vector3();
    let helperViewKey=null,helperObstacles=[];
    const standRight=new T.Vector3(),standUp=new T.Vector3(),standOrigin=new T.Vector3(),
      standTop=stands.reduce((y,o)=>Math.max(y,new T.Box3().setFromObject(o,true).max.y),-Infinity),
      standOffsets=[0,-.4,.4,-.75,.75].flatMap(x=>[0,-.4,.4,-.75,.75].filter(y=>x*x+y*y<.99).map(y=>[x,y,Math.sqrt(1-x*x-y*y)]));
    function clearStandAtBead(){
      let coverage=null;
      // If the eye is above an already higher bead, these fixed models
      // cannot intervene. Keep the default/front orbit free of new rays.
      if(sightDir.y>0||foodPos.y-FOOD_RADIUS<=standTop){
        standRight.setFromMatrixColumn(camera.matrixWorld,0);standUp.setFromMatrixColumn(camera.matrixWorld,1);
        coverage=new Map();
        for(const [x,y,edge] of standOffsets){
          standOrigin.copy(foodPos).addScaledVector(sightDir,-21).addScaledVector(standRight,x*FOOD_RADIUS).addScaledVector(standUp,y*FOOD_RADIUS);
          occlusionRay.set(standOrigin,sightDir);occlusionRay.far=21-edge*FOOD_RADIUS;
          const blocked=new Set(occlusionRay.intersectObjects(stands,false).map(hit=>hit.object));
          for(const part of blocked)coverage.set(part,(coverage.get(part)||0)+1);
        }
      }
      for(const part of stands){
        const n=coverage?.get(part)||0,m=part.material,fade=n>0;
        // Material transparency changes the actual cached Three program:
        // varying alpha alone retains the OPAQUE shader's output on Chrome.
        if(m.transparent!==fade){m.transparent=fade;m.needsUpdate=true;}
        m.opacity=1-.78*T.MathUtils.smoothstep(n,0,6);
        m.depthWrite=!fade;
      }
      const aided=!!coverage?.size;
      // A strongly foreshortened real sightline can stack many translucent
      // tissue layers even after lifting the stand's opacity. In that
      // cutaway state, blend the *same* bead and band at the end, with the
      // original depth test/writes intact: solid foreground still occludes,
      // there is no second bead, and its world position never changes.
      for(const [i,cue] of [bead,band].entries()){
        const m=cue.material;
        if(m.transparent!==aided){m.transparent=aided;m.needsUpdate=true;}
        cue.renderOrder=aided?26+i:0;
      }
    }
    const dims=()=>canvas.getBoundingClientRect();
    function refreshGuess(id){
      if(selected===id)return;
      selected=id;
      for(const [key,choice] of choices){
        choice.group.userData.selected=key===id;
        for(const [i,m] of choice.meshes.entries()){
          m.color.copy(choice.original[i]);
          if(key===id){m.emissive.setHex(0xa1662a);m.emissiveIntensity=.17;}
          else {m.emissive.setHex(0x000000);m.emissiveIntensity=0;}
        }
      }
    }
    function fit(rect){
      const a=yaw*RAD,p=pitch*RAD;
      const sight=new T.Vector3(Math.sin(a)*Math.cos(p),Math.sin(p),Math.cos(a)*Math.cos(p));
      const center=zoom===1?aim:aim.clone().add(pan);
      camera.position.copy(center).addScaledVector(sight,26);
      camera.up.set(-Math.sin(a)*Math.sin(p),Math.cos(p),-Math.cos(a)*Math.sin(p));camera.lookAt(center);camera.updateMatrixWorld(true);
      let x=0,y=0;
      const origin=zoom===1?null:aim.clone().applyMatrix4(camera.matrixWorldInverse);
      for(const k of corners){const c=k.clone().applyMatrix4(camera.matrixWorldInverse);
        x=Math.max(x,Math.abs(origin?c.x-origin.x:c.x));y=Math.max(y,Math.abs(origin?c.y-origin.y:c.y));}
      const asp=rect.width/rect.height,h=Math.max((x+.26)/asp,y+.23)*1.035/zoom;
      camera.left=-h*asp;camera.right=h*asp;camera.top=h;camera.bottom=-h;camera.updateProjectionMatrix();
      const dpi=clamp(finite(root.devicePixelRatio,1),1,1.52);
      if(!sized||sized[0]!==rect.width||sized[1]!==rect.height||sized[2]!==dpi){
        renderer.setPixelRatio(dpi);renderer.setSize(rect.width,rect.height,false);sized=[rect.width,rect.height,dpi];
      }
      // Turning to the rear exposes the back of this cutaway. Thin its model shell
      // discreetly; do not teleport the path point to the camera or duplicate it.
      const frontness=clamp((sight.z-.05)/.64,0,1);
      for(const group of cutMaterials)for(const m of group){
        m.opacity=.47+.53*frontness;m.depthWrite=frontness>.90;
      }
      for(const m of helperMaterials){m.opacity=.70+.30*frontness;m.depthWrite=frontness>.90;}
    }
    // Only the same real submitted model and camera may own a physical
    // organ selection. A missed draw is recoverable; leave the existing
    // textual organ controls and route state available.
    const doc=canvas.ownerDocument||root.document;
    function clearReceipt(){ready=false;presented=null;}
    function suspendReceipt(){clearReceipt();releasePress();clearTouches();return true;}
    function surface(rect,gl){
      if(dead||lost||parked||canvas.hidden===true||doc?.hidden===true||
         !gl||gl.isContextLost?.()||renderer.domElement!==canvas||
         ![rect?.left,rect?.top,rect?.width,rect?.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(Number.isFinite)||
         rect.width<28||rect.height<28||gl.drawingBufferWidth<=0||gl.drawingBufferHeight<=0)return null;
      return [rect.width,rect.height,gl.drawingBufferWidth,gl.drawingBufferHeight].join('/');
    }
    function hasPresented(){
      const q=presented,gl=renderer.getContext?.();
      if(!ready||!q||q.gl!==gl||!q.key||surface(dims(),gl)!==q.key||
         current!==q.current||yaw!==q.yaw||pitch!==q.pitch||
         renderer.info?.render?.frame!==q.frame||!(renderer.info?.render?.triangles>0)||
         !camera.matrixWorld.equals(q.world)||!camera.projectionMatrix.equals(q.lens)){
        clearReceipt();return false;
      }
      return true;
    }
    function draw(){
      clearReceipt();
      const gl=renderer.getContext?.();
      if(dead||lost||!gl||gl.isContextLost?.()||!current)return false;
      const rect=dims();
      if(parked||doc?.hidden===true||canvas.hidden===true||![rect?.left,rect?.top,rect?.width,rect?.height].every(Number.isFinite)||
         rect.width<28||rect.height<28)return suspendReceipt();
      fit(rect);
      const key=surface(rect,gl);
      if(!key||renderer.getContext?.()!==gl){sized=null;return suspendReceipt();}
      scene.updateMatrixWorld(true);
      camera.getWorldDirection(sightDir);marker.getWorldPosition(foodPos);
      const hint=selected&&helperBodies.has(selected)?selected:'pancreas';
      const reveal=selected===hint, viewId=[hint,reveal,Math.round(yaw/3),Math.round(pitch/3)].join('|');
      if(helperViewKey!==viewId){
        helperViewKey=viewId;helperObstacles=[];
        const item=helperBodies.get(hint);
        if(item){
          const p=item.shape.getWorldPosition(new T.Vector3());
          const xs=reveal?[-.47,0,.48]:[-.52], matches=new Set();
          for(const x of xs){
            const q=p.clone();q.x+=x*item.info.size[0];q.y+=item.info.size[1]*.11;
            occlusionRay.set(q.addScaledVector(sightDir,-21),sightDir);occlusionRay.far=20.96;
            for(const hit of occlusionRay.intersectObjects(targets,false)){
              if(hit.object.userData.organId===hint)break;
              if(!matches.has(hit.object.material))matches.add(hit.object.material);
            }
          }
          helperObstacles=[...matches];
        }
      }
      if(reveal||sightDir.z<-.54)for(const m of helperObstacles){
        m.opacity=Math.min(m.opacity,reveal ? .36 : .76);m.depthWrite=false;
      }
      occlusionRay.set(foodPos.clone().addScaledVector(sightDir,-21),sightDir);
      occlusionRay.far=21-marker.scale.x*.77;
      const obstructions=new Set();
      for(const hit of occlusionRay.intersectObjects(targets,false)){
        const m=hit.object.material;
        if(obstructions.has(m))continue;
        obstructions.add(m);m.opacity=Math.min(m.opacity,.33);m.depthWrite=false;
      }
      marker.userData.foregroundLayers=obstructions.size;
      clearStandAtBead();
      const before=renderer.info?.render?.frame;
      routeMask=0;routeFrame=-1;routeDirectMask=0;routeDirectFrame=-1;routeDrawing=true;
      try{renderer.render(scene,camera);}finally{routeDrawing=false;}
      const frame=renderer.info?.render?.frame;
      if(!Number.isSafeInteger(before)||!Number.isSafeInteger(frame)||frame<=before||
         !(renderer.info?.render?.triangles>0)||renderer.getContext?.()!==gl||surface(dims(),gl)!==key)
        return suspendReceipt();
      presented={gl,key,frame,current,yaw,pitch,world:camera.matrixWorld.clone(),lens:camera.projectionMatrix.clone(),
        routeComplete:routeFrame===frame&&routeMask===3&&routeDirectFrame===frame&&routeDirectMask===3};
      ready=true;return true;
    }
    function update(o={}){
      if(dead||lost)return false;
      const t=Number.isFinite(o.t)?o.t:0,q=C.sample(model,t);
      if(!pt(q?.point)||typeof q.organId!=='string')return false;
      current=q;marker.position.set(...q.point);marker.scale.setScalar(FOOD_RADIUS);
      marker.userData.organId=q.organId;marker.userData.t=t;
      refreshGuess(typeof o.guess==='string'?o.guess:o.guess?.id??null);
      return draw();
    }
    function rotate(dx=0,dy=0){
      if(!Number.isFinite(dx)||!Number.isFinite(dy)||dead||lost)return false;
      yaw=wrap(yaw+dx);pitch=phase(pitch+dy);return draw();
    }
    function getView(){return {yaw,pitch,zoom};}
    function drawView(requireRoute=false){
      const proof={ok:false,frame:-1};viewProof=proof;
      try{return draw()&&hasPresented()&&proof.ok&&proof.frame===presented.frame&&(!requireRoute||presented.routeComplete);}
      catch(_){suspendReceipt();return false;}finally{viewProof=null;}
    }
    function rollbackView(oldZoom,oldPan){
      zoom=oldZoom;pan.copy(oldPan);suspendReceipt();
      // Restore the exact prior physical camera, not just its numeric zoom.
      // One actual redraw is enough; never grant an unseen attempted view
      // pointer authority or start an unbounded retry loop.
      if(!dead&&!lost&&!parked&&!doc?.hidden&&!drawView())suspendReceipt();
    }
    // Manual orthographic zoom about an actual screen contact. The model,
    // route and bead scale are unchanged, and nothing follows the food.
    function zoomAt(factor,x,y){
      if(options.canZoom?.()===false||!hasPresented()||!Number.isFinite(factor)||factor<=0||!Number.isFinite(x)||!Number.isFinite(y))return false;
      const r=dims();if(r.width<28||r.height<28||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return false;
      const next=clamp(zoom*factor,1,4);
      if(Math.abs(next-zoom)<1e-8)return false;
      const prior=zoom,oldPan=pan.clone(),half=(camera.top-camera.bottom)/2,
        delta=half*(1-prior/next),nx=(2*(x-r.left)/r.width-1)*r.width/r.height,ny=1-2*(y-r.top)/r.height;
      const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
      pan.addScaledVector(right,nx*delta).addScaledVector(up,ny*delta);
      // The manual point can stay close, but it cannot push the entire
      // specimen away. At 1× the original complete framing is exact.
      const extent=1-1/next;
      for(const a of ['x','y','z'])pan[a]=clamp(pan[a],(frameBounds.min[a]-aim[a])*extent,(frameBounds.max[a]-aim[a])*extent);
      if(next===1)pan.set(0,0,0);
      zoom=next;
      if(!drawView()){rollbackView(prior,oldPan);return false;}
      options.onOrbit?.();return true;
    }
    function wheelZoom(e){
      if(doc?.activeElement!==canvas||active||touches.size||pinch||e.ctrlKey||e.metaKey||e.altKey||
        e.defaultPrevented||!Number.isFinite(e.deltaY)||!e.deltaY)return;
      const scale=e.deltaMode===1?16:e.deltaMode===2?dims().height:1,
        factor=Math.exp(-clamp(e.deltaY*scale,-200,200)*.0026);
      if(zoomAt(factor,e.clientX,e.clientY))e.preventDefault?.();
    }
    // Explicit scientific navigation must not strand its physical marker
    // off the manual crop. Only return to the original complete view when
    // the actual continuous Core segment cannot remain submitted.
    const routeArc=[0];
    for(let i=1;i<model.route.length;i++){
      const a=model.route[i-1],b=model.route[i];routeArc.push(routeArc.at(-1)+Math.hypot(...a.map((v,k)=>v-b[k])));
    }
    const routeAxis=routeArc.map(l=>l/routeArc.at(-1));
    function ensureRouteView(from,to,animated){
      if(zoom===1||from===to)return true;
      if(!hasPresented())return false;
      const a=C.sample(model,from),b=C.sample(model,to);
      if(!a||!b)return false;
      const points=animated?[a.point,...model.route.filter((p,i)=>routeAxis[i]>Math.min(from,to)&&routeAxis[i]<Math.max(from,to)),b.point]:[b.point],
        frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)),
        local=new T.Matrix4(),world=new T.Matrix4(),partMatrix=new T.Matrix4(),sphere=new T.Sphere();
      const submitted=p=>{
        local.makeScale(FOOD_RADIUS,FOOD_RADIUS,FOOD_RADIUS).setPosition(p[0],p[1],p[2]);
        world.multiplyMatrices(exhibit.matrixWorld,local);
        return [bead,band].every(n=>{
          if(!n.geometry.boundingSphere)n.geometry.computeBoundingSphere();
          partMatrix.multiplyMatrices(world,n.matrix);
          return frustum.intersectsSphere(sphere.copy(n.geometry.boundingSphere).applyMatrix4(partMatrix));
        });
      };
      if(points.every(submitted))return true;
      const old=zoom,oldPan=pan.clone();zoom=1;pan.set(0,0,0);
      if(!drawView(true)){rollbackView(old,oldPan);return false;}
      return true;
    }
    function preset(which){
      if(which!=='front'&&which!=='top'&&which!=='bottom')return false;
      releasePress();if(pinch)clearTouches();zoom=1;pan.set(0,0,0);
      if(which==='front'){yaw=FRONT.yaw;pitch=FRONT.pitch;}
      else {yaw=0;pitch=which==='top'?90:-90;}
      return draw();
    }
    function pick(x,y){
      if(!hasPresented()||![x,y].every(Number.isFinite))return null;
      const r=dims();if(r.width<28||r.height<28||x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return null;
      ray.setFromCamera(new T.Vector2((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height),camera);
      return ray.intersectObjects(pickSurfaces,false)[0]?.object?.userData?.organId||null;
    }
    function releaseCapture(pointer){
      try{if(canvas.hasPointerCapture?.(pointer)!==false)canvas.releasePointerCapture?.(pointer);}catch(_){}
    }
    function holdCapture(pointer){try{canvas.setPointerCapture?.(pointer);}catch(_){}}
    function releasePress(keepCapture=false){
      const was=active;active=null;
      if(was&&!keepCapture)releaseCapture(was.pointer);
      return was;
    }
    function clearTouches(){
      const ids=[...touches];touches.clear();touchPositions.clear();pinch=null;ids.forEach(releaseCapture);
    }
    const rectFields=['left','top','width','height'];
    function samePressFrame(press){
      const r=dims();
      return hasPresented()&&rectFields.every(k=>r[k]===press.rect[k]);
    }
    function startPinch(){
      pinch=null;
      if(touches.size!==2||touchPositions.size!==2||!hasPresented())return;
      const ids=[...touches],a=touchPositions.get(ids[0]),b=touchPositions.get(ids[1]),r=dims();
      if(!a||!b||!ids.every(id=>canvas.hasPointerCapture?.(id)===true))return;
      const d=Math.hypot(a.x-b.x,a.y-b.y);
      if(d<12||![a,b].every(p=>p.x>=r.left&&p.x<=r.right&&p.y>=r.top&&p.y<=r.bottom))return;
      pinch={ids,d,rect:Object.fromEntries(rectFields.map(k=>[k,r[k]]))};
    }
    function pinchMove(e){
      const h=pinch;if(!h||!h.ids.includes(e.pointerId))return false;
      const r=dims(),p=touchPositions.get(e.pointerId),valid=s=>!!p&&s.pointerType==='touch'&&s.pointerId===e.pointerId&&
        s.isPrimary===p.primary&&(s.button===-1||s.button===0)&&s.buttons===1&&Number.isFinite(s.clientX)&&
        Number.isFinite(s.clientY)&&Number.isFinite(s.timeStamp)&&s.timeStamp>=p.stamp&&s.clientX>=r.left&&s.clientX<=r.right&&
        s.clientY>=r.top&&s.clientY<=r.bottom;
      let coalesced;try{coalesced=e.getCoalescedEvents?.()??[];}catch(_){coalesced=null;}
      if(!hasPresented()||touches.size!==2||!h.ids.every(id=>canvas.hasPointerCapture?.(id)===true)||
        !rectFields.every(k=>r[k]===h.rect[k])||!valid(e)||!Array.isArray(coalesced)||
        coalesced.some((s,i)=>!valid(s)||s.timeStamp>e.timeStamp||i>0&&s.timeStamp<coalesced[i-1].timeStamp)){
        pinch=null;return true;
      }
      p.x=e.clientX;p.y=e.clientY;p.stamp=e.timeStamp;
      const [a,b]=h.ids.map(id=>touchPositions.get(id)),d=Math.hypot(a.x-b.x,a.y-b.y);
      if(d>=12&&Math.abs(d-h.d)>.75){
        const factor=d/h.d;h.d=d;zoomAt(factor,(a.x+b.x)/2,(a.y+b.y)/2);
      }else if(d<12)h.d=12;
      e.preventDefault?.();return true;
    }
    function down(e){
      const isTouch=e.pointerType==='touch';
      if(isTouch){
        if(touches.has(e.pointerId))return;
        touches.add(e.pointerId);
        if(touches.size>1||active){
          // A second actual contact revokes the current answer/orbit. Keep
          // touch captures only to learn when this entire contact group ends.
          if(active)releasePress(active.kind==='touch');
          holdCapture(e.pointerId);
          pinch=null;
          if(touches.size===2&&canvas.hasPointerCapture?.(e.pointerId)===true&&e.isPrimary===false&&e.button===0&&e.buttons===1&&
            Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&Number.isFinite(e.timeStamp)){
            touchPositions.set(e.pointerId,{x:e.clientX,y:e.clientY,stamp:e.timeStamp,primary:false});startPinch();
          }
          e.preventDefault?.();return;
        }
      }else if(touches.size>0)return;
      if(active||!hasPresented()||!['mouse','pen','touch'].includes(e.pointerType)||e.isPrimary!==true||e.button!==0||e.buttons!==1||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY))return;
      const rect=dims();
      if(!rectFields.every(k=>Number.isFinite(rect[k]))||rect.width<28||rect.height<28)return;
      active={pointer:e.pointerId,kind:e.pointerType,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,rect,organ:pick(e.clientX,e.clientY),drag:false,stamp:Number.isFinite(e.timeStamp)?e.timeStamp:null};
      holdCapture(e.pointerId);
      if(canvas.hasPointerCapture?.(e.pointerId)!==true){releasePress();return;}
      if(isTouch&&Number.isFinite(e.timeStamp))touchPositions.set(e.pointerId,
        {x:e.clientX,y:e.clientY,stamp:e.timeStamp,primary:true});
      e.preventDefault?.();
    }
    const ownsPress=press=>canvas.hasPointerCapture?.(press.pointer)===true&&samePressFrame(press);
    const pressSample=(press,e,ending=false)=>e?.pointerId===press.pointer&&e.pointerType===press.kind&&e.isPrimary===true&&
      [e.clientX,e.clientY].every(Number.isFinite)&&
      (ending?e.button===0&&e.buttons===0:e.buttons===1&&(e.button===0||e.button===-1));
    // A short outer move may contain a full orbit. Validate the whole
    // same-hand packet first, then replay it in order; no returning swipe
    // can become an answer, and no mixed-button prefix can move the rig.
    function pressPacket(press,e,ending=false){
      if(!ownsPress(press)||e.timeStamp!==undefined&&!Number.isFinite(e.timeStamp))return null;
      const end=Number.isFinite(e.timeStamp)?e.timeStamp:null;
      if(end!==null&&press.stamp!==null&&end<press.stamp)return false;
      if(!pressSample(press,e,ending))return null;
      let history;try{history=e.getCoalescedEvents?.()??[];}catch(_){return null;}
      if(!Array.isArray(history)||history.length&&end===null)return null;
      let last=-Infinity;const path=[];
      for(const [i,s] of history.entries()){
        const terminal=ending&&i===history.length-1&&s?.button===0&&s.buttons===0&&s.timeStamp===end&&s.clientX===e.clientX&&s.clientY===e.clientY;
        if(!pressSample(press,s,terminal)||!Number.isFinite(s.timeStamp)||s.timeStamp<last||s.timeStamp>end)return null;
        last=s.timeStamp;
        if(press.stamp===null||last>=press.stamp)path.push(s);
      }
      const tail=path.at(-1);
      if(!tail||tail.clientX!==e.clientX||tail.clientY!==e.clientY||tail.timeStamp!==end)path.push(e);
      if(end!==null)press.stamp=end;
      return path;
    }
    function replayPress(press,path,e){
      if(active!==press||!ownsPress(press)){if(active===press)releasePress();return false;}
      let a=yaw,b=pitch,moved=false;
      for(const s of path){
        if(!press.drag&&Math.hypot(s.clientX-press.sx,s.clientY-press.sy)<DRAG)continue;
        press.drag=true;
        if(s.clientX!==press.x||s.clientY!==press.y){
          a=wrap(a+(press.x-s.clientX)*STEP);b=phase(b+(s.clientY-press.y)*STEP);
          press.x=s.clientX;press.y=s.clientY;moved=true;
        }
      }
      if(press.drag)e.preventDefault?.();
      // The packet has one visible endpoint. Preserve the exact sequential
      // angular updates and slop crossing, without a redraw per history sample.
      if(moved){yaw=a;pitch=b;if(draw())options.onOrbit?.();}
      if(active!==press||!ownsPress(press)){if(active===press)releasePress();return false;}
      return true;
    }
    function move(e){
      if(pinchMove(e))return;
      const press=active;if(!press||e.pointerId!==press.pointer)return;
      const path=pressPacket(press,e);
      if(path===false)return;
      if(!path){releasePress();touchPositions.delete(e.pointerId);return;}
      if(replayPress(press,path,e)&&e.pointerType==='touch'&&touchPositions.has(e.pointerId)&&Number.isFinite(e.timeStamp))
        touchPositions.set(e.pointerId,{x:e.clientX,y:e.clientY,stamp:e.timeStamp,primary:true});
    }
    function end(e,commit=false,path=null){
      const press=active;if(!press||e.pointerId!==press.pointer)return;
      if(!commit||!path){releasePress();return;}
      if(!replayPress(press,path,e))return;
      const was=releasePress();
      if(was.drag||!samePressFrame(was))return;
      // A canvas is one DOM target, but its intersected organs are distinct
      // controls. A short slip across a seam cannot activate a second organ.
      const id=was.organ&&pick(e.clientX,e.clientY);
      if(id&&id===was.organ)options.onPick?.(id);
    }
    function finish(e,commit){
      const press=active?.pointer===e.pointerId?active:null,
        path=press&&commit?pressPacket(press,e,true):null;
      if(path===false)return;
      const retired=touches.delete(e.pointerId);
      touchPositions.delete(e.pointerId);if(pinch?.ids.includes(e.pointerId))pinch=null;
      end(e,commit,path);
      if(retired)releaseCapture(e.pointerId);
    }
    const up=e=>finish(e,true),cancel=e=>finish(e,false),
      captureLost=e=>{if(canvas.hasPointerCapture?.(e.pointerId)!==true){
        touchPositions.delete(e.pointerId);if(pinch?.ids.includes(e.pointerId))pinch=null;end(e,false);
      }};
    // Captured groups normally end on the canvas; a genuine release outside
    // after capture loss must also retire its tracked id without answering.
    const outsideEnd=e=>{if(touches.has(e.pointerId)||active?.pointer===e.pointerId)finish(e,false);};
    const lose=e=>{e.preventDefault?.();lost=true;suspendReceipt();};
    const restore=()=>{lost=false;sized=null;draw();};
    const visible=()=>{if(doc?.hidden===true)suspendReceipt();else if(!parked&&!dead&&!lost)draw();};
    const hide=()=>{parked=true;suspendReceipt();};
    const show=()=>{parked=false;if(doc?.hidden!==true&&!dead&&!lost)draw();};
    const hooks={pointerdown:down,pointermove:move,pointerup:up,pointercancel:cancel,lostpointercapture:captureLost,
      webglcontextlost:lose,webglcontextrestored:restore};
    const originalTouch=canvas.style?.touchAction;
    if(canvas.style)canvas.style.touchAction='none';
    for(const [n,fn] of Object.entries(hooks))canvas.addEventListener?.(n,fn);
    canvas.addEventListener?.('wheel',wheelZoom,{passive:false});
    doc?.addEventListener?.('visibilitychange',visible);
    root.addEventListener?.('pagehide',hide);root.addEventListener?.('pageshow',show);
    root.addEventListener?.('pointerup',outsideEnd);root.addEventListener?.('pointercancel',outsideEnd);
    function dispose(){
      if(dead)return;dead=true;suspendReceipt();
      doc?.removeEventListener?.('visibilitychange',visible);
      root.removeEventListener?.('pagehide',hide);root.removeEventListener?.('pageshow',show);
      root.removeEventListener?.('pointerup',outsideEnd);root.removeEventListener?.('pointercancel',outsideEnd);
      if(canvas.style)canvas.style.touchAction=originalTouch||'';
      for(const [n,fn] of Object.entries(hooks))canvas.removeEventListener?.(n,fn);
      canvas.removeEventListener?.('wheel',wheelZoom);
      for(const o of bag)o.dispose?.();bag.clear();targets.length=pickSurfaces.length=0;renderer.dispose?.();
    }
    update({t:0,guess:null});
    return Object.freeze({update,rotate(dx,dy){releasePress();if(pinch)clearTouches();return rotate(dx,dy);},reset:()=>preset('front'),preset,dispose,getView,resize:draw,pick,ensureRouteView,
      hasRoutePresented:()=>hasPresented()&&presented.routeComplete});
  }
  // Mount a second view of the authored rig into an existing Three scene.
  // Its perspective eye and occluders come from the host, never another canvas.
  function buildInHall(T,host,{core:C=root.DigestiveRouteCore,model=C?.buildModel?.()}={}){
    if(!T?.Group||!host?.add||!C?.sample||!supported(model))return null;
    const g=geometry(T,host,model,true),cast=new T.Raycaster();
    const {exhibit,marker,pickSurfaces,targets,stands,bead,band,choices,cutMaterials,helperMaterials,FOOD_RADIUS}=g;
    const eye=new T.Vector3(),world=new T.Vector3(),dir=new T.Vector3(),scale=new T.Vector3(),
      across=new T.Vector3(),up=new T.Vector3(),aim=new T.Vector3(),end=new T.Vector3(),
      yAxis=new T.Vector3(0,1,0),zAxis=new T.Vector3(0,0,1),obstructions=new Set();
    const edgeSamples=[[.79,0],[-.79,0],[0,.79],[0,-.79],[.56,.56],[-.56,.56],[.56,-.56],[-.56,-.56]];
    // These organ triangles are static. Index contiguous rows once instead
    // of intersecting every triangle at each silhouette sample and animation tick.
    const sectionIndex=new WeakMap(),queue=[],localRay=new T.Ray(),
      inventory=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3(),way=new T.Vector3(),
      A=new T.Vector3(),B=new T.Vector3(),C0=new T.Vector3(),impact=new T.Vector3(),closest=new T.Vector3();
    function indexMesh(o){
      const geometry=o.geometry,positions=geometry.attributes.position,indices=geometry.index?.array,
        offset=geometry.drawRange.start,limit=Math.min(indices?.length??positions.count,offset+geometry.drawRange.count),
        corner=i=>indices?indices[i]:i;
      function split(lo,hi){
        const box=new T.Box3();
        if(hi-lo<=24){
          for(let i=lo;i<hi;i++)for(let j=0;j<3;j++)
            box.expandByPoint(inventory.fromBufferAttribute(positions,corner(offset+3*i+j)));
          return {box,lo,hi};
        }
        const mid=(lo+hi)>>1,left=split(lo,mid),right=split(mid,hi);
        return {box:box.copy(left.box).union(right.box),left,right};
      }
      const record={geometry,positions,corner,offset,source:split(0,Math.floor((limit-offset)/3)),
        inverse:new T.Matrix4(),world:null};
      sectionIndex.set(o,record);
      return record;
    }
    function sectionHit(o,origin,terminal,nearest=false){
      if(!o.visible)return null;
      let m=sectionIndex.get(o);
      if(!m||m.geometry!==o.geometry)m=indexMesh(o);
      if(!m.world?.equals(o.matrixWorld)){
        (m.world??=new T.Matrix4()).copy(o.matrixWorld);
        m.inverse.copy(m.world).invert();
      }
      from.copy(origin).applyMatrix4(m.inverse);to.copy(terminal).applyMatrix4(m.inverse);
      way.subVectors(to,from);
      const limit=way.lengthSq();
      if(!(limit>0))return null;
      localRay.set(from,way.normalize());
      const {offset,corner,positions}=m,side=o.material.side;
      queue.length=1;queue[0]=m.source;
      let bound=limit,result=false;
      while(queue.length){
        const n=queue.pop();
        if(!n.box.containsPoint(from)){
          const at=localRay.intersectBox(n.box,impact);
          if(!at||at.distanceToSquared(from)>bound)continue;
        }
        if(n.left){queue.push(n.right,n.left);continue;}
        for(let i=n.lo;i<n.hi;i++){
          const j=offset+3*i;
          A.fromBufferAttribute(positions,corner(j));
          B.fromBufferAttribute(positions,corner(j+1));
          C0.fromBufferAttribute(positions,corner(j+2));
          const hit=side===T.BackSide?localRay.intersectTriangle(C0,B,A,true,impact):
            localRay.intersectTriangle(A,B,C0,side!==T.DoubleSide,impact);
          if(!hit)continue;
          const dist=hit.distanceToSquared(from);
          if(dist>=bound)continue;
          if(!nearest)return true;
          bound=dist;result=true;closest.copy(hit);
        }
      }
      return result?closest.applyMatrix4(m.world):null;
    }
    let dead=false,selected,revision=0,key='',indexedHost=null;
    function update({t=0,guess=null}={}){
      if(dead)return false;
      const q=C.sample(model,t);
      if(!pt(q?.point))return false;
      marker.position.set(...q.point);marker.scale.setScalar(FOOD_RADIUS);
      marker.userData.organId=q.organId;marker.userData.t=t;revision++;
      if(guess!==selected){
        selected=guess;
        for(const [id,item] of choices){
          item.group.userData.selected=id===guess;
          item.meshes.forEach((m,i)=>{
            m.color.copy(item.original[i]);m.emissive.setHex(id===guess?0xa1662a:0);m.emissiveIntensity=id===guess?.17:0;
          });
        }
      }
      return true;
    }
    function prepareView(camera){
      if(dead||!camera?.isCamera)return false;
      camera.getWorldPosition(eye);marker.getWorldPosition(world);exhibit.getWorldScale(scale);
      if(!indexedHost?.equals(exhibit.matrixWorld)){
        // A moved host needs new inverse transforms, not a new triangle index.
        (indexedHost??=new T.Matrix4()).copy(exhibit.matrixWorld);
        exhibit.updateWorldMatrix(false,true);key='';
      }
      const stamp=[revision,eye.x,eye.y,eye.z,scale.x,scale.y,scale.z].join('|');
      if(stamp===key)return true;
      key=stamp;
      bead.updateWorldMatrix(false,false);
      const localEye=exhibit.worldToLocal(eye.clone()).sub(marker.position).normalize();
      const depth=clamp((localEye.z-.05)/.64,0,1);
      for(const group of cutMaterials)for(const m of group){m.opacity=.47+.53*depth;m.depthWrite=depth>.90;}
      for(const m of helperMaterials){m.opacity=.70+.30*depth;m.depthWrite=depth>.90;}
      const dist=world.distanceTo(eye),radius=FOOD_RADIUS*Math.max(scale.x,scale.y,scale.z);
      dir.subVectors(world,eye).normalize();
      // Test the authentic bead's silhouette, not just its centre. A
      // neighbouring opaque intestinal wall can cover much of a small
      // projected specimen while completely missing the old centre ray.
      // The fixed stands stay opaque; only actual tissue hits belong here.
      obstructions.clear();
      end.copy(eye).addScaledVector(dir,Math.max(0,dist-radius*.77));
      for(const m of targets)if(sectionHit(m,eye,end))obstructions.add(m.material);
      across.crossVectors(dir,Math.abs(dir.y)>.93?zAxis:yAxis).normalize();
      up.crossVectors(across,dir).normalize();
      for(const [x,y] of edgeSamples){
        aim.copy(world).addScaledVector(across,x*radius).addScaledVector(up,y*radius).sub(eye).normalize();
        end.copy(eye).addScaledVector(aim,dist+radius);
        const front=sectionHit(bead,eye,end,true);
        if(!front)continue;
        end.copy(front).addScaledVector(aim,-1e-6);
        for(const m of targets)if(!obstructions.has(m.material)&&sectionHit(m,eye,end))obstructions.add(m.material);
      }
      for(const m of obstructions){m.opacity=Math.min(m.opacity,.33);m.depthWrite=false;}
      marker.userData.foregroundLayers=obstructions.size;
      // In the hall physically opaque stands remain opaque. Never draw the
      // route marker through the mounted bench, neighbours or the hall itself.
      for(const m of stands.map(x=>x.material)){m.opacity=1;m.depthWrite=true;}
      return true;
    }
    function pickRay(ray,blockers=[]){
      if(dead||!ray?.isRaycaster&&typeof ray?.intersectObjects!=='function')return null;
      exhibit.updateWorldMatrix(true,true);
      const hit=ray.intersectObjects(pickSurfaces,false)[0];
      if(!hit?.object.userData.organId)return null;
      const blocker=ray.intersectObjects(blockers,true).find(h=>h.object.isMesh&&h.object.visible&&
        (Array.isArray(h.object.material)?h.object.material:[h.object.material]).some(m=>m?.visible!==false&&!m?.transparent));
      return blocker&&blocker.distance<hit.distance-1e-6?null:hit.object.userData.organId;
    }
    function dispose(){
      if(dead)return;dead=true;exhibit.removeFromParent();
      for(const resource of g.bag)resource.dispose?.();
      g.bag.clear();
    }
    update();
    return Object.freeze({root:exhibit,update,prepareView,pickRay,dispose});
  }
  return Object.freeze({create,buildInHall,FRONT});
});
