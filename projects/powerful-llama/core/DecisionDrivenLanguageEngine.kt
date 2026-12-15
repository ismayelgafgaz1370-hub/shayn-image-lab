package powerfulllama.core

/**
 * First response-construction layer driven by the central decision engine.
 *
 * It demonstrates composition instead of canned-answer lookup: the decision
 * layer chooses the path and the constructor assembles the output shape.
 */
class DecisionDrivenLanguageEngine(
    private val decisionEngine: ResponseDecisionEngine = ResponseDecisionEngine()
) : LanguageEngine {

    override fun respond(request: LanguageRequest): LanguageResponse {
        val decision = decisionEngine.decide(
            DecisionInput(request.text, request.context)
        )

        val response = when (decision.intent) {
            "empty" -> ""
            "greeting" -> "سلام! چطور می‌تونم کمکت کنم؟"
            "goodbye" -> "خداحافظ! هر وقت خواستی در خدمتم."
            "question" -> buildQuestionResponse(decision)
            "command" -> buildCommandResponse(decision)
            else -> buildStatementResponse(decision)
        }

        return LanguageResponse(
            text = response,
            intent = decision.intent,
            confidence = decision.confidence
        )
    }

    private fun buildQuestionResponse(decision: ResponseDecision): String {
        val topic = decision.topic.ifEmpty { "موضوع موردنظر" }
        return when (decision.structure) {
            ResponseStructure.STEPS ->
                "برای «$topic» می‌تونم پاسخ را مرحله‌به‌مرحله تنظیم کنم؛ ابتدا باید اطلاعات مرتبط بررسی شود."
            ResponseStructure.EXPLANATION ->
                "درباره «$topic» پاسخ باید بر پایه علت‌ها و ارتباط میان مفاهیم ساخته شود، نه یک جمله ثابت."
            ResponseStructure.DIRECT ->
                "درباره «$topic» ابتدا باید اطلاعات کافی برای پاسخ دقیق بررسی شود."
            else ->
                "درباره «$topic» باید اطلاعات مرتبط انتخاب و سپس پاسخ متناسب با پرسش ساخته شود."
        }
    }

    private fun buildCommandResponse(decision: ResponseDecision): String {
        val topic = decision.topic.ifEmpty { "درخواست" }
        return "درخواست «$topic» دریافت شد و مسیر اجرای مناسب برای آن انتخاب می‌شود."
    }

    private fun buildStatementResponse(decision: ResponseDecision): String {
        val topic = decision.topic.ifEmpty { "پیام" }
        return "پیام «$topic» در حالت گفتگویی پردازش شد."
    }
}
