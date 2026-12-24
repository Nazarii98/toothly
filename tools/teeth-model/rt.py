import numpy as np, trimesh
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
def shade(m, right, up, view, res=360, half=36, center=None, vc=None):
    """orthographic headlight render; view = direction from object to camera"""
    R,U,V=[np.asarray(a,float)/np.linalg.norm(a) for a in(right,up,view)]
    c=m.bounds.mean(0) if center is None else np.asarray(center,float)
    s=rs.EmbreeScene(); TriangleMesh(s,m.triangles.astype(np.float32))
    g=np.linspace(-half,half,res); X,Y=np.meshgrid(g,-g)
    o=c+X.ravel()[:,None]*R+Y.ravel()[:,None]*U+V*150
    d=np.repeat(-V[None],len(o),0)
    h=s.run(o.astype(np.float32),d.astype(np.float32),output=1)
    t=h['primID']; img=np.full((res*res,3),0.12); ok=t>=0
    u,v=h['u'][ok],h['v'][ok]; f=m.faces[t[ok]]; w=np.stack([1-u-v,u,v],1)
    n=(m.vertex_normals[f]*w[...,None]).sum(1); n/=np.linalg.norm(n,axis=1)[:,None]+1e-9
    L=V+0.5*U-0.5*R; L/=np.linalg.norm(L)
    k=0.15+0.65*np.clip(np.abs(n@V),0,1)**1.5+0.3*np.clip(n@L,0,1)
    col=np.array([1,1,1.]) if vc is None else (vc[f]*w[...,None]).sum(1)
    img[ok]=np.clip(k[:,None]*col,0,1)
    return (img.reshape(res,res,3)*255).astype(np.uint8)
