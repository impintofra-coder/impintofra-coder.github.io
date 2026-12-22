# Regia: python anim.py <v|o> <larghezza> <altezza> <spp> <lista fotogrammi: a-b,c>  (v = verticale, o = orizzontale)
import sys,time; from sc import *
fmt,w,h,spp=sys.argv[1],*map(int,sys.argv[2:5]); FR=[]
for t in sys.argv[5].split(','): a,_,b=t.partition('-'); FR+=range(int(a),int(b or a)+1)
V=fmt=='v'; setup(w,h,spp); world((.05,.012,.012),.25); pre=sys.argv[6] if len(sys.argv)>6 else 'out/'+fmt
SH=[(0,18),(18,48),(48,72),(72,104),(104,122)]
def shot(f): return next(i for i,(a,b) in enumerate(SH) if a<=f<b)
P=empty('P'); CR=meat('carne'); o=obj('steak',CR); o.parent=P; b=obj('bone',bone_mat()); b.parent=P; sale=grains(P)
G=grill(); G.location.z=.06; TB=board(); CL=cleaver(); CF=meat('fetta',True); Q=empty('Q'); SL=[]
for i in range(7): x=obj(f'slice{i}',CF); e=empty(f'e{i}',Q); x.parent=e; SL.append((e,x))
b2=D.objects.new('bone2',b.data); S.collection.objects.link(b2); b2.parent=SL[0][0]; b2.location.x=-.30
R=random.Random(9); fv=[];ff=[]
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1); _o=bpy.context.object; IC=([tuple(v.co) for v in _o.data.vertices],[tuple(p.vertices) for p in _o.data.polygons]); D.objects.remove(_o)
FL=[]
for i in range(110):
    me=D.meshes.new('sf'); s=R.uniform(.010,.026); me.from_pydata([tuple(c*s*R.uniform(.5,1.2)*(1 if j<2 else .45) for j,c in enumerate(v)) for v in IC[0]],[],IC[1]); me.materials.append(D.materials['sale']); q=D.objects.new('sf',me); S.collection.objects.link(q); FL.append((q,R.uniform(-1.2,2.4),R.uniform(-1.1,1.1),R.uniform(0,5.2),R.uniform(.8,1.2)))
L={}
def lt(n,*a): L[n]=area(n,*a); return L[n]
lt('h1',(-3.4,-4.6,4.2),(0,0,.4),1.5,560,(1,.90,.80)); lt('h2',(4.2,2.6,2.8),(0,0,.6),.7,560,(1,.46,.26),4); lt('h3',(-4.6,3.,1.5),(-.3,0,.6),.8,330,(1,.78,.64),5); lt('h4',(2.5,-6,-1.5),(0,0,0),3,70,(1,.55,.45))
lt('g1',(-5,-.6,3.6),(0,0,0),1.2,820,(1,.84,.68)); lt('g2',(3.6,4.2,2.4),(0,0,.2),.8,560,(1,.55,.30),3); lt('g3',(1.5,-6,4.5),(0,0,0),2.2,380,(1,.80,.66))
lt('b1',(-4.5,2.2,4.4),(.6,0,0),1.2,560,(1,.80,.62)); lt('b2',(5.5,-1.5,4.2),(.8,0,0),1.6,560,(1,.88,.76)); lt('b3',(-1,-6,3.2),(.6,0,0),2.5,230,(1,.70,.52))
lt('b4',(6.2,4.6,3.2),(.3,0,.5),3.,420,(1,.90,.80))
def vis(o,v):
    o.hide_render=not v
    for c in o.children_recursive: c.hide_render=not v
RZ=lambda a:Matrix.Rotation(a,4,'Z'); RX=lambda a:Matrix.Rotation(a,4,'X'); RY=lambda a:Matrix.Rotation(a,4,'Y'); TR=lambda *a:Matrix.Translation(a)
CUTX=[.80,.42,.06,-.30,-.66,-1.02]
def slices(c):   # c = tagli fatti (reale): ogni fetta cade verso +x
    for i,(e,x) in enumerate(SL):
        j=6-i                      # ordine di caduta: 6 per prima
        k=ss(j+.30,j+1.15,c) if i else ss(5.3,6.2,c); mid=(-.02 if 0 else [ -1.2,-.84,-.48,-.12,.24,.61,1.15][i]); R_=random.Random(i*7)
        if i: tx=-.30+(i-1)*.50+.0; a=-math.radians(56+R_.uniform(-4,4))*k; e.matrix_world=TR(lerp(mid,tx,k),R_.uniform(-.07,.07)*k,.015*k)@RZ(R_.uniform(-.07,.07)*k)@RY(a)@Matrix.Scale(1+.07*(1-ss(0,.25,k)),4,(1,0,0))@TR(-mid,0,0)
        else: e.matrix_world=TR(-.62*k,0,-.02*k)@RZ(.07*k)
