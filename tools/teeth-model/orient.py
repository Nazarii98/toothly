import numpy as np, trimesh, scipy.sparse as sp
def smooth_op(m):
    e=m.edges_unique; n=len(m.vertices); A=sp.coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(n,n)).tocsr()
    return sp.diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
def orient(m):
    """return right, ant, occ unit vectors + centre of tooth row"""
    S=smooth_op(m); N=m.vertex_normals.copy(); Q=N.copy()
    for _ in range(12): Q=S@Q
    r=np.linalg.norm(N-Q,axis=1)
    for _ in range(25): r=S@r
    V=m.vertices; k=r>np.quantile(r,.8); C=m.bounds.mean(0)
    w=k.copy()
    for _ in range(8):
        P=V[w]; c=P.mean(0); n=np.linalg.svd(P-c,full_matrices=False)[2][2]; d=(V-c)@n; w=k&(np.abs(d)<max(5,np.percentile(np.abs(d[w]),85)))
    if (m.vertices.mean(0)-c)@n>0: n=-n
    P=V[w]-c; ax=np.linalg.svd(P-np.outer(P@n,n),full_matrices=False)[2]
    # symmetry axis: in-plane dir minimising mirrored mismatch; anterior = apex side
    from scipy.spatial import cKDTree
    u=ax[0]-n*(ax[0]@n);u/=np.linalg.norm(u);v=np.cross(n,u); p2=np.c_[P@u,P@v][::7]; best=None
    for a in np.linspace(0,np.pi,60,endpoint=False):
        d=np.array([np.cos(a),np.sin(a)]); s=p2@d; off=(np.percentile(s,1)+np.percentile(s,99))/2; q=p2-2*np.outer(s-off,d)
        e=cKDTree(p2).query(q)[0].mean()
        if best is None or e<best[0]: best=(e,d)
    d=best[1]; right=d[0]*u+d[1]*v; ant=np.cross(n,right); t=P@ant; s=P@right; 
    wid=lambda z:np.ptp(np.percentile(s[z],[3,97]))
    if wid(t>np.percentile(t,90))>wid(t<np.percentile(t,10)): ant=-ant
    return ant,n,c
