"""Stage 4: budgeted meshes, baked colour + ambient occlusion, GLB export (positions, normals, COLOR_0 only)."""
import sys
import numpy as np,trimesh,pickle,pymeshlab,json,struct,os
from scipy.spatial import cKDTree
from concurrent.futures import ProcessPoolExecutor
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
from orient import smooth_op
OUT=sys.argv[1] if len(sys.argv)>1 else 'teeth.glb'
lin=lambda c:np.where(np.asarray(c,float)/255<=.04045,np.asarray(c,float)/255/12.92,((np.asarray(c,float)/255+.055)/1.055)**2.4)
ss=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mix=lambda A,B,w:A*(1-w[:,None])+np.asarray(B)*w[:,None]
def noise(P,f,seed):
    r=np.random.RandomState(seed); o=np.zeros(len(P))
    for k in range(10): d=r.randn(3); d/=np.linalg.norm(d); o+=np.sin(P@d*f*r.uniform(.6,1.6)+r.uniform(0,6.28))
    return o/10
def ao(P,N,m,n=192,far=14.):
    s=rs.EmbreeScene(); TriangleMesh(s,m.triangles.astype(np.float32)); r=np.random.RandomState(0); acc=np.zeros(len(P))
    t=np.where(np.abs(N[:,:1])<.8,[[1.,0,0]],[[0,1.,0]]); t=np.cross(N,t); t/=np.linalg.norm(t,axis=1)[:,None]; b=np.cross(N,t); O=(P+N*.04).astype(np.float32); g=(1+5**.5)/2
    for i in range(n):
        u=(i+.5)/n; ph=2*np.pi*((i/g)%1)+r.rand(len(P))*.6; c=np.sqrt(1-u); q=np.sqrt(u)
        D=N*c+0 if False else N*np.sqrt(1-u)+t*(q*np.cos(ph))[:,None]+b*(q*np.sin(ph))[:,None]
        h=s.run(O,D.astype(np.float32),output=1); hit=h['primID']>=0; acc+=np.where(hit,np.clip(h['tfar']/far,0,1)**.7,1)
    return acc/n
def decimate(v,f,n,q=None):
    ms=pymeshlab.MeshSet(verbose=False); ms.add_mesh(pymeshlab.Mesh(v,f,v_scalar_array=q if q is not None else np.ones(len(v))))
    ms.meshing_decimation_quadric_edge_collapse(targetfacenum=int(n),qualitythr=.4,preservenormal=True,planarquadric=True,planarweight=.0015,qualityweight=q is not None)
    k=ms.current_mesh(); return trimesh.Trimesh(k.vertex_matrix(),k.face_matrix(),process=True)
def curv(m,k):
    S=smooth_op(m); X=m.vertices.copy()
    for _ in range(k): X=S@X
    c=((X-m.vertices)*m.vertex_normals).sum(1)
    for _ in range(3): c=S@c
    return c        # > 0 in grooves
NF={1:4300,2:4000,3:4500,4:5000,5:5000,6:6600,7:6400,8:6000}
def clean(m,margin):
    """remove plaster-bubble pits/beads and the webbing spurs left at contacts; cusps and grooves stay"""
    fine,mid=curv(m,6),curv(m,40); S=smooth_op(m); X=np.asarray(m.vertices).copy(); near=1-ss(cKDTree(margin).query(X)[0],.6,1.5)
    pit=ss(fine,.006,.016)*ss(-mid,-.03,.03); spur=ss(-fine,.012,.03)*near; w=np.maximum(pit,spur)
    for _ in range(6): w=np.maximum(w*.98,S@w)
    Y=X.copy()
    for _ in range(45): Y=S@Y
    for _ in range(4): w=S@w
    return trimesh.Trimesh(X+(Y-X)*np.clip(w,0,1)[:,None],m.faces,process=False)
