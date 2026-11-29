"""Gera as capas motivacionais (estética Pinterest: degradês quentes, sol, montanhas, arcos, grão de filme).
Tudo desenhado aqui, sem imagens de terceiros. Uso: python ferramentas/gerar_capas.py"""
import math, random, pathlib
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

W, H = 1600, 520
SAIDA = pathlib.Path(__file__).resolve().parent.parent / 'capas'
SAIDA.mkdir(exist_ok=True)
F = r'C:\Windows\Fonts'

def fonte(nome, tam):
    for n in nome:
        try: return ImageFont.truetype(f'{F}\\{n}', tam)
        except OSError: pass
    return ImageFont.load_default()

SERIF_IT = lambda t: fonte(['georgiai.ttf', 'timesi.ttf'], t)
SERIF_B = lambda t: fonte(['georgiab.ttf', 'timesbd.ttf'], t)
SANS = lambda t: fonte(['segoeui.ttf', 'arial.ttf'], t)

def degrade(cores, vertical=True):
    img = Image.new('RGB', (W, H))
    px = img.load()
    n = len(cores) - 1
    for i in range(H if vertical else W):
        t = i / ((H if vertical else W) - 1)
        k = min(int(t * n), n - 1); tt = t * n - k
        c = tuple(int(cores[k][j] + (cores[k + 1][j] - cores[k][j]) * tt) for j in range(3))
        if vertical:
            for x in range(W): px[x, i] = c
        else:
            for y in range(H): px[i, y] = c
    return img

def grao(img, forca=14, seed=1):
    random.seed(seed)
    ruido = Image.effect_noise((W, H), forca).convert('RGB')
    return ImageChops.overlay(img, Image.blend(Image.new('RGB', (W, H), (128, 128, 128)), ruido, 0.35))

def vinheta(img, forca=0.55):
    # máscara radial: centro claro, bordas escurecem até 'forca'
    pw, ph = 160, 52
    m = Image.new('L', (pw, ph))
    px = m.load()
    for y in range(ph):
        for x in range(pw):
            dx, dy = (x - pw / 2) / (pw / 2), (y - ph / 2) / (ph / 2)
            dist = min(1, math.sqrt(dx * dx * 0.7 + dy * dy * 0.5))
            px[x, y] = int(255 * (1 - forca * dist ** 2.2))
    m = m.resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(8))
    preto = Image.new('RGB', (W, H), (8, 7, 6))
    return Image.composite(img, preto, m)

