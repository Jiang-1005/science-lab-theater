# 科学实验剧场 · Science Experiment Theater

以真实可操作的三维虚拟教具辅助 K12 课堂讲解。老师选择学科、年级或知识点，进入同一科学广场的实验场景，调整模型中的参数、观察变化并比较记录。独立实验页也可按教学需要打开。

A browser-based K–12 science teaching environment with interactive 3D apparatus, editable model parameters, virtual observations, and independent experiment pages. The apparatus is the focus; the teacher supplies the explanation.

[公开演示 / Public demo](https://science-lab-theater-jc.jiangcj05.chatgpt.site/) 当前线上为 v705，与本仓源码快照（602）属于不同发布序列，尚未同步；本仓源码不代表已经部署到该站。

## 运行 / Run

无需安装 npm 依赖，也不需要账号、API 密钥或 CDN。完整保留 `dist/` 目录。使用 Python 3 启动静态服务：

```sh
python3 -m http.server 8000 --directory dist
```

Windows 上如使用 Python 启动器，可将 `python3` 换成 `py -3`。打开：

- [科学广场 / Interactive campus](http://localhost:8000/walk/index.html)
- [剧场首页 / Theater home](http://localhost:8000/)
- [实验目录 / Search and filter](http://localhost:8000/plaza/index.html)
- [知识与实验 / Curriculum paths](http://localhost:8000/learning/routes.html)
- [教师跟做卡 / Teacher cards](http://localhost:8000/exhibits/teacher-cards.html)

The site needs no dependency installation or external service. Serve `dist/` as the **HTTP document root**: campus navigation uses root-relative paths. A GitHub repository is not itself a running web server. If deploying to a repository subpath (e.g. GitHub project Pages), configure the serving base or adapt routing rather than assuming it works unchanged.

3D apparatus requires WebGL and a compatible browser. Some independent HTML pages also work under `file://`; test the exact browser/OS and keep all local dependencies. The local HTTP method is preferred for the integrated campus. No internet connection is needed for the supplied runtime assets; external scientific references are links, not bundled documents.

## 目录 / Layout

| 路径 / Path | 用途 / Purpose |
|---|---|
| `dist/walk/` | 科学广场实时场景、同一渲染器的馆内操作与教具目录 |
| `dist/plaza/`, `dist/learning/` | 学科、学段、知识路径与实验索引 |
| `dist/{motion,fluids,optical,circuits,thermal,acoustics,electromagnetism}/` | 力、流体、光、电、热、声的独立页、计算和阶段模型 |
| `dist/{chemistry,biology,primary,math,geography,astronomy,information,computing,technology}/` | 化学、生物、小学科学、数学、地理、天文、信息与通用技术（实际存在的学科子目录） |
| `dist/exhibits/`, `dist/lessons/`, `dist/sandbox/` | 专题演示、引导课和自由力学实验场 |
| `dist/exhibits/vendor/`, `dist/sandbox/vendor/` | 本地 Three.js 与 Rapier 及其原许可文本 |
| `scripts/` | 不依赖第三方包的语法、目录、链接和模型核对 |

本仓保留当前静态运行源与已组装的馆内 bootstrap。`walk/index.html` 实际加载旧有 bundle 及独立扩展源；修改模块时必须检查入口真正加载的版本，若模块进入 bundle，应同步维护或完整重建。当前未提供独立的全量 bundle 构建器，不宣称生成链已完全自动化。

`dist/plaza/catalog/catalog.json` 与 `catalog.js` 同步维护。目录标签区分学段和明确年级，不将拓展知识点或已有引导入口冒充独立实验。当前目录列有 69 个互动入口及 6 个引导入口；它们不是 75 个已经完成真机验收的实验。

## 教师离线使用 / Teacher reuse

将完整静态目录保存到本地后，按前述方式离线启动，老师可直接打开独立教具页面。学习数据和读数为页面内虚拟模型结果，不是实物传感器记录。先在实际教室设备上预演，按教材与课程目标选取内容。单独制作教师培训压缩包时，应选定所需独立页并保留全部引用依赖；不要把广场或课堂 iframe 套壳当作独立教具。

This source snapshot represents the full theater, not a replacement for a selected teacher-training ZIP. The project includes a teacher follow-along card and a [classroom-use guide](dist/public-guide.html). Avoid entering personal student information.

## 核验 / Checks

从项目根运行：

```sh
python3 scripts/check-links.py
node scripts/check.mjs
node scripts/check-portability.cjs
```

第一项核对静态 HTML/CSS/Markdown 与目录文件引用的本地文件；第二项解析 JavaScript、核对双目录数据，执行独立化学、电路、光学和自由力学测试；第三项核对10个本地 CommonJS 模块及 SVG 绘图的实际调用，无须旧工作区路径。无需 npm 安装。

科学模型、同场景几何、受控 DOM 与计算测试是不同验收层级。此源码发布候选通过本地静态及 Node 核对、真实场景受控渲染的抽样复验；独立实验页和馆内整合是分别验收的，未由真实 Chrome/GPU、实体手机、真实课堂或物理仪器完成全面同版验收。所选37项已有目录访问入口，不等于每项所有独立操作均已原生馆内实现，也不代表全能力真机验收。不能从可运行代码、目录数量或示意图推论实物精度、教学效果或完整 K12 覆盖。每页的模型边界和有效条件仍然适用。

The code is educational simulation, not a calibrated measurement instrument, laboratory safety guide, or empirical teaching-outcome claim. A new SVG preview is an illustration, never a screenshot of a tested classroom/device.

## 更新与贡献 / Updates and contributions

- 修改一个实验，保留原科学公式及明确的量纲、有效区间、原状态/记录契约；模型变化应写清楚科学理由。
- 若可能，提供同一版窄屏/宽屏复现、模型正确性检查、正反交互案例，并把旧失败与新增失败分列。真机和浏览器测试请单独标注。
- 提交应仅包含所需代码、测试源和可合法分发的素材。不要提交凭据、账号标识、学生或企业资料、私有审计日志、旧备份、未经确认的图像或统计数据。对新增依赖保留来源、版本和许可证。
- 先通过回归和审核再合并，不能因为发布速度降低实验质量。公开站点部署与源代码更新分开进行。

## 许可 / Licensing

Third-party software is provided under its respective license; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Public visibility alone is not a grant of an open-source license. No project-wide open-source license has been designated in this snapshot; the project owner must explicitly select one before others can rely on extended redistribution/modification rights for the original project code.

第三方文件的许可证不自动覆盖本项目的原创部分。公开源码不等于项目已选定开源许可。欢迎提出问题和改进建议，实际许可范围以权利人明确授予为准。
