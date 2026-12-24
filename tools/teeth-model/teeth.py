"""Stage 2: closed tooth solids (scanned crown + synthetic root) in the app frame, third molars transplanted from patient 04."""
import sys
import numpy as np,trimesh,pymeshlab,seeds,pickle
from scipy.spatial import cKDTree
from concurrent.futures import ProcessPoolExecutor
BLOB=np.array([25.2,3.3,-9.2])
def poisson(P,N,depth=8,weight=4.0,scale=1.1):
    ms=pymeshlab.MeshSet(verbose=False); ms.add_mesh(pymeshlab.Mesh(P,v_normals_matrix=N))
    ms.generate_surface_reconstruction_screened_poisson(depth=depth,pointweight=weight,samplespernode=1.0,threads=1,scale=scale)
    m=ms.current_mesh(); m=trimesh.Trimesh(m.vertex_matrix(),m.face_matrix(),process=True)
    c=m.split(only_watertight=False); return max(c,key=lambda k:len(k.faces)) if len(c)>1 else m
def vprob(m,P):
    A=np.zeros((len(m.vertices),P.shape[1])); w=m.area_faces
    for k in range(3): 
        for c in range(P.shape[1]): A[:,c]+=np.bincount(m.faces[:,k],P[:,c]*w,len(m.vertices))
    return A/np.maximum(A.sum(1),1e-12)[:,None]
def samples(m,mask,step):
    s=m.submesh([np.where(mask)[0]],append=True,repair=False) if mask is not None else m
    n=int(s.area/step**2*1.6); np.random.seed(1); p,f=trimesh.sample.sample_surface(s,n)[:2]
    b=trimesh.triangles.points_to_barycentric(s.triangles[f],p); vn=m.vertex_normals
    # normals must come from the full mesh, not from the cut-out patch
    fi=np.where(mask)[0][f] if mask is not None else f
    nn=(vn[m.faces[fi]]*b[...,None]).sum(1); return p,nn/np.linalg.norm(nn,axis=1)[:,None]
def tooth(a):
    name,fdi=a; s=-1 if name[3]=='U' else 1
    m=trimesh.load(f'c{name}.ply',process=False); z=np.load(f'seg_{name}.npz'); ids=list(z['ids']); k=ids.index(fdi)
    lab=z['lab']==k
    comp=trimesh.graph.connected_components(m.face_adjacency[lab[m.face_adjacency].all(1)],nodes=np.where(lab)[0]); lab=np.zeros(len(lab),bool); lab[max(comp,key=len)]=True
    e=m.face_adjacency[(lab[m.face_adjacency]).sum(1)==1]; bp=m.triangles_center[e].mean(1)
    fc=m.triangles_center; d=cKDTree(bp).query(fc)[0]
    P,N=samples(m,lab&(d>.22),.14)
    if name=='14_U':          # plaster bubble on the buccal margin of 26
        q=np.linalg.norm(P-BLOB,axis=1)>1.5; P,N=P[q],N[q]
    T=int(fdi)%10; up=np.array([0,s,0.])
    # long axis: jaw vertical tilted a little toward the crown's own axis
    c=P.mean(0); occ=P@up; R=P-c
    inw=np.array([0,0,-4.])-c; inw[1]=0; inw/=np.linalg.norm(inw); ap=-up+inw*({1:.42,2:.42,3:.35}.get(T,.12) if s<0 else {1:.2,2:.2,3:.15}.get(T,0.05)); ap/=np.linalg.norm(ap)
    e1=np.array([1.,0,0])-ap*ap[0]; e1/=np.linalg.norm(e1); e2=np.cross(ap,e1)
    ctr=(np.percentile(P,2,axis=0)+np.percentile(P,98,axis=0))/2; Mg=bp; ctr=np.where(np.abs(up)>0,ctr,.5*ctr+.5*Mg.mean(0))
    dep=lambda X:(X-ctr)@ap
    x,y=(bp-ctr)@e1,(bp-ctr)@e2; th=np.arctan2(y,x); r=np.hypot(x,y); hd=dep(bp)
    Dc=np.percentile(hd,80)            # cervical level ~ buccal/lingual margin depth
    TH=np.linspace(-np.pi,np.pi,96,endpoint=False); rc=np.zeros(96); 
    for i,t in enumerate(TH):
        q=np.abs((th-t+np.pi)%(2*np.pi)-np.pi)<.16; 
        if q.any():
            deep=np.median(hd[q]); shr=.95-.045*max(0,Dc-deep)    # contacts sit higher and wider than the neck
            rc[i]=np.median(r[q])*max(shr,.72)
        else: rc[i]=np.nan
    ok=~np.isnan(rc); rc=np.interp(TH,np.r_[TH[ok]-2*np.pi,TH[ok],TH[ok]+2*np.pi],np.tile(rc[ok],3))
    F=np.fft.rfft(rc); F[5:]=0; rc=np.fft.irfft(F,96)
    L=3.0; D0=np.percentile(hd,97)+.5
    RP=[];RN=[]
    E=np.cos(TH)[:,None]*e1+np.sin(TH)[:,None]*e2; cap=1.5     # short stub: straight wall, then a domed end
    for z_ in np.linspace(0,L-cap,8): k_=1-.06*z_; RP.append(ctr+ap*(D0+z_)+E*(rc*k_)[:,None]); RN.append(E*.99+ap*.1)
    for ph in np.linspace(0,np.pi/2,34)[1:]:
        RP.append(ctr+ap*(D0+L-cap+cap*np.sin(ph))+E*(rc*k_*np.cos(ph))[:,None]); n_=E*np.cos(ph)/rc.mean()+ap*np.sin(ph)/cap; RN.append(n_/np.linalg.norm(n_,axis=1)[:,None])
    RP,RN=np.concatenate(RP),np.concatenate(RN)
    t=poisson(np.r_[P,RP],np.r_[N,RN],scale=1.7); 
    if t.volume<0: t.invert()
    trimesh.smoothing.filter_taubin(t,lamb=.5,nu=.53,iterations=4)
    dcr=cKDTree(P).query(t.vertices)[0]
    return fdi,dict(v=np.asarray(t.vertices),f=np.asarray(t.faces),crown=P,margin=bp,s=s,Dc=float((ctr+ap*Dc)@up),wt=bool(t.is_watertight))
def arch_rot(a,b):   # yaw taking direction a to b in xz
    f=lambda v:np.arctan2(v[0],v[2]); t=f(b)-f(a); return np.array([[np.cos(t),0,np.sin(t)],[0,1,0],[-np.sin(t),0,np.cos(t)]])
if __name__=='__main__':
    jobs=[('14_U',i) for i in seeds.S14U]+[('14_L',i) for i in seeds.S14L]+[('04_U',i) for i in(18,17,16)]+[('04_L',i) for i in(48,47,46)]
    with ProcessPoolExecutor(5) as ex: res=list(ex.map(tooth,jobs))
    T={(j[0][:2],r[0]):r[1] for j,r in zip(jobs,res)}
    for k,t in T.items(): print(k,t['v'].shape,t['wt'],np.ptp(t['crown'],axis=0).round(1))
    pickle.dump(T,open('teeth_raw.pkl','wb'))
