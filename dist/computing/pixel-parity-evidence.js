/* Evidence for the same immutable classroom round, never the editable pixel draft. */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.PixelParityEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function pixelEvidence(){
  'use strict';
  const cache=new WeakMap(),width=10,choices=new Set(['detected','missed']);
  const parityName={even:'偶数',odd:'奇数'},modeName={even:'偶校验',odd:'奇校验'};
  const colors={ink:'#234654',quiet:'#4a6875',line:'#cadddf',paper:'#fbfefe',a:'#12645e',
    b:'#514284',warning:'#873c20',deep:'#213744',changed:'#fff1d9'};
  const validMode=m=>m==='even'||m==='odd';
  const digit=b=>b===0||b===1;
  const countOnes=a=>a.reduce((sum,bit)=>sum+bit,0);
  function frame(x){
    if(!Array.isArray(x)||x.length!==width)return null;
    const copy=Array.from(x);
    return copy.every(digit)?copy:null;
  }
  const indices=a=>Array.isArray(a)&&Array.from(a).every(k=>Number.isInteger(k)&&k>=0&&k<width);
  function validateAnalysis(q,mode,sent,received){
    const v=q?.verification,c=q?.comparison;
    if(v?.ok!==true||v.mode!==mode||typeof v.pass!=='boolean'||!validMode(v.observedParity)||
      c?.ok!==true||!indices(c.flipped))return null;
    // Only validate that the core checks describe this pair of frozen frames.
    // The verification and frame comparison remain separate observations.
    let ones=0;
    const changed=[];
    for(let k=0;k<width;k++){
      if(received[k]===1)ones++;
      if(sent[k]!==received[k])changed.push(k);
    }
    const observed=ones%2===0?'even':'odd';
    if(ones!==v.ones||observed!==v.observedParity||v.pass!==(v.observedParity===mode))return null;
    if(changed.length!==c.flipped.length||new Set(c.flipped).size!==changed.length||
      !changed.every(k=>c.flipped.includes(k))||c.totalFlips!==changed.length||
      c.imageFlips!==changed.filter(k=>k<9).length||c.parityFlipped!==changed.includes(9))return null;
    return {verification:{pass:v.pass,ones:v.ones,observedParity:v.observedParity},
      comparison:{changed,total:c.totalFlips,image:c.imageFlips,parity:c.parityFlipped}};
  }

  function model({state,analysis,prediction,checked=false,showMethod=false}={}){
    const readySource=state?.sentBits,readyReceived=state?.receivedBits;
    if(readySource==null&&readyReceived==null)return {ok:true,phase:'no-frame',frames:null,proof:null};
    const sent=frame(readySource),received=frame(readyReceived),mode=state?.mode;
    if(!sent||!validMode(mode))return {ok:false,phase:'invalid',frames:null,proof:null};
    if((countOnes(sent)%2?'odd':'even')!==mode)return {ok:false,phase:'invalid',frames:null,proof:null};
    if(readyReceived==null)return {ok:true,phase:'waiting',frames:null,proof:null};
    if(!received)return {ok:false,phase:'invalid',frames:null,proof:null};
    const frames={sent,received};
    const guess=choices.has(prediction)?prediction:null;
    const reveal=checked===true&&guess!==null;
    if(!reveal)return {ok:true,phase:'awaiting',mode,frames,prediction:guess,proof:null,showMethod:false};
    const proof=validateAnalysis(analysis,mode,sent,received);
    if(!proof)return {ok:false,phase:'invalid',frames:null,proof:null};
    const v=proof.verification,c=proof.comparison;
    const samePrediction=(guess==='detected')===!v.pass;
    const outcome=v.pass?(c.total===0?'identical':'undetected'):'detected';
    return {ok:true,phase:'checked',mode,frames,prediction:guess,proof,correct:samePrediction,outcome,showMethod:showMethod===true};
  }

  const panel='min-width:0;border:1px solid '+colors.line+';border-radius:12px;background:'+colors.paper+';padding:10px 11px;overflow-wrap:anywhere';
  const tiny='font-size:.86em;color:'+colors.quiet;
  const paragraph='margin:5px 0 0;line-height:1.45;color:'+colors.quiet;
  const row='display:flex;justify-content:space-between;align-items:center;gap:3px 12px;flex-wrap:wrap';
  const border='border-bottom:1px solid '+colors.line+';';
  const cellBase='text-align:center;padding:4px 0;font-variant-numeric:tabular-nums;line-height:1.25;';
  const sr='position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;';
  function divider(k){
    if(k===9)return 'border-left:2px solid #bfb4d3;background:#f3effb;color:'+colors.b+';';
    if(k===3||k===6)return 'border-left:1px solid #d7e4e4;';
    return '';
  }
  function diagram(q){
    const changed=new Set(q.proof?.comparison.changed??[]);
    const columns=Array.from({length:width},(_,k)=>{
      const label=k===9?'校验位':'第 '+(k+1)+' 位';
      return '<th scope="col" aria-label="'+label+'" style="'+cellBase+border+divider(k)+';font-size:.81em;font-weight:680">'+
        (k===9?'校验':String(k+1))+'</th>';
    }).join('');
    function line(k,title,bits){
      const label=k==='sent'?'已发帧':'收到帧';
      const group=k==='sent'?colors.a:colors.ink;
      return '<tr data-pixel-parity-frame="'+k+'" aria-label="'+label+'"><th scope="row" style="'+cellBase+border+';text-align:left;color:'+group+'">'+title+'</th>'+
        bits.map((bit,i)=>{
          const altered=k==='received'&&changed.has(i);
          const style=cellBase+border+divider(i)+(altered?'background:'+colors.changed+';color:'+colors.warning+';font-weight:800;':'');
          return '<td data-pixel-parity-bit="'+i+'" data-pixel-parity-value="'+bit+'"'+
            (altered?' data-pixel-parity-changed="true"':'')+' style="'+style+'">'+(altered?
              '<span style="text-decoration:underline dotted currentColor;text-underline-offset:.22em;text-decoration-thickness:1.8px">'+bit+'</span><span style="'+sr+'"> 与已发不同</span>':bit)+'</td>';
        }).join('')+'</tr>';
    }
    return '<table aria-label="同一轮发送帧与接收帧的十个数字" data-pixel-parity-bits="true" style="width:100%;table-layout:fixed;border-collapse:collapse;font-size:clamp(12px,2.05vw,15px);">'+
      '<colgroup><col style="width:16%"><col span="9"><col style="width:13%"></colgroup>'+
      '<thead><tr><th scope="col" style="'+cellBase+border+';text-align:left;color:'+colors.quiet+'">帧</th>'+columns+'</tr></thead>'+
      '<tbody>'+line('sent','已发',q.frames.sent)+line('received','收到',q.frames.received)+'</tbody></table>'+
      '<p style="'+paragraph+';font-size:.85em">左上逐行读第 1–9 位。最后一位只校验，不画进图里。</p>';
  }
  function status(q){
    const {verification:v,comparison:c}=q.proof,xor=v.observedParity==='odd'?1:0;
    const headline=v.pass?'校验通过':'校验报异常';
    const tone=v.pass?colors.a:colors.warning;
    const result='<div data-pixel-parity-verdict="'+(v.pass?'pass':'fail')+'" data-pixel-parity-count="'+v.ones+
      '" data-pixel-parity-received-parity="'+v.observedParity+'" data-pixel-parity-xor="'+xor+
      '" style="'+panel+';background:'+(v.pass?'#edf8f4':'#fff5ec')+'">'+
      '<div style="'+row+'"><strong style="color:'+tone+';font-size:clamp(16px,3vw,22px)">'+headline+'</strong>'+
      '<small style="'+tiny+'" data-pixel-parity-match="'+q.correct+'">'+(q.correct?'预测相符':'预测不同')+'</small></div>'+
      '<p style="'+paragraph+'">本轮是 <b>'+modeName[q.mode]+'</b>：十位中 1 的总数应为'+parityName[q.mode]+'。'+
      '收到 <b>'+v.ones+' 个 1</b>（'+parityName[v.observedParity]+'，异或 = <b>'+xor+'</b>）。</p></div>';
    const what=q.outcome==='identical'?'本轮收到的十位与已发一致，不应报警。':
      q.outcome==='undetected'?'本轮确有 '+c.total+' 位不同，校验仍通过，漏检了。':
        '本轮校验发现异常。单靠校验，接收方不知道哪一位出了错。';
    const changed=c.total===0?'':c.image===0?'只改了校验位，图像没变。':
      '有 '+c.image+' 个像素位不同'+(c.parity?'，校验位也不同':'，校验位没变')+'。';
    const verifyPoint='<div style="'+panel+'" data-pixel-parity-replay="'+q.outcome+'" data-pixel-parity-differences="'+c.total+
      '" data-pixel-parity-image-differences="'+c.image+'" data-pixel-parity-checkbit-difference="'+c.parity+'">'+
      '<strong>再与已发帧复盘</strong><p style="'+paragraph+'">'+what+(changed?' '+changed:'')+'</p>'+
      (c.total?'<p style="'+paragraph+';font-size:.85em">点状下划线来自逐位对比，不是校验自己找出的。</p>':'')+'</div>';
    return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,238px),1fr));gap:8px;margin:8px 0">'+result+verifyPoint+'</div>'+
      '<p style="'+paragraph+'" data-pixel-parity-limit="true">注意：校验通过不证明没有错误。</p>'+
      (q.showMethod?'<p data-pixel-parity-method="true" style="'+paragraph+
        '">十位依次异或，偶数个 1 得 0，奇数个 1 得 1。一位改变必换奇偶；两处改变不换奇偶。校验只判断奇偶，不会恢复原图。</p>':'');
  }

  function markup(q){
    if(q.phase==='invalid')return '<p role="status" data-pixel-parity-evidence="invalid">这轮还没有一对可核对的帧和校验记录。</p>';
    if(q.phase==='no-frame'||q.phase==='waiting')return '<p role="status" data-pixel-parity-evidence="'+q.phase+'" style="'+paragraph+'">'+
      (q.phase==='no-frame'?'发送并收到一轮数据后，才能看接收证据。':'已发送；收到之前没有可核对的数据。')+'</p>';
    const top='<div style="'+row+';margin-bottom:6px"><strong>同一轮的十位数据</strong>'+
      '<span style="'+tiny+'" data-pixel-parity-mode="'+q.mode+'">'+modeName[q.mode]+'</span></div>';
    return '<section aria-label="发送、接收与校验的对照证据" data-pixel-parity-evidence="'+q.phase+
      '" style="color:'+colors.ink+';font-size:clamp(13px,2.2vw,15px);line-height:1.45;min-width:0">'+
      '<div style="'+panel+'">'+top+diagram(q)+'</div>'+
      (q.phase==='checked'?status(q):'<p style="'+paragraph+'">'+(q.prediction?'保持预测，点击核对。':'先猜：接收方的校验会报异常吗？')+'</p>')+'</section>';
  }
  function render(host,opts){
    const q=model(opts);
    if(!host||typeof host.setAttribute!=='function')return q;
    const html=markup(q);
    if(cache.get(host)!==html){host.innerHTML=html;cache.set(host,html);}
    return q;
  }
  return Object.freeze({model,render});
});
