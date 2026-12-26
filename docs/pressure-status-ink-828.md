# 原压力表状态字更新 / More legible status ink on the original virtual pressure meter

保持同一实体表头、位置、原刻度、A/B身份、实际数字和单位。只把原左区说明字加大，让未测或超量程不再被误读为零。

| 原近观受控尺寸 | 最小原状态字墨高 | 新状态字墨高 |
|---|---:|---:|
| 345×430 | 5.33 px | 10.06–10.21 px |
| 1280×720 | 8.23 px | 15.54–15.77 px |

| 实际原纹理 / Original source texture | 新纹理 / Revised source texture |
|---|---|
| ![Old original pressure reading text](images/pressure-status-reading-old.png) | ![Updated original pressure reading text](images/pressure-status-reading-v1.png) |
| ![Old original range indicator](images/pressure-status-overrange-old.png) | ![Updated original range indicator](images/pressure-status-overrange-v1.png) |
| ![Old original unmeasured state](images/pressure-status-dry-old.png) | ![Updated original unmeasured state](images/pressure-status-dry-v1.png) |

馆内同一表头的近观投影更小：345 窄场景 3.80 → 7.18–7.28 px，1280 宽场景 11.31 → 21.36–21.68 px；仍需使用原近观功能。

数值和原记录保持，未测或超量程不准记录的原行为保持。图片为同一虚拟表盘的真实源 Canvas 纹理导出，不是物理压力表或浏览器截图。近观软件栅格和原材质投影验证通过，未声称真实设备或课堂投影器读数效果。

Only the original meter's left status-label ink changes. The existing geometry, identifiers, numeric readings, units, valid/invalid recording and history remain unchanged. Native virtual Canvas textures above are not actual instrument photos or browser screenshots. Controlled source projection, not physical phone or classroom validation. The same-hall narrow view remains only 7.18–7.28 CSS px; use the existing close view.

[中文 README](../README.md) · [English README](../README.en.md)
