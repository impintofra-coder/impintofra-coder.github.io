import bpy, numpy as np, math, os
from mathutils import Vector, Matrix, Euler, Quaternion
H=os.path.dirname(os.path.abspath(__file__)); D=bpy.data
def ss(a,b,x): t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)
def lerp(a,b,t): return a+(b-a)*t
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def img(n,color=True):
    i=D.images.load(f'{H}/tex/{n}.png'); i.colorspace_settings.name='sRGB' if color else 'Non-Color'; return i
class NT:
    def __init__(s,name):
        s.mat=D.materials.new(name); s.mat.use_nodes=True; s.t=s.mat.node_tree; s.t.nodes.clear(); s.out=s.n('OutputMaterial')
    def n(s,k,**p):
        x=s.t.nodes.new('ShaderNode'+k)
        for a,b in p.items():
            if a.startswith('i_'): x.inputs[a[2:].replace('_',' ')].default_value=b
            else: setattr(x,a,b)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def v(s,x,k):
        if isinstance(x,(int,float)): k.default_value=x
        elif isinstance(x,tuple): k.default_value=x if len(x)==4 else (*x,1)
        else: s.l(x,k)
    def m(s,op,a,b=0.,c=None):
        x=s.n('Math',operation=op); s.v(a,x.inputs[0]); s.v(b,x.inputs[1])
        if c is not None: s.v(c,x.inputs[2])
        return x.outputs[0]
    def ss(s,a,b,x):
        k=s.n('MapRange',interpolation_type='SMOOTHSTEP'); s.v(x,k.inputs['Value']); s.v(a,k.inputs['From Min']); s.v(b,k.inputs['From Max']); return k.outputs['Result']
    def mix(s,a,b,f):
        k=s.n('Mix',data_type='RGBA'); s.v(f,k.inputs[0]); s.v(a,k.inputs[6]); s.v(b,k.inputs[7]); return k.outputs[2]
    def fm(s,a,b,f): return s.m('ADD',s.m('MULTIPLY',a,s.m('SUBTRACT',1.,f)),s.m('MULTIPLY',b,f))
    def noise(s,vec,f,det=4,r=.55,dist=0.):
        k=s.n('TexNoise'); s.l(vec,k.inputs['Vector']); k.inputs['Scale'].default_value=f;k.inputs['Detail'].default_value=det;k.inputs['Roughness'].default_value=r;k.inputs['Distortion'].default_value=dist; return k.outputs[0]
    def tex(s,im,vec): k=s.n('TexImage',image=im,interpolation='Cubic'); s.l(vec,k.inputs[0]); return k.outputs[0]
