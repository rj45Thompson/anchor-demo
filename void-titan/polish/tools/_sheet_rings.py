import sys
from PIL import Image
ims=[Image.open(f'{sys.argv[1]}_L{l}.png').crop((460,470,820,640)).resize((540,255),Image.LANCZOS) for l in (1,5,10,15,20,30)]
sh=Image.new('RGB',(1620,510))
for i,m in enumerate(ims): sh.paste(m,((i%3)*540,(i//3)*255))
sh.save(sys.argv[1]+'_sheet.png')
