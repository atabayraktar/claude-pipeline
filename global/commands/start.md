---
description: Baslatici: klasoru tanir, sorular sorar, dogru pipeline komutuna yonlendirir (mevcut proje / site yenileme / sifirdan site)
argument-hint: [istege bagli: kisa not]
---
On not (varsa): $ARGUMENTS


Bu komut calisinca izlenecek talimat.
Kullanici Turkce konusur; Turkce yaz, kisa ve net ol.

## Kurallar
- Sorulari TEK TEK degil, asagidaki adimlarda belirtilen gruplar halinde sor (AskUserQuestion kullan, secenekli).
- "karar sen" her soruda gecerli bir cevaptir.
- Kullanici zaten bir sey soylediyse (ornek: "su siteyi gelistirelim") o soruyu tekrar sorma.
- Kod yazmadan once sadece Adim 1-3'u yap. Asil is, secilen komuta devredilir.
- Pipeline komutlari (/site, /redesign, /adopt, /change) kuruludur; Skill araciyla cagir.

## Adim 1: Klasoru tani (sessiz, soru sormadan)
Su kontrolleri yap ve sonucu kendine not et:
- package.json, app/, pages/, src/, theme/ (Shopify: sections/, layout/theme.liquid) var mi? -> **DOLU klasor** / **BOS klasor**
- `.pipeline/project-map.md` var mi? -> proje zaten adopt edilmis
- `.pipeline/brief.md` veya `.pipeline/progress.md` var mi? -> yarim kalmis is olabilir; varsa once "Kaldigimiz yerden devam mi, yeni is mi?" diye sor
- Git var mi, agac kirli mi? (sadece not al)
- Yigin: Next.js mi Shopify mi baska mi?

Bulgulari 3 satirda kullaniciya soyle ("Bu klasor: dolu Next.js projesi, adopt edilmemis" gibi).

## Adim 2: Ana soru
AskUserQuestion ile sor. Adim 1'e gore secenekleri sirala, uygun olani ilk koy:

**Ne yapiyoruz?**
1. **Mevcut projeyi gelistir / degistir** (bu klasorde calisan bir proje var)
2. **Musterinin mevcut canli sitesini yenile** (URL var, UI bastan yapilacak)
3. **Sifirdan yeni site** (eski site yok)
4. **Sadece projeyi tanisin** (haritala, bir sey degistirme)

Eslesme kurallari:
- BOS klasor + secim 1 -> uyar: "Klasor bos, gelistirilecek bir sey yok. Eski site URL'i var mi (secenek 2) yoksa sifirdan mi (secenek 3)?"
- DOLU klasor + secim 3 -> uyar: "Burada kod var, /site mevcut projede calismaz. Mevcut projeyi mi gelistirelim (1), yoksa yeni bir klasorde mi baslayalim?" ve dur.

## Adim 3: Yola gore sorular ve devir

### Yol A: Mevcut projeyi gelistir
1. Proje adopt edilmemisse (project-map.md yok): "Once /adopt ile tanimam lazim, yapayim mi?" diye sor, evet ise `/adopt` calistir (canli URL varsa ver).
2. Tek mesajda sor:
   - Ne degisecek? (ozellik, musteri geri bildirimi, hata; metin veya dosya/screenshot yolu eklenebilir)
   - Canli onizleme URL'i var mi? (Shopify icin sart)
3. Cevabi `/change <istek>` ile calistir.

### Yol B: Mevcut siteyi yenile
1. Tek mesajda sor:
   - Sitenin URL'i
   - Musteri/marka adi ve ne is yapiyor (bir cumle)
2. `/redesign <url>` calistir. Gerisini (sayfa kararlari, logo/renk, ton, referanslar) o komut kendi sorar; burada tekrar sorma.

### Yol C: Sifirdan yeni site
Tek mesajda, max 5 kisa soru sor (AskUserQuestion, "karar sen" secenegiyle):
1. Is/marka ne ve kimin icin? (hedef kitle)
2. Ton, 3 kelime
3. 2 begendigin referans site, 1 nefret ettigin
4. Olmazsa olmaz sayfalar/ozellikler (randevu formu, blog, WhatsApp, e-ticaret...)
5. Yigin ve dil: Next.js mi Shopify mi, icerik dili Turkce mi Ingilizce mi?

Cevaplari kisa bir brief metnine cevir ve `/site <brief>` ile calistir.

### Yol D: Sadece tani
`/adopt` calistir (canli URL varsa sor), sonucu goster, dur.

## Adim 4: Bitis
- Komut devredildikten sonra bu dosyanin isi biter; komutun kendi akisini bozma.
- Is bittiginde tek satir hatirlat: "Sonraki istekler icin: /change <istek>, kalite icin: /feedback, ara vermek icin: /handoff".

## Ilk kez kullaniliyorsa
Klasorde `CLAUDE.md` ve `.claude/settings` yoksa, soru sormadan once su komutu calistirmayi oner (onay iste):
`node <pipeline-klasoru>/install.mjs project .`
