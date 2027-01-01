#!/usr/bin/env python3
# Kullanim kilavuzu PDF'i uretir: python3 build_guide.py [cikti.pdf]
import sys
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.utils import simpleSplit
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table, TableStyle,
                                PageBreak, NextPageTemplate, KeepTogether, Flowable, Preformatted, CondPageBreak)

OUT = sys.argv[1] if len(sys.argv) > 1 else 'Hypercasual-Tasarim-Notlari.pdf'
D = '/usr/share/fonts/truetype/dejavu/'
pdfmetrics.registerFont(TTFont('S', D + 'DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('SB', D + 'DejaVuSans-Bold.ttf'))
pdfmetrics.registerFont(TTFont('M', D + 'DejaVuSansMono.ttf'))
pdfmetrics.registerFont(TTFont('MB', D + 'DejaVuSansMono-Bold.ttf'))
pdfmetrics.registerFontFamily('S', normal='S', bold='SB', italic='S', boldItalic='SB')
pdfmetrics.registerFontFamily('M', normal='M', bold='MB', italic='M', boldItalic='MB')

PAPER = HexColor('#FBF8F1'); INK = HexColor('#1D2B4F'); TEAL = HexColor('#3558C8'); OCHRE = HexColor('#F0B93A')
PLUM = HexColor('#3FA58B'); SLATE = HexColor('#5F6B85'); MIST = HexColor('#E6ECF8'); SAND = HexColor('#F1EBDD')
TEAL_L = HexColor('#DCE5F8'); OCHRE_L = HexColor('#FBEBC4'); PLUM_L = HexColor('#D7EEE6'); SLATE_L = HexColor('#E3E7F0')
WHITE = HexColor('#FFFFFF'); RULE = HexColor('#D5CFBF')

PW, PH = A4
LW, LH = landscape(A4)
MX = 18 * mm

# ---------- stiller ----------
def st(name, **k):
    base = dict(fontName='S', fontSize=9.6, leading=14.2, textColor=INK, alignment=TA_LEFT)
    base.update(k); return ParagraphStyle(name, **base)
BODY = st('body', spaceAfter=5)
SMALL = st('small', fontSize=8.2, leading=11.5, textColor=SLATE)
CELL = st('cell', fontSize=8.4, leading=11.6)
CELLB = st('cellb', fontName='SB', fontSize=8.4, leading=11.6)
CELLH = st('cellh', fontName='SB', fontSize=8.2, leading=11, textColor=WHITE)
H1 = st('h1', fontName='SB', fontSize=20, leading=25, spaceBefore=0, spaceAfter=8, keepWithNext=1)
H2 = st('h2', fontName='SB', fontSize=12.5, leading=16, spaceBefore=11, spaceAfter=4, textColor=TEAL, keepWithNext=1)
H3 = st('h3', fontName='SB', fontSize=10, leading=14, spaceBefore=6, spaceAfter=2, keepWithNext=1)
BUL = st('bul', leftIndent=12, bulletIndent=2, spaceAfter=2.5)
CODE = ParagraphStyle('code', fontName='M', fontSize=8, leading=11, textColor=INK)

def P(t, s=BODY): return Paragraph(t, s)
def B(items): return [Paragraph(i, BUL, bulletText='•') for i in items]
def code(txt):
    t = Table([[Preformatted(txt.strip('\n'), CODE)]], colWidths=[PW - 2 * MX])
    t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), SAND), ('LEFTPADDING', (0, 0), (-1, -1), 8), ('RIGHTPADDING', (0, 0), (-1, -1), 8),
                           ('TOPPADDING', (0, 0), (-1, -1), 6), ('BOTTOMPADDING', (0, 0), (-1, -1), 6), ('LINEBEFORE', (0, 0), (0, -1), 2.5, TEAL)]))
    return KeepTogether([t, Spacer(1, 6)])
def note(txt, color=OCHRE, bg=OCHRE_L):
    t = Table([[Paragraph(txt, CELL)]], colWidths=[PW - 2 * MX])
    t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), bg), ('LINEBEFORE', (0, 0), (0, -1), 3, color), ('LEFTPADDING', (0, 0), (-1, -1), 9),
                           ('RIGHTPADDING', (0, 0), (-1, -1), 8), ('TOPPADDING', (0, 0), (-1, -1), 6), ('BOTTOMPADDING', (0, 0), (-1, -1), 6)]))
    return KeepTogether([t, Spacer(1, 7)])
