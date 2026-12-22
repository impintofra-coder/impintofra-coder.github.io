# Costata, osso, fette: superfici implicite -> mesh con posizione di riposo (r) e profondita' dalla crosta (d)
import numpy as np
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates
from bake import rho,fbm,ss,radius
T=.36
def body(x,y,z):
    r=rho(x,y); xy=.012*(fbm(x,y,3.2,4,2)-.5)*2+.02*(fbm(x,y,1.1,2,4)-.5)*2
    h=T*(1+.10*(fbm(x,y,.9,2,1)-.5)*2-.05*ss(.3,-.6,y))+xy*1.3
    dr=(1-r)*.95+.05*(fbm(x+z*1.7,y-z*1.3,2.3,3,5)-.5)*2; dz=h-np.abs(z)
    k=.17; a=np.maximum(k-dr,0);b=np.maximum(k-dz,0)            # intersezione con spigolo arrotondato
    return np.minimum(np.minimum(dr,dz),k-np.sqrt(a*a+b*b))
def grid(x0,x1,h=.0125):
    X=np.arange(x0,x1,h,'f4');Y=np.arange(-1.35,1.35,h,'f4');Z=np.arange(-.5,.5,h,'f4');return np.meshgrid(X,Y,Z,indexing='ij'),(X[0],Y[0],Z[0]),h
def save(n,F,o,h,D=None):
    v,f,_,_=marching_cubes(F,0); d=map_coordinates(D if D is not None else F,v.T,order=1); v0=v*h+np.array(o)
    gr=np.stack([map_coordinates(g,v.T,order=1) for g in np.gradient(F)],-1); nn=-gr/(np.linalg.norm(gr,axis=1,keepdims=True)+1e-9); a,b,c=v0.T
    q=lambda f,o_,k:fbm(a+.63*c,b+.47*c+c*1.9*(np.abs(nn[:,2])<.6),f,o_,k,.6)-.5
    rel=.050*q(3.4,3,1)+.075*np.minimum(q(6.5,4,3),.03)+.030*q(15,2,6); rel=rel*(1-ss(.012,.03,d)) if n!='bone' else rel*0
    np.savez(f'mesh/{n}.npz',c=(v0+nn*rel[:,None]).astype('f4'),v=v0.astype('f4'),f=f[:,::-1].astype('i4'),d=d.astype('f4')); print(n,len(v))
G,o,h=grid(-1.8,1.8); F=body(*G); save('steak',F,o,h)
CUT=[-1.02,-.66,-.30,.06,.42,.80]
E=[-1.9]+CUT+[1.9]
for i in range(7):
    a,b=E[i],E[i+1];g,o,h=grid(max(-1.8,a-.03),min(1.8,b+.03),.0115);B=body(*g);x,y,z=g
    wob=.016*(fbm(y,z,2.5,3,i%5)-.5)*2+.006*(fbm(y,z,14,2,3)-.5)*2
    s=np.minimum(x-a-wob-.004,b-x+wob*0-.004-.016*(fbm(y,z,2.5,3,(i+1)%5)-.5)*2)
    k=.03;p=np.maximum(k-B,0);q=np.maximum(k-s,0); save(f'slice{i}',np.minimum(np.minimum(B,s),k-np.sqrt(p*p+q*q)),o,h,B)
# osso: costola curva, appiattita, ripulita
X=np.arange(-4.75,-.75,.0145,'f4');Y=np.arange(-.62,.75,.0145,'f4');Z=np.arange(-.36,.36,.0145,'f4');x,y,z=np.meshgrid(X,Y,Z,indexing='ij'); t=(-x-.95)/3.55
cy=.02+.42*np.sin(np.clip(t,0,1.1)*1.75)**2-.02; w=.235-.085*ss(0,.45,t)+.035*ss(.75,.97,t); hh=.165-.05*ss(0,.4,t)+.022*ss(.8,1,t)
w=w*(1+.10*(fbm(x,0*x+3,1.3,3,1)-.5)*2); r=np.sqrt(((y-cy)/w)**2+((z-.03*np.sin(x*1.4))/hh)**2); n=.020*(fbm(x*.8,y*3+z*3,2.6,4,2)-.5)*2+.008*(fbm(x*2,y*4-z*4,9,3,3)-.5)*2
F=(1-r)*hh+n; end=(1-t)*3.55-.02*(fbm(y,z,5,3,2)-.5)*2; k=.05;p=np.maximum(k-F,0);q=np.maximum(k-end,0); save('bone',np.minimum(np.minimum(F,end),k-np.sqrt(p*p+q*q)),(X[0],Y[0],Z[0]),.0145)
