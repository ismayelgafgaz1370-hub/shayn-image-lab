# Architecture

## 1. Model

Causal decoder-only Transformer.

Each block:

Input
→ RMSNorm
→ RoPE-aware causal self-attention
→ residual
→ RMSNorm
→ gated MLP
→ residual

Output:
final RMSNorm → language-model head → next-token logits

## 2. Core components

- Token embeddings
- Rotary positional embeddings (RoPE)
- Multi-head/grouped-query attention as a configurable option
- Causal attention mask
- RMSNorm
- SwiGLU-style gated MLP
- Residual connections
- Final normalization
- LM head

## 3. Training layers

Data pipeline:
raw data → normalization → quality filtering → deduplication → document packing → tokenization

Optimization:
AdamW-compatible optimizer → learning-rate scheduler → gradient accumulation → mixed precision when supported → checkpointing

## 4. Inference

Tokenizer → model → KV cache → sampling → decoded text

Sampling must support temperature, top-k, top-p and deterministic greedy generation.

## 5. Evaluation

Evaluate independently on:
- perplexity
- Persian language
- English language
- conversation
- mathematics
- reasoning
- coding
- instruction following
- context retention

## 6. Scaling strategy

The project will not jump directly to a large model.

Tiny → Small → Medium → Large

A larger stage is accepted only after the previous stage passes correctness and stability tests.

## 7. Independence boundary

The model itself must not call another LLM to produce its answers. External services, if ever used for data acquisition or experiments, must remain outside the inference core.
