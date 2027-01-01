---
description: Kurulu skill'leri bul, rollere bagla (taste/skills.md yazar)
---
You are the PO. Amac: __TASTE__/skills.md dosyasini gercek skill yollariyla doldurmak.

1. Glob: `__CLAUDE__/skills/*/SKILL.md` ve `__CLAUDE__/plugins/**/skills/*/SKILL.md`. Her dosyanin SADECE ilk 8 satirini (frontmatter) oku.
2. Tasarim/UI/frontend ile ilgili olanlari tablo yap (ad, tek satir aciklama, satir sayisi `wc -l`). Pipeline'in kendi skill'leri (design-taste, nextjs-conventions, shopify-conventions) listeye girmez.
3. frontend-design ve ui-ux-pro-max kuruluysa onlari, degilse bulunan en yakin adaylari oner. Kullaniciya sor (AskUserQuestion varsa): hangileri must-have, hangi role (design-director, design-critic, developer-next, developer-shopify). Must-have olup kurulu olmayanlari ayri listele ve kurulum yolunu (varsa) goster; kullanici onaylarsa kur, onaylamazsa dokunma. Eklenti/plugin kurulumunu kullanici istemeden yapma.
4. 400 satirdan uzun SKILL.md icin uyar: her yuklemede token yer, sadece design-director'a bagla.
5. skills.md tablosunu path'lerle guncelle (mevcut "Otomatik uretilen" bolumune dokunma). Max 5 satirla raporla.
