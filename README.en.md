<p align="center">
  <img src="docs/images/hero-en.png" alt="Science Experiment Theater: interactive apparatus illustration" width="100%">
</p>

<h1 align="center">Science Experiment Theater</h1>

<p align="center"><strong>Turn abstract concepts into experiments students can manipulate, observe, and discuss.</strong></p>
<p align="center">
  <a href="https://science-lab-theater-jc.jiangcj05.chatgpt.site/">Live demo</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#experiment-gallery">Experiment gallery</a> ·
  <a href="README.md">简体中文</a>
</p>

---

Science Experiment Theater is a browser-based 3D teaching environment for K–12 classrooms. Teachers can explore a virtual science campus, find experiments by subject and grade, manipulate apparatus, change model parameters, observe results, and compare readings. The apparatus is the focus; the teacher leads the discussion.

**No account, external API, or CDN is required.** Download the complete source and serve it locally.

> The 2026-12-30 update publishes the stable runtime source of preview v83 (816 files in the reviewed snapshot; 808 distributed runtime files after excluding eight unused historical bundles). The public live deployment is now v706. This repository update retains its previously published sandbox directory unchanged; the other runtime files follow the stable snapshot. Simulation readings are mathematical or geometric model outputs, not physical instrument measurements. New December 30 candidates awaiting same-version browser acceptance are excluded from this stable update.

## Experiment gallery

<p align="center">
  <img src="docs/images/optics.png" width="48%" alt="Convex-lens optical bench with object, lens, screen and ruler">
  <img src="docs/images/circuits.png" width="48%" alt="DC circuits: native series and parallel presets">
</p>

<p align="center">
  <img src="docs/images/microscope.png" width="48%" alt="Microscope: eyepiece, objectives, stage and knobs">
  <img src="docs/images/crystal.png" width="48%" alt="Sodium chloride crystal: spatial arrangement of two ion types">
</p>

These illustrations are software renders of the released snapshot 602 models, not browser screenshots or photographs.

### Manipulable apparatus and material details

Swap same-size optical targets, pendulum bobs or wheels, and zoom toward the actual instrument under the pointer in the optical workbench. These changes preserve the existing scientific models and give teachers more direct control, rather than adding permanent interface buttons.

<p align="center">
  <img src="docs/images/cube-paper-before.png" width="48%" alt="Previous cube net back: missing paper corners and overlapping selection/crease marks">
  <img src="docs/images/cube-paper-after.png" width="48%" alt="Revised intact paper and distinct selection marks">
</p>

<p align="center">
  <img src="docs/images/leaf-guard-finish-comparison.png" width="91%" alt="Leaf guard-cell material comparison, previous left and revised right">
</p>

<p align="center">
  <img src="docs/images/filter-gauge-rear-before.png" width="40%" alt="Previous unlabeled rear of the filtration gauge">
  <img src="docs/images/filter-gauge-rear-after.png" width="40%" alt="Revised rear plate showing batch and particle/pore diameters">
</p>

These are software-rendered before-and-after views of the same source models, cameras and data. They show improvements to paper, surface shading and physical markings; they are not browser screenshots or instrument measurements.

### Apparatus evolution: making the existing feed visible

<p align="center">
  <img src="docs/images/filtration-hall-before-795.png" width="48%" alt="Original filtration hall without a visible feed path from the cup">
  <img src="docs/images/filtration-hall-feed-795.png" width="48%" alt="Same filtration apparatus with a visible open virtual feed path">
</p>

Left: old model. Right: source snapshot 795, same original apparatus and view. Software depth renders, not browser screenshots. The route illustrates the existing model feed; no material or real pump calculation has been added.

