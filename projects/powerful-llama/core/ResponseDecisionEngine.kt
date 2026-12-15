package powerfulllama.core

/**
 * Central response-decision layer.
 *
 * It scores possible response paths and decides how the brain should
 * construct an answer instead of selecting one canned sentence.
 */
class ResponseDecisionEngine {
    fun decide(input: DecisionInput): ResponseDecision {
        val normalized = normalize(input.text)
        val intent = detectIntent(normalized)
        val questionKind = detectQuestionKind(normalized)
        val topicTokens = extractTopicTokens(normalized)
        val topic = topicTokens.joinToString(" ")

        val memoryScore = scoreMemory(input.context, topicTokens)
        val knowledgeScore = scoreKnowledge(intent, questionKind, topicTokens)
        val reasoningScore = scoreReasoning(intent, questionKind, topicTokens)

        val structure = chooseStructure(intent, questionKind, reasoningScore >= 0.45)
        val length = chooseLength(intent, questionKind)
        val tone = if (intent == "greeting" || normalized.contains("مرسی") || normalized.contains("ممنون"))
            ResponseTone.WARM else ResponseTone.CLEAR

        val lexicalMode = when {
            tone == ResponseTone.WARM -> LexicalMode.FRIENDLY
            questionKind == QuestionKind.WHY || questionKind == QuestionKind.HOW -> LexicalMode.EXPLANATORY
            intent == "command" -> LexicalMode.ACTION_ORIENTED
            length == ResponseLength.SHORT -> LexicalMode.COMPACT
            else -> LexicalMode.NEUTRAL
        }

        return ResponseDecision(
            intent = intent,
            questionKind = questionKind,
            topic = topic,
            topicTokens = topicTokens,
            useMemory = memoryScore >= 0.30,
            useKnowledge = knowledgeScore >= 0.35,
            useReasoning = reasoningScore >= 0.45,
            memoryScore = memoryScore,
            knowledgeScore = knowledgeScore,
            reasoningScore = reasoningScore,
            length = length,
            structure = structure,
            tone = tone,
            lexicalMode = lexicalMode,
            symbols = when (structure) {
                ResponseStructure.STEPS -> listOf("1.", "2.", "3.")
                ResponseStructure.EXPLANATION -> listOf("•")
                else -> emptyList()
            },
            confidence = confidence(intent, questionKind, topicTokens, memoryScore, knowledgeScore)
        )
    }

    private fun normalize(value: String): String =
        value.lowercase()
            .replace('ي', 'ی')
            .replace('ك', 'ک')
            .replace('ۀ', 'ه')
            .replace(Regex("[\u200c\u200f]"), " ")
            .replace(Regex("\s+"), " ")
            .trim()

    private fun detectIntent(text: String): String = when {
        text.isEmpty() -> "empty"
        text.matches(Regex("(سلام|درود|hello|hi)( .*)?")) -> "greeting"
        text.contains("خداحافظ") || text == "bye" || text == "فعلا" -> "goodbye"
        text.endsWith("?") || text.contains("؟") ||
            startsWithAny(text, "چرا", "چطور", "چگونه", "کجا", "کی", "چه کسی", "چی", "چه", "آیا") -> "question"
        startsWithAny(text, "لطفا", "لطفاً", "بگو", "انجام", "بساز", "بررسی", "توضیح بده", "کمک کن") -> "command"
        else -> "statement"
    }

    private fun detectQuestionKind(text: String): QuestionKind = when {
        startsWithAny(text, "چرا") -> QuestionKind.WHY
        startsWithAny(text, "چطور", "چگونه") -> QuestionKind.HOW
        startsWithAny(text, "کجا") -> QuestionKind.WHERE
        startsWithAny(text, "کی", "چه زمانی") -> QuestionKind.WHEN
        startsWithAny(text, "چه کسی") -> QuestionKind.WHO
        startsWithAny(text, "چی", "چه") -> QuestionKind.WHAT
        startsWithAny(text, "آیا") -> QuestionKind.YES_NO
        else -> QuestionKind.NONE
    }

    private fun startsWithAny(text: String, vararg prefixes: String): Boolean =
        prefixes.any { text == it || text.startsWith("$it ") }

