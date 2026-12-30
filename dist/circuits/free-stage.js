/* A detachable, two-post apparatus for each independent electrical branch.
   The original component factories own their meshes. This view never solves. */
(function(root){
  'use strict';
  const pitch=4.66, spacing=3.30, jack=1.49, level=.20, terminalHeight=level+.46*1.35;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const palette=[0x207578,0xd85840,0x4461a1,0xbb7824,0x694d98,0x15764c,0xb3456d];
  function create(canvas,handlers){
    const T=root.THREE, api=root.DCBuilder;
    const V=(x,y,z)=>new T.Vector3(x,y,z);
    const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(2,root.devicePixelRatio||1));
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;
    const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,160);
    scene.name='DC free bench';camera.name='DC teacher camera';
    const passive=root.CircuitModelPassives.create(T), power=root.CircuitModelPower.create(T), blades=root.CircuitModelSwitch.create(T);
    const add=(parent,item,name,x=0,y=0,z=0)=>{item.name=name;item.position.set(x,y,z);parent.add(item);return item};
    const group=(parent,name,x,y,z)=>add(parent,new T.Group(),name,x,y,z);
    const tray=group(scene,'DC magnetic board'),things=group(scene,'DC equipment'),leads=group(scene,'DC leads');
    // Unit-linear radiance divided by four fits a small, filterable RGBA8
    // environment. Use the same local softboxes for metal and for thin glass.
    function softboxes(){
      const w=256,h=128,data=new Uint8Array(w*h*4);
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const phi=((j+.5)/h-.5)*Math.PI,a=((i+.5)/w-.5)*2*Math.PI;
        const x=Math.cos(a)*Math.cos(phi),y=Math.sin(phi),z=Math.sin(a)*Math.cos(phi);
        const top=y>.58&&Math.abs(x+.38)<.28&&Math.abs(z)<.58;
        const left=x<-.5&&Math.abs(z-.18)<.20&&Math.abs(y-.26)<.64;
        const right=x>.42&&Math.abs(z+.42)<.11&&Math.abs(y-.24)<.67;
        const rim=z<-.5&&Math.abs(y-.34)<.115;
        const k=top?2.25:left?3.4:right?3.7:rim?1.85:y<-.19?.24:.075+.64*Math.max(0,y);
        const off=(j*w+i)*4;
        data[off]=Math.round(63.75*k*(left?1.07:.96));
        data[off+1]=Math.round(63.75*k);
        data[off+2]=Math.round(63.75*k*(left?.91:1.06));
        data[off+3]=255;
      }
      const tex=new T.DataTexture(data,w,h);
      tex.wrapS=T.RepeatWrapping;tex.generateMipmaps=true;
      tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
      tex.needsUpdate=true;return tex;
    }
    const studio=softboxes();
    // Keep the standard BRDF for the direct lights. Approximate only the
    // indirect reflection by one mipmapped lookup, softened by roughness.
    // This avoids generating a second prefiltered scene at every cold start.
    function reflectMetal(shader){
      shader.uniforms.studio={value:studio};
      shader.fragmentShader='uniform sampler2D studio;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 direction=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix);
        vec3 reflection=4.*texture2D(studio,equirectUv(direction)).rgb;
        outgoingLight+=mix(reflection,vec3(.6),.75*material.roughness)*material.specularColor*.58;
        #include <opaque_fragment>
      `);
    }
    const light=new T.DirectionalLight(0xfff8ef,1.30);light.position.set(-8,19,6);scene.add(light);
    light.castShadow=true;
    light.shadow.mapSize.set(1024,1024);
    Object.assign(light.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:3,far:48});
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.bias=-.00018;light.shadow.normalBias=.025;
    const fill=new T.DirectionalLight(0xe3f1ff,.84);fill.position.set(5,6,-9);scene.add(fill);
    scene.add(new T.HemisphereLight(0xf8fbff,0xbcc8d2,1.73));
    const materials=new Map(),geometries=new Map();
    // A lifetime per visible module (or the transient shelf). Keep the
    // shared shape/material caches independent of those lifetimes.
    const resources=()=>({owned:new Set(),borrowed:[]});
    let creating=resources();
    const parts=new Map(),cables=new Map();
    function material(color,metal=0,rough=.48){
      const key=[color,metal,rough].join('/');
      if(!materials.has(key)){
        const m=new T.MeshStandardMaterial({color,roughness:rough,metalness:metal});
        if(metal>.35)m.onBeforeCompile=reflectMetal;
        materials.set(key,m);
      }
      return materials.get(key);
    }
    function cached(key,build){
      if(!geometries.has(key))geometries.set(key,build());
      return geometries.get(key);
    }
    const own=o=>{creating.owned.add(o);return o};
    function mesh(parent,name,g,m,x,y,z){
      return add(parent,new T.Mesh(g,typeof m==='number'?material(m):m),name,x,y,z);
    }
    const black=material(0x23303a,.08,.59),brass=material(0xe0b266,.86,.285),alloy=material(0xd8e1e5,.83,.31);
    // Smooth bevel normals across concentric rings; a planar UV on the flat
    // lid lets enamel, contact shading and screen printing follow the part.
    function rounded(w,h,d,r){
      const g=new T.BufferGeometry(),p=[],n=[],uv=[],indices=[];
      const b=Math.min(r*.68,h*.37,.06),s=4,ring=4*(s+1);
      for(let i=0;i<6;i++){
        const a=(i<3?i-2:i-3)*Math.PI/4,side=i<3?-1:1;
        for(let j=0;j<4;j++)for(let k=0;k<=s;k++){
          const t=(j+k/s)*Math.PI/2,dx=Math.cos(t),dz=Math.sin(t),radius=r-b*(1-Math.cos(a));
          const x=(j===0||j===3?1:-1)*(w/2-r)+radius*dx;
          const z=(j===0||j===1?1:-1)*(d/2-r)+radius*dz;
          p.push(x,side*(h/2-b)+b*Math.sin(a),z);
          n.push(dx*Math.cos(a),Math.sin(a),dz*Math.cos(a));uv.push(.5+x/w,.5-z/d);
          if(i>0){
            const u=i*ring+j*(s+1)+k,v=i*ring+(u+1)%ring;
            indices.push(u-ring,u,v,v,v-ring,u-ring);
          }
        }
      }
      for(let i=1;i<ring-1;i++)indices.push(0,i,i+1,5*ring,5*ring+i+1,5*ring+i);
      for(const [key,list,count] of [['position',p,3],['normal',n,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(list,count));
      g.setIndex(indices);return g;
    }
    function box(parent,name,w,h,d,m,x,y,z,r=0){
      if(!r){
        const o=mesh(parent,name,cached('box',()=>new T.BoxGeometry()),m,x,y,z);
        o.scale.set(w,h,d);return o;
      }
      return mesh(parent,name,cached([w,h,d,r].join(','),()=>rounded(w,h,d,r)),m,x,y,z);
    }
    function turned(parent,name,profile,m,x=0,y=0,z=0,teeth=0){
      const g=cached('lathe-'+profile+'-'+teeth,()=>{
        const mesh=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),teeth?teeth*2:32);
        if(teeth){
          const p=mesh.attributes.position;
          for(let i=1;i<teeth*2;i+=2)for(let j=0;j<profile.length;j++){
            const k=i*profile.length+j;
            p.setXYZ(k,p.getX(k)*.94,p.getY(k),p.getZ(k)*.94);
          }
          mesh.computeVertexNormals();
        }
        return mesh;
      });
      return mesh(parent,name,g,m,x,y,z);
    }
    function cylinder(parent,name,r,h,m,x,y,z){
      const c=mesh(parent,name,cached('round',()=>new T.CylinderGeometry(1,1,1,32)),m,x,y,z);
      c.scale.set(r,h,r);return c;
    }
    function ring(parent,name,r,t,m,x,y,z){
      const q=mesh(parent,name,cached('torus'+r+','+t,()=>new T.TorusGeometry(r,t,10,36)),m,x,y,z);
      q.rotation.x=-Math.PI/2;return q;
    }
    function line(parent,name,a,b,r,m){
      const v=b.clone().sub(a),mid=b.clone().add(a).multiplyScalar(.5);
      const o=cylinder(parent,name,r,v.length(),m,mid.x,mid.y,mid.z);
      o.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return o;
    }
    function surface(w,h,draw){
      const c=document.createElement('canvas');c.width=w;c.height=h;
      draw(c.getContext('2d'),w,h);
      const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
      return tex;
    }
    function film(parent,name,m,x,y,z,w,d){
      const o=mesh(parent,name,cached('face',()=>new T.PlaneGeometry()),m,x,y,z);
      o.rotation.x=-Math.PI/2;o.scale.set(w,d,1);return o;
    }
    // This plate carries the two terminal marks and the actual value on a
    // single transparent sheet. Never bake solver text into a shared texture.
    function legend(parent,p,label,selected){
      const polar='EVA'.includes(p.t);
      function paint(c,w,h){
        const ink=selected?'#65360c':'#182d3a';
        c.clearRect(0,0,w,h);
        c.textAlign='center';c.textBaseline='middle';
        c.font='bold 63px system-ui,sans-serif';c.fillStyle=ink;
        c.fillText(label,w/2,h/2+1,443);
        for(const side of [-1,1]){
          const x=w/2+side*298,positive=side<0;
          c.fillStyle=polar&&positive?'#b42a1c':ink;
          c.font=polar?'bold 78px sans-serif':'bold 52px system-ui,sans-serif';
          c.fillText(polar?(positive?'+':'−'):(positive?'A':'B'),x,h/2,76);
        }
      }
      const map=own(surface(704,86,paint));
      creating.select=active=>{
        if(active===selected)return;
        selected=active;
        const canvas=map.image;
        paint(canvas.getContext('2d'),canvas.width,canvas.height);
        map.needsUpdate=true;
        parent.getObjectByName('rubber sole').material=material(active?0xbe7319:0x293643);
        parent.getObjectByName('enamel plinth').material=finish(p.t,active?0xffe6ab:0xfafbf8);
      };
      const m=own(new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
      const o=film(parent,'label-'+p.id,m,0,.006,.823,3.52,.43);
      o.userData.text=label;
    }
    function shadowMap(blur,opacity){
      return new T.MeshBasicMaterial({
        map:surface(384,256,(c,w,h)=>{
          const a=c.createImageData(w,h);
          for(let j=0;j<h;j++)for(let i=0;i<w;i++){
            const x=Math.max(0,Math.abs(i-w/2)-w/2+34);
            const z=Math.max(0,Math.abs(j-h/2)-h/2+34);
            const edge=Math.max(0,Math.hypot(x,z)-11);
            const pos=(j*w+i)*4;
            a.data[pos]=15;a.data[pos+1]=37;a.data[pos+2]=53;
            a.data[pos+3]=255*Math.exp(-Math.pow(edge/blur,1.5));
          }
          c.putImageData(a,0,0);
        }),transparent:true,opacity,depthWrite:false
      });
    }
    const footShadow=shadowMap(9,.36),floorShadow=shadowMap(8,.31);
    // Material grain, shallow detents and contact occlusion share one map per
    // part family. No element of the schematic is drawn onto the empty deck.
    const finishes=new Map();
    function finish(kind,tint){
      if(kind==='V')kind='A';
      const id=kind+tint;
      if(finishes.has(id))return finishes.get(id);
      let map=finishes.get(kind);
      if(!map){
        map=surface(512,304,(c,w,h)=>{
          let seed=39251;
          const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
          const a=c.createImageData(w,h);
          for(let j=0;j<h;j++){
            const brushed=kind==='deck'?rand()*9:0;
            for(let i=0;i<w;i++){
              const v=255-brushed-rand()*7-4*i/w-8*j/h;
              const pos=(j*w+i)*4;
              a.data[pos]=a.data[pos+1]=a.data[pos+2]=v;a.data[pos+3]=255;
            }
          }
          c.putImageData(a,0,0);
          function contact(x,y,w,d,r,blur,alpha){
            c.save();c.shadowColor='#182736';c.shadowBlur=blur;c.shadowOffsetY=blur*.26;
            c.globalAlpha=alpha;c.fillStyle='#203040';
            if(kind==='R'||kind==='S'||kind==='E'){
              c.translate(x,y);c.scale(w/2+blur,d/2+blur);
              const fade=c.createRadialGradient(0,0,0,0,0,1);
              fade.addColorStop(0,'#14273a');fade.addColorStop(.65,'#14273a70');fade.addColorStop(1,'#14273a00');
              c.shadowColor='transparent';c.fillStyle=fade;c.fillRect(-1,-1,2,2);
            }else{
              c.beginPath();c.roundRect(x-w/2,y-d/2,w,d,r);c.fill();
            }
            c.restore();
          }
          if(kind==='worktop'){
            const pool=c.createRadialGradient(w*.29,h*.29,0,w*.29,h*.29,w*.82);
            pool.addColorStop(0,'#f8faff18');pool.addColorStop(.55,'#24446316');pool.addColorStop(1,'#10253b42');
            c.fillStyle=pool;c.fillRect(0,0,w,h);
          }else if(kind==='deck'){
            c.shadowBlur=8;c.shadowColor='#253647';c.strokeStyle='#778897';c.lineWidth=6;
            c.beginPath();c.roundRect(-3,-3,w+6,h+6,24);c.stroke();c.shadowBlur=0;
            for(const x of [33,w-33])for(const y of [36,h-36]){
              for(const [dy,r,ink] of [[1,8,'#ffffff'],[-1,8,'#acb9be'],[0,5,'#748992']]){
                c.fillStyle=ink;c.beginPath();c.arc(x,y+dy,r,0,2*Math.PI);c.fill();
              }
            }
            for(const [dy,ink] of [[2,'#ffffff'],[0,'#768e99']]){
              c.lineWidth=6;c.lineCap='round';c.strokeStyle=ink;
              c.beginPath();c.moveTo(231,152+dy);c.lineTo(281,152+dy);
              c.moveTo(256,127+dy);c.lineTo(256,177+dy);c.stroke();
            }
          }else{
            for(const x of [47,465])contact(x,152,79,79,40,14,.53);
            if(kind==='L')contact(256,152,146,146,73,19,.46);
            else if(kind==='R')contact(256,152,148,48,22,36,.20);
            else contact(256,152,kind==='E'?212:266,kind==='S'?98:157,17,21,.35);
          }
        });
        finishes.set(kind,map);
      }
      const m=new T.MeshLambertMaterial({color:tint,map});finishes.set(id,m);return m;
    }
    function screw(parent,x,y,z,r){
      const cap=turned(parent,'fastener',[[.78,0],[1,.1],[1,.24],[.81,.36],[0,.36]],alloy,x,y,z);
      cap.scale.setScalar(r);
      box(parent,'driver',1.31*r,.06*r,.25*r,black,x,y+.38*r,z).rotation.y=.61;
    }
    function finishPost(post,color,used,hot){
      post.getObjectByName('circuit-terminal-lock-ring').material=black;
      post.getObjectByName('circuit-terminal-open-brass-jack').material=brass;
      post.getObjectByName('circuit-terminal-recess-shadow').material=material(0x13171a);
      turned(post,'fluted insulator',[[.192,.094],[.221,.106],[.221,.201],[.19,.225],[.177,.314],[.153,.33],[.127,.33]],
        material(color,.025,.48),0,0,0,22);
      turned(post,'terminal collar',[[.202,.026],[.235,.035],[.235,.064],[.212,.079],[.195,.079]],hot?0xed8f19:alloy);
      if(used){
        post.getObjectByName('circuit-junction-shoulder').material=brass;
        post.getObjectByName('circuit-junction-screw').material=alloy;
        turned(post,'locking washer',[[.092,.493],[.116,.504],[.117,.517],[.096,.526],[.062,.526]],material(0x865827,.73,.34));
        box(post,'clamp slot',.098,.004,.023,black,0,.601,0).rotation.y=-.63;
      }
    }
    function factory(parent,name,o,clazz=passive){
      o.traverse(obj=>{
        for(const m of [obj.material].flat())if(m?.isMeshStandardMaterial&&m.metalness>.35){
          m.onBeforeCompile=reflectMetal;
        }
      });
      if(clazz)creating.borrowed.push([clazz,o]);return add(parent,o,name);
    }
    function release({borrowed,owned}){
      for(const [owner,o] of borrowed)owner===power?power.release(o):owner.dispose(o);
      borrowed.length=0;
      for(const a of owned)a.dispose();owned.clear();
    }
    let width=0,height=0,cols=0,rows=0,boardWidth,boardDepth,viewScale,stageState,result,ui,lost=false;
    let azimuth=0,elevation=1.075,zoom=1,look=V(0,.30,0);
    const center=i=>V((i%cols-(cols-1)/2)*pitch,0,(Math.floor(i/cols)-(rows-1)/2)*spacing);
    const slots=[],pins=new Map(),spans=[];
    // Trace only physical leads incident on the chosen jack or apparatus.
    // This is deliberately independent of the electrical equivalence classes.
    const traced=new Map(),ends=new Map();
    function traceSelection(){
      traced.clear();ends.clear();
      if(ui.lift){
        traced.set(ui.lift.id,0xf38a10);
        ends.set(ui.lift.fixed,0xf38a10);
        return;
      }
      if(ui.armed&&!ui.pin||ui.moving||ui.replacing)return;
      const selected=api.get(stageState,ui.selected);
      const contacts=ui.pin?[ui.pin]:selected&&selected.t!=='W'?api.pins(selected):[];
      for(const w of stageState.wires){
        const from=contacts.find(k=>k===w.a||k===w.b);
        if(!from&&w.id!==ui.selected)continue;
        const color=from&&contacts.length===2&&from===contacts[1]?0x048eab:0xf38a10;
        traced.set(w.id,color);
        for(const k of [w.a,w.b])if(k!==ui.pin)ends.set(k,color);
      }
    }
    let beds;
    function makeTray(){
      if(beds)for(const o of Object.values(beds))o.dispose();
      // Submit instruments and seats before the large surface beneath
      // them, then the trim. Opaque depth testing can skip covered layers.
      tray.renderOrder=2;tray.clear();slots.length=0;
      boardWidth=pitch*cols+.86;boardDepth=spacing*rows+.82;
      film(tray,'case shadow',floorShadow,.12,-.566,.15,boardWidth*1.111,boardDepth*1.18);
      box(tray,'lower bumper',boardWidth+.10,.33,boardDepth+.10,black,0,-.37,0,.42);
      box(tray,'brushed edge',boardWidth+.04,.173,boardDepth+.04,alloy,0,-.18,0,.36);
      box(tray,'seam',boardWidth-.12,.103,boardDepth-.12,0x384c59,0,-.107,0,.32);
      box(tray,'insulating deck',boardWidth-.21,.119,boardDepth-.21,finish('worktop',0xcddce3),0,-.0595,0,.28);
      for(const side of [-1,1])for(const edge of [-1,1]){
        const x=(boardWidth/2-.37)*side,z=(boardDepth/2-.36)*edge;
        cylinder(tray,'fastener seat',.137,.012,black,x,.006,z);
        screw(tray,x,.004,z,.117);
      }
      // Only the fixed recesses are instanced. Their original seat groups
      // stay at their world positions. All the pickable equipment is separate.
      const count=Math.min(cols*rows,api.slots),bank=group(tray,'recesses');
      bank.renderOrder=1;
      const batch=(name,shape,m)=>{
        const mesh=new T.InstancedMesh(shape,m,count);
        mesh.frustumCulled=false;
        return add(bank,mesh,name);
      };
      beds={
        rim:batch('seat edge',cached('seat edge',()=>rounded(3.79,.048,2.32,.19)),material(0xffffff)),
        face:batch('seat',cached('seat',()=>rounded(3.735,.018,2.265,.17)),finish('deck',0xffffff)),
        shade:batch('plinth shadow',cached('face',()=>new T.PlaneGeometry()),footShadow)
      };
      beds.rim.renderOrder=1;
      for(let i=0;i<count;i++){
        const c=center(i),g=group(tray,'seat-'+i,c.x,0,c.z);
        g.userData.slot=i;
        beds.rim.setMatrixAt(i,new T.Matrix4().makeTranslation(c.x,-.003,c.z));
        slots.push({
          face:new T.Matrix4().makeTranslation(c.x,.028,c.z),
          shade:new T.Matrix4().makeRotationX(-Math.PI/2).scale(V(4.16,2.65,1)).setPosition(c.x+.033,.040,c.z+.041)
        });
      }
      tray.traverse(o=>{if(o.isMesh)o.receiveShadow=!!o.material.isMeshLambertMaterial});
      for(const [i,n] of ['seam','brushed edge','lower bumper'].entries())tray.getObjectByName(n).renderOrder=i+1;
    }
    function highlight(slot){
      const {rim,face,shade}=beds,color=new T.Color();
      face.count=shade.count=0;
      for(let i=0;i<slots.length;i++){
        const o=slots[i],mark=slot===i,item=stageState.items.find(p=>p.slot===i);
        const active=ui.armed&&ui.armed!=='W'&&!item;
        if(ui.moving&&item&&item.id!==ui.selected)parts.get(item.id)?.select(mark);
        rim.setColorAt(i,color.set(mark?0xd47925:active?0x269484:item&&item.id===ui.selected?0xda891a:0x8095a1));
        if(item)shade.setMatrixAt(shade.count++,o.shade);
        else{
          face.setColorAt(face.count,color.set(mark?0xffdea6:active?0xe1fcf2:0xd4dee3));
          face.setMatrixAt(face.count++,o.face);
        }
      }
      rim.instanceColor.needsUpdate=true;
      if(face.instanceColor)face.instanceColor.needsUpdate=true;
      face.instanceMatrix.needsUpdate=shade.instanceMatrix.needsUpdate=true;
    }
    // Use the existing power source including its sloping readout, ventilated
    // sides, contacts and signed markings. The setter remains the existing form.
    function supply(parent,p,length){
      const unit=factory(parent,'battery-'+p.id,power.source(length,{id:p.id,volts:p.value}),power);
      const find=n=>unit.getObjectByName('source-'+n);
      const top=.62+.13*Math.min(1,length/2.7);
      // Widen the lower shell under the instrument panel, leaving both
      // original electrical anchors fixed at the exact same separation.
      const body=find('powder-coated-metal-enclosure'),room=length/2-body.scale.x/2;
      const grow=1.23,remaining=length/2-grow*body.scale.x/2;
      for(const part of unit.children){
        if(part.userData.anchor)part.scale.x=remaining/room;
        else if(part.position.y<top-.02){
          part.scale.x*=grow;part.position.x*=grow;
        }
      }
      body.material=material(0x496277,.10,.60);
      find('diecast-bottom-tray').material=black;
      find('wraparound-gasket').material=material(0x192732);
      const lid=top+.14;
      box(unit,'diecast shoulder',1.94,.10,1.23,black,0,top+.031,0,.13);
      box(unit,'brushed fascia',1.91,.079,1.21,material(0xdee3e3,.29,.46),0,lid-.0395,0,.12);
      for(const part of [find('readout-saddle'),find('recessed-setpoint-panel')]){
        part.position.x=-.401;part.position.y+=.148;part.position.z-=.208;
        part.scale.x*=1.045;
      }
      find('readout-window').material=material(0x192a30,.03,.48);
      find('readout-inner-lip').material=material(0x39535b,.12,.34);
      const mark=find('engraved-dc-mark');
      mark.position.set(-.405,lid+.005,-.425);
      for(const [i,x] of [[0,-.70],[1,-.04]]){
        const parts=unit.children.filter(c=>c.name==='source-case-polarity-'+(i?'b':'a'));
        for(const m of parts){
          m.position.x=x;m.position.y=lid+.003;m.position.z=-.425+(m.position.z+.171)*.65;
          m.scale.multiplyScalar(.65);
        }
      }
      for(const s of [-1,1])screw(unit,.86*s,lid,-.496,.039);
      const [lo,hi]=api.interval('E'),phi=v=>((v-lo)/(hi-lo)-.5)*Math.PI*1.5;
      const x=.50,z=.041;
      const scale=film(unit,'voltage graduations',dialScale,x,lid+.004,z,.855,.855);
      scale.userData.range=[lo,hi];
      cylinder(unit,'voltage spindle',.239,.076,black,x,lid+.038,z);
      const knob=group(unit,'setpoint knob',x,lid+.067,z);
      knob.scale.y=.85;knob.rotation.y=-phi(p.value);knob.userData.volts=p.value;
      turned(knob,'knurled dial',[[.194,0],[.228,.024],[.228,.168],[.199,.20],[0,.20]],black,0,0,0,26);
      turned(knob,'aluminium knob face',[[.177,.195],[.178,.214],[.158,.229],[0,.229]],alloy);
      box(knob,'setpoint index',.046,.015,.169,0xb43713,0,.236,-.109,.009);
      return unit;
    }
    const dialScale=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:surface(256,256,c=>{
      const [lo,hi]=api.interval('E');
      c.translate(128,128);c.strokeStyle='#23323e';c.fillStyle='#132834';
      c.textAlign='center';c.textBaseline='middle';c.font='bold 28px sans-serif';
      for(let i=0;i<=24;i++){
        const v=i===0?lo:i,theta=((v-lo)/(hi-lo)-.5)*Math.PI*1.5;
        c.save();c.rotate(theta);c.lineWidth=i%6===0?6:3;
        c.beginPath();c.moveTo(0,-74);c.lineTo(0,i%6===0?-94:-85);c.stroke();
        if(!i||i===12||i===24){
          c.translate(0,-111);c.rotate(-theta);c.fillText(String(v),0,0);
        }
        c.restore();
      }
    })});
    // A thin, clear shell with a Fresnel-weighted reflection of the same
    // softboxes. The filament remains visible. No full-frame refraction pass.
    const glass=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{studio:{value:studio}},
      vertexShader:`
        varying vec3 vNormal;
        void main(){
          vNormal=normalMatrix*normal;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        #include <common>
        uniform sampler2D studio;
        varying vec3 vNormal;
        void main(){
          vec3 n=normalize(vNormal);
          vec3 r=inverseTransformDirection(reflect(vec3(0.,0.,-1.),n),viewMatrix);
          float f=.04+.96*pow(1.-clamp(n.z,0.,1.),5.);
          vec3 light=4.*texture2D(studio,equirectUv(r)).rgb;
          float k=smoothstep(1.26,3.05,light.g);
          gl_FragColor=vec4(.065*vec3(.24,.74,1.)+light*.34,clamp(.107+.92*f+.44*k,0.,1.));
          #include <colorspace_fragment>
        }`
    });
    const haze=surface(128,128,c=>{
      const g=c.createRadialGradient(64,64,0,64,64,64);
      for(const [t,col] of [[0,'#ffdd76f5'],[.15,'#ffc453ef'],[.44,'#ff9218b0'],[1,'#ff900000']])g.addColorStop(t,col);
      c.fillStyle=g;c.fillRect(0,0,128,128);
    });
    const lit=w=>Number.isFinite(w)&&w>=api.displayZero;
    const intensity=w=>lit(w)?Math.min(1,Math.sqrt(w/4)):0;
    function lamp(parent,watts){
      const live=lit(watts),glow=intensity(watts);
      const holder=group(parent,'lamp-porcelain');holder.userData={watts,glow,live};
      const ceramic=material(0xfffcf2,.015,.32);
      turned(holder,'ceramic foot',[[.49,0],[.543,.047],[.543,.104],[.515,.148],[.412,.183],[.371,.22],[.334,.29],[.331,.40],[.298,.44],[0,.44]],ceramic);
      ring(holder,'ceramic lip',.334,.039,ceramic,0,.385,0);
      cylinder(holder,'insulated socket',.30,.10,black,0,.434,0);
      cylinder(holder,'threaded cap',.264,.279,material(0x996931,.77,.34),0,.571,0);
      // Four identical thread rings, all inside the same pickable lamp.
      const turns=new T.InstancedMesh(cached('thread',()=>new T.TorusGeometry(.266,.022,10,36)),brass,4);
      for(let j=0;j<4;j++)turns.setMatrixAt(j,new T.Matrix4().makeRotationX(-Math.PI/2).setPosition(0,.475+j*.062,0));
      add(holder,own(turns),'screw thread');
      cylinder(holder,'glass seal',.229,.067,black,0,.706,0);
      turned(holder,'stem press',[[.164,.726],[.12,.81],[.075,.85],[.07,.936],[0,.936]],glass);
      // Lead wires retain their original lower stems, then turn in toward
      // the actual two filament ends. Approach from outside the coil: a
      // straight stem to the endpoint would touch an interior turn.
      for(const sign of [-1,1]){
        const lead=cached('lamp-support-wire-'+sign,()=>{
          const a=V(sign*.0735,.716,0),datum=V(sign*.21,1.22,0),tip=V(sign*.21,1.22,.049);
          const bend=a.clone().lerp(datum,(1.04-.716)/.504),
            first=bend.clone().addScaledVector(datum.clone().sub(a).normalize(),.080),
            second=V(sign*.35,1.19,.049);
          const path=new T.CurvePath();
          path.add(new T.LineCurve3(a,bend));
          path.add(new T.CubicBezierCurve3(bend,first,second,tip));
          const segments=14,sides=12,g=new T.TubeGeometry(path,segments,.017,sides,false),
            P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;
          // Close both physical end faces; this remains one mesh per lead.
          const pos=Array.from(P.array),norm=Array.from(N.array),uv=Array.from(U.array),ix=Array.from(g.index.array);
          for(const end of [0,1]){
            const center=path.getPointAt(end),normal=path.getTangentAt(end).normalize().multiplyScalar(end?1:-1),
              base=(end?segments:0)*(sides+1),start=pos.length/3;
            pos.push(...center.toArray());norm.push(...normal.toArray());uv.push(.5,.5);
            for(let i=0;i<sides;i++){
              const point=V().fromBufferAttribute(P,base+i);
              pos.push(...point.toArray());norm.push(...normal.toArray());
              uv.push(.5+.5*Math.cos(2*Math.PI*i/sides),.5+.5*Math.sin(2*Math.PI*i/sides));
            }
            for(let i=0;i<sides;i++){
              const j=(i+1)%sides,u=V().fromBufferAttribute(P,base+i).sub(center),v=V().fromBufferAttribute(P,base+j).sub(center);
              if(u.cross(v).dot(normal)>0)ix.push(start,start+1+i,start+1+j);
              else ix.push(start,start+1+j,start+1+i);
            }
          }
          g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
          g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
          g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
          g.computeBoundingBox();g.computeBoundingSphere();return g;
        });
        mesh(holder,'support wire',lead,alloy);
      }
      const wire=cached('filament',()=>{
        const pts=Array.from({length:73},(_,i)=>V(-.21+.42*i/72,1.22+.049*Math.sin(i*Math.PI/6),.049*Math.cos(i*Math.PI/6)));
        return new T.TubeGeometry(new T.CatmullRomCurve3(pts),92,.014,7,false);
      });
      const coil=mesh(holder,'tungsten coil',wire,own(new T.MeshStandardMaterial({color:0x513a28,emissive:0xffba43,emissiveIntensity:glow*5.6})));
      turned(holder,'glass envelope',[[.226,.706],[.255,.79],[.302,.862],[.401,.957],[.478,1.074],[.508,1.174],[.511,1.28],[.483,1.39],[.433,1.481],[.343,1.57],[.257,1.624],[.134,1.664],[0,1.677]],glass);
      let emission,bounce;
      if(live){
        emission=own(new T.SpriteMaterial({map:haze,opacity:Math.min(1,1.10*glow),transparent:true,depthWrite:false}));
        const light=add(holder,new T.Sprite(emission),'light near coil',0,1.22,0);
        light.scale.set(1.34,1.34,1);light.renderOrder=-1;
        // The halo is light only. It must never intercept a pick.
        light.raycast=()=>{};
        bounce=own(new T.MeshBasicMaterial({map:haze,transparent:true,depthWrite:false,opacity:.52*glow}));
        const pool=film(holder,'light on porcelain',bounce,0,.003,0,2,1.44);pool.raycast=()=>{};
      }
      // On/off changes rebuild the light emitters. Within either state,
      // changing the watts only changes intensity, never the glass or socket.
      creating.update=m=>{
        if(m.w===holder.userData.watts)return;
        const k=intensity(m.w);
        holder.userData.watts=m.w;holder.userData.glow=k;
        coil.material.emissiveIntensity=k*5.6;
        if(live){emission.opacity=Math.min(1,1.10*k);bounce.opacity=.52*k}
      };
    }
    function meter(parent,p,m){
      const isV=p.t==='V',n=m[isV?'v':'i'];
      let text=p.sample?p.t:api.format(n)+' '+p.t;
      const unit=group(parent,'instrument-'+p.id);
      unit.userData={reading:n,unit:p.t};
      const jacket=material(isV?0xc46a2c:0x11726e,.035,.57);
      box(unit,'insulated housing',1.94,.309,1.175,black,0,.155,-.035,.163);
      box(unit,'shock guard',1.998,.281,1.223,jacket,0,.403,-.035,.185);
      // Both existing bridges enter a genuine pass-through on the case.
      // An open dielectric collar straddles the guard wall and a separate
      // annular metal sleeve captures the original conductor in its bore.
      // Neither collar creates an additional node or links the two inputs.
      for(const s of [-1,1]){
        const socket=group(unit,'meter-side-feedthrough-'+(s<0?'a':'b'),s*.946,.42,0);
        socket.rotation.z=-s*Math.PI/2;
        turned(socket,'feedthrough-insulation',[[.063,.027],[.096,.027],[.122,.043],
          [.122,.083],[.110,.100],[.090,.114],[.063,.114],[.063,.027]],black);
        turned(socket,'feedthrough-metal-eyelet',[[.050,.059],[.064,.059],
          [.076,.116],[.072,.128],[.050,.128],[.050,.059]],brass);
      }
      box(unit,'instrument gasket',1.93,.053,1.162,black,0,.552,-.035,.14);
      box(unit,'anodised bezel',1.906,.050,1.14,alloy,0,.596,-.035,.123);
      box(unit,'LCD surround',1.810,.063,.929,black,0,.626,-.035,.10);
      function paint(c,w,h){
        const tint=c.createLinearGradient(0,0,53,h);
        tint.addColorStop(0,'#33454e');tint.addColorStop(.52,'#20313a');
        tint.addColorStop(.53,'#172832');tint.addColorStop(1,'#1a3037');
        c.fillStyle=tint;c.fillRect(0,0,w,h);
        c.fillStyle=isV?'#ffe3a9':'#bcf7de';
        c.font='bold 110px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
        c.fillText(text,w/2,h/2+1,w-14);
      }
      const map=own(surface(384,156,paint));
      const lcd=film(unit,'lcd-'+p.id,own(new T.MeshBasicMaterial({map})),0,.660,-.035,1.695,.737);
      lcd.userData.text=text;
      creating.update=reading=>{
        const n=reading[isV?'v':'i'];
        unit.userData.reading=n;
        const next=api.format(n)+' '+p.t;
        if(next===text)return;
        text=lcd.userData.text=next;
        const canvas=map.image;
        paint(canvas.getContext('2d'),canvas.width,canvas.height);
        map.needsUpdate=true;
      };
      for(const s of [-1,1])screw(unit,.834*s,.622,.468,.032);
    }
    // Make the seven shelf cutouts in a single offscreen-sized pass on the
    // existing context, before the first bench frame. The equipment, lights
    // and camera here never enter the solver, the raycaster or the board.
    function stockShelf(){
      const tools=[...document.querySelectorAll('.rack [data-tool]')];
      if(!tools.length)return;
      const shelf=new T.Scene(),w=144,h=96,unit=w/h,half=unit*tools.length/2;
      const lens=new T.OrthographicCamera(-half,half,.5,-.5,.01,20);
      lens.position.z=5;
      const key=new T.DirectionalLight(0xfffbf6,1.95);
      key.position.set(-4,7,8);
      shelf.add(key,new T.HemisphereLight(0xf9fcff,0xd6d6ce,1.43));
      const ratio=renderer.getPixelRatio();
      try{
        for(const [i,button] of tools.entries()){
          const t=button.dataset.tool,g=group(shelf,'sample-'+t);
          if(t==='E')supply(g,{id:'stock-E',value:6},2.12);
          if(t==='W')factory(g,'lead',passive.lead(V(-.74,0,0),V(.74,0,0),{plugs:true,rise:.78,radius:.068,color:0x17776d}));
          if(t==='R')factory(g,'resistor',passive.resistor(1.57,{ohms:6}));
          if(t==='L')lamp(g,0);
          if(t==='S')factory(g,'switch',blades.switchPart(2.12,{closed:false}),null);
          if(t==='A'||t==='V')meter(g,{t,id:'stock-'+t,sample:true},{});
          g.rotation.set(t==='L'||t==='W'?.24:t==='R'?.06:.77,t==='R'?0:-.16,0);
          const bounds=new T.Box3().setFromObject(g,true),size=bounds.getSize(V());
          const factor=Math.min((unit-.08)/size.x,.94/size.y);
          g.scale.setScalar(factor);
          g.position.copy(bounds.getCenter(V())).multiplyScalar(-factor);
          g.position.x+=(i+.5)*unit-half;
        }
        renderer.setPixelRatio(1);renderer.setSize(w*tools.length,h,false);
        renderer.render(shelf,lens);
        const paper=document.createElement('canvas');
        paper.width=w;paper.height=h;
        const ctx=paper.getContext('2d');
        for(const [i,button] of tools.entries()){
          ctx.clearRect(0,0,w,h);
          ctx.drawImage(canvas,w*i,0,w,h,0,0,w,h);
          const image=document.createElement('img');
          image.alt='';image.draggable=false;image.className='sample';
          image.dataset.model=button.dataset.tool;image.src=paper.toDataURL();
          button.prepend(image);
        }
      }finally{
        release(creating);creating=null;renderer.setPixelRatio(ratio);
      }
    }
    const symbols={S:'开关',A:'电流表',V:'电压表'};
    function makeItem(p,linked){
      const c=center(p.slot),m=result.readings[p.id],selected=p.id===ui.selected;
      const base=group(things,'module-'+p.id,c.x,level,c.z);
      base.userData={kind:'part',id:p.id,slot:p.slot,reading:{i:m.i,v:m.v,w:m.w},value:p.value,closed:p.closed};
      const dark=selected?0xbe7319:0x293643;
      box(base,'rubber sole',3.67,.075,2.19,dark,0,-.116,0,.154);
      box(base,'enamel plinth',3.65,.102,2.16,finish(p.t,selected?0xffe6ab:0xfafbf8),0,-.051,0,.156);
      const length=2.12;
      if(p.t==='R')factory(base,'axial-'+p.id,passive.resistor(length,{ohms:p.value}));
      if(p.t==='E')supply(base,p,length);
      if(p.t==='S')factory(base,'knife-'+p.id,blades.switchPart(length,{closed:p.closed}),null);
      if(p.t==='L')lamp(base,m.w);
      if(p.t==='A'||p.t==='V')meter(base,p,m);
      const label=p.id+'  '+(p.t==='E'?p.value+' V':p.t==='R'||p.t==='L'?p.value+' Ω':p.t==='S'?p.closed?'闭合':'断开':symbols[p.t]);
      legend(base,p,label,selected);
      for(const sign of [-1,1]){
        const side=sign<0?'a':'b',id=p.id+'.'+side,red=sign<0;
        const polar='EVA'.includes(p.t),hot=ui.pin===id;
        const color=polar?(red?0xc42e22:0x222c38):0x12645c;
        const used=linked.has(id);
        const post=factory(base,'post-'+id,passive.terminal({color,shared:used}));
        post.scale.setScalar(1.35);post.position.x=sign*jack;
        post.userData.kind='pin';post.userData.id=id;
        const seam=(p.t==='A'||p.t==='V')?.961:p.t==='L'?.29:length/2;
        // The full-depth bridge must touch the gold socket, not just enter
        // the plastic sleeve. At y=.42 the scaled socket wall is roughly
        // .109..175 from the axis; end the rod within that annulus, clear
        // of the open bore even at the coarsest viewing mesh.
        line(base,'contact bridge',V((seam-.014)*sign,.42,0),V((jack-.137)*sign,.42,0),.052,alloy);
        if(p.t==='L')box(base,'insulated contact shoe',.17,.20,.21,brass,sign*.353,.39,0,.03);
        finishPost(post,color,used,hot);
      }
      return base;
    }
    // Selection rings are not electrical components. Changing the first
    // jack must not rebuild all the other posts, screens and lamp sockets.
    const badge=new Map();
    function mark(pin,id){
      const {post}=pin,hot=id===ui.pin,trace=ends.get(id);
      const color=trace||(hot?0xff9b16:ui.pin||ui.armed==='W'?0x138982:0);
      if(pin.color===color)return;
      pin.color=color;
      post.getObjectByName('terminal collar').material=hot?material(0xed8f19):alloy;
      if(pin.ring)post.remove(pin.ring);
      if(!color){pin.ring=null;return}
      if(!badge.has(color))badge.set(color,new T.MeshBasicMaterial({color}));
      const m=badge.get(color);
      pin.ring=trace?ring(post,'trace ring',.295,.045,m,0,.441,0):
        ring(post,'connect target',.28,hot?.049:.028,m,0,.375,0);
    }
    function syncPart(p,linked){
      const m=result.readings[p.id];
      const key=[p.t,p.value,p.closed,p.t==='L'&&lit(m.w),linked.has(p.id+'.a'),linked.has(p.id+'.b')].join('/');
      let rec=parts.get(p.id);
      if(!rec||rec.key!==key){
        if(rec)release(rec);
        rec=creating=resources();
        try{rec.base=makeItem(p,linked)}finally{creating=null}
        rec.key=key;
        rec.pins=api.pins(p).map((id,i)=>({id,sign:i===0?-1:1,post:rec.base.getObjectByName('post-'+id)}));
        rec.detail=profiles(rec.base);
        parts.set(p.id,rec);
      }else{
        things.add(rec.base);
        rec.select(ui.selected===p.id);
        rec.update?.(m);
      }
      const c=center(p.slot);
      rec.base.position.set(c.x,level,c.z);
      rec.base.userData.slot=p.slot;
      rec.base.userData.reading={i:m.i,v:m.v,w:m.w};
      for(const pin of rec.pins){
        pin.slot=p.slot;
        pin.point=V(c.x+pin.sign*jack,terminalHeight,c.z);
        pins.set(pin.id,pin);mark(pin,pin.id);
      }
    }
    // Keep insulated leads in the gaps between bases. Vertical runs pass below
    // crosswise runs. Only the explicit post IDs, never a crossing, join nets.
    function roundPath(points){
      const path=new T.CurvePath();
      let from=points[0];
      for(let i=1;i<points.length-1;i++){
        const p=points[i],q=points[i+1],prev=points[i-1];
        const len=Math.min(.56,prev.distanceTo(p)*.49,p.distanceTo(q)*.49);
        if(len<.0001)continue;
        const a=p.clone().lerp(prev,len/p.distanceTo(prev)),b=p.clone().lerp(q,len/p.distanceTo(q));
        // Keep the insulation tangent to the crimp. Take up a little slack
        // only on long straight runs, within the same insulated channel.
        if(from.distanceTo(a)>1.6){
          const m=from.clone().lerp(a,.5);m.y+=.128;
          path.add(new T.QuadraticBezierCurve3(from,m,a));
        }else path.add(new T.LineCurve3(from,a));
        path.add(new T.QuadraticBezierCurve3(a,p,b));from=b;
      }
      if(from.distanceTo(points.at(-1))>1e-6)path.add(new T.LineCurve3(from,points.at(-1)));
      return path;
    }
    function makeWire(w,order,channels){
      const a=pins.get(w.a),b=pins.get(w.b);
      if(!a||!b)return;
      const p=a.point,q=b.point;
      const ga=Math.round(a.slot%cols+(a.sign>0?1:0)),gb=Math.round(b.slot%cols+(b.sign>0?1:0));
      const ra=Math.floor(a.slot/cols),rb=Math.floor(b.slot/cols);
      const lane=(key,unit)=>{
        const uses=channels.get(key)||0;channels.set(key,uses+1);
        return [0,-1,1,-2,2,-.5,.5][uses%7]*unit;
      };
      const x1=(ga-cols/2)*pitch+lane('v'+ga,.156),x2=ga===gb?x1:(gb-cols/2)*pitch+lane('v'+gb,.156);
      // Fan boots sharing one shoulder in peer-row order. The start and
      // end of every conductor still lie on the actual metal axis.
      function exit(post,id){
        const list=stageState.wires.filter(v=>v.a===id||v.b===id);
        const peer=v=>pins.get(v.a===id?v.b:v.a).point.z;
        list.sort((u,v)=>peer(u)-peer(v));
        const angle=(list.indexOf(w)-(list.length-1)/2)*Math.min(.93,1.54/Math.max(1,list.length-1));
        return post.point.clone().add(V(post.sign*.386*Math.cos(angle),0,.386*Math.sin(angle)));
      }
      const first=exit(a,w.a),last=exit(b,w.b),track=[];
      if(ga===gb&&ra===rb){
        track.push(first,V((p.x+q.x)/2,.976,p.z),last);
      }else{
        const enter=(post,x,sign)=>{
          const v=post.point;
          return [post===a?first:last,V(x,.68,v.z+sign*.166),V(x,.15,v.z+sign*.82)];
        };
        if(ga===gb){
          const dir=Math.sign(q.z-p.z);
          track.push(...enter(a,x1,dir),...enter(b,x2,-dir).reverse());
        }else{
          let best=Infinity,z0=0;
          for(let i=0;i<=rows;i++){
            const z=(i-rows/2)*spacing;
            const cost=Math.abs(z-p.z)+Math.abs(z-q.z)+1.2*(channels.get('h'+i)||0);
            if(cost<best){best=cost;z0=i}
          }
          const z=(z0-rows/2)*spacing+lane('h'+z0,.162),dx=Math.sign(x2-x1);
          track.push(...enter(a,x1,Math.sign(z-p.z)),V(x1,.15,z),
            V(x1+.73*dx,.405,z),V(x2-.73*dx,.405,z),V(x2,.15,z),
            ...enter(b,x2,Math.sign(z-q.z)).reverse());
        }
      }
      // Channels depend on earlier leads and the ordered exits of a shared
      // jack. Compare the actual route, not just the pair of endpoint IDs.
      const route=[p,...track,q];
      let rec=cables.get(w.id);
      if(!rec||rec.route.length!==route.length||!route.every((v,i)=>v.equals(rec.route[i]))){
        if(rec)release(rec);
        const curve=roundPath(route),len=curve.getLength();
        const link=group(leads,'lead-'+w.id);
        rec={...resources(),link,route,curve,len,boots:[],tubes:new Map()};
        for(const t of [0,1]){
          const v=curve.getPoint(t),d=curve.getTangent(t).multiplyScalar(t===0?1:-1);
          const boot=turned(link,'strain relief',[[.091,.218],[.096,.244],[.094,.31],[.081,.316],[.081,.33],[.09,.337],[.087,.352],[.071,.385]],black,v.x,v.y,v.z);
          boot.quaternion.setFromUnitVectors(V(0,1,0),d);rec.boots.push(boot);
          line(link,'contact ferrule',v,v.clone().addScaledVector(d,.237),.094,brass);
        }
        rec.points=curve.getPoints(Math.max(14,Math.ceil(len*3)));
        rec.detail=profiles(link);
        rec.active=traced.has(w.id);
        rec.cord=mesh(link,'sheath-'+w.id,tubeFor(rec,close),black);
        rec.cord.castShadow=rec.cord.receiveShadow=true;
        cables.set(w.id,rec);
      }else leads.add(rec.link);
      const {link,curve,cord,boots,points}=rec;
      rec.active=traced.has(w.id);
      const col=rec.active?traced.get(w.id):traced.size?0x879997:palette[order%palette.length];
      cord.material=material(col,.016,.44);
      for(const boot of boots)boot.material=cord.material;
      const edge=result.readings[w.id].i;
      link.userData={kind:'wire',id:w.id,a:w.a,b:w.b,reading:edge};
      if(Number.isFinite(edge)&&Math.abs(edge)>=api.displayZero&&rec.len>2){
        if(!rec.head){
          const tip=curve.getPoint(.53);
          rec.head=mesh(link,'current-'+w.id,cached('arrow',()=>new T.ConeGeometry(.132,.345,12)),black,tip.x,tip.y,tip.z);
          rec.head.castShadow=rec.head.receiveShadow=true;
        }
        rec.head.material=material(rec.active?0x182d36:0x153f44);
        rec.head.quaternion.setFromUnitVectors(V(0,1,0),curve.getTangent(.53).multiplyScalar(Math.sign(edge)));
        rec.head.userData.direction=Math.sign(edge);
      }else if(rec.head){
        rec.head.removeFromParent();rec.head=null;
      }
      spans.push({id:w.id,points,cord});
    }
    // Available redo and explicit position exchange use the same strict
    // whole-board draw. Ordinary rendering and the old input are unchanged.
    let historyFrame=null,replacementFrame=null;
    const sameVector=(a,b)=>a?.length===b?.length&&a.every((n,i)=>n===b[i]);
    function historySurface(){
      const gl=renderer.getContext?.(),info=renderer.info?.render,r=canvas.getBoundingClientRect?.();
      if(lost||!stageState||!r||![r.left,r.top,r.width,r.height].every(Number.isFinite)||
        r.width<2||r.height<2||width!==canvas.clientWidth||height!==canvas.clientHeight||
        Math.abs(r.width-width)>.6||Math.abs(r.height-height)>.6||!gl||gl.canvas!==canvas||
        gl.isContextLost?.()!==false||renderer.domElement!==canvas||renderer.getRenderTarget?.()!==null||
        renderer.getScissorTest?.()===true||renderer.info?.autoReset!==true||
        ![info?.frame,info?.calls,info?.triangles].every(Number.isSafeInteger)||
        !(gl.drawingBufferWidth>=width&&gl.drawingBufferHeight>=height)||
        gl.drawingBufferWidth!==canvas.width||gl.drawingBufferHeight!==canvas.height)return null;
      for(let n=canvas;n;n=n.parentElement){
        const c=root.getComputedStyle?.(n);
        if(n.hidden||n.hasAttribute?.('hidden')||c?.display==='none'||['hidden','collapse'].includes(c?.visibility)||Number(c?.opacity??1)===0)return null;
      }
      const buffer=[gl.drawingBufferWidth,gl.drawingBufferHeight];
      try{
        const vp=Array.from(gl.getParameter(gl.VIEWPORT)??[]);
        if(gl.getParameter(gl.FRAMEBUFFER_BINDING)!==null||gl.isEnabled(gl.SCISSOR_TEST)!==false||
           !sameVector(vp,[0,0,...buffer])||renderer.getCurrentViewport&&
           !sameVector(renderer.getCurrentViewport(new T.Vector4()).toArray(),[0,0,...buffer]))return null;
      }catch(_){return null;}
      return {gl,info,frame:info.frame,box:[r.left,r.top,r.width,r.height],buffer};
    }
    function expectedHistoryMeshes(replacement=null){
      // Renderer culling is legitimate, but no logical instrument or wire
      // may disappear entirely from this one-click review. A close crop can
      // still use the original undo; return to the complete view for redo.
      if(parts.size!==stageState.items.length||cables.size!==stageState.wires.length||
         things.children.length!==stageState.items.length||leads.children.length!==stageState.wires.length)return null;
      scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
      const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)),
        entries=new Map(),mandatory=[tray.getObjectByName('insulating deck')],posts=[];let malformed=false;
      function scan(group){
        group.traverseVisible(o=>{
          if(!o.isMesh||!o.geometry||!o.layers.test(camera.layers)||o.frustumCulled!==false&&!frustum.intersectsObject(o))return;
          const g=o.geometry,n=g.index?.count??g.attributes.position?.count??0,grouped=Array.isArray(o.material),groups=grouped?g.groups:[null],
            instances=o.isInstancedMesh?o.count:1;
          if(!Number.isSafeInteger(instances)||instances<0){malformed=true;return;}
          if(!instances)return;
          if(g.drawRange.start!==0||g.drawRange.count!==Infinity&&g.drawRange.count!==n){malformed=true;return;}
          const runs=new Map();
          for(const part of groups){
            const m=part?o.material[part.materialIndex]:o.material;
            if(!m||m.visible===false||m.colorWrite===false||m.opacity===0)continue;
            const start=Math.max(g.drawRange.start,part?.start??0),end=Math.min(n,g.drawRange.start+g.drawRange.count,part?part.start+part.count:n),count=end-start;
            if(!Number.isSafeInteger(start)||!Number.isSafeInteger(count)||count<0||count%3){malformed=true;continue;}
            if(!count)continue;
            const passes=m.transparent===true&&m.side===T.DoubleSide&&!m.forceSinglePass?2:1;
            runs.set(part,{o,g,m,part,start,count,instances,passes,before:null,seen:0,good:false,done:false});
          }
          if(runs.size)entries.set(o,runs);
        });
      }
      scan(tray);
      for(const p of stageState.items){
        const rec=parts.get(p.id);
        if(!rec||rec.base.parent!==things||rec.base.userData.id!==p.id||!rec.pins.every(pin=>pins.get(pin.id)===pin))return null;
        mandatory.push(rec.base.getObjectByName('enamel plinth'));posts.push(...rec.pins.map(x=>x.post));scan(rec.base);
      }
      for(const w of stageState.wires){
        const rec=cables.get(w.id);
        if(!rec||rec.link.parent!==leads||rec.link.userData.id!==w.id||rec.link.userData.a!==w.a||rec.link.userData.b!==w.b)return null;
        mandatory.push(rec.cord);scan(rec.link);
      }
      if(malformed)return null;
      if(replacement!==null){
        const rec=parts.get(replacement);let present=false;
        rec?.base.traverse(o=>{if(entries.has(o))present=true;});
        if(!present)return null;
      }else if(mandatory.some(o=>!o||!entries.has(o))||posts.some(p=>{
        let present=false;p.traverse(o=>{if(entries.has(o))present=true;});return !present;
      }))return null;
      return entries.size?entries:null;
    }
    function strictHistoryDraw(replacement=null){
      let host,entries;
      try{host=historySurface();entries=host&&expectedHistoryMeshes(replacement);}catch(_){}
      if(!host||!entries){renderer.render(scene,camera);return null;}
      const {gl,info}=host,prior=host.frame,direct=renderer.renderBufferDirect,restorers=[],oldBefore=scene.onBeforeRender,oldAfter=scene.onAfterRender;
      let sceneBefore=false,sceneAfter=false,active=null,complete=false,installed=true,started=false,failure=null;
      const sameScene=args=>args[0]===renderer&&args[1]===scene&&args[2]===camera;
      const validNative=()=>{
        try{
          const viewport=Array.from(gl.getParameter(gl.VIEWPORT)??[]),color=Array.from(gl.getParameter(gl.COLOR_WRITEMASK)??[]);
          return renderer.getContext?.()===gl&&renderer.info?.render===info&&info.frame===prior+1&&
            renderer.getRenderTarget?.()===null&&renderer.getScissorTest?.()!==true&&
            gl.getParameter(gl.FRAMEBUFFER_BINDING)===null&&gl.isEnabled(gl.SCISSOR_TEST)===false&&
            sameVector(viewport,[0,0,...host.buffer])&&color.length===4&&color.every(v=>v===true)&&
            renderer.getCurrentViewport&&sameVector(renderer.getCurrentViewport(new T.Vector4()).toArray(),[0,0,...host.buffer])&&
            gl.getParameter(gl.DEPTH_WRITEMASK)===(active.m.depthWrite!==false)&&
            gl.isEnabled(gl.DEPTH_TEST)===(active.m.depthTest!==false);
        }catch(_){return false;}
      };
      function install(obj,k,fn){
        const original=obj?.[k];
        if(typeof original!=='function')return false;
        try{obj[k]=fn(original);if(obj[k]!==original&&typeof obj[k]==='function'){
          const wrapper=obj[k];restorers.push(()=>{if(obj[k]===wrapper)obj[k]=original;});return true;
        }}catch(_){}
        return false;
      }
      function monitor(indexed,instanced,owner){
        return original=>function(...args){
          const a=active;
          if(a){
            const bytes=a.g.index?.array?.BYTES_PER_ELEMENT,
              type=bytes===1?gl.UNSIGNED_BYTE:bytes===2?gl.UNSIGNED_SHORT:bytes===4?gl.UNSIGNED_INT:null,
              wanted=indexed?[gl.TRIANGLES,a.count,type,a.start*bytes]:[gl.TRIANGLES,a.start,a.count];
            if(instanced)wanted.push(a.instances);
            a.seen++;
            if(this!==owner||!!a.g.index!==indexed||!!a.o.isInstancedMesh!==instanced||
               indexed&&!type||!sameVector(args,wanted)||!validNative())a.bad=true;
          }
          return original.apply(this,args);
        };
      }
      try{
        scene.onBeforeRender=function(...args){oldBefore?.apply(this,args);sceneBefore=sameScene(args);};
        scene.onAfterRender=function(...args){oldAfter?.apply(this,args);sceneAfter=sameScene(args);};
        restorers.push(()=>{scene.onBeforeRender=oldBefore;scene.onAfterRender=oldAfter;});
        installed=install(gl,'drawElements',monitor(true,false,gl))&&install(gl,'drawArrays',monitor(false,false,gl));
        let instances=false;
        for(const runs of entries.values())for(const e of runs.values())if(e.o.isInstancedMesh)instances=true;
        if(instances){
          if(typeof gl.drawElementsInstanced==='function'&&typeof gl.drawArraysInstanced==='function')
            installed=install(gl,'drawElementsInstanced',monitor(true,true,gl))&&install(gl,'drawArraysInstanced',monitor(false,true,gl))&&installed;
          else{
            const ext=gl.getExtension?.('ANGLE_instanced_arrays');
            installed=install(ext,'drawElementsInstancedANGLE',monitor(true,true,ext))&&install(ext,'drawArraysInstancedANGLE',monitor(false,true,ext))&&installed;
          }
        }
        for(const [o,runs] of entries){
          const before=o.onBeforeRender,after=o.onAfterRender;
          const valid=(e,args)=>!!e&&sameScene(args)&&args[3]===e.g&&args[4]===e.m&&info.frame===prior+1;
          o.onBeforeRender=function(...args){
            before?.apply(this,args);const e=runs.get(args[5]??null);
            if(valid(e,args)&&!e.before)e.before=[info.calls,info.triangles];
          };
          o.onAfterRender=function(...args){
            after?.apply(this,args);const e=runs.get(args[5]??null);
            if(valid(e,args)&&e.before&&e.seen===e.passes&&!e.bad&&
              info.calls-e.before[0]===e.passes&&info.triangles-e.before[1]===e.count/3*e.instances*e.passes){
              e.done=true;e.world=o.matrixWorld.elements.slice();e.instanceVersion=o.instanceMatrix?.version;
            }
          };
          restorers.push(()=>{o.onBeforeRender=before;o.onAfterRender=after;});
        }
        installed=install(renderer,'renderBufferDirect',original=>function(eye,world,g,m,o,group){
          const e=entries.get(o)?.get(group??null),was=active;
          if(this===renderer&&eye===camera&&world===scene&&e?.g===g&&e.m===m&&e.before&&sceneBefore&&info.frame===prior+1)active=e;
          else active=null;
          try{return original.apply(this,arguments);}finally{active=was;}
        })&&installed;
        started=true;renderer.render(scene,camera);complete=true;
      }catch(e){failure=e;}finally{
        active=null;for(let i=restorers.length-1;i>=0;i--)try{restorers[i]();}catch(_){installed=false;}
      }
      if(failure){if(!started){renderer.render(scene,camera);return null;}throw failure;}
      const post=historySurface();
      if(!complete||!installed||!sceneBefore||!sceneAfter||!post||post.info!==info||post.gl!==gl||post.frame!==prior+1||
         !sameVector(post.box,host.box)||!sameVector(post.buffer,host.buffer)||info.triangles<=0)return null;
      for(const runs of entries.values())for(const e of runs.values())if(!e.done||e.bad||e.seen!==e.passes)return null;
      return {...post,state:stageState,entries,eye:camera.matrixWorld.elements.slice(),projection:camera.projectionMatrix.elements.slice(),...(replacement!==null?{replacement}:null)};
    }
    function draw(){
      historyFrame=replacementFrame=null;
      if(!lost&&width>0&&height>0&&!renderer.getContext().isContextLost()){
        if(handlers.redoNeeded?.()===true||(handlers.swapNeeded?.()===true&&!gesture&&!contacts.size))historyFrame=strictHistoryDraw();
        else if(handlers.replaceNeeded?.()===true&&!gesture&&!contacts.size)replacementFrame=strictHistoryDraw(ui.selected);
        else renderer.render(scene,camera);
      }
      handlers.redoDrawChanged?.();
    }
    // Distant round details need fewer samples. Keep the full cross-section
    // and all conductive/insulating surfaces; zoom restores the original mesh.
    function coarse(o){
      const g=o.geometry,p=g.parameters;
      if(!p)return;
      if(g.type==='LatheGeometry'&&p.segments>=24){
        if(o.name==='fluted insulator'||o.name==='knurled dial')return;
        const n=o.name==='glass envelope'?20:14;
        return cached('profile'+n+JSON.stringify(p.points),()=>new T.LatheGeometry(p.points,n));
      }
      if(g.type==='CylinderGeometry'&&p.radialSegments>=20){
        return cached('axis'+JSON.stringify(p),()=>new T.CylinderGeometry(p.radiusTop,p.radiusBottom,p.height,14,p.heightSegments,p.openEnded,p.thetaStart,p.thetaLength));
      }
      if(g.type==='TorusGeometry'){
        return cached('loop'+JSON.stringify(p),()=>new T.TorusGeometry(p.radius,p.tube,6,18,p.arc));
      }
    }
    function profiles(group){
      const list=[];
      group.traverse(o=>{
        if(!o.isMesh)return;
        const solid=!o.material.transparent&&!o.material.isMeshBasicMaterial;
        o.castShadow=o.receiveShadow=solid;
        const low=coarse(o);
        if(low)list.push({o,low,full:o.geometry});
      });
      return list;
    }
    function tubeFor(rec,fine){
      // Tracing changes the existing colour, not the actual insulation
      // diameter. Adjacent live-looking leads share fixed physical lanes;
      // widening them on selection can intersect a neighbour and retarget
      // the same real first ray. Keep one mesh per actual viewing detail.
      const key=fine?1:0;
      if(!rec.tubes.has(key)){
        const count=fine?Math.max(28,Math.ceil(rec.len*9)):Math.max(24,Math.ceil(rec.len*7));
        const tube=new T.TubeGeometry(rec.curve,count,.063,fine?9:6,false);
        rec.tubes.set(key,tube);rec.owned.add(tube);
      }
      return rec.tubes.get(key);
    }
    let close;
    function detail(fine){
      if(close!==fine)renderer.shadowMap.needsUpdate=true;
      close=fine;
      function fit(rec){
        if(rec.fine===fine)return;
        for(const {o,full,low} of rec.detail)o.geometry=fine?full:low;
        rec.fine=fine;
      }
      for(const rec of parts.values())fit(rec);
      for(const rec of cables.values()){
        fit(rec);
        rec.cord.geometry=tubeFor(rec,fine);
      }
    }
    function pose(){
      if(!(width>0&&height>0))return;
      const a=Math.abs(Math.sin(azimuth)),b=Math.abs(Math.cos(azimuth));
      const sw=boardWidth*b+boardDepth*a+.75;
      const sh=(boardDepth*b+boardWidth*a)*Math.sin(elevation)+2.3*Math.cos(elevation)+.62;
      // Keep the reset controls off the last pair of banana posts.
      const pad=width<=680?38:0;
      viewScale=Math.min(width/sw,(height-pad)/sh)*zoom;
      detail(zoom>1.20||viewScale*renderer.getPixelRatio()>80);
      const w=width/(2*viewScale),h=height/(2*viewScale);
      const offset=pad/(2*viewScale);
      Object.assign(camera,{left:-w,right:w,top:h-offset,bottom:-h-offset});
      camera.position.copy(look).add(V(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation)).multiplyScalar(52));
      camera.lookAt(look);camera.updateProjectionMatrix();camera.updateMatrixWorld();draw();
    }
    function build(structure=true){
      const last=Math.max(stageState.items.length+1,...stageState.items.map(p=>p.slot+1));
      const slim=width/height<.76&&last<=12;
      const count=Math.min(api.slots,Math.max(slim?10:12,last));
      const nextCols=slim?2:width/height>1.48?4:3,nextRows=Math.ceil(count/nextCols);
      if(nextCols!==cols||nextRows!==rows){
        cols=nextCols;rows=nextRows;makeTray();
      }
      pins.clear();spans.length=0;
      things.clear();leads.clear();
      const live=new Set([...stageState.items,...stageState.wires].map(o=>o.id));
      for(const cache of [parts,cables])for(const [id,rec] of cache){
        if(!live.has(id)){release(rec);cache.delete(id)}
      }
      highlight(ui.slot);traceSelection();
      const linked=new Set(stageState.wires.flatMap(w=>[w.a,w.b]));
      if(ui.lift)linked.add(ui.lift.fixed);
      for(const p of stageState.items)syncPart(p,linked);
      const channels=new Map();
      stageState.wires.forEach((w,i)=>makeWire(w,i,channels));
      park();
      // Keep contact shadows stationary for a selection tint or a trace.
      if(structure)renderer.shadowMap.needsUpdate=true;
      pose();
    }
    function resize(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(w<=0||h<=0||w===width&&h===height)return;
      cancel();width=w;height=h;renderer.setSize(w,h,false);
      if(stageState)build();
    }
    function render(s,solution,selection){
      keyPick=null;
      const structure=s!==stageState;
      stageState=s;result=solution;ui={...selection};build(structure);
    }
    const ray=new T.Raycaster(),plane=new T.Plane(V(0,1,0),0);
    function pixels(v){
      const q=v.clone().project(camera);
      return {x:(1+q.x)*width/2,y:(1-q.y)*height/2};
    }
    function cast(x,y){
      ray.setFromCamera({x:x/width*2-1,y:1-y/height*2},camera);
    }
    function slotAt(x,y){
      if(x<0||x>width||y<0||y>height)return null;
      cast(x,y);
      const p=ray.ray.intersectPlane(plane,V());
      if(!p)return null;
      const col=Math.floor(p.x/pitch+cols/2),row=Math.floor(p.z/spacing+rows/2);
      const id=row*cols+col;
      return col>=0&&col<cols&&row>=0&&row<rows&&id<api.slots?id:null;
    }
    const emptySlot=slot=>slot!==null&&!stageState.items.some(p=>p.slot===slot);
    function visibleContact(h){
      const o=h.object,m=Array.isArray(o.material)?o.material[h.face?.materialIndex]:o.material;
      if(!m||m.visible===false||m.colorWrite===false||m.opacity===0||!camera.layers.test(o.layers))return false;
      for(let n=o;n;n=n.parent)if(!n.visible)return false;
      const z=h.point.clone().project(camera).z;return z>=-1&&z<=1;
    }
    function vacantSlotAt(x,y){
      const slot=slotAt(x,y);
      if(!emptySlot(slot)||ray.intersectObjects([things,leads],true).some(visibleContact))return null;
      return slot;
    }
    function hit(x,y,wireIntent=false){
      const slot=slotAt(x,y);
      cast(x,y);
      const selected=api.get(stageState,ui.selected);
      const exact=ui.lift||selected?.t==='W';
      const hits=ray.intersectObjects([things,leads],true);
      const placing=!wireIntent&&!ui.pin&&!!ui.armed&&ui.armed!=='W',seatIntent=placing||!wireIntent&&!ui.pin&&ui.moving;
      const projectedFree=seatIntent&&emptySlot(slot),covered=projectedFree&&hits.some(visibleContact),realVacant=projectedFree&&!covered;
      const seatPriority=()=>({kind:'seat',slot,seatPriority:true});
      if(placing&&covered)return {kind:'blocked',slot:null};
      const first=exact?hits.find(h=>h.object.name!=='trace ring'):hits[0];
      let picked=null,actuator=false;
      for(let o=first?.object;o;o=o.parent){
        actuator=actuator||o.userData.knifeActuator===true;
        if(o.userData.kind==='pin'||o.userData.kind==='part'||o.userData.kind==='wire'){
          picked={kind:o.userData.kind,id:o.userData.id,slot,actuator};break;
        }
      }
      if(realVacant&&picked)return seatPriority();
      if(picked?.kind==='pin'||actuator)return picked;
      // During an endpoint edit neither a visual halo nor the generous
      // proximity fallback for new wires may complete a connection.
      if(ui.lift)return picked||{kind:'seat',slot};
      if(exact&&picked?.id===selected.id){
        const rec=cables.get(selected.id),i=rec.boots.indexOf(first.object);
        if(i>=0)return {kind:'pin',id:i?selected.b:selected.a,slot};
      }
      let candidate=null,best=Math.min(21,Math.max(11,.72*viewScale));
      for(const [id,obj] of pins){
        if(exact&&(id===selected.a||id===selected.b))continue;
        const p=pixels(obj.point),gap=Math.hypot(p.x-x,p.y-y);
        if(gap<best){
          const overBody=picked?.kind==='part'&&obj.post.parent.userData.id!==picked.id;
          if(overBody||picked?.kind==='wire'&&gap>Math.max(8,.42*viewScale)&&!ui.pin&&ui.armed!=='W')continue;
          best=gap;candidate={kind:'pin',id,slot:obj.slot};
        }
      }
      if(candidate){
        if(realVacant)return seatPriority();
        // A proximity aid must not steal the visible instrument itself.
        // Keep the original lenience while explicitly wiring, including the
        // destination of a lead that started on a real post.
        if(!exact&&!wireIntent&&!ui.pin&&!ui.armed&&!ui.moving&&!ui.replacing&&ui.slot===null&&picked?.kind==='part'&&first){
          const o=first.object,m=Array.isArray(o.material)?o.material[first.face?.materialIndex]:o.material;
          let visible=!!m&&m.visible!==false&&m.colorWrite!==false&&m.opacity!==0&&camera.layers.test(o.layers);
          for(let n=o;n;n=n.parent)visible=visible&&n.visible;
          const z=first.point.clone().project(camera).z;
          if(visible&&z>=-1&&z<=1)return {...picked,bodyPriority:true};
        }
        return candidate;
      }
      if(picked)return picked;
      // A thin cable remains selectable with a finger; geometric hits take precedence.
      if(!ui.armed&&!ui.pin){
        let gap=11,target=null;
        for(const s of spans){
          let a=pixels(s.points[0]);
          for(let i=1;i<s.points.length;i++){
            const b=pixels(s.points[i]),dx=b.x-a.x,dy=b.y-a.y;
            const k=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
            const d=Math.hypot(a.x+k*dx-x,a.y+k*dy-y);
            if(d<gap){gap=d;target=s.id}
            a=b;
          }
        }
        if(target)return realVacant?seatPriority():{kind:'wire',id:target,slot};
      }
      return {kind:'seat',slot:covered?null:slot};
    }
    function home(top=false){
      zoom=1;azimuth=0;elevation=top?Math.PI/2-.0001:1.075;look.set(0,.30,0);pose();
    }
    function scaleBy(factor,x=width/2,y=height/2){
      cast(x,y);
      const start=ray.ray.intersectPlane(plane,V());
      zoom=clamp(zoom*factor,1,2.8);
      if(zoom===1)look.set(0,.30,0);
      else if(start){
        const f=1-1/factor;
        look.x=clamp(look.x+f*(start.x-look.x),-boardWidth*.44,boardWidth*.44);
        look.z=clamp(look.z+f*(start.z-look.z),-boardDepth*.44,boardDepth*.44);
      }
      pose();
    }
    // A movable insulated test lead follows the finger in world space.
    // It stays outside the electrical graph and picking sets until release.
    const preview=cylinder(scene,'loose cable',.064,1,0xd99526,0,0,0);
    const targetRing=ring(scene,'snap jack',.396,.047,0xe89a26,0,0,0);
    preview.visible=targetRing.visible=false;
    const jackPlane=new T.Plane(V(0,1,0),-terminalHeight);
    function showLead(g,p){
      const a=pins.get(g.anchor)?.point;
      if(!a)return;
      const end=hit(p.x,p.y,true);
      const snap=end.kind==='pin'&&end.id!==g.anchor;
      cast(p.x,p.y);
      const b=snap?pins.get(end.id).point:ray.ray.intersectPlane(jackPlane,V());
      if(!b)return;
      const dir=b.clone().sub(a);
      preview.visible=dir.length()>.01;
      preview.position.copy(a).lerp(b,.5);
      preview.scale.y=dir.length();
      preview.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());
      targetRing.visible=snap;targetRing.position.copy(b);
      draw();
    }
    // A lifted jumper belongs to the scene only, never to the set of
    // conducting wires or the raycast candidates. Reuse its moulds.
    let hand;
    function jumper(){
      const holder=group(scene,'detached jumper',0,0,0),grip=group(holder,'loose grip',0,0,0);
      const orange=material(0xf38a10,.016,.44);
      turned(grip,'moving plug',[[0,0],[.047,0],[.065,.05],[.065,.27],[.08,.29]],brass);
      turned(grip,'insulated grip',[[.068,.25],[.155,.275],[.16,.34],[.136,.36],[.136,.6],[.152,.625],[.145,.72],[.098,.78],[.084,.96],[.067,.98]],orange,0,0,0,14);
      cylinder(grip,'retaining band',.146,.044,black,0,.605,0);
      const fixed=cylinder(holder,'fixed ferrule',.095,.31,brass,0,0,0);
      fixed.rotation.z=Math.PI/2;
      const bend=new T.CatmullRomCurve3(Array.from({length:6},()=>V()));
      const cord=mesh(holder,'lifted sheath',new T.TubeGeometry(undefined,72,.078,8,false),orange,0,0,0);
      cord.geometry.parameters.path=bend;
      return {holder,grip,fixed,cord,bend};
    }
    // Update one vertex buffer as the jumper flexes. Its profile,
    // topology, material and both mechanical ends stay resident.
    function shape(geometry,path){
      const {tubularSegments:n,radialSegments:s,radius}=geometry.parameters;
      const {position,normal}=geometry.attributes,center=V(),offset=V();
      path.updateArcLengths();
      const {normals,binormals}=path.computeFrenetFrames(n,false);
      for(let i=0,k=0;i<=n;i++){
        path.getPointAt(i/n,center);
        for(let j=0;j<=s;j++,k++){
          const a=2*Math.PI*j/s;
          offset.copy(normals[i]).multiplyScalar(-Math.cos(a)).addScaledVector(binormals[i],Math.sin(a));
          normal.setXYZ(k,offset.x,offset.y,offset.z);
          offset.multiplyScalar(radius).add(center);
          position.setXYZ(k,offset.x,offset.y,offset.z);
        }
      }
      normal.needsUpdate=position.needsUpdate=true;
      geometry.computeBoundingSphere();
    }
    function stretch(end){
      const {holder,grip,fixed,cord,bend}=hand;
      const pin=pins.get(ui.lift.fixed),a=pin.point,side=pin.sign,v=bend.points;
      holder.userData={id:ui.lift.id,from:ui.lift.from,fixed:ui.lift.fixed};
      fixed.position.copy(a);fixed.position.x+=side*.155;
      grip.position.copy(end);grip.position.y+=.38;
      v[0].copy(a);
      v[1].copy(a).add(V(side*.49,0,0));
      v[2].copy(a).add(V(side*.66,1.46,0));
      v[5].copy(grip.position).add(V(0,.94,0));
      v[4].copy(v[5]).add(V(0,.73,0));
      v[3].copy(v[2]).lerp(v[4],.5).add(V(side*.13,.54,.29));
      shape(cord.geometry,bend);
    }
    function park(){
      targetRing.visible=false;
      if(!ui.lift){if(hand)hand.holder.visible=false;return}
      if(!hand)hand=jumper();
      hand.holder.visible=true;hand.over=null;
      stretch(pins.get(ui.lift.from).point);
    }
    function hover(p){
      const end=hit(p.x,p.y);
      cast(p.x,p.y);
      const point=end.kind==='pin'?pins.get(end.id).point:ray.ray.intersectPlane(jackPlane,V());
      if(!point)return;
      if(end.kind==='pin'&&hand.over===end.id)return;
      hand.over=end.kind==='pin'?end.id:null;
      const {fixed,from}=ui.lift;
      targetRing.visible=end.kind==='pin'&&end.id!==fixed&&end.id!==from&&
        !stageState.wires.some(w=>w.a===fixed&&w.b===end.id||w.b===fixed&&w.a===end.id);
      targetRing.position.copy(point);
      stretch(point);draw();
    }
    const contacts=new Map();
    let gesture=null,keyPick=null;
    function clearKeys(){
      if(!keyPick)return;
      keyPick=null;targetRing.visible=false;highlight(ui.slot);handlers.keyHint();draw();
    }
    function keysReady(){
      return !unavailable()&&!gesture&&!contacts.size&&document.activeElement===canvas&&handlers.keyReady(stageState);
    }
    // Check the body at its printed label with the same ray as a Move tap.
    function keyBody(id,frame){
      const label=parts.get(id)?.base.getObjectByName('label-'+id);
      if(!label||!frame.entries.has(label))return false;
      const p=pixels(label.getWorldPosition(V())),r=canvas.getBoundingClientRect();
      if(document.elementFromPoint(r.left+p.x,r.top+p.y)!==canvas)return false;
      const t=hit(p.x,p.y);
      return t.kind==='part'&&t.id===id&&!t.actuator&&swapRayAt(p,id,frame);
    }
    // Require the actual drawn seat or post under its projected centre.
    // A nearby pin, a selection ring or a wire crossing cannot authorize it.
    function keyVisible(t,frame){
      if(ui.moving&&!keyBody(ui.selected,frame))return false;
      if(t.kind==='part')return ui.moving&&keyBody(t.id,frame);
      const seat=t.kind==='seat',pin=seat?null:pins.get(t.id);
      if(!seat&&!pin)return false;
      const {x,y}=pixels(seat?center(t.slot):pin.point),r=canvas.getBoundingClientRect();
      if(x<0||x>=width||y<0||y>=height||document.elementFromPoint(r.left+x,r.top+y)!==canvas||
        seat&&vacantSlotAt(x,y)!==t.slot)return false;
      cast(x,y);
      const h=ray.intersectObjects([tray,things,leads],true).find(visibleContact);
      if(!h||!Number.isInteger(h.faceIndex))return false;
      const o=h.object,m=Array.isArray(o.material)?o.material[h.face.materialIndex]:o.material;
      const runs=frame.entries.get(o),first=h.faceIndex*3;
      if(!runs||![...runs.values()].some(e=>e.done&&e.m===m&&first>=e.start&&first+3<=e.start+e.count))return false;
      if(seat)return o===beds.face&&h.instanceId===slots.slice(0,t.slot).filter((_,i)=>emptySlot(i)).length;
      if(o===pin.ring)return false;
      for(let n=o;n;n=n.parent)if(n===pin.post)return true;
      return false;
    }
    function beginKeys(button,step=0){
      if(!keysReady())return;
      const wire=ui.armed==='W';
      const choices=wire?[...pins.keys()].filter(id=>id!==ui.pin).map(id=>({kind:'pin',id})):
        slots.map((_,slot)=>({kind:'seat',slot})).filter(t=>emptySlot(t.slot));
      if(ui.moving){
        for(const {id,slot} of stageState.items)if(id!==ui.selected)choices.push({kind:'part',id,slot});
        choices.sort((a,b)=>a.slot-b.slot);
      }
      if(!choices.length)return handlers.keyHint(wire?'请先放置器材':'台面已满',true);
      // Do not suggest shorting the first battery to its own other post.
      const start=ui.pin?choices.findIndex(t=>pins.get(t.id).slot!==pins.get(ui.pin).slot):choices.findIndex(t=>t.kind==='seat');
      const index=((keyPick?.index??Math.max(0,start))+step+choices.length)%choices.length,t=choices[index];
      highlight(t.slot);targetRing.visible=wire;
      if(wire)targetRing.position.copy(pins.get(t.id).point);
      let frame=null;
      try{frame=strictHistoryDraw()}catch(_){/* No verified frame, no edit. */}
      keyPick={button,index,t,frame};
      const name=wire?(ui.pin?handlers.pinName(ui.pin)+' → ':'')+handlers.pinName(t.id):
        t.kind==='part'?ui.selected+' 与 '+t.id+' 换位':
        (ui.moving?ui.selected+' 移至':api.names[ui.armed]+' · ')+'第'+(Math.floor(t.slot/cols)+1)+'行第'+(t.slot%cols+1)+'列';
      handlers.keyHint(name);
    }
    function acceptKey(){
      const {button,t,frame}=keyPick;
      if(!frame||!historyWitness(stageState,frame)||!keyVisible(t,frame)||
        ui.pin&&!keyVisible({kind:'pin',id:ui.pin},frame)){
        handlers.keyHint('目标遮挡或画面不完整，按 Home 复位',true);return;
      }
      keyPick=null;targetRing.visible=false;
      if(t.kind==='part')handlers.swap(ui.selected,t.id);
      else handlers.tap(t);
      if(ui.pin===t.id&&t.kind==='pin')beginKeys(button);
      else button?.focus({preventScroll:true});
    }
    canvas.addEventListener('blur',clearKeys);
    function releaseGesture(){
      const ids=[...contacts.keys()];contacts.clear();gesture=null;
      if(preview.visible||(targetRing.visible&&!ui?.lift)){preview.visible=targetRing.visible=false;draw()}
      else if(handlers.swapNeeded?.()===true&&!historyFrame||handlers.replaceNeeded?.()===true&&!replacementFrame)draw();
      for(const id of ids)if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
      handlers.redoDrawChanged?.();
    }
    function cancel(){
      clearKeys();
      releaseGesture();
      if(ui?.lift)handlers.restore();
    }
    function xy(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
    const separation=()=>{const [a,b]=[...contacts.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
    function unavailable(){return lost||document.hidden||!document.hasFocus()||!!document.querySelector('dialog[open]')}
    // An exchange is an explicit two-instrument tap in Move mode, not a
    // dropped drag or a proximity/connection hit. Bind it to the same
    // complete, natively drawn board before and after one primary contact.
    function swapRayAt(p,id,frame){
      if(!frame||!id)return false;
      cast(p.x,p.y);
      const contact=ray.intersectObjects([things,leads],true).find(({object,face})=>{
        for(let n=object;n;n=n.parent)if(!n.visible)return false;
        const m=Array.isArray(object.material)?object.material[face?.materialIndex]:object.material;
        return !!m&&m.visible!==false&&m.colorWrite!==false&&m.opacity!==0;
      });
      if(!contact||contact.object.name==='trace ring'||!Number.isInteger(contact.faceIndex))return false;
      const material=Array.isArray(contact.object.material)?contact.object.material[contact.face?.materialIndex]:contact.object.material,
        runs=frame.entries.get(contact.object),first=contact.faceIndex*3;
      if(!runs||![...runs.values()].some(e=>e.done&&e.m===material&&first>=e.start&&first+3<=e.start+e.count&&
          (!contact.object.isInstancedMesh||Number.isInteger(contact.instanceId)&&contact.instanceId>=0&&contact.instanceId<e.instances)))return false;
      for(let n=contact.object;n;n=n.parent){
        if(n.userData.knifeActuator===true)return false;
        if(['pin','part','wire'].includes(n.userData.kind))return n.userData.kind==='part'&&n.userData.id===id;
      }
      return false;
    }
    // The rack may be dropped onto the actual selected body at an oblique
    // angle. Its raised silhouette, unlike the board plane, owns the part.
    function replacementAt(p,id,frame){
      const part=api.get(stageState,id);
      if(!part||part.t==='W'||!frame||!ui.replacing||ui.selected!==id)return false;
      if(swapRayAt(p,id,frame))return true;
      // Preserve the original selected base/seat when it is not covered by
      // another physical body, and its own real posts within that seat.
      if(slotAt(p.x,p.y)!==part.slot)return false;
      cast(p.x,p.y);
      const contact=ray.intersectObjects([things,leads],true).find(({object,face})=>{
        for(let n=object;n;n=n.parent)if(!n.visible)return false;
        const m=Array.isArray(object.material)?object.material[face?.materialIndex]:object.material;
        return !!m&&m.visible!==false&&m.colorWrite!==false&&m.opacity!==0;
      });
      if(!contact)return !!frame.entries.get(tray.getObjectByName('insulating deck'));
      if(!Number.isInteger(contact.faceIndex))return false;
      const m=Array.isArray(contact.object.material)?contact.object.material[contact.face?.materialIndex]:contact.object.material,
        runs=frame.entries.get(contact.object),first=contact.faceIndex*3;
      if(!runs||![...runs.values()].some(e=>e.done&&e.m===m&&first>=e.start&&first+3<=e.start+e.count&&
          (!contact.object.isInstancedMesh||Number.isInteger(contact.instanceId)&&contact.instanceId>=0&&contact.instanceId<e.instances)))return false;
      for(let n=contact.object;n;n=n.parent){
        if(n.userData.kind==='wire')return false;
        if(n.userData.kind==='part')return n.userData.id===id;
      }
      return false;
    }
    function swapPacket(owner,e,ending=false){
      if(!owner)return false;
      try{
        const list=e.getCoalescedEvents?.()??[];
        if(!Array.isArray(list))return false;
        let stamp=owner.stamp;
        for(const s of [...list,e]){
          const terminal=ending&&s.button===0&&s.buttons===0&&s.timeStamp===e.timeStamp&&s.clientX===e.clientX&&s.clientY===e.clientY;
          if(s.pointerId!==owner.id||s.pointerType!==owner.type||s.isPrimary!==true||
             s.ctrlKey||s.altKey||s.metaKey||![s.clientX,s.clientY,s.timeStamp].every(Number.isFinite)||
             s.timeStamp<stamp||s.timeStamp>e.timeStamp||Math.hypot(s.clientX-owner.x,s.clientY-owner.y)>owner.slop||
             !(terminal?s.button===0&&s.buttons===0:s.buttons===1&&(s.button===0||s.button===-1)))return false;
          stamp=s.timeStamp;
        }
        if(ending&&(e.button!==0||e.buttons!==0))return false;
        owner.stamp=stamp;return true;
      }catch(_){return false;}
    }
    // Only a newly disambiguated body or seat gesture needs this additional
    // packet fence. Original exact hits and explicit wiring keep their paths.
    function bodyPacket(d,e,ending=false){
      const r=canvas.getBoundingClientRect();
      if(!d||d.state!==stageState||d.ui!==ui||unavailable()||!canvas.hasPointerCapture(d.id)||
        !sameVector(d.box,[r.left,r.top,r.width,r.height])||!sameVector(d.eye,camera.matrixWorld.elements)||
        !sameVector(d.projection,camera.projectionMatrix.elements))return false;
      try{
        const list=e.getCoalescedEvents?.()??[];
        if(!Array.isArray(list)||!Number.isFinite(e.timeStamp))return false;
        let stamp=d.stamp,far=d.far;
        for(const p of [...list,e]){
          const terminal=ending&&p.button===0&&p.buttons===0&&p.timeStamp===e.timeStamp&&p.clientX===e.clientX&&p.clientY===e.clientY;
          if(p.pointerId!==d.id||p.pointerType!==d.type||p.isPrimary!==true||p.ctrlKey||p.altKey||p.metaKey||p.shiftKey||
            ![p.clientX,p.clientY,p.timeStamp].every(Number.isFinite)||p.timeStamp<stamp||p.timeStamp>e.timeStamp||
            document.elementFromPoint(p.clientX,p.clientY)!==canvas||
            !(terminal?p.button===0&&p.buttons===0:p.buttons===1&&(p.button===0||p.button===-1)))return false;
          far=far||Math.hypot(p.clientX-d.x,p.clientY-d.y)>d.slop;stamp=p.timeStamp;
        }
        if(ending&&(e.button!==0||e.buttons!==0))return false;
        d.far=far;d.stamp=stamp;return true;
      }catch(_){return false;}
    }
    canvas.addEventListener('pointerdown',e=>{
      // In the catalogue iframe the parent owns focus until this first press.
      // Claim focus before checking it. Never commit a gesture after focus leaves.
      if(e.button!==0||lost||document.hidden||document.querySelector('dialog[open]'))return;
      clearKeys();
      canvas.focus({preventScroll:true});
      if(unavailable())return;
      e.preventDefault();
      const p=xy(e);
      const swapFrame=handlers.swapNeeded?.()===true&&ui?.moving&&
        e.isPrimary===true&&e.buttons===1&&Number.isFinite(e.pointerId)&&Number.isFinite(e.timeStamp)&&
        ['mouse','pen','touch'].includes(e.pointerType)&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&
        [e.clientX,e.clientY].every(Number.isFinite)&&document.elementFromPoint(e.clientX,e.clientY)===canvas?
        historyWitness(stageState):null;
      canvas.setPointerCapture(e.pointerId);contacts.set(e.pointerId,p);
      if(contacts.size>1){
        if(ui.lift)handlers.restore();
        preview.visible=targetRing.visible=false;
        gesture={kind:'pinch',distance:separation()};highlight(ui.slot);draw();return;
      }
      // A finger can roll within the same cap before lifting. Mouse and pen
      // retain the finer threshold. A tap still requires the same target at up.
      const target=hit(p.x,p.y),selected=api.get(stageState,ui.selected);
      const change=!!ui.lift||selected?.t==='W'&&target.kind==='pin'&&(target.id===selected.a||target.id===selected.b);
      gesture={change,kind:'tap',from:p,last:p,target,pointer:e.pointerId,snapshot:stageState,
        tolerance:e.pointerType==='touch'?13:7,anchor:ui.pin||target.id};
      if(target.bodyPriority||target.seatPriority){
        const r=canvas.getBoundingClientRect(),owner={state:stageState,ui,id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,
          stamp:e.timeStamp,slop:gesture.tolerance,far:false,box:[r.left,r.top,r.width,r.height],
          eye:camera.matrixWorld.elements.slice(),projection:camera.projectionMatrix.elements.slice()};
        if(Number.isFinite(owner.id)&&['mouse','pen','touch'].includes(owner.type)&&e.button===0&&bodyPacket(owner,e))gesture.bodyOwner=owner;
      }
      if(swapFrame&&target.kind==='part'&&!target.actuator&&target.id!==ui.selected&&
          selected&&selected.t!=='W'&&canvas.hasPointerCapture(e.pointerId)&&swapRayAt(p,target.id,swapFrame)){
        const owner={frame:swapFrame,source:ui.selected,target:target.id,id:e.pointerId,type:e.pointerType,
          x:e.clientX,y:e.clientY,stamp:e.timeStamp,slop:gesture.tolerance};
        if(swapPacket(owner,e))gesture.swap=owner;
      }
      handlers.redoDrawChanged?.();
    });
    canvas.addEventListener('pointermove',e=>{
      if(!gesture||!contacts.has(e.pointerId))return;
      const p=xy(e),g=gesture;contacts.set(e.pointerId,p);
      if((g.target?.bodyPriority||g.target?.seatPriority)&&!bodyPacket(g.bodyOwner,e)){cancel();if(ui){highlight(ui.slot);draw()}return;}
      if(g.swap&&(!canvas.hasPointerCapture(e.pointerId)||!swapPacket(g.swap,e)||
          document.elementFromPoint(e.clientX,e.clientY)!==canvas))g.swap=null;
      if(g.kind==='pinch'){
        if(contacts.size!==2)return;
        const [a,b]=[...contacts.values()],d=separation();
        if(d>5&&g.distance>5)scaleBy(d/g.distance,(a.x+b.x)/2,(a.y+b.y)/2);
        g.distance=d;return;
      }
      const dx=p.x-g.last.x,dy=p.y-g.last.y;
      if(g.kind==='tap'&&Math.hypot(p.x-g.from.x,p.y-g.from.y)>g.tolerance){
        if(g.change){
          if(ui.lift&&(g.target.kind!=='pin'||g.target.id!==ui.lift.from))return cancel();
          if(!ui.lift&&!handlers.lift(g.target.id))return cancel();
          g.snapshot=stageState;g.kind='replug';
        }else g.kind=g.target.kind==='part'&&!ui.pin&&!ui.armed&&!ui.replacing?'move':g.target.kind==='pin'&&!ui.replacing&&!ui.moving&&(!ui.armed||ui.armed==='W')?'link':'orbit';
      }
      if(g.kind==='replug')hover(p);
      if(g.kind==='link')showLead(g,p);
      if(g.kind==='move'){
        const dest=vacantSlotAt(p.x,p.y);
        if(g.dest!==dest){g.dest=dest;highlight(dest);draw()}
      }
      if(g.kind==='orbit'){
        azimuth-=dx*.009;elevation=clamp(elevation+dy*.009,.48,Math.PI/2-.0001);pose();
      }
      if(g.kind!=='tap')g.last=p;
    });
    canvas.addEventListener('pointerup',e=>{
      if(!gesture||!contacts.has(e.pointerId))return;
      const g=gesture,p=xy(e),swap=g.kind==='tap'&&g.swap&&canvas.hasPointerCapture(e.pointerId)&&
        swapPacket(g.swap,e,true)&&document.elementFromPoint(e.clientX,e.clientY)===canvas?g.swap:null;
      const bodyOK=!(g.target?.bodyPriority||g.target?.seatPriority)||bodyPacket(g.bodyOwner,e,true)&&(!g.bodyOwner.far||g.kind!=='tap');
      releaseGesture();
      if(g.kind==='move'){highlight(ui.slot);draw()}
      if(!bodyOK)return cancel();
      if(unavailable()||g.snapshot!==stageState||g.pointer!==e.pointerId||e.button!==0)return cancel();
      if(g.change&&document.elementFromPoint(e.clientX,e.clientY)!==canvas)return cancel();
      if(g.kind==='replug'){
        const end=hit(p.x,p.y);
        handlers.replug(end.kind==='pin'?end.id:null);
        return;
      }
      if(g.kind==='tap'&&Math.hypot(p.x-g.from.x,p.y-g.from.y)<=g.tolerance){
        const end=hit(p.x,p.y);
        if(end.kind===g.target.kind&&end.id===g.target.id&&(!g.target.actuator||end.actuator)&&
           (end.kind!=='seat'||end.slot===g.target.slot)){
          if(swap&&ui.moving&&ui.selected===swap.source&&end.kind==='part'&&!end.actuator&&end.id===swap.target&&
            historyWitness(stageState)===swap.frame&&swapRayAt(p,end.id,swap.frame)&&handlers.swapNeeded?.()===true)
            handlers.swap?.(swap.source,end.id);
          else handlers.tap(end);
        }
      }else if(g.kind==='move'){
        if(document.elementFromPoint(e.clientX,e.clientY)!==canvas)return;
        const slot=vacantSlotAt(p.x,p.y);
        if(slot!==null)handlers.move(g.target.id,slot);
      }else if(g.kind==='link'){
        // Pulling a lead out and returning to its own post cancels the drag.
        const end=hit(p.x,p.y,true);
        if(end.kind==='pin'&&end.id!==g.anchor)handlers.link(g.anchor,end.id);
      }
    });
    for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{
      if(contacts.has(e.pointerId)){cancel();if(ui){highlight(ui.slot);draw()}}
    });
    canvas.addEventListener('wheel',e=>{
      if(unavailable())return;
      e.preventDefault();cancel();const p=xy(e);scaleBy(Math.exp(-e.deltaY*.0013),p.x,p.y);
    },{passive:false});
    canvas.addEventListener('keydown',e=>{
      if(unavailable())return;
      const enter=e.key==='Enter'||e.key===' ',step=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
      if(enter||keyPick&&step){
        if(!e.isTrusted||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||!keysReady())return;
        e.preventDefault();
        if(!e.repeat){
          if(enter&&keyPick)acceptKey();
          else beginKeys(keyPick?.button,step);
        }
        return;
      }
      if(e.key==='Home'&&keyPick){e.preventDefault();home();beginKeys(keyPick.button);return}
      if(e.key==='ArrowUp'||e.key==='ArrowDown')clearKeys();
      if(e.key==='Home')home();
      else if(e.key==='ArrowLeft'||e.key==='ArrowRight')azimuth+=e.key==='ArrowLeft'?-.15:.15;
      else if(e.key==='ArrowUp'||e.key==='ArrowDown')elevation=clamp(elevation+(e.key==='ArrowUp'?.11:-.11),.48,Math.PI/2-.0001);
      else return;
      e.preventDefault();pose();
    });
    for(const key of ['blur','pagehide'])root.addEventListener(key,cancel);
    document.addEventListener('visibilitychange',cancel);
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;cancel();handlers.lost(true)});
    canvas.addEventListener('webglcontextrestored',()=>{lost=false;build();handlers.lost(false)});
    // The existing schematic artwork is the fallback if cutouts are unavailable.
    try{stockShelf()}catch(e){console.warn('Shelf cutouts unavailable',e)}
    const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
    function historyWitness(expected,f=historyFrame){
      const now=historySurface();
      if(unavailable()||gesture||contacts.size||!f||!now||f.state!==expected||stageState!==expected||
         f.frame!==now.frame||f.info!==now.info||f.gl!==now.gl||!sameVector(f.box,now.box)||!sameVector(f.buffer,now.buffer)||
         !sameVector(f.eye,camera.matrixWorld.elements)||!sameVector(f.projection,camera.projectionMatrix.elements))return null;
      for(const [o,runs] of f.entries)for(const e of runs.values())
        if(o.geometry!==e.g||(e.part?o.material[e.part.materialIndex]:o.material)!==e.m||
           !sameVector(e.world,o.matrixWorld.elements)||o.isInstancedMesh&&(o.count!==e.instances||o.instanceMatrix.version!==e.instanceVersion))return null;
      return f;
    }
    function replacementWitness(expected,id){
      const f=replacementFrame;
      return f&&f.replacement===id&&ui?.replacing&&ui.selected===id?historyWitness(expected,f):null;
    }
    return {render,home,zoom:scaleBy,cancel,beginKeys,replacementWitness,redoWitness(expected){return historyWitness(expected);    },dropPin(x,y){
      const rect=canvas.getBoundingClientRect();
      if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return null;
      const obj=hit(x-rect.left,y-rect.top,true);
      return obj.kind==='pin'?obj.id:null;
    },dropReplacement(x,y,id,expected,frame){
      const rect=canvas.getBoundingClientRect();
      if(!frame||replacementWitness(expected,id)!==frame||!Number.isFinite(x)||!Number.isFinite(y)||
        x<rect.left||x>rect.right||y<rect.top||y>rect.bottom||document.elementFromPoint(x,y)!==canvas)return false;
      return replacementAt({x:x-rect.left,y:y-rect.top},id,frame);
    },dropSlot(x,y){
      const rect=canvas.getBoundingClientRect();return document.elementFromPoint(x,y)===canvas?vacantSlotAt(x-rect.left,y-rect.top):null;
    }};
  }
  root.DCFreeStage={create};
})(globalThis);
