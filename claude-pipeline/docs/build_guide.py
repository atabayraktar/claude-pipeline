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

OUT = sys.argv[1] if len(sys.argv) > 1 else 'Kullanim-Kilavuzu.pdf'
D = '/usr/share/fonts/truetype/dejavu/'
pdfmetrics.registerFont(TTFont('S', D + 'DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('SB', D + 'DejaVuSans-Bold.ttf'))
pdfmetrics.registerFont(TTFont('M', D + 'DejaVuSansMono.ttf'))
pdfmetrics.registerFont(TTFont('MB', D + 'DejaVuSansMono-Bold.ttf'))
pdfmetrics.registerFontFamily('S', normal='S', bold='SB', italic='S', boldItalic='SB')
pdfmetrics.registerFontFamily('M', normal='M', bold='MB', italic='M', boldItalic='MB')

PAPER = HexColor('#F4F1EA'); INK = HexColor('#14323B'); TEAL = HexColor('#2F7F79'); OCHRE = HexColor('#D9A441')
PLUM = HexColor('#7A4E7E'); SLATE = HexColor('#5B6B73'); MIST = HexColor('#E4EBE8'); SAND = HexColor('#EAE3D2')
TEAL_L = HexColor('#D5E8E5'); OCHRE_L = HexColor('#F6E7C4'); PLUM_L = HexColor('#E8DCE9'); SLATE_L = HexColor('#DDE3E6')
WHITE = HexColor('#FFFFFF'); RULE = HexColor('#C9C2B0')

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

# ---------- sayfa sablonlari ----------
def bg(c, w, h):
    c.setFillColor(PAPER); c.rect(0, 0, w, h, stroke=0, fill=1)
def footer(c, doc, w):
    c.setFont('S', 7.4); c.setFillColor(SLATE)
    c.drawString(MX, 9 * mm, 'Claude Code Pipeline  ·  Kullanım Kılavuzu')
    c.drawRightString(w - MX, 9 * mm, 'Sayfa %d' % doc.page)
    c.setStrokeColor(RULE); c.setLineWidth(0.5); c.line(MX, 13 * mm, w - MX, 13 * mm)
def on_port(c, doc): bg(c, PW, PH); footer(c, doc, PW)
def on_land(c, doc): bg(c, LW, LH); footer(c, doc, LW)
def on_cover(c, doc):
    bg(c, PW, PH)
    c.setFillColor(INK); c.rect(0, PH - 128 * mm, PW, 128 * mm, stroke=0, fill=1)
    # basit, geometrik bir motif: yatay seritler ve daireler
    for i, (col, wd) in enumerate([(TEAL, 62), (OCHRE, 40), (PLUM, 28)]):
        c.setFillColor(col); c.rect(PW - 78 * mm + i * 0, PH - 38 * mm - i * 11 * mm, wd * mm, 6 * mm, stroke=0, fill=1)
    c.setFillColor(OCHRE); c.circle(PW - 30 * mm, PH - 100 * mm, 11 * mm, stroke=0, fill=1)
    c.setFillColor(TEAL); c.circle(PW - 46 * mm, PH - 100 * mm, 11 * mm, stroke=0, fill=1)
    c.setFillColor(PLUM); c.circle(PW - 62 * mm, PH - 100 * mm, 11 * mm, stroke=0, fill=1)
    c.setFillColor(PAPER); c.setFont('SB', 30); c.drawString(MX, PH - 62 * mm, 'Claude Code')
    c.drawString(MX, PH - 74 * mm, 'Site Pipeline')
    c.setFont('S', 12); c.setFillColor(HexColor('#BFD3CF')); c.drawString(MX, PH - 90 * mm, 'Kullanım kılavuzu: ajanlar, skill\'ler, döngü, komutlar')
    c.drawString(MX, PH - 97 * mm, 've sıfırdan bir diş kliniği sitesi senaryosu')

# ---------- diyagramlar ----------
AW = LW - 2 * MX
AH = LH - 2 * MX - 14 * mm
AWp = PW - 2 * MX

def d_components(c, w, h):
    sw_ = pdfmetrics.stringWidth
    def chipw(t): return sw_(t, 'SB', 5.8) + 10
    box(c, 0, h - 54, 78, 44, 'Sen', 'Sadece PO ile konuşursun', WHITE, INK)
    box(c, 0, h - 176, 78, 100, 'PO', 'Ana oturum. Sorar, böler, ajanları çağırır, sonucu sana özetler.', TEAL_L, TEAL, tsize=11)
    arrow(c, 39, h - 54, 39, h - 76, INK)
    agents = [
        ('planner', 'spec ve task listesi', 'Sonnet low / Opus med', TEAL, TEAL_L, []),
        ('design-director', 'yeni sitenin görsel dili', 'Sonnet med / Opus high', TEAL, TEAL_L, ['frontend-design', 'ui-ux-pro-max']),
        ('developer-next / shopify', 'kodu yazar, fix listesini uygular', 'Sonnet low / med', OCHRE, OCHRE_L, ['frontend-design', 'nextjs-conv.']),
        ('qa-runner', 'qa.mjs çalıştırır, raporlar', 'Haiku low', OCHRE, OCHRE_L, []),
        ('design-critic', 'zevk ve kural yargısı', 'Sonnet med / Opus med', TEAL, TEAL_L, ['design-taste', 'ui-ux-pro-max']),
        ('repo-analyst', '/adopt: mevcut siteyi haritalar', 'Haiku low / Sonnet low', OCHRE, OCHRE_L, []),
        ('unstuck', 'çözülemeyen sorun (Pro: onayla, Max: otomatik)', 'Fable high', PLUM, PLUM_L, []),
    ]
    ax = 108; aw = 240; gap = 7; bh = 46
    for i, (n, d, m, col, fl, sk) in enumerate(agents):
        y = h - 4 - (i + 1) * bh - i * gap
        c.setFillColor(fl); c.setStrokeColor(col); c.setLineWidth(1); c.roundRect(ax, y, aw, bh, 4, stroke=1, fill=1)
        label(c, ax + 7, y + bh - 13, n, 8.4, INK, 'SB', 'l'); label(c, ax + 7, y + bh - 24, d, 6.8, SLATE, 'S', 'l')
        cx = ax + 6
        for s_ in sk:
            cw_ = chipw(s_); chip(c, cx, y + 5, cw_, s_, PLUM, WHITE, size=5.8); cx += cw_ + 4
        mw = chipw(m); chip(c, ax + aw - mw - 6, y + 5, mw, m, col, WHITE if col != OCHRE else INK, size=5.8)
        arrow(c, 78, h - 126, ax, y + bh / 2, SLATE, 0.5, head=3.5)
    fx = 366; fw = 150
    box(c, fx, h - 4 - 186, fw, 186, '.pipeline/ (proje içinde)', None, SAND, SLATE, tsize=8.4, top=True)
    for i, f in enumerate(['brief.md · spec.md · tasks.md', 'design-brief.md', 'design-baseline.md', 'project-map.md · progress.md', 'qa-report.md · shots/', 'source/ (eski site: /redesign)', 'changes/<tarih-slug>/', 'cost.md · history.md · stuck.md']):
        label(c, fx + fw / 2, h - 4 - 34 - i * 19, f, 6.8, INK, 'M')
    y2 = h - 4 - 186 - 8 - 110
    box(c, fx, y2, fw, 110, '~/.claude/taste/', None, PLUM_L, PLUM, tsize=8.4, top=True)
    for i, f in enumerate(['rules.md (sert yasaklar)', 'taste-profile.md · ideas.md', 'skills.md (rol → skill)', 'used-directions · references/']): label(c, fx + fw / 2, y2 + 110 - 34 - i * 18, f, 6.8, INK, 'M')
    y3 = y2 - 8 - 76
    box(c, fx, y3, fw, 76, '~/.claude/', None, SLATE_L, SLATE, tsize=8.4, top=True)
    for i, f in enumerate(['agents/ commands/ skills/', 'pipeline-patterns.json', 'budget/state.json']): label(c, fx + fw / 2, y3 + 76 - 34 - i * 17, f, 6.8, INK, 'M')
    sx = 530; sww = w - sx
    box(c, sx, h - 4 - 186, sww, 186, 'Betikler (0 token)', None, SLATE_L, SLATE, tsize=8.4, top=True)
    sc = ['qa.mjs: build, lint, ekran görüntüsü', 'design-lint.mjs: yasak desenler', 'scan.mjs: proje haritası', 'extract-style.mjs: canlı site stili', 'taste-scan.mjs: yerel proje taraması', 'patterns.mjs: tekrar sayacı', 'site-extract.mjs: eski siteyi çıkarır', 'content-check.mjs: içerik doğrular', 'budget.mjs: token polisi', 'statusline.mjs: limit verisi']
    for i, f in enumerate(sc): label(c, sx + 8, h - 4 - 30 - i * 15.5, f, 6.4, INK, 'S', 'l')
    py = h - 4 - 186 - 8 - 132
    box(c, sx, py, sww, 132, 'Token polisi', 'Hook: her mesajda ve her ajan çağrısında limiti kontrol eder. green: serbest. economy: ucuz mod. stop: ajan çağrısı engellenir (qa-runner hariç).', MIST, TEAL, tsize=8.6)
    chip(c, sx + 8, py + 8, 40, 'green', TEAL, WHITE); chip(c, sx + 52, py + 8, 48, 'economy', OCHRE, INK); chip(c, sx + 104, py + 8, 34, 'stop', SLATE, WHITE)
    for i, (col, s_) in enumerate([(TEAL_L, 'karar veren rol'), (OCHRE_L, 'üreten rol'), (PLUM_L, 'skill / zevk'), (SLATE_L, 'betik / kayıt')]):
        c.setFillColor(col); c.setStrokeColor(RULE); c.rect(0, h - 206 - i * 15, 9, 9, stroke=1, fill=1); label(c, 14, h - 204 - i * 15, s_, 6.8, INK, 'S', 'l')
    text_c(c, 39, h - 290, 'Çizgi: PO ajanı çağırır. Ajanlar birbirini çağıramaz.', 'S', 6.8, SLATE, 78)

def d_sequence(c, w, h):
    names = ['Sen', 'PO', 'planner', 'design-director', 'developer', 'qa-runner', 'design-critic']
    cols = [TEAL_L, TEAL_L, TEAL_L, TEAL_L, OCHRE_L, OCHRE_L, TEAL_L]
    n = len(names); step = w / n; xs = [step / 2 + i * step for i in range(n)]
    top = h - 4
    for x, nm, col in zip(xs, names, cols):
        box(c, x - 40, top - 22, 80, 22, nm, None, col, INK, tsize=8)
        c.setStrokeColor(RULE); c.setLineWidth(0.8); c.setDash(3, 3); c.line(x, top - 22, x, 14); c.setDash()
    def msg(i, j, y, s, dash=None, col=INK):
        x1, x2 = xs[i], xs[j]
        d = 3 if x2 > x1 else -3
        arrow(c, x1 + d, y, x2 - d, y, col, 1, dash)
        label(c, (x1 + x2) / 2, y + 3.2, s, 6.7, INK)
    y = top - 42
    msg(0, 1, y, '/site brief ya da URL'); y -= 22
    msg(1, 0, y, 'mod sorusu + ≤5 soru', (3, 2)); y -= 14
    msg(0, 1, y, 'cevaplar', ); y -= 22
    msg(1, 2, y, 'brief → spec + tasks'); y -= 22
    msg(2, 1, y, 'spec.md, tasks.md hazır', (3, 2)); y -= 22
    msg(1, 3, y, 'brief + zevk profili + fikirler'); y -= 22
    msg(3, 1, y, 'design-brief.md (palet, tip, motifler)', (3, 2)); y -= 18
    # onay kapisi
    c.setFillColor(OCHRE_L); c.setStrokeColor(OCHRE); c.roundRect(xs[0] - 40, y - 12, xs[1] - xs[0] + 80, 22, 4, stroke=1, fill=1)
    label(c, (xs[0] + xs[1]) / 2, y - 3, 'tek zorunlu onay: özet + palet', 7.2, INK, 'SB'); y -= 30
    msg(1, 0, y, 'özet, onay bekle'); y -= 14
    msg(0, 1, y, 'onay'); y -= 22
    # dongu cercevesi
    fy = y + 8; fh = 190
    c.setStrokeColor(TEAL); c.setLineWidth(1.4); c.setFillColor(HexColor('#EEF4F1')); c.roundRect(xs[1] - 30, fy - fh, xs[6] - xs[1] + 60, fh, 4, stroke=1, fill=0)
    c.setFillColor(TEAL); c.rect(xs[1] - 30, fy - 12, 130, 12, stroke=0, fill=1); label(c, xs[1] - 24, fy - 9, 'döngü  (Pro 3 tur, Max 5 tur)', 6.5, WHITE, 'SB', 'l')
    y = fy - 28
    msg(1, 4, y, 'görevleri uygula (skill: frontend-design)'); y -= 22
    msg(4, 1, y, 'kod hazır', (3, 2)); y -= 22
    msg(1, 5, y, 'qa.mjs: build, lint, design-lint, ekran görüntüsü'); y -= 22
    msg(5, 1, y, 'PASS ya da fix listesi', (3, 2)); y -= 22
    msg(1, 6, y, 'ekran görüntüleri + kurallar (QA PASS ise)'); y -= 22
    msg(6, 1, y, 'PASS ya da FAIL + fix listesi', (3, 2)); y -= 18
    label(c, (xs[1] + xs[6]) / 2, y, 'FAIL: fix listesi developer\'a döner. Aynı hata 2 kez: developer bir kez Opus ile.', 6.8, TEAL, 'SB'); y -= 24
    msg(1, 0, y - 6, 'özet + ne açacağın'); 

def d_change(c, w, h):
    # satir 1
    y1 = h - 56; bh = 40; bw = 112
    box(c, 0, y1, bw, bh, '/change "istek"', 'veya müşteri geri bildirimi', WHITE, INK)
    diamond(c, 175, y1 + bh / 2, 100, 54, 'project-map var mı?')
    box(c, 235 - 0 + 36, y1, 112, bh, '/adopt önce', 'scan + repo-analyst + QA ve lint baseline', OCHRE_L, OCHRE)
    box(c, 420, y1, bw, bh, 'Sınıfla', 'S: 3 satır görev, planner yok  ·  M: planner  ·  L: plan + onay', TEAL_L, TEAL, ssize=6.4)
    box(c, 560, y1, 108, bh, 'Git dalı', 'change/<slug>  ·  main\'e dokunma, push yok', SLATE_L, SLATE)
    arrow(c, bw, y1 + bh / 2, 125, y1 + bh / 2); arrow(c, 225, y1 + bh / 2, 271, y1 + bh / 2); label(c, 247, y1 + bh / 2 + 4, 'hayır', 6.4)
    poly(c, [(175, y1 + bh / 2 + 27), (175, y1 + bh + 14), (476, y1 + bh + 14), (476, y1 + bh)], SLATE, 0.8, (3, 2)); label(c, 320, y1 + bh + 17, 'evet', 6.4)
    arrow(c, 383, y1 + bh / 2, 420, y1 + bh / 2); arrow(c, 532, y1 + bh / 2, 560, y1 + bh / 2)
    # satir 2: dongu
    y2 = y1 - 112
    c.setStrokeColor(TEAL); c.setLineWidth(1.3); c.setFillColor(HexColor('#EEF4F1')); c.roundRect(0, y2 - 34, 520, 114, 5, stroke=1, fill=0)
    c.setFillColor(TEAL); c.rect(0, y2 + 66, 196, 14, stroke=0, fill=1); label(c, 6, y2 + 70, 'döngü  (Pro: S 2 tur, M ve L 3 tur | Max: 3 ve 5)', 6, WHITE, 'SB', 'l')
    box(c, 14, y2 + 6, 104, 42, 'developer', 'skill: yalnız M ve L', OCHRE_L, OCHRE)
    box(c, 152, y2 + 6, 120, 42, 'qa-runner', '--changed --paths <etkilenen rotalar>', OCHRE_L, OCHRE)
    box(c, 306, y2 + 6, 112, 42, 'design-critic', 'sadece değişen sayfalar, baseline\'a karşı', TEAL_L, TEAL)
    diamond(c, 468, y2 + 27, 70, 44, 'PASS?')
    arrow(c, 118, y2 + 27, 152, y2 + 27); arrow(c, 272, y2 + 27, 306, y2 + 27); arrow(c, 418, y2 + 27, 433, y2 + 27)
    poly(c, [(468, y2 + 5), (468, y2 - 14), (66, y2 - 14), (66, y2 + 6)], SLATE, 0.9, (3, 2)); label(c, 267, y2 - 11, 'FAIL: fix listesi geri döner. Aynı hata 2 kez: developer bir kez Opus ile', 6.6, SLATE)
    poly(c, [(612, y1), (612, y2 + 88), (60, y2 + 88), (60, y2 + 48)], SLATE, 0.8)
    # cikislar
    box(c, 545, y2 + 4, 123, 48, 'PASS', '6 satır rapor, cost mark, history.md, patterns.mjs', MIST, TEAL, tsize=8.6, ssize=6.4)
    arrow(c, 503, y2 + 27, 545, y2 + 27); label(c, 524, y2 + 31, 'evet', 6.4)
    y3 = y2 - 100
    box(c, 270, y3, 250, 46, 'Son tur da FAIL', 'kalan sorunları göster, /unstuck öner', OCHRE_L, OCHRE)
    poly(c, [(468, y2 + 5 - 19), (468, y3 + 46 + 0)], SLATE, 0.0) if False else None
    arrow(c, 395, y2 - 14, 395, y3 + 46, SLATE, 0.9, (3, 2))
    box(c, 560, y3, 108, 46, '/unstuck', 'Fable bir kez, sonra QA + critic bir kez', PLUM_L, PLUM)
    arrow(c, 520, y3 + 23, 560, y3 + 23)
    box(c, 0, y3, 230, 46, 'Her zaman', 'zevk kuralları (rules.md) skill önerisinden üstündür. Eski sorunlar FAIL sayılmaz: baseline karşılaştırması.', SAND, SLATE, ssize=6.4)

def d_states(c, w, h):
    sx = [40, 275, 510]; sy = h - 80; bw = 150; bh = 64
    names = [('green', 'serbest çalışma', TEAL, WHITE), ('economy', 'ucuz mod', OCHRE, INK), ('stop', 'ajan çağrısı engelli', SLATE, WHITE)]
    for x, (n, s, col, tc) in zip(sx, names):
        c.setFillColor(col); c.setStrokeColor(col); c.roundRect(x, sy, bw, bh, 10, stroke=0, fill=1)
        text_c(c, x + bw / 2, sy + bh - 20, n, 'SB', 13, tc); text_c(c, x + bw / 2, sy + 18, s, 'S', 8, tc)
    arrow(c, sx[0] + bw, sy + bh / 2 + 10, sx[1], sy + bh / 2 + 10, INK, 1.2); arrow(c, sx[1] + bw, sy + bh / 2 + 10, sx[2], sy + bh / 2 + 10, INK, 1.2)
    label(c, (sx[0] + bw + sx[1]) / 2, sy + bh / 2 + 15, 'eşik 1', 7, INK, 'SB'); label(c, (sx[1] + bw + sx[2]) / 2, sy + bh / 2 + 15, 'eşik 2', 7, INK, 'SB')
    arrow(c, sx[1], sy + bh / 2 - 10, sx[0] + bw, sy + bh / 2 - 10, SLATE, 0.8, (3, 2)); arrow(c, sx[2], sy + bh / 2 - 10, sx[1] + bw, sy + bh / 2 - 10, SLATE, 0.8, (3, 2))
    label(c, (sx[0] + bw + sx[1]) / 2, sy + bh / 2 - 20, 'limit düşünce', 6.6, SLATE); label(c, (sx[1] + bw + sx[2]) / 2, sy + bh / 2 - 20, 'pencere sıfırlanınca', 6.6, SLATE)
    # override
    poly(c, [(sx[2] + bw / 2, sy), (sx[2] + bw / 2, sy - 34), (sx[0] + bw / 2, sy - 34), (sx[0] + bw / 2, sy)], PLUM, 1.1, (4, 2))
    box(c, 230, sy - 52, 240, 36, '/budget override', 'stop\'u geçici kaldırır: Pro 60 dk, Max 120 dk', PLUM_L, PLUM, ssize=6.8)
    # esik tablosu
    ty = sy - 84
    rows = [['', 'economy', 'stop', 'Haftalık tempo kuralı'], ['Pro, 5 saatlik', '%60', '%85', 'Pencerenin >= %10\'u geçtiyse: kullanım zamandan 15 puan öndeyse economy'],
            ['Pro, haftalık', '%70', '%90', ''], ['Max, 5 saatlik', '%80', '%95', 'Max için tempo marjı 25 puan'], ['Max, haftalık', '%80', '%95', '']]
    cw = [110, 60, 60, 300]; xx = 40
    for i, r in enumerate(rows):
        yy = ty - i * 20
        if i == 0: c.setFillColor(INK); c.rect(xx, yy - 14, sum(cw), 20, stroke=0, fill=1)
        elif i % 2 == 0: c.setFillColor(HexColor('#EFEBE0')); c.rect(xx, yy - 14, sum(cw), 20, stroke=0, fill=1)
        cx = xx
        for j, t in enumerate(r):
            label(c, cx + 6, yy - 6, t, 7.2, WHITE if i == 0 else INK, 'SB' if (i == 0 or j == 0) else 'S', 'l'); cx += cw[j]
    # tirmanma zinciri
    ey = ty - 5 * 20 - 66
    label(c, 40, ey + 40, 'Yükseltme zinciri (zorluk arttıkça, bütçe izin verdikçe)', 8.4, TEAL, 'SB', 'l')
    steps = [('developer', 'Sonnet low', OCHRE_L, OCHRE), ('aynı hata 2 kez', 'developer bir kez Opus', OCHRE_L, OCHRE), ('son tur FAIL', '/unstuck öner', TEAL_L, TEAL), ('unstuck', 'Fable high, bir kez', PLUM_L, PLUM), ('QA + critic', 'bir kez, döngü yok', TEAL_L, TEAL)]
    bx = 40; bw2 = 110
    for i, (a, b, fl, col) in enumerate(steps):
        box(c, bx + i * (bw2 + 22), ey - 30, bw2, 44, a, b, fl, col, tsize=7.8, ssize=6.6)
        if i: arrow(c, bx + i * (bw2 + 22) - 22, ey - 8, bx + i * (bw2 + 22), ey - 8)
    label(c, 40, ey - 48, 'Pro\'da Fable kullanım kredisinden gider, bu yüzden PO her seferinde senden açık bir evet ister. Max\'te bir değişiklikte otomatik bir kez çağrılır.', 7, SLATE, 'S', 'l')

# ---------- icerik ----------
S = []
def sec(title, sub=None):
    S.append(P(title, H1))
    if sub: S.append(P(sub, st('lead', fontSize=10.5, leading=15, textColor=SLATE, spaceAfter=8)))

# kapak
S += [Spacer(1, 150 * mm)]
S.append(P('Bu kılavuz, sistemi ilk kez kurup bir siteyi baştan sona nasıl yürüteceğini anlatır. Önce nasıl çalıştığını (diyagramlarla), sonra komutları, en sonda da bir diş kliniği sitesi için adım adım bir örnek bulacaksın.', st('cov', fontSize=11, leading=16)))
S.append(Spacer(1, 6))
S.append(table([['Profil', 'Bu hafta kullanılacak', 'Plan'], ['Pro', 'Evet (varsayılan)', 'Sonnet ağırlıklı, düşük efor, sıkı bütçe polisi'], ['Max', 'Zip\'te hazır', 'Opus ağırlıklı, yüksek efor, geniş limitler']], [30 * mm, 50 * mm, PW - 2 * MX - 80 * mm]))
S.append(NextPageTemplate('port')); S.append(PageBreak())

# 1 sistem
sec('Sistem nasıl çalışır', 'Tek muhatap PO, arkada dönen bir üretim döngüsü.')
S.append(P('Sen yalnızca <b>PO</b> ile konuşursun. PO, Claude Code\'daki ana oturumdur. Ne istediğini netleştirir, işi parçalara böler, uzman ajanları sırayla çağırır ve sonucu sana kısa bir özet olarak getirir. Ajanlar birbirini çağıramaz; bütün trafik PO üzerinden akar. Bu bilinçli bir tercih: hangi ajanın ne kadar token harcadığını tek noktadan kontrol edebiliriz.'))
S.append(P('Döngü şöyle işler: <b>planner</b> iş listesini çıkarır, <b>developer</b> kodu yazar, <b>qa-runner</b> betiklerle build, lint ve ekran görüntüsü alır, <b>design-critic</b> ekran görüntülerine bakıp senin zevk kurallarına göre PASS ya da FAIL der. FAIL ise fix listesi developer\'a döner. Sen bu turları görmezsin; PASS gelince PO sana ne açacağını söyler.'))
S.append(P('Pahalı modeller sadece karar gereken yerde çalışır. Kod yazan ve test eden roller ucuz modelde kalır. Ölçülebilen her şey (build, lint, renk ve font tespiti, proje haritası) LLM değil betik tarafından yapılır ve token harcamaz.'))
S.append(P('Temel fikirler', H2))
S += B(['<b>Dört mod.</b> Yeni site (/site), müşterinin eski sitesini yenileme (/redesign), mevcut projeyi tanıma (/adopt), mevcut projede değişiklik (/change). /site önce sorar: sıfırdan mı, yenileme mi?',
        '<b>Tek onay kapısı.</b> Yeni sitede yalnızca tasarım yönü onayı sorulur. Gerisini sistem kendi yürütür.',
        '<b>Zevk bir mercektir.</b> rules.md yalnızca mutlak yasakları tutar (italik ikinci satır başlık, 01/02/03 işaretleri, siyah-kırmızı palet, birebir klon). Gerisi taste-profile.md ve ideas.md\'dedir: senin işlerinden çıkan ilkeler ve uyarlanabilir fikirler. Sistem senin vibe\'ında yeni işler üretir; fikir ve component uyarlayabilir, birebir kopya üretmez. Sen yaptıkça öğrenir.',
        '<b>Token polisi.</b> Kullanım limitini kendi kendine okur, economy ve stop seviyelerinde davranışı değiştirir.',
        '<b>Skill\'ler.</b> Rollere bağlı must-have skill\'ler (taste/skills.md) yüklenir, sert yasaklar her zaman onların önerisinden üstündür.',
        '<b>Tekrar eden iş skill olur.</b> Aynı tür iş 3 kez yapılınca sistem /skillify önerir.'])
S.append(P('Kısa sözlük', H2))
S.append(table([['Terim', 'Anlamı'], ['PO', 'Ana Claude Code oturumu, tek muhatabın'], ['Ajan', 'Tek işi olan, kendi modeli ve eforu olan alt oturum'],
                ['Brief', 'Sitenin kısa tarifi (hedef kitle, ton, sayfalar, dil, stack)'], ['Baseline', 'Mevcut sitenin kaydedilmiş görünümü ve lint durumu; eski sorunlar FAIL sayılmaz'],
                ['Cost mark', 'İşin başında ve sonunda alınan token ölçümü; sonuç .pipeline/cost.md\'ye yazılır'], ['Fable', 'En güçlü model; yalnızca /unstuck için']], [30 * mm, PW - 2 * MX - 30 * mm]))
S.append(NextPageTemplate('land')); S.append(PageBreak())

# 2 UML bilesen
S.append(P('Bileşen diyagramı', H1))
S.append(Draw(AW / 1.12, (AH - 24) / 1.12, d_components, 1.12))
S.append(NextPageTemplate('port')); S.append(PageBreak())

# 3 ajanlar tablosu
sec('Ajanlar', 'Kim ne yapar, hangi modelle, neyi okur ve yazar.')
S.append(table([
    ['Ajan', 'Görev', 'Pro', 'Max', 'Okur', 'Yazar'],
    ['planner', 'Brief ya da isteği spec ve atomik görevlere çevirir. Kod yazmaz. Boş klasörde ilk görev proje iskeleti (create-next-app).', 'Sonnet, low, 8 tur', 'Opus, medium, 10 tur', 'brief.md, repo yapısı', 'spec.md, tasks.md'],
    ['design-director', 'Yalnızca yeni site. Palet, tipografi, yerleşim motifleri. Zevk profili ve fikir bankasından senin vibe\'ında bir yön kurar; fikir ve component uyarlar, birebir klon üretmez.', 'Sonnet, medium, 10', 'Opus, high, 12', 'brief, rules, taste-profile, ideas, used-directions, skills', 'design-brief.md'],
    ['developer-next', 'Next.js (App Router, TS, Tailwind) görevleri ve fix listeleri. Lazy-senior kuralı: önce var olanı kullan, ekleme yerine sil.', 'Sonnet, low, 25', 'Sonnet, medium, 30', 'görevler, design source, dokunacağı dosyalar', 'kod'],
    ['developer-shopify', 'Shopify teması (Liquid, section, ayarlar). Aynı kurallar.', 'Sonnet, low, 25', 'Sonnet, medium, 30', 'aynı', 'tema dosyaları'],
    ['qa-runner', 'qa.mjs çalıştırır, çıktıyı özetler. Mantık yürütmez.', 'Haiku, low, 5', 'Haiku, low', 'komut çıktısı', 'qa-report.md, shots/'],
    ['design-critic', 'Ekran görüntülerini kurallara ve design source\'a karşı yargılar. WARN satırlarını kendisi değerlendirir.', 'Sonnet, medium, 8', 'Opus, medium, 10', 'rules.md, skills.md, qa-report, shots', 'PASS / FAIL + fix listesi'],
    ['repo-analyst', 'Yalnızca /adopt. Mevcut projeyi okur, harita ve baseline çıkarır.', 'Haiku, low, 15', 'Sonnet, low', 'scan.mjs çıktısı, kod', 'project-map.md, design-baseline.md'],
    ['unstuck', 'Çözülemeyen sorun. Sadece stuck.md\'yi okur.', 'Fable, high, 15', 'Fable, high, 20', 'stuck.md', 'çözüm notu ve yama'],
], [33 * mm, 42 * mm, 20 * mm, 20 * mm, 28 * mm, PW - 2 * MX - 143 * mm]))
S.append(Spacer(1, 6))
S.append(note('<b>Neden developer Sonnet low?</b> Kod yazma işi çoğu zaman tarif edilmiş görev uygulamaktır; karar zaten planner ve design-director tarafında verilmiş olur. Pro\'da bütçe sıkışırsa developer\'ı Haiku\'ya indirmek ilk ayardır. Opus ya da Fable yalnızca takılma durumunda tek seferlik kullanılır.'))
S.append(NextPageTemplate('port')); S.append(PageBreak())

# 4 skill ve araclar
sec('Skill\'ler ve araçlar', 'Hangi rol neyi, ne zaman yükler.')
S.append(P('Must-have skill\'ler (taste/skills.md)', H2))
S.append(P('Bu dosya, her role hangi skill\'in bağlı olduğunu tutar; listede olmayan ya da yolu boş olanı ajan kendisi bulur (kurulu skill klasörlerini tarar). Gerekli skill hiç kurulu değilse ajan devam eder ve "eksik skill" diye bildirir. <b>/skills-wire</b> kurulu skill\'leri bulur (ui-ux-pro-max, frontend-design vb.), sana hangisi hangi role must-have diye sorar ve yolları yazar. Ajanlar skill\'i önce Skill aracıyla ada göre, olmazsa dosya yolundan okuyarak yükler. Eksik must-have skill\'i PO sana tek satırla bildirir; kurulum sadece onayınla yapılır.'))
S.append(table([['Skill', 'Rol', 'Ne zaman'], ['frontend-design', 'design-director, developer-next', 'Yeni site, yeni sayfa ya da section'], ['ui-ux-pro-max', 'design-director, design-critic', 'Palet ve tipografi kararı, review'],
                ['design-taste (pipeline\'ın)', 'design-critic', 'Her review'], ['nextjs-conventions', 'developer-next', 'Her görevde bir kez'], ['shopify-conventions', 'developer-shopify', 'Her görevde bir kez'],
                ['Otomatik üretilenler', 'ilgili roller', '/skillify ile eklenir']], [48 * mm, 62 * mm, PW - 2 * MX - 110 * mm]))
S.append(Spacer(1, 4))
S += B(['S sınıfı, bugfix ve metin değişikliklerinde skill yüklenmez (token tasarrufu).', 'Economy modunda yalnızca design-director skill yükler.',
        '400 satırı aşan SKILL.md her yüklemede token yer; /skills-wire bunu uyarır ve sadece design-director\'a bağlamayı önerir.', 'Sert yasaklar (rules.md) bir skill ne derse desin geçerlidir.'])
S.append(P('Otomatik skill üretimi', H2))
S.append(P('/site ve /change bittiğinde PO işin türünü kısa bir etiketle (ör. randevu-formu) <b>patterns.mjs</b> ile kaydeder. Aynı etiket 3. kez gelince çıktı READY olur ve PO tek cümleyle <b>/skillify</b> önerir. Onay verirsen taslak SKILL.md\'yi görürsün; sen evet demeden hiçbir şey yazılmaz.'))
S.append(Draw(PW - 2 * MX, 62, lambda c, w, h: [
    box(c, 0, 8, 90, 40, 'İş biter', 'etiket: randevu-formu', WHITE, INK, ssize=6.4), arrow(c, 90, 28, 108, 28),
    box(c, 108, 8, 92, 40, 'patterns.mjs add', 'sayaç artar', SLATE_L, SLATE, tsize=7.6), arrow(c, 200, 28, 216, 28),
    diamond(c, 252, 28, 72, 44, '3. kez?'), arrow(c, 288, 28, 308, 28), label(c, 298, 33, 'evet', 6.2),
    box(c, 308, 8, 80, 40, '/skillify', 'taslak + onay', PLUM_L, PLUM), arrow(c, 388, 28, 404, 28),
    box(c, 404, 8, w - 404, 40, 'skills/<etiket>', 'otomatik yüklenir', MIST, TEAL, tsize=7.6)]))
S.append(NextPageTemplate('port')); S.append(PageBreak())

# zevk sistemi
sec('Zevk sistemi', 'Senin işlerinden çıkan karar merceği: vibe benzer, sonuç yeni.')
S.append(P('Amaç, senin beğeneceğin tarzda siteler üretmek. Sistem eski işlerini şablon değil <b>fikir kaynağı</b> olarak okur; fikir ve component uyarlanabilir, yeni olmak şart değildir. Tek sınır birebir klondur.'))
S.append(Draw(PW - 2 * MX, 128, lambda c, w, h: [
    box(c, 0, 80, 92, 44, 'Projelerin', 'yerel klasör, LOVE ve HATE', WHITE, INK, ssize=6.4), arrow(c, 92, 102, 108, 102),
    box(c, 108, 80, 92, 44, 'taste-scan', 'betik, 0 token', SLATE_L, SLATE), arrow(c, 200, 102, 216, 102),
    box(c, 216, 80, 100, 44, 'Fikir kartları', 'haiku, proje başına 4 dosya', OCHRE_L, OCHRE, ssize=6.2), arrow(c, 316, 102, 332, 102),
    box(c, 332, 80, w - 332, 44, 'Profil + fikir bankası', 'taste-profile.md, ideas.md', PLUM_L, PLUM, ssize=6.4),
    box(c, 0, 4, 120, 50, 'design-director', 'vibe\'a uygun yön, fikir uyarlar', TEAL_L, TEAL, ssize=6.4),
    arrow(c, w - 62, 80, w - 62, 66, PLUM, 1), poly(c, [(w - 62, 66), (w - 62, 58), (60, 58), (60, 54)], PLUM, 1),
    arrow(c, 120, 29, 150, 29),
    box(c, 150, 4, 120, 50, 'design-critic', 'karar merceği + klon testi', TEAL_L, TEAL, ssize=6.4), arrow(c, 270, 29, 300, 29),
    box(c, 300, 4, w - 300, 50, 'Sen', 'onay, /feedback, yeni işler', WHITE, INK, ssize=6.4),
    poly(c, [(w - 70, 4), (w - 70, -4), (w + 4, -4), (w + 4, 102), (w - 2, 102)], SLATE, 0.8, (3, 2)) if False else None]))
S.append(P('Klon testi: üç ölçüt', H2))
S.append(table([['Durum', 'Sonuç', 'Not'],
                ['Palet, yerleşim ve metinden yalnızca biri eski bir işe benziyor', 'Serbest', 'Aynı vibe ve ödünç alınmış component normaldir.'],
                ['İkisi benziyor', 'Uyarı (not düşülür)', 'critic fix önermez, sadece belirtir.'],
                ['Üçü birden aynı', 'FAIL', 'Birebir klon. design-director yönü değiştirir.'],
                ['Çekirdek ilkeyle açık çelişki', 'FAIL', 'Örneğin sevmediğin bir hero kalıbı.'],
                ['rules.md mutlak yasağı', 'FAIL', 'İtalik başlık, 01/02/03, siyah-kırmızı palet.']],
               [78 * mm, 36 * mm, PW - 2 * MX - 114 * mm]))
S.append(P('Dosyalar', H2))
S.append(table([['Dosya', 'Ne tutar', 'Kim günceller'],
                ['taste-profile.md', 'Ağırlıklı ilkeler, kaçınılanlar, kalite ölçüsü, karar merceği soruları, öğrenilenler (en fazla 60 satır)', '/taste-init, /feedback, onay kapısı'],
                ['ideas.md', 'Eski işlerden uyarlanabilir fikir ve component satırları (en fazla 40 satır)', '/taste-init, beğendiğin bir parça'],
                ['used-directions.md', 'Önceki işlerin palet, font, konsepti. Yasak değil, bilgi', 'Her onaydan sonra PO'],
                ['rules.md', 'Yalnızca mutlak yasaklar ve "asla" dediğin kurallar', 'Sen ya da PO (sen "asla" dersen)'],
                ],
               [34 * mm, 90 * mm, PW - 2 * MX - 124 * mm]))
S.append(P('Nasıl öğrenir', H2))
S += B(['<b>Onay kapısında:</b> onayladığın yön "+", reddettiğin ya da değiştirdiğin şey "-" satırı olarak profile işlenir.',
        '<b>/feedback ile:</b> sevdiğin ve sevmediğin şey ilke olarak kaydedilir, tekrarlanan sinyalin ağırlığı artar; beğendiğin component ideas.md\'ye girer.',
        '<b>Yeni projelerle:</b> /taste-init tekrar çalışınca yalnızca yeni projeleri işler (scanned.json) ve profili birleştirir.',
        '<b>Maliyet:</b> tarama betik, fikir kartları haiku; design-director iki kısa dosya okur.'])
S.append(NextPageTemplate('port')); S.append(PageBreak())

# redesign
sec('Mevcut siteyi yenileme (/redesign)', 'Müşterinin eski sitesi: içerik kalır, arayüz bizim standardımızda baştan kurulur.')
S.append(P('/site önce şunu sorar: <b>sıfırdan yeni site mi, müşterinin mevcut sitesini yenileme mi?</b> Doğrudan bir URL verirsen (ya da /redesign &lt;url&gt; yazarsan) sormadan yenileme moduna geçer. Eski sitenin kodu elinde olmak zorunda değil; sistem canlı siteyi gezip içeriğini çıkarır. Çıkan içerik yeni arayüze oturtulur, arayüz eski siteye benzemez.'))
S.append(Draw(AWp, 150, lambda c, w, h: [
    box(c, 0, 92, 100, 48, 'URL', 'eski site adresi', WHITE, INK, ssize=6.6), arrow(c, 100, 116, 118, 116),
    box(c, 118, 92, 118, 48, 'site-extract', 'betik, 0 token: sayfalar, metin, görsel', SLATE_L, SLATE, ssize=6.2), arrow(c, 236, 116, 254, 116),
    box(c, 254, 92, 112, 48, 'Tanı (PO)', '3 görsel + özet, 10 satır', TEAL_L, TEAL, ssize=6.4), arrow(c, 366, 116, 384, 116),
    box(c, 384, 92, w - 384, 48, '6 soru (sen)', 'ne kalsın, ne değişsin', WHITE, INK, ssize=6.4),
    box(c, 0, 8, 118, 52, 'keep-map + brief', 'sayfa başına: koru, yeniden yaz, sil, birleştir', OCHRE_L, OCHRE, ssize=6.0), arrow(c, 118, 34, 136, 34),
    box(c, 136, 8, 118, 52, 'planner + director', 'REDESIGN modu: içerik katmanı, yeni yön', TEAL_L, TEAL, ssize=6.0), arrow(c, 254, 34, 272, 34),
    box(c, 272, 8, 92, 52, 'Onay kapısı', 'tek zorunlu onay', OCHRE_L, OCHRE, ssize=6.4), arrow(c, 364, 34, 382, 34),
    box(c, 382, 8, w - 382, 52, 'Döngü + içerik kontrolü', 'developer, qa, critic', MIST, TEAL, ssize=6.2),
    poly(c, [(w - 55, 92), (w - 55, 76), (59, 76), (59, 60)], SLATE, 0.9, (3, 2))]))
S.append(P('Sorulan sorular (tek mesaj, en fazla 6, "karar sen" geçerli)', H2))
S.append(table([['Soru', 'Seçenekler ve varsayılan'],
  ['Sayfalar', 'Her sayfa için koru, yeniden yaz, sil ya da birleştir. Varsayılan: hepsi korunur; ince ve tekrar eden sayfalar silinmek üzere önerilir.'],
  ['URL yapısı', 'Eski adresler korunsun mu? Varsayılan evet; değişen adresler için 301 yönlendirme eklenir (SEO).'],
  ['Logo ve renkler', 'Logo korunsun mu? Renkler kilitli (temel palet), gelişsin (başlangıç noktası) ya da serbest.'],
  ['Ton ve referans', 'Üç kelime, bir iki beğenilen site, bir nefret edilen site. Zevk profili bunun üstüne çalışır.'],
  ['Yeni özellik', 'Randevu formu, blog, WhatsApp butonu gibi eskisinde olmayan şeyler.'],
  ['Fotoğraflar', 'Eskiler kullanılsın (zayıf olanlar işaretlenir), yenileri gelecek ya da geçici yer tutucu.']],
  [32 * mm, AWp - 32 * mm]))
S.append(P('Betik ne çıkarır? (.pipeline/source/)', H2))
S.append(table([['Dosya', 'İçerik'],
  ['content.json', 'Sayfa sayfa başlıklar, metinler, görseller, formlar, meta bilgiler; iletişim, nav, footer, marka (logo, renkler, fontlar).'],
  ['content.md', 'PO\'nun okuduğu kısa envanter (sayfa başına özet). Tamamı okunmaz, token tasarrufu.'],
  ['keep-map.json', 'Sayfa başına eylem, yeni yol, zorunlu metinler ve kilitli marka öğeleri. PO soruların cevaplarıyla günceller.'],
  ['assets/ ve shots/', 'İndirilen görseller (en fazla 40) ve eski sitenin ekran görüntüleri (yalnızca neyin kötü olduğunu anlamak için).'],
  ['diagnosis.md', 'PO\'nun 10 satırlık tanısı: eski arayüzün zayıf yanları ve korunacak içerik güçleri.']],
  [32 * mm, AWp - 32 * mm]))
S.append(KeepTogether([P('Güvenceler', H2)] + B(['<b>Arayüz klon olmaz.</b> design-director eski ekran görüntülerini sadece sorunları anlamak için kullanır; critic eski siteyle aynı yerleşimi FAIL sayar.',
        '<b>İçerik kaybolmaz.</b> content-check, korunacak sayfalardaki anahtar metinlerin, telefonun, e-postanın ve 301 yönlendirmelerinin yeni sitede olup olmadığını otomatik doğrular; qa her turda çalıştırır.',
        '<b>Bilgi uydurulmaz.</b> Telefon, fiyat, unvan, yorum gibi şeyler yalnızca eski siteden gelir; eksik olan "[müşteriye sor]" olarak işaretlenir ve işin sonunda listelenir.',
        '<b>İçerik ve arayüz ayrı.</b> Metinler content/ modüllerinde, iletişim bilgisi tek dosyada durur; sonraki /change istekleri kolay olur.'])))
S.append(P('Örnek akış: eski bir diş kliniği sitesini yenilemek', H2))
S.append(code('''
mkdir yeni-klinik && cd yeni-klinik && git init
node <paket-klasoru>/install.mjs project .
claude
/redesign https://canakkaledis.net/
'''))
S.append(P('PO siteyi gezer ve sayfa tablosunu gösterir, 3 görsele bakıp kısa bir tanı yazar, sonra tek mesajda altı soru sorar. Örnek cevap: "Sayfaların hepsi kalsın, ince olanları birleştir; URL\'ler korunsun; logo kalsın, renkler gelişsin; sakin, güven veren, sıcak; randevu formu ve WhatsApp butonu ekle; fotoğraflar eskiler olsun, ekip fotoğrafları zayıf." PO keep-map ve brief\'i yazar, planner ve design-director çalışır, sen tek onay kapısında yeni yönü onaylarsın. Gerisi /site ile aynıdır: döngü, QA, critic, cost.md.'))
S.append(note('<b>Sınırlar:</b> Sayfa içeriği tarayıcıda geç yükleniyorsa ya da girişin arkasındaysa eksik gelebilir; tablo bunu gösterir, eksikleri sen tamamlarsın. Varsayılan en fazla 15 sayfa çekilir (büyük siteler için artırılabilir). Görselleri kullanmadan önce müşterinin kendi görseli olduğunu ve lisansını kontrol et. Örnekteki adres yalnızca akışı göstermek içindir; gerçek sayfalar analiz sırasında çıkar.'))
S.append(NextPageTemplate('land')); S.append(PageBreak())

# 5 sequence
S.append(P('Yeni site: sıra diyagramı (/site)', H1))
S.append(P('Mevcut siteyi yenilerken planner\'dan önce site-extract, tanı ve 6 soru adımları araya girer (bkz. Mevcut siteyi yenileme sayfası). Geri kalan akış aynıdır.', SMALL))
S.append(Spacer(1, 6))
S.append(Draw(AW, AH - 24, d_sequence))
S.append(NextPageTemplate('land')); S.append(PageBreak())
# 6 activity
S.append(P('Mevcut proje: akış diyagramı (/change)', H1))
S.append(Draw(AW / 1.12, 300, d_change, 1.12))
S.append(Spacer(1, 8))
S.append(table([['Sınıf', 'Ne zaman', 'Kim çalışır', 'Onay'],
    ['S', 'Metin, renk, boşluk, tek bileşen; yeni sayfa ya da veri yok', 'PO 3 satırlık görevi kendisi yazar, planner yok, en fazla 2 tur', 'Yok'],
    ['M', 'Yeni section, sayfa, form; yaklaşık 5 dosyaya kadar', 'planner (CHANGE) tasks.md yazar, 3 tur', 'Yok'],
    ['L', 'Yeni veri modeli, giriş sistemi, ödeme, birçok sayfanın yeniden tasarımı', 'planner, sonra 8 satırlık plan', 'Planı sen onaylarsın']],
    [18 * mm, 95 * mm, 110 * mm, LW - 2 * MX - 223 * mm]))
S.append(NextPageTemplate('land')); S.append(PageBreak())
# 7 state
S.append(P('Token polisi: durum diyagramı', H1))
S.append(Draw(AW / 1.08, (AH - 24) / 1.08, d_states, 1.08))
S.append(NextPageTemplate('port')); S.append(PageBreak())

# 8 klasorler
sec('Dosya düzeni', 'Hangi dosya nerede, kim yazar.')
S.append(P('Proje içinde (.pipeline/, git\'e girmez)', H2))
S.append(code('''
.pipeline/
  brief.md               site tarifi (sen yazarsın, PO düzenler)
  spec.md  tasks.md      planner çıktısı
  design-brief.md        yeni sitenin tasarım kaynağı
  design-baseline.md     mevcut sitenin kayıtlı görünümü (/adopt)
  project-map.md         mevcut projenin haritası (/adopt)
  qa-report.md  shots/   qa-runner çıktısı ve ekran görüntüleri
  progress.md  history.md  cost.md   ilerleme, tarihçe, token maliyeti
  changes/<tarih-slug>/  her /change için request.md ve tasks.md
  stuck.md               /unstuck'ın tek girdisi
'''))
S.append(P('Kullanıcı klasöründe (~/.claude/)', H2))
S.append(code('''
~/.claude/
  agents/  commands/  skills/        sistemin kendisi
  pipeline-scripts/                  qa, design-lint, scan, budget, patterns...
  taste/rules.md  taste-profile.md  ideas.md  skills.md
         used-directions.md  references/  scanned.json
  budget/budget.json  state.json     limitler ve canlı kullanım verisi
  pipeline-profile.json              aktif profil (pro ya da max)
  pipeline-patterns.json             tekrar sayacı
'''))
S.append(note('<b>Profil değiştirmek:</b> <font name="M">node install.mjs profile max</font> ve her projede <font name="M">node install.mjs project &lt;klasör&gt;</font> tekrar. Kurulum mevcut taste dosyalarının üzerine yazmaz.', TEAL, TEAL_L))
S.append(P('Betikler ve araçlar', H2))
S.append(table([['Araç', 'Ne yapar', 'Not'],
                ['RTK', 'Bash çıktısını sıkıştırır', 'Read, Grep, Glob\'a dokunmaz. Kurulum SETUP adım 4.'],
                ['ponytail fikri', 'Lazy-senior kuralları', 'Eklenti kurulmaz; kurallar developer ajanlarına gömülü. Tasarım aşamalarında yoktur.'],
                ['design-lint.mjs', 'Yasak desen taraması', 'italic, 01/02/03, siyah-kırmızı palet vb. 0 token.'],
                ['qa.mjs', 'Build, lint, ekran görüntüsü', '--changed ve --baseline ile eski sorunlar sayılmaz.'],
                ['scan.mjs', 'Proje haritası', '/adopt\'ın ilk adımı.'],
                ['extract-style.mjs', 'Canlı siteden palet, font, hero', 'playwright gerekir.'],
                ['taste-scan.mjs', 'Yerel proje klasörünü tarar', '/taste-init kullanır. kalvia-woods ve dentilion hariç.'],
                ['budget.mjs', 'Token polisi', 'Hook ve /budget komutu.']], [34 * mm, 52 * mm, PW - 2 * MX - 86 * mm]))
S.append(PageBreak())

# 9 komutlar
sec('Komutlar', 'Hepsi Claude Code içinde / ile başlar. Parantez içi: ne zaman kullanılır.')
S.append(table([
    ['Komut', 'Ne yapar', 'Ne zaman'],
    ['/site &lt;brief veya dosya&gt;', 'Sıfırdan yeni site: soru, plan, tasarım yönü, onay, döngü, rapor.', 'Boş proje klasörü, yeni müşteri.'],
    ['/redesign &lt;url&gt;', 'Müşterinin eski sitesini analiz eder, ne korunacağını sorar, içeriği yeni bir arayüze taşır. /site\'ın yenileme modudur; /site URL verirsen de aynı akış başlar.', 'Eski site var ama kod elinde yok ya da arayüz baştan yapılacak.'],
    ['/adopt [canlı url]', 'Mevcut projeyi tarar, harita, baseline ve QA/lint başlangıç durumunu çıkarır.', 'Eski ya da yarım proje, bir kez.'],
    ['/change &lt;istek&gt;', 'Mevcut projede özellik ya da müşteri geri bildirimi. S, M, L sınıflar, git dalı, döngü.', 'Site var, bir şey eklenecek ya da düzeltilecek.'],
    ['/feedback &lt;metin&gt;', 'Bitmiş işe senin yorumun. Kısa düzeltme yapılır; sevdiğin ve sevmediğin şey zevk profiline işlenir.', '"Hero çok sıkıcı", "kartlar aynı".'],
    ['/status', 'İş, tur, son sonuç ve maliyetin özeti.', 'Ara sıra.'],
    ['/budget', 'Limit durumu, seviye ve geçici override (Pro 60 dk, Max 120 dk).', 'Haftanın başında ve ağır işlerden önce.'],
    ['/handoff', 'Yeni oturum için kısa devir notu yazar.', 'Oturum uzayınca ya da gün sonunda.'],
    ['/taste-init [klasör]', 'Yerel projelerini tarar, LOVE/HATE ve genel zevkini sorar; ucuz bir fikir çıkarma turuyla taste-profile.md (karar merceği) ve ideas.md (fikir bankası) yazar. Tekrar çalıştırınca yalnızca yeni projeleri işler.', 'Kurulumda bir kez, sonra gerektikçe.'],
    ['/skills-wire', 'Kurulu skill\'leri bulur, rollere bağlar, taste/skills.md yazar.', 'Kurulumda bir kez, yeni skill kurunca.'],
    ['/skillify &lt;etiket&gt;', 'Tekrar eden işi kalıcı skill\'e çevirir. Onaysız yazmaz.', 'PO "3. kez yaptık" dediğinde.'],
    ['/unstuck', 'Çözülemeyen sorunu stuck.md\'ye yazar ve Fable\'ı bir kez çağırır.', 'Döngü başarısız bitince. Pro\'da evet onayı ister.'],
], [43 * mm, 82 * mm, PW - 2 * MX - 125 * mm]))
S.append(Spacer(1, 6))
S.append(note('<b>Hızlı seçim:</b> site yok ve yeni → /site. Müşterinin eski sitesini yenileyeceksin → /redesign &lt;url&gt;. Site var ama PO tanımıyor → /adopt. Site var ve PO tanıyor → /change. Sadece fikrin var → /feedback. Takıldıysa → /unstuck.', TEAL, TEAL_L))
S.append(NextPageTemplate('port')); S.append(PageBreak())

# 10 senaryo
sec('Örnek senaryo: diş kliniği sitesi', 'Kurgusal müşteri: Ceylin Diş Kliniği. Baştan sona ne yapılır, PO ne sorar, ne görürsün.')
S.append(note('Bu senaryo uydurmadır; adlar, renkler ve cevaplar örnektir. Kendi dental projen (dentilion) ayrı ve zaten yapım aşamasında, bu akışa dahil değil.'))
S.append(P('Hazırlık', H2))
S.append(P('Önce sistem bir kez kurulmuş olmalı (SETUP.md). Kurulum bittiyse ve bu hafta Pro kullanıyorsan profil Pro\'dadır. Yeni bir klasör açıp proje kurulumunu yap:'))
S.append(code('''
mkdir ceylin-dis && cd ceylin-dis
git init
node <paket-klasoru>/install.mjs project .
claude
'''))
S.append(P('Claude Code açılınca önce <font name="M">/budget</font> yaz. green görüyorsan devam. economy ya da stop ise büyük işe başlamayı sonraya bırak.'))
S.append(P('Brief', H2))
S.append(P('Şablonu kopyala ve doldur. Üç satır bile yeter, eksikleri PO sorar:'))
S.append(code('''
Marka: Ceylin Diş Kliniği, Kadıköy
Hedef kitle: 25-45 yaş, şehirli, estetik diş ve implant arayan
Ton: sakin, güven veren, steril değil
Sayfalar: ana sayfa, tedaviler, ekip, fiyat sorusu, iletişim ve randevu
Dil: Türkçe. Stack: Next.js
Referans: iki site beğenmiyorum (hero'sunda kalın ilk satır, italik ikinci satır var)
Karar sen
'''))
S.append(P('Başlatma', H2))
S.append(code('/site brief.md'))
S.append(P('PO brief\'i .pipeline/brief.md\'ye yazar. Eksik varsa <b>tek mesajda en fazla 5 soru</b> sorar. Örnek: "Randevu formu e-posta mı atsın, takvime mi düşsün? Gerçek fotoğraf var mı? Logo var mı? Fiyat gösterilsin mi?" Cevap vermek istemediğine "karar sen" yaz. Sonra PO planner\'ı, ardından design-director\'ı çalıştırır. Boş klasör olduğu için planner ilk görev olarak Next.js iskeletini kurdurur.'))
S.append(P('Onay kapısı', H2))
S.append(P('Tek zorunlu duraklama burası. PO en fazla 12 satırlık bir özet getirir. Örnek:'))
S.append(code('''
Stack: Next.js 15, TypeScript, Tailwind. Sayfalar: ana sayfa, tedaviler, ekip, iletişim.
Yön: Klinik, bir hasta odasından çok bir kitapçı sakinliğinde. Geniş boşluklar,
     tek odak noktası olan sayfalar, fotoğraf ağırlıklı hero.
Palet: #F3EFE6 zemin, #1F4D4A ana, #C98A3D vurgu, #2B2B2B metin
Tip: Fraunces (başlık, düz), Inter (metin)
Onaylıyor musun?
'''))
S.append(P('Burada gerçek karar veriyorsun. Palet ya da yön hoşuna gitmediyse neden gitmediğini yaz (örnek: "çok soğuk, daha sıcak olsun"). Onaylarsan PO bu yönü used-directions.md\'ye kaydeder ve zevk profiline "+ onaylandı" satırı olarak işler; reddettiğin her şey "-" satırı olur. Böylece bir sonraki site seni daha iyi tanır.'))
S.append(P('Döngü ve ilk bakış', H2))
S.append(P('Onaydan sonra sen beklersin. Arkada developer sayfaları yazar, qa-runner build ve ekran görüntüsü alır, design-critic yasakları ve yön uyumunu kontrol eder. Pro\'da en fazla 3 tur. Sonunda PO "şunu aç" der. Yerelde çalıştır:'))
S.append(code('npm run dev     # http://localhost:3000'))
S.append(P('Bir şey sinirine dokunduysa <font name="M">/feedback</font> ile söyle:'))
S.append(code('/feedback hero fotoğrafı çok büyük, iletişim butonu ilk ekranda görünmüyor'))
S.append(P('Müşteri geri bildirimi', H2))
S.append(P('Site yayında ve müşteri aradı: "Randevu formuna telefon alanı ekleyin, ayrıca Çarşamba günü kapalıyız yazsın." Bu mevcut proje; sıfırdan başlanmaz:'))
S.append(code('/change randevu formuna telefon alanı ekle, çalışma saatlerinde çarşambayı kapalı göster'))
S.append(P('PO isteği sınıflar. Bu iş küçük (form alanı ve metin): <b>S</b>, planner çağrılmaz, 3 satırlık görev yazılır. PO bir <font name="M">change/randevu-telefon</font> dalı açar, developer değişikliği yapar, qa-runner yalnızca etkilenen rotalara bakar, critic sadece o sayfayı baseline\'a karşı inceler. Çalışma ağacı kirliyse PO önce commit ya da stash\'i ister.'))
S.append(P('Takılırsan', H2))
S.append(P('Diyelim takvim entegrasyonu 3 turda geçmedi. PO kalan sorunu en fazla 8 satırda gösterir ve <font name="M">/unstuck</font> önerir. Pro\'da bu Fable kullanır ve kredi harcar; PO açık bir evet ister. Evet dersen Fable bir kez çalışır, ardından QA ve critic bir kez bakar, döngü tekrar başlamaz. Hâlâ çözülmediyse sorunu elle ele almak gerekir.'))
S.append(P('Maliyet, devir ve tekrar', H2))
S += B(['<b>Maliyet:</b> .pipeline/cost.md her işin token ölçümünü tutar. Haftanın başında <font name="M">/budget</font> ve cost.md\'ye bak; ağır iş seçmeden önce ne kadar yer kaldığını bilirsin.',
        '<b>Devir:</b> gün sonunda <font name="M">/handoff</font> yaz. Yarın yeni oturumda PO sadece o notu okur.',
        '<b>Tekrar:</b> Aynı ay üç diş kliniğinde "randevu formu" yaptıysan PO üçüncüde şunu söyler: "Bunu 3. kez yaptık, /skillify randevu-formu ile skill\'e çevirebilirim." Evet dersen taslağı gösterir, onayınla kaydeder; sonraki sitelerde developer onu otomatik kullanır.'])
S.append(P('Bir bakışta özet', H2))
S.append(table([['Aşama', 'Komut', 'Sen ne yaparsın', 'PO ne yapar'],
                ['Kurulum', 'install.mjs project', 'Klasör aç, git init', 'CLAUDE.md ve ayarları yazar'],
                ['Başlangıç', '/site brief.md', 'Brief ve 5 soruya cevap', 'Sorar, planlar, yön önerir'],
                ['Onay', '(PO sorar)', 'Yönü onayla ya da reddet', 'Özet, palet, tip'],
                ['Üretim', '(otomatik)', 'Bekle', 'Döngü, rapor, maliyet'],
                ['Gözden geçirme', '/feedback', 'Yorum yaz', 'Kısa düzeltme turu'],
                ['Müşteri isteği', '/change', 'İsteği yapıştır', 'Sınıfla, dal aç, uygula'],
                ['Takılma', '/unstuck', 'Pro\'da evet de', 'Fable bir kez'],
                ['Kapanış', '/handoff', '-', 'Devir notu']], [28 * mm, 32 * mm, 52 * mm, PW - 2 * MX - 112 * mm]))
S.append(NextPageTemplate('port')); S.append(PageBreak())

# 11 sss
sec('Sık sorulanlar ve ipuçları')
faq = [('Limit dolmak üzere, ne olur?', 'Token polisi economy\'de ucuz moda geçer (ör. critic yalnızca iki ekran görüntüsüne bakar). stop\'ta ajan çağrısı engellenir; qa-runner hariç. /budget override ile geçici açılır.'),
       ('rate_limits verisi gelmiyor?', 'Abonelik (Pro, Max) hesabında gelir. Gelmiyorsa sadece statik sınırlar (tur ve maxTurns) çalışır; /usage\'ı elle izlemen gerekir.'),
       ('Mevcut siteyi bozar mı?', 'Hayır: /change ayrı bir git dalında çalışır, main\'e dokunmaz, push etmez. Eski lint sorunları baseline sayesinde FAIL olmaz.'),
       ('Hangi işte Opus ya da Fable?', 'Pro\'da normalde hiçbirinde: aynı hata 2 kez tekrarlarsa developer bir kez Opus ile, tüm yollar tıkanırsa /unstuck ile Fable (onayınla). Max\'te planner, design-director ve critic zaten Opus çalışır ve /unstuck gerekirse PO tarafından otomatik çağrılır. Brief\'e "opus" yazarsan Pro\'da da design-director bir kez Opus çalışır.'),
       ('Zevkim sistemi nasıl öğreniyor?', '/taste-init yerel projelerini tarar, sana LOVE/HATE ve neyi neden sevdiğini sorar, ucuz bir model turuyla fikir kartlarını çıkarır. Sonuç taste-profile.md (karar merceği) ve ideas.md\'dir. Sistem bu vibe\'da yeni işler üretir; fikir ve component uyarlayabilir, ama ayni palet, yerleşim ve metin birlikte tekrarlanmaz. /feedback, onaylar ve yeni projeler profili sürekli günceller.'),
       ('İlk hafta öneri?', 'Küçük bir /change ile pilot yap. /budget ve cost.md\'yi izle. Pro sıcaksa developer\'ı Haiku\'ya indir, ekran görüntülerini sınırla.')]
for q, a in faq:
    S.append(KeepTogether([P(q, H3), P(a)]))
S.append(Spacer(1, 6))
S.append(note('<b>Doğrulanmamış varsayımlar:</b> statusLine\'daki rate_limits alanları, effortLevel ayarı, CLAUDE_AUTOCOMPACT_PCT_OVERRIDE ve model takma adı fable resmi dokümanla doğrulanmadı. Pro\'da Fable ve Max\'te haftalık pay bilgileri üçüncü taraf bir limit rehberinden geliyor. İlk kullanımda <font name="M">node install.mjs doctor</font> ve /budget ile gerçek davranışı kontrol et.'))

# ---------- olustur ----------
class Doc(BaseDocTemplate):
    pass
doc = Doc(OUT, pagesize=A4, title='Claude Code Pipeline Kullanım Kılavuzu', author='Ata Bayraktar', leftMargin=MX, rightMargin=MX)
fp = Frame(MX, 20 * mm, PW - 2 * MX, PH - 20 * mm - 18 * mm, id='fp', leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
fl = Frame(MX, 20 * mm, LW - 2 * MX, LH - 20 * mm - 14 * mm, id='fl', leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
fc = Frame(MX, 20 * mm, PW - 2 * MX, PH - 40 * mm, id='fc', leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
doc.addPageTemplates([PageTemplate('cover', frames=[fc], onPage=on_cover, pagesize=A4),
                      PageTemplate('port', frames=[fp], onPage=on_port, pagesize=A4),
                      PageTemplate('land', frames=[fl], onPage=on_land, pagesize=landscape(A4))])
S.insert(0, NextPageTemplate('cover')) if False else None
doc.build(S)
print('ok', OUT)
