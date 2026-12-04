# Tekstil Yordamchi — API Kontrakt

**Production (1-port + Cloudflare):** `.\serve.ps1` (`http://127.0.0.1:8000` -> `https://*.trycloudflare.com`)  
**Swagger UI:** `http://127.0.0.1:8000/docs`  
**Observability:** Har bir javobda `X-Process-Time-Ms` va `X-Request-ID` headerlari keladi.

---

## 1. Auth & Telegram OTP (`/api/auth/*`)

| Method | Path | Vazifasi | Himoya |
|---|---|---|---|
| `GET` | `/api/auth/me` | Joriy sessiya holati, bot nomi va faol Cloudflare linki | Ochiq (401 bermaydi) |
| `POST` | `/api/auth/login` | `.env` dagi `ADMIN_USERNAME` + `ADMIN_PASSWORD` bilan kirish (`HttpOnly` cookie) | PBKDF2-HMAC-SHA256 |
| `POST` | `/api/auth/login-telegram` | Botda `/kirish` orqali olingan 6 xonali 1 martalik kod bilan kirish | 5 daqiqa amal qiladi |
| `POST` | `/api/auth/logout` | Sessiyani bekor qilish va cookieni tozalash | — |
| `POST` | `/api/auth/telegram-link` | 10 daqiqalik `/boglash <KOD>` tokeni yaratish | Sessiya shart |
| `DELETE` | `/api/auth/telegram-link` | Menejer Telegram chatini hisobdan uzish | Sessiya shart |

---

## 2. Haqiqiy Boshqaruv va Seh Endpointlari (`/api/textile/*`)

Barcha boshqaruv endpointlari `tekstil_session` (`HttpOnly`) cookie orqali himoyalangan (webhook bundan mustasno).

| Method | Path | Vazifasi |
|---|---|---|
| `GET` | `/api/textile/dashboard` | Barcha real buyurtmalar, balans ogohlantirishlari, kadrlar, 4 haftalik kassa, hamkor sehlar (`ETag` / `304 Not Modified` qo'llaydi) |
| `POST` | `/api/textile/orders` | Yangi real buyurtma yaratish |
| `PATCH` | `/api/textile/orders/{order_id}` | Mavjud buyurtmani tahrirlash |
| `DELETE` | `/api/textile/orders/{order_id}` | Buyurtmani o'chirish |
| `PUT` | `/api/textile/settings` | Fabrika nomi, USD kursi, boshlang'ich kassa va haftalik xarajatni saqlash |
| `POST` / `DELETE` | `/api/textile/skills` / `/{skill_code}` | Haqiqiy xodimlar tarkibini qo'shish/yangilash/o'chirish |
| `POST` / `DELETE` | `/api/textile/subcontractors` / `/{partner_id}` | Haqiqiy hamkor sehlarni qo'shish/o'chirish |
| `POST` | `/api/textile/ingest` | Matn, diktovka yoki daftar rasmini tahlil qilib saqlash + fonda menejerlarga xabar yuborish |
| `POST` | `/api/textile/simulate` | What-If hisob-kitobi |
| `POST` | `/api/textile/apply` | Tanlangan yechimni bazaga yozish + fonda menejerlarga xabar yuborish |
| `GET` | `/api/textile/telegram/status` | Telegram bot ulanish holati |
| `POST` | `/api/textile/telegram/webhook` | Telegram Bot API webhook (`X-Telegram-Bot-Api-Secret-Token` tekshiruvi bilan) |
| `POST` | `/api/textile/telegram/poll-once` | Telegramdan kutilayotgan xabarlarni darhol tortish |
| `POST` | `/api/textile/pitch-deck` / `report-pdf` | Haqiqiy DB ma'lumotlaridan `.pptx` va `.pdf` yaratish |
| `GET` | `/api/textile/artifacts/{name}` | Yaratilgan faylni yuklab olish |
