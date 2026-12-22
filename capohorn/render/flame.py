# Solutore 3D di fiamme: avvezione semi-lagrangiana, galleggiamento, vorticita' confinata, pressione via FFT
import numpy as np, time, sys
from scipy.fft import rfftn,irfftn,fftfreq,rfftfreq
from scipy.ndimage import map_coordinates,gaussian_filter
NX,NY,NZ=112,84,112; H=5.6/NX; N0,N1=46,int(sys.argv[1]); rng=np.random.default_rng(4)
I=np.stack(np.meshgrid(np.arange(NX),np.arange(NY),np.arange(NZ),indexing='ij')).astype('f4')
X=(I[0]-NX/2)*H;Y=(I[1]-NY/2)*H;Z=I[2]*H
kx=fftfreq(NX)[:,None,None]*2*np.pi;ky=fftfreq(NY)[None,:,None]*2*np.pi;kz=rfftfreq(NZ)[None,None,:]*2*np.pi;K2=kx**2+ky**2+kz**2;K2[0,0,0]=1
u=np.zeros((3,NX,NY,NZ),'f4');T=np.zeros((NX,NY,NZ),'f4')
src=[(rng.uniform(-2.3,2.3),rng.uniform(-1.4,1.5),rng.uniform(.12,.27),rng.uniform(0,6.3),rng.uniform(.10,.24)) for _ in range(30)]
damp=np.clip(np.minimum(np.minimum(I[0],NX-1-I[0]),np.minimum(I[1],NY-1-I[1]))/7,0,1)*np.clip((NZ-1-I[2])/16,0,1)
adv=lambda f,p:map_coordinates(f,p,order=1,mode='nearest',prefilter=False)
t0=time.time(); dt=1.
for n in range(N0+N1):
    s=np.zeros_like(T)
    for a,b,r,ph,w in src:
        k=.5+.5*np.sin(n*w+ph)+.35*np.sin(n*w*2.3+ph*2)
        if k>.15: s=np.maximum(s,k*np.exp(-(((X-a-.15*np.sin(n*.11+ph))**2+(Y-b)**2)/r**2+((Z-.22)/.17)**2)))
    T=np.maximum(T,np.clip(s*1.35,0,1.25)); u[2]+=dt*.23*T; 
    w=np.stack([np.gradient(u[2],axis=1)-np.gradient(u[1],axis=2),np.gradient(u[0],axis=2)-np.gradient(u[2],axis=0),np.gradient(u[1],axis=0)-np.gradient(u[0],axis=1)])
    m=np.sqrt((w**2).sum(0)); g=np.stack(np.gradient(m)); g/=np.sqrt((g**2).sum(0))+1e-5; u+=.42*np.cross(g,w,axis=0)
    F=[rfftn(c,workers=4) for c in u]; dv=(kx*F[0]+ky*F[1]+kz*F[2])/K2; u=np.stack([irfftn(f-k*dv,s=T.shape,workers=4) for f,k in zip(F,(kx,ky,kz))]).astype('f4')
    u*=damp*.992; u[2][:,:,:2]=np.maximum(u[2][:,:,:2],0)
    p=I-dt*u; mid=I-.5*dt*np.stack([adv(c,(I+p)/2) for c in u])*2; T=adv(T,mid)*.991-.0036; T=np.clip(T,0,None)*np.clip((NZ-3-I[2])/14,0,1); u=np.stack([adv(c,mid) for c in u])
    if n>=N0:
        np.save(f'vdb/f{n-N0:03d}.npy',T.astype('f2'))
print('ok',time.time()-t0,u.max(),T.max())
np.save('fl.npy',T.max(1))
