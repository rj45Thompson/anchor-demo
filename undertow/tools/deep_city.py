# 1. blender -b -P deep_city.py [-- --fast]   (Blender 5, CPU): the drowned city seen from a slant, colour and distance -> city.npy, city_z.npy
import bpy,sys,os,math,random
import numpy as np
D=os.path.dirname(os.path.abspath(__file__));FAST='--fast' in sys.argv;R=random.Random(11)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
PX=60;W_,H_=1480,1300;EL=math.radians(36);SE,CE=math.sin(EL),math.cos(EL);YAW=math.radians(27)
def ground(sx,sy): return sx/PX,-sy/PX/SE          # the ground point under a place in the picture (px from the middle, y down)
V={};F={};U={}
def quad(m,p,uv=((0,0),(1,0),(1,1),(0,1))):
    v=V.setdefault(m,[]);n=len(v);v+=p;F.setdefault(m,[]).append((n,n+1,n+2,n+3));U.setdefault(m,[]).extend(uv)
def box(m,cx,cy,z,w,d,h,rot=0,top='roof',seed=0):
    c,s=math.cos(rot),math.sin(rot);P=lambda x,y,k:(cx+x*c-y*s,cy+x*s+y*c,k);q=[(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)];off=seed*37.
    for i in range(4):
        a,b=q[i],q[(i+1)%4];l=w if i%2==0 else d;o=off+i*11
        quad(m,[P(*a,z),P(*b,z),P(*b,z+h),P(*a,z+h)],((o,0),(o+l,0),(o+l,h),(o,h)))
    quad(top,[P(*k,z+h) for k in q]);return P
def beam(m,a,b,t):                                  # a bar between two points
    a,b=np.array(a,float),np.array(b,float);d=b-a;d/=np.linalg.norm(d);u=np.cross(d,(0,0,1.));u=np.array((1.,0,0)) if np.linalg.norm(u)<1e-3 else u/np.linalg.norm(u);v=np.cross(d,u);k=[(u+v)*t/2,(u-v)*t/2,(-u-v)*t/2,(v-u)*t/2]
    for i in range(4): quad(m,[tuple(a+k[i]),tuple(a+k[(i+1)%4]),tuple(b+k[(i+1)%4]),tuple(b+k[i])])
def lamp(m,p,r): box(m,p[0],p[1],p[2]-r/2,r,r,r,0,m)
signs=[]
def sign(text,m,x,y,z,size,rot,vert):
    for i,ch in enumerate(text if vert else [text]):
        c=bpy.data.curves.new('t','FONT');c.body=ch;c.size=size;c.align_x='CENTER';c.extrude=.03;c.offset=.012*size;o=bpy.data.objects.new('t',c);o.rotation_euler=(math.pi/2,0,rot);o.location=(x,y,z-i*size*.86);sc.collection.objects.link(o);signs.append((o,m))
n=0
def tower(x,y,w,d,h,rot,kind,crown=None):
    global n;n+=1;z=0;st=1 if h<3 or R.random()<.4 else 2
    for k in range(st):
        s=h if st==1 else h*(.66 if k==0 else .34);box(kind,x,y,z,w,d,s,rot,'roof',n);z+=s
        box('trim',x,y,z,w*1.03,d*1.03,.07,rot,'roof')
        if k<st-1: w*=.68;d*=.68
    for _ in range(R.randint(1,3)): box('trim',x+R.uniform(-.25,.25)*w,y+R.uniform(-.25,.25)*d,z,w*R.uniform(.15,.3),d*R.uniform(.15,.3),R.uniform(.12,.35),rot)
    if crown=='mast': beam('trim',(x,y,z),(x,y,z+1.5),.07);lamp('red',(x,y,z+1.5),.14)
    if crown=='edge':
        c,s=math.cos(rot),math.sin(rot);P=lambda a,b:(x+a*c-b*s,y+a*s+b*c,z+.1);e=R.choice(['mag','vio']);q=[(-w/2,-d/2),(w/2,-d/2),(w/2,d/2)]
        for a,b in((3,0),(0,1)) if 0 else ((0,1),(1,2)): beam(e,P(*q[a]),P(*q[b]),.07)
    return z
