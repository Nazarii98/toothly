"""Spike/sliver check: local thickness (inward ray) of both gums, read back from the GLB."""
import sys,numpy as np,trimesh
from embreex import rtcore_scene as rs
from embreex.mesh_construction import TriangleMesh
S=trimesh.load(sys.argv[1])
for g in('gum_upper','gum_lower'):
    m=S.geometry[g]; m=trimesh.Trimesh(m.vertices,m.faces,process=False); sc=rs.EmbreeScene(); TriangleMesh(sc,m.triangles.astype(np.float32)); N=m.vertex_normals; c=m.vertices
    h=sc.run((c-N*.02).astype(np.float32),(-N).astype(np.float32),output=1); t=np.where(h['primID']>=0,h['tfar'],99); 
    print(g,'components',len(m.split(only_watertight=False)),'max y',round(c[:,1].max(),1),{f'<{k}mm':int((t<k).sum()) for k in(.3,.6,1.0)})
    b=c[t<.6]; print('  thin spots (5 mm cells):',[(k.tolist(),int(n)) for k,n in zip(*np.unique((b/5).round()*5,axis=0,return_counts=True)) if n>8])
    r=(c[:,0]>12)&(c[:,0]<17)&(c[:,2]<-25)&(c[:,1]>13); print('  vertices in reported spike area:',int(r.sum()))
