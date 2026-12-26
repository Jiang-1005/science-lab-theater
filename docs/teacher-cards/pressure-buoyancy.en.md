# Teacher follow-along | Does going deeper change buoyancy?
**5 minutes · Middle-school physics · Virtual hydrostatics model**

Ask students to predict what happens when an already fully submerged block, hanging from a scale without touching the tank, is lowered.

1. Open `http://localhost:8000/fluids/pressure-to-buoyancy.html`. Enter a 2.5 cm lowering distance; under **其他实验条件** (other conditions), set density 1120 kg/m³, gravity 8.7 m/s², horizontal face area (水平面面积) 72 cm², block thickness 3 cm and initial top depth 1.75 cm. Click 应用条件 above the details and choose **不变** (unchanged); check the prediction.
**Optional 3D observation:** Choose **俯看面积** (top view of area). Try 4 cm² to see a 2×2 array of 1 cm² squares, then return to 72 cm². The approximately 8.49 cm edge produces fractional cells; do not count them as whole squares. Choose **平视读深度** (front depth view), drag the lowered block or orange grip and check the model reading. Restore the 2.5 cm lowering before the cross-apparatus comparison below.

2. Open `http://localhost:8000/fluids/pressure-lab.html`. Under **精确参数** (exact parameters), use the same density and gravity and a liquid level 12.5 cm above the floor. Apply each pair of probe heights and select **记录当前读数** (record current readings):

| State | A / B heights above floor | Top / bottom gauge pressure |
|---|---|---|
| Before | 10.75 / 7.75 cm | 170.52 / 462.84 Pa |
| After | 8.25 / 5.25 cm | 414.12 / 706.44 Pa |

Both give a pressure difference of **292.32 Pa**. Multiply by 0.0072 m²: the net upward force is **2.104704 N**.

3. Open `http://localhost:8000/fluids/buoyancy-free.html`. Under **实验参数** (experiment parameters), enter width×depth×height: tank 18×20×18 cm, block 8×9×3 cm, initial liquid level 11.9 cm (rises to 12.5 cm at full immersion), mass 600 g, density **1.12 g/cm³**, and gravity 8.7 m/s². Click 应用参数 (Apply parameters). Expand **读数工具** (reading tools) and select **看受力与读数差** (show forces and reading difference). Choose **空气中** (in air) → **记读数** (record); select **升降** (lift), enter bottom height 7.75 cm, press Enter → **记读数**; enter 5.25 cm, press Enter → **记读数**.
   - Spring scale in air: 5.220 N.
   - In both fully submerged positions: scale 3.115 N; buoyancy 2.105 N, rounded for display.

**Key point:** The scale reads tension, not buoyancy. The air reading minus the submerged tension agrees with pressure difference × face area.

Enter parameters separately. The bridge's new-tab links offer a fixed default example, not synchronization. This nondefault example requires the manual coordinate conversion shown above. The numbers are from a virtual ideal-fluid model, with no contact with the tank floor; they are not physical measurements.

[Back to teaching cards](README.en.md) · [简体中文](pressure-buoyancy.zh.md)