IM={k:img(k,k in('raw','cook','cut')) for k in('raw','cook','fat','hraw','hcook','mark','cut','hcut')}
def meat(name,slc=False):
    N=NT(name); g=N.n('Attribute',attribute_name='r').outputs['Vector']; sp=N.n('SeparateXYZ'); N.l(g,sp.inputs[0]); x,y,z=sp.outputs
    def plan(su,u,ou,sv,v,ov): c=N.n('CombineXYZ'); N.l(N.m('MULTIPLY_ADD',u,su,ou),c.inputs[0]); N.l(N.m('MULTIPLY_ADD',v,sv,ov),c.inputs[1]); return c.outputs[0]
    uv=plan(.25,x,.5,-.25,y,.5)
    A=N.n('Value'); A.name=A.label='cookA'; B=N.n('Value'); B.name=B.label='cookB'
    raw,ck,fat,hr,hc=[N.tex(IM[k],uv) for k in('raw','cook','fat','hraw','hcook')]
    n1=N.noise(g,3.2,5); n2=N.noise(g,16.,5,.62); n3=N.noise(g,55.,3)
    wall=N.ss(.33,.20,N.m('ABSOLUTE',z)); n4=N.noise(g,7.,6,.68,.6); n5=N.noise(g,30.,5,.7)
    st=N.n('Mapping'); st.inputs['Scale'].default_value=(1.,1.,4.2); N.l(g,st.inputs[0]); s1=N.noise(st.outputs[0],2.4,5,.6,.8)
    fatw=N.mix((.80,.60,.46),(.70,.36,.28),N.ss(.45,.70,n4)); fatw=N.mix(fatw,(.40,.035,.035),N.ss(.57,.66,s1)); raw=N.mix(raw,fatw,N.m('MULTIPLY',wall,.95)); fat=N.fm(fat,.75,wall)
    amt=N.fm(B.outputs[0],A.outputs[0],N.ss(-.30,.30,z)); k=N.ss(N.m('MULTIPLY',n1,.8),N.m('MULTIPLY_ADD',n1,.8,.24),N.m('MULTIPLY',amt,1.06))
    # stadio intermedio: grigio-rosato prima della crosta
    mid=N.mix(raw,N.mix((.20,.085,.055),(.50,.34,.21),fat),N.ss(.05,.55,amt)); side=N.mix((.085,.024,.008),(.20,.075,.020),N.ss(.38,.62,N.m('ADD',N.m('MULTIPLY',s1,.6),N.m('MULTIPLY',n4,.4)))); side=N.mix(side,(.012,.005,.003),N.ss(.50,.64,n4)); side=N.mix(side,(.34,.15,.045),N.m('MULTIPLY',N.ss(.58,.7,n5),.45))
    gm=N.n('Gamma'); N.l(ck,gm.inputs[0]); gm.inputs[1].default_value=1.22; ck=N.mix(gm.outputs[0],(.095,.030,.009),.42)
    ck=N.mix(ck,(.010,.004,.0025),N.m('MULTIPLY',N.ss(.47,.62,n4),.9)); ck=N.mix(ck,(.36,.15,.05),N.m('MULTIPLY',N.ss(.55,.70,n5),.5)); ck=N.mix(ck,(.012,.005,.003),N.m('MULTIPLY',N.ss(.44,.33,n5),.7)); ck=N.mix(ck,(.006,.0032,.0024),N.m('MULTIPLY',N.tex(IM['mark'],uv),.9)); ck2=N.mix(ck,side,N.m('MULTIPLY',wall,.9)); col=N.mix(mid,ck2,k)
    crg=N.m('ADD',N.m('ADD',N.m('MULTIPLY',n4,1.0),N.m('MULTIPLY',n5,.75)),N.m('MULTIPLY',N.tex(IM['mark'],uv),-.22)); h=N.fm(N.fm(hr,n4,N.m('MULTIPLY',wall,.8)),crg,k); h=N.m('ADD',h,N.m('MULTIPLY',n3,N.fm(.08,.22,k)))
    rough=N.fm(N.fm(.30,.38,fat),N.fm(.24,.78,N.ss(.36,.62,n5)),k); sss=N.fm(.85,.0,k); coat=N.fm(.55,N.m('MULTIPLY',N.ss(.38,.56,N.noise(g,2.6,5,.65)),.30 if slc else .60),k)
    if slc:
        at=N.n('Attribute',attribute_name='d'); d=at.outputs['Fac']; dn=N.m('ADD',d,N.m('MULTIPLY_ADD',n2,.05,-.025)); uc=plan(1/2.6,y,.5,-1/.975,z,.5)
        inn=N.tex(IM['cut'],uc); gi=N.n('Gamma'); N.l(inn,gi.inputs[0]); gi.inputs[1].default_value=1.10; inn=N.mix(gi.outputs[0],(.40,.13,.085),.16); inn=N.mix((.30,.135,.075),inn,N.ss(.035,.15,dn)); f=N.ss(.012,.026,dn); col=N.mix(col,inn,f)
        h=N.fm(h,N.m('ADD',N.m('MULTIPLY',N.tex(IM['hcut'],uc),.8),N.m('MULTIPLY',n3,.22)),f); rough=N.fm(rough,N.fm(.24,.42,n2),f); sss=N.fm(sss,.8,f); coat=N.fm(coat,.6,f)
    bp=N.n('Bump'); N.l(N.fm(.75,1.,k),bp.inputs['Strength']); N.l(N.fm(.045,.075,k),bp.inputs['Distance']); N.l(h,bp.inputs['Height'])
    p=N.n('BsdfPrincipled'); N.l(col,p.inputs['Base Color']); N.l(rough,p.inputs['Roughness']); N.l(bp.outputs[0],p.inputs['Normal']); bc=N.n('Bump'); bc.inputs['Strength'].default_value=.55; bc.inputs['Distance'].default_value=.05; N.l(N.m('ADD',n4,N.m('MULTIPLY',n5,.35)),bc.inputs['Height']); cn=N.n('Mix',data_type='VECTOR'); N.l(k,cn.inputs[0]); N.l(bp.outputs[0],cn.inputs[4]); N.l(bc.outputs[0],cn.inputs[5]); N.l(cn.outputs[1],p.inputs['Coat Normal'])
    N.l(sss,p.inputs['Subsurface Weight']); p.inputs['Subsurface Radius'].default_value=(1,.28,.16); p.inputs['Subsurface Scale'].default_value=.055; N.l(coat,p.inputs['Coat Weight']); N.l(N.fm(.16,.09,k),p.inputs['Coat Roughness']); N.l(N.fm(.5,.30,k),p.inputs['Specular IOR Level'])
    N.l(p.outputs[0],N.out.inputs[0]); return N.mat
