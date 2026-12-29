from PIL import Image,ImageDraw,ImageChops,ImageFilter,ImageEnhance
import math,os,random
A='dl/assets/';O='out/tex/';os.makedirs(O,exist_ok=True)
def sk(a,b,k,o,tint):
    x=Image.open(a).convert('RGB').resize((2048,2048));y=Image.open(b).convert('RGB').resize((2048,2048))
    m=Image.blend(x,y,k);m=ImageChops.multiply(m,Image.new('RGB',m.size,tint));m.save(O+o,quality=90)
import glob
g=lambda n:glob.glob(A+f'skins/{n}/*.png')[0]
print(g('middleage_caucasian_female'),g('young_caucasian_male'))
sk(g('middleage_caucasian_female'),g('middleage_african_female'),.10,'aunty_skin.jpg',(255,240,222))
sk(g('young_caucasian_male'),g('young_african_male'),.42,'player_skin.jpg',(255,240,222))
W=1024
def motif(d,x,y,s,c):
    for i in range(8):
        a=i*math.pi/4;px,py=x+math.cos(a)*s*.62,y+math.sin(a)*s*.62
        d.ellipse([px-s*.27,py-s*.27,px+s*.27,py+s*.27],fill=c)
    d.ellipse([x-s*.25,y-s*.25,x+s*.25,y+s*.25],fill=(235,90,60))
P=(92,22,120);G=(226,170,52)
def border(d,y0,y1,W):
    d.rectangle([0,y0,W,y1],fill=G);h=y1-y0;m=(y0+y1)/2
    n=16;s=W/n
    for i in range(n+1):
        x=i*s;d.polygon([(x-s*.42,m),(x,m-h*.33),(x+s*.42,m),(x,m+h*.33)],fill=(150,24,60));d.ellipse([x-5,m-5,x+5,m+5],fill=(255,225,130))
    d.line([0,y0+4,W,y0+4],fill=(140,90,20),width=3);d.line([0,y1-4,W,y1-4],fill=(140,90,20),width=3)
def weave(im):
    n=Image.effect_noise(im.size,26).convert('RGB');return Image.blend(im,ImageChops.multiply(im,n.point(lambda v:min(255,v+110))),.6)
im=Image.new('RGB',(W,W),P);d=ImageDraw.Draw(im)
for i in range(6):
    for j in range(6): motif(d,(i+.5*(j%2)+.25)*W/6,(j+.5)*W/6,24,G)
weave(im).save(O+'saree.jpg',quality=90)
im=Image.new('RGB',(W,W),P);d=ImageDraw.Draw(im)   # pallu: v across width
for i in range(8):
    for j in range(5): motif(d,(i+.5*(j%2)+.25)*W/8,(j+.5)*W*.7/5+W*.15,24,G)
border(d,0,120,W);border(d,W-120,W,W);weave(im).save(O+'pallu.jpg',quality=90)
im=Image.new('RGB',(512,512),(232,164,30));d=ImageDraw.Draw(im)
for i in range(16):
    for j in range(16): d.ellipse([i*32+13+16*(j%2),j*32+13,i*32+18+16*(j%2),j*32+18],fill=(255,214,110))
weave(im).save(O+'blouse.jpg',quality=90)
for n in ('male_casualsuit06/male_casualsuit06_diffuse','shoes05/shoes05_diffuse'):
    Image.open(A+'clothes/'+n+'.png').convert('RGB').save(O+n.split('/')[1]+'.jpg',quality=90)

rnd=random.Random(3)
im=Image.new('RGBA',(W,W),(24,17,15,255));d=ImageDraw.Draw(im)
for i in range(2600):
    x=rnd.random()*W;v=rnd.choice([10,18,30,44]);d.line([x,0,x+rnd.uniform(-3,3),W],fill=(v+6,v,v-3,255),width=rnd.choice([1,1,2]))
al=Image.new('L',(W,W),255);da=ImageDraw.Draw(al)
da.rectangle([0,int(W*.72),W,W],fill=0)   # v is flipped: bottom of image = hairline
for i in range(3600):
    x=rnd.random()*W;y=W*(.72+abs(rnd.gauss(0,.10)));da.line([x,W*.6,x+rnd.uniform(-6,6),y],fill=255,width=1)
im.putalpha(al);im.save(O+'hair.png')
b=im.convert('RGB').resize((512,512));b.save(O+'bun.jpg',quality=88)
im=Image.new('RGB',(W,256),P);d=ImageDraw.Draw(im);border(d,0,256,W);weave(im).save(O+'hem.jpg',quality=88)

im=Image.open(A+'clothes/male_casualsuit06/male_casualsuit06_diffuse.png').convert('RGB');w=im.size[0];k=w/700
d=ImageDraw.Draw(im)
for r in ((136,78,206,114),(312,84,436,144),(512,106,528,124)): d.rectangle([v*k for v in r],fill=(208,208,208))
top=im.crop((0,0,w,int(296*k)));nv=ImageChops.multiply(top.point(lambda v:max(0,min(255,int((v-150)*4.4)))),Image.new('RGB',top.size,(34,52,98)))
im.paste(weave(nv),(0,0));im.save(O+'male_casualsuit06_diffuse.jpg',quality=92)
# lips + kajal on aunty's face texture
im=Image.open(O+'aunty_skin.jpg');k=im.size[0]/1000
def tint(cx,cy,rx,ry,col,a,bl):
    global im
    m=Image.new('L',im.size,0);ImageDraw.Draw(m).ellipse([(cx-rx)*k,(cy-ry)*k,(cx+rx)*k,(cy+ry)*k],fill=int(255*a));m=m.filter(ImageFilter.GaussianBlur(bl*k))
    im=Image.composite(ImageChops.multiply(im,Image.new('RGB',im.size,col)),im,m)
tint(909,516,11,19,(225,95,105),.8,3)
for y in (480,552): tint(839,y,7,13,(95,70,65),.75,2.5)
im.save(O+'aunty_skin.jpg',quality=92)

TE=(22,150,138)
def soft(im):
    n=Image.effect_noise(im.size,20).convert('RGB');return Image.blend(im,ImageChops.multiply(im,n.point(lambda v:min(255,v+120))),.5)
def folds(im,a):
    d=ImageDraw.Draw(im,'RGBA')
    for i in range(60):
        x=rnd.random()*W;d.line([x,0,x+rnd.uniform(-20,20),W],fill=(0,60,60,a),width=rnd.randint(2,9))
    return im
soft(folds(Image.new('RGB',(W,W),TE),10)).save(O+'saree.jpg',quality=90)
im=Image.new('RGB',(W,W),TE);d=ImageDraw.Draw(im)
for y in (0,W-26): d.rectangle([0,y,W,y+26],fill=(12,112,104))
soft(im).save(O+'pallu.jpg',quality=90)
im=Image.new('RGB',(W,256),TE);ImageDraw.Draw(im).rectangle([0,150,W,256],fill=(12,112,104));soft(im).save(O+'hem.jpg',quality=88)
soft(Image.new('RGB',(512,512),(18,98,58))).save(O+'blouse.jpg',quality=90)
h=Image.open(O+'hair.png');r,g,b,a=h.split();rgb=ImageChops.add(Image.merge('RGB',(r,g,b)),Image.new('RGB',h.size,(34,13,8)));h=Image.merge('RGBA',(*rgb.split(),a));h.save(O+'hair.png');rgb.resize((512,512)).save(O+'bun.jpg',quality=88)
