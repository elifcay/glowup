# GlowUp kurulum rehberi

Toplam süre yaklaşık 20 dakika, maliyet 0 TL.

## 1. Supabase projesi

1. [supabase.com](https://supabase.com/dashboard) → **New project** (bölge: Frankfurt / eu-central-1). Veritabanı şifresini bir yere not et.
2. **SQL Editor → New query** → `supabase/schema.sql` dosyasının tamamını yapıştır → **Run**.
3. **Edge Functions → Deploy a new function → Via Editor**. Adı tam olarak `reminders` olsun. `supabase/functions/reminders/index.ts` içeriğini yapıştır → **Deploy**.
4. Fonksiyonun **Details / Settings** sayfasında **Verify JWT** (Enforce JWT verification) seçeneğini **kapat** ve kaydet. (Fonksiyon kendi güvenliğini yönetir; açık kalırsa zamanlayıcı ve uygulama onu çağıramaz.)
5. **SQL Editor**'de `supabase/cron.sql` içeriğini yapıştır, `PROJE_REF` yerine kendi proje kimliğini yaz → **Run**. Bu, hatırlatıcıyı 5 dakikada bir çalıştırır.
6. **Authentication → URL Configuration → Site URL**: uygulamanın adresi (ör. `https://KULLANICI.github.io/glowup/`).
7. **Project Settings → API**: **Project URL** ve **anon / publishable key** değerlerini `js/config.js` içine yaz. `service_role` / secret anahtarını asla yazma.

8. **Arkadaşlar (isteğe bağlı):** **SQL Editor**'de `supabase/usernames.sql` daha önce çalıştırıldıysa, `supabase/friends.sql` dosyasının tamamını yapıştır → **Run**. Çalıştırılmazsa uygulama arkadaşlar bölümünü göstermez. İlerleme ve alkış için ardından `supabase/progress.sql` dosyasını da aynı şekilde çalıştır.

## 2. Yayınlama (GitHub Pages)

1. Kodu `glowup` adlı **public** bir GitHub reposuna yükle.
2. Repo → **Settings → Pages → Build and deployment**: Source = *Deploy from a branch*, Branch = `main`, klasör `/ (root)` → **Save**.
3. Birkaç dakika sonra uygulama `https://KULLANICI.github.io/glowup/` adresinde açılır.

## 3. Telefona kurulum

- **iPhone (iOS 16.4+):** Linki **Safari**'de aç → Paylaş → **Ana Ekrana Ekle** → uygulamayı ana ekrandaki simgeden aç → hesap aç → Profil → **Bildirimleri aç**.
- **Android:** Linki **Chrome**'da aç → menü → **Uygulamayı yükle / Ana ekrana ekle** → Profil → **Bildirimleri aç**.

Arkadaşların için sadece linki paylaşman yeterli; herkes kendi hesabını açar ve sadece kendi verisini görür. Arkadaş olanlar birbirinin sadece kullanıcı adını, fotoğrafını ve kendisine gönderilen rutinleri görür.

## Notlar

- Ücretsiz Supabase projesi 7 gün hiç kullanılmazsa duraklatılır; panelden **Restore** ile geri açılır. Her gün kullanıldığı sürece sorun olmaz.
- Bildirimler zamanlayıcı nedeniyle en fazla ~5 dakika gecikebilir.
- Yedek: Profil → **Tümünü dışa aktar**.
