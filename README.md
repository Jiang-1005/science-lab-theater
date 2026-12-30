<p align="center">
  <img src="docs/images/hero-zh.png" alt="科学实验剧场的科学教具主题主视觉" width="100%">
</p>

<h1 align="center">科学实验剧场</h1>

<p align="center"><strong>把抽象知识变成可以操作、观察和讨论的实验。</strong></p>
<p align="center">
  <a href="https://science-lab-theater-jc.jiangcj05.chatgpt.site/">在线体验</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#实验图鉴">实验图鉴</a> ·
  <a href="README.en.md">English</a>
</p>

---

科学实验剧场是面向 K12 课堂的浏览器三维虚拟教具项目。老师可以进入科学广场，找到对应学科和年级的实验，直接操作模型、调节参数、观察现象并比较数据；学生既能看见规律，也能提出自己的问题。

**不需要账号、不依赖外部 API 或 CDN。** 下载完整源码，在本地静态服务中即可运行。

> 本次（2026-12-30）更新的是已在独立预览接受浏览器回归验收的 v83 稳定运行源码（原快照 816 个文件，公开运行版仅保留实际入口引用；移除 8 个未使用的旧 bundle，共 808 个文件）。公开在线演示现为 v706；本仓库本轮同步稳定教具源码，但自由力学 sandbox 目录保持既有公开版本，不纳入本次更新。实验读数来自数学或几何模型，不是实物仪器测量。尚未完成同版本浏览器验收的 12 月 30 日新候选不纳入本次稳定版。

## 实验图鉴

<p align="center">
  <img src="docs/images/optics.png" width="48%" alt="凸透镜光具座：物屏、凸透镜、光屏与标尺">
  <img src="docs/images/circuits.png" width="48%" alt="直流电路：串联和并联原始预设">
</p>

<p align="center">
  <img src="docs/images/microscope.png" width="48%" alt="显微镜：目镜、物镜、载物台与调节旋钮">
  <img src="docs/images/crystal.png" width="48%" alt="氯化钠晶胞：两类离子的空间排布">
</p>

以上为 602 公开源码模型的软件渲染配图，并非浏览器截图或实物照片。

### 自由实验与实体细节

选择同尺寸的不同物标、互换摆球和车轮，或直接放大光路工坊中真实指向的器材。这样的操作保留原有科学模型，把更多控制交给老师，而不是增加界面按钮。

<p align="center">
  <img src="docs/images/cube-paper-before.png" width="48%" alt="原立方体展开图背面纸张缺角与选框折缝重叠">
  <img src="docs/images/cube-paper-after.png" width="48%" alt="改进后完整纸面与独立选框">
</p>

<p align="center">
  <img src="docs/images/leaf-guard-finish-comparison.png" width="91%" alt="叶片保卫细胞同视角材质对比，左旧右新">
</p>

<p align="center">
  <img src="docs/images/filter-gauge-rear-before.png" width="40%" alt="原过滤试规背面空白">
  <img src="docs/images/filter-gauge-rear-after.png" width="40%" alt="真实背面铭牌显示批次及粒孔直径">
</p>

以上三组为同一原始模型、相机与数据的软件离屏前后对照，用于说明纸面、曲面和铭刻质感的改进；并非实际浏览器截图或物理实验记录。

### 馆内真实模型演进：从账本示意到可见供料

<p align="center">
  <img src="docs/images/filtration-hall-before-795.png" width="48%" alt="原馆内过滤台未显示杯到漏斗的供料路径">
  <img src="docs/images/filtration-hall-feed-795.png" width="48%" alt="同一过滤台原位增加开放虚拟供料路径">
</p>

左为旧模型，右为 795 源码中的同一原台；同一机位的软件深度渲染，并非浏览器截图。路径仅示意原模型供料，未增加物料或真实泵控计算。