def obj(n,mat,name=None):
    q=np.load(f'{H}/mesh/{n}.npz'); me=D.meshes.new(n); me.from_pydata(q['v'],[],q['f']); a=me.attributes.new('d','FLOAT','POINT'); a.data.foreach_set('value',q['d']); a=me.attributes.new('r','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',q['v'].ravel()); me.shade_smooth(); me.materials.append(mat); o=D.objects.new(name or n,me); S.collection.objects.link(o)
    o.shape_key_add(name='b'); k=o.shape_key_add(name='cotta'); k.data.foreach_set('co',q['c'].ravel()); k.value=1. if n.startswith('slice') else 0.; return o
def bone_mat():
    N=NT('osso'); g=N.n('TexCoord').outputs['Object']; sp=N.n('SeparateXYZ'); N.l(g,sp.inputs[0]); A=N.n('Value'); A.name='cookA'
    mp=N.n('Mapping'); mp.inputs['Scale'].default_value=(.45,2.,2.); N.l(g,mp.inputs[0]); s1=N.noise(mp.outputs[0],5.,6,.6); s2=N.noise(g,2.6,5,.6); s3=N.noise(mp.outputs[0],22,4,.6)
    c=N.mix((.60,.42,.27),(.83,.70,.53),N.ss(.35,.62,s1)); c=N.mix(c,(.42,.10,.065),N.m('MULTIPLY',N.ss(.50,.66,s2),.55)); meaty=N.ss(-2.0,-1.15,N.m('ADD',sp.outputs[0],N.m('MULTIPLY_ADD',s1,1.1,-.55))); c=N.mix(c,(.36,.03,.03),N.m('MULTIPLY',meaty,.8))
    burn=N.mix((.30,.13,.05),(.022,.010,.006),N.ss(.45,.62,s2)); c=N.mix(c,burn,N.m('MULTIPLY',A.outputs[0],N.ss(.34,.62,N.m('ADD',s1,N.m('MULTIPLY',meaty,.25)))))
    b=N.n('Bump'); b.inputs['Strength'].default_value=.55; b.inputs['Distance'].default_value=.03; N.l(N.m('ADD',s1,N.m('MULTIPLY',s3,.4)),b.inputs['Height']); p=N.n('BsdfPrincipled'); N.l(c,p.inputs['Base Color']); N.l(b.outputs[0],p.inputs['Normal']); p.inputs['Roughness'].default_value=.46; p.inputs['Subsurface Weight'].default_value=.35;p.inputs['Subsurface Radius'].default_value=(1,.6,.35);p.inputs['Subsurface Scale'].default_value=.05;p.inputs['Coat Weight'].default_value=.2; N.l(p.outputs[0],N.out.inputs[0]); return N.mat