def dotooth(a):
    fdi,t=a; m=clean(trimesh.Trimesh(t['v'],t['f'],process=True),t['margin']); s=t['s']; T=fdi%10; up=np.array([0,s,0.])
    y=m.vertices[:,1]*s; my=np.median(t['margin'][:,1])*s; lowm=np.percentile(t['margin'][:,1]*s,10); top=y.max()
    fine,mid=curv(m,6),curv(m,40); vis=ss(y,lowm-1.2,lowm-.2)
    d=decimate(m.vertices,m.faces,NF[T],.05+.95*vis+ .8*np.clip(np.abs(fine)/.03,0,1)*vis)
    i=cKDTree(m.vertices).query(d.vertices)[1]; N=m.vertex_normals.copy(); S=smooth_op(m); 
    for _ in range(2): N=.5*N+.5*(S@N)
    N=N[i]; N/=np.linalg.norm(N,axis=1)[:,None]; yd=y[i]; u=(yd-lowm)/(top-lowm)
    base=lin({1:(240,233,219),2:(238,230,214),3:(237,226,205),4:(236,226,206),5:(236,226,206),6:(234,223,201),7:(233,221,198),8:(231,218,193)}[T])
    C=np.tile(base,(len(i),1)); C=mix(C,lin((214,187,142)),.85*(1-ss(u,-.12,.5)))
    if T<=3: C=mix(C,lin((208,214,215)),.38*ss(yd,top-(2.1 if T<3 else 1.1)+.35*noise(d.vertices,2.2,fdi),top-.1))
    else: C=mix(C,lin((247,241,228)),.45*ss(yd,top-2.2,top-.3)*ss(N@up,-.1,.6))
    occ=ss(N@up,.0,.45)*ss(u,.25,.5); g=ss(mid[i],.03,.16)*.7+ss(fine[i],.004,.02)*ss(mid[i],.0,.06)*.6
    if T>=4: C=mix(C,lin((160,118,76)),np.clip(g*occ,0,1)*.6)
    else: C=mix(C,lin((206,184,150)),np.clip(g,0,1)*.35)
    C*=1+.035*noise(d.vertices,.9,fdi+100)[:,None]; C[:,2]*=1+.03*noise(d.vertices,.5,fdi+300)
    return fdi,dict(v=np.asarray(d.vertices),f=np.asarray(d.faces),n=N,c=C)
def dogum(a):
    j,g,T,nf=a; s=-1 if j=='U' else 1; m=trimesh.Trimesh(g['v'],g['f'],process=True); mg=np.concatenate([T[i]['margin'] for i in T]); km=cKDTree(mg)
    dm=km.query(m.vertices)[0]; d=decimate(m.vertices,m.faces,nf,np.maximum(1-ss(dm,2.5,7),np.where((s<0)&(np.abs(m.vertices[:,0])<17)&(m.vertex_normals[:,1]<.1),.5,.1)))
    d=max(d.split(only_watertight=False),key=lambda k:len(k.faces))      # decimation can pinch off a crumb
    N=m.vertex_normals.copy(); S=smooth_op(m)
    for _ in range(4): N=.4*N+.6*(S@N)
    i=cKDTree(m.vertices).query(d.vertices)[1]; N=N[i]; N/=np.linalg.norm(N,axis=1)[:,None]; P=np.asarray(d.vertices)
    dmm,im=km.query(P); my=cKDTree(mg[:,[0,2]]).query(P[:,[0,2]],k=12)[1]; ap=-(P[:,1]-mg[my,1].mean(1))*s
    S2=smooth_op(trimesh.Trimesh(P,d.faces,process=False)); smo=lambda q,k:q if k==0 else smo(S2@q,k-1)
    ap=smo(ap,40); pal=smo(ss(-(N[:,0]*np.sign(P[:,0])*np.clip(np.abs(P[:,0])/8,0,1)+N[:,2]*np.clip((P[:,2]-5)/8,0,1)),.05,.5),12)
    C=np.tile(lin((231,154,146)),(len(P),1)); C=mix(C,lin((201,98,96)),.5*ss(ap,3.5,10)*(1-pal)); C=mix(C,lin((230,163,152)),.7*pal)
    C=mix(C,lin((219,122,117)),.55*(1-ss(dmm,.25,1.5)))
    C*=1+.075*noise(P,.8,7 if j=='U' else 8)[:,None]*np.array([.6,1,1.])+.04*noise(P,2.6,9)[:,None]
    return j,dict(v=P,f=np.asarray(d.faces),n=N,c=C)