def table(rows, widths, head=True, zebra=True, repeat=True):
    data = []
    for i, r in enumerate(rows):
        data.append([c if not isinstance(c, str) else Paragraph(c, CELLH if (head and i == 0) else CELL) for c in r])
    t = Table(data, colWidths=widths, repeatRows=1 if (head and repeat) else 0)
    sty = [('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LEFTPADDING', (0, 0), (-1, -1), 6), ('RIGHTPADDING', (0, 0), (-1, -1), 6),
           ('TOPPADDING', (0, 0), (-1, -1), 4.5), ('BOTTOMPADDING', (0, 0), (-1, -1), 4.5), ('LINEBELOW', (0, 0), (-1, -1), 0.4, RULE)]
    if head: sty.append(('BACKGROUND', (0, 0), (-1, 0), INK))
    if zebra:
        for i in range(1 if head else 0, len(rows)):
            if (i % 2 == 0): sty.append(('BACKGROUND', (0, i), (-1, i), HexColor('#EFEBE0')))
    t.setStyle(TableStyle(sty)); return t

# ---------- diyagram yardimcilari ----------
class Draw(Flowable):
    def __init__(self, w, h, fn, scale=1.0):
        super().__init__(); self.w, self.h, self.fn, self.sc = w, h, fn, scale
    def wrap(self, aw, ah): return self.w * self.sc, self.h * self.sc
    def draw(self):
        self.canv.saveState(); self.canv.scale(self.sc, self.sc); self.fn(self.canv, self.w, self.h); self.canv.restoreState()

def text_c(c, x, y, s, font='S', size=8, color=INK, w=None, lead=None):
    c.setFillColor(color); c.setFont(font, size)
    lines = simpleSplit(s, font, size, w) if w else [s]
    lead = lead or size * 1.25
    y0 = y + (len(lines) - 1) * lead / 2 - size * 0.32
    for i, l in enumerate(lines): c.drawCentredString(x, y0 - i * lead, l)

def box(c, x, y, w, h, title, sub=None, fill=WHITE, stroke=INK, tcolor=INK, tsize=8.6, r=4, sw=1, ssize=7, top=False):
    c.setFillColor(fill); c.setStrokeColor(stroke); c.setLineWidth(sw); c.roundRect(x, y, w, h, r, stroke=1, fill=1)
    if sub:
        text_c(c, x + w / 2, y + h - 9.5, title, 'SB', tsize, tcolor, w - 8)
        text_c(c, x + w / 2, y + (h - 14) / 2 - 1, sub, 'S', ssize, SLATE, w - 8, ssize * 1.25)
    elif top:
        text_c(c, x + w / 2, y + h - 11, title, 'SB', tsize, tcolor, w - 8)
    else:
        text_c(c, x + w / 2, y + h / 2, title, 'SB', tsize, tcolor, w - 8)

def chip(c, x, y, w, s, fill, tcolor=INK, h=11, size=6.6):
    c.setFillColor(fill); c.setStrokeColor(fill); c.roundRect(x, y, w, h, h / 2, stroke=0, fill=1)
    text_c(c, x + w / 2, y + h / 2, s, 'SB', size, tcolor)

def arrow(c, x1, y1, x2, y2, color=INK, w=1, dash=None, head=5):
    import math
    c.setStrokeColor(color); c.setFillColor(color); c.setLineWidth(w)
    if dash: c.setDash(*dash)
    c.line(x1, y1, x2, y2); c.setDash()
    a = math.atan2(y2 - y1, x2 - x1)
    p = c.beginPath(); p.moveTo(x2, y2)
    p.lineTo(x2 - head * math.cos(a - 0.4), y2 - head * math.sin(a - 0.4)); p.lineTo(x2 - head * math.cos(a + 0.4), y2 - head * math.sin(a + 0.4)); p.close()
    c.drawPath(p, stroke=0, fill=1)

