/* The independent Science Hall thermal workbench, in metres.
 * Furniture only: one solid deck, an open weldment and four resting shoes.
 * The caller owns the campus floor, collision registry and calibrated donor. */
(function(g,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else g.ScienceHeatTable=api;
})(globalThis,function(){
  'use strict';
  const dimensions=Object.freeze({
    width:2,depth:1.3,deckHeight:.86,deckThickness:.040,deckCorner:.018,
    deckTopRadius:.003,deckBottomRadius:.002,
    postX:.820,postZ:.500,postWidth:.052,steelWall:.0034,
    shoeWidth:.079,shoeDepth:.077,shoeHeight:.0135
  });
  const D=dimensions;
  const footprint=Object.freeze({minX:-D.width/2,maxX:D.width/2,minZ:-D.depth/2,maxZ:D.depth/2});

  // Extrude an actual convex X/Z section. Duplicate the cap vertices to keep
  // the two planar bearing surfaces flat while smoothing the corner/radius.
  function rectangle(w,d,r,segments=6){
    const hx=w*.5-r,hz=d*.5-r,points=[];
    for(let q=0;q<4;q++){
      const cx=(q===0||q===3?1:-1)*hx,cz=(q<2?1:-1)*hz;
      for(let i=0;i<=segments;i++){
        const a=(q+i/segments)*Math.PI*.5;
        points.push([cx+r*Math.cos(a),cz+r*Math.sin(a)]);
      }
    }
    return points;
  }
  function builder(T){
    const p=[],groups=new Map();
    const append=(x,y,z)=>(p.push(x,y,z),p.length/3-1);
    const ring=(points,y)=>points.map(([x,z])=>append(x,y,z));
    function tri(a,b,c,m,flip){
      let ix=groups.get(m);
      if(!ix){ix=[];groups.set(m,ix);}
      ix.push(a,flip?c:b,flip?b:c);
    }
    function stitch(a,b,m,flip=false){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        tri(a[i],b[i],a[j],m,flip);tri(a[j],b[i],b[j],m,flip);
      }
    }
    function cap(points,y,m,upper){
      const edge=ring(points,y),center=append(0,y,0);
      for(let i=0;i<edge.length;i++)tri(center,edge[i],edge[(i+1)%edge.length],m,upper);
    }
    function finish(multiple){
      const o=new T.BufferGeometry(),ix=[];
      for(const [m,list] of groups){
        if(multiple)o.addGroup(ix.length,list.length,m);
        for(const k of list)ix.push(k);
      }
      o.setAttribute('position',new T.Float32BufferAttribute(p,3));o.setIndex(ix);
      o.computeVertexNormals();o.computeBoundingBox();o.computeBoundingSphere();
      return o;
    }
    return {ring,stitch,cap,finish};
  }
  // Rows are [y, inward offset normal to the plan perimeter, material of the
  // band ending at this row]. At each outer vertical band the full footprint
  // is unchanged; neither bevel is produced by enlarging the footprint.
  function blockGeometry(T,w,d,r,rows,bottom=0,top=0,multiple=false){
    const b=builder(T);
    const outlines=rows.map(([,s])=>rectangle(w-2*s,d-2*s,r-s));
    const edges=rows.map(([y],i)=>b.ring(outlines[i],y));
    for(let i=1;i<rows.length;i++)b.stitch(edges[i-1],edges[i],rows[i][2]||0);
    b.cap(outlines[0],rows[0][0],bottom,false);
    const k=rows.length-1;b.cap(outlines[k],rows[k][0],top,true);
    return b.finish(multiple);
  }
  function deckGeometry(T){
    const L=[],rb=D.deckBottomRadius,rt=D.deckTopRadius;
    for(let i=0;i<=4;i++){
      const a=i*Math.PI/8;
      L.push([-D.deckThickness+rb*(1-Math.cos(a)),rb*(1-Math.sin(a)),1]);
    }
    // The one closed mesh exposes the actual ply layup at the safe bullnose;
    // these are material boundaries in the thick edge, not decal geometry.
    L.push([-.033,0,2],[-.028,0,3],[-.023,0,2],[-.018,0,3],[-.013,0,2],[-.008,0,3],[-rt,0,2]);
    for(let i=1;i<=4;i++){
      const a=i*Math.PI/8;L.push([-rt+rt*Math.sin(a),rt*(1-Math.cos(a)),0]);
    }
    return blockGeometry(T,D.width,D.depth,D.deckCorner,L,1,0,true);
  }
  // Closed, structurally hollow rectangular section: real outer skin, inner
  // wall and cut annular ends. Welded overlaps reach steel, not open air.
  function sectionGeometry(T,w,d,h,r,wall){
    const b=builder(T),a=rectangle(w,d,r,4),i=rectangle(w-2*wall,d-2*wall,r-wall,4),l=-h*.5,u=h*.5;
    b.stitch(b.ring(a,l),b.ring(a,u),0);
    b.stitch(b.ring(i,l),b.ring(i,u),0,true);
    b.stitch(b.ring(a,l),b.ring(i,l),0,true);
    b.stitch(b.ring(a,u),b.ring(i,u),0);
    return b.finish(false);
  }

  function build(T,parent=null,{x=0,z=0,floorY=0,yaw=0}={}){
    if(!T?.Group||!T?.MeshStandardMaterial||!T?.Float32BufferAttribute||
       ![x,z,floorY,yaw].every(Number.isFinite)||(parent!==null&&!parent?.isObject3D))return null;
    const owned=new Set(),keep=o=>(owned.add(o),o),geo=new Map();
    const root=new T.Group();root.name='heat-table | open steel and laminated birch school workbench';
    root.position.set(x,floorY,z);root.rotation.y=yaw;
    const mat=(color,roughness,metalness=0)=>keep(new T.MeshStandardMaterial({color,roughness,metalness}));
    const laminate=mat(0xc5cabe,.63),underside=mat(0xa69f87,.73),
      birch=mat(0xd0b78c,.62),ply=mat(0xc3a781,.64),
      steel=mat(0x465b53,.55,.16),fittings=mat(0x738279,.43,.37),
      fasteners=mat(0xa2aaa0,.39,.46),elastomer=mat(0x2b3833,.84);
    function add(name,p,geometry,material,cx,cy,cz){
      const o=new T.Mesh(geometry,material);o.name=name;o.position.set(cx,cy,cz);
      o.castShadow=true;o.receiveShadow=true;
      // Keep these original parts (and their ray faces) through the campus's static merge.
      o.userData.keepInstanceTransform=true;p.add(o);return o;
    }
    function cached(key,make){
      if(!geo.has(key))geo.set(key,keep(make()));
      return geo.get(key);
    }
    function pad(name,p,w,d,r,h,s,lo,cx,cz,m){
      const bevel=Math.min(h*.29,s);
      const g=cached(['pad',w,d,r,h,s].join('|'),()=>blockGeometry(T,w,d,r,
        [[0,s,0],[bevel,0,0],[h-bevel,0,0],[h,s,0]]));
      return add(name,p,g,m,cx,lo,cz);
    }
    function tube(name,p,from,to,w,d,r,wall=D.steelWall){
      const a=new T.Vector3(...from),q=new T.Vector3(...to),v=q.clone().sub(a),h=v.length();
      const center=a.lerp(q,.5),g=cached(['tube',w,d,h,r,wall].join('|'),()=>sectionGeometry(T,w,d,h,r,wall));
      const o=add(name,p,g,steel,center.x,center.y,center.z);
      // Orient the non-square section explicitly, so its nominal shallow
      // and deep dimensions do not silently swap at one of the four joints.
      const n=v.normalize();
      const localX=Math.abs(n.x)>.9?new T.Vector3(0,-n.x,0):new T.Vector3(1,0,0);
      const localZ=localX.clone().cross(n);
      o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(localX,n,localZ));
      return o;
    }
    function cylinder(name,p,r,h,low,cx,cz,m,segments=16){
      return add(name,p,cached(['cylinder',r,h,segments].join('|'),()=>new T.CylinderGeometry(r,r,h,segments)),
        m,cx,low+h*.5,cz);
    }
    let dead=false;
    function dispose(){
      if(dead)return;
      dead=true;root.removeFromParent();
      for(const r of owned)r.dispose();
      owned.clear();geo.clear();
    }
    try{
      const deck=add('heat-table solid bevelled laminated birch worktop',root,keep(deckGeometry(T)),
        [laminate,underside,birch,ply],0,D.deckHeight,0);
      const frame=new T.Group();frame.name='heat-table load-bearing open frame';root.add(frame);
      const feet=[],supports=[],posts=[],rails=[];
      const undersideY=D.deckHeight-D.deckThickness,plateLo=undersideY-.007,
        beamTop=plateLo+.0005,beamHeight=.059,beamY=beamTop-beamHeight*.5,
        weldedInto=.002,ex=D.postX-D.postWidth*.5+weldedInto,ez=D.postZ-D.postWidth*.5+weldedInto;
      for(const sx of [-1,1])for(const sz of [-1,1]){
        const px=sx*D.postX,pz=sz*D.postZ,id=(sx<0?'left':'right')+' '+(sz<0?'rear':'front');
        const sole=pad('heat-table '+id+' floor-contact elastomer sole',frame,
          D.shoeWidth,D.shoeDepth,.010,D.shoeHeight,.0016,0,px,pz,elastomer);
        feet.push(sole);
        pad('heat-table '+id+' shoe load plate',frame,.063,.062,.005,.006,.0008,D.shoeHeight,px,pz,fittings);
        cylinder('heat-table '+id+' levelling stem',frame,.008,.021,.0195,px,pz,fasteners);
        cylinder('heat-table '+id+' locking hex nut',frame,.014,.0043,.024,px,pz,fittings,6);
        // Mated insert conceals the top of the stem and catches the hollow
        // post at its bottom edge; the chamber remains genuinely hollow.
        pad('heat-table '+id+' threaded post insert',frame,.049,.049,.004,.011,.0008,.030,px,pz,fittings);
        posts.push(tube('heat-table '+id+' hollow vertical post',frame,[px,.037,pz],[px,beamTop,pz],
          D.postWidth,D.postWidth,.0060));
        supports.push(pad('heat-table '+id+' worktop bearing plate',frame,
          .078,.076,.005,.007,.00065,plateLo,px,pz,fittings));
      }
      function long(name,y,z,height=beamHeight,d=.039){
        rails.push(tube(name,frame,[-ex,y,z],[ex,y,z],height,d,.0055));
      }
      function cross(name,x,y,height=beamHeight){
        rails.push(tube(name,frame,[x,y,-ez],[x,y,ez],.039,height,.0055));
      }
      long('heat-table rear upper apron',beamY,-D.postZ);
      long('heat-table front upper apron',beamY,D.postZ);
      for(const sx of [-1,1]){
        cross('heat-table end portal upper apron '+sx,sx*D.postX,beamY);
        cross('heat-table end portal lower stretcher '+sx,sx*D.postX,.205,.034);
      }
      long('heat-table rear-only lower anti-racking stretcher',.205,-D.postZ,.034,.039);
      // Clear knee space at +Z. A third upper bearing under the worktop
      // spans between the aprons but terminates inside their real front wall.
      const e=D.postZ-.039*.5+weldedInto;
      rails.push(tube('heat-table central worktop support rib',frame,[0,beamY,-e],[0,beamY,e],.039,beamHeight,.0055));
      for(const z of [-D.postZ,0,D.postZ]){
        supports.push(pad('heat-table intermediate worktop bearing '+z,frame,
          .104,.075,.006,.007,.00065,plateLo,0,z,fittings));
      }
      // Captive fasteners are on the real underside bearing plates, never
      // printed onto the deck or permitted to puncture its work surface.
      for(const p of supports){
        const px=p.position.x,pz=p.position.z,offset=px===0?.033:.0328;
        for(const dx of [-offset,offset]){
          cylinder('heat-table captive underside fastener shank',frame,.0031,.014,plateLo-.001,px+dx,pz,fasteners);
          cylinder('heat-table captive underside hex head',frame,.0055,.003,plateLo-.003,px+dx,pz,fasteners,6);
        }
      }
      if(parent)parent.add(root);
      function collisionBounds(reference=null){
        root.updateWorldMatrix(true,false);deck.updateWorldMatrix(false,false);
        const m=deck.matrixWorld.clone(),p=deck.geometry.getAttribute('position'),v=new T.Vector3();
        if(reference){
          reference.updateWorldMatrix(true,false);
          m.premultiply(reference.matrixWorld.clone().invert());
        }
        let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
        for(let i=0;i<p.count;i++){
          v.fromBufferAttribute(p,i).applyMatrix4(m);
          minX=Math.min(minX,v.x);maxX=Math.max(maxX,v.x);
          minZ=Math.min(minZ,v.z);maxZ=Math.max(maxZ,v.z);
        }
        return {minX,maxX,minZ,maxZ};
      }
      return Object.freeze({root,deck,feet:Object.freeze(feet),footprint,collisionBounds,dimensions:D,deckHeight:D.deckHeight,
        structure:Object.freeze({frame,posts:Object.freeze(posts),rails:Object.freeze(rails),supports:Object.freeze(supports)}),dispose});
    }catch(e){dispose();throw e;}
  }
  return Object.freeze({build,dimensions,footprint});
});
