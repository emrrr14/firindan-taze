# Fırından Taze

# Fırından Taze: three AI mini tools for teachers and students (Turkish UI)

## What this is
A small, polished web app with three AI tools that share one lesson context. It is a case-study prototype for Madlen (an AI platform for teachers in Türkiye). Users are non-technical K-12 teachers and students aged 10 to 18. No login. All UI copy is Turkish (use `<html lang="tr">`).

The idea: the teacher picks a class level and a topic once (the "tepsi", a baking tray), then all three tools know it:
1. Hazırla: Ders Hazırlığı (lesson prep assistant, for the teacher)
2. Sor: Öğrenci Sohbeti (student chatbot)
3. Değerlendir: Kompozisyon Değerlendirme (essay grader, for the teacher)

A principle that must be visible in the UI: AI output is a draft ("hamur", raw dough); the teacher reviews and approves it ("pişti", baked). The teacher always has the final say.

## Build order
In THIS turn build: the design system, the app shell, the home page with the shared lesson context, the AI backend plumbing, and tool 1 (Ders Hazırlığı) fully working end to end. Create the routes for tools 2 and 3 with their page frame and an honest empty state ("Bu araç birazdan hazır."); I will send their detailed specs in the next messages. Do not add features I did not ask for.

## Design system "Fırın"
Direction: a small neighbourhood bakery where lessons come out fresh. Warm, calm, friendly but not childish (it must work for a 40-year-old teacher and a 12-year-old student). The metaphor lives in three places only: (1) the tray lesson strip, (2) the dough to baked draft/approved states, (3) the loading state. Everything else is quiet and plain. No other bakery puns.

Colors (define as CSS variables and Tailwind theme tokens; use exactly these):
- krem #FFF8E7: page background
- beyaz #FFFFFF: card surface
- hamur #F6E7C8: draft surface (pale dough)
- tereyagi #FFEFC2: soft highlight panels, selected chips
- bal #E8A020: golden accent for the approved border, progress, small marks. Never a text color, never a large background.
- kabuk #3B2412: primary text (deep cocoa instead of black)
- karamel #8A4B12: secondary text, icons, "geliştir" feedback
- cini #17676B: the ONLY cool color. Primary buttons, links, focus rings. Hover #0F5356. Tint #DDEFEF.
- fistik #3A6629 on tint #E6F0D8: positive feedback ("güçlü")
- tugla #A8402E: system and form errors only
- cizgi #EAD9B5: 1px borders

Color rules (they come from color-psychology constraints for a learning tool; keep them):
- Large surfaces stay pale and low-saturation. No saturated yellow or orange backgrounds.
- cini is reserved for primary actions and focus so it stands out against the warm palette. One primary button per view.
- Never use red for pedagogical feedback or scores. Strengths = fistik, things to improve = karamel. Always pair color with an icon and a text label (never color alone).
- All text meets WCAG AA (4.5:1). Do not use opacity to dim text.

Typography:
- Headings: "Baloo 2" (weights 500 and 600). Body and UI: "Atkinson Hyperlegible Next" (fallback "Atkinson Hyperlegible", then system-ui). Load from Google Fonts including the latin-ext subset. Both must render Turkish letters (ğ, ş, ı, İ, ö, ü, ç); if either does not, tell me instead of silently swapping.
- Sentence case everywhere. NEVER use `text-transform: uppercase` or letter-spaced caps labels (the Turkish dotted İ breaks).
- Body 16 to 17px, line-height 1.6, max line length about 70 characters.

Shape and layout:
- Left-aligned, single reading column (max-width about 760px); the lesson plan result may use two columns on desktop.
- Radius: 14px cards, 10px inputs and buttons, pills for chips. 1px cizgi borders. No drop shadows except a subtle one on the sticky strip. No gradients, no glassmorphism, no emoji.
- Signature element (spend the boldness here only): an original scalloped madeleine-shell shape drawn as simple inline SVG (a rounded shell with 5 ridges). Use it for the three station markers in the tray strip and for the loader. Do NOT use Madlen's logo, mascot or any existing brand asset.
- Icons: lucide, 18 to 20px, stroke 1.75.

