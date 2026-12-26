# 同一台秤：保住原器材，只改善读数字 / Clearer readings on the same virtual balance

原模型中，进入双秤读数视角时，不需要为了放大文字而把仪表外壳增高。只调整原实体 LCD 文字排布和大小，让「气体可离开边界」「相对35%」与小幅差值更容易辨认。

| 原馆窄屏受控相机的实际字墨高度 | 原 | 修订 |
|---|---:|---:|
| 主数字最小 | 8.41 px | 9.63 px |
| 称量边界说明 | 3.04 px | 4.09 px |
| 参考说明 | 2.15 px | 3.12 px |
| 单位 | 3.72 px | 4.56 px |

**原实体LCD软件纹理（原虚拟−0.407g） / Before**

![Actual original source LCD texture](images/mass-lcd-old-825.png)

**原实体LCD软件纹理（同虚拟−0.407g） / After**

![Actual revised source LCD texture](images/mass-lcd-new-825.png)

原仪器、杯体、压秤底座、旧低角观察和变量保持。更高外壳的初版虽然放大读数，却挡住原杯/颗粒观察，因此拒收；斜侧机位压缩字宽的方案也拒收。当前只加强原印墨。窄屏小字仍有局限，图是同一源模型生成的 LCD Canvas 纹理，不是实际页面截图或真实称重结果。

Only the original virtual LCD ink is revised. All physical virtual parts, camera views, science, measurements within the model and records are unchanged. Taller casing and oblique camera prototypes were rejected because they degraded visibility. In the controlled narrow source model, fine print remains small; no actual phone or classroom readability claim. These are exports of the original LCD texture, not screenshots or physical measurements.

[中文 README](../README.md) · [English README](../README.en.md)
