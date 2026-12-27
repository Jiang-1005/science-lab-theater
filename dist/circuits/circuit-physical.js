/* Geometry and input view. All voltages and currents come from circuit.js. */
((root)=>{
  'use strict';
  const cap=(x,a,b)=>Math.min(b,Math.max(a,x));
  const COLORS={R:0x207b71,E:0xd74b36,S:0xb18429,W:0x37759f};
  const height=.42,k=.02,TAP_SLOP=6;
  const trayWidth=18.75,trayDepth=9.9;
  const seatingBypasses=new WeakSet(),resistorSeats=new Map();
  const homeAzimuth=338,homeBearing=homeAzimuth*Math.PI/180;
  const benchFrontX=Math.sin(homeBearing),benchFrontZ=Math.cos(homeBearing);
  const p3=(x,y,z)=>({x,y,z});
  const point=n=>p3((n.x-460)*k,height,(n.y-240)*k);
  const mix=(a,b,t)=>a+(b-a)*t;
  const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
  function resistorNeighbors(parts,id){
    return new Set(parts.filter(p=>p.t==='R'&&(p.a===id||p.b===id)).map(p=>p.a===id?p.b:p.a));
  }
  function bridgeMidpoints(parts,a,b){
    const right=resistorNeighbors(parts,b);
    return [...resistorNeighbors(parts,a)].filter(id=>id!==a&&id!==b&&right.has(id)).length>=2;
  }
  function clearBridgePost(pin,pins,branches,from) {
    // At jack height the terminal collar reaches .175 from its axis.
    // Bound the actual axial-resistor profile (including enamel and pins)
    // by two capsules; .01 is an assembly margin, never a current rule.
    const barriers=branches.filter(({part})=>part.t==='R'&&part.a!==pin.id&&part.b!==pin.id)
      .flatMap(({mid,ux,uz,length})=>[
        {mid,ux,uz,half:Math.min(length*.69,1.08)*.5,r:Math.min(.186,length*.166)*1.015+.175+.01},
        {mid,ux,uz,half:length*.5,r:Math.min(.033,length*.166*.238)+.175+.01}
      ]);
    const segmentDistance=(x,z,ax,az,bx,bz)=>{
      const dx=bx-ax,dz=bz-az, length=dx*dx+dz*dz;
      const t=length>1e-12?cap(((x-ax)*dx+(z-az)*dz)/length,0,1):0;
      return Math.hypot(x-ax-dx*t,z-az-dz*t);
    };
    function nearest({mid,ux,uz,half},x,z) {
      const along=cap((x-mid.x)*ux+(z-mid.z)*uz,-half,half);
      return [mid.x+ux*along,mid.z+uz*along];
    }
    const overlap=(b,x,z)=>{
      const [a,c]=nearest(b,x,z);
      return Math.hypot(x-a,z-c)+1e-7<b.r;
    };
    function crosses(b,x,z){
      if(!from||overlap(b,from.x,from.z))return false;
      const {mid,ux,uz,half,r}=b,
        ax=mid.x-ux*half,az=mid.z-uz*half,bx=mid.x+ux*half,bz=mid.z+uz*half;
      const dx=x-from.x,dz=z-from.z, ex=bx-ax,ez=bz-az, d=dx*ez-dz*ex;
      if(Math.abs(d)>1e-12){
        const qx=ax-from.x,qz=az-from.z,t=(qx*ez-qz*ex)/d,u=(qx*dz-qz*dx)/d;
        if(t>=0&&t<=1&&u>=0&&u<=1)return true;
      }
      return Math.min(
        segmentDistance(ax,az,from.x,from.z,x,z),
        segmentDistance(bx,bz,from.x,from.z,x,z),
        segmentDistance(x,z,ax,az,bx,bz),
        segmentDistance(from.x,from.z,ax,az,bx,bz)
      )+1e-7<r;
    }
    const occupying=barriers.filter(b=>overlap(b,pin.x,pin.z)||crosses(b,pin.x,pin.z));
    if(!occupying.length)return false;
    const otherPosts=[...pins.values()].filter(q=>q!==pin);
    function open(x,z){
      return x>=-9.02&&x<=9.02&&z>=-4.53&&z<=4.53&&
        !barriers.some(b=>overlap(b,x,z)||crosses(b,x,z))&&
        !otherPosts.some(q=>Math.hypot(x-q.x,z-q.z)<.42);
    }
    // An isolated obstacle has an exact closest perpendicular outlet. Near
    // multiple solids, inspect the local neighborhood, not the whole bench.
    let fit=null,best=.64;
    function offer(x,z){
      const d=Math.hypot(x-pin.x,z-pin.z);
      if(d<best&&open(x,z)){best=d;fit=[x,z];}
    }
    for(const b of occupying){
      const [x,z]=nearest(b,pin.x,pin.z);
      const dx=pin.x-x,dz=pin.z-z,d=Math.hypot(dx,dz),r=b.r+.001;
      if(d>1e-7)offer(x+dx*r/d,z+dz*r/d);
      else for(const side of [-1,1])offer(x-b.uz*side*r,z+b.ux*side*r);
    }
    for(let r=.015;r<best;r+=.015)for(let i=0;i<48;i++){
      const angle=i*(Math.PI/24);
      offer(pin.x+r*Math.cos(angle),pin.z+r*Math.sin(angle));
    }
    // When a held post is dragged far through a solid, keep its last
    // reachable side rather than teleport across or change the circuit.
    if(!fit&&from&&open(from.x,from.z))fit=[from.x,from.z];
    if(!fit)return false;
    if(Math.hypot(fit[0]-pin.x,fit[1]-pin.z)<1e-9)return false;
    [pin.x,pin.z]=fit;return true;
  }
  // Keep a parallel instrument bank on the work surface. Its shared jacks
  // stay where the teacher placed them; flexible leads follow the cabinets.
  function seatParallelBanks(branches,pins){
    const banks=new Map(),solids=branches.filter(b=>b.part.t!=='W');
    for(const b of branches){
      const k=[b.a.id,b.b.id].sort().join('\0');
      if(!banks.has(k))banks.set(k,[]);
      banks.get(k).push(b);
    }
    // Existing housing half-widths; along the lead axis include both lugs.
    const breadth=b=>b.part.t==='E'?.52*(.67+.60*Math.min(1,b.length/2.7))*Math.min(1,b.length/1.25):
      b.part.t==='S'?.387*Math.min(1,b.length/2.25):1.015*Math.min(.186,b.length*.166);
    const radius=(b,x,z)=>Math.abs(b.ux*x+b.uz*z)*b.length/2+Math.abs(b.ux*z-b.uz*x)*breadth(b);
    for(const bank of banks.values()){
      if(bank.length<2||!bank.some(b=>b.part.t==='E')||bank.some(b=>b.part.t==='W'))continue;
      const v=bank[0],nx=-v.uz,nz=v.ux;
      let lo=-Infinity,hi=Infinity;
      function fit(pos,normal,extent,half){
        const room=half-extent;
        if(Math.abs(normal)<1e-9){if(Math.abs(pos)>room+1e-8)hi=-Infinity;return;}
        const a=(-room-pos)/normal,b=(room-pos)/normal;
        lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));
      }
      for(const b of bank){
        fit(b.mid.x,nx,radius(b,1,0),trayWidth/2);
        fit(b.mid.z,nz,radius(b,0,1),trayDepth/2);
      }
      if(lo>hi||(lo<=0&&hi>=0))continue;
      let legal=[[lo,hi]];
      // Exclude only the open interval where every projected axis overlaps.
      // A different legal spacing can put the rack past an unused jack.
      function avoid(axes,keepOld=false){
        const allowance=keepOld?Math.min(0,Math.max(...axes.map(([d,,r])=>Math.abs(d)-r))):0;
        let a=-Infinity,c=Infinity;
        for(const [d,v,radius] of axes){
          const r=radius+allowance;
          if(r<=0)return;
          if(Math.abs(v)<1e-9){if(Math.abs(d)>=r-1e-9)return;continue;}
          const p=(-r-d)/v,q=(r-d)/v;a=Math.max(a,Math.min(p,q));c=Math.min(c,Math.max(p,q));
        }
        if(a>=c-1e-9)return;
        legal=legal.flatMap(([l,h])=>c<=l||a>=h?[[l,h]]:[...(l<=a?[[l,a]]:[]),...(c<=h?[[c,h]]:[])]);
      }
      for(const b of bank){
        const x=b.mid.x,z=b.mid.z,ax=[[b.ux,b.uz],[-b.uz,b.ux]];
        avoid([[b.lateral,-b.uz*nx+b.ux*nz,Math.sqrt(Math.max(0,.42**2-((dist(b.a,b.b)-b.length)/2)**2))]]);
        for(const p of pins.values())avoid(ax.map(([u,v])=>[
          (x-p.x)*u+(z-p.z)*v,nx*u+nz*v,radius(b,u,v)+.175]),true);
        for(const q of solids)if(!bank.includes(q))avoid([...ax,[q.ux,q.uz],[-q.uz,q.ux]].map(([u,v])=>[
          (x-q.mid.x)*u+(z-q.mid.z)*v,nx*u+nz*v,radius(b,u,v)+radius(q,u,v)]),true);
        if(!legal.length)break;
      }
      if(!legal.length)continue; // No room for this bank without a collision.
      const t=legal.map(([l,h])=>cap(0,l,h)).reduce((a,b)=>Math.abs(a)<=Math.abs(b)?a:b);
      const dx=nx*t,dz=nz*t,offset=b=>b.lateral-b.uz*dx+b.ux*dz;
      for(const b of bank){
        b.lateral=offset(b);
        for(const p of [b.mid,b.left,b.right]){p.x+=dx;p.z+=dz;}
      }
    }
  }
  // Two independent axial components can cross in the schematic while
  // their ceramic bodies cannot occupy the same place on the real tray.
  // This is a narrow local seating pass, never an electrical join or a
  // general solver for a crowded board; only a pair with no other ceramic
  // collision is eligible. No post/branch identity or nominal value moves.
  function junctions(branches){
    const fans=new Map(),ends=new Map();
    for(const b of branches){
      const pair={};ends.set(b,pair);
      for(const key of ['a','b']){
        const pin=b[key],to=b.part.t==='W'?b[key==='a'?'b':'a']:key==='a'?b.left:b.right;
        const angle=Math.atan2(to.z-pin.z,to.x-pin.x);
        if(!fans.has(pin))fans.set(pin,[]);
        fans.get(pin).push({pair,key,angle});
      }
    }
    const shared=new Set();
    for(const [pin,ports] of fans){
      const count=ports.length;
      if(count<2)continue;
      shared.add(pin);
      ports.sort((a,b)=>a.angle-b.angle);
      // When several parallel devices lie on one side, a full circle
      // sends the two outside boots back through their neighbours.
      // Start after the largest empty sector and use the occupied arc.
      const circle=2*Math.PI,radius=.14;
      let step=circle/count;
      let gathered=false;
      if(count>=4){
        let gap=0,start=0;
        for(let i=0;i<count;i++){
          const next=ports[i].angle-(i?ports[i-1].angle:ports[count-1].angle-circle);
          if(next>gap){gap=next;start=i;}
        }
        gathered=count<=6&&gap>Math.PI;
        if(count>4||gathered){
          ports.push(...ports.splice(0,start));
          step=Math.min(step,Math.max(Math.PI,circle-gap)/(count-1));
        }
      }
      const limit=radius*Math.sin(step/2)/1.36;
      let x=0,z=0;
      ports.forEach(({angle},i)=>{x+=Math.cos(angle-step*i);z+=Math.sin(angle-step*i);});
      const phase=Math.hypot(x,z)<1e-8?ports[0].angle:Math.atan2(z,x);
      ports.forEach(({pair,key},i)=>{
        const a=phase+i*step;
        pair[key]={x:radius*Math.cos(a),y:.495-height,z:radius*Math.sin(a),limit,...(gathered?{fan:true}:{})};
      });
    }
    return {ends,shared};
  }
  // A legal node drag can also put a resistor deep inside a power cabinet.
  // Use the actual middle-height silhouette, including bevels and the
  // tapered ceramic ends. These are the existing model coordinates, not
  // collision envelopes padded into empty space or new physical values.
  const worldOutline=(b,local)=>local.map(([x,z])=>
    [b.mid.x+b.ux*x-b.uz*z,b.mid.z+b.uz*x+b.ux*z]);
  function cabinetOutline(b){
    const w=Math.min(2.64,b.length*.66),
      d=(.67+.60*Math.min(1,b.length/2.7))*Math.min(1,b.length/1.25),
      bevel=.468+.032*Math.SQRT1_2;
    const corner=[[.5,.468],[bevel,bevel],[.468,.5]];
    return worldOutline(b,[...corner,...corner.slice().reverse().map(([x,z])=>[-x,z]),
      ...corner.map(([x,z])=>[-x,-z]),...corner.slice().reverse().map(([x,z])=>[x,-z])]
      .map(([x,z])=>[x*w,z*d]));
  }
  function ceramicOutline(b){
    const w=Math.min(b.length*.69,1.08)*.5,r=Math.min(.186,b.length*.166),profile=[
      [-1,.49],[-.984,.69],[-.941,.84],[-.883,.948],[-.755,1],
      [.755,1],[.883,.948],[.941,.84],[.984,.69],[1,.49]];
    return worldOutline(b,[...profile,...profile.slice().reverse().map(([x,z])=>[x,-z])]
      .map(([x,z])=>[x*w,z*r]));
  }
  function outlineOverlap(left,right){
    for(const poly of [left,right])for(let i=0;i<poly.length;i++){
      const [x,z]=poly[i],[X,Z]=poly[(i+1)%poly.length],len=Math.hypot(X-x,Z-z);
      if(len<1e-9)continue;
      const nx=(Z-z)/len,nz=(x-X)/len,project=p=>p[0]*nx+p[1]*nz,
        u=left.map(project),v=right.map(project);
      if(Math.min(Math.max(...u),Math.max(...v))-Math.max(Math.min(...u),Math.min(...v))<=.0001)return false;
    }
    return true;
  }
  function cabinetOverlap(a,b){return outlineOverlap(cabinetOutline(a),ceramicOutline(b));}
  // A fixed metal contact of a knife switch is genuinely solid at the
  // resistor's equatorial height. Do not regard its open chassis as a box.
  // Use interior cross-sections of the existing post and the bronze cheeks;
  // the latter's bevel is excluded by the .86 core.
  function switchFixedOverlap(a,b){
    const u=Math.min(1,a.length/2.25),ceramic=ceramicOutline(b);
    const rect=(x,z,h,w)=>worldOutline(a,[[x-h,z-w],[x+h,z-w],[x+h,z+w],[x-h,z+w]]);
    const circle=x=>worldOutline(a,Array.from({length:24},(_,i)=>{
      const t=i*Math.PI/12;return [x+.101*u*Math.cos(t),.101*u*Math.sin(t)];
    }));
    return [-1,1].some(k=>outlineOverlap(circle(k*.376*a.length),ceramic))||
      [-1,1].some(k=>outlineOverlap(rect(-.235*a.length,k*.124*u,.162*u*.43,.091*u*.43),ceramic));
  }
  function seatIndependentResistors(branches,pins,independentPage=false){
    const resistors=branches.filter(b=>b.part.t==='R'),solids=branches.filter(b=>b.part.t!=='W');
    if(resistors.length<2&&(!independentPage||!resistors.length))return;
    const radius=b=>Math.min(.186,b.length*.166);
    const shape=(b,core=false)=>({b,half:core?Math.min(b.length*.69,1.08)*.755*.5:b.length*.5,
      wide:core?radius(b)*Math.cos(Math.PI/36):b.part.t==='R'?radius(b)*1.015:
        b.part.t==='E'?.52*(.67+.60*Math.min(1,b.length/2.7))*Math.min(1,b.length/1.25):.387*Math.min(1,b.length/2.25)});
    const span=(s,x,z)=>Math.abs(s.b.ux*x+s.b.uz*z)*s.half+Math.abs(s.b.ux*z-s.b.uz*x)*s.wide;
    const axes=b=>[[b.ux,b.uz],[-b.uz,b.ux]];
    const overlap=(a,b,pad)=>[...axes(a.b),...axes(b.b)].every(([x,z])=>
      Math.abs((b.b.mid.x-a.b.mid.x)*x+(b.b.mid.z-a.b.mid.z)*z)<span(a,x,z)+span(b,x,z)+pad);
    const separate=(a,b)=>![a.a,a.b].some(n=>n===b.a||n===b.b);
    const pairs=[],degree=new Map();
    for(let i=0;i<resistors.length;i++)for(let j=i+1;j<resistors.length;j++){
      const a=resistors[i],b=resistors[j];
      if(!separate(a,b)||!overlap(shape(a,true),shape(b,true),-.004))continue;
      pairs.push([a,b]);for(const s of [a,b])degree.set(s,(degree.get(s)||0)+1);
    }
    const supplyPairs=[];
    if(independentPage)for(const a of solids)if(a.part.t==='E')for(const b of resistors)
      if(cabinetOverlap(a,b))supplyPairs.push([a,b]);
    const switchPairs=[];
    if(independentPage)for(const a of solids)if(a.part.t==='S')for(const b of resistors)
      if([a.a,a.b].some(q=>q===b.a||q===b.b)&&switchFixedOverlap(a,b))switchPairs.push([a,b]);
    if(!pairs.length&&!supplyPairs.length&&!switchPairs.length)return;
    // Repeated renders for a new value, selection, or camera have exactly
    // the same authored geometry. Cache only the complete physical input,
    // not the electrical state; an edited post invalidates the key.
    const key=JSON.stringify([branches.map(b=>[b.part.id,b.part.t,b.a.id,b.b.id,
      b.a.x,b.a.z,b.b.x,b.b.z,b.mid.x,b.mid.z,b.ux,b.uz,b.length,b.lateral,b.clearance]),
      [...pins.values()].map(p=>[p.id,p.x,p.z]),independentPage]);
    function apply(b,fit){
      const shift=p=>({...p,x:p.x+fit.dx,z:p.z+fit.dz});
      b.mid=shift(b.mid);b.left=shift(b.left);b.right=shift(b.right);
      b.lateral+=fit.v;b.clearance+=fit.raise;if(fit.leadBias)b.leadBias=fit.leadBias;
    }
    if(resistorSeats.has(key)){
      for(const fit of resistorSeats.get(key)){const b=branches.find(b=>b.part.id===fit.id);if(b)apply(b,fit);}
      return;
    }
    const seats=[];
    const point=(b,p)=>[(p.x-b.mid.x)*b.ux+(p.z-b.mid.z)*b.uz,p.y-height,
      -(p.x-b.mid.x)*b.uz+(p.z-b.mid.z)*b.ux];
    const insideBoard=s=>Math.abs(s.b.mid.x)+span(s,1,0)<trayWidth*.5-.04&&
      Math.abs(s.b.mid.z)+span(s,0,1)<trayDepth*.5-.04;
    const nodeClear=(s,p)=>{
      const [x,,z]=point(s.b,p);
      return Math.hypot(Math.max(0,Math.abs(x)-s.half),Math.max(0,Math.abs(z)-s.wide))>.220;
    };
    // The lead curve used by wire() has the same zero-bias smoothstep
    // centreline and raised interior. Test that centreline's small swept
    // clearance against the original solid bodies before relocating.
    function paths(b){
      return [[b.a,b.left],[b.right,b.b]].map(([a,z])=>{
        const lift=Math.max(Math.abs(z.y-a.y)*.26+.04,cap(.17+b.clearance,.09,1.42));
        const out=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
        for(let i=0;i<=40;i++){
          const t=i/40,u=t*t*(3-2*t),q=p3(mix(a.x,z.x,u),mix(a.y,z.y,u)+4*lift*t*(1-t),mix(a.z,z.z,u));
          lo[0]=Math.min(lo[0],q.x);lo[1]=Math.min(lo[1],q.y);lo[2]=Math.min(lo[2],q.z);
          hi[0]=Math.max(hi[0],q.x);hi[1]=Math.max(hi[1],q.y);hi[2]=Math.max(hi[2],q.z);
          out.push(q);
        }
        out.lo=lo;out.hi=hi;
        return out;
      });
    }
    function touches(path,s,independentRoof=false){
      // The independent page has the low, front readout. Its true upper
      // envelope includes the sloped display and its print seat. The
      // native hall's tall rear display keeps the original conservative
      // limit, as do all original independent-R/R passes.
      const q=Math.min(1,s.b.length/2.7),frontRoof=.62+.13*q-.016+.204*q+.035+.05-height;
      const y0=s.vertical?.[0]??(s.b.part.t==='R'?-s.wide:-height),y1=s.vertical?.[1]??(s.b.part.t==='R'?s.wide:s.b.part.t==='E'?(independentRoof?frontRoof:1.7):1.15);
      const low=[-s.half-.08,y0-.08,-s.wide-.08],high=[s.half+.08,y1+.08,s.wide+.08];
      const x=s.b.mid.x,z=s.b.mid.z,rx=span(s,1,0)+.16,rz=span(s,0,1)+.16;
      if(path.hi[0]<x-rx||path.lo[0]>x+rx||path.hi[2]<z-rz||path.lo[2]>z+rz||
         path.hi[1]<height+y0-.08||path.lo[1]>height+y1+.08)return false;
      let a=point(s.b,path[0]);
      for(let i=1;i<path.length;i++){
        const b=point(s.b,path[i]);let l=0,h=1;
        for(let k=0;k<3;k++){
          const d=b[k]-a[k];
          if(Math.abs(d)<1e-12){if(a[k]<low[k]||a[k]>high[k]){l=1;h=0;break;}}
          else{const f=(low[k]-a[k])/d,g=(high[k]-a[k])/d;l=Math.max(l,Math.min(f,g));h=Math.min(h,Math.max(f,g));}
          if(l>h)break;
        }
        if(l<=h)return true;a=b;
      }
      return false;
    }
    // Compare actual smoothstep polylines by closest segment pairs, with
    // a margin for the thicker insulating boot and curve tessellation.
    function pointSegment(p,a,b){
      const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,u=p.x-a.x,v=p.y-a.y,w=p.z-a.z;
      const t=cap((x*u+y*v+z*w)/(x*x+y*y+z*z||1),0,1);
      return (u-x*t)**2+(v-y*t)**2+(w-z*t)**2;
    }
    function segmentGap(a,b,c,d){
      const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=d.x-c.x,vy=d.y-c.y,vz=d.z-c.z,
        wx=a.x-c.x,wy=a.y-c.y,wz=a.z-c.z,U=ux*ux+uy*uy+uz*uz,V=vx*vx+vy*vy+vz*vz,
        uv=ux*vx+uy*vy+uz*vz,uw=ux*wx+uy*wy+uz*wz,vw=vx*wx+vy*wy+vz*wz,D=U*V-uv*uv;
      let m=Math.min(pointSegment(a,c,d),pointSegment(b,c,d),pointSegment(c,a,b),pointSegment(d,a,b));
      if(D>1e-15){
        const s=(uv*vw-V*uw)/D,t=(U*vw-uv*uw)/D;
        if(s>=0&&s<=1&&t>=0&&t<=1)m=Math.min(m,(wx+s*ux-t*vx)**2+(wy+s*uy-t*vy)**2+(wz+s*uz-t*vz)**2);
      }
      return m;
    }
    function spaced(one,two){
      const margin=.150,m2=margin*margin,gap=(l,h,L,H)=>Math.max(0,l-H,L-h);
      if(gap(one.lo[0],one.hi[0],two.lo[0],two.hi[0])**2+
        gap(one.lo[1],one.hi[1],two.lo[1],two.hi[1])**2+
        gap(one.lo[2],one.hi[2],two.lo[2],two.hi[2])**2>=m2)return true;
      for(let i=1;i<one.length;i++){
        const a=one[i-1],b=one[i],lx=Math.min(a.x,b.x),hx=Math.max(a.x,b.x),
          ly=Math.min(a.y,b.y),hy=Math.max(a.y,b.y),lz=Math.min(a.z,b.z),hz=Math.max(a.z,b.z);
        if(gap(lx,hx,two.lo[0],two.hi[0])**2+gap(ly,hy,two.lo[1],two.hi[1])**2+
          gap(lz,hz,two.lo[2],two.hi[2])**2>=m2)continue;
        for(let j=1;j<two.length;j++){
          const c=two[j-1],d=two[j];
          if(gap(lx,hx,Math.min(c.x,d.x),Math.max(c.x,d.x))**2+
            gap(ly,hy,Math.min(c.y,d.y),Math.max(c.y,d.y))**2+
            gap(lz,hz,Math.min(c.z,d.z),Math.max(c.z,d.z))**2>=m2)continue;
          if(segmentGap(a,b,c,d)<m2)return false;
        }
      }
      return true;
    }
    for(const [a,b] of pairs){
      if(degree.get(a)!==1||degree.get(b)!==1)continue;
      const others=solids.filter(q=>q!==b).map(q=>shape(q)),fixedPaths=paths(a);
      let fit=null,trials=0;
      function offer(u,v,raises=[0,.12,.24,.36,.48,.60,.75,.90]){
        const dx=b.ux*u-b.uz*v,dz=b.uz*u+b.ux*v,shifted=p=>({...p,x:p.x+dx,z:p.z+dz});
        const candidate={...b,mid:shifted(b.mid),left:shifted(b.left),right:shifted(b.right),lateral:b.lateral+v};
        const s=shape(candidate);
        if(!insideBoard(s)||[...pins.values()].some(p=>!nodeClear(s,p))||
          others.some(q=>overlap(s,q,.025))||fixedPaths.some(path=>touches(path,s)))return null;
        for(const raise of raises){
          if(++trials>320)return null;
          candidate.clearance=b.clearance+raise;
          const leads=paths(candidate);
          if(leads.some(path=>others.some(q=>touches(path,q)))||
            leads.some(path=>fixedPaths.some(q=>!spaced(path,q))))continue;
          return {id:b.part.id,dx,dz,v,raise};
        }
        return null;
      }
      // An overlapping collinear pair is first separated sideways; looking
      // for a free seat along the same occupied axis merely wastes a
      // quadratic lead search. Refine the successful normal interval.
      const collinear=Math.abs(a.ux*b.uz-a.uz*b.ux)<1e-6&&
        Math.abs((a.mid.x-b.mid.x)*b.uz-(a.mid.z-b.mid.z)*b.ux)<.05;
      if(collinear){
        // A collinear pair normally needs lateral room, not a taller
        // flexible lead. Prefer its original arch if a safe normal seat
        // exists; this also avoids needless repeated virtual cable trials.
        // Search coarse normal intervals first, then refine the earliest
        // available interval. If none succeeds, keep the bounded full
        // raised-lead search below; never claim an untested seat.
        for(let i=1;i<=7&&!fit&&trials<=320;i++){
          const reach=Math.min(3.2,i*.48);
          for(const side of [1,-1])if(!fit)fit=offer(0,reach*side,[0]);
          if(fit){
            const found=fit,lo=(i-1)*.48;
            for(let j=1;j<=11;j++){
              const v=lo+j*.04;if(v>=reach)break;
              for(const side of [1,-1]){const f=offer(0,v*side,[0]);if(f){fit=f;break;}}
              if(fit!==found)break;
            }
          }
        }
      }
      // For an ordinary crossing retain the small deterministic two-axis
      // search, with a bounded number of expensive clearance proposals.
      for(let i=1;i<=40&&!fit&&trials<=320;i++){
        const reach=i*.08;
        for(let j=0;j<24&&!fit&&trials<=320;j++){
          const angle=j*Math.PI/12;fit=offer(reach*Math.sin(angle),reach*Math.cos(angle));
        }
      }
      // A crowded pair with no legal local seat is not given an invented
      // collision-free result: keep its authored placement unchanged.
      if(fit){apply(b,fit);seats.push(fit);}
    }
    // Same crowded-board rule as the existing independent R/R pass. Move
    // only an otherwise-unseated ceramic body, not a cabinet or the jack
    // that the teacher actually moved. Prefer a small orthogonal seat;
    // retain the original physical lead anchor and test its route.
    for(const [a,b] of supplyPairs){
      if(supplyPairs.filter(p=>p[1]===b).length!==1||degree.has(b)||
         !cabinetOverlap(a,b))continue;
      const others=solids.filter(q=>q!==b).map(q=>shape(q)),routes=[];
      for(const q of solids)if(q!==b){
        const [first,last]=paths(q);
        routes.push({path:first,pins:[q.a]},{path:last,pins:[q.b]});
      }
      const rises=jumperRises(branches),bows=jumperBiases(branches,rises);
      for(const q of branches)if(q.part.t==='W'){
        const a=q.a,end=q.b,dx=end.x-a.x,dz=end.z-a.z,flat=Math.hypot(dx,dz),
          nx=flat>1e-7?-dz/flat:1,nz=flat>1e-7?dx/flat:0,
          bend=(bows.get(q)??cap(q.lateral*.44,-.55,.55))+(flat<1e-7?.15:0),
          lift=Math.max(Math.abs(end.y-a.y)*.26+.04,cap(rises.get(q)??(.17+q.clearance),.09,1.42));
        const path=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
        for(let i=0;i<=80;i++){
          const t=i/80,u=t*t*(3-2*t),ease=16*t*t*(1-t)*(1-t),
            p=p3(mix(a.x,end.x,u)+nx*bend*ease,mix(a.y,end.y,u)+4*lift*t*(1-t),mix(a.z,end.z,u)+nz*bend*ease);
          path.push(p);[p.x,p.y,p.z].forEach((v,k)=>{lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v)});
        }
        path.lo=lo;path.hi=hi;routes.push({path,pins:[q.a,q.b]});
      }
      // The two connections at a *shared* post intentionally meet on its
      // existing common shoulder. Compare the flexible curves beyond that
      // shoulder/short boot region, never discard a separate unshared lead.
      function beyond(path,pin){
        const q=path.filter(p=>Math.hypot(p.x-pin.x,p.y-pin.y,p.z-pin.z)>.34);
        if(q.length<2)return null;
        q.lo=[Math.min(...q.map(p=>p.x)),Math.min(...q.map(p=>p.y)),Math.min(...q.map(p=>p.z))];
        q.hi=[Math.max(...q.map(p=>p.x)),Math.max(...q.map(p=>p.y)),Math.max(...q.map(p=>p.z))];
        return q;
      }
      let fit=null,trials=0;
      function offer(u,v,raises=[0,.12,.24,.36,.48,.60,.75,.90]){
        const dx=b.ux*u-b.uz*v,dz=b.uz*u+b.ux*v,shift=p=>({...p,x:p.x+dx,z:p.z+dz});
        const candidate={...b,mid:shift(b.mid),left:shift(b.left),right:shift(b.right),lateral:b.lateral+v};
        const s=shape(candidate);
        if(!insideBoard(s)||[...pins.values()].some(p=>!nodeClear(s,p))||
           others.some(q=>overlap(s,q,.025))||routes.some(q=>touches(q.path,s)))return null;
        for(const raise of raises){
          if(++trials>480)return null;
          candidate.clearance=b.clearance+raise;
          const leads=paths(candidate);
          if(leads.some(path=>others.some(q=>touches(path,q,true))))continue;
          if(leads.some((path,i)=>routes.some(q=>{
            const pin=i===0?b.a:b.b;if(!q.pins.includes(pin))return !spaced(path,q.path);
            const left=beyond(path,pin),right=beyond(q.path,pin);
            return left&&right&&!spaced(left,right);
          })))continue;
          return {id:b.part.id,dx,dz,v,raise};
        }
        return null;
      }
      for(let i=1;i<=40&&!fit&&trials<=480;i++){
        const reach=i*.08;
        for(let j=0;j<16&&!fit&&trials<=480;j++){
          // Try normal displacement first; lead lengths stay predictable.
          const angle=j*Math.PI/8;fit=offer(reach*Math.sin(angle),reach*Math.cos(angle));
        }
      }
      // A terminal lies close beside the source's narrow metal contact in
      // a few legitimate layouts. The old full-width envelope across the
      // whole lead axis rejects every ordinary flexible arch there, even
      // though the cabinet actually ends well before its contact. After
      // the original search refuses a seat, try one local normal move and
      // one gently bent lead. This is an independent-page virtual layout
      // only; never route through a solid or hide one from the teacher.
      if(!fit)fit=seatBentLead(a,b);
      if(fit){apply(b,fit);seats.push(fit);}
    }
    // An isolated shared-post R/S overlap may use the same proven flexible
    // lead route search, with the switch's own chassis/contact clearance.
    // Do not move the switch, the post, or a body that already has a seat.
    if(switchPairs.length===1&&supplyPairs.length===0){
      const [a,b]=switchPairs[0];
      if(!degree.has(b)&&switchFixedOverlap(a,b)){
        const fit=seatBentLead(a,b,true);
        if(fit){apply(b,fit);seats.push(fit);}
      }
    }
    function seatBentLead(source,resistor,forSwitch=false){
      // Keep this an isolated fallback, not a global routing optimizer.
      // Multiple direct jumpers can have a separate established bow
      // arrangement; do not change that arrangement to rescue this body.
      if((forSwitch?switchPairs.length!==1||solids.filter(q=>q.part.t==='S').length!==1:supplyPairs.length!==1)||
         branches.filter(q=>q.part.t==='W').length>1||solids.filter(q=>q.part.t==='E').length!==1)return null;
      const degree=new Map();
      for(const q of branches)for(const p of [q.a,q.b])degree.set(p,(degree.get(p)||0)+1);
      if([resistor.a,resistor.b].some(p=>degree.get(p)>2))return null;
      // The R/S trials below are one immutable authored layout and one
      // resistor's normal displacement / lead parameters. Memoize only
      // exact repeated inputs and unchanged predicate results within this
      // invocation. Never carry curve/shape data into a different layout,
      // change the trial order/count, or reuse a merely nearby seat.
      const curveMemo=forSwitch?new Map():null,fanMemo=forSwitch?new Map():null,
        bodyMemo=forSwitch?new Map():null,obstacleMemo=forSwitch?new WeakMap():null,
        touching=forSwitch?new WeakMap():null,roofTouching=forSwitch?new WeakMap():null,
        spacing=forSwitch?new WeakMap():null,segmentBounds=forSwitch?new WeakMap():null;
      const numKey=n=>Object.is(n,-0)?'-0':String(n),
        endKey=e=>e?[numKey(e.x),numKey(e.y),numKey(e.z),e.fan?'1':'0'].join(','):'-';
      function exactPair(memo,a,b,test){
        if(!memo)return test();
        let values=memo.get(a);if(!values)memo.set(a,values=new WeakMap());
        if(values.has(b))return values.get(b);
        const value=test();values.set(b,value);return value;
      }
      // Tighten only the broad phase of the same segment-pair test.
      // Each block contains the true AABB of every constituent segment.
      // If the distance to that union already reaches the very same margin,
      // every constituent pair would have been skipped by spaced(). Keep
      // original pair order, threshold, and exact segmentGap for survivors.
      function indexed(path){
        if(segmentBounds.has(path))return segmentBounds.get(path);
        const count=path.length-1,blocks=Math.ceil(count/8),
          bounds=new Float64Array(count*6),unions=new Float64Array(blocks*6);
        for(let i=0;i<count;i++){
          const a=path[i],b=path[i+1],j=i*6,k=Math.floor(i/8)*6;
          bounds[j]=Math.min(a.x,b.x);bounds[j+1]=Math.min(a.y,b.y);bounds[j+2]=Math.min(a.z,b.z);
          bounds[j+3]=Math.max(a.x,b.x);bounds[j+4]=Math.max(a.y,b.y);bounds[j+5]=Math.max(a.z,b.z);
          if(i%8===0){for(let n=0;n<6;n++)unions[k+n]=bounds[j+n];}
          else for(let n=0;n<3;n++){
            unions[k+n]=Math.min(unions[k+n],bounds[j+n]);
            unions[k+n+3]=Math.max(unions[k+n+3],bounds[j+n+3]);
          }
        }
        const result={count,blocks,bounds,unions};segmentBounds.set(path,result);return result;
      }
      function indexedSpaced(one,two){
        const m2=.150*.150,gap=(l,h,L,H)=>Math.max(0,l-H,L-h),
          far=(a,b)=>gap(a.lo[0],a.hi[0],b.lo[0],b.hi[0])**2+
            gap(a.lo[1],a.hi[1],b.lo[1],b.hi[1])**2+
            gap(a.lo[2],a.hi[2],b.lo[2],b.hi[2])**2>=m2,
          farPath=(a,i,b)=>gap(a[i],a[i+3],b.lo[0],b.hi[0])**2+
            gap(a[i+1],a[i+4],b.lo[1],b.hi[1])**2+gap(a[i+2],a[i+5],b.lo[2],b.hi[2])**2>=m2,
          farBounds=(a,i,b,j)=>gap(a[i],a[i+3],b[j],b[j+3])**2+
            gap(a[i+1],a[i+4],b[j+1],b[j+4])**2+gap(a[i+2],a[i+5],b[j+2],b[j+5])**2>=m2;
        if(far(one,two))return true;
        const left=indexed(one),right=indexed(two);
        for(let i=0;i<left.count;i++){
          const x=i*6;if(farPath(left.bounds,x,two))continue;
          for(let block=0;block<right.blocks;block++){
            if(farBounds(left.bounds,x,right.unions,block*6))continue;
            for(let j=block*8,end=Math.min(j+8,right.count);j<end;j++){
              if(farBounds(left.bounds,x,right.bounds,j*6))continue;
              if(segmentGap(one[i],one[i+1],two[j],two[j+1])<m2)return false;
            }
          }
        }
        return true;
      }
      const localTouches=(path,s,roof=false)=>exactPair(roof?roofTouching:touching,path,s,()=>touches(path,s,roof)),
        localSpaced=(one,two)=>exactPair(spacing,one,two,()=>forSwitch?indexedSpaced(one,two):spaced(one,two));
      // Clear real separated switch subassemblies, not its central air.
      // The knife/grip sweep is conservatively bounded across both states.
      function knifeParts(q){
        const u=Math.min(1,q.length/2.25),L=q.length,h=-.235*L,j=-h,bY=height+.213*u;
        const box=(x,z,half,wide,y0,y1)=>({b:{...q,mid:p3(q.mid.x+q.ux*x-q.uz*z,height,q.mid.z+q.uz*x+q.ux*z)},
          half,wide,vertical:[y0-height,y1-height]});
        const out=[];
        for(const k of [-1,1]){
          out.push(box(0,k*.328*u,L*.425,.059*u,.026*u,.209*u));
          out.push(box(k*.355*L,0,L*.083,.363*u,0,.26*u));
          out.push(box(k*.376*L,0,.145*u,.145*u,.26*u,height+.155*u));
          for(const side of [-1,1])out.push(box(k*.3055*L,side*.1*u,L*.0705+.072*u,.029*u,.24*u,.295*u));
          out.push(box(k*.438*L,0,.062*L,.034*u,height-.034*u,height+.034*u));
          out.push(box(h,k*.124*u,.092*u,.073*u,.286*u,bY+.092*u));
          out.push(box(j,k*.126*u,.075*u,.052*u,.25*u,bY-.002*u));
        }
        out.push(box(h,0,.044*u,.196*u,bY-.05*u,bY+.05*u));
        out.push(box(j,0,.075*u,.127*u,bY-.108*u,bY-.043*u));
        // The closed blade and both positions of its raised insulating grip
        // occupy this local hinge sweep, not the open space below the knife.
        out.push(box((h+j)/2,0,(j-h)/2+.05*u,.23*u,bY-.044*u,bY+(j-h)*.866+.31*u));
        return out;
      }
      const bodyShapes=solids.filter(q=>q!==resistor).flatMap(q=>forSwitch&&q===source?knifeParts(q)
        .filter(s=>s.vertical[0]<radius(resistor)&&s.vertical[1]>-radius(resistor)): [shape(q)]);
      // The central case with its low front readout and each separate
      // contact occupy different envelopes in the existing power model.
      // Retain a real margin around all of them; the space beside a
      // narrow contact must not be treated as opaque cabinet material.
      function obstacle(q){
        if(forSwitch&&q===source)return knifeParts(q);
        if(q.part.t!=='E')return [shape(q)];
        const L=q.length,s=Math.min(1,L/2.7),w=Math.min(2.64,L*.66),
          d=(.67+.60*s)*Math.min(1,L/1.25),room=(L-w)/2,r=Math.min(.136,room*.36),
          roof=.62+.13*s-.016+.204*s+.035+.05-height,
          out=[{b:q,half:w*.51,wide:d*.52,vertical:[-height,roof]}];
        for(const sign of [-1,1]){
          const x=sign*(w/2+room/2),mid=p3(q.mid.x+q.ux*x,height,q.mid.z+q.uz*x);
          out.push({b:{...q,mid},half:room/2+.027,wide:r,vertical:[-r,r]});
        }
        return out;
      }
      // Same smoothstep, arch, bend and socket fan as the real passive
      // lead factory. Re-evaluate every shared shoulder with the proposed
      // seat. Check the actual individual routes, rather than a straight
      // chord or a widened eye/cabinet, before committing a physical seat.
      function route(a,b,rise,bias,ends={}){
        // Same finite doubles, order, and actual fan vectors only. A hit
        // reuses the complete original 81-point curve and bounds.
        const key=curveMemo?[a.x,a.y,a.z,b.x,b.y,b.z,rise,bias].map(numKey).join(',')+'|'+
          endKey(ends.a)+'|'+endKey(ends.b):null;
        if(curveMemo?.has(key)){
          const old=curveMemo.get(key);curveMemo.delete(key);curveMemo.set(key,old);return old;
        }
        const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,flat=Math.hypot(dx,dz),
          nx=flat>1e-7?-dz/flat:1,nz=flat>1e-7?dx/flat:0,
          bend=cap(bias,-.56,.56)+(flat<1e-7?.15:0),
          lift=Math.max(Math.abs(dy)*.26+.04,cap(rise,.09,1.42)),
          arr=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],
          blend=(u,e)=>{const s=e.fan?cap((u*Math.max(2,flat/.62)-.8)/1.7,0,1):Math.min(1,u*Math.max(2,flat/.62));return 1-s*s*(3-2*s);};
        for(let i=0;i<=80;i++){
          const t=i/80,u=t*t*(3-2*t),ease=16*t*t*(1-t)*(1-t),
            p=p3(mix(a.x,b.x,u)+nx*bend*ease,mix(a.y,b.y,u)+4*lift*t*(1-t),mix(a.z,b.z,u)+nz*bend*ease);
          function fan(e,q,side){
            if(!e)return;
            const k=blend(q,e),f=cap(side/.065,0,1),gain=e.fan?1+1.8*f*f*(3-2*f):1;
            p.x+=e.x*k*gain;p.y+=e.y*k;p.z+=e.z*k*gain;
          }
          if(i===0||i===80){
            const from=i===0?a:b,e=ends[i===0?'a':'b'];
            p.x=from.x+(e?.x??0);p.y=from.y+(e?.y??0);p.z=from.z+(e?.z??0);
          }else{fan(ends.a,u,t);fan(ends.b,1-u,1-t);}
          arr.push(p);[p.x,p.y,p.z].forEach((v,k)=>{lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v)});
        }
        arr.lo=lo;arr.hi=hi;
        if(curveMemo){if(curveMemo.size>=192)curveMemo.delete(curveMemo.keys().next().value);curveMemo.set(key,arr);}
        return arr;
      }
      function individualRoutes(layout,v){
        // The same normal displacement always has the same jack and solid
        // lead endpoints within this search. Changing the flexible arch or
        // bend does not enter junctions(). Index by the fixed branch order,
        // not candidate object identity. Jumper heights remain freshly
        // evaluated by their original independent crossing rule.
        let fan=fanMemo?.get(v);
        if(!fan){const {ends}=junctions(layout);fan=layout.map(q=>ends.get(q));fanMemo?.set(v,fan);}
        const rises=jumperRises(layout),out=[];
        // The original trial short-circuits at its first failed predicate.
        // Do not construct an unused, otherwise pure curve of that already
        // rejected trial. Any path consulted by any original check is still
        // constructed in full, in the same coordinates, before evaluation.
        function item(q,id,a,b,rise,bias,ends){
          if(!forSwitch)return {q,id,path:route(a,b,rise,bias,ends)};
          let actual;return {q,id,get path(){return actual??=route(a,b,rise,bias,ends);}};
        }
        for(const [i,q] of layout.entries()){
          const end=fan[i],lift=.17+q.clearance,mark=q.part.id;
          if(q.part.t==='W'){
            out.push(item(q,mark,q.a,q.b,rises.get(q)??lift,cap(q.lateral*.44,-.55,.55),end));
          }else{
            out.push(item(q,mark+'-a',q.a,q.left,lift,q.leadBias?.a??0,{a:end?.a}),
              item(q,mark+'-b',q.right,q.b,lift,q.leadBias?.b??0,{b:end?.b}));
          }
        }
        return out;
      }
      const priorRoutes=individualRoutes(branches),affected=new Set(branches.filter(q=>
        q===resistor||[q.a,q.b].some(p=>p===resistor.a||p===resistor.b)).map(q=>q.part.id));
      const sameRoute=(a,b)=>a===b||a.length===b.length&&a.every((p,i)=>Math.hypot(p.x-b[i].x,p.y-b[i].y,p.z-b[i].z)<1e-10);
      function fixedObstacle(q,c,s){
        if(q===c&&forSwitch)return [s];
        if(!obstacleMemo)return obstacle(q);
        if(!obstacleMemo.has(q))obstacleMemo.set(q,obstacle(q));
        return obstacleMemo.get(q);
      }
      let trials=0;
      function offer(v,bias,raise=0){
        const dx=-resistor.uz*v,dz=resistor.ux*v,shift=p=>({...p,x:p.x+dx,z:p.z+dz}),
          c={...resistor,mid:shift(resistor.mid),left:shift(resistor.left),right:shift(resistor.right),
            lateral:resistor.lateral+v,clearance:resistor.clearance+raise,leadBias:bias};
        let body=bodyMemo?.get(v);
        if(!body){
          const s=shape(c),clear=insideBoard(s)&&![...pins.values()].some(p=>!nodeClear(s,p))&&
            !bodyShapes.some(q=>overlap(s,q,.025));
          body={s,clear};bodyMemo?.set(v,body);
        }
        if(!body.clear)return null;
        const s=body.s;
        if(++trials>280)return null;
        const layout=branches.map(q=>q===resistor?c:q),next=individualRoutes(layout,v),
          boxes=layout.filter(q=>q.part.t!=='W').map(q=>({q,parts:fixedObstacle(q,c,s)}));
        for(const one of next){
          if(!affected.has(one.q.part.id))continue;
          const old=priorRoutes.find(q=>q.id===one.id),path=one.path,changed=!sameRoute(path,old.path);
          if(!changed&&one.q!==c)continue;
          if(path.lo[0]<-trayWidth/2+.07||path.hi[0]>trayWidth/2-.07||
             path.lo[2]<-trayDepth/2+.07||path.hi[2]>trayDepth/2-.07)return null;
          for(const other of boxes)if(other.q!==one.q&&other.parts.some(q=>localTouches(path,q,true)))return null;
          for(const other of next)if(other!==one&&!localSpaced(path,other.path))return null;
        }
        // Even a fixed cable must not become hidden inside the moved ceramic.
        if(next.some(q=>q.q!==c&&localTouches(q.path,s)))return null;
        return {id:resistor.part.id,dx,dz,v,raise,leadBias:bias};
      }
      if(forSwitch){
        // Prefer the existing lead arches, then modest additional arch or
        // one gentle bend. Try only the local normal seats of this resistor.
        for(let i=1;i<=20&&trials<=280;i++)for(const sign of [1,-1]){
          const hit=offer(i*.08*sign,{a:0,b:0});if(hit)return hit;
        }
        for(let i=1;i<=20&&trials<=280;i++)for(const sign of [1,-1])for(const raise of [.12,.24,.36]){
          const hit=offer(i*.08*sign,{a:0,b:0},raise);if(hit)return hit;
        }
      }
      for(let i=1;i<=20&&trials<=280;i++){
        const reach=i*.08;
        for(const sign of [1,-1])for(const size of [.14,.28,.42,.55])for(const turn of [1,-1]){
          const v=reach*sign,k=size*turn;
          for(const bias of [{a:0,b:k},{a:k,b:0}]){
            const hit=offer(v,bias);if(hit)return hit;
          }
          if(trials>280)return null;
        }
      }
      return null;
    }
    if(resistorSeats.size>=24)resistorSeats.delete(resistorSeats.keys().next().value);
    resistorSeats.set(key,seats);
  }
  function arrangeBranches(model,pins,independentPage=false){
    const branches=[];
    for(const [index,p] of model.parts.entries()){
      const a=pins.get(p.a),b=pins.get(p.b);if(!a||!b)continue;
      const length=dist(a,b),ux=length>1e-7?(b.x-a.x)/length:1,uz=length>1e-7?(b.z-a.z)/length:0;
      const pair=model.parts.filter(q=>q.a===p.a&&q.b===p.b||q.a===p.b&&q.b===p.a);
      const sign=p.a<=p.b?1:-1;
      const d=(pair.indexOf(p)-(pair.length-1)/2)*sign;
      let lateral=cap(d*1.28,-4.8,4.8)+(length<.6?(d<0?-1:1)*1.5:0);
      const maxLen={E:3.35,S:2.3,R:2.05,W:2.2}[p.t]??2.05;
      const minLen=p.t==='E'?1.5:1.15;
      const body=cap(length*.48,minLen,maxLen);
      // Almost inline, a compact appliance's solder lug can coincide with
      // a banana socket's mouth. Give the seated plug and boot room to
      // exist without moving either assigned node or changing the circuit.
      // Preserve the existing side and let this offset fade out with space.
      let seatingBypass=false;
      if(p.t!=='W'){
        const span=(length-body)/2,minimum=Math.sqrt(Math.max(0,.42**2-span**2));
        if(minimum>Math.abs(lateral)){
          lateral=(Math.sign(lateral)||sign)*minimum;
          seatingBypass=true;
        }
      }
      const mid=p3((a.x+b.x)/2-uz*lateral,height,(a.z+b.z)/2+ux*lateral);
      const left=p3(mid.x-ux*body/2,height,mid.z-uz*body/2);
      const right=p3(mid.x+ux*body/2,height,mid.z+uz*body/2);
      const clearance=.1+index*.07;
      const branch={part:p,a,b,mid,ux,uz,yaw:-Math.atan2(uz,ux),length:body,left,right,clearance,lateral};
      if(seatingBypass)seatingBypasses.add(branch);
      branches.push(branch);
    }
    seatParallelBanks(branches,pins);
    seatIndependentResistors(branches,pins,independentPage);
    return branches;
  }
  function plan(model,previous,independentPage=false){
    const pins=new Map();
    // Two separate named terminals must remain separate even when the
    // schematic author drags them to the same pixel. Geometry never merges nets.
    for(const n of model.nodes){
      const raw=point(n);
      let px=raw.x,pz=raw.z;
      for(let i=1;i<50&&[...pins.values()].some(a=>Math.hypot(px-a.x,pz-a.z)<.42);i++){
        const radius=.45*Math.ceil(i/7), bearing=i*2.39996323;
        px=cap(raw.x+radius*Math.cos(bearing),-9.02,9.02);pz=cap(raw.z+radius*Math.sin(bearing),-4.53,4.53);
      }
      pins.set(n.id,{x:px,y:raw.y,z:pz,id:n.id,name:n.name,reference:n.id===model.ground});
    }
    let branches=arrangeBranches(model,pins,independentPage);
    const bridgeEnds=new Set(model.parts.filter(p=>p.t==='S'&&bridgeMidpoints(model.parts,p.a,p.b)).flatMap(p=>[p.a,p.b]));
    // The authored 2D node and network remain where the teacher placed
    // them. Lay out its physical jack and all its attached plugs together.
    // A small second pass rechecks the opposite mid-post after rerouting.
    for(let pass=0;pass<2;pass++){
      let changed=false;
      for(const id of bridgeEnds){
        const pin=pins.get(id);
        if(pin&&clearBridgePost(pin,pins,branches,previous?.get(id))){branches=arrangeBranches(model,pins,independentPage);changed=true;}
      }
      if(!changed)break;
    }
    return {pins,branches};
  }
  // For independent straight-plan jumpers, require a real vertical gap at
  // their crossing. The authored index spacing alone is smaller than a
  // pair of cable radii. Never move a socket or change solver connectivity.
  function jumperRises(branches){
    const jumpers=branches.filter(b=>b.part.t==='W'&&b.lateral===0);
    const rises=new Map(), crossings=[];
    const cross=(ax,az,bx,bz)=>ax*bz-az*bx;
    // Cable's horizontal parameter is smoothstep(t), not linear in t.
    const arch=u=>{const t=.5-Math.sin(Math.asin(1-2*u)/3);return 4*t*(1-t);};
    for(const [i,b] of jumpers.entries()){
      let rise=Math.min(1.42,.17+b.clearance);
      const bx=b.b.x-b.a.x,bz=b.b.z-b.a.z;
      for(let j=0;j<i;j++){
        const a=jumpers[j];
        if(a.a===b.a||a.a===b.b||a.b===b.a||a.b===b.b)continue;
        const ax=a.b.x-a.a.x,az=a.b.z-a.a.z,d=cross(ax,az,bx,bz);
        if(Math.abs(d)<1e-7)continue;
        const x=b.a.x-a.a.x,z=b.a.z-a.a.z;
        const u=cross(x,z,bx,bz)/d,v=cross(x,z,ax,az)/d;
        // The socket/strain relief owns the ends; only route crossings
        // out on the flexible spans, with room to preserve their seating.
        if(u<=0||u>=1||v<=0||v>=1)continue;
        const fromA=Math.min(u,1-u)*dist(a.a,a.b),fromB=Math.min(v,1-v)*dist(b.a,b.b);
        const va=arch(u),vb=arch(v);
        crossings.push({a,b,va,vb,fromA,fromB});
        if(fromA<.38||fromB<.38)continue;
        rise=Math.min(1.42,Math.max(rise,(rises.get(a)*va+.21)/vb));
      }
      rises.set(b,rise);
    }
    // Near a seated boot, leave that lead and its strain relief alone.
    // A clear span may cross above it, but not at the expense of a different
    // established separation or by raising either of the affected sockets.
    for(const c of crossings){
      if((c.fromA<.38)===(c.fromB<.38))continue;
      const roomy=c.fromA<c.fromB?c.b:c.a,near=roomy===c.a?c.b:c.a;
      const spanArch=roomy===c.a?c.va:c.vb,bootArch=near===c.a?c.va:c.vb;
      if(Math.max(c.fromA,c.fromB)<.58)continue;
      const old=rises.get(roomy),other=rises.get(near)*bootArch;
      if(Math.abs(old*spanArch-other)>=.20)continue;
      const high=(other+.21)/spanArch;
      if(high>.84||high<=old)continue;
      const worsens=crossings.some(q=>{
        if(q===c||(q.a!==roomy&&q.b!==roomy))return false;
        const va=rises.get(q.a)*q.va,vb=rises.get(q.b)*q.vb;
        const after=q.a===roomy?high*q.va-vb:va-high*q.vb;
        return Math.abs(after)+1e-7<Math.min(.20,Math.abs(va-vb));
      });
      if(!worsens)rises.set(roomy,high);
    }
    return rises;
  }
  // A collinear overlap of two unrelated, otherwise straight jumpers
  // has no crossing determinant. Their two insulated tubes still need
  // separate visible paths. Keep the solver's endpoints and the existing
  // rise/normal crossing rule; use only the authored flexible-span bias.
  function jumperBiases(branches,rises){
    const candidates=branches.filter(b=>b.part.t==='W'&&b.lateral===0);
    const bows=new Map(),pairs=[],degree=new Map();
    const cross=(ax,az,bx,bz)=>ax*bz-az*bx,clear=.15;
    for(let i=0;i<candidates.length;i++)for(let j=i+1;j<candidates.length;j++){
      const a=candidates[i],b=candidates[j];
      if(a.a===b.a||a.a===b.b||a.b===b.a||a.b===b.b)continue;
      const dx=a.b.x-a.a.x,dz=a.b.z-a.a.z,ex=b.b.x-b.a.x,ez=b.b.z-b.a.z;
      const len=Math.hypot(dx,dz),other=Math.hypot(ex,ez);
      if(len<.6||other<.6||Math.abs(cross(dx,dz,ex,ez))>1e-6*len*other||
         Math.abs(cross(dx,dz,b.a.x-a.a.x,b.a.z-a.a.z))>1e-6*len)continue;
      const project=p=>((p.x-a.a.x)*dx+(p.z-a.a.z)*dz)/len,
        l=project(b.a),h=project(b.b);
      if(Math.min(len,Math.max(l,h))-Math.max(0,Math.min(l,h))<=1e-6)continue;
      pairs.push([a,b]);degree.set(a,(degree.get(a)??0)+1);degree.set(b,(degree.get(b)??0)+1);
    }
    // Do not claim a solution for an arbitrary crowded bundle. Only
    // independent pairs, each with one collinear overlapping peer, enter
    // this local clearance pass. All other authored routes remain intact.
    if(!pairs.some(([a,b])=>degree.get(a)===1&&degree.get(b)===1))return bows;
    const route=(a,b,rise,bias)=>{
      const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,flat=Math.hypot(dx,dz);
      const nx=flat>1e-7?-dz/flat:1,nz=flat>1e-7?dx/flat:0;
      const bend=cap(bias,-.56,.56)+(flat<1e-7?.15:0),
        lift=Math.max(Math.abs(dy)*.26+.04,cap(rise,.09,1.42));
      const points=[],lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
      for(let i=0;i<=80;i++){
        const t=i/80,u=t*t*(3-2*t),ease=16*t*t*(1-t)*(1-t);
        const v=[a.x+dx*u+nx*bend*ease,a.y+dy*u+4*lift*t*(1-t),a.z+dz*u+nz*bend*ease];
        points.push(v);for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],v[k]);hi[k]=Math.max(hi[k],v[k]);}
      }
      return {points,lo,hi};
    };
    const ds=(p,a,b)=>{
      const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=p[0]-a[0],v=p[1]-a[1],w=p[2]-a[2];
      const t=cap((u*x+v*y+w*z)/(x*x+y*y+z*z||1),0,1);
      return (u-t*x)**2+(v-t*y)**2+(w-t*z)**2;
    };
    function gap(a,b){
      const box=a.lo.reduce((n,x,i)=>n+Math.max(0,x-b.hi[i],b.lo[i]-a.hi[i])**2,0);
      if(box>=clear*clear)return clear;
      let min=clear*clear;
      for(const [one,two] of [[a,b],[b,a]])for(const p of one.points){
        for(let i=1;i<two.points.length;i++)min=Math.min(min,ds(p,two.points[i-1],two.points[i]));
      }
      return Math.sqrt(min);
    }
    const originalBias=b=>cap(b.lateral*.44,-.55,.55),originalRise=b=>rises.get(b)??(.17+b.clearance);
    const paths=new Map();
    for(const b of branches){
      const lift=.17+b.clearance;
      paths.set(b,b.part.t==='W'?[route(b.a,b.b,originalRise(b),originalBias(b))]:
        [route(b.a,b.left,lift,0),route(b.right,b.b,lift,0)]);
    }
    function bodyGap(path,b){
      const a=[b.left.x,0,b.left.z],z=[b.right.x,0,b.right.z];
      return Math.sqrt(Math.min(...path.points.map(p=>ds([p[0],0,p[2]],a,z))));
    }
    const within=path=>path.lo[0]>=-trayWidth/2+.07&&path.hi[0]<=trayWidth/2-.07&&
      path.lo[2]>=-trayDepth/2+.07&&path.hi[2]<=trayDepth/2-.07;
    function preserves(b,other,next){
      if(!within(next))return false;
      const before=paths.get(b)[0];
      for(const [third,oldPaths] of paths){
        if(third===b||third===other)continue;
        // A previously separated crossing may not become an intersection.
        // Common jack seating is already owned by the original connector.
        for(const old of oldPaths)if(gap(next,old)+.002<gap(before,old))return false;
        if(third.part.t!=='W'){
          const safe=third.part.t==='E'?1.12:.79;
          if(bodyGap(next,third)+.002<Math.min(safe,bodyGap(before,third)))return false;
        }
      }
      return true;
    }
    for(const [a,b] of pairs){
      if(degree.get(a)!==1||degree.get(b)!==1||gap(paths.get(a)[0],paths.get(b)[0])>=.108)continue;
      const sense=a.ux*b.ux+a.uz*b.uz>=0?1:-1;
      let found=null;
      for(const size of [.16,.24,.32,.40,.48,.55]){
        for(const sign of [1,-1]){
          const u=size*sign,v=u*sense;
          for(const [x,y] of [[0,v],[u,0],[u,-v]]){
            const one=route(a.a,a.b,originalRise(a),x),two=route(b.a,b.b,originalRise(b),y);
            if(gap(one,two)+1e-7<clear||!preserves(a,b,one)||!preserves(b,a,two))continue;
            found={x,y,one,two};break;
          }
          if(found)break;
        }
        if(found)break;
      }
      if(found){bows.set(a,found.x);bows.set(b,found.y);paths.set(a,[found.one]);paths.set(b,[found.two]);}
    }
    return bows;
  }
  const api={plan,create};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.CircuitPhysical=api;
  function create(opts={}){
    const {canvas,onTap,onMove,onDrag,orbit:O=root.BuoyancyOrbit,THREE:T=root.THREE}=opts;
    if(!canvas||!O||!T||!root.CircuitModelPassives||!root.CircuitModelPower||!root.CircuitModelSwitch) return null;
    let r;
    try{r=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'default'});}catch{return null;}
    const scene=new T.Scene(), cam=new T.PerspectiveCamera(35,1,.08,160),staticScene=new T.Group(),things=new T.Group();
    r.setPixelRatio(Math.min(1.65,root.devicePixelRatio||1));
    r.outputColorSpace=T.SRGBColorSpace;
    r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.13;
    scene.background=new T.Color(0xe1eae8);
    const ambient=new T.HemisphereLight(0xf8fdff,0x8d9c90,2.15);scene.add(ambient);
    const key=new T.DirectionalLight(0xfff3de,2.3);key.position.set(-7,12,9);scene.add(key);
    const fill=new T.DirectionalLight(0xe3f7ff,.85);fill.position.set(9,5,-8);scene.add(fill);
    scene.add(staticScene,things);
    const factoryOpts={document:canvas.ownerDocument};
    const passive=root.CircuitModelPassives.create(T,factoryOpts);
    const power=root.CircuitModelPower.create(T,factoryOpts);
    const switches=root.CircuitModelSwitch.create(T,factoryOpts);
    const owned=(g,m)=>{const x=new T.Mesh(g,m);x.userData.circuitOwned=true;return x;};
    const ownMat=(color,props)=>new T.MeshStandardMaterial({color,roughness:.68,...props});
    const box=(x,y,z,color)=>owned(new T.BoxGeometry(x,y,z),ownMat(color));
    const board=box(trayWidth,.22,trayDepth,0xf1ebde);board.position.y=-.11;
    board.material.transparent=true;board.material.opacity=.89;board.material.depthWrite=false;board.renderOrder=-1;staticScene.add(board);
    for(const sx of [-1,1]){
      for(const sz of [-1,1]){
        const foot=owned(new T.CylinderGeometry(.31,.28,.29,30),ownMat(0x577773,{roughness:.42}));
        foot.position.set(sx*8.85,-.30,sz*4.45);staticScene.add(foot);
      }
      const rear=box(18.88,.25,.14,0x7f9f9a);rear.position.set(0,-.122,sx*4.99);staticScene.add(rear);
      const side=box(.14,.25,9.98,0x7f9f9a);side.position.set(sx*9.42,-.122,0);staticScene.add(side);
    }
    const grid=new T.GridHelper(20,40,0x9aaca3,0xc2cec5);grid.scale.z=.5;grid.position.y=.013;
    grid.material.transparent=true;grid.material.opacity=.20;grid.material.depthWrite=false;grid.renderOrder=0;staticScene.add(grid);
    let cameraState={azimuth:homeAzimuth,elevation:43,zoom:1}, raf=0, active=false, snapshot=null, pointers=new Map(),moving=null,disposed=false,targets=[],labelPlates=[],knifeSurfaces=[],bridgeGlyphs=[],size=[0,0],ownDrawList=[];
    let plaqueFrame=null,pinchSeat=null;
    const overview=new T.Vector3(0,.09,0),centre=overview.clone();
    function queue(){if(active&&!raf)raf=requestAnimationFrame(draw);}
    const stampCentre=new T.Vector3(),extreme=new T.Vector3(),eye=new T.Vector3(),faceEye=new T.Vector3();
    const lcdByTag=new WeakMap(),postByTag=new WeakMap();
    function projectedBounds(mesh,{min,max}){
      let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,z0=Infinity;
      for(const x of [min.x,max.x])for(const y of [min.y,max.y])for(const z of [min.z,max.z]){
        extreme.set(x,y,z).applyMatrix4(mesh.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
        z0=Math.min(z0,extreme.z);
        extreme.applyMatrix4(cam.projectionMatrix);
        x0=Math.min(x0,extreme.x);x1=Math.max(x1,extreme.x);
        y0=Math.min(y0,extreme.y);y1=Math.max(y1,extreme.y);
      }
      return {x0,y0,x1,y1,z0};
    }
    function projectPlateConflict(h){
      // The switch is a physical control. A screen-facing information
      // plaque may recede, but must not visually replace its moving surfaces.
      const regions=knifeSurfaces.map(mesh=>{
        if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
        return projectedBounds(mesh,mesh.geometry.boundingBox);
      });
      for(const plate of labelPlates){
        const {scale,position,userData}=plate;
        const anchor=postByTag.get(plate);
        if(anchor)position.copy(anchor.origin);
        if(userData.bridgeDatumY!==undefined)position.y=userData.bridgeDatumY;
        stampCentre.copy(position).applyMatrix4(cam.matrixWorldInverse);
        if(userData.referenceDatum){
          // Only the chosen basis badge must stay immediately readable at
          // handheld width. Keep ordinary node/part labels untouched.
          const nominalHeight=.64*62/80*h*cam.projectionMatrix.elements[5]/(2*Math.max(.1,-stampCentre.z));
          const multiplier=cap(19/nominalHeight,.65,2.85);
          scale.set(2.03*multiplier,.64*multiplier,1);
        }
        const halfW=scale.x*userData.width/512,halfH=scale.y*31/80;
        // Keep the painted edge clear of the actual shared clamping head.
        // Reset from its authored anchor each frame, including after zoom.
        if(anchor){
          eye.copy(anchor.head).applyMatrix4(cam.matrixWorldInverse);
          if(stampCentre.z>eye.z){
            const ratio=stampCentre.z/eye.z;
            const dx=stampCentre.x-eye.x*ratio,dy=stampCentre.y-scale.y/80-eye.y*ratio;
            const w=halfW+.12*ratio,h=halfH+.12*ratio;
            if(Math.abs(dx)<w&&Math.abs(dy)<h){
              if(userData.portOwner)stampCentre.x+=(dx<0?-w:w)-dx;
              else stampCentre.y+=h-dy;
              position.copy(stampCentre).applyMatrix4(cam.matrixWorld);
            }
          }
        }
        // Texture canvas y is top-down; its painted centre is pixel 41.
        const y=stampCentre.y-scale.y/80;
        const lower=extreme.set(stampCentre.x-halfW,y-halfH,stampCentre.z).applyMatrix4(cam.projectionMatrix);
        const x0=lower.x,y0=lower.y;
        const upper=eye.set(stampCentre.x+halfW,y+halfH,stampCentre.z).applyMatrix4(cam.projectionMatrix);
        const overlaps=b=>stampCentre.z>b.z0&&upper.x>=b.x0&&x0<=b.x1&&upper.y>=b.y0&&y0<=b.y1;
        plate.visible=!regions.some(overlaps);
        // Read the actual instrument at steep viewing angles. Only its own
        // duplicate caption yields, and only in front of its readable face.
        const lcd=lcdByTag.get(plate);
        if(plate.visible&&lcd&&lcd.worldToLocal(faceEye.copy(cam.position)).z>lcd.boundingBox.max.z)
          plate.visible=!overlaps(projectedBounds(lcd,lcd.boundingBox));
      }
      // Preserve every original label's projection first. A bridge datum
      // may then rise directly above its own jack, only in a clear part of
      // the same camera view. Edited layouts keep their original datum
      // height if the alternate position would crowd a real reading/control.
      const datum=labelPlates.find(p=>p.userData.bridgeDatumY!==undefined);
      if(datum){
        const oldY=datum.position.y,oldX=datum.scale.x,oldH=datum.scale.y,oldVisible=datum.visible;
        const plateBox=p=>{
          stampCentre.copy(p.position).applyMatrix4(cam.matrixWorldInverse);
          const z0=stampCentre.z,y=stampCentre.y-p.scale.y/80,
            halfW=p.scale.x*p.userData.width/512,halfH=p.scale.y*31/80;
          extreme.set(stampCentre.x-halfW,y-halfH,z0).applyMatrix4(cam.projectionMatrix);
          const x0=extreme.x,y0=extreme.y;
          eye.set(stampCentre.x+halfW,y+halfH,z0).applyMatrix4(cam.projectionMatrix);
          return {x0,y0,x1:eye.x,y1:eye.y,z0};
        };
        datum.position.y=oldY+.5;
        stampCentre.copy(datum.position).applyMatrix4(cam.matrixWorldInverse);
        const nominal=.64*62/80*h*cam.projectionMatrix.elements[5]/(2*Math.max(.1,-stampCentre.z)),
          m=cap(19/nominal,.65,2.85);
        datum.scale.set(2.03*m,.64*m,1);
        const raised=plateBox(datum),touch=b=>raised.x1>=b.x0&&raised.x0<=b.x1&&raised.y1>=b.y0&&raised.y0<=b.y1,
          covers=b=>raised.z0>b.z0&&touch(b);
        const crowded=regions.some(covers)||labelPlates.some(p=>{
          if(p===datum)return false;
          if(p.visible&&touch(plateBox(p)))return true;
          const lcd=lcdByTag.get(p);
          return !!(lcd&&covers(projectedBounds(lcd,lcd.boundingBox)));
        });
        if(crowded||raised.x0<-1||raised.x1>1||raised.y0<-1||raised.y1>1){
          datum.position.y=oldY;datum.scale.set(oldX,oldH,1);datum.visible=oldVisible;
        }else datum.visible=true;
      }
    }
    function draw(){
      const previous=plaqueFrame;
      raf=0;plaqueFrame=null;if(!active||disposed)return;
      const rect=canvas.getBoundingClientRect(),w=Math.round(rect.width),h=Math.round(rect.height);
      if(w<2||h<2)return;
      cam.aspect=w/h;
      const tangent=Math.tan(cam.fov*Math.PI/360);
      const framing=w<=480?1.13:1.075;
      const radius=(Math.max(6.85,10.1/cam.aspect)+.7)/tangent/(cameraState.zoom*framing);
      const pose=O.pose(cameraState,centre.toArray(),radius);
      cam.position.fromArray(pose.position);cam.up.fromArray(pose.up);cam.lookAt(centre);
      cam.updateProjectionMatrix();cam.updateMatrixWorld();
      const angle=O.angles(cameraState);board.material.opacity=angle.elevation<0?.085:.89;grid.material.opacity=angle.elevation<0?.085:.20;
      canvas.dataset.azimuth=String(Math.round(angle.azimuth));canvas.dataset.elevation=String(Math.round(angle.elevation));
      canvas.dataset.zoom=cameraState.zoom.toFixed(2);if(w!==size[0]||h!==size[1]){r.setSize(w,h,false);size=[w,h];}
      projectPlateConflict(h);
      aimBridgeGlyphs(w,h);
      r.render(scene,cam);
      if(!r.getContext?.()?.isContextLost?.()){
        const {width,height}=rect,{azimuth,elevation}=angle,{zoom}=cameraState;
        // An identical repaint does not revoke an already-seated press.
        plaqueFrame=previous&&previous.width===width&&previous.height===height&&
          previous.azimuth===azimuth&&previous.elevation===elevation&&previous.zoom===zoom&&
          previous.centre.equals(centre)?previous:{width,height,azimuth,elevation,zoom,centre:centre.clone()};
      }
    }
    // Only the painted immutable label image may survive a rebuild. The
    // sprite, material, authored anchor, owner and actual frame receipt are
    // always new. Drop old images on a model change or any font load.
    const fonts=canvas.ownerDocument.fonts,fontsObservable=!fonts||typeof fonts.addEventListener==='function';
    let fontRevision=0,labelRevision=-1,labelImages=new Map(),labelTextures=new Set(),priorLabelImages=null,reuseImages=false;
    const fontChanged=()=>{fontRevision++;};
    for(const event of ['loading','loadingdone','loadingerror'])fonts?.addEventListener?.(event,fontChanged);
    function tag(s,position,background='#fffdf6',fg='#24433f'){
      const imageKey=JSON.stringify([s,background,fg]);
      let image=reuseImages?(labelImages.get(imageKey)??priorLabelImages?.get(imageKey)):null;
      if(!image){
        const stamp=canvas.ownerDocument.createElement('canvas');stamp.width=256;stamp.height=80;
        const c=stamp.getContext('2d');if(!c)return;
        c.clearRect(0,0,256,80);c.font='700 32px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
        const measured=c.measureText(s).width,sw=cap(measured+45,65,254);
        c.fillStyle=background;
        if(c.roundRect){c.beginPath();c.roundRect((256-sw)/2,10,sw,62,14);c.fill();}
        else c.fillRect((256-sw)/2,10,sw,62);
        c.fillStyle=fg;c.fillText(s,128,41,sw-12);
        const tx=new T.CanvasTexture(stamp);tx.colorSpace=T.SRGBColorSpace;
        image={tx,sw,corner:c.roundRect?14:0};
      }
      if(reuseImages)labelImages.set(imageKey,image);
      labelTextures.add(image.tx);
      const spr=new T.Sprite(new T.SpriteMaterial({map:image.tx,transparent:true,depthWrite:false,toneMapped:false}));
      spr.scale.set(2.03,.64,1);spr.position.set(position.x,position.y,position.z);
      spr.userData.width=image.sw;spr.userData.text=s;spr.userData.corner=image.corner;
      labelPlates.push(spr);
      ownDrawList.push(spr.material);things.add(spr);return spr;
    }
    const pad=canvas.ownerDocument.createElement('canvas');pad.width=64;pad.height=64;
    const pen=pad.getContext('2d');let shadeTex=null;
    if(pen){const fade=pen.createRadialGradient(32,32,4,32,32,32);fade.addColorStop(0,'#21463d66');fade.addColorStop(1,'#21463d00');pen.fillStyle=fade;pen.fillRect(0,0,64,64);shadeTex=new T.CanvasTexture(pad);}
    function contactShadow(b,sz){
      if(!shadeTex)return;
      const m=new T.MeshBasicMaterial({map:shadeTex,transparent:true,opacity:.78,depthWrite:false,toneMapped:false,side:T.DoubleSide});
      const x=new T.Mesh(new T.PlaneGeometry(sz[0],sz[1]),m);
      x.rotation.set(-Math.PI/2,0,b.yaw);x.position.set(b.mid.x,.023,b.mid.z);x.renderOrder=1;extra(x);
    }
    function attach(group,name,hit,blocksPick=false){
      if(!group)return;group.name=name;group.userData.circuitHit=hit;things.add(group);if(hit||blocksPick)targets.push(group);
    }
    function extra(mesh){things.add(mesh);ownDrawList.push(mesh.geometry,mesh.material);return mesh;}
    function at(g,p){g.position.set(p.x,p.y,p.z);return g;}
    // Give each lead its own seat on the common conductor. Order sockets
    // by the departing branches, then rotate the fan to minimise bending.
    function wire(a,b,c,lift=.24,plugs=false,bias=0,ends){
      if(dist(a,b)<.006&&Math.abs(b.y-a.y)<.012)return null;
      return passive.lead(a,b,{color:c,rise:lift,lift,plugs,bias,ends,radius:.055});
    }
    const glyphCentre=new T.Vector3(),glyphEnd=new T.Vector3(),normal=new T.Vector3(0,0,1),turn=new T.Quaternion();
    function aimBridgeGlyphs(w,h){
      for(const mark of bridgeGlyphs){
        glyphCentre.copy(mark.position).applyMatrix4(cam.matrixWorldInverse);
        const pixel=-2*glyphCentre.z*Math.tan(cam.fov*Math.PI/360)/h;
        const end=glyphEnd.copy(mark.position).add(mark.userData.axis).project(cam);
        const start=glyphCentre.applyMatrix4(cam.projectionMatrix);
        const dx=(end.x-start.x)*w,dy=(end.y-start.y)*h;
        // Do not invent an on-screen "left" or "right" exactly end-on.
        mark.visible=pixel>0&&Math.hypot(dx,dy)>.28/pixel;
        mark.quaternion.copy(cam.quaternion).multiply(turn.setFromAxisAngle(normal,Math.atan2(dy,dx)));
        mark.scale.setScalar(pixel);
      }
    }
    function bridgeGlyph(id,q,u,node=false){
      // Flat, outlined chevron: a pure direction symbol, not another wire.
      // Its anchor is exactly the old arrow centre; its dimensions are
      // constant CSS pixels for both polarities and every current value.
      const mark=new T.Group();
      mark.name=id+(node?'-junction-direction':'-bridge-direction');mark.position.copy(q);mark.userData.axis=u.clone();
      const outline=[[-7.5,-6.2],[-2,-6.2],[7.5,0],[-2,6.2],[-7.5,6.2],[.15,0]];
      const inset=[[-4.9,-4.7],[-2.15,-4.7],[5.4,0],[-2.15,4.7],[-4.9,4.7],[1.95,0]];
      for(const [name,pts,color] of [['halo',outline,0xfffdf3],['chevron',inset,node?0x075c4d:0x48216c]]){
        const shape=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)));
        const g=new T.ShapeGeometry(shape),m=new T.MeshBasicMaterial({color,toneMapped:false,
          polygonOffset:name==='chevron',polygonOffsetFactor:-1,polygonOffsetUnits:-1});
        const mesh=new T.Mesh(g,m);mesh.name=id+'-direction-'+name;mark.add(mesh);
        ownDrawList.push(g,m);
      }
      things.add(mark);bridgeGlyphs.push(mark);
    }
    function indicator(b,col,direction,wires,body,parts,bridge,post){
      const touching=b.part.a===post||b.part.b===post;
      // At a selected junction trace each current on the cable reaching
      // that physical binding post, using the cable's actual signed tangent.
      const j=b.part.t==='W'?0:touching&&!bridge?Number(b.part.b===post):direction>0?1:0,lead=wires[j];
      const from=b.part.t==='W'?b.a:j?b.right:b.a,to=b.part.t==='W'?b.b:j?b.b:b.left;
      let arrow;
      if(!lead||dist(from,to)<.66){
        // A socket-driven bypass can turn both live lead spans away from
        // the blade, with no room for the standard lead cue. Place the
        // signed indicator beside the actual knife, as on a compact bridge.
        // Ordinary short inline cables retain their existing clearance rule.
        if(b.part.t!=='S'||!b.part.closed||!body)return;
        const compactBridge=bridgeMidpoints(parts,b.part.a,b.part.b);
        if(!compactBridge&&!seatingBypasses.has(b))return;
        const blade=body.getObjectByName('knife-blade');
        if(!blade)return;
        const u=new T.Vector3(b.ux,0,b.uz).multiplyScalar(direction);
        const q=blade.getWorldPosition(new T.Vector3()),length=compactBridge?cap(b.length*.37,.36,.56):.56,head=length*.40;
        // Keep the established bridge placement. On a routed short pair,
        // the opposite side from its sockets is the open one. The marker
        // is fixed to the board and never follows the camera through a wire.
        const facing=compactBridge?(b.ux*benchFrontZ-b.uz*benchFrontX>=0?.45:-.45):Math.sign(b.lateral)*.49;
        q.x-=facing*b.uz;q.y=Math.max(compactBridge?.70:.82,q.y+.16);q.z+=facing*b.ux;
        arrow=new T.ArrowHelper(u,q.addScaledVector(u,-length*.5),length,col,head,head);
        arrow.name=b.part.id+'-compact-current';
      }else{
        const curve=lead.userData.curve??lead.getObjectByName('circuit-lead-insulation')?.geometry?.parameters?.path;
        // Fit the entire arrow between contacts, centered at the flat
        // crown on short leads. Longer spans ease off the midpoint so
        // crossed jumpers do not put their arrows on top of the crossing.
        const span=dist(from,to),length=Math.min(.56,span*.60);
        const t=.5+direction*.11*cap((span-2)/2,0,1);
        const q=curve?.getPoint?.(t)??new T.Vector3(mix(from.x,to.x,t),height+b.clearance,mix(from.z,to.z,t));
        const u=(curve?.getTangent?.(t)??new T.Vector3(b.ux,0,b.uz)).multiplyScalar(direction);
        // Clear the insulation plus the full cone radius, not just its axis.
        q.y+=.18;
        // A short or compact lead still uses its own collision-checked 3D arrow.
        if(bridge&&span>2.1)return bridgeGlyph(b.part.id,q,u);
        if(touching&&span>1.15)return bridgeGlyph(b.part.id,q,u,true);
        arrow=new T.ArrowHelper(u,q.addScaledVector(u,-length/2),length,col,Math.min(.24,length*.43),.17);
      }
      things.add(arrow);ownDrawList.push(arrow.line.material,arrow.cone.material); // Helper geometries are shared.
    }
    let authoredModel=null,lastPins=null,heldSeat=null;
    const immutableGroupArgs=new WeakMap();
    function releaseGroup(x){
      if(x.userData.factory==='passive')(passive.release??passive.dispose)?.(x);
      else if(x.userData.factory==='power')power.release?.(x);
      else if(x.userData.factory==='switch')switches.release?.(x);
    }
    function rebuild(s,solution,selection={}){
      if(disposed)return;
      plaqueFrame=null;snapshot={s,solution,selection};
      const sameModel=authoredModel===s,depot=new Map(),oldTextures=labelTextures;
      reuseImages=fontsObservable&&(!fonts||fonts.status==='loaded');
      priorLabelImages=sameModel&&reuseImages&&labelRevision===fontRevision?labelImages:null;
      labelRevision=fontRevision;labelImages=new Map();labelTextures=new Set();
      for(const x of ownDrawList)x.dispose?.();ownDrawList=[];
      // Previous immediately attached instances only. Do not retain a
      // hidden inventory or reuse any apparatus from a different preset.
      // Keep factory ownership of eligible immutable groups until used or
      // released in this rebuild; detached objects are never pick targets.
      for(const x of [...things.children]){
        const record=immutableGroupArgs.get(x);
        if(sameModel&&record&&x.userData.factory){
          if(!depot.has(record.slot))depot.set(record.slot,[]);
          depot.get(record.slot).push(x);
        }else releaseGroup(x);
      }
      things.clear();targets=[];labelPlates=[];knifeSurfaces=[];bridgeGlyphs=[];
      function take(slot,args,make){
        const pool=depot.get(slot),i=pool?.findIndex(x=>{
          const old=immutableGroupArgs.get(x)?.args;
          return old?.length===args.length&&old.every((v,j)=>Object.is(v,args[j]));
        })??-1;
        const group=i>=0?pool.splice(i,1)[0]:make();
        if(group)immutableGroupArgs.set(group,{slot,args});
        return group;
      }
      // Capture every immutable input consumed by the existing lead model:
      // actual contacts, exact arch/bend, plug flags, full shared fan vector
      // and pitch limit. Never infer cable equality from just its post IDs.
      const endArgs=e=>e?[true,e.x,e.y,e.z,e.limit,e.fan]:[false];
      function takeWire(slot,a,b,c,lift,plugs,bias,ends){
        return take(slot,[a.x,a.y,a.z,b.x,b.y,b.z,c,lift,
          plugs===true,plugs?.a===true,plugs?.b===true,bias,
          ...endArgs(ends?.a),...endArgs(ends?.b)],()=>wire(a,b,c,lift,plugs,bias,ends));
      }
      try{
      // Retain the accepted real seat across a release or an inspector edit.
      // An authored move in the SVG view is a fresh static layout instead.
      if(authoredModel!==s){
        // A close look belongs to this apparatus, not the next preset.
        if(!centre.equals(overview)){centre.copy(overview);cameraState.zoom=1;}
        pinchSeat=null;authoredModel=s;lastPins=null;heldSeat=null;
      }
      const held=selection.drag?.physical&&selection.drag.kind==='node'?selection.drag.id:null;
      const marked=held??heldSeat?.id,entry=marked&&s.nodes.find(n=>n.id===marked);
      const keep=entry&&!held&&heldSeat&&entry.x===heldSeat.x&&entry.y===heldSeat.y;
      const fallback=entry&&!held&&keep?heldSeat.position:held&&lastPins?.get(held);
      const q=plan(s,fallback?new Map([[marked,fallback]]):null,true),rises=jumperRises(q.branches),bows=jumperBiases(q.branches,rises),statuses=solution.ans;
      const {ends,shared}=junctions(q.branches);
      function clearHead(plate,pin){
        if(plate&&shared.has(pin))postByTag.set(plate,{
          origin:plate.position.clone(),head:new T.Vector3(pin.x,.60,pin.z)
        });
      }
      lastPins=q.pins;
      heldSeat=entry&&(held||keep)?{id:marked,x:entry.x,y:entry.y,position:q.pins.get(marked)}:null;
      for(const b of q.branches){
        const p=b.part,m=statuses[p.id],focus=selection.selected===p.id,hit={key:'part',id:p.id};
        const c=COLORS[p.t],color=p.t==='S'&&!p.closed?0x55736e:c;
        const wires=[];let body=null;
        const lift=.17+b.clearance;
        if(p.t==='W'){
          // Each wire is one continuous sheath. Height separates crossings;
          // only the model's terminal identities establish an electrical join.
          const g=takeWire(p.id+'-lead',b.a,b.b,focus?0xb06023:color,rises.get(b)??lift,true,bows.get(b)??cap(b.lateral*.44,-.55,.55),ends.get(b));
          if(g){g.userData.factory='passive';attach(g,p.id+'-lead',hit);}wires.push(g);
        } else{
          const partOpts={selected:focus,ohms:p.r,volts:p.v,closed:p.closed};
          contactShadow(b,[b.length*.92,p.t==='E'?2.03:1.25]);
          const g=take(p.id+'-body',[p.t,b.length,focus,p.r,p.v,p.closed],()=>
            p.t==='R'?passive.resistor(b.length,partOpts):p.t==='E'?power.source(b.length,partOpts):switches.switchPart(b.length,partOpts));
          if(g){
            body=g;g.position.set(b.mid.x,0,b.mid.z);g.rotation.y=b.yaw;
            g.userData.factory=p.t==='R'?'passive':p.t==='E'?'power':'switch';
            if(p.t==='S')g.traverse(x=>{if(x.userData.knifeActuator===true)knifeSurfaces.push(x);});
            attach(g,p.id+'-body',hit);
          }
          for(const [code,x,y] of [['a',b.a,b.left],['b',b.right,b.b]]){
            const g=takeWire(p.id+'-lead-'+code,x,y,focus?0xb06023:color,lift,{[code]:true},b.leadBias?.[code]??0,{[code]:ends.get(b)[code]});
            if(g){g.userData.factory='passive';attach(g,p.id+'-lead-'+code,null,true);}wires.push(g);
          }
          // Nameplates stay sparse; precise branch voltage/current is on the existing inspector.
          const plate=tag(p.id+(p.t==='R'?' · '+p.r+' Ω':p.t==='E'?' · '+p.v+' V':''),p3(b.mid.x-.25*b.uz,p.t==='E'?1.94:1.30,b.mid.z+.25*b.ux),focus?'#ffe4ba':'#fffdf6');
          const lcd=p.t==='E'&&body?.getObjectByName('source-voltage-digits');
          if(plate&&lcd?.boundingBox)lcdByTag.set(plate,lcd);
        }
        const direction=m?.bridgeDirection??(Number.isFinite(m?.i)&&Math.abs(m.i)>1e-8?Math.sign(m.i):0);
        if(direction)indicator(b,0x075c4d,direction,wires,body,s.parts,m?.bridgeDirection!==undefined,selection.selected);
        if(focus){
          const pair=p.t==='W'?[b.a,b.b]:[b.left,b.right];
          pair.forEach((v,i)=>{
            const ring=extra(owned(new T.TorusGeometry(.15,.044,12,32),ownMat(0xc46823,{emissive:0x5c2604,emissiveIntensity:.34})));
            const hit={key:'port',id:p.id,at:i===0?'a':'b'};
            at(ring,{...v,y:v.y+.20});ring.rotation.x=Math.PI/2;ring.userData.circuitHit=hit;targets.push(ring);
            const plaque=tag(i===0?'A 端':'B 端',p3(v.x,v.y+.62,v.z),'#fdf0da','#684225');
            if(plaque)plaque.userData.portOwner={hit,terminal:p[hit.at]};
            clearHead(plaque,b[hit.at]);
          });
        }
      }
      for(const a of q.pins.values()){
        const status=solution.sys[a.id],focus=selection.selected===a.id||selection.endpointA===a.id||selection.endpointB===a.id;
        const terminalOpts={selected:focus,shared:shared.has(a),color:status==='short'||status==='conflict'?0xb84538:focus?0xb4782c:0x217d6b};
        const obj=take('node-'+a.id,[terminalOpts.selected,terminalOpts.shared,terminalOpts.color],()=>passive.terminal(terminalOpts));
        if(obj){obj.userData.factory='passive';at(obj,p3(a.x,0,a.z));attach(obj,'node-'+a.id,{key:'node',id:a.id});}
        const label=tag(a.name+(a.reference?' · 基准':''),p3(a.x,a.y+.47,a.z),focus?'#ffe4ba':'#f8fcf4');
        if(label){
          clearHead(label,a);
          label.name=(a.reference?'circuit-reference-label-':'circuit-node-label-')+a.id;label.userData.referenceDatum=a.reference;
          // Same topology test used by the physical bridge post clearance.
          if(a.reference&&s.parts.some(n=>n.t==='S'&&(n.a===a.id||n.b===a.id)&&bridgeMidpoints(s.parts,n.a,n.b)))
            label.userData.bridgeDatumY=label.position.y;
        }
      }
      if(selection.drag?.kind==='port'){
        const g=selection.drag,w=point(g),b=q.branches.find(x=>x.part.id===g.id);
        // A direct wire has no device lugs. Preview the new route from
        // the other, still-seated jack, as the schematic guide does.
        const start=b&&(b.part.t==='W'?(g.port==='a'?b.b:b.a):(g.port==='a'?b.left:b.right));
        const ghost=start&&wire(start,w,0xc46823,.16);
        if(ghost){ghost.userData.factory='passive';attach(ghost,'moving-lead');}
      }
      // Rebuild replaces the pick meshes before the queued WebGL frame.
      // A pointer can land in that interval; keep the new physical mesh
      // transforms ready now, without advancing the camera or drawing.
      things.updateMatrixWorld(true);
      queue();
      }finally{
        // Return unused old factory resources exactly once even if a new
        // build fails. Every used object was reattached with a fresh hit;
        // stale picks never enter the new target list.
        for(const pool of depot.values())for(const x of pool)releaseGroup(x);
        for(const tx of oldTextures)if(!labelTextures.has(tx))tx.dispose();
        priorLabelImages=null;
      }
    }
    const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),-height);
    // The translucent bottom view is for inspection. The rigid tray and its
    // frame still block physical operation even when drawn in cutaway style.
    const knifeBarriers=staticScene.children.filter(o=>o.isMesh);
    function rayFor(e){
      const r=canvas.getBoundingClientRect();if(r.width<2||r.height<2)return false;
      ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);return true;
    }
    function hiddenByTray(distance){
      return ray.intersectObjects(knifeBarriers,false).some(blocker=>blocker.distance+1e-5<distance);
    }
    // A cutaway is inspectable, not a route through the mounting tray.
    // Apply real depth to both ends of a wiring tap (press and release).
    function hitOnRay(requireExposed=Boolean(snapshot?.selection.joining)){
      for(const x of ray.intersectObjects(targets,true)){
        let obj=x.object;
        while(obj!==null&&obj.userData.circuitHit===undefined)obj=obj.parent;
        // A visible attached lead can block whatever lies behind it.
        if(!obj)continue;
        if(requireExposed&&hiddenByTray(x.distance))return null;
        const hit=obj.userData.circuitHit;
        if(!hit||obj.userData.factory!=='switch')return hit;
        // The fixed ceramic, binding posts and contact jaws remain selectable,
        // but neither those parts nor empty touch padding operates the knife.
        const blade=x.object.userData.knifeActuator===true;
        const clear=blade&&!hiddenByTray(x.distance);
        return {...hit,operateSwitch:clear};
      }
      return null;
    }
    function pressHit(e){return rayFor(e)?hitOnRay():null;}
    function knifeSeat(hit){
      if(hit?.operateSwitch!==true)return null;
      const part=snapshot?.s.parts.find(p=>p.id===hit.id&&p.t==='S');
      return part?{part,closed:part.closed,a:part.a,b:part.b}:null;
    }
    function sameKnifeSeat(a,b){
      return !!(a&&b&&a.part===b.part&&a.closed===b.closed&&a.a===b.a&&a.b===b.b);
    }
    function knifeTapStayed(p,e){
      const within=q=>Number.isFinite(q.clientX)&&Number.isFinite(q.clientY)&&
        Math.hypot(q.clientX-p.x,q.clientY-p.y)<TAP_SLOP;
      try{return within(e)&&(e.getCoalescedEvents?.()||[]).every(within);}catch(_){return false;}
    }
    function plaqueIsCurrent(owner){
      return owner?.terminal!=null&&snapshot?.selection.selected===owner.hit.id&&
        snapshot.s.parts.some(p=>p.id===owner.hit.id&&p[owner.hit.at]===owner.terminal);
    }
    function paintedPlaqueHit({object,uv}){
      if(!uv)return false;
      // Crop the real painted rounded rectangle, not the transparent
      // canvas/sprite padding or any radius around the 3D jack.
      const {width,corner}=object.userData,x=Math.abs((uv.x-.5)*256),y=Math.abs((1-uv.y)*80-41);
      if(!(x<=width/2&&y<=31))return false;
      return Math.hypot(Math.max(0,x-width/2+corner),Math.max(0,y-31+corner))<=corner;
    }
    function pressPlaque(e,physicalHit){
      const frame=plaqueFrame,rect=canvas.getBoundingClientRect();
      if(!frame||physicalHit||frame.width!==rect.width||frame.height!==rect.height||snapshot?.selection.joining)return null;
      if(e.clientX<rect.left||e.clientX>=rect.left+rect.width||e.clientY<rect.top||e.clientY>=rect.top+rect.height)return null;
      const hits=ray.intersectObjects(labelPlates.filter(p=>p.visible&&p.material.visible!==false),false).filter(paintedPlaqueHit);
      const front=hits[0],owner=front?.object.userData.portOwner;
      if(!plaqueIsCurrent(owner)||hits.slice(1).some(h=>h.object.userData.portOwner||h.distance-front.distance<1e-5))return null;
      // Press-only: original physical picks (including no-action cable
      // blockers) still win; no badge can take a drop or operate a part.
      if(ray.intersectObjects(targets,true).length||hiddenByTray(front.distance))return null;
      const opaque=m=>m&&m.visible!==false&&!m.transparent&&m.depthWrite!==false, foreground=[];
      things.traverseVisible(o=>{if(o.isMesh&&(Array.isArray(o.material)?o.material:[o.material]).some(opaque))foreground.push(o);});
      if(ray.intersectObjects(foreground,false).some(h=>h.distance+1e-5<front.distance&&
        opaque(Array.isArray(h.object.material)?h.object.material[h.face?.materialIndex]:h.object.material)))return null;
      return {frame,owner};
    }
    function toBoard(e,wireEnd=false){
      if(!rayFor(e))return null;
      // Horizontal hand movement near an edge-on view must not teleport any piece.
      if(Math.abs(ray.ray.direction.y)<.11)return null;
      const p=ray.ray.intersectPlane(ground,new T.Vector3());
      if(!p)return null;
      const point={x:cap(p.x/k+460,35,883),y:cap(p.z/k+240,50,417)};
      if(wireEnd){
        // Nearby schematic nodes can be separate real jacks. Wire release
        // belongs only to the exposed jack actually under the pointer.
        const h=hitOnRay(true);
        point.target=h?.key==='node'?h.id:null;
      }
      return point;
    }
    function exposedZoomSeat(x,y){
      const f=plaqueFrame,b=canvas.getBoundingClientRect();
      if(!f||!Number.isFinite(x)||!Number.isFinite(y)||b.width!==f.width||b.height!==f.height||
        x<b.left||x>=b.left+b.width||y<b.top||y>=b.top+b.height||!rayFor({clientX:x,clientY:y}))return null;
      // Anchor to actual exposed apparatus, never an overlay, hidden plug,
      // arbitrary worktop point or the inspection view through the tray.
      const first=ray.intersectObjects(targets,true).find(h=>h.object.isMesh);
      if(!first||hiddenByTray(first.distance))return null;
      // Ignore just the painted area of any nearer nameplate, not its
      // transparent sprite margin. The exposed wire beside it still works.
      if(ray.intersectObjects(labelPlates.filter(p=>p.visible),false).some(h=>
        h.distance+1e-5<first.distance&&paintedPlaqueHit(h)))return null;
      return first.point;
    }
    function lens(next,seat){
      const before=cameraState.zoom,after=cap(next,.64,2.5);
      if(before===after)return;
      if(after<=1)centre.copy(overview);
      else if(after<before)centre.lerp(overview,(before/after-1)/(before-1));
      else if(seat){
        // Scale the eye and its orbit centre about the same 3D surface
        // point. Perspective then leaves its screen coordinate unchanged.
        centre.lerp(seat,1-Math.max(1,before)/after);
      }
      cameraState.zoom=after;
    }
    function spread(){const a=[...pointers.values()];return a.length===2?Math.hypot(a[0].lx-a[1].lx,a[0].ly-a[1].ly):0;}
    const inputAvailable=()=>active&&!disposed&&opts.inputActive?.()!==false&&!canvas.ownerDocument?.hidden;
    const ownedPointer=id=>inputAvailable()&&canvas.hasPointerCapture?.(id)!==false;
    let nodeSpaceStatus=null;
    function showNodeSpace(next){
      if(nodeSpaceStatus===next)return;
      nodeSpaceStatus=next;opts.onNodeConstraint?.(next);
    }
    function flush(commit=false,e){
      const ids=[...pointers.keys()];pointers.clear();pinchSeat=null;
      showNodeSpace(null);
      if(moving){const held=moving;moving=null;onDrag?.(commit?'end':'cancel',held,commit&&e?toBoard(e,held.key==='port'):null);}
      for(const id of ids)try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}catch{}
    }
    // Cancel only old port interactions, including a held ring or plaque
    // that has not yet crossed the physical drag threshold.
    function cancelPort(){
      if(moving?.key==='port'||[...pointers.values()].some(p=>p.exposedDrag&&p.hit?.key==='port'||p.plaque?.owner?.hit?.key==='port'))flush();
    }
    function cancelNode(){
      // Entering or leaving the separate join mode retires its node press.
      // A second touch already converted to camera pinch is not a node drag.
      if(moving?.key==='node'||[...pointers.values()].some(p=>!p.two&&(p.nodeLease||p.hit?.key==='node'&&p.join)))flush();
      else showNodeSpace(null);
    }
    // A node movement owns its actual exposed press and authored model.
    // Its own accepted layout may move while held; another layout, topology,
    // device, camera, or viewport must not inherit that old press.
    const nodeModelKey=()=>JSON.stringify(snapshot?.s);
    function nodeIdentity(q,e){
      return q.device===e.pointerType&&q.primary===(e.isPrimary!==false)&&
        Number.isFinite(e.timeStamp)&&e.timeStamp>=q.time;
    }
    function nodeFrame(q){
      const b=canvas.getBoundingClientRect(),entry=snapshot?.s.nodes.find(n=>n.id===q.node.id);
      return inputAvailable()&&entry===q.node&&snapshot.s===q.s&&nodeModelKey()===q.modelKey&&
        snapshot.selection.selected===q.selected&&!snapshot.selection.joining&&
        cameraState===q.camera&&centre.equals(q.centre)&&
        b.left===q.box[0]&&b.top===q.box[1]&&b.width===q.box[2]&&b.height===q.box[3]&&b.width>=2&&b.height>=2&&
        r.getContext?.()?.isContextLost?.()!==true&&
        (q.started?snapshot.selection.drag?.physical&&snapshot.selection.drag.kind==='node'&&snapshot.selection.drag.id===q.node.id:!snapshot.selection.drag);
    }
    function makeNodeLease(hit,e){
      const frame=plaqueFrame,b=canvas.getBoundingClientRect(),angle=O.angles(cameraState),node=snapshot?.s.nodes.find(n=>n.id===hit.id);
      if(!node||!frame||frame.width!==b.width||frame.height!==b.height||frame.azimuth!==angle.azimuth||
         frame.elevation!==angle.elevation||frame.zoom!==cameraState.zoom||!frame.centre.equals(centre)||
         e.isPrimary===false||!['mouse','touch','pen'].includes(e.pointerType)||!Number.isFinite(e.pointerId)||
         !Number.isFinite(e.timeStamp)||!Number.isFinite(e.clientX)||!Number.isFinite(e.clientY)||
         (e.pointerType==='mouse'?e.buttons!==1:!Number.isFinite(e.buttons)||!(e.buttons&1)))return null;
      return {node,s:snapshot.s,modelKey:nodeModelKey(),selected:snapshot.selection.selected,device:e.pointerType,
        primary:e.isPrimary!==false,time:e.timeStamp,camera:cameraState,centre:centre.clone(),box:[b.left,b.top,b.width,b.height],started:false};
    }
    function nodeEvent(p,e,release=false){
      const q=p.nodeLease;
      if(!nodeIdentity(q,e))return null;
      return nodeFrame(q)&&canvas.hasPointerCapture?.(e.pointerId)===true&&
        Number.isFinite(e.clientX)&&Number.isFinite(e.clientY)&&
        (release?e.button===0&&e.buttons===0:q.device==='mouse'?e.buttons===1:Number.isFinite(e.buttons)&&!!(e.buttons&1));
    }
    function nodeAfterOwn(q){
      q.modelKey=nodeModelKey();q.selected=snapshot.selection.selected;
      return nodeFrame(q);
    }
    // An existing V4 seat can legitimately move a nearby ceramic body or
    // its flexible lead. Run that same virtual independent-page planner
    // against the proposed (rounded) authored coordinate, without changing
    // the live model, selection, or stage. Only its *remaining* actual
    // cabinet/ceramic intersection owns this narrow space constraint.
    function unresolvedCabinetPairs(layout){
      const sources=layout.branches.filter(q=>q.part.t==='E'),resistors=layout.branches.filter(q=>q.part.t==='R'),pairs=[];
      for(const a of sources)for(const b of resistors)if(cabinetOverlap(a,b))pairs.push([a,b]);
      return pairs;
    }
    function nodeSpaceAvailable(q,point){
      const x=Math.round(point.x),y=Math.round(point.y),s=q.s,n=q.node;
      if(x===n.x&&y===n.y)return true;
      if(!s.parts.some(p=>p.t==='E')||!s.parts.some(p=>p.t==='R'))return true;
      const prior=lastPins?.get(n.id),previous=prior?new Map([[n.id,prior]]):null,
        draft={...s,nodes:s.nodes.map(p=>p===n?{...p,x,y}:p)};
      try{
        const next=unresolvedCabinetPairs(plan(draft,previous,true));
        if(!next.length)return true;
        // An unrelated old unresolved layout must not trap ordinary
        // teacher motion. Allow it to remain exactly as old; never accept
        // a newly created intersection or a blocked pair on this post.
        const owns=pair=>pair.some(b=>b.a.id===n.id||b.b.id===n.id);
        if(next.some(owns))return false;
        const old=unresolvedCabinetPairs(plan(s,previous,true));
        return next.every(([a,b])=>old.some(([u,v])=>u.part.id===a.part.id&&v.part.id===b.part.id));
      }catch(_){return null;}
    }
    function beginNode(p,point){
      moving=p.hit;onDrag?.('start',moving,point);p.nodeLease.started=true;
      return nodeAfterOwn(p.nodeLease);
    }
    function nodeCaptureEnd(p,e,point){
      if(!p.nodeLease.started&&!beginNode(p,point)){flush();return;}
      const held=moving;
      if(held?.key!=='node'||held.id!==p.nodeLease.node.id){flush();return;}
      const space=nodeSpaceAvailable(p.nodeLease,point);
      if(space===null){flush();return;}
      pointers.delete(e.pointerId);moving=null;
      showNodeSpace(space?null:'stopped');
      // A rejected release is still the end of this genuine drag. The
      // original controller's null endpoint preserves its last accepted
      // coordinate (and consumes an already queued, legal repaint).
      onDrag?.('end',held,space?point:null);
      if(canvas.hasPointerCapture?.(e.pointerId))try{canvas.releasePointerCapture(e.pointerId);}catch{}
    }
    function retireChangedNode(){
      if([...pointers.values()].some(p=>p.nodeLease&&!p.two&&!nodeFrame(p.nodeLease)))flush();
    }
    canvas.addEventListener('pointerdown',e=>{
      if(!inputAvailable()||e.button!==0||pointers.size===2)return;
      const heldNode=[...pointers.values()].find(p=>p.nodeLease&&!p.two);
      if(heldNode&&(pointers.has(e.pointerId)||heldNode.nodeLease.device!=='touch'||
         e.pointerType!=='touch'||e.isPrimary!==false))return;
      const prepared=rayFor(e),hit=prepared?hitOnRay():null;
      // Cutaway can show a jack from below, but the opaque physical tray
      // still prevents grabbing it. Check the original press ray, not the
      // moved ray; inspection taps and room to orbit remain available.
      const exposedDrag=!!(hit&&['node','port'].includes(hit.key)&&hitOnRay(true));
      const plaque=prepared&&!exposedDrag?pressPlaque(e,hit):null;
      const join=snapshot?.selection.joining,first=join?snapshot.selection.endpointA:null;
      const nodePress=!pointers.size&&!join&&exposedDrag&&hit.key==='node';
      const nodeLease=nodePress?makeNodeLease(hit,e):null;
      if(nodePress&&!nodeLease)return;
      const p={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,hit,exposedDrag,plaque,join,first,knifeSeat:knifeSeat(hit),moved:false,two:pointers.size>0,nodeLease};
      pointers.set(e.pointerId,p);if(p.two){
        if(moving){onDrag?.('cancel',moving,null);moving=null;}
        showNodeSpace(null);
        const [a,b]=pointers.values();
        pinchSeat=exposedZoomSeat((a.lx+b.lx)/2,(a.ly+b.ly)/2);
        for(const q of pointers.values())q.two=true;
      }
      try{canvas.setPointerCapture(e.pointerId);}catch{}
      if(!ownedPointer(e.pointerId)){flush();return;}
      canvas.focus({preventScroll:true});e.preventDefault();
      if(nodeLease&&!nodeEvent(p,e))flush();
    });
    canvas.addEventListener('pointermove',e=>{
      const p=pointers.get(e.pointerId);if(!p)return;
      if(p.nodeLease&&!p.two){
        const valid=nodeEvent(p,e);if(valid===null)return;if(!valid){flush();return;}
        p.nodeLease.time=e.timeStamp;p.lx=e.clientX;p.ly=e.clientY;
        if(!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<TAP_SLOP)return;
        const point=toBoard(e);if(!point){flush();return;}
        if(!p.nodeLease.started&&!beginNode(p,point)){flush();return;}
        p.moved=true;
        const space=nodeSpaceAvailable(p.nodeLease,point);
        if(space===null){flush();return;}
        showNodeSpace(space?null:'blocked');
        // The same capture may leave the blocked position and continue
        // normally; neither the rejected coordinate nor a synthetic
        // replacement enters the real controller.
        if(space)onDrag?.('move',moving,point);
        if(!nodeAfterOwn(p.nodeLease))flush();
        return;
      }
      if(!ownedPointer(e.pointerId)){flush();return;}
      // A returned final position is not a stationary knife tap if any
      // reported move sample left the original tap region. Retire only
      // the switch actuation right, not ordinary selection or orbit.
      if(p.knifeSeat&&!knifeTapStayed(p,e))p.knifeSeat=null;
      const d=spread(),dx=e.clientX-p.lx,dy=e.clientY-p.ly;p.lx=e.clientX;p.ly=e.clientY;
      if(pointers.size===2){const n=spread();if(d>5)lens(cameraState.zoom*n/d,pinchSeat);queue();return;}
      if(!p.moved&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<TAP_SLOP)return;
      if(!p.moved&&!p.two&&!snapshot?.selection.joining){
        const plaque=p.plaque;
        // Direct nodes must pass the node-specific press lease above.
        const start=p.exposedDrag&&p.hit?.key!=='node'?p.hit:
          plaque&&plaque.frame===plaqueFrame&&plaqueIsCurrent(plaque.owner)?plaque.owner.hit:null;
        if(start){moving=start;onDrag?.('start',moving,toBoard(e,moving.key==='port'));}
      }
      p.moved=true;
      if(moving){const x=toBoard(e,moving.key==='port');if(x)onDrag?.('move',moving,x);}
      else {cameraState=O.turn(cameraState,-dx*.55,dy*.48);queue();}
    });
    canvas.addEventListener('pointerup',e=>{
      const p=pointers.get(e.pointerId);if(!p)return;
      if(p.nodeLease&&!p.two){
        const valid=nodeEvent(p,e,true);if(valid===null)return;if(!valid){flush();return;}
        if(p.moved||Math.hypot(e.clientX-p.x,e.clientY-p.y)>=TAP_SLOP){
          // A lone exposed node can receive its first or last displacement
          // in the genuine release event. No wire/part tap owns this branch.
          const point=toBoard(e);if(!point){flush();return;}
          nodeCaptureEnd(p,e,point);return;
        }
      }
      if(!ownedPointer(e.pointerId)){flush();return;}
      pointers.delete(e.pointerId);
      if(p.two)pinchSeat=null;
      if(moving){onDrag?.('end',moving,toBoard(e,moving.key==='port'));moving=null;}
      else if(active&&!p.moved&&!p.two&&p.hit&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<TAP_SLOP){
        // The final motion may arrive only with pointerup. Re-hit the
        // current apparatus rather than activating the remembered object.
        const end=pressHit(e);
        const select=snapshot?.selection;
        if(end&&end.key===p.hit.key&&end.id===p.hit.id&&end.at===p.hit.at&&
          p.join===select?.joining&&(!p.join||p.first===select.endpointA)){
          // A keyboard or inspector action can move the knife while held.
          // The release may still hit real metal, but cannot undo that action.
          const safe=end.operateSwitch&&(!sameKnifeSeat(p.knifeSeat,knifeSeat(end))||!knifeTapStayed(p,e))?{...end,operateSwitch:false}:end;
          onTap?.(safe);
        }
      }
    });
    for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
      // An old release may notify after this pointer has been acquired again.
      if(name==='lostpointercapture'&&canvas.hasPointerCapture?.(e.pointerId))return;
      const p=pointers.get(e.pointerId);
      if(name==='pointercancel'&&p?.nodeLease&&!p.two&&!nodeIdentity(p.nodeLease,e))return;
      if(p)flush();
    });
    canvas.addEventListener('wheel',e=>{if(!active||e.ctrlKey||e.metaKey||canvas.ownerDocument.activeElement!==canvas)return;
      e.preventDefault();
      const seat=exposedZoomSeat(e.clientX,e.clientY);
      // Magnifying under a held knife is not releasing the knife.
      if(e.deltaY&&pointers.size)flush();
      lens(cameraState.zoom*Math.exp(-cap(e.deltaY,-150,150)*.002),seat);queue();
    },{passive:false});
    canvas.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      if((e.key==='Enter'||e.key===' ')&&snapshot?.selection.selected){
        const chosen=snapshot.s.parts.find(x=>x.id===snapshot.selection.selected);
        if(chosen?.t==='S'){e.preventDefault();onTap?.({key:'part',id:chosen.id,operateSwitch:true});}return;
      }
      if(e.key==='Escape'){flush();onMove?.('cancel');return;}
      const shift=e.shiftKey?30:15, step={ArrowLeft:[-shift,0],ArrowRight:[shift,0],ArrowUp:[0,shift],ArrowDown:[0,-shift]}[e.key];
      if(step){
        const next=O.turn(cameraState,...step);
        if(pointers.size&&(next.azimuth!==cameraState.azimuth||next.elevation!==cameraState.elevation))flush();
        cameraState=next;
      }
      else if(e.key==='Home'){if(pointers.size)flush();centre.copy(overview);cameraState={azimuth:homeAzimuth,elevation:43,zoom:1};}
      else if(e.key==='+'||e.key==='='||e.key==='-'){
        const next=cap(cameraState.zoom*(e.key==='-'?.87:1.15),.64,2.5);
        if(pointers.size&&next!==cameraState.zoom)flush();
        lens(next,null);
      }
      else return;
      e.preventDefault();queue();
    });
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();plaqueFrame=null;flush();active=false;opts.onLost?.();});
    canvas.addEventListener('webglcontextrestored',()=>{if(!disposed)opts.onRestored?.();});
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{retireChangedNode();queue();}):null;observer?.observe(canvas);
    root.addEventListener?.('scroll',retireChangedNode,true);
    root.addEventListener?.('resize',retireChangedNode,{passive:true});
    // Preset changes are atomic with the inspector: consume a queued draw immediately.
    function present(){if(!active||disposed)return; if(raf){cancelAnimationFrame(raf);raf=0;} draw();}
    function setActive(value){if(!value){plaqueFrame=null;flush();}active=!!value;if(active)queue();}
    function destroy(){if(disposed)return;active=false;flush();disposed=true;observer?.disconnect();if(raf)cancelAnimationFrame(raf);
      root.removeEventListener?.('scroll',retireChangedNode,true);root.removeEventListener?.('resize',retireChangedNode);
      passive.dispose?.();power.dispose?.();switches.dispose?.();for(const x of ownDrawList)x.dispose?.();
      for(const event of ['loading','loadingdone','loadingerror'])fonts?.removeEventListener?.(event,fontChanged);
      for(const tx of labelTextures)tx.dispose();labelTextures.clear();labelImages.clear();priorLabelImages=null;
      staticScene.traverse(x=>{x.geometry?.dispose?.();x.material?.dispose?.();});shadeTex?.dispose();r.dispose();
    }
    return {render:rebuild,present,setActive,cancel:flush,cancelPort,cancelNode,destroy};
  }
})(globalThis);
