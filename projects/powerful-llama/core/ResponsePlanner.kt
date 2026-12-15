package powerfulllama.core

enum class ResponseStrategy {
    GREETING, FAREWELL, ANSWER, EXECUTE, ACKNOWLEDGE, CLARIFY
}

data class ResponsePlan(
    val strategy: ResponseStrategy,
    val frame: SemanticFrame,
    val requiresKnowledge: Boolean = false,
    val requiresReasoning: Boolean = false
)

class ResponsePlanner {
    fun plan(frame: SemanticFrame): ResponsePlan = when (frame.intent) {
        DialogueIntent.GREETING -> ResponsePlan(ResponseStrategy.GREETING, frame)
        DialogueIntent.FAREWELL -> ResponsePlan(ResponseStrategy.FAREWELL, frame)
        DialogueIntent.QUESTION -> ResponsePlan(
            ResponseStrategy.ANSWER, frame,
            requiresKnowledge = true,
            requiresReasoning = frame.questionKind == QuestionKind.WHY || frame.questionKind == QuestionKind.HOW
        )
        DialogueIntent.COMMAND -> ResponsePlan(
            ResponseStrategy.EXECUTE, frame,
            requiresKnowledge = true,
            requiresReasoning = true
        )
        DialogueIntent.STATEMENT -> ResponsePlan(ResponseStrategy.ACKNOWLEDGE, frame)
        DialogueIntent.UNKNOWN -> ResponsePlan(ResponseStrategy.CLARIFY, frame)
    }
}
