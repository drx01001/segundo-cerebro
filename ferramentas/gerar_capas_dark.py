"""Capas no estilo "dark motivational collage" (Pinterest): preto e branco, grão, colagem de blocos,
tipografia condensada grande e um toque de vermelho. Tudo desenhado aqui, sem fotos de terceiros.
Uso: python ferramentas/gerar_capas_dark.py"""
import math, random, pathlib
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops, ImageOps

W, H = 1600, 520
SAIDA = pathlib.Path(__file__).resolve().parent.parent / 'capas'
SAIDA.mkdir(exist_ok=True)
F = 'C:\\Windows\\Fonts\\'
def fnt(n, t):
    try: return ImageFont.truetype(F + n, t)
    except OSError: return ImageFont.load_default()
def bahn(t, estilo='Bold Condensed'):
    f = fnt('bahnschrift.ttf', t)
    try: f.set_variation_by_name(estilo)
    except Exception: pass
    return f
IMPACT = lambda t: fnt('impact.ttf', t)
MONO = lambda t: fnt('consolab.ttf', t)
MAO = lambda t: fnt('Inkfree.ttf', t)
SERIF = lambda t: fnt('georgiai.ttf', t)
BRANCO, CINZA, VERM = (240, 238, 232), (150, 148, 142), (214, 40, 40)

def ruido(w, h, forca=40, seed=0):
    random.seed(seed)
    return Image.effect_noise((w, h), forca).convert('L')

