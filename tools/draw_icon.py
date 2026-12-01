# SmolInv – App-Symbol (Pixelgrafik). Copyright (C) 2026 semock001 – AGPL-3.0, see LICENSE
from PIL import Image
N=48
P={'K':(26,20,35),'G':(95,179,74),'g':(58,122,50),'L':(150,214,110),'E':(255,214,60),'W':(245,242,232),'M':(110,28,40),
   'B':(138,90,43),'b':(92,58,28),'H':(176,122,62),'Y':(250,200,50),'y':(196,138,26),'S':(255,250,225),'R':(130,132,145),'r':(72,73,84),
   'X':(40,31,60),'D':(60,62,74),'C':(205,232,240),'c':(150,190,205),'O':(255,236,150)}
g=[['X']*N for _ in range(N)]
def px(x,y,c):
  if 0<=x<N and 0<=y<N: g[y][x]=c
def rect(x0,y0,x1,y1,c):
  for y in range(y0,y1+1):
    for x in range(x0,x1+1): px(x,y,c)
ell=lambda cx,cy,rx,ry: (lambda x,y: ((x-cx)/rx)**2+((y-cy)/ry)**2<=1)
def tri(a,b,c):
  def f(x,y):
    s=lambda p,q,r:(p[0]-r[0])*(q[1]-r[1])-(q[0]-r[0])*(p[1]-r[1])
    p=(x,y); d=[s(p,a,b),s(p,b,c),s(p,c,a)]
    return not (min(d)<0 and max(d)>0)
  return f
def figure(shapes, fill='G'):
  m=set((x,y) for y in range(N) for x in range(N) if any(f(x,y) for f in shapes))
  for (x,y) in m:
    e=any((x+dx,y+dy) not in m for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)))
    px(x,y,'K' if e else fill)
  return m
# ---------- Truhe, Deckel offen ----------
rect(11,4,45,24,'K'); rect(12,5,44,23,'b'); rect(12,5,44,6,'H'); rect(12,5,13,23,'H'); rect(43,5,44,23,'H')
for x in (19,36): rect(x,5,x+1,23,'r')
gold=figure([ell(28,25,16,4.3)],'Y')
for (x,y) in gold:
  if g[y][x]=='Y' and (x*7+y*3)%11==0: px(x,y,'y')
for (x,y) in [(16,24),(24,22),(31,22),(38,24),(29,24),(20,25)]: px(x,y,'S')
rect(8,27,46,46,'K'); rect(9,28,45,45,'B'); rect(9,28,45,30,'H'); rect(9,31,45,31,'b'); rect(9,44,45,45,'b')
for x in (14,39): rect(x,28,x+2,45,'R'); rect(x+2,28,x+2,45,'r')
rect(30,33,35,40,'K'); rect(31,34,34,39,'Y'); rect(34,34,34,39,'y'); rect(32,36,33,37,'K'); px(32,38,'K')
# ---------- Goblin, steht links vor der Truhe (~60 % Bildhöhe) ----------
EAR={11: (0, 0), 12: (0, 1), 13: (0, 3), 14: (0, 4), 15: (0, 5), 16: (1, 6), 17: (1, 6), 18: (2, 6), 19: (2, 6), 20: (3, 6), 21: (4, 6)}
EAR2={15:(1,1),16:(1,2),17:(1,3),18:(2,4),19:(2,5),20:(3,5),21:(4,5)}
head=ell(10,24,5.8,6)
shapes=[head, lambda x,y: y in EAR and EAR[y][0]<=x<=EAR[y][1], lambda x,y: y in EAR2 and 20-EAR2[y][1]<=x<=20-EAR2[y][0], ell(16.3,25.4,1.9,1.3),   # Kopf, Ohren
        ell(10,36,5.5,6.5),                                            # Körper
        lambda x,y: (6<=x<=8 or 12<=x<=14) and 40<=y<=45,              # Beine
        lambda x,y: (4<=x<=8 or 12<=x<=16) and 45<=y<=46,              # Füße
        lambda x,y: 4<=x<=6 and 31<=y<=38,                             # linker Arm hängt
        lambda x,y: 14<=x<=19 and 27<=y<=30 and not (x<=15 and y<28), lambda x,y: 13<=x<=16 and 29<=y<=32]                           # rechter Arm zum Handy
m=figure(shapes)
# Kopfkontur gegen Ohren/Körper
for (x,y) in m:
  if not (x>=14 and 24<=y<=26) and head(x,y) and any(not head(x+dx,y+dy) and (x+dx,y+dy) in m for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))): px(x,y,'K')
