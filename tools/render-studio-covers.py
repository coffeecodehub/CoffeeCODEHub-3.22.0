#!/usr/bin/env python3
"""Original motion-design interface concepts. No fetched photos, logos, fonts or AI images.
Optional authoring tool (not a runtime dependency): Python, Pillow, numpy, ffmpeg.
Run: python tools/render-studio-covers.py [--posters-only]
Use your own licensed local fonts by setting CCH_FONT_DIR. No fonts are redistributed.
"""
from pathlib import Path
from functools import lru_cache
import os, math, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W,H,FPS,SECONDS=1200,750,24,8
OUT=Path(__file__).resolve().parents[1]/'frontend/public/assets/videos/studio-v318';OUT.mkdir(parents=True,exist_ok=True)
FD=Path(os.environ.get('CCH_FONT_DIR','/usr/share/fonts/opentype/inter'))
@lru_cache(None)
def font(n,bold=False):
 p=FD/('InterDisplay-Bold.otf' if bold else 'InterDisplay-Regular.otf')
 if not p.exists():p=Path('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if bold else '')+'.ttf')
 return ImageFont.truetype(str(p),n)
def txt(im,xy,s,n=20,c='#182136',bold=False):ImageDraw.Draw(im).text(xy,s,font=font(n,bold),fill=c)
def rr(im,box,fill,r=14,outline=None,width=1):ImageDraw.Draw(im).rounded_rectangle(tuple(map(round,box)),radius=r,fill=fill,outline=outline,width=width)
def line(im,xy,c,w=1):ImageDraw.Draw(im).line(xy,fill=c,width=w)
def dot(im,x,y,r,c):ImageDraw.Draw(im).ellipse((x-r,y-r,x+r,y+r),fill=c)
def grad(size,a,b,vertical=True):
 w,h=size;a=np.array(a);b=np.array(b);v=np.linspace(0,1,h if vertical else w)
 ar=(a[None,:]+(b-a)[None,:]*v[:,None]).astype('uint8')
 ar=np.repeat(ar[:,None,:],w,axis=1) if vertical else np.repeat(ar[None,:,:],h,axis=0)
 return Image.fromarray(ar,'RGB')
def panel(im,xy,size,fill='white',r=18,shadow=True):
 x,y=map(round,xy);w,h=size
 if shadow:
  sh=Image.new('RGBA',im.size);rr(sh,(x,y+18,x+w,y+h+18),(15,28,55,42),r);sh=sh.filter(ImageFilter.GaussianBlur(23));im.alpha_composite(sh)
 rr(im,(x,y,x+w,y+h),fill,r)
def paste_round(im,sub,xy,r=18):
 mask=Image.new('L',sub.size);ImageDraw.Draw(mask).rounded_rectangle((0,0,sub.width-1,sub.height-1),r,fill=255);im.paste(sub,tuple(map(round,xy)),mask)
def chip(im,x,y,text,fill='#eeefef',fg='#273246',w=None):
 w=w or int(font(14,True).getlength(text))+30;n=14
 while font(n,True).getlength(text)>w-24 and n>9:n-=1
 rr(im,(x,y,x+w,y+32),fill,16);txt(im,(x+12,y+7),text,n,fg,True)
def chrome(im,x,y,w,name,dark=False):
 rr(im,(x,y,x+w,y+40),'#20252e' if dark else '#f5f5f3',14);ImageDraw.Draw(im).rectangle((x,y+20,x+w,y+40),fill='#20252e' if dark else '#f5f5f3')
 for j,c in enumerate(['#f1887c','#e7bf65','#7ebbaa']):dot(im,x+18+j*14,y+19,4,c)
 rr(im,(x+90,y+10,x+w-100,y+29),'#333b46' if dark else '#e7e9e8',7);txt(im,(x+108,y+11),name,12,'#abb5c6' if dark else '#79818c')
def cursor(im,x,y):
 sh=Image.new('RGBA',im.size);ImageDraw.Draw(sh).polygon([(x+3,y+6),(x+4,y+33),(x+12,y+24),(x+23,y+21)],fill=(0,0,0,80));im.alpha_composite(sh.filter(ImageFilter.GaussianBlur(2)))
 ImageDraw.Draw(im).polygon([(x,y),(x+1,y+27),(x+9,y+18),(x+20,y+15)],fill='white',outline='#26364c',width=2)
def wave(t):return (1-math.cos(t*math.tau/SECONDS))/2
BASES={
 'web':grad((W,H),(236,231,220),(222,229,229)),
 'app':grad((W,H),(223,233,249),(203,223,239)),
 'social':grad((W,H),(248,240,224),(239,226,211)),
 'design':grad((W,H),(230,233,240),(216,223,236)),
 'video':grad((W,H),(31,37,48),(17,24,36)),
 'search':grad((W,H),(232,240,236),(213,229,222)),
}
def shell(kind,title,kicker,t):
 im=BASES[kind].copy().convert('RGBA');dark=kind=='video';ink='#f0f4ff' if dark else '#17232d';muted='#9aa9c2' if dark else '#697782'
 txt(im,(50,37),kicker,14,muted,True);txt(im,(50,68),title,38,ink,True)
 txt(im,(50,710),'COFFEECODEHUB  /  ORIGINAL INTERFACE CONCEPT',11,muted,True)
 # A fine moving line signals the intentional loop, not client performance data.
 line(im,[(840,717),(1150,717)],'#596a7b' if dark else '#bfc9c8',2);x=840+310*(t/SECONDS);line(im,[(840,717),(x,717)],'#99b4ef' if dark else '#346869',2)
 return im
@lru_cache(None)
def artwork(w=390,h=330,style='vase'):
 im=grad((w,h),(226,217,200),(199,184,166)).convert('RGBA');d=ImageDraw.Draw(im)
 if style=='vase':
  # Hand-drawn ceramic objects with soft natural shadows and highlights.
  shadow=Image.new('RGBA',im.size);ImageDraw.Draw(shadow).ellipse((w*.2,h*.78,w*.92,h*.91),fill=(69,49,30,70));im.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(15)))
  d=ImageDraw.Draw(im)
  d.rounded_rectangle((w*.21,h*.3,w*.53,h*.83),radius=int(w*.12),fill='#b86f49');d.rectangle((w*.29,h*.19,w*.45,h*.43),fill='#b86f49');d.ellipse((w*.29,h*.17,w*.45,h*.23),fill='#6e4532')
  d.ellipse((w*.30,h*.185,w*.44,h*.22),fill='#d59c72')
  for i in range(15):
   x=int(w*.25+i*w*.013);d.line((x,h*.43,x,h*.75),fill=(196-i*2,133-i,91),width=2)
  d.rounded_rectangle((w*.56,h*.5,w*.82,h*.84),radius=int(w*.1),fill='#e7dfcb');d.ellipse((w*.56,h*.47,w*.82,h*.56),fill='#cfc0a3');d.ellipse((w*.59,h*.49,w*.79,h*.54),fill='#8e806b')
 elif style=='landscape':
  im=grad((w,h),(194,210,217),(237,215,190)).convert('RGBA');d=ImageDraw.Draw(im);d.ellipse((w*.64,h*.12,w*.81,h*.12+w*.17),fill='#f7e8c7')
  d.polygon([(0,h*.78),(w*.26,h*.24),(w*.53,h*.74),(w*.72,h*.32),(w,h*.66),(w,h),(0,h)],fill='#7b9292')
  d.polygon([(0,h*.88),(w*.28,h*.52),(w*.51,h*.88),(w*.83,h*.56),(w,h*.78),(w,h),(0,h)],fill='#485e65');d.polygon([(0,h*.9),(w*.38,h*.77),(w*.79,h*.96),(w,h*.85),(w,h),(0,h)],fill='#263d49')
 return im