Motion, only where it means something: (1) Loader: three shells that rise gently one after another with the text "Fırında…", loop 1.4s or less. (2) Approve: the block's surface changes from hamur to beyaz and its border from dashed karamel to solid bal in about 200ms. Respect prefers-reduced-motion (static state, no animation).

Copy tone: plain, warm, short Turkish. Buttons say what happens ("Ders planını hazırla", "Onayla", "Kopyala"). Errors say what went wrong and what to do, without apologies.

## App shell
- Header: wordmark "Fırından Taze" (Baloo 2) with the shell mark; on the right a small text link "Hakkında" that opens a short dialog (text below).
- Sticky "tepsi" strip under the header: shows the current lesson context as two editable chips, for example "7. sınıf" and "Kuvvet ve enerji", plus three station tabs with shell markers: "Hazırla", "Sor", "Değerlendir" (these are the navigation). Active station: cini text and a filled shell. On mobile the three stations become a bottom tab bar and the context chips stay on top.
- Lesson context = { sinif: 1 to 12, konu: string (2 to 80 chars), ders?: string }. Store it in localStorage so it survives a reload. Changing it anywhere updates all tools.
- Footer: "Madlen Growth26 case study için hazırlanmış bir prototiptir. Madlen'in resmî ürünü değildir. Yapay zekâ taslak üretir; son karar öğretmendedir."
- "Hakkında" dialog text: "Bu üç araç aynı dersi paylaşır: önce hazırla, sonra öğrenciye sordur, sonra değerlendir. Yazdıklarınız saklanmaz; yalnızca yanıt üretmek için yapay zekâya gönderilir. Öğrenci adı gibi kişisel bilgi yazmayın."

## Home page (/)
The hero is the tray itself, not a marketing hero. Heading "Bugün hangi dersi pişiriyoruz?", then a form with two fields: "Sınıf" (select 1 to 12, options like "7. sınıf") and "Konu" (text input, placeholder "Örn. Kuvvet ve enerji"), and the primary button "Dersi tepsiye koy". Below it, three example chips that fill the form: "5. sınıf, Kesirler", "7. sınıf, Kuvvet ve enerji", "10. sınıf, Tanzimat edebiyatı".
Once a context exists, show three station cards (shell marker, name, one sentence, who it is for):
- Hazırla: "Konu ve sınıftan, derse hazır bir plan." (öğretmen için)
- Sor: "Öğrenci sorar; cevap yerine ipucu alır." (öğrenci için)
- Değerlendir: "Kompozisyonu yapıştır, yapılandırılmış geri bildirim al." (öğretmen için)
Validation: both fields required; inline messages "Sınıf seçin." and "Konu yazın (en az 2 karakter)."

## Tool 1: Ders Hazırlığı (/hazirla)
Input: uses the lesson context (sinif, konu). Optional fields in a collapsed "İsteğe bağlı" row: "Ders" (text, for example Fen bilimleri) and "Süre" (select 40 or 80 dk, default 40). Primary button "Ders planını hazırla".

Output, rendered as one recipe card with a scalloped top edge and plain section names:
1. "Hedefler": exactly 3 learning objectives, each starting with an observable verb.
2. "Anahtar kavramlar": 4 to 6 items, each a term plus a one-sentence, grade-appropriate definition.
3. "5 slayt": exactly 5 slide cards in order; each has a title, 2 to 4 bullets, and a "Görsel önerisi" (one concrete image or diagram idea) shown in a small dashed sketch box with an image icon.
4. "Tartışma soruları": 2 to 3 questions, each with a one-line "Neyi düşündürür" note.
5. "Sık yapılan yanlış": one common student misconception about the topic and how to address it.
6. "Kontrol notu": one line telling the teacher what to double-check.

