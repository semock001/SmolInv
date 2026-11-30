from PIL import Image
N=32
P={'K':(26,20,35),'G':(95,179,74),'g':(58,122,50),'L':(150,214,110),'E':(255,214,60),'W':(245,242,232),'M':(110,28,40),
   'B':(138,90,43),'b':(92,58,28),'H':(176,122,62),'Y':(250,200,50),'y':(196,138,26),'S':(255,248,210),'R':(130,132,145),'r':(72,73,84),
   'X':(40,31,60),'x':(58,46,88)}
g=[['X']*N for _ in range(N)]
for y in range(N):
  for x in range(N):
    if (x-15.5)**2+(y-15)**2<13**2: g[y][x]='x'
def px(x,y,c):
  if 0<=x<N and 0<=y<N: g[y][x]=c
def rect(x0,y0,x1,y1,c):
  for y in range(y0,y1+1):
    for x in range(x0,x1+1): px(x,y,c)
# Truhe
rect(4,21,27,30,'K'); rect(5,22,26,29,'B'); rect(5,22,26,24,'H'); rect(5,25,26,25,'b'); rect(5,29,26,29,'b')
for x in (8,22): rect(x,22,x+1,29,'R'); rect(x+1,22,x+1,29,'r')
rect(14,26,17,29,'K'); rect(15,26,16,28,'Y'); px(15,28,'K')
# Goblin-Kopf (linke Hälfte, gespiegelt)
L=["................",
   "................",
   "..K.............",
   "..KK............",
   "..KLK......KKKKK",
   "...KLK...KKLLLLL",
   "...KGGK.KLGGGGGG",
   "....KGGKGGGGGGGG",
   "....KGgGGKKGGGGG",
   ".....KgGGGKKKGGG",
   ".....KgGKEEEKKGG",
   "......KGKEKEKGGG",
   "......KGGKKKGGgg",
   "......KGKKKKKKKK",
   "......KGKWMMMMMM",
   "......KGKMMMWMMM",
   ".......KGKKKKKKK",
   "........KKgggggg",
   ".........KKGGGGG",
   "..........KGGGGG",
   "..........KGGGGG",
   "..........KGGGGG"]
for y,row in enumerate(L):
  full=row+row[::-1]
  for x,c in enumerate(full):
    if c!='.': px(x,y,c)
# Arme + runde Münze vor dem Bauch, über der Truhenkante
coin=["..KKKK..",
      ".KYYYYK.",
      "KYSYYyyK",
      "KYSYyYyK",
      "KYYYyYyK",
      "KYYYYyyK",
      ".KyyyyK.",
      "..KKKK.."]
for dy,row in enumerate(coin):
  for dx,c in enumerate(row):
    if c!='.': px(12+dx,18+dy,c)
for (x,y) in [(11,20),(11,21),(20,20),(20,21)]: px(x,y,'G')
for (x,y) in [(10,20),(10,21),(21,20),(21,21),(11,22),(20,22),(11,19),(20,19)]: px(x,y,'K')
# Münzen am Boden
for (x,y,c) in [(1,29,'Y'),(2,30,'Y'),(1,30,'y'),(29,28,'Y'),(30,29,'Y'),(29,29,'y'),(28,30,'Y'),(3,30,'y')]: px(x,y,c)
# Funkeln
for (x,y) in [(3,15),(28,14),(23,1),(9,1)]:
  px(x,y,'S'); px(x-1,y,'E'); px(x+1,y,'E'); px(x,y-1,'E'); px(x,y+1,'E')
im=Image.new('RGB',(N,N))
for y in range(N):
  for x in range(N): im.putpixel((x,y),P[g[y][x]])
im.save('icon32.png')
for s in (512,192,180): im.resize((s,s),Image.NEAREST).save(f'icon-{s}.png')
im.resize((512,512),Image.NEAREST).save('preview.png')
