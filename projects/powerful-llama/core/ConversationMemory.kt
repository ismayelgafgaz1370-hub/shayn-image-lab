package powerfulllama.core

data class MemoryTurn(val role: String, val text: String)

class ConversationMemory(private val maxTurns: Int = 24) {
    private val turns = ArrayDeque<MemoryTurn>()

    fun add(role: String, text: String) {
        turns.addLast(MemoryTurn(role, text))
        while (turns.size > maxTurns) turns.removeFirst()
    }

    fun recent(): List<MemoryTurn> = turns.toList()

    fun relevant(tokens: List<String>, limit: Int = 6): List<MemoryTurn> =
        turns.asSequence()
            .map { turn -> turn to tokens.count { token -> turn.text.contains(token, ignoreCase = true) } }
            .filter { it.second > 0 }
            .sortedByDescending { it.second }
            .take(limit)
            .map { it.first }
            .toList()
}
