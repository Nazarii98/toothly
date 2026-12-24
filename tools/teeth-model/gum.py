"""Stage 3: third-molar transplant, contact clean-up, gum solid with sockets (implicit modelling on a voxel grid)."""
import sys
import numpy as np,trimesh,pickle,seeds
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,distance_transform_edt
from skimage.measure import marching_cubes
from concurrent.futures import ProcessPoolExecutor
from teeth import poisson,samples,arch_rot,BLOB
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
H=.2
tm=lambda t:trimesh.Trimesh(t['v'],t['f'],process=False)
def sdist(m,Q,band=None):
    """signed point-to-plane distance to a dense watertight mesh (negative inside)"""
    k=cKDTree(m.vertices); d,i=k.query(Q,workers=4,**({'distance_upper_bound':band} if band else {})); o=np.full(len(Q),np.inf); g=np.isfinite(d)
    v=Q[g]-m.vertices[i[g]]; pl=(v*m.vertex_normals[i[g]]).sum(1); o[g]=np.where(d[g]<.35,pl,np.sign(pl)*d[g]); return o
def inside_grid(m,xs,ys,zs):
    """parity fill along Y columns"""
    s=rs.EmbreeScene(); TriangleMesh(s,m.triangles.astype(np.float32))
    X,Z=np.meshgrid(xs,zs,indexing='ij'); n=X.size; y=np.full(n,ys[0]-50.0); o0=np.c_[X.ravel()+1e-4,y,Z.ravel()+1.3e-4]
    out=np.zeros((n,len(ys)),np.int16); act=np.arange(n)
    for _ in range(60):
        o=o0[act].copy(); o[:,1]=y[act]; h=s.run(o.astype(np.float32),np.tile(np.float32([0,1,0]),(len(o),1)),output=1); ok=h['primID']>=0
        act=act[ok]; 
        if not len(act): break
        yh=y[act]+h['tfar'][ok]; j=np.clip(np.searchsorted(ys,yh),0,len(ys)); g=j<len(ys); np.add.at(out,(act[g],j[g]),1); y[act]=yh+2e-3
    return (np.cumsum(out,1)%2==1).reshape(len(xs),len(zs),len(ys)).transpose(0,2,1)
def field(m,G,shape,xs,ys,zs,band=2.5):
    ins=inside_grid(m,xs,ys,zs); e=distance_transform_edt(~ins)*H-distance_transform_edt(ins)*H; near=np.abs(e)<band*.6
    f=e.copy(); q=sdist(m,G[near.ravel()],band=3); g=np.isfinite(q); t=e[near]; t[g]=q[g]; f[near]=t; return f.astype(np.float32)
smax=lambda a,b,k:np.maximum(a,b)+np.maximum(k-np.abs(a-b),0)**2/(4*k)
smin=lambda a,b,k:-smax(-a,-b,k)
def place_m3(T):
    out={}; X={}
    for s_,(j,(a,b,c,src)) in zip((-1,1), {'U':(16,17,18,'04'),'L':(46,47,48,'04')}.items()):
        A,B,C=[T[('04',i)]['crown'].mean(0) for i in(a,b,c)]
        for side in(-1,1):
            q=(lambda i:i) if side<0 else (lambda i:i+10 if i<20 else i-10)
            fl=np.diag([1. if side<0 else -1.,1,1]); a2,b2=T[('14',q(a))]['crown'].mean(0),T[('14',q(b))]['crown'].mean(0)
            R=arch_rot(fl@(B-A),b2-a2)
            if side<0: R=R
            M=R@fl; dirn=M@(C-B); dirn/=np.linalg.norm(dirn)
            V=T[('04',c)]['v']; W=(V-C)@M.T; f=T[('04',c)]['f']; f=f if side<0 else f[:,::-1]
            m2=tm(T[('14',q(b))]); d=8.0
            cw=(T[('04',c)]['crown']-C)@M.T; k2=cKDTree(T[('14',q(b))]['crown']); d=14.0
            for _ in range(200):          # slide in from behind along the arch until the crowns just touch
                e=k2.query(cw+b2+dirn*d)[0].min()
                if e<.12: break
                d-=max(.5*(e-.1),.01)
            off=b2+dirn*d; c0=T[('04',c)]; tr=lambda p,o=off,M=M,C=C:(p-C)@M.T+o
            out[q(c)]=dict(v=tr(c0['v']),f=f,crown=tr(c0['crown']),margin=tr(c0['margin']),s=c0['s'],wt=True); X[q(c)]=(M,C,off); print('M3',q(c),'slide',round(d,2),off.round(1))
    return out,X
