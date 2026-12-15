package powerfulllama.core

data class ResponsePlan(
    val strategy: String,
    val frame: SemanticFrame
)

class ResponsePlanner {
    fun plan(frame: SemanticFrame): ResponsePlan = when (frame.intent) {
        DialogueIntent.GREETING -> ResponsePlan("greeting", frame)
        DialogueIntent.FAREWELL -> ResponsePlan("farewell", frame)
        DialogueIntent.QUESTION -> ResponsePlan("answer_question", frame)
        DialogueIntent.COMMAND -> ResponsePlan("process_command", frame)
        DialogueIntent.STATEMENT -> ResponsePlan("acknowledge", frame)
        DialogueIntent.UNKNOWN -> ResponsePlan("clarify", frame)
    }
}
