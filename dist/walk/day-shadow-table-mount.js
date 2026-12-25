/* A shallow machined carrier for the original centimetre apparatus.
 * It sits on the clear east strip of the existing digestive table.
 * This module does not own a renderer, camera, controls, route or collider. */
(function(g,factory){
  'use strict';
  const api=factory(g);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else g.ScienceDayShadowTableMount=api;
})(globalThis,function(g){
  'use strict';
  const name='day-shadow-table-mount | inset gauge tray on the existing digestive worktop';
  const D=Object.freeze({
    metresPerModelCm:.0022,edge:.0038,slotClearance:.00030,baseThickness:.0042,
    faceThickness:.001,lipAboveFace:.00068,minDeckClearance:.003,
    centerBoreRadius:.00175,rodReliefClearance:.00022
  });
  const colors=Object.freeze({grid:0xc6d3c6,axes:0x6d8a7a,ticks:0x4d6f60});
  function boundsIn(T,object,reference){
    reference.updateWorldMatrix(true,false);object.updateWorldMatrix(true,true);
    const inverse=reference.matrixWorld.clone().invert(),box=new T.Box3(),m=new T.Matrix4(),q=new T.Vector3();
    object.traverse(o=>{
      const p=o.geometry?.getAttribute('position');
      if(!p)return;
      m.multiplyMatrices(inverse,o.matrixWorld);
      for(let i=0;i<p.count;i++)box.expandByPoint(q.fromBufferAttribute(p,i).applyMatrix4(m));
    });
    return box;
  }
  function rect(T,w,d,r,p=new T.Shape()){
    const x=w/2,z=d/2;
    p.moveTo(-x+r,-z);p.lineTo(x-r,-z);p.quadraticCurveTo(x,-z,x,-z+r);
    p.lineTo(x,z-r);p.quadraticCurveTo(x,z,x-r,z);p.lineTo(-x+r,z);
    p.quadraticCurveTo(-x,z,-x,z-r);p.lineTo(-x,-z+r);p.quadraticCurveTo(-x,-z,-x+r,-z);p.closePath();
    return p;
  }
  function cutBore(T,shape,x,z,r){
    const hole=new T.Path();hole.absarc(x,-z,r,0,Math.PI*2,true);shape.holes.push(hole);
    return shape;
  }
  function annulus(T,x,z,out,inset){
    const shape=new T.Shape();shape.absarc(x,-z,out,0,Math.PI*2,false);
    return cutBore(T,shape,x,z,inset);
  }
  // The donor ground is the face of the measuring board. Keep only actual
  // perimeter and well walls in its backing skin: a second cap would compete
  // with the donor face and print two surfaces into the depth buffer.
  function uncapped(T,source){
    const out=new T.BufferGeometry(),sides=source.groups.find(x=>x.materialIndex===1);
    for(const [name,a] of Object.entries(source.attributes)){
      const {itemSize:i}=a,start=sides.start*i;
      out.setAttribute(name,new T.BufferAttribute(a.array.slice(start,start+sides.count*i),i,a.normalized));
    }
    source.dispose();return out;
  }
  function mount(T,table,{stage=g.DayShadowStage,core=g.DayShadowCore,document:doc=g.document}={}){
    const host=table?.root,top=table?.tabletop,body=table?.modelMount?.getObjectByName('digestive-teaching-model');
    if(!T?.ExtrudeGeometry||!host?.isGroup||top?.parent!==host||!body?.isGroup||
       host.getObjectByName(name)||typeof stage?.buildApparatus!=='function'||typeof core?.solve!=='function')return null;
    const deck=boundsIn(T,top,host),occupied=boundsIn(T,body,host);
    if(deck.isEmpty()||occupied.isEmpty()||Math.abs(deck.max.y-table.deckHeight)>2e-6)return null;
    const root=new T.Group(),datum=new T.Group(),owned=new Set();
    root.name=name;datum.name='day-shadow model centimetre datum';datum.scale.setScalar(D.metresPerModelCm);root.add(datum);
    const own=o=>(owned.add(o),o);
    let rig=null,dead=false;
    function dispose(){
      if(dead)return;
      dead=true;root.removeFromParent();rig?.dispose();
      for(const o of owned)o.dispose();owned.clear();
    }
    try{
      rig=stage.buildApparatus(T,datum,{document:doc,nativeRulerEngraving:true,standaloneCompassScale:true});
      if(!rig?.update(core.solve(core.DEFAULTS))){dispose();return null;}
      const find=n=>rig.root.getObjectByName('day-shadow-'+n),
        plane=find('ground-reference'),foot=find('under-plate'),rim=find('socket-rim');
      const {width:w, height:d}=plane.geometry.parameters,
        {radiusTop, radiusBottom, height:footH}=foot.geometry.parameters;
      const s=D.metresPerModelCm,W=w*s,L=d*s,zBore=-plane.position.z*s,xBore=-plane.position.x*s,
        footBottom=(foot.position.y-footH*.5-plane.position.y)*s,
        relief=Math.max(radiusTop,radiusBottom)*s+D.rodReliefClearance,
        outerW=W+2*D.edge,outerD=L+2*D.edge,
        cx=(occupied.max.x+deck.max.x)*.5,cz=(deck.min.z+deck.max.z)*.5;
      const margins=Object.freeze({
        anatomy:cx-outerW*.5-occupied.max.x,outer:deck.max.x-cx-outerW*.5,
        front:deck.max.z-cz-outerD*.5,rear:cz-outerD*.5-deck.min.z
      });
      // Never invent space with a rescaled ruler, a new desk, or intruding
      // supports. If the original exhibit changes, re-evaluate this mount.
      if(!rim||!(footBottom<0&&footBottom>-D.faceThickness)||relief<=D.centerBoreRadius||
        !Object.values(margins).every(x=>Number.isFinite(x)&&x>=D.minDeckClearance)){dispose();return null;}
      root.position.set(cx,deck.max.y,cz);
      const face=D.baseThickness+D.faceThickness;
      datum.position.set(xBore,face-plane.position.y*s,zBore);
      const matte=(color,roughness,metalness,props={})=>own(new T.MeshStandardMaterial({color,roughness,metalness,...props}));
      const bedMat=matte(0x82867b,.64,.14),rimMat=matte(0xadad9c,.54,.22),
        skinMat=matte(0xd7ddca,.73,.03,{side:T.DoubleSide}),wellMat=matte(0x806b49,.57,.28);
      function flat(label,shape,y,h,mat,sidesOnly=false){
        let geom=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:24});
        if(sidesOnly)geom=uncapped(T,geom);
        const mesh=new T.Mesh(own(geom),mat);mesh.name='day-shadow tray '+label;
        mesh.rotation.x=-Math.PI/2;mesh.position.y=y;root.add(mesh);return mesh;
      }
      const base=flat('solid base with genuine through bore',cutBore(T,rect(T,outerW,outerD,.0039),xBore,zBore,D.centerBoreRadius),
        0,D.baseThickness,bedMat);
      const lipShape=rect(T,outerW,outerD,.0039);
      lipShape.holes.push(rect(T,W+2*D.slotClearance,L+2*D.slotClearance,.00035,new T.Path()));
      const lip=flat('raised rim around the actual board slot',lipShape,D.baseThickness,D.faceThickness+D.lipAboveFace,rimMat);
      const skin=flat('open-top skin and rod relief wall',cutBore(T,rect(T,W,L,.00018),xBore,zBore,relief),
        D.baseThickness,D.faceThickness,skinMat,true);
      const shoulder=flat('bored shoulder carrying the rod underside',annulus(T,xBore,zBore,relief-.00004,D.centerBoreRadius),
        D.baseThickness,D.faceThickness+footBottom,wellMat);
      // Matte donor inks still follow the same geometry. Darken the existing
      // local axes/ticks for the close classroom view, not the whole scene.
      find('reference-squares').material.color.setHex(colors.grid);
      find('signed-axes').material.color.setHex(colors.axes);
      const marks=find('centimeter-ticks'),tones=marks.geometry.attributes.color;
      // Keep the old native material tint exactly on every ordinary mark.
      // The shared badge bypass has an intentional darker vertex accent.
      marks.material.color.setHex(colors.ticks);
      if(marks.material.vertexColors&&tones){
        const p=marks.geometry.attributes.position,tint=marks.material.color,special=new T.Color(0x294638);
        const darker=new T.Color().setRGB(special.r/tint.r,special.g/tint.g,special.b/tint.b);
        for(let i=0;i<p.count;i+=2){
          const k=p.getX(i)===p.getX(i+1)?p.getX(i):p.getZ(i),out=Math.abs(k)===9||Math.abs(k)===10;
          const rgb=out?[darker.r,darker.g,darker.b]:[1,1,1];
          tones.setXYZ(i,...rgb);tones.setXYZ(i+1,...rgb);
        }
        tones.needsUpdate=true;
      }
      host.add(root);
      const dim=Object.freeze({...D,width:W,depth:L,outerWidth:outerW,outerDepth:outerD,face,relief});
      const parts=Object.freeze({base,lip,skin,shoulder});
      return Object.freeze({root,datum,rig,anchors:rig.anchors,parts,dimensions:dim,margins,
        update:q=>!dead&&rig.update(q),dispose});
    }catch(e){dispose();throw e;}
  }
  return Object.freeze({mount,dimensions:D});
});
