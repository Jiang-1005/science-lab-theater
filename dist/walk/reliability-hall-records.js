/* A bounded, session-local notebook of the original fictional classroom
 * label model. A true current, visible selected card is required; these
 * are computed lesson values, not measurements of real AI performance. */
(function(g,make){'use strict';const api=make();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceReliabilityHallRecords=api;})(globalThis,function(){
'use strict';
const freeze=Object.freeze,LIMIT=24;
const eq=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const within=(o,a)=>{for(let n=o;n;n=n.parent)if(n===a)return true;return false;};
const shown=o=>{if(!o)return false;for(let n=o;n;n=n.parent)if(n.visible===false)return false;return true;};
const metrics=['total','correct','missed','falseBlocked','correctReturns','correctExhibits','unscored','needReturn','eligibleForExhibit','loss','missLoss','blockLoss','accuracy'];
function install({mount,witness,blocked}={}){
 if(!mount?.core?.solve||!mount?.model?.root||typeof witness!=='function'||typeof blocked!=='function')return null;
 const rows=[],keys=new Set(),readers=['a','b'].map(k=>mount.model.root.getObjectByName('reliability-decision-'+k));
 if(readers.some(x=>!x?.isMesh))return null;
 function key(s,card){return [s.params.dataset,card.id,s.params.missCost,s.params.blockCost].join('|');}
 function reject(code){return freeze({ok:false,code});}
 function inspect(){
   if(blocked())return reject('blocked');
   if(rows.length>=LIMIT)return reject('full');
   const q=mount.state,s=q?.solution,c=s?.cases?.find(r=>r.id===q.selected);
   if(!c)return reject('select');if(!q.revealed)return reject('reveal');
   const candidate=key(s,c);if(keys.has(candidate))return reject('duplicate');
   const p=witness(),draw=mount.submission,face=p?.face;
   if(!p||!draw||p.draw!==draw||draw.state!==q||draw.solution!==s||mount.modelState!==q||mount.awaiting||!Number.isSafeInteger(draw.seq)||
      !p.scene?.isScene||!within(mount.holder,p.scene)||p.model!==mount.model.root||
      !draw.camera?.isCamera||!Array.isArray(p.screen)||p.screen.length!==5||!Array.isArray(p.pixels)||p.pixels[0]<58||p.pixels[1]<26)return reject('frame');
   if(!face?.isMesh||!face.name.startsWith('exhibit-original-printed-')||!shown(face)||!within(face,mount.model.root)||
      mount.model.caseForObject(face)!==c.id||face.parent?.userData?.selected!==true)return reject('focus');
   const image=face.material?.map?.image;if(!image||!(image.width>0&&image.height>0))return reject('frame');
   // Even if the old DOM button remains enabled, the physical original face
   // may not silently shift after its displayed frame. Reproject its same
   // five genuine source points through this actual submitted camera.
   const l=draw.layout,g=face.geometry?.parameters,anchors=[[-.42,-.42],[.42,-.42],[-.42,.42],[.42,.42],[0,0]];
   if(!Array.isArray(l)||l.length!==4||!l.every(Number.isFinite)||!g||!(g.width>0&&g.height>0))return reject('frame');
   face.updateWorldMatrix(true,false);
   for(let i=0;i<anchors.length;i++){const [x,y]=anchors[i],v=face.localToWorld(face.position.clone().set(x*g.width,y*g.height,0)).project(draw.camera),point=p.screen[i];
     if(!point||![v.x,v.y,v.z,...point].every(Number.isFinite)||Math.max(Math.abs(v.x),Math.abs(v.y),Math.abs(v.z))>=.985||
        Math.abs(point[0]-(l[0]+(v.x+1)*l[2]/2))>1e-6||Math.abs(point[1]-(l[1]+(1-v.y)*l[3]/2))>1e-6)return reject('frame');}

   if(s.dataset!==mount.core.DATASETS[s.params.dataset]||s.dataset.cases!==s.cases||mount.model.root.userData.datasetId!==s.dataset.id||
      ![s.params.missCost,s.params.blockCost].every(n=>Number.isInteger(n)&&n>=1&&n<=5)||
      !readers.every((m,i)=>shown(m)&&within(m,mount.model.root)&&m.userData.caseId===c.id&&m.userData.revealed===true&&m.userData.visibleDecision===c.outputs[i?'b':'a']&&m.material?.map?.image?.width>0))return reject('source');
   return freeze({ok:true,code:'ready',candidate,q,s,c,p,draw});
 }
 function calcMatches(s,c){const r=mount.core.solve({...s.params});return r?.ok&&r.dataset===s.dataset&&r.cases===s.cases&&r.unknown===s.unknown&&
   r.comparison.winner===s.comparison.winner&&r.comparison.aMinusB===s.comparison.aMinusB&&r.comparison.accuracyTie===s.comparison.accuracyTie&&
   ['a','b'].every(k=>metrics.every(m=>r.tools[k][m]===s.tools[k][m])&&r.tools[k].byCase[c.id]===s.tools[k].byCase[c.id]);}
 function capture(){
   const v=inspect();if(!v.ok)return v;
   const {q,s,c,p,draw,candidate}=v;if(!calcMatches(s,c))return reject('source');
   const scored=c.truth!=='unknown',results={};for(const k of ['a','b']){
     const t=s.tools[k],classification=t.byCase[c.id],caseLoss=!scored?null:classification==='missed'?s.params.missCost:classification==='false-block'?s.params.blockCost:0;
     results[k]=freeze({decision:c.outputs[k],classification,caseLoss,...Object.fromEntries(metrics.map(m=>[m,t[m]]))});
   }
   const row=freeze({kind:'virtual-classroom-model-record',measurement:false,realAI:false,sequence:rows.length+1,
     dataset:freeze({id:s.dataset.id,label:s.dataset.label,theme:s.dataset.theme}),configuration:freeze({missCost:s.params.missCost,blockCost:s.params.blockCost,unit:'课堂点数'}),
     card:freeze({id:c.id,title:c.title,criterion:c.criterion,tagValue:c.tagValue,archiveValue:c.archiveValue,unit:c.unit,caption:c.caption,evidence:c.evidence,truth:c.truth,scored,outputs:freeze({...c.outputs})}),
     prediction:q.predicted,result:freeze({...results,comparison:freeze({...s.comparison})}),
     presentation:freeze({frame:draw.seq,sourceFace:p.face.name,caseId:c.id,cardVisible:true,readerOutputs:'original-model',readersPhysicallyObserved:false,
       screenPoints:freeze(p.screen.map(a=>freeze(a.slice()))),pixels:freeze(p.pixels.slice()),viewPose:freeze(draw.pose.slice()),layout:freeze(draw.layout.slice()),extent:freeze(draw.extent.slice())})});
   // Recheck the exact actual authority at commit. Neither current frame, model,
   // camera nor layout may be replaced by a new or previously valid receipt.
   const again=inspect();if(!again.ok||again.draw!==draw||again.q!==q||again.p.face!==p.face||!eq(again.draw.pose,draw.pose)||!eq(again.draw.layout,draw.layout)||again.candidate!==candidate)return reject('frame');
   keys.add(candidate);rows.push(row);return freeze({ok:true,code:'saved',row});
 }
 return freeze({inspect,capture,limit:LIMIT,get rows(){return freeze(rows.slice());}});
}
return freeze({install,LIMIT});
});
