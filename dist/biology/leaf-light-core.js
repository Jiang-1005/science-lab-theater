(function expose(factory){
  'use strict';
  const core=factory();
  if(typeof module==='object'&&module.exports)module.exports=core;
  else globalThis.LeafLightCore=core;
})(function build(){
  'use strict';
  const freeze=Object.freeze;
  const DEFAULT_LIGHT=freeze({start:'matched',mode:'same',angle:0,offset:-.46,revealed:false});
  const LEAF_SAMPLES=freeze([freeze({id:'A',x:-.46,y:0}),freeze({id:'B',x:.46,y:0})]);
  const MASK_HALF_WIDTH=.19,EDGE_BUFFER=.04;
  const INNER=.15,OUTER=.23;
  // Deliberately conservative near a trigonometric threshold. Cardinal angles
  // use exact arithmetic for the whole comparison instead, no guard needed.
  const TRIG_ROUND_GUARD=3e-15;
  const MODEL=freeze({
    realTest:false,signalScale:'qualitative',lesson:'light-condition-only',
    matchedStart:'both-baselines-not-detected-in-virtual-model',compareSameLeaf:true
  });
  const LIMITS=freeze({angle:freeze([-180,180]),offset:freeze([-.69,.69])});
  const err=(field,code,message)=>freeze({ok:false,field,code,message});
  const plain=o=>{
    if(!o||typeof o!=='object'||Array.isArray(o))return false;
    const p=Object.getPrototypeOf(o);
    return p===null||Object.getPrototypeOf(p)===null;
  };
  const abs=n=>n<0n?-n:n;
  function rat(n,d=1n){
    let a=abs(n),b=d;
    while(b){const t=a%b;a=b;b=t;}
    return {n:n/a,d:d/a};
  }
  const sub=(a,b)=>rat(a.n*b.d-b.n*a.d,a.d*b.d);
  const compare=(a,b)=>{const d=a.n*b.d-b.n*a.d;return d<0n?-1:d>0n?1:0;};
  const number=a=>Number(a.n)/Number(a.d);
  const e15=rat(15n,100n),e23=rat(23n,100n),o69=rat(69n,100n),a180=rat(180n);
  const magnitude=q=>({n:abs(q.n),d:q.d});
  function decimal(q){
    const n=abs(q.n);let out=(q.n<0n?'-':'')+String(n/q.d),r=n%q.d;
    if(r){out+='.';while(r){r*=10n;out+=String(r/q.d);r%=q.d;}}
    return out;
  }
  function parse(raw){
    if(typeof raw!=='string'&&typeof raw!=='number')return null;
    if(typeof raw==='number'&&!Number.isFinite(raw))return null;
    const s=String(raw).trim();
    if(!s||s.length>72)return null;
    const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d{1,2}))?$/u.exec(s);
    if(!m)return null;
    const f=m[2]===undefined?m[4]:(m[3]||''), e=Number(m[5]||0);
    if(Math.abs(e)>40)return null;
    const n=BigInt((m[2]||'0')+f)*(m[1]==='-'?-1n:1n),scale=f.length-e;
    return scale>=0?rat(n,10n**BigInt(scale)):rat(n*10n**BigInt(-scale));
  }
  const clean=x=>x===0?0:x;
  function axes(a){
    const quarter=Math.round(number(a)/90),rest=sub(a,rat(BigInt(quarter)*90n));
    const [c,s]=[[1,0],[0,1],[-1,0],[0,-1]][(quarter%4+4)%4];
    if(rest.n===0n)return {cardinal:true,x:c,y:s};
    // The small exact offset from a cardinal angle is retained before converting
    // to radians; the normal is never clamped or moved for a student verdict.
    const d=number(rest)*Math.PI/180, C=Math.cos(d),S=Math.sin(d);
    return {cardinal:false,x:clean(c*C-s*S),y:clean(s*C+c*S)};
  }
  const evidenceMessages=freeze({
    edge:'至少一个取样点太靠遮光条边缘，不能把它判作明确遮光或受光。',
    'unknown-start':'起始信号未知，不能把末态归因为这次光照。',
    'different-leaves':'A、B 来自不同叶片。即使读数有差，也不是同叶的单条件对照。',
    'same-light':'A、B 光照条件相同，这次没有形成光照对照。',
    supports:'同一虚拟叶片起始信号可比，只改变光照。这组定性结果支持光照是该对照中的条件。',
    hidden:'调整遮光条，先判断 A、B 的光照条件，再查看模型信号。'
  });
  function evaluateLeaf(input={}){
    if(!plain(input))return err(null,'invalid-input','请提交一组虚拟叶片的观察设置。');
    const unknown=Reflect.ownKeys(input).find(k=>typeof k!=='string'||!Object.hasOwn(DEFAULT_LIGHT,k));
    if(unknown!==undefined)return err(String(unknown),'unknown-field','相机及其他条件不是此模型的可调量。');
    const raw={...DEFAULT_LIGHT,...input},a=parse(raw.angle),o=parse(raw.offset);
    if(raw.start!=='matched'&&raw.start!=='unknown')return err('start','invalid-start','选择已知可比或未知的起始信号。');
    if(raw.mode!=='same'&&raw.mode!=='different')return err('mode','invalid-mode','选择同一叶片或不同叶片。');
    if(!a||compare(magnitude(a),a180)>0)return err('angle','angle-range','遮光条方向必须在 −180° 至 +180°。');
    if(!o||compare(magnitude(o),o69)>0)return err('offset','offset-range','遮光条位置必须在 −0.69 至 +0.69。');
    if(typeof raw.revealed!=='boolean')return err('revealed','invalid-reveal','显色示意只在主动揭晓后出现。');
    const state=freeze({start:raw.start,mode:raw.mode,angle:number(a),offset:number(o),revealed:raw.revealed});
    const stateExact=freeze({...state,angle:decimal(a),offset:decimal(o)});
    const n=axes(a),normal=freeze({x:n.x,y:n.y}),tangent=freeze({x:clean(-n.y),y:n.x});
    const mask=freeze({normal,tangent,offset:state.offset,halfWidth:MASK_HALF_WIDTH,edgeBuffer:EDGE_BUFFER});
    const samples=freeze(LEAF_SAMPLES.map(p=>{
      const x=n.x*p.x+n.y*p.y;
      // Both stations are on y=0. Integer quarter-turn normals therefore let
      // exact raw-offset comparisons decide the inclusive .15/.23 guard band.
      const proj=n.cardinal?rat(BigInt(n.x*(p.id==='A'?-46:46)),100n):null;
      const exactDistance=proj?sub(proj,o):null,signedDistance=exactDistance?number(exactDistance):clean(x-state.offset);
      const d=Math.abs(signedDistance),tag=exactDistance?magnitude(exactDistance):null;
      const covered=tag?(compare(tag,e15)<0?true:compare(tag,e23)>0?false:null):
        d<INNER-TRIG_ROUND_GUARD?true:d>OUTER+TRIG_ROUND_GUARD?false:null;
      const signal=state.revealed?covered===null||state.start==='unknown'?'unknown':covered?'not-detected':'detected':'hidden';
      return freeze({...p,specimenId:state.mode==='same'?'leaf-1':'leaf-'+p.id,
        projection:clean(x),signedDistance,distanceToEdge:Math.abs(d-MASK_HALF_WIDTH),covered,signal});
    }));
    let conclusion,reason=null;
    if(!state.revealed)conclusion='hidden';
    else if(samples.some(s=>s.covered===null)){conclusion='uncontrolled';reason='edge';}
    else if(state.start==='unknown'){conclusion='uncontrolled';reason='unknown-start';}
    else if(state.mode==='different'){conclusion='uncontrolled';reason='different-leaves';}
    else if(samples[0].covered===samples[1].covered){conclusion='no-contrast';reason='same-light';}
    else conclusion='supports';
    return freeze({ok:true,state,stateExact,mask,samples,conclusion,reason,model:MODEL,message:evidenceMessages[reason??conclusion]});
  }
  return freeze({DEFAULT_LIGHT,LEAF_SAMPLES,MASK_HALF_WIDTH,EDGE_BUFFER,MODEL,LIMITS,evaluateLeaf});
});

