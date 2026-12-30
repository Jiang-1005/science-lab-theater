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
    const ivory=M(0xf4ebd9,{roughness:.51,metalness:.08}),
      pewter=M(0xa9b6aa,{roughness:.37,metalness:.43}),
      brass=M(0xae8154,{roughness:.35,metalness:.38}),
      dark=M(0x4f6d64,{roughness:.48,metalness:.26}),
      teal=M(0x7ca694,{roughness:.48,metalness:.28}),
      sideSlate=M(0x879eaa,{roughness:.46,metalness:.28}),
      bronze=M(0xb78865,{roughness:.36,metalness:.41}),
      warmShell=M(0xddcbb0,{roughness:.68,metalness:0}),
      rubber=M(0x576e61,{roughness:.72,metalness:.02}),
      capMask=M(0xb29d70,{roughness:.53,metalness:.24});
    // The existing insulated manifold jacket is a ceramic dielectric,
    // distinct from the bronze contact face and the temperature colour maps.
    // A small seamless, low-contrast finish follows its real surface UVs.
    if(T.DataTexture){
      const size=128,data=new Uint8Array(size*size*4);
      function ceramicGrain(x,y,n){
        const fx=x*n/size,fy=y*n/size,ix=Math.floor(fx),iy=Math.floor(fy);
        const smooth=t=>t*t*(3-2*t),u=smooth(fx-ix),v=smooth(fy-iy);
        function stone(a,b){let z=Math.imul((a%n+n)%n+13,73856093)^Math.imul((b%n+n)%n+29,19349663)^Math.imul(n+17,83492791);
          z=Math.imul(z^(z>>>16),2246822507);return ((z^(z>>>13))>>>0)/4294967295;}
        const p=stone(ix,iy)*(1-u)+stone(ix+1,iy)*u,q=stone(ix,iy+1)*(1-u)+stone(ix+1,iy+1)*u;
        return p*(1-v)+q*v;
      }
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const v=Math.round(244+12*(ceramicGrain(x,y,7)-.5)+8*(ceramicGrain(x,y,23)-.5)+4*(ceramicGrain(x,y,63)-.5));
        const i=(y*size+x)*4;data[i]=data[i+1]=data[i+2]=Math.max(0,Math.min(255,v));data[i+3]=255;
      }
      const finish=new T.DataTexture(data,size,size);
      finish.colorSpace=T.SRGBColorSpace;finish.wrapS=finish.wrapT=T.RepeatWrapping;
      finish.repeat.set(.5,.5);finish.generateMipmaps=true;finish.magFilter=T.LinearFilter;
      finish.minFilter=T.LinearMipmapLinearFilter;finish.needsUpdate=true;bag.add(finish);
      warmShell.map=finish;
    }
    const metals=Object.freeze({
      copper:M(0xbc896a,{roughness:.36,metalness:.45}),
      steel:M(0x889c9d,{roughness:.39,metalness:.53}),
      aluminum:M(0xc0c9bd,{roughness:.36,metalness:.47})
    });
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
        C('heat-rail-bench-fastener',base,.062,.031,brass,[x,.333,z],17);
      }
    }
    B('heat-rail-manifold-base-saddle',base,.560,.336,5.30,.094,pewter,-1.28,.177,0);
    const manifold=G('heat-rail-common-manifold',rig);
    manifold.userData.axisWorldX=0;
    B('heat-rail-manifold-foot',manifold,2.30,.294,5.44,.132,ivory,-1.22,.487,0);
    for(const z of [-1.78,1.78]){
      B('heat-rail-manifold-lift',manifold,.52,.481,.65,.18,pewter,-1.28,.819,z);
    }
    B('heat-rail-manifold-ceramic-jacket',manifold,2.59,1.85,5.73,.240,warmShell,-1.326,1.758,0);
    B('heat-rail-isothermal-contact-face',manifold,.181,1.55,5.52,.079,bronze,-.0905,1.876,0);
    for(const z of [-2.41,2.41]){
      B('heat-rail-source-source-clamp',manifold,.303,1.901,.282,.124,capMask,-1.97,1.752,z);
      for(const x of [-1.932,-.77])C('heat-rail-source-cap-pins',manifold,.097,.031,pewter,[x,2.696,z],20);
    }
    B('heat-rail-source-badge-rest',manifold,1.724,.120,2.09,.055,ivory,-1.27,2.706,.30);

    function print(name,p,w,h,pixx,pixy,v,angle,existing=null,geometry=null){
      let c,tex;
      if(!existing){
        const surface=doc?.createElement?.('canvas');
        if(surface){
          surface.width=pixx;surface.height=pixy;c=surface.getContext('2d');
          if(c){tex=new T.CanvasTexture(surface);tex.colorSpace=T.SRGBColorSpace;bag.add(tex);}
        }
      }else {tex=existing.tex;c=existing.ctx;}
      const m=new T.MeshBasicMaterial({map:tex||null,color:tex?0xffffff:0x9aaa97,toneMapped:false});bag.add(m);
      const o=mesh(name,p,geometry||new T.PlaneGeometry(w,h),m,v);
      if(angle)o.rotation.set(...angle);
      return {node:o,tex,ctx:c,stamp:null};
    }
    function write(c,s,x,y,size,col,weight=800,align='left',max){
      c.textBaseline='alphabetic';c.textAlign=align;c.fillStyle=col;c.font=weight+' '+size+'px '+font;
      if(max)c.fillText(s,x,y,max);else c.fillText(s,x,y);
    }
    const bathBadge=print('heat-rail-manifold-readout',manifold,1.68,1.95,336,390,[-1.27,2.772,.30],[-Math.PI/2,0,0]);
    function bathPaint(deg){
      manifold.userData.bathC=deg;bathBadge.node.userData.bathC=deg;
      if(bathBadge.stamp===deg)return;bathBadge.stamp=deg;
      const c=bathBadge.ctx;if(!c)return;
      c.fillStyle='#704b36';c.fillRect(0,0,336,390);
      c.fillStyle='#cfb290';c.fillRect(29,55,278,4);
      write(c,'恒温端',168,152,61,'#f6eedb',800,'center',270);
      write(c,deg+' °C',168,281,84,'#fff3d5',850,'center',278);
      bathBadge.tex.needsUpdate=true;
    }

    // Joined to the actual flat front wall of the common-temperature manifold.
    // The optical near view turns a setpoint, not an instant change to any measured rail.
    function makeBathDial(){
      const node=G('heat-rail | native thermal setpoint control',manifold,[-1.326,1.758,2.865]);
      const lathe=(n,parent,profile,mat,seg=48)=>{
        const shape=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),seg);shape.rotateX(Math.PI/2);
        return mesh(n,parent,shape,mat);
      };
      lathe('heat-rail | setpoint bezel gasket',node,[[0,-.012],[.762,-.012],[.794,.004],[.794,.033],[.760,.047],[0,.047]],rubber);
      lathe('heat-rail | pressed index bezel',node,[[0,.033],[.906,.033],[.930,.063],[.910,.104],[.873,.126],[.325,.126],[.315,.104],[0,.104]],pewter);
      lathe('heat-rail | spindle bushing',node,[[.168,.104],[.306,.104],[.306,.164],[.257,.197],[.168,.197],[.168,.104]],brass,32);
      lathe('heat-rail | setpoint spindle',node,[[0,.018],[.166,.018],[.166,.377],[0,.377]],dark,28);
      // The printing is carried by one physical annulus, not by a billboard or a screen-space label.
      const dialRadius=.870,dialPixels=522;
      const scale=print('heat-rail | calibrated setpoint bezel print',node,1,1,dialPixels,dialPixels,[0,0,.128],null,null,new T.RingGeometry(.455,dialRadius,64));
      if(scale.ctx){
        const c=scale.ctx,R=dialPixels/2;
        c.fillStyle='#e6e3cd';c.fillRect(0,0,dialPixels,dialPixels);
        const xy=(r,a)=>[R+Math.sin(a)*r*R/dialRadius,R-Math.cos(a)*r*R/dialRadius];
        for(let deg=40;deg<=80;deg++){
          const a=(deg-60)*Math.PI/30,big=deg%5===0,first=xy(.718,a),last=xy(big ? .617 : .676,a);
          c.beginPath();c.moveTo(...first);c.lineTo(...last);c.strokeStyle=big?'#344943':'#6c7665';c.lineWidth=big?4:2;c.stroke();
        }
        for(const d of [40,60,80]){const p=xy(.800,(d-60)*Math.PI/30);write(c,''+d,p[0],p[1]+42*7/19,42,'#31463e',800,'center',38);}
        scale.tex.needsUpdate=true;
      }
      const wheel=G('heat-rail | rotating setpoint wheel',node);wheel.position.z=.358;
      // An actual closed rubber sleeve on a turned hard core, rather
      // than a single open ribbed sheet occupying the original knob.
      // Preserve the visible envelope of the old two surfaces, including
      // the narrow grooves where the hard body used to show through.
      const z0=-.077,z1=.147,boreR=.482,coreR=boreR-.0005;
      const hardProfile=[[-.158,.388],[-.132,.468],[-.075,.506],[.141,.514],[.188,.488],[.213,.455]];
      const softProfile=[[z0,.494],[-.047,.520],[.116,.520],[z1,.496]],oldSides=96;
      function hardRadius(z){
        for(let i=1;i<hardProfile.length;i++){
          const [za,ra]=hardProfile[i-1],[zb,rb]=hardProfile[i];
          if(z<=zb)return ra+(rb-ra)*(z-za)/(zb-za);
        }
        return hardProfile.at(-1)[1];
      }
      const hardKnob=lathe('heat-rail | fluted thermoset knob',wheel,[[0,-.158],[.388,-.158],[.468,-.132],
        [hardRadius(z0),z0],[coreR,z0],[coreR,z1],[hardRadius(z1),z1],[.488,.188],[.455,.213],[0,.213]],dark,64);
      // Remove the lathe's collapsed apex petals without changing its
      // original visible outer faces or the two hard seating shoulders.
      const hk=hardKnob.geometry,hi=hk.index,hp=hk.attributes.position,trim=[];
      const v0=new T.Vector3(),v1=new T.Vector3(),v2=new T.Vector3();
      for(let i=0;i<hi.count;i+=3){
        const a=hi.getX(i),b=hi.getX(i+1),c=hi.getX(i+2);
        v0.fromBufferAttribute(hp,a);v1.fromBufferAttribute(hp,b).sub(v0);
        v2.fromBufferAttribute(hp,c).sub(v0);
        if(v1.cross(v2).lengthSq()>1e-20)trim.push(a,b,c);
      }
      hk.setIndex(trim);
      // The old soft sides are actual triangulated polygons. Evaluate
      // their radial section, including the diagonal in each original
      // quad, rather than replacing the flutes by a smooth cylinder.
      const turn=2*Math.PI,softStep=turn/oldSides,hardStep=turn/64,
        cross=(a,b)=>a[0]*b[1]-a[1]*b[0],
        mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],
        point=(r,a)=>[r*Math.cos(a),r*Math.sin(a)],
        flutes=(r,a)=>r+(1-Math.cos(24*a))*.016;
      function softRadius(z,a){
        let k=1;
        while(k<softProfile.length-1&&z>softProfile[k][0])k++;
        const [za,ra]=softProfile[k-1],[zb,rb]=softProfile[k],t=(z-za)/(zb-za),
          j=Math.min(oldSides-1,Math.floor(a/softStep)),al=j*softStep,ar=(j+1)*softStep,
          p=point(flutes(ra,al),al),q=point(flutes(ra,ar),ar),
          r=point(flutes(rb,al),al),s=point(flutes(rb,ar),ar),d=point(1,a);
        const section=[mix(p,r,t),mix(q,r,t),mix(q,s,t)];let best=0;
        for(let i=0;i<2;i++){
          const u=section[i],v=section[i+1],edge=[v[0]-u[0],v[1]-u[1]],den=cross(d,edge);
          if(Math.abs(den)<1e-12)continue;
          const f=cross(u,d)/den,h=cross(u,edge)/den;
          if(f>=-1e-9&&f<=1+1e-9&&h>best)best=h;
        }
        return best||Math.max(...section.map(p=>Math.hypot(...p)));
      }
      const hardFacet=(z,a)=>hardRadius(z)*Math.cos(hardStep*.5)/
        Math.cos(a-Math.floor(a/hardStep)*hardStep-hardStep*.5);
      const outer=(z,a)=>Math.max(hardFacet(z,a),softRadius(z,a));
      // Retain the original angular vertices, and capture the changeover
      // from hard surface to the flutes at each of the real end stations.
      const angles=Array.from({length:192},(_,i)=>i*turn/192),
        zs=[z0,-.075,-.064,-.047,.035,.116,.126,.136,.141,z1];
      for(const z of [z0,-.075,.141,z1])for(let i=0;i<192;i++){
        let a=i*turn/192,b=(i+1)*turn/192-1e-12,fa=softRadius(z,a)-hardFacet(z,a),
          fb=softRadius(z,b)-hardFacet(z,b);
        if(fa*fb>=0)continue;
        for(let j=0;j<20;j++){
          const c=(a+b)*.5,f=softRadius(z,c)-hardFacet(z,c);
          if(fa*f<=0){b=c;fb=f;}else{a=c;fa=f;}
        }
        angles.push((a+b)*.5);
      }
      angles.sort((a,b)=>a-b);const aa=angles.filter((a,i)=>!i||a-angles[i-1]>1e-7),N=aa.length;
      const verts=[],tris=[];
      function ringAt(z,r){
        const start=verts.length/3;
        for(const a of aa){const x=typeof r==='function'?r(z,a):r;verts.push(x*Math.cos(a),x*Math.sin(a),z);}
        return start;
      }
      function joinRings(a,b,flip=false){
        for(let j=0;j<N;j++){const k=(j+1)%N;
          if(flip)tris.push(a+j,b+k,a+k,a+j,b+j,b+k);
          else tris.push(a+j,a+k,b+k,a+j,b+k,b+j);
        }
      }
      const outside=zs.map(z=>ringAt(z,outer));
      for(let i=1;i<outside.length;i++)joinRings(outside[i-1],outside[i]);
      joinRings(ringAt(z0,boreR),ringAt(z1,boreR),true);
      // Separate the normals at the two true end rings: the soft outer
      // sleeve has real thickness and meets the hard shoulders axially.
      joinRings(ringAt(z0,boreR),ringAt(z0,outer));
      joinRings(ringAt(z1,boreR),ringAt(z1,outer),true);
      const gripG=new T.BufferGeometry();gripG.setAttribute('position',new T.Float32BufferAttribute(verts,3));
      gripG.setIndex(tris);gripG.computeVertexNormals();gripG.computeBoundingBox();gripG.computeBoundingSphere();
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

    const ruler=G('heat-rail-shared-ruler',rig);
    if(opts.nativeRulerNearFace===true){
      // In the low, native front eye the old central insert was wholly
      // hidden under the front rail, including its exact 0/22 cm endpoints.
      // One physical scale moves onto the stationary outer bench beam.
      // Its printing is still exactly the two rails' common x datum.
      const face=G('heat-rail-folded-ruler-carrier',ruler,[LENGTH*.5,.856,2.598]);face.rotation.x=-.425;
      B('heat-rail-common-ruler-stock',face,LENGTH+.12,1.04,.108,.087,ivory,0,0,0);
      for(const x of [1.25,9.47])
        B('heat-rail-front-ruler-saddle',ruler,.340,.214,.137,.046,pewter,x,.394,2.705);
      const scale=print('heat-rail-ruler-print',face,LENGTH,.962,880,160,[0,0,.0548]),c=scale.ctx;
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
        c.fillStyle='#e6eade';c.fillRect(0,0,880,160);
        c.fillStyle='#d6dfd1';c.fillRect(0,0,880,47);
        for(let cm=0;cm<=22;cm++){
          const px=cm/22*880,major=cm%5===0||cm===22;
          c.fillStyle='#345951';const stroke=major?3:2;
          c.fillRect(px-stroke*.5,0,stroke,major?44:cm%2===0?26:15);
          if(major){
            const n=String(cm),glyphWidth=22,span=n.length*glyphWidth+(n.length-1)*6;
            const left=cm===0?9:cm===22?873-span:px-span*.5-(cm===20?4:0);
            engraving(n,left,53,glyphWidth,91,6,6,'#24483e');
          }
        }
        engraving('cm',94,91,16,53,6,5,'#3a5f54');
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
      return {id,n,bar,p,pin,gauge,top,body,swivel,inkTone,lastPixels:null,lastProfile:null,lastColor:null,lastColdStart:null};
    }
    const a=lane('A', BAY_Z,teal,'#27584f');
    const b=lane('B',-BAY_Z,sideSlate,'#39565f');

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
      side.p.userData.xM=f.xM;side.p.userData.tempC=f.tempC;side.p.userData.status=f.status;
      const g=side.gauge,node=g.node;
      Object.assign(node.userData,{tempC:f.tempC,status:f.status,xM:f.xM});
      updateProfile(side,f.profile,color,coldStart);
      if(g.stamp===value||!g.ctx)return;
      g.stamp=value;const c=g.ctx;c.fillStyle='#203b35';c.fillRect(0,0,370,172);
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
    const anchors=Object.freeze({A:a.p,B:b.p,'readout-A':a.gauge.node,'readout-B':b.gauge.node,
      'contact-A':a.pin,'contact-B':b.pin,boundary:bathBadge.node});
    const probeRoots=Object.freeze({A:a.p,B:b.p});
    function dispose(){
      if(dead)return;dead=true;rig.removeFromParent();
      for(const res of bag)res.dispose?.();bag.clear();shapes.clear();
    }
    return Object.freeze({root:rig,anchors,probeRoots,accepts,update,dispose,...(bathDial?{bathDial}:{}),
      ...(a.swivel?{meters:Object.freeze({A:{body:a.body,swivel:a.swivel},B:{body:b.body,swivel:b.swivel}})}:{})});
  }

  function createStage(canvas,opts={}){
    const T=opts.THREE||root.THREE,positions=opts.positions||root.HeatRailCore?.POSITIONS;
    if(!T?.WebGLRenderer||!canvas?.getBoundingClientRect||positions?.[0]!==0||positions.at(-1)!==WINDOW_M)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'default'});}
    catch(e){opts.onError?.(e);return null;}
    const doc=canvas.ownerDocument||root.document;
    let apparatus;
    try{apparatus=buildApparatus({...opts,THREE:T,positions,document:doc,standaloneSwivel:true,nativeBathDial:true});}
    catch(e){renderer.dispose?.();throw e;}
    if(!apparatus){renderer.dispose?.();return null;}
    const {root:rig,anchors,probeRoots}=apparatus;
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.11;
    const scene=new T.Scene();scene.name='heat-rail-scene';scene.background=new T.Color(0xf5faef);
    const camera=new T.OrthographicCamera(-10,10,6,-6,.1,165);camera.name='heat-rail-camera';
    scene.add(new T.HemisphereLight(0xfff9e8,0xb3cbbd,2.06));
    for(const [c,k,x,y,z] of [[0xfff1d3,2.55,-6,12,8],[0xe5f8ff,1.20,8,7,-7],[0xe2f8ed,.49,0,-7,4]]){
      const l=new T.DirectionalLight(c,k);l.position.set(x,y,z);scene.add(l);
    }
    scene.add(rig);
    let shadow;
    const paper=doc?.createElement?.('canvas');
    if(paper){
      paper.width=paper.height=128;const c=paper.getContext('2d');
      if(c?.createRadialGradient){
        const g=c.createRadialGradient(64,64,4,64,64,63);
        g.addColorStop(0,'rgba(47,67,49,.22)');g.addColorStop(.71,'rgba(52,70,53,.09)');g.addColorStop(1,'rgba(50,69,51,0)');
        c.fillStyle=g;c.fillRect(0,0,128,128);
        const tex=new T.CanvasTexture(paper);tex.colorSpace=T.SRGBColorSpace;
        const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false});
        shadow=new T.Mesh(new T.PlaneGeometry(16.6,7.43),mat);shadow.name='heat-rail-soft-shadow';
        shadow.position.set(4.55,-.205,0);shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-10;scene.add(shadow);
      }
    }
    const target=new T.Vector3(4.49,1.49,.03),corners=[];
    for(const x of [-2.64,11.73])for(const y of [-.196,3.18])for(const z of [-2.88,3.48])corners.push(new T.Vector3(x,y,z));
    const state={ready:false,contextLost:false,frameTime:null};
    let dead=false,lost=false,drawn=false,cache=null,frameSize=null;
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
      const dpi=clamp(finite(root.devicePixelRatio,1),1,1.75);
      if(!cache||cache[0]!==r.width||cache[1]!==r.height||cache[2]!==dpi){
        renderer.setPixelRatio(dpi);renderer.setSize(r.width,r.height,false);cache=[r.width,r.height,dpi];
      }
    }
    function presentedRect(){
      if(!drawn||dead||lost||renderer.getContext?.()?.isContextLost?.())return null;
      const r=canvas.getBoundingClientRect();
      // A retained backing buffer is not a fresh projection in a resized CSS box.
      if(!Number.isFinite(r.width+r.height)||r.width<30||r.height<30||
        !frameSize||r.width!==frameSize[0]||r.height!==frameSize[1]){drawn=false;return null;}
      return r;
    }
    function render(q,frame,cameraState=FRONT_VIEW){
      if(dead||lost||renderer.getContext?.()?.isContextLost?.())return false;
      const r=canvas.getBoundingClientRect();
      if(!Number.isFinite(r.width+r.height)||r.width<30||r.height<30){drawn=false;return apparatus.accepts(q,frame);}
      if(!apparatus.update(q,frame))return false;
      orient(r,cameraState);
      scene.updateMatrixWorld(true);renderer.render(scene,camera);
      frameSize=[r.width,r.height];drawn=state.ready=true;state.contextLost=false;state.frameTime=frame.t;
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
      return {probe,back};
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
    const lose=e=>{e.preventDefault?.();lost=true;state.contextLost=true;state.ready=drawn=false;};
    const recover=()=>{lost=false;state.contextLost=false;cache=null;};
    canvas.addEventListener?.('webglcontextlost',lose);canvas.addEventListener?.('webglcontextrestored',recover);
    function dispose(){
      if(dead)return;dead=true;state.ready=drawn=false;
      canvas.removeEventListener?.('webglcontextlost',lose);canvas.removeEventListener?.('webglcontextrestored',recover);
      apparatus.dispose();
      if(shadow){shadow.material.map.dispose();shadow.material.dispose();shadow.geometry.dispose();}
      renderer.dispose?.();
    }
    return Object.freeze({render,project,grabProbe,pickControls,turnMetersToEye,presentedRect,dispose,get stageState(){return Object.freeze({...state});}});
  }
  return Object.freeze({buildApparatus,createStage,FRONT_VIEW,WORLD_PER_M:SCALE});
});
