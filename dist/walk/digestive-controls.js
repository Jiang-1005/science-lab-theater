(function(root,factory){
  'use strict';
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.ScienceDigestiveControls=factory();
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const tick=t=>String(t===0?0:t===1?10000:Math.max(1,Math.min(9999,Math.round(t*10000))));
  // Scope geometric Chrome reflow to a mounted digestive seat with genuinely
  // large text. Measurements controlling camera eligibility remain in Walk.
  function largeTypeScope(parent,element){
    const doc=parent.ownerDocument,view=doc?.defaultView,main=parent.parentElement,key='data-digestive-large-type';
    if(parent.id!=='live-bench-anchor'||!main?.matches?.('main')||!view?.matchMedia||!view.getComputedStyle)return ()=>{};
    const media=view.matchMedia('(min-width:320px) and (max-width:399px) and (min-height:430px) and (max-height:455px) and (orientation:portrait)');
    let active=false,tagged=false,observer=null,pending=null;
    const refresh=()=>{
      const applied=active&&element.parentElement===parent&&!element.hidden&&media.matches&&
       (parseFloat(view.getComputedStyle(element).fontSize)>=18||parseFloat(view.getComputedStyle(doc.documentElement).fontSize)>=22);
      if(applied===tagged)return;
      tagged=applied;
      if(tagged)main.setAttribute(key,'');else main.removeAttribute(key);
    };
    const schedule=()=>{
      if(!active||pending!==null)return;
      if(typeof view.requestAnimationFrame!=='function'){refresh();return;}
      pending=view.requestAnimationFrame(()=>{pending=null;refresh();});
    };
    return shown=>{
      if(shown===active)return;
      active=shown;
      if(shown){
        view.addEventListener('resize',schedule,{passive:true});
        if(typeof view.ResizeObserver==='function'){
          observer=new view.ResizeObserver(schedule);
          observer.observe(element);
          const bar=main.querySelector('.topbar');if(bar)observer.observe(bar);
        }
      }else{
        view.removeEventListener('resize',schedule);
        observer?.disconnect();observer=null;
        if(pending!==null)view.cancelAnimationFrame?.(pending);
        pending=null;
      }
      refresh();
    };
  }
  function build({parent,onAction,model,onExitFocus,hasRear=false,hasBolus=false}){
    if(!parent||typeof onAction!=='function'||!model?.organs||!model?.helpers)return null;
    const d=parent.ownerDocument;
    const el=(tag,text)=>{const n=d.createElement(tag);if(text)n.textContent=text;return n;};
    const element=el('section');element.hidden=true;element.className='digestive-hall-controls';element.setAttribute('aria-label','消化道操作');
    const head=el('div');head.className='digestive-hall-head';
    // Reuse the existing title cell; no extra teaching toolbar or timer.
    const s=el('button','播放');s.type='button';s.className='digestive-hall-label digestive-hall-play';s.disabled=true;
    s.addEventListener('click',()=>{if(!s.disabled)onAction('digestive-play');});
    const organ=el('strong');organ.setAttribute('role','status');
    head.append(s,organ);
    const slider=el('input');slider.type='range';slider.min='0';slider.max='10000';slider.step='1';slider.value='0';
    slider.setAttribute('aria-label','移动食团');slider.addEventListener('input',()=>onAction('seek',slider.value));
    const row=el('div');row.className='digestive-hall-actions';
    const button=(label,fn)=>{const b=el('button',label);b.type='button';b.addEventListener('click',fn);return b;};
    const prev=button('上一步',()=>onAction('step',-1)),next=button('往下走',()=>onAction('step',1)),reset=button('从头走',()=>onAction('reset'));row.append(prev,next,reset);
    const choose=el('details');const sum=el('summary','用列表选器官');choose.append(sum);
    const options=el('div');options.className='digestive-hall-choices';
    const all=[...model.organs,...model.helpers];
    const labels=new Map(all.map(o=>[o.id,o.label]));
    const picks=all.map(o=>[o.id,button(o.label,()=>{onAction('pick',o.id);choose.open=false;sum.focus({preventScroll:true});})]);
    options.append(...picks.map(([,b])=>b));choose.append(options);
    const rear=hasRear?button('背面',()=>onAction('digestive-rear')):null;
    if(rear){
      rear.className='digestive-hall-rear';rear.hidden=true;rear.setAttribute('aria-pressed','false');
      head.append(rear);
    }
    const bolus=hasBolus?button('近看食团',()=>{if(!bolus.hidden)onAction('digestive-bolus');}):null;
    const scrub=bolus?el('div'):null;
    if(bolus){
      bolus.className='digestive-hall-bolus';bolus.hidden=true;bolus.setAttribute('aria-pressed','false');
      scrub.className='digestive-hall-scrub';scrub.append(slider,bolus);
    }
    function setBolus(available,active=false,opticalHeight=Infinity){
      if(!bolus)return;
      // Share the existing parameter row, not the crowded action row.
      // Preserve a real scrubbing target and the rear optical clearance.
      const width=scrub.getBoundingClientRect?.()?.width,height=slider.getBoundingClientRect?.()?.height,
        font=parseFloat(d.defaultView?.getComputedStyle?.(scrub)?.fontSize)||13;
      const extra=bolus.hidden?Math.max(0,44-height):0;
      available=available&&Number.isFinite(width)&&Number.isFinite(extra)&&
        width-Math.max(70,font*4+14)-6>=174&&opticalHeight>=115+extra;
      if(!available&&d.activeElement===bolus)onExitFocus?.();
      bolus.hidden=!available;
      const label=active?'看全程':'近看食团',pressed=String(active);
      if(bolus.textContent!==label)bolus.textContent=label;
      if(bolus.getAttribute('aria-pressed')!==pressed)bolus.setAttribute('aria-pressed',pressed);
      return available;
    }
    function setRear(available,active=false){
      if(!rear)return;
      const pressed=String(active),label=active?'回正':'背面';
      if(!available&&d.activeElement===rear)onExitFocus?.();
      rear.hidden=!available;
      if(rear.textContent!==label)rear.textContent=label;
      if(rear.getAttribute('aria-pressed')!==pressed)rear.setAttribute('aria-pressed',pressed);
    }
    const feedback=el('p');feedback.className='digestive-hall-feedback';feedback.setAttribute('role','status');
    head.append(choose);element.append(head,scrub||slider,row,feedback);parent.append(element);
    const scopeLargeType=largeTypeScope(parent,element);
    const assign=(n,v)=>{if(n.textContent!==v)n.textContent=v;};
    let playAvailable=false,playing=false,progress=0;
    function paintPlayback(){
      const replay=progress===1,text=playing?'暂停':replay?'重播':'播放',
       aria=playing?'暂停食团路线演示':replay?'从口腔重播食团路线（非真实消化时长）':'连续演示食团路线（非真实消化时长）';
      assign(s,text);if(s.disabled===playAvailable)s.disabled=!playAvailable;
      if(s.getAttribute('aria-label')!==aria)s.setAttribute('aria-label',aria);
      if(s.getAttribute('aria-pressed')!==String(playing))s.setAttribute('aria-pressed',String(playing));
      if(s.title!==aria)s.title=aria;
    }
    function setPlayback(available,running){playAvailable=available===true;playing=running===true;paintPlayback();}
    paintPlayback();
    element.addEventListener('keydown',e=>{
      if(playing&&e.key==='Escape'&&!e.defaultPrevented&&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
        onAction('digestive-play');
      }
    });
    let day=null;
    function setDayShadowAvailable(show){
      show=show===true&&!element.hidden;
      if(!day&&!show)return;
      if(!day){
        day=button('前往日影台',()=>{if(!day.hidden)onAction('go-day-shadow');});
        day.className='digestive-hall-day-shadow';row.append(day);
      }
      if(!show&&d.activeElement===day)onExitFocus?.();
      day.hidden=!show;
    }
    function setVisible(show){
      if(!show){
        setDayShadowAvailable(false);setRear(false);setBolus(false);setPlayback(false,false);
        choose.open=false;
        if(element.contains(d.activeElement))onExitFocus?.();
      }
      element.hidden=!show;
      scopeLargeType(show);
    }
    function update(state){
      if(!state||!Number.isFinite(state.t)||state.t<0||state.t>1)return;
      progress=state.t;paintPlayback();
      const name=state.t===1?'消化道出口':labels.get(state.organId)||'';
      assign(organ,name);
      if(slider.value!==tick(state.t))slider.value=tick(state.t);
      if(slider.getAttribute('aria-valuetext')!==name)slider.setAttribute('aria-valuetext',name);
      prev.disabled=state.t===0;
      if(state.t===1&&d.activeElement===next)prev.focus({preventScroll:true});
      next.disabled=state.t===1;
      for(const [id,b] of picks)b.setAttribute('aria-pressed',String(state.guess===id));
      const comment=state.comment||'';
      assign(feedback,comment);feedback.hidden=!comment;
    }
    return Object.freeze({element,setVisible,update,setDayShadowAvailable,setRear,setBolus,setPlayback});
  }
  return Object.freeze({build});
});
