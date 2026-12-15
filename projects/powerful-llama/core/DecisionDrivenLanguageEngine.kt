package powerfulllama.core

/**
 * Runtime that delegates decisions to the central brain and constructs
 * responses from reusable language materials.
 */
class DecisionDrivenLanguageEngine(
    private val decisionEngine: ResponseDecisionEngine = ResponseDecisionEngine(),
    private val composer: ResponseComposer = ResponseComposer()
) : LanguageEngine {

    override fun respond(request: LanguageRequest): LanguageResponse {
        val decision = decisionEngine.decide(
            DecisionInput(request.text, request.context)
        )
        val response = composer.compose(decision)

        return LanguageResponse(
            text = response,
            intent = decision.intent,
            confidence = decision.confidence
        )
    }
}
