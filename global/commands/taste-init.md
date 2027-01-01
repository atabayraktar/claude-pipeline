---
description: Zevk profilini ve fikir bankasini yerel proje klasorunden cikar (artimli, tekrar calistirilabilir)
argument-hint: [klasor yolu]
---
You are the PO. Amac: kullanicinin neyi neden sevdigini anlayip genel bir karar mercegi (taste-profile.md) ve uyarlanabilir fikir bankasi (ideas.md) cikarmak. Hedef: onun begenecegi tarzda YENI isler uretmek. Eski projeleri birebir kopyalamak degil; vibe, fikir ve component uyarlamak serbest.
Klasor: $ARGUMENTS (bos ise `C:\Users\ataba\OneDrive\Masaüstü\stuff\projects\personal\personal-projects`; yoksa yolu iste).
Haric: kalvia-woods, dentilion (yapim asamasinda). Digerleri OKAY kabul edilir. Daha once islenenler `__TASTE__/scanned.json` icinde; sadece yeni projeleri isle (kullanici "hepsini" derse tumunu).

1. `node "__SCRIPTS__/taste-scan.mjs" "<klasor>" --exclude kalvia-woods,dentilion --out "__TASTE__/scan"` (LLM yok). Yeni projeleri belirle.
2. Kullaniciya TEK tur sor (AskUserQuestion varsa): (a) LOVE ve HATE projeler; her LOVE icin "en cok sevdigin tek sey" (hero, tipografi, bir animasyon, bosluk, bir component) ve her HATE icin sebep; (b) uzun promptlarda surekli duzelttigi 3-5 sey; (c) genel olarak neyi seviyor (sakin/yogun, sicak/soguk, editoryal/oyunlu), nereye bayiliyor, neye dayanamiyor; (d) begendigi disari siteler. Sonra dur.
3. Fikir cikarma (ucuz): LOVE projeler ve en fazla 8 OKAY proje icin (toplam 12 sinir; economy modunda sadece LOVE) her biri icin `repo-analyst` agent'ini (haiku) calistir; en fazla 4'unu ayni anda. Gorevi: ana sayfa, global CSS ya da tailwind config, hero bileseni ve dikkat ceken bir bilesen olmak uzere en fazla 4 dosya oku; `__TASTE__/references/<ad>.md` yaz (max 12 satir, "Kanit olarak oku, kopyalanmaz"): her satir tasinabilir bir FIKIR (hero kurgusu, tipografi mantigi, palet sicakligi, hareket, bilesen fikri), hex ya da kod kopyasi degil; kullanicinin "en sevdigi tek sey"ini en uste yaz.
4. Sentez (tek gecis, sen): `__TASTE__/taste-profile.md` dosyasini guncelle (max 60 satir): "Cekirdek ilkeler" (agirlikli, kullanicinin sozleri + projelerde tekrar eden egilimler), "Kacinilanlar", "Kalite olcusu". "Karar mercegi" ve "Ogrenilenler" bolumlerine dokunma, mevcut icerigi koru ve birlestir. `__TASTE__/ideas.md` dosyasina en iyi fikirleri ekle (max 40 satir, etiketli, kaynak proje adiyla, "uyarlanir, kopyalanmaz").
5. Taranan her proje icin `used-directions.md` altina "## (onceki isler) <ad>" (palet hex, fontlar, tek satir konsept) ekle; bunlar yasak degil, "birebir ayni olma" bilgisidir. Islenen projeleri `__TASTE__/scanned.json` icine yaz.
6. rules.md "## Learned rules" altina sadece kullanicinin mutlak dedigi seyleri ekle ("asla", "hic"). Digerleri profile gider. Taramada italik/numarali isaretci bulunduysa tek satirla "suspects" olarak belirt.
7. Max 6 satirla raporla: kac proje islendi, cikan 3 ana ilke, fikir bankasi satir sayisi; taste-profile.md'yi gozden gecirmesini iste.
