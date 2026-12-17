# From-scratch Transformer

This directory is the beginning of the actual neural-model path for Powerful LLaMA.

The target runtime is:

Input → tokenizer → embeddings → causal self-attention → feed-forward blocks → logits → autoregressive token generation.

Constraints:
- no OpenAI/Claude/Gemini/Groq
- no pretrained weights
- no external inference API
- no GPU requirement in the architecture
- training data must be real and legally usable

Important: adding a Transformer implementation does **not** magically create a capable LLM. A model needs trained parameters. The current repository still contains the deterministic language engine for fallback/testing. The neural path must not be presented as a trained LLaMA until real training has produced model weights.

Next milestones:
1. Build a real gradient-training implementation.
2. Assemble a large, licensed Persian corpus.
3. Train tokenizer/vocabulary and model.
4. Export trained weights.
5. Add neural inference tests.
6. Make the web/remote engine use the trained model when available.
