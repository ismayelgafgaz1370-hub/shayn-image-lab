package powerfulllama.core

/**
 * Builds output from selected language materials and the response plan.
 */
class ResponseComposer(
    private val materialStore: ResponseMaterialStore = InMemoryResponseMaterialStore()
) {
    fun compose(decision: ResponseDecision): String {
        if (decision.intent == "empty") return ""
        if (decision.intent == "greeting") return "سلام! چطور می‌تونم کمکت کنم؟"
        if (decision.intent == "goodbye") return "خداحافظ! هر وقت خواستی در خدمتم."

        val materials = materialStore.find(decision.topicTokens)
        val base = materials.firstOrNull()?.text ?: defaultBase(decision)

        return when (decision.structure) {
            ResponseStructure.STEPS ->
                "$base ابتدا اطلاعات مرتبط را مشخص می‌کنم، سپس مراحل را مرتب می‌کنم و در پایان نتیجه را بررسی می‌کنم."
            ResponseStructure.EXPLANATION ->
                "$base سپس رابطه میان علت‌ها و نتیجه را روشن می‌کنم."
            ResponseStructure.DIRECT ->
                base
            ResponseStructure.ACTION ->
                "$base سپس اقدام مناسب را بر اساس اطلاعات موجود تنظیم می‌کنم."
            ResponseStructure.CONVERSATIONAL ->
                if (decision.tone == ResponseTone.WARM) "$base خوشحال می‌شوم ادامه بدهیم." else base
        }
    }

    private fun defaultBase(decision: ResponseDecision): String = when {
        decision.useReasoning -> "این درخواست به انتخاب اطلاعات مرتبط و استدلال مرحله‌ای نیاز دارد."
        decision.useMemory -> "از زمینه مرتبط گفت‌وگوی قبلی برای ساخت پاسخ استفاده می‌کنم."
        decision.useKnowledge -> "اطلاعات مرتبط را انتخاب می‌کنم و پاسخ متناسب می‌سازم."
        else -> "پیام را در قالب گفت‌وگویی پردازش می‌کنم."
    }
}
