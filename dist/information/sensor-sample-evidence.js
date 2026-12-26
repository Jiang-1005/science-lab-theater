/* Same immutable SampleFreshnessCore state for the 2D bench and ledger. No network or sensor. */
(function expose(root,factory){
  'use strict';
  function getCore(){
    if(root?.SampleFreshnessCore)return root.SampleFreshnessCore;
    if(typeof module==='object'&&module.exports){
      for(const name of ['./sensor-sample-core.js']){
        try{return require(name);}catch(err){if(err.code!=='MODULE_NOT_FOUND')throw err;}
      }
    }
    return null;
  }
  const api=factory(getCore);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else if(root)root.SensorSampleEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function make(getCore){
  'use strict';
  const BOX=[416,211];
  const IDS=['A','B','C'];
  const PACKET_TOP=48,PACKET_WIDTH=50,PACKET_HEIGHT=74;
  const packetX=i=>125+i*55;
  const NUM=Number.isFinite;
  const ESC=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pickID=x=> IDS.includes(x)?x:null;
  const palette={
    ink:'#244853',dim:'#365766',line:'#6b8790',light:'#fffefa',accent:'#176757',accentFill:'#e3f3e9',
    A:['#e4f3e9','#25715e'],B:['#fcebdc','#914327'],C:['#e9edfa','#4a5994']
  };
  const states={unsampled:'待采样',sampled:'待发送',sent:'未到达',received:'已到达'};
  const decision={first:'首次建立读数',newer:'更新为较新读数',older:'较早样本，仅记到达。当前读数不变',duplicate:'当前读数不变'};
  const time=v=>NUM(v)?String(v)+' ms':'';
  const temp=(v,u)=>NUM(v)?v.toFixed(1)+' '+u:'';
  const coreSample=(a,by)=>a && by.get(a.id) && by.get(a.id).sampledAt===a.sampledAt
    && by.get(a.id).value===a.value && by.get(a.id).unit===a.unit;
  const eqlIDs=arr=>Array.isArray(arr)&&arr.every(pickID)&&new Set(arr).size===arr.length;
  function model(input={}){
    if(!input||typeof input!=='object')return {ok:false,reason:'模拟状态尚未加载。'};
    const q=input.solution??input.state??(Array.isArray(input.sampled)?input:null);
    const definition=getCore()?.SAMPLES;
    if(!q||!Array.isArray(definition)||definition.length!==3||!eqlIDs(q.sampled)||!eqlIDs(q.sent)||!eqlIDs(q.received)||!Array.isArray(q.deliveries))
      return {ok:false,reason:'模拟状态尚未加载。'};
    const by=new Map(definition.map(x=>[x.id,x]));
    if(IDS.some(id=>!by.has(id)||!NUM(by.get(id).sampledAt)||!NUM(by.get(id).value)||typeof by.get(id).unit!=='string'))
      return {ok:false,reason:'源样本不完整。'};
    if(q.sent.some(id=>!q.sampled.includes(id))||q.received.some(id=>!q.sent.includes(id)))
      return {ok:false,reason:'这份模拟的发收记录不一致。'};
    const seen=new Set();
    for(const [i,d] of q.deliveries.entries()){
      if(!coreSample(d,by)||!q.received.includes(d.id)||!NUM(d.sentAt)||!NUM(d.receivedAt)
        || d.sampledAt>d.sentAt||d.sentAt>d.receivedAt||!Number.isInteger(d.seq)||d.seq<1
        || (i>0&&d.seq<=q.deliveries[i-1].seq)||typeof d.duplicate!=='boolean'
        || d.duplicate!==seen.has(d.id)||!Object.hasOwn(decision,d.decision))
        return {ok:false,reason:'这份模拟的到达记录不完整。'};
      seen.add(d.id);
    }
    const last=dLast(q.deliveries);
    const exists=q.received.length>0;
    if(seen.size!==q.received.length||[q.latest,q.maxReading,q.lastArrived].some(v=>
        exists?(!coreSample(v,by)||!q.received.includes(v.id)):v!=null)
      || (exists&&last?.id!==q.lastArrived.id))
      return {ok:false,reason:'这份模拟的当前读数没有匹配记录。'};
    const checked=input.checked!==false;
    const sentAt=new Map();
    if(Array.isArray(q.transmissions))for(const tx of q.transmissions){
      // Do not reuse receipt time; it is a different stage of the transport.
      if(tx?.attempt===1&&pickID(tx.id)&&NUM(tx.sentAt)&&q.sent.includes(tx.id))sentAt.set(tx.id,tx.sentAt);
    }
    const packets=IDS.map(id=>{
      const sample=q.sampled.includes(id)?by.get(id):null;
      const status=q.received.includes(id)?'received':q.sent.includes(id)?'sent':sample?'sampled':'unsampled';
      const sent=sentAt.get(id)??null;
      return {id,status,sample,sentAt:sent,selected:input.selected===id};
    });
    const rows=q.deliveries.map(e=>({
      seq:e.seq,id:e.id,sampledAt:e.sampledAt,sentAt:e.sentAt,receivedAt:e.receivedAt,value:e.value,unit:e.unit,
      duplicate:e.duplicate,attempt:e.attempt,decision:checked?decision[e.decision]:null
    }));
    return {ok:true,packets,rows,
      current:checked?q.latest:null,
      summary:checked&&exists?{last:{...q.lastArrived,receivedAt:last.receivedAt},latest:q.latest,max:q.maxReading}:null,
      counts:{sampled:q.sampled.length,sent:q.sent.length,received:q.received.length,arrivals:rows.length,total:IDS.length},
      interactive:input.interactive!==false};
  }
  function dLast(xs){return xs.length?xs[xs.length-1]:null;}
  function glyph(id,color){
    if(id==='A')return '<circle cx="8" cy="8" r="4.4" fill="'+color+'"/>';
    if(id==='B')return '<path d="M8 3L13 8 8 13 3 8Z" fill="'+color+'"/>';
    return '<path d="M8 3 13.5 12.2H2.5Z" fill="'+color+'"/>';
  }
  const sensorVent=(start,count)=>Array.from({length:count},(_,i)=>'<path d="M'+(start+i*6)+' 131v5"/>').join('');
  function diagram(m,prefix='ss-e'){
    if(!m?.ok||!/^[-\w]+$/.test(prefix))return '';
    const {ink,dim,line,accent}=palette, packets=m.packets.map((p,i)=>{
      const [fill,marker]=palette[p.id], x=packetX(i);
      const label=p.sample?p.id+'，采样 '+time(p.sample.sampledAt)+'，'+temp(p.sample.value,p.sample.unit)+'，'+states[p.status]:p.id+'，待采样';
      const action=m.interactive?' role="button" tabindex="0" aria-pressed="'+p.selected+'"':'';
      return '<g class="ss-evidence-packet" transform="translate('+x+' '+PACKET_TOP+')" data-sensor-packet="'+p.id+'" data-sensor-status="'+p.status
        +'" aria-label="'+ESC(label)+'"'+action+'>'
        +'<rect class="ss-evidence-packet-border" width="'+PACKET_WIDTH+'" height="'+PACKET_HEIGHT+'" rx="7" fill="'+(p.sample?fill:'#fffefa')+'" stroke="'
        +(p.selected?'#1d6757':line)+'" stroke-width="'+(p.selected?'2.6':'1.2')+'"'+(!p.sample?' stroke-dasharray="3 3"':'')+'/>'
        +'<g transform="translate(5 5)">'+glyph(p.id,marker)+'</g>'
        +'<text x="30" y="18" font-size="16" font-weight="800" text-anchor="middle">'+p.id+'</text>'
        +(p.sample?'<text x="25" y="39" font-size="11.7" text-anchor="middle" fill="'+dim+'">'+ESC(time(p.sample.sampledAt))+'</text>'
          +'<text x="25" y="55" font-size="11.7" font-weight="730" text-anchor="middle">'+ESC(temp(p.sample.value,p.sample.unit))+'</text>':''
          +'<path d="M15 46h15" stroke="'+line+'" stroke-width="1.1"/>')
        +'<text x="25" y="68" font-size="10.7" font-weight="650" text-anchor="middle" fill="'+dim+'">'+states[p.status]+'</text></g>';
    }).join('');
    const t=m.current?m.current.value.toFixed(1):'—';
    const rxText=m.current?m.current.id+' · '+time(m.current.sampledAt):(m.counts.arrivals?'实收记录如下':'待接收');
    // Display the last completed receipt, not the in-flight packet nor
    // latest sampledAt. Keep the same 3D instrument rule and existing tally.
    const receipt=m.summary?m.rows.at(-1):null;
    const receiptId=receipt?'末到 '+receipt.id+(receipt.duplicate?' · 重到':''):'末到 —';
    const receiptTime=receipt?time(receipt.receivedAt):'—';
    return '<defs>'
      +'<linearGradient id="'+prefix+'-wall" x2="0" y2="1"><stop stop-color="#fcfff8"/><stop offset="1" stop-color="#eaf2ec"/></linearGradient>'
      +'<linearGradient id="'+prefix+'-enclosure" x2="0" y2="1"><stop stop-color="#f6faf9"/><stop offset="1" stop-color="#cfdfdf"/></linearGradient>'
      +'<linearGradient id="'+prefix+'-screen" x2="0" y2="1"><stop stop-color="#f0fdf1"/><stop offset="1" stop-color="#d4e9dc"/></linearGradient>'
      +'<marker id="'+prefix+'-arrow" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 1L8 4.5 0 8Z" fill="#265e54"/></marker>'
      +'</defs><style>.ss-evidence-packet[role=button]{cursor:pointer}.ss-evidence-packet:focus-visible .ss-evidence-packet-border{stroke:#083d60;stroke-width:3.2}</style>'
      +'<rect width="416" height="211" rx="13" fill="url(#'+prefix+'-wall)"/>'
      +'<g font-family="system-ui, sans-serif" fill="'+ink+'" font-variant-numeric="tabular-nums">'
      +'<path d="M12 166H404" stroke="#afc4c1" stroke-width="1.1"/>'
      +'<path d="M8 170H408" stroke="#fafffb" stroke-width="1.5"/>'
      // Dark edge / mounting feet give the actual devices clear volume.
      +'<rect x="24" y="155" width="84" height="8" rx="3" fill="#63818a"/><rect x="319" y="155" width="86" height="8" rx="3" fill="#63818a"/>'
      +'<path d="M37 61V39l8-6" fill="none" stroke="'+dim+'" stroke-width="4" stroke-linecap="round"/><circle cx="45" cy="34" r="4" fill="#275a5a"/>'
      +'<rect x="18" y="61" width="99" height="96" rx="11" fill="#aec5c6" stroke="'+line+'" stroke-width="1.4"/>'
      +'<rect x="22" y="59" width="96" height="93" rx="9" fill="url(#'+prefix+'-enclosure)" stroke="'+dim+'" stroke-width="1.6"/>'
      +'<rect x="32" y="71" width="74" height="42" rx="5" fill="url(#'+prefix+'-screen)" stroke="#598275"/>'
      +'<text x="68" y="88" font-size="10.5" fill="'+dim+'" text-anchor="middle">已采样</text>'
      +'<text x="68" y="106" font-size="21" font-weight="760" text-anchor="middle" data-sensor-readout="sample-count">'+m.counts.sampled+'</text>'
      +'<g opacity=".8" stroke="'+line+'" stroke-width="1.7">'+sensorVent(64,6)+'</g>'
      +'<circle cx="42" cy="133" r="6.3" fill="#f6fcf6" stroke="'+dim+'"/><path d="M42 129v4" stroke="'+accent+'" stroke-width="1.4"/>'
      +'<path d="M117 145h194" stroke="#4f7e73" fill="none" stroke-width="2" stroke-dasharray="5 4" marker-end="url(#'+prefix+'-arrow)"/>'
      +'<g data-sensor-motion="true" visibility="hidden" display="none" transform="translate(150 132)" aria-hidden="true"><rect data-sensor-motion-body="true" x="-10" y="-9" width="20" height="18" rx="3.4" fill="#f9fffb" stroke="#286759" stroke-width="1.4"/><text data-sensor-motion-letter="true" x="0" y="4.5" fill="#286759" font-size="13.5" font-weight="800" text-anchor="middle"></text></g>'
      +packets
      +'<rect x="311" y="44" width="100" height="115" rx="11" fill="#adc5c5" stroke="'+line+'" stroke-width="1.4"/>'
      +'<rect x="312" y="40" width="96" height="114" rx="9" fill="url(#'+prefix+'-enclosure)" stroke="'+dim+'" stroke-width="1.6"/>'
      +'<rect x="321" y="53" width="78" height="58" rx="5" fill="url(#'+prefix+'-screen)" stroke="#598275"/>'
      +'<text x="360" y="68" font-size="10.8" fill="'+dim+'" text-anchor="middle">当前读数</text>'
      +'<text x="359" y="88" font-size="17.2" text-anchor="middle" font-weight="780" data-sensor-readout="temperature">'
        +ESC(t)+(m.current?'<tspan dx="3" font-size="9">'+ESC(m.current.unit)+'</tspan>':'')+'</text>'
      +'<text x="360" y="102" font-size="11.5" text-anchor="middle" data-sensor-readout="latest-sample">'+ESC(rxText)+'</text>'
      +'<text x="360" y="125" font-size="11" font-weight="700" text-anchor="middle" data-sensor-readout="last-arrived" data-id="'+(receipt?receipt.id:'')+'" data-duplicate="'+(receipt?.duplicate===true)+'">'+ESC(receiptId)+'</text>'
      +'<text x="360" y="137" font-size="11.5" text-anchor="middle" data-sensor-readout="last-receipt-time">'+ESC(receiptTime)+'</text>'
      +'<text x="360" y="150" font-size="10.4" text-anchor="middle"><tspan data-sensor-readout="received-count" data-value="'+m.counts.received+'">'+m.counts.received+'/3 包</tspan> · <tspan data-sensor-readout="arrival-count" data-value="'+m.counts.arrivals+'">'+m.counts.arrivals+' 次</tspan></text>'
      +'<text x="68" y="190" text-anchor="middle" font-size="14" font-weight="760">采样器</text>'
      +'<text x="209" y="190" text-anchor="middle" font-size="14" font-weight="760">数据包</text>'
      +'<text x="360" y="190" text-anchor="middle" font-size="14" font-weight="760">接收器</text></g>';
  }
  const drawn=new WeakMap(),bound=new WeakMap();
  let serial=0;
  const set=(node,k,v)=>{if(node.getAttribute?.(k)!==String(v))node.setAttribute(k,String(v));};
  function patchMotion(svg,m,motion){
    const n=svg.querySelector?.('[data-sensor-motion]');
    if(!n)return;
    const duplicate=motion?.duplicate===true;
    const p=m.ok&&m.packets.find(t=>t.id===motion?.id&&t.status===(duplicate?'received':'sent'));
    const body=n.querySelector?.('[data-sensor-motion-body]'),letter=n.querySelector?.('[data-sensor-motion-letter]');
    if(!p||!NUM(motion?.progress)||!body||!letter){
      set(n,'visibility','hidden');
      set(n,'display','none');
      n.removeAttribute?.('data-sensor-motion-id');
      n.removeAttribute?.('data-sensor-motion-duplicate');
      if(letter&&letter.textContent!=='')letter.textContent='';
      return;
    }
    const f=Math.max(0,Math.min(1,motion.progress));
    // A schematic flight, not a measured network trajectory: its token is
    // the actual selected source packet (or a resend copy), leaving that
    // named card's own slot. The frozen received record does not move back.
    const x=packetX(IDS.indexOf(p.id))+PACKET_WIDTH/2,exit=PACKET_TOP+PACKET_HEIGHT+10;
    const laneY=exit+(145-exit)*Math.min(1,f/.25);
    set(n,'transform','translate('+(x+(300-x)*f).toFixed(3)+' '+laneY.toFixed(3)+')');
    set(n,'data-sensor-motion-id',p.id);
    set(n,'data-sensor-motion-duplicate',String(duplicate));
    const [fill,ink]=palette[p.id];
    set(body,'fill',fill);set(body,'stroke',ink);set(letter,'fill',ink);
    if(duplicate)set(body,'stroke-dasharray','3 2');else body.removeAttribute?.('stroke-dasharray');
    if(letter.textContent!==p.id)letter.textContent=p.id;
    set(n,'visibility','visible');
    set(n,'display','inline');
  }
  function renderDiagram(svg,input={}){
    if(!svg||typeof svg.setAttribute!=='function')return false;
    const m=model(input);
    const was=drawn.get(svg), prefix=was?.prefix||'ss-e'+ ++serial;
    const html=diagram(m,prefix);
    const label=m.ok?'模拟采样到接收：已采样 '+m.counts.sampled+' 个，实收 '+m.counts.arrivals+' 次，涉及 '+m.counts.received+' 个不同数据包。'
      +(m.current?' 当前读数 '+temp(m.current.value,m.current.unit)+'，来自 '+m.current.id+'，采样 '+time(m.current.sampledAt)+'。':'')
      +(m.summary?' 最后到达 '+m.summary.last.id+'，'+time(m.summary.last.receivedAt)+(m.rows.at(-1)?.duplicate?'，重复到达。':'。'):'')
      +(m.interactive?' 可用 Tab 进入数据包；按回车或空格选择。':''):m.reason;
    set(svg,'viewBox','0 0 '+BOX.join(' '));
    set(svg,'role',m.interactive?'group':'img');
    set(svg,'aria-label',label);
    if(was?.html!==html){
      const focus=svg.ownerDocument?.activeElement;
      const selected=svg.contains?.(focus)?pickID(focus?.closest?.('[data-sensor-packet]')?.getAttribute('data-sensor-packet')):null;
      svg.innerHTML=html;
      if(selected&&m.interactive)svg.querySelector?.('[data-sensor-packet="'+selected+'"]')?.focus?.({preventScroll:true});
      drawn.set(svg,{html,prefix});
    }
    patchMotion(svg,m,input.motion);
    return m.ok;
  }
  function bindDiagram(svg,select){
    if(!svg||typeof select!=='function'||typeof svg.addEventListener!=='function')return ()=>{};
    bound.get(svg)?.();
    const press=e=>{
      if(e.defaultPrevented)return;
      const k=e.target?.closest?.('[data-sensor-packet]');
      if(!k||!svg.contains?.(k)||k.getAttribute('role')!=='button')return;
      const id=k.getAttribute('data-sensor-packet');
      if(!pickID(id))return;
      if(e.type==='keydown'){
        if(!['Enter',' '].includes(e.key)||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
        e.preventDefault();
      }
      select(id);
    };
    svg.addEventListener('click',press);
    svg.addEventListener('keydown',press);
    const stop=()=>{
      svg.removeEventListener('click',press);svg.removeEventListener('keydown',press);
      if(bound.get(svg)===stop)bound.delete(svg);
    };
    bound.set(svg,stop);return stop;
  }
  function markup(m,{showSummary=false}={}){
    if(!m.ok)return '<p>'+ESC(m.reason)+'</p>';
    const outgoing=m.packets.map(p=>'<li data-sensor-send="'+p.id+'" data-sensor-status="'+p.status+'"><b>'+p.id+'</b> '
      +(p.sample?'采样 '+ESC(time(p.sample.sampledAt))+' · '+ESC(temp(p.sample.value,p.sample.unit)):'待采样')
      +(p.status==='sent'||p.status==='received'?' · 已发'+(NUM(p.sentAt)?' '+ESC(time(p.sentAt)):''):'')+'</li>').join('');
    const incoming=m.rows.map(e=>'<li data-sensor-arrival="'+e.seq+'" data-sensor-id="'+e.id+'" data-sensor-duplicate="'+e.duplicate+'" data-sensor-attempt="'+ESC(e.attempt)+'"><b>'+e.id+'</b> '
      +'收到 '+ESC(time(e.receivedAt))+' · 发出 '+ESC(time(e.sentAt))+' · 源采样 '+ESC(time(e.sampledAt))+' · '+ESC(temp(e.value,e.unit))
      +(e.duplicate?' <strong>重复到达</strong>':'')
      +(e.decision?' <small>'+ESC(e.decision)+'</small>':'')+'</li>').join('');
    const s=m.summary, labels=showSummary&&s?
      '<p><span data-sensor-summary="last">最后到 '+s.last.id+' · '+ESC(time(s.last.receivedAt))+'</span>；'
      +'<span data-sensor-summary="latest">最新采样 '+s.latest.id+' · '+ESC(time(s.latest.sampledAt))+' · '+ESC(temp(s.latest.value,s.latest.unit))+'</span>；'
      +'<span data-sensor-summary="max">最大读数 '+s.max.id+' · '+ESC(temp(s.max.value,s.max.unit))+'</span>。</p>':'';
    return '<div class="ss-evidence-details" data-sensor-evidence="true"><p><b>发端</b> <small>采样时刻与读数</small></p>'
      +'<ul aria-label="发端样本">'+outgoing+'</ul><p><b>收端</b> <small>按实际到达顺序</small></p>'
      +(incoming?'<ol aria-label="实收到达记录">'+incoming+'</ol>':'<p data-sensor-no-arrivals>还没有包到达。</p>')+labels+'</div>';
  }
  const written=new WeakMap();
  function render(host,input={}){
    if(!host)return false;
    const m=model(input),html=markup(m,input);
    if(written.get(host)!==html){host.innerHTML=html;written.set(host,html);}
    return m.ok;
  }
  return Object.freeze({model,diagram,renderDiagram,bindDiagram,render,markup});
});

