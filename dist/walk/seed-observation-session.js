/* Seed observation session: the stand-alone Core remains the only ledger authority. */
(function(g,f){
 'use strict';const api=f();
 if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceSeedObservationSession=api;
})(globalThis,function(){
 'use strict';
 const F=Object.freeze,empty=F([]),groups=['a','b'],keys=['batch','count','water','air','temp','light'];
 const storageKey='science-theater/seed-lab/manual-round/v1',rk=k=>k==='a'?'recA':'recB';
 const obj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
 const group=k=>k==='a'||k==='b',knownDay=n=>Number.isInteger(n)&&n>=0&&n<=10;
 const dayOf=x=>typeof x==='string'&&/^\d+$/.test(x.trim())?Number(x):x;
 const byDay=()=>({a:new Map(),b:new Map()});
 const has=r=>r?.source==='manual'&&(r.recA.length>0||r.recB.length>0);
 const same=(a,b)=>groups.every(k=>keys.every(p=>a[k][p]===b[k][p]));
 // The peer's selected date is a cursor, not a different ledger.
 const sameBook=(a,b)=>a===b||!!a&&!!b&&same(a,b)&&groups.every(k=>{
  const x=a[rk(k)],y=b[rk(k)];
  return x.length===y.length&&x.every((r,i)=>r.day===y[i].day&&r.germinated===y[i].germinated);
 });
 const cell=x=>x===null?null:F({germinated:x.germinated,total:x.total});
 function create(Core,{storage,confirmReplace}={}){
  if(!['assess','rows','put','remove','validateRecords'].every(k=>typeof Core?.[k]==='function')||
     !Core?.defaults?.a||!Core?.defaults?.b)throw new TypeError('Use the original SeedLabCore');
  const clean=(o,source)=>{
   if(o?.source!==source||!knownDay(o.day))return null;
   const d=Core.assess(o.a,o.b);if(!d.ok)return null;
   const a=Core.validateRecords(o.recA,d.a.count),b=Core.validateRecords(o.recB,d.b.count);
   if(!a.ok||!b.ok)return null;
   return F({a:d.a,b:d.b,recA:a.records,recB:b.records,day:o.day,source,label:source==='sample'?o.label:null});
  };
  const blank=q=>F({a:q.a,b:q.b,recA:empty,recB:empty,day:0,source:'manual',label:null});
  function read(){
   try{const raw=storage?.getItem(storageKey);return raw===null||typeof raw==='string'?{raw}:null;}catch{return null;}
  }
  function restored(r,strict=false){
   try{
    const q=JSON.parse(r?.raw??'null'),current=clean(q,'manual');
    if(!current)return null;
    const previous=clean(q.previous,'manual');
    return strict&&q.previous!=null&&!previous?null:{current,previous};
   }catch{return null;}
  }
  const first=read(),initial=restored(first);
  let base=first?.raw??null,manual=initial?.current??blank(Core.defaults),prior=initial?.previous??null,example=null,
   drafts=byDay(),olderDrafts=byDay(),conditionDraft=null,frame,state,storageSeen=!!first,localOnly=false,
   trustedBase=base===null||!!restored(first,true),stale=trustedBase?null:'storage';
  const active=()=>example??manual;
  const pendingManual=()=>!!conditionDraft||[drafts,olderDrafts].some(d=>d.a.size||d.b.size);
  const heldManual=defer=>localOnly?'local':defer||pendingManual()?'draft':null;
  const sameSaved=next=>sameBook(manual,next.current)&&sameBook(prior,next.previous);
  function rebase(raw){base=raw;trustedBase=true;localOnly=false;}
  function adopt(next,raw){manual=F({...next.current,day:manual.day});prior=next.previous;rebase(raw);}
  function conflict(){const r=read();return !!r&&r.raw!==base;}
  function keep(next,older,ledger=false){
   const offline=()=>{if(ledger)localOnly=true;return 'unavailable';};
   const r=read();if(!r)return offline();
   storageSeen=true;
   if(r.raw!==base)return 'changed';
   const raw=JSON.stringify(older?{...next,previous:older}:next);
   try{storage.setItem(storageKey,raw);base=raw;trustedBase=true;localOnly=false;return 'saved';}catch{return offline();}
  }
  function mark(reason){
   if(stale!==reason){stale=reason;refresh(false);}
   return state;
  }
  function refreshStorage({defer=false}={}){
   const r=read();
   if(!r)return storageSeen?mark(!example&&localOnly?'local':'storage'):state;
   storageSeen=true;
   if(r.raw===base)return mark(trustedBase?null:'storage');
   const next=restored(r,true);
   if(next&&sameSaved(next)){rebase(r.raw);return mark(null);}
   if(example)return mark(next?'example':'storage');
   const held=heldManual(defer===true);
   if(held)return mark(held);
   if(!next)return mark('storage'); // removed data is not a measured zero or a new notebook
   // Rebase writes on the exact checked raw, but leave the teacher's view on
   // their own selected day. The other tab's view cursor is not an observation.
   adopt(next,r.raw);stale=null;refresh(true);return state;
  }
  const fail=(reason,message=null,issues=empty,persistence='none')=>F({ok:false,state,reason,message,issues,persistence});
  const done=(persistence='none')=>F({ok:true,state,reason:null,message:null,issues:empty,persistence});
  const unchanged=()=>fail('storage-changed','此浏览器的记录已在其他页面更新。本页未写入。',empty,'changed');
  const rawFrom=(r,k)=>r[k]===null?'':String(r[k].germinated);
  function refresh(draw){
   const q=active();
   if(draw){
    const r=Core.rows(q.a,q.b,q.recA,q.recB)[q.day];
    // This is the only frame exchanged with the apparatus. No draft,
    // per-day rate, interpolation or projected future observation.
    frame=F({a:q.a,b:q.b,source:q.source,row:F({day:r.day,a:cell(r.a),b:cell(r.b),delta:r.delta})});
   }
   const design=Core.assess(q.a,q.b),row=frame.row;
   const previousDelta=!example&&prior&&design.isControlled&&same(q,prior)&&row.delta!==null?
     Core.rows(prior.a,prior.b,prior.recA,prior.recB)[q.day].delta:null;
   const value=k=>example?rawFrom(row,k):drafts[k].get(q.day)??rawFrom(row,k);
   state=F({...frame,stale,day:q.day,label:q.label,design,previousDelta,
    dirty:conditionDraft!==null,readOnly:!!example||conditionDraft!==null,canRestore:!!(example||prior),
    draft:F({a:value('a'),b:value('b')}),pending:F({a:!example&&drafts.a.has(q.day),b:!example&&drafts.b.has(q.day)})});
  }
  function replace(reason){
   if(conflict())return unchanged();
   let yes=false;try{yes=confirmReplace?.(reason)===true;}catch{}
   return yes?(conflict()?unchanged():null):fail('confirmation-required');
  }
  function fork(d){
   if(example){const saved=restored(read());
    if(has(manual)||has(prior)||has(saved?.current)||has(saved?.previous)){
     const no=replace('replace-manual-from-sample');if(no)return no;
    }
   }else if(has(prior)&&has(manual)){const no=replace('replace-older-manual');if(no)return no;}
   const keepOlder=!example&&has(prior)&&!has(manual),older=example?null:keepOlder?prior:manual;
   const next=blank(d),saved=keep(next,older,true);if(saved==='changed')return unchanged();
   olderDrafts=example?byDay():keepOlder?olderDrafts:drafts;
   manual=next;prior=older;example=conditionDraft=null;drafts=byDay();refresh(true);return done(saved);
  }
  function conditions(v){return Core.assess(v?.a,v?.b);}
  function restoreExample(){
   const r=read();
   if(r)storageSeen=true;
   if((r?.raw===base&&trustedBase)||(!r&&!storageSeen&&!stale)){
    example=conditionDraft=null;stale=null;refresh(true);return done();
   }
   // Keep the original first-conflict refusal. After the host exposes its
   // stale notice, this must be a new explicit Return action.
   if(!stale&&r&&r.raw!==base)return unchanged();
   const next=restored(r,true);
   if(!next){mark('storage');return fail('storage-unavailable');}
   const held=heldManual(false);
   example=null;
   // An explicit return never writes to storage. A parked classroom copy is
   // recoverable read-only, not silently merged into the other page's book.
   let rebased=false;
   if(sameSaved(next)){rebase(r.raw);stale=null;}
   else if(held)stale=held;
   else{adopt(next,r.raw);stale=null;rebased=true;}
   refresh(true);
   const result=done();
   return rebased?F({...result,rebased:true}):result;
  }
  function dispatch(action,value,ticket){
   if(ticket!==undefined&&ticket!==frame)return fail('stale-view');
   if(stale&&!(example&&action==='restore')&&!['day','draft','draft-conditions'].includes(action))return unchanged();
   const q=active(),k=value?.group;
   switch(action){
    case 'day':{
     const day=dayOf(value);if(!knownDay(day))return fail('invalid-day');
     if(day===q.day)return done();
     const next=F({...q,day}),saved=example?'none':stale?'changed':keep(next,prior);
     // The original view-day cursor can change even when storage diverged.
     if(example)example=next;else manual=next;
     refresh(true);return done(saved);
    }
    case 'draft':
    case 'save':
    case 'remove':{
     if(!group(k))return fail('invalid-group');
     if(example||conditionDraft)return fail('read-only');
     if(Object.hasOwn(value,'day')&&dayOf(value.day)!==q.day)return fail('stale-view');
     const r=frame.row[k],current=rawFrom(frame.row,k),pending=drafts[k].get(q.day);
     const raw=value.value===undefined?pending??current:value.value;
     if(action==='draft'){
      if(typeof raw!=='string'||raw.length>80)return fail('invalid-input');
      if(raw===current)drafts[k].delete(q.day);else drafts[k].set(q.day,raw);
      refresh(false);return done();
     }
     let change;
     if(action==='save'){
      const text=typeof raw==='string'||Number.isInteger(raw)?String(raw).trim():'';
      if(!/^\d+$/.test(text))return fail('invalid-observation','没观察就留空；确实观察到零才填 0。');
      change=Core.put(q[rk(k)],{day:q.day,germinated:text},q[k].count);
     }else{
      if(r===null)return done();
      change=Core.remove(q[rk(k)],q.day,q[k].count);
     }
     if(!change.ok)return fail(change.reason,change.message);
     const draw=change.records!==q[rk(k)],next=draw?F({...q,[rk(k)]:change.records}):q,saved=keep(next,prior,draw);
     if(saved==='changed')return unchanged();
     manual=next;drafts[k].delete(q.day);refresh(draw);return done(saved);
    }
    case 'draft-conditions':{
     if(!obj(value?.a)||!obj(value?.b))return fail('invalid-configuration');
     const draft=F({a:F({...value.a}),b:F({...value.b})}),d=conditions(draft);
     conditionDraft=d.ok&&same(q,d)?null:draft;refresh(false);return done();
    }
    case 'conditions':{
     const d=conditions(value??conditionDraft);
     if(!d.ok)return fail(d.reason,d.issues[0]?.message,d.issues);
     if(!same(q,d))return fork(d);
     if(conditionDraft){conditionDraft=null;refresh(false);}return done();
    }
    case 'fork':return example||conditionDraft?fail('read-only'):fork(manual);
    case 'example':{
     const sample=typeof value==='string'&&Object.hasOwn(Core.examples??{},value)?Core.examples[value]:null;
     const next=sample&&clean({...sample,day:3},'sample');
     if(!next)return fail('invalid-example');
     // Read-only preview: neither one nor both manual books are displaced.
     example=next;conditionDraft=null;refresh(true);return done();
    }
    case 'manual':return !example?fail('not-example'):fork(example);
    case 'restore':{
     if(example)return restoreExample();
     if(!prior)return fail('no-previous-round');
     const saved=keep(prior,manual,true);if(saved==='changed')return unchanged();
     [manual,prior]=[prior,manual];[drafts,olderDrafts]=[olderDrafts,drafts];
     conditionDraft=null;refresh(true);return done(saved);
    }
    default:return fail('unknown-action');
   }
  }
  refresh(true);
  return F({getState:()=>state,getRenderState:()=>frame,dispatch,refreshStorage});
 }
 return F({create,storageKey});
});