def empty(n,par=None): o=D.objects.new(n,None); S.collection.objects.link(o); o.parent=par; return o
def area(n,loc,at,size,e,col,sy=None):
    l=D.lights.new(n,'AREA'); l.energy=e;l.color=col;l.size=size
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=D.objects.new(n,l); o.location=loc; o.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o); return o
cam=D.objects.new('cam',D.cameras.new('cam')); S.collection.objects.link(cam); S.camera=cam
def shoot(loc,at,lens,focus=None,f=2.8,roll=0):
    cam.location=loc; q=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y'); cam.rotation_euler=(q@Quaternion((0,0,1),roll)).to_euler(); c=cam.data; c.lens=lens; c.sensor_width=36; c.sensor_fit='AUTO'; c.dof.use_dof=True; c.dof.focus_distance=(Vector(focus or at)-Vector(loc)).length; c.dof.aperture_fstop=f
def world(c,s=1.):
    w=D.worlds.new('w'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value=(*c,1); b.inputs[1].default_value=s
def setup(w,h,spp):
    r=S.render; r.engine='CYCLES'; c=S.cycles; c.device='CPU'; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=.05; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'
    c.max_bounces=3;c.diffuse_bounces=1;c.glossy_bounces=2;c.transmission_bounces=1;c.transparent_max_bounces=6;c.volume_bounces=0; c.caustics_reflective=c.caustics_refractive=False; c.sample_clamp_indirect=4; c.sample_clamp_direct=20
    r.resolution_x=w;r.resolution_y=h;r.resolution_percentage=100;r.use_persistent_data=True; r.film_transparent=True; r.threads_mode='AUTO'; S.view_settings.view_transform='AgX'
    try: S.view_settings.look='AgX - Punchy'
    except Exception as e: print(e)
    r.image_settings.media_type='MULTI_LAYER_IMAGE'; r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_depth='16'; S.view_layers[0].use_pass_z=True
def cook(a,b):
    if 'steak' in D.objects: D.objects['steak'].data.shape_keys.key_blocks['cotta'].value=max(a,b)
    for m in D.materials:
        if m.use_nodes:
            for k,v in(('cookA',a),('cookB',b)):
                if k in m.node_tree.nodes: m.node_tree.nodes[k].outputs[0].default_value=v
def go(p):
    import json; bpy.context.view_layer.update(); w,h=S.render.resolution_x,S.render.resolution_y
    M=cam.calc_matrix_camera(bpy.context.evaluated_depsgraph_get(),x=w,y=h); json.dump(dict(V=[list(r) for r in cam.matrix_world],P=[list(r) for r in M]),open(p+'.json','w')); S.render.filepath=p+'.exr'; bpy.ops.render.render(write_still=True)

import random
def grains(par,seed=3,ns=150,np_=260,zz=.40,sx=1.25,sy=.85):
    R=random.Random(seed); from mathutils.bvhtree import BVHTree
    sal=D.materials.new('sale'); sal.use_nodes=True; p=sal.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(.93,.92,.90,1); p.inputs['Roughness'].default_value=.18; p.inputs['Transmission Weight'].default_value=.45; p.inputs['Subsurface Weight'].default_value=0
    pep=D.materials.new('pepe'); pep.use_nodes=True; p=pep.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value=(.018,.012,.008,1); p.inputs['Roughness'].default_value=.7
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1); o=bpy.context.object; ICO=([tuple(v.co) for v in o.data.vertices],[tuple(p.vertices) for p in o.data.polygons]); D.objects.remove(o)
    def mk(n,mat,box):
        V=[];F=[]
        for (x,y,z,s) in n:
            q=Euler((R.uniform(-.5,.5),R.uniform(-.5,.5),R.uniform(0,6.3))).to_matrix(); b=len(V); sc=(s*R.uniform(.7,1.4),s*R.uniform(.6,1.2),s*(R.uniform(.25,.5) if box else R.uniform(.5,1)))
            for c in ICO[0]: V.append(q@Vector([c[i]*sc[i]*R.uniform(.55,1.15) for i in range(3)])+Vector((x,y,z)))
            F+=[[b+i for i in f] for f in ICO[1]]
        me=D.meshes.new('g');me.from_pydata(V,[],F);me.materials.append(mat);o=D.objects.new('g',me);S.collection.objects.link(o);o.parent=par;return o
    me=D.objects['steak'].data; bvh=BVHTree.FromPolygons([v.co for v in me.vertices],[p.vertices for p in me.polygons]) if zz>0 else None
    def pts(n,a,b):
        L=[]
        while len(L)<n:
            x,y=R.uniform(-sx,sx),R.uniform(-sy,sy); h=bvh.ray_cast(Vector((x,y,-2)),Vector((0,0,1)))
            if h[0] and h[0].z<-.25: L.append((x,y,h[0].z-.004,R.uniform(a,b)))
        return L
    return [mk(pts(ns,.007,.019),sal,True),mk(pts(np_,.005,.011),pep,False)]