def poly(c, pts, color=INK, w=1, dash=None):
    c.setStrokeColor(color); c.setLineWidth(w)
    if dash: c.setDash(*dash)
    for a, b in zip(pts[:-2], pts[1:-1]): c.line(a[0], a[1], b[0], b[1])
    c.setDash(); arrow(c, pts[-2][0], pts[-2][1], pts[-1][0], pts[-1][1], color, w)

def diamond(c, cx, cy, w, h, s, fill=OCHRE_L, stroke=OCHRE):
    c.setFillColor(fill); c.setStrokeColor(stroke); c.setLineWidth(1.2)
    p = c.beginPath(); p.moveTo(cx - w / 2, cy); p.lineTo(cx, cy + h / 2); p.lineTo(cx + w / 2, cy); p.lineTo(cx, cy - h / 2); p.close()
    c.drawPath(p, stroke=1, fill=1); text_c(c, cx, cy, s, 'SB', 7.4, INK, w * 0.62)

def label(c, x, y, s, size=6.8, color=SLATE, font='S', align='c'):
    c.setFillColor(color); c.setFont(font, size)
    (c.drawCentredString if align == 'c' else c.drawString)(x, y, s)


def bg(c, w, h): c.setFillColor(PAPER); c.rect(0, 0, w, h, stroke=0, fill=1)
def on_port(c, doc):
    bg(c, PW, PH); c.setFont('S', 7.4); c.setFillColor(SLATE)
    c.drawString(MX, 9 * mm, 'Hypercasual oyun pipeline  ·  Tasarım notları'); c.drawRightString(PW - MX, 9 * mm, 'Sayfa %d' % doc.page)
    c.setStrokeColor(RULE); c.setLineWidth(0.5); c.line(MX, 13 * mm, PW - MX, 13 * mm)
def on_cover(c, doc):
    bg(c, PW, PH); c.setFillColor(INK); c.rect(0, PH - 120 * mm, PW, 120 * mm, stroke=0, fill=1)
    import random; random.seed(7)
    cols = [TEAL, OCHRE, PLUM, HexColor('#8EA6F0')]
    for i in range(9):
        for j in range(4):
            if random.random() < 0.72:
                c.setFillColor(random.choice(cols)); s = 9 * mm
                c.roundRect(PW - MX - (9 - i) * 11 * mm, PH - 18 * mm - j * 11 * mm - s, s, s, 2 * mm, stroke=0, fill=1)
    c.setFillColor(PAPER); c.setFont('SB', 28); c.drawString(MX, PH - 78 * mm, 'Hypercasual oyun için')
    c.drawString(MX, PH - 90 * mm, 'agent pipeline: tasarım notları')
    c.setFont('S', 11.5); c.setFillColor(HexColor('#C9D5F5'))
    c.drawString(MX, PH - 104 * mm, 'UML çizmeden önce, çizerken ve çizdikten sonra düşünülecekler')

AWp = PW - 2 * MX
def d_loop(c, w, h):
    steps = [('Fikir', 'tek cümle, tek mekanik', TEAL_L, TEAL), ('Grey-box', 'kutular ve daireler, ses yok', OCHRE_L, OCHRE), ('Playtest', 'insan oynar, karar verir', PLUM_L, PLUM), ('Tuning', 'sadece parametre dosyası', OCHRE_L, OCHRE), ('Art ve juice', 'görsel, ses, his', TEAL_L, TEAL), ('Paket', 'build, boyut, mağaza', SLATE_L, SLATE)]
    bw = 76; gap = (w - 6 * bw) / 5
    for i, (a, b, fl, col) in enumerate(steps):
        x = i * (bw + gap); box(c, x, 44, bw, 52, a, b, fl, col, tsize=8.4, ssize=6.4)
        if i: arrow(c, x - gap, 70, x, 70)
    x3 = 2 * (bw + gap)
    poly(c, [(x3 + bw / 2, 44), (x3 + bw / 2, 24), (bw / 2, 24), (bw / 2, 44)], SLATE, 0.9, (3, 2))
    label(c, bw / 2 + 6, 27, 'eğlenmedi: fikri öldür ya da değiştir', 6.6, SLATE, 'S', 'l')
    poly(c, [(3 * (bw + gap) + bw / 2, 44), (3 * (bw + gap) + bw / 2, 12), (x3 + bw / 2 + 20, 12), (x3 + bw / 2 + 20, 44)], SLATE, 0.9, (3, 2))
    label(c, (3 * (bw + gap) + x3) / 2 + 24, 3, 'hâlâ zor ya da kolay: tuning turu', 6.8, SLATE)

