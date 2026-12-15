package powerfulllama.core

/**
 * First deterministic runtime.
 *
 * This intentionally starts small: the architecture is established before
 * the knowledge base is expanded. No model inference is performed here.
 */
class RuleLanguageEngine : LanguageEngine {
    override fun respond(request: LanguageRequest): LanguageResponse {
        val normalized = request.text.trim().lowercase()

        return when {
            normalized.isEmpty() ->
                LanguageResponse("", "empty", 1.0)

            normalized in setOf("سلام", "درود", "hello", "hi") ->
                LanguageResponse("سلام! چطور می‌تونم کمکت کنم؟", "greeting", 1.0)

            normalized.contains("خداحافظ") || normalized == "bye" ->
                LanguageResponse("خداحافظ! هر وقت خواستی در خدمتم.", "goodbye", 1.0)

            else ->
                LanguageResponse(
                    "پیامت دریافت شد؛ موتور زبان هنوز در مرحله ساخت دانش و منطق مکالمه است.",
                    "unknown",
                    0.1
                )
        }
    }
}
