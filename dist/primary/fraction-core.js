/* 一半有多长：整数格共同标尺，格数是长度，分数依当前单位“1”。
 * Overlap is an observable counterexample, not an invalid move. Only two
 * equal, non-overlapping pieces that cover every cell count as halving.
 */
(function attach(root,factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([],factory);
  else root.FractionCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function fractionFactory() {
  'use strict';
  const freeze=Object.freeze, defaults=freeze({a:8,b:12});
  const limits=freeze({whole:freeze([2,16]),piece:freeze([1,16])});
  const rails=freeze(['a','b']), positions=freeze(['a','b','bank']);
  const names={a:'A',b:'B'};
  const owns=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const record=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
  const idText=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(x);
  const meta=new WeakMap();
  const seed=freeze([
    freeze({id:'a1',length:4,track:'bank',start:null}),freeze({id:'a2',length:4,track:'bank',start:null}),
    freeze({id:'b1',length:6,track:'bank',start:null}),freeze({id:'b2',length:6,track:'bank',start:null})
  ]);
  const failure=(state,code,message)=>freeze({ok:false,state,code,message});
  const success=(state,id)=>freeze(id===undefined?{ok:true,state}:{ok:true,state,id});

  function integer(raw) {
    if (typeof raw==='string') {
      const text=raw.trim();
      if (text.length>48||!/^[-+]?\d+(?:\.0+)?$/.test(text)) return null;
      raw=Number(text);
    }
    return Number.isSafeInteger(raw)?(raw===0?0:raw):null;
  }
  function inclusive(raw,[min,max]) {
    const n=integer(raw);
    return n===null||n<min||n>max?null:n;
  }
  function site(track,start,length,whole) {
    if (!positions.includes(track)) return {code:'invalid-track',message:'请选择 A、B 整体或材料仓。'};
    if (track==='bank') {
      if (start!==undefined&&start!==null&&integer(start)!==0)
        return {code:'invalid-start',message:'材料仓没有刻度位置。'};
      return {track,start:null};
    }
    const x=integer(start);
    if (x===null) return {code:'invalid-start',message:'请把色条左端放在整数格线上。'};
    if (x<0||x+length>whole[track])
      return {code:'out-of-track',message:`这条色条放不进 ${names[track]} 整体的这个位置，原位置不变。`};
    return {track,start:x};
  }
  function snapshot(a,b,pieces,next) {
    const state=freeze({a,b,pieces:freeze(pieces)});
    meta.set(state,next);
    return state;
  }
  function initialError(code,message) {
    throw Object.assign(new RangeError(message),{code});
  }
  function initial(options={}) {
    if (!record(options)) initialError('invalid-options','请填写分数条初始参数。');
    if (Object.keys(options).some(k=>!['a','b','pieces'].includes(k)))
      initialError('invalid-options','初始参数只接受两个整体的长度和色条。');
    const a=inclusive(owns(options,'a')?options.a:defaults.a,limits.whole);
    const b=inclusive(owns(options,'b')?options.b:defaults.b,limits.whole);
    if (a===null||b===null) initialError('invalid-whole','每个整体须是 2 至 16 的整数格。');
    if (!owns(options,'pieces')) return snapshot(a,b,[...seed],1);
    if (!Array.isArray(options.pieces)) initialError('invalid-pieces','色条需要按列表提供。');
    const used=new Set(), pieces=[];
    for (const p of options.pieces) {
      if (!record(p)||!idText(p.id)||used.has(p.id))
        initialError('invalid-piece','色条编号缺失、无效或重复。');
      const length=inclusive(p.length,limits.piece);
      if (length===null) initialError('invalid-length','色条长度须是 1 至 16 的整数格。');
      const where=site(owns(p,'track')?p.track:'bank',p.start,length,{a,b});
      if (where.code) initialError(where.code,where.message);
      used.add(p.id);
      pieces.push(freeze({id:p.id,length,track:where.track,start:where.start}));
    }
    return snapshot(a,b,pieces,1);
  }

  const invalidState=()=>failure(null,'invalid-state','请先打开分数条实验台。');

  function configure(state,patch) {
    if (!meta.has(state)) return invalidState();
    if (!record(patch)||Object.keys(patch).some(k=>!rails.includes(k)))
      return failure(state,'invalid-config','请选择要改的 A 或 B 整体长度。');
    const a=owns(patch,'a')?inclusive(patch.a,limits.whole):state.a;
    const b=owns(patch,'b')?inclusive(patch.b,limits.whole):state.b;
    if (a===null||b===null) return failure(state,'invalid-whole','每个整体须是 2 至 16 的整数格。');
    if (a===state.a&&b===state.b) return success(state);
    const short=state.pieces.find(p=>p.track!=='bank'&&p.start+p.length>(p.track==='a'?a:b));
    if (short) return failure(state,'shrink-out-of-track',
      `改短后 ${names[short.track]} 整体装不下原来的色条。请先移条；原整体和位置没有改变。`);
    return success(snapshot(a,b,state.pieces,meta.get(state)));
  }

  function add(state,length) {
    if (!meta.has(state)) return invalidState();
    const n=inclusive(length,limits.piece);
    if (n===null) return failure(state,'invalid-length','色条长度须是 1 至 16 的整数格。');
    let next=meta.get(state);
    const used=new Set(state.pieces.map(p=>p.id));
    while (used.has('p'+next)) next++;
    const id='p'+next;
    const p=freeze({id,length:n,track:'bank',start:null});
    return success(snapshot(state.a,state.b,[...state.pieces,p],next+1),id);
  }

  function move(state,id,track,start) {
    if (!meta.has(state)) return invalidState();
    const old=state.pieces.find(p=>p.id===id);
    if (!old) return failure(state,'piece-not-found','没有找到这条色条。');
    const where=site(track,start,old.length,state);
    if (where.code) return failure(state,where.code,where.message);
    if (old.track===where.track&&old.start===where.start) return success(state);
    const next=freeze({...old,track:where.track,start:where.start});
    return success(snapshot(state.a,state.b,state.pieces.map(p=>p===old?next:p),meta.get(state)));
  }

  // Exchange one real strip in place. Validation happens before allocating
  // the new piece identity or publishing any change to the original board.
  function replace(state,id,length) {
    if (!meta.has(state)) return invalidState();
    const old=state.pieces.find(p=>p.id===id);
    if (!old) return failure(state,'piece-not-found','没有找到这条色条。');
    const n=inclusive(length,limits.piece);
    if (n===null) return failure(state,'invalid-length','色条长度须是 1 至 16 的整数格。');
    if (n===old.length) return success(state,id);
    const where=site(old.track,old.start,n,state);
    if (where.code) return failure(state,where.code,where.message);
    const used=new Set(state.pieces.map(p=>p.id));
    let next=meta.get(state);
    while (used.has('p'+next)) next++;
    const freshId='p'+next;
    const p=freeze({id:freshId,length:n,track:where.track,start:where.start});
    return success(snapshot(state.a,state.b,state.pieces.map(v=>v===old?p:v),next+1),freshId);
  }

  function remove(state,id) {
    if (!meta.has(state)) return invalidState();
    const remaining=state.pieces.filter(p=>p.id!==id);
    if (remaining.length===state.pieces.length) return failure(state,'piece-not-found','没有找到这条色条。');
    return success(snapshot(state.a,state.b,remaining,meta.get(state)));
  }

  function gcd(a,b) { while (b) [a,b]=[b,a%b]; return a; }
  function inspect(state,track) {
    const whole=state[track], occupancy=Array(whole).fill(0);
    const unitWhole=freeze({track,length:whole});
    const pieces=state.pieces.filter(p=>p.track===track).map(p=>{
      for (let x=p.start; x<p.start+p.length; x++) occupancy[x]++;
      const d=gcd(p.length,whole);
      return freeze({...p,fraction:freeze({numerator:p.length/d,denominator:whole/d,
        rawNumerator:p.length,rawDenominator:whole,unitWhole})});
    });
    const count=pieces.length, overlap=occupancy.filter(n=>n>1).length;
    const empty=occupancy.filter(n=>n===0).length, covered=whole-empty;
    const issues=[];
    if (!count) issues.push('empty');
    else {
      if (overlap) issues.push('overlap');
      if (empty) issues.push('gap');
      if (count!==2) issues.push('count');
      else if (pieces[0].length!==pieces[1].length) issues.push('unequal');
    }
    return freeze({whole,count,occupancy:freeze(occupancy),covered,overlap,empty,
      through:issues.length===0,issues:freeze(issues),pieces:freeze(pieces)});
  }

  function analyse(state) {
    if (!meta.has(state)) return invalidState();
    const bank=state.pieces.filter(p=>p.track==='bank').map(p=>freeze({...p,fraction:null}));
    return freeze({ok:true,tracks:freeze({a:inspect(state,'a'),b:inspect(state,'b')}),bank:freeze(bank)});
  }

  return freeze({defaults,limits,initial,configure,add,move,replace,remove,analyse});
});
