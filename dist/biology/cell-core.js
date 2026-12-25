/* Two explicitly typical plant-cell teaching models, not microscope images.
 * Placing parts is a hypothesis. The model does not claim a structure was
 * observed in any actual sample and does not describe every plant cell.
 */
(function attach(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([], factory);
  else root.CellCore = factory();
})(typeof globalThis === 'object' ? globalThis : this, function cellFactory() {
  'use strict';
  const freeze = Object.freeze, own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const record = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const row = (id,name,role) => freeze({id,name,role});
  const parts = freeze({
    wall:row('wall','细胞壁','位于细胞膜外侧，起支持和保护作用。'),
    membrane:row('membrane','细胞膜','包围细胞质，参与控制物质进出；植物细胞中位于细胞壁内侧；分层示意不等于显微镜下必能分辨。'),
    cytoplasm:row('cytoplasm','细胞质','细胞核之外、细胞膜以内的细胞内容。'),
    nucleus:row('nucleus','细胞核','含有遗传物质；本模型只表示它属于典型结构。'),
    vacuole:row('vacuole','液泡','内有细胞液；此处示意成熟植物细胞中的大液泡。'),
    chloroplast:row('chloroplast','叶绿体','发生光合作用的细胞结构；此处是绿色叶肉示例的特征。')
  });
  const order = freeze(Object.keys(parts));
  const common = freeze(order.filter(x => x !== 'chloroplast'));
  const specimens = freeze({
    onion:freeze({
      id:'onion',name:'典型洋葱鳞片叶内表皮',required:common,
      note:'本例是典型的洋葱鳞片叶内表皮模型，不配叶绿体；不代表洋葱的其他组织或所有表皮细胞。'
    }),
    cheek:freeze({id:'cheek',name:'人的口腔上皮细胞',required:freeze(['membrane','cytoplasm','nucleus']),
      note:'只表示本课可比较的三种结构，不等于动物细胞只有三种结构。本例没有细胞壁、叶绿体或植物型中央大液泡。'}),
    leaf:freeze({
      id:'leaf',name:'典型绿色叶肉细胞',required:order,
      note:'本例是典型的绿色叶肉细胞模型，含叶绿体；不代表植物的每种组织或每个细胞。'
    })
  });
  const defaults=freeze({sample:'onion',slice:0,labels:false});
  const meta=new WeakSet();
  const blank=freeze([]);
  const isSample=s=>typeof s==='string'&&own(specimens,s);
  const isPart=id=>typeof id==='string'&&own(parts,id);
  const fail=(state,code,message)=>freeze({ok:false,state,code,message});
  const ok=state=>freeze({ok:true,state});
  const invalid=()=>fail(null,'invalid-state','请先打开植物细胞模型。');

  function snapshot(sample,placements,slice,labels) {
    const state=freeze({sample,placed:placements[sample],placements,slice,labels});
    meta.add(state);
    return state;
  }

  function initial(options={}) {
    if (!record(options)||Object.keys(options).some(key=>key!=='sample'))
      throw Object.assign(new RangeError('初始参数只接受要拼装的样本。'),{code:'invalid-options'});
    const sample=own(options,'sample')?options.sample:defaults.sample;
    if (!isSample(sample))
      throw Object.assign(new RangeError('请选择列出的模式样本。'),{code:'invalid-sample'});
    return snapshot(sample,freeze(sample==='cheek'?{onion:blank,leaf:blank,cheek:blank}:{onion:blank,leaf:blank}),defaults.slice,defaults.labels);
  }

  function selectSample(state,sample) {
    if (!meta.has(state)) return invalid();
    if (!isSample(sample)) return fail(state,'invalid-sample','请选择列出的模式样本。');
    if (state.sample===sample) return ok(state);
    const p=sample==='cheek'&&!own(state.placements,'cheek')?freeze({...state.placements,cheek:blank}):state.placements;
    return ok(snapshot(sample,p,state.slice,state.labels));
  }

  function changePart(state,id,isPutting) {
    if (!meta.has(state)) return invalid();
    if (!isPart(id)) return fail(state,'invalid-part','这个零件不属于当前的植物细胞模型。');
    if(isPutting&&state.sample==='cheek'&&!specimens.cheek.required.includes(id))
      return fail(state,'not-in-cheek',id==='vacuole'?'本例没有植物型中央大液泡。':'人的口腔上皮细胞没有'+parts[id].name+'。');
    const exists=state.placed.includes(id);
    if (exists===isPutting) return ok(state);
    const placed=freeze(isPutting?[...state.placed,id]:state.placed.filter(x=>x!==id));
    const placements=freeze({...state.placements,[state.sample]:placed});
    return ok(snapshot(state.sample,placements,state.slice,state.labels));
  }
  const put=(state,id)=>changePart(state,id,true);
  const remove=(state,id)=>changePart(state,id,false);

  function parseSlice(raw) {
    if (typeof raw==='string') {
      const text=raw.trim();
      if (text.length>80) return null;
      const m=/^([+-]?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(text);
      if(!m) return null;
      const ints=(m[2]??'0').replace(/^0+(?=\d)/,''), frac=m[3]??m[4]??'';
      const nonzeroFraction=/[1-9]/.test(frac);
      // Test the actual decimal boundary before any Float64 rounding.
      if ((m[1]==='-'&&(ints!=='0'||nonzeroFraction))||ints.length>3||
          (ints.length===3&&(ints>'100'||(ints==='100'&&nonzeroFraction)))) return null;
      raw=Number(text);
    }
    return Number.isFinite(raw)&&raw>=0&&raw<=100 ? (raw===0?0:raw) : null;
  }

  function configureView(state,patch) {
    if (!meta.has(state)) return invalid();
    if (!record(patch)||Object.keys(patch).some(key=>!['slice','labels'].includes(key)))
      return fail(state,'invalid-view','视图设置只包括示意剖开程度和结构标签。');
    const slice=own(patch,'slice')?parseSlice(patch.slice):state.slice;
    const labels=own(patch,'labels')?patch.labels:state.labels;
    if (slice===null) return fail(state,'invalid-slice','示意剖开程度须在 0 到 100 之间。');
    if (typeof labels!=='boolean') return fail(state,'invalid-labels','请选择显示或隐藏标签。');
    if (slice===state.slice&&labels===state.labels) return ok(state);
    return ok(snapshot(state.sample,state.placements,slice,labels));
  }

  function assess(state,sample=state?.sample) {
    if (!meta.has(state)) return invalid();
    if (!isSample(sample)) return fail(state,'invalid-sample','请选择要检查的模式样本。');
    const expected=specimens[sample].required,placed=state.placements[sample]||blank;
    const present=freeze(expected.filter(id=>placed.includes(id)));
    const missing=freeze(expected.filter(id=>!placed.includes(id)));
    const unexpected=freeze(order.filter(id=>placed.includes(id)&&!expected.includes(id)));
    return freeze({ok:true,sample,complete:missing.length===0&&unexpected.length===0,
      expected,placed,present,missing,unexpected});
  }

  return freeze({specimens,parts,defaults,initial,selectSample,put,remove,configureView,assess});
});
