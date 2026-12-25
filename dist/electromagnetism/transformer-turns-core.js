(function expose(factory){
  'use strict';
  const core=factory();
  if(typeof module==='object'&&module.exports)module.exports=core;
  else globalThis.TransformerTurnsCore=core;
})(function build(){
  'use strict';
  const freeze=Object.freeze;
  const turnOptions=freeze([100,150,200,250,300,350,400]), voltageOptions=freeze([2,4,6]);
  const limits=freeze({n1:turnOptions,n2:turnOptions,u1:voltageOptions,powered:freeze([true,false])});
  const defaults=freeze({n1:200,n2:100,u1:6,powered:true});
  const model=freeze({kind:'ideal-ac-no-load',readings:'rms',turnsPerIllustratedGroup:25,physicalDevice:false});
  const scienceKeys=freeze(['n1','n2','u1','powered']);
  const snapshots=new WeakSet();
  const rationals=new WeakMap();
  const plain=o=>{
    if(!o||typeof o!=='object'||Array.isArray(o))return false;
    const p=Object.getPrototypeOf(o);
    return p===null||Object.getPrototypeOf(p)===null;
  };
  function unsignedInteger(x){
    if(typeof x==='number')return Number.isSafeInteger(x)&&x>=0?x:null;
    if(typeof x!=='string')return null;
    const s=x.trim(),m=s.length<=48?/^\+?([0-9]+)(?:\.0+)?$/u.exec(s):null;
    if(!m)return null;
    const number=Number(m[1]);
    return Number.isSafeInteger(number)?number:null;
  }
  function gcd(a,b){for(a=Math.abs(a);b;){const r=a%b;a=b;b=r;}return a;}
  function rational(n,d=1){
    const g=gcd(n,d),numerator=n===0?0:n/g,denominator=d/g;
    return {numerator,denominator,number:numerator/denominator,
      exact:denominator===1?String(numerator):numerator+'/'+denominator};
  }
  const err=(field,code,message)=>freeze({ok:false,field,code,message});

  function solve(input){
    if(!plain(input))return err(null,'invalid-input','请一起提交原匝数、副匝数、交流有效值设定和开关状态。');
    const alien=Reflect.ownKeys(input).find(k=>typeof k!=='string'||!Object.hasOwn(defaults,k));
    if(alien!==undefined)return err(String(alien),'unknown-field','该项不是低压空载模型的可调参数。');
    const missing=scienceKeys.find(k=>!Object.hasOwn(input,k));
    if(missing)return err(missing,'missing-field','四项设定必须齐全，不能靠上次的仪表读数补值。');
    const n1=unsignedInteger(input.n1),n2=unsignedInteger(input.n2),u1=unsignedInteger(input.u1),powered=input.powered;
    if(!turnOptions.includes(n1))return err('n1','turn-range','原线圈可选 100 至 400 匝，步长 50 匝。');
    if(!turnOptions.includes(n2))return err('n2','turn-range','副线圈可选 100 至 400 匝，步长 50 匝。');
    if(!voltageOptions.includes(u1))return err('u1','voltage-range','模型仅接受 2、4 或 6 V 交流有效值设定。');
    if(typeof powered!=='boolean')return err('powered','invalid-switch','开关必须明确为通电或断电。');
    const params=freeze({n1,n2,u1,powered}),ratio=rational(n2,n1),
      primary=rational(powered?u1:0),secondary=powered?rational(u1*n2,n1):rational(0);
    const turns=freeze({ratio:ratio.number,ratioExact:ratio.exact,
      primaryGroups:n1/model.turnsPerIllustratedGroup,secondaryGroups:n2/model.turnsPerIllustratedGroup,groupSize:model.turnsPerIllustratedGroup});
    const q=freeze({ok:true,params,model,turns,primaryRms:primary.number,secondaryRms:secondary.number,
      primaryRmsExact:primary.exact,secondaryRmsExact:secondary.exact,voltageEvidence:powered});
    snapshots.add(q);rationals.set(q,secondary);
    return q;
  }
  const initial=()=>solve(defaults);
  function capture(q){
    if(!snapshots.has(q))return err('snapshot','invalid-snapshot','只能记录当前教具实际求出的快照。');
    return freeze({ok:true,record:q,eligibleForTurnsEvidence:q.voltageEvidence});
  }
  function compare(reference,current){
    if(!snapshots.has(reference)||!snapshots.has(current))
      return err('snapshot','invalid-snapshot','请先保存有效对照，再拿当前读数比较。');
    const changed=freeze(scienceKeys.filter(k=>reference.params[k]!==current.params[k]));
    const variable=changed.length===1?changed[0]:null,on=reference.voltageEvidence&&current.voltageEvidence;
    const kind=!on?'unpowered':changed.length===0?'unchanged':changed.length>1?'multiple':variable==='u1'?'voltage':'turns';
    const relation=kind==='turns'?(variable==='n2'?'direct':'inverse'):kind==='voltage'?'source-scaled':null;
    const [a,b]=[rationals.get(reference),rationals.get(current)];
    const d=rational(b.numerator*a.denominator-a.numerator*b.denominator,b.denominator*a.denominator);
    const explanations={
      unpowered:'至少一次未通电。零读数只说明供电状态，不是匝数关系的证据。',
      unchanged:'没有改控制量，不能用来验证匝数变化的影响。',
      multiple:'同时改变了不止一个变量。要验证匝数关系，请只改变一个线圈的匝数。',
      voltage:'这组只改变了原侧有效值设定，可观察输入电压的影响，不能当作匝数对照。',
      turns:variable==='n1'?'保持原侧有效值和副匝数不变，只改变原匝数：理想空载的副侧电压与原匝数成反比。':
        '保持原侧有效值和原匝数不变，只改变副匝数：理想空载的副侧电压与副匝数成正比。'
    };
    return freeze({ok:true,kind,changed,variable,relation,eligibleForTurnsEvidence:kind==='turns',reference,current,
      secondaryDelta:d.number,secondaryDeltaExact:d.exact,message:explanations[kind]});
  }
  return freeze({defaults,limits,model,solve,initial,capture,compare});
});