quad('floor',[(-40,-60,0),(40,-60,0),(40,60,0),(-40,60,0)])
c,s=math.cos(YAW),math.sin(YAW);B=2.75
hero=[ground(330,-300),ground(-235,-235),ground(-430,110),ground(-520,-150),ground(640,-120)]
wheel=ground(400,88);BY=ground(0,278)[1];mast=ground(60,-215)
for i in range(-13,14):
    for j in range(-13,14):
        gx,gy=i*B,j*B;x,y=gx*c-gy*s+R.uniform(-.2,.2),gx*s+gy*c+R.uniform(-.2,.2);sx,sy=x*PX,-y*SE*PX
        if abs(sx)>860 or not -760<sy<1050: continue
        if abs(y-BY)<2.3: continue                                              # the river the bridge crosses
        if math.hypot(sx/250,(sy-20)/190)<1: continue                           # open water under the middle of the arena
        if any(math.hypot(x-a,y-b)<2.1 for a,b in hero) or math.hypot(x-wheel[0],(y-wheel[1])*.8)<3.7 or math.hypot(x-mast[0],y-mast[1])<2.2: continue
        if R.random()<.12: continue
        far=min(1,max(0,(math.hypot(sx/520,sy/480)-.45)));h=(1.2+R.random()**1.6*4.2)*(.55+.75*far)
        if 90<sy<640 and abs(sx-90)<560: h=min(h,1.7)                               # nothing tall in front of the bridge
        w,d=R.uniform(1.25,1.95),R.uniform(1.25,1.95)
        tower(x,y,w,d,h,YAW+R.choice([0,0,0,.06,-.05]),R.choices(['wA','wM','wV','wD'],[5,.9,4,3])[0],R.choices([None,'mast','edge'],[7,1,1.3])[0])
for (x,y),h,k,cr in zip(hero,(6.4,5.2,6.0,6.6,5.6),('wV','wV','wV','wV','wA'),('mast','edge','edge','mast','edge')): tower(x,y,2.1,2.1,h,YAW,k,cr)
def wall(i,z,out=.12):                              # a place in front of the left-hand front of a hero tower
    x,y=hero[i];a=-1.05-out;return x-a*s*1,y+a*c,z
sign('HOTEL','mag',*wall(0,4.6),1.0,YAW,True);x,y=hero[1];sign('CLUB','amb',x-(-1.25)*s,y+(-1.25)*c,2.7,1.0,YAW,False)
x,y,z=wall(2,4.2);sign('OPERA','amb',x-.72*c,y-.72*s,z,.9,YAW,True);sign('CINEMA','mag',*wall(3,5.0),.86,YAW,True)
# the wheel: legs, two rims, spokes, cabins with a light
wx,wy=wheel;rr=3.3;cz=3.0
for k in(-.28,.28):
    P=[(wx+rr*math.cos(a),wy+k,cz+rr*math.sin(a)) for a in np.linspace(0,2*math.pi,33)]
    for a,b in zip(P,P[1:]): beam('line',a,b,.13)
    for a in P[::2]: beam('line2',(wx,wy+k,cz),a,.05)
    for q in(-1.7,1.7): beam('line',(wx+q,wy+k*3.4,-.2),(wx,wy+k*1.4,cz),.17)
for i in range(16):
    a=i*math.pi/8;p=(wx+(rr+.0)*math.cos(a),wy,cz+rr*math.sin(a)-.28);box('steel',p[0],p[1],p[2]-.2,.42,.5,.34,0);
    if i not in(3,8,13): lamp('mag' if i%2 else 'amb',(p[0],p[1]-.3,p[2]),.17)
lamp('amb',(wx,wy-.4,cz),.3)
# the bridge: deck, two gates, hanging cables with lamps; the right end has given way
X0,X1=-15,15;pyl=(-4.3,4.9);dz=1.0
for q in(-.62,.62):
    beam('line',(X0,BY+q,dz),(9.5,BY+q,dz),.15);beam('steel',(9.5,BY+q,dz),(13,BY+q,-.4),.17)
