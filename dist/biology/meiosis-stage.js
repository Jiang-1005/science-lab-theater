/* Manipulable classroom chromosome pieces, not cell microscopy or a
 * real-time model of division. Arrangement comes from MeiosisCore only. */
((root,factory)=>{
  const api=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MeiosisStage=api;
})(globalThis,(root)=>{
  'use strict';
  const PI=Math.PI,HALF=PI*.5,TAU=PI*2,R=6.10;
  const trayTop=.30,cellPieceY=.80;
  const pairs=Object.freeze([3.86,3.16,2.53]);
  const defaults=Object.freeze({azimuth:349,elevation:53,zoom:1});
  const chars={
    center:{name:'母细胞',light:'#e7efe5',ink:'#446767'},
    left:{name:'左槽',light:'#e3ecea',ink:'#416e76'},
    right:{name:'右槽',light:'#f2e8ee',ink:'#79647d'},
    'left-1':{name:'左 · 1',light:'#e3ecea',ink:'#416e76'},
    'left-2':{name:'左 · 2',light:'#e3ecea',ink:'#416e76'},
    'right-1':{name:'右 · 1',light:'#f2e8ee',ink:'#79647d'},
    'right-2':{name:'右 · 2',light:'#f2e8ee',ink:'#79647d'}
  };
  const finite=(x,d)=>Number.isFinite(x)?x:d,clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
  // The two second-round source trays hold up to three connected units
  // in one row, including the full solid origin badges. The first-round
  // centre tray uses a different two-row arrangement.
  const pendingHalfWidth=id=>id==='center'?4.735:5.46;
  function tracks(model,showStable){
    const idAt=new Map(model.targets.map(q=>[q.id,q]));
    if(model.phase==='before-copy')return{cells:[{id:'center',x:0,z:0}],pending:[],units:model.units,stable:false};
    if(model.phase==='division-i')return{
      cells:[{id:'left',x:-13.04,z:0,pick:idAt.has('left')},{id:'right',x:13.04,z:0,pick:idAt.has('right')}],
      pending:[{id:'center',x:0,z:0}],units:model.units,stable:false
    };
    if(model.phase==='division-ii'&&showStable){
      const units=[];
      // Every reconstructed pair is linked to the two matching Core units
      // and to the confirmed Core stable-cell list. No invented parent ID
      // or assignment is permitted even for a partial state.
      for(const c of model.stableCells){
        for(const id of c.unitIds){
          const u=model.units.filter(t=>t.parentId===id&&t.source===c.id).sort((a,b)=>a.sister-b.sister);
          if(u.length!==2||u[0].sister!==1||u[1].sister!==2||u.some(v=>v.pair!==u[0].pair||v.origin!==u[0].origin))continue;
          units.push({id,pair:u[0].pair,origin:u[0].origin,sister:null,kind:'chromosome',copies:2,source:c.id,
            location:c.id,fromUnitIds:u.map(t=>t.id),interactive:false,stable:true});
        }
      }
      return{cells:[{id:'left',x:-7.08,z:0},{id:'right',x:7.08,z:0}],pending:[],units,stable:true};
    }
    const goal=[
      {id:'left-1',x:-7.11,z:-7.09},{id:'left-2',x:-7.11,z:7.09},
      {id:'right-1',x:7.11,z:-7.09},{id:'right-2',x:7.11,z:7.09}
    ].map(q=>({...q,pick:idAt.has(q.id)&&model.phase!=='complete'}));
    return{cells:goal,pending:model.phase==='complete'?[]:[{id:'left',x:-7.11,z:-21.05},{id:'right',x:7.11,z:-21.05}],
      units:model.units,stable:model.phase==='complete'};
  }
  function create(canvas){
    const T=root.THREE,O=root.BuoyancyOrbit;
    if(!T||!O||!canvas||!root.document?.createElement)return null;
    let renderer;
    try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});}catch(_){return null;}
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.setClearColor(0xe6f3ec,0);
    if(renderer.shadowMap)renderer.shadowMap.enabled=false;
    const previous=canvas.style?.background;
    if(canvas.style)canvas.style.background='radial-gradient(ellipse at 47% 30%,#fffdf1 0%,#f1f7ef 58%,#dfede6 100%)';
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.06,170),assets=new Set();
    const keep=a=>{assets.add(a);return a;};
    const put=(p,x,a=0,b=0,c=0)=>{p.add(x);x.position.set(a,b,c);return x;};
    const g=(p,n,x=0,y=0,z=0)=>{const q=put(p,new T.Group(),x,y,z);q.name=n;return q;};
    const mesh=(p,geo,m,x,y,z)=>put(p,new T.Mesh(geo,m),x,y,z);
    const basic=(c,o={})=>keep(new T.MeshBasicMaterial({color:c,...o}));
    const satin=(c,o={})=>keep(new T.MeshPhongMaterial({color:c,shininess:35,specular:'#afc3b7',...o}));
    scene.add(new T.HemisphereLight('#f7fff0','#c8dcd7',1.60));
    put(scene,new T.DirectionalLight('#ffedcb',1.71),-17,26,18);
    put(scene,new T.DirectionalLight('#d0effd',.75),17,9,-19);
    const font='Arial, "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
      mono='Consolas, "Liberation Mono", "Noto Sans CJK SC", monospace';
    function canvasImage(w,h,paint){
      const p=root.document.createElement('canvas');p.width=w;p.height=h;paint(p.getContext('2d'),w,h);return p;
    }
    function image(w,h,paint){
      const tex=keep(new T.CanvasTexture(canvasImage(w,h,paint)));
      tex.colorSpace=T.SRGBColorSpace;tex.minFilter=T.LinearFilter;tex.generateMipmaps=false;
      tex.anisotropy=Math.min(8,renderer.capabilities?.getMaxAnisotropy?.()||1);return tex;
    }
    function text(ctx,v,x,y,h,co,w,face=font){
      ctx.font='700 '+h+'px '+face;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=co;
      ctx.fillText(v,x,y,w);
    }
    const E=keep(new T.CubeTexture(Array.from({length:6},(_,i)=>canvasImage(72,72,(c,w,h)=>{
      const q=c.createLinearGradient(0,0,w,h);q.addColorStop(0,'#f9fff3');q.addColorStop(.44,'#e4eae1');
      q.addColorStop(.76,'#87a6a0');q.addColorStop(1,'#b6cdc5');c.fillStyle=q;c.fillRect(0,0,w,h);
      c.fillStyle='#fffbef';if(i===2)c.fillRect(0,0,w,h);else{c.fillRect(5+(i*3),6,18,57);c.fillRect(53,13,12,42);}
    }))));
    E.colorSpace=T.SRGBColorSpace;E.needsUpdate=true;
    const alloy=(c,r=.25,o={})=>satin(c,{envMap:E,reflectivity:r,combine:T.MixOperation,...o});
    const glass={transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
    const membrane=alloy('#a2d2cc',.13,{...glass,opacity:.235,shininess:69}),
      underside=alloy('#d6e5d0',.08,{...glass,side:T.FrontSide,opacity:.085,shininess:55}),
      rimInk=alloy('#70958e',.22,{...glass,opacity:.59,shininess:80}),
      dropGood=basic('#007e73',{...glass,opacity:.96}),
      dropBlocked=basic('#ad4b2d',{...glass,opacity:.96}),
      pendingMat=alloy('#c2d7cc',.13,{...glass,opacity:.09,shininess:52}),
      recessed=alloy('#b4c5b8',.13,{...glass,opacity:.32}),
      pendingEdge=basic('#638880',{...glass,opacity:.61}),
      metal=alloy('#425a75',.13),brass=alloy('#a9763b',.16),trim=alloy('#aec8c2',.18),
      jointMetal=alloy('#48595a',.15,{specular:'#c4cec0',shininess:58}),
      leftMould=alloy('#526951',.11,{specular:'#b2c0a5'}),rightMould=alloy('#71557b',.11,{specular:'#c1afc8'});
    const colors={
      A:{skin:alloy('#27788a',.10,{specular:'#b3d3c4'}),stripe:alloy('#c3e2d3',.07),tile:alloy('#21566a',.10),pale:'#f5fbf0'},
      B:{skin:alloy('#af5d2e',.11,{specular:'#e2c285'}),stripe:alloy('#fae4bd',.07),tile:alloy('#88411d',.10),pale:'#fff3d4'}
    };
    const blank=keep(new T.PlaneGeometry()),cube=keep(new T.BoxGeometry()),rod=keep(new T.CylinderGeometry(1,1,1,48)),
      ball=keep(new T.SphereGeometry(1,20,16)),cellDisk=keep(new T.CircleGeometry(R-.11,72));
    function plate(p,w,h,m,x,y,z){const q=mesh(p,blank,m,x,y,z);q.scale.set(w,h,1);return q;}
    function block(p,w,h,d,m,x,y,z){const q=mesh(p,cube,m,x,y,z);q.scale.set(w,h,d);return q;}
    function dip(p,geo,m,x,y,z){const q=mesh(p,geo,m,x,y,z);q.rotation.x=-HALF;return q;}
    function dot(p,r,m,x,y,z){const q=mesh(p,ball,m,x,y,z);q.scale.setScalar(r);return q;}
    const ringGeo=(r,h)=>keep(new T.TorusGeometry(r,h,12,90)),
      edge=ringGeo(R,.100),rebound=ringGeo(R-.126,.048),lower=ringGeo(R-.16,.066),
      outlineGeo=ringGeo(1,.052),bandGeo=ringGeo(.294,.049);
    // Show the joint on both faces of the .243-radius sleeve. Keep
    // the pin below the pair bands so the pieces still rest on them.
    const pinGeo=keep(new T.LatheGeometry([[0,-.319],[.136,-.319],[.204,-.304],
      [.229,-.274],[.229,-.229],[.120,-.195],[.120,.195],[.229,.229],
      [.229,.274],[.204,.304],[.136,.319],[0,.319]].map(q=>new T.Vector2(...q)),24));
    // The original pieces keep their teaching position. Seat the same
    // translucent mould floor under the lowest solid pair band. It is a
    // thin closed insert seated in the original wall, not a new cell layer.
    bandGeo.computeBoundingBox();
    const floorDepth=.096,bandFraction=i=>-.301+i*.091,
      floorTop=cellPieceY+bandGeo.boundingBox.min.y*profile(pairs[0]*bandFraction(0),pairs[0])/.294,
      mouldFloor=keep(new T.CylinderGeometry(R-.11,R-.11,floorDepth,96));
    const shell=keep(new T.LatheGeometry([[R-.045,.11],[R+.063,.28],[R+.132,.58],
      [R+.172,.83],[R+.108,1.10],[R,1.17],[R-.080,1.11],[R-.086,.97],[R-.130,.55],[R-.183,.26],[R-.17,.11]]
      .map(q=>new T.Vector2(...q)),96));
    const rearGlow=image(128,128,(c,w,h)=>{
      const n=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
      n.addColorStop(0,'rgba(74,101,78,.29)');n.addColorStop(.63,'rgba(74,101,78,.13)');n.addColorStop(1,'rgba(74,101,78,0)');
      c.fillStyle=n;c.fillRect(0,0,w,h);
    }),shadeMat=basic('#fff',{map:rearGlow,transparent:true,depthWrite:false});
    const slotMaterial=basic('#fff',{transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide});
    const rig=g(scene,'meiosis-instrument'),slots=g(rig,'meiosis-cells'),strips=g(rig,'meiosis-pending'),library=g(rig,'meiosis-tokens'),joints=g(rig,'meiosis-connections');
    function words(s,p){
      return image(384,130,(c,w,h)=>{
        c.fillStyle=p.light;c.fillRect(0,0,w,h);
        c.strokeStyle=p.ink;c.lineWidth=5;c.strokeRect(4,4,w-8,h-8);
        c.fillStyle=p.ink;c.fillRect(26,29,6,h-58);
        text(c,s,w*.54,h*.537,67,p.ink,w*.79);
      });
    }
    const stripePalette={light:'#eaf0e5',ink:'#53766d'};
    function medallions(parent,p,s,x,z,y=1.12,w=2.82,h=.955){
      const m=basic('#fff',{map:words(s,p)});
      block(parent,w+.09,.14,h+.078,trim,x,y-.090,z);
      const top=plate(parent,w,h,m,x,y,z);top.rotation.x=-HALF;
      const under=plate(parent,w,h,m,x,y-.174,z);under.rotation.x=HALF;
      return top;
    }
    // Lineage slot cues are separate from the A/B origin marks on tokens:
    // one solid key on the left mould, two on the right, repeated around
    // the seating edge so the cue survives a 360-degree turn and greyscale.
    function mouldKeys(parent,id,isTray){
      if(id==='center')return;
      const kinship=id.startsWith('left')?'left':'right',count=kinship==='left'?1:2,
        mat=count===1?leftMould:rightMould;
      const keys=keep(new T.InstancedMesh(cube,mat,4*count)),matrix=new T.Matrix4(),
        scale=new T.Vector3(.219,isTray?.388:.839,count===1?.666:.328),titleKeySize=scale.clone().setX(.514).setZ(count===1?.760:.550),matteRelief=new T.Color().setRGB(.31,.34,.30),noTint=new T.Color(0xffffff);
      let k=0;
      for(let i=0;i<4;i++){
        const a=i*HALF,rad=isTray?(i%2?4.78:pendingHalfWidth(id)-.085):R+.074,dx=Math.cos(a),dz=Math.sin(a);
        for(const z of count===1?[0]:[-.346,.346]){
          // The nameplate occupies the centre of the near tray rail.
          // Seat that rail's one/two solid keys beside it, not below it.
          const byTitle=isTray&&a===HALF,along=byTitle?z*2.14-3.11:z;
          const seat=byTitle?rad+.1475:rad,size=byTitle?titleKeySize:scale;
          matrix.makeRotationY(-a).scale(size).setPosition(seat*dx-along*dz,isTray?.313:.626,seat*dz+along*dx);
          keys.setMatrixAt(k,matrix);if(isTray)keys.setColorAt(k,byTitle?matteRelief:noTint);k++;
        }
      }
      keys.name='kinship-key-'+kinship;keys.userData={kinship,multiplicity:count,isTray,notChromosome:true};
      keys.instanceMatrix.needsUpdate=true;keys.computeBoundingSphere();put(parent,keys);
    }
    const cellNodes={},stripNodes={};
    for(const [id,p] of Object.entries(chars)){
      const node=g(slots,'cell-slot-'+id),ghost=plate(node,14.85,14.85,shadeMat,0,-.14,0);
      ghost.rotation.x=-HALF;ghost.renderOrder=-20;ghost.name='soft-background-shadow';
      const shell0=mesh(node,shell,membrane);shell0.renderOrder=2;shell0.name='cell-wall-'+id;
      mesh(node,mouldFloor,underside,0,floorTop-floorDepth*.5,0).name='transparent-floor-'+id;
      const rim=dip(node,edge,rimInk,0,1.129,0);rim.renderOrder=3;
      dip(node,rebound,membrane,0,.91,0).renderOrder=3;
      dip(node,lower,membrane,0,.20,0).renderOrder=3;
      const pickDisk=dip(node,cellDisk,slotMaterial,0,.564,0);pickDisk.name='pick-disk-'+id;pickDisk.userData={kind:'slot',id};
      const title=medallions(node,p,p.name,0,R-.81,1.17,id==='center'?3.52:3.32,1.10);
      title.name='cell-title-'+id;
      mouldKeys(node,id,false);
      cellNodes[id]={node,pickDisk,rim,shadow:ghost};
    }
    for(const [id,label] of [['center','待分配'],['left','左待分配'],['right','右待分配']]){
      const hw=pendingHalfWidth(id),rail=hw-.065;
      const node=g(strips,'pending-strip-'+id),board=block(node,2*hw,.20,9.82,pendingMat,0,trayTop-.10,0);board.name='clear-manipulative-mat';
      for(const x of [-rail,rail]){
        block(node,.112,.154,9.83,pendingEdge,x,.435,0);
        for(const z of [-4.88,4.88])dot(node,.295,recessed,x,.396,z);
      }
      const lip=block(node,2*(hw-.01),.154,.114,pendingEdge,0,.435,-4.88);lip.name='source-return-rail';
      block(node,2*(hw-.01),.154,.114,pendingEdge,0,.435,4.88);
      medallions(node,id==='center'?stripePalette:chars[id],label,0,4.62,.539,3.94,1.02);
      mouldKeys(node,id,true);
      stripNodes[id]={node,board,lip};
    }

    // Rounded chromatids run along local Z. Linked branches are two bodies
    // with four independently visible tips and one actual joining collar.
    function branchCentroid(z,len,side){
      const n=z/(len*.5);
      if(side===0)return [.139*n*n+.145*n,0,z];
      return [side*(.330+.550*Math.abs(n)**1.14)+.073*n,0,z];
    }
    function profile(z,L){
      const p=Math.abs(z)/(L*.5),end=clamp((1.0-p)/.164,0,1);
      return (.294-(Math.exp(-p*p*95)*.084))*(.125+.875*Math.sqrt(end));
    }
    const tubeNodes={};
    function chromatidMesh(L,side){
      const key=L+':'+side;
      if(tubeNodes[key])return tubeNodes[key];
      const N=42,H=18, positions=[],uv=[],indices=[];
      for(let i=0;i<=N;i++){
        const z=L*(i/N-.5),centre=branchCentroid(z,L,side),r=profile(z,L);
        for(let j=0;j<=H;j++){
          const k=j/H*TAU;positions.push(centre[0]+r*Math.cos(k),centre[1]+r*Math.sin(k),z);
          uv.push(j/H,i/N);
        }
        if(i<N)for(let j=0;j<H;j++){
          const a=i*(H+1)+j,b=a+1,c=a+H+1,d=c+1;
          indices.push(a,d,c,a,b,d);
        }
      }
      for(const end of [0,N]){
        const p=positions.length/3,z=L*(end/N-.5),c=branchCentroid(z,L,side);
        positions.push(...c);uv.push(.5,end?1:0);
        for(let j=0;j<H;j++){
          const a=end*(H+1)+j,b=a+1;
          if(end)indices.push(p,a,b);else indices.push(p,b,a);
        }
      }
      const q=keep(new T.BufferGeometry());q.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      q.setAttribute('uv',new T.Float32BufferAttribute(uv,2));// Keep the split UVs at U=0/1, but shade both copies as one
      // physical point on the continuous practice rod. Use face areas
      // from both sides, including the two end caps; restore render indices.
      const stride=H+1,capStart=(N+1)*stride;
      q.setIndex(indices.map(k=>k<capStart&&k%stride===H?k-H:k));
      q.computeVertexNormals();
      const normals=q.getAttribute('normal');
      for(let i=0;i<=N;i++){
        const a=i*stride,b=a+H;
        normals.setXYZ(b,normals.getX(a),normals.getY(a),normals.getZ(a));
      }
      q.setIndex(indices);
      tubeNodes[key]=q;return q;
    }
    const fractionModes={A:'circle',B:'diamond'},badgeMaps={};
    function badgeArt(key){
      if(!badgeMaps[key]){
        const meta=colors[key[0]];
        badgeMaps[key]=basic('#fff',{transparent:true,alphaTest:.22,map:image(192,154,(c,w,h)=>{
          text(c,key,w*.5,h*.51,key.length>1?130:146,meta.pale,w*.85,mono);
        })});
      }
      return badgeMaps[key];
    }
    const tokenNodes=new Map(),joinNodes=new Map();
    function token(u,side=0){
      const key=u.id+'|'+u.copies;
      let unit=tokenNodes.get(key);
      if(!unit){
        const node=g(library,'chromosome-'+u.id);
        node.userData={kind:'token',id:u.id,armLength:pairs[u.pair-1],originSign:fractionModes[u.origin]};
        unit={node,active:null,variants:new Map()};tokenNodes.set(key,unit);
      }
      if(!unit.variants.has(side))unit.variants.set(side,kit(u,side));
      const variant=unit.variants.get(side);
      if(unit.active!==side){
        unit.node.clear();unit.node.add(...variant.children);unit.active=side;
      }
      return {node:unit.node,...variant};
    }
    function kit(u,side){
      const p=colors[u.origin],len=pairs[u.pair-1],n=new T.Group(),
        mm=u.copies===2?[-1,1]:[side],parts=[];
      let ownCentromere=null;
      for(const [i,arm] of mm.entries()){
        const a=mesh(n,chromatidMesh(len,arm),p.skin);a.name='chromatid-rod-'+(i+1);
        a.userData={armLength:len,ordinal:i+1,tactileBands:u.pair,materialShape:'rounded-rod'};
        parts.push(a);
        // Same homolog pair: same shaft length and same repeated rings.
        for(let r=0;r<u.pair;r++){
          const z=len*bandFraction(r),b=branchCentroid(z,len,arm),d=mesh(n,bandGeo,p.stripe,...b);
          d.name='pair-band-'+(i+1)+'-'+(r+1);
          d.scale.setScalar(profile(z,len)/.294);
        }
      }
      if(u.copies===2){
        const join=mesh(n,rod,jointMetal,0,0,0);
        join.scale.set(.243,.988,.243);join.rotation.z=HALF;join.name='centromere-link';
        join.userData={connecting:true,joinsSources:2,notAThirdChromatid:true};
        mesh(n,pinGeo,u.origin==='A'?metal:brass).name='centromere-pin';
      }else{
        ownCentromere=mesh(n,bandGeo,u.origin==='A'?metal:brass,...branchCentroid(0,len,side));
        ownCentromere.scale.setScalar(.72);ownCentromere.name='single-centromere-mark';
        // Do not place another visible/pickable ring over a shared joint.
        ownCentromere.visible=side===0;
      }
      // Joined sisters use staggered side stamps so two large stamps don't
      // obscure the central link or read as an extra short chromatid.
      // Clear the negative chromatid's physical identity rings without
      // putting its origin stamp into the source rail or a nearby piece.
      // Pair one uses the available length of its own arm.
      const firstNegative=side<0&&u.pair===1,
        x=side<0?(firstNegative?-1.15:-1.34):side>0?.986:u.copies===2?1.408:1.252,
        z=side?(firstNegative?-.54:side*.763):.04,y=side?0:.117,shape=fractionModes[u.origin];
      const arm=branchCentroid(z,len,u.copies===2?1:side);
      block(n,Math.abs(x-arm[0]),.083,.130,p.tile,(x+arm[0])*.5,.071,z).name='origin-stamp-short-seat';
      // In a joined pair the stamped spacer straddles the opaque arm/rings.
      // Its two faces must be outside their vertical envelope, not printed through them.
      const height=side?.700:(shape==='diamond'?.218:.214),face=side?.362:.130;
      let tile;
      if(shape==='diamond'){
        tile=block(n,1.033,height,1.033,p.tile,x,y,z);tile.rotation.y=PI*.25;
      }else{
        tile=mesh(n,rod,p.tile,x,y,z);tile.scale.set(.724,height,.724);
      }
      tile.name='origin-glyph-noncolor';
      const l=badgeArt(u.origin+(u.sister||'')),tag0=plate(n,1.242,.914,l,x,y+face,z);
      tag0.rotation.x=-HALF;tag0.name='origin-piece-label';
      const rear=plate(n,1.242,.914,l,x,y-face,z);rear.rotation.x=HALF;rear.name='origin-piece-label-under';
      const notch=dip(n,outlineGeo,p.stripe,x,side?y+height*.5-.033:y,z);
      notch.scale.set(.712,.712,.712);notch.visible=shape==='circle';
      const highlight=dip(n,outlineGeo,basic('#ca9348',{transparent:true,opacity:.92,depthWrite:false}),side*.45,-.212,0);
      highlight.scale.set(side?.44:1.24,len*.575,1);highlight.visible=false;highlight.name='piece-selection-ring';
      // At the joined stage each branch can be hit independently, well
      // away from the shared seat. Selection alone does not detach it.
      const grab=side?new T.Vector3(...branchCentroid(len*.28,len,side)):null;
      // The staging mat is a real board, not a cell. Rest each whole
      // puzzle piece on it using the solid's lowest surface (ignore ink
      // and the selection ring). Both joined halves share one height.
      const minY=n.children.filter(o=>o.isMesh&&o.visible&&!o.material.transparent).reduce((bottom,o)=>{
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
        o.updateMatrix();
        return Math.min(bottom,o.geometry.boundingBox.clone().applyMatrix4(o.matrix).min.y);
      },Infinity);
      return {children:n.children.slice(),parts,highlight,grab,ownCentromere,seatY:trayTop-minY};
    }
    function link(u,loc,x,y,z,both){
      let n=joinNodes.get(u.parentId);
      if(!n){
        n=g(joints,'pending-centromere-'+u.parentId);n.userData.isPendingCentromere=true;
        const mat=u.origin==='A'?metal:brass,m=mesh(n,rod,jointMetal,0,0,0);
        m.name='pending-link-body';m.scale.set(.243,.988,.243);m.rotation.z=HALF;
        mesh(n,pinGeo,mat).name='pending-link-pin';
        joinNodes.set(u.parentId,n);
      }
      n.visible=true;n.position.set(x,y,z);n.rotation.y=u.pair%2?.044:-.06;
      n.userData={isPendingCentromere:true,id:u.parentId,home:loc,sisterIds:both.map(t=>t.id)};
    }

    let dead=false,w=1,h=1,px=0,drawn=false,current=null,haveStable=false;
    const shown=new Map(),targetEntries=new Map(),boxes=[],forward=new T.Vector3(),pt=new T.Vector3(),shift=new T.Vector3(),slotCenter=new T.Vector3(),ray=new T.Raycaster(),ndc=new T.Vector2();
    const aim=[0,.3,0];
    let lastSelect,dropCue=null,presented=null;
    function retireFrame(){drawn=false;presented=null;return false;}
    function surface(){
      if(dead||canvas.hidden||root.document?.hidden||root.document?.visibilityState==='hidden'||renderer.domElement!==canvas)return null;
      try{
        const gl=renderer.getContext?.(),r=canvas.getBoundingClientRect?.(),stats=renderer.info?.render;
        if(!gl||gl.isContextLost?.()||![r?.width,r?.height,canvas.clientWidth,canvas.clientHeight,canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight].every(x=>Number.isFinite(x)&&x>0)||
           !Number.isSafeInteger(stats?.frame))return null;
        return {gl,size:[r.width,r.height,canvas.clientWidth,canvas.clientHeight,canvas.width,canvas.height,gl.drawingBufferWidth,gl.drawingBufferHeight],frame:stats.frame,triangles:stats.triangles};
      }catch(_){return null;}
    }
    const sameSurface=(a,b)=>!!a&&!!b&&a.gl===b.gl&&a.size.every((x,i)=>x===b.size[i]);
    function hasPresentedFrame(){
      const s=drawn&&surface(),p=presented;
      // A scrolled but equally sized canvas still shows the same local
      // image. The controller separately retains the exact press bounds.
      if(!p||!sameSurface(s,p.surface)||s.frame!==p.surface.frame||!(s.triangles>0)||
         p.model!==current||p.stable!==haveStable||!p.world.equals(cam.matrixWorld)||!p.lens.equals(cam.projectionMatrix))return retireFrame();
      return true;
    }
    function submitFrame(){
      retireFrame();
      const before=surface(),model=current,stable=haveStable;
      if(!before||!model)return false;
      cam.updateMatrixWorld(true);const world=cam.matrixWorld.clone(),lens=cam.projectionMatrix.clone();
      try{renderer.render(scene,cam);}catch(_){return false;}
      const after=surface();
      if(!sameSurface(before,after)||!(after.frame>before.frame&&after.triangles>0)||model!==current||stable!==haveStable||!world.equals(cam.matrixWorld)||!lens.equals(cam.projectionMatrix))return false;
      presented={surface:after,model,stable,world,lens};drawn=true;return true;
    }
    function clearDropCue(){
      if(dropCue){dropCue.rim.material=dropCue.prior;dropCue=null;}
    }
    function previewDrop(id,allowed,source=false){
      if(dead)return false;
      if(!hasPresentedFrame()){
        // Cancellation still removes the transient material even though
        // a lost scene must not claim a fresh submitted image.
        if(id==null)clearDropCue();
        return false;
      }
      const rim=allowed===true||allowed===false?(source&&stripNodes[id]?.node.visible?stripNodes[id].lip:!source&&targetEntries.has(id)?cellNodes[id].rim:null):null;
      if(rim===null&&!dropCue||rim&&dropCue?.rim===rim&&dropCue.allowed===allowed)return true;
      // Colour the exact existing rim; the cell, piece, shared collar and
      // stable counts remain where they were until a lawful drop.
      clearDropCue();
      if(rim){const prior=rim.material;rim.material=allowed?dropGood:dropBlocked;dropCue={rim,allowed,prior};}
      return submitFrame();
    }
    function recompose(model,stable,selection){
      if(model!==current||stable!==haveStable){
        clearDropCue();
        const f=tracks(model,stable);
        current=model;haveStable=stable;
        boxes.length=0;shown.clear();targetEntries.clear();
        for(const n of Object.values(cellNodes))n.node.visible=false;
        for(const q of Object.values(stripNodes))q.node.visible=false;
        for(const q of tokenNodes.values())q.node.visible=false;
        for(const n of joinNodes.values())n.visible=false;
        const map=new Map();
        for(const q of f.cells){
          const slot=cellNodes[q.id];slot.node.visible=true;slot.node.position.set(q.x,0,q.z);
          slot.pickDisk.visible=q.pick===true;
          slot.node.userData={id:q.id,isCell:true,activeTarget:q.pick===true,
            unitIds:f.units.filter(u=>u.location===q.id).map(u=>u.id)};
          if(q.pick===true)targetEntries.set(q.id,slot.pickDisk);
          boxes.push({x:q.x,z:q.z,rx:R+.205,rz:R+.205,region:q.id});map.set(q.id,q);
        }
        for(const q of f.pending){
          const slot=stripNodes[q.id];slot.node.visible=true;slot.node.position.set(q.x,0,q.z);
          slot.node.userData={id:q.id,isCell:false,unitIds:f.units.filter(u=>u.location===q.id).map(u=>u.id)};
          boxes.push({x:q.x,z:q.z,rx:pendingHalfWidth(q.id)+.415,rz:5.20,source:q.id,region:q.id});map.set(q.id,q);
        }
        for(const [id,s] of map){
          // Pending pieces in either round rest on their own physical
          // staging mat. A destination cell retains its teaching position.
          const local=f.units.filter(u=>u.location===id),onTray=f.pending.some(q=>q.id===id);
          for(let pair=1;pair<=model.n;pair++){
            const same=local.filter(q=>q.pair===pair).sort((a,b)=>a.origin.localeCompare(b.origin)||(a.sister||0)-(b.sister||0));
            const cx=(pair-(model.n+1)*.5)*3.10-.33;
            const connected=model.phase==='division-ii'&&!stable&&same.length===2&&
              same[0].parentId===same[1].parentId&&same.every(u=>!u.target&&u.source===id&&u.sister);
            // Removing a sister releases the shared collar, not the piece
            // still on the board. Its original staggered stamp stays clear
            // of neighboring seats; only a placed piece uses the cell kit.
            const loneSource=model.phase==='division-ii'&&!stable&&same.length===1&&same[0].source===id&&same[0].sister;
            const row=-.55;
            const joinedY=connected?Math.max(...same.map(u=>token(u,u.sister===1?-1:1).seatY)):cellPieceY;
            if(connected)link(same[0],id,s.x+cx,joinedY,s.z+row,same);
            for(const [index,u] of same.entries()){
              const {node,parts,highlight,grab,ownCentromere,seatY}=token(u,connected||loneSource?(u.sister===1?-1:1):0),
                z=connected||same.length===1?row:(index-(same.length-1)*.5)*4.52-.16;
              if(ownCentromere)ownCentromere.visible=!connected;
              node.visible=true;node.position.set(s.x+cx,onTray?(connected?joinedY:seatY):cellPieceY,s.z+z);node.rotation.y=(pair%2?.044:-.06);
              node.userData={...node.userData,modelKind:u.kind,origin:u.origin,pair,copies:u.copies,sister:u.sister,
                source:u.source,location:u.location,jointParent:connected?u.parentId:null,interactive:u.interactive===true,stable:u.stable===true,coreUnitIds:u.fromUnitIds??[u.id]};
              for(const p of parts)p.userData.chromosomeId=u.id;
              shown.set(u.id,{node,highlight,grab});highlight.visible=selection===u.id&&u.interactive;
            }
          }
        }
        scene.userData={phase:model.phase,n:model.n,stableView:f.stable,realMicroscopy:false,animatedDivision:false,
          visibleCells:f.cells.map(x=>x.id),pendingIsNotACell:true,visibleUnits:f.units.length};
        lastSelect=selection;
      }else if(selection!==lastSelect){
        for(const [id,{node,highlight}] of shown)highlight.visible=id===selection&&node.userData.interactive;
        lastSelect=selection;
      }
    }
    function fit(o){
      const s=o.camera??{},aspect=w/h,
        closeSource=w<480&&o.inspection===true&&current?.phase==='division-i'&&current.n===3
          ?boxes.find(b=>b.source==='center'):null,
        closeSelected=w<480&&current?.n===3&&!haveStable&&(
          current.phase==='division-i'&&(o.inspectionTarget==='left'||o.inspectionTarget==='right')||
          current.phase==='division-ii'&&typeof o.inspectionTarget==='string')
          ?boxes.find(b=>b.region===o.inspectionTarget):null,
        near=closeSource||closeSelected,
        framed=near?[near]:boxes;
      if(o.view==='front'||o.view==='side'){cam.position.set(0,63,0);cam.up.set(0,0,-1);}
      else{
        const p=O.pose({azimuth:finite(s.azimuth,defaults.azimuth),elevation:finite(s.elevation,defaults.elevation)},aim,63);
        cam.position.set(...p.position);cam.up.set(...p.up);
      }
      cam.lookAt(...aim);cam.updateMatrixWorld(true);
      const m=cam.matrixWorldInverse.elements;
      let L=Infinity,U=-Infinity,R=-Infinity,B=Infinity;
      for(const o of framed)for(const x of [o.x-o.rx,o.x+o.rx])
        for(const y of [-.27,1.50])for(const z of [o.z-o.rz,o.z+o.rz]){
          const X=m[0]*x+m[4]*y+m[8]*z+m[12],Y=m[1]*x+m[5]*y+m[9]*z+m[13];
          L=Math.min(L,X);R=Math.max(R,X);U=Math.max(U,Y);B=Math.min(B,Y);
        }
      const x=(L+R)*.5,y=(B+U)*.5;
      shift.set(m[0]*x+m[1]*y,m[4]*x+m[5]*y,m[8]*x+m[9]*y);cam.position.add(shift);
      cam.updateMatrixWorld(true);cam.getWorldDirection(forward);
      for(const q of Object.values(cellNodes))q.shadow.visible=forward.y<-.035;
      const zoom=clamp(finite(s.zoom,1),.73,2.6),
        F=Math.max((R-L)*.5/aspect+1.24/aspect,(U-B)*.5+1.26,4.5),
        safe=Math.max((R-L)*.5/aspect+.20/aspect,(U-B)*.5+.42,4.2),
        H=!near&&s.allowCrop===true?F/zoom:Math.max(safe,F/zoom);
      cam.top=H;cam.bottom=-H;cam.left=-H*aspect;cam.right=H*aspect;cam.updateProjectionMatrix();
    }
    function render(o={}){
      const q=o.model??(o.state?.ok?o.state:root.MeiosisCore?.model(o.state));
      if(dead||q?.ok!==true||!Array.isArray(q.units)||!Array.isArray(q.targets)||!Array.isArray(q.stableCells))return retireFrame();
      const W=canvas.clientWidth||canvas.parentElement?.clientWidth||canvas.width||1,
        H=canvas.clientHeight||canvas.parentElement?.clientHeight||canvas.height||1,p=Math.min(root.devicePixelRatio||1,W>=840?1.45:1.65);
      if(W!==w||H!==h||p!==px){w=W;h=H;px=p;renderer.setPixelRatio(p);renderer.setSize(w,h,false);}
      recompose(q,o.showStable===true,typeof o.selected==='string'?o.selected:o.selected?.id);
      fit(o);return submitFrame();
    }
    function project(o,local){
      if(!o||!hasPresentedFrame()||!o.visible)return null;
      if(local)pt.copy(local).applyMatrix4(o.matrixWorld);else o.getWorldPosition(pt);
      pt.project(cam);return{x:(pt.x+1)*w*.5,y:(1-pt.y)*h*.5};
    }
    function projectToken(id){const n=shown.get(id);return project(n?.node,n?.grab);}

    function projectSlot(id){return project(cellNodes[id]?.node.visible?cellNodes[id]?.node:null);}
    function visible(o){for(let t=o;t;t=t.parent)if(!t.visible)return false;return true;}
    function classify(o){
      for(let t=o;t;t=t.parent){
        if(t.userData.isPendingCentromere)return {kind:'connection'};
        if(t.userData.kind==='token')return t.userData.interactive?{kind:'token',id:t.userData.id}:null;
        if(t.userData.kind==='slot')return{kind:'slot',id:t.userData.id};
      }
      return null;
    }
    function intersect(clientX,clientY,r,prefer,returning=null){
      ndc.set((clientX-r.left)*2/r.width-1,1-(clientY-r.top)*2/r.height);
      ray.setFromCamera(ndc,cam);
      const hits=ray.intersectObject(rig,true).filter(h=>visible(h.object)&&h.object.userData.kind!=='slot');
      // The exact circular face is one plane. Intersect it analytically,
      // so a client→NDC round trip cannot miss at a fan-triangle seam
      // (including the common center vertex). No extra area is granted.
      const {origin,direction}=ray.ray;
      if(Math.abs(direction.y)>1e-8)for(const disk of targetEntries.values()){
        disk.getWorldPosition(slotCenter);
        const distance=(slotCenter.y-origin.y)/direction.y;
        const dx=origin.x+distance*direction.x-slotCenter.x,dz=origin.z+distance*direction.z-slotCenter.z;
        if(distance>=0&&dx*dx+dz*dz<=cellDisk.parameters.radius**2+1e-9)
          hits.push({distance,object:disk});
      }
      hits.sort((a,b)=>a.distance-b.distance);
      let slot=null;
      for(const {object,face} of hits){
        // A return lands on the exposed upper face of the original acrylic staging board.
        // No full-tray proxy: a token, solid plaque or shared collar in front still intercepts it.
        if(returning&&direction.y< -1e-7&&face?.normal.y>.999){
          const trayId=object.parent?.userData.id;if(stripNodes[trayId]?.board===object)return {kind:'return-tray',id:trayId};
        }
        const id=classify(object);
        if(id?.kind==='slot'){if(!slot)slot=id;if(prefer==='slot')return id;continue;}
        // A direct ray to the shared, non-pickable joint must not fall
        // through to the nearest arm, or through it to a hidden cell.
        if(id?.kind==='connection')return prefer==='slot'?slot:id;
        if(!object.material.transparent){
          if(id?.kind==='token'&&prefer!=='slot')return id;
          // A token can be dropped within its own cell; an opaque unrelated
          // fixture cannot nominate a back cell through itself.
          if(id?.kind==='token'&&prefer==='slot'){
            const loc=shown.get(id.id)?.node.userData.location;
            if(targetEntries.has(loc))return{kind:'slot',id:loc};
            return slot;
          }
          if(!id){
            // Do not turn an opaque source plaque/key into a chromosome
            // handle via the nearby pickup tolerance. The transparent
            // tray is still inspectable; use the same cell rule in both rounds.
            const fixture=object.parent?.userData;
            if(prefer==='token'&&(fixture?.isCell===false||
                fixture?.activeTarget===true))
              return {kind:'masked-by-fitting',slot};
            return slot;
          }
        }
      }
      return slot;
    }
    function pick(clientX,clientY,o={}){
      if(!hasPresentedFrame()||!current)return null;
      const r=canvas.getBoundingClientRect?.(),prefer=o.prefer==='slot'?'slot':'token';
      if(!r?.width||!r?.height||clientX<r.left||clientX>r.left+r.width||clientY<r.top||clientY>r.top+r.height||
          !Number.isFinite(clientX)||!Number.isFinite(clientY))return null;
      const returning=prefer==='slot'&&!haveStable&&typeof o.returning==='string'&&current.units.find(u=>u.id===o.returning&&u.interactive&&u.target!==null);
      const k=intersect(clientX,clientY,r,prefer,returning);
      if(k?.kind==='connection')return null;
      if(k?.kind==='masked-by-fitting')return k.slot;
      if(k?.kind==='token'||prefer==='slot')return k;
      // A teacher who has picked an unplaced piece can tap an exposed
      // real destination face. Keep direct solid-piece hits above, but
      // never let a nearby placed piece's pickup tolerance steal that tap.
      if(k?.kind==='slot'&&typeof o.destinationFor==='string'&&
        current.units.some(u=>u.id===o.destinationFor&&u.interactive===true&&u.target===null))return k;
      const candidates=[];
      for(const [id,{node}] of shown){
        if(!node.userData.interactive)continue;
        const q=projectToken(id),x=r.left+q.x*r.width/w,y=r.top+q.y*r.height/h,d=Math.hypot(x-clientX,y-clientY);
        if(d<=15)candidates.push({id,x,y,d,joint:node.userData.jointParent});
      }
      candidates.sort((a,b)=>a.d-b.d);
      const [near,next]=candidates;
      // In the gap near a connected joint, do not silently choose the
      // wrong sister just because two pickup tolerance rings overlap.
      if(near?.joint&&near.joint===next?.joint&&next.d-near.d<1.35)return k;
      for(const c of candidates){
        const j=intersect(c.x,c.y,r,'token');
        if(j?.kind==='token'&&j.id===c.id)return j;
      }
      return k;
    }
    function destroy(){
      if(dead)return;dead=true;assets.forEach(a=>a.dispose());assets.clear();scene.clear();renderer.dispose();
      if(canvas.style)canvas.style.background=previous??'';
    }
    return Object.freeze({render,pick,projectToken,projectSlot,previewDrop,hasPresentedFrame,invalidatePresentation:retireFrame,destroy});
  }
  return Object.freeze({create,defaults});
});
