# Knowledge Architecture

Powerful LLaMA now uses offline, chunked knowledge shards instead of keeping the entire corpus inside the language core.

- Target capacity: 12,000,000 indexed entries.
- Target layout: 1,200 shards × 10,000 entries.
- Runtime: local/offline; no web search and no external LLM.
- Retrieval: load/select relevant shards instead of scanning a giant monolithic file.
- Data must be real and attributable; the engine must never pretend generated filler is verified knowledge.

Current seed shard contains structured geography, chemistry, astronomy, science and computing knowledge. More verified shards can be added without changing the reasoning core.
