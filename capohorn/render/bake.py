import numpy as np, time
from scipy.ndimage import map_coordinates,gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image
rng=np.random.default_rng(11); LT=[rng.random((256,256)).astype('f4') for _ in range(8)]
def n2(x,y,f,k=0): return map_coordinates(LT[k%8],[(np.asarray(y)*f+31.7*k)%256,(np.asarray(x)*f+17.1*k)%256],order=1,mode='grid-wrap')
for i in range(8): LT[i]=gaussian_filter(LT[i],.75,mode='wrap'); LT[i]=(LT[i]-LT[i].mean())/LT[i].std()*.21+.5
def fbm(x,y,f,o=5,k=0,g=.5):
    s=0;a=1;t=0
    for i in range(o): s=s+a*n2(x,y,f*2**i,k+i);t+=a;a*=g
    return s/t
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mix(a,b,t): return a+(b-a)*t[...,None]
C=lambda *c:np.array(c,'f4')
def cells(x,y,s,seed,ax=1.,ay=1.):
    r=np.random.default_rng(seed); lo=-2.4;hi=2.4
    n=int((hi-lo)*ax/s)*int((hi-lo)*ay/s); p=np.c_[r.uniform(lo*ax,hi*ax,n),r.uniform(lo*ay,hi*ay,n)]
    d,i=cKDTree(p).query(np.c_[(x*ax).ravel(),(y*ay).ravel()],k=2,workers=-1)
    a=np.minimum(i[:,0],i[:,1]).astype('i8');b=np.maximum(i[:,0],i[:,1]).astype('i8'); h=((a*73856093)^(b*19349663))%10007/10007.
    f=lambda v:v.reshape(x.shape).astype('f4')
    return f((d[:,1]-d[:,0])/s),f(i[:,0]%997/997.),f(h)
# contorno irregolare (raggio in funzione dell'angolo) condiviso con mesh.py
def radius(a):
    return 1+.055*np.sin(a*2+.6)+.05*np.sin(a*3-1.1)+.028*np.sin(a*5+2)+.014*np.sin(a*9+.4)+.008*np.sin(a*17)
def rho(x,y):  # 0 al centro, 1 sul bordo
    X=x/1.52;Y=(y-.06*np.sin(x*1.7))/1.06
    X=X+.10*Y*Y*0+.0; a=np.arctan2(Y,X); r=(np.abs(X)**2.35+np.abs(Y)**2.35)**(1/2.35)
    return r/radius(a)
def patterns(x,y,k=0):
    wx=x+.20*(fbm(x,y,1.7,4,k+1)-.5)*2+.085*(fbm(x,y,7,4,k+2,.6)-.5)*2
    wy=y+.20*(fbm(x,y,1.7,4,k+3)-.5)*2+.085*(fbm(x,y,7,4,k+4,.6)-.5)*2
    b1,i1,h1=cells(wx,wy,.34,5+k,1,1.25); b2,i2,h2=cells(wx,wy,.115,6+k,1,1.35); b3,i3,h3=cells(wx,wy,.036,7+k,1,1.2)
    big=fbm(x,y,1.5,3,k+5); med=fbm(x,y,4.2,4,k+6); fin=fbm(x,y,26,3,k+7)
    w1=.16*ss(.52,1,h1)*(.35+1.3*med)*ss(.30,.55,fbm(x,y,3.1,3,k+3)); v1=(1-ss(w1*.35,w1+.012,b1))*(w1>.012)
    w2=.30*ss(.58,1,h2)*(.3+1.4*big)*ss(.42,.60,fbm(x,y,4.5,4,k+2)); v2=(1-ss(w2*.3,w2+.03,b2))*(w2>.02)
    w3=.42*ss(.62,1,h3)*ss(.47,.62,fbm(x,y,5,4,k+4)); v3=(1-ss(w3*.3,w3+.06,b3))*(w3>.04)
    return dict(m=np.clip(np.maximum.reduce([v1*.97,v2*.9,v3*.62]),0,1),b1=b1,b2=b2,b3=b3,i2=i2,i3=i3,big=big,med=med,fin=fin,wx=wx,wy=wy)
