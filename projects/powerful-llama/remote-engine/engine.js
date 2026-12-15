/**
 * Powerful Language Engine
 * Dependency-free starter runtime.
 *
 * This is intentionally a rule/data engine, not an external LLM.
 * The data stores will grow independently from the runtime.
 */

const VERSION = "0.1.0";

const patterns = [
  {
    intent: "greeting",
    matches: ["سلام", "درود", "صبح بخیر", "شب بخیر"],
    replies: ["سلام! چطور می‌تونم کمکت کنم؟"]
  },
  {
    intent: "thanks",
    matches: ["ممنون", "مرسی", "متشکرم"],
    replies: ["خواهش می‌کنم."]
  }
];

function normalize(text) {
  return String(text || "")
    .trim()
    .replace(/[\u200c\u200f\u202a-\u202e]/g, " ")
    .replace(/[؟?!]+/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function findIntent(message) {
  const value = normalize(message);

  for (const pattern of patterns) {
    if (pattern.matches.some((item) => value.includes(normalize(item)))) {
      return pattern;
    }
  }

  return null;
}

function respond(request) {
  if (!request || typeof request.message !== "string" || !request.message.trim()) {
    return {
      protocol: 1,
      ok: false,
      error: {
        code: "INVALID_REQUEST",
        message: "پیام خالی است."
      }
    };
  }

  const matched = findIntent(request.message);

  if (matched) {
    return {
      protocol: 1,
      ok: true,
      reply: matched.replies[0],
      intent: matched.intent,
      engine: {
        name: "powerful-language-engine",
        version: VERSION
      }
    };
  }

  return {
    protocol: 1,
    ok: true,
    reply: "پیامت دریافت شد. موتور زبان هنوز برای این نوع مکالمه دانش کافی ندارد.",
    intent: "unknown",
    engine: {
      name: "powerful-language-engine",
      version: VERSION
    }
  };
}

module.exports = {
  VERSION,
  respond
};
