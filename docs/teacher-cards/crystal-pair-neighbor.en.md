# 3-minute walkthrough | A selected pair is not necessarily a nearest-neighbor pair
**Open:** Unit-cell sharing (`http://localhost:8000/exhibits/crystals.html`).

1. Open **讲解与参数** (explanation and parameters) → **自由参数** (free parameters). Select **体心立方 · X** (body-centered cubic), set a=0.6 nm, and apply. In **两点尺** (two-point ruler), choose A at X (0,0,0) and B at X (1,1,1): center distance **1.0392 nm**. Change B to body center X (½,½,½): **0.5196 nm**.
2. Select **配位** (coordination), then **X · 顶点 1** (corner 1) as center: 8 nearest neighbors, distance **0.5196 nm** (7 lie outside the selected cell). Return to the two-point ruler and apply **面心立方 · X** (face-centered cubic). The body-center site no longer exists, so B and the old ruler clear automatically. Choose B at X (½,½,0): **0.4243 nm**.
3. Change to **氯化钠 · NaCl** (sodium chloride), keeping a unchanged; select **应用参数** (Apply). The two selected sites are now both Cl⁻, still separated by 0.4243 nm. In coordination, however, **Cl⁻ · 顶点 1** has 6 Na⁺ nearest neighbors, distance **0.3 nm**.

**Ask:** Why can the two-point ruler and coordination give different distances for the same corner?
**Observation and limits:** When 3D is available, rotate the source model freely. Do not click through an occluding foreground object; use the coordinate selector if a site is hidden. These are geometric center distances in an ideal model, not measured crystals; the ruler and nearest-neighbor lines are not chemical bonds.

[Back to teaching cards](README.en.md) · [简体中文](crystal-pair-neighbor.zh.md)