更多教具覆盖物理、化学、生物、数学、小学科学、地理、信息科技及通用技术。进入 [在线剧场](https://science-lab-theater-jc.jiangcj05.chatgpt.site/) 或本地科学广场，按学科、年级和知识点寻找适合课堂的实验。

### 三分钟试教：光屏接不到像，就一定是虚像吗？

保持焦距 **6 cm**，依次选择物距 **12、7、4 cm**。先让学生预测，再移动光屏。

- 12 cm：把光屏移至距透镜 12 cm，接到倒立、等大的实像。
- 7 cm：仍形成实像，但像距 42 cm，超过了光屏距透镜最远 24 cm 的可移动范围。
- 4 cm：成正立虚像，光屏无法接住它。

结论：**接不到像，不等于没有实像。** 启动本地服务后打开 `http://localhost:8000/optical/imaging.html`。

## 核心体验

- **同场景探索**：从科学广场走进实验馆，就地操作真实三维模型，而不是只看静态插图。
- **变量可调**：在已支持的教具中修改物距、质量、摩擦、温度、角度等科学参数，观察实时变化。
- **模型数据可比较**：部分实验可保留原始采样、比较 A/B 条件、读取图表与记录；不同教具会明确自己的模型边界。
- **教师优先**：教具负责演示，老师负责引导。支持独立实验页、投屏和教师跟做卡，减少不必要的界面干扰。
- **离线可运行**：本地保存渲染与物理依赖，适合在网络不稳定的教学环境中使用。

### 历史代表改进 · 961

- **正方体展开折痕**：原五条相连折边在实体内外双面可辨，七条合拢裁边不误标，原折叠几何不变。
- **消化器官表面**：修复肝、胰原UV缝两侧法线断层，保持真实器官原形状与教学操作。
- **凸透镜光具座**：三台滑车新增真实 U 形包轨导向座，原行程、光路和刻度不动，可直接拖动实体。
- **地球自转球面**：去除北极材质刺线，原地理陆海边界、南极、地方时和光照不变。
- **种子观察归属**：既有A/B卡依当前实体投影确定上下或左右，原数据与种子盘不变。
- **倒扣杯深度尺**：普通正面保留原杯主体与相邻真实刻度，解决宽屏裁字及窄屏卡片遮挡。
- **月相仪太阳球面**：修复极点材质放射拉伸，原色自然、原光照与月相读数不变。
- **质量守恒计量尺**：增大原实体数字刻度墨迹，保留刻线和极小量程的精确原数。
- **植物细胞液泡**：独立样本的液泡曲面细化为原两倍，真实剖面空腔闭合，原细胞器和数据不变。
- **三棱镜行程尺**：可近看原实体滑尺，保留真实刻度、光路、拖动和原机位返回。
- **一次函数有向差值**：保留原点位与斜率，在差值线段加真实方向箭头，正负变化更直观。
- **摩擦力示意**：拉力与滑动摩擦力按同一牛顿比例绘制，避免不等力看成等力或箭头超出画面。

更多历史改进和详细技术配图见 [历次教具改进索引](docs/release-notes-through-752.zh.md) 与 [更新记录](CHANGELOG.md)。课堂实践可直接参考 [56 个中英双语教师跟做案例](docs/teacher-cards/README.md) 或 [三分钟试教案例](docs/classroom-demos.md)。

## 快速开始

**需要：** Python 3、支持 WebGL 的现代浏览器。无需安装 npm 依赖。

```bash
git clone https://github.com/Jiang-1005/science-lab-theater.git
cd science-lab-theater
python3 -m http.server 8000 --directory dist
```

Windows 可将 `python3` 换成 `py -3`。

打开以下本地入口：

- `http://localhost:8000/walk/index.html` — 科学广场
- `http://localhost:8000/` — 剧场首页
- `http://localhost:8000/plaza/index.html` — 学科与年级实验目录
- `http://localhost:8000/learning/routes.html` — 知识与实验
- `http://localhost:8000/exhibits/teacher-cards.html` — 教师跟做卡

建议将 `dist/` 作为 HTTP 服务根目录。部分独立实验页可直接打开 HTML，但整个广场包含根路径导航，不能直接假定运行于 GitHub Pages 仓库子路径；如需部署到子路径，请适配路由。

## 项目结构

```text
science-lab-theater/
├── dist/
│   ├── walk/          # 科学广场、馆内模型和交互
│   ├── plaza/         # 学科与年级实验目录
│   ├── learning/      # 知识点和学习路径
│   ├── exhibits/      # 独立专题教具与教师资料
│   ├── motion/        # 力学与运动
│   ├── optical/       # 光学
│   ├── circuits/      # 电路
│   ├── fluids/        # 流体
│   ├── thermal/       # 热学
│   ├── chemistry/     # 化学
│   ├── biology/       # 生物
│   └── ...            # 其他学科与本地资源
├── scripts/           # 可复跑的链接、语法与模型检查
├── docs/              # 项目说明与视觉资料
├── CHANGELOG.md
└── THIRD_PARTY_NOTICES.md
```

使用浏览器原生 HTML、CSS、JavaScript、Three.js 与 Rapier。馆内广场共用原场景和渲染器；各实验使用专属模型与交互模块。保留完整本地依赖和原第三方许可证。

## 教学与质量

当前目录包含 **69 个互动入口、6 个引导入口**，不是 75 个已经完成真机验收的实验。此前为教师培训单独整理的 37 件独立教具，是另外一个受控交付包；本仓库是完整科学剧场源码。按教材和课堂目标选取实验，课前在实际设备预演。请勿输入学生身份信息。

运行公开版自检：

```bash
python3 scripts/check-links.py
node scripts/check.mjs
```

961 源码自检覆盖 773 个静态文件的 HTTP 字节回读、1,336 个本地引用、550 个 JS/CJS 和 5 段内联脚本；5 组模型与 10 组兼容性检查通过。**受控源码模型检查不等同于真实 Chrome/GPU、手机、物理实验或真实课堂效果的全面验收。**

另提供 [GitHub Actions 浏览器验收配置](.github/workflows/browser-smoke.yml)：公有源码、只读权限、非部署步骤；按确切提交在 GitHub 托管 Chromium 的宽屏和窄屏模拟下执行凸透镜及浮力课堂用例；另设 37 个独立教具的双尺寸冷启动/可见画布检查，保存截图、JSON 和失败追踪。冷启动不等同每个教具的完整交互验收。

**已验证的公开源码快照 982：** [托管 Chromium 实测回执](https://github.com/Jiang-1005/science-lab-theater/actions/runs/51980654340)（390×844 / 1280×900 模拟视口）37 个独立教具共 74/74 次冷启动检查通过；独立凸透镜的三种成像条件、浮力台两组实际测量及记录双宽通过。测试提交仅修改验收脚本与工作流，实验运行源码与 982 一致。此回执不是 GPT.site、物理手机、硬件 GPU 或离线教师包验收。


## 参与改进

欢迎提供实际复现步骤、课堂使用反馈和改进建议。

- 科学公式、量纲、模型有效区间与记录契约优先。
- 不使用凭据、学生或企业资料、私有审计日志、备份和未经许可的素材。
- 提交前运行公开自检；新增依赖注明来源、版本与许可证。
- 重要交互需要真实可复现的正反测试，把软件模型验证与实机、实物测量分开记录。

公开源码持续更新，只合入实际通过质量与公开审计的改进。新功能开发、在线站点部署与教师离线包是独立版本。

## 许可

第三方软件按各自许可证提供，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

仓库公开可见并不表示已经选定项目级开源许可证。本项目原创部分尚未指定通用开源许可，使用和再分发范围以权利人明确授予为准。
