# Claude Code agent pipeline (PO + 8 agent, token polisi, mevcut proje modu)

Kurulum icin: SETUP.md'yi Claude Code'a ver. Elle kurmak istersen:

    node install.mjs global
    node install.mjs project <klasor>
    node install.mjs doctor

## Iki mod
| Durum | Komut | Ne olur |
|---|---|---|
| Kod yok, yeni site | `/site <brief>` | planner, design-director, tek onay kapisi, build dongusu |
| Kod var (devam eden ya da bitmis) | `/adopt` bir kez, sonra `/change <istek>` | tarama, proje haritasi, tasarim baseline'i; sonra sadece delta uzerinde calisir |

Mevcut projede design-director calismaz, palet degistirilmez; critic yeni isi sitenin mevcut diline gore, sadece degisen dosya ve sayfalarda yargilar. Sitenin onceden var olan zevk ihlalleri FAIL sebebi olmaz.
`/change` istegi S (tek bilesen, planner yok, 2 tur), M (planner var, 3 tur), L (plan sana gosterilir, onay beklenir) diye siniflanir.

## Agentlar ve efor butcesi
| Rol | Model | Efor | maxTurns | Not |
|---|---|---|---|---|
| PO (ana oturum) | sonnet | medium | | en cok dusunen rol, settings.json |
| planner | sonnet | low | 8 | az efor, kisa cikti |
| design-director | sonnet | medium | 10 | sadece yeni siteler |
| developer-next / developer-shopify | sonnet | low | 25 | ponytail kurallari gomulu, economy modunda haiku |
| qa-runner | haiku | low | 5 | sadece script calistirir |
| design-critic | sonnet | medium | 8 | PASS/FAIL ve duzeltme listesi |
| repo-analyst | haiku | low | 15 | sadece /adopt |
| unstuck | fable | high | 15 | sadece /unstuck; Pro'da onayinla, Max'te otomatik (20 tur) |

## Token polisi (LLM kullanmaz)
- statusLine, Claude Code'un verdigi `rate_limits` (5 saat ve 7 gun yuzdeleri) degerlerini `~/.claude/budget/state.json` icine yazar.
- Her mesajda bir hook durumu okur: yesil, economy (saatlik %60, haftalik %70 ya da haftalik hiz zamanin 15 puan onundeyse) ya da stop (%85 / %90). Economy ve stop, PO'ya tek satir kural olarak enjekte edilir.
- Stop'ta hook yeni agent cagrilarini engeller (qa-runner haric); PO progress.md yazar ve sifirlanma saatini soyler. `/budget override` gecici devam ettirir (Pro 60 dk, Max 120 dk).
- `rate_limits` gelmezse (API hesabi, eski surum) sadece statik sinirlar calisir; `/budget` bunu acikca soyler.
- Esikler: `~/.claude/budget/budget.json`.

## Sifir token kontroller
`design-lint.mjs` (italik, 01/02/03, siyah-kirmizi, palet tekrari; mevcut projede `--changed` ile sadece degisen dosyalar), `qa.mjs` (lint, tsc, build, sayfa basina 3 masaustu + 3 mobil ekran dilimi, `--paths` ile sadece etkilenen sayfalar, `--baseline` ile var olan hatalari kaydeder ve sonraki turlarda saymaz), `scan.mjs` (proje taramasi), `extract-style.mjs` (canli siteden font, renk, hero, italik, numarali isaretci).

