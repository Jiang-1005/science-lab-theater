'use strict';
const EXHIBITS = [
 {subject:'mathematics',section:'小学3–4年级 · 分数与长度',name:'一半有多长？',level:'lab',what:'用同一把刻度拼甲、乙两条分数条，能改整体长度和所用色条。',evidence:'分清单位 1；同一块 4 格从 8 格换到 12 格，实际长度不变，所占分数改变。',url:'../primary/fraction-lab.html'},
 {subject:'physics',section:'高中物理 · 运动定律',name:'加速度由净力还是质量决定',level:'lab',what:'改变净力、质量、起点或初速度，做两组共轴的虚拟小车记录。',evidence:'从速度图两点读斜率；到轨端保留入端速度，不外推碰撞。',url:'../motion/acceleration-lab.html'},
 {subject:'physics',section:'运动与相互作用',name:'斜面、碰撞、绳与弹簧',level:'lab',what:'换坡度、删骨牌、接弹簧；读运动如何改变。',evidence:'速度、离地高度、平动动能。',url:'../sandbox/index.html'},
 {subject:'physics',section:'运动与相互作用',name:'静摩擦从哪里变成滑动？',level:'demo',what:'同一箱体，对照 20° 和 35°。',evidence:'驱动力 vs 静摩擦上限；这里的静、动系数分开。',url:'../exhibits/incline.html?show=1'},
 {subject:'physics',section:'光学',name:'棱镜色散与屏上落点',level:'demo',what:'同一块棱镜和屏，只改变入射角。',evidence:'红紫落点间距、两面折射角。',url:'../exhibits/optics.html?show=1&cue=compare'},
 {subject:'physics',section:'光学',name:'透镜、反射、折射、遮挡',level:'lab',what:'自由布置光源、透镜、镜与屏，自行构造光路。',evidence:'同一模型的焦点、反射角和落点改变量。',url:'../optical/index.html'},
 {"subject":"physics","section":"初中物理 · 凸透镜成像","name":"凸透镜成像","level":"lab","what":"改变物距、焦距或物高，比较独立光具座上的成像。","evidence":"在同一模型中区分实像、虚像以及物距、像距和焦距。","url":"../optical/imaging.html","aliases":["凸透镜","成像","焦距","实像","虚像","物距","像距","光屏"]},
 {subject:'physics',section:'电学',name:'可改接线的低压直流电路',level:'lab',what:'重接电源、开关和电阻；区分断路、串联、并联。',evidence:'节点电压、支路电流、功率；不模拟真实设备安全。',url:'../circuits/index.html'},
 {subject:'physics',section:'运动与相互作用',name:'用测力计探究浮力',level:'lab',what:'升降悬挂的物块，或保持位置不变，只换液体。物块不触底，槽内液体不溢出。',evidence:'看液面和排液体积，用空气中的测力计读数减去液中静止时的读数，求浮力。',url:'../fluids/buoyancy-lab.html'},
 {subject:'physics',section:'运动与相互作用',name:'从液面量深度，再测压强',level:'lab',what:'改变水位、密度和探头朝向，比较两只同量程的表。',evidence:'同深不同方向、同底高不同液面；区分干探头、液面参考零与超量程。',url:'../fluids/pressure-lab.html'},
 {subject:'physics',section:'运动与相互作用',name:'液体流量',level:'gap',what:'静水压强与浮力不能替代液体流动。',evidence:'待补：单位时间内通过截面的液体体积。'},
 {subject:'physics',section:'初中物理 · 声现象',name:'声音：音调和振幅',level:'demo',what:'比较频率与相对振幅，也可切换同基频音色对照。',evidence:'同一时窗读周期、相对幅度或音色的波形差；不测分贝。',url:'../acoustics/sound-wave-lab.html',aliases:['声音','音调','响度','发声振动','频率','振膜','音色','谐波']},
 {subject:'physics',section:'波动光学',name:'一般波的传播与衍射',level:'gap',what:'已有双缝条纹的专用模型，尚不能自由搭建波的边界。',evidence:'待补：连续介质中的波前传播与不同障碍物的衍射。'},
 {subject:'physics',section:'高中物理 · 电磁感应',name:'磁铁停着，为什么不偏转？',level:'lab',what:'让虚拟磁铁靠近、移远或停在同一处，并可换磁极。',evidence:'把相对磁通链和感应读数分开；只比较方向和变化，不作伏安计量。',url:'../electromagnetism/induction-lab.html'},
 {subject:'physics',section:'初中物理 · 物态变化',name:'水的沸腾：为什么到沸点就不再升温？',level:'lab',what:'两杯水只改功率或气压，比较各自的升温曲线。',evidence:'看达到沸点的时间、温度平台和继续加热时的液态水量。',url:'../thermal/boiling-water-lab.html',aliases:['双杯沸腾','沸腾前后','水的沸腾','加热曲线','气压和沸点']},
 {subject:'physics',section:'电磁场',name:'定量磁场与感应电压',level:'gap',what:'现有电磁感应台比较趋势和相对读数，不校准实际电压。',evidence:'待补：磁场强度与感应电压的定量模型。'},
 {subject:'chemistry',section:'组成与结构',name:'分子构型与孤电子对',level:'demo',what:'两种分子并排同步转动，比较空间构型。',evidence:'典型键角、成键方向、孤电子对和电子域。',url:'../exhibits/molecules.html?show=1'},
 {subject:'chemistry',section:'组成与结构',name:'晶胞与共享计数',level:'demo',what:'把共享角、棱、面逐级拆开；数一个晶胞的份额。',evidence:'位点数×占比，以及结构的最简比例。',url:'../exhibits/crystals.html?show=1&cue=corner'},
 {subject:'chemistry',section:'初中化学 · 混合物分离',name:'过滤：滤液里的盐去哪了',level:'lab',what:'同一混合物、同一转移进度，只换虚拟滤纸孔径。',evidence:'对比滤纸留住的矿物和滤液质量；溶解盐不因改孔径而消失。',url:'../chemistry/filtration-lab.html',aliases:['过滤','滤液','筛孔','滤纸','固液分离']},
 {subject:'chemistry',section:'高中化学 · 电离平衡',name:'弱酸稀释：比例和浓度',level:'lab',what:'固定25°C与同一种虚拟酸，改初始浓度或体积倍数。',evidence:'比较电离比例、离子浓度和pH；纯水电离比例不适用，不提供配制步骤。',url:'../chemistry/weak-acid-lab.html'},
 {subject:'chemistry',section:'溶液与平衡',name:'稀溶液的酸碱平衡',level:'lab',what:'自由改进料和体积；比较稀释与组成变化。',evidence:'模型 pH、物种分布；不用于实物配制。',url:'../chemistry/index.html'},
 {subject:'chemistry',section:'化学变化',name:'气体出了秤盘，质量去哪了',level:'lab',what:'改变两种名义投料或气体离开称量边界的比例。两组用相同的反应。',evidence:'比较秤上、秤外 CO₂、总质量和元素账。',url:'../chemistry/mass-lab.html',aliases:['质量守恒定律']},
 {subject:'chemistry',section:'高中化学 · 化学反应快慢',name:'反应速率：先快的最后更多吗？',level:'lab',what:'只改一组虚拟反应的初始浓度或温度，再同刻比较。',evidence:'区分同一时刻的速率、已生成的产物量与理论上限。',url:'../chemistry/reaction-rate-lab.html',aliases:['化学反应速率','浓度对速率','温度对速率','反应快慢']},
 {subject:'chemistry',section:'高中化学 · 滴定与等当',name:'酸碱滴定：变色就正好中和吗？',level:'lab',what:'改变虚拟加入量，对照滴定管液面、瓶内颜色和 pH。',evidence:'在相近的加入量下分开判断等当、过量和指示剂变色。',url:'../chemistry/acid-base-titration-lab.html',aliases:['酸碱滴定','酸碱中和','指示剂','滴定管','等当点']},
 {subject:'chemistry',section:'高中化学 · 电化学',name:'锌铜原电池：只移开盐桥，电流还能持续吗？',level:'lab',what:'分别断开虚拟外导线和盐桥；还可以改变负载和浓度比。',evidence:'先看有没有持续电流，再分清理论电动势和负载模型读数。',url:'../chemistry/galvanic-cell-lab.html',aliases:['双液原电池','丹尼尔电池','锌铜电池','盐桥','原电池','电化学']},
 {subject:'chemistry',section:'化学变化',name:'沉淀与真实速率测量',level:'gap',what:'现有模型不是对真正反应的计时测量，也不模拟溶解度积。',evidence:'待补：沉淀条件、现场测速与实验误差。'},
 {subject:'chemistry',section:'电化学与有机',name:'真实电极过程与有机结构',level:'gap',what:'具体模型不等于电极反应或有机结构反应的开放求解。',evidence:'目标：电子守恒、电势、结构-性质对照。'},
 {subject:'chemistry',section:'探究与学科实践',name:'真实器材操作、安全与废物',level:'gap',what:'虚拟实验不能验证手法、误差、安全或废物处理能力。',evidence:'这类需要教师指导、实体操作和规范记录。'},
 {subject:'biology',section:'生物体的结构层次',name:'用显微镜观察植物细胞',level:'demo',what:'虚拟洋葱表皮，不是显微照片。可换物镜、调焦、移动标本台，练习找回同一个细胞。',evidence:'让目标居中，再比较换镜前后的视野直径与可见范围。不替代临时装片制作或实物操作。',url:'../biology/microscope-lab.html'},
 {"subject":"biology","section":"生物体的结构层次","name":"搭动植物细胞的结构模型","level":"lab","what":"选择洋葱内表皮、绿色叶肉或口腔上皮三种已有样本模型，放置模型部件并剖切观察。","evidence":"比较共同结构与植物示例差异；模型不是显微照片，不替代实物。","url":"../biology/cell-model.html","aliases":["植物细胞","动物细胞","洋葱","叶肉","口腔上皮","细胞结构"]},
 {"subject":"physics","section":"高中物理 · 机械振动","name":"单摆：摆长和周期","level":"demo","what":"保持摆球质量不变，只改一侧摆长。","evidence":"同向过门开始计时；小角度模型中，长摆完成 10 次用时更久。","url":"../motion/pendulum-period-lab.html","aliases":["单摆周期","摆球","同向计时","小角度摆动"]},
 {"subject":"primary-science","section":"5–6 年级 · 热传递","name":"热传导：热沿着材料传过去","level":"demo","what":"把两枚探夹移到距同一热端一样远的位置。","evidence":"读共同温标；默认铜轨在模拟中先到 35 °C。","url":"../thermal/heat-rail-lab.html","aliases":["小学科学","导热","铜和钢","导热材料","探夹","温度色标"]},
 {"subject":"biology","section":"初中 · 光合作用","name":"叶片遮光对照","level":"demo","what":"在同一片叶上，用遮片盖住 A 或 B。","evidence":"同叶、起点可比时，受光点可检出淀粉；不测光合作用速率。","url":"../biology/leaf-light-lab.html","aliases":["光照条件","绿叶在光下制造有机物","淀粉检出","遮光实验"]},
 {"subject":"physics","section":"高中 · 波动光学","name":"双缝干涉：数两道之间有多宽","level":"demo","what":"把 A、B 卡标对准屏上两道亮纹。","evidence":"默认跨三道亮纹有两个间隔；对准且数对才能估算波长。","url":"../optical/double-slit-lab.html","aliases":["亮纹间距","测量波长","双缝光具座","屏面毫米尺"]},
 {"subject":"physics","section":"高中 · 交流电","name":"变压器：绕几匝，差几伏？","level":"demo","what":"保留原线圈和输入设定，只把副线圈改成 200 匝。","evidence":"默认空载模型中，副线圈的读数从 3 V 变为 6 V。","url":"../electromagnetism/transformer-turns-lab.html","aliases":["变压器匝数","匝数比","原副线圈","交流有效值","空载"]},
 {"subject":"information","section":"高中信息技术 · AI 验证","name":"AI 可靠性：同分，谁更可靠？","level":"demo","what":"选甲或乙，再点「核对结果」。","evidence":"用虚构图签对照漏放和误拦；相同总分不代表错法相同。","url":"../information/ai-reliability-lab.html","aliases":["人工智能工具的可靠性验证","人工智能","AI审核","误拦","漏放","错误代价","信息技术"]},
 {"subject":"information","section":"初中信息科技 · 传感数据","name":"传感数据：最新读数是谁？","level":"demo","what":"重放「C → B → A → B」这组模拟送达。","evidence":"最后收到 B，最新采样仍是 C；重发不算新样本。","url":"../information/sensor-sample-lab.html","anchor":"sensor-sample","aliases":["传感器","采样时间","数据采集与传输","时间戳","晚到","重复到达","物联网"]},
 {"subject":"biology","section":"初中 · 心脏与血管","name":"血液循环：从心脏出发再回心脏","level":"demo","what":"沿模型追踪肺循环和体循环。","evidence":"肺动脉的血含氧较少，却仍是动脉，因为它把血送离心脏。","url":"../biology/circulation-lab.html","aliases":["肺循环","体循环","动脉与静脉","肺静脉","心脏剖面","瓣膜"]}
 ,{"subject":"mathematics","section":"小学5–6年级 · 圆的周长","name":"车轮滚一圈，走多远？","level":"demo","what":"换两个直径，各让圆轮沿尺滚满一周。","evidence":"看滚行距离除以直径是否相同；原地转满一圈并没有滚行，不能这样量周长。","url":"../primary/circle-roll-lab.html","aliases":["圆周率","直径","周长测量","圆轮滚动","无滑动","π"]}
 ,{"subject":"primary-science","section":"3–4年级 · 溶解快慢","name":"搅拌会让溶解更快吗？","level":"demo","what":"两杯初始条件相同，只换搅拌档。","evidence":"比较谁先溶解到 9 g；更快不等于最终能溶更多。","url":"../primary/stir-dissolve-lab.html","aliases":["溶解速度","搅拌对照","物质溶解快慢","溶解速率","同一时刻","不搅拌"]}
 ,{"subject":"primary-science","section":"3–4年级 · 阳光与影子","name":"一天中，影子怎么变？","level":"demo","what":"固定地点和杆高，只改模拟时刻。","evidence":"在同一刻度读影长和朝向；理想春分、秋分模型里，上午和下午的影子可以一样长，却不朝同一边。","url":"../primary/day-shadow-lab.html","aliases":["日影","杆影","影长","太阳高度"]}
 ,{"subject":"primary-science","section":"3–4年级 · 人体消化器官","name":"食物到哪里去了？","level":"demo","what":"沿模型跟着食物，从口腔、食管到胃，再到小肠和大肠。","evidence":"分清食物经过的路和帮忙消化的器官：食物团不进肝和胰。","url":"../primary/digestive-route-lab.html","aliases":["消化器官","食管","小肠","消化道","胃","食物路线"]}
 ,{"subject":"primary-science","section":"5–6年级 · 水蒸气凝结","name":"冷杯外的水珠从哪来？","level":"demo","what":"同室两只密封杯，换杯壁温度，再只改杯外空气湿度。","evidence":"水珠来自杯外空气；同一只冷杯换到较干的空气中，也不一定结新水珠。","url":"../primary/condensation-cup-lab.html","aliases":["露点","水珠","凝结","杯外水珠","冷杯","空气湿度","杯壁凝结"]}
 ,{"subject":"geography","section":"初中 · 地球自转与昼夜","name":"地球自转：同一时刻，哪边先到正午？","level":"demo","what":"只拨同一只参考钟，比较两地的太阳位置。","evidence":"用同一参考时刻对照两地昼夜和地方太阳时，不把太阳时当法定时区。","url":"../geography/earth-rotation-lab.html","aliases":["初中地理","地球自转","太阳正午","晨昏线"]}
 ,{"subject":"geography","section":"高中 · 天气系统","name":"冷锋：同样抬升，为什么不一定下同样的雨？","level":"demo","what":"保持抬升一样，只改两侧露点，对照地面图和剖面。","evidence":"比较空气能否达到近似饱和；模型不预报降雨量。","url":"../geography/cold-front-lab.html","aliases":["高中地理","冷锋过境","锋面","露点"]}
 ,{"subject":"technology","section":"高中 · 控制与反馈","name":"水位反馈：水位偏了，谁会自己补回来？","level":"demo","what":"让按时开泵和按水位反馈的两槽面对同一扰动。","evidence":"对照水位、传感读数、泵指令和实际进水；传感失效不是 0 cm。","url":"../technology/water-feedback-lab.html","aliases":["高中通用技术","液位控制","开环","闭环"]}
];
const labels={lab:'自由实验',demo:'可交互演示',gap:'尚未覆盖'},subjects={mathematics:'数学',physics:'物理',chemistry:'化学',biology:'生物学','primary-science':'小学科学',geography:'地理',information:'信息科技 / 信息技术',technology:'通用技术'};
const $=id=>document.getElementById(id), make=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
const counts=$('counts');
for(const [k,v] of Object.entries(labels)){const n=make('div');n.append(make('dt',v),make('dd',String(EXHIBITS.filter(x=>x.level===k).length)+' 项'));counts.append(n)}
const root=$('map-grid');const modules=EXHIBITS.map(x=>{
 const el=make('article');el.className='module';el.dataset.level=x.level;
 if(x.anchor){el.id=x.anchor;el.tabIndex=-1;}
 const tag=make('div');tag.className='m-tag';const pill=make('span',labels[x.level]);pill.className='status-label';tag.append(make('span',subjects[x.subject]+' · '+x.section),pill);
 const evidence=make('p');evidence.className='evidence';evidence.append(make('strong','怎么看：'),document.createTextNode(x.evidence));
 el.append(tag,make('h2',x.name),make('p',x.what),evidence);if(x.url){const a=make('a','打开实验');a.href=x.url;a.setAttribute('aria-label','打开实验：'+x.name);el.append(a)}root.append(el);return el
});
function apply(){
 const q=$('query').value.trim().toLowerCase(),s=$('subject').value,l=$('level').value;let c=0;
 for(let i=0;i<EXHIBITS.length;i++){const x=EXHIBITS[i],vis=(!s||x.subject===s)&&(!l||x.level===l)&&(!q||[x.name,x.section,x.what,x.evidence,...(x.aliases??[])].join(' ').toLowerCase().includes(q));modules[i].hidden=!vis;if(vis)c++}
 $('matches').textContent=c?'显示 '+c+' 项':'没有匹配项';
}
// Keep the teacher's finder selection on this browser-history entry only.
// A cold Back/reload can recreate the document without restoring its form values.
// A new tab/ordinary direct visit remains unfiltered; leave URL and map-return
// receipts untouched. If history storage is unavailable, normal search still works.
const filterIds=['query','subject','level'],historyKey='scienceMapViewV1';
const validFilters=v=>Array.isArray(v)&&v.length===3&&v.every(x=>typeof x==='string')&&
 (!v[1]||Object.hasOwn(subjects,v[1]))&&(!v[2]||Object.hasOwn(labels,v[2]));
try{
 const saved=history.state?.[historyKey];
 if(validFilters(saved))filterIds.forEach((id,i)=>{$(id).value=saved[i];});
}catch{}
function rememberFilters(){
 try{
  const values=filterIds.map(id=>$(id).value),existing=history.state;
  if(!validFilters(values)||(existing!==null&&Object.prototype.toString.call(existing)!=='[object Object]'))return;
  const prior=existing?.[historyKey];
  if(validFilters(prior)&&values.every((v,i)=>v===prior[i]))return;
  history.replaceState({...existing,[historyKey]:values},'');
 }catch{}
}
for(const id of filterIds)$(id).addEventListener('input',()=>{apply();rememberFilters();});apply();
