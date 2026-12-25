(function(g,f){
  'use strict';
  const api=f();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else g.ScienceLensHallNavigation=api;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const freeze=Object.freeze;
  const point=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.z);
  const roomAncestor=node=>{
    for(let n=node;n;n=n.parent)if(n.name==='physics pavilion')return n;
    return null;
  };
  function link({prism,stage,anchor=stage?.anchor,createSession,createControls,viewport=()=>null}={}){
    const door=prism?.door,prismRoot=prism?.stage?.root,hall=roomAncestor(prismRoot);
    // Link only real, installed stations on the unchanged single Physics hull.
    if(prism?.labName!=='三棱镜色散'||prism.otherStation||!hall||prismRoot===stage?.root||
       roomAncestor(stage?.root)!==hall||roomAncestor(anchor)!==hall||
       !door?.passiveBench||!door?.bench||!Array.isArray(door.rects)||
       !door.rects.includes(door.passiveBench)||!door.rects.includes(door.bench)||
       typeof door.toWorld!=='function'||typeof door.toLocal!=='function'||typeof door.classify!=='function'||
       typeof anchor?.getWorldPosition!=='function'||typeof anchor.position?.clone!=='function'||
       typeof stage?.getWorldAnchor!=='function'||typeof stage?.update!=='function'||
       typeof createSession!=='function'||typeof createControls!=='function')return null;
    const view=door.toWorld(.60,.75),junction=door.toWorld(0,1.34);
    if(!point(view)||!point(junction)||door.classify(view)!=='inside'||door.classify(junction)!=='inside'||
       !prism.approach?.some(p=>point(p)&&Math.hypot(p.x-junction.x,p.z-junction.z)<1e-6))return null;
    const aim=anchor.getWorldPosition(anchor.position.clone()),local=door.toLocal(aim);
    // Check the actual desk's camera target, not a detached canvas or a second entrance.
    if(!point(local)||Math.hypot(local.x,local.z+1.45)>.04||!(aim.y>=1.10&&aim.y<=1.23))return null;
    const short=freeze({...door.toWorld(-.377948879073,.190451049196)});
    if(!point(short)||door.classify(short)!=='inside')return null;
    const shortHeight=(v=viewport())=>v?.width>=320&&v.width<=650&&v.height>=380&&v.height<=600?v.height:0;
    const sideOfSeat=door.toLocal(short).x;
    const eased=(n)=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t);};
    const transfer=freeze({...junction});
    const lens={name:prism.name,labName:'凸透镜成像',stationId:'physics-lens',door,
      get view(){return shortHeight()?short:view;},
      benchReach(p){return [view,short].some(seat=>Math.hypot(p.x-seat.x,p.z-seat.z)<1.16);},
      get pitch(){return shortHeight()?-.349422:-Math.atan2(1.65-aim.y,Math.hypot(view.x-aim.x,view.z-aim.z));},
      get yawOffset(){return shortHeight()?.025686:0;},
      // Preserve the seat scale. The narrow right aisle looks past the
      // longer source side of the rail; reserve a little more periphery
      // there without steering the walker or squeezing either axis.
      get narrowFov(){
        const v=viewport(),h=shortHeight(v);
        if(!h)return 76;
        let extent=h/440*Math.tan(23*Math.PI/180);
        const span=stage.parts?.screen?.position?.x-stage.parts?.lamp?.position?.x;
        if(h<440&&v.width<360&&point(v.walker)&&Number.isFinite(span)&&span>35){
          const side=door.toLocal(v.walker).x-sideOfSeat;
          const reserve=eased((360-v.width)/40)*eased((side-.07)/.13)*eased((span-35)/7);
          extent*=1+(374/v.width-1)*reserve;
        }
        return 360/Math.PI*Math.atan(extent);
      },
      approach:prism.approach,anchor,stage,stationObject:stage.root,transactionalTransfer:true,transfer,
      createStage:()=>stage,createSession,createControls,otherStation:prism};
    // Keep the existing prism entrance, view/pitch accessors and every collision rect.
    // The original walk controller owns delayed commit, Escape and manual cancellation.
    prism.transfer=transfer;
    prism.transactionalTransfer=true;
    prism.stationObject=prism.stationObject||prismRoot;
    prism.otherStation=lens;
    return lens;
  }
  return freeze({link});
});