box('steel',(X0+9.5)/2,BY,dz-.06,9.5-X0,1.2,.1,0,'road')
for p in pyl:
    for q in(-.62,.62): beam('line',(p,BY+q,-.2),(p,BY+q,dz+4.1),.26)
    for z in(1.7,2.9,3.9): beam('line',(p,BY-.62,dz+z),(p,BY+.62,dz+z),.18)
    lamp('red',(p,BY-.62,dz+4.3),.17)
def cable(a,b,za,zb,sag):
    for q in(-.62,.62):
        pt=[]
        for t in np.linspace(0,1,25): pt.append((a+(b-a)*t,BY+q,za+(zb-za)*t-sag*4*t*(1-t)))
        for u,v in zip(pt,pt[1:]): beam('line',u,v,.09)
        for k,u in enumerate(pt[1:-1]):
            if k%2: beam('line2',u,(u[0],u[1],dz),.04)
            if q<0 and k%2==0 and R.random()<.86: lamp('amb',(u[0],u[1]-.08,u[2]),.12)
cable(pyl[0],pyl[1],dz+4,dz+4,3.2);cable(X0,pyl[0],dz+1.4,dz+4,1.0);cable(pyl[1],10.5,dz+4,dz+.2,.7)
for x in np.arange(X0,9.5,1.15):
    if R.random()<.8: lamp('amb',(x,BY-.72,dz+.24),.10)
# a broadcast tower of open steel, for the tall screen
mx_,my_=mast;hw=lambda z:1.35*(1-z/7.4)**1.5+.07;lv=[0,1.3,2.4,3.4,4.3,5.1,5.8,6.4]
for z0,z1 in zip(lv,lv[1:]):
    K=[(-1,-1),(1,-1),(1,1),(-1,1)]
    for i in range(4):
        a,b=K[i],K[(i+1)%4];P=lambda k,z:(mx_+k[0]*hw(z),my_+k[1]*hw(z),z)
        beam('line',P(a,z0),P(a,z1),.12);beam('line2',P(a,z0),P(b,z1),.05);beam('line2',P(b,z0),P(a,z1),.05);beam('line',P(a,z1),P(b,z1),.07)
beam('line',(mx_,my_,6.3),(mx_,my_,8.2),.09);lamp('amb',(mx_,my_,8.2),.2)
def mat(n,col,em=0,ec=None):
    m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=.85
    b.inputs['Emission Color'].default_value=(*(ec or col),1);b.inputs['Emission Strength'].default_value=em;return m,m.node_tree,b
M={'roof':mat('roof',(.075,.06,.15))[0],'trim':mat('trim',(.11,.08,.21))[0],'floor':mat('floor',(.03,.022,.07))[0],'steel':mat('steel',(.34,.22,.60))[0],'road':mat('road',(.05,.035,.10))[0]}
AMB,MAG,VIO=(.44,.25,1),(.55,.17,1),(.30,.12,1)       # all cool: red, amber, green and cyan are the enemies' colours
M['line']=mat('line',(.2,.12,.5),1.5,(.36,.22,1))[0];M['line2']=mat('line2',(.2,.12,.5),.8,(.32,.18,1))[0]
M['amb']=mat('amb',AMB,7)[0];M['mag']=mat('mag',MAG,7)[0];M['vio']=mat('vio',VIO,8)[0];M['red']=mat('red',(.6,.3,1),5)[0]
def windows(name,col,col2,p):
    m,t,b=mat(name,(.055,.040,.125));N=t.nodes;L=t.links
    def ma(op,*a):
        q=N.new('ShaderNodeMath');q.operation=op
        for i,v in enumerate(a):
            if isinstance(v,(int,float)): q.inputs[i].default_value=v
            else: L.new(v,q.inputs[i])
        return q.outputs[0]
    def noise(x,y):
        c_=N.new('ShaderNodeCombineXYZ');L.new(x,c_.inputs[0]);L.new(y,c_.inputs[1]);w=N.new('ShaderNodeTexWhiteNoise');w.noise_dimensions='2D';L.new(c_.outputs[0],w.inputs['Vector']);return w.outputs['Value']
    uv=N.new('ShaderNodeUVMap');uv.uv_map='UVMap';sp=N.new('ShaderNodeSeparateXYZ');L.new(uv.outputs[0],sp.inputs[0]);u=ma('MULTIPLY',sp.outputs[0],4.6);v=ma('MULTIPLY',sp.outputs[1],3.1);fu,fv,iu,iv=ma('FRACT',u),ma('FRACT',v),ma('FLOOR',u),ma('FLOOR',v)
    k=ma('MULTIPLY',ma('MULTIPLY',ma('GREATER_THAN',fu,.2),ma('LESS_THAN',fu,.84)),ma('MULTIPLY',ma('GREATER_THAN',fv,.28),ma('LESS_THAN',fv,.76)))
    face=ma('FLOOR',ma('DIVIDE',sp.outputs[0],11.));fl=noise(ma('ADD',iv,.5),ma('ADD',face,.5))                  # whole floors are lit or dark
    on=ma('GREATER_THAN',ma('ADD',ma('MULTIPLY',noise(iu,iv),.45),ma('MULTIPLY',fl,.55)),1-p);mix=N.new('ShaderNodeMix');mix.data_type='RGBA';mix.inputs[6].default_value=(*col,1);mix.inputs[7].default_value=(*col2,1);L.new(ma('GREATER_THAN',noise(iv,iu),.8),mix.inputs[0]);L.new(mix.outputs[2],b.inputs['Emission Color']);L.new(ma('MULTIPLY',ma('MULTIPLY',k,on),2.6),b.inputs['Emission Strength']);return m
