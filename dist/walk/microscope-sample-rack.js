/* Real prepared-slide rack on the existing quartz bench. The glass,
 * cover and edges are the same donor pieces as the actual microscope stage.
 * A user points to a visible actual stocked slide. No phantom pick plane. */
(function(g){'use strict';
 function build(T,parent,{specs,makeSlide,makeLegend,scale=.086,sole=.0125}={}){
  const slab=parent?.getObjectByName('quartz-slab');
  if(!T||!slab?.isMesh||slab.parent!==parent||!Array.isArray(specs)||specs.length!==3||typeof makeSlide!=='function')return null;
  const root=new T.Group();root.name='prepared specimen rack';root.position.set(.39,.794,0);
  const own=new Set(),put=(o)=>{own.add(o);return o;},mat=(c,r=.65)=>put(new T.MeshStandardMaterial({color:c,roughness:r}));
  const base=mat('#2b484b'),rail=mat('#426a6c'),edge=mat('#779e9a');
  const make=(n,x,y,z,w,h,d,m)=>{const o=new T.Mesh(put(new T.BoxGeometry(w,h,d)),m);o.name=n;o.position.set(x,y,z);root.add(o);return o;};
  make('prepared slide tray floor',0,.008,0,.342,.016,.542,base);
  for(const x of [-.167,.167])make('tray side lip',x,.025,0,.008,.018,.542,edge);
  for(const z of [-.265,.265])make('tray end lip',0,.025,z,.326,.018,.009,edge);
  for(const z of [-.087,.087])make('tray separator',0,.023,z,.326,.014,.009,edge);
  if(typeof makeLegend==='function'){
    const legend=makeLegend();
    if(legend?.isMesh){legend.name='prepared slide rack 4x exchange legend';
      legend.position.set(0,.025,-.2604);legend.rotation.x=0;legend.scale.set(.30,.017,1);root.add(legend);}
  }
  const slots=new Map(),targets=new Map(),q=specs.map(s=>s.id),rowOrder=['cheek','blank','onion'];
  for(const [i,id] of rowOrder.entries()){
   const z=-.174+.174*i;
   for(const x of [-.109,.109])make('slide bearing '+id,x,.019,z,.041,.006,.140,rail);
   const group=new T.Group();group.name='stock-prepared-'+id;group.position.set(0,.022-sole*scale,z);group.scale.setScalar(scale);root.add(group);
   const parts=makeSlide(group,id);
   if(!parts||!parts.length||parts.some(o=>!o.isMesh||o.parent!==group)){for(const r of own)r.dispose();return null;}
   slots.set(id,group);for(const o of parts)targets.set(o,id);
  }
  if(!q.every(id=>slots.has(id))){for(const r of own)r.dispose();return null;}
  parent.add(root);
  let active='onion',shown=true,disposed=false;
  function update(id){if(disposed||!slots.has(id))return false;active=id;for(const [k,o] of slots)o.visible=k!==active;return true;}
  update(active);
  function setVisible(v){shown=!!v;root.visible=shown;}
  function close(){if(disposed)return;disposed=true;root.removeFromParent();for(const r of own)r.dispose();own.clear();}
  return Object.freeze({root,slots,targets,update,setVisible,dispose:close,get active(){return active;},get visible(){return shown&&!disposed&&root.visible;}});
 }
 const api=Object.freeze({build});if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceMicroscopeSampleRack=api;
})(globalThis);