## Araclar
- RTK: kuruldu varsayimi, Bash ciktisini sikistirir (Read/Grep/Glob'a dokunmaz).
- ponytail: fikri sadece developer agentlara gomuldu; tasarim agentlari etkilenmez. Plugin kurulmaz.
- Graphify, OmniRoute, mattpocock/skills: kurulmadi. Gerekce ve neyin odunc alindigi yanitta.

## Komutlar
/site, /adopt, /change, /feedback, /status, /budget, /handoff, /taste-init, /unstuck, /skills-wire, /skillify

## Profiller: Pro ve Max
`node install.mjs global --profile pro|max` (varsayilan pro). Sonradan: `node install.mjs profile max`, sonra projelerde `node install.mjs project <klasor>`.

| | Pro | Max |
|---|---|---|
| PO (ana oturum) | sonnet, medium | opus, high |
| planner | sonnet low | opus medium |
| design-director | sonnet medium | opus high |
| developer | sonnet low (economy: haiku) | sonnet medium |
| design-critic | sonnet medium | opus medium |
| qa-runner / repo-analyst | haiku | haiku / sonnet |
| Tur siniri (normal / S sinifi) | 3 / 2 | 5 / 3 |
| Economy / stop esigi (5 saat) | %60 / %85 | %80 / %95 |
| Economy / stop esigi (hafta) | %70 / %90 | %80 / %95 |
| Fable (/unstuck) | sadece sen onaylarsan; Pro'da kullanim kredisinden gider (para) | gerekirse PO kendisi cagirir, plan limitinden gider |

Profil dosyalari: `profiles/pro.json`, `profiles/max.json`. Her agent'in model, efor ve maxTurns degeri orada.

## /unstuck (Fable'a sal)
Normal dongu ayni sorunda iki tur ustuste basarisiz olursa once developer bir tur Opus ile calisir. Hala cozulmezse `/unstuck`: PO `.pipeline/stuck.md` yazar (hedef, denenenler, hatalar, elenen varsayimlar), `unstuck` agent'i Fable ile tek atis yapar, sonra qa-runner ve critic bir kez calisir. Tekrar donmez.

## Maliyet gunlugu
Her `/site` ve `/change`, iste harcanan plan limitini (5 saat ve hafta yuzdesi farki) `.pipeline/cost.md` dosyasina yazar. Bir hafta sonra hangi is turunun ne kadar yedigini goreceksin.

## Git guvenligi
`/change` kirli agaci sorar, `change/<slug>` dalinda calisir, main'e commit atmaz ve push etmez.

## Skill baglama, otomatik skill, yerel zevk taramasi
- `taste/skills.md`: rol bazli must-have skill listesi. `/skills-wire` doldurur; agent'lar (design-director, design-critic, developer-*) `Skill` aracini kullanir. S sinifi, bugfix ve metin degisikliginde skill yuklenmez; economy modunda sadece design-director yukler.
- `patterns.mjs` + `/skillify`: /site ve /change sonunda is turu etiketlenir; 3. tekrarda READY cikar, PO onerir, kullanici onaylarsa kalici skill olusur.
- `taste-scan.mjs` + `/taste-init`: yerel proje klasorunu (kalvia-woods ve dentilion haric) statik tarar, LOVE/HATE sorar, ucuz bir fikir cikarma turu (haiku) calistirir ve iki dosya uretir: `taste-profile.md` (agirlikli ilkeler ve karar mercegi) ile `ideas.md` (uyarlanabilir fikir/component bankasi). Amac onun begenecegi vibe'da YENI isler uretmek: fikir ve component uyarlanabilir, birebir klon (ayni palet + yerlesim + metin) olmaz. Tekrar calistirilinca sadece yeni projeleri isler; /feedback, onay kapisi ve yeni isler `Ogrenilenler` bolumunu besler.
- `docs/Kullanim-Kilavuzu.pdf`: sistemin UML diyagramlari, komutlar ve ornek proje senaryosu.

## Mevcut siteyi yenileme (/redesign)
- `/site` once sorar: sifirdan mi, musterinin mevcut sitesini yenileme mi (URL verirsen sormadan yenileme moduna gecer). `/redesign <url>` kisayoldur.
- `site-extract.mjs` (LLM yok) eski siteyi gezer: sayfalar, metinler, basliklar, formlar, gorseller, iletisim bilgileri, nav, logo ve renkler; `.pipeline/source/` altina content.json, content.md, keep-map.json, assets/ ve eski ekran goruntuleri yazar.
- PO 3 gorsele bakip kisa bir tani yazar, tek mesajda en fazla 6 soru sorar (hangi sayfa kalsin/yeniden yazilsin/silinsin, URL korunsun mu, logo ve renkler, ton, yeni ozellik, fotograflar). Icerik yeni UI'a oturur; UI eski siteye benzemez.
- Tek onay kapisindan sonra dongu ayni. `content-check.mjs` kalan icerigi (korunan metinler, telefon, e-posta, 301) otomatik dogrular; critic eski siteyle ayni yerlesimi FAIL sayar. Uydurma bilgi yok: eksik olan `[musteriye sor]` olarak listelenir.

## Retros
Pipeline retrospectives (what took long, token cost, failures, improvement ideas): `docs/retros/` (live copy: `~/.claude/pipeline-scripts/retros/`, linked from its ROADMAP.md).
