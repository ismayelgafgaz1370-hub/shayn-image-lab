package powerfulllama.core

class IntelligentLanguageEngine(
    private val understanding: UnderstandingEngine = UnderstandingEngine(),
    private val planner: ResponsePlanner = ResponsePlanner(),
    private val verifier: ResponseVerifier = ResponseVerifier()
) : LanguageEngine {

    override fun respond(request: LanguageRequest): LanguageResponse {
        val frame = understanding.analyze(request.text)
        val plan = planner.plan(frame)

        val response = when (plan.strategy) {
            "greeting" -> "سلام! آماده‌ام درخواستت را بررسی کنم."
            "farewell" -> "خداحافظ."
            "answer_question" -> when (frame.questionKind) {
                QuestionKind.WHY -> "سؤال «چرا» تشخیص داده شد؛ برای پاسخ دقیق‌تر باید از پایگاه دانش و استدلال استفاده شود."
                QuestionKind.HOW -> "سؤال «چگونه» تشخیص داده شد؛ برای پاسخ دقیق‌تر باید مراحل و دانش مرتبط بازیابی شود."
                QuestionKind.WHERE -> "سؤال درباره مکان تشخیص داده شد."
                QuestionKind.WHEN -> "سؤال درباره زمان تشخیص داده شد."
                QuestionKind.WHO -> "سؤال درباره شخص یا هویت تشخیص داده شد."
                QuestionKind.WHAT -> "سؤال درباره چیستی یا موضوع تشخیص داده شد."
                QuestionKind.YES_NO -> "سؤال بله/خیر تشخیص داده شد."
                QuestionKind.NONE -> "سؤال تشخیص داده شد؛ برای پاسخ دقیق‌تر به بازیابی دانش نیاز است."
            }
            "process_command" -> "درخواست دستوری تشخیص داده شد و برای پردازش آماده است."
            "acknowledge" -> "پیامت دریافت شد؛ می‌توانم بر اساس دانش و زمینه آن را تحلیل کنم."
            else -> "لطفاً درخواستت را کمی دقیق‌تر بیان کن."
        }

        return LanguageResponse(
            text = verifier.verify(response),
            intent = frame.intent.name,
            confidence = frame.confidence
        )
    }
}
