# 1. blender -b -P deep_city.py   (Blender 5, CPU, 6 min): the drowned city, far and near layer, colour and height
import bpy,sys,os,math,json,random
import numpy as np
D=os.path.dirname(os.path.abspath(__file__));FAST='--fast' in sys.argv
def scene(layer):
    bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;R=random.Random(7 if layer=='far' else 23)
    V={};F={}
    def quad(mat,a,b,c,d):
        v=V.setdefault(mat,[]);f=F.setdefault(mat,[]);n=len(v);v+= [a,b,c,d];f.append((n,n+1,n+2,n+3))
    def box(mat,cx,cy,z0,w,d,h,rot=0,top=None,tilt=(0,0)):
        c,s=math.cos(rot),math.sin(rot)
        def P(x,y,z): return (cx+x*c-y*s+tilt[0]*(z-z0),cy+x*s+y*c+tilt[1]*(z-z0),z)
        x,y=w/2,d/2;z1=z0+h;q=[(-x,-y),(x,-y),(x,y),(-x,y)]
        for i in range(4):
            a,b=q[i],q[(i+1)%4];quad(mat,P(*a,z0),P(*b,z0),P(*b,z1),P(*a,z1))
        quad(top or mat,*[P(*k,z1) for k in q]);return P
    def rim(mat,P,w,d,z,t):          # neon line round a roof
        x,y=w/2,d/2
        for a,b,cc,e in((-x,-y,x,-y+t),(-x,y-t,x,y),(-x,-y,-x+t,y),(x-t,-y,x,y)):
            if R.random()<.35: continue                      # dead tubes
            lo,hi=(0,1) if R.random()<.5 else sorted((R.random()*.4,.6+R.random()*.4))
            if cc-a>e-b: a,cc=a+(cc-a)*lo,a+(cc-a)*hi
            else: b,e=b+(e-b)*lo,b+(e-b)*hi
            quad(mat,P(a,b,z),P(cc,b,z),P(cc,e,z),P(a,e,z))
    glows=[]
    NE=['nC','nM','nV','nA']
    def tower(cx,cy,w,d,h,rot,detail=1):
        tilt=(R.uniform(-.16,.16),R.uniform(-.16,.16)) if R.random()<.10 else (0,0)
        body=R.choice(['w1','w1','w2','w3']);z=0;ww,dd,hh=w,d,h
        steps=1 if h<1.2 or R.random()<.35 else R.choice([2,2,3])
        for k in range(steps):
            seg=h/steps*(1.25 if k==0 else .85);P=box(body,cx,cy,z,ww,dd,seg,rot,'roof',tilt)
            z+=seg
            if (k==steps-1 and R.random()<.24) or (k<steps-1 and R.random()<.12):
                n=R.choices(NE,[5,4,3,1])[0];rim(n,P,ww,dd,z+.012,.022+.01*detail)
            if k<steps-1: ww*=R.uniform(.6,.8);dd*=R.uniform(.6,.8)
        # roof clutter
        for _ in range(R.randint(2,6)):
            a,b=R.uniform(-.36,.36)*ww,R.uniform(-.36,.36)*dd;p=P(a,b,z);box('roof2',p[0],p[1],z,ww*R.uniform(.08,.26),dd*R.uniform(.08,.26),R.uniform(.05,.22),rot,'roof2')
        if R.random()<.18 and ww>.55:      # landing ring
            p=P(0,0,z+.02);n=R.choice(['nC','nM']);r=min(ww,dd)*.3
            for i in range(20):
                a,b=i*math.pi/10,(i+.8)*math.pi/10;quad(n,(p[0]+r*math.cos(a),p[1]+r*math.sin(a),p[2]),(p[0]+r*math.cos(b),p[1]+r*math.sin(b),p[2]),(p[0]+r*.86*math.cos(b),p[1]+r*.86*math.sin(b),p[2]),(p[0]+r*.86*math.cos(a),p[1]+r*.86*math.sin(a),p[2]))
        if R.random()<.30:                 # blade sign on a wall
            n=R.choices(NE,[4,5,2,2])[0];s=R.choice([-1,1]);l=h*R.uniform(.25,.5);z0=h*R.uniform(.35,.5);p=P(s*(w/2+.07),R.uniform(-.3,.3)*d,0);box(n,p[0]+tilt[0]*z0,p[1]+tilt[1]*z0,z0,.12,.05,l,rot,n);glows.append((p[0],p[1],z0+l/2,n))
        if R.random()<.2:
            p=P(0,0,z);box('roof2',p[0],p[1],z,.03,.03,R.uniform(.4,1.1),rot);glows.append((p[0],p[1],z+.8,'nA'))
        if R.random()<.12:                 # lit billboard lying on the roof edge
            n=R.choice(['bill1','bill2']);p=P(0,dd*.5-.02,z);box(n,p[0],p[1],z,ww*.8,.03,.34,rot,n)
    if layer=='far':
        box('street',0,0,-.1,60,60,.1,0,'street')
        rot0=.32;c,s=math.cos(rot0),math.sin(rot0);B=1.75;N=13
        for i in range(-N,N+1):
            for j in range(-N,N+1):
                if i in(-1,) or j in(2,): continue             # two grand avenues
                bx,by=i*B,j*B;x,y=bx*c-by*s,bx*s+by*c
                if math.hypot(x,y)>19: continue
                dense=math.exp(-((x-5)**2+(y+3)**2)/60)+.75*math.exp(-((x+7)**2+(y-5)**2)/40)
                t=R.random()
                if t<.06: 
                    box('park',x,y,0,1.2,1.2,.05,rot0,'park');continue
                if t<.45: subs=[(0,0,1.24,1.24)]
                elif t<.75: subs=[(-.33,0,.56,1.24),(.33,0,.56,1.24)]
                else: subs=[(-.33,-.33,.56,.56),(.33,-.33,.56,.56),(-.33,.33,.56,.56),(.33,.33,.56,.56)]
                for a,b,w,d in subs:
                    h=(.35+R.random()**2*2.4)*(.6+1.9*dense)*(1.0 if w>1 else .85);tower(x+a*c-b*s,y+a*s+b*c,w*R.uniform(.82,1),d*R.uniform(.82,1),h,rot0+(R.uniform(-.12,.12) if R.random()<.1 else 0))
        for _ in range(900):
            x,y=R.uniform(-15,15),R.uniform(-13,13);box('roof2',x,y,0,R.uniform(.05,.22),R.uniform(.05,.3),R.uniform(.03,.16),R.uniform(0,3),'roof2')
        for _ in range(260):
            x,y=R.uniform(-13,13),R.uniform(-12,12);box('coral',x,y,0,R.uniform(.05,.12),R.uniform(.05,.12),R.uniform(.2,.9),R.uniform(0,3),'coral',(R.uniform(-.4,.4),R.uniform(-.4,.4)))
        # street light: lane lines and pools at crossings
        for i in range(-N,N+1):
            for hor in(0,1):
                big=(i==-1) if not hor else (i==2);o=(i+.5)*B if not big else i*B
                if big or R.random()<.8:
                    y=-22;n='lane2' if big else R.choice(['lane','lane','lane','laneM'])
                    while y<22:
                        if R.random()<.12: y+=R.uniform(.8,3)       # dark stretch
                        for off in((-.33,.33) if big else (-.16,)):
                            a,b=((o+off,y) if not hor else (y,o+off));px,py=a*c-b*s,a*s+b*c;box(n,px,py,.0,.055,.055,.06,rot0,n)
                        y+=.36 if big else .44
        H=15.
    else:
        spots=[(-8.6,4.6,1.7,1.5),(-6.4,7.0,1.3,1.6),(-9.6,-1.2,1.5,1.9),(-7.6,-6.2,1.9,1.5),(-4.4,-8.0,1.4,1.3),(8.2,5.8,1.8,1.7),(9.8,1.2,1.4,1.9),(6.0,8.1,1.3,1.2),(8.9,-4.2,1.7,1.4),(5.4,-7.6,1.6,1.7),(1.3,-8.6,1.2,1.3),(-1.2,8.6,1.5,1.2),(-3.9,3.2,1.1,1.1),(4.3,-2.6,1.05,1.15),(-10.6,8.6,1.6,1.6),(11,-8.4,1.8,1.6),(-11.2,-9.2,1.7,1.7),(11.4,8.8,1.6,1.6)]
        for x,y,w,d in spots: tower(x,y,w,d,R.uniform(3.4,6.6),R.uniform(-.5,.6),2)
        H=15.
    M={}
    def mat(n):
        m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.8;return m,t,b
    def emis(n,c,e):
        m,t,b=mat(n);b.inputs['Base Color'].default_value=(*c,1);b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=e;return m
    M['nC']=emis('nC',(.05,.85,1),9);M['nM']=emis('nM',(1,.08,.75),9);M['nV']=emis('nV',(.38,.16,1),11);M['nA']=emis('nA',(1,.42,.08),7)
    M['lane']=emis('lane',(.10,.65,.95),7);M['laneM']=emis('laneM',(.85,.12,.7),7);M['lane2']=emis('lane2',(1,.50,.20),8)
    M['bill1']=emis('bill1',(.1,.9,.8),4);M['bill2']=emis('bill2',(1,.2,.4),4)
    def plain(n,c,noise=1):
        m,t,b=mat(n);nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=2.2;nz.inputs['Detail'].default_value=8;g=t.nodes.new('ShaderNodeNewGeometry');t.links.new(g.outputs['Position'],nz.inputs['Vector']);r=t.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.72
        r.color_ramp.elements[0].color=(*[k*.45 for k in c],1);r.color_ramp.elements[1].color=(*[k*1.5 for k in c],1);t.links.new(nz.outputs['Fac'],r.inputs['Fac']);t.links.new(r.outputs['Color'],b.inputs['Base Color']);return m
    M['street']=plain('street',(.05,.07,.10));M['roof']=plain('roof',(.13,.19,.24));M['roof2']=plain('roof2',(.20,.29,.34));M['coral']=plain('coral',(.05,.30,.24));M['park']=plain('park',(.02,.16,.12))
    def windows(n,cols,p,sc_):
        m,t,b=mat(n);N_=t.nodes;L=t.links;g=N_.new('ShaderNodeNewGeometry');sx=N_.new('ShaderNodeSeparateXYZ');L.new(g.outputs['Position'],sx.inputs[0])
        def ma(op,a,b_=None):
            q=N_.new('ShaderNodeMath');q.operation=op
            for i,v in enumerate((a,b_)):
                if v is None: continue
                if isinstance(v,(int,float)): q.inputs[i].default_value=v
                else: L.new(v,q.inputs[i])
            return q.outputs[0]
        u=ma('MULTIPLY',ma('ADD',sx.outputs[0],ma('MULTIPLY',sx.outputs[1],1.37)),sc_);v=ma('MULTIPLY',sx.outputs[2],sc_*.8)
        fu,fv=ma('FRACT',u),ma('FRACT',v);mk=ma('MULTIPLY',ma('MULTIPLY',ma('GREATER_THAN',fu,.22),ma('LESS_THAN',fu,.80)),ma('MULTIPLY',ma('GREATER_THAN',fv,.28),ma('LESS_THAN',fv,.78)))
        co=N_.new('ShaderNodeCombineXYZ');L.new(ma('FLOOR',u),co.inputs[0]);L.new(ma('FLOOR',v),co.inputs[1]);wn=N_.new('ShaderNodeTexWhiteNoise');wn.noise_dimensions='2D';L.new(co.outputs[0],wn.inputs['Vector'])
        on=ma('GREATER_THAN',wn.outputs['Value'],1-p);ra=N_.new('ShaderNodeValToRGB');ra.color_ramp.interpolation='CONSTANT';E=ra.color_ramp.elements;E[0].color=(*cols[0],1);E[1].position=.5;E[1].color=(*cols[1],1);e=E.new(.8);e.color=(*cols[2],1)
        sp=N_.new('ShaderNodeSeparateColor');L.new(wn.outputs['Color'],sp.inputs[0]);L.new(sp.outputs[1],ra.inputs['Fac']);L.new(ra.outputs['Color'],b.inputs['Emission Color']);L.new(ma('MULTIPLY',ma('MULTIPLY',mk,on),2.6),b.inputs['Emission Strength']);b.inputs['Base Color'].default_value=(.05,.08,.12,1);return m
    k=5.5 if layer=='far' else 7
    M['w1']=windows('w1',[(.12,.75,1),(.35,.9,1),(.95,.55,.25)],.36,k);M['w2']=windows('w2',[(1,.15,.75),(.5,.25,1),(.2,.8,1)],.34,k);M['w3']=windows('w3',[(.3,.5,.9),(.95,.7,.4),(.1,.9,.8)],.20,k)
    for n in V:
        me=bpy.data.meshes.new(n);me.from_pydata(V[n],[],F[n]);me.update();o=bpy.data.objects.new(n,me);sc.collection.objects.link(o);me.materials.append(M[n])
    W=bpy.data.worlds.new('w');sc.world=W;W.use_nodes=True;bg=W.node_tree.nodes['Background'];bg.inputs[0].default_value=(.03,.16,.30,1);bg.inputs[1].default_value=.55
    L=bpy.data.lights.new('s','SUN');L.energy=1.7;L.color=(.25,.75,1);L.angle=.4;lo=bpy.data.objects.new('s',L);lo.rotation_euler=(.55,-.45,0);sc.collection.objects.link(lo)
    cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);co.location=(0,0,H);sc.collection.objects.link(co);sc.camera=co
    RX,RY=(1520,1320) if layer=='far' else (1720,1460)
    half=8.9 if layer=='far' else 11.2;cam.angle=2*math.atan(half/H);cam.clip_end=100
    sc.render.resolution_x=RX;sc.render.resolution_y=RY;sc.render.resolution_percentage=50 if FAST else 100
    sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=24 if FAST else 160;sc.cycles.use_denoising=True;sc.cycles.max_bounces=4;sc.render.film_transparent=layer!='far';sc.view_settings.view_transform='Raw'
    vl=sc.view_layers[0]
    sc.render.image_settings.file_format='OPEN_EXR';sc.render.image_settings.color_mode='RGBA'
    def shot(n):
        sc.render.filepath=f'{D}/{n}.exr';bpy.ops.render.render(write_still=True);im=bpy.data.images.load(f'{D}/{n}.exr');w,h=im.size;a=np.empty(w*h*4,'f');im.pixels.foreach_get(a);np.save(f'{D}/{n}.npy',a.reshape(h,w,4)[::-1])
    shot(layer)
    m=bpy.data.materials.new('z');m.use_nodes=True;t=m.node_tree;g=t.nodes.new('ShaderNodeNewGeometry');sx=t.nodes.new('ShaderNodeSeparateXYZ');e=t.nodes.new('ShaderNodeEmission');t.links.new(g.outputs['Position'],sx.inputs[0]);t.links.new(sx.outputs[2],e.inputs['Color']);t.links.new(e.outputs[0],t.nodes['Material Output'].inputs['Surface'])
    vl.material_override=m;sc.cycles.samples=16;sc.cycles.use_denoising=False;W.node_tree.nodes['Background'].inputs[1].default_value=0;shot(layer+'_z')
    f=RX/2/half*H;json.dump([[round(x*f/(H-z),1),round(-y*f/(H-z),1),n] for x,y,z,n in glows if abs(x*f/(H-z))<RX/2 and abs(y*f/(H-z))<RY/2],open(f'{D}/{layer}.json','w'))
for l in('far','near'):
    if '--only' in sys.argv and l not in sys.argv: continue
    scene(l)
