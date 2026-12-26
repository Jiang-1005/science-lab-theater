# Primary science: which cup reaches 9 g first?

**Question:** Does stirring faster also increase the amount that can ultimately dissolve?

Open the local Science Plaza at `http://localhost:8000/walk/index.html` → Science Hall → “搅拌与溶解快慢” (Stirring and Dissolving Rates) → “馆内操作” (Use in hall). Both cups use the original model’s equal 10 g loads.

1. Choose “不搅” (no stirring) for A and “中搅” (medium stirring) for B. Ask students to predict, then move the simulated-time slider near the target. With the slider focused, use ←/→ to fine-adjust in 0.1 s steps.
2. Watch “模拟9 g滑条首达” (first threshold tick). Neither reaches 9 g at 15.3 s. B reaches the threshold one slider step later at 15.4 s. A is still below it at 38.3 s and reaches it one step later at 38.4 s. The same-frame mass and most-recent simulated-second increment remain visible.
3. Rewind to 10 s: both labels clear to “未达” (not reached). Set A to medium stirring. Both restart at zero; move to 15.4 s again to see them reach the threshold together.

**Takeaway:** Stirring changes the illustrative dissolution rate under the same model conditions, not the ultimate soluble amount. 15.4 and 38.4 are the first reachable 0.1 s slider ticks at or above 9 g, not exact continuous crossing times. 9 g is a comparison threshold, not complete dissolution; even 60 s need not be complete dissolution and cannot measure actual solubility. A virtual ideal model, not a real measured rate.

![The two source-model curves and comparison threshold](../images/stir-first-crossing.png)

**Additional standalone observation** ([Stirring and dissolving](../../dist/primary/stir-dissolve-lab.html)): keep A stationary and B at strong stirring. Inspect the same cup model’s liquid surface and light reflection. B’s shallow cavity illustrates stirring shape only; both cups retain the same volume. Pause freezes the observation and does not add measurements. This change applies to the standalone page, not the hall entry.

![Software render of the standalone dual-cup water surface](../images/stir-water-surface-737.png)

Full-scene controlled software raster illustration, not a browser screenshot; the reflected light was separately verified on a single wet surface with software GLES.

[Back to teaching cards](README.en.md) · [简体中文](stir-first-crossing.zh.md)
