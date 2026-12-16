# Powerful Language Engine — Architecture
The project now has one dependency-free language core used by both the browser test UI and the remote adapter.

Input → normalization → semantic frame → conversation state → retrieval → deterministic reasoning → response planning → response → verification boundary → output.

## Runtime boundary
- `web/core/language-core.js` is the single source of language behavior.
- `web/engine.js` is UI only.
- `remote-engine/engine.js` is an HTTP adapter only.
- Shayn can consume the remote adapter without embedding the web UI.
- No external LLM, pretrained weights, GPU inference, API key, or network call is required for language generation.

## Current capabilities
- Persian normalization and initial Finglish normalization
- intent/question classification
- semantic frame with topic
- conversational facts and recent-turn references
- adaptive casual/formal style
- indexed knowledge retrieval
- deterministic arithmetic
- deterministic rule/context handling
- varied greetings instead of one fixed reply
- browser and Node compatibility
- automated syntax and behavior tests before deployment

## Next expansion
The core should grow by adding structured language data, concepts/relations, grammar, broader Persian/Finglish normalization, multi-step reasoning, response verification, and larger indexed knowledge—not phrase-specific patches.