def grill():
    G=empty('griglia'); N=NT('ghisa'); g=N.n('TexCoord').outputs['Object']; a=N.noise(g,9,6,.65); b=N.noise(g,60,3); p=N.n('BsdfPrincipled'); N.l(N.mix((.012,.011,.011),(.055,.030,.020),N.ss(.45,.7,a)),p.inputs['Base Color']); p.inputs['Metallic'].default_value=.55; N.l(N.fm(.30,.62,a),p.inputs['Roughness']); u=N.n('Bump');u.inputs['Strength'].default_value=.35;u.inputs['Distance'].default_value=.02;N.l(N.m('ADD',a,b),u.inputs['Height']);N.l(u.outputs[0],p.inputs['Normal']);N.l(p.outputs[0],N.out.inputs[0])
    def bar(x0,y0,x1,y1,z,r):
        bpy.ops.mesh.primitive_cube_add(); o=bpy.context.object; L=math.hypot(x1-x0,y1-y0); o.scale=(L/2,r,r*1.25); o.location=((x0+x1)/2,(y0+y1)/2,z); o.rotation_euler=(0,0,math.atan2(y1-y0,x1-x0)); m=o.modifiers.new('b','BEVEL'); m.width=.45*r;m.segments=4; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); bpy.ops.object.shade_smooth(); o.data.materials.append(N.mat); o.parent=G
    d=Vector((-.51,.86,0)); n=Vector((.86,.51,0))
    for i in range(-11,12): c=n*(i*.44); a=c-d*5.5; b=c+d*5.5; bar(a.x,a.y,b.x,b.y,-.46,.062)
    for t in(-2.6,2.6): c=d*t; a=c-n*5;b=c+n*5; bar(a.x,a.y,b.x,b.y,-.60,.05)
    # carboni
    N=NT('carbone'); g=N.n('TexCoord').outputs['Object']; oi=N.n('ObjectInfo').outputs['Random']; T_=N.n('Value'); T_.name='heat'; T_.outputs[0].default_value=1
    a=N.noise(g,2.2,6,.65,.5); b=N.noise(g,7,5,.7); w=N.n('TexVoronoi',feature='DISTANCE_TO_EDGE'); N.l(g,w.inputs['Vector']); w.inputs['Scale'].default_value=2.6
    crack=N.m('MULTIPLY',N.ss(.05,.0,N.m('ADD',w.outputs[0],N.m('MULTIPLY_ADD',b,.30,-.12))),.7); hot=N.ss(.44,.68,N.m('ADD',a,N.m('MULTIPLY_ADD',oi,.24,-.12))); heat=N.m('ADD',N.m('MULTIPLY',crack,N.ss(.3,.55,a)),hot); heat=N.m('MULTIPLY',heat,T_.outputs[0])
    bb=N.n('ValToRGB'); N.l(heat,bb.inputs[0]); e=bb.color_ramp.elements; e[0].position=0;e[0].color=(0,0,0,1);e[1].position=1;e[1].color=(1,.34,.05,1); x=e.new(.35);x.color=(.55,.035,.002,1);x=e.new(.7);x.color=(1,.16,.015,1)
    p=N.n('BsdfPrincipled'); N.l(N.mix((.012,.011,.011),(.34,.31,.29),N.ss(.50,.72,b)),p.inputs['Base Color']); p.inputs['Roughness'].default_value=.9; N.l(bb.outputs[0],p.inputs['Emission Color']); N.l(N.m('MULTIPLY',N.m('POWER',heat,1.8),2.6),p.inputs['Emission Strength']); u=N.n('Bump');u.inputs['Strength'].default_value=.8;u.inputs['Distance'].default_value=.05;N.l(N.m('ADD',a,b),u.inputs['Height']);N.l(u.outputs[0],p.inputs['Normal']); N.l(p.outputs[0],N.out.inputs[0])
    N.mat.cycles.emission_sampling='NONE'; area('brace',(0,.4,-1.35),(0,0,2),5.5,240,(1,.24,.04))
    R=random.Random(5); from mathutils import noise; ms=[]
    for k in range(6):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=.30); o=bpy.context.object
        for v in o.data.vertices:
            c=v.co.copy(); q=Vector([round(c[i]*4.2+k)/4.2 for i in range(3)]); v.co=c*(1+.55*noise.noise(c*3.2+Vector((k*7,0,0))))+c.normalized()*.05*noise.noise(c*13)
        o.data.shade_smooth(); o.data.materials.append(N.mat); ms.append(o.data); D.objects.remove(o)
    for i in range(330):
        o=D.objects.new('c',ms[R.randrange(6)]); o.location=(R.uniform(-5,5),R.uniform(-4,5.5),-1.75+R.uniform(-.22,.22)); o.rotation_euler=[R.uniform(0,6.3) for _ in range(3)]; s=R.uniform(.7,1.35); o.scale=(s*1.25,s,s*.85); S.collection.objects.link(o); o.parent=G
    bpy.ops.mesh.primitive_plane_add(size=16,location=(0,0,-2.1)); o=bpy.context.object; o.parent=G; o.data.materials.append(N.mat)
    return G

