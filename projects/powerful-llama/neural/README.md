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

Training is now real: `train.py` performs gradient-based next-token training from random initialization and exports weights in the same parameter layout consumed by `neural/transformer.js`. PyTorch is used only as the numerical training framework; there are no pretrained model weights.

The repository CI runs a tiny two-step smoke training to prove that the full train/export path works. That smoke model is intentionally not presented as a capable LLM.

Next milestones:
1. Assemble a large, licensed Persian corpus.
2. Train tokenizer/vocabulary and model at useful scale.
3. Export and version trained weights.
4. Add neural inference tests using the exported weights.
5. Make the web/remote engine use the trained model when available.
