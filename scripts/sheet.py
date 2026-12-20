import sys,glob
from PIL import Image
d=sys.argv[1]; out=sys.argv[2]; cols=int(sys.argv[3]) if len(sys.argv)>3 else 4
fs=sorted(glob.glob(d+"/f*.png"))
ims=[Image.open(f).convert("RGB") for f in fs]
w,h=ims[0].size; s=0.5
tw,th=int(w*s),int(h*s)
rows=(len(ims)+cols-1)//cols
sh=Image.new("RGB",(tw*cols,th*rows))
for i,im in enumerate(ims): sh.paste(im.resize((tw,th)),((i%cols)*tw,(i//cols)*th))
sh.save(out)
print(len(ims),sh.size)
