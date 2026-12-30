/* Virtual shared-temperature manifold and two real metal rails. Colors describe Core temperatures only. */
(function(root,build){
  if(typeof module==='object'&&module.exports)module.exports=build(root);
  else root.HeatRailStage=build(root);
})(typeof globalThis==='object'?globalThis:this,function(root){
  'use strict';
  const FRONT_VIEW=Object.freeze({yaw:-.25,pitch:.49,zoom:1});
  const SCALE=50, WINDOW_M=.22, LENGTH=WINDOW_M*SCALE, RAIL_Y=1.70, RAIL_H=.398, RAIL_D=1.26, BAY_Z=1.57;
  const font='ui-sans-serif,system-ui,"Noto Sans SC","Microsoft YaHei",sans-serif';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const finite=(n,f)=>Number.isFinite(n)?n:f;
  const phase=n=>((n+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
  function buildApparatus(opts={}){
    const T=opts.THREE||root.THREE,positions=opts.positions||root.HeatRailCore?.POSITIONS;
    if(!T?.Group||positions?.[0]!==0||positions.at(-1)!==WINDOW_M)return null;
    const COUNT=positions.length,doc=opts.document||root.document;
    const bag=new Set(),shapes=new Map();
    const localStudio=T.REVISION==='160'&&!!T.DataTexture,lcdFaces=new Set();
    const place=(o,v)=>{if(v)o.position.set(...v);return o;};
    const G=(name,p,v)=>{const o=place(new T.Group(),v);o.name=name;p.add(o);return o;};
    const M=(c,a={})=>{const m=new T.MeshStandardMaterial({color:c,roughness:.43,metalness:.18,...a});bag.add(m);return m;};
    const mesh=(name,p,g,m,v)=>{const o=place(new T.Mesh(g,m),v);o.name=name;p.add(o);bag.add(g);return o;};
    function rounded(w,h,d,r){
      const k=[w,h,d,r].join('|');if(shapes.has(k))return shapes.get(k);
      const b=Math.min(d*.22,r*.26,h*.17),x=w/2-b,y=h/2-b,rr=Math.min(r-b,x*.92,y*.92),s=new T.Shape();
      s.moveTo(-x+rr,-y);s.lineTo(x-rr,-y);s.quadraticCurveTo(x,-y,x,-y+rr);s.lineTo(x,y-rr);s.quadraticCurveTo(x,y,x-rr,y);
      s.lineTo(-x+rr,y);s.quadraticCurveTo(-x,y,-x,y-rr);s.lineTo(-x,-y+rr);s.quadraticCurveTo(-x,-y,-x+rr,-y);
      const g=new T.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,
        bevelSegments:2,curveSegments:7,steps:1});
      g.translate(0,0,-(d-2*b)*.5);shapes.set(k,g);return g;
    }
    const B=(n,p,w,h,d,r,m,...v)=>mesh(n,p,rounded(w,h,d,r),m,v);
    const C=(n,p,r,h,m,v,s=28)=>mesh(n,p,new T.CylinderGeometry(r,r,h,s),m,v);
    const ivory=M(0xe3e8ec,{roughness:.34,metalness:.01}),
      pewter=M(0xbcc9d1,{roughness:.32,metalness:.87}),
      brass=M(0xe3ab5e,{roughness:.28,metalness:.91}),
      dark=M(0x233c50,{roughness:.39,metalness:.02}),
      teal=M(0x0a746e,{roughness:.32,metalness:.04}),
      sideSlate=M(0x375777,{roughness:.37,metalness:.04}),
      bronze=M(0xc67848,{roughness:.28,metalness:.91}),
      warmShell=M(0xc2d0d9,{roughness:.26,metalness:.01}),
      rubber=M(0x303941,{roughness:.76,metalness:0}),
      capMask=M(0x546272,{roughness:.37,metalness:.66});
    const metals=Object.freeze({
      copper:M(0xea9460,{roughness:.25,metalness:.96}),
      steel:M(0x91a6b8,{roughness:.28,metalness:.96}),
      aluminum:M(0xd6e2eb,{roughness:.39,metalness:.94})
    });
    // Linear, tileable brushed finish. Keep all thermal false colour on
    // its existing unlit, calibrated surfaces. No per-frame texture baking.
    const brushed=[pewter,brass,bronze,...Object.values(metals)];
    if(T.DataTexture){
      const data=new Uint8Array(128*128*4);
      let seed=8513;
      const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296);
      for(let y=0;y<128;y++){
        const cut=rand();
        for(let x=0;x<128;x++){
          const k=(y*128+x)*4,v=197+33*cut+24*rand();
          data[k]=data[k+1]=data[k+2]=v;data[k+3]=255;
        }
      }
      const tex=new T.DataTexture(data,128,128);
      tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;
      tex.minFilter=T.LinearMipmapLinearFilter;tex.repeat.set(1,2);tex.needsUpdate=true;bag.add(tex);
      for(const m of brushed)m.map=tex;
    }
    const rig=new T.Group();rig.name='heat-rail-rig';
    const base=G('heat-rail-open-bench',rig);
    for(const z of [-2.65,2.65]){
      B('heat-rail-bench-outer-longrail',base,14.12,.296,.338,.143,ivory,4.57,.172,z);
      B('heat-rail-bench-inlaid-edge',base,13.68,.042,.045,.019,brass,4.57,.233,z+(z>0?.171:-.171));
    }
    for(const x of [-2.35,1.25,9.47,11.29]){
      B('heat-rail-bench-open-brace',base,.351,.274,5.27,.129,pewter,x,.167,0);
      for(const z of [-2.39,2.39]){
        B('heat-rail-bench-rubber-foot',base,.492,.244,.432,.113,rubber,x,-.067,z);
        C('heat-rail-bench-fastener',base,.062,.031,brass,[x,.3175,z],17);
      }
    }
    B('heat-rail-manifold-base-saddle',base,.560,.336,5.30,.094,pewter,-1.28,.177,0);
    const manifold=G('heat-rail-common-manifold',rig);
    manifold.userData.axisWorldX=0;
    B('heat-rail-manifold-foot',manifold,2.30,.294,5.44,.132,ivory,-1.22,.487,0);
    for(const z of [-1.78,1.78]){
      B('heat-rail-manifold-lift',manifold,.52,.481,.65,.18,pewter,-1.28,.819,z);
    }
    const jacket=B('heat-rail-manifold-ceramic-jacket',manifold,2.59,1.85,5.73,.240,warmShell,-1.326,1.758,0);
    B('heat-rail-isothermal-contact-face',manifold,.181,1.55,5.52,.079,bronze,-.0905,1.876,0);
    for(const z of [-2.41,2.41]){
      B('heat-rail-source-source-clamp',manifold,.303,1.901,.282,.124,capMask,-1.97,1.752,z);
      for(const x of [-1.932,-.77])C('heat-rail-source-cap-pins',manifold,.097,.031,pewter,[x,2.696,z],20);
    }
    B('heat-rail-source-badge-rest',manifold,1.724,.120,2.09,.055,ivory,-1.27,2.706,.30);

    // Passive fittings only. Batch by finish, under the static frame, never
    // under an input mesh. Existing moving and contact solids stay intact.
    function fitHardware(){
      const batches=new Map(),parts=new Map(),P=new T.Vector3(),N=new T.Vector3(),Z=new T.Vector3(0,0,1);
      const coat=M(0x435569,{metalness:.08,roughness:.32}),black=M(0x101a23,{metalness:.06,roughness:.76});
      const face={top:[0,1,0],bottom:[0,-1,0],left:[-1,0,0],rear:[0,0,-1],front:[0,0,1]};
      const cached=(id,builder)=>{
        if(!parts.has(id))parts.set(id,builder());
        return parts.get(id);
      };
      function fit(g,mat,x,y,z,side='front',scale=1){
        if(!batches.has(mat))batches.set(mat,{pos:[],normal:[],uv:[],index:[]});
        const b=batches.get(mat),base=b.pos.length/3,attr=g.attributes;
        const rot=new T.Quaternion().setFromUnitVectors(Z,new T.Vector3(...face[side]));
        for(let i=0;i<attr.position.count;i++){
          P.fromBufferAttribute(attr.position,i).applyQuaternion(rot).multiplyScalar(scale);
          N.fromBufferAttribute(attr.normal,i).applyQuaternion(rot);
          b.pos.push(x+P.x,y+P.y,z+P.z);b.normal.push(N.x,N.y,N.z);b.uv.push(x+P.x+P.z,y+P.y+.25*P.z);
        }
        for(let i=0;i<(g.index?.count??attr.position.count);i++)b.index.push(base+(g.index?g.index.getX(i):i));
      }
      // The socket is a real recess. Twelve perimeter points transition
      // onto six flats. Its dark bed sits below the brushed metal rim.
      function turned(profile){
        const p=[],indices=[],count=12;
        profile.forEach(([radius,z,hex],j)=>{
          for(let i=0;i<count;i++){
            const a=i*2*Math.PI/count,r=radius*(hex&&i%2 ? .8660254 : 1);
            p.push(r*Math.cos(a),r*Math.sin(a),z);
            const k=i+j*count,l=(i+1)%count+j*count;
            if(j)indices.push(k-count,l-count,l);
            if(j&&radius)indices.push(k-count,l,k);
          }
        });
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals();return g;
      }
      const socket=turned([[1,-.07],[1,.16],[.82,.31],[.41,.31,1],[.41,.05,1]]);
      const ring=turned([[1.24,-.04],[1.20,.11],[0,.08]]);
      function fastener(x,y,z,side,r){
        fit(ring,black,x,y,z,side,r);fit(socket,pewter,x,y,z,side,r);
      }
      // Extruded sheet stock with bevels and open ventilation slots.
      const inset=(shape,x,y,w,h,r)=>{
        const X=x+w,Y=y+h;
        shape.moveTo(x+r,y);shape.lineTo(X-r,y);shape.quadraticCurveTo(X,y,X,y+r);
        shape.lineTo(X,Y-r);shape.quadraticCurveTo(X,Y,X-r,Y);
        shape.lineTo(x+r,Y);shape.quadraticCurveTo(x,Y,x,Y-r);
        shape.lineTo(x,y+r);shape.quadraticCurveTo(x,y,x+r,y);return shape;
      };
      function panel(w,h,d,r,slots=0){
        return cached([w,h,d,r,slots].join('/'),()=>{
          const plate=inset(new T.Shape(),-w/2,-h/2,w,h,r);
          const pitch=(w-.88)/(slots||1);
          for(let i=0;i<slots;i++){
            const dx=(i-(slots-1)/2)*pitch;
            plate.holes.push(inset(new T.Path(),dx-.05,-h*.29,.10,h*.58,.045));
          }
          const bevel=Math.min(d*.24,.012);
          return new T.ExtrudeGeometry(plate,{depth:d,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:slots?2:1});
        });
      }
      fit(panel(4.82,1.19,.021,.095),black,-2.623,1.718,0,'left');
      fit(panel(4.73,1.10,.049,.075,18),coat,-2.65,1.718,0,'left');
      for(const y of [1.394,2.042])for(const z of [-2.13,2.13])fastener(-2.709,y,z,'left',.081);
      fit(panel(1.93,1.22,.026,.12),black,-1.33,1.728,-2.864,'rear');
      fit(panel(1.84,1.13,.045,.085,6),coat,-1.33,1.728,-2.897,'rear');
      for(const x of [-2.05,-.61])for(const y of [1.36,2.10])fastener(x,y,-2.952,'rear',.068);
      fit(panel(.166,1.22,.035,.036),coat,-2.314,1.758,2.864);
      for(const y of [1.284,2.232])fastener(-2.314,y,2.905,'front',.052);
      fit(panel(4.90,.06,.018,.02),coat,-2.624,2.426,0,'left');
      for(const x of [-1.932,-.77])for(const z of [-2.41,2.41])fastener(x,2.711,z,'top',.102);
      fit(panel(1.91,2.26,.050,.10),dark,-1.27,2.680,.30,'top');
      for(const side of [-1,1]){
        const z=side*2.65,axis=side>0?'front':'rear';
        fit(panel(13.65,.079,.022,.025),dark,4.57,.133,z+side*.165,axis);
        fit(panel(13.60,.094,.014,.019),coat,4.57,.315,z,'top');
        for(const x of [-2.35,1.25,9.47,11.29]){
          fastener(x,.333,side*2.39,'top',.069);
          fastener(x,.328,z,'top',.088);
        }
        for(const x of [1.26,9.49]){
          fit(panel(.501,.887,.086,.061),dark,x,.647,side*BAY_Z,'top');
          fit(panel(.409,.742,.059,.060),brass,x,1.295,side*BAY_Z,'top');
        }
        // Bottom retainers and captive screws lie above the rubber soles.
        for(const x of [-2.35,-1.28,1.25,9.47,11.29])fastener(x,x===-1.28?.006:.028,side*1.62,'bottom',.095);
        fit(panel(.485,4.24,.049,.065),coat,-1.22+side*.712,.342,0,'bottom');
        for(const z of [-1.86,1.86])fastener(-1.22+side*.712,.285,z,'bottom',.087);
      }
      for(const x of [-2.35,1.25,9.47,11.29]){
        fit(panel(.093,4.16,.012,.024),coat,x,.303,0,'top');
        for(const z of [-2.39,2.39])for(const dz of [-.11,0,.11])
          fit(cached('tread',()=>new T.BoxGeometry(.367,.053,.013)),black,x,-.192,z+dz,'bottom');
      }
      for(const [mat,b] of batches){
        const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.pos,3));
        g.setAttribute('normal',new T.Float32BufferAttribute(b.normal,3));g.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));g.setIndex(b.index);
        mesh('heat-rail | stationary fittings',base,g,mat);
      }
      for(const g of [...parts.values(),socket,ring])g.dispose();
    }
    fitHardware();

    // These local canvases are sources for texture transfers. The optical
    // gate also reads their actual pixels after the first staged frame.
    function print(name,p,w,h,pixx,pixy,v,angle,existing=null,geometry=null){
      let c,tex;
      if(!existing){
        const surface=doc?.createElement?.('canvas');
        if(surface){
          surface.width=pixx;surface.height=pixy;c=surface.getContext('2d',{willReadFrequently:true});
          if(c){tex=new T.CanvasTexture(surface);tex.colorSpace=T.SRGBColorSpace;bag.add(tex);}
        }
      }else {tex=existing.tex;c=existing.ctx;}
      const glass=localStudio&&tex&&(/-lcd$/.test(name)||name.startsWith('heat-rail-probe-readout-')||name==='heat-rail-manifold-readout');
      // The optical near view samples material.map.image. Use the real
      // displayed LCD map for both its emissive digits and the ink test.
      const m=glass
        ? new T.MeshStandardMaterial({map:tex,color:0x151515,metalness:0,roughness:.23})
        : new T.MeshBasicMaterial({map:tex||null,color:tex?0xffffff:0x9aaa97,toneMapped:false});
      if(glass)lcdFaces.add(m);
      bag.add(m);
      const o=mesh(name,p,geometry||new T.PlaneGeometry(w,h),m,v);
      if(angle)o.rotation.set(...angle);
      return {node:o,tex,ctx:c,stamp:null};
    }
    // UVs on the original solids, to preserve every rear-face and dial hit.
    // The first texel is unprinted white for the edge and opposite face.
    function screenPrint(o,width,height,front,draw){
      const c=doc?.createElement?.('canvas');if(!c)return;
      c.width=384;c.height=Math.round(384*height/width);
      const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx?.createLinearGradient||!ctx?.createRadialGradient)return;
      ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
      draw(ctx,c.width,c.height);
      ctx.fillStyle='#fff';ctx.fillRect(0,0,12,12);
      const g=o.geometry.clone(),a=g.attributes;
      for(let i=0;i<a.position.count;i++){
        if(a.normal.getZ(i)*front>.94)a.uv.setXY(i,.5+front*a.position.getX(i)/width,.5+a.position.getY(i)/height);
        else a.uv.setXY(i,.012,.98);
      }
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
      o.geometry=g;o.material=o.material.clone();o.material.map=tex;
      for(const item of [g,tex,o.material])bag.add(item);
    }
    function turnMark(c,w,h){
      c.fillStyle='#c2cdd7';c.fillRect(27,28,w-54,h-56);
      c.fillStyle='#ebf2fa';c.fillRect(31,32,w-62,h-64);
      c.beginPath();c.arc(w/2,h/2,47,.15*Math.PI,1.81*Math.PI);c.strokeStyle='#35506a';c.lineWidth=9;c.stroke();
      c.beginPath();c.moveTo(246,95);c.lineTo(208,76);c.lineTo(248,54);c.closePath();c.fillStyle='#35506a';c.fill();
      c.fillRect(59,87,45,5);c.fillRect(59,103,45,5);c.fillRect(280,87,45,5);c.fillRect(280,103,45,5);
    }
    function knobFace(c,w,h){
      const g=c.createLinearGradient(0,0,w,h);
      g.addColorStop(0,'#939eac');g.addColorStop(.51,'#edf6fa');g.addColorStop(1,'#647680');
      c.fillStyle=g;c.fillRect(0,0,w,h);
      c.strokeStyle='#64707e';c.lineWidth=6;
      c.beginPath();c.arc(w/2,h/2,165,0,2*Math.PI);c.stroke();
      c.strokeStyle='#ffffff';c.lineWidth=2;
      c.beginPath();c.arc(w/2,h/2,157,0,2*Math.PI);c.stroke();
    }
    function display(c,w,h){
      const g=c.createLinearGradient(0,0,w*.16,h);
      g.addColorStop(0,'#091c2b');g.addColorStop(.36,'#183444');g.addColorStop(1,'#0b2131');
      c.fillStyle=g;c.fillRect(0,0,w,h);c.strokeStyle='#071520';c.lineWidth=6;c.strokeRect(0,0,w,h);
    }
    function dialSeat(c,w,h){
      // Soft occlusion from the actual raised dial. Use its existing centre
      // and radius on the jacket, with no new plate in the pick path.
      const x=w*(.5+.20/2.59),y=h*.5,r=.93*w/2.59;
      const g=c.createRadialGradient(x,y,r*.93,x+6,y+7,r*1.18);
      g.addColorStop(0,'#697784');g.addColorStop(.42,'#d5dde3');g.addColorStop(1,'#fff');
      c.fillStyle=g;c.fillRect(0,0,w,h);
    }
    function write(c,s,x,y,size,col,weight=800,align='left',max){
      // Static classroom fonts and older Canvas/Skia parsers accept the standard
      // CSS hundreds reliably. Never let '850 62px' become an 850px glyph.
      const wt=Math.max(100,Math.min(900,Math.round(weight/100)*100));
      // The physical bath and clock faces still need their Chinese status
      // letters when a native Canvas does not resolve a generic UI family.
      // Retain the exact Latin/numeric face for every other inscription.
      const family=/[\u3400-\u9fff]/.test(s)?'"Noto Sans CJK SC","Microsoft YaHei","PingFang SC","Noto Sans SC","Noto Sans CJK JP",sans-serif':font;
      c.textBaseline='alphabetic';c.textAlign=align;c.fillStyle=col;c.font=wt+' '+size+'px '+family;
      if(max)c.fillText(s,x,y,max);else c.fillText(s,x,y);
    }
    const bathBadge=print('heat-rail-manifold-readout',manifold,1.68,1.95,336,390,[-1.27,2.772,.30],[-Math.PI/2,0,0]);
    function bathPaint(deg){
      manifold.userData.bathC=deg;bathBadge.node.userData.bathC=deg;
      if(bathBadge.stamp===deg)return;bathBadge.stamp=deg;
      const c=bathBadge.ctx;if(!c)return;
      display(c,336,390);
      c.fillStyle='#ef9958';c.fillRect(22,24,292,10);
      write(c,'恒温端',168,133,66,'#e7f6fa',800,'center',270);
      write(c,deg+' °C',168,263,87,'#ffdfb3',850,'center',291);
      for(let i=0;i<3;i++){
        const x=132+i*36;c.beginPath();c.moveTo(x,352);c.bezierCurveTo(x-25,336,x+21,324,x,302);
        c.strokeStyle='#ef9958';c.lineWidth=7;c.stroke();
      }
      bathBadge.tex.needsUpdate=true;
    }

    // Joined to the actual flat front wall of the common-temperature manifold.
    // The optical near view turns a setpoint, not an instant change to any measured rail.
    function makeBathDial(){
      const node=G('heat-rail | native thermal setpoint control',manifold,[-1.126,1.758,2.865]);
      const lathe=(n,parent,profile,mat,seg=48)=>{
        const shape=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),seg);shape.rotateX(Math.PI/2);
        return mesh(n,parent,shape,mat);
      };
      lathe('heat-rail | setpoint bezel gasket',node,[[0,-.012],[.762,-.012],[.794,.004],[.794,.033],[.760,.047],[0,.047]],rubber);
      // Keep the original mount, knob and calibrated tick radii. The outer
      // flange is machined farther out so the existing 40/60/80 engravings
      // sit beyond the raised grip, instead of vanishing behind it in the
      // ordinary front observation. The solid bezel supports this band.
      lathe('heat-rail | pressed index bezel',node,[[0,.033],[.906,.033],[.930,.063],[.910,.104],[.873,.126],[.325,.126],[.315,.104],[0,.104]],pewter);
      lathe('heat-rail | spindle bushing',node,[[.168,.104],[.306,.104],[.306,.164],[.257,.197],[.168,.197],[.168,.104]],brass,32);
      lathe('heat-rail | setpoint spindle',node,[[0,.018],[.166,.018],[.166,.377],[0,.377]],dark,28);
      // The printing is carried by one physical annulus, not by a billboard or a screen-space label.
      const dialRadius=.870,dialPixels=522;
      const scale=print('heat-rail | calibrated setpoint bezel print',node,1,1,dialPixels,dialPixels,[0,0,.128],null,null,new T.RingGeometry(.455,dialRadius,64));
      if(scale.ctx){
        const c=scale.ctx,R=dialPixels/2;
        c.fillStyle='#f2f4f5';c.fillRect(0,0,dialPixels,dialPixels);
        c.strokeStyle='#a8b8c0';c.lineWidth=3;c.beginPath();c.arc(R,R,258,0,Math.PI*2);c.stroke();
        write(c,'°C',R,489,51,'#253e52',750,'center',100);
        const xy=(r,a)=>[R+Math.sin(a)*r*R/dialRadius,R-Math.cos(a)*r*R/dialRadius];
        for(let deg=40;deg<=80;deg++){
          const a=(deg-60)*Math.PI/30,big=deg%5===0,first=xy(.718,a),last=xy(big ? .617 : .676,a);
          c.beginPath();c.moveTo(...first);c.lineTo(...last);c.strokeStyle=big?'#112e44':'#536778';c.lineWidth=big?4:2;c.stroke();
        }
        // Taller condensed numbers on the same supported print band. Keep
        // every calibrated tick and the original knob and materials intact.
        for(const d of [40,60,80]){const p=xy(.805,(d-60)*Math.PI/30);write(c,''+d,p[0],p[1]+34*7/19,34,'#112e44',800,'center',30);}
        scale.tex.needsUpdate=true;
      }
      const wheel=G('heat-rail | rotating setpoint wheel',node);wheel.position.z=.358;
      const knob=lathe('heat-rail | fluted thermoset knob',wheel,[[0,-.158],[.388,-.158],[.468,-.132],[.506,-.075],[.514,.141],[.488,.188],[.455,.213],[0,.213]],dark,64);
      screenPrint(knob,1.03,1.03,1,knobFace);
      const verts=[],tris=[]; // one rounded rubber grip with real raised axial fluting
      const rings=[[-.077,.494],[-.047,.520],[.116,.520],[.147,.496]],N=96;
      for(const [z,r] of rings)for(let j=0;j<=N;j++){const a=j*2*Math.PI/N,rr=r+(1-Math.cos(24*a))*.016;verts.push(Math.cos(a)*rr,Math.sin(a)*rr,z);}
      for(let i=0;i<rings.length-1;i++)for(let j=0;j<N;j++){const k=i*(N+1)+j,n=k+N+1;tris.push(k,k+1,n,n,k+1,n+1);}
      const gripG=new T.BufferGeometry();gripG.setAttribute('position',new T.Float32BufferAttribute(verts,3));gripG.setIndex(tris);gripG.computeVertexNormals();
      // The first and last samples are the same point on each closed flute
      // ring. Combine the actual area-weighted incident face normals across
      // that seam, leaving every other machined groove and vertex untouched.
      const seam=rings.map(()=>new T.Vector3()),pos=gripG.attributes.position,norm=gripG.attributes.normal,
        a0=new T.Vector3(),a1=new T.Vector3(),a2=new T.Vector3(),area=new T.Vector3(),stride=N+1;
      for(let i=0;i<tris.length;i+=3){
        const a=tris[i],b=tris[i+1],c=tris[i+2],on=j=>j%stride===0||j%stride===N;
        if(!on(a)&&!on(b)&&!on(c))continue;
        a0.fromBufferAttribute(pos,a);a1.fromBufferAttribute(pos,b);a2.fromBufferAttribute(pos,c);
        area.subVectors(a2,a1).cross(a0.sub(a1));
        for(const j of [a,b,c])if(on(j))seam[Math.floor(j/stride)].add(area);
      }
      for(let i=0;i<seam.length;i++){
        const q=seam[i].normalize();norm.setXYZ(i*stride,q.x,q.y,q.z);norm.setXYZ(i*stride+N,q.x,q.y,q.z);
      }
      norm.needsUpdate=true;
      mesh('heat-rail | knurled grip collar',wheel,gripG,rubber);
      B('heat-rail | raised enamel setting index',wheel,.064,.305,.034,.010,ivory,0,.282,.225);
      let selected=null,preview=null,lease=null;
      const set=n=>{wheel.rotation.z=-(n-60)*Math.PI/30;wheel.userData.displayC=n;};
      function sync(n){if(selected!==n){selected=n;lease=null;preview=null;set(n);}}
      function start(){const l={};lease=l;preview=null;return l;}
      function aim(l,n){if(l!==lease||!Number.isInteger(n)||n<40||n>80)return false;preview=n;set(n);return true;}
      function close(l){if(l!==lease)return;lease=null;preview=null;if(selected!==null)set(selected);}
      return Object.freeze({node,wheel,sync,start,aim,close,owns:l=>l===lease,get physicalSetting(){return selected;}});
    }
    const bathDial=opts.nativeBathDial===true?makeBathDial():null;
    // Standalone teacher's stopwatch, on the existing outer bench rail.
    // It is the presented simulation clock, NOT the heater power switch
    // and not an independently advancing measurement instrument.
    function makeClock(){
      const n=G('heat-rail-simulation-stopwatch',rig,[6.45,0,0]);
      B('heat-rail-stopwatch-rail-saddle',n,4.06,.130,.84,.045,pewter,-1.01,.330,2.72);
      const head=G('heat-rail-stopwatch-tilted-case',n,[0,.810,2.86]),angle=-.48;
      head.rotation.x=angle;
      // Two real sloping support shoes match the existing flat bottom of
      // the tilted housing and seat on the fixed rail saddle.
      for(const x of [-.67,.67]){
        const g=new T.BoxGeometry(.27,1,.20),v=g.getAttribute('position'),centerZ=3.04;
        for(let i=0;i<v.count;i++){
          const z=centerZ+v.getZ(i);
          const caseBottom=.810+(-.395-Math.sin(angle)*(z-2.86))/Math.cos(angle);
          v.setY(i,v.getY(i)>0?caseBottom+.006:.389);
        }
        g.computeVertexNormals();
        mesh('heat-rail-stopwatch-support-shoe',n,g,pewter,[x,0,centerZ]);
      }
      B('heat-rail-stopwatch-case',head,1.98,.790,.420,.110,dark,0,0,0);
      B('heat-rail-stopwatch-bezel',head,1.39,.528,.061,.068,ivory,-.251,0,.220);
      B('heat-rail-stopwatch-lcd-seat',head,1.32,.457,.040,.049,teal,-.251,0,.253);
      const lcd=print('heat-rail-stopwatch-lcd',head,1.260,.408,504,163,[-.251,0,.275]);
      const button=G('heat-rail-stopwatch-switch',head,[.732,0,.232]);
      const hole=new T.LatheGeometry([[.145,-.028],[.224,-.028],[.224,.024],[.145,.024],[.145,-.028]]
        .map(([r,y])=>new T.Vector2(r,y)),48);
      hole.rotateX(Math.PI/2);mesh('heat-rail-stopwatch-bored-bezel',head,hole,brass,[.732,0,.232]);
      const shaft=C('heat-rail-stopwatch-pushrod',button,.141,.094,pewter,[0,0,.019],32);shaft.rotation.x=Math.PI/2;
      const cap=C('heat-rail-stopwatch-button-start',button,.186,.060,teal,[0,0,.076],48);cap.rotation.x=Math.PI/2;
      const glyph=print('heat-rail-stopwatch-button-inscription',button,.255,.255,102,102,[0,0,.107]);
      if(glyph.ctx){
        const c=glyph.ctx;c.fillStyle='#0e796e';c.fillRect(0,0,102,102);
        c.fillStyle='#ffffff';c.beginPath();c.moveTo(13,22);c.lineTo(51,51);c.lineTo(13,80);c.closePath();c.fill();
        c.fillRect(61,24,9,54);c.fillRect(80,24,9,54);glyph.tex.needsUpdate=true;
      }
      // Detachable memory wing on the same timer. Its socket seats into the left
      // face of the original timer case. The same tilted foot bears on the bench.
      const foot=n.getObjectByName('heat-rail-stopwatch-support-shoe').clone();
      foot.name='heat-rail-lap-support-shoe';foot.position.x=-1.98;n.add(foot);
      B('heat-rail-lap-wing-case',head,1.95,.790,.418,.100,dark,-1.956,0,0);
      B('heat-rail-lap-case-join',head,.155,.545,.316,.041,pewter,-.988,0,0);
      B('heat-rail-lap-display-bezel',head,1.30,.510,.061,.062,ivory,-1.72,0,.221);
      const mem=print('heat-rail-lap-reference-lcd',head,1.242,.446,496,178,[-1.72,0,.254]);
      const lap=G('heat-rail-lap-switch',head,[-2.622,0,.231]);
      mesh('heat-rail-lap-bored-bezel',head,hole,brass,[-2.622,0,.231]);
      const stem=C('heat-rail-lap-axle',lap,.141,.094,pewter,[0,0,.019],32);stem.rotation.x=Math.PI/2;
      const key=C('heat-rail-lap-key',lap,.186,.060,warmShell,[0,0,.076],48);key.rotation.x=Math.PI/2;
      const mk=print('heat-rail-lap-M-inscription',lap,.248,.248,128,128,[0,0,.107]);
      if(mk.ctx){mk.ctx.fillStyle='#d7e0e7';mk.ctx.fillRect(0,0,128,128);
        write(mk.ctx,'M',64,100,95,'#142d43',850,'center',106);mk.tex.needsUpdate=true;}
      function memory(r){
        if(mem.stamp===r)return;mem.stamp=r;
        const d=mem.node.userData;d.held=!!r;d.timeSec=r?.time??null;d.a=r?.a??null;d.b=r?.b??null;
        if(!mem.ctx)return;
        const c=mem.ctx;display(c,496,178);
        // Enlarge the two existing held-value lines within this same physical LCD.
        // The authored max widths retain the full digits and units.
        write(c,r?'M  '+r.clock+' s':'M   —',14,68,r?78:62,'#f6e5ba',850,'left',465);
        write(c,r?'A '+r.a+'   B '+r.b+' °C':'取样 / 同刻',14,148,r?78:43,'#e6efde',800,'left',466);mem.tex.needsUpdate=true;
      }
      memory(undefined);
      function sync(q,frame,cameraState){
        memory(cameraState.reference||undefined);
        const value=typeof cameraState.clockLabel==='string'?cameraState.clockLabel:String(frame.t),
          active=cameraState.clockRunning===true&&frame.t<q.limitSec,mode=frame.t>=q.limitSec?'已完成':active?'计时中':frame.t>0?'已暂停':'模拟计时';
        Object.assign(lcd.node.userData,{timeSec:frame.t,clockText:value,running:active,limitSec:q.limitSec,mode});
        button.userData.complete=frame.t>=q.limitSec;
        const key=[value,mode].join('|');if(lcd.stamp===key||!lcd.ctx)return; lcd.stamp=key;
        const c=lcd.ctx;display(c,504,163);
        write(c,mode,24,39,29,'#d6e8d8',750,'left',450);
        write(c,value,24,128,94,'#eef8df',850,'left',382);
        write(c,'s',480,126,58,'#e1eac7',760,'right',78);lcd.tex.needsUpdate=true;
      }
      return Object.freeze({node:n,button,lap,displays:Object.freeze({clock:lcd.node,memory:mem.node}),sync});
    }
    const clock=opts.standaloneClock===true?makeClock():null;


    screenPrint(jacket,2.59,1.85,1,dialSeat);
    const ruler=G('heat-rail-shared-ruler',rig),riders={};
    if(opts.nativeRulerNearFace===true){
      // In the low, native front eye the old central insert was wholly
      // hidden under the front rail, including its exact 0/22 cm endpoints.
      // One physical scale moves onto the stationary outer bench beam.
      // Its printing is still exactly the two rails' common x datum.
      // The standalone clock and the memory wing occupy the hall ruler's
      // mounting bay. A sloped low fascia projects beyond that assembly,
      // supported by two real bench brackets. It keeps the single x datum
      // readable from both the classroom front and overhead, with no overlay.
      const fascia=opts.standaloneClock===true;
      const face=G('heat-rail-folded-ruler-carrier',ruler,fascia?[LENGTH*.5,.39,3.86]:[LENGTH*.5,.856,2.598]);
      face.rotation.x=fascia?-.60:-.425;
      B('heat-rail-common-ruler-stock',face,LENGTH+.12,fascia?.66:1.04,.108,.087,ivory,0,0,0);
      for(const x of [1.25,9.47])
        if(fascia)B('heat-rail-front-ruler-saddle',ruler,.340,.154,1.19,.046,pewter,x,.20,3.365);
        else B('heat-rail-front-ruler-saddle',ruler,.340,.214,.137,.046,pewter,x,.394,2.705);
      const scale=print('heat-rail-ruler-print',face,LENGTH,fascia?.594:.962,880,160,[0,0,.0548]),c=scale.ctx;
      if(fascia){
        // Slant views can reverse the apparent order of the probes. Couple
        // two opposing edge indices to their actual stations on this scale.
        // The noses meet the print edges without covering any numerals.
        const point=new T.Shape();
        point.moveTo(0,.297);point.lineTo(.089,.348);point.lineTo(-.089,.348);point.closePath();
        const nose=new T.ExtrudeGeometry(point,{depth:.010,bevelEnabled:false});
        for(const [id,sign,ink] of [['A',-1,'#105946'],['B',1,'#25496d']]){
          const clip=riders[id]=G('heat-rail-ruler-index-'+id,face);
          const enamel=M(ink,{metalness:.08});
          B('heat-rail-ruler-rider-'+id,clip,.316,.178,.124,.031,enamel,0,sign*.418,.004);
          const tip=mesh('heat-rail-ruler-tip-'+id,clip,nose,enamel,[0,0,.055]);
          if(sign<0)tip.rotation.z=Math.PI;
          const key=print('heat-rail-ruler-id-'+id,clip,.264,.160,132,80,[0,sign*.418,.0668]);
          if(key.ctx){
            key.ctx.fillStyle=ink;key.ctx.fillRect(0,0,132,80);
            write(key.ctx,id,66,72,93,'#ffffff',900,'center',110);key.tex.needsUpdate=true;
          }
        }
      }
      if(c){
        // Fixed drafting glyphs, independent of installed fonts or
        // maxWidth implementation. Stroke widths are cut into this face
        // image only; there is never a floating label or extra screen.
        const cut={
          '0':[[0,.50,0],[2,.90,0,.90,.26],[1,.90,.74],[2,.90,1,.50,1],
               [2,.10,1,.10,.74],[1,.10,.26],[2,.10,0,.50,0]],
          '1':[[0,.22,.16],[1,.53,0],[1,.53,1],[0,.21,1],[1,.84,1]],
          '2':[[0,.10,.19],[2,.16,0,.55,0],[2,.90,0,.90,.25],
               [2,.90,.44,.57,.65],[1,.10,.94],[1,.10,1],[1,.92,1]],
          '5':[[0,.88,0],[1,.20,0],[1,.16,.49],[2,.38,.38,.61,.44],
               [2,.92,.48,.92,.72],[2,.92,1,.52,1],[2,.23,1,.09,.84]],
          c:[[0,.91,.18],[2,.82,0,.51,0],[2,.10,0,.10,.5],[2,.10,1,.51,1],[2,.83,1,.92,.82]],
          m:[[0,.10,1],[1,.10,0],[0,.10,.32],[2,.32,-.10,.51,.22],
             [1,.51,1],[0,.51,.32],[2,.74,-.10,.91,.22],[1,.91,1]]
        };
        const engraving=(word,left,y,gw,gh,gap,stroke,color)=>{
          c.lineWidth=stroke;c.lineCap='round';c.lineJoin='round';c.strokeStyle=color;c.beginPath();
          for(const [i,key] of Array.from(word).entries()){
            const x=left+i*(gw+gap);
            for(const [op,a,b,d,e] of cut[key]){
              if(op===0)c.moveTo(x+a*gw,y+b*gh);
              else if(op===1)c.lineTo(x+a*gw,y+b*gh);
              else c.quadraticCurveTo(x+a*gw,y+b*gh,x+d*gw,y+e*gh);
            }
          }
          c.stroke();
        };
        c.fillStyle='#f3f7f9';c.fillRect(0,0,880,160);
        c.fillStyle='#d7e1ea';c.fillRect(0,0,880,47);
        // Half-centimetres match the existing detents. Short witness marks
        // on the opposite rim keep A readable independently of B.
        if(fascia){
          scale.tex.anisotropy=4;
          c.fillStyle='#b3c4ce';
          for(let i=1;i<44;i++){
            const x=i*20;
            // Stay clear of the engraved numbers and the cm inscription.
            if(x>30&&(x<90||x>135)&&Math.abs(x-Math.round(x/200)*200)>30&&x<828)
              c.fillRect(x-1,8,2,148);
          }
          c.fillStyle='#1d3447';
          for(let i=1;i<44;i+=2)c.fillRect(i*20-1.5,0,3,16);
          for(let i=0;i<=44;i++)c.fillRect(i*20-1.5,i%2?153:149,3,i%2?7:11);
        }
        for(let cm=0;cm<=22;cm++){
          const px=cm/22*880,major=cm%5===0||cm===22;
          c.fillStyle='#1d3447';const stroke=fascia?(major?5:4):major?3:2;
          c.fillRect(px-stroke*.5,0,stroke,major?44:fascia?29:cm%2===0?26:15);
          if(major){
            const n=String(cm),glyphWidth=fascia&&cm>=20?18:22,span=n.length*glyphWidth+(n.length-1)*6;
            const left=cm===0?9:cm===22?873-span:px-span*.5-(cm===20?4:0);
            engraving(n,left,53,glyphWidth,91,6,6,'#162d40');
          }
        }
        engraving('cm',94,91,16,53,6,5,'#314c62');
        scale.tex.needsUpdate=true;
      }
    }else{
      B('heat-rail-common-ruler-stock',ruler,LENGTH,.142,.503,.067,ivory,LENGTH*.5,.853,0);
      // Seat the ruler on the two existing braces without joining the hot rails.
      for(const x of [1.25,9.47])B('heat-rail-ruler-ceramic-seat',ruler,.228,.50,.348,.067,ivory,x,.542,0);
      const scaleFace=print('heat-rail-ruler-print',ruler,LENGTH,.442,880,60,[LENGTH*.5,.929,0],[-Math.PI/2,0,0]);
      if(scaleFace.ctx){
        const c=scaleFace.ctx;c.fillStyle='#e5eadb';c.fillRect(0,0,880,60);
        for(let cm=0;cm<=22;cm++){
          const px=cm/22*877+1;c.fillStyle='#506e62';c.fillRect(px,0,2,cm%5===0?22:cm%2===0?15:9);
          if(cm%5===0||cm===22)write(c,cm===22?'22 cm':String(cm),px,53,21,'#315448',800,cm===0?'left':cm===22?'right':'center',65);
        }
        scaleFace.tex.needsUpdate=true;
      }
    }

    const lanes=G('heat-rail-measured-lanes',rig);
    // The narrow temperature ribbon is symmetric about the rail's central
    // band, where the extruded stock has the same vertical profile across Z.
    // Follow the actual end shoulders, not a flat strip over the empty bevel.
    // Added geometry breaks must not become new thermal sampling stations.
    // Machine only the heated terminal. Keep the original cold shoulder
    // and the native rounded transverse profile. Clip at an already
    // straight section; extend that exact contour to x=0 with a sealed
    // plane. A real joint against the isothermal block now represents
    // the ideal full cross-section boundary (no contact-resistance model).
    function hotEndStock(original) {
      const pos=original.attributes.position,norm=original.attributes.normal,uv=original.attributes.uv,
        index=original.index,join=-LENGTH/2+.18,end=-LENGTH/2;
      const points=[],normals=[],tex=[],rim=new Map();
      const vertex=i=>({p:new T.Vector3().fromBufferAttribute(pos,i),
        n:new T.Vector3().fromBufferAttribute(norm,i),uv:new T.Vector2().fromBufferAttribute(uv,i)});
      const cross=(a,b)=>{const t=(join-a.p.x)/(b.p.x-a.p.x),
        p=a.p.clone().lerp(b.p,t);p.x=join;
        const key=[p.y,p.z].map(n=>Math.round(n*1e7)).join(',');
        if(!rim.has(key))rim.set(key,p.clone());
        return {p,n:a.n.clone().lerp(b.n,t).normalize(),uv:a.uv.clone().lerp(b.uv,t)};
      };
      const triangle=(a,b,c)=>{
        const u=b.p.clone().sub(a.p),v=c.p.clone().sub(a.p);
        if(u.cross(v).lengthSq()<1e-22)return;
        for(const s of [a,b,c]){points.push(s.p.x,s.p.y,s.p.z);normals.push(s.n.x,s.n.y,s.n.z);tex.push(s.uv.x,s.uv.y);}
      };
      for(let i=0;i<(index?.count??pos.count);i+=3){
        const src=Array.from({length:3},(_,j)=>vertex(index?index.getX(i+j):i+j)),out=[];
        for(let j=0;j<3;j++){const a=src[j],b=src[(j+1)%3],yes=a.p.x>=join,next=b.p.x>=join;
          if(yes)out.push(a);if(yes!==next)out.push(cross(a,b));
        }
        for(let j=1;j+1<out.length;j++)triangle(out[0],out[j],out[j+1]);
      }
      const contour=[...rim.values()].sort((a,b)=>Math.atan2(a.z,a.y)-Math.atan2(b.z,b.y));
      const part=(p,n)=>({p,n,uv:new T.Vector2(p.x/LENGTH+.5,p.y/RAIL_H+.5)}),
        center=part(new T.Vector3(end,0,0),new T.Vector3(-1,0,0)),capN=center.n;
      for(let i=0;i<contour.length;i++){
        const a=contour[i],b=contour[(i+1)%contour.length],
          hA=new T.Vector3(end,a.y,a.z),hB=new T.Vector3(end,b.y,b.z),
          n=new T.Vector3(0,b.z-a.z,a.y-b.y).normalize();
        triangle(part(hA,n),part(hB,n),part(b,n));
        triangle(part(hA,n),part(b,n),part(a,n));
        triangle(center,part(hB,capN),part(hA,capN));
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(points,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
      g.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
      g.computeBoundingSphere();g.computeBoundingBox();bag.add(g);bag.add(original);
      return g;
    }
    const stock=hotEndStock(rounded(LENGTH,RAIL_H,RAIL_D,.139)),stockX=stock.getAttribute('position'),
      stations=positions.map(x=>x*SCALE-LENGTH/2),ends=new Set(stations);
    for(let j=0;j<stockX.count;j++){
      const x=stockX.getX(j);
      if(!stations.some(s=>Math.abs(s-x)<1e-6))ends.add(x);
    }
    const columns=[...ends].sort((a,b)=>a-b),cols=columns.length,
      strip=new T.PlaneGeometry(LENGTH,.58,cols-1),vertices=strip.getAttribute('position'),uv=strip.getAttribute('uv'),
      profileStock=new T.Mesh(stock,metals.steel),section=new T.Raycaster(new T.Vector3(0,1,0),new T.Vector3(0,-1,0));
    function profileUv(x){
      let i=0;
      while(i<COUNT-2&&x>stations[i+1])i++;
      const weight=clamp((x-stations[i])/(stations[i+1]-stations[i]),0,1);
      return (i+weight)/(COUNT-1);
    }
    for(let j=0;j<cols;j++){
      const x=columns[j],texel=profileUv(x);
      section.ray.origin.x=clamp(x,-LENGTH/2+1e-6,LENGTH/2-1e-6);
      const surface=section.intersectObject(profileStock,false)[0].point.y-RAIL_H/2;
      for(const i of [j,j+cols]){
        vertices.setX(i,x);vertices.setZ(i,surface);uv.setX(i,texel);
      }
    }
    // A level orbit sees the narrow sides of the stock, not the top or
    // bottom faces of the same temperature ribbon. Keep these false-color
    // strips inside the straight side flats rather than floating over the
    // rounded end shoulders. All four surfaces share the same x samples.
    const sideMargin=.12,sideLo=-LENGTH/2+sideMargin,sideHi=LENGTH/2-sideMargin,sideH=.24;
    const sideStations=[sideLo,...stations.filter(x=>x>sideLo&&x<sideHi),sideHi],sideCols=sideStations.length;
    const sideSkin=new T.PlaneGeometry(sideHi-sideLo,sideH,sideCols-1);
    const sidePos=sideSkin.getAttribute('position'),sideUV=sideSkin.getAttribute('uv');
    for(let j=0;j<sideCols;j++){
      const x=sideStations[j],u=profileUv(x);
      for(const i of [j,j+sideCols]){sidePos.setX(i,x);sideUV.setX(i,u);}
    }
    function lane(id,z,laneTone,inkTone){
      const n=G('heat-rail-lane-'+id,lanes,[0,0,z]);
      const bar=mesh('heat-rail-metal-'+id,n,stock,metals.steel,[LENGTH*.5,RAIL_Y,0]);
      bar.userData.domainM=[0,WINDOW_M];
      for(const x of [1.26,9.49]){
        B('heat-rail-lane-ceramic-saddle',n,.371,.944,.701,.155,ivory,x,1.064,0);
        B('heat-rail-lane-saddle-foot',n,.494,.215,.859,.095,pewter,x,.544,0);
        B('heat-rail-lane-foot-spacer',n,.38,.288,.741,.130,pewter,x,.392,0);
      }
      // This signal layer is a false-color overlay, not an imaginary material or a physical flame.
      const top=print('heat-rail-thermal-top-'+id,n,LENGTH,.58,COUNT,28,[LENGTH*.5,RAIL_Y+RAIL_H/2+.006,0],[-Math.PI/2,0,0],null,strip);
      const under=print('heat-rail-thermal-under-'+id,n,LENGTH,.58,COUNT,28,[LENGTH*.5,RAIL_Y-RAIL_H/2-.006,0],[Math.PI/2,0,0],top,strip);
      if(top.tex){
        top.tex.offset.x=.5/COUNT;top.tex.repeat.x=(COUNT-1)/COUNT;
        top.tex.minFilter=top.tex.magFilter=T.LinearFilter;top.tex.generateMipmaps=false;
      }
      const sides=[-1,1].map(sign=>print('heat-rail-thermal-side-'+(sign>0?'near-':'far-')+id,n,
        LENGTH-2*sideMargin,sideH,COUNT,28,[LENGTH*.5,RAIL_Y,sign*(RAIL_D/2+.006)],
        [sign>0?0:Math.PI,0,0],top,sideSkin).node);
      for(const o of [top.node,under.node,...sides])Object.assign(o.userData,{scaleMinC:20,scaleMaxC:80,samplePoints:COUNT,domainM:[0,WINDOW_M]});

      const p=G('heat-rail-probe-'+id,n,[0,RAIL_Y,0]);
      // A sprung clamp with two open cheeks; its actual contact tip is exactly at the spatial x datum.
      B('heat-rail-probe-bridge',p,.404,.146,1.524,.066,laneTone,0,.425,0);
      for(const side of [-1,1]){
        // Give both flat inner cheeks the same rail-side datum. Leave
        // a tiny seating tolerance, not a solid pad through the stock.
        const jawDepth=.163,gripDepth=.27,seat=RAIL_D/2-.001,
          jawZ=side*(seat+jawDepth/2),gripZ=side*(seat+gripDepth/2);
        B('heat-rail-probe-jaw',p,.327,.511,jawDepth,.081,pewter,0,.154,jawZ);
        B('heat-rail-probe-grip',p,.300,.101,gripDepth,.049,brass,0,-.134,gripZ);
        C('heat-rail-probe-fastener',p,.048,.032,brass,[0,.514,jawZ],16);
      }
      const pin=C('heat-rail-probe-point-'+id,p,.077,.207,brass,[0,.296,0],22);
      pin.userData.isContactTip=true;
      const frontZ=.637;
      let swivel=null;
      if(opts.standaloneSwivel===true){
        // A two-detent meter on a fixed sensing clamp. The annular bronze bush sits
        // on the clamp bridge; its bore carries a separate shaft into the meter case.
        const z=.618,base=.498;
        const bore=new T.LatheGeometry([[.070,0],[.117,0],[.126,.010],[.126,.039],[.108,.061],[.070,.061],[.070,0]]
          .map(([r,y])=>new T.Vector2(r,y)),36);
        mesh('heat-rail-probe-readout-hinge',p,bore,brass,[0,base,z]);
        swivel=G('heat-rail-probe-swivel-'+id,p,[0,base,z]);
        C('heat-rail-probe-turning-spindle',swivel,.064,.125,pewter,[0,.064,0],32);
        C('heat-rail-probe-thrust-washer',swivel,.105,.018,dark,[0,.070,0],32);
      }else{
        B('heat-rail-probe-readout-hinge',p,.37,.27,.395,.122,pewter,0,.553,frontZ);
      }
      const head=G('heat-rail-probe-tilted-face',swivel||p,swivel?[0,.462,0]:[0,.806,frontZ+.050]);head.rotation.x=-.202;
      const body=B('heat-rail-probe-meter-body',head,1.38,.732,.290,.148,ivory,0,0,0);
      B('heat-rail-probe-meter-side-trim',head,1.292,.647,.084,.118,laneTone,0,0,.155);
      const gauge=print('heat-rail-probe-readout-'+id,head,1.201,.550,370,172,[0,0,.200]);
      gauge.node.userData.id=id;
      screenPrint(body,1.38,.732,-1,turnMark);

      const tag=G('heat-rail-identification-plate-'+id,n,[10.296,2.117,.779]);
      // Extend only the back of the letter holder to seat on the rail flank.
      B('heat-rail-lane-label-mount',tag,.784,.627,.243,.123,laneTone,0,0,-.030);
      const label=print('heat-rail-letter-'+id,tag,.695,.540,220,172,[0,0,.100]);
      if(label.ctx){
        label.ctx.fillStyle=inkTone;label.ctx.fillRect(0,0,220,172);
        write(label.ctx,id,110,124,123,'#f8f5df',890,'center',160);label.tex.needsUpdate=true;
      }
      // A real two-sided lane identity, printed onto the already mounted
      // plate's flat rear cap. The original front plane, ink and physical
      // mount remain exact. The back is a true outward face, not a mirrored
      // translucent sign or a camera-facing label. Draft the two letters at
      // the full safe cap height so a narrow rear orbit can tell A and B.
      // Only the exposed portion of the same rear cap. The lower edge
      // stays above the real stock's top at 1.899 model units; the
      // existing bearing/inscription front need not move.
      const backLabel=print('heat-rail-letter-rear-'+id,tag,.695,.465,220,148,[0,.044,-.1555],[0,Math.PI,0]);
      if(backLabel.ctx){
        const c=backLabel.ctx;c.fillStyle=inkTone;c.fillRect(0,0,220,148);
        c.strokeStyle='#f8f5df';c.lineWidth=17;c.lineCap='round';c.lineJoin='round';c.beginPath();
        if(id==='A'){
          c.moveTo(47,132);c.lineTo(110,16);c.lineTo(173,132);
          c.moveTo(70,88);c.lineTo(150,88);
        }else{
          c.moveTo(65,132);c.lineTo(65,16);c.lineTo(121,16);
          c.quadraticCurveTo(165,16,165,45);c.quadraticCurveTo(165,74,121,74);
          c.lineTo(65,74);c.moveTo(121,74);c.quadraticCurveTo(174,74,174,103);
          c.quadraticCurveTo(174,132,125,132);c.lineTo(65,132);
        }
        c.stroke();backLabel.tex.needsUpdate=true;
      }
      Object.assign(backLabel.node.userData,{physicalBackLabel:true,railId:id});
      let selector=null;
      if(opts.standaloneMaterialSelector===true){
        // Physical sample/selector on the existing A/B end-marker post.
        // It sits beyond the last allowable probe clamp and above the
        // fixed lane letter. The exposed chip uses the *same* rail material.
        B('heat-rail-material-saddle-'+id,tag,.49,.182,.31,.052,pewter,0,.34,.11);
        const assembly=G('heat-rail-material-sample-'+id,tag,[0,.64,.30]);
        B('heat-rail-sample-housing-'+id,assembly,1.084,.5,.238,.062,ivory,0,0,0);
        const faces=[];
        for(const sign of [1,-1]){
          const rocker=G('heat-rail-material-key-'+id+(sign>0?'-front':'-rear'),assembly,[0,0,sign*.163]);
          if(sign<0)rocker.rotation.y=Math.PI;
          B('heat-rail-material-rocker',rocker,1.009,.433,.09,.052,laneTone,0,0,0);
          const socket=B('heat-rail-sample-seat',rocker,.291,.342,.037,.041,dark,-.325,0,.053);
          const coupon=B('heat-rail-metal-coupon-'+id,rocker,.236,.275,.058,.030,metals.steel,-.325,0,.080);
          const plate=print('heat-rail-material-inscription-'+id,rocker,.641,.355,320,178,[.142,0,.0464]);
          faces.push({rocker,plate,coupon});
        }
        const names={copper:['铜','Cu'],aluminum:['铝','Al'],steel:['钢','Steel']};
        let last=null;
        function sync(material,playing,drag){
          const iso=names[material];if(!iso)return;
          // Mark the two printed key faces without moving the mechanism
          // or changing the coupon material before a valid release.
          const hint=playing||!drag?'':id===drag.from?'from':id===drag.target?'over':'to';
          const next=material+'|'+playing+'|'+hint;if(last===next)return;last=next;
          for(const {rocker,plate,coupon} of faces){
            coupon.material=metals[material];coupon.userData.materialId=material;
            Object.assign(rocker.userData,{lane:id,materialId:material,enabled:!playing});
            Object.assign(plate.node.userData,{lane:id,materialId:material,text:iso[0]+' '+iso[1],enabled:!playing});
            if(!plate.ctx)continue;
            const c=plate.ctx;c.fillStyle=playing?'#344860':hint==='over'?'#96e4cf':hint==='from'?'#ffe0a2':'#f2f6f8';c.fillRect(0,0,320,178);
            // Keep Latin material IDs and the action visible even on a
            // system that has no CJK glyphs. A dedicated family order also
            // avoids the generic UI font silently dropping Chinese letters.
            const titleInk=playing?'#f4efdb':'#132f45',actionInk=playing?'#f5e8c8':'#2b5365';
            const inscription=(s,x,y,n,color)=>{
              c.font='700 '+n+'px "Noto Sans CJK SC","Microsoft YaHei","PingFang SC","Noto Sans CJK JP",sans-serif';
              c.textAlign='center';c.textBaseline='alphabetic';c.fillStyle=color;c.fillText(s,x,y,n*2.5);
            };
            inscription(iso[0],66,81,69,titleInk);
            write(c,iso[1],194,81,iso[1]==='Steel'?57:71,titleInk,860,'center',206);
            c.fillStyle=playing?'#8aa6b6':'#9bafb8';c.fillRect(17,101,286,2);
            c.fillStyle=playing?'#91a1ad':id==='A'?'#0c756d':'#305e86';c.fillRect(0,0,320,6);
            inscription(playing?'暂停':hint==='from'?'拖动':hint==='over'?'松开':hint?'目标':'换材',85,156,43,actionInk);
            write(c,playing?'PAUSE':hint==='from'?'DRAG':hint==='over'?'DROP':hint?'HERE':'SWAP',218,155,37,actionInk,800,'center',174);
            plate.tex.needsUpdate=true;
          }
        }
        selector={faces,sync};
      }
      return {id,n,bar,p,pin,gauge,top,body,swivel,selector,inkTone,lastPixels:null,lastProfile:null,lastColor:null,lastColdStart:null};
    }
    const a=lane('A', BAY_Z,teal,'#00675e');
    const b=lane('B',-BAY_Z,sideSlate,'#28557c');

    function updateProfile(side,profile,color,coldStart){
      if(side.lastProfile===profile&&side.lastColor===color&&side.lastColdStart===coldStart)return;
      side.lastProfile=profile;side.lastColor=color;side.lastColdStart=coldStart;
      // At t=0, the hot point is the bath/metal boundary, not a warm patch on the metal.
      const colors=profile.map((v,i)=>color(coldStart&&i===0?profile[1]:v)), key=colors.join('');
      if(key===side.lastPixels||!side.top.ctx)return;
      side.lastPixels=key;
      for(let j=0;j<COUNT;j++){
        side.top.ctx.fillStyle=colors[j];side.top.ctx.fillRect(j,0,1,28);
      }
      side.top.tex.needsUpdate=true;
    }
    function updateProbe(side,f,material,color,value,coldStart){
      side.bar.material=metals[material];
      side.bar.userData.materialId=material;
      side.p.position.x=f.xM*SCALE;
      if(riders[side.id])riders[side.id].position.x=side.p.position.x-LENGTH/2;
      side.p.userData.xM=f.xM;side.p.userData.tempC=f.tempC;side.p.userData.status=f.status;
      const g=side.gauge,node=g.node;
      Object.assign(node.userData,{tempC:f.tempC,status:f.status,xM:f.xM});
      updateProfile(side,f.profile,color,coldStart);
      if(g.stamp===value||!g.ctx)return;
      g.stamp=value;const c=g.ctx;display(c,370,172);
      c.fillStyle=side.inkTone;c.fillRect(5,5,85,162);
      write(c,side.id,47,124,105,'#f7f3db',890,'center',70);
      if(value.startsWith('＜')){
        // Some offline/native Canvas fallback fonts allocate an advance for
        // U+FF1C yet draw no glyph. Preserve the original verified threshold
        // string in the model/DOM; paint its exact less-than sign on this
        // existing LCD without relying on a CJK glyph. Reserve disjoint ink
        // bands for the sign, digits and the unchanged °C unit.
        c.save();c.strokeStyle='#f0f8e9';c.lineWidth=6;c.lineJoin='round';c.lineCap='round';
        c.beginPath();c.moveTo(125,72);c.lineTo(108,89);c.lineTo(125,106);c.stroke();c.restore();
        write(c,value.slice(1),132,118,82,'#f0f8e9',870,'left',168);
      }else write(c,value,106,118,82,'#f0f8e9',870,'left',207);
      write(c,'°C',351,116,41,'#d0e6cf',750,'right',47);
      g.tex.needsUpdate=true;
    }

    let dead=false;
    const valid=f=>f&&Array.isArray(f.profile)&&f.profile.length===COUNT&&f.profile.every(Number.isFinite)&&
      Number.isFinite(f.xM)&&Number.isFinite(f.tempC);
    const accepts=(q,f)=>!!(!dead&&q?.ok&&q.positions===positions&&valid(f?.a)&&valid(f?.b)&&
      Object.hasOwn(metals,q.params?.materialA)&&Object.hasOwn(metals,q.params?.materialB));
    function update(q,frame){
      if(!accepts(q,frame))return false;
      const c=opts.thermalColor||root.HeatRailEvidence?.thermalColor;
      const reading=opts.reading||root.HeatRailEvidence?.reading;
      if(typeof c!=='function'||typeof reading!=='function')return false;
      const read=reading(q,frame);
      bathPaint(q.params.bathC);
      bathDial?.sync(q.params.bathC);
      const coldStart=frame.t===0;
      updateProbe(a,frame.a,q.params.materialA,c,read.a,coldStart);updateProbe(b,frame.b,q.params.materialB,c,read.b,coldStart);
      return true;
    }
    // Keep one lit program for painted parts, brushed stock and laminated LCDs.
    // A shared 1x1 neutral map avoids a new program for plain solids. The
    // original unlit thermal surfaces and their texture coordinates stay out.
    if(localStudio){
      const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
      white.needsUpdate=true;bag.add(white);
      for(const m of bag)if(m.isMeshStandardMaterial){
        const finish=lcdFaces.has(m) ? 2 : m.map ? 1 : 0;
        if(!m.map)m.map=white;
        studioCards(m,finish);
      }
      lcdFaces.clear();
    }
    // Built only after all geometry edits. The r160 mesh raycaster then
    // rejects local box misses before testing the same original triangles.
    for(const g of bag)if(g.isBufferGeometry&&!g.boundingBox)g.computeBoundingBox();
    const anchors=Object.freeze({A:a.p,B:b.p,'readout-A':a.gauge.node,'readout-B':b.gauge.node,
      'contact-A':a.pin,'contact-B':b.pin,boundary:bathBadge.node});
    const probeRoots=Object.freeze({A:a.p,B:b.p});
    function dispose(){
      if(dead)return;dead=true;rig.removeFromParent();
      for(const res of bag)res.dispose?.();bag.clear();shapes.clear();
    }
    const materialKeys=a.selector?Object.freeze({A:a.selector,B:b.selector}):null;
    return Object.freeze({root:rig,anchors,probeRoots,accepts,update,dispose,...(bathDial?{bathDial}:{}),...(clock?{clock}:{}),...(materialKeys?{materialKeys}:{}),
      ...(a.swivel?{meters:Object.freeze({A:{body:a.body,swivel:a.swivel},B:{body:b.body,swivel:b.swivel}})}:{})});
  }

  // This local r160 stage uses a single orthographic camera. For fixed
  // metalness and roughness, the lighting response is affine in the
  // surface texel. Evaluate its two coefficients at vertices, including
  // the view-dependent studio cards. Sample the real maps at fragments.
  // This interpolates highlights on curved parts. It does not bake a view.
  const benchVertex=`
      #include <common>
      #include <bsdfs>
      #include <lights_pars_begin>
      #include <lights_physical_pars_fragment>
      uniform vec3 diffuse;
      uniform mat3 mapTransform;
      uniform float benchMode,metalness,roughness;
      varying vec3 vBias,vScale;
      varying vec2 vBenchUv;
      void main(){
        vec3 N=normalize(normalMatrix*normal);
        vec3 eye=vec3(0.,0.,1.);
        vec3 irr=ambientLightColor;
        #if NUM_HEMI_LIGHTS > 0
          irr+=getHemisphereLightIrradiance(hemisphereLights[0],N);
        #endif
        vec3 slope=vec3(0.),bias=vec3(0.);
        float alpha=roughness*roughness;
        #if NUM_DIR_LIGHTS > 0
        for(int i=0;i<NUM_DIR_LIGHTS;i++){
          vec3 l=directionalLights[i].direction;
          vec3 h=normalize(l+eye);
          float nl=saturate(dot(N,l)),nv=saturate(N.z),nh=saturate(dot(N,h));
          float f=F_Schlick(0.,1.,saturate(h.z));
          vec3 e=nl*directionalLights[i].color;
          vec3 spec=e*(V_GGX_SmithCorrelated(alpha,nl,nv)*D_GGX(alpha,nh));
          irr+=e;
          slope+=spec*(1.-f);
          bias+=spec*f;
        }
        #endif
        if(benchMode>0.){
          vec3 r = inverseTransformDirection(reflect(-eye, N), viewMatrix);
          vec3 bench = (modelMatrix*vec4(position,1.)).xyz - vec3(4.5,1.5,0.);
          r = normalize(r + bench * .043);
          float w = .045 + roughness * .56;
          float sky = smoothstep(.48-w,.48+w,r.y);
          float floorLight = 1.-smoothstep(-.24-w,-.24+w,r.y);
          float ceiling = smoothstep(.83-w,.83+w,r.y);
          float key = (1.-smoothstep(.17-w,.17+w,abs(r.x+.39))) * smoothstep(.26,.55,r.z);
          float rim = (1.-smoothstep(.12-w,.12+w,abs(r.z+.55))) * smoothstep(.37,.68,r.x);
          float strip = (1.-smoothstep(.13-w,.13+w,abs(r.y-.43))) * smoothstep(.18,.59,-r.z);
          float panel = 1.-smoothstep(.11-w,.11+w,abs(r.x-.22));
          vec3 studio = vec3(.35 + .26*sky + .22*floorLight + 1.53*ceiling);
          studio *= 1.-.48*panel*smoothstep(.25,.56,r.z);
          studio += (vec3(2.4,2.25,2.15)*key + vec3(2.2,2.56,2.86)*(rim+strip))*(1.-roughness);
          vec2 brdf=DFGApprox(N,eye,roughness);
          slope+=studio*brdf.x;
          bias+=studio*brdf.y;
        }
        float lcd=step(1.5,benchMode);
        vec3 tint=diffuse*((1.-metalness)*RECIPROCAL_PI*irr+metalness*slope);
        vBias=bias+.04*(1.-metalness)*slope+lcd*tint;
        vScale=mix(tint,vec3(.86),lcd);
        vBenchUv=(mapTransform*vec3(uv,1.)).xy;
        gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
      }
    `;
  const benchFragment=`
      uniform sampler2D map;
      uniform float benchMode;
      varying vec3 vBias,vScale;
      varying vec2 vBenchUv;
      void main(){
        vec3 lit=vBias+vScale*texture2D(map,vBenchUv).rgb;
        gl_FragColor=vec4(lit,1.);
        if(benchMode<2.){
          #include <tonemapping_fragment>
        }
        #include <colorspace_fragment>
      }
    `;
  function studioCards(m,finish){
    m.onBeforeCompile=shader=>{
      shader.uniforms.benchMode={value:finish};
      shader.vertexShader=benchVertex;
      shader.fragmentShader=benchFragment;
    };
  }

  function lightBench(T,doc,scene){
    const sheet=(w,h,draw)=>{
      const c=doc?.createElement?.('canvas');if(!c)return null;
      c.width=w;c.height=h;const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx?.fillRect)return null;
      draw(ctx);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
    };
    scene.background=new T.Color(0xeaf0f5);
    scene.add(new T.HemisphereLight(0xf7fbff,0xb2bfce,1.87));
    for(const [color,power,x,y,z] of [[0xfff3e7,1.7,-5,10,7],[0xddeaff,.90,6,4,-7],[0xe5edf4,.36,0,-6,4]]){
      const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);scene.add(light);
    }
    // Static open frame. The long shadows lift with each part's clearance;
    // the short ones actually join all eight soles. No mobile probe is baked.
    const floor=sheet(640,320,c=>{
      const stamp=(x,z,w,d,blur,alpha)=>{
        c.shadowColor='rgba(15,33,49,'+alpha+')';c.shadowBlur=blur*32;
        c.shadowOffsetX=1024;c.fillStyle='#000';
        c.fillRect(320+32*(x-4.5-w/2)-1024,160+32*(z-d/2),w*32,d*32);
      };
      stamp(4.85,-.28,14.5,5.3,1.1,.12);stamp(-.93,-.24,2.7,5.48,.63,.27);
      for(const side of [-1,1]){
        stamp(4.62,side*2.65-.06,14.1,.36,.25,.36);
        stamp(5.88,side*BAY_Z-.45,10.94,1.22,1.15,.19);
        for(const x of [-2.35,1.25,9.47,11.29]){
          stamp(x,side*2.39,.50,.44,.19,.38);stamp(x,side*2.39,.445,.368,.053,.86);
        }
      }
      for(const x of [-2.35,-1.28,1.25,9.47,11.29])stamp(x+.056,-.055,.39,5.25,.25,.32);
      stamp(5.61,3.79,11,.41,.36,.30);stamp(5.6,2.97,4.1,.53,.37,.31);
    });
    let shadow;
    if(floor){
      shadow=new T.Mesh(new T.PlaneGeometry(20,10),new T.MeshBasicMaterial({map:floor,transparent:true,depthWrite:false,toneMapped:false}));
      shadow.name='heat-rail-soft-shadow';shadow.position.set(4.5,-.199,0);shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-10;scene.add(shadow);
    }
    return {shadow,dispose(){
      floor?.dispose();
      if(shadow){shadow.material.dispose();shadow.geometry.dispose();}
    }};
  }

  function createStage(canvas,opts={}){
    const T=opts.THREE||root.THREE,positions=opts.positions||root.HeatRailCore?.POSITIONS;
    if(!T?.WebGLRenderer||!canvas?.getBoundingClientRect||positions?.[0]!==0||positions.at(-1)!==WINDOW_M)return null;
    let renderer;
    // Restrict retention to the small touch bench. An ordinary WebGL
    // drawing buffer may be cleared as soon as the compositor takes it.
    const retain=T.REVISION==='160'&&canvas.clientWidth>0&&canvas.clientWidth<=420&&
      root.matchMedia?.('(pointer: coarse)').matches===true;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'default',preserveDrawingBuffer:retain});}
    catch(e){opts.onError?.(e);return null;}
    const doc=canvas.ownerDocument||root.document;
    let apparatus;
    try{apparatus=buildApparatus({...opts,THREE:T,positions,document:doc,standaloneSwivel:true,nativeBathDial:true,standaloneClock:true,standaloneMaterialSelector:true,nativeRulerNearFace:true});}
    catch(e){renderer.dispose?.();throw e;}
    if(!apparatus){renderer.dispose?.();return null;}
    const {root:rig,anchors,probeRoots}=apparatus;
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.84;
    const scene=new T.Scene();scene.name='heat-rail-scene';
    const camera=new T.OrthographicCamera(-10,10,6,-6,.1,165);camera.name='heat-rail-camera';
    const studio=lightBench(T,doc,scene),shadow=studio.shadow;scene.add(rig);
    const target=new T.Vector3(4.49,1.49,.03),corners=[];
    for(const x of [-2.64,11.73])for(const y of [-.196,3.18])for(const z of [-2.88,4.14])corners.push(new T.Vector3(x,y,z));
    const state={ready:false,contextLost:false,frameTime:null,presentationBlocked:false,probeFocusAvailable:false,bathFocusAvailable:false};
    let dead=false,lost=false,drawn=false,cache=null,frameSize=null,submitted=null;
    const buffer=gl=>[gl?.drawingBufferWidth,gl?.drawingBufferHeight];
    const contextLive=gl=>(!renderer.getContext||!!gl)&&(!gl?.canvas||gl.canvas===canvas)&&!gl?.isContextLost?.();
    const contextReady=gl=>contextLive(gl)&&buffer(gl).every(n=>n===undefined||Number.isFinite(n)&&n>1);
    // A real WebGL context owns a canvas and drawing buffer. Older CPU
    // geometry adapters expose only their loss flag, not a context identity.
    const identified=gl=>!!gl&&(!!gl.canvas||buffer(gl).some(n=>n!==undefined));
    const sameContext=(a,b)=>a===b||!identified(a)&&!identified(b);
    const hasLostContext=()=>lost||renderer.getContext?.()?.isContextLost?.()===true;
    function invalidate(){drawn=state.ready=false;state.probeFocusAvailable=false;state.bathFocusAvailable=false;state.materialFocusAvailable=false;submitted=null;}
    function refuse(){invalidate();state.presentationBlocked=true;state.contextLost=hasLostContext();cache=null;return false;}
    const nearTokens=new WeakSet(),clockTokens=new WeakSet(),clockReceipts=new WeakSet(),focusYaw=FRONT_VIEW.yaw,focusPitch=FRONT_VIEW.pitch;
    // Only the original solid rails and their bound temperature strips.
    const railFaces=new Map(),railTaps=new WeakMap();
    for(const id of ['A','B'])for(const name of ['metal','thermal-top','thermal-under','thermal-side-near','thermal-side-far']){
      const part=rig.getObjectByName('heat-rail-'+name+'-'+id);if(part)railFaces.set(part,id);
    }
    const projection=(p,cam,r)=>{const z=p.clone().project(cam);return [r.width*(z.x+1)/2,r.height*(1-z.y)/2,z.z];};
    function focusUsable(token,q){
      if(!nearTokens.has(token)||!q?.ok||dead)return false;
      const r=canvas.getBoundingClientRect();
      if(token.one&&Math.abs(q.params.distA-q.params.distB)<=.030000000001)return false;
      return r.width===token.width&&r.height===token.height&&
        ['A','B'].every(id=>Math.abs(q.params['dist'+id]*SCALE-token.anchor[id])<=.50000001&&apparatus.meters[id].swivel.rotation.y===0);
    }
    function focusPossible(q,r,one=null){
      return !!r&&r.width>=300&&r.width<=420&&r.height>=220&&q?.ok&&
        (one===null?Math.abs(q.params.distA-q.params.distB)<=.030000000001:
          (one==='A'||one==='B')&&Math.abs(q.params.distA-q.params.distB)>.030000000001)&&
        apparatus.meters.A.swivel.rotation.y===0&&apparatus.meters.B.swivel.rotation.y===0&&
        probeRoots.A.userData.xM===q.params.distA&&probeRoots.B.userData.xM===q.params.distB;
    }
    const canProbeFocus=(q,one=null)=>focusPossible(q,presentedRect(),one);
    function makeProbeFocus(q,one=null){
      if(!canProbeFocus(q,one))return null;
      const r=presentedRect(),p=probeRoots,A=p.A.position.x,B=p.B.position.x,ids=one?[one]:['A','B'],
        x0=one?p[one].position.x:Math.min(A,B),x1=one?x0:Math.max(A,B),span=one?1.5:1.25,
        left=Math.max(0,x0-span),right=Math.min(LENGTH,x1+span),
        centre=new T.Vector3((x0+x1)/2,1.45,.6),test=camera.clone(),yaw=one?0:focusYaw,pitch=one?.17:focusPitch;
      test.position.copy(centre).addScaledVector(new T.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)),49);
      test.up.set(-Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),-Math.cos(yaw)*Math.sin(pitch));test.lookAt(centre);test.updateMatrixWorld(true);
      const bound=new T.Box3(),ruler=rig.getObjectByName('heat-rail-ruler-print'),vec=new T.Vector3(),shift=new T.Vector3();
      function grow(P){bound.expandByPoint(P.clone().applyMatrix4(test.matrixWorldInverse));}
      if(!ruler)return null;
      for(const id of ids)p[id].traverseVisible(o=>{
        if(!o.isMesh)return;const a=o.geometry.attributes.position;
        for(let i=0;i<a.count;i++){vec.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);grow(vec.clone().add(shift.set(-.5,0,0)));grow(vec.clone().add(shift.set(.5,0,0)));}
      });
      for(const x of [left,right])for(const y of [-.297,.297])grow(ruler.localToWorld(new T.Vector3(x-LENGTH/2,y,0)));
      const m=bound.getCenter(new T.Vector3());
      // The A-only front view tightly frames the former lower edge.
      // Re-centre its existing margins on the shoe, with no zoom change.
      const shoe=one==='A'&&rig.getObjectByName('heat-rail-ruler-rider-A');
      if(shoe){
        const p=shoe.geometry.attributes.position;
        let low=bound.min.y;
        for(let i=0;i<p.count;i++)low=Math.min(low,vec.fromBufferAttribute(p,i).applyMatrix4(shoe.matrixWorld).applyMatrix4(test.matrixWorldInverse).y);
        m.y+=(low-bound.min.y)/2;
      }
      const offset=new T.Vector3(m.x+(one?.1:0),m.y,0).applyQuaternion(test.quaternion);
      test.position.add(offset);test.updateMatrixWorld(true);
      const aspect=r.width/r.height;let h=Math.max(((bound.max.x-bound.min.x)/2+.18)/aspect,(bound.max.y-bound.min.y)/2+.18);
      test.left=-h*aspect;test.right=h*aspect;test.bottom=-h;test.top=h;test.updateProjectionMatrix();
      if(one){
        // At tall/narrow sizes reserve the actual upper-right return button
        // while retaining the whole padded probe and its original ruler.
        const screen=rig.getObjectByName('heat-rail-probe-readout-'+one),envelope=[];
        if(!screen)return null;
        for(const x of [-.6005,.6005])for(const y of [-.275,.275])for(const dx of [-.5,.5])
          envelope.push(projection(screen.localToWorld(new T.Vector3(x,y,0)).add(new T.Vector3(dx,0,0)),test,r));
        const top=Math.min(...envelope.map(z=>z[1])),right=Math.max(...envelope.map(z=>z[0]));
        if(right>=r.width-84&&top<=52){
          const yTop=h*(1-2*top/r.height),normalised=1-108/r.height;
          h=Math.max(h,((bound.max.y-bound.min.y)/2+.18+yTop)/(1+normalised));
          const pad=Math.max(0,yTop-h*normalised);
          test.left=-h*aspect;test.right=h*aspect;test.bottom=-h;test.top=h;test.updateProjectionMatrix();
          test.position.add(new T.Vector3(0,pad,0).applyQuaternion(test.quaternion));test.updateMatrixWorld(true);
        }
      }
      const parts=[];rig.traverseVisible(o=>{if(o.isMesh&&o.material.visible){
        // The live rigid scene is unchanged during this one focus query.
        // Exact world AABB can only reject misses; ambiguous mesh types
        // continue to Three's original full raycast (no hit exceptions).
        let bounds=null;
        if(!o.isInstancedMesh&&!o.isSkinnedMesh&&!o.morphTargetInfluences?.length&&o.geometry?.attributes?.position){
          if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
          const box=o.geometry.boundingBox;if(box&&!box.isEmpty())bounds=box.clone().applyMatrix4(o.matrixWorld).expandByScalar(1e-5);
        }
        parts.push({o,bounds});
      }});
      const ray=new T.Raycaster(),first=(xy)=>{
        if(xy[0]<0||xy[0]>r.width||xy[1]<0||xy[1]>r.height)return null;
        ray.setFromCamera(new T.Vector2(2*xy[0]/r.width-1,1-2*xy[1]/r.height),test);
        return ray.intersectObjects(parts.filter(a=>!a.bounds||ray.ray.intersectsBox(a.bounds)).map(a=>a.o),false)[0]?.object||null;
      },own=(o,id)=>{for(;o;o=o.parent)if(o===p[id])return true;return false;};
      // Focus has exactly one close control at upper right. Reserve its
      // conservative physical CSS footprint, not a fictitious canvas hotspot.
      const clear=xy=>xy[0]>=0&&xy[0]<=r.width&&xy[1]>=0&&xy[1]<=r.height&&
        !(xy[0]>=r.width-84&&xy[1]<=52);
      for(const id of ids){
        const meter=rig.getObjectByName('heat-rail-probe-readout-'+id);if(!meter)return null;
        // The same fixed near camera allows one centimetre adjustment in
        // either direction. Reserve the entire actual readout envelope at
        // those end positions, including the single top-right return control.
        const samples=[];
        for(const x of [-.6005,.6005])for(const y of [-.275,.275])for(const dx of [-.5,.5])samples.push(projection(meter.localToWorld(new T.Vector3(x,y,0)).add(new T.Vector3(dx,0,0)),test,r));
        if(samples.some(a=>a[0]<0||a[0]>r.width||a[1]<0||a[1]>r.height)||
          Math.max(...samples.map(a=>a[0]))>=r.width-84&&Math.min(...samples.map(a=>a[1]))<=52)return null;
        const top=projection(meter.localToWorld(new T.Vector3(0,.275,0)),test,r),bottom=projection(meter.localToWorld(new T.Vector3(0,-.275,0)),test,r);
        if(Math.hypot(top[0]-bottom[0],top[1]-bottom[1])<20)return null;
        if(one){
          // A separated observation needs the original physical LCD's
          // digits, not just a larger card or a visible empty panel.
          // Use the actual local texture; a failed read never opens focus.
          const im=meter.material.map?.image,c=im?.getContext?.('2d');
          if(!c||im.width!==370||im.height!==172)return null;
          let data;try{data=c.getImageData(0,0,370,172).data;}catch(_){return null;}
          let x0=370,x1=-1,y0=172,y1=-1;
          for(let y=0;y<172;y++)for(let x=106;x<318;x++){
            const i=(y*370+x)*4;
            if(data[i]>=215&&data[i+1]>=220&&data[i+2]>=205&&data[i+3]>220){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
          }
          if(x1<=x0||y1<=y0)return null;
          const glyph=(x,y)=>projection(meter.localToWorld(new T.Vector3((x/370-.5)*1.201,(.5-y/172)*.550,0)),test,r),
            a=glyph((x0+x1)/2,y0),b=glyph((x0+x1)/2,y1);
          if(Math.hypot(a[0]-b[0],a[1]-b[1])<10)return null;
          for(let j=0;j<3;j++)for(let k=0;k<3;k++){
            const xy=glyph(x0+(x1-x0)*(j+.5)/3,y0+(y1-y0)*(k+.5)/3);
            if(!clear(xy)||first(xy)!==meter)return null;
          }
        }
        for(const x of [-.45,0,.45])for(const y of [-.16,0,.16]){const xy=projection(meter.localToWorld(new T.Vector3(x,y,0)),test,r);if(!clear(xy)||first(xy)!==meter)return null;}
        // Test a genuine 24px square of visible matching probe rays. This is
        // a bounded sample, not an inflated selection region or a new grab rule.
        const centre=projection(meter.getWorldPosition(new T.Vector3()),test,r);let reachable=false;
        for(const dx of [8,-8,0,12,-12])for(const dy of [-4,0,4,8,-8]){
          if(reachable)continue;let okay=true;
          for(const y of [-12,-6,0,6,12])for(const x of [-12,-6,0,6,12])if(okay){const xy=[centre[0]+dx+x,centre[1]+dy+y];if(!clear(xy)||!own(first(xy),id))okay=false;}
          reachable=okay;
        }
        if(!reachable)return null;
      }
      let ticks=0,major=0;
      for(let cm=0;cm<=22;cm++)if(cm*.5>=left&&cm*.5<=right){
        const xy=projection(ruler.localToWorld(new T.Vector3(cm*.5-LENGTH/2,0,0)),test,r);
        if(clear(xy)&&first(xy)===ruler){
          ticks++;
          if(cm%5===0||cm===22){
            // Use the original etched-number texture's actual digit area,
            // not a separate float label or the stroke at its tick.
            const text=String(cm),span=text.length*(cm>=20?18:22)+(text.length-1)*6,
              start=cm===0?9:cm===22?873-span:cm/22*880-span*.5-(cm===20?4:0),
              xx=(start+span*.5)/880*LENGTH-LENGTH*.5,y1=.594*(.5-53/160),y2=.594*(.5-144/160),
              a=projection(ruler.localToWorld(new T.Vector3(xx,y1,0)),test,r),b=projection(ruler.localToWorld(new T.Vector3(xx,y2,0)),test,r);
            if(Math.hypot(a[0]-b[0],a[1]-b[1])>=10&&[a,b].every(z=>clear(z)&&first(z)===ruler))major++;
          }
        }
      }
      if(ticks<3||major<1)return null;
      const token=Object.freeze({width:r.width,height:r.height,anchor:Object.freeze({A,B}),...(one?{one}:{}),
        position:Object.freeze(test.position.toArray()),quaternion:Object.freeze(test.quaternion.toArray()),up:Object.freeze(test.up.toArray()),lens:Object.freeze([test.left,test.right,test.top,test.bottom])});
      nearTokens.add(token);return token;
    }
    // The existing pair of clock faces is a local camera destination, not
    // another renderer, duplicate instrument or a pickable overlay.
    const clockFaces=apparatus.clock?.displays;
    const bathNode=apparatus.bathDial?.node,bathFace=bathNode?.getObjectByName('heat-rail | calibrated setpoint bezel print'),bathId='bath-ring';
    let bathInk=null,bathCache=null;
    const clockPose=id=>JSON.stringify([camera.matrixWorld.toArray(),camera.projectionMatrix.toArray(),...(id===bathId?[bathFace]:Object.values(clockFaces||{})).map(o=>o.matrixWorld.toArray())]);
    const clockTriangles=()=>Number.isFinite(renderer.info?.render?.triangles)&&renderer.info.render.triangles>0;
    function clockFaceAt(x,y){
      const r=presentedRect();
      if(!clockFaces||!clockTriangles()||!r||!Number.isFinite(x+y)||x<r.left||x>=r.left+r.width||y<r.top||y>=r.top+r.height)return null;
      const ray=new T.Raycaster(),parts=[];
      ray.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),camera);
      rig.traverseVisible(o=>{if(o.isMesh&&o.material.visible)parts.push(o);});
      const first=ray.intersectObjects(parts,false)[0]?.object,id=Object.keys(clockFaces).find(k=>clockFaces[k]===first)||(first===bathFace&&state.bathFocusAvailable?bathId:null);
      if(!id)return null;
      const receipt=Object.freeze({id,x,y,width:r.width,height:r.height,pose:clockPose(id)});clockReceipts.add(receipt);return receipt;
    }
    function clockFocusUsable(token){
      if(!clockTokens.has(token)||dead||!clockFaces)return false;
      const r=canvas.getBoundingClientRect();
      return r.width===token.width&&r.height===token.height;
    }
    function fitLocalCamera(node,face,r){
      const points=[],vec=new T.Vector3();
      node.traverseVisible(o=>{if(!o.isMesh||!o.geometry?.attributes?.position)return;const a=o.geometry.attributes.position;
        for(let i=0;i<a.count;i++)points.push(vec.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).clone());});
      if(!points.length)return null;
      const normal=new T.Vector3(0,0,1).transformDirection(face.matrixWorld),up=new T.Vector3(0,1,0).transformDirection(face.matrixWorld),
        test=camera.clone(),centre=new T.Box3().setFromPoints(points).getCenter(new T.Vector3());
      test.position.copy(centre).addScaledVector(normal,49);test.up.copy(up);test.lookAt(centre);test.updateMatrixWorld(true);
      const bound=new T.Box3().setFromPoints(points.map(p=>p.clone().applyMatrix4(test.matrixWorldInverse))),mid=bound.getCenter(new T.Vector3()),aspect=r.width/r.height,footer=56,
        h=Math.max(((bound.max.x-bound.min.x)/2+.12)/aspect,((bound.max.y-bound.min.y)/2+.12)/(1-footer/r.height));
      test.position.add(new T.Vector3(mid.x,mid.y-h*footer/r.height,0).applyQuaternion(test.quaternion));test.updateMatrixWorld(true);
      test.left=-h*aspect;test.right=h*aspect;test.bottom=-h;test.top=h;test.updateProjectionMatrix();
      const clear=xy=>xy[0]>=0&&xy[0]<=r.width&&xy[1]>=0&&xy[1]<=r.height-footer&&Math.abs(xy[2])<=1;
      if(points.some(p=>!clear(projection(p,test,r))))return null;
      const ray=new T.Raycaster(),parts=[];rig.traverseVisible(o=>{if(o.isMesh&&o.material.visible)parts.push(o);});
      function first(xy){
        if(!clear(xy))return null;ray.setFromCamera(new T.Vector2(2*xy[0]/r.width-1,1-2*xy[1]/r.height),test);
        return ray.intersectObjects(parts,false)[0]?.object||null;
      }
      return {test,clear,first};
    }
    // Measure the original native-number ink once, on its real annulus.
    // A small or unavailable native surface offers no local dial view.
    function bathDigits(){
      if(bathInk)return bathInk;
      if(!bathFace)return null;
      const im=bathFace.material?.map?.image;if(im?.width!==522||im.height!==522)return null;
      const data=im.getContext?.('2d')?.getImageData(0,0,522,522).data;if(!data)return null;
      const sets=[40,60,80].map(n=>{
        const a=(n-60)*Math.PI/30,px=261+Math.sin(a)*.810*300,py=261-Math.cos(a)*.810*300,pts=[];
        for(let y=Math.max(0,Math.floor(py-20));y<Math.min(522,Math.ceil(py+20));y++)for(let x=Math.max(0,Math.floor(px-26));x<Math.min(522,Math.ceil(px+26));x++){
          const u=(x+.5-261)/300,v=(261-y-.5)/300,i=(y*522+x)*4;
          if(Math.hypot(u,v)>=.728&&data[i]<160&&data[i+1]<165&&data[i+2]<150&&data[i+3]>220)pts.push(new T.Vector3(u,v,0));
        }
        return pts;
      });
      if(sets.some(p=>p.length<30))return null;
      bathInk=sets;return sets;
    }
    function bathNearToken(r,fresh=false){
      if(!bathNode||!bathFace||!r||r.width<300||r.height<220)return null;
      if(!fresh&&bathCache?.width===r.width&&bathCache.height===r.height)return bathCache.token;
      let token=null;
      try{
        const fit=fitLocalCamera(bathNode,bathFace,r),sets=bathDigits();
        if(fit&&sets){
          const {test,clear,first}=fit,proj=(p,o=bathFace)=>projection(o.localToWorld(p.clone()),test,r);
          const groups=sets.map(ps=>ps.map(p=>proj(p)));
          const readable=groups.every(ps=>{
            const ys=ps.map(p=>p[1]);
            if(Math.max(...ys)-Math.min(...ys)<10||ps.some(p=>!clear(p)))return false;
            const k=Math.max(1,Math.floor(ps.length/24));
            return ps.every((p,i)=>i%k!==0||first(p)===bathFace)&&first(ps[0])===bathFace&&first(ps.at(-1))===bathFace;
          });
          let ticks=readable,wheel=ticks;
          if(ticks)for(let n=40;n<=80;n++){
            const a=(n-60)*Math.PI/30;if(first(proj(new T.Vector3(Math.sin(a)*.70,Math.cos(a)*.70,0)))!==bathFace){ticks=false;break;}
          }
          const owner=apparatus.bathDial.wheel;
          if(ticks)for(let i=0;i<24;i++){
            const a=i*Math.PI/12;let hit=first(proj(new T.Vector3(.35*Math.sin(a),.35*Math.cos(a),.578),bathNode));
            for(;hit&&hit!==owner;hit=hit.parent){}if(hit!==owner){wheel=false;break;}
          }
          if(readable&&ticks&&wheel)token=Object.freeze({width:r.width,height:r.height,position:Object.freeze(test.position.toArray()),
            quaternion:Object.freeze(test.quaternion.toArray()),up:Object.freeze(test.up.toArray()),lens:Object.freeze([test.left,test.right,test.top,test.bottom])});
        }
      }catch(_){}
      bathCache={width:r.width,height:r.height,token};return token;
    }
    // Both existing material keys and their fixed A/B letters stay in one
    // optical view. The small positive yaw separates the two fore/aft
    // assemblies; the level lens prevents B's identity disappearing behind A.
    let materialCache=null;
    function materialNearToken(r){
      if(!apparatus.materialKeys||!r||r.width<300||r.height<232)return null;
      if(materialCache?.width===r.width&&materialCache.height===r.height)return materialCache.token;
      let token=null;
      try{
        const ids=['A','B'],tags=ids.map(id=>rig.getObjectByName('heat-rail-identification-plate-'+id)),
          labels=ids.map(id=>rig.getObjectByName('heat-rail-letter-'+id)),
          plates=ids.map(id=>apparatus.materialKeys[id].faces[0].plate.node),
          points=[],vec=new T.Vector3();
        for(const tag of tags)tag.traverseVisible(o=>{
          if(!o.isMesh)return;const a=o.geometry.attributes.position;
          for(let i=0;i<a.count;i++)points.push(vec.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).clone());
        });
        const centre=new T.Box3().setFromPoints(points).getCenter(new T.Vector3()),test=camera.clone(),yaw=Math.PI/12;
        test.position.copy(centre).addScaledVector(new T.Vector3(Math.sin(yaw),0,Math.cos(yaw)),49);
        test.up.set(0,1,0);test.lookAt(centre);test.updateMatrixWorld(true);
        const box=new T.Box3().setFromPoints(points.map(p=>p.clone().applyMatrix4(test.matrixWorldInverse))),
          mid=box.getCenter(new T.Vector3()),aspect=r.width/r.height,footer=56,
          half=Math.max(((box.max.x-box.min.x)/2+.10)/aspect,((box.max.y-box.min.y)/2+.10)/(1-footer/r.height));
        test.position.add(new T.Vector3(mid.x,mid.y-half*footer/r.height,0).applyQuaternion(test.quaternion));test.updateMatrixWorld(true);
        test.left=-half*aspect;test.right=half*aspect;test.bottom=-half;test.top=half;test.updateProjectionMatrix();
        const clear=xy=>xy[0]>=0&&xy[0]<=r.width&&xy[1]>=0&&xy[1]<=r.height-footer&&Math.abs(xy[2])<=1,
          ray=new T.Raycaster(),parts=[];
        rig.traverseVisible(o=>{if(o.isMesh&&o.material.visible)parts.push(o);});
        const at=(o,x,y)=>projection(o.localToWorld(new T.Vector3(x,y,0)),test,r);
        const first=(xy,o)=>{
          if(!clear(xy))return false;
          ray.setFromCamera(new T.Vector2(2*xy[0]/r.width-1,1-2*xy[1]/r.height),test);
          return ray.intersectObjects(parts,false)[0]?.object===o;
        };
        const readable=points.every(p=>clear(projection(p,test,r)))&&plates.every(o=>{
          const {width,height}=o.geometry.parameters,a=at(o,0,-height/2),b=at(o,0,height/2);
          if(Math.hypot(a[0]-b[0],a[1]-b[1])<44)return false;
          for(const x of [-.4,-.2,0,.2,.4])for(const y of [-.4,-.2,0,.2,.4])if(!first(at(o,x*width,y*height),o))return false;
          return true;
        })&&labels.every(o=>{
          // The plate's rounded support can obscure a corner, not its
          // printed A/B identity. Qualify the actual existing light ink.
          const im=o.material.map.image,data=im.getContext('2d').getImageData(0,0,im.width,im.height).data,
            ink=[],{width,height}=o.geometry.parameters;
          for(let y=0;y<im.height;y++)for(let x=0;x<im.width;x++)if(data[4*(y*im.width+x)]>190)ink.push([(x+.5)/im.width-.5,.5-(y+.5)/im.height]);
          if(ink.length<30)return false;
          const stride=Math.max(1,Math.floor(ink.length/32));
          return ink.every((p,i)=>i%stride!==0||first(at(o,p[0]*width,p[1]*height),o))&&first(at(o,ink.at(-1)[0]*width,ink.at(-1)[1]*height),o);
        });
        if(readable)token=Object.freeze({kind:'material',width:r.width,height:r.height,position:Object.freeze(test.position.toArray()),
          quaternion:Object.freeze(test.quaternion.toArray()),up:Object.freeze(test.up.toArray()),lens:Object.freeze([test.left,test.right,test.top,test.bottom])});
      }catch(_){}
      materialCache={width:r.width,height:r.height,token};return token;
    }
    function makeMaterialFocus(){
      const r=presentedRect();
      if(!r||!state.materialFocusAvailable||!clockTriangles())return null;
      const token=materialNearToken(r);if(token)clockTokens.add(token);return token;
    }
    function makeClockFocus(receipt){
      if(!clockReceipts.has(receipt)||!clockFaces)return null;
      const hit=clockFaceAt(receipt.x,receipt.y),r=presentedRect();
      if(!hit||hit.id!==receipt.id||hit.pose!==receipt.pose||hit.width!==receipt.width||hit.height!==receipt.height||
         !r||r.width<300||r.height<220)return null;
      if(receipt.id===bathId){
        const token=bathNearToken(r,true);if(token)clockTokens.add(token);return token;
      }
      const fit=fitLocalCamera(apparatus.clock.node,clockFaces.clock,r);if(!fit)return null;
      const {test,first}=fit;
      for(const face of Object.values(clockFaces)){
        const {width,height}=face.geometry.parameters;
        for(const x of [-.42,0,.42])for(const y of [-.38,0,.38]){
          const xy=projection(face.localToWorld(new T.Vector3(x*width,y*height,0)),test,r);if(first(xy)!==face)return null;
        }
      }
      // Both physical switches remain genuinely reachable from this camera.
      for(const [owner,name] of [[apparatus.clock.button,'heat-rail-stopwatch-button-inscription'],[apparatus.clock.lap,'heat-rail-lap-M-inscription']]){
        const face=owner.getObjectByName(name);if(!face)return null;
        const {width,height}=face.geometry.parameters;
        for(const x of [-.34,0,.34])for(const y of [-.34,0,.34]){
          let object=first(projection(face.localToWorld(new T.Vector3(x*width,y*height,0)),test,r));
          for(;object&&object!==owner;object=object.parent){}if(object!==owner)return null;
        }
      }
      const token=Object.freeze({width:r.width,height:r.height,position:Object.freeze(test.position.toArray()),
        quaternion:Object.freeze(test.quaternion.toArray()),up:Object.freeze(test.up.toArray()),lens:Object.freeze([test.left,test.right,test.top,test.bottom])});
      clockTokens.add(token);return token;
    }
    function orient(r,c){
      const u=phase(finite(c.yaw,FRONT_VIEW.yaw)),v=phase(finite(c.pitch,FRONT_VIEW.pitch));
      camera.position.copy(target).addScaledVector(new T.Vector3(Math.sin(u)*Math.cos(v),Math.sin(v),Math.cos(u)*Math.cos(v)),49);
      camera.up.set(-Math.sin(u)*Math.sin(v),Math.cos(v),-Math.cos(u)*Math.sin(v));camera.lookAt(target);camera.updateMatrixWorld(true);
      if(shadow)shadow.visible=camera.position.y>target.y-.19;
      let x=0,y=0;
      for(const v of corners){const k=v.clone().applyMatrix4(camera.matrixWorldInverse);x=Math.max(x,Math.abs(k.x));y=Math.max(y,Math.abs(k.y));}
      const aspect=r.width/r.height,zoom=clamp(finite(c.zoom,1),.75,c.allowCrop===true?1.6:1),
        h=Math.max((x+.34)/aspect,y+.28)*1.025/zoom;
      camera.left=-h*aspect;camera.right=h*aspect;camera.bottom=-h;camera.top=h;camera.updateProjectionMatrix();
      state.probeFocused=false;delete state.clockFocused;
      const token=c.probeFocus;
      if(token&&nearTokens.has(token)&&r.width===token.width&&r.height===token.height){
        camera.position.fromArray(token.position);camera.quaternion.fromArray(token.quaternion);camera.up.fromArray(token.up);
        [camera.left,camera.right,camera.top,camera.bottom]=token.lens;camera.updateMatrixWorld(true);camera.updateProjectionMatrix();if(shadow)shadow.visible=camera.position.y>target.y-.19;state.probeFocused=true;
      }
      if(!state.probeFocused&&c.clockFocus&&clockFocusUsable(c.clockFocus)){
        const t=c.clockFocus;camera.position.fromArray(t.position);camera.quaternion.fromArray(t.quaternion);camera.up.fromArray(t.up);
        [camera.left,camera.right,camera.top,camera.bottom]=t.lens;camera.updateMatrixWorld(true);camera.updateProjectionMatrix();
        if(shadow)shadow.visible=camera.position.y>target.y-.19;state.clockFocused=true;
      }
      const dpi=clamp(finite(root.devicePixelRatio,1),1,1.75);
      if(!cache||cache[0]!==r.width||cache[1]!==r.height||cache[2]!==dpi){
        renderer.setPixelRatio(dpi);renderer.setSize(r.width,r.height,false);cache=[r.width,r.height,dpi];
      }
    }
    function presentedRect(){
      if(!drawn||dead||canvas.hidden)return null;
      const gl=renderer.getContext?.();
      if(hasLostContext()||!submitted||!sameContext(gl,submitted.gl)||!contextReady(gl)||
        buffer(gl).some((n,i)=>n!==submitted.buffer[i])||
        Number.isFinite(submitted.frame)&&renderer.info?.render?.frame!==submitted.frame){refuse();return null;}
      const r=canvas.getBoundingClientRect();
      // A retained backing buffer is not a fresh projection in a resized CSS box.
      if(!Number.isFinite(r.width+r.height)||r.width<30||r.height<30||
        !frameSize||r.width!==frameSize[0]||r.height!==frameSize[1]){invalidate();return null;}
      return r;
    }
    // Only successive, stationary-camera clamp samples can reuse pixels.
    // Compare actual geometry transforms, including both moving ruler riders.
    // The first drag sample, a new surface, changed textures and all other
    // interactions take the complete draw path. Never defer a measurement.
    function draw(r,gl,previous,moving){
      if(!retain||!moving||r.width>420||gl.getContextAttributes?.()?.preserveDrawingBuffer!==true){
        renderer.render(scene,camera);return null;
      }
      const view=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      const stamp={view,meshes:new Map(),dpi:renderer.getPixelRatio(),w:r.width,h:r.height};
      const last=previous?.drag;
      let reuse=last&&view.equals(last.view)&&stamp.dpi===last.dpi&&r.width===last.w&&r.height===last.h&&
        previous.gl===gl&&previous.buffer.every((n,i)=>n===buffer(gl)[i])&&
        previous.frame===renderer.info.render.frame;
      const area=new T.Box3(),local=new T.Matrix4();
      scene.traverseVisible(o=>{
        if(!o.isMesh)return;
        const prev=last?.meshes.get(o),world=o.matrixWorld,mat=o.material;
        if(!prev||prev.mat!==mat||prev.tex!==mat.map?.version)reuse=false;
        if(reuse&&prev.world.equals(world)){stamp.meshes.set(o,prev);return;}
        const geo=o.geometry;
        if(!geo.boundingBox)geo.computeBoundingBox();
        const box=geo.boundingBox.clone().applyMatrix4(local.multiplyMatrices(view,world));
        if(reuse)area.union(prev.box).union(box);
        stamp.meshes.set(o,{mat,tex:mat.map?.version,world:world.clone(),box});
      });
      if(!reuse||last.meshes.size!==stamp.meshes.size||area.isEmpty()){
        renderer.render(scene,camera);return stamp;
      }
      // Expand beyond pixel rounding and MSAA coverage. Keep all intersecting
      // geometry, including foreground occluders, using the same depth test.
      const w=r.width,h=r.height;
      area.min.x-=8/w;area.max.x+=8/w;area.min.y-=8/h;area.max.y+=8/h;
      const x=Math.floor((area.min.x+1)*w/2),y=Math.floor((area.min.y+1)*h/2);
      const dx=Math.ceil((area.max.x+1)*w/2)-x,dy=Math.ceil((area.max.y+1)*h/2)-y;
      if(!(dx>0&&dy>0&&dx*dy<w*h*.5)){renderer.render(scene,camera);return stamp;}
      // Culling must cover the rounded physical scissor, including its
      // outermost samples at fractional CSS sizes and pixel ratios.
      area.min.x-=6/w;area.max.x+=6/w;area.min.y-=6/h;area.max.y+=6/h;
      const hidden=[];
      try{
        for(const [o,{box}] of stamp.meshes){
          if(box.max.x<area.min.x||box.min.x>area.max.x||box.max.y<area.min.y||box.min.y>area.max.y){
            hidden.push([o,o.layers.mask]);o.layers.mask=0;
          }
        }
        renderer.setScissor(x,y,dx,dy);renderer.setScissorTest(true);
        renderer.render(scene,camera);
      }finally{
        for(const [o,mask] of hidden)o.layers.mask=mask;
        renderer.setScissorTest(false);
      }
      return stamp;
    }
    function render(q,frame,cameraState=FRONT_VIEW){
      const previous=submitted;
      invalidate();state.presentationBlocked=false;
      const gl=renderer.getContext?.();
      if(dead)return false;
      if(hasLostContext()||!contextLive(gl))return refuse();
      const r=canvas.getBoundingClientRect();
      if(!Number.isFinite(r.width+r.height)||r.width<30||r.height<30)return apparatus.accepts(q,frame);
      if(!apparatus.update(q,frame))return false;
      apparatus.clock?.sync(q,frame,cameraState);
      for(const id of ['A','B'])apparatus.materialKeys?.[id]?.sync(q.params['material'+id],cameraState.clockRunning===true,cameraState.couponDrag);
      if(cameraState.probeFocus&&!focusUsable(cameraState.probeFocus,q))orient(r,{...cameraState,probeFocus:null});else orient(r,cameraState);
      if(!contextReady(gl)||!sameContext(renderer.getContext?.(),gl))return refuse();
      const before=renderer.info?.render?.frame;
      scene.updateMatrixWorld(true);
      const drag=draw(r,gl,previous,cameraState.movingProbe===true&&frame.t===0);
      const after=renderer.info?.render?.frame,box=canvas.getBoundingClientRect();
      if(!sameContext(renderer.getContext?.(),gl)||!contextReady(gl)||!box||
        box.width!==r.width||box.height!==r.height||
        Number.isFinite(before)&&(!Number.isFinite(after)||after<=before)||
        state.clockFocused&&!clockTriangles())return refuse();
      submitted={gl,frame:after,buffer:buffer(gl),solution:q,drag};
      frameSize=[r.width,r.height];drawn=state.ready=true;state.contextLost=false;state.frameTime=frame.t;
      state.probeFocusAvailable=focusPossible(q,r)||focusPossible(q,r,'A');
      state.bathFocusAvailable=!!bathNearToken(r);
      state.materialFocusAvailable=clockTriangles()&&!!materialNearToken(r);
      return true;
    }
    function project(label){
      if(!Object.hasOwn(anchors,label))return null;
      const r=presentedRect();if(!r)return null;
      const d=anchors[label].localToWorld(new T.Vector3()).project(camera);
      return {x:r.left+r.width*(1+d.x)*.5,y:r.top+r.height*(1-d.y)*.5,visible:Math.max(Math.abs(d.x),Math.abs(d.y),Math.abs(d.z))<=1};
    }
    function pickControls(x,y){
      const miss={probe:null,back:null,bath:null};
      const r=presentedRect();if(!r||!Number.isFinite(x+y))return miss;
      const ray=new T.Raycaster(),parts=[];
      ray.setFromCamera(new T.Vector2(2*(x-r.left)/r.width-1,1-2*(y-r.top)/r.height),camera);
      // Test the whole visible rig, not just the clamps: the rail masks its far jaw.
      rig.traverseVisible(o=>{if(o.isMesh&&o.material.visible)parts.push(o);});
      const hit=ray.intersectObjects(parts,false)[0];
      let part=hit?.object;
      for(let n=part;n;n=n.parent)if(n===apparatus.clock?.button||n===apparatus.clock?.lap){
        if(x<r.left||x>r.left+r.width||y<r.top||y>r.top+r.height)return miss;
        return n===apparatus.clock.lap?{...miss,lap:true}:{...miss,clock:true};
      }
      if(apparatus.materialKeys&&x>=r.left&&x<=r.left+r.width&&y>=r.top&&y<=r.top+r.height){
        // The material coupon is part of a raised physical key. A tap on
        // an intervening rail or an occluded key cannot change a material.
        for(const id of ['A','B'])for(const {rocker} of apparatus.materialKeys[id].faces){
          for(let n=part;n;n=n.parent)if(n===rocker)return {...miss,material:id};
        }
      }
      // A real exposed rail can invite the existing material close-up.
      // This receipt does not select a material, alter temperature or own a record.
      const lane=railFaces.get(part);
      if(lane&&!doc?.hidden&&state.materialFocusAvailable&&!state.probeFocused&&!state.clockFocused&&clockTriangles()&&
         x>=r.left&&x<=r.left+r.width&&y>=r.top&&y<=r.top+r.height){
        const receipt=Object.freeze({lane});railTaps.set(receipt,{submitted,lane});return {...miss,railTap:receipt};
      }
      // Actual knob wins only where its material is the first visible hit.
      // In a glancing/back view keep normal orbit behavior; no invisible hit pad.
      const dial=apparatus.bathDial,wheel=dial?.wheel,node=dial?.node;
      const within=o=>{for(;o;o=o.parent)if(o===wheel)return true;return false;};
      if(wheel&&within(part)){
        const matrix=node.matrixWorld.clone(),inverse=matrix.clone().invert(),cam=camera.matrixWorld.clone(),lens=camera.projectionMatrix.clone();
        const angle=(px,py)=>{
          const box=presentedRect();if(!box||!camera.matrixWorld.equals(cam)||!camera.projectionMatrix.equals(lens)||!node.matrixWorld.equals(matrix))return null;
          const cast=new T.Raycaster();cast.setFromCamera(new T.Vector2(2*(px-box.left)/box.width-1,1-2*(py-box.top)/box.height),camera);
          const local=cast.ray.clone().applyMatrix4(inverse);if(local.direction.z>=-.27)return null;
          const t=(.578-local.origin.z)/local.direction.z;if(!Number.isFinite(t)||t<0)return null;
          const v=local.at(t,new T.Vector3()),radius=Math.hypot(v.x,v.y);if(radius<.18||radius>.82)return null;
          const point=v.applyMatrix4(matrix),distance=point.distanceTo(cast.ray.origin);
          cast.far=distance-1e-6;
          const cover=cast.intersectObjects(parts,false)[0];if(cover&&!within(cover.object))return null;
          return Math.atan2(local.at(t,new T.Vector3()).x,local.at(t,new T.Vector3()).y);
        };
        const first=angle(x,y);if(!Number.isFinite(first))return miss;
        return {...miss,bath:{dial,first,angle}};
      }
      while(part&&part!==probeRoots.A&&part!==probeRoots.B)part=part.parent;
      if(!part)return miss;
      const id=part===probeRoots.A?'A':'B',meter=apparatus.meters[id];
      // Only the exposed *back* panel owns a tap; no invisible pick rectangle,
      // wrong-side activation, or click-through to a meter behind the apparatus.
      const back=hit.object===meter.body&&hit.face?.normal.z<-.80?id:null;
      // Orthographic projection of one metre along the rail, in CSS pixels.
      const axis=new T.Vector3(SCALE,0,0).project(camera).sub(new T.Vector3().project(camera));
      const dx=axis.x*r.width/2,dy=-axis.y*r.height/2,len2=dx*dx+dy*dy;
      const probe=len2<200**2?null:{key:'dist'+id,start:part.userData.xM,delta:(u,v)=>(u*dx+v*dy)/len2};
      const focus=probe&&hit.object===anchors['readout-'+id]&&focusPossible(submitted?.solution,r,id)?id:null;
      return focus?{probe,back,focus}:{probe,back};
    }
    function verifyRailTap(receipt,x,y){
      const old=railTaps.get(receipt);
      if(!old||old.submitted!==submitted||!presentedRect()||doc?.hidden)return false;
      const next=railTaps.get(pickControls(x,y).railTap);
      return !!next&&next.submitted===old.submitted&&next.lane===old.lane;
    }
    const grabProbe=(x,y)=>pickControls(x,y).probe;
    function turnMetersToEye(id){
      if(!presentedRect()||(id!=null&&id!=='A'&&id!=='B'))return false;
      // Orthographic viewers share one direction everywhere on the bench.
      const eye=camera.getWorldDirection(new T.Vector3()).negate();
      const forward=new T.Vector3(0,0,1).transformDirection(rig.matrixWorld);
      const side=eye.dot(forward);if(Math.abs(side)<.025)return false;
      const angle=side<0?Math.PI:0;let changed=false;
      for(const meter of id?[apparatus.meters[id]]:Object.values(apparatus.meters)){
        if(meter.swivel.rotation.y!==angle){meter.swivel.rotation.y=angle;changed=true;}
      }
      return changed;
    }
    const lose=e=>{e.preventDefault?.();lost=true;refuse();};
    const recover=()=>{lost=false;state.contextLost=false;cache=null;invalidate();};
    canvas.addEventListener?.('webglcontextlost',lose);canvas.addEventListener?.('webglcontextrestored',recover);
    function dispose(){
      if(dead)return;dead=true;invalidate();
      canvas.removeEventListener?.('webglcontextlost',lose);canvas.removeEventListener?.('webglcontextrestored',recover);
      apparatus.dispose();
      studio.dispose();
      renderer.dispose?.();
    }
    return Object.freeze({render,project,grabProbe,pickControls,verifyRailTap,turnMetersToEye,presentedRect,canProbeFocus,makeProbeFocus,focusUsable,clockFaceAt,makeClockFocus,makeMaterialFocus,clockFocusUsable,hasLostContext,dispose,get stageState(){return Object.freeze({...state});}});
  }
  return Object.freeze({buildApparatus,createStage,FRONT_VIEW,WORLD_PER_M:SCALE});
});
