/* Two teaching geometries and a hypothetical vector exercise.
 * All display lengths use model units. Chemical arrows point δ+→δ−;
 * direction of the physical electric-dipole convention is opposite.
 * No measured dipoles, inter-molecular strength scale, or electron cloud.
 */
(function attach(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else if(typeof define==='function'&&define.amd)define([],factory);
  else root.MoleculePolarityCore=factory();
})(typeof globalThis==='object'?globalThis:this,function polarityFactory(){
  'use strict';
  const freeze=Object.freeze,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const defaults=freeze({mode:'water'});
  const hypotheticalDefaults=freeze({mode:'hypothetical',angle:120,aStrength:1,bStrength:1});
  const limits=freeze({angle:freeze([30,180]),aStrength:freeze([0,3]),bStrength:freeze([0,3])});
  const atomSpec=(name,symbol,charge)=>freeze({name,symbol,charge});
  const waterAtoms=freeze({
    center:atomSpec('氧','O','δ−'),a:atomSpec('氢','H','δ+'),b:atomSpec('氢','H','δ+')
  });
  const carbonAtoms=freeze({
    center:atomSpec('碳','C','δ+'),a:atomSpec('氧','O','δ−'),b:atomSpec('氧','O','δ−')
  });
  const modelAtoms=freeze({
    center:atomSpec('假想中心','X',null),a:atomSpec('假想端点 A','A',null),b:atomSpec('假想端点 B','B',null)
  });
  const specimens=freeze({
    water:freeze({name:'水',formula:'H₂O',angle:104.5,bondLengthAngstrom:.958,order:1,inward:true,atoms:waterAtoms,isImaginary:false}),
    co2:freeze({name:'二氧化碳',formula:'CO₂',angle:180,bondLengthAngstrom:1.162,order:2,inward:false,atoms:carbonAtoms,isImaginary:false}),
    hypothetical:freeze({name:'假想两键',formula:null,angle:null,bondLengthAngstrom:null,order:1,inward:false,atoms:modelAtoms,isImaginary:true})
  });
  const keys=Object.keys(limits),exactByParams=new WeakMap();
  const pattern=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/;
  const zero=freeze({n:0n,e:0}),origin=freeze([0,0,0]);
  const names={angle:'夹角',aStrength:'A 键箭头大小',bStrength:'B 键箭头大小'};
  const fail=(code,field,message)=>freeze({ok:false,code,field,message});

  function decimal(raw){
    if(typeof raw!=='number'&&typeof raw!=='string')return null;
    const text=String(raw).trim(),m=text.length<=96?pattern.exec(text):null;
    if(!m||!Number.isFinite(Number(text)))return null;
    const frac=m[3]??m[4]??'',power=Number(m[5]??0);
    if(Math.abs(power)>80)return null;
    let n=BigInt((m[2]??'0')+frac)*(m[1]==='-'?-1n:1n),e=power-frac.length;
    if(!n)return zero;
    while(n%10n===0n){n/=10n;e++;}
    return e < -80 ? null : {n,e};
  }
  const value=q=>q.n?Number(String(q.n)+'e'+q.e):0;
  function add(a,b){
    const e=Math.min(a.e,b.e);
    return {n:a.n*10n**BigInt(a.e-e)+b.n*10n**BigInt(b.e-e),e};
  }
  const sub=(a,b)=>add(a,{n:-b.n,e:b.e});
  const base=decimal(180),one=decimal(1);
  const bounds=Object.fromEntries(keys.map(k=>[k,limits[k].map(decimal)]));
  const squash=x=>x===0?0:x;
  const vec=(x,y,z=0)=>freeze([squash(x),squash(y),squash(z)]);
  const scaled=(q,f)=>vec(q[0]*f,q[1]*f,q[2]*f);

  function validate(input={}){
    if(!input||typeof input!=='object'||Array.isArray(input))
      return fail('invalid-parameters','params','请先选择要观察的构型。');
    if(exactByParams.has(input))return freeze({ok:true,params:input});
    for(const k of Object.keys(input))if(k!=='mode'&&!own(limits,k))
      return fail('unknown-parameter',k,'这个参数不在两键模型里。');
    const mode=own(input,'mode')?input.mode:defaults.mode;
    if(typeof mode!=='string'||!own(specimens,mode))
      return fail('invalid-mode','mode','请选择水、二氧化碳或假想两键。');
    const specimen=specimens[mode],exact={};
    if(!specimen.isImaginary){
      for(const k of keys)if(own(input,k))
        return fail('locked-specimen',k,'真实教材构型只读。要改夹角或箭头大小，请切到假想两键。');
      exact.angle=decimal(specimen.angle);exact.aStrength=one;exact.bStrength=one;
    }else for(const k of keys){
      const q=decimal(own(input,k)?input[k]:hypotheticalDefaults[k]),[lo,hi]=bounds[k];
      if(!q)return fail('invalid-number',k,`请输入${names[k]}的有效数字。`);
      if(sub(q,lo).n<0n||sub(q,hi).n>0n)
        return fail('out-of-range',k,`${names[k]}须在 ${limits[k][0]} 到 ${limits[k][1]} 之间。`);
      exact[k]=q;
    }
    const params=freeze({mode,...Object.fromEntries(keys.map(k=>[k,value(exact[k])]))});
    exactByParams.set(params,exact);
    return freeze({ok:true,params});
  }

  function solve(input){
    const check=validate(input);if(!check.ok)return check;
    const {params}=check,z=exactByParams.get(params),specimen=specimens[params.mode];
    const gap=sub(base,z.angle),halfGap=value(gap)*Math.PI/360;
    // cos(angle/2)=sin((180°−angle)/2), retaining a tiny nonzero horizontal
    // component near 180° and returning *exactly* zero at a straight line.
    const x=Math.sin(halfGap),y=Math.cos(halfGap),aAxis=vec(x,y),bAxis=vec(x,-y);
    const atoms=freeze({
      center:freeze({id:'center',...specimen.atoms.center,position:origin}),
      a:freeze({id:'a',...specimen.atoms.a,position:aAxis}),
      b:freeze({id:'b',...specimen.atoms.b,position:bAxis})
    });
    const sign=specimen.inward?-1:1;
    const bonds=freeze([['a',aAxis,params.aStrength],['b',bAxis,params.bStrength]].map(([id,axis,magnitude])=>{
      const from=specimen.inward?id:'center',to=specimen.inward?'center':id;
      const direction=magnitude===0?null:scaled(axis,sign);
      return freeze({id,from:'center',to:id,order:specimen.order,length:1,axis,
        polarity:freeze({from,to,origin:atoms[from].position,direction,
          magnitude,vector:direction?scaled(direction,magnitude):origin,draw:direction!==null})});
    }));
    const sum=add(z.aStrength,z.bStrength),delta=sub(z.aStrength,z.bStrength);
    // Closed form of the same two arrows, avoiding loss of a tiny difference
    // by subtracting two individually rounded B/A components.
    const vx=sign*value(sum)*x,vy=sign*value(delta)*y,vector=vec(vx,vy);
    const isZero=sum.n===0n||gap.n===0n&&delta.n===0n;
    const magnitude=isZero?0:Math.hypot(vx,vy);
    const direction=isZero?null:vec(vx/magnitude,vy/magnitude);
    const resultant=freeze({vector,magnitude,direction,physicalDirection:direction?scaled(direction,-1):null,
      isZero,hasDirection:direction!==null});
    return freeze({ok:true,params,atoms,bonds,resultant,convention:'chemical',
      geometry:freeze({plane:'xy',angle:params.angle,straight:gap.n===0n,unit:'normalized',
        bondLengthAngstrom:specimen.bondLengthAngstrom})});
  }
  // Compare validated decimals before Number conversion. A value just above
  // 30° can share its Float but must not occupy the slider's true Home stop.
  function isAtMinimumAngle(params){
    const angle=exactByParams.get(params)?.angle;
    return angle!==undefined&&sub(angle,bounds.angle[0]).n===0n;
  }
  return freeze({defaults,hypotheticalDefaults,limits,specimens,validate,solve,isAtMinimumAngle});
});
