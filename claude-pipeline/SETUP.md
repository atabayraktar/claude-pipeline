# SETUP (Claude Code icin talimat)

Bu dosyayi Claude Code'a ver ve su cumleyle basla: "SETUP.md'yi oku ve adimlari sirayla uygula. Her adimin sonucunu tek satirla raporla, hata olursa dur ve sor."
Bu klasor (SETUP.md'nin oldugu yer) kurulum paketidir; asagidaki komutlari bu klasorde calistir.

Kurallar:
- Sadece asagidaki adimlari yap. agents/, commands/, scripts/ icindeki dosyalari degistirme.
- Hicbir plugin kurma (ponytail, graphify, omniroute, mattpocock/skills dahil). Kullanici ayrica isterse konusuruz.
- Her adimdan once ne yapacagini tek cumle yaz. Sudo gerektiren bir sey olursa dur ve sor.

## 1. On kontrol
- `node --version` (>= 18 olmali), `git --version`, `claude --version`.
- `gh --version` varsa `gh auth status`. Yoksa "gh yok, taste-init icin repo adlarini elle verecegim" diye not al; hata sayma.
- Kullaniciya PLANI SOR (AskUserQuestion varsa onu kullan): "Pro mu Max mi?" Varsayilan ve bu hafta icin beklenen cevap Pro. Cevabi `<plan>` olarak hatirla.
- Claude Code surumunu raporla. Abonelik hesabinda (Pro/Max) statusLine'a `rate_limits` gelir; API hesabinda gelmez.

## 2. Global kurulum
- `node install.mjs global --profile <plan>` (plan: pro veya max). Profil modelleri, eforu, maxTurns, tur sayisini ve bütçe esiklerini belirler. Sonradan degistirmek icin: `node install.mjs profile max` ve projelerde `node install.mjs project <klasor>` tekrar.
- `node install.mjs doctor` calistir ve ciktisini goster. Bu asamada `playwright`, `rtk`, `budget/state.json` ve `taste/references` satirlarinin EKSIK gorunmesi normal; digerleri OK olmali. `statusLine` EKSIK ise cikti icindeki NOT satirini oku: mevcut bir statusLine varsa ona dokunma, kullaniciya sor.

## 3. Ekran goruntusu araci (bir kez)
- `cd ~/.claude/pipeline-scripts && npm init -y && npm i playwright && npx playwright install chromium`
- Tamamlaninca `node <paket>/install.mjs doctor` ile playwright satirinin OK oldugunu dogrula.

## 4. RTK (komut ciktisi sikistirma)
- https://github.com/rtk-ai/rtk README'sindeki kurulum yontemlerinden (Homebrew, cargo ya da hazir binary) isletim sistemine uygun olani sec ve kur.
- Dogrulama: `rtk --version` ve `rtk gain`. `rtk gain` calismiyorsa ayni isimli baska bir paket kurulmus olabilir; dur ve kullaniciya soyle.
- `rtk init -g`, sonra Claude Code'u yeniden baslatmasi gerektigini soyle. Not: RTK sadece Bash cagrilarini sikistirir; Read, Grep, Glob'a dokunmaz.

## 5. Token polisini dogrula
- Kurulumdan sonra Claude Code'da herhangi bir mesaj gonderildikten sonra `node ~/.claude/pipeline-scripts/budget.mjs status` calistir.
- Beklenen: Seviye, 5 saat ve Hafta yuzdeleri. "rate_limits verisi gelmiyor" derse bunu kullaniciya acikca soyle: bu durumda sadece statik sinirlar (max tur, maxTurns) calisir, /usage'i elle izlemesi gerekir.
- Esikleri degistirmek icin `~/.claude/budget/budget.json` (Pro: economy %60 / stop %85 saatlik, %70 / %90 haftalik; Max: %80 / %95 her ikisi).

## 6. Zevk referanslari (kurulum sirasinda, simdi, kullaniciya sorarak)
Bu adimi atlama ve sonraya birakma: critic kullaniciyi buradan taniyacak.
- Kullanici projelerini PC'sinde tutuyor: `C:\Users\ataba\OneDrive\Masaüstü\stuff\projects\personal\personal-projects`. `kalvia-woods` ve `dentilion` hala yapim asamasinda, HARIC tut. Digerleri OKAY kabul edilir.
- `/taste-init` akisini uygula (komut dosyasi ~/.claude/commands/taste-init.md): `taste-scan.mjs` ile klasoru tara (LLM yok), tabloyu goster, kullaniciya TEK turda sor: hangileri LOVE, hangileri HATE (sebepleriyle), uzun promptlarda surekli duzelttigi 3-5 sey, varsa canli URL'ler.
- Cikti bir ZEVK PROFILI (taste-profile.md: agirlikli ilkeler, karar mercegi) ve bir FIKIR BANKASI (ideas.md). Amac kullanicinin begenecegi vibe'da yeni isler uretmek; fikir ve component uyarlanabilir, birebir klon olmaz. Sadece tarama verisi ve kullanicinin sozleriyle yaz; zevk uydurma.
- Yol bulunamazsa kullanicidan dogru yolu iste; yedek yol: `gh repo list atabayraktar --limit 60` ile repolari listeleyip ayni LOVE/OKAY/HATE sorusunu sor.
- Son olarak kullaniciya `~/.claude/taste/rules.md` dosyasini gozden gecirmesini soyle.

## 7. Skill baglama
- `/skills-wire` calistir: kurulu skill'leri bulur (ui-ux-pro-max, frontend-design vb.), kullaniciya hangisinin hangi role must-have oldugunu sorar ve `~/.claude/taste/skills.md` dosyasini doldurur. Eksik must-have skill'leri listele ve kurulumu kullaniciya oner; sadece onaylarsa kur.
- Bilgi: design-director, design-critic ve developer'lar bu dosyaya gore skill yukler; listede olmayan ya da yolu bos olani kendileri ~/.claude/skills altindan bulur. Gerekli skill kurulu degilse devam edip 'eksik skill' diye bildirirler. Tekrar eden isler `patterns.mjs` ile sayilir; 3. tekrarda PO `/skillify` onerir.

## 8. Projeye kurulum (her proje icin)
- Sifirdan yeni site: `node <paket>/install.mjs project <klasor>`, sonra o klasorde `claude` ac ve `/site <brief>` (ya da `/site ~/.claude/templates/brief.md` doldurulmus halde).
- Var olan proje (devam eden ya da bitmis): ayni `install.mjs project <klasor>`, sonra `/adopt [canli url]` bir kez, ardindan her istek icin `/change <istek>`.

## 9. Bitirirken
10 satirda raporla: secilen profil, kurulanlar, doctor sonucu (OK/EKSIK), token polisinin gercek veri alip almadigi, kullanicinin yapmasi gereken kalan adimlar.

Not: `/redesign` ve `/site <url>` eski siteyi `site-extract.mjs` ile cikarir; bunun icin playwright kurulu olmalidir (adim 3).
