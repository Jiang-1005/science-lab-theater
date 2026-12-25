/* Exact controls and observation state around the existing 25 °C virtual AcetateLab. */
(function(root,create){
  if(typeof module==='object'&&module&&module.exports){
    // Local distribution: the exact shared solver is in this directory.
    module.exports=create(require('./engine.js'));
  }else root.AcetateFreeCore=create(root.AcetateLab);
})(typeof globalThis==='object'?globalThis:this,function(E){
  'use strict';
  if(!E||typeof E.solve!=='function'||E.PKA!==4.76||E.KW!==1e-14)throw new Error('AcetateFreeCore needs the fixed 25 °C AcetateLab.');
  const freeze=Object.freeze,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const plain=o=>o!==null&&typeof o==='object'&&Object.prototype.toString.call(o)==='[object Object]';
  const capacityMl=500,temperatureC=25,neutralPH=7,neutralH=1e-7;
  const FIELDS=freeze({acidV:freeze([0,200]),acidC:freeze([0,.1]),saltV:freeze([0,200]),saltC:freeze([0,.1]),waterV:freeze([0,400])});
  const keys=Object.keys(FIELDS), stock=freeze(keys.filter(k=>k!=='waterV'));
  const names={acidV:'乙酸输入体积',acidC:'乙酸输入浓度',saltV:'乙酸钠输入体积',saltC:'乙酸钠输入浓度',waterV:'额外加水量'};
  const defaults=freeze({acidV:80,acidC:.05,saltV:80,saltC:.05,waterV:0});
  const presets=freeze({buffer:defaults,weak:freeze({...defaults,acidV:160,saltV:0}),salt:freeze({...defaults,acidV:0,saltV:160}),
    water:freeze({...defaults,acidV:0,saltV:0,waterV:160}),empty:freeze({...defaults,acidV:0,saltV:0})});
  const P=60,pow=n=>10n**BigInt(n),Q=pow(P),Q2=Q*Q;
  const live=new WeakMap(),err=(field,code,message)=>freeze({ok:false,field,code,message});
  const abs=x=>x<0n?-x:x,sign=x=>x<0n?-1:x>0n?1:0,min=(x,y)=>x<y?x:y;

  function parse(raw){
    if((typeof raw!=='number'&&typeof raw!=='string')||(typeof raw==='number'&&!Number.isFinite(raw)))return null;
    const t=String(raw);if(t.length>96)return null;
    const m=/^([+-])?(\d+(?:\.\d*)?|\.\d+)(?:e([+-]?\d{1,2}))?$/i.exec(t.trim());
    if(!m)return null;
    const [int,frac='']=m[2].split('.'),e=Number(m[3]||0);
    if(int.length+frac.length>72||Math.abs(e)>P)return null;
    let n=BigInt(int+frac),shift=frac.length-e;
    if(!n)return 0n;
    while(shift>0&&n%10n===0n){n/=10n;shift--;}
    if(shift>P)return null;
    return (m[1]==='-'?-n:n)*pow(P-shift);
  }
  function text(n,places=P){
    const full=String(abs(n)).padStart(places+1,'0'),decimal=full.slice(-places).replace(/0+$/,'');
    return (n<0n?'-':'')+full.slice(0,-places)+(decimal?'.'+decimal:'');
  }
  const bounds=Object.fromEntries(keys.map(k=>[k,FIELDS[k].map(parse)])),cap=BigInt(capacityMl)*Q;

  function input(raw){
    if(!plain(raw))return err('params','invalid-input','请填写一组虚拟酸碱平衡参数。');
    for(const k of Object.keys(raw))if(!keys.includes(k))return err('params','unknown-field','含本模型不支持的参数；温度固定25 °C。');
    const integers={},params={},paramsExact={};
    for(const k of keys){
      const value=parse(own(raw,k)?raw[k]:defaults[k]),unit=k.endsWith('C')?'mol/L':'mL';
      if(value===null)return err(k,'invalid-number',names[k]+'须为有效十进制数（最多60位小数）。');
      if(value<bounds[k][0]||value>bounds[k][1])return err(k,'out-of-range',names[k]+'须介于 '+FIELDS[k][0]+' 与 '+FIELDS[k][1]+' '+unit+' 之间（含端点）。');
      integers[k]=value;paramsExact[k]=text(value);params[k]=Number(paramsExact[k]);
    }
    const volume=integers.acidV+integers.saltV+integers.waterV;
    if(volume>cap)return freeze({...err('volume','capacity','三项体积相加超过 500 mL 杯刻度；没有应用这组参数。'),fields:freeze(['acidV','saltV','waterV'])});
    return {ok:true,integers,params:freeze(params),paramsExact:freeze(paramsExact),volume};
  }

  function neutralSide(acid,salt){
    if(!acid)return salt?1:0;
    if(!salt)return -1;
    // At H=10^-7, sign is sign(n_salt/n_acid − 10^(7−4.76)).
    // 7−4.76 = 56/25; raise both positive arguments to the 25th power
    // instead of comparing two nearly equal floating concentrations.
    return sign(salt**25n-acid**25n*10n**56n);
  }

  function solve(raw=defaults){
    const q=input(raw);
    if(!q.ok)return q;
    const {integers,params,paramsExact,volume}=q;
    const acid=integers.acidV*integers.acidC,salt=integers.saltV*integers.saltC,total=acid+salt;
    const acidMmolExact=text(acid,2*P),saltMmolExact=text(salt,2*P),totalMmolExact=text(total,2*P);
    const acidMmol=Number(acidMmolExact),saltMmol=Number(saltMmolExact),totalMmol=Number(totalMmolExact);
    const inventory=freeze({acidMmol,saltMmol,totalMmol,sodiumMmol:saltMmol,acidMmolExact,saltMmolExact,totalMmolExact,sodiumMmolExact:saltMmolExact});
    const volumeExact=text(volume),v=Number(volumeExact);
    const maxWater=min(bounds.waterV[1],cap-integers.acidV-integers.saltV),maxWaterExact=text(maxWater);
    const remainingWater=maxWater-integers.waterV, waterRemainingExact=text(remainingWater);
    const common={ok:true,params,paramsExact,v,volumeExact,volumeFraction:v/capacityMl,
      acidMol:acidMmol/1000,saltMol:saltMmol/1000,inventory,capacityMl,temperatureC,neutralPH,neutralH,
      maxWaterMl:Number(maxWaterExact),maxWaterExact,waterRemainingMl:Number(waterRemainingExact),waterRemainingExact};
    let result;
    if(!volume){
      result=freeze({...common,status:'empty',reason:'empty',hasLiquid:false,pH:null,H:null,OH:null,A:null,HA:null,Na:null,Ct:null,
        fracA:null,fracHA:null,residual:null,massResidual:null,neutrality:null,nearNeutral:false,pHResolution:'none',pHOffsetFromNeutral:null});
    }else{
      // All concentration and charge equations are invariant under scaling
      // every input volume together. Keep their ratio, keep all true amount
      // and capacity outputs above, and fit the old engine's validated UI domain.
      const factor=keys.some(k=>k.endsWith('V')&&params[k]>E.FIELDS[k][1])?.25:1;
      const physical=E.solve({...params,acidV:params.acidV*factor,saltV:params.saltV*factor,waterV:params.waterV*factor});
      if(!physical.ok)return err('params','equilibrium-unresolved','当前平衡计算未得到可靠结果，保留上组。');
      const side=neutralSide(acid,salt);
      const neutrality=side<0?'acidic':side>0?'basic':'neutral';
      const offset=physical.pH-neutralPH,nearNeutral=side!==0&&Math.abs(offset)<.005;
      const unresolved=side!==0&&(Math.abs(offset)<=1e-13||Math.sign(offset)!==side);
      const pHResolution=unresolved?'below-resolution':nearNeutral?'near-neutral':'resolved';
      const pureWater=!total;
      result=freeze({...physical,...common,...(pureWater?{pH:neutralPH,H:neutralH,OH:neutralH,residual:0,massResidual:0}:{}),
        status:pureWater?'pure-water':'solution',hasLiquid:true,neutrality,nearNeutral,pHResolution,
        pHOffsetFromNeutral:unresolved?null:side===0?0:offset});
    }
    live.set(result,{integers,volume,acid,salt,total,maxWater,remainingWater});
    return result;
  }

  function commit(previous,patch){
    if(!live.has(previous))return freeze({...err('params','invalid-previous','没有可保留的有效状态。'),solution:null});
    if(!plain(patch))return freeze({...err('params','invalid-input','请填写一组虚拟酸碱平衡参数。'),solution:previous});
    const next=solve({...previous.paramsExact,...patch});
    return next.ok?freeze({ok:true,solution:next}):freeze({...next,solution:previous});
  }

  function addWater(previous,amount){
    const setup=live.get(previous);
    if(!setup)return freeze({...err('params','invalid-previous','没有可保留的有效状态。'),solution:null});
    const addition=parse(amount);
    if(addition===null||addition<=0n)return freeze({...err('waterV','invalid-amount','每次实际加水量须为正的十进制数。'),solution:previous});
    // No partial dose here. A smaller explicit amount can still be proposed by the UI.
    return commit(previous,{waterV:text(setup.integers.waterV+addition)});
  }

  function compare(previous,current){
    const a=live.get(previous),b=live.get(current);
    if(!a||!b)return err('params','invalid-comparison','请选择两个已应用的虚拟状态。');
    const changedFields=freeze(keys.filter(k=>a.integers[k]!==b.integers[k]));
    const sameStocks=stock.every(k=>a.integers[k]===b.integers[k]);
    const waterDeltaUnits=b.integers.waterV-a.integers.waterV,waterDeltaExact=text(waterDeltaUnits);
    const have=a.volume!==0n&&b.volume!==0n;
    const kind=!have?'no-reading':!changedFields.length?'unchanged':!sameStocks?'inputs-changed':waterDeltaUnits>0n?'dilution':'reverse-water';
    const pureDilution=kind==='dilution';
    const sameEquilibrium=have&&a.acid*b.volume===b.acid*a.volume&&a.salt*b.volume===b.salt*a.volume;
    const concentrationNumerator=have?b.total*a.volume-a.total*b.volume:0n;
    const concentrationDelta=have?Number(concentrationNumerator)/Number(a.volume*b.volume*Q):null;
    const totalMmolDeltaExact=text(b.total-a.total,2*P);
    let pHDelta=null,pHTrend=null,pHDeltaResolution='none';
    if(have){
      if(sameEquilibrium){pHDelta=0;pHTrend='same';pHDeltaResolution='exact-zero';}
      else{
        const observed=current.pH-previous.pH;
        const category={acidic:-1,neutral:0,basic:1};
        // Uniform dilution in this closed ideal system shifts toward neutrality,
        // even if the difference is smaller than the display can resolve.
        const expected=sameStocks&&waterDeltaUnits?
          -category[previous.neutrality]*sign(waterDeltaUnits):Math.sign(category[current.neutrality]-category[previous.neutrality]);
        const resolve=Math.abs(observed)>1e-13&&(!expected||Math.sign(observed)===expected);
        pHDelta=resolve?observed:null;
        pHTrend=(resolve?Math.sign(observed):expected)>0?'up':(resolve?Math.sign(observed):expected)<0?'down':'undetermined';
        pHDeltaResolution=resolve?'resolved':'below-resolution';
      }
    }
    return freeze({ok:true,kind,pureDilution,sameStocks,changedFields,sameEquilibrium,
      waterDeltaMl:Number(waterDeltaExact),waterDeltaExact,concentrationDelta,
      totalMmolDelta:Number(totalMmolDeltaExact),totalMmolDeltaExact,pHDelta,pHTrend,pHDeltaResolution});
  }

  function series(solution,count=61){
    const current=live.get(solution);
    if(!current)return err('params','invalid-solution','请选择一组已应用的虚拟参数。');
    if(!Number.isInteger(count)||count<2||count>121)return err('count','invalid-count','采样点数须在2至121之间。');
    const stops=new Set([current.integers.waterV]),steps=BigInt(count-1);
    for(let j=0n;j<=steps;j++)stops.add(current.maxWater*j/steps);
    const points=[];
    for(const water of [...stops].sort((a,b)=>sign(a-b))){
      const waterExact=text(water),selected=water===current.integers.waterV;
      const q=selected?solution:solve({...solution.paramsExact,waterV:waterExact});
      if(!q.ok)return q;
      points.push(freeze({waterMl:Number(waterExact),waterExact,pH:q.pH,pHResolution:q.pHResolution,status:q.status,current:selected,solution:q}));
    }
    return freeze({ok:true,points:freeze(points),maxWaterMl:solution.maxWaterMl,maxWaterExact:solution.maxWaterExact});
  }
  return freeze({defaults,presets,limits:FIELDS,FIELDS,capacityMl,temperatureC,neutralPH,neutralH,PKA:E.PKA,KA:E.KA,KW:E.KW,solve,commit,addWater,compare,series});
});
