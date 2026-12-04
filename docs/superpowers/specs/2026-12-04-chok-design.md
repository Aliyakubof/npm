# "Chok" dizayn yo'nalishi — qisqa dizayn hujjati

**Sana:** 2026-12-04 · **Holat:** foydalanuvchi tasdiqlagan (A yo'nalishi)

## Maqsad va sabab
Hozirgi UI toza, lekin umumiy "AI shablon" ko'rinishida (krem fon, yashil aksent, mono raqamlar, har kartada fade-up).
Hakamlar va oddiy fabrika egasi bir qarashda "bu tekstil uchun qilingan" deb tushunishi kerak. Dizayn tili
tikuv, mato va ipdan olinadi: **buyurtmaning yo'li — tikuv choki**. Ip qayerda uzilgan bo'lsa, muammo o'sha yerda.

## Maqsadlar
- Har bir buyurtma uchun 4 bosqichli **chok chizig'i**: Bichish, Tikish, OTK, Qadoq. Bajarilgan qism zich "chok", qolgani siyrak punktir.
- Hisobda farq bo'lsa (`balanceDiscrepancyQty > 0`) OTK bosqichida **uzilish** va "N ta yo'qolgan" yozuvi.
- Yangi palitra va bitta shrift (Onest), mono shrift olib tashlanadi.
- Bitta orkestrlangan animatsiya: chok "tikiladi" (chiziq chapdan o'ngga to'ladi). Boshqa avtomatik harakatlar olib tashlanadi.
- Telefonda (360px) qulay: tugmalar kamida 44px balandlik.

## Maqsad emas
- Backend, API kontrakt, Telegram bot, sahifalar soni (2 tab) o'zgarmaydi.
- Yangi npm paket qo'shilmaydi.

## Anti-maqsadlar (bular bo'lsa — muvaffaqiyatsizlik)
- Ma'lumot ko'payib, ekran murakkablashsa.
- Uzilish faqat qizil rang bilan ko'rsatilsa (rang ko'rlik uchun matn va bo'shliq ham bo'lishi shart).
- Naqsh/bezak qo'shilib, "suvenir" ko'rinishga o'tsa.

## Tokenlar
| Nomi | Hex | Roli |
|---|---|---|
| `paxta` | `#FAFAF7` | sahifa foni |
| `mato` | `#FFFFFF` | karta foni |
| `ip` | `#D9D7D0` | hoshiya, punktir chok |
| `siyoh` | `#1C1D22` | asosiy matn |
| `kulrang` | `#6B6A64` | ikkinchi darajali matn |
| `indigo` | `#2C3E7A` | asosiy tugma, bajarilgan chok |
| holat | `#B42318` / `#B45309` / `#2F7A4D` | Xavfli / Diqqat / Joyida — faqat holat uchun |

**Shrift:** Onest 400/500/600/700 (Google Fonts). Raqamlar `font-variant-numeric: tabular-nums`.
Shkala: 13 / 15 / 17 / 22 / 34 px.

## Yondashuvlar (ko'rib chiqilgan)
- **A. Chok** — tanlandi: mavzuga xos, muammoni ko'rsatadi, sodda.
- B. Atlas naqshi — rad etildi: "suvenir" xavfi, anor rangi qizil holat bilan adashadi.
- C. Seh taxtasi — rad etildi asosiy uslub sifatida; undan faqat katta tugmalar va mobil moslashuv olindi.

## Quruvchiga qoldirilganlar
SVG yoki div bilan chizish, aniq px oraliqlar, ikonka tanlovi (lucide ichidan).
