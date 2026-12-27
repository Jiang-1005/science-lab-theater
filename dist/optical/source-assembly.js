/* A teaching-model optical source. Physical outlet centers come exclusively
 * from OpticalEngine.sourceLaunches(), never a display-only beam spread. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.OpticalSourceAssembly=api;
})(globalThis,function(){
  'use strict';
  const TAU=2*Math.PI, rad=Math.PI/180, nearPlane=1e-7;
  const shellX=-2.49,shellDepth=2.31,maskDepth=.188,rearX=-2.58,rearDepth=.135,rearRelief=.07;
  const finite=Number.isFinite;
  const xy=a=>Array.isArray(a)&&a.length===2&&a.every(finite);
  const widthTol=1e-10;
  function describe(o,launches){
    if(!o||![o.x,o.y,o.angle].every(finite)||!Array.isArray(launches)||!launches.length)return null;
    const a=o.angle*rad,c=Math.cos(a),s=Math.sin(a),sites=new Map();
    for(const shot of launches){
      if(!finite(shot?.nm)||!xy(shot.p)||!xy(shot.d)||!(Math.hypot(...shot.d)>0))return null;
      const dx=shot.p[0]-o.x,dy=shot.p[1]-o.y,localX=dx*c+dy*s,localZ=dx*s-dy*c;
      // The authored solver's current source is a single front plane. Reject
      // unexpected launch reference points rather than draw a fictitious port.
      if(Math.abs(localX)>nearPlane)return null;
      const k=shot.p.join(',');
      if(!sites.has(k))sites.set(k,{x:0,z:Math.abs(localZ)<widthTol?0:localZ,p:shot.p.slice(),rays:[]});
      sites.get(k).rays.push({nm:shot.nm,p:shot.p.slice(),d:shot.d.slice()});
    }
    const ports=[...sites.values()].sort((o,p)=>o.z-p.z);
    for(let i=0;i<ports.length;i++){
      const p=ports[i],gap=Math.min(i?p.z-ports[i-1].z:Infinity,i+1<ports.length?ports[i+1].z-p.z:Infinity);
      if(!(gap>widthTol))return null;
      // Port offsets never scale; only the physical aperture fits between them.
      p.radius=Math.min(.178,gap*.34);
    }
    const clusters=[];
    for(const p of ports){
      let cl=clusters.at(-1);
      // Projection of a rigid turn/translation can perturb an exact rail gap.
      if(!cl||p.z-cl.ports.at(-1).z>1.02+widthTol){cl={ports:[]};clusters.push(cl);}
      cl.ports.push(p);
    }
    for(const c of clusters){
      const a=c.ports[0].z,b=c.ports.at(-1).z;c.mid=(a+b)/2;c.width=b-a+.98;
    }
    const lo=ports[0].z,hi=ports.at(-1).z;
    return {ports,clusters,minZ:lo,maxZ:hi,span:hi-lo,midZ:(lo+hi)/2};
  }

  // The beam cuts the straight portion of every cartridge at its optical
  // height. X/Z boundaries come from the same bodies as the 3D obstruction.
  function beamFootprint(cluster){
    const {mid,width}=cluster,h=width*.5,r=(width-rearRelief)*.5;
    return [[rearX,mid-r],[shellX,mid-r],[shellX,mid-h],[0,mid-h],
      [0,mid+h],[shellX,mid+h],[shellX,mid+r],[rearX,mid+r]];
  }

  function build(T,parent,o,{beamY=1.32,baseY=.084,launches,color}={}){
    if(!T?.Group||!parent?.isObject3D||!finite(beamY)||!finite(baseY)||beamY-baseY<.8)return null;
    const plan=describe(o,launches);
    if(!plan)return null;
    const root=new T.Group();root.name='optical-source-assembly';parent.add(root);
    root.userData={concept:'optical-source',physical:true,frontPlaneX:0,referenceBeamY:beamY,
      baseY,span:plan.span,launchCount:launches.length,portCount:plan.ports.length};
    const med=(color,roughness,metalness)=>new T.MeshStandardMaterial({color,roughness,metalness});
    const rubber=med(0x27383b,.83,.03),under=med(0x486166,.52,.35),plinth=med(0x647d80,.43,.52),
      rail=med(0x263e48,.51,.48), shell=new T.MeshPhysicalMaterial({color:0xdcdac5,roughness:.41,
        metalness:.24,clearcoat:.20,clearcoatRoughness:.51}),
      lip=med(0x9d916e,.42,.67), bezel=med(0x53616b,.44,.40), sleeve=med(0x9f8055,.34,.71),
      mount=med(0x708b8d,.38,.62), face=med(0x2f414b,.43,.47);
    const cx=-1.61,length=3.08,z0=plan.midZ,depth=plan.span+1.12,y0=baseY;
    const mesh=(name,geo,mat,x,y,z,shadow=false,host=root)=>{
      const m=new T.Mesh(geo,mat);m.name=name;m.position.set(x,y,z);
      m.castShadow=shadow;m.receiveShadow=shadow;host.add(m);return m;
    };
    const box=(name,w,h,d,m,x,y,z,shadow,host)=>mesh(name,new T.BoxGeometry(w,h,d),m,x,y,z,shadow,host);
    function round(w,h,r){
      const a=w/2,b=h/2,t=Math.min(r,a,b),s=new T.Shape();
      s.moveTo(-a+t,-b);s.lineTo(a-t,-b);s.quadraticCurveTo(a,-b,a,-b+t);s.lineTo(a,b-t);
      s.quadraticCurveTo(a,b,a-t,b);s.lineTo(-a+t,b);s.quadraticCurveTo(-a,b,-a,b-t);
      s.lineTo(-a,-b+t);s.quadraticCurveTo(-a,-b,-a+t,-b);s.closePath();return s;
    }
    const extrude=(s,depth,segments=10)=>new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,
      curveSegments:segments,steps:1});
    function bed(name,w,d,h,r,mat,x,y,z){
      const geom=extrude(round(w,d,r),h,8);geom.rotateX(-Math.PI/2);
      return mesh(name,geom,mat,x,y,z,true);
    }
    // Four non-floating supports, a real rail and a separate inset top deck.
    // The parent calls with baseY=tableHeight/rigHeight when the assembly is
    // deliberately taller in the focus presentation; horizontal dimensions
    // and launch positions are never scaled with that visual height.
    for(const i of [-1,1])for(const j of [-1,1]){
      const d=Math.max(.16,Math.min(.44,(depth-.235)*.31)),g=depth/2-d/2-.12;
      box('source-isolating-foot',.46,.086,d,rubber,cx+i*.94,y0+.043,z0+j*g,true);
    }
    bed('source-base',length,depth,.147,.21,under,cx,y0+.079,z0);
    bed('source-satin-bed',length-.10,depth-.113,.060,.17,plinth,cx,y0+.224,z0);
    for(const x of [-2.47,-.82]){
      box('source-registration-rail',.086,.070,depth-.27,rail,x,y0+.297,z0,false);
      box('source-rear-track-inlay',.041,.022,depth-.32,mount,x-.068,y0+.296,z0,false);
    }

    const lower=Math.max(y0+.37,beamY-.56),upper=beamY+.44,
      shellY=(lower+upper)/2,cartridgeHeight=upper-lower;
    // Fold the spring bridge over the rounded housing and the mask.
    // It grips above the optical plane. Even at the 1.02 cluster split,
    // two .012 returns fit inside the available .04 gap.
    function bridge(cl,pod){
      const a=cl.width*.5,k=a-.136,s=new T.Shape();
      s.moveTo(-a-.012,-.258);s.lineTo(-a-.012,-.136);
      s.quadraticCurveTo(-a-.012,.036,-k,.036);s.lineTo(k,.036);
      s.quadraticCurveTo(a+.012,.036,a+.012,-.136);s.lineTo(a+.012,-.258);
      s.lineTo(a-.012,-.258);s.lineTo(a-.012,-.136);
      s.quadraticCurveTo(a-.012,-.024,k,-.024);s.lineTo(-k,-.024);
      s.quadraticCurveTo(-a+.012,-.024,-a+.012,-.136);s.lineTo(-a+.012,-.258);
      s.closePath();
      const folded=extrude(s,.405,9);folded.rotateY(Math.PI/2);
      mesh('source-front-join-seam',folded,lip,-.449,upper,cl.mid,true,pod);
    }
    function frontPlate(cl,group){
      const plate=round(cl.width,cartridgeHeight-.038,.113);
      for(const p of cl.ports){
        const path=new T.Path();path.absarc(-(p.z-cl.mid),beamY-shellY,p.radius*1.34,0,TAU,true);
        plate.holes.push(path);
      }
      // A real through-bore exposes a recessed head. The shank seats in
      // the housing behind the mask, and no front vertex passes X = 0.
      for(const side of [-1,1]){
        const y=side>0?.285:-.259,z=side*(cl.width*.5-.118);
        const hole=new T.Path();hole.absarc(-z,y,.083,0,TAU,true);plate.holes.push(hole);
        const profile=[[0,-.21],[.043,-.21],[.043,-.057],[.08,-.031],
          [.08,-.013],[.069,-.004],[.043,-.004],[.037,-.012],[.037,-.026],[0,-.026]];
        const bolt=new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),24);
        bolt.rotateZ(-Math.PI/2);
        mesh('source-mask-fastener',bolt,sleeve,0,shellY+y,cl.mid+z,false,group);
        const drive=new T.CylinderGeometry(.035,.035,.012,6);drive.rotateZ(-Math.PI/2);
        mesh('source-mask-fastener-drive',drive,rail,-.022,shellY+y,cl.mid+z,false,group);
      }
      const geom=extrude(plate,maskDepth,20);geom.rotateY(Math.PI/2);
      return mesh('source-opaque-front-mask',geom,face,-maskDepth,shellY,cl.mid,true,group);
    }
    // This is only the rear casing's virtual relief, not an electrical
    // connector or a claim about the real source's hardware. Keep the
    // old rectangular envelope and seat; the blind recess has one
    // continuous closed surface, rather than a dark mark on a solid box.
    function rearSocket(pod,y,z){
      const hy=.158/2,hz=.28/2,hx=.15/2,verts=[],faces=[];
      const ringAt=(x,ay,az,rounded)=>{
        const first=verts.length/3;
        for(const [sz,sy] of [[1,1],[-1,1],[-1,-1],[1,-1]]){
          const rz=rounded?az*.23:0,ry=rounded?ay*.34:0;
          const corners=rounded?[[az,ay-ry],[az-rz+rz/Math.SQRT2,ay-ry+ry/Math.SQRT2],[az-rz,ay]]
            :[[az,ay*.5],[az,ay],[az*.5,ay]];
          if(sz!==sy)corners.reverse();
          for(const [u,v] of corners)verts.push(x,sy*v,sz*u);
        }
        return first;
      };
      const n=12,rear=ringAt(-hx,hy,hz,false),back=ringAt(hx,hy,hz,false),
        mouth=ringAt(-hx,hy*.67,hz*.70,true),
        bevel=ringAt(-hx+.017,hy*.56,hz*.61,true),
        well=ringAt(hx-.042,hy*.56,hz*.61,true);
      function connect(a,b,reverse=false){
        for(let i=0;i<n;i++){
          const j=(i+1)%n,q=[a+i,b+i,b+j,a+i,b+j,a+j];
          if(reverse)for(let k=0;k<q.length;k+=3)[q[k+1],q[k+2]]=[q[k+2],q[k+1]];
          faces.push(...q);
        }
      }
      function cap(r,x,reverse=false){
        const c=verts.length/3;verts.push(x,0,0);
        for(let i=0;i<n;i++){
          const j=(i+1)%n;faces.push(c,r+(reverse?j:i),r+(reverse?i:j));
        }
      }
      connect(rear,back);connect(rear,mouth,true);connect(mouth,bevel,true);connect(bevel,well,true);
      cap(back,hx,true);cap(well,hx-.042);
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(faces);
      // Keep the casing edge sharp at this small size. The sloped pocket
      // is genuine depth-tested stock, never an overlay or a fake hitbox.
      const flat=g.toNonIndexed();g.dispose();flat.computeVertexNormals();
      return mesh('source-rear-socket',flat,rail,-2.63,y,z,true,pod);
    }
    const colorOf=port=>{
      const ns=port.rays.map(r=>r.nm);
      if(new Set(ns).size>1)return 0xfff0c9; // mixed white rays share one opal outlet
      const alternate=ns[0]>=635?0xff6651:ns[0]<440?0xaa91ff:0xc8f16b;
      const supplied=typeof color==='function'?color(ns[0]):null;
      return supplied??alternate;
    };
    for(const [index,cl] of plan.clusters.entries()){
      const pod=new T.Group();pod.name='source-physical-cartridge:'+index;
      pod.userData={channelCount:cl.ports.length,physical:true};root.add(pod);
      const shellGeo=extrude(round(cl.width,cartridgeHeight,.136),shellDepth,9);
      shellGeo.rotateY(Math.PI/2);mesh('source-satin-enclosure',shellGeo,shell,shellX,shellY,cl.mid,true,pod);
      // The shells are supported onto the registered base. Vents, handle seam
      // and rear connection all remain behind the emitter face.
      const pillarLo=y0+.27,pillarHi=lower+.103;
      for(const dx of [-2.14,-.72])
        box('source-cartridge-mount',.38,pillarHi-pillarLo,Math.min(.68,cl.width*.67),rail,dx,(pillarLo+pillarHi)/2,cl.mid,true,pod);
      bridge(cl,pod);
      frontPlate(cl,pod);
      const rearGeo=extrude(round(cl.width-rearRelief,cartridgeHeight-.081,.11),rearDepth,8);
      rearGeo.rotateY(Math.PI/2);mesh('source-rear-metal-panel',rearGeo,bezel,rearX,shellY,cl.mid,true,pod);
      for(let i=0;i<4;i++)box('source-top-cooling-fin',.042,.024,Math.min(.72,cl.width-.22),
        lip,-2.23+i*.145,upper+.008,cl.mid,false,pod);
      rearSocket(pod,shellY-.126,cl.mid);
      for(const [j,port] of cl.ports.entries()){
        const portGroup=new T.Group();portGroup.name='source-physical-port:'+index+':'+j;
        portGroup.position.set(port.x,beamY,port.z);pod.add(portGroup);
        portGroup.userData={kind:'source-aperture',physical:true,radius:port.radius,
          localFront:[port.x,beamY,port.z],launchPoint:port.p.slice(),rays:port.rays};
        const r=port.radius;
        const outline=[[.84,-.183],[.89,-.109],[1,-.019],[1.05,-.006],[1.25,-.006],[1.30,-.033],
          [1.21,-.141],[1.09,-.183],[.84,-.183]].map(([a,x])=>new T.Vector2(a*r,x));
        const bore=new T.LatheGeometry(outline.reverse(),24);
        bore.rotateY(Math.PI/24).rotateZ(-Math.PI/2); // keep the optical plane off the angular seam
        mesh('source-metal-aperture-bore',bore,sleeve,0,0,0,false,portGroup);
        // Two opposing spring contacts inside the sleeve. Their tips bear
        // against the back of the emitting face. Leave the entire beam-height
        // cross-section unchanged, including rays entering a source obliquely.
        for(const sign of [-1,1]){
          const spring=new T.Shape([[-.126,.97],[-.126,.57],[-.022,.57],[0,.70],
            [-.022,.77],[-.09,.77],[-.09,.97]].map(([x,y])=>new T.Vector2(x,sign*y*r)));
          const contact=extrude(spring,.34*r);
          mesh('source-emitter-keeper',contact,mount,0,0,-.17*r,false,portGroup);
        }
        // Circle normal is +local X. Its actual polygon crosses the center at
        // x=0 exactly, so the solver's first AIR segment begins on this face.
        const disk=new T.CircleGeometry(.83*r,32);disk.rotateY(Math.PI/2);
        const surface=mesh('source-emitting-face',disk,new T.MeshBasicMaterial({color:colorOf(port),toneMapped:false}),
          0,0,0,false,portGroup);
        surface.userData={kind:'emitting-surface',physical:true,launchPoint:port.p.slice(),channelCount:port.rays.length};
      }
    }
    return root;
  }
  return Object.freeze({build,describe,beamFootprint});
});