def zbuf(on):
    S.view_layers[0].use_pass_z=on

def board():
    G=empty('tagliere'); N=NT('noce'); g=N.n('TexCoord').outputs['Object']; mp=N.n('Mapping'); mp.inputs['Scale'].default_value=(.22,1.5,1.5); N.l(g,mp.inputs[0]); a=N.noise(mp.outputs[0],1.9,6,.6,1.6); w=N.n('TexWave',wave_type='BANDS',bands_direction='Y'); N.l(mp.outputs[0],w.inputs[0]); w.inputs['Scale'].default_value=1.5; w.inputs['Distortion'].default_value=5.5; w.inputs['Detail'].default_value=3; w.inputs['Detail Scale'].default_value=1.2
    m2=N.n('Mapping'); m2.inputs['Scale'].default_value=(.8,26,26); N.l(g,m2.inputs[0]); fi=N.noise(m2.outputs[0],2.2,4,.6); c=N.mix((.030,.012,.006),(.120,.050,.023),N.m('MULTIPLY_ADD',w.outputs[1],.16,N.m('MULTIPLY',N.ss(.32,.68,a),.80))); c=N.mix(c,(.022,.009,.005),N.m('MULTIPLY',N.ss(.56,.70,fi),.7))
    jx=N.n('SeparateXYZ'); N.l(g,jx.inputs[0]); r=N.m('SQRT',N.m('ADD',N.m('POWER',N.m('DIVIDE',N.m('SUBTRACT',jx.outputs[0],.9),2.6),2.),N.m('POWER',N.m('DIVIDE',jx.outputs[1],1.35),2.))); J=N.n('Value');J.name='sugo'; ju=N.m('MULTIPLY',N.ss(1.05,.78,N.m('ADD',r,N.m('MULTIPLY_ADD',N.noise(g,1.7,4),1.3,-.65))),J.outputs[0]); c=N.mix(c,(.075,.010,.006),N.m('MULTIPLY',ju,.75))
    p=N.n('BsdfPrincipled'); N.l(c,p.inputs['Base Color']); N.l(N.fm(N.fm(.40,.62,fi),.07,ju),p.inputs['Roughness']); u=N.n('Bump'); N.l(N.m('SUBTRACT',.45,N.m('MULTIPLY',ju,.42)),u.inputs['Strength']); u.inputs['Distance'].default_value=.02; N.l(N.m('ADD',fi,N.m('MULTIPLY',a,.4)),u.inputs['Height']); N.l(u.outputs[0],p.inputs['Normal']); N.l(p.outputs[0],N.out.inputs[0])
    bpy.ops.mesh.primitive_cube_add(location=(-.4,0,-.62)); o=bpy.context.object; o.scale=(5.2,2.55,.21); bpy.ops.object.transform_apply(location=True,rotation=False,scale=True); m=o.modifiers.new('b','BEVEL'); m.width=.09;m.segments=5; bpy.ops.object.shade_smooth(); o.data.materials.append(N.mat); o.parent=G
    T=NT('tavolo'); g=T.n('TexCoord').outputs['Object']; p=T.n('BsdfPrincipled'); p.inputs['Base Color'].default_value=(.012,.007,.007,1); T.l(T.fm(.35,.65,T.noise(g,3,5)),p.inputs['Roughness']); T.l(p.outputs[0],T.out.inputs[0]); bpy.ops.mesh.primitive_plane_add(size=40,location=(0,0,-.84)); o=bpy.context.object; o.data.materials.append(T.mat); o.parent=G; return G
