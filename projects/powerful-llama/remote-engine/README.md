# Remote Engine

این پوشه فقط Adapter ارتباطی موتور زبان است.

## اجرا

نیاز به dependency خارجی ندارد:

```bash
node server.js
```

پیش‌فرض روی پورت 8080 اجرا می‌شود.

## مسیرها

- `GET /health`
- `POST /v1/chat`

## نکته

`engine.js` مستقل از HTTP است. بنابراین در آینده می‌توان همان موتور را داخل Android Runtime قرار داد یا از طریق Adapter دیگری فراخوانی کرد، بدون بازنویسی منطق زبان.
