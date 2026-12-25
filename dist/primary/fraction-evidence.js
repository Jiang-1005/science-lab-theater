/* 一半有多长 · 读出 FractionCore 的证据，不替学生移动或检查未选中的整体。 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.FractionEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function fractionEvidence(){
  'use strict';
  const cache=new WeakMap(), tracks=['a','b'];
  const allowed=['empty','overlap','gap','count','unequal'];
  const rail=t=>tracks.includes(t);
  const integer=(n,l,h)=>Number.isSafeInteger(n)&&n>=l&&n<=h;
  const pieceId=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(x);
  const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
  const name=t=>t==='a'?'甲':'乙';
  const wholeLine=(t,n)=>'以'+name(t)+'轨的 '+n+' 格整条为单位 1。';
  const fracLine=(f,reduced=false)=>reduced?f.numerator+'/'+f.denominator:f.rawNumerator+'/'+f.rawDenominator;
  const reduced=f=>f.rawNumerator!==f.numerator||f.rawDenominator!==f.denominator;
  const equation=f=>fracLine(f)+(reduced(f)?'＝'+fracLine(f,true):'');
  const equality=(p,q)=>p.id===q.id&&p.length===q.length&&p.track===q.track&&p.start===q.start;

  function validSource(s,q){
    return s&&q?.ok===true&&Array.isArray(s.pieces)&&Array.isArray(q.bank)&&
      tracks.every(t=>integer(s[t],2,16))&&s.pieces.every(p=>p&&pieceId(p.id)&&integer(p.length,1,16)&&
        (p.track==='bank'?p.start===null:rail(p.track)&&integer(p.start,0,s[p.track]-p.length)));
  }
  function ratio(f,p,t,whole){
    if(!f||f.rawNumerator!==p.length||f.rawDenominator!==whole||
        !integer(f.numerator,1,p.length)||!integer(f.denominator,1,whole)||
        f.numerator*whole!==f.denominator*p.length||f.unitWhole?.track!==t||f.unitWhole?.length!==whole)return null;
    return {numerator:f.numerator,denominator:f.denominator,rawNumerator:f.rawNumerator,rawDenominator:f.rawDenominator};
  }
  function trackData(s,q,t){
    if(!rail(t))return null;
    const a=q.tracks?.[t], actual=s.pieces.filter(p=>p.track===t);
    if(!a||a.whole!==s[t]||a.count!==actual.length||!Array.isArray(a.pieces)||a.pieces.length!==a.count||
       !integer(a.overlap,0,a.whole)||!integer(a.empty,0,a.whole)||!integer(a.covered,0,a.whole)||
       a.covered+a.empty!==a.whole||a.overlap>a.covered||
       !Array.isArray(a.issues)||!a.issues.every(s=>allowed.includes(s))||
       typeof a.through!=='boolean'||a.through!==(a.issues.length===0))return null;
    if(a.through&&(a.count!==2||a.overlap!==0||a.empty!==0||actual[0].length!==actual[1].length))return null;
    const list=a.pieces.map(p=>{
      if(!p||!actual.some(v=>equality(v,p)))return null;
      const f=ratio(p.fraction,p,t,a.whole);
      return f?{id:p.id,length:p.length,track:t,start:p.start,fraction:f,whole:a.whole}:null;
    });
    if(list.some(p=>!p)||new Set(list.map(p=>p.id)).size!==list.length)return null;
    return {...a,pieces:list};
  }
  function readPiece(s,q,id){
    if(!pieceId(id))return null;
    const p=s.pieces.find(p=>p.id===id);
    if(!p)return null;
    if(rail(p.track))return trackData(s,q,p.track)?.pieces.find(v=>v.id===id)??null;
    const b=q.bank.find(v=>v&&equality(p,v));
    return b&&b.fraction===null?{id:b.id,length:b.length,track:'bank',start:null,whole:null,fraction:null}:null;
  }
  function feedback(s,q,t){
    const a=trackData(s,q,t);
    if(!a)return {kind:'invalid',track:t,issues:[],lines:['还没有可用的拼法检查结果。']};
    const unit=wholeLine(t,a.whole), issues=a.issues.slice(), done=a.through;
    let kind=done?'pass':allowed.find(i=>issues.includes(i))??'invalid';
    const sameTwo=a.count===2&&a.pieces[0].length===a.pieces[1].length;
    const size=sameTwo?a.pieces[0].length:null;
    const fact=[], follow=[];
    if(done){
      fact.push('两块各 '+size+' 格，一样长，也从头到尾铺满了。');
      follow.push('每块占这个整体的 '+equation(a.pieces[0].fraction)+'。');
    }else if(kind==='empty'){
      fact.push('轨道还空着，一块也没放。');
      follow.push('先放两块，再看它们是否等长、铺满。');
    }else if(kind==='invalid'){
      return {kind:'invalid',track:t,issues:[],lines:['还没有可用的拼法检查结果。']};
    }else if(a.overlap||a.empty){
      const marks=[a.overlap?'重叠 '+a.overlap+' 格':'',a.empty?'空 '+a.empty+' 格':''].filter(Boolean);
      fact.push((sameTwo?'两块各 '+size+' 格，':'放了 '+a.count+' 块，')+marks.join('，还')+'。');
      if(sameTwo){
        const f=a.pieces[0].fraction;
        const ref='每块单看占 '+equation(f);
        follow.push(ref+
          (f.numerator===1&&f.denominator===2?'，但这种摆法没有把整条平分。':'，不是这个整体的一半。'));
      }else if(a.count!==2){
        follow.push('要把整条平分成两份，得是两块，并且不重叠、没有空格。');
      }else{
        follow.push('这两块还不等长；平分要等长，也不能重叠或留空。');
      }
    }else if(kind==='count'){
      fact.push('整条铺满了，但这里用了 '+a.count+' 块，不是两块。');
      follow.push('二等分只分成两块，还要一样长。');
    }else{
      fact.push(a.pieces.map(p=>p.length+' 格').join('和')+'两块铺满了，但它们不一样长。');
      // A fully covered odd rail cannot be split into two *whole-cell* strips.
      const wholeGridOnly=kind==='unequal'&&a.count===2&&!sameTwo&&a.whole%2===1;
      follow.push(wholeGridOnly
        ? '这套色条只能用整格，不能用两块等长条铺满这 '+a.whole+' 格；纸条仍可从中点平分。'
        : '铺满不等于平分；还要让两块一样长。');
    }
    return {kind,track:t,whole:a.whole,issues,lines:[unit,...fact,...follow]};
  }
  function compare(state,analysis,selection){
    const option=typeof selection==='string'?{pieceId:selection}:selection;
    const a=readPiece(state,analysis,option?.pieceId);
    if(!a)return null;
    if(!a.fraction)return {kind:'bank',readings:[a],summary:'还没有选好整体，先不说占几分之几。'};
    if((!option?.previous?.id||option.previous.id===a.id)&&validSource(option?.previous?.state,option?.previous?.analysis)){
      const old=readPiece(option.previous.state,option.previous.analysis,a.id);
      if(old?.fraction&&old.length===a.length&&(old.track!==a.track||old.whole!==a.whole)){
        const summary=old.whole===a.whole?
          '还是同一块，整体也一样长，所占比例不变。':'还是同一块，长度没变；换了整体，所占比例就变了。';
        return {kind:'moved',readings:[old,a],summary};
      }
    }
    const b=readPiece(state,analysis,option?.comparePieceId);
    if(!b?.fraction||b.id===a.id)return {kind:'single',readings:[a],summary:''};
    const sameRatio=a.fraction.numerator===b.fraction.numerator&&a.fraction.denominator===b.fraction.denominator;
    const summary=sameRatio&&a.length!==b.length?
      '都占各自整体的 '+fracLine(a.fraction,true)+'，可 '+a.length+' 格和 '+b.length+' 格不一样长。':
      !sameRatio&&a.length===b.length?'两块一样长；因为整体不同，所占比例也不同。':'';
    return {kind:'pair',readings:[a,b],summary};
  }
  function model(state,analysis,selection=null,{checked=false,track}={}){
    const target=rail(checked)?checked:checked===true&&rail(track)?track:
      checked?.state===state&&rail(checked?.track)?checked.track:null;
    if(!validSource(state,analysis))return {ok:false,feedback:target?{kind:'invalid',track:target,issues:[],lines:['还没有可用的拼法检查结果。']}:null,comparison:null};
    return {ok:true,feedback:target?feedback(state,analysis,target):null,comparison:compare(state,analysis,selection)};
  }

  const p='margin:.28rem 0;line-height:1.5;overflow-wrap:anywhere';
  const section='border:1px solid #c6dacf;background:#f6fbf7;border-radius:11px;padding:.64rem .77rem;color:#183d34;min-width:0;overflow-wrap:anywhere';
  const frame='border:1px solid #c8ddd7;background:#fff;border-radius:8px;padding:.5rem .6rem;flex:1 1 128px;min-width:0';
  const eqStyle='display:inline-flex;align-items:center;justify-content:flex-start;gap:.32em;vertical-align:middle;flex-wrap:wrap';
  const glyphStyle='display:inline-grid;grid-template-rows:auto auto;text-align:center;min-width:1.2em;line-height:1.1;font-variant-numeric:tabular-nums;font-weight:780;vertical-align:middle';
  function glyph(n,d){
    const spoken=d+' 分之 '+n;
    return '<span role="img" aria-label="'+spoken+'" class="fraction-evidence__glyph" style="'+glyphStyle+'"><span aria-hidden="true" style="display:block;padding:0 .16em .08em;border-bottom:1.5px solid currentColor">'+n+
      '</span><span aria-hidden="true" style="display:block;padding:.08em .16em 0">'+d+'</span></span>';
  }
  function equationHTML(f){
    return '<span class="fraction-evidence__equation" style="'+eqStyle+'">'+glyph(f.rawNumerator,f.rawDenominator)+
      (reduced(f)?'<span>＝</span>'+glyph(f.numerator,f.denominator):'')+'</span>';
  }
  function withFractions(s){
    let pos=0,out='';
    for(const m of s.matchAll(/(\d+)\/(\d+)(?:＝(\d+)\/(\d+))?/g)){
      out+=esc(s.slice(pos,m.index))+equationHTML({rawNumerator:+m[1],rawDenominator:+m[2],
        numerator:+(m[3]??m[1]),denominator:+(m[4]??m[2])});
      pos=m.index+m[0].length;
    }
    return out+esc(s.slice(pos));
  }
  function readingHTML(r,stamp){
    const place=r.fraction?name(r.track)+'轨 '+r.whole+' 格整条作单位 1':'尚未放入整条';
    return '<div class="fraction-evidence__card" style="'+frame+'" data-fraction-piece="'+esc(r.id)+'" data-fraction-track="'+r.track+'"'+
      (r.fraction?' data-fraction-raw="'+fracLine(r.fraction)+'" data-fraction-reduced="'+fracLine(r.fraction,true)+'"':'')+'>'+
      (stamp?'<small style="font-weight:700;color:#40675c">'+stamp+'</small>':'')+
      '<p data-fraction-order="whole" style="'+p+';font-weight:750">'+place+'</p>'+
      '<p data-fraction-order="length" style="'+p+'">'+esc(r.id.toUpperCase())+' 条长 <strong>'+r.length+'</strong> 格</p>'+
      (r.fraction?'<p data-fraction-order="ratio" style="'+p+'">占这个整体的 '+equationHTML(r.fraction)+'</p>':'')+'</div>';
  }
  function render(host,{state,analysis,selection=null,checked=false,track,previous}={}){
    if(!host||typeof host.setAttribute!=='function')return;
    const pick=previous&&selection?(typeof selection==='string'?{pieceId:selection,previous}:
      {...selection,previous:selection.previous??previous}):selection;
    const q=model(state,analysis,pick,{checked,track});
    const f=q.feedback,c=q.comparison;
    const header=(s)=>'<h3 style="margin:0 0 .38rem;font-size:1rem;line-height:1.3;font-weight:780">'+s+'</h3>';
    const html=[];
    if(f)html.push('<section class="fraction-evidence__feedback" data-fraction-feedback="'+f.kind+'" data-fraction-check-track="'+f.track+'" data-fraction-issues="'+f.issues.join(' ')+'" style="'+section+'">'+
      header(f.kind==='pass'?'这次平分成功':f.kind==='invalid'?'还不能检查':'这次还没有平分')+
      f.lines.map((s,i)=>'<p data-fraction-line="'+(i+1)+'" style="'+p+(i===1?';font-weight:730':'')+'">'+withFractions(s)+'</p>').join('')+'</section>');
    if(c)html.push('<section class="fraction-evidence__comparison" data-fraction-comparison="'+c.kind+'" style="'+section+(f?';margin-top:.6rem':'')+'">'+
      header(c.kind==='pair'?'两块对照':c.kind==='moved'?'同一块，换整体':'选中的条')+
      '<div style="display:flex;flex-wrap:wrap;gap:.45rem">'+c.readings.map((r,i)=>readingHTML(r,c.kind==='moved'?(i===0?'原来':'现在'):'')).join('')+'</div>'+
      (c.summary?'<p data-fraction-summary="true" style="'+p+'">'+withFractions(c.summary)+'</p>':'')+'</section>');
    const markup=html.join('');
    if(cache.get(host)!==markup){
      host.innerHTML=markup;
      cache.set(host,markup);
    }
    host.setAttribute('data-fraction-evidence',f?(c?'checked-and-selected':'checked'):c?'selected':'idle');
    return q;
  }
  return Object.freeze({model,render});
});
