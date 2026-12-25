/* Virtual, steady classroom Zn / Cu comparison. No actual apparatus or chemistry operations. */
(function (root, factory) {
  if (typeof module === 'object' && module && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.GalvanicCellCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const freeze=Object.freeze, own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const defaults=freeze({zinc:.1,copper:.1,load:10,internal:1,bridge:true,wire:true});
  const limits=freeze({zinc:freeze([.01,1]),copper:freeze([.01,1]),load:freeze([1,30]),internal:freeze([.1,10])});
  // NIST CODATA 2022 SI constants; the cell's textbook E° is rounded.
  const constants=freeze({temperatureC:25,temperatureK:298.15,R:8.31446261815324,
    F:96485.33212331002,electronCount:2,standardEMF:1.10});
  const units=freeze({zinc:'模型 mol/L',copper:'模型 mol/L',load:'Ω',internal:'Ω',emf:'V',loadVoltage:'V',current:'A'});
  const electrodes=freeze({zinc:freeze({symbol:'Zn',pole:'negative',sign:'−',role:'anode',process:'oxidation'}),
    copper:freeze({symbol:'Cu',pole:'positive',sign:'+',role:'cathode',process:'reduction'})});
  const digits=Object.keys(limits),switches=['bridge','wire'];
  const names={zinc:'锌离子浓度',copper:'铜离子浓度',load:'负载电阻',internal:'模型内阻'};
  const pathsOpen=freeze({electrons:null,current:null,anions:null,cations:null});
  const directionsClosed=freeze({electrons:'zn-to-cu',current:'cu-to-zn',anions:'to-zn',cations:'to-cu'});
  const M=constants.R*constants.temperatureK/(constants.electronCount*constants.F);
  const abs=(n)=>n<0n?-n:n;
  const ten=(p)=>10n**BigInt(p);
  function rat(n,d=1n){
    if(n===0n)return {n:0n,d:1n};
    if(d<0n){n=-n;d=-d;}
    let a=abs(n),b=d;while(b)[a,b]=[b,a%b];
    return {n:n/a,d:d/a};
  }
  const add=(a,b)=>rat(a.n*b.d+b.n*a.d,a.d*b.d);
  const div=(a,b)=>rat(a.n*b.d,a.d*b.n);
  const cmp=(a,b)=>a.n*b.d-b.n*a.d;
  function number(raw){
    if(typeof raw!=='number'&&typeof raw!=='string')return null;
    const s=String(raw).trim();
    if(s.length>74)return null;
    const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d{1,2}))?$/i.exec(s);
    if(!m)return null;
    const a=m[2]||'0',b=m[3]||m[4]||'',ex=+(m[5]||0);
    if(a.length+b.length>65||Math.abs(ex)>60)return null;
    let n=BigInt(a+b)*(m[1]==='-'?-1n:1n),p=b.length-ex;
    while(p>0&&n%10n===0n){n/=10n;p--;}
    if(p>60)return null;
    return p>=0?rat(n,ten(p)):rat(n*ten(-p));
  }
  function exact({n,d}){
    if(d===1n)return String(n);
    let rest=d,twos=0,fives=0;
    while(rest%2n===0n){rest/=2n;twos++;}
    while(rest%5n===0n){rest/=5n;fives++;}
    if(rest!==1n)return n+'/'+d;
    const p=Math.max(twos,fives),s=String(abs(n)*ten(p)/d).padStart(p+1,'0');
    return (n<0n?'-':'')+s.slice(0,-p)+'.'+s.slice(-p);
  }
  function num(a){
    if(a.n===0n)return 0;
    const n=abs(a.n),p=22+String(a.d).length-String(n).length;
    const x=p>=0?n*ten(p):n,y=p>=0?a.d:a.d*ten(-p);
    return Number((a.n<0n?'-':'')+((x+y/2n)/y)+'e'+(-p));
  }
  const bounds=Object.fromEntries(digits.map(k=>[k,limits[k].map(number)]));
  const bad=(field,code,message)=>freeze({ok:false,field,code,message});
  function solve(input=defaults){
    if(input===null||typeof input!=='object'||Object.prototype.toString.call(input)!=='[object Object]')
      return bad('input','invalid-input','请填写这组虚拟电池条件。');
    for(const k of Object.keys(input))if(!digits.includes(k)&&!switches.includes(k))
      return bad(k,'unknown-param','这不是本虚拟模型的可调条件。');
    const params={},paramsExact={},values={};
    for(const k of digits){
      const x=number(own(input,k)?input[k]:defaults[k]);
      if(!x)return bad(k,'invalid-number','请输入有效的'+names[k]+'。');
      if(cmp(x,bounds[k][0])<0n||cmp(x,bounds[k][1])>0n)
        return bad(k,'out-of-range',names[k]+'须在 '+limits[k][0]+' 到 '+limits[k][1]+' '+units[k]+' 之间。');
      values[k]=x;params[k]=num(x);paramsExact[k]=exact(x);
    }
    for(const k of switches){
      const b=own(input,k)?input[k]:defaults[k];
      if(typeof b!=='boolean')return bad(k,'invalid-switch','请选择盐桥与外导线是否接通。');
      params[k]=b;paramsExact[k]=b;
    }
    // At fixed ideal activities, pure solids contribute unity to the
    // quotient. Compute the relative difference exactly before taking log1p.
    const Q=div(values.zinc,values.copper), quotient=num(Q);
    const diff=num(rat(Q.n-Q.d,Q.d));
    const logQ=diff===0?0:Math.abs(diff)<=.5?Math.log1p(diff):Math.log(quotient);
    const emfShift=logQ===0?0:-M*logQ;
    const emf=constants.standardEMF+emfShift;
    const conducting=params.wire&&params.bridge;
    const status=conducting?'conducting':!params.wire&&!params.bridge?'both-open':
      params.wire?'bridge-open':'wire-open';
    const totalResistance=num(add(values.load,values.internal));
    const current=conducting?emf/totalResistance:0;
    const loadVoltage=conducting?current*params.load:null;
    const internalDrop=conducting?current*params.internal:null;
    const readings=freeze({current:conducting?current:null,loadVoltage});
    return freeze({ok:true,params:freeze(params),paramsExact:freeze(paramsExact),constants,units,status,conducting,
      theory:freeze({emf,standardEMF:constants.standardEMF,emfShift,quotient,quotientExact:exact(Q),logQ}),
      emf,current,loadVoltage,readings,directions:conducting?directionsClosed:pathsOpen,electrodes,
      paths:freeze({bridge:params.bridge,wire:params.wire,complete:conducting}),
      resistance:freeze({load:params.load,internal:params.internal,total:totalResistance}),
      steady:freeze({current,loadVoltage,internalDrop,loadPower:conducting?current*loadVoltage:null,
        internalPower:conducting?current*internalDrop:null})});
  }
  return freeze({defaults,limits,constants,units,electrodes,solve});
});