def textura(w, h, tom, seed):
    """fundo de concreto/papel escuro"""
    base = Image.new('L', (w, h), tom)
    n = ruido(w, h, 60, seed).filter(ImageFilter.GaussianBlur(1.2))
    n2 = ruido(w // 8 + 1, h // 8 + 1, 90, seed + 1).resize((w, h), Image.BICUBIC)
    img = ImageChops.add(ImageChops.multiply(base, Image.new('L', (w, h), 255)), Image.new('L', (w, h), 0))
    img = Image.blend(img, n, .12)
    img = Image.blend(img, n2, .10)
    return img.convert('RGB')

# ── motivos dos blocos ──
def m_relogio(w, h, s):
    img = textura(w, h, 18, s); d = ImageDraw.Draw(img)
    f = bahn(int(h * .42), 'Light Condensed')
    d.text((w / 2, h / 2 - 6), '05:00', font=f, fill=BRANCO, anchor='mm')
    d.text((w / 2, h / 2 + h * .26), 'A C O R D A', font=MONO(max(12, h // 16)), fill=CINZA, anchor='mm')
    return img
def m_chaves(w, h, s):
    img = textura(w, h, 14, s); d = ImageDraw.Draw(img)
    fs = bahn(max(14, h // 9), 'SemiBold')
    for i, (txt, on) in enumerate([('Disciplina', True), ('Motivação', False), ('Desculpas', False)]):
        y = h * .26 + i * h * .24
        d.text((w * .12, y), txt, font=fs, fill=BRANCO if on else CINZA, anchor='lm')
        x0, r = w * .68, h * .06
        d.rounded_rectangle([x0, y - r, x0 + r * 3.6, y + r], radius=r, fill=(70, 200, 110) if on else (60, 60, 60))
        cx = x0 + r * 2.6 if on else x0 + r
        d.ellipse([cx - r * .82, y - r * .82, cx + r * .82, y + r * .82], fill=(245, 245, 245))
    return img
def m_velas(w, h, s):
    random.seed(s); img = textura(w, h, 12, s); d = ImageDraw.Draw(img)
    n = max(8, w // 22); y = h * .65
    for i in range(n):
        x = w * .08 + i * (w * .84 / n)
        y2 = y + random.uniform(-h * .12, h * .1); y = max(h * .2, min(h * .85, y2 - h * .03))
        alta = y2 > y
        top, bot = sorted([y, y2])
        cor = (230, 230, 225) if alta else VERM
        d.line([x + 4, top - h * .05, x + 4, bot + h * .05], fill=cor, width=2)
        d.rectangle([x, top, x + 8, max(bot, top + 4)], fill=cor)
    d.text((w * .08, h * .1), 'ROI ▲', font=MONO(max(12, h // 14)), fill=CINZA)
    return img
def m_checklist(w, h, s):
    img = textura(w, h, 205, s).point(lambda v: v)  # papel claro
    d = ImageDraw.Draw(img)
    for i in range(1, 7):
        d.line([w * .06, h * (.18 + i * .12), w * .94, h * (.18 + i * .12)], fill=(170, 168, 160), width=1)
    itens = [('acordar 5h', 1), ('treinar', 1), ('executar o plano', 1), ('reclamar', 0)]
    fm = MAO(max(16, h // 9))
    for i, (t, ok) in enumerate(itens):
        y = h * (.24 + i * .17)
        d.rectangle([w * .1, y - 9, w * .1 + 18, y + 9], outline=(30, 30, 30), width=2)
        if ok: d.line([w * .1 + 3, y, w * .1 + 8, y + 6, w * .1 + 17, y - 9], fill=(30, 30, 30), width=3)
        else: d.line([w * .1 + 26, y, w * .1 + 30 + len(t) * h * .045, y], fill=VERM, width=3)
        d.text((w * .1 + 30, y), t, font=fm, fill=(25, 25, 25), anchor='lm')
    return ImageOps.grayscale(img).convert('RGB') if False else img
def m_denovo(w, h, s):
    img = textura(w, h, 10, s); d = ImageDraw.Draw(img)
    f = bahn(max(18, h // 7))
    for i in range(6):
        d.text((w / 2, h * (.14 + i * .145)), 'DE NOVO', font=f, fill=BRANCO if i < 5 else VERM, anchor='mm')
    return img
def m_frase(w, h, s, txt='confie no\nprocesso.'):
    img = textura(w, h, 22, s); d = ImageDraw.Draw(img)
    d.multiline_text((w * .12, h * .5), txt, font=SERIF(max(18, h // 7)), fill=BRANCO, anchor='lm', spacing=6)
    return img
def m_anilhas(w, h, s):
    img = textura(w, h, 16, s); d = ImageDraw.Draw(img)
    cy = h * .52
    d.rectangle([w * .06, cy - 4, w * .94, cy + 4], fill=(120, 120, 118))
    for x, ph in [(.18, .62), (.25, .5), (.75, .5), (.82, .62)]:
        d.rounded_rectangle([w * x - 12, cy - h * ph / 2, w * x + 12, cy + h * ph / 2], radius=5, fill=(48, 48, 48), outline=(90, 90, 90))
    d.text((w / 2, h * .12), 'S E M  D E S C A N S O', font=MONO(max(11, h // 18)), fill=CINZA, anchor='mm')
    return img
def m_escada(w, h, s):
    img = textura(w, h, 20, s); d = ImageDraw.Draw(img)
    n = 7
    for i in range(n):
        x0 = w * .1 + i * w * .8 / n; y0 = h * .85 - (i + 1) * h * .7 / n
        d.rectangle([x0, y0, w * .9, y0 + h * .7 / n], fill=(34 + i * 6,) * 3)
    d.text((w * .1, h * .12), 'um degrau por dia', font=MAO(max(14, h // 11)), fill=BRANCO)
    return img
def m_lua(w, h, s):
    img = textura(w, h, 8, s); d = ImageDraw.Draw(img)
    r = min(w, h) * .26
    d.ellipse([w * .62 - r, h * .38 - r, w * .62 + r, h * .38 + r], fill=(205, 203, 196))
    pts = [(0, h)] + [(x, h * .72 + 18 * math.sin(x / 40 + s)) for x in range(0, w + 10, 10)] + [(w, h)]
    d.polygon(pts, fill=(6, 6, 6))
    return img
def m_dinheiro(w, h, s):
    img = textura(w, h, 24, s); d = ImageDraw.Draw(img)
    for i in range(6):
        y = h * .78 - i * h * .09
        d.rounded_rectangle([w * .18 + i * 3, y, w * .82 + i * 3, y + h * .08], radius=3, fill=(70 + i * 8, 78 + i * 8, 70 + i * 8), outline=(30, 30, 30))
    d.text((w / 2, h * .16), 'R$', font=bahn(max(20, h // 5)), fill=BRANCO, anchor='mm')
    return img
def m_semdesculpas(w, h, s):
    img = textura(w, h, 30, s); d = ImageDraw.Draw(img)
    f = IMPACT(max(18, h // 6))
    d.text((w / 2, h * .42), 'SEM', font=f, fill=(10, 10, 10), anchor='mm')
    d.text((w / 2, h * .66), 'DESCULPAS', font=f, fill=(10, 10, 10), anchor='mm')
    return img
MOTIVOS = [m_relogio, m_chaves, m_velas, m_checklist, m_denovo, m_frase, m_anilhas, m_escada, m_lua, m_dinheiro, m_semdesculpas]

def colagem(seed, centro_w=.40):
    """grade de blocos com uma faixa central reservada ao título"""
    random.seed(seed)
    img = Image.new('RGB', (W, H), (6, 6, 6))
    cx0, cx1 = int(W * (.5 - centro_w / 2)), int(W * (.5 + centro_w / 2))
    gap = 6
    motivos = MOTIVOS[:]; random.shuffle(motivos)
    k = 0
    for x0, x1 in [(gap, cx0 - gap), (cx1 + gap, W - gap)]:
        x = x0
        while x < x1 - 60:
            cw = min(x1 - x, random.choice([150, 190, 230, 260]))
            if x1 - (x + cw) < 90: cw = x1 - x
            y = gap
            while y < H - 60:
                ch = min(H - gap - y, random.choice([150, 170, 200, 250]))
                if H - gap - (y + ch) < 90: ch = H - gap - y
                bloco = motivos[k % len(motivos)](cw, ch, seed * 31 + k); k += 1
                img.paste(bloco, (x, y))
                y += ch + gap
            x += cw + gap
    meio = textura(cx1 - cx0, H - 2 * gap, 7, seed + 99)
    img.paste(meio, (cx0, gap))
    return img

def titulo(img, linhas, cores=None, fonte=None, tam=None):
    d = ImageDraw.Draw(img)
    n = len(linhas)
    tam = tam or (int(H * .3) if n == 1 else int(H * .2) if n == 2 else int(H * .15))
    mk = fonte or IMPACT
    f = mk(tam)
    larg = W * .38 - 50   # cabe na faixa do meio
    while max(d.textlength(l, font=f) for l in linhas) > larg and tam > 30:
        tam -= 4; f = mk(tam)
    alt = tam * 1.02
    y0 = H / 2 - alt * (n - 1) / 2
    for i, l in enumerate(linhas):
        cor = (cores or [BRANCO] * n)[i]
        sombra = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(sombra).text((W / 2 + 3, y0 + i * alt + 5), l, font=f, fill=(0, 0, 0, 200), anchor='mm')
        img.paste(sombra.filter(ImageFilter.GaussianBlur(8)), (0, 0), sombra.filter(ImageFilter.GaussianBlur(8)))
        d.text((W / 2, y0 + i * alt), l, font=f, fill=cor, anchor='mm')

def acabamento(img, seed):
    g = ImageOps.grayscale(img).convert('RGB')
    # mantém o vermelho e o verde dos blocos (o resto fica em preto e branco)
    mask = Image.eval(ImageChops.subtract(img.split()[0], img.split()[1]), lambda v: 255 if v > 60 else 0).filter(ImageFilter.GaussianBlur(1))
    mask2 = Image.eval(ImageChops.subtract(img.split()[1], img.split()[0]), lambda v: 255 if v > 60 else 0)
    g.paste(img, (0, 0), ImageChops.lighter(mask, mask2))
    n = ruido(W, H, 70, seed).convert('RGB')
    g = ImageChops.overlay(g, Image.blend(Image.new('RGB', (W, H), (128,) * 3), n, .28))
    # vinheta
    v = Image.new('L', (160, 52))
    px = v.load()
    for y in range(52):
        for x in range(160):
            dx, dy = (x - 80) / 80, (y - 26) / 26
            px[x, y] = int(255 * (1 - .55 * min(1, (dx * dx * .6 + dy * dy * .5)) ** 1.6))
    v = v.resize((W, H), Image.BICUBIC)
    return Image.composite(g, Image.new('RGB', (W, H), (0, 0, 0)), v)

def salvar(img, nome):
    img.save(SAIDA / f'{nome}.jpg', quality=84, optimize=True, progressive=True)
    print('ok', nome)

CAPAS = [
    ('dark-foco',        ['FOCO'], None, None),
    ('dark-voce-vs-voce',['VOCÊ', 'VS', 'VOCÊ'], [BRANCO, VERM, BRANCO], None),
    ('dark-disciplina',  ['Disciplina'], None, lambda t: fnt('segoeuib.ttf', t)),
    ('dark-sem-desculpas',['SEM', 'DESCULPAS'], [BRANCO, VERM], None),
    ('dark-obsessao',    ['OBSESSÃO', 'VENCE TALENTO'], None, None),
    ('dark-de-novo',     ['LEVANTA.', 'DE NOVO.'], [BRANCO, VERM], None),
    ('dark-nao-desista', ['NÃO DESISTA', 'DE SI MESMO.'], None, lambda t: bahn(t)),
    ('dark-constancia',  ['CONSTÂNCIA'], None, None),
]
for i, (nome, linhas, cores, fonte) in enumerate(CAPAS):
    img = colagem(i + 3)
    img = acabamento(img, i)
    titulo(img, linhas, cores, fonte, int(H * .25) if nome == 'dark-disciplina' else None)
    salvar(img, nome)