def web(t):
 p=wave(t);im=shell('web','A website people want to explore.','01  /  WEBSITE DEVELOPMENT',t)
 x,y=88,154-int(8*p);w,h=914,484;panel(im,(x,y),(w,h));chrome(im,x,y,w,'maison.studio / collection')
 txt(im,(x+32,y+59),'MAISON',22,'#272c2c',True);txt(im,(x+450,y+65),'Collection     Our approach     Contact',13,'#727571');chip(im,x+w-134,y+55,'Explore','#263f3c','white',108)
 content=Image.new('RGBA',(w-60,344),'#faf9f6');txt(content,(0,21),'MADE FOR EVERYDAY',12,'#7d8478',True);txt(content,(0,58),'Less noise.',47,'#273a35',True);txt(content,(0,112),'More meaning.',47,'#273a35',True)
 txt(content,(0,187),'Considered objects. Thoughtful spaces.',17,'#717b70');txt(content,(0,215),'An experience built around your next step.',15,'#717b70');chip(content,0,268,'Discover the collection  →','#294a42','white',230)
 art=artwork(366,324).copy();paste_round(content,art,(478,6),12);im.alpha_composite(content,(x+30,y+110))
 # A mobile companion glides without covering the core headline.
 px,py=964,315-int(p*17);panel(im,(px,py),(147,300),'#17242c',24);rr(im,(px+6,py+7,px+141,py+293),'#faf9f5',20);rr(im,(px+48,py+14,px+99,py+25),'#17242c',9);txt(im,(px+18,py+49),'MAISON',13,'#263f3c',True);paste_round(im,artwork(113,153),(px+17,py+77),8);chip(im,px+18,py+246,'Explore','#294a42','white',111)
 cursor(im,x+207+int(45*p),y+400-int(32*p));return im

