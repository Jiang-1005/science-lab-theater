(function(g){
 'use strict';
 const freeze=Object.freeze;
 const dims=freeze({x:-2.68,z:-1.06,width:1.74,depth:.98,deck:.89,scale:.060});
 function plan(door){
  if(!door?.rects||!door?.classify||!door?.toWorld)return null;
  const {x,z,width,depth}=dims;
  const corners=[door.toWorld(x-width/2,z-depth/2),door.toWorld(x+width/2,z+depth/2)];
  const rect=freeze({minX:Math.min(...corners.map(p=>p.x)),maxX:Math.max(...corners.map(p=>p.x)),minZ:Math.min(...corners.map(p=>p.z)),maxZ:Math.max(...corners.map(p=>p.z))});
  if(door.rects.some(p=>rect.minX<p.maxX&&rect.maxX>p.minX&&rect.minZ<p.maxZ&&rect.maxZ>p.minZ))return null;
  const wide=freeze(door.toWorld(x,1.40)),narrow=freeze(door.toWorld(x,1.58)),transfer=freeze(door.toWorld(0,1.85));
  const narrowAisle=freeze(door.toWorld(x,1.85)),center=freeze(door.toWorld(x,z));
  if([wide,narrow,transfer,narrowAisle,center].some(p=>door.classify(p)!=='inside'))return null;
  return freeze({center,wide,narrow,transfer,narrowAisle,rect,rects:freeze([...door.rects,rect])});
 }
 const api=freeze({plan,dims});
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceTitrationHallPlacement=api;
})(globalThis);
