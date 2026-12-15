package powerfulllama.core

enum class DialogueIntent { GREETING, FAREWELL, QUESTION, STATEMENT, COMMAND, UNKNOWN }
enum class QuestionKind { NONE, WHAT, WHO, WHERE, WHEN, WHY, HOW, YES_NO, WHICH }

data class SemanticFrame(
    val intent: DialogueIntent,
    val questionKind: QuestionKind,
    val normalizedText: String,
    val tokens: List<String>,
    val topic: String? = null,
    val confidence: Double = 0.0
)
