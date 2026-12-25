/* Original cubic-cell classroom state. No renderer or UI. A host-supplied
 * actual presented-frame verifier is the sole authority for both apply and
 * model records; a paper proposal never changes the committed ledger. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCrystalTeaching=api;})(globalThis,function(){'use strict';
 const freeze=Object.freeze,parts=freeze(['corner','edge','face','body']),focuses=freeze(['all',...parts]),modes=freeze(['whole','cut','share','coord']),recordLimit=16;
 const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
 const fail=(field,message)=>freeze({ok:false,field,message});
 function create(core,evidence,verify,inspectCore=null){
  if(!core?.solve||!core?.commit||!core?.layout||!core?.share||!evidence?.model||typeof verify!=='function')return null;
  function construct(q,cfg,revision){const l=core.layout(q,cfg.layout);if(!l?.ok)return fail('layout',l?.message||'请选择原晶胞布局。');
   let shared=null,coord=null;
   if(cfg.mode==='coord'){if(!inspectCore?.coordination||cfg.layout!=='single'||cfg.focus!=='all')return fail('mode','配位只显示原单胞与选中格点的最近邻模型。');coord=inspectCore.coordination(q,cfg.siteId);if(!coord?.ok)return fail('site',coord?.message||'请选择原模型中的真实格点。');cfg={...cfg,siteId:coord.siteId};}
   if(cfg.mode==='share'){const site=cfg.siteId;if(cfg.focus==='all'||!q.sites.some(s=>s.id===site&&s.kind===cfg.focus))return fail('site','请选择本晶胞真实格点。');shared=core.share(q,site);if(!shared.ok)return fail('site',shared.message);}
   const E=evidence.model({solution:q,layout:l,highlight:cfg.focus,revealThrough:5,revealed:true,slice:cfg.mode==='cut'});if(!E?.ok)return fail('ledger','原晶胞计数不可用。');
   const ledger=freeze(E.ledger.map((r,i)=>{const exact=q.ledger[i];if(r.row!==exact.kind||r.count!==exact.count||r.share!==exact.fraction.text||r.total!==exact.contribution.text)throw Error('original ledger conflict');return freeze({kind:exact.kind,label:exact.label,count:r.count,element:exact.element,share:r.share,contribution:r.total});}));
   const selected=cfg.focus==='all'?null:ledger.find(r=>r.kind===cfg.focus);
   const read=freeze({aExact:q.aExact,volumeExact:q.volumeExact,volumeNm3:q.volumeNm3,totals:q.totals,formulaUnits:q.formulaUnits,ledger,selected,
    modelCountDensity:q.structure==='nacl'?Number((q.formulaUnits/q.volumeNm3).toPrecision(4)):null,
    referenceSiteCount:l.referenceSiteCount,displayCells:shared?shared.pieces.length:l.cells.length,displaySites:shared?null:l.visibleSiteCount,
    shared:shared?freeze({siteId:shared.site.id,kind:shared.site.kind,element:shared.site.element,pieces:shared.pieces.length,referenceFraction:shared.referenceFraction.text}):null,...(coord?{coordination:freeze({siteId:coord.siteId,center:coord.center,nearest:coord.nearest,count:coord.count,elementCounts:coord.elementCounts,distanceNm:coord.distanceNm,distanceOverAExact:coord.distanceOverAExact,distanceSquaredNmExact:coord.distanceSquaredNmExact,outsideReferenceCount:coord.outsideReferenceCount,method:coord.method,isChemicalBondModel:false})}:{})});
   // Display options are precisely the committed original donor parameters.
   const options=freeze({solution:q,layout:cfg.layout,mode:coord?'whole':cfg.mode,focus:cfg.focus,siteId:shared?shared.site.id:null,expansion:cfg.expansion/100,ballScale:cfg.sizePercent/100,...(coord?{inspection:freeze({mode:'coord',siteId:coord.siteId})}:{})});
   return freeze({ok:true,revision,config:freeze({...cfg}),solution:q,read,options});
  }
  let current=construct(core.solve(),{layout:'single',mode:'whole',focus:'all',siteId:null,expansion:0,sizePercent:100},0);
  if(!current.ok)return null;
  let records=freeze([]),dirty=false,epoch=0,pending=null;
  const fields=['structure','a','layout','mode','focus','siteId','expansion','sizePercent'];
  function key(q){return JSON.stringify([q.solution.structure,q.solution.aExact,q.config]);}
  function invalidate(){pending=null;epoch++;return epoch;}
  function draft(v=true){invalidate();dirty=v===true;return dirty;}
  function propose(patch={}){
   invalidate();dirty=true;if(!plain(patch)||Object.keys(patch).some(k=>!fields.includes(k)))return fail('params','只支持原晶胞模型参数。');
   const old=current,q0=old.solution,fix={};for(const k of ['structure','a'])if(own(patch,k))fix[k]=patch[k];
   const result=core.commit(q0,fix);if(!result.ok)return fail(result.field,result.message);
   const q=result.solution,changed=q.structure!==q0.structure,cfg={...old.config};
   if(changed&&!own(patch,'mode')){cfg.mode='whole';cfg.focus='all';cfg.siteId=null;cfg.expansion=0;}
   for(const k of ['layout','mode','focus','expansion','sizePercent'])if(own(patch,k))cfg[k]=patch[k];
   if(!core.layoutModes.includes(cfg.layout))return fail('layout','请选择原晶胞布局。');
   if(!modes.includes(cfg.mode)||!focuses.includes(cfg.focus))return fail('mode','请选择原晶胞观察方式。');
   if(!Number.isInteger(cfg.sizePercent)||cfg.sizePercent<70||cfg.sizePercent>130||(cfg.sizePercent-70)%5!==0)return fail('sizePercent','原球体显示比例为70%至130%，每步5%。');
   if(!Number.isInteger(cfg.expansion)||cfg.expansion<0||cfg.expansion>100)return fail('expansion','请选择0%至100%的共享分离度。');
   if(cfg.mode==='share'){
    // The original sharing geometry displays only the cells owning the
    // selected site, never a simultaneous 2×2×2 or six-neighbor grid.
    if(own(patch,'layout')&&patch.layout!=='single')return fail('layout','共享放大只显示该格点所属晶胞，请先选择单胞。');
    cfg.layout='single';cfg.siteId=own(patch,'siteId')?patch.siteId:!changed&&cfg.focus===old.config.focus&&old.config.mode==='share'?old.config.siteId:q.samples[cfg.focus]??null;
   }else if(cfg.mode==='coord'){
    if(!inspectCore?.coordination||cfg.focus!=='all'||cfg.layout!=='single'||cfg.expansion!==0)return fail('mode','配位使用单胞、全部位置及原最近邻模型。');
    cfg.siteId=own(patch,'siteId')?patch.siteId:!changed&&old.config.mode==='coord'?old.config.siteId:null;
   }else{
    if(own(patch,'siteId')&&patch.siteId!==null||own(patch,'expansion')&&patch.expansion!==0)return fail('site','请先切换共享放大。');
    cfg.siteId=null;cfg.expansion=0;
   }
   let n;try{n=construct(q,cfg,old.revision+1);}catch(_){return fail('ledger','原模型数据不能核对。');}
   if(!n.ok)return n;const changedConfig=key(old)!==key(n);if(!changedConfig)n=old;
   const o=freeze({ok:true,epoch,base:old,next:n,changed:changedConfig});pending=o;dirty=true;return o;
  }
  function proof(p,q,purpose){try{return verify(p,q,purpose)===true;}catch(_){return false;}}
  function commit(o,p){if(!pending||o!==pending||o.epoch!==epoch||o.base!==current||!proof(p,o.next,'apply'))return false;current=o.next;pending=null;dirty=false;epoch++;return true;}
  function record(p){
   if(dirty||pending||records.length>=recordLimit||records.some(r=>r.revision===current.revision)||!proof(p,current,'record'))return false;
   // A comparison of the original exact teaching model, not a sensor or a
   // physical property measurement. One record per presented revision.
   const row=freeze({revision:current.revision,structure:current.solution.structure,config:current.config,read:current.read});
   records=freeze([...records,row]);return true;
  }
  return freeze({supportsCoordination:!!inspectCore?.coordination,state:()=>freeze({current,dirty,pending:!!pending,records,recordLimit,recordEligible:!dirty&&!pending&&records.length<recordLimit&&!records.some(r=>r.revision===current.revision)}),
   draft,propose,commit,record,invalidate});
 }
 return freeze({create,parts,focuses,modes,recordLimit});
});