S = []
def sec(t, sub=None):
    S.append(P(t, H1))
    if sub: S.append(P(sub, st('lead', fontSize=10.5, leading=15, textColor=SLATE, spaceAfter=8)))
S += [Spacer(1, 150 * mm)]
S.append(P('UML diyagramlarını çizmeden ve pipeline\'a çevirmeden önce bir hypercasual oyun üreten agent yapısında nelere dikkat edilmesi gerektiğini toplayan kısa bir not. Her bölümün sonunda UML\'e bakarken kendine sorabileceğin sorular var.', st('cov', fontSize=11, leading=16)))
S.append(NextPageTemplate('port')); S.append(PageBreak())

sec('Önce asıl fark: oyun "iyi mi" diye ölçülemez', 'Web sitesinde kaliteyi build, lint ve ekran görüntüsü ile yarı yarıya ölçebiliyorduk. Oyunda öyle değil.')
S.append(P('Bir hypercasual oyunun değeri, ilk birkaç saniyede oyuncuya ne hissettirdiğidir. Bir ajan kodu yazabilir ve oyunun açılıp çökmediğini doğrulayabilir; ama "eğlenceli mi" sorusunu yanıtlayamaz. Bu yüzden pipeline\'ın en önemli kararı, <b>insanın hangi noktada ve nasıl devreye girdiği</b>dir. Web pipeline\'ındaki zevk eleştirmeninin (design-critic) oyundaki karşılığı bir ajan değil, senin ve kız arkadaşının oynadığı kısa bir playtest kapısıdır.'))
S.append(P('Önerilen döngü', H2))
S.append(Draw(AWp, 104, d_loop))
S.append(P('Neden bu sıra?', H3))
S += B(['<b>Grey-box önce.</b> Mekanik, görsel ve ses olmadan da eğlenceliyse devam edilir. Eğlenceli değilse hiçbir sanat bunu kurtarmaz ve token da boşa gitmez.',
        '<b>Tuning ayrı bir tur.</b> Zıplama gücü, hız, spawn aralığı, zorluk eğrisi gibi her şey tek bir parametre dosyasında (ör. balance.json) tutulursa ajan sadece sayıyı değiştirir. Kod yeniden yazılmaz, tur ucuz kalır.',
        '<b>Art ve juice sonra.</b> Titreşim, parçacık, ses, ekran sarsıntısı, ölçek animasyonu mekanik oturduktan sonra eklenir; çünkü oyunun hissini en çok bunlar değiştirir ama en kolay bunlar bozulur.'])
S.append(note('<b>UML\'e bakarken sor:</b> Çizimde "oyun eğlenceli mi" kararını kim veriyor? Bir ajansa o karar yanlış kurgulanmıştır. İnsan kapısı var mı, kaç tur sonra, ne kadar süre oynayarak?'))
S.append(PageBreak())

sec('Hypercasual için tasarım ilkeleri', 'Pipeline\'ın ajanlarına verilecek kurallar buradan çıkar.')
S.append(table([['İlke', 'Ne demek', 'Pipeline\'a etkisi'],
  ['Tek mekanik', 'Oyun tek bir eylemle anlatılır (dokun, sürükle, bırak).', 'Planner, tek mekanik dışında özellik eklemez. Kapsam şişmesi en büyük risk.'],
  ['Üç saniye kuralı', 'Oyuncu öğretici olmadan ne yapacağını anlar.', 'Playtest kapısında ilk bakış testi: kimse açıklamadan oynayabiliyor mu?'],
  ['Tek parmak, dikey', 'Tek elle, kısa oturumlarda oynanır.', 'Girdi tek yoldan tanımlanır, test botu da aynı girdiyi kullanır.'],
  ['Hemen yeniden başla', 'Kaybedince bir dokunuşla tekrar.', 'Her akış tek dokunuşla tekrar başlayabilmeli; QA bunu kontrol eder.'],
  ['Okunabilirlik', 'Tehlike, hedef ve oyuncu ilk bakışta ayrılır.', 'Renk kontrastı ve boyut kuralları lint ya da ekran görüntüsü ile denetlenebilir.'],
  ['Zorluk eğrisi', 'Yavaş ısınır, sonra yükselir, hata adildir.', 'Eğri parametre dosyasında; tuning ajanı sadece oraya dokunur.'],
  ['Reklam yerleşimi', 'Reklam, oyun akışını bozmadan doğal duraklarda çıkar.', 'Monetizasyon planı mekanikten sonra, ayrı bir ajan ya da ayrı bir görev olarak eklenir.'],
  ['Küçük paket', 'Hızlı yüklenir, az yer kaplar.', 'Paket boyutu otomatik kalite kapısıdır.']],
  [30 * mm, 55 * mm, AWp - 85 * mm]))
