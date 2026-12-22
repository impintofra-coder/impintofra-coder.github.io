import sys; from post import *
LG=np.asarray(Image.open('tex/logo.png'))[...,3].astype('f4')/255
def comp(p,f,fmt,out,NV=60):
    a,z=read(p); h,w=z.shape; al=np.clip(a[...,3:],0,1); c=a[...,:3]; y,x=np.mgrid[0:h,0:w]; X=x/w;Y=y/h
    bg=np.stack([.020+.05*np.exp(-(((X-.6)/.5)**2+((Y-.45)/.4)**2)),]*3,-1)*np.array([1,.17,.17])
    V=fmt=='v'
    if f<18:   # logo dietro la costata
        W=int(w*(.78 if V else .74)); H_=int(W*776/2048); L=np.asarray(Image.fromarray((LG*255).astype('uint8')).resize((W,H_),1)).astype('f4')/255; m=np.zeros((h,w),'f4'); x0=(w-W)//2; y0=int(h*(.375 if V else .20)); hh=min(H_,h-y0); m[y0:y0+hh,x0:x0+W]=L[:hh]
        bg=bg*(1-m[...,None])+m[...,None]*np.array([.86,.73,.58])*.92
    if 18<=f<72:
        t=f-18; g=.55+.45*min(1,max(0,(t-5)/3)) if t<30 else 1.+.55*np.sin(np.pi*min(1,(t-30)/20)); sc=1. if t<30 else 1.12
        E,A=flames(p,np.where(al[...,0]>.5,z,1e6),np.load(f'vdb/f{int(t*1.0)%NV:03d}.npy').astype('f4'),gain=g*.85,scale=sc,org=(0,.3,-1.8),ostacolo=24<=f<48); zz=np.where(al[...,0]>.5,z,1e6); c=(c+bg*(1-al))*A[...,None]+E+sparks(p,zz,t,gain=1. if t<30 else 1.5,burst=(5 if t<30 else 49 if t>=49 else 31))
    else: c=c+bg*(1-al)
    grade(c,seed=f,exp=1.15,bg=0,out=out,vig=.30)
if __name__=='__main__':
    for f in map(int,sys.argv[2].split(',')): comp(f'out/{sys.argv[1]}{f:03d}',f,sys.argv[1],f'out/{sys.argv[1]}{f:03d}.png',int(sys.argv[3]) if len(sys.argv)>3 else 60)
