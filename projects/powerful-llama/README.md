# Powerful Llama — Independent LLM Project

A standalone research project for building a powerful causal language model from scratch.

## Goal

Build an independent LLM with a Llama-inspired Transformer architecture while training its own weights from scratch. This project does not import pretrained Llama/Qwen/GPT weights.

## Design principles

- Independent model weights
- Causal Transformer language model
- Llama-inspired architecture: RMSNorm, RoPE, gated MLP, causal self-attention
- Modular tokenizer, model, data, training, inference, and evaluation
- Start with small models and scale only after each stage is verified
- No dependency on an external LLM for inference
- No hidden cloud inference path

## Planned pipeline

Data → cleaning/filtering/deduplication → tokenizer → pretraining → instruction tuning → preference/alignment → evaluation → inference

## Initial milestone

Implement and verify a tiny end-to-end model before scaling:
1. tokenizer
2. model configuration
3. Transformer block
4. causal attention
5. training loop
6. checkpoint save/load
7. text generation
8. evaluation

## Status

Architecture/design phase. No trained model exists yet.