S.append(Spacer(1, 8))
S.append(P('Otomatik kalite kapıları (ajansız, 0 token)', H2))
S += B(['Build ve başlatma: oyun açılıyor mu, çökmeden bir sahne çalışıyor mu?',
        'Headless smoke test: bir bot belirli bir girdi dizisini oynayıp bir ekrana ulaşabiliyor mu?',
        'Performans: kare süresi ve bellek, belirlenen eşiğin altında mı?',
        'Paket boyutu ve gereksiz varlık kontrolü.',
        'Parametre doğrulama: balance dosyasındaki değerler makul aralıkta mı (negatif hız, sıfır spawn aralığı gibi)?'])
S.append(note('<b>UML\'e bakarken sor:</b> qa-runner benzeri bir ajan var mı ve sadece betikleri çalıştırıyor mu? Kalite kapıları bir LLM\'in "bence iyi" demesine mi bağlı, yoksa ölçülebilir mi?', PLUM, PLUM_L))
S.append(PageBreak())

sec('Agent yapısı için dikkat edilecekler', 'Motor seçimi, rol dağılımı, token ve ikili çalışma.')
S.append(P('Motor ajan dostu mu?', H2))
S.append(P('Ajanlar metin dosyalarıyla çalışır; bir oyun motorunun editörüne ihtiyaç duyan adımlar yavaşlatır ve pahalıya mal olur. Genel bir bakış (kendi seçimini yaparken doğrula):'))
S.append(table([['Seçenek', 'Ajan açısından', 'Dikkat'],
  ['Phaser, PixiJS ve benzeri web tabanlı', 'Saf kod ve metin; hızlı iterasyon, tarayıcıda otomatik test kolay.', 'Mobil mağaza için ayrıca sarmalayıcı gerekebilir.'],
  ['Godot', 'Sahneler ve betikler metin dosyası; komut satırından çalıştırılabilir.', 'Ajanın sahne dosyalarını bozmama kuralları gerekir.'],
  ['Unity', 'Güçlü ve yaygın, ama birçok adım editöre bağlı; sahne ve prefab dosyaları ajan için kırılgan.', 'Editör adımlarını elle yapacak bir insan rolü gerekir.']],
  [42 * mm, 68 * mm, AWp - 110 * mm]))
S.append(Spacer(1, 6))
S.append(P('Roller ve onay kapıları', H2))
S += B(['<b>Tek muhatap kuralı:</b> iki kişi aynı anda ajana yön verirse karışır. Kimin "oyun hissi", kimin "teknik ve yayın" sahibi olduğunu baştan belirleyin; PO ikisinden de talep alır ama çakışmada hangisinin önceliği olduğu yazılı olsun.',
        '<b>Fikir kapısı:</b> tek cümlelik fikir ve "bunu neden eğlenceli yapacak" notu onaylanır.',
        '<b>His kapısı:</b> grey-box sonrası playtest. En az iki kişi, açıklama yapmadan oynar.',
        '<b>Görsel kapısı:</b> sanat yönü onayı (web pipeline\'ındaki tek onay kapısına benzer).',
        '<b>Yayın kapısı:</b> mağaza gereksinimleri, gizlilik ve reklam SDK\'ları yayın öncesi bir insan kontrolünden geçer.'])