def pose(f):
    s=shot(f); a,b_=SH[s]; u=(f-a)/max(1,(b_-a-1))
    vis(P,s<3); vis(G,s in(1,2)); L_=D.objects.get('brace'); L_.hide_render=s not in(1,2); vis(TB,s>=3); vis(CL,s==3); vis(Q,s>=3)
    for n,l in L.items(): l.hide_render= n[0]!={0:'h',1:'g',2:'g',3:'b',4:'b'}[s]
    for q in sale: q.hide_render= s>=3
    for q,*_ in FL: q.hide_render= s!=4
    if s==0:
        cook(0,0); r=lerp(-.62,.55,u); tilt=.0 if V else .16
        P.matrix_world=TR(0 if V else 1.55,0,0)@RY(tilt)@RZ(r)@RY(math.radians(80))@RX(math.radians(90))
        for q in sale: q.hide_render=True
        d=lerp(1,.86,ss(0,1,u))
        if V: shoot((0,-14.2*d,1.0),(.05,0,1.30),62,(.1,-.36,0),1.3)
        else: shoot((0,-13.2*d,.5),(0,0,.70),46,(1.5,-.36,0),1.0)
    elif s==1:
        t=f-a; z=max(0,(1-(t/6.)**2))*2.6 if t<6 else 0; z+= .06*math.sin((t-6)*1.5)*math.exp(-(t-6)*.7) if t>=6 else 0
        c=ss(6,29,t); cook(.42*c,1.0*c); P.matrix_world=TR(0,0,z)@RZ(lerp(.55,.25,ss(0,6,t)) if not V else lerp(1.35,1.08,ss(0,6,t)))@RX(.12*(1-ss(3,7,t)))
        for q in sale: q.hide_render=True
        m=ss(0,1,u)
        if V: shoot((lerp(1.6,2.5,m),lerp(-7.8,-4.9,m),lerp(5.2,2.7,m)),(lerp(-.1,.15,m),0,lerp(.35,.28,m)),50,(.3,-.8,.2),1.8)
        else: shoot((lerp(.4,1.9,m),lerp(-7.6,-4.5,m),lerp(3.9,1.75,m)),(lerp(-.55,-.35,m),0,lerp(.35,.32,m)),46,(.3,-.8,.2),1.8)
    elif s==2:
        t=u; j=min(1,t/.80); z=(2.05 if V else 1.55)*4*j*(1-j); rot=math.pi*ss(0,1,j)*1.0; cook(lerp(.42,.55,u),1); P.matrix_world=TR(0,0,z)@RZ(1.08 if V else .25)@RY(.16*math.sin(math.pi*j))@RX(-rot)
        if V: shoot((2.3,-7.9,lerp(2.1,3.5,u)),(0,0,lerp(.75,.55,u)+.55*math.sin(math.pi*j)),44,(.2,-.5,z*.8),2.)
        else: shoot((1.5,-8.6,lerp(1.6,3.0,u)),(-.75,0,lerp(.62,.40,u)+.62*math.sin(math.pi*j)),40,(.2,-.5,z*.8),2.)
    elif s==3:
        cook(1,1); t=f-a-1; c=max(0,t/5.); k=min(5,int(c)); g=c-k if c<6 else 1; slices(c if c<6 else 6+(t-30)/2.)
        up={0:1.35,1:.62,2:0,3:0,4:.7}.get(int(round(g*5))%5 if c<6 else 4,.7)
        if t<0: up=1.7
        if c>=6: up=.7+1.6*(t-29)
        xc=CUTX[k]; nx=CUTX[min(5,k+1)]; x=lerp(xc,nx,.5 if g>.75 else 0)
        CL.matrix_world=TR(x,-.15,-.385+up)@RZ(-math.pi/2)@RY(up*.13)
        Q.matrix_world=Matrix(); m=ss(0,1,u); D.materials['noce'].node_tree.nodes['sugo'].outputs[0].default_value=ss(.1,.9,u)
        if V: shoot((lerp(5.0,4.3,m),lerp(-5.6,-4.4,m),lerp(5.6,5.0,m)),(lerp(.15,.55,m),0,lerp(.35,.2,m)),46,(1.0,-.4,.2),2.2)
        else: shoot((lerp(4.4,4.0,m),lerp(-5.6,-4.7,m),lerp(3.6,3.3,m)),(lerp(-.55,-.1,m),lerp(-.35,-.55,m),lerp(.35,.2,m)),40,(1.0,-.4,.2),2.2)
        # orizzontale: soggetto a destra, testo a sinistra
        cam.data.shift_x=0 if V else -.10
    else:
        cook(1,1); slices(9); Q.matrix_world=Matrix(); D.materials['noce'].node_tree.nodes['sugo'].outputs[0].default_value=1; m=u
        if V: shoot((lerp(4.4,3.7,m),lerp(-2.7,-3.2,m),lerp(3.0,3.5,m)),(lerp(1.05,.75,m),lerp(-.05,.0,m),lerp(.35,.45,m)),50,(1.5,-.35,.3),1.6)
        else: shoot((lerp(4.6,4.1,m),lerp(-2.8,-3.5,m),lerp(2.2,2.7,m)),(lerp(1.0,.7,m),0,lerp(.22,.18,m)),40,(1.5,-.35,.3),1.6)
        cam.data.shift_x=0 if V else -.14
        for i,(q,x,y,z0,vz) in enumerate(FL):
            z=z0+1.9-u*4.2*vz; q.location=(x,y,max(z,-3)); q.rotation_euler=(i+u*9,i*2+u*7,i); q.hide_render= z<.30
    if s<3: cam.data.shift_x=0
import os
for f in FR:
    if os.path.exists(f'{H}/{pre}{f:03d}.exr') and os.path.getsize(f'{H}/{pre}{f:03d}.exr')>1e5 and '--rifai' not in sys.argv: continue
    t=time.time(); pose(f); go(f'{H}/{pre}{f:03d}'); print('F',f,round(time.time()-t,1),flush=True)
