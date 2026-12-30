/* Compact crystal teacher controls, original model data only. */
(function(g,f){'use strict';const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceCrystalPanel=api;})(globalThis,function(){'use strict';
 function create({document:d,host,core,lesson,apply,record,cancel,closed,inspectCore=null}={}){
  if(!d?.createElement||!host?.append||!core?.solve||!lesson||!apply||!record||!cancel||!closed)return null;
  const E=(tag,text)=>{const x=d.createElement(tag);if(text!==undefined)x.textContent=text;return x;},S=(name,id,items)=>{const x=E('select');x.id=id;x.setAttribute('aria-label',name);for(const [v,n]of items){const o=E('option',n);o.value=v;x.append(o);}return x;},input=(id,label,type='text')=>{const n=E('input');n.id=id;n.type=type;n.setAttribute('aria-label',label);return n;},button=(id,label,run)=>{const n=E('button',label);n.type='button';n.id=id;n.addEventListener('click',e=>{if(visible(n)&&!n.disabled){e.preventDefault();run();}});return n;};
  const row=(n,x)=>{const l=E('label');l.append(E('span',n),x);return l;};
  const root=E('section');root.id='crystal-teacher';root.className='crystal-teacher';root.setAttribute('aria-label','晶胞模型参数与计数');root.hidden=true;
  const bar=E('div');bar.className='crystal-teacher-bar';
  const edit=button('crystal-hall-edit','参数 / 计数',()=>{if(mode==='edit')closeEdit();else{mode='edit';paint();}}),
   take=button('crystal-hall-record','记一次',()=>{const ok=record();message=ok?'已记录模型':'当前未提交的图像不能记录';setText(take,ok?'已记':'重试');paint();}),
   history=button('crystal-hall-history','记录 0',()=>{if(mode==='history'){mode='bar';closed();}else if(!lesson.state().dirty)mode='history';paint();});
  bar.append(edit,take,history);
  const more=E('div');more.className='crystal-teacher-details';const form=E('form');form.id='crystal-hall-form';
  const structure=S('晶格结构','crystal-hall-kind',[['nacl','氯化钠 NaCl'],['sc','简单立方 X'],['bcc','体心立方 X'],['fcc','面心立方 X']]),a=input('crystal-hall-a','模型边长 a，nm'),layout=S('晶胞布局','crystal-hall-layout',[['single','仅单胞'],['neighbors','相邻六面'],['block','2 × 2 × 2']]),
   view=S('观察方式','crystal-hall-mode',[['whole','完整球'],['cut','切开看'],['share','共享放大'],...(lesson.supportsCoordination?[['coord','配位最近邻']]:[])]),coordSite=S('配位中心格点','crystal-hall-coord',[]),focus=S('位置','crystal-hall-focus',[['all','全部'],['corner','顶点'],['edge','棱心'],['face','面心'],['body','体心']]),size=input('crystal-hall-size','球体显示比例，百分数','number'),sep=input('crystal-hall-expansion','共享分离度，百分数','number');
  a.inputMode='decimal';a.maxLength=96;size.min='70';size.max='130';size.step='5';sep.min='0';sep.max='100';sep.step='5';
  const coordRow=row('中心格点',coordSite);coordRow.hidden=true;const expansionRow=row('共享分离 %',sep),fieldRows=E('div');fieldRows.className='crystal-teacher-fields';fieldRows.append(row('晶格',structure),row('边长 nm',a),row('布局',layout),row('观察',view),row('位置',focus),row('球体 %',size),coordRow,expansionRow);
  const submit=E('button','应用');submit.type='submit';submit.id='crystal-hall-apply';const dismiss=button('crystal-hall-cancel','取消',closeEdit),actions=E('div');actions.className='crystal-teacher-actions';actions.append(submit,dismiss);
  const error=E('small');error.id='crystal-hall-message';error.setAttribute('role','status');form.append(fieldRows,actions,error);
  const reading=E('div');reading.id='crystal-hall-reading';reading.className='crystal-teacher-reading';more.append(form,reading);
  const records=E('div');records.id='crystal-hall-records';records.className='crystal-teacher-details';const close=button('crystal-hall-close-records','收起记录',()=>{mode='bar';closed();paint();}),rows=E('div');records.append(close,rows);
  root.append(bar,more,records);host.append(root);
  let mode='bar',phase='idle',present=false,message='',rev=-1,recordsCount=-1,dirtyWas=null,fields=[structure,a,layout,view,focus,size,sep,coordSite],dead=false;
  function visible(n){if(!n||!root.contains(n))return false;for(let x=n;x;x=x.parentElement){if(x.hidden)return false;if(x===root)return true;}return false;}
  function setText(n,v){if(n.textContent!==v)n.textContent=v;}
  let siteStructure=null;
  function adapt(){const share=view.value==='share',coord=view.value==='coord';layout.disabled=share||coord||!present;expansionRow.hidden=!share;coordRow.hidden=!coord;coordSite.disabled=!coord||!present;focus.disabled=coord||!present;
   if(coord){layout.value='single';focus.value='all';const q=core.solve({structure:structure.value,a:'.564'});if(q?.ok&&siteStructure!==q.structure){siteStructure=q.structure;const prev=coordSite.value;coordSite.replaceChildren();for(const s of q.sites){const o=E('option',(s.element==='Na'?'Na⁺':s.element==='Cl'?'Cl⁻':'X')+' · ('+s.grid.map(x=>x/2).join(', ')+')');o.value=s.id;coordSite.append(o);}const shell=inspectCore?.coordination(q);coordSite.value=q.sites.some(x=>x.id===prev)?prev:shell?.siteId??q.sites[0].id;}}
   if(share){layout.value='single';const q=core.solve({structure:structure.value,a:'.564'});if(focus.value==='all'||!q?.samples?.[focus.value])focus.value='corner';}
  }
  function sync(){const s=lesson.state().current,c=s.config;structure.value=s.solution.structure;a.value=s.solution.aExact;layout.value=c.layout;view.value=c.mode;focus.value=c.focus;size.value=String(c.sizePercent);sep.value=String(c.expansion);adapt();if(c.mode==='coord'&&c.siteId)coordSite.value=c.siteId;}
  function closeEdit(){cancel();mode='bar';message='';sync();closed();paint();}
  for(const n of fields){n.addEventListener('input',()=>{if(mode!=='edit'||!present)return;lesson.draft(true);adapt();message='草稿未应用；下面仍是上次已应用数据。';paint();});n.addEventListener('change',()=>{if(mode!=='edit'||!present)return;lesson.draft(true);adapt();message='草稿未应用；下面仍是上次已应用数据。';paint();});}
  form.addEventListener('submit',e=>{e.preventDefault();if(mode!=='edit'||!present||submit.disabled)return;
   const result=apply({structure:structure.value,a:a.value,layout:layout.value,mode:view.value,focus:focus.value,expansion:view.value==='share'?Number(sep.value):0,sizePercent:Number(size.value),...(view.value==='coord'?{siteId:coordSite.value}:{})});
   if(result?.ok){mode='bar';message='';}else message=result?.message||'当前无法应用；已应用模型仍保留。';paint();
  });
  function textCount(r){return Object.entries(r.totals).map(([k,n])=>(k==='Na'?'Na⁺':k==='Cl'?'Cl⁻':'X')+' '+n).join(' · ');}
  function ledger(s){const r=s.read,head=E('b','已应用 · '+s.solution.model.label+' · '+textCount(r)),dim=E('p','a '+r.aExact+' nm；V '+(r.volumeExact.length<=18?r.volumeExact:'≈ '+r.volumeNm3.toFixed(8))+' nm³');dim.title='精确模型体积 '+r.volumeExact+' nm³';const tab=E('table'),titles=E('tr');for(const v of ['位置','格点数','份额','计入'])titles.append(E('th',v));tab.append(titles);for(const q of r.ledger){const tr=E('tr');for(const v of [q.label,String(q.count),q.share,q.contribution])tr.append(E('td',v));tab.append(tr);}
   const note=E('small',r.shared?'所选格点由 '+r.shared.pieces+' 个晶胞共享，本晶胞 '+r.shared.referenceFraction+'；球和边线仅为结构示意。':'本晶胞计数不包含邻格；球与边线仅为结构示意。');reading.replaceChildren(head,dim,tab,note);if(r.coordination){const s=r.coordination,center=s.center,counts=Object.entries(s.elementCounts).map(([k,n])=>(k==='Na'?'Na⁺':k==='Cl'?'Cl⁻':'X')+' '+n).join(' · ');const read=E('p','中心 '+(center.element==='Na'?'Na⁺':center.element==='Cl'?'Cl⁻':'X')+' · '+s.count+' 个最近邻（'+counts+'） · '+Number(s.distanceNm.toPrecision(7))+' nm');read.id='crystal-hall-coord-reading';reading.append(read,E('small','原周期几何模型；含胞外 '+s.outsideReferenceCount+' 个邻点。导线只是最近邻示意，不表示化学键。'));}if(r.modelCountDensity!==null)reading.append(E('small','模型数密度 ≈ '+r.modelCountDensity+' 式单位/nm³'));
  }
  function paintRecords(a){rows.replaceChildren();if(!a.length){rows.append(E('p','还没有模型记录。'));return;}const tab=E('table'),head=E('tr');for(const x of ['结构','边长 nm / V nm³','本胞计数','观察'])head.append(E('th',x));tab.append(head);
   for(const x of a){const tr=E('tr'),cell=E('td',x.read.aExact),observation=E('td');
    if(x.config.mode==='coord'){const q=x.read.coordination,ion=k=>k==='Na'?'Na⁺':k==='Cl'?'Cl⁻':'X';
     observation.textContent='配位 '+ion(q.center.element)+'→'+Object.entries(q.elementCounts).map(([k,n])=>n+ion(k)).join(' · ');
     observation.append(E('small','('+q.center.grid.map(n=>n===1?'½':String(n/2)).join(',')+') · '+Number(q.distanceNm.toPrecision(7))+' nm'));
    }else observation.textContent=x.config.mode==='share'?'共享 '+x.read.shared?.referenceFraction:x.config.mode==='cut'?'切开':'完整';
    cell.title='精确模型体积 '+x.read.volumeExact+' nm³';cell.append(E('small','V '+(x.read.volumeExact.length<=18?x.read.volumeExact:'≈ '+x.read.volumeNm3.toFixed(8))));tr.append(E('td',core.structures[x.structure].label),cell,E('td',textCount(x.read)),observation);tab.append(tr);}rows.append(tab);
  }
  function paint(next=phase,ready=present){if(dead)return;phase=next;present=ready;const t=lesson.state(),r=t.current;root.hidden=!['ready','verify'].includes(phase);
   more.hidden=mode!=='edit'||root.hidden;records.hidden=mode!=='history'||root.hidden;edit.disabled=!present;take.disabled=!present||mode!=='bar'||!t.recordEligible;history.disabled=!present||t.dirty||mode==='edit';submit.disabled=!present;dismiss.disabled=!present;
   if(mode!=='edit')for(const n of fields)n.disabled=true;else{for(const n of fields)n.disabled=!present;adapt();}
   if(rev!==r.revision){rev=r.revision;const c=r.read.coordination,ion=c?.center.element==='Na'?'Na⁺':c?.center.element==='Cl'?'Cl⁻':'X';setText(edit,c?ion+' · '+c.count+'邻':'参数 / 计数');edit.setAttribute('aria-label',c?ion+'中心，'+c.count+'个最近邻；参数 / 计数':'参数 / 计数');edit.title=c?'查看配位详细数据；点可见格点重新选择中心':'参数 / 计数；单胞全部位置可点格点看配位';setText(take,'记一次');ledger(r);if(!t.dirty)sync();}
   if(recordsCount!==t.records.length){recordsCount=t.records.length;setText(history,'记录 '+recordsCount+'/'+t.recordLimit);paintRecords(t.records);}
   if(dirtyWas!==t.dirty){dirtyWas=t.dirty;if(!t.dirty&&mode==='edit')sync();}
   setText(error,message);take.title=message;root.setAttribute('data-expanded',mode==='bar'?'false':'true');
  }
  sync();paint();
  return freeze({root,paint,collapsed:()=>mode==='bar',allows(e){const n=e.target;return visible(n)&&!n.disabled&&['INPUT','SELECT','BUTTON','TEXTAREA'].includes(n.tagName)&&e.key!=='Escape';},
   compact(){mode='bar';message='';sync();},error(text){message=text;paint();},dispose(){dead=true;root.remove();}});
 }
 const freeze=Object.freeze;return freeze({create});
});