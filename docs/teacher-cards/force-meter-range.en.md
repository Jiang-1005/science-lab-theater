# Five-minute lesson | Why are not all loads reading about 2 N safe for the same meter?

**Primary science · Grades 5–6 · Spring force meter**  
**Open:** [Zero before measuring](../../dist/primary/force-meter.html), or `http://localhost:8000/primary/force-meter.html` after starting the local server.

![Close view of the actual modeled 200 g weight](../images/force-meter-mass-780.png)

*Software render of the original snapshot 780 model; not a photograph or browser screenshot.*

1. Choose the 0–2 N range and leave the hook unloaded. Select the front reading view. Raise the pointer by two divisions to align it with zero (0.1 N per division).
2. Predict the result, then attach the 200 g weight. Inspect its mass label, return to the front view, enter about 2.0 N and check. Removing the load should return the pointer to zero.
3. Predict which of the two silver reference loads C and D can hang, then try them separately. Unload, choose the 0–5 N meter, zero it again (0.2 N per division), and retry D.

| Load | Model force | 0–2 N meter | 0–5 N meter |
| --- | ---: | --- | --- |
| 200 g | 1.96 N | about 2.0 N, accepted | about 2.0 N, accepted |
| C reference | 2.00 N | 2.0 N, accepted | 2.0 N, accepted |
| D boundary reference | 2.01 N | over range, not attached | about 2.0 N, accepted |

**Ask:** Are grams and newtons the same unit? Why does a displayed estimate of about 2.0 N not prove a load is within the 2 N range? How should students choose a range before actual measurement?

**Model limits:** An ideal stationary spring, with gravitational field strength set to 9.8 N/kg. The mass label is not the force reading. The scale divisions are 0.1 N or 0.2 N; the model's exact force is not real-world hundredth-newton measurement precision. The simulation refuses excessive loads; do not test real instruments beyond their rated range.

[Teacher card index](README.en.md) · [简体中文](force-meter-range.zh.md)
