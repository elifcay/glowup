# GlowUp ✨

Kişisel glow up ajandası ve hatırlatıcı: yüz yogası, antrenman (fitness uygulaması gibi, set set kayıt), cilt bakımı, takviyeler, yeni beceri hedefleri, kilo ve ölçü takibi. Türkçe ve İngilizce. iPhone ve Android'de ana ekrana eklenen web uygulaması (PWA) olarak çalışır.

- Derleme adımı yok: düz HTML/CSS/JS modülleri. Yerelde denemek için: `python3 -m http.server` → `http://localhost:8000`
- `js/config.js` boşsa **deneme modu** (veriler sadece cihazda). Doluysa Supabase hesapları, bulut eşitleme ve bildirimler devreye girer.
- Kurulum: [docs/KURULUM.md](docs/KURULUM.md)
- İçe aktarma formatı (Claude'a "bunu yükle" akışı): [docs/ICE_AKTARMA.md](docs/ICE_AKTARMA.md)

## Yapı

| Yol | İçerik |
| --- | --- |
| `js/app.js` | Yönlendirme, açılış |
| `js/store.js` | Cihazdaki veri + Supabase eşitleme |
| `js/model.js` | Günün planı, istatistikler, antrenman hesapları |
| `js/views/` | Ekranlar |
| `js/importer.js` | İçe / dışa aktarma |
| `sw.js` | Çevrimdışı önbellek ve push bildirimleri |
| `supabase/` | Veritabanı şeması, hatırlatıcı fonksiyonu, zamanlayıcı |
