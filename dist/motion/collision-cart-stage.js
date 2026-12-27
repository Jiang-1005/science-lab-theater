/* Two virtual dynamics carts. Time, velocity and touching are only read from
 * Core; camera/appearance never produce an impulse or an endpoint rebound. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.CollisionCartStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,TAU=2*PI,H=PI/2,TRACK=7.6,OBS=7,L=.6,RAIL_TOP=.081,WHEEL=.142,
    WHEEL_Y=RAIL_TOP+WHEEL,VECTOR_GAIN=.435,MOMENTUM_GAIN=.22;
  const defaults=Object.freeze({azimuth:348,elevation:22,zoom:1});
  const finite=(x,d)=>Number.isFinite(x)?x:d,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const look={
    a:{name:'A',body:'#e77833',guard:'#a84d1d',paper:'#fff1dd',dark:'#89360f',pale:'#f5b57b',arrow:'#b84a16'},
    b:{name:'B',body:'#2b9e98',guard:'#156f70',paper:'#e1f7f1',dark:'#075b5a',pale:'#81cebf',arrow:'#066a68'}
  };
  // All arrows remain genuine x-directed meshes. Only move their lanes
  // across the track, perpendicular to the projected running direction.
  // A fixed front lane used to cover A's engraved plate even at startup.
  function vectorLanes(m){
    const norm=Math.hypot(m[10],m[6]);
    if(norm<1e-8)return [[1.025,0],[1.295,0]];
    const ny=Math.abs(m[10])/norm,nz=(m[10]<0?m[6]:-m[6])/norm;
    // Support bounds include the heaviest mass, outboard tyres, both
    // index shoes and both rail scales. Reserve the full cone radius.
    const offset=Math.max(.862*ny+.56*Math.abs(nz),.133*ny+.883*Math.abs(nz))+.154;
    return [offset,offset+.27].map(d=>[ny*d,nz*d]);
  }
  // Renderer-neutral construction. The caller owns the scene, clock and
  // every draw receipt; this apparatus only owns its original model assets.
  function buildApparatus({THREE:T,mount:scene,makeCanvas,maxAnisotropy=1,standalone=false}={}){
    if(!T||!scene?.isObject3D||typeof makeCanvas!=='function')return null;
    const assets=new Set();
    const keep=x=>{assets.add(x);return x;};
    const put=(p,n,x=0,y=0,z=0)=>{p.add(n);n.position.set(x,y,z);return n;};
    const group=(p,id,x=0,y=0,z=0)=>{const n=put(p,new T.Group(),x,y,z);n.name=id;return n;};
    const mesh=(p,g,m,id,x=0,y=0,z=0)=>{const n=put(p,new T.Mesh(g,m),x,y,z);n.name=id;return n;};
    const simple=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const polished=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,shininess:29,specular:'#b5c7b8',...o}));
    const cn='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
      mono='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function art(w,h,draw){const c=makeCanvas();c.width=w;c.height=h;if(draw)draw(c.getContext('2d'),w,h);return c;}
    function tex(w,h,draw){
      const t=keep(new T.CanvasTexture(art(w,h,draw)));t.colorSpace=T.SRGBColorSpace;
      t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.anisotropy=Math.min(8,maxAnisotropy||1);
      return t;
    }
    function text(c,s,x,y,size,col,max,f=cn){
      c.font='700 '+size+'px '+f;c.textBaseline='middle';c.textAlign='center';c.fillStyle=col;c.fillText(s,x,y,max);
    }
    const env=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>art(128,128,(c,w,h)=>{
      const g=c.createLinearGradient(6,4,w,h);g.addColorStop(0,'#fffbed');g.addColorStop(.32,'#deede1');
      g.addColorStop(.71,'#819e94');g.addColorStop(1,'#b9cec0');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fffef5';
      if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(10+i*3,6,22,105);c.fillRect(91,17,15,66);}
    }))));
    env.colorSpace=T.SRGBColorSpace;env.needsUpdate=true;
    const alloy=(c,r=.24,o={})=>polished(c,{envMap:env,combine:T.MixOperation,reflectivity:r,...o});
    if(standalone){
    scene.add(new T.HemisphereLight(0xf9fff2,0xbcd8c9,1.53));
    put(scene,new T.DirectionalLight(0xffead4,1.61),-11,16,13);
    put(scene,new T.DirectionalLight(0xd1f5f2,.90),12,8,-14);
    }
    const steel=alloy('#afc5b9',.39,{shininess:89}),brass=alloy('#bd9466',.30,{shininess:63}),
      satin=alloy('#d1dbcf',.29),ceramic=alloy('#eaeadd',.24),jade=alloy('#6e9388',.28),
      dark=alloy('#405951',.22),graphite=alloy('#465a55',.13),rubber=alloy('#364b46',.10,{shininess:16}),
      inc=alloy('#98a99a',.22),bolt=alloy('#a8bfaf',.37),gapInk=simple('#a17751');
    const quad=keep(new T.PlaneGeometry()),box=keep(new T.BoxGeometry()),rad=keep(new T.CylinderGeometry(1,1,1,62)),
      cone=keep(new T.ConeGeometry(1,1,24)),rings=new Map();
    const rig=group(scene,'collision-track-model'),rail=group(rig,'fixed-observation-rail'),
      gauges=group(rail,'spatial-calibration-marks'),frameBed=group(rail,'open-rail-framework'),
      carMount=group(rig,'real-twin-carts'),vectors=group(rig,'actual-velocity-vectors'),
      indicator=group(rig,'visible-contact-marker'),plates=group(scene,'motion-identity-cards');
    function block(p,id,w,h,d,m,x,y,z=0){
      const n=mesh(p,box,m,id,x,y,z);n.scale.set(w,h,d);return n;
    }
    // A rounded metal extrusion, still exactly one unit on each axis.
    // Map four short steps to each outside radius rather than rounding
    // away the working face. Reuse shapes across both cars and both ends.
    const profiles=new Map();
    function milled(w,h,d,r){
      const key=[w,h,d,r].join('/');
      if(profiles.has(key))return profiles.get(key);
      const shape=keep(new T.BoxGeometry(1,1,1,7,7,7)),P=shape.attributes.position,N=shape.attributes.normal;
      const lengths=[w,h,d],a=new T.Vector3(),normal=new T.Vector3();
      for(let i=0;i<P.count;i++){
        a.fromBufferAttribute(P,i);
        for(let j=0;j<3;j++){
          const u=a.getComponent(j),span=lengths[j],edge=span*.5-r;
          const step=clamp(Math.round((.5-Math.abs(u))*7),0,3);
          const outside=Math.sign(u)*(1-step/3);
          normal.setComponent(j,outside);a.setComponent(j,Math.sign(u)*edge);
        }
        normal.normalize();a.addScaledVector(normal,r);
        P.setXYZ(i,a.x/w,a.y/h,a.z/d);
        normal.set(normal.x*w,normal.y*h,normal.z*d).normalize();
        N.setXYZ(i,normal.x,normal.y,normal.z);
      }
      profiles.set(key,shape);return shape;
    }
    const shell=milled(1.122,.199,.735,.034),endPad=milled(.064,.209,.622,.019),
      plate=milled(.522,.16,.359,.016),cap=milled(1.048,.052,.672,.014);
    // The existing A/B side ink is a real, flush-faced badge. Its back
    // follows the original shell's piecewise rounded side, including the
    // shoulder at the top; a single floating plane left a visible air gap.
    // Keep the exact original front rectangle, texture and world position.
    function identityBadge(){
      const w=.424,h=.164,y0=.374,z0=.374,probe=new T.Mesh(shell,dark),ray=new T.Raycaster(),
        V=(...p)=>new T.Vector3(...p),P=[],U=[],groups=[[],[]],rows=[-.5,.5],pos=shell.attributes.position;
      probe.scale.set(1.122,.199,.735);probe.position.y=.361;probe.updateMatrixWorld(true);
      for(let i=0;i<pos.count;i++){
        const y=(.361+.199*pos.getY(i)-y0)/h;
        if(y>-.5+1e-8&&y<.5-1e-8&&!rows.some(v=>Math.abs(v-y)<1e-8))rows.push(y);
      }rows.sort((a,b)=>a-b);
      const back=rows.map(y=>{
        ray.set(V(0,y0+y*h,.5),V(0,0,-1));
        const q=ray.intersectObject(probe,false)[0];
        if(!q||!(q.point.z<z0))throw Error('identity badge must follow actual shell');
        return q.point.z-z0;
      });
      function face(section,a,b,c,d){
        for(const p of [a,b,c,a,c,d]){groups[section].push(p);}
      }
      for(let k=1;k<rows.length;k++){
        const a=rows[k-1],b=rows[k],za=back[k-1],zb=back[k],
          fl=[-.5,a,0],fr=[.5,a,0],tl=[-.5,b,0],tr=[.5,b,0],
          bl=[-.5,a,za],br=[.5,a,za],ul=[-.5,b,zb],ur=[.5,b,zb];
        face(0,fl,fr,tr,tl);face(1,bl,ul,ur,br);face(1,fl,tl,ul,bl);face(1,fr,br,ur,tr);
      }
      const lo=rows[0],hi=rows.at(-1),zl=back[0],zh=back.at(-1);
      face(1,[-.5,lo,0],[-.5,lo,zl],[.5,lo,zl],[.5,lo,0]);
      face(1,[-.5,hi,0],[.5,hi,0],[.5,hi,zh],[-.5,hi,zh]);
      const g=keep(new T.BufferGeometry());let start=0;
      for(let i=0;i<groups.length;i++){
        for(const v of groups[i]){P.push(...v);U.push(v[0]+.5,v[1]+.5);}
        g.addGroup(start,groups[i].length,i);start+=groups[i].length;
      }
      g.setAttribute('position',new T.Float32BufferAttribute(P,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.computeVertexNormals();g.computeBoundingBox();
      return g;
    }
    const identityBadgeGeo=identityBadge();

    function plane(p,id,w,h,m,x,y,z=0){
      const n=mesh(p,quad,m,id,x,y,z);n.scale.set(w,h,1);return n;
    }
    function rod(p,id,r,h,m,x,y,z=0,axis='y'){
      const n=mesh(p,rad,m,id,x,y,z);n.scale.set(r,h,r);
      if(axis==='x')n.rotation.z=-H;else if(axis==='z')n.rotation.x=-H;
      return n;
    }
    function ring(p,id,r,t,m,x,y,z=0){
      const k=r+':'+t;
      if(!rings.has(k))rings.set(k,keep(new T.TorusGeometry(r,t,9,66)));
      const n=mesh(p,rings.get(k),m,id,x,y,z);n.rotation.x=-H;return n;
    }
    function radiusBrass(p,x,y,z,r){
      const q=rod(p,'flat-head-fastener',r,.017,steel,x,y,z);
      block(p,'fastener-recess',r*1.14,.004,r*.275,dark,x,y+.011,z).rotation.y=.47;return q;
    }
    const contactShadow=tex(132,132,(c,w,h)=>{
      const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      g.addColorStop(0,'rgba(48,94,79,.25)');g.addColorStop(.58,'rgba(53,103,86,.13)');g.addColorStop(1,'rgba(53,103,86,0)');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    });
    const shadow=plane(frameBed,'track-studio-shadow',17.43,2.77,
      simple('#fff',{map:contactShadow,transparent:true,depthWrite:false}),0,-.563);
    shadow.rotation.x=-H;shadow.renderOrder=-20;
    const blocker=[];
    // A single folded scale on each rail. The vertical print belongs at
    // the outside lip, not behind the horizontal face or through its nuts.
    const webEdge=.423+.183/2,lip=.665+.289/2,top=.009,faceH=.258,midY=top-faceH/2;
    for(const z of [-.423,.423]){
      block(frameBed,'rounded-silver-running-rail',TRACK*2,.092,.149,steel,0,RAIL_TOP-.046,z);
      block(frameBed,'blue-gray-extruded-track-side',TRACK*2,.147,.183,jade,0,-.080,z);
      block(frameBed,'aluminum-low-seam',TRACK*2,.024,.101,satin,0,-.166,z);
      block(frameBed,'machined-under-rail-track',TRACK*2,.055,.116,jade,0,-.203,z);
      const sign=Math.sign(z);
      block(frameBed,'calibrated-scale-carrier',2*TRACK,faceH,lip-webEdge,steel,0,midY,sign*(lip+webEdge)/2);
      for(const x of [-6.75,-5.25,-3.25,-1.25,1.25,3.25,5.25,6.75]){
        const q=group(frameBed,'rail-riveted-fasteners',x,midY,sign*(lip-.004));
        rod(q,'rail-extrusion-cap',.040,.029,brass,0,0,0,'z');
        block(q,'hex-head-slot',.053,.013,.009,dark,0,0,sign*.018);
      }
    }
    for(const x of [-7.31,-5.46,-3.64,-1.82,0,1.82,3.64,5.46,7.31]){
      block(frameBed,'real-cross-tie',.392,.113,.96,satin,x,-.20,0);
      block(frameBed,'cross-tie-upper-steel-rib',.218,.037,.971,steel,x,-.133,0);
      if(x===0||Math.abs(x)===3.64||Math.abs(x)===7.31){
        block(frameBed,'pedestal-wood',.51,.261,1.12,ceramic,x,-.383,0);
        block(frameBed,'pedestal-foot-pad',.49,.073,1.08,dark,x,-.526,0);
        for(const z of [-.438,.438])radiusBrass(frameBed,x,-.243,z,.043);
      }
    }
    rail.userData={physicalRange:[-TRACK,TRACK],observedCentreRange:[-OBS,OBS],endsDoNotCollide:true,units:'m'};
    // A viewer behind the track sees the same world-coordinate marks.
    // Rotate the printed face, not the meaning of the x-axis.
    function scaleFace(side){return tex(3060,142,(c,w,h)=>{
      c.fillStyle='#f9fbef';c.fillRect(0,0,w,h);c.fillStyle='#9eb7a7';c.fillRect(0,0,w,6);
      c.fillStyle='#5d8e82';c.fillRect(16,36,w-32,3);
      for(let i=-15;i<=15;i++){
        const x=w*(.5+i*.5/(2*TRACK)),major=i%2===0;
        c.strokeStyle=major?'#416d64':'#789a8e';c.lineWidth=major?5:3;c.beginPath();
        c.moveTo(x,9);c.lineTo(x,major?40:27);c.stroke();
        if(major&&i>=-14&&i<=14){
          const value=String(side*i/2);
          text(c,value,x,h*.671,118,'#264d45',31*value.length,mono);
        }
      }
      text(c,'m',w-43,h*.72,62,'#436f63',53,mono);
    });}
    for(const z of [-1,1]){
      // Ink sits on the two faces of the solid extrusion, with a small
      // depth bias on the ink only. Wheels and other nearer parts still occlude it.
      const mapMat=simple('#fff',{map:scaleFace(z),polygonOffset:true,polygonOffsetUnits:-2,polygonOffsetFactor:0});
      const n=plane(gauges,'horizontal-track-absolute-scale',2*TRACK,lip-webEdge,mapMat,0,top,z*(lip+webEdge)/2);
      n.rotation.x=-H;if(z<0)n.rotation.z=PI;
      const face=plane(gauges,'front-track-absolute-scale',2*TRACK,faceH,mapMat,0,midY,z*lip);
      if(z<0)face.rotation.y=PI;
    }
    for(let d=-7;d<=7;d++){
      group(gauges,'rail-tick-'+d+'m',d,.011,.665).userData={x:d,samePhysicalScale:true};
    }
    for(const [x,id] of [[-OBS,'minus'],[OBS,'plus']]){
      const k=group(gauges,'observed-window-notch-'+id,x,.021,0);
      for(const z of [-.666,.666]){
        block(k,'window-amber-stripe',.028,.017,.281,brass,0,0,z);
        block(k,'notch-end-brass',.148,.026,.040,brass,0,.016,z*1.227);
      }
      k.userData={x,notAStopOrWall:true};
    }
    const transverse=block(gauges,'zero-centre-symbol',.030,.012,1.03,inc,0,.016,0);
    transverse.userData={x:0};
    // Every solid on the fixed rail blocks a tap, including its underside,
    // feet and end markers. Never treat the transparent studio shadow as a part.
    rail.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)blocker.push(o);});
    const contactLine=block(indicator,'thin-world-contact-plane-witness',.018,.027,.92,gapInk,0,.113,0);
    indicator.visible=false;
    // A paired witness on the rubber itself. Leave the actual joint dark.
    // The 64 mm profile wraps over the radii, without changing either face.
    const contactPads=[],band=tex(64,4,(c,w,h)=>{
      c.fillStyle='#d6f3fa';c.fillRect(0,0,w,h);
      c.fillStyle='#203234';c.fillRect(0,0,7,h);
    });
    band.generateMipmaps=true;band.minFilter=T.LinearMipmapLinearFilter;
    const witnessRubber=alloy('#ffffff',.04,{shininess:16,specular:'#586862',map:band});
    const cards={};
    const cars={};
    // This ruler measures the car centre, not either bumper (0.60 m away).
    // A folded enamelled index hooks around the two real scale faces. Its
    // stripe is part of the metal surface; the rail is not a HUD or a pick proxy.
    function centreShoe(){
      // Clamp to the underside of the central bridge: existing exposed axle and
      // chassis sightlines stay open. Outboard z, height, half-width, stock. The return under
      // the outer lip clears the raised end-window markers at every x.
      const ribs=[
        [.211,.176,.047,.009],[.230,.176,.047,.009],[.275,.157,.045,.013],
        [.480,.145,.033,.013],[.525,.111,.034,.013],[.547,.089,.036,.012],
        [.565,.082,.036,.012],[.581,.079,.035,.012],[.630,.078,.028,.011],
        [.776,.078,.028,.011],[.810,.078,.040,.012],[.832,.073,.045,.012],
        [.850,.060,.045,.011],[.857,.049,.044,.011],[.858,.017,.041,.010],
        [.855,.007,.040,.010],[.846,.000,.037,.009],[.833,-.007,.034,.007],
        [.824,-.018,.024,.006],[.824,-.029,.017,.005],[.824,-.048,.002,.004]
      ];
      // The ungraduated dogleg goes beside (not in front of) the brass
      // endpoint marker. Only the two straight, centred ends have a reading line.
      const jog=[0,0,0,0,0,0,0,0,0,.092,.112,.115,.115,.115,.115,.110,.098,.063,0,0,0];
      const P=[],Tidx=[],sections=[[],[],[]];
      const quad=(target,a,b,c,d)=>target.push(a,b,c,a,c,d);
      ribs.forEach(([z,y,w,t],i)=>{
        const lo=ribs[Math.max(i-1,0)],hi=ribs[Math.min(i+1,ribs.length-1)];
        const length=Math.hypot(hi[0]-lo[0],hi[1]-lo[1]),ny=(hi[0]-lo[0])/length*.5*t,nz=(lo[1]-hi[1])/length*.5*t;
        const seam=Math.min(.0095,w*.30);
        for(const x of [-w,-seam,seam,w])P.push(x+jog[i],y+ny,z+nz);
        for(const x of [w,seam,-seam,-w])P.push(x+jog[i],y-ny,z-nz);
        if(i){
          const a=(i-1)*8,b=i*8;
          for(let k=0;k<8;k++){
            const n=(k+1)%8;
            quad(sections[k===1&&!jog[i-1]&&!jog[i]?2:k<3?1:0],a+k,b+k,b+n,a+n);
          }
        }
      });
      const last=(ribs.length-1)*8;
      for(let k=0;k<3;k++){
        quad(sections[0],k,k+1,6-k,7-k);
        quad(sections[0],last+k,last+7-k,last+6-k,last+k+1);
      }
      const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(P,3));
      sections.forEach((indices,i)=>{g.addGroup(Tidx.length,indices.length,i);Tidx.push(...indices);});
      g.setIndex(Tidx);g.computeVertexNormals();g.computeBoundingBox();return g;
    }
    // The original rubber outside and wheel/rail datum remain untouched.
    // Build the true annulus and metal journal from the source cylinder's
    // outer side and cap-rim vertices. An outward bearing has a blind seat;
    // the axle never occupies the rubber or the rotating metal sleeve.
    function wheelStock(bore,seat=null){
      const {position:p,normal:n,uv}=rad.attributes,idx=rad.index,xyz=[],norm=[],tex=[],ii=[],vertices=new Map();
      function add(i,kind='outer'){
        const key=kind+'/'+i;if(vertices.has(key))return vertices.get(key);
        let x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i),u=uv.getX(i),v=uv.getY(i);
        if(kind!=='outer'){x*=bore;z*=bore;}
        if(kind==='inside'){
          nx=-nx;ny=-ny;nz=-nz;
          if(seat!==null)y=-.5+(y+.5)*(seat+.5);
        }
        if(kind==='seat')y=seat;
        if(kind==='annulus'||kind==='seat'){u=.5+(u-.5)*bore;v=.5+(v-.5)*bore;}
        const k=xyz.length/3;xyz.push(x,y,z);norm.push(nx,ny,nz);tex.push(u,v);vertices.set(key,k);return k;
      }
      for(const g of rad.groups)for(let j=g.start;j<g.start+g.count;j+=3){
        const k=[idx.getX(j),idx.getX(j+1),idx.getX(j+2)];
        if(g.materialIndex===0){ii.push(...k.map(i=>add(i)),...k.slice().reverse().map(i=>add(i,'inside')));continue;}
        if(seat!==null&&g.materialIndex===1){ii.push(...k.map(i=>add(i)));continue;}
        const at=k.findIndex(i=>p.getX(i)===0&&p.getZ(i)===0),a=k[(at+1)%3],b=k[(at+2)%3];
        const l=add(a,'annulus'),r=add(b,'annulus'),u=add(a),v=add(b);
        ii.push(l,u,v,l,v,r);
        if(seat!==null)ii.push(...k.map(i=>add(i,'seat')));
      }
      const g=keep(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));g.setIndex(ii);
      g.computeBoundingBox();return g;
    }
    const rimRadius=.100,journalBore=.0385,tireStock=wheelStock(rimRadius/WHEEL),
      hubStock=wheelStock(journalBore/rimRadius),bearingStock=wheelStock(journalBore/rimRadius,-.001/.028);
    // The two existing frame plates enclose the axle across their depth.
    // Their mating semicircular reliefs preserve the centre-gauge bridge and
    // outside plate dimensions. The solid axle now has continuous clearance
    // through the real stock, rather than occupying the inside of a box.
    function frameRelief(w,h,d,centreY,lowerEdge){
      const shape=new T.Shape(),left=-w*.5,right=w*.5,bottom=-h*.5,top=h*.5,
        cy=WHEEL_Y-centreY,r=journalBore,edge=lowerEdge?bottom:top,dy=edge-cy,
        dx=Math.sqrt(r*r-dy*dy),a=Math.atan2(dy,dx),steps=64;
      shape.moveTo(left,bottom);
      const notch=(x,from,to)=>{
        shape.lineTo(x+r*Math.cos(from),edge);
        for(let i=1;i<=steps;i++){
          const angle=from+(to-from)*i/steps;
          shape.lineTo(x+r*Math.cos(angle),i===steps?edge:cy+r*Math.sin(angle));
        }
      };
      if(lowerEdge)for(const x of [-.383,.383])notch(x,Math.PI-a,a);
      shape.lineTo(right,bottom);shape.lineTo(right,top);
      if(!lowerEdge)for(const x of [.383,-.383])notch(x,a,-Math.PI-a);
      shape.lineTo(left,top);shape.closePath();
      const g=keep(new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,curveSegments:1,steps:1}));
      g.translate(0,0,-d*.5);g.scale(1/w,1/h,1/d);return g;
    }
    const chassisStock=frameRelief(1.122,.074,.701,.249,true),
      underframeStock=frameRelief(.972,.047,.476,.193,false);
    const centreShoeGeo=centreShoe(),centreScribe=simple('#20302e');
    for(const [id,texLook] of Object.entries(look)){
      const cart=group(carMount,'collision-cart-'+id),trim=alloy(texLook.guard,.25),
        color=alloy(texLook.body,.26,{shininess:49}),bright=alloy(texLook.pale,.41),
        kg=group(cart,'cart-'+id+'-variable-ballast'),massPane=tex(386,147),wheelPods=[];
      // The unchanged shell shape clears the top of the axle journal.
      block(cart,'car-'+id+'-body',1.122,.199,.735,color,0,.361,0).geometry=shell;
      block(cart,'cart-'+id+'-lower-chassis',1.122,.074,.701,dark,0,.249,0).geometry=chassisStock;
      block(cart,'open-underframe-'+id,.972,.047,.476,steel,0,.193,0).geometry=underframeStock;
      const lid=block(cart,'real-top-alloy-face',1.048,.052,.672,satin,0,.474,0);lid.geometry=cap;
      block(cart,'two-tone-coated-skirt',1.041,.025,.737,bright,0,.291,0);
      for(const x of [-.383,.383]){
        for(const side of [-1,1])radiusBrass(cart,x,.502,side*.236,.036);
        // The shaft must seat in metal, not stop inside the rubber tyre.
        // Its ±.499 m ends overlap the existing ±.489 m bearing seats only.
        rod(cart,'steel-cart-axle',.037,.998,steel,x,WHEEL_Y,0,'z');
        // A .122 m tyre must clear the .737 m side skirt. These centres
        // leave 3.5 mm to the skirt AND to the outside of the original rail.
        for(const z of [-.433,.433]){
          const wheel=group(cart,'tangible-wheel-'+id,x,WHEEL_Y,z);wheelPods.push(wheel);
          rod(wheel,'real-wheel-rubber',WHEEL,.122,rubber,0,0,0,'z').geometry=tireStock;
          const sign=Math.sign(z);
          // Meet the outer bearing at ±.056, not through its wall. The
          // existing axle stops at ±.066 before its blind seat at ±.069.
          rod(wheel,'wheel-through-hub',rimRadius,.117,steel,0,0,-sign*.0025,'z').geometry=hubStock;
          const bearing=rod(wheel,'wheel-inner-bearing',rimRadius,.028,steel,0,0,sign*.070,'z');
          bearing.geometry=bearingStock;bearing.rotation.x=sign*H;
          rod(wheel,'wheel-metal-centre',.055,.041,jade,0,0,sign*.093,'z');
          for(let i=0;i<4;i++){
            const a=i*TAU/4;rod(wheel,'small-wheel-support-rivet',.016,.015,brass,.074*Math.cos(a),.074*Math.sin(a),sign*.092,'z');
          }
          const r=ring(wheel,'annular-machining',.111,.011,steel,0,0,sign*.069);r.rotation.x=0;
        }
      }
      for(const [side,sign] of [['left',-1],['right',1]]){
        const bumper=group(cart,'cart-'+id+'-contact-'+side,sign*L,.362,0);
        // Only the pad reaches ±0.6 m. Trim sits behind the contact face,
        // never coplanar with it or crossing into the neighbouring car.
        const piece=block(bumper,'real-energy-model-end-pad',.064,.209,.622,rubber,-sign*.032,0,0);
        piece.geometry=endPad;
        if(sign===(id==='a'?1:-1)){
          piece.geometry=keep(endPad.clone());
          const {position,uv}=piece.geometry.attributes;
          for(let i=0;i<uv.count;i++)uv.setXY(i,.5-sign*position.getX(i),.5);
          contactPads.push(piece);
        }
        block(bumper,'embedded-contact-fascia',.050,.230,.664,trim,-sign*.054,0,0);
        block(bumper,'narrow-end-inlay',.015,.233,.671,bright,-sign*.046,0,0);
        bumper.userData={trueFaceX:sign*L,cart:id,notAnImpactForceProbe:true};
      }
      for(const side of [-1,1]){
        const index=mesh(cart,centreShoeGeo,[trim,bright,centreScribe],'cart-centre-index-'+id+(side<0?'-rear':'-front'));
        index.scale.z=side;
      }
      for(const z of [-1,1]){
        const n=plane(cart,'cart-engraved-identity-'+id,.424,.164,simple('#fff',{map:tex(318,123,(c,w,h)=>{
          c.fillStyle=texLook.dark;c.fillRect(0,0,w,h);
          c.fillStyle=texLook.pale;for(const x of [12,w-23])c.fillRect(x,17,11,h-34);
          text(c,texLook.name,w*.5,h*.54,135,'#ffffff',w*.61,cn);
        })}),0,.374,z*.374);
        n.geometry=identityBadgeGeo;n.material=[n.material,trim];
        if(z<0)n.rotation.y=PI;
      }
      const topLabel=plane(kg,'known-mass-engraving-'+id,.475,.283,simple('#fff',{map:massPane}),0,0,0);
      topLabel.rotation.x=-H;
      const slab=block(kg,'warm-adjustable-mass-plate',.522,1,.359,steel,0,0);slab.geometry=plate;
      const supports=block(kg,'mass-seat-insert',.608,.047,.437,trim,0,.511);
      const tilt=block(kg,'mass-clip-inlay',.371,.022,.069,brass,0,.543,-.221);
      const under=plane(cart,'mechanical-cart-underside',.552,.383,simple('#e2e7d7'),0,.169);under.rotation.x=H;
      let previous='';
      function setMass(m){
        if(m===previous)return;
        previous=m;
        // Grow from the actual seat; a fixed base left both plates floating.
        const h=.060+m*.077,base=supports.position.y+supports.scale.y*.5,y=base+h;
        slab.scale.y=h;slab.position.y=base+h*.5;topLabel.position.y=y+.001;
        const im=massPane.image,c=im.getContext('2d'),w=im.width,hi=im.height;
        c.fillStyle=texLook.paper;c.fillRect(0,0,w,hi);
        c.fillStyle=texLook.dark;c.fillRect(0,0,w*.36,hi);
        text(c,texLook.name,w*.18,hi*.53,126,'#fff',w*.33,cn);
        text(c,massFormat.format(m)+' kg',w*.68,hi*.53,78,texLook.dark,w*.59,mono);
        massPane.needsUpdate=true;kg.userData={selectedMassKg:m,doesNotAlterCartLength:true,notABlockWeightCalibration:true};
      }
      const marker=group(vectors,id+'-velocity-vector'),
        shaft=rod(marker,'velocity-shaft-'+id,.023,1,simple(texLook.arrow),0,0,0,'x'),
        point=mesh(marker,cone,shaft.material,'velocity-head-'+id);
      const cardMap=tex(496,172),
        sprite=put(plates,new T.Sprite(keep(new T.SpriteMaterial({map:cardMap,transparent:true,depthWrite:false,depthTest:false}))));
      sprite.name='motion-card-'+id;sprite.renderOrder=105;
      let oldKey=null;
      function label(q,terminal){
        const state=q.v===0?'0.00':Math.abs(q.v)<.01?(q.v>0?'+＜.01':'−＜.01'):(q.v>0?'+':'−')+reading(Math.abs(q.v),2);
        const key=[q.mass,state,terminal].join('|');
        if(oldKey!==key){
          oldKey=key;const im=cardMap.image,c=im.getContext('2d'),w=im.width,h=im.height;
          c.fillStyle='#f8f9ee';c.fillRect(0,0,w,h);c.strokeStyle='#96b0a4';c.lineWidth=4;c.strokeRect(3,3,w-6,h-6);
          c.fillStyle=texLook.paper;c.fillRect(9,9,102,h-18);
          text(c,texLook.name,60,86,74,texLook.dark,82,mono);
          text(c,reading(q.mass,2)+' kg',310,53,65,texLook.dark,320,mono);
          text(c,(terminal?'末帧速度 ':'速度 ')+state+' m/s',309,125,39,'#4d6f63',322);
          cardMap.needsUpdate=true;
        }
        sprite.userData={cart:id,mass:q.mass,velocity:q.v,terminalVectorInterpretation:terminal?'last-observation':'actual',velocityFormatted:state};
      }
      function apply(u,terminal,show,momentum=false){
        cart.position.x=u.x;setMass(u.mass);const vel=u.v;
        cart.userData={cartId:id,centerMeters:u.x,lengthMeters:L*2,massKg:u.mass,signedVelocity:vel,modelNoWheelInertia:true};
        for(const w of wheelPods)w.rotation.z=-u.x/WHEEL;
        const quantity=momentum?u.momentum:vel,
          len=Math.abs(quantity)*(momentum?MOMENTUM_GAIN:VECTOR_GAIN),d=Math.sign(quantity),
          visible=show&&d!==0&&len>0;
        marker.visible=visible;marker.position.x=u.x;
        if(visible){
          const h=Math.min(.158,len*.39),r=Math.min(.093,len*.27),shaftW=Math.min(.027,len*.17);
          shaft.scale.set(shaftW,Math.max(len-h,0),shaftW);shaft.position.x=d*(len-h)*.5;
          point.scale.set(r,h,r);point.position.x=d*(len-h*.5);
          point.rotation.z=-d*H;
        }
        marker.userData=momentum?{actualVelocity:vel,actualMomentum:u.momentum,momentumExact:u.momentumExact,
          direction:d,length:len,quantity:'momentum',unit:'kg·m/s',commonGain:MOMENTUM_GAIN,
          drawingShowsSpeedNotMomentum:false,visibleAccordingToCore:visible,falseZeroArrow:false}:
          {actualVelocity:vel,direction:d,length:len,drawingShowsSpeedNotMomentum:true,
          visibleAccordingToCore:visible,falseZeroArrow:false};
        label(u,terminal);
      }
      // Match the rendered opaque cart, including the chassis, open
      // underframe and wheels. Fixed rail solids occupy the same ray list
      // so a tray, marker or support in front still blocks the hidden car.
      // Separate nonphysical velocity graphics never become hit targets.
      cart.traverseVisible(o=>{
        if(o.isMesh&&!o.material.transparent){o.userData.cartId=id;blocker.push(o);}
      });
      cards[id]=sprite;cars[id]={cart,marker,apply};
    }
    // The physical mass plate and the classroom instrument use the same
    // three-decimal display rule, including exact half-thousandths.
    const massFormat=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false});
    function reading(x,k){return (Number.isFinite(x)?x:0).toFixed(k);}
    let disposed=false;
    const physicalParts=Object.freeze([...new Set([
      ...blocker.filter(m=>m.userData.cartId||m.parent===gauges||m.parent?.parent===gauges||m.name==='rounded-silver-running-rail'),
      contactLine,...Object.values(cars).flatMap(c=>c.marker.children)
    ])]);
    function applyFrame(q,{showVectors=true,vectorKind='velocity'}={}){
      if(disposed||q?.ok!==true||!q.carts?.a||!q.carts?.b)return false;
      if(!standalone&&(!Number.isFinite(q.time)||!['a','b'].every(id=>{
        const c=q.carts[id];return [c.x,c.mass,c.v,c.momentum].every(Number.isFinite)&&c.mass>0&&c.x>=-OBS&&c.x<=OBS;
      })))return false;
      const kind=vectorKind==='momentum'?'momentum':'velocity';
      for(const [id,obj] of Object.entries(cars))obj.apply(q.carts[id],q.ended===true,showVectors!==false,kind==='momentum');
      indicator.visible=q.touching===true;
      for(const pad of contactPads)pad.material=indicator.visible?witnessRubber:rubber;
      if(indicator.visible)indicator.position.x=(q.carts.a.x+q.carts.b.x)*.5;
      indicator.userData={touching:indicator.visible,observationalOnly:true,noForceEncoded:true};
      if(!standalone){rig.userData={virtual:true,physicalPositionsFromCore:true,time:q.time,phase:q.phase,noEndpointBounce:true,
        observedCollision:q.observedCollision===true,independentlyMovingCarts:true};rig.visible=true;}
      return true;
    }
    function layoutVectors(eye){
      if(disposed||!eye?.isCamera||rig.parent!==scene||!standalone&&!rig.visible)return false;
      eye.updateWorldMatrix(true,false);rig.updateWorldMatrix(true,false);
      const localView=new T.Matrix4().multiplyMatrices(eye.matrixWorldInverse,rig.matrixWorld);
      const lanes=vectorLanes(localView.elements);
      for(const [i,n] of [cars.a,cars.b].entries())n.marker.position.set(n.cart.position.x,...lanes[i]);
      return true;
    }
    // The original decorative studio shadow and camera-HUD sprites do
    // not cover the real gallery table. No geometry or ink is recreated.
    if(!standalone)shadow.visible=plates.visible=rig.visible=false;
    function dispose(){
      if(disposed)return false;disposed=true;
      rig.removeFromParent();plates.removeFromParent();
      assets.forEach(x=>x.dispose());assets.clear();return true;
    }
    return {assets,rail,gauges,rig,shadow,plates,cars,cards,blocker,indicator,contactLine,contactPads,witnessRubber,rubber,
      cartMount:carMount,vectors,physicalParts,applyFrame,layoutVectors,dispose};
  }
  function createApparatus({THREE:T,mount,makeCanvas,maxAnisotropy=1}={}){
    if(!T?.Group||!mount?.isObject3D||typeof makeCanvas!=='function')return null;
    // Assemble off the live scene, then attach exactly one complete model.
    // Never create a renderer, camera, canvas surface, animation loop or
    // observation authority here. Canvas creation here is solely texture ink.
    const carrier=new T.Group();carrier.name='collision mounted apparatus | uniform datum';
    const model=buildApparatus({THREE:T,mount:carrier,makeCanvas,maxAnisotropy});
    if(!model)return null;
    mount.add(carrier);
    const live=()=>carrier.parent===mount&&model.rig.parent===carrier;
    return Object.freeze({root:carrier,rig:model.rig,track:model.rail,gauges:model.gauges,cartMount:model.cartMount,
      carts:Object.freeze({a:model.cars.a.cart,b:model.cars.b.cart}),vectors:model.vectors,indicator:model.indicator,
      observationMeshes:model.physicalParts,
      applyFrame:(q,o)=>live()&&model.applyFrame(q,o),layoutVectors:eye=>live()&&model.layoutVectors(eye),
      dispose(){const result=model.dispose();carrier.removeFromParent();return result;}});
  }
  function create(canvas){
    const T=root.THREE,Orbit=root.BuoyancyOrbit;
    if(!T||!Orbit||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xf0f6ec,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const original=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 46% 35%,#fffdf0 0%,#f1f8ef 63%,#e5f1e9 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.024,133);
    const apparatus=buildApparatus({THREE:T,mount:scene,makeCanvas:()=>root.document.createElement('canvas'),
      maxAnisotropy:renderer.capabilities?.getMaxAnisotropy?.()||1,standalone:true});
    const {assets,rail,gauges,rig,shadow,plates,cars,cards,blocker,indicator,contactLine,contactPads,witnessRubber,rubber,physicalParts}=apparatus;
    let width=1,height=1,dpr=0,dead=false,q0=null,ready=false,aLeft=true,follow=null;
    const p=new T.Vector3(),s=new T.Vector3(),ray=new T.Raycaster(),uv=new T.Vector2();
    function stay(o,q){
      const c=o.camera??{},view=o.view??'orbit',aspect=width/height,focus=o.framing==='focus',origin=[0,.43,0];
      if(view==='top'){cam.position.set(0,34,0);cam.up.set(0,0,-1);}
      else if(view==='front'||view==='side'){
        const a=view==='side'?H:0;cam.position.set(34*Math.sin(a),origin[1],34*Math.cos(a));cam.up.set(0,1,0);
      }else{
        const g=Orbit.pose({azimuth:finite(c.azimuth,defaults.azimuth),elevation:finite(c.elevation,defaults.elevation)},origin,34);
        cam.position.set(...g.position);cam.up.set(...g.up);
      }
      cam.lookAt(...origin);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements,
        a=cars.a.cart.position.x,b=cars.b.cart.position.x,
        railStart=focus?Math.max(-TRACK-.028,Math.min(a,b)-L-.43):-TRACK-.028,
        railFinish=focus?Math.min(TRACK+.028,Math.max(a,b)+L+.43):TRACK+.028,
        bounds=[[railStart,railFinish,-.578,.133,-.883,.881]];
      const lanes=vectorLanes(m);
      for(const [i,n] of [cars.a,cars.b].entries()){
        const x=n.cart.position.x;
        n.marker.position.set(x,...lanes[i]);
        bounds.push([x-L-.013,x+L+.013,RAIL_TOP-.011,.862,-.56,.56]);
        if(n.marker.visible){
          const a=x+n.marker.userData.direction*n.marker.userData.length,y=n.marker.position.y,z=n.marker.position.z;
          bounds.push([Math.min(a,x)-.031,Math.max(a,x)+.034,y-.102,y+.101,z-.112,z+.111]);
        }
      }
      let L0=Infinity,R=-Infinity,B=Infinity,U=-Infinity;
      for(const [x0,x1,y0,y1,z0,z1] of bounds)for(const x of [x0,x1])for(const y of [y0,y1])for(const z of [z0,z1]){
        const u=m[0]*x+m[4]*y+m[8]*z+m[12],v=m[1]*x+m[5]*y+m[9]*z+m[13];
        L0=Math.min(L0,u);R=Math.max(R,u);B=Math.min(B,v);U=Math.max(U,v);
      }
      // The classroom controller has a responsive HTML instrument strip.
      // Standalone consumers retain the two native 3D cards.
      plates.visible=o.showCards!==false;
      const labelW=Math.min(width*.437,193),labelH=labelW*.343,underBand=plates.visible?labelH+18:0,
        ww=width*.925,hh=Math.max(height*.73,height-underBand-17),
        floor=focus?3.46/(2*aspect):.87,
        weight=Math.max((R-L0)*height/(2*ww),(U-B)*height/(2*hh),floor),
        zoom=clamp(finite(c.zoom,1),.63,2.52),
        safe=Math.max((R-L0)/(2*aspect*.952),(U-B)*height/(2*hh),floor),
        goal=focus?Math.max(safe,weight/zoom):Math.max(weight*.968,weight/zoom),
        aim=(L0+R)*.5,stamp=o.elapsedMs;
      let f=goal,x0=aim,pursuit=false;
      if(focus&&Number.isFinite(stamp)){
        const fixed=q.paramsExact??q.params??{},config=Object.keys(fixed).sort().map(k=>fixed[k]).join(':'),
          key=[view,c.azimuth,c.elevation,c.zoom,width,height,config].join('|'),
          dt=follow&&follow.key===key?stamp-follow.stamp:NaN,
          runningDelta=follow?q.time-follow.qTime:NaN;
        if(dt>0&&dt<220&&runningDelta>=0&&runningDelta<.27){
          const a=1-Math.exp(-dt/116);
          f=Math.max(safe,follow.span+(goal-follow.span)*a);
          const half=f*aspect*.952;
          x0=clamp(follow.x+(aim-follow.x)*a,R-half,L0+half);
          pursuit=true;
        }
        follow={key,stamp,qTime:q.time,x:x0,span:f};
      }else follow=null;
      const y0=(B+U)*.5-underBand*f/height;
      if(!Number.isFinite(f)||f<=0)return false;
      scene.userData.framing=focus?'focus':'track';
      scene.userData.cameraFollowSmoothing=pursuit;
      scene.userData.focusRailWindow=[railStart,railFinish];
      scene.userData.allObservedGeometryOnOneScale=true;
      s.set(m[0]*x0+m[1]*y0,m[4]*x0+m[5]*y0,m[8]*x0+m[9]*y0);cam.position.add(s);cam.updateMatrixWorld(true);
      cam.top=f;cam.bottom=-f;cam.right=f*aspect;cam.left=-cam.right;cam.updateProjectionMatrix();
      cam.getWorldDirection(p);shadow.visible=p.y<-.038;
      const pix=2*f/height,ax=cars.a.cart.position.x,bx=cars.b.cart.position.x,sep=(bx-ax)*m[0]/pix;
      if(Math.abs(sep)>12)aLeft=sep>0;
      const spread=Math.min(width*.5-labelW*.5-9,Math.max(labelW*.55,Math.abs(sep)*.44));
      for(const [id,item] of Object.entries(cards)){
        const left=(id==='a')===aLeft;
        p.set((left?-spread:spread)*pix,-f+(labelH*.54+8)*pix,-10).applyMatrix4(cam.matrixWorld);
        item.position.copy(p);item.scale.set(labelW*pix,labelH*pix,1);
        item.userData.screenSide=left?'left':'right';
      }
      return true;
    }
    let gapReceipt=null,vectorReceipt=null;
    const sameGapBox=(a,b)=>a&&b&&['left','top','width','height'].every(k=>Number.isFinite(a[k])&&a[k]===b[k]);
    function gapBuffer(gl){
      if(!gl||gl.canvas!==canvas||gl.isContextLost?.()!==false)return null;
      const a=[canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight];
      return a.every(x=>Number.isFinite(x)&&x>1)?a:null;
    }
    // A scene-level frame counter alone does not establish that both
    // physical carts and their measurement surfaces actually submitted.
    // Reuse the exact original ordered collection from the model.
    const authored=new Map(physicalParts.map(m=>{
      const g=m.geometry,p=g.attributes.position,i=g.index;
      return [m,{g,p,i,pArray:p.array,iArray:i?.array,pVersion:p.version,iVersion:i?.version,
        count:i?.count??p.count,groups:g.groups.map(x=>[x,x.start,x.count,x.materialIndex])}];
    }));
    const sameGeometry=(m,a)=>m.geometry===a.g&&a.g.attributes.position===a.p&&a.g.index===a.i&&
      a.p.array===a.pArray&&a.i?.array===a.iArray&&a.p.version===a.pVersion&&a.i?.version===a.iVersion&&
      (a.i?.count??a.p.count)===a.count&&a.g.drawRange.start===0&&a.g.drawRange.count>=a.count&&
      a.g.groups.length===a.groups.length&&a.groups.every(([g,s,c,i],k)=>a.g.groups[k]===g&&g.start===s&&g.count===c&&g.materialIndex===i);
    function fullDrawSurface(gl,buffer){
      try{
        if(!buffer||renderer.domElement!==canvas||renderer.getContext?.()!==gl||renderer.getRenderTarget?.()!==null||
           gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||gl.isContextLost?.()!==false||
           gl.isEnabled(gl.SCISSOR_TEST))return false;
        const v=gl.getParameter(gl.VIEWPORT),c=gl.getParameter(gl.COLOR_WRITEMASK);
        return v?.length===4&&v[0]===0&&v[1]===0&&v[2]===buffer[2]&&v[3]===buffer[3]&&
          c?.length===4&&Array.from(c).every(x=>x===true);
      }catch(_){return false;}
    }
    function drawPhysicalFrame(gl,buffer,before){
      const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)),
        pose=cam.matrixWorld.clone(),projection=cam.projectionMatrix.clone(),expected=new Map(),finished=new Set();
      const visible=m=>{for(let n=m;n;n=n.parent){if(!n.visible)return false;if(n===scene)return true;}return false;};
      let required=0,bad=false;
      for(const m of physicalParts){
        if(!visible(m)||!cam.layers.test(m.layers)||(m.frustumCulled&&!frustum.intersectsObject(m)))continue;
        const fixed=authored.get(m),parts=new Map(),matrix=m.matrixWorld.clone();
        if(!sameGeometry(m,fixed))bad=true;
        const groups=Array.isArray(m.material)?m.geometry.groups:[null];
        for(const group of groups){
          const material=group?m.material[group.materialIndex]:m.material,start=group?.start??0,count=group?.count??fixed.count;
          if(!material?.visible||!material.colorWrite||material.transparent||material.opacity!==1||
             !Number.isSafeInteger(start)||!Number.isSafeInteger(count)||count<3||count%3||start+count>fixed.count)bad=true;
          parts.set(group,{mesh:m,fixed,material,matrix,start,count,group});required++;
        }
        expected.set(m,parts);
      }
      for(const id of ['a','b'])if(![...expected.keys()].some(m=>m.name==='car-'+id+'-body'))bad=true;
      if(![...expected.keys()].some(m=>m.name==='front-track-absolute-scale'||m.name==='horizontal-track-absolute-scale'))bad=true;
      const entries=[];
      let active=null;
      const frameInfo=()=>renderer.info?.render,geometryOK=a=>sameGeometry(a.mesh,a.fixed)&&a.mesh.matrixWorld.equals(a.matrix)&&
        (a.group?a.mesh.material[a.group.materialIndex]:a.mesh.material)===a.material&&
        a.material.visible&&a.material.colorWrite&&!a.material.transparent&&a.material.opacity===1;
      const sceneOK=()=>cam.matrixWorld.equals(pose)&&cam.projectionMatrix.equals(projection)&&
        frameInfo()?.frame===before+1&&fullDrawSurface(gl,buffer);
      function borrow(o,k,make){
        const own=Object.getOwnPropertyDescriptor(o,k),original=o[k];
        if(typeof original!=='function'||(own&&!('value' in own)))throw Error('draw observer unavailable');
        const wrap=make(original),desc=own?{...own,value:wrap}:{value:wrap,writable:true,configurable:true};
        if(!Reflect.defineProperty(o,k,desc))throw Error('draw observer unavailable');
        entries.push({o,k,own,wrap});
        if(o[k]!==wrap)throw Error('draw observer unavailable');
      }
      function restore(){
        for(const {o,k,own,wrap} of entries.reverse()){
          if(o[k]!==wrap)bad=true;
          if(!(own?Reflect.defineProperty(o,k,own):Reflect.deleteProperty(o,k)))bad=true;
        }
      }
      try{
        for(const name of ['drawArrays','drawElements'])borrow(gl,name,original=>function(...args){
          const a=active;if(a){
            a.calls++;
            const t=a.part,idx=t.fixed.i,type=idx&&({1:gl.UNSIGNED_BYTE,2:gl.UNSIGNED_SHORT,4:gl.UNSIGNED_INT}[idx.array.BYTES_PER_ELEMENT]);
            if(this!==gl||!sceneOK()||!geometryOK(t)||args[0]!==gl.TRIANGLES||
              (idx?name!=='drawElements'||args.length!==4||args[1]!==t.count||type===undefined||args[2]!==type||args[3]!==t.start*idx.array.BYTES_PER_ELEMENT:
               name!=='drawArrays'||args.length!==3||args[1]!==t.start||args[2]!==t.count))bad=true;
          }
          const v=Reflect.apply(original,this,args);if(a)a.completed++;return v;
        });
        borrow(renderer,'renderBufferDirect',original=>function(c,s,g,m,object,group){
          const parts=expected.get(object);
          if(!parts)return Reflect.apply(original,this,arguments);
          const a=parts.get(group??null),entry=frameInfo(),count=entry?.triangles,calls=entry?.calls;
          if(!a||finished.has(a)||active||this!==renderer||c!==cam||s!==scene||g!==a.fixed.g||m!==a.material||
             !sceneOK()||!geometryOK(a)||!Number.isFinite(count)||!Number.isFinite(calls)){
            bad=true;return Reflect.apply(original,this,arguments);
          }
          const token={part:a,calls:0,completed:0};active=token;
          try{return Reflect.apply(original,this,arguments);}
          finally{
            active=null;const after=frameInfo();
            if(token.calls!==1||token.completed!==1||!sceneOK()||!geometryOK(a)||after?.calls!==calls+1||
               after?.triangles!==count+a.count/3)bad=true;
            else finished.add(a);
          }
        });
      }catch(_){restore();renderer.render(scene,cam);return null;}
      try{renderer.render(scene,cam);}finally{restore();}
      if(bad||finished.size!==required||!sceneOK())return null;
      return {parts:[...finished],frame:before+1};
    }
    function render(o={}){
      gapReceipt=vectorReceipt=null;
      const q=o.solution??o.snapshot??o.model;
      if(dead||q?.ok!==true||!q.carts?.a||!q.carts?.b)return false;
      const w=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,h=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,
        d=Math.min(root.devicePixelRatio||1,w>=860?1.46:1.67);
      if(w!==width||h!==height||d!==dpr){width=w;height=h;dpr=d;renderer.setPixelRatio(d);renderer.setSize(w,h,false);}
      const kind=o.vectorKind==='momentum'?'momentum':'velocity';
      q0=q;apparatus.applyFrame(q,{showVectors:o.showVectors!==false,vectorKind:kind});
      scene.userData={virtual:true,physicalPositionsFromCore:true,time:q.time,phase:q.phase,noEndpointBounce:true,
        observedCollision:q.observedCollision===true,independentlyMovingCarts:true};
      if(!stay(o,q))return false;
      scene.updateMatrixWorld(true);ready=true;
      const gapMode=o.view==='front'&&o.framing==='track'&&q.timeExact==='0',
        rect=canvas.getBoundingClientRect?.(),gl=renderer.getContext?.(),
        before=renderer.info?.render?.frame,buffer=gapBuffer(gl);
      const proof=drawPhysicalFrame(gl,buffer,before);
      const now=renderer.info?.render,after=gapBuffer(gl);
      if(rect&&rect.width>1&&rect.height>1&&sameGapBox(rect,canvas.getBoundingClientRect?.())&&
        !canvas.hidden&&!root.document?.hidden&&gl===renderer.getContext?.()&&buffer&&after&&buffer.every((v,i)=>after[i]===v)&&
        Number.isFinite(before)&&now?.frame>before&&now.triangles>0&&proof?.frame===now.frame){
        vectorReceipt={q,kind,rect:{left:rect.left,top:rect.top,width:rect.width,height:rect.height},gl,buffer,
          matrix:cam.matrixWorld.clone(),projection:cam.projectionMatrix.clone(),proof};
        if(gapMode)gapReceipt=vectorReceipt;
      }
      return true;
    }
    function pick(clientX,clientY){
      if(dead||!ready||!Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
      const r=canvas.getBoundingClientRect?.()??{left:0,top:0,width,height},
        x=clientX-r.left,y=clientY-r.top;
      if(!r.width||!r.height||x<0||x>r.width||y<0||y>r.height)return null;
      uv.set(2*x/r.width-1,1-2*y/r.height);ray.setFromCamera(uv,cam);
      const q=ray.intersectObjects(blocker,false)[0];
      return q?.object?.userData?.cartId??null;
    }
    function observationPresented(solution,kind){
      const z=vectorReceipt,buffer=gapBuffer(z?.gl),r=canvas.getBoundingClientRect?.(),info=renderer.info?.render;
      // A pure client-coordinate scroll moves the same submitted image. It
      // does not change its size, camera or underlying actual buffer.
      return !!z&&z.q===solution&&z.kind===kind&&!dead&&ready&&!canvas.hidden&&!root.document?.hidden&&
        r&&Number.isFinite(r.left)&&Number.isFinite(r.top)&&r.width===z.rect.width&&r.height===z.rect.height&&
        z.gl===renderer.getContext?.()&&buffer&&buffer.every((v,i)=>v===z.buffer[i])&&z.proof.frame===info?.frame&&
        info.triangles>0&&cam.matrixWorld.equals(z.matrix)&&cam.projectionMatrix.equals(z.projection)&&fullDrawSurface(z.gl,buffer)&&
        z.proof.parts.every(a=>{
          for(let n=a.mesh;n;n=n.parent)if(!n.visible)return false;
          return sameGeometry(a.mesh,a.fixed)&&a.mesh.matrixWorld.equals(a.matrix)&&
            (a.group?a.mesh.material[a.group.materialIndex]:a.mesh.material)===a.material&&
            a.material.visible&&a.material.colorWrite&&!a.material.transparent&&a.material.opacity===1;
        });
    }
    function vectorPresented(solution,kind){
      const z=vectorReceipt,buffer=gapBuffer(z?.gl);
      return observationPresented(solution,kind)&&!!z&&z.q===solution&&z.kind===kind&&!dead&&ready&&!canvas.hidden&&!root.document?.hidden&&
        sameGapBox(z.rect,canvas.getBoundingClientRect?.())&&z.gl===renderer.getContext?.()&&buffer&&
        buffer.every((v,i)=>v===z.buffer[i])&&cam.matrixWorld.equals(z.matrix)&&cam.projectionMatrix.equals(z.projection);
    }
    function gapGrip(solution,x,y){
      const g=gapReceipt;
      const valid=next=>{
        const z=gapReceipt,box=canvas.getBoundingClientRect?.(),buffer=gapBuffer(z?.gl);
        return !!z&&observationPresented(next,z.kind)&&z.q===next&&next?.timeExact==='0'&&!dead&&ready&&!canvas.hidden&&!root.document?.hidden&&
          sameGapBox(g?.rect,box)&&sameGapBox(z.rect,box)&&g.kind===z.kind&&g.gl===z.gl&&z.gl===renderer.getContext?.()&&buffer&&
          buffer.every((v,i)=>v===z.buffer[i])&&z.matrix.equals(g.matrix)&&z.projection.equals(g.projection)&&
          cam.matrixWorld.equals(z.matrix)&&cam.projectionMatrix.equals(z.projection);
      };
      if(!g||!valid(solution))return null;
      const id=pick(x,y);if(!id||!cars[id])return null;
      const pos=cars[id].cart.position.x,a0=new T.Vector3(pos,.361,0).project(cam),a1=new T.Vector3(pos+1,.361,0).project(cam),
        dx=(a1.x-a0.x)*g.rect.width*.5,dy=(a0.y-a1.y)*g.rect.height*.5,norm=Math.hypot(dx,dy);
      if(!Number.isFinite(norm)||norm<12)return null;
      return {id,dx,dy,norm,valid};
    }
    function project(id){
      if(dead||!ready)return null;
      if(id==='contact'){if(!indicator.visible)return null;p.set(indicator.position.x,.35,0);}
      else if(cars[id])p.set(cars[id].cart.position.x,.361,0);
      else return null;
      const rect=canvas.getBoundingClientRect?.()??{left:0,top:0,width,height};
      p.project(cam);const x=rect.left+(p.x+1)*rect.width*.5,y=rect.top+(1-p.y)*rect.height*.5;
      return {x,y,visible:Math.abs(p.x)<=1&&Math.abs(p.y)<=1&&Math.abs(p.z)<=1,selectable:pick(x,y)===id};
    }
    function destroy(){if(dead)return;dead=true;scene.clear();assets.forEach(x=>x.dispose());assets.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=original??'';}
    return Object.freeze({render,pick,project,gapGrip,vectorPresented,observationPresented,destroy});
  }
  return Object.freeze({create,createApparatus,vectorLanes,defaults,observedEnd:OBS,physicalRailEnd:TRACK,cartLength:L*2});
});
