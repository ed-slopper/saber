import segno
from PIL import Image,ImageDraw,ImageFont,ImageEnhance
segno.make('https://ed-slopper.github.io/saber/new/',error='m').save('qr.png',scale=12,border=3)
W,H=1280,720; im=ImageEnhance.Brightness(Image.open('../../art/hero-wide.jpg').convert('RGB').resize((W,H))).enhance(.8)
q=Image.open('qr.png').convert('RGB').resize((400,400),0); im.paste(q,(800,170)); d=ImageDraw.Draw(im)
d.text((90,190),'Saber\nDuel',font=ImageFont.truetype('italiana.ttf',150),fill='#f3f1ec',spacing=6); d.text((1000,610),'Scan with your phone',font=ImageFont.truetype('jost-500.ttf',36),fill='#f3f1ec',anchor='mm'); im.save('tv/qr.png')