M['wA']=windows('wA',(.34,.20,1),AMB,.40);M['wM']=windows('wM',(.44,.15,1),VIO,.36);M['wV']=windows('wV',(.26,.13,1),(.34,.20,1),.40);M['wD']=windows('wD',VIO,VIO,.2)
for k in V:
    me=bpy.data.meshes.new(k);me.from_pydata(V[k],[],F[k]);l=me.uv_layers.new(name='UVMap');l.data.foreach_set('uv',np.array(U[k],'f').ravel());me.update();o=bpy.data.objects.new(k,me);sc.collection.objects.link(o);me.materials.append(M[k])
for o,m in signs: o.data.materials.append(M[m])
W=bpy.data.worlds.new('w');sc.world=W;W.use_nodes=True;bg=W.node_tree.nodes['Background'];bg.inputs[0].default_value=(.16,.09,.42,1);bg.inputs[1].default_value=.5
L=bpy.data.lights.new('s','SUN');L.energy=1.5;L.color=(.50,.30,1);L.angle=.3;lo=bpy.data.objects.new('s',L);lo.rotation_euler=(.75,-.65,0);sc.collection.objects.link(lo)
cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=W_/PX;cam.clip_end=300;co=bpy.data.objects.new('c',cam);co.location=(0,-80*CE,80*SE);co.rotation_euler=(math.pi/2-EL,0,0);sc.collection.objects.link(co);sc.camera=co
r=sc.render;r.resolution_x=W_;r.resolution_y=H_;r.resolution_percentage=70 if FAST else 135;r.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=24 if FAST else 128;sc.cycles.use_denoising=True;sc.cycles.max_bounces=3;sc.view_settings.view_transform='Raw';r.image_settings.file_format='OPEN_EXR';r.image_settings.color_mode='RGBA'
def shot(n):
    r.filepath=f'{D}/{n}.exr';bpy.ops.render.render(write_still=True);im=bpy.data.images.load(f'{D}/{n}.exr');w,h=im.size;a=np.empty(w*h*4,'f');im.pixels.foreach_get(a);np.save(f'{D}/{n}.npy',a.reshape(h,w,4)[::-1])
shot('city')
m=bpy.data.materials.new('z');m.use_nodes=True;t=m.node_tree;g=t.nodes.new('ShaderNodeNewGeometry');sx=t.nodes.new('ShaderNodeSeparateXYZ');e=t.nodes.new('ShaderNodeEmission');t.links.new(g.outputs['Position'],sx.inputs[0]);t.links.new(sx.outputs[2],e.inputs['Color']);t.links.new(e.outputs[0],t.nodes['Material Output'].inputs['Surface'])
sc.view_layers[0].material_override=m;sc.cycles.samples=8;sc.cycles.use_denoising=False;bg.inputs[1].default_value=0;shot('city_z')
