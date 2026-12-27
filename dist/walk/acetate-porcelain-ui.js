/* Compact controls for the existing original virtual acetate model in its
 * actual shared 3D scene. Only the host grants current rendered receipts. */
(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceAcetatePorcelainUI=a;})(globalThis,function(){'use strict';
const F=Object.freeze;
function create({document:d,root,canvas,client,core,returnFocus}={}){
 if(!d||!root||!client||['snapshot','read','action','interrupt'].some(k=>typeof client[k]!=='function')||!core?.FIELDS||!core?.presets||typeof returnFocus!=='function')return null;
 const n=(tag,text,id)=>{const e=d.createElement(tag);if(id)e.id=id;if(text!=null)e.textContent=text;return e;};
 const panel=n('section',null,'left-acetate-panel');panel.className='left-porcelain-panel left-acetate-panel';panel.hidden=true;panel.setAttribute('aria-label','酸碱平衡虚拟模型操作');
 const heading=n('div');heading.className='left-acetate-heading';const value=n('output','等待模型画面','left-acetate-reading');value.setAttribute('aria-live','polite');
 const status=n('small','模型计算 · 非实测','left-acetate-status');status.setAttribute('aria-live','polite');
 const controls=n('div');controls.className='left-acetate-actions';const more=n('div');more.className='left-acetate-more';
 const fields={},form=n('form',null,'left-acetate-params');form.hidden=true;form.noValidate=true;form.setAttribute('aria-label','模型参数草稿');
 let open=false,activeEpoch=null,lastRead=null,near=false,draft=null,queued=null,feedback='',dead=false,press=null,released=null,expectedVolume=null;
 function active(){const s=client.snapshot();return s.phase==='active'&&s.slot==='acetate'&&s.epoch===activeEpoch;}
 const button=(label,id,fn)=>{const b=n('button',label,id);b.type='button';b.addEventListener('click',fn);return b;};
 function showStatus(text){feedback=text;status.textContent=text?text+' · 模型计算 / 非实测':'模型计算 · 非实测';}
 function whole(){const r=active()?client.read():null;return r?.data?.virtualModel===true&&!r.detailOnly&&r.data.calculated===true&&r.data.measurement===false?r:null;}
 function editAction(req){if(!active()||draft||queued)return;const r=whole();if(!r){showStatus('等待当前全景');return;}
  const result=client.action('acetate',r,req);if(result?.ok){lastRead=null;showStatus(result.pending?'等待当前模型画面':'');}else showStatus('当前操作未完成');return result;}
 const exit=button('回原台','left-acetate-exit',()=>{if(active())client.interrupt('return-acetate');returnFocus();});heading.append(value,exit);
 const preset=n('select',null,'left-acetate-preset');preset.setAttribute('aria-label','原数学模型预设');for(const [key,label] of [['','模型预设'],['buffer','缓冲参照'],['weak','弱酸参照'],['salt','盐溶液参照'],['water','纯水参照'],['empty','空模型']]){const o=n('option',label);o.value=key;preset.append(o);}
 preset.addEventListener('change',()=>{const v=preset.value;preset.value='';if(v)editAction({kind:'preset',name:v});});
 const dilute=button('稀释 +20 mL','left-acetate-dilute',()=>editAction({kind:'dilute'}));const lock=button('锁定参照','left-acetate-lock',()=>editAction({kind:'lock'})),restore=button('恢复参照','left-acetate-restore',()=>editAction({kind:'restore'}));
 const probe=button('虚拟探头','left-acetate-probe',()=>{const r=whole();if(r)editAction({kind:'probe',value:r.probe==='parked'?'auto':'parked'});});
 const nearButton=button('近观刻度','left-acetate-near',()=>{if(!active()||draft||queued)return;releasePress();if(near){const result=client.action('acetate',null,{kind:'whole'});if(result?.ok){near=false;panel.removeAttribute('data-near');lastRead=null;showStatus('等待全景画面');}}else{const r=whole();if(r){panel.setAttribute('data-near','true');const result=client.action('acetate',r,{kind:'near'});if(result?.ok){near=true;lastRead=null;showStatus('等待刻度画面');}else {panel.removeAttribute('data-near');showStatus('当前近观不可用');}}}});
 const edit=button('模型参数','left-acetate-edit',()=>{if(!active()||queued)return;if(draft){cancel();return;}const r=whole();if(!r)return;draft={solution:r.solution,epoch:activeEpoch};for(const k in fields){fields[k].value=r.solution.paramsExact[k];fields[k].removeAttribute('aria-invalid');}form.hidden=false;edit.setAttribute('aria-expanded','true');showStatus('未提交模型草稿');});edit.setAttribute('aria-expanded','false');
 controls.append(preset,dilute,nearButton);more.append(lock,restore,probe,edit);
 const labels={acidV:'虚拟酸组 V',acidC:'虚拟酸组 C',saltV:'虚拟盐组 V',saltC:'虚拟盐组 C',waterV:'模型稀释量'};
 for(const k of Object.keys(core.FIELDS)){const row=n('label'),text=n('span',labels[k]),input=n('input',null,'left-acetate-'+k);input.type='text';input.inputMode='decimal';input.autocomplete='off';input.setAttribute('aria-label',labels[k]+(k.endsWith('V')?'（模型 mL）':'（模型 mol/L）'));row.append(text,input);fields[k]=input;form.append(row);}
 const buttons=n('div');buttons.className='left-acetate-actions';const apply=n('button','应用模型','left-acetate-apply');apply.type='submit';const cancelButton=button('取消','left-acetate-cancel',cancel);buttons.append(apply,cancelButton);form.append(buttons);
 function cancel(){draft=queued=null;form.hidden=true;edit.setAttribute('aria-expanded','false');showStatus('');returnFocus();}
 form.addEventListener('submit',e=>{e.preventDefault();if(!draft||!active()||draft.epoch!==activeEpoch)return;const patch={};for(const k in fields)patch[k]=fields[k].value;
  // Validate with the existing original Core, never a local substitute.
  const q=core.commit(draft.solution,patch);for(const k in fields)fields[k].removeAttribute('aria-invalid');if(!q.ok){if(fields[q.field])fields[q.field].setAttribute('aria-invalid','true');showStatus('模型参数未通过校验');return;}
  queued={patch:F(patch),solution:draft.solution,epoch:draft.epoch,attempts:0};draft=null;form.hidden=true;edit.setAttribute('aria-expanded','false');showStatus('等待无遮挡全景后应用');returnFocus();});
 panel.append(heading,status,controls,more,form);root.append(panel);
 // The existing actual near ruler supplies the only short-point target.
 // No model mutation is made by input capture, and every packet is checked
 // in full before its coordinates reach the current visual receipt gate.
 function canPoint(){return !!canvas&&['setPointerCapture','hasPointerCapture','releasePointerCapture'].every(k=>typeof root[k]==='function');}
 function releasePress(){const p=press;press=null;if(p&&typeof root.hasPointerCapture==='function'&&root.hasPointerCapture(p.id)){released={id:p.id,type:p.type};try{root.releasePointerCapture(p.id);}catch(_){released=null;}}}
 function packet(e,p,phase){
  const plain=x=>x&&x.pointerId===p.id&&x.pointerType===p.type&&x.isPrimary===true&&!x.altKey&&!x.ctrlKey&&!x.metaKey&&!x.shiftKey&&[x.timeStamp,x.clientX,x.clientY].every(Number.isFinite);
  const held=x=>plain(x)&&(x.button===-1||x.button===0)&&x.buttons===1;
  if(!plain(e)||e.timeStamp<p.last||Math.hypot(e.clientX-p.x,e.clientY-p.y)>6|| (phase==='pointerdown'?(e.button!==0||e.buttons!==1):phase==='pointerup'?(e.button!==0||e.buttons!==0):!held(e)))return false;
  let samples;try{samples=e.getCoalescedEvents?.()??[];}catch(_){return false;}if(!Array.isArray(samples))return false;
  let last=p.last;for(const x of samples){if(!held(x)||x.timeStamp<last||x.timeStamp>e.timeStamp||Math.hypot(x.clientX-p.x,x.clientY-p.y)>6)return false;last=x.timeStamp;}
  p.last=e.timeStamp;return true;
 }
 function pointer(e,phase){
  if(phase==='lostpointercapture'&&released&&released.id===e.pointerId&&released.type===e.pointerType&&(typeof root.hasPointerCapture!=='function'||!root.hasPointerCapture(e.pointerId))){released=null;return true;}
  if(phase==='pointerdown'){
   if(press){releasePress();return false;}released=null;
   if(!canPoint()||!active()||!near||draft||queued||e.target!==canvas||!Number.isFinite(e.pointerId)||!['mouse','pen','touch'].includes(e.pointerType))return false;
   const r=client.read(),p={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,last:e.timeStamp,epoch:activeEpoch,revision:r?.revision,volume:r?.data?.volumeExact};
   if(!r?.detailOnly||!r.data.rulerSelectable||!packet(e,p,phase))return false;
   try{root.setPointerCapture(p.id);}catch(_){return false;}if(!root.hasPointerCapture(p.id))return false;
   press=p;return true;
  }
  if(!press)return false;
  const p=press;if(phase==='pointercancel'||phase==='lostpointercapture'){releasePress();return false;}
  if(!canPoint()||!active()||!near||draft||queued||p.epoch!==activeEpoch||!root.hasPointerCapture(p.id)||!packet(e,p,phase)){releasePress();return true;}
  const r=client.read();if(!r?.detailOnly||!r.data.rulerSelectable||r.revision!==p.revision||r.data.volumeExact!==p.volume){releasePress();return true;}
  if(phase!=='pointerup')return true;
  const request={kind:'ruler-intent',start:[p.x,p.y],end:[e.clientX,e.clientY]};releasePress();
  const result=client.action('acetate',r,request);lastRead=null;
  if(result?.ok&&result.awaitingWhole){expectedVolume=result.volumeExact;near=false;panel.removeAttribute('data-near');showStatus('等待全景确认 '+result.volumeExact+' mL');}
  else showStatus('不可选此刻度');
  return true;
 }
 function secondary(e){if(press&&e.pointerId!==press.id)releasePress();}
 d.addEventListener?.('pointerdown',secondary,true);
 function sameText(el,s){if(el.textContent!==s)el.textContent=s;}
 function number(x){return Number.isFinite(x)?new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false}).format(x):'—';}
 function paint(r){const s=client.snapshot();if(dead||s.phase!=='active'||s.slot!=='acetate'){park();return;}
   if(activeEpoch!==s.epoch){releasePress();activeEpoch=s.epoch;lastRead=draft=queued=expectedVolume=null;near=false;form.hidden=true;edit.setAttribute('aria-expanded','false');showStatus('');}panel.hidden=false;open=true;
   const valid=r?.data?.virtualModel===true&&r.data.calculated===true&&r.data.measurement===false;
   if(press&&(!canPoint()||!valid||!r.detailOnly||!r.data.rulerSelectable||press.revision!==r.revision||press.volume!==r.data.volumeExact))releasePress();
   if(valid){lastRead=r;near=!!r.detailOnly;if(near)panel.setAttribute('data-near','true');else panel.removeAttribute('data-near');const data=r.data;
     if(near)sameText(value,'模型刻度 '+data.volumeExact+' mL');else{const p=data.pH===null?'—':(data.pHResolution==='below-resolution'||data.pHResolution==='near-neutral')&&data.neutrality!=='neutral'?(data.neutrality==='acidic'?'略低于 7':'略高于 7'):number(data.pH);sameText(value,'pH '+p+'  ·  '+data.volumeExact+' mL');}
   }else{lastRead=null;sameText(value,near?'等待刻度画面':'等待当前模型画面');}
   if(queued){const q=queued;if(q.epoch!==activeEpoch||valid&&r.solution!==q.solution||++q.attempts>2){queued=null;showStatus('草稿未应用，请重新选择');}
     else if(valid&&!r.detailOnly&&r.solution===q.solution){queued=null;const result=client.action('acetate',r,{kind:'params',patch:q.patch});lastRead=null;showStatus(result?.ok?'等待模型画面':'模型参数未应用');}}
   const ready=!!lastRead&&!near&&!queued&&!draft;
   preset.disabled=lock.disabled=probe.disabled=!ready;const amount=ready?lastRead?.data?.nextDoseExact:null;
   dilute.disabled=!ready||!amount||amount==='0';sameText(dilute,amount==='0'?'已达上限':amount&&amount!=='20'?(amount.length<=7?'补余量 +'+amount+' mL':'补足剩余量'):'稀释 +20 mL');
   dilute.title=amount&&amount!=='0'?'本次模型稀释 '+amount+' mL':'模型已无可加余量';restore.disabled=!ready||!lastRead?.baseline;edit.disabled=draft?false:!ready;nearButton.disabled=!near&&!ready||!!draft||!!queued;
   nearButton.textContent=near?'回全景':'近观刻度';probe.textContent=ready&&lastRead.probe==='parked'?'显示虚拟探头':'停放虚拟探头';
   if(valid&&!near&&ready&&r.comparison&&r.baseline&&!feedback){const dx=r.comparison.pHDelta;status.textContent='模型参照 ΔpH '+(dx===null?'低于显示分辨率':number(dx))+' · 非实测';}
   else if(valid&&feedback.startsWith('等待')&&!queued&&!draft)showStatus('');
   if(valid&&!near&&expectedVolume!==null){if(r.data.volumeExact!==expectedVolume)showStatus('刻度未应用');else showStatus('');expectedVolume=null;}
   if(near){sameText(status,valid?(canPoint()&&r.data.rulerSelectable?(feedback==='不可选此刻度'?'不可选':'点高数值'):'仅观察'):'等待刻度');status.title='点刻尺上更高的整百数字，返回全景后应用虚拟模型；精确值仍可用模型参数。';}else status.removeAttribute('title');
 }
 function park(){releasePress();if(!open&&panel.hidden)return;open=false;expectedVolume=null;activeEpoch=null;lastRead=draft=queued=null;near=false;panel.removeAttribute('data-near');panel.hidden=true;form.hidden=true;edit.setAttribute('aria-expanded','false');}
 function key(e,k){if(press&&(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||k==='escape'))releasePress();if(!active()||e.isComposing||e.keyCode===229||e.altKey||e.ctrlKey||e.metaKey)return false;if(k==='escape'){e.preventDefault();if(draft||queued)cancel();else if(near)nearButton.click();else exit.click();return true;}return false;}
 function dispose(){if(dead)return false;park();dead=true;d.removeEventListener?.('pointerdown',secondary,true);panel.remove();return true;}
 return F({element:panel,paint,park,key,pointer,dispose,ownsTarget:t=>panel.contains(t)});
}
return F({create});});
