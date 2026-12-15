package powerfulllama.core

/**
 * Pure language-engine boundary.
 *
 * No Android, HTTP, WebView, GPU, or external LLM dependency belongs here.
 * Adapters may call this interface locally or remotely.
 */
interface LanguageEngine {
    fun respond(request: LanguageRequest): LanguageResponse
}

data class LanguageRequest(
    val text: String,
    val conversationId: String? = null,
    val context: List<ConversationTurn> = emptyList()
)

data class ConversationTurn(
    val role: String,
    val text: String
)

data class LanguageResponse(
    val text: String,
    val intent: String? = null,
    val confidence: Double = 0.0
)
