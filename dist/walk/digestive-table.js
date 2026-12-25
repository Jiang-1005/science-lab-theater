/* The Science Hall's separate digestive display mount, in metres.
 * Fixtures only: this factory does not create an anatomy model, floor
 * surface, renderer, input controls, room, or nav collider. It exposes
 * the resting datum and a measured tabletop footprint to the caller. */
(function (host, factory) {
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else host.ScienceDigestiveTable=api;
})(globalThis, function () {
  'use strict';
  const dimensions=Object.freeze({
    width:1.50, depth:.85, corner:.023, deckHeight:.86, deckThickness:.032,
    dockWidth:.148, dockDepth:.286, pocketWidth:.117, pocketDepth:.249,
    dockFloor:.006, floorSkin:.002, lipHeight:.012, seatPad:.002,
    throughRadius:.00275, recessRadius:.00550, shaftRadius:.00245,
    washerOuter:.0065, washerInner:.00280, washerThickness:.00125, nutThickness:.00390,
    legX:.643, legZ:.324
  });
  // Geometry measured on the unscaled original digestive teaching group.
  const donor=Object.freeze({
    scale:.24, soleY:-3.278879998211861,
    soleX:.951143480875241, soleZ:-.674,
    backZ:-1.1889999856948854, frontZ:.681209146976471
  });
  const modelZ=-(donor.frontZ+donor.backZ)*donor.scale/2;
  const localFootprint=Object.freeze({minX:-dimensions.width/2,maxX:dimensions.width/2,
    minZ:-dimensions.depth/2,maxZ:dimensions.depth/2});

  function build(T,parent=null,{x=0,z=0,yaw=0,floorY=0,deckHeight=dimensions.deckHeight}={}){
    if(!T?.Group||!T?.ExtrudeGeometry||!T?.MeshStandardMaterial||
        ![x,z,yaw,floorY,deckHeight].every(Number.isFinite)||deckHeight<.78||deckHeight>.96||
        (parent!==null&&typeof parent.add!=='function'))return null;
    const root=new T.Group();root.name='digestive-table | stone-grey worktop and two low shoe docks';
    root.position.set(x,floorY,z);root.rotation.y=yaw;
    if(parent)parent.add(root);
    const D=dimensions,deckBottom=deckHeight-D.deckThickness,
      seatY=deckHeight+D.dockFloor+D.seatPad;
    const owned=new Set(),keep=o=>(owned.add(o),o),
      mat=(color,roughness=.65,metalness=.05)=>keep(new T.MeshStandardMaterial({color,roughness,metalness}));
    const counter=mat(0xd5d0c4,.58),sealedEdge=mat(0x8a8d83,.59),
      frame=mat(0x4a5853,.56,.25),dockColour=mat(0xa3a497,.53,.29),
      gasket=mat(0x3f4a44,.80),rubber=mat(0x313b37,.87),
      steel=mat(0xa8b3aa,.40,.62),fastener=mat(0x73827a,.40,.67);
    function group(p,name,gx=0,y=0,gz=0){
      const g=new T.Group();g.name=name;g.position.set(gx,y,gz);p.add(g);return g;
    }
    function put(p,name,geo,m,gx=0,y=0,gz=0){
      const o=new T.Mesh(geo,m);o.name=name;o.position.set(gx,y,gz);
      o.castShadow=true;o.receiveShadow=true;p.add(o);return o;
    }
    function block(p,name,m,gx,y,gz,w,h,d){
      return put(p,name,keep(new T.BoxGeometry(w,h,d)),m,gx,y,gz);
    }
    function roundRect(p,w,d,r){
      const X=w/2,Z=d/2;
      p.moveTo(-X+r,-Z);p.lineTo(X-r,-Z);p.quadraticCurveTo(X,-Z,X,-Z+r);
      p.lineTo(X,Z-r);p.quadraticCurveTo(X,Z,X-r,Z);
      p.lineTo(-X+r,Z);p.quadraticCurveTo(-X,Z,-X,Z-r);
      p.lineTo(-X,-Z+r);p.quadraticCurveTo(-X,-Z,-X+r,-Z);p.closePath();return p;
    }
    function bore(shape,points,r){
      // Shape coordinate y maps to table -z after a -pi/2 X rotation.
      for(const [hx,hz] of points){
        const p=new T.Path();p.absarc(hx,-hz,r,0,2*Math.PI,true);shape.holes.push(p);
      }
      return shape;
    }
    function flat(p,name,m,shape,gx,y,gz,thickness){
      const o=put(p,name,keep(new T.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,curveSegments:16})),m,gx,y,gz);
      o.rotation.x=-Math.PI/2;return o;
    }
    const rect=(w,d,r)=>roundRect(new T.Shape(),w,d,r);
    function unitRing(outer,inner,sides){
      const s=new T.Shape(),p=new T.Path();
      if(sides===6){
        for(let i=0;i<6;i++){
          const a=Math.PI/6+i*Math.PI/3;
          s[i?'lineTo':'moveTo'](outer*Math.cos(a),outer*Math.sin(a));
        }
        s.closePath();
      }else s.absarc(0,0,outer,0,2*Math.PI,false);
      p.absarc(0,0,inner,0,2*Math.PI,true);s.holes.push(p);return s;
    }
    const feet=[],seatDefinitions=[-1,1].map(sign=>Object.freeze({
      sign, x:sign*donor.soleX*donor.scale, z:donor.soleZ*donor.scale+modelZ,
      holes:Object.freeze([[-.032,-.089],[.032,.089]].map(Object.freeze))
    }));
    const allHoles=seatDefinitions.flatMap(s=>s.holes.map(([hx,hz])=>[s.x+hx,s.z+hz]));
    const tabletop=flat(root,'digestive-table-top-solid-bored-worktop',[counter,sealedEdge],
      bore(rect(D.width,D.depth,D.corner),allHoles,D.throughRadius),0,deckBottom,0,D.deckThickness);
    tabletop.userData.kind='machined worktop with four true clearance holes';

    const base=group(root,'digestive-table load-bearing rectangular underframe');
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const fx=sx*D.legX,fz=sz*D.legZ,label=(sx<0?'left':'right')+'-'+(sz<0?'rear':'front');
      const sole=flat(base,'digestive-table foot '+label+' actual rubber sole',rubber,rect(.085,.079,.010),fx,0,fz,.013);
      const fitting=flat(base,'digestive-table foot '+label+' upright seat',frame,rect(.066,.063,.006),fx,.013,fz,.014);
      const bottom=.025,top=deckBottom;
      const leg=block(base,'digestive-table leg '+label,frame,fx,(top+bottom)*.5,fz,.047,top-bottom,.045);
      feet.push(Object.freeze({label,sole,fitting,leg}));
    }
    const apronY=deckBottom-.042,aprons=[];
    for(const sz of [-1,1]){
      const side=sz<0?'rear':'front';
      aprons.push(block(base,'digestive-table '+side+' bearing apron',frame,0,apronY,sz*D.legZ,1.326,.084,.050));
    }
    for(const sx of [-1,1]){
      const side=sx<0?'left':'right';
      aprons.push(block(base,'digestive-table '+side+' bearing apron',frame,sx*D.legX,apronY,0,.050,.084,.674));
    }
    // Horizontal welded stretchers meet the legs, with no front knee bar.
    block(base,'digestive-table rear lower stretcher',frame,0,.209,-D.legZ,1.302,.054,.040);
    for(const sx of [-1,1]){
      block(base,'digestive-table short lower stretcher '+sx,frame,sx*D.legX,.209,0,.039,.054,.655);
    }

    const seats=[],fasteners=[];
    for(const s of seatDefinitions){
      const side=s.sign<0?'left':'right',label='digestive-table '+side+' dock';
      const dock=group(root,label,s.x,deckHeight,s.z),surface=D.dockFloor-D.floorSkin;
      const lower=flat(dock,label+' two bored seat-floor holes',dockColour,
        bore(rect(D.dockWidth,D.dockDepth,.011),s.holes,D.throughRadius),0,0,0,surface);
      const recess=flat(dock,label+' upper countersunk seat-floor ring',dockColour,
        bore(rect(D.dockWidth,D.dockDepth,.011),s.holes,D.recessRadius),0,surface,0,D.floorSkin);
      const rimShape=rect(D.dockWidth,D.dockDepth,.011);
      // The bevelled inner plan radius is smaller than the available
      // clearance at the unmodified rectangular donor-foot corners.
      rimShape.holes.push(roundRect(new T.Path(),D.pocketWidth,D.pocketDepth,.0016));
      const rim=flat(dock,label+' real recessed pocket wall',dockColour,rimShape,0,D.dockFloor,0,D.lipHeight-D.dockFloor);
      const pad=flat(dock,label+' two millimetre solid elastomer liner',gasket,rect(.1166,.2486,.0012),
        0,D.dockFloor,0,D.seatPad);
      const datum=group(dock,label+' unscaled table landing datum',0,D.dockFloor+D.seatPad,0);
      const hardware=s.holes.map(([hx,hz],i)=>{
        const k=label+' through-fastener '+(i+1);
        // Stops just below the liner; true shaft clearance in both bores.
        const lowerEnd=deckBottom-.00720,upperEnd=deckHeight+surface+.00055,wx=s.x+hx,wz=s.z+hz;
        const shaft=put(root,k+' steel shaft',
          keep(new T.CylinderGeometry(D.shaftRadius,D.shaftRadius,upperEnd-lowerEnd,24)),steel,
          wx,(lowerEnd+upperEnd)*.5,wz);
        const headHeight=.00190;
        const head=put(root,k+' recessed head',keep(new T.CylinderGeometry(.00490,.00455,headHeight,28)),steel,
          wx,deckHeight+surface+headHeight*.5,wz);
        const washer=flat(root,k+' underside washer seat',fastener,unitRing(D.washerOuter,D.washerInner,32),
          wx,deckBottom-D.washerThickness,wz,D.washerThickness);
        // A slightly smaller bore represents threaded mating, not a fake
        // solid cap or paint over the hole. The washer/plate holes are clear.
        const nut=flat(root,k+' bored underside hex nut',fastener,unitRing(.00475,.00232,6),
          wx,deckBottom-D.washerThickness-D.nutThickness,wz,D.nutThickness);
        return Object.freeze({x:wx,z:wz,shaft,head,washer,nut});
      });
      fasteners.push(...hardware);
      seats.push(Object.freeze({side,x:s.x,z:s.z,topY:seatY,datum,pad,dock,rim,lower,recess,hardware:Object.freeze(hardware)}));
    }
    // The caller can attach exactly one unscaled original teaching root.
    // This empty group, not the whole table, owns the donor scale.
    const modelMount=group(root,'digestive-table empty donor frame at measured original sole datum',0,seatY-donor.soleY*donor.scale,modelZ);
    modelMount.scale.setScalar(donor.scale);

    function collisionBounds(reference=null){
      // AABB of only the actual tabletop in world or reference-local XZ.
      // Does not expand if a linked donor/model later extends beyond the desk.
      tabletop.updateWorldMatrix(true,false);
      const matrix=new T.Matrix4().copy(tabletop.matrixWorld);
      if(reference) {
        reference.updateWorldMatrix(true,false);
        matrix.premultiply(new T.Matrix4().copy(reference.matrixWorld).invert());
      }
      const pos=tabletop.geometry.getAttribute('position'),v=new T.Vector3();
      let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(matrix);
        minX=Math.min(minX,v.x);maxX=Math.max(maxX,v.x);minZ=Math.min(minZ,v.z);maxZ=Math.max(maxZ,v.z);
      }
      return Object.freeze({minX,maxX,minZ,maxZ});
    }
    let disposed=false;
    function dispose(){
      if(disposed)return;
      disposed=true;root.removeFromParent();
      for(const o of owned)o.dispose();
      owned.clear();
    }
    return Object.freeze({root,tabletop,modelMount,seats:Object.freeze(seats),feet:Object.freeze(feet),
      aprons:Object.freeze(aprons),fasteners:Object.freeze(fasteners),floorY,deckHeight,deckBottom,localFootprint,collisionBounds,dispose});
  }

  return Object.freeze({build,dimensions,donor});
});