    private fun extractTopicTokens(text: String): List<String> {
        val stopWords = setOf(
            "چرا", "چطور", "چگونه", "کجا", "کی", "چه", "چی", "آیا",
            "است", "هست", "بود", "شد", "شود", "برای", "از", "به", "در",
            "را", "که", "این", "آن", "یک", "من", "تو", "ما", "شما",
            "لطفا", "لطفاً", "بگو", "توضیح", "کن", "کردن"
        )
        return text.replace(Regex("[؟?!.،,]"), " ")
            .split(" ")
            .map { it.trim() }
            .filter { it.length > 2 && it !in stopWords }
            .distinct()
            .take(6)
    }

    private fun scoreMemory(context: List<ConversationTurn>, tokens: List<String>): Double {
        if (context.isEmpty() || tokens.isEmpty()) return 0.0
        val recent = context.takeLast(6)
        val joined = recent.joinToString(" ") { normalize(it.text) }
        val matches = tokens.count { joined.contains(it) }
        return ((matches.toDouble() / tokens.size) * 0.8 + recent.size.coerceAtMost(6) / 30.0)
            .coerceAtMost(1.0)
    }

    private fun scoreKnowledge(intent: String, kind: QuestionKind, tokens: List<String>): Double {
        if (tokens.isEmpty()) return 0.0
        var score = tokens.size.coerceAtMost(4) * 0.12
        if (intent == "question") score += 0.35
        if (kind != QuestionKind.NONE) score += 0.10
        return score.coerceAtMost(1.0)
    }

    private fun scoreReasoning(intent: String, kind: QuestionKind, tokens: List<String>): Double {
        var score = 0.0
        if (kind == QuestionKind.WHY || kind == QuestionKind.HOW) score += 0.60
        if (kind == QuestionKind.WHAT || kind == QuestionKind.YES_NO) score += 0.35
        if (intent == "command") score += 0.20
        if (tokens.size >= 2) score += 0.10
        return score.coerceAtMost(1.0)
    }

    private fun chooseStructure(intent: String, kind: QuestionKind, reasoning: Boolean): ResponseStructure = when {
        kind == QuestionKind.HOW -> ResponseStructure.STEPS
        kind == QuestionKind.WHY -> ResponseStructure.EXPLANATION
        kind == QuestionKind.YES_NO -> ResponseStructure.DIRECT
        intent == "command" -> if (reasoning) ResponseStructure.ACTION else ResponseStructure.DIRECT
        else -> ResponseStructure.CONVERSATIONAL
    }

    private fun chooseLength(intent: String, kind: QuestionKind): ResponseLength = when {
        intent == "greeting" || intent == "goodbye" -> ResponseLength.SHORT
        kind == QuestionKind.WHY || kind == QuestionKind.HOW -> ResponseLength.EXPLANATORY
        else -> ResponseLength.NORMAL
    }

    private fun confidence(
        intent: String,
        kind: QuestionKind,
        tokens: List<String>,
        memoryScore: Double,
        knowledgeScore: Double
    ): Double {
        var score = when (intent) {
            "greeting", "goodbye" -> 0.96
            "question" -> 0.58
            "command" -> 0.60
            "statement" -> 0.50
            else -> 1.0
        }
        if (kind != QuestionKind.NONE) score += 0.12
        if (tokens.isNotEmpty()) score += 0.08
        score += memoryScore * 0.08 + knowledgeScore * 0.08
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
    val topicTokens: List<String>,
    val useMemory: Boolean,
    val useKnowledge: Boolean,
    val useReasoning: Boolean,
    val memoryScore: Double,
    val knowledgeScore: Double,
    val reasoningScore: Double,
    val length: ResponseLength,
    val structure: ResponseStructure,
    val tone: ResponseTone,
    val lexicalMode: LexicalMode,
    val symbols: List<String>,
    val confidence: Double
)

enum class QuestionKind { NONE, WHY, HOW, WHERE, WHEN, WHO, WHAT, YES_NO }
enum class ResponseLength { SHORT, NORMAL, EXPLANATORY }
enum class ResponseStructure { DIRECT, EXPLANATION, STEPS, ACTION, CONVERSATIONAL }
enum class ResponseTone { CLEAR, WARM }
enum class LexicalMode { NEUTRAL, FRIENDLY, EXPLANATORY, ACTION_ORIENTED, COMPACT }
