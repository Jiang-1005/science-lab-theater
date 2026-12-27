/* User-selected secant records, ordered within each side. A finite table is not a limiting argument. */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.SecantTangentEvidence=factory();
})(typeof globalThis==='object'?globalThis:this,function secantTangentEvidence(){
  'use strict';
  const cache=new WeakMap(),committed=new WeakSet(),empty=Object.freeze([]);
  const signs=['left','right'],name={square:'f(x) = x²',absolute:'f(x) = |x|'};
  const color={ink:'#233f51',quiet:'#466576',border:'#cbdfe7',left:'#185f86',right:'#91471c'};
  const num=/^-?(?:0|[1-9]\d*)$/,den=/^[1-9]\d*$/,exactName=/^-?(?:0|[1-9]\d*)(?:\.\d+|\/[1-9]\d*)?$/;
  const finite=Number.isFinite;
  const supers='⁰¹²³⁴⁵⁶⁷⁸⁹';
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  const abs=n=>n<0n?-n:n;
  const expText=n=>String(n).replace('-', '⁻').replace(/\d/g,i=>supers[+i]);
  function gcd(a,b){a=abs(a);while(b)[a,b]=[b,a%b];return a;}

  function literal(s){
    if(s.includes('/'))return s.split('/').map(BigInt);
    if(!s.includes('.'))return [BigInt(s),1n];
    const [whole,fraction]=s.split('.');return [BigInt(whole+fraction),10n**BigInt(fraction.length)];
  }
  function read(v){
    if(!v||!finite(v.value)||typeof v.exact!=='string'||v.exact.length>550||!exactName.test(v.exact)||
      typeof v.numerator!=='string'||v.numerator.length>270||!num.test(v.numerator)||
      typeof v.denominator!=='string'||v.denominator.length>270||!den.test(v.denominator))return null;
    const [n,d]=literal(v.exact),rN=BigInt(v.numerator),rD=BigInt(v.denominator);
    const projection=Number(rN)/Number(rD);
    if(n*rD!==rN*d||gcd(rN,rD)!==1n||Math.sign(v.value)!==(rN>0n?1:rN<0n?-1:0)||
      Math.abs(projection-v.value)>Math.abs(v.value)*16*Number.EPSILON)return null;
    return Object.freeze({value:v.value,exact:v.exact,numerator:v.numerator,denominator:v.denominator});
  }
  const rkey=v=>v.numerator+'/'+v.denominator;
  const same=(a,b)=>!!a&&!!b&&BigInt(a.numerator)*BigInt(b.denominator)===BigInt(b.numerator)*BigInt(a.denominator);
  const isZero=v=>BigInt(v.numerator)===0n;
  const validKind=k=>typeof k==='string'&&Object.hasOwn(name,k);
  function checkSource(s){
    const q=s?.params;
    if(s?.ok!==true||!validKind(q?.kind))return null;
    const a=read(q.a),h=read(q.h),origin=read(s.points?.a?.x);
    if(!a||!h||!same(a,origin)||Math.abs(a.value)>1.5||Math.abs(h.value)>1||
      typeof s.secant?.exists!=='boolean'||typeof s.displayCoincident!=='boolean')return null;
    const validSecant=!isZero(h),slope=read(s.secant.slope);
    if(s.secant.exists!==validSecant||(validSecant?(!slope||Math.abs(slope.value)>(q.kind==='square'?4:1)):s.secant.slope!==null))return null;
    return {kind:q.kind,a,h,slope,validSecant,displayCoincident:s.displayCoincident,key:q.kind+'|'+rkey(a)};
  }
  function compareMagnitude(x,y){
    const u=abs(BigInt(x.h.numerator))*BigInt(y.h.denominator),v=abs(BigInt(y.h.numerator))*BigInt(x.h.denominator);
    return u>v?-1:u<v?1:0;
  }
  function liftRecord(s){
    const entry=Object.freeze({kind:s.kind,a:s.a,h:s.h,slope:s.slope,side:s.h.value<0?'left':'right',displayCoincident:s.displayCoincident});
    committed.add(entry);
    return entry;
  }
  function supplied(e,s){
    if(!e||!committed.has(e)||e.kind!==s.kind||typeof e.displayCoincident!=='boolean')return null;
    const a=read(e.a),h=read(e.h),slope=read(e.slope);
    if(!same(a,s.a)||!h||isZero(h)||Math.abs(h.value)>1||!slope||Math.abs(slope.value)>(s.kind==='square'?4:1))return null;
    const side=h.value<0?'left':'right';
    if(e.side!==side)return null;
    return {a,h,slope,side,displayCoincident:e.displayCoincident};
  }
  function checkedTheory(t,s){
    if(t?.ok!==true||t.kind!==s.kind)return null;
    const a=read(t.a),left=read(t.left),right=read(t.right),slope=read(t.slope);
    if(!same(a,s.a)||!left||!right||typeof t.exists!=='boolean'||t.exists!==same(left,right))return null;
    if(t.exists?(!slope||!same(slope,left)||!t.tangent||!same(read(t.tangent.slope),slope)):(t.slope!==null||t.tangent!==null))return null;
    return {left,right,slope,exists:t.exists};
  }
  function model({solution,records,revealed=false,theory,showMethod=false}={}){
    const s=checkSource(solution);
    if(!s)return {ok:false,groups:null};
    const groups={left:[],right:[]};
    if(Array.isArray(records)){
      for(const raw of records){
        const r=supplied(raw,s);
        if(r&&!groups[r.side].some(v=>same(v.h,r.h)))groups[r.side].push(r);
      }
    }
    for(const side of signs)groups[side].sort(compareMagnitude);
    const t=revealed===true?checkedTheory(theory,s):null;
    return {ok:true,kind:s.kind,a:s.a,h:s.h,validSecant:s.validSecant,groups,
      count:groups.left.length+groups.right.length,theory:t,showMethod:t!==null&&showMethod===true};
  }

  function create(){
    const groups=new Map();
    function getRecords(solution){
      if(solution===undefined)return Object.freeze([...groups.values()].flat());
      const s=checkSource(solution);return s?groups.get(s.key)??empty:empty;
    }
    function record(solution){
      const s=checkSource(solution);
      if(!s)return Object.freeze({ok:false,code:'invalid',entries:empty});
      const old=groups.get(s.key)??empty;
      if(!s.validSecant)return Object.freeze({ok:false,code:'no-secant',entries:old});
      if(old.some(v=>same(v.h,s.h)))return Object.freeze({ok:false,code:'duplicate',entries:old});
      const entry=liftRecord(s),entries=Object.freeze([...old,entry]);
      groups.set(s.key,entries);
      return Object.freeze({ok:true,entry,entries});
    }
    // A removal names an existing immutable entry in this exact ledger, not
    // a reconstructed value or a row belonging to another function/base.
    function remove(solution,entry){
      const s=checkSource(solution);
      if(!s)return false;
      const old=groups.get(s.key)??empty;
      const i=old.indexOf(entry);
      if(i<0)return false;
      const entries=Object.freeze(old.filter(v=>v!==entry));
      if(entries.length)groups.set(s.key,entries);else groups.delete(s.key);
      return true;
    }
    function clear(solution){
      if(solution===undefined){const count=getRecords().length;groups.clear();return count;}
      const s=checkSource(solution);
      if(!s)return 0;
      const count=groups.get(s.key)?.length??0;groups.delete(s.key);return count;
    }
    function renderStore(host,opts={}){
      return render(host,{...opts,records:getRecords(opts.solution)});
    }
    return Object.freeze({record,getRecords,remove,clear,render:renderStore});
  }

  const textLine='margin:4px 0 0;line-height:1.5;color:'+color.quiet;
  const paper='min-width:0;border:1px solid '+color.border+';border-radius:11px;background:#fbfeff;padding:8px 10px;overflow-wrap:anywhere';
  const grid='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,148px),1fr));gap:8px';
  const numstyle='font-variant-numeric:tabular-nums;overflow-wrap:anywhere';
  function display(v,attrs=''){
    if(!v)return '—';
    const [integer,d]=v.exact.split('/'),negative=integer.startsWith('-'),n=negative?integer.slice(1):integer,sg=negative?'−':'';
    if(d===undefined){
      const tiny=n.match(/^0\.(0{4,})([1-9]\d{0,6})$/);
      if(tiny){
        const coeff=tiny[2][0]+(tiny[2].length>1?'.'+tiny[2].slice(1):''),e=-tiny[1].length-1;
        return '<span '+attrs+' title="'+esc(v.exact)+'" aria-label="'+esc(sg+coeff+' 乘以十的负 '+(-e)+' 次方')+'" style="'+numstyle+'">'+esc(sg+coeff+'×10'+expText(e))+'</span>';
      }
      return '<span '+attrs+' style="'+numstyle+'">'+esc(sg+n)+'</span>';
    }
    return '<span '+attrs+' role="img" aria-label="'+(negative?'负 ':'')+esc(d)+' 分之 '+esc(n)+'" style="max-width:100%;display:inline-flex;align-items:center;gap:.12em;vertical-align:middle;line-height:1.15;'+numstyle+'">'+
      (negative?'<span aria-hidden="true">−</span>':'')+
      '<span aria-hidden="true" style="display:inline-grid;grid-template-rows:auto auto;min-width:.87em;max-width:100%;text-align:center">'+
      '<span style="padding:0 .15em .05em;border-bottom:1.3px solid currentColor">'+esc(n)+'</span>'+
      '<span style="padding:.06em .15em 0">'+esc(d)+'</span></span></span>';
  }
  function column(q,kind,interactiveReplay){
    const values=q.groups[kind],tone=color[kind],left=kind==='left';
    const label=left?'左侧 · h < 0':'右侧 · h > 0',scope='scope="col"';
    const header='<strong style="color:'+tone+'">'+esc(label)+'</strong>';
    if(!values.length)return '<div data-secant-evidence-side="'+kind+'" data-secant-evidence-count="0" style="'+paper+'">'+header+
      '<p style="'+textLine+';font-size:.88em">还没留'+(left?'左':'右')+'侧割线。</p></div>';
    const rows=values.map((r,i)=>{
      const nearest=i===values.length-1,align='padding:4px;border-top:1px solid #e1ebf0;vertical-align:middle';
      const value=display(r.h),replay=interactiveReplay?
        '<button type="button" data-secant-evidence-replay="'+esc(r.h.exact)+'" aria-label="回看已记录的间距 '+esc(r.h.exact)+'" title="回看这次割线，不新增记录" style="font:inherit;color:inherit;background:transparent;border:0;min-height:0;margin:0;padding:2px;max-width:100%;text-align:left;cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">'+value+'</button>':value;
      return '<tr data-secant-evidence-h="'+esc(r.h.exact)+'" data-secant-evidence-slope="'+esc(r.slope.exact)+
        '" data-secant-evidence-nearest="'+String(nearest)+'"'+(r.displayCoincident?' data-secant-evidence-close-points="true"':'')+
        (nearest?' style="background:'+(left?'#ecf6fc':'#faf2ea')+';font-weight:760"':'')+'><td style="'+align+'">'+
        replay+(interactiveReplay?'<button type="button" data-secant-evidence-remove="'+esc(r.h.exact)+'" aria-label="删除间距 '+esc(r.h.exact)+' 的这条割线记录" title="仅删除这条记录，不改变图" style="font:inherit;font-size:.85em;min-width:28px;min-height:28px;margin:0 0 0 3px;padding:1px 3px;border:1px solid #cbdfe7;border-radius:5px;background:#fff;color:#466576;cursor:pointer">删</button>':'')+
        (r.displayCoincident?'<small style="color:'+color.quiet+';display:block">图上难分</small>':'')+'</td>'+
        '<td style="'+align+';text-align:right">'+display(r.slope)+'</td></tr>';
    }).join('');
    return '<div data-secant-evidence-side="'+kind+'" data-secant-evidence-count="'+values.length+'" style="'+paper+'">'+header+
      '<table aria-label="'+(left?'左侧':'右侧')+'割线记录，按离零从远到近" style="width:100%;border-collapse:collapse;font-size:.88em;margin-top:3px;table-layout:fixed">'+
      '<thead><tr><th '+scope+' style="text-align:left;padding:0 4px">h</th><th '+scope+' style="text-align:right;padding:0 4px">割线斜率</th></tr></thead>'+
      '<tbody>'+rows+'</tbody></table></div>';
  }
  function theoryHtml(q){
    const t=q.theory;
    if(!t)return '';
    const side=(k,label,r)=>'<span style="color:'+color[k]+'">'+label+' <b>'+
      display(r,'data-secant-theory-'+k+'="'+esc(r.exact)+'"')+'</b></span>';
    const heading='<div style="display:flex;gap:4px 14px;flex-wrap:wrap">'+side('left','左极限',t.left)+side('right','右极限',t.right)+'</div>';
    const verdict=t.exists?'<b>两侧趋向同一个数。</b> 切线斜率为 '+display(t.slope,'data-secant-theory-slope="'+esc(t.slope.exact)+'"')+'。':
      '<b>两侧趋向不同。</b> 此处不可导，没有唯一的切线斜率。';
    const method=q.kind==='square'?'h 非零时，差商化成 2a + h。h 从两边趋近 0，结果都趋近 2a。':
      t.exists?'a 不在尖点。只看足够靠近 a 的点，它们落在同一段直线上。':
      '在尖点 a = 0，取负 h 时差商为 −1，取正 h 时差商为 1，两侧不相同。';
    return '<div data-secant-evidence-theory="'+(t.exists?'common':'split')+'" style="'+paper+';margin-top:8px;background:#eff8fa">'+
      heading+'<p style="'+textLine+'">'+verdict+'</p>'+
      (q.showMethod?'<p data-secant-theory-method="true" style="'+textLine+'">'+method+'</p>':'')+'</div>';
  }
  function markup(q,interactiveReplay){
    if(!q.ok)return '<p role="status" data-secant-evidence="invalid">还没有可记录的割线数据。</p>';
    return '<section aria-label="亲手记录的两侧割线" data-secant-evidence="'+(q.theory?'revealed':'unrevealed')+
      '" data-secant-evidence-total="'+q.count+'" style="color:'+color.ink+';font-size:clamp(13px,2.2vw,15px);line-height:1.42">'+
      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px 13px;margin:0 0 7px"><strong>'+
      name[q.kind]+' · a = '+display(q.a,'data-secant-evidence-a="'+esc(q.a.exact)+'"')+'</strong><span style="font-size:.8em;color:'+color.quiet+
      '">每侧按离 0 从远到近</span></div>'+
      '<div style="'+grid+'">'+column(q,'left',interactiveReplay)+column(q,'right',interactiveReplay)+'</div>'+
      (!q.validSecant?'<p data-secant-evidence-no-secant="true" style="'+textLine+'">h = 0，两点重合，没有这条割线，不记一笔。</p>':'')+
      '<p data-secant-evidence-limit="true" style="'+textLine+';font-size:.87em">'+
      (q.count?'只列你留下的样本。有限次读数能帮助猜想，不能用来证明极限。':'取几个负 h 和正 h，亲手记下割线，再看两侧。')+'</p>'+
      theoryHtml(q)+'</section>';
  }
  function render(host,opts){
    const q=model(opts);
    if(!host||typeof host.setAttribute!=='function')return q;
    const html=markup(q,opts?.interactiveReplay===true);
    if(cache.get(host)!==html){host.innerHTML=html;cache.set(host,html);}
    return q;
  }
  return Object.freeze({create,model,render});
});
