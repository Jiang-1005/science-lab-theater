(function expose(factory) {
  'use strict';
  const core=factory();
  if(typeof module==='object'&&module.exports)module.exports=core;
  else globalThis.SampleFreshnessCore=core;
})(function build() {
  'use strict';
  const freeze=Object.freeze;
  const SAMPLES=freeze([
    freeze({id:'A',sampledAt:100,value:21,unit:'°C'}),
    freeze({id:'B',sampledAt:200,value:27,unit:'°C'}),
    freeze({id:'C',sampledAt:300,value:23,unit:'°C'})
  ]);
  const BY_ID=new Map(SAMPLES.map(sample=>[sample.id,sample]));
  // A finite slate keeps both exercise data and DOM history manageable. Even
  // 40 two-tick retransmissions and all 3 sends fit between source slots (100 ms).
  const MAX_DELIVERIES=40;
  const owned=new WeakSet();
  const actionFields=freeze({
    sample:freeze(['type','id']),send:freeze(['type','id']),deliver:freeze(['type','id']),resend:freeze(['type','id']),
    prepare:freeze(['type']),reset:freeze(['type']),demo:freeze(['type','order'])
  });
  const step=(type,id)=>freeze({type,id});
  const setup=freeze(SAMPLES.flatMap(s=>[step('sample',s.id),step('send',s.id)]));
  const recipe=ids=>freeze([...setup,...ids.map(id=>step('deliver',id))]);
  const REPLAYS=freeze({
    forward:recipe(['A','B','C']),
    reverse:recipe(['C','B','A']),
    resend:freeze([...recipe(['C','B','A']),step('resend','B')])
  });
  const isPlain=o=>{
    if(!o||typeof o!=='object'||Array.isArray(o))return false;
    const p=Object.getPrototypeOf(o);
    return p===null||Object.getPrototypeOf(p)===null;
  };
  const err=(state,code,message)=>({ok:false,state,code,message});
  const ok=(state,event=null,created=freeze([]))=>({ok:true,state,event,events:created});
  const append=(list,...items)=>freeze([...list,...items]);
  const fresh=(old,fields)=>{
    const state=freeze({...old,...fields});
    owned.add(state);return state;
  };
  const event=(state,plus,type,data)=>freeze({seq:state.events.length+1+plus,type,...data});
  const addEvent=(state,fields,...events)=>{
    const q=fresh(state,{...fields,events:append(state.events,...events)});
    return ok(q,events.at(-1)??null,freeze(events));
  };

  function create() {
    return fresh(null,{
      version:1,clock:0,samples:SAMPLES,
      sampled:freeze([]),sent:freeze([]),received:freeze([]),pending:freeze([]),
      transmissions:freeze([]),deliveries:freeze([]),events:freeze([]),
      latest:null,maxReading:null,lastArrived:null,lastReceipt:null,receiverRule:'greatest-received-sample-time'
    });
  }
  function compound(state,start,steps){
    let current=start,all=[];
    for(const action of steps){
      const r=dispatch(current,action);
      if(!r.ok)return err(state,r.code,r.message);
      current=r.state;all.push(...r.events);
    }
    return ok(current,all.at(-1)??null,freeze(all));
  }

  function dispatch(state,action) {
    if(!owned.has(state))return err(state,'invalid-state','没有可沿用的本轮模拟记录。');
    if(!isPlain(action)||typeof action.type!=='string'||!Object.hasOwn(actionFields,action.type))
      return err(state,'invalid-action','请选择采样、发送、送达、重送或复位。');
    const {type,id,order}=action;
    if(Object.keys(action).some(k=>!actionFields[type].includes(k)))
      return err(state,'unexpected-field','这次动作不能更改采样时间、读数或收据。');
    if(type==='reset')return ok(create());
    if(type==='demo'){
      if(typeof order!=='string'||!Object.hasOwn(REPLAYS,order))return err(state,'unknown-replay','请选择正序、倒序或重送示例。');
      return compound(state,create(),REPLAYS[order]);
    }
    if(type==='prepare'){
      const next=[];
      for(const sample of SAMPLES){
        if(!state.sampled.includes(sample.id))next.push(step('sample',sample.id));
        if(!state.sent.includes(sample.id))next.push(step('send',sample.id));
      }
      return compound(state,state,next);
    }
    if(typeof id!=='string'||!BY_ID.has(id))return err(state,'unknown-sample','只有 A、B、C 三个预设样本。');
    const sample=BY_ID.get(id);
    if(type==='sample'){
      if(state.sampled.includes(id))return err(state,'already-sampled','这枚样本已有固定来源时间，不能再采一份相同编号。');
      if(SAMPLES[state.sampled.length]!==sample)return err(state,'sample-order','采样按 A、B、C 的来源时刻进行；可以改变的是送达顺序。');
      // Dispatch order is strict. The bounded transport clock mathematically
      // cannot overtake the next fixed source slot.
      if(sample.sampledAt<=state.clock)return err(state,'source-clock','模拟来源时钟不能倒退。');
      const e=event(state,0,type,{id,at:sample.sampledAt,sampledAt:sample.sampledAt,value:sample.value,unit:sample.unit});
      return addEvent(state,{sampled:append(state.sampled,id),clock:sample.sampledAt},e);
    }
    if(type==='send'){
      if(!state.sampled.includes(id))return err(state,'not-sampled','先取得这枚样本，才有数据可发送。');
      if(state.sent.includes(id))return err(state,'already-sent','这枚已发送。首次点击「送达」，已收可点「重送」。');
      const sentAt=state.clock+1,tx=freeze({id,attempt:1,sentAt,sampledAt:sample.sampledAt,retransmit:false});
      const e=event(state,0,type,{...tx,at:sentAt});
      return addEvent(state,{sent:append(state.sent,id),pending:append(state.pending,id),transmissions:append(state.transmissions,tx),clock:sentAt},e);
    }
    if(!state.sent.includes(id))return err(state,'not-sent','这枚还没发出，不会出现在接收器。');
    const seen=state.received.includes(id),retry=type==='resend';
    if(retry&&!seen)return err(state,'not-received','先送达首份，再重复发送相同样本。');
    if(!retry&&seen)return err(state,'already-received','这枚已首次接收；要新增重复收据请点「重送」。');
    const reserve=retry?SAMPLES.length-state.received.length:0;
    if(state.deliveries.length>=MAX_DELIVERIES-reserve)
      return err(state,'history-limit',retry&&reserve?'本轮先保留未到样本的首收位置，不再新增重复收据。':'这轮收据已满，可先复位再做新一轮。');
    const firstSent=state.transmissions.find(t=>t.id===id),sentAt=retry?state.clock+1:firstSent.sentAt;
    const receivedAt=retry?sentAt+1:state.clock+1;
    const attempt=retry?state.transmissions.filter(t=>t.id===id).length+1:1;
    const tx=retry?freeze({id,attempt,sentAt,sampledAt:sample.sampledAt,retransmit:true}):null;
    const decision=retry?'duplicate':!state.latest?'first':sample.sampledAt>state.latest.sampledAt?'newer':'older';
    const latest=decision==='first'||decision==='newer'?sample:state.latest;
    const maxReading=!retry&&(!state.maxReading||sample.value>state.maxReading.value)?sample:state.maxReading;
    const receipt=freeze({seq:state.deliveries.length+1,id,sampledAt:sample.sampledAt,value:sample.value,unit:sample.unit,
      sentAt,firstSentAt:firstSent.sentAt,receivedAt,attempt,duplicate:retry,decision});
    const received=retry?state.received:append(state.received,id);
    const pending=retry?state.pending:freeze(state.pending.filter(x=>x!==id));
    const arrival=event(state,retry?1:0,'deliver',{id,at:receivedAt,receipt,duplicate:retry,decision});
    const events=retry?[event(state,0,'send',{...tx,at:sentAt}),arrival]:[arrival];
    return addEvent(state,{
      clock:receivedAt,received,pending,latest,maxReading,lastArrived:sample,lastReceipt:receipt,
      transmissions:retry?append(state.transmissions,tx):state.transmissions,deliveries:append(state.deliveries,receipt)
    },...events);
  }
  const model=state=>owned.has(state)?state:null;
  return freeze({SAMPLES,REPLAYS,MAX_DELIVERIES,create,dispatch,model});
});

