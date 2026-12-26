# 3-minute classroom demo | Same accuracy, different choice?

**High school information technology · AI reliability checks**  
Start the local server and open `http://localhost:8000/information/ai-reliability-lab.html`. A and B are fictional tools; the card dataset is synthetic, not a benchmark of actual models.

- **0:00 — Predict.** Two AI tools each get eight out of ten decisions right. Which should we use?
- **0:20 — Operate.** Select the first set, predict A or B, then reveal results. Both score 8/10. A misses two unsuitable cards and wrongly blocks none; B misses none and wrongly blocks two suitable cards.
- **1:00 — Experiment.** Expand the error-cost controls. Set a missed-card loss to 3 and a false-block loss to 1: A loses 6 points, B 2. Swap the costs: A loses 2, B 6. At equal unit cost both lose 2 points. Both remain 80% accurate.
- **2:00 — Inspect evidence.** Select A01 and open the verification ledger. The card asserts 4 edges; the source record says 3, so A erroneously allows it. Grey card AG has no original count; it is unscored. The decorative symbol is an index, not measurable evidence.
- **2:40 — Discuss.** Define the real error costs when selecting a tool, and keep unverified cases separate. Accuracy is not the same as risk.

**Transfer:** Which errors matter more when checking AI-generated homework solutions or moderating content? Define a small verifiable test set and assess actual tools, without treating this synthetic exercise as a model benchmark.

**Inspect the actual machine displays:** after revealing the results and setting missed/false-block costs to 3/1, select A01, then choose 核对总览 (verification overview) in the same card selector. The existing machines show their own 8/10 and losses of 6 and 2; the revealed state, weights and prior observations remain. The overview does not reveal answers before checking.

[Back to teaching cards](README.en.md) · [简体中文](ai-reliability-cost.zh.md)