def cleaver():
    G=empty('mannaia'); import bmesh
    # profilo: x lungo la lama, z altezza; filo in basso assottigliato
    top=[(-1.45,1.42),(-.7,1.47),(.1,1.47),(.9,1.43),(1.5,1.36)]; bot=[(-1.50,.05),(-.7,-.03),(.1,-.05),(.9,-.01),(1.5,.07)]; bm=bmesh.new(); R=[]
    from bisect import bisect
    def cr(P,t):
        i=min(int(t*(len(P)-1)),len(P)-2); f=t*(len(P)-1)-i; f2=f*f*(3-2*f)*.35+f*.65; return P[i][0]+(P[i+1][0]-P[i][0])*f, P[i][1]+(P[i+1][1]-P[i][1])*f2
    NX=48; lev=[(0,.0015),(.05,.008),(.16,.021),(.95,.036),(1.,.030)]
    for sgn in(1,-1):
        A=[]
        for i in range(NX+1):
            a=cr(bot,i/NX); b=cr(top,i/NX); A.append([bm.verts.new((a[0]+(b[0]-a[0])*l,sgn*t,a[1]+(b[1]-a[1])*l)) for l,t in lev])
        for i in range(NX):
            for j in range(len(lev)-1): q=[A[i][j],A[i+1][j],A[i+1][j+1],A[i][j+1]]; bm.faces.new(q if sgn<0 else q[::-1])
        R.append(A)
    for i in range(NX): bm.faces.new([R[0][i][-1],R[1][i][-1],R[1][i+1][-1],R[0][i+1][-1]]); bm.faces.new([R[0][i+1][0],R[1][i+1][0],R[1][i][0],R[0][i][0]])
    for i in(0,NX):
        for j in range(len(lev)-1): bm.faces.new([R[0][i][j],R[0][i][j+1],R[1][i][j+1],R[1][i][j]])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=D.meshes.new('lama'); bm.to_mesh(me); o=D.objects.new('lama',me); S.collection.objects.link(o); o.parent=G
    N=NT('acciaio'); g=N.n('TexCoord').outputs['Object']; m=N.n('Mapping'); m.inputs['Scale'].default_value=(60,1,2.); N.l(g,m.inputs[0]); br=N.noise(m.outputs[0],1.6,4,.7); pa=N.noise(g,2.6,6,.68,.8); sp=N.n('SeparateXYZ'); N.l(g,sp.inputs[0]); ham=N.n('TexVoronoi'); N.l(g,ham.inputs['Vector']); ham.inputs['Scale'].default_value=7.5; hz=N.ss(.72,.95,sp.outputs[2])
    col=N.mix((.72,.70,.67),(.50,.47,.44),N.ss(.46,.68,pa)); col=N.mix(col,(.20,.18,.17),N.m('MULTIPLY',hz,.8))
    lg=D.images.load(H+'/tex/logo.png'); lc=N.n('CombineXYZ'); sg=N.m('SIGN',sp.outputs[1]); N.l(N.m('MULTIPLY_ADD',N.m('MULTIPLY',sp.outputs[0],sg),-1/1.75,.5),lc.inputs[0]); N.l(N.m('MULTIPLY_ADD',sp.outputs[2],1/.663,-.02),lc.inputs[1]); t=N.n('TexImage',image=lg,extension='CLIP'); N.l(lc.outputs[0],t.inputs[0]); la=t.outputs[1]; col=N.mix(col,(.020,.012,.011),N.m('MULTIPLY',la,.93))
    p=N.n('BsdfPrincipled'); N.l(col,p.inputs['Base Color']); p.inputs['Metallic'].default_value=1; N.l(N.fm(N.fm(.20,.40,br),.6,la),p.inputs['Roughness']); u=N.n('Bump');u.inputs['Strength'].default_value=.5;u.inputs['Distance'].default_value=.03; N.l(N.m('SUBTRACT',N.m('ADD',N.m('MULTIPLY',N.m('MULTIPLY',ham.outputs[0],hz),1.1),N.m('MULTIPLY',br,.03)),N.m('MULTIPLY',la,.25)),u.inputs['Height']); N.l(u.outputs[0],p.inputs['Normal']); N.l(p.outputs[0],N.out.inputs[0]); me.materials.append(N.mat)
    N=NT('manico'); g=N.n('TexCoord').outputs['Object']; m=N.n('Mapping'); m.inputs['Scale'].default_value=(1.2,14,14); N.l(g,m.inputs[0]); a=N.noise(m.outputs[0],2.,5,.6,.6); p=N.n('BsdfPrincipled'); N.l(N.mix((.018,.007,.005),(.10,.034,.018),a),p.inputs['Base Color']); p.inputs['Roughness'].default_value=.32; p.inputs['Coat Weight'].default_value=.4; N.l(p.outputs[0],N.out.inputs[0])
    V=[];F=[];K=20;M=40
    for i in range(M+1):
        t=i/M; x=1.42+1.75*t; r=.155+.035*math.sin(t*5.2+.4)+.05*ss(.78,.95,t); r*=math.sqrt(max(0,1-ss(.95,1.,t)*.98)); zc=1.16-.10*t*t
        for k in range(K): a=2*math.pi*k/K; V.append((x,.62*r*math.copysign(abs(math.cos(a))**.8,math.cos(a)),zc+r*math.copysign(abs(math.sin(a))**.8,math.sin(a))))
    for i in range(M):
        for k in range(K): F.append((i*K+k,i*K+(k+1)%K,(i+1)*K+(k+1)%K,(i+1)*K+k))
    F.append(tuple(range(K)));me=D.meshes.new('m');me.from_pydata(V,[],F);me.shade_smooth();me.materials.append(N.mat);o=D.objects.new('manico',me);S.collection.objects.link(o);o.parent=G
    N=NT('ottone');p=N.n('BsdfPrincipled');p.inputs['Base Color'].default_value=(.70,.44,.18,1);p.inputs['Metallic'].default_value=1;p.inputs['Roughness'].default_value=.25;N.l(p.outputs[0],N.out.inputs[0])
    for x in(1.75,2.25,2.75): bpy.ops.mesh.primitive_uv_sphere_add(radius=.05,location=(x,0,1.14)); o=bpy.context.object; o.scale=(1,2.35,1); bpy.ops.object.shade_smooth(); o.data.materials.append(N.mat); o.parent=G
    return G
