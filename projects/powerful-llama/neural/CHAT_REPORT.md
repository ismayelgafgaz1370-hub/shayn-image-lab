# Chat training report (2026-12-22)

Same model size before and after: 7,062,784 parameters, vocab 3000, context 128.
Both trained here on CPU: 5000 steps, batch 16, lr 6e-4, warmup 300 (CI uses 25000 steps, lr 3e-4; not run yet).
Greedy decoding, held-out combinations, up to 120 rows per category. Score = required content present in reply.

| Test | n | Before (raw text) | Before (web chat format) | After |
|---|---|---|---|---|
| greeting | 39 | 23 | 0 | 38 |
| repeated greeting (acknowledges repeat) | 120 | 0 | 0 | 119 |
| conversation | 53 | 12 | 5 | 53 |
| context (multi-turn) | 120 | 2 | 4 | 75 |
| identity | 37 | 0 | 0 | 37 |
| knowledge (capitals) | 69 | 0 | 0 | 69 |
| sums | 52 | 0 | 0 | 9 |
| reasoning, unseen combinations | 120 | 52 | 1 | 56 |
| reasoning, unseen entities | 120 | 1 | 0 | 11 |

Caveats
- The new tests follow the new data's templates and wording, so the old model is disadvantaged on greeting, repeated, identity, conversation. It never saw the identity, capital or sum data.
- "Unseen" means unseen combinations, NOT new wording. A probe with freshly worded questions mostly failed (only 1 of 7 answered correctly).
- Repeated "سلام": before = identical reply 4 times; after = turn 1 differs, turns 2-4 are identical.
- Exact match on 200 sampled training rows: 157/200.

## Later dataset revision (not yet trained)
The table and eval_*.json above belong to the earlier corpus_v9. The current corpus_v9 removes duplicate inputs,
adds math (sum/difference, operand pairs held out), more multi-turn context and `newwording_*` test sets
whose wording never appears in training. No model has been evaluated on it yet (only a 2-step smoke run).
