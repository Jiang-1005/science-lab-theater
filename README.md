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

> 在线演示和 GitHub 源码独立迭代。目前在线演示为 v705，仓库的运行源码为 626 公开审计快照。虚拟实验读数来自数学或几何模型，不是实物仪器测量。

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

### 教具最近改进 · 626

- **生物 · 显微镜**：原场景内可近观 X/Y 实体移片旋钮，以 10 μm 为档移动标本；回原操作位保留标本与记录，目镜仍须满足原记录条件。
- **物理 · 浮力**：页面中断后以最后一次已呈现的浸没深度和读数为准，须重新显示有效画面才可新记。
- **化学 · 滴定**：连续指针输入不再误开阀门或误暂停正在进行的实验。
- **物理 · 自由摩擦**：实验记录保存老师实际看到的力与速度采样区间，不再领先画面。
- **小学科学 · 搅拌**：直接比较两杯首次溶到 9 g 的 0.1 秒模拟滑条刻度；未达与回退会明确显示。

<p align="center"><img src="docs/images/microscope-stage-close-view.png" width="82%" alt="同一台原三维显微镜操作位与近观的软件渲染、旋钮投影宽度对照"></p>

具体变更与验证范围见 [更新日志](CHANGELOG.md)。另有 [12 个中英双语教师跟做案例（按学科）](docs/teacher-cards/README.md) 和 [三分钟试教案例](docs/classroom-demos.md)。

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

617 运行源码公开审计覆盖 766 个静态文件的 HTTP 字节回读、1,313 个本地引用、544 个 JS/CJS 及 5 段内联脚本、5 组独立模型检查与 10 组兼容性检查。双缝、原电池、叶光、摩擦及其原目录、电路、质量守恒和冷锋同行共 24 次 345px / 1280px 受控场景回归。**这些检查不等同于真实 Chrome/GPU、手机、物理实验或真实课堂效果的全面验收。**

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
