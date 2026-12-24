"""Random-walker crown segmentation: seeds inside each crown + gum seeds, slow diffusion across concave creases."""
import sys
import numpy as np,trimesh,scipy.sparse as sp,colorsys
from scipy.sparse.linalg import cg
from concurrent.futures import ThreadPoolExecutor
from rt import shade
from PIL import Image
import seeds
def segment(m,S,s,name,half=None):
    """s=-1 upper (occlusal is -Y), +1 lower"""
    fc=m.triangles_center; occ=fc[:,1]*s
    vis=m.face_normals[:,1]*s
    ids=list(S); E=np.array([S[i] for i in ids]); 
    q=np.sqrt(((fc[:,None,0]-E[:,0])/E[:,2])**2+((fc[:,None,2]-E[:,1])/E[:,3])**2)
    seed=np.full(len(fc),-1); top=[]
    for k in range(len(ids)):
        near=q[:,k]<.9; H=np.percentile(occ[near&(vis>0.2)],98); top.append(H)
        seed[(q[:,k]<.72)&(vis>.0)&(occ>H-6)]=k
    top=np.array(top); nk=q.argmin(1); dep=top[nk]-occ
    gum=(seed<0)&((dep>E[nk,4]+2.0)|(q.min(1)>1.75))
    seed[gum]=len(ids)
    a=m.face_adjacency; ang=m.face_adjacency_angles*np.where(m.face_adjacency_convex,0.0,1.0)
    # crease strength averaged over a small neighbourhood so noise does not leak
    d=np.linalg.norm(fc[a[:,0]]-fc[a[:,1]],axis=1); L=np.linalg.norm(m.vertices[m.face_adjacency_edges[:,0]]-m.vertices[m.face_adjacency_edges[:,1]],axis=1)
    k=np.clip(ang,0,1.2)/np.maximum(d,.1)          # ~ concave curvature 1/mm
    ve=m.face_adjacency_edges; n=len(m.vertices); acc=np.bincount(ve.ravel(),np.repeat(k*L,2),n)/np.maximum(np.bincount(ve.ravel(),np.repeat(L,2),n),1e-9)
    k=.5*k+.5*acc[ve].mean(1)
    w=L/np.maximum(d,.03)*np.exp(-5.0*k)+1e-5
    N=len(fc); W=sp.coo_matrix((np.r_[w,w],(np.r_[a[:,0],a[:,1]],np.r_[a[:,1],a[:,0]])),(N,N)).tocsr()
    Lp=sp.diags(np.asarray(W.sum(1)).ravel()+1e-9)-W
    u=seed<0; A=Lp[u][:,u].tocsr(); B=-Lp[u][:,~u]; M=sp.diags(1/A.diagonal())
    P=np.zeros((N,len(ids)+1)); 
    for c in range(len(ids)+1): P[seed==c,c]=1
    def sol(c): return cg(A,B@(seed[~u]==c).astype(float),rtol=1e-4,maxiter=1500,M=M)[0]
    with ThreadPoolExecutor(6) as ex: P[u]=np.stack(list(ex.map(sol,range(len(ids)+1))),1)
    P=np.clip(P,0,1); P/=P.sum(1)[:,None]+1e-12
    lab=P.argmax(1)
    np.savez(f'seg_{name}.npz',P=P,lab=lab,ids=np.array(ids),seed=seed)
    pal=np.array([colorsys.hsv_to_rgb((i*.38)%1,.55,1) for i in range(len(ids))]+[(1,.75,.75)])
    F=m.copy(); F.unmerge_vertices(); vc=np.repeat(pal[lab],3,0); F.faces; 
    F=trimesh.Trimesh(m.triangles.reshape(-1,3),np.arange(3*N).reshape(-1,3),process=False); F._cache['vertex_normals']=m.vertex_normals[m.faces].reshape(-1,3)
    c=[0,0,0]; r=[1,0,0]
    if len(ids)<6: c=[-22,0,-8]; H=16
    else: H=31
    return np.hstack([shade(F,r,[0,0,1],[0,s,0],900,H,c,vc),shade(F,r,[0,1,0],[0,0,1],900,H,c,vc)]),np.hstack([shade(F,[0,0,1],[0,1,0],[-1,0,0],900,H,c,vc),shade(F,[0,0,1],[0,1,0],[1,0,0],900,H,c,vc)])
if __name__=='__main__':
    for name in sys.argv[1:]:
        m=trimesh.load(f'c{name}.ply',process=False); a,b=segment(m,getattr(seeds,f'S{name[:2]}{name[3]}'),-1 if name[3]=='U' else 1,name)
        Image.fromarray(np.vstack([a,b])).save(f'seg_{name}.png'); print(name)
