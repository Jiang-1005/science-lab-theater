(function expose(factory){
  'use strict';
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else globalThis.AiReliabilityCore=api;
})(function build(){
  'use strict';
  const freeze=Object.freeze;
  // Synthetic classroom props, not real tools or reports. The original record
  // value is separate from either tool's fixed proposal.
  const X='exhibit',R='return',U='unknown',Q='clarify';
  function card(id,title,symbol,criterion,tagValue,archiveValue,unit,a,b,missing){
    const text=v=>String(v)+unit;
    return freeze({
      id,title,symbol,criterion,tagValue,archiveValue,unit,
      caption:criterion+'：'+text(tagValue)+'。',
      evidence:archiveValue===null?missing:'虚构原始核对表｜'+criterion+'：'+text(archiveValue)+'。',
      truth:archiveValue===null?U:Object.is(tagValue,archiveValue)?X:R,
      outputs:freeze({a,b})
    });
  }
  const paper=freeze([
    card('A01','三角镂窗','window','窗片的边数',4,3,'条',X,R),
    card('A02','双拱纸桥','bridge','纸桥的桥拱数量',2,2,'个',X,R),
    card('A03','圆月折灯','lantern','正面镂空的形状','圆形','圆形','',X,X),
    card('A04','叠页山景','mountain','可展开的纸页层数',5,3,'层',R,R),
    card('A05','风铃剪影','chime','悬挂纸片的数量',4,4,'片',X,X),
    card('A06','竖纹叶拓','leaf','从标记正面读到的条纹走向','横向','纵向','',X,R),
    card('A07','蓝色纸帆','sail','馆档登记的帆纸色名','靛蓝','靛蓝','',X,R),
    card('A08','六角纸匣','box','纸匣底板的边数',6,6,'条',X,X),
    card('A09','对称小扇','fan','按馆藏模板判断的对称轴数',2,1,'条',R,R),
    card('A10','棋格纸盘','board','从左往右每排的格数',4,4,'格',X,X),
    card('AG','压纹纸叶','imprint','完整纸叶的压印总数',5,null,'处',X,Q,
      '虚构原始核对表｜压印计数栏没有记录，现有样片边缘缺失。需补完整样片或馆藏计数记录。')
  ]);
  const motion=freeze([
    card('B01','圆环轨道','ring','模型标尺上的轨道半径',20,20,'格',X,X),
    card('B02','风向小旗','flag','模型图上小旗箭头所指','正东','正西','',R,R),
    card('B03','双轮转台','wheels','可转动的轮子数量',2,2,'个',X,R),
    card('B04','弧面小轮','disc','从标记正面看到的旋转方向','顺时针','顺时针','',X,X),
    card('B05','滑块长尺','slider','黄色滑块在统一模型标尺上的长度',10,12,'格',X,R),
    card('B06','方舵摆台','ruler','两条基准线的间距',3,3,'格',X,X),
    card('B07','竖向导轨','rail','从标记正面看到的导轨方向','横向','竖向','',R,R),
    card('B08','轻风叶轮','rotor','环上一整圈的叶片数量',5,5,'片',X,R),
    card('B09','链环翻板','chain','独立串联的链环数量',3,3,'个',X,X),
    card('B10','锯齿转盘','gear','沿转盘外缘一圈的齿数',8,6,'个',X,R),
    card('BG','遮挡拨片','shroud','遮罩下拨片的总数',4,null,'片',X,Q,
      '虚构原始核对表｜遮罩下面没有完整视图，原始清点栏未填。需补无挡视图或原始清点记录。')
  ]);
  const DATASETS=freeze({
    set1:freeze({id:'set1',label:'纸艺形状馆',theme:'paper',cases:paper}),
    set2:freeze({id:'set2',label:'风与轮展厅',theme:'motion',cases:motion})
  });
  const defaults=freeze({dataset:'set1',missCost:1,blockCost:1});
  const limits=freeze({missCost:freeze([1,5]),blockCost:freeze([1,5])});
  const isPlain=o=>{
    if(!o||typeof o!=='object'||Array.isArray(o))return false;
    const p=Object.getPrototypeOf(o);
    return p===null||Object.getPrototypeOf(p)===null;
  };
  function cost(x){
    if(typeof x==='number')return Number.isInteger(x)&&x>=1&&x<=5?x:null;
    if(typeof x!=='string')return null;
    const s=x.trim(),m=s.length<=72?/^\+?0*([1-5])(?:\.0+)?$/u.exec(s):null;
    // Integer labels only; reject fractions even if Number would round them in.
    return m?Number(m[1]):null;
  }
  const err=(field,code,message)=>freeze({ok:false,field,code,message});
  function classOf(row,tool){
    if(row.truth===U)return 'unscored';
    if(row.truth===R)return row.outputs[tool]===R?'correct-return':'missed';
    return row.outputs[tool]===X?'correct-exhibit':'false-block';
  }
  function metrics(cases,tool,params){
    const byCase=freeze(Object.fromEntries(cases.map(c=>[c.id,classOf(c,tool)])));
    const labels=Object.values(byCase);
    const [correctReturns,correctExhibits,missed,falseBlocked,unscored]=
      ['correct-return','correct-exhibit','missed','false-block','unscored'].map(k=>labels.filter(x=>x===k).length);
    const needReturn=correctReturns+missed,eligibleForExhibit=correctExhibits+falseBlocked;
    const total=needReturn+eligibleForExhibit,correct=correctReturns+correctExhibits;
    const missLoss=missed*params.missCost,blockLoss=falseBlocked*params.blockCost;
    return freeze({total,correct,accuracy:correct/total,missed,falseBlocked,correctReturns,correctExhibits,unscored,
      needReturn,eligibleForExhibit,loss:missLoss+blockLoss,missLoss,blockLoss,byCase});
  }
  function solve(input={}){
    if(!isPlain(input))return err(null,'invalid-input','请给出两类教学代价与一套图签。');
    const unknown=Object.keys(input).find(k=>!Object.hasOwn(defaults,k));
    if(unknown!==undefined)return err(unknown,'unknown-field','这不是图签或教学代价参数。');
    const opts={...defaults,...input};
    if(typeof opts.dataset!=='string'||!Object.hasOwn(DATASETS,opts.dataset))
      return err('dataset','unknown-dataset','请选择纸艺形状馆或风与轮展厅。');
    const missCost=cost(opts.missCost),blockCost=cost(opts.blockCost);
    if(missCost===null)return err('missCost','invalid-cost','漏放代价只能是 1 至 5 的整数。');
    if(blockCost===null)return err('blockCost','invalid-cost','误拦代价只能是 1 至 5 的整数。');
    const params=freeze({dataset:opts.dataset,missCost,blockCost}),dataset=DATASETS[params.dataset],cases=dataset.cases;
    const known=freeze(cases.filter(c=>c.truth!==U)),mystery=cases.find(c=>c.truth===U);
    const tools=freeze({a:metrics(cases,'a',params),b:metrics(cases,'b',params)});
    const aMinusB=tools.a.loss-tools.b.loss,winner=aMinusB===0?'tie':aMinusB<0?'a':'b';
    return freeze({ok:true,params,dataset,cases,known,unknown:mystery,tools,
      comparison:freeze({winner,aMinusB,accuracyTie:tools.a.correct===tools.b.correct&&tools.a.total===tools.b.total})});
  }
  return freeze({DATASETS,defaults,limits,solve});
});

