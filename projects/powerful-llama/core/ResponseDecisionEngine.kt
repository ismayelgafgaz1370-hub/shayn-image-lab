package powerfulllama.core

/**
 * Central response-decision layer.
 *
 * The engine does not store a list of complete answers. It decides which
 * response materials to use, how much information to expose, and which
 * presentation shape to build from those materials.
 */
class ResponseDecisionEngine {

    fun decide(input: DecisionInput): ResponseDecision {
        val text = input.text.trim()
        val normalized = normalize(text)
        val intent = detectIntent(normalized)
        val questionKind = detectQuestionKind(normalized)
        val topic = extractTopic(normalized)

        val useMemory = input.context.isNotEmpty() &&
            (intent == "question" || intent == "statement" || intent == "command")

        val useKnowledge = intent == "question" || intent == "command"
        val useReasoning = questionKind == QuestionKind.WHY ||
            questionKind == QuestionKind.HOW ||
            questionKind == QuestionKind.WHAT ||
            questionKind == QuestionKind.YES_NO

        val length = when {
            intent == "greeting" || intent == "goodbye" -> ResponseLength.SHORT
            questionKind == QuestionKind.WHY || questionKind == QuestionKind.HOW ->
                ResponseLength.EXPLANATORY
            else -> ResponseLength.NORMAL
        }

        val structure = when {
            questionKind == QuestionKind.HOW -> ResponseStructure.STEPS
            questionKind == QuestionKind.WHY -> ResponseStructure.EXPLANATION
            questionKind == QuestionKind.YES_NO -> ResponseStructure.DIRECT
            intent == "command" -> ResponseStructure.ACTION
            else -> ResponseStructure.CONVERSATIONAL
        }

        val tone = when {
            intent == "greeting" -> ResponseTone.WARM
            intent == "goodbye" -> ResponseTone.WARM
            else -> ResponseTone.CLEAR
        }

        val symbols = when (structure) {
            ResponseStructure.STEPS -> listOf("1.", "2.", "3.")
            ResponseStructure.DIRECT -> emptyList()
            ResponseStructure.EXPLANATION -> listOf("•")
            else -> emptyList()
        }

        return ResponseDecision(
            intent = intent,
            questionKind = questionKind,
            topic = topic,
            useMemory = useMemory,
            useKnowledge = useKnowledge,
            useReasoning = useReasoning,
            length = length,
            structure = structure,
            tone = tone,
            symbols = symbols,
            confidence = confidence(intent, questionKind, topic)
        )
    }

    private fun normalize(value: String): String =
        value.lowercase()
            .replace('ي', 'ی')
            .replace('ك', 'ک')
            .replace(Regex("\\s+"), " ")
            .trim()

    private fun detectIntent(text: String): String = when {
        text.isEmpty() -> "empty"
        text in setOf("سلام", "درود", "hello", "hi") ||
            text.startsWith("سلام ") -> "greeting"
        text.contains("خداحافظ") || text == "bye" -> "goodbye"
        text.endsWith("?") || text.contains("؟") ||
            text.startsWith("چرا ") || text.startsWith("چطور ") ||
            text.startsWith("چگونه ") || text.startsWith("کجا ") ||
            text.startsWith("کی ") || text.startsWith("چه کسی ") ||
            text.startsWith("چی ") || text.startsWith("آیا ") -> "question"
        text.startsWith("لطفا ") || text.startsWith("لطفاً ") ||
            text.startsWith("بگو ") || text.startsWith("انجام ") ||
            text.startsWith("بساز ") || text.startsWith("بررسی ") -> "command"
        else -> "statement"
    }

    private fun detectQuestionKind(text: String): QuestionKind = when {
        text.startsWith("چرا ") -> QuestionKind.WHY
        text.startsWith("چطور ") || text.startsWith("چگونه ") -> QuestionKind.HOW
        text.startsWith("کجا ") -> QuestionKind.WHERE
        text.startsWith("کی ") || text.startsWith("چه زمانی ") -> QuestionKind.WHEN
        text.startsWith("چه کسی ") -> QuestionKind.WHO
        text.startsWith("چی ") || text.startsWith("چه ") -> QuestionKind.WHAT
        text.startsWith("آیا ") -> QuestionKind.YES_NO
        else -> QuestionKind.NONE
    }

    private fun extractTopic(text: String): String {
        val stopWords = setOf("چرا", "چطور", "چگونه", "کجا", "کی", "چه", "چی", "آیا", "است", "هست")
        return text.split(" ")
            .filter { it.length > 2 && it !in stopWords }
            .take(4)
            .joinToString(" ")
    }

    private fun confidence(intent: String, kind: QuestionKind, topic: String): Double {
        var score = when (intent) {
            "greeting", "goodbye" -> 0.99
            "question" -> 0.72
            "command" -> 0.70
            "statement" -> 0.55
            else -> 1.0
        }
        if (kind != QuestionKind.NONE) score += 0.08
        if (topic.isNotEmpty()) score += 0.07
        return score.coerceAtMost(0.99)
    }
}

data class DecisionInput(
    val text: String,
    val context: List<ConversationTurn> = emptyList()
)

data class ResponseDecision(
    val intent: String,
    val questionKind: QuestionKind,
    val topic: String,
    val useMemory: Boolean,
    val useKnowledge: Boolean,
    val useReasoning: Boolean,
    val length: ResponseLength,
    val structure: ResponseStructure,
    val tone: ResponseTone,
    val symbols: List<String>,
    val confidence: Double
)

enum class QuestionKind { NONE, WHY, HOW, WHERE, WHEN, WHO, WHAT, YES_NO }
enum class ResponseLength { SHORT, NORMAL, EXPLANATORY }
enum class ResponseStructure { DIRECT, EXPLANATION, STEPS, ACTION, CONVERSATIONAL }
enum class ResponseTone { CLEAR, WARM }
