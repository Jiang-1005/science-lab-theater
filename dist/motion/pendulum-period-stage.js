/* One open laboratory stand, two ideal small-angle pendulums, one external model clock. */
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(root);
  else root.PendulumPeriodStage=build(root);
})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  const FRONT_VIEW=Object.freeze({yaw:-.18,pitch:.27,zoom:1});
  const WORLD_PER_M=8, PIVOT_Y=11.42, BAYS=2.81, INDEPENDENT_BAYS=3.35;
  // The original clamps occupy the same real crossbar. The independent
  // A-amplitude setup spreads both along it before release, so at any
  // phase the longest/heaviest legal bobs have distinct swept volumes.
  // The shared builder retains the established mounting by default.
  // The standalone finite-angle setup reserves the wider pair before any
  // release adjustment, so the actual clamps do not move under a held bob.
  const bayFor=(q,stable=false)=>q?.model?.kind==='ideal-finite-angle'&&(stable||q.a?.angleDeg>5)?INDEPENDENT_BAYS:BAYS;
  const font='ui-sans-serif,system-ui,"Noto Sans SC","Microsoft YaHei",sans-serif';
  const finite=(v,a)=>Number.isFinite(v)?v:a;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const phase=v=>((v+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;

  // Pure, renderer-free apparatus. The caller owns the parent, camera and clock.
  // Geometry remains in its original local datum: WORLD_PER_M units per metre.
  const valid=x=>x&&[x.xM,x.downM,x.length,x.mass].every(Number.isFinite)&&x.length>=.2&&x.length<=1.2&&x.mass>=.05&&x.mass<=.5&&x.downM>0;

  const donorParts=new WeakMap();
  function buildApparatus(T,parent,options={}){
    if(!T?.Group||!T?.Mesh||!parent?.isObject3D)return null;
    const doc=options.document||root.document;
    const maxAnisotropy=Number.isFinite(options.maxAnisotropy)&&options.maxAnisotropy>=1?options.maxAnisotropy:1;
    const tracked=new Set(),shapes=new Map();
    const at=(o,v)=>{if(v)o.position.set(...v);return o;};
    function group(n,p,v){const o=at(new T.Group(),v);o.name=n;p.add(o);return o;}
    function mesh(n,p,g,m,v){
      const o=at(new T.Mesh(g,m),v);o.name=n;p.add(o);tracked.add(g);return o;
    }
    function mat(col,props={}){
      const m=new T.MeshStandardMaterial({color:col,roughness:.43,metalness:.18,...props});
      tracked.add(m);return m;
    }
    function mould(w,h,d,r){
      const k=[w,h,d,r].join('|');if(shapes.has(k))return shapes.get(k);
      const b=Math.min(d*.19,r*.24,h*.16),a=w/2-b,c=h/2-b,t=Math.min(r-b,a*.91,c*.91),s=new T.Shape();
      s.moveTo(-a+t,-c);s.lineTo(a-t,-c);s.quadraticCurveTo(a,-c,a,-c+t);
      s.lineTo(a,c-t);s.quadraticCurveTo(a,c,a-t,c);s.lineTo(-a+t,c);
      s.quadraticCurveTo(-a,c,-a,c-t);s.lineTo(-a,-c+t);s.quadraticCurveTo(-a,-c,-a+t,-c);
      const g=new T.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2,curveSegments:7});
      g.translate(0,0,-(d-2*b)/2);shapes.set(k,g);return g;
    }
    const box=(n,p,w,h,d,r,m,...v)=>mesh(n,p,mould(w,h,d,r),m,v);
    const cylinder=(n,p,r,h,m,v,steps=24)=>mesh(n,p,new T.CylinderGeometry(r,r,h,steps),m,v);
    const Y=new T.Vector3(0,1,0);
    function link(n,p,a,b,r,m){
      const va=new T.Vector3(...a),vb=new T.Vector3(...b),d=vb.clone().sub(va);
      const g=cylinder(n,p,r,d.length(),m,va.clone().lerp(vb,.5).toArray(),16);
      g.quaternion.setFromUnitVectors(Y,d.normalize());return g;
    }
    const anodized=mat(0xa4b2a3,{roughness:.43,metalness:.45}),chrome=mat(0xbfc9b5,{roughness:.29,metalness:.53}),
      slotMat=mat(0x748c81,{roughness:.47,metalness:.38}),
      ivory=mat(0xf0e6cd,{roughness:.51,metalness:.10}),
      olive=mat(0x7a9288,{roughness:.47,metalness:.27}),
      brass=mat(0xae8450,{roughness:.34,metalness:.50}),
      rodPaint=mat(0x88633d,{roughness:.40,metalness:.42}),
      rubber=mat(0x4b6357,{roughness:.71,metalness:.04}),
      copper=mat(0xba754d,{roughness:.35,metalness:.42}),
      jade=mat(0x478d83,{roughness:.36,metalness:.33}),
      bio=mat(0xc8bd9a,{roughness:.41,metalness:.27});
    // Both actual wooden feet use the same closed, already authored stock.
    // Give the maple-like hardwood its own quiet lengthwise grain and cut
    // end face; the ivory endcaps and every metal fitting keep their finish.
    const footStock=mould(.83,.41,5.33,.196);
    const woodPaper=doc?.createElement?.('canvas');let woodMap=null;
    if(woodPaper){
      const w=512,h=256;woodPaper.width=w;woodPaper.height=h;
      const c=woodPaper.getContext('2d');
      if(c){
        const ink=c.createImageData(w,h),p=ink.data,tau=2*Math.PI;
        for(let y=0;y<h;y++)for(let x=0;x<w;x++){
          const v=(y+.5)/h,long=x<384,u=(x+.5-(long?0:384))/(long?384:128);
          let grain;
          if(long){
            const warp=.31*Math.sin(tau*(u*1.10+v*2))+.14*Math.sin(tau*(u*.64-v*5));
            const late=Math.pow(Math.max(0,Math.cos(tau*(v*13+warp))),12);
            grain=3.3*Math.sin(tau*(v*3+.11*Math.sin(tau*u)))+
              2.7*Math.sin(tau*(v*7+warp*.56))-11.4*late+
              1.5*Math.sin(tau*(v*37+.11*Math.sin(tau*(u*2+v*6))));
          }else{
            const px=(u-.29)*1.28,py=(v-.19)*.68,rad=Math.hypot(px,py);
            const wave=rad*16+.24*Math.sin(tau*(px*.9+py*.65));
            grain=2.2*Math.sin(tau*rad*4)-10.5*Math.pow(Math.max(0,Math.cos(tau*wave)),11)+
              1.6*Math.sin(tau*(u*19+v*8));
          }
          const i=4*(y*w+x);p[i]=233+grain;p[i+1]=219+grain*.91;p[i+2]=190+grain*.73;p[i+3]=255;
        }
        c.putImageData(ink,0,0);woodMap=new T.CanvasTexture(woodPaper);
        woodMap.colorSpace=T.SRGBColorSpace;woodMap.wrapT=T.RepeatWrapping;woodMap.anisotropy=Math.min(8,maxAnisotropy);tracked.add(woodMap);
      }
    }
    if(woodMap){
      const p=footStock.attributes.position,uv=footStock.attributes.uv;
      for(const part of footStock.groups)for(let j=part.start;j<part.start+part.count;j+=3){
        const end=part.materialIndex===0,vs=[];
        for(let i=j;i<j+3;i++)vs.push(end?0:Math.atan2(p.getY(i)/.205,p.getX(i)/.415)/(2*Math.PI)+.5);
        // The long grain is vertically periodic in the atlas. Unwrap
        // individual side triangles across the end of the perimeter.
        const seam=!end&&Math.max(...vs)-Math.min(...vs)>.5;
        for(let i=j;i<j+3;i++){
          if(end){uv.setXY(i,(388+120*(p.getX(i)/.83+.5))/512,.016+.968*(p.getY(i)/.41+.5));}
          else{const v=vs[i-j]+(seam&&vs[i-j]<.5?1:0);uv.setXY(i,(4+376*(p.getZ(i)/5.33+.5))/512,v);}
        }
      }
      uv.needsUpdate=true;
    }
    const hardwood=mat(woodMap?0xffffff:0xe9dbbe,{roughness:.59,metalness:.015,...(woodMap?{map:woodMap}:{})});
    const rig=group('pendulum-stand',parent);
    const chassis=group('pendulum-open-chassis',rig);
    for(const s of [-1,1]){
      const x=s*6.11;
      mesh('pendulum-hardwood-foot',chassis,footStock,hardwood,[x,.220,-.27]);
      box('pendulum-base-metal-seat',chassis,.70,.22,2.94,.104,anodized,x,.484,-.59);
      box('pendulum-main-column',chassis,.413,11.02,.535,.196,anodized,x,6.10,-1.13);
      for(const z of [-1.705,-.639]){
        box('pendulum-column-slim-inlay',chassis,.079,10.28,.063,.031,slotMat,x,6.05,z===-1.705?-1.406:-.854);
      }
      box('pendulum-column-top-joint',chassis,.677,.508,.773,.23,olive,x,11.718,-1.13);
      for(const z of [-2.67,2.08]){
        box('pendulum-rubber-foot',chassis,.649,.226,.53,.110,rubber,x,.012,z);
        // Seat the existing brass head on the wooden foot (top .425).
        // Its underside engages the surface by .001; no floating disk.
        cylinder('pendulum-foot-fastener',chassis,.076,.035,brass,[x,.4415,z],20);
      }
      // A real mounting shoe brings the angled brace into the wood foot.
      box('pendulum-rear-brace-shoe',chassis,.328,.214,.252,.058,anodized,x,.532,-2.466);
      link('pendulum-rear-brace',chassis,[x,2.26,-1.15],[x,.609,-2.52],.115,chrome);
    }
    box('pendulum-rear-base-tie',chassis,12.15,.242,.346,.106,anodized,0,.348,-2.21);
    box('pendulum-upper-anodized-beam',chassis,13.04,.500,.754,.220,anodized,0,11.95,-1.14);
    for(const y of [11.865,12.025])box('pendulum-upper-t-slot',chassis,12.44,.047,.033,.020,slotMat,0,y,-.744);
    for(const x of [-6.37,6.37])box('pendulum-beam-endcap',chassis,.28,.489,.770,.118,ivory,x,11.95,-1.14);

    function lettering(name,p,text,w,h,axis,shade){
      const paper=doc?.createElement?.('canvas');let tex,ctx;
      if(paper){
        paper.width=288;paper.height=207;ctx=paper.getContext('2d');
        if(ctx){
          ctx.fillStyle=shade;ctx.fillRect(0,0,288,207);
          ctx.fillStyle='#f8f3db';ctx.font='900 159px '+font;ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.fillText(text,144,153);
          tex=new T.CanvasTexture(paper);tex.colorSpace=T.SRGBColorSpace;tracked.add(tex);
        }
      }
      const m=new T.MeshBasicMaterial({map:tex||null,color:tex?0xffffff:0xe9e5cb,toneMapped:false});tracked.add(m);
      const node=mesh(name,p,new T.PlaneGeometry(w,h),m,axis.pos);
      if(axis.angle)node.rotation.set(...axis.angle);
      return node;
    }
    // A fixed length scale beside each plumb gauge. Its zero is the
    // actual pivot and its graduations are measured with the bob vertical,
    // not the vertical component of its length during a swing.
    const rulerTop=PIVOT_Y+.40,rulerBottom=PIVOT_Y-6*1.60-.37,
      rulerH=rulerTop-rulerBottom,rulerY=(rulerTop+rulerBottom)*.5,
      rulerX=-1.70,rulerW=1.10,rulerZ=-1.154,rulerD=.058;
    function rulerFace(sign){
      const paper=doc?.createElement?.('canvas');let tex;
      if(paper){
        paper.width=256;paper.height=2048;const c=paper.getContext('2d');
        if(c){
          const W=paper.width,H=paper.height,v=y=>(rulerTop-y)*H/rulerH;
          c.fillStyle='#eef0e0';c.fillRect(0,0,W,H);
          c.fillStyle='#86a097';c.fillRect(sign>0?W-9:3,0,6,H);
          c.textAlign='center';c.textBaseline='middle';
          c.fillStyle='#345e55';c.font='800 104px Arial, sans-serif';
          // Read the metre unit between 0 and .20 m, clear of the upper beam.
          // The existing model note defines the ruler's vertical reference.
          c.fillText('m',W*.5,v(PIVOT_Y-.72),173);
          c.font='800 104px Arial, sans-serif';
          // The existing brass steps are the graduations. An extra
          // printed line beside each numeral looks like a minus on the rear.
          c.fillStyle='#244339';
          for(let i=0;i<=6;i++)
            c.fillText((i/5).toFixed(2),W*.5,v(PIVOT_Y-i*1.60),155);
          tex=new T.CanvasTexture(paper);tex.colorSpace=T.SRGBColorSpace;
          tex.minFilter=T.LinearMipmapLinearFilter;
          tex.anisotropy=Math.min(6,maxAnisotropy);
          tracked.add(tex);
        }
      }
      const m=new T.MeshBasicMaterial({map:tex||null,color:tex?0xffffff:0xe9e5cb,toneMapped:false});
      tracked.add(m);return m;
    }
    const lengthFaces=[rulerFace(1),rulerFace(-1)];
    // A measuring edge in the same plane as the actual length carriage.
    // Reading the ball against the old scale from an angle introduced parallax
    // even at the true centre crossing. One original input detent is 1 cm.
    const edgeW=.32, edgeX=rulerX+rulerW/2+edgeW, atMark=edgeX-.022;
    function makeGraduations(sign){
      const paper=doc?.createElement?.('canvas');let tex;
      if(paper){
        paper.width=64;paper.height=2048;const c=paper.getContext('2d');
        if(c){
          const W=paper.width,H=paper.height;
          c.fillStyle='#eef0e0';c.fillRect(0,0,W,H);
          const edge=W*(1-.022/edgeW);
          for(let cm=0;cm<=120;cm++){
            const y=(rulerTop-PIVOT_Y+cm*.01*WORLD_PER_M)*H/rulerH,
              len=W*(cm%20===0?.79:cm%10===0?.64:cm%5===0?.475:.25),thick=cm%5===0?8:6.5;
            c.fillStyle=cm%5===0?'#244339':'#36574c';
            c.fillRect(sign>0?edge-len:W-edge,y-thick/2,len,thick);
          }
          tex=new T.CanvasTexture(paper);tex.colorSpace=T.SRGBColorSpace;
          tex.minFilter=T.LinearMipmapLinearFilter;
          tex.anisotropy=Math.min(6,maxAnisotropy);
          tracked.add(tex);
        }
      }
      const m=new T.MeshBasicMaterial({map:tex||null,color:tex?0xffffff:0xe9e5cb,toneMapped:false});
      tracked.add(m);return m;
    }
    const edgeFaces=[makeGraduations(1),makeGraduations(-1)],
      indexMetal=mat(0x91432e,{roughness:.56,metalness:.13}),indexOutline=new T.Shape();
    indexOutline.moveTo(-.10,0);indexOutline.lineTo(.105,-.067);
    indexOutline.lineTo(.105,.067);indexOutline.closePath();
    const indexDie=new T.ExtrudeGeometry(indexOutline,{depth:.008,bevelEnabled:false});

    const ballGeo=new T.SphereGeometry(1,42,30);
    const ballRim=new T.TorusGeometry(.998,.014,7,56);
    const rodHeadSeat=.176;
    // The original stationary pin has radius .148. The moving eye runs on
    // its own hollow bearing, not as a rod drawn through the solid pin.
    const eyeProfile=[
      [.1535,-.031],[.190,-.031],[.203,-.018],[.207,-.003],[.207,.058],
      [.202,.077],[.188,.087],[.1535,.087],[.1535,-.031]
    ],eyeSegments=64;
    const pivotEyeShape=new T.LatheGeometry(eyeProfile.map(([r,z])=>new T.Vector2(r,z)),eyeSegments);
    // Align the duplicated end profile with the start exactly. The
    // measured rod joint should not straddle a floating-point seam.
    for(const name of ['position','normal']){
      const a=pivotEyeShape.getAttribute(name),last=eyeSegments*eyeProfile.length;
      for(let i=0;i<eyeProfile.length;i++)a.setXYZ(last+i,a.getX(i),a.getY(i),a.getZ(i));
    }
    // Turn one continuous pin: the journal still spans the original eye;
    // the integral front shoulder catches that eye axially, without clamping
    // it or using the small, still-visible brass centre mark as a retainer.
    const journalR=.148,halfPin=.391/2,pinProfile=[
      [0,-halfPin],[journalR,-halfPin],[journalR,-halfPin+.001],
      [journalR,.100],[.154,.106],[.1765,.106],[.179,.109],
      [.179,.117],[.1755,.121],[.154,.130],[journalR,.140],
      [journalR,halfPin-.005],[.143,halfPin],[0,halfPin]
    ];
    const fixedPinShape=new T.LatheGeometry(pinProfile.map(([r,z])=>new T.Vector2(r,z)),36);
    // A lathe triangulates each apex as a collapsed quad. Submit just its
    // real cap triangle, so both solid end faces have no zero-area petals.
    const pinIndices=fixedPinShape.index.array,pinFaces=[];
    const onAxis=i=>pinProfile[i%pinProfile.length][0]===0?1:0;
    for(let i=0;i<pinIndices.length;i+=3){
      const a=pinIndices[i],b=pinIndices[i+1],c=pinIndices[i+2];
      if(onAxis(a)+onAxis(b)+onAxis(c)<2)pinFaces.push(a,b,c);
    }
    fixedPinShape.setIndex(pinFaces);
    const bobChuck=new T.CylinderGeometry(.079,.049,.078,24);
    const r0=(m)=>.448*Math.cbrt(m/.1);
    // A raised mark on the FIXED timing gate, not a velocity arrow on a moving bob.
    // Both faces share world -X, including when the apparatus is viewed from behind.
    const gateEnamel=mat(0x254e49,{roughness:.58,metalness:.08}),
      arrowEnamel=mat(0xffde89,{roughness:.55,metalness:.06});
    const arrowProfile=new T.Shape();
    arrowProfile.moveTo(-.665,0);
    for(const [x,y] of [[-.330,.151],[-.330,.061],[.628,.061],[.628,-.061],[-.330,-.061],[-.330,-.151]]){
      arrowProfile.lineTo(x,y);
    }
    arrowProfile.closePath();
    const arrowDie=new T.ExtrudeGeometry(arrowProfile,{depth:.015,bevelEnabled:false});
    // The moving gate has an open rear channel for the fixed spine and its
    // raised marks. Retain the original moulded front, sides and bevel; cut
    // only the material swept by that channel and close its three new faces.
    const gateSlotHalf=.130,gateSlotFront=-.038;
    function gateChannelStock(){
      const stock=mould(.71,.244,.213,.107);tracked.add(stock);
      const source=stock.attributes,triangles=[],positions=[],normals=[],uvs=[];
      for(let i=0;i<source.position.count;i+=3){
        const vertices=[];
        for(let k=0;k<3;k++){const j=i+k;vertices.push([
          source.position.getX(j),source.position.getY(j),source.position.getZ(j),
          source.normal.getX(j),source.normal.getY(j),source.normal.getZ(j),source.uv.getX(j),source.uv.getY(j)]);}
        triangles.push(vertices);
      }
      const cut=(a,b,axis,value)=>{const t=(value-a[axis])/(b[axis]-a[axis]),v=a.map((c,i)=>c+(b[i]-c)*t);v[axis]=value;return v;};
      function clip(poly,axis,value,greater){
        const out=[];
        for(let i=0;i<poly.length;i++){
          const a=poly[i],b=poly[(i+1)%poly.length],A=greater?a[axis]>=value:a[axis]<=value,B=greater?b[axis]>=value:b[axis]<=value;
          if(A)out.push(a);if(A!==B)out.push(cut(a,b,axis,value));
        }
        return out;
      }
      function tri(a,b,c){
        const u=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]),v=new T.Vector3(c[0]-a[0],c[1]-a[1],c[2]-a[2]);
        if(u.cross(v).lengthSq()<1e-20)return;
        for(const p of [a,b,c]){positions.push(...p.slice(0,3));normals.push(...p.slice(3,6));uvs.push(...p.slice(6,8));}
      }
      function fan(p){for(let i=1;i+1<p.length;i++)tri(p[0],p[i],p[i+1]);}
      function outer(poly,x){
        // Add the common corner of the two cutting planes to the existing
        // outer edge itself. A conforming fan avoids a hanging T-junction.
        const p=[];let split=false;
        for(let i=0;i<poly.length;i++){
          const a=poly[i],b=poly[(i+1)%poly.length];p.push(a);
          if(a[0]===x&&b[0]===x&&(a[2]-gateSlotFront)*(b[2]-gateSlotFront)<0){
            p.push(cut(a,b,2,gateSlotFront));split=true;
          }
        }
        if(!split){fan(p);return;}
        const center=p[0].map((_,i)=>p.reduce((sum,q)=>sum+q[i],0)/p.length);
        for(let i=0;i<p.length;i++)tri(center,p[i],p[(i+1)%p.length]);
      }
      for(const t of triangles){
        outer(clip(t,0,-gateSlotHalf,false),-gateSlotHalf);outer(clip(t,0,gateSlotHalf,true),gateSlotHalf);
        fan(clip(clip(clip(t,0,-gateSlotHalf,true),0,gateSlotHalf,false),2,gateSlotFront,true));
      }
      // Get the cut boundary from the original tessellation, not an assumed
      // square profile: this preserves its real rounded top/bottom lips.
      function section(axis,value,u,v){
        const points=new Map(),add=p=>{const key=p.slice(0,3).map(x=>Math.round(x*1e8)).join(',');if(!points.has(key))points.set(key,p);};
        for(const t of triangles)for(let i=0;i<3;i++){
          const a=t[i],b=t[(i+1)%3];
          if(a[axis]===value)add(a);
          if((a[axis]<value&&b[axis]>value)||(a[axis]>value&&b[axis]<value))add(cut(a,b,axis,value));
        }
        const p=[...points.values()],U=p.reduce((s,q)=>s+q[u],0)/p.length,V=p.reduce((s,q)=>s+q[v],0)/p.length;
        return p.sort((a,b)=>Math.atan2(a[v]-V,a[u]-U)-Math.atan2(b[v]-V,b[u]-U));
      }
      function wall(poly,normal,reverse){
        const p=poly.map(q=>[...q.slice(0,3),...normal,0,0]);if(reverse)p.reverse();
        const center=p[0].map((_,i)=>p.reduce((s,q)=>s+q[i],0)/p.length);
        for(let i=0;i<p.length;i++)tri(center,p[i],p[(i+1)%p.length]);
      }
      wall(clip(section(0,-gateSlotHalf,1,2),2,gateSlotFront,false),[1,0,0],false);
      wall(clip(section(0,gateSlotHalf,1,2),2,gateSlotFront,false),[-1,0,0],true);
      wall(clip(clip(section(2,gateSlotFront,0,1),0,-gateSlotHalf,true),0,gateSlotHalf,false),[0,0,-1],true);
      const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      out.setAttribute('normal',new T.Float32BufferAttribute(normals,3));out.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
      out.computeBoundingBox();out.computeBoundingSphere();return out;
    }
    const gateStock=gateChannelStock();
    // Captive guide jaws: their outer legs clear the widest brass datum,
    // and their narrow return lips wrap behind the spine with clearance.
    // They are visual mechanical parts of this ideal teaching model only.
    const gateHooks=[-1,1].flatMap(sign=>[-.078,.078].map(y=>{
      const outline=[[.138,-.080],[.181,-.080],[.181,-.245],[.024,-.245],[.024,-.216],[.138,-.216]];
      const shape=new T.Shape(outline.map(([x,z])=>new T.Vector2(sign*x,-z)));
      // Two separated bearing ears leave the centre of the existing grip
      // clear even from the rear oblique classroom view.
      const geo=new T.ExtrudeGeometry(shape,{depth:.036,bevelEnabled:false,steps:1});
      geo.rotateX(-Math.PI/2);geo.translate(0,y-.018,0);return geo;
    }));
    function makePendulum(id,x,surface,accent){
      const station=group('pendulum-station-'+id,rig,[x,0,0]);
      box('pendulum-suspension-clamp',station,.783,.597,.844,.188,olive,0,11.942,-1.025);
      box('pendulum-suspension-forward-arm',station,.476,.244,1.119,.107,chrome,0,11.692,-.643);
      box('pendulum-bearing-bracket',station,.510,.544,.270,.122,brass,0,11.556,-.180);
      const pivot=group('pendulum-pivot-'+id,station,[0,PIVOT_Y,0]);
      pivot.userData.axis='world-z';
      const pivotAxle=mesh('pendulum-by-center-hinge',pivot,fixedPinShape,chrome);pivotAxle.rotation.x=Math.PI/2;
      const cap=cylinder('pendulum-bearing-centre-visible',pivot,.074,.046,brass,[0,0,.207],30);cap.rotation.x=Math.PI/2;
      const eye=group('pendulum-swing-eye-'+id,pivot);
      mesh('pendulum-open-bore-eye-'+id,eye,pivotEyeShape,rodPaint).rotation.x=Math.PI/2;
      box('pendulum-eye-forged-shank-'+id,eye,.105,.082,.071,.021,rodPaint,0,-.213,.005);
      const rodGeo=new T.CylinderGeometry(.0255,.0255,1,15,1,false),
        rodPos=rodGeo.getAttribute('position'),rodBack=[];
      for(let i=0;i<rodPos.count;i++)if(rodPos.getY(i)<0)rodBack.push(i);
      // Keep the original pivot-to-bob transforms as the measurement datum.
      // Only the vertices on the physical pin end stop inside the new eye.
      rodPos.setUsage(T.DynamicDrawUsage);
      const rod=mesh('pendulum-rod-'+id,pivot,rodGeo,rodPaint);
      const bob=mesh('pendulum-bob-'+id,pivot,ballGeo,surface);
      const join=mesh('pendulum-bob-thin-equatorial-ring-'+id,bob,ballRim,bio);join.rotation.x=-Math.PI/2;
      bob.userData.id=id;
      // The ideal rod still ends on its original reference radius. A real
      // compression sleeve grips the rod and a tapered insert seats in the
      // bob. Both pieces follow the actual pendulum axis, not the camera.
      const ferrule=group('pendulum-bob-ferrule-'+id,pivot);
      cylinder('pendulum-bob-sleeve-'+id,ferrule,.046,.082,chrome,[0,-.052,0],24);
      mesh('pendulum-bob-socket-'+id,ferrule,bobChuck,brass,[0,-.012,0]);
      const gate=group('pendulum-center-gate-'+id,station);
      gate.userData.id=id;
      // Housing stays behind the swing. Its visible datum reaches the actual
      // plumb plane from below the largest bob, so orbit can't shift the mark
      // sideways relative to the center crossing or make it touch the ball.
      mesh('pendulum-gate-body',gate,gateStock,olive,[0,0,-.98]);
      const toe=-r0(.50)-.20;
      link('pendulum-gate-drop',gate,[0,-.10,-.98],[0,toe,-.98],.031,slotMat);
      link('pendulum-gate-toe',gate,[0,toe,-.98],[0,toe,0],.031,slotMat);
      mesh('pendulum-gate-brass-seam',gate,new T.ConeGeometry(.063,.146,22),brass,[0,toe+.073,0]);
      const witness=group('pendulum-gate-direction-'+id,gate,[0,toe-.210,-.049]);
      // Top edge is seated .019 into the underside of the existing toe.
      box('pendulum-gate-direction-plate',witness,1.48,.396,.098,.098,gateEnamel,0,0,0);
      mesh('pendulum-gate-direction-front',witness,arrowDie,arrowEnamel,[0,0,.045]);
      mesh('pendulum-gate-direction-rear',witness,arrowDie,arrowEnamel,[0,0,-.060]);
      // Both mechanical index tips travel with the existing gate, not the
      // swinging bob. They wrap the edge without passing through the strip.
      // Keep the reading tips outside even the largest vertical bob's
      // sightline in the classroom view. A real arm joins the leaf to the
      // original sliding housing; the old scale ties still seat its back.
      box('pendulum-gauge-index-arm',gate,.391,.099,.103,.026,olive,-.498,0,-.991);
      box('pendulum-gauge-index-saddle',gate,.070,.108,.247,.016,brass,atMark+.196,0,rulerZ+.078);
      for(const hand of [1,-1]){
        const z=rulerZ+hand*(rulerD/2+.0024)-(hand<0?.008:0);
        mesh('pendulum-gauge-index-'+(hand>0?'front':'rear'),gate,indexDie,indexMetal,[atMark+.10,0,z]);
      }
      const slots=group('pendulum-plumb-scale-'+id,station);
      box('pendulum-gauge-spine',slots,.110,10.118,.115,.051,chrome,0,6.537,-1.125);
      box('pendulum-gauge-spine-bracket',slots,.327,.355,.462,.159,olive,0,11.705,-1.100);
      // Rear zero witness on the fixed gauge, coaxial with the real hinge.
      // It registers the hinge line from behind, without adding a second pivot.
      const spineSeat=cylinder('pendulum-rear-datum-seat',slots,.119,.092,chrome,[0,PIVOT_Y,-1.165],30);
      const spineMark=cylinder('pendulum-rear-datum-witness',slots,.081,.042,brass,[0,PIVOT_Y,-1.222],30);
      spineSeat.rotation.x=spineMark.rotation.x=Math.PI/2;
      for(let j=1;j<=6;j++){
        const dy=j*1.60;
        box('pendulum-datum-dash',slots,.044,.724,.046,.020,slotMat,0,PIVOT_Y-dy+.51,-1.05);
        box('pendulum-datum-tick',slots,.241,.035,.046,.016,brass,0,PIVOT_Y-dy,-1.05);
      }
      // Mount on the side opposite the authored positive release.
      // Two metal ties seat the backing into the existing gauge, behind
      // the moving gate; the exposed ticks and the rear pivot cap stay clear.
      const scale=group('pendulum-length-reference-'+id,slots,[rulerX,rulerY,rulerZ]);
      scale.userData={pivotY:PIVOT_Y,units:'m',stepM:.2,verticalReferenceOnly:true};
      // Keep the lower fixed tie below the full 1.20 m index travel;
      // it still seats into the original scale backing and fixed spine.
      for(const y of [PIVOT_Y-.42,PIVOT_Y-9.84])
        box('pendulum-length-scale-tie',slots,.995,.084,.046,.032,chrome,-.461,y,rulerZ);
      box('pendulum-length-scale-backing',scale,rulerW+edgeW+.028,rulerH+.026,rulerD,.021,anodized,edgeW/2,0,0);
      for(const sign of [1,-1]){
        const face=mesh('pendulum-length-scale-'+(sign>0?'front':'rear'),scale,
          new T.PlaneGeometry(rulerW,rulerH),lengthFaces[sign>0?0:1],[0,0,sign*(rulerD*.5+.0008)]);
        const grad=mesh('pendulum-length-graduations-'+(sign>0?'front':'rear'),scale,
          new T.PlaneGeometry(edgeW,rulerH),edgeFaces[sign>0?0:1],[rulerW/2+edgeW/2,0,sign*(rulerD*.5+.0008)]);
        if(sign<0)face.rotation.y=grad.rotation.y=Math.PI;
      }
      const sign=group('pendulum-plaque-'+id,station,[0,12.656,-.987]);sign.userData.id=id;
      box('pendulum-plaque-holder',sign,1.491,1.075,.190,.179,ivory,0,0,0);
      box('pendulum-plaque-inset',sign,1.386,.966,.031,.128,shadeFor(id),0,0,.100);
      const label=lettering('pendulum-plaque-letter-'+id,sign,id,1.312,.893,{pos:[0,0,.119]},accent);
      lettering('pendulum-plaque-reverse-'+id,sign,id,1.312,.893,{pos:[0,0,-.099],angle:[0,Math.PI,0]},accent);
      for(const geo of gateHooks)mesh('pendulum-gate-rear-guide-hook',gate,geo,olive,[0,0,-.98]);
      return{id,station,pivot,eye,rod,rodPos,rodBack,rodSpan:null,bob,ferrule,gate,sign,label,lastKey:null};
    }
    function shadeFor(id){return id==='A'?copper:jade;}
    const a=makePendulum('A',-BAYS,copper,'#8c583c'), b=makePendulum('B',BAYS,jade,'#37675c');

    // A signed, front-reading classroom protractor on the variable B pendulum.
    // The thin index is keyed to the moving eye, NOT the stationary pivot pin.
    // Zero is set with the rod plumb. This ideal visual indicator adds no mass
    // or force to the original period model; neither the dial nor its close view
    // owns a second clock. Its scale and socket are stationary parts of the stand.
    const rad=d=>d*Math.PI/180,arcPoint=(r,d)=>[r*Math.cos(rad(d)),r*Math.sin(rad(d))];
    const inner=1.135,outer=1.57,limit=18;
    function scaleSector(ri,ro){
      const g=new T.Shape();
      for(let i=0;i<=36;i++){const u=arcPoint(ro,-limit+i);if(i===0)g.moveTo(...u);else g.lineTo(...u);}
      for(let i=36;i>=0;i--)g.lineTo(...arcPoint(ri,-limit+i));
      g.closePath();return g;
    }
    const dial=group('pendulum-angle-carriage',b.pivot),profile=scaleSector(inner,outer),
      bodyDie=new T.ExtrudeGeometry(profile,{depth:.052,bevelEnabled:false});
    mesh('pendulum-angle-dial-body',dial,bodyDie,olive,[0,0,-.146]);
    // Metal stays on the stationary beam. The two captive bosses seat only
    // against the back of the sector, never through its printed graduation.
    link('pendulum-angle-bracket-to-beam',dial,[1.345,.525,-.797],[1.345,.339,-.230],.049,chrome);
    link('pendulum-angle-bracket-spine',dial,[1.345,.345,-.227],[1.345,-.329,-.227],.040,chrome);
    for(const yy of [-.315,.323]){
      const bolt=cylinder('pendulum-angle-backer-boss',dial,.062,.120,brass,[1.345,yy,-.191],20);
      bolt.rotation.x=Math.PI/2;
    }
    const inkScale=new T.ShapeGeometry(profile),ap=inkScale.getAttribute('position'),uv=inkScale.getAttribute('uv');
    const left=1.045,right=1.586,bottom=-.503,top=.503;
    for(let i=0;i<ap.count;i++)uv.setXY(i,(ap.getX(i)-left)/(right-left),(ap.getY(i)-bottom)/(top-bottom));
    function dialTexture(fontWorld=.073){
      const paperDial=doc?.createElement?.('canvas');let inkTex=null;
      if(paperDial){
      paperDial.width=448;paperDial.height=824;const ink=paperDial.getContext('2d');
      if(ink){
        const sx=448/(right-left),sy=824/(top-bottom);
        const xy=(r,d)=>{const p=arcPoint(r,d);return [(p[0]-left)*sx,(top-p[1])*sy];};
        ink.fillStyle='#f7f1dc';ink.fillRect(0,0,448,824);
        for(let d=-15;d<=15;d++){
          const big=d%5===0,x=xy(1.142,d),y=xy(big?1.289:1.223,d);
          ink.beginPath();ink.moveTo(...x);ink.lineTo(...y);ink.strokeStyle=d===0?'#a34b2c':'#244b42';
          ink.lineWidth=sy*(big?.011:.0068);ink.stroke();
          if(big){
            const p=xy(1.421,d);ink.font='700 '+Math.round(sy*fontWorld)+'px Arial, sans-serif';
            ink.fillStyle=d===0?'#793418':'#173b35';ink.textAlign='center';ink.textBaseline='middle';
            ink.fillText(d===0?'0°':(d<0?'−':'+')+Math.abs(d)+'°',p[0],p[1],.228*sx);
          }
        }
        inkTex=new T.CanvasTexture(paperDial);inkTex.colorSpace=T.SRGBColorSpace;
        inkTex.minFilter=T.LinearMipmapLinearFilter;inkTex.anisotropy=Math.min(6,maxAnisotropy);
        tracked.add(inkTex);
      }
    }
      return inkTex;
    }
    const inkTex=dialTexture();
    const print=new T.MeshBasicMaterial({color:inkTex?0xffffff:0xe8e6ce,map:inkTex,toneMapped:false});tracked.add(print);
    const printedB=mesh('pendulum-angle-graduations',dial,inkScale,print,[0,0,-.0935]);
    // Fold the sheet-metal pointer from the eye directly over the print.
    // It reaches the INNER end of a line, leaving its number unobstructed.
    // Rings are counterclockwise looking along +X; indexed end faces and
    // four longitudinal edges make one closed, tapered physical component.
    const ends=[[.191,.030,.032,.052],[.262,.031,.034,.053],[.950,.015,-.078,-.058],
      [1.082,.026,-.085,-.069],[1.159,.0012,-.085,-.069]],verts=[],faces=[];
    for(const [x,y,zb,zf] of ends)verts.push(x,-y,zb,x,y,zb,x,y,zf,x,-y,zf);
    for(let i=1;i<ends.length;i++){const a=(i-1)*4,b=i*4;
      for(let j=0;j<4;j++){const k=(j+1)%4;faces.push(a+j,a+k,b+k,a+j,b+k,b+j);}}
    faces.push(0,2,1,0,3,2,16,17,18,16,18,19);
    const indexDieB=new T.BufferGeometry();indexDieB.setAttribute('position',new T.Float32BufferAttribute(verts,3));
    indexDieB.setIndex(faces);indexDieB.computeVertexNormals();indexDieB.computeBoundingSphere();
    const pv=mesh('pendulum-angle-pointer',b.eye,indexDieB,mat(0xae4825,{roughness:.55,metalness:.12,flatShading:true}));
    // A small thumb stud on the cranked blade. Its recessed shoulder and
    // cap follow the blade surface rather than sweeping through the fixed pin.
    const gripRadius=.727,grade=(.053+.058)/(.950-.262),
      surfaceZ=.053-grade*(gripRadius-.262),normal=new T.Vector3(grade,0,1).normalize(),
      basePoint=new T.Vector3(gripRadius,0,surfaceZ),alongNormal=h=>basePoint.clone().addScaledVector(normal,h);
    const studProfile=[[0,-.012],[.041,-.012],[.043,.013],[.048,.022],
      [.053,.025],[.053,.055],[.048,.064],[.036,.067],[0,.067]],
      studShape=new T.LatheGeometry(studProfile.map(([r,z])=>new T.Vector2(r,z)),40);
    const stud=mesh('pendulum-angle-pull-stud',b.eye,studShape,brass,basePoint.toArray());
    stud.quaternion.setFromUnitVectors(Y,normal);
    const studIndex=cylinder('pendulum-angle-stud-inlay',b.eye,.019,.0025,indexMetal,alongNormal(.0673).toArray(),24);
    studIndex.quaternion.copy(stud.quaternion);
    pv.userData={fixedToMovingEye:true,protractorStepDegrees:1,zero:'plumb',physicalSimulation:'ideal-unloaded'};
    // Only the independent finite-amplitude lesson gains the parallel A
    // scale. Use the original B instrument geometry, true moving eye and
    // equal printed graduations, not a second simulated angle model.
    // The shared builder never requests this option.
    let parallelAngle=null;
    function makeParallelAngle(){
      const tex=dialTexture(.095),finitePrint=new T.MeshBasicMaterial({color:tex?0xffffff:0xe8e6ce,map:tex,toneMapped:false});tracked.add(finitePrint);
      const clonePart=(o,parent)=>{const n=o.clone(true);n.traverse(v=>{if(v.name)v.name+='-A';});parent.add(n);n.visible=false;return n;};
      const dialA=clonePart(dial,a.pivot),pointerA=clonePart(pv,a.eye),studA=clonePart(stud,a.eye),studInkA=clonePart(studIndex,a.eye);
      const printA=dialA.getObjectByName('pendulum-angle-graduations-A');printA.material=finitePrint;
      return {dial:dialA,pv:pointerA,stud:studA,studIndex:studInkA,finitePrint};
    }
    const tmp=new T.Vector3(), unit=new T.Vector3();
    function pose(itemStation,actual){
      const radius=r0(actual.mass);
      const key=[actual.xM,actual.downM,actual.mass,actual.length].join('|');
      if(itemStation.lastKey!==key){
        itemStation.lastKey=key;
        tmp.set(actual.xM*WORLD_PER_M,-actual.downM*WORLD_PER_M,0);
        const dist=tmp.length();
        unit.copy(tmp).multiplyScalar(1/dist);
        itemStation.bob.position.copy(tmp);itemStation.bob.scale.setScalar(radius);
        const toSurface=dist-radius,rodSpan=actual.length*WORLD_PER_M-radius;
        if(rodSpan!==itemStation.rodSpan){
          itemStation.rodSpan=rodSpan;
          const heel=-.5+rodHeadSeat/rodSpan;
          for(const i of itemStation.rodBack)itemStation.rodPos.setY(i,heel);
          itemStation.rodPos.needsUpdate=true;
          itemStation.rod.geometry.computeBoundingBox();
          itemStation.rod.geometry.computeBoundingSphere();
        }
        itemStation.eye.rotation.z=Math.atan2(unit.x,-unit.y);
        // The ferrule is fixed in the bob: rotate the shell (and its equatorial
        // seam) about the stand's Z pin with the rod, without an axial roll.
        itemStation.bob.rotation.z=itemStation.eye.rotation.z;
        itemStation.rod.quaternion.setFromUnitVectors(Y,unit);
        itemStation.rod.position.copy(unit).multiplyScalar(toSurface*.5);
        itemStation.rod.scale.set(1,toSurface,1);
        itemStation.ferrule.position.copy(unit).multiplyScalar(toSurface);
        itemStation.ferrule.quaternion.copy(itemStation.rod.quaternion);
        itemStation.gate.position.y=PIVOT_Y-actual.length*WORLD_PER_M;
        itemStation.bob.userData.radius=radius;
        itemStation.bob.userData.lengthM=actual.length;
        itemStation.bob.userData.massKg=actual.mass;
      }
      itemStation.bob.userData.count=actual.count;
      itemStation.bob.userData.done=actual.done===true;
      itemStation.bob.userData.xM=actual.xM;itemStation.bob.userData.downM=actual.downM;
    }
    const anchors=Object.freeze({A:a.bob,B:b.bob,'pivot-A':a.pivot,'pivot-B':b.pivot,'gate-A':a.gate,'gate-B':b.gate,
      'plaque-A':a.label,'plaque-B':b.label});
    let dead=false;
    function layoutMatches(solution){
      const bay=bayFor(solution,options.stableFiniteLayout===true);
      return !dead&&[[a,-bay],[b,bay]].every(([v,x])=>v.station.parent===rig&&v.station.position.x===x&&
        v.station.position.y===0&&v.station.position.z===0&&v.station.quaternion.x===0&&v.station.quaternion.y===0&&
        v.station.quaternion.z===0&&v.station.quaternion.w===1&&v.station.scale.x===1&&v.station.scale.y===1&&v.station.scale.z===1);
    }
    function applyFrame(solution,frame){
      if(dead||!solution?.ok||!valid(frame?.a)||!valid(frame?.b))return false;
      const bay=bayFor(solution,options.stableFiniteLayout===true);a.station.position.x=-bay;b.station.position.x=bay;
      if(!layoutMatches(solution))return false;
      if(options.stableFiniteLayout===true){
        const visible=solution.model?.kind==='ideal-finite-angle';
        if(visible&&!parallelAngle)parallelAngle=makeParallelAngle();
        if(parallelAngle){
          for(const [o,parent] of [[parallelAngle.dial,a.pivot],[parallelAngle.pv,a.eye],[parallelAngle.stud,a.eye],[parallelAngle.studIndex,a.eye]]){
            if(visible){if(o.parent!==parent)parent.add(o);}else o.removeFromParent();
            o.visible=visible;
          }
          printedB.material=visible?parallelAngle.finitePrint:print;
        }
      }
      pose(a,frame.a);pose(b,frame.b);return true;
    }
    function dispose(detach=true){
      if(dead)return false;dead=true;
      if(detach)rig.removeFromParent();
      for(const resource of tracked)resource.dispose?.();tracked.clear();shapes.clear();
      return true;
    }
    const api=Object.freeze({root:rig,anchors,applyFrame,layoutMatches,dispose:()=>dispose()});
    donorParts.set(api,{a,b,pv,stud,studIndex,get parallelAngle(){return parallelAngle;},dispose});
    return api;
  }

  function createStage(canvas, options={}){
    const T=options.THREE||root.THREE;
    if(!T?.WebGLRenderer||!canvas?.getBoundingClientRect)return null;
    const doc=canvas.ownerDocument||root.document;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'default'});}
    catch(err){options.onError?.(err);return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.11;
    const scene=new T.Scene();scene.name='pendulum-period-scene';scene.background=new T.Color(0xf5f9ee);
    const camera=new T.OrthographicCamera(-10,10,7,-7,.1,160);camera.name='pendulum-camera';
    scene.add(new T.HemisphereLight(0xfffbec,0xb6ccbd,2.06));
    for(const [c,i,x,y,z] of [[0xfff0cf,2.51,-7,14,9],[0xe7faff,1.21,8,8,-6],[0xedffee,.52,0,-7,4]]){
      const light=new T.DirectionalLight(c,i);light.position.set(x,y,z);scene.add(light);
    }
    const app=buildApparatus(T,scene,{document:doc,maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1,stableFiniteLayout:true});
    if(!app){renderer.dispose?.();return null;}
    const donor=donorParts.get(app),{a,b,pv,stud,studIndex,dispose:disposeApp}=donor,{anchors}=app;
    const tracked=new Set();
    let shadow;
    const paper=doc?.createElement?.('canvas');
    if(paper){
      paper.width=paper.height=128;const c=paper.getContext('2d');
      if(c?.createRadialGradient){
        const g=c.createRadialGradient(64,64,4,64,64,62);
        g.addColorStop(0,'rgba(51,75,50,.20)');g.addColorStop(.68,'rgba(49,72,52,.09)');g.addColorStop(1,'rgba(49,72,52,0)');
        c.fillStyle=g;c.fillRect(0,0,128,128);
        const t=new T.CanvasTexture(paper);t.colorSpace=T.SRGBColorSpace;tracked.add(t);
        const m=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false});tracked.add(m);
        const g0=new T.PlaneGeometry(14.35,6.35);tracked.add(g0);
        shadow=new T.Mesh(g0,m);shadow.name='pendulum-soft-shadow';shadow.position.set(0,-.122,-.23);scene.add(shadow);
        shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-10;
      }
    }
    const target=new T.Vector3(0,6.46,-.39),corners=[],widerCorners=[];
    for(const x of [-6.55,6.55])for(const y of [-.112,13.23])for(const z of [-2.99,2.55])corners.push(new T.Vector3(x,y,z));
    for(const x of [-6.75,6.75])for(const y of [-.112,13.23])for(const z of [-2.99,2.55])widerCorners.push(new T.Vector3(x,y,z));
    const state={ready:false,contextLost:false,frameTime:null};
    let dead=false,lost=false,drawn=false,sizeCache=null,bookmarkedPair=null;
    function lens(rect,s){
      const u=phase(finite(s.yaw,FRONT_VIEW.yaw)),v=phase(finite(s.pitch,FRONT_VIEW.pitch));
      const close=s.angleDetail===true, station=s.angleStation==='A'?a:b,
        aim=close?new T.Vector3(station.station.position.x+.77,PIVOT_Y-.002,-.074):target;
      const pos=new T.Vector3(Math.sin(u)*Math.cos(v),Math.sin(v),Math.cos(u)*Math.cos(v));
      camera.position.copy(aim).addScaledVector(pos,53);
      camera.up.set(-Math.sin(u)*Math.sin(v),Math.cos(v),-Math.cos(u)*Math.sin(v));
      camera.lookAt(aim);camera.updateMatrixWorld(true);
      if(shadow)shadow.visible=camera.position.y>target.y-.16;
      let x=0,y=0;
      for(const p of (b.station.position.x===BAYS?corners:widerCorners)){const k=p.clone().applyMatrix4(camera.matrixWorldInverse);x=Math.max(x,Math.abs(k.x));y=Math.max(y,Math.abs(k.y));}
      const aspect=rect.width/rect.height,zoom=clamp(finite(s.zoom,1),.75,s.allowCrop===true?1.60:1),
        h=close?Math.max(.997/aspect,.665)/zoom:Math.max((x+.29)/aspect,y+.28)*1.024/zoom;
      camera.left=-h*aspect;camera.right=h*aspect;camera.bottom=-h;camera.top=h;camera.updateProjectionMatrix();
      const dpi=clamp(finite(root.devicePixelRatio,1),1,1.75);
      if(!sizeCache||sizeCache[0]!==rect.width||sizeCache[1]!==rect.height||sizeCache[2]!==dpi){
        renderer.setPixelRatio(dpi);renderer.setSize(rect.width,rect.height,false);sizeCache=[rect.width,rect.height,dpi];
      }
    }
    let lastSetup=null;
    const same=(a,b)=>a&&b&&a.left===b.left&&a.top===b.top&&a.width===b.width&&a.height===b.height;
    function paintedSetup(solution,frame,prev,r,seq,gl,detail,angleStation){
      const n=renderer.info?.render,box=canvas.getBoundingClientRect();
      if(frame.t!==0||!same(box,r)||r.width<30||r.height<30||
        !gl||gl.canvas!==canvas||gl!==renderer.getContext?.()||gl.isContextLost?.()!==false||
        !Number.isFinite(seq)||!(n?.frame>seq)||!(n.triangles>0))return;
      const t=prev&&same(prev.box,r)&&prev.gl===gl&&prev.m.equals(camera.matrixWorld)&&prev.p.equals(camera.projectionMatrix)?
        prev:{box:r,gl,m:camera.matrixWorld.clone(),p:camera.projectionMatrix.clone(),eye:camera.clone()};
      t.solution=solution;t.detail=detail===true;t.angleStation=angleStation==='A'?'A':'B';lastSetup=t;
    }
    function openLengthSlide(solution,x,y){
      const t=lastSetup;if(!t||t.solution!==solution||t.detail)return null;
      const r=t.box,rc=new T.Raycaster(),pt=new T.Vector3(),start=new T.Vector3();
      const shown=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return o.isMesh&&o.material?.visible!==false&&!o.material.transparent;};
      function aim(px,py){
        if(dead||lost||lastSetup!==t||!same(canvas.getBoundingClientRect(),r)||
          !t.m.equals(camera.matrixWorld)||!t.p.equals(camera.projectionMatrix)||t.gl!==renderer.getContext?.()||
          t.gl.isContextLost?.()!==false||!Number.isFinite(px)||!Number.isFinite(py)||
          px<r.left||py<r.top||px>r.left+r.width||py>r.top+r.height)return false;
        rc.setFromCamera({x:(px-r.left)/r.width*2-1,y:1-(py-r.top)/r.height*2},t.eye);
        return true;
      }
      if(!aim(x,y))return null;
      const hit=rc.intersectObject(scene,true).find(h=>shown(h.object));
      const picked=hit?.object;
      if(!picked||!['pendulum-gauge-index-front','pendulum-gauge-index-rear','pendulum-gauge-index-saddle','pendulum-gauge-index-arm'].includes(picked.name))return null;
      const item=picked.parent===a.gate?a:picked.parent===b.gate?b:null;if(!item)return null;
      // The guide's existing direction is the world vertical. Work on its
      // true projected axis using the clicked point; no camera-relative
      // "up" or fake hit area, even when viewed from below or behind.
      start.copy(hit.point);const p=start.clone().project(t.eye),end=start.clone().add(new T.Vector3(0,-WORLD_PER_M,0)).project(t.eye);
      const dx=(end.x-p.x)*r.width*.5,dy=(p.y-end.y)*r.height*.5,mag2=dx*dx+dy*dy;
      // At a near pole or tiny viewport where single divisions are below
      // the sighting resolution, the ordinary camera gesture remains.
      if(Math.sqrt(mag2)<55)return null;
      const startLength=item.id==='A'?solution.a.length:solution.b.length;
      const key=item.id==='A'?'lengthA':'lengthB';
      return {key,id:item.id,first:startLength,lengthAt:(px,py,heldStop=null)=>{
        if(!aim(px,py))return null;
        const xx=px-x,yy=py-y,cross=Math.abs(dy*xx-dx*yy)/Math.sqrt(mag2);
        if(cross>Math.max(18,Math.sqrt(mag2)*.05))return null;
        const moved=(dx*xx+dy*yy)/mag2,value=startLength+moved,step=.01;
        // The actual lower spine extends just over four 1 cm divisions
        // beyond the last legal index. Once that end has been presented,
        // tolerate only this small same-axis overrun of its captured stop.
        // The original ordinary tolerance and all cross-axis/scene guards
        // continue to reject a new out-of-travel gesture.
        if(!Number.isFinite(value)||
          (value<.2-2.5*step&&(heldStop!==.2||value<.2-4*step))||
          (value>1.2+2.5*step&&(heldStop!==1.2||value>1.2+4*step)))return null;
        return Math.min(1.2,Math.max(.2,Math.round(value*100)/100));
      }};
    }
    function openStationRelease(solution,x,y,touch=false,item=b){
      const t=lastSetup;if(!t||t.solution!==solution||solution.model?.kind!=='ideal-finite-angle')return null;
      const rc=new T.Raycaster(),v=new T.Vector3(),hinge=item.pivot.getWorldPosition(new T.Vector3()),L=solution[item.id.toLowerCase()].length*WORLD_PER_M;
      function aim(x,y){
        const r=canvas.getBoundingClientRect();
        if(dead||lost||lastSetup!==t||!same(r,t.box)||!t.m.equals(camera.matrixWorld)||!t.p.equals(camera.projectionMatrix)||
          !Number.isFinite(x)||!Number.isFinite(y)||x<r.left||y<r.top||x>r.left+r.width||y>r.top+r.height||
          t.gl!==renderer.getContext?.()||t.gl.isContextLost?.()!==false)return false;
        rc.setFromCamera({x:(x-r.left)/r.width*2-1,y:1-(y-r.top)/r.height*2},t.eye);
        return true;
      }
      const angleAt=(x,y)=>{
        if(!aim(x,y))return null;
        const ray=rc.ray;
        const d=(hinge.z-ray.origin.z)/ray.direction.z;if(!(d>0))return null;
        ray.at(d,v).sub(hinge);
        const rr=Math.hypot(v.x,v.y),theta=Math.atan2(v.x,-v.y)*180/Math.PI;
        return rr>=.58*L&&rr<=1.48*L&&theta>-28&&theta<48?theta:null;
      };
      const shown=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return o.isMesh&&o.material?.visible!==false&&!o.material.transparent;};
      const foremost=()=>rc.intersectObject(scene,true).find(h=>shown(h.object));
      const face=()=>foremost()?.object;
      const owned=o=>{for(let n=o;n;n=n.parent)if(n===item.bob||n===item.ferrule)return true;return false;};
      const box=t.box;
      if(!aim(x,y))return null;
      const gauge=item===b?{pv,stud,studIndex}:donor.parallelAngle;
      if(gauge&&t.detail&&t.angleStation===item.id&&Math.abs(rc.ray.direction.z)>=.52){
        const hit=foremost(),picked=hit?.object;
        // Actual contact with the moving pointer or its attached thumb stud
        // only. Glass, fixed graduations, the support and empty space remain
        // camera gestures. The hit's axial depth stays fixed as the eye turns.
        if(picked===gauge.pv||picked===gauge.stud||picked===gauge.studIndex){
          const dx=hit.point.x-hinge.x,dy=hit.point.y-hinge.y,rr=Math.hypot(dx,dy);
          if(rr>=.48){
            const z=hit.point.z,px0=x,py0=y;
            const onDial=(px,py)=>{
              if(!aim(px,py)||Math.abs(rc.ray.direction.z)<.52)return null;
              const k=(z-rc.ray.origin.z)/rc.ray.direction.z;if(!(k>0))return null;
              rc.ray.at(k,v).sub(hinge);const len=Math.hypot(v.x,v.y),deg=Math.atan2(v.y,v.x)*180/Math.PI;
              return len>=rr*.64&&len<=rr*1.46&&deg>-26&&deg<46?deg:null;
            };
            const first=onDial(px0,py0);if(first!==null)return {first,angleAt:onDial,dialHandle:true};
          }
        }
      }
      if(Math.abs(rc.ray.direction.z)<.43){
        // From above the ray is parallel to the swing plane, yet the bob's
        // actual 5°–15° sweep is visible. Work on that projected arc, not
        // an imaginary second plane or a second angular-physics model.
        const screen=deg=>{
          const a=deg*Math.PI/180,p=v.set(L*Math.sin(a),-L*Math.cos(a),0).add(hinge).project(t.eye);
          return [box.left+(p.x+1)*box.width/2,box.top+(1-p.y)*box.height/2];
        };
        const lo=screen(5),hi=screen(15),dx=hi[0]-lo[0],dy=hi[1]-lo[1],span=Math.hypot(dx,dy);
        if(span<(touch?12:8))return null; // Do not guess from a foreshortened or tiny swing.
        const ux=dx/span,uy=dy/span,along=p=>(p[0]-lo[0])*ux+(p[1]-lo[1])*uy;
        const cuts=Array.from({length:10},(_,i)=>along(screen(5.5+i)));
        // Resolve actual pixel spacing at every integer; a near-end view
        // can remain usable at large scale, but not if adjacent settings
        // coincide within a pixel. No view direction is banned by name.
        const stepPx=touch?1.25:1; // two touch detents cover the original 2.5 CSS-px activation slop.
        if(cuts.some((p,i)=>p-(i?cuts[i-1]:0)<stepPx*(i?1:.5))||span-cuts[9]<stepPx*.5)return null;
        const start=solution[item.id.toLowerCase()].angleDeg,center=screen(start),atStart=along(center),seen=face();
        if(!owned(seen)){
          if(!touch||seen||Math.hypot(x-center[0],y-center[1])>22||
            !aim(center[0],center[1])||!owned(face()))return null;
        }
        const corridor=Math.max(touch?10:7,1.2*item.bob.scale.x*box.height/(t.eye.top-t.eye.bottom));
        return {first:start,angleAt:(px,py)=>{
          if(!aim(px,py))return null;
          const sx=px-x,sy=py-y,d=atStart+sx*ux+sy*uy;
          if(Math.abs(sy*ux-sx*uy)>corridor||d< -corridor||d>span+corridor)return null;
          // Exact half-degree boundaries for the existing integer input;
          // offset from the pressed point, so an edge grab does not jump.
          return 5+cuts.filter(step=>d>=step).length;
        }};
      }
      // A short, heavy ball fills almost half of its pendulum radius. Its
      // visible top/side cannot be rejected as outside the centre's angular
      // corridor. Resolve true mesh ownership first, then preserve the
      // offset from the projected centre throughout a surface grab.
      const hit=owned(face());
      const c=item.bob.getWorldPosition(new T.Vector3()).project(t.eye),cx=box.left+(1+c.x)*box.width/2,cy=box.top+(1-c.y)*box.height/2;
      const dx=cx-x,dy=cy-y;
      if(hit){
        const first=angleAt(cx,cy);
        if(first!==null)return {first,angleAt:(u,v)=>aim(u,v)?angleAt(u+dx,v+dy):null};
        // An explicitly cropped close-up may have its centre offscreen.
        // Retain the previous usable physical surface projection there.
        const edge=angleAt(x,y);
        return edge!==null?{first:edge,angleAt}:null;
      }
      if(!touch||!Number.isFinite(x)||!Number.isFinite(y)||x<box.left||x>box.left+box.width||y<box.top||y>box.top+box.height||Math.hypot(dx,dy)>22)return null;
      const atCentre=angleAt(cx,cy);if(atCentre===null||!owned(face()))return null;
      rc.setFromCamera({x:(x-box.left)/box.width*2-1,y:1-(y-box.top)/box.height*2},t.eye);
      if(face())return null; // Empty space only. A ruler, rod, gate or other ball keeps its original camera gesture.
      return {first:atCentre,angleAt:(u,v)=>angleAt(u+dx,v+dy)};
    }
    function openBobRelease(solution,x,y,touch=false){
      // A close view grants only the actual A gauge/bob owner. In the
      // original B and whole scene paths keep B's prior precedence.
      if(lastSetup?.detail&&lastSetup.angleStation==='A'){
        const hit=openStationRelease(solution,x,y,touch,a);
        return hit?{...hit,id:'A'}:null;
      }
      const old=openStationRelease(solution,x,y,touch,b);
      if(old)return old;
      if(lastSetup?.detail)return null;
      const hit=openStationRelease(solution,x,y,touch,a);
      return hit?{...hit,id:'A'}:null;
    }
    // A short hit on a real ball only reveals its existing mass field.
    // The unverified ray is a preflight, never authority to activate it.
    function bobMassTargetAt(solution,frame,x,y,verified=false){
      const t=lastSetup,gl=renderer.getContext?.(),r=canvas.getBoundingClientRect();
      if(!t||t.solution!==solution||t.detail||solution.model?.kind!=='ideal-small-angle'||frame?.t!==0||
        dead||lost||!drawn||state.frameTime!==0||!same(t.box,r)||!t.m.equals(camera.matrixWorld)||!t.p.equals(camera.projectionMatrix)||
        t.gl!==gl||gl?.isContextLost?.()!==false||![x,y].every(Number.isFinite)||
        x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return null;
      if(verified){
        const receipt=bookmarkedPair;
        if(!receipt||receipt.solution!==solution||receipt.frame!==frame||receipt.gl!==gl||
          receipt.seq!==renderer.info?.render?.frame||renderer.getRenderTarget?.()!==null||
          !same(receipt.rect,r)||!receipt.eye.equals(camera.matrixWorldInverse)||!receipt.projection.equals(camera.projectionMatrix))return null;
      }
      const ray=new T.Raycaster();
      ray.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),camera);
      const visible=h=>{
        const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
        for(let n=o;n;n=n.parent)if(!n.visible)return false;
        return o.isMesh&&camera.layers.test(o.layers)&&!!m&&m.visible!==false&&m.colorWrite!==false&&(!m.transparent||m.opacity>.10);
      };
      for(let n=ray.intersectObject(scene,true).find(visible)?.object;n;n=n.parent){
        if(n===a.bob)return 'A';
        if(n===b.bob)return 'B';
      }
      return null;
    }
    // A view-only witness for a temporary angle-gauge bookmark. Do not
    // use it in the original measurement, timer or physical grip authority.
    function watchPairDraw(gl,rect){
      const eye=camera.matrixWorldInverse.clone(),projection=camera.projectionMatrix.clone(),
        oldFinish=scene.onAfterRender,parts=[a.bob,b.bob],saved=[],seen=new Map();let sceneFrame=null;
      const sameDraw=(r,s,c)=>{try{return r===renderer&&s===scene&&c===camera&&r.getContext?.()===gl&&
        r.getRenderTarget?.()===null&&eye.equals(c.matrixWorldInverse)&&projection.equals(c.projectionMatrix);}catch(_){return false;}};
      const clearMask=()=>{try{
        if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false||gl.getParameter?.(gl.FRAMEBUFFER_BINDING)!==null)return false;
        const mask=gl.getParameter?.(gl.COLOR_WRITEMASK);if(mask?.length!==4||!mask.every(Boolean))return false;
        if(gl.isEnabled?.(gl.SCISSOR_TEST)){const p=gl.getParameter?.(gl.SCISSOR_BOX);if(!p||p[0]>0||p[1]>0||p[0]+p[2]<gl.drawingBufferWidth||p[1]+p[3]<gl.drawingBufferHeight)return false;}
        return true;
      }catch(_){return false;}};
      scene.onAfterRender=function(r,s,c,...args){oldFinish.call(this,r,s,c,...args);if(this===scene&&sameDraw(r,s,c))sceneFrame=r.info.render.frame;};
      for(const part of parts){
        const geometry=part.geometry,material=part.material,count=geometry.index?.count??geometry.attributes.position?.count,
          before=part.onBeforeRender,after=part.onAfterRender;let start=null;
        const full=(g,m)=>g===geometry&&m===material&&!m.transparent&&m.opacity===1&&m.colorWrite===true&&
          g.drawRange.start===0&&g.drawRange.count>=count&&(g.index?.count??g.attributes.position?.count)===count&&count>0;
        saved.push([part,before,after]);
        part.onBeforeRender=function(r,s,c,g,m,...args){before.call(this,r,s,c,g,m,...args);start=this===part&&sameDraw(r,s,c)&&full(g,m)?[r.info.render.frame,r.info.render.triangles]:null;};
        part.onAfterRender=function(r,s,c,g,m,...args){
          if(this===part&&start&&sameDraw(r,s,c)&&full(g,m)&&start[0]===r.info.render.frame&&(r.info.render.triangles-start[1])*3===count&&clearMask())seen.set(part,start[0]);
          after.call(this,r,s,c,g,m,...args);
        };
      }
      return {restore(){scene.onAfterRender=oldFinish;for(const [part,before,after] of saved){part.onBeforeRender=before;part.onAfterRender=after;}},
        complete(){return sceneFrame!==null&&sceneFrame===renderer.info.render.frame&&parts.every(p=>seen.get(p)===sceneFrame)&&same(rect,canvas.getBoundingClientRect());}};
    }
    function bookmarkPairVisible(solution,frame){
      const receipt=bookmarkedPair,gl=renderer.getContext?.();
      if(!drawn||dead||lost||!receipt||receipt.solution!==solution||receipt.frame!==frame||receipt.gl!==gl||
        gl?.isContextLost?.()!==false||receipt.seq!==renderer.info?.render?.frame||!same(receipt.rect,canvas.getBoundingClientRect())||
        !receipt.eye.equals(camera.matrixWorldInverse)||!receipt.projection.equals(camera.projectionMatrix))return false;
      const ray=new T.Raycaster(),p=new T.Vector3(),scale=new T.Vector3(),disc=[];
      for(const part of [a.bob,b.bob]){
        part.getWorldPosition(p);p.project(camera);part.getWorldScale(scale);
        const radius=(part.geometry.parameters?.radius??0)*scale.x,
          rx=radius*Math.abs(camera.projectionMatrix.elements[0]),ry=radius*Math.abs(camera.projectionMatrix.elements[5]),rz=radius*Math.abs(camera.projectionMatrix.elements[10]);
        if(![p.x,p.y,p.z,radius,rx,ry,rz].every(Number.isFinite)||radius<=0||Math.abs(scale.x-scale.y)>1e-8||Math.abs(scale.x-scale.z)>1e-8||
           Math.abs(p.x)+rx>=1||Math.abs(p.y)+ry>=1||Math.abs(p.z)+rz>=1)return false;
        disc.push({part,x:p.x,y:p.y,rx,ry});
      }
      // Reject any side-on overlap of the projected equal-scale circular
      // silhouettes. Then sample actual opaque/translucent obstruction rays.
      const [d,e]=disc,aspect=camera.top/camera.right;
      if(Math.hypot(d.x-e.x,(d.y-e.y)*aspect)<=d.rx+e.rx)return false;
      const owns=(root,node)=>{for(let n=node;n;n=n.parent)if(n===root)return true;return false;};
      // Same visible mesh traversal order as the full scene ray, shared only
      // during this synchronous view check. No cross-frame geometry cache.
      const rayTargets=[];scene.traverseVisible(o=>{if(o.isMesh&&camera.layers.test(o.layers))rayTargets.push(o);});
      const opaque=h=>{const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;
        for(let n=o;n;n=n.parent)if(!n.visible)return false;
        return o.isMesh&&camera.layers.test(o.layers)&&!!m&&m.visible!==false&&m.colorWrite!==false&&(!m.transparent||m.opacity>.10);};
      for(const {part,x,y,rx,ry} of disc)for(const [f,count] of [[0,1],[.42,8],[.72,12],[.92,12]])for(let i=0;i<count;i++){
        const angle=i*2*Math.PI/count;
        ray.setFromCamera(new T.Vector2(x+rx*f*Math.cos(angle),y+ry*f*Math.sin(angle)),camera);
        const first=ray.intersectObjects(rayTargets,false).find(opaque),ferrule=part===a.bob?a.ferrule:b.ferrule;
        // The ball's own tiny upper socket is a genuine attached part, not
        // obstruction by another bob or laboratory structure. At the outer
        // ring only, accept this physical join; never a hidden ball centre.
        if(!first||!(owns(part,first.object)||f>=.92&&owns(ferrule,first.object)))return false;
      }
      return true;
    }
    function render(solution,frame,s=FRONT_VIEW){
      const prior=lastSetup;lastSetup=null;bookmarkedPair=null;
      if(dead||lost||renderer.getContext?.()?.isContextLost?.())return false;
      if(!solution?.ok||!valid(frame?.a)||!valid(frame?.b))return false;
      const rect=canvas.getBoundingClientRect();if(rect.width<30||rect.height<30){drawn=state.ready=false;return null;}
      const angleStation=s.angleDetail===true&&s.angleStation==='A'&&solution.model?.kind==='ideal-finite-angle'?'A':'B';
      app.applyFrame(solution,frame);lens(rect,angleStation==='A'?s:{...s,angleStation:'B'});
      scene.updateMatrixWorld(true);const before=renderer.info?.render?.frame,gl=renderer.getContext?.(),
        bookmark=s.bookmarkProbe===true&&s.angleDetail!==true?watchPairDraw(gl,rect):null;
      try{renderer.render(scene,camera);}finally{bookmark?.restore();}
      // A computed bob position is not a newly submitted visible frame.
      // Distinguish a transient absent submission from a permanently lost stage.
      if(lost||renderer.getContext?.()?.isContextLost?.())return false;
      const report=renderer.info?.render;
      if(!gl||gl.canvas!==canvas||gl!==renderer.getContext?.()||gl.isContextLost?.()!==false||
         !(gl.drawingBufferWidth>0&&gl.drawingBufferHeight>0)||!same(rect,canvas.getBoundingClientRect())||
         !Number.isFinite(before)||!(report?.frame>before)||!(report?.triangles>0)){
        drawn=state.ready=false;return null;
      }
      paintedSetup(solution,frame,prior,rect,before,gl,s.angleDetail,angleStation);
      drawn=state.ready=true;state.contextLost=false;state.frameTime=frame.t;
      if(bookmark?.complete())bookmarkedPair={solution,frame,gl,rect,seq:report.frame,eye:camera.matrixWorldInverse.clone(),projection:camera.projectionMatrix.clone()};
      return true;
    }
    function project(name){
      if(!drawn||dead||lost||!Object.hasOwn(anchors,name))return null;
      const r=canvas.getBoundingClientRect();if(r.width<30||r.height<30)return null;
      const p=anchors[name].localToWorld(new T.Vector3()).project(camera);
      return {x:r.left+r.width*(1+p.x)*.5,y:r.top+r.height*(1-p.y)*.5,visible:Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1};
    }
    const lose=e=>{e.preventDefault?.();bookmarkedPair=null;lost=true;state.contextLost=true;state.ready=drawn=false;};
    const recover=()=>{lost=false;state.contextLost=false;sizeCache=null;};
    canvas.addEventListener?.('webglcontextlost',lose);canvas.addEventListener?.('webglcontextrestored',recover);
    function dispose(){
      if(dead)return;bookmarkedPair=null;dead=true;state.ready=drawn=false;sizeCache=null;
      canvas.removeEventListener?.('webglcontextlost',lose);canvas.removeEventListener?.('webglcontextrestored',recover);
      disposeApp(false);
      for(const resource of tracked)resource.dispose?.();tracked.clear();renderer.dispose?.();
    }
    return Object.freeze({render,dispose,project,openBobRelease,openLengthSlide,bobMassTargetAt,bookmarkPairVisible,get stageState(){return Object.freeze({...state});}});
  }
  return Object.freeze({buildApparatus,createStage,FRONT_VIEW,WORLD_PER_M});
});