S.append(P('Token ve tekrar', H2))
S += B(['Kodu küçük tutun: tek dosyada büyüyen oyun mantığı her turda pahalıya gelir. Mantık, parametre ve görsel ayrı dosyalarda durmalı.',
        'Pahalı model yalnızca fikir, plan ve zor hata çözümünde; kod yazan roller ucuz modelde kalsın.',
        'Çok fikir üretip az sayıda gerçekten oynamak hypercasual\'ın doğasına uyar: her fikre sabit bir bütçe ve açık bir "öldürme" kriteri verin.',
        'Tekrar eden işler (ör. yeni bir engel türü ekleme, yeni bir seviye şablonu) skill\'e dönüştürülebilir; web pipeline\'ındaki /skillify mantığı burada da çalışır.',
        'Zevk kısmı için web pipeline\'ındaki fikir bankası yaklaşımı geçerli: sevdiğiniz oyunların neden iyi hissettirdiğini (hareket yumuşaklığı, ses geri bildirimi, renk dili) ilkeler olarak yazın, birebir kopyalamayın.'])
S.append(note('<b>UML\'e bakarken sor:</b> Ajanlar arasında hangi dosyalar el değiştiriyor (GDD, balance dosyası, görev listesi)? Her ajanın tek bir görevi ve tek bir çıktısı var mı? Takılınca ne oluyor (tur sınırı, daha güçlü model, insan)?'))
S.append(PageBreak())

sec('Çizmeden önce karar listesi', 'UML\'leri attığında bunları birlikte netleştirip pipeline\'a çevireceğiz.')
S.append(table([['Soru', 'Neden önemli'],
  ['Hangi motor ve hedef platform?', 'Ajanların araçlarını, test yöntemini ve paketlemeyi belirler.'],
  ['Hedef yayıncı testi mi, kendi mağaza yayını mı?', 'Hız ve metrik beklentisi, reklam ve analitik gereksinimleri değişir.'],
  ['Kim "oyun hissi"ne karar veriyor, kim teknik tarafa?', 'PO ile iki kişi arasındaki iş bölümünü ve çakışma kuralını belirler.'],
  ['Görsel ve ses nasıl üretilecek (kod ile, hazır paket, yapay zekâ, elle)?', 'Varlık tutarlılığı, lisans ve zamanı belirler; hypercasual çoğu zaman basit şekillerle kodla çizilebilir.'],
  ['Haftalık bütçe ne? (Pro ya da Max)', 'Ajan modellerini, tur sayısını ve token polisi eşiklerini belirler.'],
  ['Bir fikir ne zaman öldürülür?', 'Pipeline sonsuza kadar bir kötü fikri parlatmasın.'],
  ['Analitik ve reklam entegrasyonu var mı, kim yapıyor?', 'Gizlilik ve mağaza kuralları yüzünden insan kontrolü şart.'],
  ['Birden çok oyun üretilecek mi?', 'Evetse ortak şablon, ortak skill\'ler ve fikir bankası değer kazanır.']],
  [78 * mm, AWp - 78 * mm]))
S.append(Spacer(1, 10))
S.append(P('İlk hafta için önerilen küçük plan', H2))
S += B(['Tek bir mekanik seç ve tek cümleyle yaz.',
        'Grey-box prototipi çıkar; iki kişi açıklamasız oynasın.',
        'Parametre dosyasıyla iki ya da üç tuning turu yap.',
        'Eğlenceliyse art ve juice; değilse fikri öldür ve sıradakine geç.',
        'Bu süreçte pipeline\'ın nerede takıldığını not al; UML\'i buna göre sadeleştir.'])
S.append(note('Bu belge genel bir yol haritasıdır; motor ve yayıncı gereksinimleri zamanla değişir. Karar verirken güncel dokümanlara bakmanı öneririm.', SLATE, SLATE_L))

doc = BaseDocTemplate(OUT, pagesize=A4, title='Hypercasual Oyun Pipeline: Tasarım Notları', author='Ata Bayraktar', leftMargin=MX, rightMargin=MX)
fp = Frame(MX, 20 * mm, PW - 2 * MX, PH - 20 * mm - 18 * mm, id='fp', leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
fc = Frame(MX, 20 * mm, PW - 2 * MX, PH - 40 * mm, id='fc', leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
doc.addPageTemplates([PageTemplate('cover', frames=[fc], onPage=on_cover, pagesize=A4), PageTemplate('port', frames=[fp], onPage=on_port, pagesize=A4)])
doc.build(S)
print('ok', OUT)
