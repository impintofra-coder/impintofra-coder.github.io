# Compositing in luce lineare: fiamme volumetriche con occlusione, bagliore, curva filmica, grana
import numpy as np, json, OpenEXR
from scipy.ndimage import map_coordinates,gaussian_filter,zoom
from PIL import Image
def read(p):
    f=OpenEXR.File(p+'.exr'); c={}
    for q in f.parts: c.update({(q.name() or '')+'|'+k:v.pixels for k,v in q.channels.items()})
    a=next(v for k,v in c.items() if 'Combined' in k and v.ndim==3); z=next(v for k,v in c.items() if ('Depth' in k or k.endswith('Z')) ); z=z[...,0] if z.ndim==3 else z
    return np.nan_to_num(a.astype('f4')),z.astype('f4')
RES=(112,84,112);H=5.6/112
def flames(p,z,vol,org=(0,.3,-1.75),scale=1.,gain=1.,ds=2,rot=0,ostacolo=False):
    J=json.load(open(p+'.json'));V=np.array(J['V']);P=np.array(J['P']); h,w=z.shape; hh,ww=h//ds,w//ds
    y,x=np.mgrid[0:hh,0:ww]; nx=(x+.5)/ww*2-1; ny=1-(y+.5)/hh*2; d=np.stack([(nx+P[0,2])/P[0,0],(ny+P[1,2])/P[1,1],-np.ones_like(nx)],-1); L=np.linalg.norm(d,axis=-1,keepdims=True); d=(d/L)@V[:3,:3].T; o=V[:3,3]
    zz=z[ds//2::ds,ds//2::ds][:hh,:ww]*1.0
    c=np.array(org)+np.array([0,0,H*RES[2]*scale/2]); near=max(.3,np.linalg.norm(o-c)-4.2*scale); far=near+8.4*scale; n=72; dt=(far-near)/n
    E=np.zeros((hh,ww,3),'f4');A=np.ones((hh,ww),'f4'); j=np.random.default_rng(1).random((hh,ww)); cs,sn=np.cos(rot),np.sin(rot)
    for i in range(n):
        t=near+(i+j)*dt; q=o+d*t[...,None]-np.array(org); qx=cs*q[...,0]+sn*q[...,1]; qy=-sn*q[...,0]+cs*q[...,1]
        T=map_coordinates(vol,[qx/(H*scale)+RES[0]/2,qy/(H*scale)+RES[1]/2,q[...,2]/(H*scale)],order=1,cval=0.); m=T*(t<zz)
        if ostacolo: wx=q[...,0]+org[0]; wy=q[...,1]+org[1]; m=m*np.where(q[...,2]+org[2]>-.42,np.clip((np.hypot(wx/1.9,wy/1.6)-.95)*5,0,1),1)  # la carne ferma le fiamme
        s=np.clip((m-.10)/.8,0,1.3); e=np.stack([s**1.1*1.0,s**2.1*.42,s**3.6*.13],-1)*dt; E+=A[...,None]*e*gain*9; A*=np.exp(-s*dt*.55)
    E=gaussian_filter(E,(.7,.7,0)); return zoom(E,(h/hh,w/ww,1),order=1),zoom(A,(h/hh,w/ww),order=1)
def grade(c,seed=0,exp=1.,bg=np.array([.0125,.0028,.0034]),out=None,vig=.35,bloom=.10):
    h,w=c.shape[:2]; c=np.clip(c,0,60)*exp
    s=np.clip(c-.9,0,8); k=h/1000; B=sum(gaussian_filter(s,(r*k,r*k,0))*a for r,a in((5,.5),(18,.32),(55,.22))); c=c*(1-bloom*.3)+B*bloom*4
    y,x=np.mgrid[-1:1:h*1j,-1:1:w*1j]; c=c*(1-vig*np.clip((x*x+y*y)/2,0,1)**1.3)[...,None]+bg
    a=np.clip(c,0,None); L=(a@np.array([.25,.65,.10]))[...,None]; a=a+(a-L)*.10; a=np.clip(a,0,None)
    f=lambda v:(v*(2.51*v+.03))/(v*(2.43*v+.59)+.14); a=np.clip(f(a*.78),0,1); a=np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-6,None)**(1/2.4)-.055)
    a+=np.random.default_rng(seed).normal(0,.0045,(h,w,1)); im=Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')); 
    if out: im.save(out)
    return im
def sparks(p,z,t,n=150,seed=3,gain=1.,burst=None):
    """scintille 3D con scia, coperte dagli oggetti davanti"""
    J=json.load(open(p+'.json'));V=np.linalg.inv(np.array(J['V']));P=np.array(J['P']);h,w=z.shape;E=np.zeros((h,w,3),'f4');r=np.random.default_rng(seed)
    L=r.uniform(26,60,n);ph=r.uniform(0,60,n);x0=r.uniform(-3,3,n);y0=r.uniform(-1.8,2.4,n);v=r.uniform(.05,.12,n);a=r.uniform(0,6.3,(3,n));b=r.uniform(.4,1.6,n)**2
    if burst is not None: m=n//2; L[:m]=r.uniform(9,20,m); ph[:m]=-burst; x0[:m]=r.uniform(-1.6,1.8,m); y0[:m]=r.uniform(-1.3,1.1,m); v[:m]=r.uniform(.10,.30,m)
    for s in np.linspace(0,1,22):
        tt=t+ph-s*.9; age=np.where(ph<0,tt,tt%L); u=age/L; ok=(u>0)&(u<1); q=np.stack([x0+.35*np.sin(age*.13+a[0])+u*.5*np.cos(a[1])*(1+2*(ph<0)),y0+.35*np.cos(age*.11+a[1]),-1.3+v*age*(1-.35*u),np.ones(n)]); c=V@q; k=P@c; W=k[3]; X=(k[0]/W+1)/2*w;Y=(1-k[1]/W)/2*h; D=-c[2]; I_=b*(1-u)*np.clip(u*8,0,1)*gain
        for X_,Y_,d,i_ in zip(X[ok],Y[ok],D[ok],I_[ok]):
            if not(1<=Y_<h-2 and 1<=X_<w-2): continue
            i,j=int(Y_),int(X_)
            if d>1 and d<z[i,j]:
                fy,fx=Y_-i,X_-j; g=np.array([[(1-fy)*(1-fx),(1-fy)*fx],[fy*(1-fx),fy*fx]])[...,None]*np.array([1,.36,.07]); E[i:i+2,j:j+2]+=g*i_*2.4*(6./d)
    k=h/1280; return gaussian_filter(E,(.9*k,.9*k,0))*(2.2*k*k+.4)
