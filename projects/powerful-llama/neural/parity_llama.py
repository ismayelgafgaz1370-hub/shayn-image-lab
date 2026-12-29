"""Cross-runtime parity check for LLaMA format-5.

The trained model is float32, while the JavaScript runtime uses IEEE-754
doubles.  Directly comparing PyTorch's vectorized kernels with JS scalar
loops is unnecessarily sensitive to reduction order.  This test therefore:
1) verifies Python and JS tokenization produce the same ids,
2) verifies PyTorch matches a scalar Python reference using the exported
   format-5 weights,
3) verifies the JavaScript runtime matches that same scalar reference.
"""
import json, math, subprocess, tempfile
from pathlib import Path
import torch
from model_llama import LlamaModel, init_llama, export_llama
from tokenizer_v2 import BPETokenizerV2, train_bpe


def rms(x, g, eps=1e-6):
    q = sum(v * v for v in x) / len(x)
    k = 1.0 / math.sqrt(q + eps)
    return [v * k * g[i] for i, v in enumerate(x)]


def mv(w, x):
    return [sum(row[i] * x[i] for i in range(len(x))) for row in w]


def rope(x, pos):
    d = len(x)
    h = d // 2
    out = [0.0] * d
    for j in range(h):
        th = 10000.0 ** (-2.0 * j / d)
        a = pos * th
        c, s = math.cos(a), math.sin(a)
        u, v = x[j], x[j + h]
        out[j] = u * c - v * s
        out[j + h] = u * s + v * c
    return out


def softmax(xs):
    m = max(xs)
    ex = [math.exp(v - m) for v in xs]
    z = sum(ex)
    return [v / z for v in ex]


def scalar_forward(ids, p):
    x = [p["emb"][i][:] for i in ids]
    for b in p["blocks"]:
        z = [rms(v, b["norm1_g"]) for v in x]
        q = [mv(b["Wq"], v) for v in z]
        k = [mv(b["Wk"], v) for v in z]
        v = [mv(b["Wv"], v) for v in z]
        att = []
        heads = p["heads"]
        kv_heads = p.get("kv_heads", heads)
        hd = p["dim"] // heads
        kv_repeat = heads // kv_heads
        for i in range(len(x)):
            qh = [rope(q[i][h * hd:(h + 1) * hd], i) for h in range(heads)]
            merged = []
            for h in range(heads):
                scores = []
                for j in range(i + 1):
                    kv_h = h // kv_repeat
                    kh = rope(k[j][kv_h * hd:(kv_h + 1) * hd], j)
                    scores.append(sum(qh[h][d] * kh[d] for d in range(hd)) / math.sqrt(hd))
                probs = softmax(scores)
                y = [0.0] * hd
                for j in range(i + 1):
                    kv_h = h // kv_repeat
                    vh = v[j][kv_h * hd:(kv_h + 1) * hd]
                    for d in range(hd):
                        y[d] += probs[j] * vh[d]
                merged.extend(y)
            y = mv(b["Wo"], merged)
            att.append([y[d] + x[i][d] for d in range(p["dim"])])
        x = []
        for v in att:
            z = rms(v, b["norm2_g"])
            a = mv(b["W1"], z)
            c = mv(b["W3"], z)
            gated = [u / (1.0 + math.exp(-u)) * c[i] for i, u in enumerate(a)]
            y = mv(b["W2"], gated)
            x.append([y[i] + v[i] for i in range(p["dim"])])
    h = [rms(v, p["finalNormG"]) for v in x]
    return mv(p["lmHead"], h[-1])


def main():
    tok = BPETokenizerV2(train_bpe(
        ["سلام\\nخوبم", "پایتخت ایران چیست؟\\nتهران"], 128
    ))
    model = LlamaModel(len(tok.vocab), 64, 4, 2, 32).double()
    init_llama(model, 2)
    model.eval()
    ids = [tok.bos, *tok.encode("سلام"), tok.sep]

    with torch.no_grad():
        torch_logits = model(torch.tensor([ids], dtype=torch.long))[0, -1].tolist()

    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        exported = export_llama(model, tok, 32, 1, 0, 0)
        (d / "m.json").write_text(
            json.dumps(exported, ensure_ascii=False), encoding="utf-8"
        )
        scalar_logits = scalar_forward(ids, exported)
        torch_scalar_diff = max(
            abs(a - b) for a, b in zip(torch_logits, scalar_logits)
        )
        print("TORCH/scalar max_abs_diff =", torch_scalar_diff)
        assert torch_scalar_diff < 1e-7, (
            f"Python model/export mismatch: {torch_scalar_diff}"
        )

        (d / "t.js").write_text(
            Path(__file__).with_name("transformer.js").read_text(encoding="utf-8"),
            encoding="utf-8",
        )
        (d / "run.js").write_text(
            'const t=require("./t.js"),m=require("./m.json");'
            'const tok=m.tokenizer_model;'
            'const ids=[tok.specials.indexOf("<bos>"),...t.encode("سلام",tok),'
            'tok.specials.indexOf("<sep>")];'
            'console.log(JSON.stringify({ids,logits:t.forward(ids,m).logits}));',
            encoding="utf-8",
        )
        got = json.loads(
            subprocess.check_output(
                ["node", str(d / "run.js")], cwd=d, text=True
            )
        )
        print("TOKENIZER ids match =", ids == got["ids"])
        assert ids == got["ids"], f"Tokenizer mismatch: {ids} != {got['ids']}"

        js_logits = got["logits"]
        diff = max(abs(a - b) for a, b in zip(scalar_logits, js_logits))
        print("SCALAR/JS max_abs_diff =", diff)
        assert diff < 1e-9, f"Python/JS mismatch: {diff}"


if __name__ == "__main__":
    main()
