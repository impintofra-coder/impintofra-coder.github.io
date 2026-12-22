# EXR -> WebP: python pub.py v|o a-b  (scrive in capohorn/foto/<formato>/NNN.webp)
import sys,os; from c3 import comp; from PIL import Image
from concurrent.futures import ProcessPoolExecutor
fmt=sys.argv[1]; a,b=map(int,sys.argv[2].split('-')); OUT='../foto/'+fmt; os.makedirs(OUT,exist_ok=True)
def uno(f):
    p=f'fin/{fmt}/{f:03d}'
    if not os.path.exists(p+'.exr') or os.path.getsize(p+'.exr')<1e5: return None
    comp(p,f,fmt,p+'.png'); Image.open(p+'.png').save(f'{OUT}/{f:03d}.webp',quality=int(sys.argv[3]) if len(sys.argv)>3 else 74,method=5); os.remove(p+'.png'); return os.path.getsize(f'{OUT}/{f:03d}.webp')
if __name__=='__main__':
    with ProcessPoolExecutor(2) as e: r=list(e.map(uno,range(a,b+1)))
    k=[x for x in r if x]; print(len(k),'fatti',sum(k)//1024,'KB; mancano',[a+i for i,x in enumerate(r) if not x][:8])
