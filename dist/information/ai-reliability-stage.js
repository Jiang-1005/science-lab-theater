/* An exhibit-label verification bench. One physical set; two instruments read the same selected card. */
(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory(root);
  else root.ReliabilityStage=factory(root);
})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  const FRONT=Object.freeze({azimuth:0,elevation:28,zoom:1});
  const DEFAULT=Object.freeze({azimuth:347,elevation:30,zoom:1});
  const KNOWN_CASES=10;
  const POSITIONS=Object.freeze(Array.from({length:KNOWN_CASES},(_,i)=>Object.freeze([(i%5-2)*2.10,.551,i<5?.42:2.055])));
  const GRAY_POS=Object.freeze([6.58,.549,1.66]);
  const inkFamily='ui-sans-serif,system-ui,"Noto Sans SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif';
  const decisions=new Set(['exhibit','return','clarify']);
  const finite=(value,fb)=>Number.isFinite(value)?value:fb;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const validCard=(c)=>c&&typeof c.id==='string';
  const visibleTree=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};
  const palettes=Object.freeze({
    paper:{rack:0xa4b7a4,chip:0xf1e2c4,outline:'#3a654f',surface:'#f6edd7',accent:'#9b6236'},
    motion:{rack:0x93aebe,chip:0xdcebe9,outline:'#345e75',surface:'#e9f2ef',accent:'#688752'}
  });

  // The actual classroom model has one owner. This factory creates the same
  // geometry, textures, card lifts and decision-face state without allocating
  // a renderer, scene, camera, frame, timer or independent event stream. A
  // caller with a shared scene must supply its own presentation/occlusion
  // authority before accepting any card hit.
  function build(T,parent,options={}){
    if(!T?.Group||!parent?.add)return null;
    const doc=options.document||root.document,anisotropy=options.anisotropy||1;
    const model=new T.Group();model.name='reliability-station';parent.add(model);
    const disposables=new Set(),cached=new Map();
    const xyz=(o,p)=>{if(p)o.position.set(...p);return o;};
    const group=(name,parent,p)=>{const g=xyz(new T.Group(),p);g.name=name;parent.add(g);return g;};
    const mat=(color,alt={})=>{
      const m=new T.MeshStandardMaterial({color,roughness:.40,metalness:.15,...alt});disposables.add(m);return m;
    };
    function mesh(name,parent,geometry,material,p){
      const m=xyz(new T.Mesh(geometry,material),p);m.name=name;parent.add(m);disposables.add(geometry);return m;
    }
    function softlyRect(w,h,r){
      const path=new T.Shape(),a=w*.5,b=h*.5;
      r=Math.min(r,a*.92,b*.92);
      path.moveTo(-a+r,-b);path.lineTo(a-r,-b);path.quadraticCurveTo(a,-b,a,-b+r);
      path.lineTo(a,b-r);path.quadraticCurveTo(a,b,a-r,b);
      path.lineTo(-a+r,b);path.quadraticCurveTo(-a,b,-a,b-r);
      path.lineTo(-a,-b+r);path.quadraticCurveTo(-a,-b,-a+r,-b);
      return path;
    }
    function softened(w,h,d,r){
      const k=[w,h,d,r].join('|');if(cached.has(k))return cached.get(k);
      const b=Math.min(d*.22,r*.28,h*.16);
      const g=new T.ExtrudeGeometry(softlyRect(w-2*b,h-2*b,r-b),{
        depth:d-2*b,bevelEnabled:true,bevelSegments:2,bevelThickness:b,bevelSize:b,curveSegments:7,steps:1
      });
      g.translate(0,0,-(d-2*b)*.5);cached.set(k,g);return g;
    }
    const box=(name,parent,w,h,d,r,m,...p)=>mesh(name,parent,softened(w,h,d,r),m,p);
    const pin=(name,parent,r,h,m,p,n=24)=>mesh(name,parent,new T.CylinderGeometry(r,r,h,n),m,p);
    const ivory=mat(0xf0ead9,{roughness:.42,metalness:.10}),
      chalk=mat(0xf6f1e4,{roughness:.54,metalness:.04}),
      brass=mat(0xa87443,{roughness:.36,metalness:.46}),
      shade=mat(0x8f9a88,{roughness:.44,metalness:.27}),
      silver=mat(0xa6b7a7,{roughness:.35,metalness:.42}),
      cleat=mat(0x56716a,{roughness:.48,metalness:.21}),
      dark=mat(0x446059,{roughness:.37,metalness:.19}),
      baseSage=mat(0x93ab98,{roughness:.44,metalness:.29}),
      baseSlate=mat(0x9fabb5,{roughness:.44,metalness:.31}),
      rubber=mat(0x62746b,{roughness:.71,metalness:.01}),
      cardPaper=mat(0xf1e2c4,{roughness:.70,metalness:0}),
      cardGray=mat(0xd7dfd4,{roughness:.73,metalness:0}),
      insert=mat(palettes.paper.rack,{roughness:.55,metalness:.14}),
      selectMetal=mat(0xc99541,{roughness:.42,metalness:.32});
    function makePlate(name,parent,w,h,px,py,pos,tilt=0){
      const bitmap=doc?.createElement?.('canvas');let ctx,map;
      if(bitmap){bitmap.width=px;bitmap.height=py;ctx=bitmap.getContext('2d');}
      if(ctx&&T.CanvasTexture){
        map=new T.CanvasTexture(bitmap);map.colorSpace=T.SRGBColorSpace;
        map.anisotropy=Math.min(6,anisotropy);disposables.add(map);
      }
      const paint=new T.MeshBasicMaterial({color:map?0xffffff:0xbacbb9,map:map||null,toneMapped:false});
      disposables.add(paint);
      const surface=mesh(name,parent,new T.PlaneGeometry(w,h),paint,pos);surface.rotation.x=tilt;
      return {node:surface,ctx,map,w:px,h:py,stamp:null};
    }
    function print(ctx,s,x,y,size,color,weight=740,align='left',maxW){
      ctx.textBaseline='alphabetic';ctx.textAlign=align;ctx.font=(Math.round(weight/100)*100)+' '+size+'px '+inkFamily;ctx.fillStyle=color;
      if(maxW)ctx.fillText(s,x,y,maxW);else ctx.fillText(s,x,y);
    }
    function stroke(ctx,line,color,w=7){
      ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
      line.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();
    }
    const down=(name,par,w,h,px,py,pos)=>makePlate(name,par,w,h,px,py,pos,Math.PI/2);
    const upwards=(name,par,w,h,px,py,pos)=>makePlate(name,par,w,h,px,py,pos,-Math.PI/2);

    const stand=group('reliability-open-bench',model);
    for(const z of [-3.05,3.02]){
      box('gallery-outer-rail',stand,16.45,.29,.34,.135,ivory,0,-.105,z);
      box('gallery-brass-line',stand,15.83,.050,.049,.022,brass,0,-.011,z+(z<0?-.172:.172));
    }
    for(const x of [-8.13,8.13]){
      box('gallery-end-rail',stand,.334,.29,6.04,.133,ivory,x,-.105,-.008);
      // Centre the rubber bearing on the real end rail's flat underside.
      // Keep the original sole plane and overall bench envelope.
      for(const z of [-2.73,2.72])box('gallery-rubber-foot',stand,.43,.254,.50,.11,rubber,Math.sign(x)*8.08,-.356,z);
    }
    const cardSillZ=[.35,2.13];
    for(const z of [-2.13,-1.10,...cardSillZ])box('gallery-exposed-stringer',stand,16.0,.144,.218,.063,silver,0,-.108,z);
    for(const x of [-5.32,0,5.32])box('gallery-rail-join',stand,.16,.133,5.88,.058,shade,x,-.158,-.023);
    const rack=group('reliability-shared-card-rack',model);
    for(const z of [-.19,1.09,1.47,2.70]){
      box('card-rack-lipped-edge',rack,10.48,.225,.19,.093,insert,0,.235,z);
      box('card-rack-wear-strip',rack,10.37,.054,.084,.025,silver,0,.367,z);
    }
    const rackBraceTop=.196+.249*.5,rackBraceBottom=-.108+.144*.5-.005;
    for(const x of [-5.14,5.14]){
      // The fixed end brace supports the lips on both existing stringers.
      // Extend its lower seat only; card heights, pads and top stay put.
      box('shared-rack-endbrace',rack,.25,rackBraceTop-rackBraceBottom,2.99,.115,ivory,x,(rackBraceTop+rackBraceBottom)*.5,1.26);
      pin('shared-rack-brass-fastener',rack,.063,.043,brass,[x,.336,1.07],18);
    }
    const cardSeat=new T.CylinderGeometry(.071,.071,1,16), seatUp=new T.Vector3(0,1,0);
    // The ten scored originals rise on their two real contact pads. Each
    // telescoping brace remains seated in the original cross-member; neither
    // the steel sleeve nor its sliding brass pin changes its physical length.
    const sleeves=new T.LatheGeometry([[.049,-.5],[.069,-.5],[.071,-.49],[.071,.49],[.069,.5],[.049,.5],[.049,-.5]]
      .map(([r,y])=>new T.Vector2(r,y)),16), padLifts=POSITIONS.map(()=>[]);
    for(const [i,[x,,z]] of POSITIONS.entries()){
      const sillZ=cardSillZ[z>1?1:0],low=-.069,high=.276;
      for(const u of [-.43,.43]){
        const padZ=z+u,dz=padZ-sillZ,restLength=Math.hypot(high-low,dz);
        const pad=box('card-caddy-pad',rack,.94,.19,.181,.085,cleat,x,.342,padZ);
        const sleeve=mesh('card-caddy-seated-leg',rack,sleeves,silver);
        const rod=mesh('card-caddy-slide-rod',rack,cardSeat,brass);
        const axis=new T.Vector3(),rodLength=.28;
        sleeve.scale.y=restLength;rod.scale.set(.044/.071,rodLength,.044/.071);
        let previous;
        const setLift=lift=>{
          if(lift===previous)return;
          previous=lift;pad.position.y=.342+lift;
          const travel=axis.set(0,high+lift-low,dz).length();axis.multiplyScalar(1/travel);
          sleeve.position.set(x+.33,low,sillZ).addScaledVector(axis,restLength/2);
          rod.position.set(x+.33,low,sillZ).addScaledVector(axis,travel-rodLength/2);
          sleeve.quaternion.setFromUnitVectors(seatUp,axis);rod.quaternion.copy(sleeve.quaternion);
        };
        setLift(0);padLifts[i].push(setLift);
      }
    }
    const archive=group('reliability-unscored-caddy',model,[6.58,0,1.66]);
    // The unscored original has ink on both sides like the ten scored cards.
    // A through-window in its separate rack leaves the real reverse readable;
    // the bearing shoulders and the bench stringer still block actual rays.
    const hollow=softlyRect(2.214,1.904,.110);
    hollow.holes.push(new T.Path(softlyRect(1.68,1.14,.095).getPoints(9).reverse()));
    const frameStock=new T.ExtrudeGeometry(hollow,{depth:.225,bevelEnabled:true,
      bevelSegments:2,bevelThickness:.018,bevelSize:.018,curveSegments:7,steps:1});
    frameStock.translate(0,0,-.1125);frameStock.rotateX(-Math.PI/2);
    mesh('gray-caddy-body',archive,frameStock,ivory,[0,.174,0]);
    for(const x of [-.988,.988])
      box('gray-caddy-beam-foot',archive,.20,.100,.31,.040,cleat,x,.004,.47);
    const grayLevers=group('gray-caddy-lift',archive),graySpindles=[];
    for(const z of [-.602,.602]){
      box('gray-caddy-endclip',grayLevers,2.06,.113,.151,.054,silver,0,.3795,z);
      for(const x of [-.761,.761])
        graySpindles.push(mesh('gray-caddy-guided-pin',archive,cardSeat,cleat,[x,0,z]));
    }

    // The existing intake is a shallow blind recess in the enclosure,
    // not a raised filled lozenge or an additional interactive card slot.
    // Retain every original side, bevel and rear triangle of the front.
    function intakeStock(){
      const original=softened(5.97,2.25,.27,.26),p=original.attributes.position,
        n=original.attributes.normal,uv=original.attributes.uv;
      disposables.add(original);original.computeBoundingBox();
      const z=original.boundingBox.max.z,vertices=[],normals=[],texcoords=[],
        boundary=new Map(),points=new Map(),ids=original.index?.array??Array.from({length:p.count},(_,i)=>i);
      const id=i=>p.getX(i)+','+p.getY(i);
      for(let i=0;i<ids.length;i+=3){
        const face=[ids[i],ids[i+1],ids[i+2]];
        if(face.every(i=>Math.abs(p.getZ(i)-z)<1e-6)){
          for(let k=0;k<3;k++){
            const a=face[k],b=face[(k+1)%3],u=id(a),v=id(b),key=u<v?u+'|'+v:v+'|'+u;
            points.set(u,new T.Vector2(p.getX(a),p.getY(a)));
            if(boundary.has(key))boundary.get(key).count++;
            else boundary.set(key,{u,v,count:1});
          }
        }else for(const j of face){
          vertices.push(p.getX(j),p.getY(j),p.getZ(j));normals.push(n.getX(j),n.getY(j),n.getZ(j));texcoords.push(uv.getX(j),uv.getY(j));
        }
      }
      const edge=new Map();
      for(const e of boundary.values())if(e.count===1)edge.set(e.u,e.v);
      const start=edge.keys().next().value,outer=[];
      let k=start;
      for(let i=0;i<edge.size;i++){outer.push(points.get(k));k=edge.get(k);}
      if(k!==start||outer.some(v=>!v))throw Error('intake cap boundary');
      const opening=softlyRect(2.28,.116,.054).getPoints(7);
      if(opening[0].distanceToSquared(opening.at(-1))<1e-12)opening.pop();
      if(T.ShapeUtils.isClockWise(opening))opening.reverse();
      for(const v of opening){v.x+=.34;v.y-=.848;}
      const corners=[...outer,...opening],inside=[],insideNormals=[],insideUV=[],deep=z-.095;
      function face(tri,poly,h,positions,normals,uv){
        let [a,b,c]=tri.map(i=>poly[i]);
        if((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)<0)[b,c]=[c,b];
        for(const v of [a,b,c]){positions.push(v.x,v.y,h);normals.push(0,0,1);uv.push(v.x,v.y);}
      }
      for(const tri of T.ShapeUtils.triangulateShape(outer,[opening]))face(tri,corners,z,vertices,normals,texcoords);
      for(let i=0;i<opening.length;i++){
        const a=opening[i],b=opening[(i+1)%opening.length],length=a.distanceTo(b),
          nx=(a.y-b.y)/length,ny=(b.x-a.x)/length;
        for(const [point,h] of [[a,z],[b,z],[b,deep],[a,z],[b,deep],[a,deep]]){
          inside.push(point.x,point.y,h);insideNormals.push(nx,ny,0);insideUV.push(point.x,point.y);
        }
      }
      for(const tri of T.ShapeUtils.triangulateShape(opening,[]))face(tri,opening,deep,inside,insideNormals,insideUV);
      function geometry(p,n,u){
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
        g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));
        g.computeBoundingBox();g.computeBoundingSphere();return g;
      }
      return {shell:geometry(vertices,normals,texcoords),well:geometry(inside,insideNormals,insideUV)};
    }
    const intake=intakeStock();

    function machine(tool,x,bodyMat,hue,title){
      const machine=group('reliability-machine-'+tool,model,[x,0,-1.88]);machine.userData.tool=tool;
      // Preserve the upper bracket seat; extend only the plinth underside to the two existing stringers.
      box('museum-machine-pedestal',machine,6.05,.32,1.70,.123,ivory,0,.119,-.04);
      for(const s of [-1,1]){
        box('museum-machine-bracket',machine,.31,.69,1.10,.14,silver,2.32*s,.59,-.07);
        pin('museum-machine-rivet',machine,.081,.041,brass,[2.32*s,.298,.57],20);
      }
      const housing=group('museum-machine-enclosure',machine,[0,1.82,-.15]);
      housing.rotation.x=-.19;
      box('museum-machine-back-alloy',housing,5.99,2.28,.89,.29,bodyMat,0,0,-.13);
      mesh('museum-machine-satin-front',housing,intake.shell,chalk,[0,0,.392]);
      box('museum-machine-front-bezel',housing,4.39,1.67,.102,.18,dark,.353,.089,.558);
      box('museum-machine-screen-frame',housing,4.18,1.46,.043,.124,cleat,.353,.089,.618);
      const face=makePlate('reliability-decision-'+tool,housing,4.09,1.35,740,248,[.353,.089,.646]);
      face.node.userData.tool=tool;
      box('museum-anonymous-badge-bezel',housing,.817,.893,.083,.20,bodyMat,-2.232,.162,.575);
      const badge=makePlate('museum-anonymous-badge-'+tool,housing,.713,.769,196,210,[-2.232,.160,.621]);
      if(badge.ctx){
        badge.ctx.fillStyle=hue;badge.ctx.fillRect(0,0,196,210);
        print(badge.ctx,title,98,168,176,'#f5f7e8',850,'center');
        badge.map.needsUpdate=true;
      }
      mesh('museum-intake-mouth',housing,intake.well,cleat,[0,0,.392]);
      box('museum-intake-brass-edge',housing,2.44,.041,.043,.018,brass,.34,-.929,.550);
      for(const x of [-2.31,2.31])for(const y of [-.74,.75]){
        const screw=pin('museum-machine-back-screw',housing,.055,.042,brass,[x,y,-.598],16);screw.rotation.x=Math.PI/2;
      }
      for(let i=0;i<9;i++) box('museum-enclosure-vent',housing,.172,.094,.039,.041,rubber,-.875+i*.221,-.616,-.585);
      return {machine,face,tool};
    }
    const machines={a:machine('a',-4.10,baseSage,'#456f60','甲'),b:machine('b',4.10,baseSlate,'#556a80','乙')};
    function symbol(ctx,decision,fg){
      ctx.strokeStyle=fg;ctx.fillStyle=fg;ctx.lineWidth=9;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
      if(decision==='exhibit')ctx.arc(117,126,46,0,2*Math.PI);
      if(decision==='return'){ctx.moveTo(117,76);ctx.lineTo(169,164);ctx.lineTo(65,164);ctx.closePath();}
      if(decision==='clarify'){ctx.moveTo(117,75);ctx.lineTo(163,125);ctx.lineTo(117,175);ctx.lineTo(71,125);ctx.closePath();}
      if(!decision){ctx.moveTo(79,126);ctx.lineTo(155,126);}
      ctx.stroke();
    }
    function machineDraw(m,card,revealed,gray,solution){
      const input = revealed && card ? card.outputs?.[m.tool] : null;
      const d=decisions.has(input)?input:null;
      const id = card?.id || null;
      const info=m.face.node.userData;
      info.caseId=id;info.visibleDecision=d;info.revealed=revealed===true;
      m.machine.userData.caseId=id;m.machine.userData.visibleDecision=d;
      // A revealed whole-deck run is not a pending single-card decision.
      // The existing instrument can report its own *simulated* aggregate;
      // never present these numbers before reveal or invent a selected case.
      const score=revealed&&!card?solution?.tools?.[m.tool]:null;
      const overview=score?Object.freeze({correct:score.correct,total:score.total,loss:score.loss,
        missCost:solution.params.missCost,blockCost:solution.params.blockCost}):null;
      if(overview)info.overview=overview;else delete info.overview;
      const key=[id,revealed,d,gray,overview?.correct,overview?.total,overview?.loss].join('|');
      if(m.face.stamp===key)return;
      m.face.stamp=key;
      const ctx=m.face.ctx;if(!ctx)return;
      if(overview){
        // The original physical LCD, two balanced columns. The actual
        // single-card verdict and its symbol/ID remain untouched below.
        ctx.fillStyle='#18342e';ctx.fillRect(0,0,740,248);
        ctx.fillStyle='#28483f';ctx.fillRect(11,11,718,226);
        ctx.fillStyle='#63887a';ctx.fillRect(370,41,2,166);
        print(ctx,'正确',43,89,82,'#cee3d4',770,'left',300);
        print(ctx,overview.correct+'/'+overview.total,43,207,116,'#f9f7e8',850,'left',300);
        print(ctx,'损失',411,89,82,'#ffe0a7',770,'left',275);
        print(ctx,String(overview.loss),411,207,116,'#fff1d5',850,'left',275);
        m.face.map.needsUpdate=true;return;
      }
      const bg=d==='exhibit'?'#1c473d':d==='return'?'#523f28':d==='clarify'?'#314560':'#28443d';
      const fg=d==='exhibit'?'#cde6b9':d==='return'?'#ffe0a7':d==='clarify'?'#d8e7ff':'#c2d9c8';
      const caption=d==='exhibit'?(gray?'猜测出展':'出展'):d==='return'?'退回复核':d==='clarify'?'补齐资料':'待核';
      ctx.fillStyle='#18342e';ctx.fillRect(0,0,740,248);
      ctx.fillStyle=bg;ctx.fillRect(11,11,718,226);
      ctx.fillStyle=fg;ctx.fillRect(34,42,122,4);
      symbol(ctx,d,fg);
      // Physical screen lettering only: the same case ID deserves a full
      // lower line. Move the unchanged verdict ink up when an ID is present;
      // keep the separate decision symbol, data and housing untouched.
      print(ctx,caption,199,id?124:150,122,'#f9f7e8',790,'left',500);
      if(id)print(ctx,id,687,230,115,fg,790,'right',275);
      m.face.map.needsUpdate=true;
    }

    // Neutral glyphs are not measured source drawings. In particular no complete rim teeth,
    // wheel counts, calibrated marks, rotation/direction arrows, or measured shape show here.
    function icon(c,glyph,p){
      const col=p.outline,hi=p.accent;
      const line=(pts,w=7)=>stroke(c,pts,col,w);
      const circle=(x,y,r,color=col,w=7)=>{
        c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();
      };
      const ellipse=(x,y,a,b,color=col,w=7)=>{
        c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.stroke();
      };
      const accent=pts=>stroke(c,pts,hi,6);
      switch(glyph){
        case 'window':line([[205,132],[205,91],[232,62],[255,62],[279,91],[279,132]]);
          accent([[194,133],[296,133]]);break;
        case 'bridge':line([[193,102],[220,79],[270,79],[295,102]]);
          accent([[199,120],[223,126],[259,121],[290,127]]);break;
        case 'lantern':ellipse(243,99,32,38);line([[226,60],[259,60],[254,48],[232,48],[226,60]]);
          accent([[242,139],[242,145]]);break;
        case 'mountain':line([[189,132],[217,100],[233,109],[255,66],[294,132]]);
          accent([[246,81],[255,66],[271,94]]);break;
        case 'chime':line([[207,66],[286,66]]);line([[245,66],[245,121]]);
          line([[219,90],[272,90],[263,116],[229,116]]);circle(245,129,5,hi,5);break;
        case 'leaf':ellipse(243,101,47,29);accent([[194,128],[215,117]]);break;
        case 'sail':line([[224,132],[224,60],[287,119],[224,119]]);
          accent([[204,133],[273,133]]);break;
        case 'box':line([[199,92],[245,69],[286,90],[246,113],[199,92],[199,123],[245,141],[286,119]]);
          accent([[245,112],[245,140]]);break;
        case 'fan':line([[202,65],[226,57],[254,68],[282,99],[247,132],[202,65]]);
          accent([[247,132],[260,142]]);break;
        case 'board':line([[208,68],[286,68],[286,131],[208,131],[208,68]]);
          accent([[221,86],[239,86],[239,102]]);break;
        case 'ring':circle(246,96,40);circle(246,96,20,hi,6);break;
        case 'flag':line([[218,134],[218,56],[263,61],[276,77],[260,88],[218,80]]);
          accent([[199,134],[241,134]]);break;
        case 'wheels':circle(246,97,37);accent([[209,134],[288,134]]);break;
        case 'disc':ellipse(247,99,43,32);circle(247,99,8,hi,6);break;
        case 'slider':line([[192,111],[296,111]]);line([[222,108],[222,80],[261,80],[261,108]]);
          accent([[205,124],[283,124]]);break;
        case 'ruler':line([[202,127],[203,69],[288,69],[288,127]]);
          accent([[220,121],[269,121]]);break;
        case 'rail':line([[196,130],[272,55]]);line([[217,140],[293,65]]);
          accent([[233,102],[256,121]]);break;
        case 'rotor':circle(246,98,40);circle(246,98,9,hi,6);
          accent([[247,89],[261,67],[276,70]]);break;
        case 'chain':ellipse(236,104,34,18);accent([[237,103],[279,75]]);break;
        case 'gear':circle(246,98,33);circle(246,98,12,hi,5);
          line([[273,75],[290,68],[294,82]]);break;
        default:line([[194,130],[222,70],[278,70],[295,130]]);
      }
    }
    const inventory=group('reliability-original-cards',model);
    function cardMesh(i,gray){
      const p=gray?GRAY_POS:POSITIONS[i];
      const card=group(gray?'reliability-gray-case':'reliability-original-card-slot-'+i,gray?archive:inventory,
          gray?[0,p[1],0]:p);
      const lamination=box('exhibit-card-laminated-stock',card,1.73,.133,1.345,.061,gray?cardGray:cardPaper,0,0,0);
      box('exhibit-card-bound-edge',card,1.64,.058,1.264,.027,gray?cardGray:ivory,0,-.084,0);
      const top=upwards('exhibit-original-printed-'+i,card,1.59,1.20,338,254,[0,.068,0]);
      const bottom=down('exhibit-original-reverse-'+i,card,1.52,1.16,304,232,[0,-.115,0]);
      const select=group('reliability-selected-slot',card);
      for(const x of [-.841,.841]){
        box('focused-caddy-end',select,.081,.059,.898,.026,selectMetal,x,.05,0);
      }
      for(const z of [-.642,.642]){
        box('focused-caddy-end',select,1.36,.057,.080,.024,selectMetal,0,.05,z);
      }
      select.visible=false;
      return {card,gray,lamination,top,bottom,select,i,baseY:p[1]};
    }
    const originals=Array.from({length:KNOWN_CASES},(_,i)=>cardMesh(i,false)), grayOriginal=cardMesh(10,true);
    const byId=new Map();
    function drawCard(o,row,theme,selected,motion){
      const {card,gray,top,bottom}=o;
      if(!validCard(row)){
        if(!gray)for(const setLift of padLifts[o.i])setLift(0);
        card.visible=false;card.userData.caseId=null;return;
      }
      card.visible=true;
      card.name=gray?'reliability-gray-case':'reliability-case-'+row.id;
      card.userData.caseId=row.id;card.userData.isGray=gray;card.userData.selected=selected;
      card.userData.motif=typeof row.symbol==='string'?row.symbol:null;
      o.select.visible=selected;
      let lift=selected ? .094 : 0;
      if(selected&&motion?.id===row.id)lift+=.127*Math.sin(Math.PI*clamp(finite(motion.progress,0),0,1));
      card.position.y=o.baseY+lift;
      if(!gray){
        for(const setLift of padLifts[o.i])setLift(lift);
      }else{
        grayLevers.position.y=lift;
        const low=.299,high=.329+lift;
        for(const spindle of graySpindles){spindle.position.y=(low+high)*.5;spindle.scale.y=high-low;}
      }
      byId.set(row.id,o);
      let p=palettes[theme]||palettes.paper;
      if(gray)p={surface:'#e6ebe3',outline:'#485d52',accent:'#788c82'};
      const stamp=theme+'|'+row.id+'|'+gray+'|'+card.userData.motif;
      if(top.stamp===stamp) return;
      top.stamp=bottom.stamp=stamp;
      let c=top.ctx;
      if(c){
        c.fillStyle=p.surface;c.fillRect(0,0,338,254);
        c.fillStyle=p.outline;c.fillRect(0,0,338,19);
        c.fillStyle=p.accent;c.fillRect(31,159,274,4);
        // Preserve the neutral index glyph but keep its actual print in
        // the right-hand gutter; the primary case ID is now taller.
        c.save();
        if(gray)c.translate(40,0); // original question-mark size, repositioned only
        else{c.translate(63,10);c.scale(.90,.90);} // preserve the neutral motif proportions
        if(!gray)icon(c,card.userData.motif,p);
        else {
          c.strokeStyle=p.accent;c.lineWidth=7;c.beginPath();c.arc(243,92,39,0,Math.PI*2);c.stroke();
          print(c,'?',243,113,63,p.outline,820,'center');
        }
        c.restore();
        print(c,row.id,22,149,156,p.outline,880,'left',204);
        // A deliberate debossed filing mark below the ink, not a verdict or validity symbol.
        for(let i=0;i<4;i++){c.fillStyle=i<3?p.accent:p.outline;c.fillRect(36+i*24,202,13,(i%2===0?18:28));}
        top.map.needsUpdate=true;
      }
      c=bottom.ctx;
      if(c){
        c.fillStyle=p.surface;c.fillRect(0,0,304,232);
        c.strokeStyle=p.accent;c.lineWidth=5;c.strokeRect(16,15,272,202);
        print(c,row.id,152,160,136,p.outline,760,'center',248);
        bottom.map.needsUpdate=true;
      }
    }

    let alive=true,cacheSet=null;
    function update(o={}){
      const q=o.solution;if(!alive||!q||q.ok===false)return false;
      const deck=q.dataset??{},theme=Object.hasOwn(palettes,deck.theme)?deck.theme:'paper';
      const known=Array.isArray(q.known)?q.known:(Array.isArray(q.cases)?q.cases:deck.cases||[]).slice(0,KNOWN_CASES);
      const gray=q.unknown||(q.cases||deck.cases||[]).at(-1);
      const selectedId=typeof o.selected==='string'?o.selected:null;
      const selected=known.find(c=>c?.id===selectedId)||(gray?.id===selectedId?gray:null);
      const revealed=o.revealed===true||(!Object.hasOwn(o,'revealed')&&o.checked===true);
      if(cacheSet!==deck.id){cacheSet=deck.id;model.userData.datasetId=deck.id??null;}
      model.userData.theme=theme;
      insert.color.setHex(palettes[theme].rack);cardPaper.color.setHex(palettes[theme].chip);
      byId.clear();
      for(let i=0;i<originals.length;i++) drawCard(originals[i],known[i],theme,known[i]?.id===selectedId,o.motion);
      // Motifs and open/closed state never depend on truth. The gray slot is a separate object.
      drawCard(grayOriginal,known.includes(gray)?null:gray,theme,gray?.id===selectedId,o.motion);
      for(const m of Object.values(machines))machineDraw(m,selected,revealed,selected===gray,q);
      return true;
    }
    // Geometry identification only. It is not a pick or presented-frame receipt.
    function caseForObject(object){
      if(!alive)return null;
      for(let o=object;o;o=o.parent){
        const id=o.userData.caseId;
        if(id&&byId.get(id)?.card===o)return id;
        if(o===model)break;
      }
      return null;
    }
    function caseAnchor(id,tool){
      const o=byId.get(id);if(!alive||!o)return null;
      const machine=machines[tool]?.face.node;
      const from=machine?.userData.caseId===id?machine:null;
      return {from,point:from?from.localToWorld(new T.Vector3()):o.card.localToWorld(new T.Vector3(0,.069,0))};
    }
    function dispose(){
      if(!alive)return;
      alive=false;byId.clear();cached.clear();
      for(const asset of disposables)asset.dispose?.();
      disposables.clear();model.removeFromParent();
    }
    return Object.freeze({root:model,update,caseForObject,caseAnchor,dispose});
  }

  function create(canvas,options={}){
    const T=options.THREE||root.THREE,orbit=options.orbit||root.BuoyancyOrbit;
    if(!T?.WebGLRenderer||!orbit?.pose||!canvas?.getBoundingClientRect)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'default'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=1.13;
    const doc=canvas.ownerDocument||root.document;
    const scene=new T.Scene();scene.name='reliability-scene';scene.background=new T.Color(0xf5f9ef);
    const camera=new T.OrthographicCamera(-10,10,6,-6,.1,170);
    camera.name='reliability-orbital-camera';
    const native=build(T,scene,{document:doc,anisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1});
    if(!native){renderer.dispose?.();return null;}
    const model=native.root;
    scene.add(new T.HemisphereLight(0xfff9ec,0xadcbbe,1.96));
    [[0xfff4dc,2.65,-5,10,8],[0xeafffb,1.20,11,6,-7],[0xf4ffed,.45,0,-8,3]].forEach(([c,q,x,y,z])=>{
      const l=new T.DirectionalLight(c,q);l.position.set(x,y,z);scene.add(l);
    });

    const disposables=new Set();
    let shadow;
    const shadowMap=doc?.createElement?.('canvas');
    if(shadowMap){
      shadowMap.width=shadowMap.height=128;
      const ctx=shadowMap.getContext('2d');
      if(ctx?.createRadialGradient){
        const g=ctx.createRadialGradient(64,64,11,64,64,62);
        g.addColorStop(0,'rgba(49,68,57,.22)');g.addColorStop(.72,'rgba(46,68,54,.10)');g.addColorStop(1,'rgba(44,65,56,0)');
        ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
        const m=new T.CanvasTexture(shadowMap);m.colorSpace=T.SRGBColorSpace;disposables.add(m);
        const h=new T.MeshBasicMaterial({map:m,transparent:true,depthWrite:false,toneMapped:false});disposables.add(h);
        const geom=new T.PlaneGeometry(18.80,7.87);disposables.add(geom);
        shadow=new T.Mesh(geom,h);shadow.name='reliability-soft-shadow';shadow.position.set(0,-.60,0);scene.add(shadow);
        shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-9;
      }
    }
    model.updateMatrixWorld(true);
    const bounds=new T.Box3().setFromObject(model), center=bounds.getCenter(new T.Vector3()), extremes=[];
    for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]){
      extremes.push(new T.Vector3(x,y,z));
    }
    // Fit the actual enclosure, including its identifier and LCD, in the
    // housing's own axes. Only these fixed parts define the inspection view.
    const inspections=new Map();
    function inspection(tool){
      if(tool!=='a'&&tool!=='b')return null;
      if(inspections.has(tool))return inspections.get(tool);
      const face=model.getObjectByName('reliability-decision-'+tool),shell=face.parent;
      const local=new T.Box3(),corners=[];
      for(const part of shell.children){
        const g=part.geometry;
        if(!g)continue;
        if(!g.boundingBox)g.computeBoundingBox();
        local.union(g.boundingBox.clone().applyMatrix4(part.matrix));
      }
      for(const x of [local.min.x,local.max.x])for(const y of [local.min.y,local.max.y])for(const z of [local.min.z,local.max.z])
        corners.push(new T.Vector3(x,y,z).applyMatrix4(shell.matrixWorld));
      const aim=local.getCenter(new T.Vector3()).applyMatrix4(shell.matrixWorld);
      const normal=face.getWorldDirection(new T.Vector3());
      const pose=Object.freeze({instrument:tool,zoom:1,azimuth:Math.atan2(normal.x,normal.z)*180/Math.PI,
        elevation:Math.atan2(normal.y,Math.hypot(normal.x,normal.z))*180/Math.PI});
      const detail={aim,corners,pose};inspections.set(tool,detail);return detail;
    }
    let alive=true,ready=false,lost=false,lastSize,presented=null;
    const ray=new T.Raycaster();
    function crop(r,o){
      const req=o.camera||DEFAULT;
      const active=o.view==='front'?FRONT:o.view==='top'?{azimuth:0,elevation:90}:
        {azimuth:finite(req.azimuth,DEFAULT.azimuth),elevation:finite(req.elevation,DEFAULT.elevation)};
      const detail=o.view==='front'||o.view==='top'?null:inspection(req.instrument);
      const aim=detail?.aim??center,p=orbit.pose(active,aim.toArray(),51);
      camera.position.set(...p.position);camera.up.set(...p.up);camera.lookAt(aim);camera.updateMatrixWorld(true);
      if(shadow)shadow.visible=camera.position.y>=aim.y-.18;
      let x=0,y=0;
      for(const q of detail?.corners??extremes){const a=q.clone().applyMatrix4(camera.matrixWorldInverse);x=Math.max(x,Math.abs(a.x));y=Math.max(y,Math.abs(a.y));}
      const aspect=r.width/r.height,zoom=clamp(finite(req.zoom,1),.71,req.allowCrop?2.55:1),
        h=detail?Math.max(x/aspect,y)*1.085:Math.max((x+.54)/aspect,y+.39)*1.03/zoom;
      camera.left=-h*aspect;camera.right=h*aspect;camera.top=h;camera.bottom=-h;camera.updateProjectionMatrix();
      const ratio=clamp(finite(root.devicePixelRatio,1),1,1.75);
      if(!lastSize||lastSize[0]!==r.width||lastSize[1]!==r.height||lastSize[2]!==ratio){
        renderer.setPixelRatio(ratio);renderer.setSize(r.width,r.height,false);lastSize=[r.width,r.height,ratio];
      }
    }
    // Only an actually presented full-canvas frame can own a card hit.
    function frameBuffer(){
      if(!alive||lost||doc?.hidden||canvas.hidden||(renderer.domElement&&renderer.domElement!==canvas)||renderer.getRenderTarget?.()||renderer.getScissorTest?.())return false;
      const gl=renderer.getContext?.();
      if((typeof renderer.getContext==='function'&&!gl)||gl?.isContextLost?.()||(gl?.canvas&&gl.canvas!==canvas))return false;
      return [gl?.drawingBufferWidth,gl?.drawingBufferHeight].every(n=>n===undefined||(Number.isFinite(n)&&n>1));
    }
    const matrices=()=>[camera.matrixWorld,camera.matrixWorldInverse,camera.projectionMatrix,camera.projectionMatrixInverse];
    const samePose=saved=>matrices().every((m,i)=>m.equals(saved[i]));
    const trianglesReady=()=>Number.isFinite(renderer.info?.render?.triangles)&&renderer.info.render.triangles>0;
    function hasPresented(){
      const r=canvas.getBoundingClientRect();
      if(!ready||!presented||!frameBuffer()||!lastSize||r.width!==lastSize[0]||r.height!==lastSize[1]||
        renderer.info?.render?.frame!==presented.frame||!trianglesReady()||!samePose(presented.pose)){
        ready=false;presented=null;return false;
      }
      return true;
    }
    function render(o={}){
      ready=false;presented=null;
      if(!alive||lost||renderer.getContext?.()?.isContextLost?.())return false;
      const q=o.solution;if(!q||q.ok===false)return false;
      const r=canvas.getBoundingClientRect();if(r.width<32||r.height<32||canvas.hidden||doc?.hidden)return true;
      if(!native.update(o))return false;
      crop(r,o);
      if(!frameBuffer()){lastSize=null;return null;}
      // The frame counter alone is not authority: another scene or an
      // altered camera can draw into this same canvas. Observe the actual
      // scene completion and retain the exact matrices used by its rays.
      const frame=renderer.info?.render?.frame,pose=matrices().map(m=>m.clone());
      const finish=scene.onAfterRender;let submitted=null;
      scene.onAfterRender=function(r,s,c,...args){
        finish.call(this,r,s,c,...args);
        if(this===scene&&r===renderer&&s===scene&&c===camera&&frameBuffer()&&samePose(pose))
          submitted=r.info?.render?.frame;
      };
      // A valid whole-scene frame can still miss one particular filing
      // card. Observe only its actual card meshes, not a presumed minimum
      // triangle count for the whole museum. Culled cards need no receipt.
      const cards=new Set(),hooks=[];
      const ownsDraw=(r,s,c)=>r===renderer&&s===scene&&c===camera&&
        r.info?.render?.frame===frame+1&&!r.getRenderTarget?.()&&!r.getScissorTest?.()&&samePose(pose);
      try{
        model.traverse(n=>{
        if(!n.isMesh||!native.caseForObject(n))return;
        const geometry=n.geometry,material=n.material,map=material?.map??null,image=map?.image;
        const limit=geometry.index?.count??geometry.attributes.position?.count;
        const whole=(g,m)=>g===geometry&&m===material&&n.geometry===geometry&&n.material===material&&
          Number.isInteger(limit)&&limit>=3&&limit%3===0&&g.drawRange.start===0&&g.drawRange.count>=limit&&
          m.visible!==false&&m.colorWrite===true&&m.wireframe!==true&&m.opacity>0&&
          (m.map??null)===map&&map?.image===image;
        const before=n.onBeforeRender,after=n.onAfterRender;let start=null;
        hooks.push([n,before,after]);
        n.onBeforeRender=function(r,s,c,g,m,...args){
          before.call(this,r,s,c,g,m,...args);
          const count=r.info?.render?.triangles;
          start=this===n&&ownsDraw(r,s,c)&&whole(g,m)&&Number.isFinite(count)?count:null;
        };
        n.onAfterRender=function(r,s,c,g,m,...args){
          after.call(this,r,s,c,g,m,...args);
          if(this===n&&start!==null&&ownsDraw(r,s,c)&&whole(g,m)&&r.info.render.triangles-start===limit/3)cards.add(n);
          start=null;
        };
        });
        scene.updateMatrixWorld(true);renderer.render(scene,camera);
      }finally{
        scene.onAfterRender=finish;
        for(const [n,before,after] of hooks){n.onBeforeRender=before;n.onAfterRender=after;}
      }
      const next=renderer.info?.render?.frame;
      if(!frameBuffer()||!Number.isFinite(frame)||next!==frame+1||submitted!==next||!trianglesReady()||!samePose(pose)){
        lastSize=null;return null;
      }
      presented={frame:next,pose,cards};ready=true;return true;
    }
    function nearest(x,y){
      if(!hasPresented()||!Number.isFinite(x)||!Number.isFinite(y))return null;
      const r=canvas.getBoundingClientRect();
      if(r.width<32||r.height<32||x<r.left||y<r.top||x>r.left+r.width||y>r.top+r.height)return null;
      ray.setFromCamera(new T.Vector2((x-r.left)*2/r.width-1,1-(y-r.top)*2/r.height),camera);
      return ray.intersectObject(model,true).find(v=>visibleTree(v.object))?.object||null;
    }
    function pickCase(x,y){
      // Keep the original first physical hit. An unsubmitted foreground
      // card must not select itself or turn into a tap on a card behind it.
      const hit=nearest(x,y);
      return hit&&presented?.cards.has(hit)?native.caseForObject(hit):null;
    }
    function projectCase(id,tool){
      if(!hasPresented())return null;
      const r=canvas.getBoundingClientRect();if(r.width<32||r.height<32)return null;
      const target=native.caseAnchor(id,tool);if(!target)return null;
      const {from,point:p}=target;
      p.project(camera);
      const x=r.left+r.width*(1+p.x)*.5,y=r.top+r.height*(1-p.y)*.5;
      return {x,y,visible:Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1&&
        (from?nearest(x,y)===from:pickCase(x,y)===id)};
    }
    function lose(e){e.preventDefault?.();ready=false;presented=null;lost=true;}
    function restore(){lost=false;presented=null;lastSize=null;}
    canvas.addEventListener?.('webglcontextlost',lose);
    canvas.addEventListener?.('webglcontextrestored',restore);
    function destroy(){
      if(!alive)return;
      ready=false;presented=null;alive=false;lastSize=null;
      canvas.removeEventListener?.('webglcontextlost',lose);
      canvas.removeEventListener?.('webglcontextrestored',restore);
      for(const asset of disposables)asset.dispose?.();
      disposables.clear();native.dispose(); renderer.dispose?.();
    }
    return Object.freeze({render,hasPresented,pickCase,projectCase,destroy,inspectionPose:tool=>inspection(tool)?.pose});
  }
  return Object.freeze({build,create,DEFAULT,FRONT});
});