ORDER={'U':[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28],'L':[48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]}
def contacts(T,j):
    """share any overlap between neighbours half-half so every contact is a clean touch"""
    for it in range(6):
        w=0
        for a,b in zip(ORDER[j],ORDER[j][1:]):
            A,B=tm(T[a]),tm(T[b]); mv=[]
            for m,o in((A,B),(B,A)):
                V=m.vertices; near=np.where(((V>o.bounds[0]-.1)&(V<o.bounds[1]+.1)).all(1))[0]; d=np.zeros(len(V))
                if len(near):
                    i=near[o.contains(V[near])]; 
                    if len(i): d[i]=cKDTree(o.vertices).query(V[i])[0]+.02
                w=max(w,d.max()); it==5 and d.max()>.05 and print(a,b,'overlap',round(float(d.max()),2)); S=np.bincount(m.edges.ravel(),minlength=len(V)); 
                for _ in range(3): d=np.maximum(d,np.bincount(m.edges[:,0],d[m.edges[:,1]],len(V))/np.maximum(np.bincount(m.edges[:,0],minlength=len(V)),1))
                mv.append(d)
            n=B.vertices.mean(0)-A.vertices.mean(0); n[1]=0; n/=np.linalg.norm(n)
            T[a]['v']=T[a]['v']-n*mv[0][:,None]/2; T[b]['v']=T[b]['v']+n*mv[1][:,None]/2
        if w<.03: break
    print(j,'max residual overlap',round(float(w),3))
def ridge(m,lab,blob=False,zc=-23.2,tag=''):
    """crownless ridge; the cast is reflected about its sawn-off back so the solid is closed and the palate runs on"""
    import os; c_=f'ridge_{tag}.pkl'
    if os.path.exists(c_): return pickle.load(open(c_,'rb'))
    P,N=samples(m,lab,.22); vault=np.percentile(P[(np.abs(P[:,0])<8)&(P[:,2]<0)&(P[:,2]>-22)&(P[:,1]<24),1],99.5)
    if blob: q=np.linalg.norm(P-BLOB,axis=1)>1.6; P,N=P[q],N[q]
    if zc is not None: q=P[:,2]>zc; P,N=P[q],N[q]; F=np.array([1,1,-1.]); P,N=np.r_[P,P*F+[0,0,2*zc]],np.r_[N,N*F]
    g=poisson(P,N,depth=9,weight=2.0)
    if g.volume<0: g.invert()
    print('ridge closed',g.is_watertight,len(g.faces)); g=trimesh.Trimesh(g.vertices,g.faces,process=False); pickle.dump((g,vault),open(c_,'wb')); return g,vault