def sol(img, cx, cy, r, cor, brilho=True):
    camada = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(camada)
    if brilho:
        for i in range(30, 0, -1):
            a = int(60 * (1 - i / 30))
            d.ellipse([cx - r - i * 6, cy - r - i * 6, cx + r + i * 6, cy + r + i * 6], fill=cor + (a // 4,))
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=cor + (255,))
    camada = camada.filter(ImageFilter.GaussianBlur(1.2))
    img.paste(camada, (0, 0), camada)

def montanhas(img, base, amp, cor, seed, suav=6):
    random.seed(seed)
    pts = [(0, H)]
    y = base
    for x in range(0, W + 40, 40):
        y += random.uniform(-amp, amp); y = max(base - amp * 3, min(base + amp * 2, y))
        pts.append((x, y))
    pts.append((W, H))
    camada = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(camada).polygon(pts, fill=cor + (255,))
    camada = camada.filter(ImageFilter.GaussianBlur(suav * 0.3))
    img.paste(camada, (0, 0), camada)

def frase(img, texto, sub=None, cor=(245, 238, 226), pos='esq', tam=74):
    d = ImageDraw.Draw(img)
    f = SERIF_IT(tam)
    bb = d.textbbox((0, 0), texto, font=f)
    w = bb[2] - bb[0]
    x = 110 if pos == 'esq' else (W - w) // 2
    y = H // 2 - 70 if sub else H // 2 - 50
    claro = sum(cor[:3]) > 380
    if claro:  # texto claro sobre foto: sombra suave para leitura
        sombra = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(sombra).text((x + 2, y + 3), texto, font=f, fill=(0, 0, 0, 110))
        sombra = sombra.filter(ImageFilter.GaussianBlur(5))
        img.paste(sombra, (0, 0), sombra)
    d.text((x, y), texto, font=f, fill=cor)
    if sub:
        fs = SANS(22)
        sub = ' '.join(sub.upper())
        bs = d.textbbox((0, 0), sub, font=fs)
        xs = 112 if pos == 'esq' else (W - (bs[2] - bs[0])) // 2
        d.text((xs, y + tam + 34), sub, font=fs, fill=cor + (0,) if len(cor) == 3 else cor)
        d.line([(xs, y + tam + 22), (xs + 60, y + tam + 22)], fill=(212, 166, 70), width=2)

def salvar(img, nome):
    img.convert('RGB').save(SAIDA / f'{nome}.jpg', quality=84, optimize=True, progressive=True)
    print('ok', nome)

# 1. Aurora dourada — pôr do sol com montanhas
img = degrade([(26, 18, 22), (92, 46, 38), (212, 128, 64), (240, 196, 120)])
sol(img, 1180, 330, 95, (255, 222, 160))
montanhas(img, 380, 14, (70, 34, 30), 3)
montanhas(img, 430, 12, (40, 20, 20), 7)
montanhas(img, 480, 8, (18, 10, 12), 11)
img = vinheta(grao(img, 18, 1), 0.45)
frase(img, 'Um passo por dia.', 'Constância constrói impérios')
salvar(img, 'aurora-dourada')

# 2. Ônix e ouro — linhas finas douradas sobre preto
img = degrade([(10, 10, 12), (22, 20, 18), (12, 11, 10)], vertical=False)
d = ImageDraw.Draw(img)
for i in range(26):
    r = 120 + i * 26
    d.arc([1250 - r, 260 - r, 1250 + r, 260 + r], 160, 330, fill=(212, 166, 70) if i % 5 == 0 else (90, 72, 40), width=1)
sol(img, 1250, 260, 70, (212, 166, 70), brilho=False)
img = vinheta(grao(img, 22, 2), 0.5)
frase(img, 'Foco no que importa.', 'Disciplina hoje, liberdade amanhã', cor=(240, 226, 196))
salvar(img, 'onix-ouro')

# 3. Arcos boho — terracota e areia
img = degrade([(236, 214, 190), (222, 190, 160)])
d = ImageDraw.Draw(img)
for i, (cor, r) in enumerate([((196, 112, 78), 230), ((222, 160, 120), 180), ((240, 204, 170), 130), ((176, 92, 64), 80)]):
    d.pieslice([1220 - r, 520 - r, 1220 + r, 520 + r], 180, 360, fill=cor)
sol(img, 1000, 150, 40, (204, 120, 80), brilho=False)
img = grao(img, 16, 3)
frase(img, 'Pequenas vitórias, todo dia.', 'Celebre o progresso', cor=(74, 42, 30))
salvar(img, 'arcos-boho')

# 4. Noite estrelada — azul profundo, lua e estrelas
img = degrade([(8, 12, 28), (18, 26, 58), (40, 44, 86)])
d = ImageDraw.Draw(img)
random.seed(4)
for _ in range(260):
    x, y, s = random.randint(0, W), random.randint(0, H - 120), random.choice([1, 1, 1, 2, 2, 3])
    d.ellipse([x, y, x + s, y + s], fill=(255, 250, 235))
sol(img, 1260, 150, 60, (245, 236, 210))
ImageDraw.Draw(img).ellipse([1235, 120, 1345, 230], fill=(22, 30, 64))
montanhas(img, 450, 10, (10, 12, 26), 13)
img = vinheta(grao(img, 14, 4), 0.4)
frase(img, 'Sonhe grande. Execute.', 'Uma tarefa de cada vez')
salvar(img, 'noite-estrelada')

# 5. Mar calmo — ondas em linhas
img = degrade([(18, 48, 56), (32, 92, 98), (120, 170, 160)])
d = ImageDraw.Draw(img)
for k in range(14):
    yb = 300 + k * 18
    pts = [(x, yb + 8 * math.sin(x / 90 + k)) for x in range(0, W + 10, 10)]
    d.line(pts, fill=(220, 236, 226) if k % 3 == 0 else (150, 196, 186), width=2)
sol(img, 1240, 170, 55, (250, 226, 180))
img = vinheta(grao(img, 14, 5), 0.4)
frase(img, 'Calma, foco e execução.', 'Respira e continua')
salvar(img, 'mar-calmo')

# 6. Colinas sálvia — verde suave
img = degrade([(232, 228, 210), (206, 214, 188)])
montanhas(img, 330, 10, (156, 176, 140), 21, 14)
montanhas(img, 390, 9, (112, 140, 104), 22, 14)
montanhas(img, 450, 7, (72, 98, 72), 23, 14)
sol(img, 1180, 170, 50, (236, 186, 120), brilho=False)
img = grao(img, 14, 6)
frase(img, 'Cresça no seu tempo.', 'Raiz forte, colheita certa', cor=(40, 54, 40))
salvar(img, 'colinas-salvia')

# 7. Amanhecer rosé
img = degrade([(250, 226, 214), (236, 170, 160), (190, 110, 120)])
sol(img, 1200, 400, 140, (255, 236, 210))
montanhas(img, 460, 6, (120, 62, 78), 31, 10)
img = vinheta(grao(img, 14, 7), 0.35)
frase(img, 'Hoje é dia de fazer acontecer.', 'Bom dia, mente', cor=(70, 30, 40))
salvar(img, 'amanhecer-rose')

# 8. Tipográfica marfim — papel com tipografia grande
img = degrade([(244, 238, 226), (236, 228, 212)])
d = ImageDraw.Draw(img)
d.text((900, 40), '“', font=SERIF_B(420), fill=(226, 212, 186))
img = grao(img, 12, 8)
frase(img, 'Feito é melhor que perfeito.', 'Comece pelo primeiro passo', cor=(36, 30, 26), tam=70)
salvar(img, 'marfim-tipografica')