def bake(a):
    kind,k,t,scene,bare=a; m=trimesh.Trimesh(*scene,process=False); A=ao(t['v'],t['n'],m); C=t['c']; X=trimesh.Trimesh(t['v'],t['f'],process=False); S=smooth_op(X); sm=lambda q:.5*q+.5*(S@q)
    if kind=='gum':
        B=ao(t['v'],t['n'],trimesh.Trimesh(*bare,process=False)); d,_=cKDTree(k[1]).query(t['v']); so=ss(-A,-.30,-.08)*(d<.9); so=sm(so); C=mix(C,lin((150,52,52)),.8*so); A=A*(1-so)+B*so
    A=sm(A); e=np.array([.62,.95,.98]) if kind=='gum' else np.array([.5,.66,.84]); A=np.clip(A*1.08,0,1)
    C=np.clip(C*np.clip(A[:,None],.02,1)**e,0,1); return kind,k if kind=='tooth' else k[0],{**t,'c':C,'n':t['n']}
def glb(M,path):
    js=dict(asset=dict(version='2.0',generator='toothly tools/teeth-model',copyright='Derived from "Serial 3D Dental Models" (Abdi, Nouri; doi:10.17632/bpnmf2vhsk.1), CC BY 4.0, modified'),scene=0,scenes=[dict(nodes=[0,1])],
        materials=[dict(name='enamel',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.3)),dict(name='gingiva',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.45))],nodes=[],meshes=[],accessors=[],bufferViews=[])
    U=[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28]; L=[48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]; blob=b''
    names=[f'tooth_{i}' for i in U]+['gum_upper']+[f'tooth_{i}' for i in L]+['gum_lower']
    js['nodes']=[dict(name='upper',children=list(range(2,19))),dict(name='lower',children=list(range(19,36)))]
    def acc(arr,ct,ty,target,norm=False,mm=False):
        nonlocal blob; b=arr.tobytes(); js['bufferViews'].append(dict(buffer=0,byteOffset=len(blob),byteLength=len(b),target=target)); blob+=b+b'\0'*(-len(b)%4)
        o=dict(bufferView=len(js['bufferViews'])-1,componentType=ct,count=len(arr),type=ty); norm and o.update(normalized=True); mm and o.update(min=arr.min(0).tolist(),max=arr.max(0).tolist()); js['accessors'].append(o); return len(js['accessors'])-1
    for nm in names:
        t=M[nm]; o=np.round(t['o'],4); v=(t['v']-o).astype('<f4'); c=np.c_[np.round(t['c']*255),np.full(len(v),255)].astype(np.uint8)
        at=dict(POSITION=acc(v,5126,'VEC3',34962,mm=True),NORMAL=acc(t['n'].astype('<f4'),5126,'VEC3',34962),COLOR_0=acc(c,5121,'VEC4',34962,True)); ix=acc(t['f'].reshape(-1).astype('<u2'),5123,'SCALAR',34963)
        js['meshes'].append(dict(name=nm,primitives=[dict(attributes=at,indices=ix,material=int('gum' in nm))])); js['nodes'].append(dict(name=nm,mesh=len(js['meshes'])-1,translation=o.tolist()))
    js['buffers']=[dict(byteLength=len(blob))]; J=json.dumps(js,separators=(',',':')).encode(); J+=b' '*(-len(J)%4)
    d=struct.pack('<III',0x46546C67,2,28+len(J)+len(blob))+struct.pack('<II',len(J),0x4E4F534A)+J+struct.pack('<II',len(blob),0x004E4942)+blob
    open(path+'.tmp','wb').write(d); os.replace(path+'.tmp',path); print(path,round(len(d)/1e6,2),'MB',sum(len(M[n]['f']) for n in names),'tris')