Draft to approve behaviour (important):
- Every block (Hedefler, Anahtar kavramlar, each of the 5 slides separately, Tartışma soruları, Sık yapılan yanlış; 9 blocks in total; Kontrol notu is a plain note, not a block) first appears as a draft: hamur background, dashed karamel border, and a small pill "Taslak" with a pencil icon.
- Each block has "Düzenle" (inline editing of all its text, with "Kaydet" and "Vazgeç") and "Onayla". An approved block has a beyaz background, a solid bal border and a pill "Onaylandı" with a check icon; "Düzenle" reopens it.
- Each block also has "Yeniden üret" in a small overflow menu; it regenerates only that block and keeps the rest.
- A progress line above the card: "9 bölümden 3'ü onaylandı" with a thin bal progress bar.
- Actions under the card: "Kopyala" and "Yazdır". While some blocks are still drafts these still work, but the copied or printed text marks those blocks with "(taslak)". There is no "approve all" button.
- Print stylesheet: clean A4, no navigation, strip or buttons, black text.
- After a plan exists show two secondary links: "Bu konuda öğrenci sohbetini aç" (/sor) and "Bu konuda kompozisyon değerlendir" (/degerlendir).
- Keep the last generated plan in localStorage so a reload does not lose it; "Yeni plan" clears it after a confirmation.
- Empty state before generation: one sentence and the button, no fake content.

## AI backend
- Use Lovable Cloud edge functions and the Lovable AI Gateway (no user-provided API keys, nothing AI-related in the browser). Put the model id in one constant and pick the gateway's recommended fast, capable text model.
- One edge function per tool. This turn: `ders-plani`. Validate input with zod (sinif 1 to 12, konu 2 to 80 chars, ders up to 40 chars, sure 40 or 80, optional `sadece` naming the single block to regenerate together with the current plan).
- Use structured output (tool calling or a JSON schema) and validate the model's JSON with zod on the server. If validation fails, retry once automatically; if it fails again return a typed error.
- Timeout 45s. Simple per-IP rate limit: 20 requests per 10 minutes, error code "limit".
- Do not store or log the user's text.
- Typed errors the UI handles with Turkish messages and a "Yeniden dene" button: network ("Bağlantı kurulamadı. İnternetinizi kontrol edip yeniden deneyin."), timeout ("Yanıt gecikti. Yeniden deneyin."), limit ("Çok sık istek geldi. Birkaç dakika sonra yeniden deneyin."), invalid ("Yanıt beklenen biçimde gelmedi. Yeniden deneyin.").

System prompt for `ders-plani` (Turkish; use it as written and fill the variables):
"""
Deneyimli bir öğretmene ders hazırlığında yardım eden bir asistansın. {sinif}. sınıf düzeyinde, "{konu}" konusunda {sure} dakikalık bir ders için plan taslağı hazırla. (Ders verildiyse: Ders: {ders}.)
Kurallar:
- Türkçe yaz. Dili ve derinliği {sinif}. sınıf öğrencisinin yaşına göre ayarla.
- Türkiye'deki öğretim programının bu sınıf düzeyindeki kapsamının dışına çıkma. Kazanım kodu ya da resmî belge numarası uydurma.
- Hedefler gözlenebilir bir fiille başlasın (açıklar, karşılaştırır, hesaplar gibi).
- Tam 5 slayt yaz: merak uyandıran giriş, kavram, örnek, uygulama, özet ve çıkış. Her slayt için sınıfta gerçekten gösterilebilecek tek bir somut görsel öner.
- Tartışma soruları tek doğru cevabı olmayan, öğrenciyi düşündüren sorular olsun.
- Bu konuda öğrencilerin sık düştüğü bir kavram yanılgısını ve nasıl ele alınacağını yaz.
- Emin olmadığın bir bilgi varsa kontrol notunda belirt. Bu bir taslaktır; öğretmen düzenleyip onaylayacak.
- Kişisel veri, marka adı ve telifli içerik kullanma.
"""

## Quality bar (check before you finish)
- Works at 360px wide with no horizontal scroll; tap targets at least 44px; the tray strip never covers content.
- Visible keyboard focus (2px cini ring); every control reachable by keyboard; form errors announced to screen readers.
- Every async button shows a loading state and cannot be double-submitted.
- No lorem ipsum, no placeholder images, no English strings anywhere in the UI.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://firindan-taze.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a6b1fbcc-dd1a-46d9-9a39-ac02ddf72095).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