def gum(T,X,j):
    s=-1 if j=='U' else 1; m=trimesh.load(f'c14_{j}.ply',process=False); z=np.load(f'seg_14_{j}.npz'); lab=z['lab']==len(z['ids'])
    ids=ORDER[j]; allm=np.concatenate([T[i]['margin'] for i in ids]); g,vault=ridge(m,lab,j=='U',tag='14'+j)
    lo,hi=allm.min(0)-13,allm.max(0)+13
    lo[1],hi[1]=(allm[:,1].min()-4,20.5) if j=='U' else (allm[:,1].min()-10.5,allm[:,1].max()+5)
    xs,ys,zs=[np.arange(lo[k],hi[k],H) for k in range(3)]; sh=(len(xs),len(ys),len(zs)); G=np.stack(np.meshgrid(xs,ys,zs,indexing='ij'),-1).reshape(-1,3)
    R=field(g,G,sh,xs,ys,zs)
    # gum around each transplanted third molar comes with it; the two fields are cross-faded over the second molar
    m4=trimesh.load(f'c04_{j}.ply',process=False); z4=np.load(f'seg_04_{j}.npz'); r4,_=ridge(m4,z4['lab']==len(z4['ids']),zc=None,tag='04'+j)
    for q in((18,28) if j=='U' else (48,38)):
        M,C,off=X[q]; m2=T[q-1]['crown']; c3=T[q]['crown'].mean(0); g4=trimesh.Trimesh((r4.vertices-C)@M.T+off,r4.faces,process=False)
        if g4.volume<0: g4.invert()
        sx=(xs<-2) if q in(18,48) else (xs>2); sz=zs<-6; gx,gz=xs[sx],zs[sz]; g3=np.stack(np.meshgrid(gx,ys,gz,indexing='ij'),-1).reshape(-1,3)
        F4=field(g4,g3,(len(gx),len(ys),len(gz)),gx,ys,gz)
        ax=c3-m2.mean(0); ax[1]=0; ax/=np.linalg.norm(ax); lat=np.array([ax[2],0,-ax[0]]); e=(m2@ax).max(); t=(g3@ax-(e-8))/9; w=np.clip(t,0,1); w=w*w*(3-2*w)
        inw=(g3-c3)@lat*(1 if (np.array([0,0,0])-c3)@lat>0 else -1); w2=np.clip((inw-7.0)/5,0,1); w=w*(1-w2*w2*(3-2*w2)) if j=='U' else w
        w=w.reshape(F4.shape); ix=np.ix_(sx,np.ones(len(ys),bool),sz); R[ix]=R[ix]*(1-w)+F4*w
    R=np.where(np.abs(R)<6,gaussian_filter(R,.9),R)
    # sweep tube around the arch keeps a natural band of gum and rounds off its borders
    ctr=np.array([np.r_[np.median(T[i]['margin'][:,0]),np.median(T[i]['margin'][:,1]),np.median(T[i]['margin'][:,2])] for i in ids]); 
    e0=ctr[0]+(ctr[0]-ctr[1])*.35; e1=ctr[-1]+(ctr[-1]-ctr[-2])*.35; c=np.r_[[e0],ctr,[e1]]; u=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]
    U=np.linspace(0,u[-1],400); c=np.stack([gaussian_filter(np.interp(U,u,c[:,k]),8,mode='nearest') for k in range(3)],1)
    kd=cKDTree(c[:,[0,2]]); XZ=np.stack(np.meshgrid(xs,zs,indexing='ij'),-1).reshape(-1,2); dh,ih=kd.query(XZ); dh=dh.reshape(sh[0],1,sh[2]); cy=c[ih,1].reshape(dh.shape); dv=-(ys[None,:,None]-cy)*s   # + = apical
    ra,rh=(8.6,7.6) if j=='U' else (8.8,7.4)
    rh=np.interp(np.minimum(ih,399-ih).reshape(dh.shape),[0,40,85],[5.4 if j=='U' else 6.0,6.2,rh]); tube=((dh/rh)**4+(np.maximum(dv,0)/ra)**4+(np.maximum(-dv,0)/9)**4)**.25; tube=(tube-1)*8.0
    from matplotlib.path import Path as MP
    out=~MP(np.r_[[[c[0,0],-60]],c[:,[0,2]],[[c[-1,0],-60]]]).contains_points(XZ).reshape(dh.shape)
    w=np.clip((dv-3.5)/3.5,0,1); w=np.broadcast_to(w*w*(3-2*w)*out,sh)              # plaster bubbles and frenum stubs: calm the vestibule
    R=R*(1-w)+gaussian_filter(np.clip(R,-6,6),6)*w
    if j=='U':
        bz=np.clip((-19.5-zs[None,None,:])/3,0,1)*np.clip((17-np.abs(xs)[:,None,None])/4,0,1); bz=np.broadcast_to(bz,sh)      # fade the mirror crease
        R=R*(1-bz)+gaussian_filter(np.clip(R,-6,6),(5,5,9))*bz
        # palate plate: a height field, constant thickness above the scanned vault
        sol=R<0; first=np.where(sol.any(1),ys[np.argmax(sol,axis=1)],vault); first=gaussian_filter(np.minimum(first,vault+.5),2.5)[:,None,:]
        back=np.maximum(-27.5-.012*xs[:,None,None]**2,-30.2); zz=zs[None,None,:]
        slab=smax(np.where(out,dh,-dh)+4.0,np.broadcast_to(back-zz,dh.shape),1.5); slab=smax(np.broadcast_to(slab,sh),ys[None,:,None]-first-2.6,1.5); env=smin(tube,slab,3.0)
    else: env=tube
    f=smax(R-.2,env.astype(np.float32),2.2)
    foot=np.full(sh,np.inf,np.float32)
    for i in ids:
        t=tm(T[i]); lo_,hi_=t.bounds; sl=tuple(slice(max(0,int((lo_[k]-lo[k])/H)-6),int((hi_[k]-lo[k])/H)+7) for k in range(3)); sub=[xs[sl[0]],ys[sl[1]],zs[sl[2]]]; g3=np.stack(np.meshgrid(*sub,indexing='ij'),-1).reshape(-1,3); s3=tuple(map(len,sub))
        d=field(t,g3,s3,*sub); my=np.median(T[i]['margin'][:,1]); depth=-(sub[1][None,:,None]-my)*s
        tuck=np.interp(depth,[-.9,-.1] if i==37 else [-1.9,-.9],[-.3,.16]).astype(np.float32)      # tuck the lip under the tooth, but clear the biting surface
        sock=smax(d+tuck,(depth-3.6).astype(np.float32),2.4); f[sl]=smax(f[sl],-sock,.42); foot[sl]=np.minimum(foot[sl],d)
    v,fc,_,_=marching_cubes(f,0,spacing=(H,)*3); v=v+lo; o=trimesh.Trimesh(v,fc,process=True); o.merge_vertices(); 
    if o.volume<0: o.invert()
    o=max(o.split(only_watertight=False),key=lambda k:len(k.faces)); trimesh.smoothing.filter_taubin(o,lamb=.5,nu=.53,iterations=14)
    print(j,'gum',len(o.faces),o.is_watertight,o.bounds.round(1).tolist()); return dict(v=np.asarray(o.vertices),f=np.asarray(o.faces))
def job(a): T,X,j=a; T={i:T[i] for i in ORDER[j]}; contacts(T,j); return T,gum(T,X,j)
if __name__=='__main__':
    T0=pickle.load(open('teeth_raw.pkl','rb')); T={k[1]:t for k,t in T0.items() if k[0]=='14'}; m3,X=place_m3(T0); T.update(m3)
    U=trimesh.util.concatenate([tm(T[i]) for i in ORDER['U']])
    for i in ORDER['L']:
        d=sdist(U,T[i]['v'],band=1.5); d=d[np.isfinite(d)]; print(i,'occl gap',round(float(d.min()),2) if len(d) else None,end='; ')
    print()
    with ProcessPoolExecutor(2) as ex: (tu,gu),(tl,gl)=ex.map(job,[(T,X,'U'),(T,X,'L')]); T={**tu,**tl}
    pickle.dump(dict(teeth=T,gum_upper=gu,gum_lower=gl),open('model_raw.pkl','wb'))
