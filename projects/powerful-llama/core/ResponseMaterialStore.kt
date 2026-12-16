package powerfulllama.core

/**
 * Language materials are ingredients, not complete canned answers.
 */
data class ResponseMaterial(
    val id: String,
    val text: String,
    val tags: Set<String>,
    val priority: Int = 0
)

interface ResponseMaterialStore {
    fun find(tokens: List<String>, limit: Int = 8): List<ResponseMaterial>
}

class InMemoryResponseMaterialStore(
    private val materials: List<ResponseMaterial> = defaultMaterials()
) : ResponseMaterialStore {
    override fun find(tokens: List<String>, limit: Int): List<ResponseMaterial> =
        materials.map { material ->
            material to (material.tags.count { tokens.contains(it) } * 10 + material.priority)
        }.filter { it.second > 0 }
            .sortedByDescending { it.second }
            .take(limit)
            .map { it.first }

    companion object {
        private fun defaultMaterials() = listOf(
            ResponseMaterial("clarify", "برای پاسخ دقیق، موضوع را مشخص می‌کنم.", setOf("موضوع", "دقیق"), 2),
            ResponseMaterial("explain", "دلیل و ارتباط میان بخش‌های اصلی را توضیح می‌دهم.", setOf("دلیل", "توضیح", "چرا"), 2),
            ResponseMaterial("steps", "پاسخ را به چند مرحله روشن تقسیم می‌کنم.", setOf("مرحله", "چگونه", "چطور"), 2),
            ResponseMaterial("direct", "پاسخ مستقیم را در اولویت قرار می‌دهم.", setOf("پاسخ", "مستقیم"), 1),
            ResponseMaterial("context", "از اطلاعات مرتبط با گفت‌وگوی قبلی استفاده می‌کنم.", setOf("حافظه", "گفتگو", "قبلی"), 1),
            ResponseMaterial("verify", "پیش از ارائه پاسخ، سازگاری و کامل‌بودن آن بررسی می‌شود.", setOf("بررسی", "درست", "کامل"), 2),
            ResponseMaterial("sleep", "خواب و استراحت می‌توانند روی تمرکز، خلق‌وخو و عملکرد روزانه اثر بگذارند.", setOf("خواب", "استراحت", "تمرکز", "خلق", "عملکرد"), 3),
            ResponseMaterial("reason", "برای نتیجه‌گیری، اطلاعات مرتبط، فرض‌ها، علت‌ها و پیامدها را کنار هم می‌گذارم.", setOf("استدلال", "دلیل", "نتیجه", "پیامد", "اطلاعات"), 3),
            ResponseMaterial("constraint", "قیود و شرایط درخواست را قبل از انتخاب پاسخ در نظر می‌گیرم.", setOf("قید", "محدودیت", "شرط", "زمان", "هدف"), 3),
            ResponseMaterial("empathy", "احساس بیان‌شده را در لحن پاسخ در نظر می‌گیرم، بدون اینکه احساس انسانی را به خودم نسبت بدهم.", setOf("احساس", "غم", "شادی", "ترس", "نگرانی", "خشم"), 3)
        )
    }
}