if __name__=='__main__':
    R=3072; g=(np.arange(R,dtype='f4')+.5)/R*4-2  # copre -2..2
    x,y=np.meshgrid(g,g); q=patterns(x,y); r=rho(x,y); med,fin,big=q['med'],q['fin'],q['big']
    # copertina separata dall'occhio da una vena di grasso spessa
    e=np.hypot((q['wx']-.02)/1.12,(q['wy']+.26)/.70)+.03*(med-.5)
    w=.022+.07*np.clip(fbm(x,y,2.6,3,3)*2.4-.8,0,1); seam=(1-ss(w*.6,w,np.abs(e-1.0)))*ss(-.62,-.15,q['wy']+.3*q['wx'])
    pocket=1-ss(.10,.17,np.hypot(x-1.06,(y+.16)*.8)+.22*(med-.5))
    capw=.045+.10*ss(-.35,.75,y)+.03*(big-.5); cap=ss(1-capw-.015,1-capw+.015,r+.03*(med-.5))
    fat=np.clip(np.maximum.reduce([q['m'],seam,pocket,cap]),0,1)
    fib=q['i3']; bun=q['i2']
    red=mix(np.broadcast_to(C(.30,.012,.018),x.shape+(3,)),C(.47,.035,.040),np.clip(bun*.6+fib*.5-.05,0,1))
    red=red*(.78+.44*med)[...,None]; red=mix(red,C(.22,.006,.014),ss(.55,.75,big)*.55); red=mix(red,C(.40,.022,.03),ss(1.02,1.1,e)*.4)
    red*= (.86+.14*ss(0,.25,q['b3']))[...,None]
    fc=mix(np.broadcast_to(C(.80,.62,.48),x.shape+(3,)),C(.86,.74,.62),np.clip(fin*1.4-.2,0,1)); fc=mix(fc,C(.72,.40,.32),ss(.5,.75,med)*.35)
    raw=mix(red,fc,fat**.8*.94)
    hraw=.45+.18*ss(0,.35,q['b2'])+.10*ss(0,.4,q['b3'])+.18*fat+.12*(med-.5)
    # crosta
    cr=fbm(x,y,13,5,2,.62); pit=fbm(x,y,34,3,4)
    c=mix(np.broadcast_to(C(.105,.034,.012),x.shape+(3,)),C(.215,.082,.026),np.clip(cr*2.6-.85,0,1)); c=mix(c,C(.018,.007,.004),ss(.50,.66,fbm(x,y,5.5,5,1,.6))*.85)
    c=mix(c,C(.40,.19,.065),np.clip(fat*1.2-.15,0,1)*(.35+.5*ss(.35,.65,cr))*.85); c=mix(c,C(.02,.008,.005),ss(.56,.70,pit)*.65)
    D=(x*.86+y*.51)/.44+.10*(big-.5)+.035*(fbm(x,y,14,3,5)-.5); bar=np.abs(D%1-.5)*2
    mk=(1-ss(.20,.34,bar+.22*(cr-.5)))*(1-ss(.90,.97,r)); c=mix(c,C(.0075,.004,.003),mk*.93)
    hck=.5+.50*(cr-.5)+.30*(pit-.5)+.10*fat-.30*mk+.10*ss(0,.3,q['b2'])
    sv=lambda n,a:Image.fromarray(np.clip(a*255+.5,0,255).astype('uint8')).save(f'tex/{n}.png',compress_level=1)
    enc=lambda a:np.where(a<=.0031308,a*12.92,1.055*np.clip(a,1e-6,None)**(1/2.4)-.055)
    sv('raw',enc(raw)); sv('cook',enc(c)); sv('fat',fat); sv('hraw',hraw); sv('hcook',hck); sv('mark',mk)
    # interno (y,z): fibre tagliate di traverso
    g2=(np.arange(2048,dtype='f4')+.5)/2048*2.6-1.3; gz=(np.arange(768,dtype='f4')+.5)/768*.975-.4875; X,Z=np.meshgrid(g2,gz); q=patterns(X*1.25+.2,Z*1.25+.4,3)
    p=mix(np.broadcast_to(C(.47,.050,.045),X.shape+(3,)),C(.62,.115,.085),np.clip(q['i2']*.55+q['i3']*.55-.05,0,1)); p*=(.80+.4*q['med'])[...,None]; p*=(.86+.14*ss(0,.25,q['b3']))[...,None]
    s2=1-ss(.012,.03+.03*q['big'],np.abs(X-.42-.25*Z-.18*(q['big']-.5))); f=np.clip(np.maximum(q['m']*.75,s2),0,1); p=mix(p,C(.80,.56,.40),f*.85)
    sv('cut',enc(p)); sv('hcut',.45+.22*ss(0,.35,q['b2'])+.2*ss(0,.4,q['b3'])+.1*f); print('ok')
