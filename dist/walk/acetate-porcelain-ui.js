/* Compact controls for the existing original virtual acetate model in its
 * actual shared 3D scene. Only the host grants current rendered receipts. */
(function(g,f){'use strict';const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else g.ScienceAcetatePorcelainUI=a;})(globalThis,function(){'use strict';
const F=Object.freeze;
function create({document:d,root,client,core,returnFocus}={}){
 if(!d||!root||!client||['snapshot','read','action','interrupt'].some(k=>typeof client[k]!=='function')||!core?.FIELDS||!core?.presets||typeof returnFocus!=='function')return null;
 const n=(tag,text,id)=>{const e=d.createElement(tag);if(id)e.id=id;if(text!=null)e.textContent=text;return e;};
 const panel=n('section',null,'left-acetate-panel');panel.className='left-porcelain-panel left-acetate-panel';panel.hidden=true;panel.setAttribute('aria-label','酸碱平衡虚拟模型操作');
 const heading=n('div');heading.className='left-acetate-heading';const value=n('output','等待模型画面','left-acetate-reading');value.setAttribute('aria-live','polite');
 const status=n('small','模型计算 · 非实测','left-acetate-status');status.setAttribute('aria-live','polite');
 const controls=n('div');controls.className='left-acetate-actions';const more=n('div');more.className='left-acetate-more';
 const fields={},form=n('form',null,'left-acetate-params');form.hidden=true;form.noValidate=true;form.setAttribute('aria-label','模型参数草稿');
 let open=false,activeEpoch=null,lastRead=null,near=false,draft=null,queued=null,feedback='',dead=false;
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
 const nearButton=button('近观刻度','left-acetate-near',()=>{if(!active()||draft||queued)return;if(near){const result=client.action('acetate',null,{kind:'whole'});if(result?.ok){near=false;panel.removeAttribute('data-near');lastRead=null;showStatus('等待全景画面');}}else{const r=whole();if(r){panel.setAttribute('data-near','true');const result=client.action('acetate',r,{kind:'near'});if(result?.ok){near=true;lastRead=null;showStatus('等待刻度画面');}else {panel.removeAttribute('data-near');showStatus('当前近观不可用');}}}});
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
 function sameText(el,s){if(el.textContent!==s)el.textContent=s;}
 function number(x){return Number.isFinite(x)?new Intl.NumberFormat('zh-CN',{maximumFractionDigits:3,useGrouping:false}).format(x):'—';}
 function paint(r){const s=client.snapshot();if(dead||s.phase!=='active'||s.slot!=='acetate'){park();return;}
   if(activeEpoch!==s.epoch){activeEpoch=s.epoch;lastRead=draft=queued=null;near=false;form.hidden=true;edit.setAttribute('aria-expanded','false');showStatus('');}panel.hidden=false;open=true;
   const valid=r?.data?.virtualModel===true&&r.data.calculated===true&&r.data.measurement===false;
   if(valid){lastRead=r;near=!!r.detailOnly;if(near)panel.setAttribute('data-near','true');else panel.removeAttribute('data-near');const data=r.data;
     if(near)sameText(value,'模型刻度 '+data.volumeExact+' mL');else{const p=data.pH===null?'—':(data.pHResolution==='below-resolution'||data.pHResolution==='near-neutral')&&data.neutrality!=='neutral'?(data.neutrality==='acidic'?'略低于 7':'略高于 7'):number(data.pH);sameText(value,'pH '+p+'  ·  '+data.volumeExact+' mL');}
   }else{lastRead=null;sameText(value,near?'等待刻度画面':'等待当前模型画面');}
   if(queued){const q=queued;if(q.epoch!==activeEpoch||valid&&r.solution!==q.solution||++q.attempts>2){queued=null;showStatus('草稿未应用，请重新选择');}
     else if(valid&&!r.detailOnly&&r.solution===q.solution){queued=null;const result=client.action('acetate',r,{kind:'params',patch:q.patch});lastRead=null;showStatus(result?.ok?'等待模型画面':'模型参数未应用');}}
   const ready=!!lastRead&&!near&&!queued&&!draft;
   preset.disabled=dilute.disabled=lock.disabled=probe.disabled=!ready;restore.disabled=!ready||!lastRead?.baseline;edit.disabled=draft?false:!ready;nearButton.disabled=!near&&!ready||!!draft||!!queued;
   nearButton.textContent=near?'回全景':'近观刻度';probe.textContent=ready&&lastRead.probe==='parked'?'显示虚拟探头':'停放虚拟探头';
   if(valid&&!near&&ready&&r.comparison&&r.baseline&&!feedback){const dx=r.comparison.pHDelta;status.textContent='模型参照 ΔpH '+(dx===null?'低于显示分辨率':number(dx))+' · 非实测';}
   else if(valid&&feedback.startsWith('等待')&&!queued&&!draft)showStatus('');
 }
 function park(){if(!open&&panel.hidden)return;open=false;activeEpoch=null;lastRead=draft=queued=null;near=false;panel.removeAttribute('data-near');panel.hidden=true;form.hidden=true;edit.setAttribute('aria-expanded','false');}
 function key(e,k){if(!active()||e.isComposing||e.keyCode===229||e.altKey||e.ctrlKey||e.metaKey)return false;if(k==='escape'){e.preventDefault();if(draft||queued)cancel();else if(near)nearButton.click();else exit.click();return true;}return false;}
 function dispose(){if(dead)return false;park();dead=true;panel.remove();return true;}
 return F({element:panel,paint,park,key,dispose,ownsTarget:t=>panel.contains(t)});
}
return F({create});});
