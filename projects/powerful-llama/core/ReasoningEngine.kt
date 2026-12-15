package powerfulllama.core

data class ReasoningResult(
    val conclusion: String?,
    val steps: List<String>,
    val confidence: Double
)

class ReasoningEngine {
    fun reason(
        frame: SemanticFrame,
        knowledge: List<KnowledgeItem>,
        memory: List<MemoryTurn>
    ): ReasoningResult {
        val steps = mutableListOf<String>()
        if (frame.topic != null) steps += "موضوع اصلی: " + frame.topic
        if (knowledge.isNotEmpty()) steps += "دانش مرتبط بازیابی شد: " + knowledge.size + " مورد"
        if (memory.isNotEmpty()) steps += "زمینه مرتبط گفتگو پیدا شد: " + memory.size + " مورد"

        val conclusion = knowledge.firstOrNull()?.text
        val confidence = when {
            conclusion != null && memory.isNotEmpty() -> 0.9
            conclusion != null -> 0.8
            else -> 0.35
        }
        return ReasoningResult(conclusion, steps, confidence)
    }
}