if __name__=='__main__':
    D=pickle.load(open('model_raw.pkl','rb')); T=D['teeth']
    # occlusal plane to y = 0, dental midline to x = 0
    u=np.mean([T[i]['crown'][:,1].min() for i in(14,15,16,17,24,25,26,27)]); l=np.mean([T[i]['crown'][:,1].max() for i in(34,35,36,37,44,45,46,47)])
    xm=(T[11]['crown'][:,0].max()+T[21]['crown'][:,0].min())/2; zz=np.concatenate([t['crown'][:,2] for t in T.values()]); sh=-np.array([xm,(u+l)/2,(zz.min()+zz.max())/2]); print('shift',sh.round(2),'cusp overlap',round(l-u,2))
    c=lambda i:T[i]['crown'].mean(0)+sh; q=np.mean([(c(a)+c(b))/2 for a,b in((16,26),(17,27),(46,36),(47,37))],0); fr=(c(11)+c(21)+c(41)+c(31))/4
    a=np.arctan2(fr[0]-q[0],fr[2]-q[2]); Y=np.array([[np.cos(a),0,-np.sin(a)],[0,1,0],[np.sin(a),0,np.cos(a)]]); print('yaw deg',np.degrees(a).round(2)); xf=lambda p:(p+sh)@Y.T
    for t in T.values():
        for k in('v','crown','margin'): t[k]=xf(t[k])
    for k in('gum_upper','gum_lower'): D[k]['v']=xf(D[k]['v'])
    dx=-(T[11]['crown'][:,0].max()+T[21]['crown'][:,0].min())/2
    for t in [*T.values(),D['gum_upper'],D['gum_lower']]:
        for k in('v','crown','margin'):
            if k in t: t[k]=t[k]+[dx,0,0]
    sel=lambda j:{i:t for i,t in T.items() if (i<30)==(j=='U')}
    with ProcessPoolExecutor(6) as ex:
        g=ex.map(dogum,[('U',D['gum_upper'],sel('U'),44000),('L',D['gum_lower'],sel('L'),31500)]); tt=dict(ex.map(dotooth,T.items())); g=dict(g)
        cat=lambda L:(lambda m:(np.asarray(m.vertices),np.asarray(m.faces)))(trimesh.util.concatenate([trimesh.Trimesh(x['v'],x['f'],process=False) for x in L]))
        jobs=[]
        for j in 'UL':
            ids=list(sel(j)); sc=cat([tt[i] for i in ids]+[g[j]]); jobs.append(('gum',(j,np.concatenate([tt[i]['v'] for i in ids])),g[j],sc,(g[j]['v'],g[j]['f'])))
            jobs+=[('tooth',i,tt[i],sc,None) for i in ids]
        M={}
        for kind,k,t in ex.map(bake,jobs):
            if kind=='gum': t['o']=np.zeros(3); M['gum_upper' if k=='U' else 'gum_lower']=t
            else: cr=T[k]['crown']; t['o']=(cr.min(0)+cr.max(0))/2; M[f'tooth_{k}']=t
    for j,k in(('U','gum_upper'),('L','gum_lower')):      # no gum may cover a biting surface
        G=trimesh.Trimesh(M[k]['v'],M[k]['f'],process=False); s=-1. if j=='U' else 1.; sc=rs.EmbreeScene(); TriangleMesh(sc,G.triangles.astype(np.float32)); bad={}
        for i in sel(j):
            t=M[f'tooth_{i}']; c=T[i]['crown']; mid,ext=(c.min(0)+c.max(0))/2,np.ptp(c,axis=0); q=t['v'][(t['n'][:,1]*s>.3)&(np.abs(t['v']-mid)[:,[0,2]]<.36*ext[[0,2]]).all(1)&((t['v'][:,1]-mid[1])*s>-.1*ext[1])]
            h=sc.run((q-[0,s*.02,0]).astype(np.float32),np.tile(np.float32([0,s,0]),(len(q),1)))>=0
            if h.any(): bad[i]=int(h.sum())
        print(k,'covers biting surface of',bad or 'none')
    glb(M,OUT)
