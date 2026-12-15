package powerfulllama.core

class ResponseVerifier {
    fun verify(response: String): String = response.trim().ifBlank {
        "برای پاسخ بهتر، لطفاً درخواستت را کمی دقیق‌تر بیان کن."
    }
}
