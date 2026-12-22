"""One conversation format shared by corpus, training, evaluation and web (web/engine.js mirrors it)."""
USER="کاربر: "; BOT="دستیار: "; CUE="دستیار:"
def prompt(turns):
    """turns: [u1, a1, u2, ..., uN] (odd length, last one is the user)."""
    return "\n".join((USER if i%2==0 else BOT)+t for i,t in enumerate(turns))+"\n"+CUE
def from_text(s):
    s=s.strip()
    if s.startswith(USER): return s if s.endswith(CUE) else s+"\n"+CUE
    return prompt([s])
