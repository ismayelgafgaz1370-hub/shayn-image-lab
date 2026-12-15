# Remote Language Engine Protocol

نسخه قرارداد: 1

## Request

```json
{
  "protocol": 1,
  "conversationId": "optional-id",
  "message": "متن کاربر",
  "context": {
    "recentMessages": []
  },
  "locale": "fa-IR"
}
```

## Response

```json
{
  "protocol": 1,
  "ok": true,
  "reply": "پاسخ تولیدشده",
  "engine": {
    "name": "powerful-language-engine",
    "version": "0.1.0"
  }
}
```

## Error

```json
{
  "protocol": 1,
  "ok": false,
  "error": {
    "code": "INVALID_REQUEST",
    "message": "درخواست نامعتبر است"
  }
}
```

## اصل مهم

Shayn فقط این قرارداد را می‌شناسد. بنابراین تغییرات داخلی موتور، دیتابیس زبان، الگوریتم بازیابی یا منطق پاسخ‌سازی نباید نیازمند تغییر APK باشد؛ مگر اینکه قرارداد نسخه جدیدی معرفی شود.
