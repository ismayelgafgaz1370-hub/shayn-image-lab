# Native Core

This directory contains the engine's platform-independent runtime.

Rules:
- no Android UI
- no WebView
- no HTTP dependency
- no external LLM
- no pretrained model
- no GPU requirement

Adapters may expose this core to Android, desktop, tests, or a remote service.
