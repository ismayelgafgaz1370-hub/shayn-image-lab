package powerfulllama.core

class UnderstandingEngine(private val normalizer: TextNormalizer = TextNormalizer()) {
    private val greetings = setOf("سلام", "درود", "hello", "hi", "سلامتی")
    private val farewells = setOf("خداحافظ", "بدرود", "فعلا", "فعلاً", "bye")
    private val questionWords = setOf("آیا", "چرا", "چگونه", "چطور", "چی", "چه", "کجا", "کی", "چهوقت", "چه‌وقت", "کیست", "کدام", "چند")
    private val commandWords = setOf("بگو", "توضیح", "توضیح بده", "انجام", "انجام بده", "کن", "بده", "بساز", "بررسی", "بررسی کن", "حساب", "حساب کن", "پیدا", "پیدا کن")
    private val metaWords = setOf("اسم", "نام", "یادته", "یادت", "می‌دونی", "میدونی", "کمک", "راهنما")

    fun analyze(input: String): SemanticFrame {
        val normalized = normalizer.normalize(input)
        val tokens = normalizer.tokenize(normalized)
        val tokenSet = tokens.toSet()
        val lower = normalized.lowercase()

        val intent = when {
            tokens.isEmpty() -> DialogueIntent.UNKNOWN
            tokenSet.any { it in greetings } && tokens.size <= 5 -> DialogueIntent.GREETING
            tokenSet.any { it in farewells } && tokens.size <= 6 -> DialogueIntent.FAREWELL
            lower.endsWith("?") || tokenSet.any { it in questionWords } -> DialogueIntent.QUESTION
            tokenSet.any { it in commandWords } -> DialogueIntent.COMMAND
            tokenSet.any { it in metaWords } -> DialogueIntent.QUESTION
            else -> DialogueIntent.STATEMENT
        }

        val questionKind = when {
            tokenSet.any { it == "چرا" } -> QuestionKind.WHY
            tokenSet.any { it == "چگونه" || it == "چطور" } -> QuestionKind.HOW
            tokenSet.any { it == "کجا" } -> QuestionKind.WHERE
            tokenSet.any { it == "کی" || it == "چه‌وقت" || it == "چهوقت" } -> QuestionKind.WHEN
            tokenSet.any { it == "کیست" || it == "کدام شخص" } -> QuestionKind.WHO
            tokenSet.any { it == "چی" || it == "چه" || it == "کدام" || it == "چند" } -> QuestionKind.WHAT
            tokenSet.any { it == "آیا" } -> QuestionKind.YES_NO
            else -> QuestionKind.NONE
        }

        val topic = tokens
            .filterNot { it in questionWords || it in greetings || it in farewells }
            .maxByOrNull { it.length }
            ?.takeIf { it.length >= 2 }

        val confidence = when {
            intent == DialogueIntent.UNKNOWN -> 0.0
            intent == DialogueIntent.QUESTION && questionKind != QuestionKind.NONE -> 0.92
            intent == DialogueIntent.QUESTION -> 0.78
            intent == DialogueIntent.COMMAND -> 0.88
            else -> 0.95
        }

        return SemanticFrame(
            intent = intent,
            questionKind = questionKind,
            normalizedText = normalized,
            tokens = tokens,
            topic = topic,
            confidence = confidence
        )
    }
}
