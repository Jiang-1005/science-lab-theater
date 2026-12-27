/* Physical model of the simulator's ideal DC source. No circuit or DOM dependency. */
(function(root, factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CircuitModelPower=api;
})(globalThis,function(){
  'use strict';
  function create(T,options={}){
    if(!T?.Group||!T?.Mesh)throw new TypeError('CircuitModelPower requires Three.js');
    const makeMat=(colour,roughness=.62,metalness=0)=>new T.MeshStandardMaterial({color:colour,roughness,metalness});
    const ink={
      shell:makeMat(0xe5e4d8,.64,.07), base:makeMat(0x515958,.67,.13), seam:makeMat(0xa3aaa1,.71,.08),
      rubber:makeMat(0x333d3b,.91), dark:makeMat(0x293432,.81), inset:makeMat(0x151f1c,.78),
      gauge:makeMat(0x3b473b,.56,.02), glaze:makeMat(0x576354,.54,.04),
      serif:new T.MeshBasicMaterial({color:0xe9f5c8}), legend:new T.MeshBasicMaterial({color:0xfcfbee,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),
      metal:makeMat(0x929d9b,.38,.62), brass:makeMat(0xc59d60,.39,.63),
      plus:makeMat(0xa54434,.57), plusDark:makeMat(0x713b2d,.73),
      minus:makeMat(0x353d43,.59), minusDark:makeMat(0x222a31,.78)
    };
    // Unit bevelled mesh shared by every housing, panel and foot. Rescaling each
    // axis keeps the contact datum exact even when the part spans a short edge.
    function unitBox(){
      const shape=new T.Shape(),m=.468,b=.085;
      shape.moveTo(-m+b,-m);shape.lineTo(m-b,-m);shape.quadraticCurveTo(m,-m,m,-m+b);
      shape.lineTo(m,m-b);shape.quadraticCurveTo(m,m,m-b,m);
      shape.lineTo(-m+b,m);shape.quadraticCurveTo(-m,m,-m,m-b);
      shape.lineTo(-m,-m+b);shape.quadraticCurveTo(-m,-m,-m+b,-m);
      const g=new T.ExtrudeGeometry(shape,{depth:.936,steps:1,curveSegments:3,bevelEnabled:true,bevelSize:.032,bevelThickness:.032,bevelSegments:2});
      g.translate(0,0,-.468);
      return g;
    }
    function unitSaddle(){
      // Flat bottom and a machined exposed sloping face. Front is local +Z.
      const v=[[-.5,0,-.5],[.5,0,-.5],[.5,0,.5],[-.5,0,.5],
        [-.5,1,-.5],[.5,1,-.5],[.5,.15,.5],[-.5,.15,.5]];
      const panels=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[3,2,6,7],[0,3,7,4],[1,5,6,2]];
      const pos=panels.flatMap(([a,b,c,d])=>[a,b,c,a,c,d].flatMap(i=>v[i]));
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.computeVertexNormals();
      return g;
    }
    const geom={round:unitBox(),box:new T.BoxGeometry(1,1,1),post:new T.CylinderGeometry(.5,.5,1,20),
      screw:new T.CylinderGeometry(.5,.5,1,12),washer:new T.TorusGeometry(.42,.08,7,20),saddle:unitSaddle()};
    // Preserve every original bevel/back triangle, replacing only the front
    // cap with five shallow blind cosmetic grooves. The dark floor is part of
    // the same closed panel; the cabinet behind it remains a solid model.
    function ventPanel(){
      const a=geom.round.attributes.position,out=[],byPoint=new Map();
      for(let i=0;i<a.count;i+=3){
        const p=[0,1,2].map(j=>[a.getX(i+j),a.getY(i+j),a.getZ(i+j)]);
        if(p.every(v=>Math.abs(v[2]-.5)<1e-7)){
          for(const [x,y] of p)byPoint.set(x+','+y,new T.Vector2(x,y));
        }else out.push(...p.flat());
      }
      const outline=[...byPoint.values()].sort((u,v)=>Math.atan2(u.y,u.x)-Math.atan2(v.y,v.x));
      const loops=Array.from({length:5},(_,i)=>outline.map(p=>new T.Vector2((i-2)*.091/.52+p.x*.103,p.y*.585)));
      const xyz=(p,z)=>[p.x,p.y,z];
      const fill=(border,holes,z)=>{const pts=[...border,...holes.flat()];
        for(const [i,j,k] of T.ShapeUtils.triangulateShape(border.slice(),holes.map(h=>h.slice()))){
          const a=pts[i],b=pts[j],c=pts[k],cross=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
          const tri=cross>0?[a,b,c]:[a,c,b];out.push(...tri.flatMap(p=>xyz(p,z)));
        }
      };
      const wall=(top,bottom,hi,lo)=>{for(let i=0;i<top.length;i++){
        const j=(i+1)%top.length;
        out.push(...xyz(top[i],hi),...xyz(top[j],hi),...xyz(bottom[j],lo),
          ...xyz(top[i],hi),...xyz(bottom[j],lo),...xyz(bottom[i],lo));
      }};
      fill(outline,loops,.5);
      const recessed=loops.map((loop,i)=>loop.map(p=>new T.Vector2((i-2)*.091/.52+(p.x-(i-2)*.091/.52)*.91,p.y*.94)));
      const darkStart=out.length/3;
      loops.forEach((loop,i)=>wall(loop,recessed[i],.5,.32));
      recessed.forEach(loop=>{wall(loop,loop,.32,.06);fill(loop,[],.06);});
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(out,3));
      g.addGroup(0,darkStart,0);g.addGroup(darkStart,out.length/3-darkStart,1);
      g.computeVertexNormals();g.computeBoundingSphere();
      return g;
    }
    geom.vent=ventPanel();
    // Retain the original engraved +/- stencil widths. Fold that ink
    // onto the actual faceted upper surface of the existing round shroud;
    // a flat raised block over a curved casing was floating off its housing.
    // The two shared meshes are expressed in unit terminal radius.
    function polarityInk(plus){
      const outline=new Map(),p=geom.post.attributes.position;
      for(let i=0;i<p.count;i++){
        const y=-2*p.getZ(i),height=2*p.getX(i);
        if(height < -1e-7)continue;
        const key=Math.round(y*1e8);
        if(!outline.has(key)||outline.get(key)[1]<height)outline.set(key,[y,height]);
      }
      const profile=[...outline.values()].sort((a,b)=>a[0]-b[0]);
      const height=y=>{
        for(let j=1;j<profile.length;j++)if(y<=profile[j][0]){
          const [a,u]=profile[j-1],[b,v]=profile[j];
          return u+(v-u)*(y-a)/(b-a);
        }
        return profile.at(-1)[1];
      };
      const s=1.23,w=.30*s,t=.0515*s,h=.28*s,rects=[[-w,w,-t,t]];
      if(plus)rects.push([-t,t,-h,-t],[-t,t,t,h]);
      const v=[];
      // Split the stencil at every actual cylinder facet, so both the
      // triangle interiors and their borders follow the same real shell.
      for(const [left,right,lo,hi] of rects){
        const levels=[lo,...profile.map(p=>p[0]).filter(y=>lo<y&&y<hi),hi];
        for(let i=1;i<levels.length;i++){
          const a=levels[i-1],b=levels[i],z0=height(a)+.004,z1=height(b)+.004;
          v.push(left,a,z0,right,a,z0,right,b,z1,left,a,z0,right,b,z1,left,b,z1);
        }
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.computeBoundingSphere();return g;
    }
    geom.positiveInk=polarityInk(true);geom.negativeInk=polarityInk(false);
    const makeMesh=(name,geometry,material,parent,x,y,z,w,h,d,shadow=true)=>{
      const q=new T.Mesh(geometry,material);
      q.name=name;q.position.set(x,y,z);q.scale.set(w,h,d);q.castShadow=shadow;q.receiveShadow=shadow;parent.add(q);
      return q;
    };
    const round=(...a)=>makeMesh(a[0],geom.round,...a.slice(1));
    const flat=(...a)=>makeMesh(a[0],geom.box,...a.slice(1));
    const cylinder=(name,material,parent,x,y,z,r,length,isX=false,geometry=geom.post)=>{
      const q=makeMesh(name,geometry,material,parent,x,y,z,r*2,length,r*2);
      if(isX)q.rotation.z=Math.PI/2;
      return q;
    };
    const masks={0:'abcdef',1:'bc',2:'abdeg',3:'abcdg',4:'bcfg',5:'acdfg',6:'acdefg',7:'abc',8:'abcdefg',9:'abcdfg',
      E:'adefg',e:'adefg',A:'abcefg',V:'vw','-':'g','+':'gu','.':'p','—':'g'};
    // Seven-segment centres in a local screen plane (normal +Z); V, decimal,
    // and signs are part of the same real geometry and do not require a canvas.
    const segs={
      a:[0,.43,.60,.103,0],b:[.34,.22,.106,.34,0],c:[.34,-.22,.106,.34,0],
      d:[0,-.43,.60,.103,0],e:[-.34,-.22,.106,.34,0],f:[-.34,.22,.106,.34,0],
      g:[0,0,.60,.103,0],p:[0,-.39,.128,.128,0],u:[0,0,.103,.56,0],
      v:[-.15,.0,.107,.89,.32],w:[.15,.0,.107,.89,-.32]
    };
    function glyphs(name,parent,value,material,maxW,maxH,x=0,y=0,z=.01,stretch=1){
      const chars=Array.from(value);
      const advances=chars.map(k=>k==='.'?.32:k===' '? .36:1);
      const total=advances.reduce((a,b)=>a+b,0);
      const s=Math.min(maxW/Math.max(total,1),maxH/stretch);
      if(!s)return;
      const segments=[];
      let p=x-total*s/2;
      chars.forEach((character,i)=>{
        const centre=p+s*advances[i]/2;
        for(const k of masks[character]||'')segments.push([centre,segs[k]]);
        p+=s*advances[i];
      });
      if(!segments.length)return;
      const q=new T.InstancedMesh(geom.box,material,segments.length),pose=new T.Object3D();
      for(const [i,[cx,[dx,dy,w,h,angle]]] of segments.entries()){
        pose.position.set(cx+dx*s,y+dy*s,z);pose.rotation.z=angle;pose.scale.set(w*s,h*s,.009);pose.updateMatrix();
        q.setMatrixAt(i,pose.matrix);
      }
      q.instanceMatrix.needsUpdate=true;
      q.name=name;q.userData.text=value;q.scale.y=stretch;q.computeBoundingBox?.();q.computeBoundingSphere?.();parent.add(q);
      return q;
    }
    const owned=new Set(), gauges=new WeakMap();
    let retired=false;
    function source(length,opts={}){
      if(retired)throw new Error('The power model factory has been disposed');
      const L=Number(length);
      if(!Number.isFinite(L)||L<=0)throw new RangeError('Source length must be finite and positive');
      const start=-L/2,end=L/2,datum=.42,rear=opts.readoutSide==='rear',side=rear?-1:1;
      const display=opts.volts===undefined?6:Number(opts.volts);
      const shown=Number.isFinite(display)?String(display):'—';
      const sample=opts.id==null?'':String(opts.id);
      const device=new T.Group();
      device.name='circuit-dc-source';
      device.userData={kind:'source',id:sample,volts:Number.isFinite(display)?display:null,displayText:shown+' V',
        anchors:{a:new T.Vector3(start,datum,0),b:new T.Vector3(end,datum,0)},polarity:{a:+1,b:-1}};
      const width=Math.min(2.64,L*.66),s=Math.min(1,L/2.7),depth=(.67+.60*s)*Math.min(1,L/1.25);
      const top=.62+.13*s, bottom=.104,plinthTop=.194,caseHeight=top-plinthTop;
      const plate=Math.min(.028,width*.06);
      round('source-powder-coated-metal-enclosure',ink.shell,device,0,plinthTop+caseHeight/2,0,width,caseHeight,depth);
      round('source-wraparound-gasket',ink.seam,device,0,plinthTop+.012,0,width*1.006,.032,depth*1.011);
      round('source-diecast-bottom-tray',ink.base,device,0,(bottom+plinthTop)/2,0,width*1.02,plinthTop-bottom,depth*1.04);
      round('source-bottom-removable-plate',ink.base,device,0,bottom-.004,0,width*.853,.017,depth*.81);
      for(const x of [-1,1])for(const z of [-1,1]){
        const a=x*width*.357, b=z*depth*.344;
        round('source-compliant-foot',ink.rubber,device,a,.055,b,Math.min(.27,width*.192),.108,Math.min(.195,depth*.19));
        const screw=cylinder('source-recessed-bottom-fastener',ink.metal,device,a*.64,bottom-.016,b*.69,Math.min(.038,width*.03),.012,false,geom.screw);
        flat('source-captive-fastener-slot',ink.inset,screw,0,-.52,0,.66,.069,.155,false);
      }
      // Actual blind channels on both faces of the same virtual housing.
      // Reversing the symmetric panel puts its recesses outward on each side.
      for(const z of [-1,+1]){
        const h=.135*s+.015;
        const q=makeMesh(z<0?'source-rear-vent-panel':'source-front-vent-panel',geom.vent,[ink.seam,ink.dark],
          device,0,top-.245,z*(depth/2+.004),width*.52,h,plate);
        if(z<0)q.rotation.y=Math.PI;
      }
      // Fasteners are visible from either shoulder. They are not controls.
      for(const x of [-1,+1]){
        cylinder('source-case-fastener',ink.metal,device,x*width*.415,top+.003,-side*depth*.275,
          Math.min(.036,width*.038),.014,false,geom.screw);
      }
      // Roof-mounted setpoint readout: frontward-and-upward, on an actual
      // sloped housing; the underside and back of the case remain enclosed.
      // The native bench gets a higher, still grounded view of this
      // actual readout. Its footprint stays on the original cabinet.
      // No duplicate display, front-floating digits, or electrical change.
      const saddleW=width*(rear?.89:.69),saddleD=depth*(rear?.29:.402),saddleH=rear?(.72+.22*s):(.204*s+.035),
        saddleZ=depth*(rear?.31:.235),saddleY=top-.016,displayFace=Math.hypot(saddleH*.85,saddleD);
      const saddle=makeMesh('source-readout-saddle',geom.saddle,ink.base,device,0,saddleY,side*saddleZ,saddleW,saddleH,saddleD);
      const panel=new T.Group();panel.name='source-recessed-setpoint-panel';device.add(panel);
      panel.position.set(0,saddleY+saddleH*.575,side*saddleZ);panel.rotation.x=-Math.atan2(saddleD,saddleH*.85);
      const reverse=rear?new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI):null;
      if(reverse){saddle.quaternion.premultiply(reverse);panel.quaternion.premultiply(reverse);}
      round('source-readout-charcoal-bezel',ink.dark,panel,0,0,.017,saddleW*(rear?.95:.91),displayFace*.81,.039);
      round('source-readout-window',ink.gauge,panel,0,0,.037,saddleW*(rear?.87:.80),displayFace*(rear?.72:.65),.010);
      // One muted reflection at the edge of the window; numbers remain readable.
      round('source-readout-inner-lip',ink.glaze,panel,0,displayFace*.272,.043,saddleW*(rear?.81:.74),.012,.004,false);
      const drawDigits=value=>glyphs('source-voltage-digits',panel,value,ink.serif,saddleW*(rear?.82:.73),displayFace*(rear?.62:.49),0,0,.046,rear?1.38:1);
      gauges.set(device,{drawDigits,digits:drawDigits(shown+' V')});
      // The physical DC mark is restrained and leaves the gauge as the only number.
      const dc=new T.Group();dc.name='source-engraved-dc-mark';dc.rotation.x=-Math.PI/2;
      dc.position.set(0,top+.008,-side*depth*.285);if(reverse)dc.quaternion.premultiply(reverse);device.add(dc);
      const mw=Math.min(.265,width*.31),mh=Math.min(.018,depth*.026);
      flat('source-dc-solid-line',ink.dark,dc,0,.035,0,mw,mh,.008,false);
      for(const i of [-1,0,1])flat('source-dc-broken-line',ink.dark,dc,i*mw*.35,-.035,0,mw*.24,mh,.008,false);

      for(const key of ['a','b']){
        const positive=key==='a',dir=positive?-1:1,anchorX=positive?start:end;
        const colour=positive?ink.plus:ink.minus,boot=positive?ink.plusDark:ink.minusDark;
        const terminal=new T.Group();terminal.name=positive?'source-terminal-a-positive':'source-terminal-b-negative';
        terminal.position.set(anchorX,datum,0);
        terminal.userData={anchor:key,polarity:positive?+1:-1,connection:'dc-ideal'};device.add(terminal);
        // Every coaxial piece is defined inward of the ideal anchor. Terminals
        // do not float at the ends of a short edge or add a new logical node.
        const room=L/2-width/2,r=Math.min(.136,room*.36),nearWidth=Math.min(.195,room*.39),
          nearFace=Math.min(room*.65,.35*s+.078),neck=Math.max(.001,room-nearFace),
          inner=(name,mat,from,to,radius)=>cylinder(name,mat,terminal,-dir*(from+to)/2,0,0,radius,to-from,true);
        inner('source-terminal-insulated-neck',boot,nearFace*.73,room+.018,Math.min(r*.59,nearWidth*.66));
        inner('source-terminal-case-collar',ink.base,room-Math.min(.095,neck*.66),room+.027,Math.min(r*.93,nearWidth));
        inner('source-terminal-strain-relief',boot,nearFace*.70,nearFace+Math.min(.11,.30*neck),r*.79);
        inner('source-terminal-coloured-shroud',colour,nearFace*.07,nearFace*.80,r);
        inner('source-terminal-contact-sleeve',ink.metal,nearFace*.026,nearFace*.14,r*.72);
        inner('source-terminal-recess-face',ink.inset,nearFace*.012,nearFace*.058,r*.56);
        inner('source-terminal-metal-contact',ink.brass,0,nearFace*.063,r*.33);
        const rim=makeMesh('source-terminal-protective-rim',geom.washer,colour,terminal,-dir*nearFace*.081,0,0,r*2,r*2,Math.min(r*2,nearFace*.64),false);
        rim.rotation.y=Math.PI/2;
        const stamp=new T.Group();stamp.name='source-terminal-engraving-'+key;
        stamp.position.set(-dir*nearFace*.46,0,0);stamp.rotation.x=-Math.PI/2;terminal.add(stamp);
        const symbol=new T.Mesh(positive?geom.positiveInk:geom.negativeInk,ink.legend);
        symbol.name='source-polarity-symbol-'+key;symbol.scale.setScalar(r);
        symbol.userData.text=positive?'+':'-';stamp.add(symbol);

        // The wiring handles can cover the curved terminal print from above.
        // Repeat each polarity in enamel on its own side of the cabinet roof.
        const span=Math.min(width*.18,depth*.28),stroke=span*.30;
        const x=dir*Math.max(width*.14,mw/2+stroke*.8),z=-side*depth*.15;
        const mark=(dz,w,d)=>flat('source-case-polarity-'+key,positive?ink.plusDark:ink.minusDark,
          device,x,top+.001,z+dz,w,.002,d,false);
        mark(0,span,stroke);
        if(positive)for(const end of [-1,1])mark(end*(span+stroke)/4,stroke,(span-stroke)/2);
      }
      owned.add(device);
      return device;
    }
    function setVolts(group,volts){
      const gauge=gauges.get(group);
      if(retired||!gauge||!owned.has(group)||!Number.isFinite(volts))return false;
      if(group.userData.volts===volts)return true;
      const text=String(volts)+' V',digits=gauge.drawDigits(text);
      if(!digits)return false;
      gauge.digits?.removeFromParent();gauge.digits?.dispose?.();gauge.digits=digits;
      group.userData.volts=volts;group.userData.displayText=text;
      return true;
    }
    function release(group){
      if(!owned.delete(group))return false;
      gauges.delete(group);
      group.removeFromParent();
      // Shared geometries/materials are factory-lived. Only instance
      // attributes belong to a source, and no texture is allocated at all.
      group.traverse(o=>{if(o.isInstancedMesh)o.dispose?.();});
      return true;
    }
    function dispose(){
      if(retired)return;retired=true;
      for(const group of owned)release(group);
      for(const g of Object.values(geom))g.dispose();
      for(const m of Object.values(ink))m.dispose();
    }
    return Object.freeze({source,setVolts,release,dispose});
  }
  return Object.freeze({create});
});