def phone(im,x,y,w,h):
 panel(im,(x,y),(w,h),'#152333',32);rr(im,(x+7,y+7,x+w-7,y+h-7),'#f8fafc',26);rr(im,(x+w*.33,y+16,x+w*.67,y+31),'#152333',10);return x+22,y+46

def app(t):
 p=wave(t);im=shell('app','From first tap to a smooth finish.','02  /  APP DEVELOPMENT',t)
 txt(im,(76,211),'DAYLINE',20,'#476584',True);txt(im,(76,256),'Your day.',45,'#1c3451',True);txt(im,(76,311),'Beautifully',45,'#1c3451',True);txt(im,(76,366),'in order.',45,'#1c3451',True);txt(im,(78,451),'Clear screens. Thoughtful interactions.',16,'#5c7490');chip(im,78,492,'A connected experience','#ffffff','#456482',230)
 x,y=530,174-int(12*p);a,b=phone(im,x,y,255,470);txt(im,(a,b+20),'Good morning, Alex',15,'#607286');txt(im,(a,b+51),'Make space for focus.',18,'#162d48',True)
 rr(im,(a,b+97,a+210,b+207),'#315ed3',18);txt(im,(a+17,b+113),'TODAY’S FOCUS',11,'#d2deff',True);txt(im,(a+17,b+141),'Design something',18,'white',True);txt(im,(a+17,b+165),'worth using.',18,'white',True)
 for i,label in enumerate(['Project brief','Design review','Launch checklist']):
  yy=b+229+i*49;rr(im,(a,yy,a+210,yy+40),'white',10,outline='#e2e8f0');dot(im,a+16,yy+20,6,'#2e8e7b' if i<int(1+p*2) else '#dce4ee');txt(im,(a+30,yy+12),label,13,'#38526b')
 xx,yy=824,151+int(p*14);a,b=phone(im,xx,yy,249,470);txt(im,(a,b+21),'Your next step',20,'#19324f',True);txt(im,(a,b+61),'A little clarity goes a long way.',12,'#7b8b9e');rr(im,(a,b+96,a+204,b+267),'#e8eef8',15)
 for i in range(5):
  for j in range(5):
   cx=a+26+j*38;cy=b+121+i*29;active=(i==2 and j==2);dot(im,cx,cy,13,'#315ed3' if active else '#f5f8fd');txt(im,(cx-5,cy-7),str(1+i*5+j),10,'white' if active else '#6b8098')
 chip(im,a,b+293,'Continue  →','#2c5074','white',204);txt(im,(a+19,b+346),'Designed for real daily use',11,'#6b8098');cursor(im,xx+176-int(22*p),yy+367-int(p*22));return im

