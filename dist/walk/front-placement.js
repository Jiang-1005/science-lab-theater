(function(g){
 'use strict';
 const freeze=Object.freeze,landmark=freeze({x:2.61,z:-1.34,eyeZ:1.22,narrowEyeZ:2.27,aisleZ:2.35});
 function make(door){
  if(!door||typeof door.toWorld!=='function'||typeof door.classify!=='function')return null;
  const {x,z,eyeZ,narrowEyeZ,aisleZ}=landmark;
  const p=door.toWorld(x-1.33,z-.71),q=door.toWorld(x+1.33,z+.71);
  const rect=freeze({minX:p.x,maxX:q.x,minZ:p.z,maxZ:q.z});
  const workPoint=freeze(door.toWorld(x,eyeZ)),narrowPoint=freeze(door.toWorld(x,narrowEyeZ)),entry=freeze(door.toWorld(x,aisleZ)),center=freeze(door.toWorld(x,z));
  if([workPoint,narrowPoint,entry,center].some(v=>door.classify(v)!=='inside'))return null;
  if(door.rects.some(o=>rect.minX<o.maxX&&rect.maxX>o.minX&&rect.minZ<o.maxZ&&rect.maxZ>o.minZ))return null;
  return freeze({landmark,rect,rects:freeze([...door.rects,rect]),workPoint,narrowPoint,entry,center});
 }
 const api=freeze({make,landmark});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceFrontPlacement=api;
})(globalThis);