# Innenkonturen: Arme und Beine gegen den Körper absetzen
body=ell(10,36,5.5,6.5)
for (x,y) in [(7,31),(7,32),(7,33),(7,34),(7,35),(7,36),(7,37),(6,38),(5,39)]: px(x,y,'K')     # linker Arm
for (x,y) in [(13,31),(14,32),(15,33),(15,32)]: px(x,y,'K')                                       # rechter Oberarm
rect(9,43,11,46,'K'); rect(10,44,10,46,'X')                                                     # Spalt zwischen den Beinen
rect(9,45,11,46,'X') if False else None
for (x,y) in m:
  if g[y][x]=='G' and y>=38: px(x,y,'g')
for (x,y) in [(8,32),(8,33),(8,34),(9,31),(10,31)]: px(x,y,'L')        # Lichtkante
for (x,y) in [(4,38),(5,38)]: px(x,y,'G')                                                        # Pfote unten
px(4,39,'K'); px(5,39,'K'); px(6,39,'K')
for x in range(7,14): px(x,19,'L')
for (x,y) in [(1,13),(1,14),(2,15)]: px(x,y,'L')
for (x,y) in [(4,18),(4,19),(5,20)]: px(x,y,'g')
px(18,17,'L'); px(17,19,'g')

# Gesicht, zur Truhe gedreht, Blick nach oben rechts aufs Handy
rect(7,21,10,24,'K')                                  # Augenhöhle links
rect(8,22,10,24,'E'); rect(9,22,10,23,'K'); px(9,22,'W')   # Pupille oben rechts + Glanzpunkt
for (x,y) in [(12,22),(12,23),(12,24),(13,25),(14,25)]: px(x,y,'K')
rect(13,22,14,24,'E'); px(14,22,'K'); px(14,23,'K'); px(13,22,'W') if False else None
for (x,y) in [(6,20),(7,20),(8,20),(9,21),(13,21),(14,20),(15,20),(16,20)]: px(x,y,'K')    # böse Brauen
px(7,21,'G'); px(7,24,'G'); px(7,22,'K'); px(7,23,'K'); rect(8,25,10,25,'K')
px(15,25,'g'); px(16,26,'g'); px(17,26,'g')
rect(9,27,15,27,'K'); rect(10,28,14,28,'M'); rect(10,29,14,29,'K'); px(11,27,'W'); px(14,27,'W'); px(13,28,'W'); px(15,28,'K')
for x in range(10,15): px(x,30,'g')                   # Kinnschatten
# Bauch-Schattierung, Pfote am Handy
rect(8,33,12,36,'L') if False else None
# ---------- Handy (Vorderseite) in der rechten Pfote ----------
rect(18,15,28,31,'K'); rect(19,16,27,30,'D')
rect(20,18,26,27,'C')                      # Bildschirm
rect(22,16,24,16,'r')                      # Lautsprecher
rect(22,29,24,29,'r'); px(23,29,'c')       # Home-Taste
# Foto der Goldtruhe auf dem Bildschirm
SCREEN=['bbbbbbb', 'bbbbbEb', 'bbbbESE', 'bbYYbEb', 'bYYSYYb', 'YYyYYyY', 'KKKKKKK', 'HHHHHHH', 'BBBYBBB', 'BBBBBBB']
for dy,row in enumerate(SCREEN):
  for dx,c in enumerate(row): px(20+dx,18+dy,c)
for (x,y) in [(20,18),(26,18),(20,27),(26,27)]: px(x,y,'C')   # Sucherecken
# Pfote umgreift das Handy
for (x,y) in [(17,25),(17,26),(17,27),(18,26),(18,27),(18,28),(19,27),(19,28)]: px(x,y,'G')
for (x,y) in [(16,24),(17,24),(18,25),(19,26),(20,27),(20,28),(19,29),(18,29),(17,28)]: px(x,y,'K')
# ---------- Blitz oben links am Handy ----------
cx,cy=15,11
for (dx,dy) in [(0,-4),(0,-3),(-4,0),(-3,0),(3,-3),(2,-2),(-3,-3),(-2,-2),(-3,3),(-2,2),(4,0),(3,0)]: px(cx+dx,cy+dy,'E')
for (dx,dy) in [(0,-2),(-2,0),(2,0),(0,2),(-1,-1),(1,-1),(-1,1),(1,1),(2,2)]: px(cx+dx,cy+dy,'O')
for (dx,dy) in [(0,0),(1,0),(0,1),(-1,0),(0,-1),(1,1)]: px(cx+dx,cy+dy,'S')
# Münzen am Boden + Funkeln
for (x,y,c) in [(20,46,'Y'),(21,46,'y'),(43,47,'Y')]: px(x,y,c)
for (x,y) in [(40,8),(30,8)]:
  px(x,y,'S'); px(x-1,y,'E'); px(x+1,y,'E'); px(x,y-1,'E'); px(x,y+1,'E')
im=Image.new('RGB',(N,N))
for y in range(N):
  for x in range(N): im.putpixel((x,y),P[g[y][x]])
im.save('v15_48.png'); im.resize((480,480),Image.NEAREST).save('v15-480.png')
