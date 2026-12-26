# Fırından Taze

Öğretmen ve öğrenci için, aynı dersi paylaşan üç küçük yapay zekâ aracı.

**Canlı:** https://firindan-taze.lovable.app (giriş gerekmez)

Madlen Growth26 case study için hazırlanmış bir prototiptir; Madlen'in resmî ürünü değildir.

## Üç araç

Öğretmen sınıfı, dersi ve temayı bir kez seçer. Üç araç da bu dersi bilir.

| Araç | Kimin için | Ne yapar |
|---|---|---|
| **Hazırla** | Öğretmen | MEB temasına göre ders planı taslağı çıkarır: hedefler, kavramlar, 5 slayt, tartışma soruları. Sunum olarak açılır, PowerPoint olarak indirilir. |
| **Sor** | Öğrenci | Cevabı söylemeden, ipucu vererek düşündüren sohbet. |
| **Değerlendir** | Öğretmen | Öğrenci yazısına ölçüt ölçüt geri bildirim taslağı hazırlar. |

Öğrencinin takıldığı yer, kim olduğu yazılmadan öğretmene not olarak döner; bir sonraki ders buna göre şekillenir.

## Nelere dikkat edildi

- **Son söz öğretmende.** Yapay zekânın yazdığı her bölüm taslaktır. Öğretmen düzenler ve onaylar; onaylanmayan bölüm çıktıda "taslak" diye işaretlenir.
- **Çıktı olduğu gibi kabul edilmez.** Modelin yanıtı şemayla doğrulanır. İşlemler, sayılar, eksik çıkış sorusu ve sık görülen anlatım sorunları kurallarla aranır; şüpheli yer öğretmene gösterilir.
- **Yanlış görsel gösterilmez.** Slayt çizimlerini uygulama kendisi çizer. Çizemediği öneride nedenini öğretmene yazar.
- **Cevap erken görünmez.** Uygulama slaytında cevap, öğretmen açana kadar gizlidir.
- **Müfredat gerçektir.** Temalar ve öğrenme çıktıları MEB'in öğretim programları sitesinden alınmıştır (tymm.meb.gov.tr, 25 Aralık 2026).
- **Az veri.** Yazılanlar sunucuda saklanmaz, yanıt üretmek için yapay zekâya gönderilir. Planlar yalnızca kullanıcının tarayıcısında durur; sohbet ve kompozisyon sekme kapanınca silinir.

## Bilinen sınırlar

- Gerçek öğretmen ve öğrencilerle denenmedi.
- Kurallar bilgi doğruluğunu garanti etmez; plan derse girmeden okunmalıdır.
- Öğretmen ve öğrenci aynı tarayıcıyı kullanır. Öğrenci görünümü bir güvenlik sınırı değildir.
- 4, 8 ve 12. sınıflarda 2018 programının ünite adları kullanılır.

## Teknik

TanStack Start, React 19, Tailwind CSS 4, zod ve Vitest. Uygulama Lovable üzerinde çalışır. Model çağrıları yalnızca sunucudan, Lovable AI Gateway ile yapılır; ders planında GPT-5.4 Mini kullanılır.

```bash
bun install
bun run dev     # geliştirme sunucusu
bun run test    # birim testleri
bun run build   # derleme
```

Yapay zekâ yanıtları için sunucuda `LOVABLE_API_KEY` gerekir. Anahtar depoda yoktur; anahtarsız arayüz açılır, üretim çalışmaz.

Uygulama yapay zekâ yardımıyla (Lovable ve Claude) geliştirildi. Commit geçmişi olduğu gibi duruyor.