def social(t):
 p=wave(t);im=shell('social','A consistent brand. In motion.','03  /  SOCIAL MEDIA MARKETING',t)
 # Actual legible editorial post designs, never invented growth statistics.
 for i,(bg,fg,word) in enumerate([('#d3562d','#fff5e9','MAKE'),('#25497b','#f6e8ca','GOOD'),('#dfd6c3','#263d34','HELLO,')]):
  x=90+i*345;yy=175+int(10*math.sin(t*math.tau/8+i));panel(im,(x,yy),(314,410),'white',15)
  tile=Image.new('RGBA',(294,304),bg);txt(tile,(23,19),'STUDIO / SOCIAL SERIES',10,fg,True);txt(tile,(20,66),word,54,fg,True);txt(tile,(20,126),['SPACE.','THINGS.','NEW DAY.'][i],45,fg,True)
  d=ImageDraw.Draw(tile)
  if i==0:
   for j in range(5):d.arc((42+j*20,212-j*5,256+j*20,410-j*5),190,350,fill='#efbd8b',width=13)
  if i==1:
   for j in range(7):d.line([(22,247+j*7),(73,212+j*7),(126,247+j*7),(177,212+j*7),(230,247+j*7),(280,212+j*7)],fill='#87a7c7',width=3)
  if i==2:
   d.ellipse((142,188,270,316),fill='#9aa885');d.rectangle((28,210,109,303),fill='#b46c4d')
  paste_round(im,tile,(x+10,yy+10),10);txt(im,(x+18,yy+329),['Ideas that stop the scroll.','Stories with a clear purpose.','A voice that feels like you.'][i],14,'#283943',True);txt(im,(x+18,yy+361),['PLAN  /  CREATE','DESIGN  /  PUBLISH','LISTEN  /  REFINE'][i],10,'#7d8a8e');dot(im,x+287,yy+372,5,'#5b8e76')
 rr(im,(91,620,1095,663),'#fff9ef',12);txt(im,(114,633),'ONE BRAND.  EVERY TOUCHPOINT.',13,'#6d7162',True);line(im,[(505,641),(1060,641)],'#d6cdbb',3);dot(im,505+int(550*p),641,7,'#d3562d');return im

def design(t):
 p=wave(t);im=shell('design','From a clear idea to a considered interface.','04  /  UI & UX DESIGN',t);x,y,w,h=70,162,1060,491;panel(im,(x,y),(w,h),'#f6f7fa');chrome(im,x,y,w,'Design workspace / exploration')
 rr(im,(x,y+40,x+53,y+h),'#fafbfe',0)
 for i in range(6):rr(im,(x+19,y+66+i*48,x+34,y+81+i*48),'#b9c5d9',4)
 txt(im,(x+81,y+61),'01 / Structure',14,'#7b8999',True);txt(im,(x+549,y+61),'02 / Experience',14,'#6c7d8d',True)
 # Wireframe and final artboard, with a subtle animated selection.
 ax,ay=x+83,y+98;rr(im,(ax,ay,ax+377,ay+324),'white',6,outline='#d8dfe9');rr(im,(ax+20,ay+20,ax+107,ay+30),'#c6cdd6',3);rr(im,(ax+20,ay+62,ax+203,ay+84),'#c7d0da',4);rr(im,(ax+20,ay+95,ax+181,ay+116),'#d6dde5',4);rr(im,(ax+20,ay+149,ax+357,ay+263),'#e6eaf0',4)
 for i in range(3):rr(im,(ax+20+i*116,ay+281,ax+123+i*116,ay+305),'#d8dfe8',4)
 ax,ay=x+551,y+98;rr(im,(ax,ay,ax+419,ay+324),'#eee9df',6);txt(im,(ax+18,ay+17),'FORM / OBJECT',11,'#5b5a4f',True);txt(im,(ax+18,ay+60),'Quietly',37,'#333d34',True);txt(im,(ax+18,ay+106),'distinctive.',37,'#333d34',True);chip(im,ax+18,ay+180,'Explore  →','#3c5142','white',125);paste_round(im,artwork(180,232),(ax+224,ay+47),6)
 box=(ax+14-int(3*p),ay+50-int(p*6),ax+208+int(3*p),ay+158+int(p*6));rr(im,box,None,0,outline='#547af7',width=2)
 for bx,by in [(box[0],box[1]),(box[2],box[1]),(box[0],box[3]),(box[2],box[3])]:rr(im,(bx-3,by-3,bx+3,by+3),'white',0,outline='#547af7')
 cursor(im,ax+200+int(p*25),ay+168+int(15*p));chip(im,ax+241,ay+290,'Type  /  Space  /  Colour','#fffdf6','#63705b',161);return im

