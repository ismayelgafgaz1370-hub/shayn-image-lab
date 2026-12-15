package powerfulllama.core

class UnderstandingEngine(private val normalizer: TextNormalizer = TextNormalizer()) {
    private val greetings = setOf("سلام", "درود", "hello", "hi")
    private val farewells = setOf("خداحافظ", "بدرود", "bye")

    fun analyze(input: String): SemanticFrame {
        val normalized = normalizer.normalize(input)
        val tokens = normalizer.tokenize(normalized)
        val first = tokens.firstOrNull().orEmpty()

        val intent = when {
            tokens.any { it in greetings } -> DialogueIntent.GREETING
            tokens.any { it in farewells } -> DialogueIntent.FAREWELL
            normalized.endsWith("?") || tokens.any { it in setOf("آیا", "چرا", "چگونه", "چی", "چه", "کجا", "کی", "کیست") } ->
                DialogueIntent.QUESTION
            tokens.any { it in setOf("بگو", "توضیح", "انجام", "کن", "بده") } -> DialogueIntent.COMMAND
            normalized.isNotBlank() -> DialogueIntent.STATEMENT
            else -> DialogueIntent.UNKNOWN
        }

        val questionKind = when {
            tokens.any { it == "چرا" } -> QuestionKind.WHY
            tokens.any { it == "چگونه" || it == "چطور" } -> QuestionKind.HOW
            tokens.any { it == "کجا" } -> QuestionKind.WHERE
            tokens.any { it == "کی" || it == "چه‌وقت" || it == "چهوقت" } -> QuestionKind.WHEN
            tokens.any { it == "کیست" || it == "چهکسی" || it == "چه کسی" } -> QuestionKind.WHO
            tokens.any { it == "چی" || it == "چه" } -> QuestionKind.WHAT
            tokens.any { it == "آیا" } -> QuestionKind.YES_NO
            else -> QuestionKind.NONE
        }

        val confidence = when (intent) {
            DialogueIntent.UNKNOWN -> 0.0
            DialogueIntent.QUESTION -> 0.85
            else -> 0.95
        }

        return SemanticFrame(intent, questionKind, normalized, tokens, topic = first.ifBlank { null }, confidence)
    }
}