The wider collection covers physics, chemistry, biology, mathematics, primary school science, geography, information science, and technology. Explore the [live theater](https://science-lab-theater-jc.jiangcj05.chatgpt.site/) or the local campus, then filter by subject, grade, or topic.

### First classroom try: does a missing screen image always mean a virtual image?

Keep the focal length at **6 cm** and select object distances **12, 7, and 4 cm**. Ask students to predict before moving the screen.

- 12 cm: move the screen to 12 cm from the lens to observe an inverted real image of equal size.
- 7 cm: a real image still forms at 42 cm, beyond the screen’s maximum movable distance of 24 cm from the lens.
- 4 cm: an upright virtual image forms and cannot be projected onto the screen.

Takeaway: **no captured image does not necessarily mean no real image.** After starting the local server, open `http://localhost:8000/optical/imaging.html`.

## What you can do

- **Explore one scene:** enter a virtual science hall and operate its 3D apparatus instead of viewing a static illustration.
- **Vary parameters:** change supported quantities such as object distance, mass, friction, temperature, and angle and observe the response.
- **Compare model readings:** selected experiments retain samples, A/B conditions, charts, and records, with explicit model limitations.
- **Teach with less friction:** standalone pages, projection, and teacher follow-along cards keep the apparatus central to the lesson.
- **Run offline:** rendering and physics dependencies are stored locally for use in classrooms with unreliable connectivity.

### Selected earlier apparatus improvements · 961

- **Cube-net fold creases:** mark the original five connected folds on both physical faces, leaving the seven cut edges unchanged and preserving the original fold mathematics.
- **Digestive organ surfaces:** restore continuous liver and pancreas lighting normals at existing UV seams, preserving original anatomy geometry and teaching controls.
- **Lens optical bench:** three carriages now have physical U-groove guides around the original rails, retaining travel, optics, measurements and direct manipulation.
- **Earth rotation globe:** remove north-pole decorative texture streaks while preserving land-water mask, southern material, local time and lighting.
- **Seed observation identity:** existing A/B cards follow actual tray projections and a deterministic unresolved order, preserving tray models and scientific data.
- **Trapped-air depth ruler:** preserve the original cup focus and adjacent physical graduations, removing wide clipping and narrow overlay occlusion.
- **Moon-phase solar sphere:** remove polar texture stretching while retaining original color, illumination and phase data.
- **Mass-conservation amount ruler:** enlarge the original physical numeral ink while retaining all original graduations and exact small-range values.
- **Plant-cell vacuole:** double the standalone specimen boundary resolution, preserve the true section cavity and original organelles and data.
- **Prism travel ruler:** focus on the original physical ruler while preserving true graduations, optical path, drag and camera restoration.
- **Linear function signed differences:** directional arrowheads on the original delta legs clarify positive and negative changes without altering points or slope.
- **Friction force diagram:** pull and friction arrows use the same newton scale; unequal forces no longer look equal or clip outside the diagram.

For earlier improvements and detailed source-model illustrations, see the [apparatus improvement archive](docs/release-notes-through-752.en.md) and [changelog](CHANGELOG.md). For teaching, explore [56 bilingual follow-along cards](docs/teacher-cards/README.en.md) or [three-minute classroom demonstrations](docs/classroom-demos.en.md).

## Quick start

**Requirements:** Python 3 and a modern browser with WebGL. No npm installation is needed.

```bash
git clone https://github.com/Jiang-1005/science-lab-theater.git
cd science-lab-theater
python3 -m http.server 8000 --directory dist
```

On Windows, `py -3` can replace `python3`.

Open one of these local entry points:

- `http://localhost:8000/walk/index.html` — science campus
- `http://localhost:8000/` — theater home
- `http://localhost:8000/plaza/index.html` — subject and grade catalog
- `http://localhost:8000/learning/routes.html` — curriculum paths
- `http://localhost:8000/exhibits/teacher-cards.html` — teacher cards

Serve `dist/` as the HTTP document root. Some standalone pages also work directly from HTML files, but the integrated campus uses root-relative navigation. Deployment under a GitHub Pages project subpath requires routing adaptation.

## Project structure

```text
science-lab-theater/
├── dist/
│   ├── walk/          # Campus, apparatus, and interaction
│   ├── plaza/         # Subject and grade catalog
│   ├── learning/      # Curriculum paths
│   ├── exhibits/      # Standalone exhibits and teacher materials
│   ├── motion/        # Mechanics and motion
│   ├── optical/       # Optics
│   ├── circuits/      # Circuits
│   ├── fluids/        # Fluids
│   ├── thermal/       # Thermal physics
│   ├── chemistry/     # Chemistry
│   ├── biology/       # Biology
│   └── ...            # Other subjects and local resources
├── scripts/           # Reproducible link, syntax, and model checks
├── docs/              # Documentation and visual assets
├── CHANGELOG.md
└── THIRD_PARTY_NOTICES.md
```

Built with browser-native HTML, CSS, JavaScript, Three.js, and Rapier. The campus uses a shared scene and renderer, with experiment-specific model and interaction modules. Third-party libraries and their original license texts are bundled locally.

## Classroom use and quality

The catalog lists **69 interactive entry points and 6 guided entry points**, not 75 experiments fully validated on physical devices. A previously selected 37-item teacher-training kit is a separate release; this repository contains the complete theater source. Choose experiments that fit your curriculum and test the exact classroom device before teaching. Avoid entering personal student information.

Run the public-source checks:

```bash
python3 scripts/check-links.py
node scripts/check.mjs
```

Snapshot 961 passed HTTP byte verification of 773 static resources, 1,336 local references, syntax checks on 550 JS/CJS files and 5 inline scripts, 5 model test files, and 10 compatibility checks. **Controlled source-model checks are not comprehensive tests in real Chrome/on GPUs, physical phones, actual laboratory instruments, or classrooms.**

The [GitHub Actions browser smoke configuration](.github/workflows/browser-smoke.yml) provides non-deploying, read-only detailed optics and buoyancy classroom cases plus separate 37-apparatus cold-load/visible-canvas checks in hosted Chromium at desktop and narrow emulated viewports, with exact-commit screenshots, JSON and traces. Cold loads are not exhaustive interaction tests.

**Verified public source snapshot 982:** [Hosted Chromium receipt](https://github.com/Jiang-1005/science-lab-theater/actions/runs/51980654340) (390×844 and 1280×900 emulated viewports) passed all 74 cold-load checks across 37 independent apparatuses. The standalone convex-lens imaging cases and both buoyancy measurement-and-record cases passed at both sizes. The QA commit changes only the verification script and workflow; the runtime source matches snapshot 982. This does not certify GPT.site, physical phones, hardware GPUs, or the offline teacher bundle.


## Contributing

Issues, reproducible interaction feedback, and classroom suggestions are welcome.

- Preserve scientific equations, units, valid model ranges, and record semantics.
- Never commit credentials, student or company information, private audit logs, backups, or unlicensed assets.
- Run the public checks before submitting changes. Document new dependencies and their licenses.
- Provide reproducible positive and negative cases for significant interactions, separating software-model verification from real-device or physical measurements.

The public source is updated as improvements pass quality and publication audits. Development, live-site deployments, and offline teacher packages are independently versioned.

## Licensing

Third-party software is provided under its respective license; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Public repository visibility is not an open-source license. The project's original code has not yet been assigned a general open-source license; rights for reuse and redistribution remain subject to explicit authorization by the rights holder.
