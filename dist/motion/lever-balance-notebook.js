/* Native classroom controls around the immutable lever evidence component. */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory(require('./lever-balance-evidence.js'));
  else if(typeof define==='function'&&define.amd)define([],()=>factory(root.LeverBalanceEvidence));
  else root.LeverBalanceNotebook=factory(root.LeverBalanceEvidence);
})(typeof globalThis==='object'?globalThis:this,function leverNotebook(Evidence){
  'use strict';
  const mounted=new WeakMap(),names=['left','balanced','right'],ids=['a','b','c'];
  let serial=0;
  const noop=()=>{};
  const good=(n)=>n===1||n===2;
  const setText=(n,s)=>{if(n.textContent!==s)n.textContent=s;};
  const show=(n,x)=>{if(n.hidden===x)n.hidden=!x;};
  const safe=(run,otherwise)=>{try{return run();}catch(_){return otherwise;}};
  function key(s){
    const p=s?.paramsExact;
    if(s?.ok!==true||typeof p?.g!=='string'||!p.loads||!Evidence?.model({solution:s})?.ok)return null;
    const set=ids.map(id=>{
      const l=p.loads[id];
      if(l==null)return id==='c'?null:undefined;
      return typeof l.mass==='string'&&typeof l.position==='string'?[l.mass,l.position]:undefined;
    });
    return set.includes(undefined)?null:JSON.stringify([p.g,...set]);
  }

  function shell(id){
    return '<section data-lb-notebook aria-label="杠杆实验记录" tabindex="-1"><style>'+
      '[data-lb-notebook] {min-width:0;color:#254552}' +
      '[data-lb-notebook] [hidden] {display:none!important}' +
      '[data-lb-notebook] .lbn-row,[data-lb-notebook] .lbn-records,[data-lb-notebook] .lbn-guesses '+
      '{display:flex;flex-wrap:wrap;align-items:center;gap:5px 8px;margin:.35rem 0;min-width:0}' +
      '[data-lb-notebook] button,[data-lb-notebook] select {box-sizing:border-box;min-height:36px;max-width:100%;font:inherit}' +
      '[data-lb-notebook] fieldset {min-width:0;border:1px solid #d3e2e3;border-radius:9px;padding:.45rem .6rem;margin:0}' +
      '[data-lb-notebook] .lbn-guesses label {display:inline-flex;align-items:center;gap:3px;min-height:34px;white-space:nowrap}' +
      '[data-lb-notebook] .lbn-note {font-size:.88em;line-height:1.45;margin:.45rem 0;color:#486772;overflow-wrap:anywhere}' +
      '[data-lb-notebook] table th,[data-lb-notebook] table td {overflow-wrap:anywhere;word-break:normal}' +
      '[data-lb-notebook] :focus-visible {outline:2px solid #1b6487;outline-offset:2px}' +
      '</style><fieldset data-lbn="guesses"><legend>先预测水平释放时会怎样</legend><div class="lbn-guesses">'+
      '<label><input type="radio" name="'+id+'-guess" value="left" data-lbn="left">负刻度端先下</label>'+
      '<label><input type="radio" name="'+id+'-guess" value="balanced" data-lbn="balanced">净力矩为零</label>'+
      '<label><input type="radio" name="'+id+'-guess" value="right" data-lbn="right">正刻度端先下</label>'+
      '</div></fieldset><div class="lbn-row">'+
      '<button type="button" data-lbn="toggle" aria-expanded="false" aria-controls="'+id+'-ledger">展开力矩账</button>'+
      '<button type="button" data-lbn="save">保存本组</button>'+
      '<label data-lbn="replace-label" hidden>替换对照 <select aria-label="选择要替换的已存对照" data-lbn="replace">'+
      '<option value="" selected disabled>选择一组</option><option value="1">对照 1</option><option value="2">对照 2</option></select></label></div>'+
      '<p role="status" aria-live="polite" data-lbn="status" class="lbn-note"></p>'+
      '<div class="lbn-records" data-lbn="record-controls" hidden>'+
      '<label data-lbn="view-label">查看记录 <select aria-label="选择要查看的已存对照" data-lbn="view">'+
      '<option value="all">全部对照</option><option value="1">对照 1</option><option value="2">对照 2</option></select></label>'+
      '<button type="button" data-lbn="clear-one">清除所选</button>'+
      '<button type="button" data-lbn="clear-all">清除全部</button></div>'+
      '<div data-lbn="ledger" id="'+id+'-ledger" style="min-width:0"></div>'+
      '<p data-lbn="boundary" class="lbn-note" hidden></p><p data-lbn="teacher" class="lbn-note" hidden></p></section>';
  }

  function mount({host,readSolution,canUse=()=>true,onUpdate=noop,showRecordSwitch=true,showMethod=false,classroomText='试着只改一项，再保存第二组。'}={}){
    if(!host||typeof host.querySelector!=='function'||typeof readSolution!=='function'||typeof Evidence?.create!=='function')return null;
    if(mounted.has(host))return mounted.get(host);
    const id='lever-nb-'+(++serial),e=Evidence.create();
    host.innerHTML=shell(id);
    const wrapper=host.querySelector('[data-lb-notebook]'),node=k=>host.querySelector('[data-lbn="'+k+'"]');
    const n={};
    for(const k of ['guesses',...names,'toggle','save','replace-label','replace','status','record-controls',
      'view-label','view','clear-one','clear-all','ledger','boundary','teacher'])n[k]=node(k);
    if(!wrapper||Object.values(n).some(x=>!x))return null;
    const optionsOf=x=>Array.from(x.options??[]);
    let current=null,lastValid=null,ready=false,structureKey=null,prediction=null,expanded=false,
      replaceSlot=null,viewSlot=null,notice='',disposed=false,emitting=false,lastReport=null;
    const listeners=[];
    const on=(control,type,cb)=>{control.addEventListener(type,cb);listeners.push([control,type,cb]);};
    function state(){
      return Object.freeze({ready,structureKey,prediction,expanded,records:e.getRecords(),viewSlot,replaceSlot});
    }
    function report(){
      const s=state(),last=lastReport;
      const different=!last||last.ready!==s.ready||last.structureKey!==s.structureKey||last.expanded!==s.expanded||
        last.prediction!==s.prediction||last.viewSlot!==s.viewSlot||last.replaceSlot!==s.replaceSlot||
        last.records.length!==s.records.length||last.records.some((r,i)=>r!==s.records[i]);
      if(different){
        lastReport=s;
        if(!emitting&&typeof onUpdate==='function'){
          emitting=true;safe(()=>onUpdate(s));emitting=false;
        }
      }
      return s;
    }
    function ingest(){
      const source=safe(()=>readSolution(),null),nowKey=key(source);
      const allowed=nowKey!==null&&safe(()=>typeof canUse==='function'?canUse(source)===true:canUse===true,false);
      const changed=nowKey!==structureKey,gateChanged=allowed!==ready;
      if(changed||gateChanged){
        prediction=null;expanded=false;replaceSlot=null;
        notice=allowed?(lastValid?'摆法或参数已更新，请重新预测。':'先选一个预测，再展开力矩账。'):
          nowKey===null?'这时没有可核对的摆法。已存对照不会丢。':'参数尚未应用。旧力矩账已收起，已存对照保留。';
      }
      if(allowed)lastValid=source;
      if(!notice&&!allowed)notice='先摆好杠杆，再来记录。';
      current=source;structureKey=nowKey;ready=allowed;
    }
    function render(){
      if(disposed)return state();
      ingest();
      const records=e.getRecords(),full=records.length===2;
      if(viewSlot!==null&&!records.some(r=>r.slot===viewSlot))viewSlot=null;
      if(replaceSlot!==null&&!full)replaceSlot=null;
      for(const k of names){n[k].checked=prediction===k;n[k].disabled=!ready;}
      n.guesses.disabled=!ready;
      n.toggle.disabled=!ready||prediction===null;
      n.toggle.setAttribute('aria-expanded',String(expanded&&ready));
      setText(n.toggle,expanded?'收起力矩账':'展开力矩账');
      n.save.disabled=!ready||!expanded||(full&&!good(replaceSlot));
      setText(n.save,full?'替换本组':'保存本组');
      show(n['replace-label'],full&&ready&&expanded);
      n.replace.disabled=!full||!expanded||!ready;n.replace.value=String(replaceSlot??'');
      show(n['record-controls'],records.length>0);
      show(n['view-label'],showRecordSwitch&&records.length>0);
      show(n['clear-one'],showRecordSwitch&&records.length>0);
      n['clear-one'].disabled=viewSlot===null||!showRecordSwitch;
      n['clear-all'].disabled=records.length===0;
      n.view.disabled=records.length===0||!showRecordSwitch;
      for(const opt of optionsOf(n.view))if(opt.value!=='all')opt.disabled=!records.some(r=>String(r.slot)===opt.value);
      n.view.value=viewSlot===null?'all':String(viewSlot);
      setText(n.status,notice);
      const shownRecords=viewSlot===null?records:records.filter(r=>r.slot===viewSlot);
      Evidence.render(n.ledger,{solution:ready?current:lastValid,prediction:ready?prediction:null,
        expanded:ready&&expanded,showMethod:showMethod===true,records:shownRecords});
      const balance=ready&&expanded&&current.sign===0&&current.sides.left.torque!==0&&current.sides.right.torque!==0;
      show(n.boundary,ready&&expanded);
      setText(n.boundary,ready&&expanded?
        (balance?'两侧的力矩大小均非零，因为方向相反才互相抵消。':'')+
        '受力箭头只画砝码重力，未画支点的支承反力。':'');
      const teacher=typeof classroomText==='string'?classroomText:'';
      show(n.teacher,ready&&expanded&&!!teacher);
      setText(n.teacher,ready&&expanded?teacher:'');
      return report();
    }
    function focusIfNeeded(hadFocus,to){
      if(!hadFocus)return;
      if(to&&typeof to.focus==='function')safe(()=>to.focus());
    }
    function clearSlot(slot){
      if(disposed||slot!==undefined&&!good(slot))return 0;
      const removed=e.clear(slot);
      if(removed){
        notice=slot===undefined?'已清除 '+removed+' 组对照。':'已清除对照 '+slot+'。';
        if(viewSlot===slot||slot===undefined)viewSlot=null;
        replaceSlot=null;render();
      }
      return removed;
    }

    for(const k of names)on(n[k],'change',()=>{
      ingest();if(!ready||!n[k].checked)return;
      if(prediction===k)return;
      prediction=k;expanded=false;replaceSlot=null;
      notice='已选预测。点「展开力矩账」核对。';render();
    });
    on(n.toggle,'click',()=>{
      ingest();if(!ready||!prediction){render();return;}
      expanded=!expanded;replaceSlot=null;
      notice=expanded?'力矩账已展开。':'力矩账已收起。';render();
    });
    on(n.replace,'change',()=>{
      ingest();
      const k=Number(n.replace.value);
      replaceSlot=ready&&expanded&&e.getRecords().length===2&&good(k)?k:null;
      if(replaceSlot!==null)notice='再点保存按钮，替换对照 '+replaceSlot+'。';
      render();
    });
    on(n.save,'click',()=>{
      ingest();
      if(!ready||!expanded||!prediction){render();return;}
      const hadFocus=host.ownerDocument?.activeElement===n.save;
      const full=e.getRecords().length===2;
      if(full&&!good(replaceSlot)){notice='两组都已保存，请先选择要替换的一组。';render();return;}
      const r=e.record(current,{prediction,expanded,slot:full?replaceSlot:undefined});
      if(r.ok){
        notice=(full?'已替换对照 ':'已保存为对照 ')+r.entry.slot+'。';
        replaceSlot=null;if(viewSlot!==null)viewSlot=r.entry.slot;
      }else if(r.code==='duplicate')notice='这组摆法已保存，不重复添一条。';
      else notice='未保存这组，先核对当前摆法。';
      render();
      if(r.ok&&e.getRecords().length===2)focusIfNeeded(hadFocus,n.replace);
    });
    on(n.view,'change',()=>{
      const k=Number(n.view.value);
      viewSlot=showRecordSwitch&&good(k)&&e.getRecords().some(r=>r.slot===k)?k:null;
      render();
    });
    on(n['clear-one'],'click',()=>{
      const hadFocus=host.ownerDocument?.activeElement===n['clear-one'];
      if(good(viewSlot)&&clearSlot(viewSlot))focusIfNeeded(hadFocus,e.getRecords().length?n.view:(!n.save.disabled?n.save:wrapper));
    });
    on(n['clear-all'],'click',()=>{
      const hadFocus=host.ownerDocument?.activeElement===n['clear-all'];
      if(clearSlot())focusIfNeeded(hadFocus,!n.save.disabled?n.save:wrapper);
    });
    function dispose(){
      if(disposed)return;
      disposed=true;
      for(const [el,type,fn] of listeners)el.removeEventListener(type,fn);
      safe(()=>wrapper.remove());
      if(mounted.get(host)===controller)mounted.delete(host);
    }
    const controller=Object.freeze({render,getState:state,clear:clearSlot,dispose});
    mounted.set(host,controller);render();return controller;
  }
  return Object.freeze({mount});
});
