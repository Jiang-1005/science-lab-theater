(function (g) {
  'use strict';
  function build({parent,onAction,withDuration=false,withTarget=false,withRecords=false,withReader=false}={}) {
    if(!parent?.ownerDocument||typeof onAction!=='function')throw new TypeError('A bench control parent and action callback are required');
    const doc=parent.ownerDocument, el=doc.createElement('section');
    el.className='live-water-controls';el.hidden=true;el.setAttribute('aria-label','水位对照操作');
    const readings=doc.createElement('dl');readings.className='live-water-readings';
    if(withDuration)el.className+=' live-water-with-duration';
    function reading(label) {
      const item=doc.createElement('div'), name=doc.createElement('dt'), value=doc.createElement('dd');
      name.textContent=label;value.textContent='—';item.append(name,value);readings.append(item);return value;
    }
    const clock=reading('时间'),open=reading('定时槽'),closed=reading('反馈槽');
    const durationChoices=[0,2,4];let durationSelect=null,durationAllowed=false,historyOpen=false,currentState=null,recordStatus=null,recordState=null,lastRows=null,clearArmed=false;
    if(withDuration){
      const cell=doc.createElement('div'),name=doc.createElement('dt'),value=doc.createElement('dd');
      const label=doc.createElement('label'),visibleName=doc.createElement('span');
      cell.className='live-water-duration-cell';name.className='live-water-sr-only';name.textContent='定时开泵时长';
      label.className='live-water-duration-label';visibleName.textContent='定时开泵';
      durationSelect=doc.createElement('select');durationSelect.disabled=true;durationSelect.setAttribute('aria-label','定时开泵时长');
      for(const n of durationChoices){const o=doc.createElement('option');o.value=String(n);o.textContent=n+' s';durationSelect.append(o);}
      durationSelect.addEventListener('change',()=>{const raw=durationSelect.value,n=Number(raw);if(!el.hidden&&!historyOpen&&durationAllowed&&raw!==''&&durationChoices.includes(n))onAction('duration',n);});
      label.append(visibleName,durationSelect);value.append(label);cell.append(name,value);readings.append(cell);
    }
    let targetSelect=null,targetAllowed=false;
    if(withTarget){
      el.className+=' live-water-with-target';
      const cell=doc.createElement('div'),name=doc.createElement('dt'),value=doc.createElement('dd'),
        label=doc.createElement('label'),caption=doc.createElement('span');
      cell.className='live-water-target-cell';name.className='live-water-sr-only';name.textContent='反馈目标水位（厘米）';
      label.className='live-water-duration-label';caption.textContent='目标 cm';
      targetSelect=doc.createElement('select');targetSelect.disabled=true;
      targetSelect.setAttribute('aria-label','反馈目标水位（厘米）');
      for(let n=20;n<=65;n++){const o=doc.createElement('option');o.value=String(n);o.textContent=String(n);targetSelect.append(o);}
      targetSelect.addEventListener('change',()=>{
        const raw=targetSelect.value,n=Number(raw);
        if(!el.hidden&&!historyOpen&&targetAllowed&&raw!==''&&Number.isInteger(n)&&n>=20&&n<=65)onAction('target',n);
      });
      label.append(caption,targetSelect);value.append(label);cell.append(name,value);readings.append(cell);
    }
    const buttons=doc.createElement('div');buttons.className='live-water-buttons';
    let restartOnPlay=false;
    const make=(text,name,verb=text)=>{
      const b=doc.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',verb);
      b.addEventListener('click',()=>{
        if(el.hidden||historyOpen)return;
        // Like the original lesson, start a new run at the exact endpoint.
        // The existing reset command keeps the selected timer duration.
        if(name==='toggle'&&restartOnPlay)onAction('reset');
        onAction(name);
      });buttons.append(b);return b;
    };
    const toggle=make('开始','toggle','开始水位对照');
    const stepButton=make('＋1 秒','step','前进一秒'),perturbButton=make('扰动','perturb',withDuration?'看两槽扰动时刻':'对两槽同时施加扰动');make('复位','reset',withDuration?'回到零秒，保留定时开泵时长':'重置水位对照');
    let readerButton=null,readerAvailable=false,readerNear=false,faultSelect=null,faultReady=false;
    let save=null,extra=null,probe=null,review=null,history=null,historyCount=null,clear=null,back=null,pickA=null,pickB=null,viewA=null,viewB=null;
    if(withRecords){
      el.className+=' live-water-with-records';
      save=make('记一次','water-record-save','保存当前双水箱模型观察');save.className='live-water-record-save';save.disabled=true;
      extra=doc.createElement('div');extra.className='live-water-record-strip';
      probe=doc.createElement('output');probe.className='live-water-held-reading';probe.setAttribute('aria-label','闭环探头最后一次采样');probe.textContent='探头待画面';
      review=doc.createElement('button');review.type='button';review.className='live-water-review';review.hidden=true;review.disabled=true;
      review.addEventListener('click',()=>{if(!el.hidden&&!review.disabled&&!review.hidden)openHistory(true);});
      if(withReader){
        readerButton=doc.createElement('button');readerButton.type='button';readerButton.className='live-water-probe-reader';readerButton.disabled=true;
        readerButton.setAttribute('aria-label','近看闭环探头控制箱');readerButton.setAttribute('aria-pressed','false');
        readerButton.append(probe);readerButton.addEventListener('click',()=>{if(!el.hidden&&!historyOpen&&!readerButton.disabled)onAction('water-read-probe');});
        faultSelect=doc.createElement('select');faultSelect.className='live-water-fault-select';faultSelect.hidden=true;faultSelect.disabled=true;
        faultSelect.setAttribute('aria-label','探头模拟条件（仅零秒暂停时设置）');
        for(const [value,label] of [['normal','探头正常'],['8','8秒模拟断线']]){const o=doc.createElement('option');o.value=value;o.textContent=label;faultSelect.append(o);}
        faultSelect.addEventListener('change',()=>{
          if(!el.hidden&&!historyOpen&&readerNear&&faultReady&&!faultSelect.hidden&&!faultSelect.disabled&&
             currentState?.t===0&&!currentState.running&&['normal','8'].includes(faultSelect.value))onAction('sensor-fault',faultSelect.value);
          faultSelect.value=currentState?.faultAt===8?'8':'normal';
        });
        extra.append(readerButton,faultSelect,review);
      }else extra.append(probe,review);
      history=doc.createElement('div');history.className='live-water-record-history';history.hidden=true;history.setAttribute('aria-label','双水箱模型记录对照，非实测');
      const heading=doc.createElement('div');heading.className='live-water-history-heading';
      historyCount=doc.createElement('strong');historyCount.textContent='模型观察 0/24';
      back=doc.createElement('button');back.type='button';back.textContent='返回';back.addEventListener('click',()=>openHistory(false));
      clear=doc.createElement('button');clear.type='button';clear.textContent='清空';
      clear.addEventListener('click',()=>{if(!historyOpen||el.hidden||clear.disabled)return;if(!clearArmed){clearArmed=true;clear.textContent='确认清空';return;}clearArmed=false;onAction('water-record-clear');refreshHistory(true);});
      heading.append(historyCount,clear,back);history.append(heading);
      const pair=doc.createElement('div');pair.className='live-water-record-pair';
      function column(label){const c=doc.createElement('div'),sel=doc.createElement('select'),out=doc.createElement('output');
        sel.setAttribute('aria-label','选择'+label+'记录');sel.addEventListener('change',()=>{clearArmed=false;refreshHistory(false);});
        out.setAttribute('aria-label',label+'模型观察明细');c.append(sel,out);pair.append(c);return [sel,out];}
      [pickA,viewA]=column('左侧');[pickB,viewB]=column('右侧');history.append(pair);
      const note=doc.createElement('small');note.textContent='原模型估算，非实测。探头保留最后采样；条件不同不能直接归因于反馈。';history.append(note);
    }
    el.append(readings,buttons);if(extra)el.append(extra,history);parent.append(el);
    const choicesApplied=()=>!!currentState&&(!durationSelect||durationSelect.value===String(currentState.duration))&&(!targetSelect||targetSelect.value===String(currentState.target))&&
      (!faultSelect||faultSelect.value===(currentState.faultAt===8?'8':'normal'));
    function reflectRecord(){
      if(!save)return;
      const count=recordStatus?.rows?.length??0,same=recordState===currentState,ready=!!(same&&recordStatus?.ready&&choicesApplied());
      save.disabled=el.hidden||historyOpen||!ready;
      const msg=same?recordStatus?.message??'':'';
      const label=save.disabled?'待画面':msg.startsWith('这组')?'已记':msg.startsWith('已满')?'已满':msg.startsWith('已记')?'已记'+count:'记一次';
      setText(save,label);save.setAttribute('aria-label',save.disabled?'待两槽当前模型画面实际呈现':msg||'保存当前两槽模型观察，非实测');save.setAttribute('title',save.getAttribute('aria-label'));
      const sample=ready?recordStatus.solution?.groups?.feedback?.sensor:null;
      const live=sample?.status==='connected'?'探头 '+fmt(sample.height,'cm')+' · '+fmt(sample.sampledAt,'s')+' 采样':
        sample?.status==='disconnected'?'探头无读数，不是零水位':'探头待画面';
      const planned=currentState?.faultAt===8&&currentState.t<8?' · 8秒模拟断线':'';
      setText(probe,readerNear?'返回双水箱':live+planned);probe.setAttribute('title',(sample?.status==='connected'?'闭环探头最后采样 '+sample.height+' cm，采样 '+sample.sampledAt+' s；不是当前液面':live)+planned);
      if(faultSelect){
        const visible=!el.hidden&&!historyOpen&&readerNear&&faultReady&&currentState?.t===0&&!currentState.running;
        faultSelect.hidden=faultSelect.disabled=!visible;
        const v=currentState?.faultAt===8?'8':'normal';if(faultSelect.value!==v)faultSelect.value=v;
      }
      if(readerButton){
        readerButton.disabled=el.hidden||historyOpen||(!readerAvailable&&!readerNear);
        readerButton.setAttribute('aria-pressed',String(readerNear));
        readerButton.setAttribute('aria-label',readerNear?'返回双水箱':'近看闭环探头控制箱');
      }
      review.hidden=el.hidden||historyOpen||readerNear||count===0;review.disabled=review.hidden||currentState?.running===true;
      setText(review,'对照'+count);review.setAttribute('aria-label',review.disabled&&count?'暂停后查看'+count+'条模型记录':'查看'+count+'条模型记录');
    }
    function refreshHistory(force=false){
      if(!history)return;const rows=recordStatus?.rows??[],count=rows.length;
      if(force||lastRows!==rows){const a=pickA.value,b=pickB.value;lastRows=rows;
        for(const sel of [pickA,pickB]){sel.replaceChildren();for(const row of rows){const option=doc.createElement('option');option.value=String(row.id);option.textContent='#'+row.id+' · '+row.entry.time+' s';sel.append(option);}sel.disabled=!count;}
        pickA.value=rows.some(r=>String(r.id)===a)?a:String(rows[Math.max(0,count-2)]?.id??'');
        pickB.value=rows.some(r=>String(r.id)===b)?b:String(rows[count-1]?.id??'');}
      setText(historyCount,'模型观察 '+count+'/24');clear.disabled=!historyOpen||!count;setText(clear,clearArmed?'确认清空':'清空');
      const cmd={on:'命令开',off:'命令关',fault:'断线，命令关'};
      function display(sel,out){
        const r=rows.find(x=>String(x.id)===sel.value);if(!r){setText(out,'暂无记录');return;}
        const e=r.entry,q=r.solution,s=e.feedback.sensor;
        const sample=s?.status==='connected'?'探头 '+s.height+' cm（'+s.sampledAt+' s 采样）':'探头无读数，不是0 cm';
        setText(out,'时刻 '+e.time+' s\n定时 '+q.paramsExact.openDuration+' s · 目标 '+q.paramsExact.target+' cm\n定时槽 '+e.open.height+' cm（'+cmd[e.open.command]+'）\n反馈槽 '+e.feedback.height+' cm（'+cmd[e.feedback.command]+'）\n'+sample+'\n固定模型：'+q.paramsExact.disturbanceTime+' s 外扰，设定'+q.paramsExact.disturbanceDepth+' cm；'+(q.params.sensorFaultAt===null?'未设断线':'设 '+q.paramsExact.sensorFaultAt+' s模拟断线'));
      }
      display(pickA,viewA);display(pickB,viewB);
    }
    function openHistory(value){
      if(!history||el.hidden||value&&currentState?.running)return;
      historyOpen=!!value;clearArmed=false;onAction('water-record-review');readings.hidden=historyOpen;buttons.hidden=historyOpen;extra.hidden=historyOpen;history.hidden=!historyOpen;
      if(historyOpen){lastRows=null;pickA.value='';pickB.value='';if(durationSelect)durationSelect.disabled=true;if(targetSelect)targetSelect.disabled=true;}
      else if(currentState)update(currentState);
      refreshHistory(true);reflectRecord();
      if(historyOpen)back.focus({preventScroll:true});else if(!review.hidden)review.focus({preventScroll:true});else toggle.focus({preventScroll:true});
    }
    function fmt(n,unit){
      if(!Number.isFinite(n))return '—';
      if(n>0&&n<.01)return '<0.01 '+unit;
      // Keep hundredths compact without rounding up to a cutoff or target
      // before the original water snapshot has actually reached it.
      const text=n.toFixed(2),rounded=Number(text);
      return (rounded>n?(rounded-.01).toFixed(2):text)+' '+unit;
    }
    function setText(node,text) { if(node.textContent!==text)node.textContent=text; }
    function update(state={}) {
      currentState=state;
      const {t,timerHeight,feedbackHeight,running,duration,durationAdjustmentAllowed,ended}=state;
      if(durationSelect){
        durationAllowed=durationAdjustmentAllowed===true&&durationChoices.includes(duration);
        if(!durationAllowed&&doc.activeElement===durationSelect)toggle.focus({preventScroll:true});
        durationSelect.disabled=historyOpen||!durationAllowed;
        if(durationChoices.includes(duration)&&durationSelect.value!==String(duration))durationSelect.value=String(duration);
      }
      if(targetSelect){
        targetAllowed=durationAdjustmentAllowed===true&&Number.isInteger(state.target)&&state.target>=20&&state.target<=65;
        if(!targetAllowed&&doc.activeElement===targetSelect)toggle.focus({preventScroll:true});
        targetSelect.disabled=historyOpen||!targetAllowed;
        if(Number.isInteger(state.target)&&state.target>=20&&state.target<=65&&targetSelect.value!==String(state.target))
          targetSelect.value=String(state.target);
      }
      if(withDuration){
        const known=Number.isFinite(state.disturbanceTime)&&typeof state.disturbed==='boolean',happened=known&&state.disturbed;
        const caption=known?(happened?'已扰动':'看扰动'):'扰动';
        const description=known?(happened?'模型固定 '+state.disturbanceTime+' 秒扰动已发生；复位后可再看':'跳到模型固定 '+state.disturbanceTime+' 秒扰动（不追加扰动）'):'看两槽扰动时刻';
        if(happened&&doc.activeElement===perturbButton)stepButton.focus({preventScroll:true});
        perturbButton.disabled=happened;
        setText(perturbButton,caption);
        if(perturbButton.getAttribute('aria-label')!==description)perturbButton.setAttribute('aria-label',description);
        perturbButton.title=description;
      }
      // Numeric telemetry must not announce a continuous stream while the user navigates controls.
      setText(clock,fmt(t,'s'));setText(open,fmt(timerHeight,'cm'));setText(closed,fmt(feedbackHeight,'cm'));
      restartOnPlay=!running&&ended===true;
      const label=running?'暂停':restartOnPlay?'从头播放':'开始';
      if(toggle.textContent!==label){setText(toggle,label);toggle.setAttribute('aria-label',label+'水位对照');}
      reflectRecord();
    }
    function setVisible(value) { el.hidden=!value;if(!value&&history){historyOpen=false;clearArmed=false;history.hidden=true;readings.hidden=false;buttons.hidden=false;extra.hidden=false;}reflectRecord(); }
    return {element:el,update,setVisible,...(readerButton&&{setSampleReader(available,near,canFault=false){readerAvailable=!!available;readerNear=!!near;faultReady=!!canFault;reflectRecord();}}),...(save&&{recordHistoryOpen:()=>historyOpen&&!el.hidden,recordInputsApplied:()=>!historyOpen&&!el.hidden&&choicesApplied(),setRecordStatus(status,state){recordStatus=status;recordState=state;reflectRecord();if(historyOpen)refreshHistory(false);}})};
  }
  const api=Object.freeze({build});
  if(typeof module==='object'&&module.exports)module.exports=api;else g.ScienceLiveWaterControls=api;
})(globalThis);
