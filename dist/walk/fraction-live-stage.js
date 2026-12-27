/* Real magnetic fraction strips for the installed math table. Every X
 * dimension is the same 72mm teaching unit; layer rows distinguish overlap
 * counterexamples without allowing solid bodies to occupy the same volume. */
(function(g){'use strict';
const U=.072,X=-.57,W=1.36,H=1.15,ROW=.054,PIECE_H=.044,PIECE_D=.016,BOARD_D=.03,FRONT=-.105;
const palette=['#f3c96b','#ed9878','#77cfbc','#97b6e1','#cbb4e2','#cfdb86'];
// Keep surviving IDs in their own paint wells. The flat board uses this
// same rule; a seventh strip is the first one that needs to share a dye.
function syncPaintSlots(pieces,slots){
 const present=new Set(pieces.map(p=>p.id)),counts=palette.map(()=>0);
 for(const [id,slot] of slots){if(present.has(id))counts[slot]++;else slots.delete(id);}
 for(const [index,p] of pieces.entries())if(!slots.has(p.id)){
   const preferred=index%palette.length;let slot=preferred;
   for(let d=1;d<palette.length;d++){const next=(preferred+d)%palette.length;if(counts[next]<counts[slot])slot=next;}
   slots.set(p.id,slot);counts[slot]++;
 }
}
const rails=['a','b'];
function layout(board){
 if(!board||![board.a,board.b].every(n=>Number.isSafeInteger(n)&&n>=2&&n<=16)||
    !Array.isArray(board.pieces)||board.pieces.length>12)return null;
 const valid=p=>p&&typeof p.id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(p.id)&&Number.isSafeInteger(p.length)&&p.length>=1&&p.length<=16&&
  (p.track==='bank'?p.start===null:rails.includes(p.track)&&Number.isSafeInteger(p.start)&&p.start>=0&&p.start+p.length<=board[p.track]);
 if(!board.pieces.every(valid)||new Set(board.pieces.map(p=>p.id)).size!==board.pieces.length)return null;
 const layers=Object.create(null);
 for(const k of rails){
  const rows=[];
  for(const p of board.pieces.filter(v=>v.track===k)){
   let r=rows.find(a=>a.every(q=>p.start+p.length<=q.start||q.start+q.length<=p.start));
   if(!r){r=[];rows.push(r);}r.push(p);
  }
  layers[k]=rows.length?rows:[[]];
 }
 const bank=[];
 for(const p of board.pieces.filter(v=>v.track==='bank')){
  let r=bank.find(q=>q.end+p.length*U+(q.pieces.length?.024:0)<=16*U+1e-9);
  if(!r){r={end:0,pieces:[]};bank.push(r);}
  const left=r.end+(r.pieces.length?.024:0);r.pieces.push({...p,bankX:left});r.end=left+p.length*U;
 }
 layers.bank=bank.length?bank.map(r=>r.pieces):[[]];
 const height=Object.values(layers).reduce((n,r)=>n+.096+ROW*r.length,0);
 if(height>H-.02+1e-9)return null;
 const zones=Object.create(null),pieces=Object.create(null);let at=height/2;
 for(const k of ['a','b','bank']){
   const rows=layers[k],n=k==='bank'?16:board[k];
   zones[k]=Object.freeze({track:k,whole:n,top:at,bottom:at-.096-ROW*rows.length,
     headerY:at-.026,proofY:at-.055,firstY:at-.105,rows:rows.length,left:X,right:X+n*U});
   for(const [i,row] of rows.entries())for(const p of row){
     const left=X+(k==='bank'?p.bankX:p.start*U),y=at-.105-ROW*i;
     pieces[p.id]=Object.freeze({id:p.id,left,right:left+p.length*U,y,track:k,row:i,length:p.length,start:p.start});
   }
   at=zones[k].bottom;
 }
 return Object.freeze({unit:U,width:W,height,boardHeight:H,zones:Object.freeze(zones),pieces:Object.freeze(pieces)});
}
function build(T,tableRoot,{core,paintSlotFor=null,makeCanvas=()=>g.document.createElement('canvas')}={}){
 if(!T?.Box3||!tableRoot?.isObject3D||!core?.move)return null;
 const top=tableRoot.getObjectByName('matte wood stage top');
 if(!top?.isMesh||!top.geometry)return null;
 tableRoot.updateWorldMatrix(true,true);top.geometry.computeBoundingBox();
 const tb=top.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().copy(tableRoot.matrixWorld).invert().multiply(top.matrixWorld));
 if(tb.min.x>-.68||tb.max.x<.68||tb.min.z>-.270||tb.max.z<.04)return null;
 const y0=tb.max.y,by=y0+.04+H/2,zBack=FRONT-BOARD_D,ymax=by+H/2,active=new T.Group();
 active.name='real mathematical fraction strip board';active.visible=false;tableRoot.add(active);
 const stationAnchor=new T.Object3D();stationAnchor.name='fraction strip teacher view anchor';stationAnchor.position.set(0,by,FRONT);active.add(stationAnchor);
 const solids=new Set(),materials=new Set(),geometries=new Set(),textures=new Set(),inkCache=new Map(),pieceMap=new Map(),colorMap=new Map();
 const geom=q=>(geometries.add(q),q),mat=q=>(materials.add(q),q),m=(color,roughness=.65,metalness=.02)=>mat(new T.MeshStandardMaterial({color,roughness,metalness}));
 const boardM=m('#e4ebe3',.79),metal=m('#60766e',.48,.34),edge=m('#859a92',.43,.32),
   footM=m('#43564f',.72),rulerM=m('#a7c9b1',.66),rulerEdge=m('#476a5a',.57),
   gapM=m('#d3ded3',.81),coveredM=m('#7db59a',.62),overM=m('#c98661',.59),
   screws=m('#b5c1b7',.38,.56),guideM=mat(new T.MeshBasicMaterial({color:'#a5b8aa',depthWrite:false})),ghostM=mat(new T.MeshBasicMaterial({color:'#b9deba',transparent:true,opacity:.55,depthWrite:false,side:T.DoubleSide}));
 function rounded(w,h,d,r=.004,bevel=.0015){
   bevel=Math.min(bevel,w/8,h/8,d/4);const a=w/2-bevel,b=h/2-bevel,k=Math.max(0,Math.min(r-bevel,a*.8,b*.8));
   const s=new T.Shape();s.moveTo(-a+k,-b);s.lineTo(a-k,-b);s.quadraticCurveTo(a,-b,a,-b+k);
   s.lineTo(a,b-k);s.quadraticCurveTo(a,b,a-k,b);s.lineTo(-a+k,b);s.quadraticCurveTo(-a,b,-a,b-k);
   s.lineTo(-a,-b+k);s.quadraticCurveTo(-a,-b,-a+k,-b);s.closePath();
   const q=new T.ExtrudeGeometry(s,{depth:d-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:5,steps:1});
   q.translate(0,0,-d/2+bevel);q.computeBoundingBox();return geom(q);
 }
 function mesh(parent,name,q,s,x=0,y=0,z=0,solid=true){
   const o=new T.Mesh(q,s);o.name=name;o.position.set(x,y,z);o.userData.keepInstanceTransform=true;o.receiveShadow=solid;o.castShadow=solid;
   parent.add(o);if(solid)solids.add(o);return o;
 }
 function box(parent,name,w,h,d,s,x,y,z){return mesh(parent,name,geom(new T.BoxGeometry(w,h,d)),s,x,y,z);}
 function rod(parent,name,a,b,r,s){const d=b.clone().sub(a),o=mesh(parent,name,geom(new T.CylinderGeometry(r,r,d.length(),16)),s,...a.clone().lerp(b,.5).toArray());o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;}
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const backing=mesh(active,'fraction solid magnetic backboard',rounded(W,H,BOARD_D,.009,.0015),boardM,0,by,FRONT-BOARD_D/2);
 // The outer trim is outside every legal bar, with a literal contact plane.
 for(const s of [-1,1])box(active,'fraction side aluminum trim',.011,H-.023,.012,edge,s*(W/2-.0055),by,FRONT+.006);
 for(const s of [-1,1])box(active,'fraction horizontal aluminum trim',W,.011,.012,edge,0,by+s*(H/2-.0055),FRONT+.006);
 const feet=[],posts=[],braces=[];
 for(const x of [-.54,.54]){
   const foot=mesh(active,'fraction real seated footplate',rounded(.15,.25,.018,.009,.0018),footM,x,y0+.009,-.145);
   foot.rotation.x=Math.PI/2;feet.push(foot);
   const post=box(active,'fraction grounded support post',.043,ymax-y0-.018,.065,metal,x,(ymax+y0+.018)/2,zBack-.0325);posts.push(post);
   braces.push(rod(active,'fraction diagonal rear brace',V(x,y0+.018,-.238),V(x,y0+.38,zBack-.031),.011,metal));
   for(const z of [-.222,-.068]){
     const bolt=mesh(active,'fraction footplate fastening head',geom(new T.CylinderGeometry(.009,.01,.005,8)),screws,x,y0+.0205,z);
     bolt.rotation.y=Math.PI/8;
   }
 }
 const hardware=new T.Group();hardware.name='fraction whole rulers and occupancy ribbons';active.add(hardware);
 const bars=new T.Group();bars.name='actual movable colored fraction strips';active.add(bars);
 const preview=new T.Group();preview.name='uncommitted fraction placement';preview.visible=false;active.add(preview);
 let current=null,lastBoard=null,lastLayout=null,lastEpoch=null,ghost=null,previewId=null;
 function darkInk(text,{maxWidth=238,maxHeight=112,cache=true,textureWidth=256}={}){
   const key=[text,maxWidth,maxHeight].join('|')+(textureWidth===256?'':'|'+textureWidth);
   if(cache&&inkCache.has(key))return inkCache.get(key);
   const cv=makeCanvas();cv.width=textureWidth;cv.height=128;const ctx=cv.getContext?.('2d');if(!ctx)return null;
   ctx.clearRect(0,0,textureWidth,128);ctx.fillStyle='#203b33';ctx.font='700 128px system-ui,sans-serif';ctx.textAlign='left';ctx.textBaseline='alphabetic';
   const t=ctx.measureText(text),h=t.actualBoundingBoxAscent+t.actualBoundingBoxDescent,w=t.actualBoundingBoxLeft+t.actualBoundingBoxRight;
   if(Number.isFinite(h)&&h>0&&Number.isFinite(w)&&w>0){const s=Math.min(maxHeight/h,maxWidth/w);ctx.save();ctx.translate(textureWidth/2,64);ctx.scale(s,s);ctx.fillText(text,-(t.actualBoundingBoxRight-t.actualBoundingBoxLeft)/2,(t.actualBoundingBoxAscent-t.actualBoundingBoxDescent)/2);ctx.restore();}
   else{ctx.font='700 90px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,textureWidth/2,64);}
   const tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;textures.add(tx);
   const result=mat(new T.MeshBasicMaterial({map:tx,transparent:true,alphaTest:.35,depthWrite:false}));
   if(cache)inkCache.set(key,result);return result;
 }
 function print(parent,name,text,w,h,x,y,z,options){
   const cm=darkInk(text,options);
   if(!cm)return null;
   return mesh(parent,name,geom(new T.PlaneGeometry(w,h)),cm,x,y,z,false);
 }
 function disposeGeometry(o){o.traverse?.(p=>{if(p.isMesh){solids.delete(p);if(geometries.has(p.geometry)){p.geometry.dispose();geometries.delete(p.geometry);}}});o.removeFromParent();}
 function clearHardware(){for(const o of [...hardware.children])disposeGeometry(o);}
 function clearPreview(){preview.visible=false;previewId=null;}
 function paintSlot(id){
   // Standalone may have spent many edits in flat mode; that real board
   // owns its paint ledger. In the walk-through hall the table owns it.
   const n=paintSlotFor?.(id);
   return Number.isInteger(n)&&n>=0&&n<palette.length?n:colorMap.get(id);
 }
 function makePiece(p,slot){
   const group=new T.Group();group.name='fraction strip '+p.id;bars.add(group);
   const paint=m(palette[slot],.55),body=mesh(group,'actual fraction strip body '+p.id,rounded(p.length*U,PIECE_H,PIECE_D,.0036,.0013),paint,0,0,0);
   body.userData.fractionPiece=p.id;
   // Keep every actual strip identifiable even when the palette repeats.
   // On the one-cell face the unchanged length ink is shifted to the
   // right, leaving a distinct left ID area; both real ink footprints
   // remain on the flat face. Longer bars retain their exact old marks.
   const single=p.length===1;
   // A long strip's same printed length uses more of its real flat face.
   const long=p.length>=13;
   const ink=print(group,'actual strip length ink '+p.id,String(p.length),Math.min(.064,p.length*U-.007),long?.0412:.041,single?.014:0,0,PIECE_D/2+.00015,long?{maxHeight:126}:undefined);
   // A full-length observation must distinguish repeated-color long bars.
   // Enlarge only their existing serial ink inside its original left zone.
   // Keep the central mathematical length and every physical strip edge.
   const idInk=print(group,'actual strip id ink '+p.id,p.id.toUpperCase(),long?.100:single?.034:.047,long?.0412:.019,
     long?-p.length*U/2+.057:single?-.017:-p.length*U/2+.029,long||single?0:-.003,PIECE_D/2+.00015,
     long?{maxWidth:370,maxHeight:126,textureWidth:384,cache:false}:{maxWidth:224,maxHeight:102,cache:false});
   return {group,body,ink,idInk,paint,slot,length:p.length};
 }
 function disposePiece(entry){
   disposeGeometry(entry.group);entry.paint.dispose();materials.delete(entry.paint);
   const idM=entry.idInk?.material;if(idM){materials.delete(idM);if(idM.map){textures.delete(idM.map);idM.map.dispose();}idM.dispose();}
 }
 function updateHardware(st,lay,analysis){
   clearHardware();
   for(const k of ['a','b','bank']){
     const z=lay.zones[k],cy=by+z.headerY,fieldTop=by+z.top-.075,fieldBottom=by+z.bottom+.013,fh=fieldTop-fieldBottom,fw=z.right-z.left;
     // Printed mounting guides are actual surface ink, not solid objects
     // that would penetrate or create an invisible extra hit target.
     const line=(name,w,h,x,y)=>mesh(hardware,name,geom(new T.PlaneGeometry(w,h)),guideM,x,y,FRONT+.00009,false);
     line('printed track '+k+' upper edge',fw,.0015,(z.left+z.right)/2,fieldTop);
     line('printed track '+k+' lower edge',fw,.0015,(z.left+z.right)/2,fieldBottom);
     for(let i=0;i<=z.whole;i++)if(k!=='bank'||i===0||i===z.whole)
       line('printed track '+k+' grid '+i,.0013,fh,z.left+i*U,(fieldTop+fieldBottom)/2);
     if(k==='bank'){
       print(hardware,'physical material tray label','BANK',.15,.032,X+.075,cy,FRONT+.00015,{maxWidth:236,maxHeight:102});
       // The lower field is a real magnetic materials shelf, not a second
       // whole; its small outline never adds a fraction denominator.
       box(hardware,'material shelf top line',16*U,.002,.003,rulerEdge,X+8*U,by+z.proofY,FRONT+.0015);
       continue;
     }
     const n=st[k],r=mesh(hardware,'actual whole ruler '+k,rounded(n*U,.028,.009,.002,.0008),rulerM,X+n*U/2,cy,FRONT+.0045);
     r.userData.whole=n;r.userData.track=k;r.userData.unit=U;
     for(let i=0;i<=n;i++){
       // An etched tick is centered on the exact mathematical gridline.
       // Half strokes at the physical ends do not overhang the segment.
       const dx=i===0?.0006:i===n?-.0006:0,tick=box(hardware,'whole ruler '+k+' tick '+i,i===0||i===n?.0012:.0024,i%2===0||i===n?.021:.014,.0008,rulerEdge,X+i*U+dx,cy,FRONT+.0094);
       tick.userData.gridX=X+i*U;tick.userData.index=i;tick.userData.track=k;
       if(i%2===0||i===n)print(hardware,'whole ruler '+k+' scale ink '+i,String(i),.044,.026,X+i*U,by+z.top+.003,FRONT+.00015);
     }
     print(hardware,'actual whole '+k+' identification',k.toUpperCase(),.056,.042,X-.052,cy,FRONT+.00015);
     for(let i=0;i<n;i++){
       const count=analysis.tracks[k].occupancy[i],s=count===0?gapM:count===1?coveredM:overM;
       const cell=mesh(hardware,'actual occupancy ribbon '+k+' '+i,rounded(U-.002,.012,.005,.0015,.0006),s,X+(i+.5)*U,by+z.proofY,FRONT+.0025);
       cell.userData.track=k;cell.userData.cell=i;cell.userData.count=count;
       if(count>1)print(hardware,'overlap mark '+k+' '+i,'×',.024,.011,X+(i+.5)*U,by+z.proofY,FRONT+.00515,{maxWidth:180,maxHeight:105});
     }
   }
 }
 function update(snapshot){
   const st=snapshot?.board,lay=layout(st),a=lay?core.analyse(st):null;
   if(snapshot?.kind!=='fraction'||!lay||!a?.ok||
      !rails.every(k=>a.tracks?.[k]?.whole===st[k]&&a.tracks[k].occupancy?.length===st[k]))return false;
   if(snapshot!==current)clearPreview();
   if(lastEpoch!==snapshot.epoch){colorMap.clear();for(const p of pieceMap.values())disposePiece(p);pieceMap.clear();lastEpoch=snapshot.epoch;}
   if(lastBoard!==st){
     clearPreview();
     for(const [id,p] of pieceMap)if(!st.pieces.some(q=>q.id===id)){disposePiece(p);pieceMap.delete(id);}
     syncPaintSlots(st.pieces,colorMap);
     for(const p of st.pieces){
       let entry=pieceMap.get(p.id);if(entry&&entry.length!==p.length){disposePiece(entry);pieceMap.delete(p.id);entry=null;}
       const slot=paintSlot(p.id);
       if(!entry){entry=makePiece(p,slot);pieceMap.set(p.id,entry);}
       else if(entry.slot!==slot){entry.paint.color.set(palette[slot]);entry.slot=slot;}
       const q=lay.pieces[p.id];entry.group.position.set((q.left+q.right)/2,by+q.y,FRONT+PIECE_D/2);
       entry.body.userData.track=p.track;entry.body.userData.start=p.start;entry.body.userData.length=p.length;
     }
     updateHardware(st,lay,a);lastBoard=st;lastLayout=lay;
   }
   for(const [id,p] of pieceMap){const chosen=id===snapshot.selection;p.paint.emissive.set(chosen?'#456b46':'#000000');p.paint.emissiveIntensity=chosen?.22:1;}
   current=snapshot;return true;
 }
 function visible(o){for(;o;o=o.parent)if(!o.visible)return false;return true;}
 const ray=new T.Raycaster();
 function rayFor(snapshot,{camera,scene,rect,x,y,occluders=null}={}){
   if(!active.visible||snapshot!==current||!scene?.isScene||!camera?.isPerspectiveCamera||!rect||!(rect.width>0&&rect.height>0)||
      ![rect.left,rect.top,x,y].every(Number.isFinite)||x<rect.left||x>=rect.left+rect.width||y<rect.top||y>=rect.top+rect.height)return null;
   ray.near=camera.near;ray.far=camera.far;ray.setFromCamera({x:2*(x-rect.left)/rect.width-1,y:1-2*(y-rect.top)/rect.height},camera);
   const solid=h=>{const o=h.object,s=Array.isArray(o.material)?o.material[h.face?.materialIndex??0]:o.material;return o.isMesh&&visible(o)&&s?.visible!==false&&!s?.transparent&&s?.depthTest!==false&&s?.depthWrite!==false&&s?.colorWrite!==false;};
   const hit=ray.intersectObject(active,true).find(solid);
   if(!hit||!solids.has(hit.object))return null;
   ray.far=Math.min(camera.far,hit.distance+1e-5);
   if(occluders){
     // Exact original nearby triangles only; an external hit at the
     // target surface is conservatively not unobstructed evidence.
     if(ray.intersectObjects(occluders,false).some(h=>solid(h)&&h.distance<=hit.distance+1e-7))return null;
   }else if(ray.intersectObject(scene,true).find(solid)?.object!==hit.object)return null;
   return hit;
 }
 // The campus batches many distant opaque triangles into a few meshes.
 // Repeating those whole-city raycasts for every visible cell creates a
 // significant pause when the teacher changes a strip. For the whole-proof
 // only, retain exact triangle indices whose world bounding boxes intersect
 // the convex box from the unchanged eye to the physical target board.
 // Nothing is simplified and the ordinary pointer hit path stays unchanged.
 let proofBoxKey='',proofBatchCache=new WeakMap();
 const identity=new T.Matrix4();
 function proofOccluders(frame){
   const roi=new T.Box3().setFromObject(backing,true).expandByPoint(frame.camera.getWorldPosition(V())).expandByScalar(.04);
   const key=[...roi.min.toArray(),...roi.max.toArray()].join('/');
   if(key!==proofBoxKey){proofBoxKey=key;proofBatchCache=new WeakMap();}
   const out=[],tmp=new T.Box3(),a=V(),b=V(),c=V(),matrix=identity;
   frame.scene.traverseVisible(o=>{
     if(!o.isMesh)return;
     for(let p=o;p;p=p.parent)if(p===active)return;
     const mats=Array.isArray(o.material)?o.material:[o.material];
     if(!mats.some(s=>s&&s.visible!==false&&!s.transparent&&s.depthTest!==false&&s.depthWrite!==false&&s.colorWrite!==false))return;
     const g=o.geometry;if(!g)return;
     // Ordinary meshes still use their own original raycast. Only the
     // known immutable, single-material courtyard triangle batches are
     // spatially narrowed. Instanced/morphed/animated meshes stay exact.
     if(!o.isInstancedMesh&&!o.isSkinnedMesh&&!o.morphTargetInfluences){
       const box=g.boundingBox??(g.computeBoundingBox(),g.boundingBox);
       if(box&&!tmp.copy(box).applyMatrix4(o.matrixWorld).intersectsBox(roi))return;
     }
     const position=g.getAttribute('position'),index=g.index,range=g.drawRange;
     if(o.name!=='static courtyard material batch'||mats.length!==1||Array.isArray(o.material)||!position||o.raycast!==T.Mesh.prototype.raycast||o.isInstancedMesh||o.isSkinnedMesh||o.morphTargetInfluences){
       out.push(o);return;
     }
     const old=proofBatchCache.get(o),stamp=[position.version,index?.version,range.start,range.count,...o.matrixWorld.elements].join('/');
     if(old?.geometry===g&&old.position===position&&old.index===index&&old.stamp===stamp){if(old.proxy){old.proxy.material=o.material;out.push(old.proxy);}return;}
     const chosen=[],count=index?index.count:position.count,start=Math.max(0,range.start),end=Math.min(count,start+range.count),
       unchanged=o.matrixWorld.equals(matrix),m=o.matrixWorld;
     for(let i=start;i+2<end;i+=3){
       const ia=index?index.getX(i):i,ib=index?index.getX(i+1):i+1,ic=index?index.getX(i+2):i+2;
       a.fromBufferAttribute(position,ia);b.fromBufferAttribute(position,ib);c.fromBufferAttribute(position,ic);
       if(!unchanged){a.applyMatrix4(m);b.applyMatrix4(m);c.applyMatrix4(m);}
       if(Math.max(a.x,b.x,c.x)<roi.min.x||Math.min(a.x,b.x,c.x)>roi.max.x||
          Math.max(a.y,b.y,c.y)<roi.min.y||Math.min(a.y,b.y,c.y)>roi.max.y||
          Math.max(a.z,b.z,c.z)<roi.min.z||Math.min(a.z,b.z,c.z)>roi.max.z)continue;
       chosen.push(ia,ib,ic);
     }
     let proxy=null;
     if(chosen.length){
       // Preserve the originals' local Float32 coordinates, winding,
       // material side and exact world transform. This proxy is ray-only
       // and never appears in the rendered scene or GPU object registry.
       const geo=new T.BufferGeometry();geo.setAttribute('position',position);geo.setIndex(chosen);
       const localBox=new T.Box3();
       for(const i of chosen)localBox.expandByPoint(a.fromBufferAttribute(position,i));
       geo.boundingBox=localBox;geo.boundingSphere=localBox.getBoundingSphere(new T.Sphere());
       proxy=new T.Mesh(geo,o.material);proxy.matrixAutoUpdate=false;proxy.matrixWorld.copy(m);
       out.push(proxy);
     }
     proofBatchCache.set(o,{geometry:g,position,index,stamp,proxy});
   });
   return out;
 }
 // Checking a whole is a different privilege from picking a strip in a
 // detail crop. Test the complete real target extent, not the whole screen,
 // the other whole or every numeral. Its actual ruler, occupancy and all
 // constituent solids must be in the submitted camera's teaching slot.
 function wholeVisible(snapshot,frame,k){
   if(!rails.includes(k)||snapshot!==current||!active.visible||!frame?.camera?.isPerspectiveCamera||
      !frame.scene?.isScene||!frame.rect||!Array.isArray(frame.slots))return false;
   const {camera,rect,slots}=frame;
   if(!(rect.width>0&&rect.height>0)||slots.length!==4||!slots.every(Number.isFinite))return false;
   const ruler=hardware.children.find(o=>o.name==='actual whole ruler '+k),ribbon=hardware.children.filter(o=>o.name.startsWith('actual occupancy ribbon '+k+' '));
   const items=snapshot.board.pieces.filter(p=>p.track===k).map(p=>pieceMap.get(p.id)?.body);
   if(!ruler||ribbon.length!==snapshot.board[k]||items.some(o=>!o))return false;
   const objects=[ruler,...ribbon,...items],sample=[],e=1e-6;
   for(const o of objects){
     if(!o?.isMesh||!visible(o)||!solids.has(o))return false;
     const b=o.geometry.boundingBox??(o.geometry.computeBoundingBox(),o.geometry.boundingBox);
     if(!b)return false;
     for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
       const a=o.localToWorld(V(x,y,z)).project(camera),sx=(1+a.x)*rect.width/2,sy=(1-a.y)*rect.height/2;
       if(![sx,sy,a.z].every(Number.isFinite)||a.z< -1||a.z>1||sx<slots[0]-e||sx>slots[2]+e||sy<slots[1]-e||sy>slots[3]+e)return false;
     }
     const mid=(b.min.x+b.max.x)/2,inset=Math.min(.004,(b.max.x-b.min.x)*.12);
     const xs=o===ruler||items.includes(o)&&o.userData.length>1?[b.min.x+inset,mid,b.max.x-inset]:[mid];
     const centers=xs.map(x=>V(x,(b.min.y+b.max.y)/2,b.max.z));
     for(const point of centers){
       const a=o.localToWorld(point).project(camera);
       sample.push({o,x:rect.left+(1+a.x)*rect.width/2,y:rect.top+(1-a.y)*rect.height/2});
     }
   }
   // The real scene must grant actual rays on the target hardware;
   // a different physical object in front is not visible evidence.
   const occluders=proofOccluders(frame);
   for(const {o,x,y} of sample){
     const h=rayFor(snapshot,{camera,scene:frame.scene,rect,x,y,occluders});
     if(!h||h.object!==o&&!(o===ruler&&h.object.name.startsWith('whole ruler '+k+' tick ')))return false;
   }
   return true;
 }
 function pick(snapshot,frame){
   const h=rayFor(snapshot,frame),id=h?.object?.userData?.fractionPiece;if(!id||!pieceMap.has(id))return null;
   return {id,point:active.worldToLocal(h.point.clone())};
 }
 function beginPlacement(snapshot,frame){
   const h=pick(snapshot,frame),p=h&&snapshot.board.pieces.find(p=>p.id===h.id),q=p&&lastLayout?.pieces[p.id];
   if(!p||!q)return null;
   // Retain the depth of the same genuine picked surface. In an angled
   // perspective a rod's visible front and the magnetic mounting face
   // are separated by its actual thickness, not a screen-pixel gain.
   return Object.freeze({id:p.id,snapshot,offset:Math.max(0,Math.min(p.length,(h.point.x-q.left)/U)),gripDepth:h.point.z,scene:frame.scene,
     world:frame.camera.matrixWorld.clone(),lens:frame.camera.projectionMatrix.clone(),
     rect:{left:frame.rect.left,top:frame.rect.top,width:frame.rect.width,height:frame.rect.height}});
 }
 function samplePlacement(plan,frame){
   if(!plan||plan.snapshot!==current||plan.scene!==frame?.scene||!frame.camera?.matrixWorld.equals(plan.world)||!frame.camera?.projectionMatrix.equals(plan.lens)||
      !['left','top','width','height'].every(k=>Math.abs(frame.rect?.[k]-plan.rect[k])<.01))return null;
   const h=rayFor(plan.snapshot,frame);if(!h)return null;
   // Use a plane parallel to the real magnetic backboard at the depth of
   // the held physical face. Intersecting the lower mounting plane here
   // would subtract a surface-grab offset from a different perspective
   // depth and can snap to the neighbouring cell in an oblique view.
   // The first visible solid hit above remains mandatory: an intervening
   // object can never authorize placement through the apparatus.
   if(!Number.isFinite(plan.gripDepth))return null;
   const normal=V(0,0,1).transformDirection(active.matrixWorld),plane=new T.Plane().setFromNormalAndCoplanarPoint(normal,active.localToWorld(V(0,0,plan.gripDepth))),
     point=ray.ray.intersectPlane(plane,V());
   if(!point)return null;const p=active.worldToLocal(point);
   const z=Object.values(lastLayout.zones).find(z=>p.y-by<=z.top-.075&&p.y-by>=z.bottom+.013&&p.x>=z.left-1e-8&&p.x<=z.right+1e-8);
   if(!z)return null;
   const raw=z.track==='bank'?null:Math.round((p.x-X)/U-plan.offset),start=raw===0?0:raw,r=core.move(current.board,plan.id,z.track,start);
   return r.ok?{id:plan.id,track:z.track,start,local:p}:null;
 }
 function previewPlacement(plan,target){
   clearPreview();
   if(!target||plan?.snapshot!==current||target.id!==plan.id||!lastLayout?.zones[target.track])return false;
   const p=current.board.pieces.find(p=>p.id===plan.id),z=lastLayout.zones[target.track];
   if(!p||!core.move(current.board,p.id,target.track,target.start).ok)return false;
   if(!ghost||ghost.userData.length!==p.length){if(ghost)disposeGeometry(ghost);ghost=mesh(preview,'uncommitted movable strip preview',rounded(p.length*U,PIECE_H,PIECE_D,.0036,.0013),ghostM,0,0,0,false);ghost.userData.length=p.length;}
   const left=target.track==='bank'?Math.min(X+16*U-p.length*U,Math.max(X,target.local?.x-plan.offset*U)):X+target.start*U;
   if(!Number.isFinite(left))return false;
   // The captured physical face, not a hovering plane, determines the
   // exact snapped X. Keep the same translucent 16 mm strip and current
   // valid lane; lift it just 0.8 mm above its eventual mounting depth so
   // overlapping strip/print remains visible without a perspective jump.
   ghost.position.set(left+p.length*U/2,Math.max(by+z.bottom+.035,Math.min(by+z.top-.082,target.local?.y??by+z.firstY)),FRONT+PIECE_D/2+.0008);
   preview.visible=true;previewId=p.id;return true;
 }

 // Fit the actual selected long strip, not a different model or an
 // invented full-width ruler. Include its two real endpoint tick meshes
 // and the nearest existing numeric scale ink when it is on a whole.
 const visibleInkBounds=new WeakMap();
 // The transparent borders of the existing ink planes aren't real marks.
 // Include every nonzero-alpha texel plus one texel of filter margin.
 function printBounds(o,b){
   const image=o.material?.map?.image;
   if(!o.material?.transparent||!image?.getContext||!image.width||!image.height)return b;
   let rect=visibleInkBounds.get(image);
   if(!rect){
     try{
       const {width:w,height:h}=image,p=image.getContext('2d').getImageData(0,0,w,h).data;
       let x0=w,y0=h,x1=-1,y1=-1;
       for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(p[(y*w+x)*4+3]){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
       if(x1<x0||y1<y0)return b;
       rect=[Math.max(0,x0-1)/w,Math.max(0,y0-1)/h,Math.min(w,x1+2)/w,Math.min(h,y1+2)/h];
       visibleInkBounds.set(image,rect);
     }catch{return b;}
   }
   const w=b.max.x-b.min.x,h=b.max.y-b.min.y;
   return new T.Box3(V(b.min.x+rect[0]*w,b.max.y-rect[3]*h,b.min.z),V(b.min.x+rect[2]*w,b.max.y-rect[1]*h,b.max.z));
 }
 function fullSelectedPoints(f){
   const entry=pieceMap.get(f.id);if(!entry?.body?.visible||!entry.group.visible)return null;
   active.updateWorldMatrix(true,true);
   const nodes=[entry.body,entry.ink,entry.idInk].filter(Boolean);
   if(rails.includes(f.track)){
     const k=f.track,z=lastLayout.zones[k],ends=[f.start,f.start+f.length];if(!z||ends.some(i=>!Number.isSafeInteger(i)||i<0||i>z.whole))return null;
     for(const i of ends){const tick=hardware.getObjectByName('whole ruler '+k+' tick '+i);if(!tick?.isMesh)return null;nodes.push(tick);}
     const numerals=new Set(ends.flatMap(i=>[Math.floor(i/2)*2,Math.min(z.whole,Math.ceil(i/2)*2)]));
     for(const i of numerals){const ink=hardware.getObjectByName('whole ruler '+k+' scale ink '+i);if(ink?.isMesh)nodes.push(ink);}
   }
   const points=[];for(const o of nodes){if(!o.visible||!o.geometry)return null;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
     let b=o.geometry.boundingBox;if(!b||b.isEmpty())return null;
     if(f.length>=13)b=printBounds(o,b);
     for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z])points.push(o.localToWorld(V(x,y,z)));
   }
   return points.length?points:null;
 }

 // The teaching eye stays at the original Walker position. A separate
 // board-normal camera preserves equal projected lengths across A/B.
 // Detail uses a fixed 4-cell narrow / 6-cell wide physical window:
 // compare A/B at the same physical scale; no model changes to zoom.
 function makeView(walker,{width,height,mode='overview',track='a',cell=3,row=0,focusPiece=null}={}){
   if(!walker?.isPerspectiveCamera||!(width>0&&height>0)||!lastLayout)return null;
   const slots=width<680?[9,54,width-9,height-118]:[16,55,width-320,height-22];
   if(slots[2]-slots[0]<=50||slots[3]-slots[1]<=50)return null;
   let points,maxRow=0,detailWindow=null;
   const selected=current?.selection&&lastLayout.pieces[current.selection],fixedHalf=width<680?2:3;
   if(mode==='span'&&(!selected||selected.length<=fixedHalf*2)){mode='detail';focusPiece=selected?.id??null;}
   if(mode==='span'){
     track=selected.track;const z=lastLayout.zones[track];if(!z)return null;
     cell=((selected.left+selected.right)/2-X)/U;row=selected.row;maxRow=z.rows-1;
     points=fullSelectedPoints(selected);if(!points)return null;
   }else if(mode==='detail'){
     const focus=focusPiece&&lastLayout.pieces[focusPiece];if(focus){track=focus.track;cell=((focus.left+focus.right)/2-X)/U;row=focus.row;}
     const z=lastLayout.zones[track];if(!z||!Number.isFinite(cell)||!Number.isFinite(row))return null;maxRow=z.rows-1;row=Math.max(0,Math.min(maxRow,row));
     // Four cells on portrait/touch-size stages give a real one-cell strip
     // a usable physical hit area. Wide projection can retain six cells.
     const half=width<680?2:3,chosen=Math.max(half,Math.min(16-half,cell)),center=X+chosen*U,
       yy=by+z.firstY-row*ROW;
     points=[center-half*U,center+half*U].flatMap(x=>[yy-.10,yy+.10].map(y=>active.localToWorld(V(x,y,FRONT+.017))));
     detailWindow={center,half,yy};cell=chosen;
   }else{
     points=[-W/2,W/2].flatMap(x=>[-H/2,H/2].map(y=>active.localToWorld(V(x,by+y,FRONT))));
   }
   const cam=walker.clone();
   cam.quaternion.copy(active.getWorldQuaternion(new T.Quaternion()));cam.up.set(0,1,0).applyQuaternion(cam.quaternion);cam.updateMatrixWorld(true);
   const coords=points.map(p=>p.clone().applyMatrix4(cam.matrixWorldInverse));
   if(coords.some(p=>p.z>=-walker.near))return null;
   const sx=coords.map(p=>p.x/-p.z),sy=coords.map(p=>p.y/-p.z),loX=Math.min(...sx),hiX=Math.max(...sx),loY=Math.min(...sy),hiY=Math.max(...sy),
     tx=(slots[0]+slots[2])/width-1,ty=1-(slots[1]+slots[3])/height,
     hy=Math.max((hiX-loX)*height/((slots[2]-slots[0])*2),(hiY-loY)*height/((slots[3]-slots[1])*2))*(mode==='span'&&selected?.length>=13?1.005:1.09),hx=hy*width/height,
     ox=(loX+hiX)/2-tx*hx,oy=(loY+hiY)/2-ty*hy;
   if(!(hy>0&&Number.isFinite(hy)))return null;
   cam.fov=2*Math.atan(hy)*180/Math.PI;cam.aspect=width/height;cam.filmOffset=0;
   cam.setViewOffset(width,height,ox*width/(hx*2),-oy*height/(hy*2),width,height);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
   // The actual engraved numerals are above the first strip row. On a
   // short teaching slot, the old symmetric row window could put their
   // visible tops into the reserved topbar. Keep the identical physical
   // window dimensions, lens scale and horizontal center, but raise that
   // particular first-row window only when its real ruler ink needs it.
   if(detailWindow&&row===0&&rails.includes(track)){
     const label=hardware.children.find(o=>o.name==='whole ruler '+track+' scale ink 0'),b=label?.geometry?.boundingBox??(label?.geometry?.computeBoundingBox(),label?.geometry?.boundingBox);
     if(b){
       const top=label.localToWorld(V((b.min.x+b.max.x)*.5,b.max.y,0)),screen=top.clone().project(cam);
       if((1-screen.y)*height*.5<slots[1]){
         const {center,half,yy}=detailWindow,raised=Math.max(yy,active.worldToLocal(top.clone()).y-.10);
         if(raised>yy){
           const before=active.localToWorld(V(center,yy,FRONT+.017)).applyMatrix4(cam.matrixWorldInverse),after=active.localToWorld(V(center,raised,FRONT+.017)).applyMatrix4(cam.matrixWorldInverse);
           const shift=after.y/-after.z-before.y/-before.z;
           cam.setViewOffset(width,height,ox*width/(hx*2),-(oy+shift)*height/(hy*2),width,height);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
           points=[center-half*U,center+half*U].flatMap(x=>[raised-.10,raised+.10].map(y=>active.localToWorld(V(x,y,FRONT+.017))));
         }
       }
     }
   }
   return {camera:cam,mode,track:mode==='detail'||mode==='span'?track:null,cell,row,maxRow,slots,points,minCell:width<680?2:3,maxCell:width<680?14:13};
 }
 function setVisible(v){if(!v)clearPreview();active.visible=!!v;}
 function destroy(){clearPreview();proofBatchCache=new WeakMap();proofBoxKey='';active.removeFromParent();for(const q of geometries)q.dispose();for(const m of materials)m.dispose();for(const x of textures)x.dispose();geometries.clear();materials.clear();textures.clear();solids.clear();pieceMap.clear();}
 return {root:active,tableRoot,active,anchor:stationAnchor,update,pick,wholeVisible,beginPlacement,samplePlacement,previewPlacement,clearPreview,
   setVisible,deactivate:()=>setVisible(false),destroy,makeView,
   getWorldAnchor:()=>stationAnchor.getWorldPosition(V()),view:()=>({snapshot:current,layout:lastLayout,board:backing,
     feet:feet.slice(),posts:posts.slice(),braces:braces.slice(),pieces:[...pieceMap].map(([id,p])=>({id,body:p.body,group:p.group,ink:p.ink})),
     hardware,preview,previewId,unit:U,front:FRONT,boardCenterY:by,resources:{geometries:geometries.size,materials:materials.size,textures:textures.size,colors:colorMap.size,pieces:pieceMap.size}})};
}
const api=Object.freeze({build,layout,syncPaintSlots,UNIT:U});
if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceLiveFractionStage=api;
})(globalThis);
