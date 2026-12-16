package powerfulllama.core

/**
 * Builds output from selected language materials and the response plan.
 */
class ResponseComposer(
    private val materialStore: ResponseMaterialStore = InMemoryResponseMaterialStore()
) {
    fun compose(decision: ResponseDecision): String {
        if (decision.intent == "empty") return ""
        if (decision.intent == "greeting") return "سلام! خوش اومدی. چطور می‌تونم کنارت باشم؟"
        if (decision.intent == "goodbye") return "خداحافظ! هر وقت خواستی ادامه می‌دیم."

        when (decision.emotion) {
            HumanEmotion.SAD -> return "می‌فهمم که حالت خوب نیست. اگر دوست داری، از چیزی که ناراحتت کرده بگو؛ گوش می‌دم."
            HumanEmotion.HAPPY -> return "چه خوب 😊 خوشحالم که حالت خوبه. دوست داری تعریف کنی چه اتفاقی افتاده؟"
            HumanEmotion.ANGRY -> return "می‌فهمم که عصبانی شدی. بیا بدون عجله موضوع و راه‌های ممکن رو بررسی کنیم."
            HumanEmotion.AFRAID -> return "نگرانیت قابل درکه. بیا موضوع رو قدم‌به‌قدم باز کنیم تا ببینیم چه چیزی واقعاً قابل کنترل است."
            HumanEmotion.TIRED -> return "به نظر میاد خسته‌ای. می‌تونیم مسئله رو ساده‌تر کنیم و فقط روی مهم‌ترین بخش تمرکز کنیم."
            HumanEmotion.AFFECTIONATE -> return "این حرفت صمیمی بود ❤️ من هم از ادامه این گفت‌وگو خوشحال می‌شم."
            HumanEmotion.NEUTRAL -> Unit
        }

        val materials = materialStore.find(decision.topicTokens)
        val base = materials.firstOrNull()?.text ?: defaultBase(decision)
        val constraintText = if (decision.constraints.isNotEmpty())
            " با درنظرگرفتن " + decision.constraints.joinToString("، ") { it.value } + "."
        else ""
        val reasoningText = if (decision.useReasoning)
            " مسیر استدلال را هم بررسی می‌کنم: " + decision.reasoningSteps.joinToString(" ← ") + "."
        else ""

        return when (decision.structure) {
            ResponseStructure.STEPS ->
                "$base ابتدا اطلاعات مرتبط را مشخص می‌کنم، سپس مراحل را مرتب می‌کنم و در پایان نتیجه را بررسی می‌کنم.$constraintText$reasoningText"
            ResponseStructure.EXPLANATION ->
                "$base سپس رابطه میان علت‌ها و نتیجه را روشن می‌کنم.$constraintText$reasoningText"
            ResponseStructure.DIRECT ->
                base
            ResponseStructure.ACTION ->
                "$base سپس اقدام مناسب را بر اساس اطلاعات موجود تنظیم می‌کنم.$constraintText$reasoningText"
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
