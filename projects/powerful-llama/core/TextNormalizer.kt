package powerfulllama.core

class TextNormalizer {
    fun normalize(input: String): String =
        input.trim()
            .replace('ي', 'ی')
            .replace('ى', 'ی')
            .replace('ك', 'ک')
            .replace(Regex("\\s+"), " ")

    fun tokenize(input: String): List<String> =
        normalize(input)
            .split(Regex("[^\\p{L}\\p{N}]+"))
            .filter { it.isNotBlank() }
}
