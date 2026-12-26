# 3-minute walkthrough | Does a wider spectrum on the screen always mean greater angular dispersion?

[Open the apparatus](../../dist/exhibits/optics.html) · Middle school physics

1. Use the default material A=1.75, B=0.012 and screen position 0 mm. Choose **设为 57°** (set 57°), then **只看红光和紫光** (red and violet only). The gap reads 25.83 mm. Enable **叠加同条件 57°** (overlay the 57° reference under the same conditions) and set 65°: the gap now reads 16.46 mm on the same screen.
2. Keep the angle at 65° and material unchanged; change only **移屏** (screen shift) to +45 mm. The gap becomes 21.64 mm. The 57° reference is recomputed for that very same screen, at 34.26 mm. Observe the modeled rays and fixed millimeter scale: moving the screen is not the same as changing the prism or incidence angle.

| Screen shift | 57° reference | 65° current |
|---|---:|---:|
| 0 mm | 25.83 mm | 16.46 mm |
| +45 mm | 34.26 mm | 21.64 mm |

**Screen at 0 mm (original ruler)**

![Actual source ruler with current and reference spots at screen zero](../images/prism-screen-0-821.png)

**Screen at +45 mm (same ruler)**

![Actual source ruler with both marker groups at screen plus 45](../images/prism-screen-45-821.png)

*Software exports of the original virtual SVG ruler, not browser screenshots or physical instrument images.*

3. Return to 0 mm. Open **自由参数** (free parameters) and choose **只将 B 设为 0** (set only B to zero). Both paths coincide and the gap is 0.00 mm. Under a condition where either ray misses the screen, the result is **—**, not zero.

**Ask:** Why does moving the screen change the spatial gap, even when material and incidence angle remain the same?

**Model limits:** ideal virtual prism with illustrative material coefficients. Color and width identify modeled rays, not measured optical energy, color or real instrument readings. No physical optical apparatus operation is involved.

[Back to teaching cards](README.en.md) · [简体中文](prism-screen-angle.zh.md)
