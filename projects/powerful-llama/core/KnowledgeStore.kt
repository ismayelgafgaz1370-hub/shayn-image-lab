package powerfulllama.core

data class KnowledgeItem(
    val id: String,
    val text: String,
    val tags: Set<String> = emptySet(),
    val priority: Int = 0
)

interface KnowledgeStore {
    fun search(query: SemanticFrame, limit: Int = 5): List<KnowledgeItem>
    fun add(item: KnowledgeItem)
}

class InMemoryKnowledgeStore : KnowledgeStore {
    private val items = mutableListOf<KnowledgeItem>()

    override fun add(item: KnowledgeItem) {
        items.removeAll { it.id == item.id }
        items += item
    }

    override fun search(query: SemanticFrame, limit: Int): List<KnowledgeItem> {
        val topic = query.topic?.lowercase()
        return items.asSequence()
            .map { item ->
                val topicHit = topic != null && item.tags.any { it.lowercase() == topic }
                val tokenHits = query.tokens.count { token ->
                    item.text.contains(token, ignoreCase = true) ||
                        item.tags.any { it.equals(token, ignoreCase = true) }
                }
                val score = (if (topicHit) 100 else 0) + tokenHits * 10
                Triple(item, score, tokenHits)
            }
            .filter { it.third > 0 || it.second >= 100 }
            .sortedByDescending { it.second + it.first.priority }
            .take(limit)
            .map { it.first }
            .toList()
    }
}
