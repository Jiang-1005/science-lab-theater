/* Paired ion counters for a virtual homogeneous solution. Counts are
 * expressed as NaCl mass equivalents, never microscopic particle sizes. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SaltSamples=api;
})(globalThis,root=>{
  'use strict';
  function compare(a,b,basis='equal'){
    if(!['equal','whole'].includes(basis))return null;
    const equal=basis==='equal',step=equal?.05:.5;
    const sample=q=>{
      if(!q||!Number.isFinite(q.mass)||!Number.isFinite(q.salt)||q.mass<0||q.salt<0||q.salt>q.mass)return null;
      if(!q.mass)return {empty:true,grams:null,units:0};
      const grams=equal?10*(q.salt/q.mass):q.salt;
      // At most 20 g salt in a recipe. The 1:5 mass-ratio limit means
      // no more than 1.667 g salt per 10 g of the original solution.
      if(grams>step*40+1e-10)return null;
      return {empty:false,grams,units:Math.min(40,grams/step)};
    };
    const A=sample(a),B=sample(b);
    return A&&B?{a:A,b:B,basis,step}:null;
  }

  function controls(host,onChange){
    let open=false,basis='equal',data=null,left=null,right=null;
    const canvas=host.querySelector('canvas');
    const toggle=host.querySelector('[data-ions]'),box=host.querySelector('.ion-card');
    const switches=box.querySelectorAll('[data-basis]');
    toggle.addEventListener('click',()=>{open=!open;onChange();});
    for(const el of switches)el.addEventListener('click',()=>{basis=el.dataset.basis;onChange();});
    const write=(name,value)=>{
      const node=box.querySelector('[data-'+name+']');if(node.textContent!==value)node.textContent=value;
    };
    // Keep the layout measurable while withholding pixels. Changing the
    // reveal switch must retire the old diagram within the same event.
    function withdraw(){
      canvas.style.visibility='hidden';box.style.visibility='hidden';
    }
    function present(requested,ok){
      if(!ok||requested!==data){withdraw();return false;}
      canvas.style.visibility='';box.style.visibility='';
      return true;
    }
    function update(enabled,a,b,concentrationRelation){
      toggle.hidden=!enabled;
      if(!enabled)open=false;
      const previous=data;
      if(!open)data=null;
      else if(data?.basis!==basis||a!==left||b!==right)data=compare(a,b,basis);
      left=a;right=b;
      if(previous!==data)withdraw();
      toggle.setAttribute('aria-pressed',String(!!data));box.hidden=!data;
      const title=data?'返回烧杯':'比较离子';if(toggle.textContent!==title)toggle.textContent=title;
      if(!data){
        if(previous){write('a','');write('b','');write('key','');}
        return;
      }
      for(const el of switches)el.setAttribute('aria-pressed',String(el.dataset.basis===basis));
      const equal=basis==='equal';
      const print=x=>x>0&&x<.001?'＜0.001':x?.toFixed(3);
      const tied=!data.a.empty&&!data.b.empty&&print(data.a.grams)===print(data.b.grams);
      // Only the core's exact ratio comparison can resolve a display tie
      // for arbitrary decimal input. Do not compare rounded captions.
      const order=equal&&tied&&['<','>'].includes(concentrationRelation)?concentrationRelation:null;
      const short=equal&&[a,b].some(q=>q.mass>0&&q.mass<10);
      const basisNote=equal?(short?'杯中不足 10 g 也按比例折算，未取样。':'每 10 g 仅作比例换算，未取样。'):'按整杯含盐量计。';
      const orderNote=order?'读数经舍入，实际质量分数 A '+order+' B。':'';
      write('key',orderNote+'独立示意框。'+basisNote+'蓝、绿各一枚合计代表 '+data.step+' g 食盐。小球表示余量，省略水。');
      for(const id of ['a','b']){
        const {empty,grams}=data[id],title=id.toUpperCase()+' 杯';
        const lower=order&&((id==='a')===(order==='<'));
        const number=(order&&grams>=.001?'≈':'')+print(grams);
        const qualifier=order?(lower?'（较低）':'（较高）'):'';
        const label=empty?title+' · 空杯':title+(equal?' 折合每 10\u00a0g 含盐':' 共含盐')+qualifier+' ';
        const value=empty?'':number+' g',node=box.querySelector('[data-'+id+']');
        if(node.textContent!==label+value){
          const mass=node.ownerDocument.createElement('span');
          mass.textContent=value;node.replaceChildren(label,mass);
        }
      }
    }
    return {update,withdraw,present,get data(){return data;}};
  }

  function create(T){
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,50);
    const objects=[],keep=x=>{objects.push(x);return x;};
    camera.position.z=12;
    scene.name='salt-ion-view';
    scene.add(new T.HemisphereLight(0xf8fffa,0x9cbab6,1.8));
    const key=new T.DirectionalLight(0xfff6e5,2.0);key.position.set(-2,5,7);scene.add(key);
    const ball=keep(new T.SphereGeometry(1,22,16));
    const box=keep(new T.BoxGeometry(2.6,2.6,1.48));
    const rim=keep(new T.EdgesGeometry(box));
    const line=keep(new T.LineBasicMaterial({color:0x619aa0,opacity:.75,transparent:true}));
    const glass=keep(new T.MeshPhongMaterial({color:0xa5e9e6,transparent:true,opacity:.12,side:T.BackSide,depthWrite:false}));
    const blue=keep(new T.MeshPhongMaterial({color:0x2264ac,shininess:34}));
    const green=keep(new T.MeshPhongMaterial({color:0x12836b,shininess:34}));
    const pose=new T.Object3D(),stamp=new T.Object3D();
    // Stable low-discrepancy filling of 80 distinct sites. Each icon is a
    // population marker. Sodium and chloride are separated, with no bonds.
    function build(id){
      const group=new T.Group();group.name='ion-cell-'+id;scene.add(group);
      const liquid=new T.Mesh(box,glass);group.add(new T.LineSegments(rim,line),liquid);
      const ions=[blue,green].map((m,i)=>{
        const mesh=new T.InstancedMesh(ball,m,40);
        mesh.frustumCulled=false;
        mesh.name=id+(i?'-chloride':'-sodium');group.add(mesh);keep(mesh);return mesh;
      });
      let previous;
      function fill(part){
        // For a 10 g cup the salt mass is the same on both scales, but
        // the symbol weight changes tenfold. Refresh both mesh buffers.
        if(previous?.grams===part.grams&&previous.units===part.units)return;
        previous=part;
        liquid.visible=!part.empty;
        group.userData={...part};
        for(const [k,mesh] of ions.entries()){
          const n=part.units,full=Math.floor(n),tail=n-full;
          mesh.count=full+(tail>1e-10||(!full&&tail>0)?1:0);
          for(let j=0;j<mesh.count;j++){
            const index=(j*29+40*k)%80;
            const col=index%5,row=Math.floor(index/5)%8,layer=Math.floor(index/40);
            const jitter=(z)=>.038*Math.sin(index*17.34+z);
            stamp.position.set((col-2)*.493+jitter(0),(row-3.5)*.305+jitter(3),
              (layer-.5)*.78+.13*Math.sin(index*3.63));
            const fraction=j===full?tail:1;
            stamp.scale.setScalar((k?.113:.086)*Math.cbrt(fraction));
            stamp.updateMatrix();mesh.setMatrixAt(j,stamp.matrix);
          }
          mesh.instanceMatrix.needsUpdate=true;
          mesh.userData={units:n,grams:part.grams};
        }
      }
      return {group,fill};
    }
    const cells=[build('a'),build('b')];
    function render(display,data,rig,width,height,dpr){
      const {position,up}=root.BuoyancyOrbit.pose(rig,[0,0,0],8);
      pose.position.set(...position);pose.up.set(...up);
      const rotation=new T.Matrix4().lookAt(pose.position,new T.Vector3(),pose.up);
      pose.quaternion.setFromRotationMatrix(rotation).invert();
      const aspect=width/height;
      const half=Math.max(4.35,2.32*aspect);
      camera.left=-half;camera.right=half;camera.top=half/aspect;camera.bottom=-camera.top;
      camera.updateProjectionMatrix();
      // Enlarge the actual two boxes only as far as their rotated envelopes
      // fit their own halves of this unchanged parallel comparison view.
      const m=rotation.makeRotationFromQuaternion(pose.quaternion).elements,
        {width:boxW,height:boxH,depth:boxD}=box.parameters,
        extentX=(Math.abs(m[0])*boxW+Math.abs(m[4])*boxH+Math.abs(m[8])*boxD)*.5,
        extentY=(Math.abs(m[1])*boxW+Math.abs(m[5])*boxH+Math.abs(m[9])*boxD)*.5,
        inset=Math.min(half,half/aspect)*.02,
        safe=Math.min((half*.5-inset)/extentX,(half/aspect-inset)/extentY),
        requested=rig?.zoom||1,
        // Preserve the old normal/shrinking scale. Map the existing full
        // zoom input to the safe range so reversing at its end responds.
        zoom=Math.max(.72,Math.min(safe,requested<=1.04?requested:
          1.04+(safe-1.04)*Math.min(1,(requested-1.04)/(3.2-1.04))));
      for(const [i,{group,fill}] of cells.entries()){
        group.position.x=(i?1:-1)*half*.5;
        group.quaternion.copy(pose.quaternion);
        group.scale.setScalar(zoom);
        fill(i?data.b:data.a);
      }
      scene.userData={basis:data.basis,gramsPerSymbol:data.step};
      return display.submit(scene,camera,width,height,dpr);
    }
    return {render,dispose(){objects.forEach(x=>x.dispose());scene.clear();}};
  }
  return Object.freeze({compare,create,controls});
});
