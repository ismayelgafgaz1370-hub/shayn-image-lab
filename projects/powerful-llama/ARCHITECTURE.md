# Architecture

## 1. Engine core

The core is an independent code/data language engine, not a pretrained LLM.

```
Input
→ normalization
→ language understanding
→ context retrieval
→ knowledge retrieval
→ rule/logic reasoning
→ response composition
→ verification
→ output
```

## 2. Language data

Language resources remain separate from executable logic:

- vocabulary
- meanings
- synonyms/antonyms
- phrases and collocations
- sentence patterns
- grammar
- question/answer patterns
- concepts and relationships
- general knowledge
- dialogue patterns

Large datasets are indexed and retrieved; they are not converted into billions of hard-coded branches.

## 3. Conversation runtime

The runtime maintains:

- current conversation context
- recent messages
- detected intent
- question type
- topic
- references to previous turns
- retrieved knowledge
- response constraints

## 4. Reasoning

Reasoning is deterministic/code-driven at the core:

- rule matching
- structured transformations
- retrieval
- scoring/ranking
- arithmetic and symbolic operations where applicable
- response verification

## 5. Remote boundary

HTTP is an adapter only:

```
Shayn APK
→ Remote Client
→ HTTP Adapter
→ Engine Core
→ HTTP Adapter
→ Remote Client
→ Shayn APK
```

The engine core must remain importable/executable without HTTP.

## 6. Independence boundary

The engine must not require:

- external LLM inference
- pretrained LLM weights
- GPU inference
- paid AI APIs
- API keys for language generation

Internet access is only required when Shayn chooses to use the remote engine. The engine itself can remain independent of Web UI technology.