def video(t):
 p=wave(t);im=shell('video','Every cut has a reason.','05  /  VIDEO EDITING',t);x,y,w,h=66,156,1068,503;panel(im,(x,y),(w,h),'#161c25');chrome(im,x,y,w,'Edit workspace / original landscape sequence',True)
 rr(im,(x+15,y+60,x+203,y+315),'#202938',9);txt(im,(x+30,y+74),'MEDIA LIBRARY',11,'#a1aec1',True)
 for i in range(3):paste_round(im,artwork(157,51,'landscape'),(x+30,y+103+i*67),5)
 ax,ay=x+227,y+58;art=artwork(603,256,'landscape').copy();# slow camera pan within the illustrated landscape
 crop=art.crop((int(7*p),int(4*p),603-int(7*p),256-int(4*p))).resize((603,256),Image.Resampling.LANCZOS);im.alpha_composite(crop,(ax,ay));txt(im,(ax+38,ay+181),'Find your own horizon.',25,'#ffffff',True);txt(im,(ax+40,ay+218),'ORIGINAL MOTION / EDITING CONCEPT',10,'#dee6e8')
 txt(im,(x+853,y+76),'COLOUR',11,'#b3c0d1',True)
 for i,label in enumerate(['Exposure','Contrast','Highlights','Saturation']):
  txt(im,(x+853,y+111+i*43),label,11,'#7f91a8');line(im,[(x+855,y+136+i*43),(x+1032,y+136+i*43)],'#48586e',3);dot(im,x+914+int(15*p)+i*12,y+136+i*43,4,'#a7bada')
 txt(im,(x+20,y+337),'TIMELINE',10,'#98a9c0',True);line(im,[(x+106,y+341),(x+1045,y+341)],'#334053')
 for i in range(6):rr(im,(x+110+i*154,y+357,x+254+i*154,y+409),['#3d6680','#587f88','#6e6598'][i%3],5);txt(im,(x+120+i*154,y+372),f'Scene 0{i+1}',11,'#d9e4ef')
 rr(im,(x+110,y+423,x+1024,y+462),'#284e4b',5)
 for i in range(137):
  amp=5+int(9*abs(math.sin(i*1.7)));line(im,[(x+116+i*6.5,y+443-amp),(x+116+i*6.5,y+443+amp)],'#6aaca0',2)
 px=x+111+(912*(t/SECONDS));line(im,[(px,y+348),(px,y+475)],'#f3cb8f',2);ImageDraw.Draw(im).polygon([(px-5,y+343),(px+5,y+343),(px,y+351)],fill='#f3cb8f');return im

def search(t):
 p=wave(t);im=shell('search','Be useful. Be easier to discover.','06  /  SEO & GEO',t);x,y,w,h=91,166,1000,478;panel(im,(x,y),(w,h));chrome(im,x,y,w,'Search experience / structured content')
 q='Thoughtful websites for growing businesses';rr(im,(x+36,y+66,x+748,y+118),'#f1f5f4',26);dot(im,x+60,y+91,8,'#71938b');line(im,[(x+66,y+97),(x+73,y+104)],'#71938b',3);txt(im,(x+89,y+81),q[:min(len(q),18+int(p*len(q)))],18,'#48645d')
 for i,(title,desc) in enumerate([('A clear answer to a real question.','Helpful content, readable pages and a direct next step.'),('Your expertise, organised.','Service details, FAQs and context in the right places.'),('An experience built for people.','Clear navigation and accessible mobile interactions.')]):
  yy=y+151+i*91;txt(im,(x+39,yy),'YOUR BUSINESS / SERVICES',10,'#6b857b',True);txt(im,(x+39,yy+19),title,20,'#315d96',True);txt(im,(x+39,yy+47),desc,13,'#7a8787');line(im,[(x+39,yy+74),(x+605,yy+74)],'#ebefee')
 rr(im,(x+654,y+148,x+958,y+419),'#e9f1ed',16);txt(im,(x+676,y+174),'A useful answer starts here.',17,'#304f40',True)
 for i,label in enumerate(['Clear service information','Relevant questions answered','Consistent structured content','A sensible next step']):
  yy=y+220+i*40;dot(im,x+686,yy+7,7,'#718e74');txt(im,(x+683,yy-2),'✓',11,'white',True);txt(im,(x+705,yy),label,12,'#526e5c')
 cursor(im,x+380+int(55*p),y+217-int(19*p));return im
SCENES={'web':web,'app':app,'social':social,'design':design,'video':video,'search':search}
if __name__=='__main__':
 for kind,render in SCENES.items():
  render(2.1).convert('RGB').save(OUT/f'{kind}.jpg',quality=90,optimize=True)
  if '--posters-only' in sys.argv:continue
  cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-vcodec','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','medium','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart',str(OUT/f'{kind}.mp4')]
  proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
  for i in range(SECONDS*FPS):proc.stdin.write(render(i/FPS).convert('RGB').tobytes())
  proc.stdin.close()
  if proc.wait()!=0:raise RuntimeError(f'ffmpeg failed for {kind}')
  print(kind,'rendered',flush=True)
