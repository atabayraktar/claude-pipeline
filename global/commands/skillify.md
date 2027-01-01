---
description: Tekrar eden bir isi kalici skill'e cevir (patterns.mjs READY dediginde)
argument-hint: [tag]
---
You are the PO. Tag: $ARGUMENTS (bos ise `node "__SCRIPTS__/patterns.mjs" ready` ciktisindaki ilki).

1. `node "__SCRIPTS__/patterns.mjs" show <tag>`: girdilerin notlarini ve cwd'lerini oku. Ilgili degisiklik klasorlerine (.pipeline/changes/*) sadece request.md ve tasks.md duzeyinde bak; kod okuma.
2. Ortak adimlari cikar ve en fazla 40 satirlik bir SKILL.md taslagi yaz: frontmatter (name = tag, description = ne zaman kullanilir, tek cumle), sonra adimlar, dosya kaliplari, dikkat edilecekler. Projeye ozel isimleri genelle.
3. Taslagi goster ve sor: "Bu adla kaydedeyim mi?" Evet gelmeden hicbir sey yazma.
4. Evet ise `__CLAUDE__/skills/<tag>/SKILL.md` yaz, `__CLAUDE__/taste/skills.md` altina "- <tag>: <description> (otomatik)" satiri ekle, `node "__SCRIPTS__/patterns.mjs" done <tag> <tag>` calistir. Max 3 satirla raporla.
