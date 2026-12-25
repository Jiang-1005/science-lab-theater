/* The reliability lab's SVG and evidence ledger. It renders a single Core snapshot; it never grades or casts a vote. */
(function expose(root,factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else if(root)root.ReliabilityEvidence=api;
})(typeof globalThis==='object'?globalThis:this,function build(){
  'use strict';
  const BOX=[416,292]; 
  const action=Object.freeze({exhibit:'展出',return:'复核',clarify:'补资料'});
  const truth=Object.freeze({exhibit:'可展出',return:'须退回',unknown:'资料不足'});
  const outcomes=Object.freeze({'correct-return':'正确退回','correct-exhibit':'正确展出',missed:'漏放','false-block':'误拦',unscored:'不计分'});
  const colors={paper:'#f8fcf6',ink:'#244740',dim:'#4a625d',wood:'#b78852',copper:'#835521',trim:'#6b8b80',
    exhibit:'#166449',return:'#8c5222',clarify:'#536773',miss:'#983926',block:'#744214'};
  const ESC=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const has=(obj,k)=>typeof k==='string'&&Object.hasOwn(obj,k);
  const cleanId=id=>typeof id==='string'&&/^[A-B](?:0[1-9]|10|G)$/.test(id);
  const cleanStr=x=>typeof x==='string'?x:'';
  const key=([a,b],tool)=>tool==='a'?a:b;
  const toolKey=tool=>tool==='a'?'甲':'乙';

  function model(opt={}){
    if(!opt||typeof opt!=='object')return {ok:false,reason:'等待图签。'};
    const q=opt.solution??opt.state;
    if(!q||q.ok===false||!Array.isArray(q.cases)||q.cases.length!==11
       ||!Array.isArray(q.known)||q.known.length!==10||!q.unknown||!q.tools?.a||!q.tools?.b||!q.dataset?.id)
      return {ok:false,reason:'本套图签尚未齐。'};
    const prefix=q.dataset.id==='set1'?'A':q.dataset.id==='set2'?'B':null;
    if(!prefix||q.cases.some(x=>!cleanId(x?.id)||x.id[0]!==prefix||!has(action,x?.outputs?.a)||!has(action,x?.outputs?.b)||
        (x.id!==q.unknown.id&&!has(truth,x.truth)))
       ||!q.cases.some(x=>x.id===q.unknown.id)||new Set(q.cases.map(x=>x.id)).size!==11)
      return {ok:false,reason:'本套图签记录不一致。'};
    const checked=opt.checked===true||opt.revealed===true;
    const requested=opt.selected??opt.selectedId??opt.caseId;
    const selected=q.cases.some(x=>x.id===requested)?requested:null;
    const rows=q.cases.map(c=>{
      const unscored=c.id===q.unknown.id;
      const a=q.tools.a.byCase?.[c.id],b=q.tools.b.byCase?.[c.id];
      const chosen=c.id===selected;
      return {id:c.id,title:cleanStr(c.title),caption:cleanStr(c.caption),symbol:cleanStr(c.symbol),
        outputs:checked?[c.outputs.a,c.outputs.b]:null,unscored,chosen,
        truth:unscored?'unknown':checked?c.truth:null,
        results:checked?[has(outcomes,a)?a:null,has(outcomes,b)?b:null]:null,
        source:chosen&&(checked||opt.showEvidence===true)?cleanStr(c.evidence):null,
        criterion:chosen&&checked?cleanStr(c.criterion):null,
        archive:checked?cleanStr(c.evidence):null};
    });
    const tool=checked?[q.tools.a,q.tools.b].map(t=>({total:t.total,correct:t.correct,missed:t.missed,falseBlocked:t.falseBlocked,loss:t.loss})):null;
    return {ok:true,checked,rows,selected:rows.find(x=>x.chosen)||null,tool,
      dataset:{id:q.dataset.id,label:cleanStr(q.dataset.label),theme:cleanStr(q.dataset.theme)},
      winner:checked?q.comparison?.winner??null:null,
      interactive:opt.interactive!==false};
  }

  function short(s,width){
    let a='',w=0;
    for(const c of cleanStr(s)){
      const z=/[\u0000-\u00ff]/.test(c)?.58:1;
      if(w+z>width-1)return a+'…';
      a+=c;w+=z;
    }
    return a;
  }
  function actionMark(kind,x,y){
    const ink=colors[kind];
    if(kind==='exhibit')return '<circle cx="'+x+'" cy="'+y+'" r="4.1" fill="none" stroke="'+ink+'" stroke-width="1.35"/>';
    if(kind==='return')return '<path d="M'+x+' '+(y-4.5)+'l4.5 8h-9Z" fill="none" stroke="'+ink+'" stroke-width="1.35"/>';
    return '<path d="M'+x+' '+(y-4.5)+'l4.5 4.5 -4.5 4.5 -4.5 -4.5Z" fill="none" stroke="'+ink+'" stroke-width="1.35"/>';
  }
  // Abstract index motifs, deliberately not countable drawings of the verification facts.
  const SCI={
    window:'M18 9h44v41H18Zm8 8v24h28V17Z',
    bridge:'M8 34q32-31 64 0v12H59l-9-9H30l-9 9H8Z',
    lantern:'M32 5h16v5h5l10 12v16L51 49H29L17 38V22l10-12h5Z',
    mountain:'M8 45 24 18 35 32 49 8 73 45Z',
    chime:'M21 17q19-19 38 0v19H21Zm10 21h18l-3 11H34Z',
    leaf:'M20 46C21 17 38 4 64 6c-1 24-16 41-44 40Zm0 0-8 7',
    sail:'M38 6h3v37h24l-8 8H23l-6-8Zm6 2 18 31H44Z',
    box:'M13 23 38 8 63 18l8 12-7 15-21 6-23-9Z',
    fan:'M13 13q27-13 54 0L47 44l-6 8h-3l-6-8Z',
    board:'M13 13h54v37H13Zm9 8v21h36V21Z',
    imprint:'M12 13 48 8 66 19 64 45 35 49 17 42Z',
    ring:'M40 5a22 22 0 1 0 0 44 22 22 0 0 0 0-44Zm0 9a13 13 0 1 1 0 26 13 13 0 0 1 0-26Z',
    flag:'M27 5h4v38h12l6 7H9l7-7h11Zm7 2 31 8-8 13-23-5Z',
    wheels:'M11 32h58v8H11Zm15-16a15 15 0 1 0 0 30 15 15 0 0 0 0-30Zm29-3a16 16 0 1 0 0 32 16 16 0 0 0 0-32Z',
    disc:'M39 7c32 0 32 29 0 29S7 7 39 7Zm3 28v8h14v6H24v-6h13v-8Z',
    slider:'M12 23h56v18H12Zm23-6h15v6H35Z',
    ruler:'M11 40h58v8H11ZM36 6h8v34h-8Zm-7 6h22v12H29Z',
    rail:'M18 9h8v34h29V8h8v42H18Z',
    rotor:'M40 9a19 19 0 1 0 0 38 19 19 0 0 0 0-38Zm-8-4h16v7H32Zm-2 18h20v10H30Z',
    chain:'M15 11 q9-5 18 0l12 12-8 7-13-10-7 6 13 13-8 6L9 31q-7-12 6-20Zm37 4 15 10q13 8-1 19-11 8-22 1l-11-9 9-8 11 8 7-5-13-8Z',
    gear:'M34 3h12l2 7 7 2 7-4 7 8-4 6 2 6 7 3-1 10-7 2-4 6 1 6H49l-4-5H34l-3 5H19l1-7-4-5-7-3 1-10 7-2 2-5-4-7 8-8 6 4 5-2ZM40 20a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
    shroud:'M22 19q18-28 36 0l7 23H15Z',
    fragment:'M21 18 49 9 67 31 56 48 32 52 12 38Z'
  };
  const themeMotifs=['window','bridge','lantern','mountain','chime','leaf','sail','box','fan','board','imprint','ring','flag','wheels','disc','slider','ruler','rail','rotor','chain','gear','shroud'];
  function artifact(m,prefix){
    const c=m.selected, symbol=c.symbol.toLowerCase();
    const s=has(SCI,symbol)?symbol:themeMotifs[(Array.from(symbol||m.dataset.id).reduce((v,ch)=>v+ch.codePointAt(0),0))%themeMotifs.length];
    const sample=s;
    return '<g data-reliability-specimen="'+c.id+'" data-reliability-symbol="'+sample+'">'
      +'<path d="M30 79h62l10 8-10 5H29l-10-5Z" fill="#a38969" stroke="#6a7b69"/>'
      +'<path d="M30 79h62l10 8H19Z" fill="#ead8b4"/>'
      +'<ellipse cx="59" cy="75" rx="29" ry="4" fill="#668275" opacity=".26"/>'
      +'<g transform="translate(20 23)" aria-hidden="true"><path d="'+SCI[sample]+'" transform="translate(2 3)" fill="#7b7568" opacity=".24"/>'
      +'<path d="'+SCI[sample]+'" fill="url(#'+prefix+'-'+(m.dataset.id==='set2'?'artifactB':'artifactA')+')" fill-rule="evenodd" stroke="#415c4e" stroke-width="1.2"/>'
      +'<path d="M28 23q4-5 11-6" stroke="#f0e6c8" stroke-linecap="round" opacity=".64" fill="none"/></g>'
      +'</g>';
  }
  function card(c,i,tool,X,m){
    const a=c.outputs?key(c.outputs,tool):null, outcome=m.checked&&!c.unscored&&c.results?key(c.results,tool):null;
    const isWrong=outcome==='missed'||outcome==='false-block';
    const attrs=' data-reliability-card="'+c.id+'" data-reliability-tool="'+tool+'"'+(a?' data-reliability-action="'+a+'"':'')
      +(c.unscored?' data-reliability-unscored="true"':'')+(outcome?' data-reliability-outcome="'+outcome+'"':'');
    const aria=toolKey(tool)+'，'+c.id+' '+c.title+'，'+(a?action[a]:'动作待核')+(c.unscored?'，资料不足，不计分':outcome?'，'+outcomes[outcome]:'');
    const click=m.interactive?' role="button" tabindex="0" aria-pressed="'+c.chosen+'"':'';
    if(c.unscored){
      return '<g class="re-proof-pick" transform="translate('+X+' 225)"'+attrs+click+' aria-label="'+ESC(aria)+'">'
        +'<path class="re-proof-focus" d="M0 0H166l9 8v15H0Z" fill="#f1f1e8" stroke="'+(c.chosen?'#155747':'#6c7b76')+'" stroke-width="'+(c.chosen?'2.2':'1.15')+'" stroke-dasharray="4 2"/>'
        +'<text x="9" y="15" font-size="11.8" font-weight="700">灰签？</text>'
        +(a?actionMark(a,65,11.7):'')+'<text x="76" y="15" font-size="11.4">'+(a==='exhibit'?'猜展出':a?action[a]:'待核')+'</text>'
        +'<text x="134" y="15" font-size="10.8" fill="'+colors.dim+'">不计分</text></g>';
    }
    const x=X+(i%5)*36,y=144+Math.floor(i/5)*37;
    const annotation=isWrong?(outcome==='missed'?'漏':'误'):a==='exhibit'?'展':a==='return'?'核':'待';
    return '<g class="re-proof-pick" transform="translate('+x+' '+y+')"'+attrs+click+' aria-label="'+ESC(aria)+'">'
      +'<rect x="1.2" y="3.2" width="31" height="31.5" rx="4" fill="#a9b1a1"/>'
      +'<rect class="re-proof-focus" width="32" height="31.5" rx="3.8" fill="'+
        (isWrong?(outcome==='missed'?'#fbe8df':'#f8edd8'):a==='exhibit'?'#faffee' :a?'#fdf4df':'#f8f9f0')+'" stroke="'+
        (c.chosen?'#1a6650':isWrong?colors[outcome==='missed'?'miss':'block']:'#718378')+'" stroke-width="'+(c.chosen?'2.25':'1.05')+'"/>'
      +'<path d="M4 3h22" stroke="#fffdf6" stroke-opacity=".9" stroke-width=".8"/>'
      +'<text x="16" y="12" font-size="11.2" font-weight="800" text-anchor="middle">'+c.id.slice(1)+'</text>'
      +(a?actionMark(a,8.2,23.1):'')
      +'<text x="'+(a?21:16)+'" y="26.4" font-size="11.2" font-weight="730" text-anchor="middle">'+annotation+'</text></g>';
  }
  function tray(m,tool,X,prefix){
    const result=key(m.tool??[],tool);
    return '<g data-reliability-tray="'+tool+'"><rect x="'+(X-8)+'" y="117" width="193" height="142" rx="9" fill="#89988a" opacity=".66"/>'
      +'<rect x="'+(X-8)+'" y="115" width="193" height="140" rx="8" fill="url(#'+prefix+'-wood)" stroke="#738577" stroke-width="1.3"/>'
      +'<rect x="'+(X-4)+'" y="138" width="184" height="112" rx="5" fill="#edf4e6" stroke="#8d9d8d" stroke-width="1"/>'
      +'<path d="M'+(X-4)+' 139h184" stroke="#fcfff5" stroke-width="1.4"/>'
      +'<rect x="'+(X+1)+'" y="121" width="26" height="14" rx="2.5" fill="#d8b582" stroke="#907651" stroke-width=".7"/>'
      +'<text x="'+(X+14)+'" y="132" font-weight="800" text-anchor="middle" font-size="11"> '+toolKey(tool)+'</text>'
      +(result?'<text x="'+(X+173)+'" y="132" text-anchor="end" font-size="11" font-weight="740">核对 '+ESC(result.correct)+' / '+ESC(result.total)+'</text>':'')
      +m.rows.filter(c=>!c.unscored).map((c,i)=>card(c,i,tool,X,m)).join('')
      +m.rows.filter(c=>c.unscored).map(c=>card(c,0,tool,X,m)).join('')+'</g>';
  }
  function diagram(m,prefix='re-proof'){
    if(!m?.ok||!/^[-\w]+$/.test(prefix))return '';
    const c=m.selected, topTruth=c&&m.checked&&!c.unscored?truth[c.truth]:null;
    return '<defs><linearGradient id="'+prefix+'-floor" x2="0" y2="1"><stop stop-color="#fafff7"/><stop offset="1" stop-color="#e6f0e5"/></linearGradient>'
      +'<linearGradient id="'+prefix+'-wood" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#f2e7c9"/><stop offset="1" stop-color="#bfaa82"/></linearGradient>'
      +'<linearGradient id="'+prefix+'-wall" x2="0" y2="1"><stop stop-color="#f9fff9"/><stop offset="1" stop-color="#d9e8dc"/></linearGradient>'
      +'<linearGradient id="'+prefix+'-artifactA" x2="1" y2=".8"><stop stop-color="#c6d9c5"/><stop offset=".52" stop-color="#6d9782"/><stop offset="1" stop-color="#476959"/></linearGradient>'
      +'<linearGradient id="'+prefix+'-artifactB" x2="1" y2=".8"><stop stop-color="#f1d2ac"/><stop offset=".6" stop-color="#b48563"/><stop offset="1" stop-color="#795e4a"/></linearGradient>'
      +'</defs><style>.re-proof-pick[role=button]{cursor:pointer}.re-proof-pick:focus-visible .re-proof-focus{stroke:#0a4761;stroke-width:2.8}</style>'
      +'<rect width="416" height="292" rx="13" fill="url(#'+prefix+'-floor)"/>'
      +'<g font-family="system-ui, sans-serif" font-variant-numeric="tabular-nums" fill="'+colors.ink+'">'
      +'<rect x="14" y="11" width="388" height="92" rx="10" fill="#aab9a7" opacity=".51"/>'
      +'<rect x="14" y="9" width="388" height="92" rx="9" fill="url(#'+prefix+'-wall)" stroke="#879c8c" stroke-width="1.1"/>'
      +'<path d="M22 17h371M22 18v75" stroke="#fafff4" stroke-width="2"/>'
      +(c?artifact(m,prefix):'')
      +'<rect x="109" y="21" width="281" height="66" rx="5" fill="#fffdf3" stroke="#a0b0a0" stroke-width="1"/>'
      +'<text x="121" y="41" font-size="11.8" fill="'+colors.dim+'">'
      +ESC(short(m.dataset.label,12))+(c?'　·　'+c.id:'')+'</text>'
      +'<text x="121" y="61" font-size="16.2" font-weight="780"'+(c?' data-reliability-selected-label="'+c.id+'"':'')+'>'
      +ESC(c?short(c.title,16):'选择图签')+'</text>'
      +(c?'<text x="121" y="77" font-size="11.3" fill="'+colors.dim+'">'+ESC(topTruth?'馆藏基准：'+topTruth:c.unscored?'资料不足 · 不计分':'核对本张图签')+'</text>':'')
      +tray(m,'a',16,prefix)+tray(m,'b',215,prefix)
      +actionMark('exhibit',24,273)+'<text x="35" y="277" font-size="12.4">展出</text>'
      +actionMark('return',88,273)+'<text x="99" y="277" font-size="12.4">退回复核</text>'
      +actionMark('clarify',181,273)+'<text x="193" y="277" font-size="12.4">补资料</text>'
      +(m.checked?'<text x="406" y="277" text-anchor="end" font-size="11.4" fill="'+colors.dim+'">漏：漏放　误：误拦</text>':'')+'</g>';
  }

  const draws=new WeakMap(),controls=new WeakMap();
  let serial=0;
  function attr(node,k,v){if(node.getAttribute?.(k)!==String(v))node.setAttribute(k,String(v));}
  function renderDiagram(svg,opt={}){
    if(!svg||typeof svg.setAttribute!=='function')return false;
    const m=model(opt),was=draws.get(svg),p=was?.p||'re-proof'+ ++serial,html=diagram(m,p);
    attr(svg,'role',m.interactive?'group':'img');
    attr(svg,'viewBox','0 0 '+BOX.join(' '));
    const label=m.ok?m.dataset.label+'的虚构图签：甲及乙各有十张可核图签和一张灰签。圆为展出，三角为退回复核，菱形为补资料。'
       +(m.checked?'备注漏表示漏放，误表示误拦。':'工具动作不等于馆藏基准。')
       +(m.interactive?' 可按 Tab、回车或空格选签。':''):m.reason;
    attr(svg,'aria-label',label);
    if(was?.html!==html){
      const focus=svg.ownerDocument?.activeElement;
      const prior=svg.contains?.(focus)?focus?.closest?.('[data-reliability-card]'):null;
      const tool=prior?.getAttribute('data-reliability-tool'),id=prior?.getAttribute('data-reliability-card');
      svg.innerHTML=html;
      if(m.interactive&&cleanId(id)&&['a','b'].includes(tool)){
        const same=Array.from(svg.querySelectorAll?.('[data-reliability-card]')||[]).find(
          node=>node.getAttribute('data-reliability-card')===id&&node.getAttribute('data-reliability-tool')===tool);
        same?.focus?.({preventScroll:true});
      }
      draws.set(svg,{p,html});
    }
    return m.ok;
  }
  function bindDiagram(svg,select){
    if(!svg||typeof select!=='function'||typeof svg.addEventListener!=='function')return ()=>{};
    controls.get(svg)?.();
    const click=e=>{
      const n=e.target?.closest?.('[data-reliability-card]');
      if(!n||!svg.contains?.(n)||e.defaultPrevented||n.getAttribute('role')!=='button')return;
      const id=n.getAttribute('data-reliability-card'),tool=n.getAttribute('data-reliability-tool');
      if(!cleanId(id)||!['a','b'].includes(tool))return;
      if(e.type==='keydown'){
        if(!['Enter',' '].includes(e.key)||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
        e.preventDefault();
      }
      select(id,tool);
    };
    svg.addEventListener('click',click);svg.addEventListener('keydown',click);
    const stop=()=>{
      svg.removeEventListener('click',click);svg.removeEventListener('keydown',click);
      if(controls.get(svg)===stop)controls.delete(svg);
    };
    controls.set(svg,stop);return stop;
  }
  function tableData(m,{extended=false}={}){
    const heads=['编号','展品图签',...(extended?['图签原文']:[]),'甲的动作','乙的动作','纳入正确率'];
    if(m.checked)heads.push('馆藏基准','甲核对','乙核对',...(extended?['档案原文']:[]));
    const rows=m.rows.map(c=>{
      const cells=[c.id,c.title,...(extended?[c.caption]:[]),c.outputs?action[c.outputs[0]]:'待核',c.outputs?action[c.outputs[1]]:'待核',c.unscored?'不计：资料不足':'计入'];
      if(m.checked)cells.push(truth[c.truth]||'',c.unscored?'不计分':outcomes[c.results?.[0]]||'',
        c.unscored?'不计分':outcomes[c.results?.[1]]||'',...(extended?[c.archive]:[]));
      return {id:c.id,unscored:c.unscored,cells};
    });
    return {heads,rows};
  }
  function markup(m){
    if(!m?.ok)return '<p>'+ESC(m?.reason||'等待图签。')+'</p>';
    const {heads,rows}=tableData(m);
    const p=m.selected;
    return (p?'<section class="re-proof-origin" data-reliability-source="'+p.id+'"><p><b>'+p.id+'　'+ESC(p.title)
      +'</b></p><p>图签原文：'+ESC(p.caption)+'</p>'+(p.source?'<p>馆藏材料：'+ESC(p.source)+'</p>':'')
      +(p.criterion?'<p>核对依据：'+ESC(p.criterion)+'</p>':'')+'</section>':'')
      +'<div class="re-proof-table" style="max-width:100%;overflow-x:auto" tabindex="0" role="region" aria-label="图签审核记录">'
      +'<table><caption>'+ESC(m.dataset.label)+'：十张可核图签；灰签不计正确率。</caption><thead><tr>'
      +heads.map(s=>'<th scope="col">'+ESC(s)+'</th>').join('')+'</tr></thead><tbody>'
      +rows.map(r=>'<tr data-reliability-ledger-row="'+r.id+'"'+(r.unscored?' data-reliability-unscored="true"':'')+'>'
        +r.cells.map((s,i)=>i?'<td>'+ESC(s)+'</td>':'<th scope="row">'+ESC(s)+'</th>').join('')+'</tr>').join('')
      +'</tbody></table></div>';
  }
  const lastMarkup=new WeakMap();
  function render(host,opt={}){
    if(!host)return false;
    const m=model(opt),html=markup(m);
    // The lab removes the hidden ledger on reset; matching markup can still be detached.
    if(lastMarkup.get(host)!==html||host.firstElementChild===null){host.innerHTML=html;lastMarkup.set(host,html);}
    return m.ok;
  }
  const quote=s=>{let t=String(s??'');if(/^[\t\r\n ]*[=+\-@]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';};
  function csv(opt={}){
    const m=model(opt);
    if(!m.ok)return '';
    const {heads,rows}=tableData(m,{extended:true});
    return [heads,...rows.map(r=>r.cells)].map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n';
  }
  return Object.freeze({model,diagram,renderDiagram,bindDiagram,render,markup,csv});
});

