(function(g){'use strict';
// Source-baked procedural wood: exact RGBs of the authored long- and end-grain.
 // Decode once, rather than evaluating two trigonometric fields on each class visit.
 let capturedWood;
 function naturalWood(){
  if(capturedWood)return capturedWood;
  function decode(s){
   const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
   const buffer=new Uint8Array((s.length*6/8)|0);let n=0,bits=0,w=0;
   for(let i=0;i<s.length;i++){const v=alphabet.indexOf(s[i]);if(v<0)break;w=(w<<6)|v;bits+=6;if(bits>=8){bits-=8;buffer[n++]=(w>>bits)&255;}}
   return buffer.subarray(0,n);
  }
  function unpack(palette,archive,size){
   const pal=decode(palette),src=decode(archive),indexes=new Uint8Array(size);
   for(let i=0,k=0;i<src.length;){const tag=src[i++];
    if(tag<128){const n=tag+1;indexes.set(src.subarray(i,i+n),k);i+=n;k+=n;}
    else{const n=(tag&127)+3,offset=src[i++]*256+src[i++];for(let j=0;j<n;j++,k++)indexes[k]=indexes[k-offset];}
   }
   const rgba=new Uint8Array(size*4);for(let i=0,b=0;i<size;i++,b+=4){const j=indexes[i]*3;rgba[b]=pal[j];rgba[b+1]=pal[j+1];rgba[b+2]=pal[j+2];rgba[b+3]=255;}
   return rgba;
  }
  capturedWood=[unpack("o4hmo4lmpIlmpIlnpIpnpYpnoohmoohloYZkoYdloodlpotop4xoqIxpqI1pqY1pqY5qqo5qq49rq5BrrJBrqo9rqY1qp4xpp4topotnqo9qoIZkn4VkoYdkrpJtr5Jtr5Ntr5NusJNusJRusZRusZRvspVvspVws5Vws5ZwsZVvrpFtrZFsrJBsrZBsrpFstZdxtZhxtphytplyt5lytJdxtJdwtJZwtphxt5lzt5pzuJpzn4VjnoRjpYtnnoVjnoRinYNinYRi","AACGAAEAAYEAAQgCAgICAwMEBAWFAAEIBAQDAgICAQEBjQAmkAABAAOCAAEBBASIAD+JAAEEBAQEAwOBAE6BAE+GAFGIAFeDAAGBAA8BBgeGAAEABoMAHoYAX4EAAcgAgBEICQoAAQMFCwsMDQ4PEBERERKBAAEBExSKAAGCABQWEhUREREQFg8ODRcMGAsLCxkZCwsLCwyBADgAFoEAOQAagwAmhwABAhMTE4YADIIAPIEAPQYODg0XFxcMhAABgQBIAAuBAJsAA4EAlYoBEo8AAYQBIIMA7IEALggHCgkJCBsbGxyCAAEJGxsbGwgJCQkKCoUBN40AO4IACwAHgQA2AB2BAC0AG4EAMwweHyAhIiIiIyQlJSUmggABAycoKCmPAAECKCgngwAfmQABiAA7lwAwFColJSQkIyIiISAfHx4eKywsLC0tFIEBKoEBJAgREBAQFhYPDw+BASqDAAGBAA0EDxYWFhCBAAGBACOSAAGBADiCADUBDQ2EAWEAF4EAAQMNDQ0NhgBIgQBDFRERERUSEhIUFC0uLCwvHh4wMTExMTKCAAEEMzMzMzScAAGBACSQAAGdADeKAECCAG2BAHcGMDA1NTU2N4IBMIMBLgIqJSWBAR4CJCQjhwABgQAPgQGegwABACqTAVKCAAGDADgAIpMAAQAjggHjggHkACeBAHEJNzc2NTUwMDIyOIEAiYIAAQoxMTgyMjM0NDk6O4QAAQE6OYEAtIEAsAM4ODg4ggElgQDGhwAhuAABAjo6OYEAAYMBF4EBEQgwNTcpKSYmJSWBAh6GALQGJiYmKSk3NYEAnoUBpY4AAYMBwIQAAQE4OIEBXIoAAYMAu4QAP4sBjwE5OacAsoEArYQAqgM1Njc3gwFCATE4ggEziQDZggDUhQApgQHfhQMLBigpKTY1MDGNADGxAAGBAGUAM4IAYoQCQYMAAYEAk4IBLIMBLYIBrYQAa4YBzIIBEoIBDAI0NDS8AIf/AAH/AAH/AAG4AAEAJoMEUQAogQNkggLNggI1gwPhigIyhAI2gwNAATk6jQQCADqBAAGCA9GWAAGMBQuIBEUAOoQDMAAwhALOiAY7hQMzADLEBHYAO4IDOAk4MDU2KSkoJiYmhwWShAQ9hQQ/gQAKhgQ3ggAbhAWygQChggV2ACqCATuBBvKCA3YANYIFzwI1NzeCAFkAKocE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",256*64),unpack("r4tkqodho4JdnX1ZmXpXm3tYoYBbqYZgs45mtI9msIxkqYdgoH9bmnpXnHxYpYNdropjs49mr4tjpYNeooFcrIlis45lso1ln35an39asY1kqIVfnHxZrotjso5lnn5asY1lqIZfooBcpoRemntYnXxZtZBnsYxkpYReqIZgp4Vfq4hhpIJdn39brYpimntXqodgrIhhrYlioIBbnn1ann1ZoYBco4FcpINdr4xkqohhm3xYp4RfpoRfo4JcrYpjrIlh","CgABAgMEBQYHAAgJhAABBgoLDA0ODxCEABAHERITDg0UFRaDAA4GFwEYBBkBF4MADQYaGxwNAh0RggAMBR4BHw0UEIMADAUgIRwFEwqDACQEECIEDBWDAEsQCiMkJQceCQkmCQkXBxwFIyeDAGAIGhUoHw0kDCkShQCBBggSKgMEHyGEAEEGCRcrDAQDG4QADgURECwkDiOEAA0GHisMBC0rHoMAGQMuIgQfhAAMBRYrGAQUEIQAzQMPLwMwgwAXBRcpHAUjGoQAIgMfDSwAhQBhAhAqGYEAgYIBAgAmgQBYBS4sBQ0iMYQA5gYREiMODRQuhACeBRohAw0iMoMADQURHSwvHBuDAFIGCQoTBQ4qIIQApQMUBBgxgwAkAyAbDgWEABeIAHUEES4zBAaEAKIKCQkeEiEMJCQMBwqDAT8ICQkgAQwNHCMShAAPgQEBATQHhABnBRYVBg00B4MAUQYJGiocJCwShAAmAgcDL4UADAQKEyQlB4MAvwQeATUNLIMBMIEAdQA2hAB1AxI3DRiEAZeBAXIGAAcMJCQGMIMBkggJCREAKgMEDDCEAGYFERITBQUshQIQBAATBQUThAE7BB4rGAQzgQBHByYJCRYxLQQGhAEZgQIBhAGlAggyDIoAdYQBFwIKEySFAZeDAIEFKQwNBRQrhAByBAkeMjckhwBzBBcwGAQYhQJ1BCALNAQGhAC7BBEQFA0DhADpBQkQNw0fAYMCX4EBagAChAEMkwB1BCAqBQ4bhQBuggJ0BRsYDQ4sMoUAkwQnBx8EGIUBZwIIEAKHAnUECDIiDTWFABoCCiMFhQDpgQAMhgIBAy4GBAyEAQyBAHUAC4QCgYcCDAQeCwMkKIUC4oMAgQQqNAQDI4UDBQIIECyIAXSBAnUANoUDgwAKgQGBhAA7BBcLAw03hAN2BRcHAyQ4OYQA9QMCDR8rgwAwiAKBAx4wAySEADoACIgBIoMAAQYeEBMcDRkLhQIDBSALGAQYC4QA54ECdQADhQD0AiAHNYMDDwkmCQkIFQwELTEWhAF1AhgEIoQAjAQnIwUcIYUCgQIDDQ+EAHUDFRgNN4MAdQERLoUCF4YCBQYXFRQFJBQVhAAQggEBADiEBF2CAnUAD4QArwMIFQYEggHphADphQIBBREQIgQYK4MBMoIEYIUAdQIZBBSEADsEEAYEBi6DAAsBHRSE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",128*128)];return capturedWood;
 }
function build(T,parent,{w=9.4,d=6.8}={}){
 const root=new T.Group();root.name='Static through mortise and tenon | timber workshop specimen';
 const edgeL=1.73,edgeR=Math.min(4.12,w/2-.36);
 root.position.set((edgeL+edgeR)/2,0,d/2-1.58);parent.add(root);
 const m=(color,roughness=.75)=>new T.MeshStandardMaterial({color,roughness,metalness:0});
 const honey=m('#bb946e'), warm=m('#997358'), ash=m('#847c6c'), iron=m('#48534f',.61);
 const bins=new Map();
 function box(label,mat,x,y,z,a,b,c){
  let s=bins.get(mat);if(!s){s={p:[],n:[],uv:[],i:[]};bins.set(mat,s);}
  const geo=new T.BoxGeometry(a,b,c),p=geo.attributes.position,n=geo.attributes.normal,u=geo.attributes.uv,k=s.p.length/3;
  for(let i=0;i<p.count;i++){s.p.push(p.getX(i)+x,p.getY(i)+y,p.getZ(i)+z);s.n.push(n.getX(i),n.getY(i),n.getZ(i));s.uv.push(u.getX(i),u.getY(i));}
  for(let i=0;i<geo.index.count;i++)s.i.push(k+geo.index.getX(i));geo.dispose();return label;
 }
 // Actual low grounded support, dark fitting sleeves (none floating).
 for(const x of [-.538,.538])for(const z of [-.20,.20]){
   box('anti-slip foot',iron,x,.025,z,.13,.05,.104);
   box('workstand upright',warm,x,.41,z,.095,.738,.084);
 }
 for(const z of [-.20,.20])box('full-span structural timber stretcher',warm,0,.772,z,1.195,.061,.075);
 box('specimen bench top',honey,0,.832,0,1.277,.061,.584);
 const tableY=.8625,shoulder=1.1115,beamH=.218,restY=tableY+.020;
 // A real one-piece through mortise. No interior faces splitting the
 // grain into four fictitious boards. Ease the edges without changing the
 // original 4 mm running clearance on each side or the seating shoulder.
 const length=1.052,width=.226,holeX=.158,holeZ=.112,positions=[],uv=[],indices=[[],[]];
 const loop=(hx,hz,y)=>[[-hx,y,-hz],[hx,y,-hz],[hx,y,hz],[-hx,y,hz]];
 function V(p){return new T.Vector3(...p);}
 function quad(a,b,c,d,out){
  const u=V(b).sub(V(a)),v=V(c).sub(V(a)),normal=u.cross(v).normalize();
  const points=normal.dot(V(out))>0?[a,b,c,d]:[d,c,b,a],k=positions.length/3;
  const end=Math.abs(out[0])>.9;
  for(const q of points){positions.push(...q);uv.push(...(end?[q[2]/width+.5,q[1]/beamH]:[q[0]/length+.5,(q[1]+q[2])/width]));}
  indices[end?1:0].push(k,k+1,k+2,k,k+2,k+3);
 }
 const sections=[[0,.0015,.0012],[.0015,0,0],[beamH-.0015,0,0],[beamH,.0015,.0012]].map(([y,ext,bell])=>
  ({outer:loop(length/2-ext,width/2-ext,y),inner:loop(holeX/2+bell,holeZ/2+bell,y)}));
 const sideNormals=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0]];
 for(let i=0;i<4;i++){
  const n=(i+1)%4,dir=sideNormals[i],reversed=dir.map(v=>-v);
  for(let j=0;j<3;j++){
   const lo=sections[j],hi=sections[j+1];
   quad(lo.outer[i],lo.outer[n],hi.outer[n],hi.outer[i],dir);
   quad(lo.inner[i],lo.inner[n],hi.inner[n],hi.inner[i],reversed);
  }
  for(const [q,dy] of [[sections[0],-1],[sections[3],1]])
    quad(q.outer[i],q.outer[n],q.inner[n],q.inner[i],[0,dy,0]);
 }
 const cut=new T.BufferGeometry();cut.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 cut.setAttribute('uv',new T.Float32BufferAttribute(uv,2));cut.setIndex(indices[0].concat(indices[1]));cut.addGroup(0,indices[0].length,0);cut.addGroup(indices[0].length,indices[1].length,1);cut.computeVertexNormals();cut.computeBoundingSphere();
 // One small grained surface native to the wood. Procedural original grain
 // stays registered to the actual beam and does not turn towards the camera.
 const tw=256,th=64,[data,endData]=naturalWood();
 const grain=new T.DataTexture(data,tw,th,T.RGBAFormat);grain.colorSpace=T.SRGBColorSpace;grain.wrapS=grain.wrapT=T.RepeatWrapping;
 grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;grain.needsUpdate=true;
 ash.color.setHex(0xffffff);ash.map=grain;
 // Growth rings on the actual exposed end-grain; the long grain never
 // crosses the end of the member or runs sideways around the mortise.
 const side=128;
 const endMap=new T.DataTexture(endData,side,side,T.RGBAFormat);endMap.colorSpace=T.SRGBColorSpace;
 endMap.generateMipmaps=true;endMap.minFilter=T.LinearMipmapLinearFilter;endMap.magFilter=T.LinearFilter;endMap.needsUpdate=true;
 const endMat=m('#ffffff',.85);endMat.map=endMap;
 // The shoulder and its integral tenon are the same upright timber.
 // Use the existing two offline wood maps on the actual long and cut
 // end faces, while keeping the horizontally grained beam distinct.
 const postSide=m('#fff1df',.81),postEnd=m('#fff1df',.85);
 postSide.map=grain;postEnd.map=endMap;
 const beam=new T.Mesh(cut,[ash,endMat]);beam.name='one-piece removable mortised crossbeam';beam.position.y=shoulder;
 beam.castShadow=beam.receiveShadow=true;beam.userData.keepInstanceTransform=true;root.add(beam);
 // Both padded rest blocks are wholly inside the existing tabletop. The
 // released beam is supported even though its front lip slightly overhangs.
 for(const x of [-.355,.355])box('fixed timber landing rest',warm,x,tableY+.010,.206,.082,.020,.132);
 // One machined timber, not two closed boxes sharing an internal cap.
 // Keep the original shoulder, 150×104 mm tongue, 4 mm running clearance
 // and 90 mm projection. Only the final 8 mm has a 3.5 mm lead-in bevel.
 const stock=bins.get(honey),postGroups=[];
 function postQuad(a,b,c,d,out,slot){
  const raw=V(b).sub(V(a)).cross(V(c).sub(V(a))).normalize(),flip=raw.dot(V(out))<0,
    n=flip?raw.negate():raw,points=flip?[d,c,b,a]:[a,b,c,d],k=stock.p.length/3,start=stock.i.length;
  for(const q of points){stock.p.push(...q);stock.n.push(n.x,n.y,n.z);stock.uv.push(0,0);}
  stock.i.push(k,k+1,k+2,k,k+2,k+3);
  const last=postGroups.at(-1);
  if(last&&last[2]===slot&&last[0]+last[1]===start)last[1]+=6;
  else postGroups.push([start,6,slot]);
 }
 const postBase=loop(.126,.103,tableY),postShoulder=loop(.126,.103,shoulder),
   tongueBase=loop(.075,.052,shoulder),tongueLead=loop(.075,.052,shoulder+.300),
   tongueTip=loop(.0715,.0485,shoulder+.308);
 for(const [lo,hi] of [[postBase,postShoulder],[tongueBase,tongueLead],[tongueLead,tongueTip]])
   for(let i=0;i<4;i++){const k=(i+1)%4;postQuad(lo[i],lo[k],hi[k],hi[i],sideNormals[i],1);}
 postQuad(...postBase,[0,-1,0],2);
 // The shoulder is a true annular cut surrounding the single continuous
 // tongue. There is no hidden cap across the tongue foot or fictitious seam.
 for(let i=0;i<4;i++){const k=(i+1)%4;postQuad(postShoulder[i],postShoulder[k],tongueBase[k],tongueBase[i],[0,1,0],2);}
 postQuad(...tongueTip,[0,1,0],2);
 // The male rectangular tongue extends above the female beam by 90mm;
 // the shoulder alone seats the beam. No fastener, strain, or test claimed.
 for(const [mat,b] of bins){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3));geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));geo.setIndex(b.i);geo.computeBoundingSphere();
  let finish=mat;
  if(mat===honey){
   // Original table first, then a closed integral shoulder/tongue shell.
   const p=geo.getAttribute('position'),n=geo.getAttribute('normal'),uv=geo.getAttribute('uv');
   // Finish only the existing worktop. Reuse the authored wood's broad
   // grain/rings as a quiet monochrome modulation of its original honey
   // colour, with an actual end-grain region for the two cut x faces.
   // Keep all 3 materials, every triangle, and the original UV directions.
   const size=256,half=128,pad=4,pixels=new Uint8Array(size*size*4);
   const luma=(a,i)=>.2126*a[i]+.7152*a[i+1]+.0722*a[i+2];
   function paintSlot(source,sw,sh,slot){
    let mean=0;for(let i=0;i<source.length;i+=4)mean+=luma(source,i);mean/=sw*sh;
    const coord=(v,len)=>Math.max(0,Math.min(1,(v-pad)/(len-1-2*pad)));
    for(let y=0;y<half;y++)for(let x=0;x<size;x++){
     const sx=Math.round(coord(x,size)*(sw-1)),sy=Math.round(coord(y,half)*(sh-1));
     const shade=Math.round(Math.max(224,Math.min(255,244+.72*(luma(source,4*(sy*sw+sx))-mean))));
     const k=4*((slot*half+y)*size+x);pixels[k]=pixels[k+1]=pixels[k+2]=shade;pixels[k+3]=255;
    }
   }
   paintSlot(data,tw,th,0);paintSlot(endData,side,side,1);
   const worktopMap=new T.DataTexture(pixels,size,size,T.RGBAFormat);
   worktopMap.colorSpace=T.SRGBColorSpace;worktopMap.generateMipmaps=true;
   worktopMap.minFilter=T.LinearMipmapLinearFilter;worktopMap.magFilter=T.LinearFilter;worktopMap.needsUpdate=true;
   honey.map=worktopMap;
   for(let i=0;i<24;i++){
    const slot=Math.abs(n.getX(i))>.9?1:0,u=uv.getX(i),v=uv.getY(i);
    uv.setXY(i,(pad+.5+u*(size-1-2*pad))/size,(slot*half+pad+.5+v*(half-1-2*pad))/size);
   }
   for(let i=24;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    // Use the shoulder's reference cross-section for *both* cut faces.
    // The smaller tongue is the centre of that same end-grain pattern.
    if(Math.abs(n.getY(i))>.9)uv.setXY(i,x/.252+.5,z/.206+.5);
    else uv.setXY(i,(y-tableY)/(shoulder+.308-tableY),
      Math.abs(n.getX(i))>.9?z/.206+.5:x/.252+.5);
   }
   // Keep the original table's complete material and all triangle
   // indices. Coalesce adjacent same-material faces without new geometry.
   geo.clearGroups();geo.addGroup(0,36,0);
   for(const [start,count,materialIndex] of postGroups)
    geo.addGroup(start,count,materialIndex);
   finish=[honey,postSide,postEnd];
  }
  const mesh=new T.Mesh(geo,finish);mesh.name='opaque workshop specimen | true mortise or support';mesh.receiveShadow=true;root.add(mesh);
 }
 // A controlled hand-assembly demonstration, not a load or failure test.
 // Lift vertically until the whole tongue clears, translate, then settle
 // onto the two fixed rests. Reverse this same path for exact reassembly.
 const liftMaterials=beam.material,liftPos=cut.attributes.position,liftIdx=cut.index,liftPV=liftPos.version,liftIV=liftIdx.version,liftMaps=liftMaterials.map(m=>m.map);
 const liftIdentity=()=>beam.geometry===cut&&beam.material===liftMaterials&&liftMaterials[0]===ash&&liftMaterials[1]===endMat&&
  cut.attributes.position===liftPos&&cut.index===liftIdx&&liftPos.version===liftPV&&liftIdx.version===liftIV&&liftMaterials.every((m,i)=>m.map===liftMaps[i]);
 let phase=0,goal=0,heldLift=null,liftSerial=0,returningLift=false;const lift=.334,travel=.227,ease=t=>t*t*t*(t*(t*6-15)+10);
 function pose(){
  const t=phase<.34?ease(phase/.34):phase<.64?ease((phase-.34)/.30):ease((phase-.64)/.36);
  if(phase<=0)beam.position.set(0,shoulder,0);
  else if(phase<.34)beam.position.set(0,shoulder+lift*t,0);
  else if(phase<.64)beam.position.set(0,shoulder+lift,travel*t);
  else beam.position.set(0,shoulder+lift+(restY-shoulder-lift)*t,travel);
  beam.updateWorldMatrix(true,false);
 }
 function action(){return !heldLift&&phase===goal?(goal===0?'unseat':'reseat'):null;}
 // An actual axial lift of the existing beam, limited to the original clear path.
 // This is an observation of fit, never a new assembly state or a force test.
 function liftSpan(expect){if(!['unseat','reseat'].includes(expect)||expect!==action()||!liftIdentity())return null;
  return Object.freeze({origin:goal,height:goal===0?lift:shoulder+lift-restY,startY:goal===0?shoulder:restY,z:goal===0?0:travel});
 }
 function beginLift(expect){const s=liftSpan(expect);if(!s)return null;const ticket=Object.freeze({...s,serial:++liftSerial});
  heldLift={ticket,amount:0};return ticket;
 }
 function previewLift(ticket,amount){if(!heldLift||heldLift.ticket!==ticket||!Number.isFinite(amount)||!liftIdentity())return false;
  heldLift.amount=amount<=1e-9?0:amount>=ticket.height-1e-9?ticket.height:amount;beam.position.set(0,ticket.startY+heldLift.amount,ticket.z);beam.updateWorldMatrix(true,false);return true;
 }
 function inverseEase(y){let lo=0,hi=1;for(let i=0;i<42;i++){const m=(lo+hi)/2;if(ease(m)<y)lo=m;else hi=m;}return (lo+hi)/2;}
 function endLift(ticket,returnAlongAxis=true){if(!heldLift||heldLift.ticket!==ticket)return false;
  const f=heldLift.amount/ticket.height;heldLift=null;goal=ticket.origin;
  // A released beam returns only down this same axis to its previous real seat.
  // The existing tap continues to own the separate lift/translate/assemble sequence.
  phase=returnAlongAxis&&f>0?(goal===0?.34*inverseEase(f):.64+.36*inverseEase(1-f)):goal;
  if(f===1&&returnAlongAxis)phase=goal===0?.34:.64;
  returningLift=returnAlongAxis&&phase!==goal;pose();return true;
 }
 const liftTicket=()=>heldLift?.ticket??null,liftReturning=()=>returningLift;
 function cancelLiftReturn(){if(!returningLift)return false;returningLift=false;phase=goal;pose();return true;}
 function operate(expect,reduced=false){
  if(!expect||expect!==action())return false;goal=1-goal;
  if(reduced){phase=goal;pose();}return true;
 }
 function tick(seconds){
  if(heldLift||phase===goal||!Number.isFinite(seconds)||seconds<=0)return false;
  const d=Math.min(.12,seconds)/1.14;phase=goal>phase?Math.min(goal,phase+d):Math.max(goal,phase-d);pose();if(phase===goal)returningLift=false;return true;
 }
 function hit(cast,scene){
  if(!cast?.ray||!scene?.isScene||!beam.parent||!action())return null;
  const seen=h=>{const n=h.object,mat=Array.isArray(n.material)?n.material[h.face?.materialIndex]:n.material;
   for(let p=n;p;p=p.parent)if(!p.visible)return false;
   return n.isMesh&&mat?.visible&&mat.colorWrite!==false&&mat.depthWrite!==false&&!mat.transparent;};
  const pick=cast.intersectObject(beam,false).find(seen);if(!pick||pick.distance>2.35)return null;
  const far=cast.far;
  try{cast.far=Math.min(far,pick.distance+.00001);return cast.intersectObject(scene,true).find(seen)?.object===beam?action():null;}
  finally{cast.far=far;}
 }
 return Object.freeze({root,beam,action,operate,tick,hit,liftSpan,beginLift,previewLift,endLift,liftTicket,liftReturning,cancelLiftReturn,liftIdentity});
}
g.ScienceTechnologyThroughTenon=Object.freeze({build});
})(typeof window==='object'?window:globalThis);
