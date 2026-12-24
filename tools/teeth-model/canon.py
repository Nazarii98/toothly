"""Bring both jaws of a patient into the app frame: Y up, +Z anterior, patient's right at -X."""
import sys
import numpy as np,trimesh
from orient import orient
from rt import shade
from PIL import Image,ImageDraw
def canon(p):
    U=trimesh.load(f'../dl_mendeley/{p}_Upper.stl'); L=trimesh.load(f'../dl_mendeley/{p}_Lower.stl')
    au,nu,cu=orient(U); al,nl,cl=orient(L)
    y=nl-nu; y/=np.linalg.norm(y); z=au+al; z-=y*(z@y); z/=np.linalg.norm(z); x=np.cross(y,z)
    R=np.stack([x,y,z]); c=(cu+cl)/2
    for m in(U,L): m.vertices=(m.vertices-c)@R.T
    print(p,'angle occ',np.degrees(np.arccos(-nu@nl)),'ant',np.degrees(np.arccos(au@al)))
    return U,L
if __name__=='__main__':
    for p in('Patient14-2008','Patient04-1998'):
        U,L=canon(p); k=p[7:9]; U.export(f'c{k}_U.ply'); L.export(f'c{k}_L.ply')
        B=trimesh.util.concatenate([U,L]); o=[0,0,0]
        ims=[shade(B,[1,0,0],[0,1,0],[0,0,1],700,33,o),shade(B,[0,0,1],[0,1,0],[-1,0,0],700,33,o),shade(B,[0,0,-1],[0,1,0],[1,0,0],700,33,o)]
        Image.fromarray(np.hstack(ims)).save(f'bite{k}.png')
        for j,m,r,u,v in(('U',U,[1,0,0],[0,0,1],[0,-1,0]),('L',L,[1,0,0],[0,0,1],[0,1,0])):
            if j=='U': r=[1,0,0]
            # upper seen from below would mirror; keep x to the right and simply look along the ray
            im=Image.fromarray(shade(m,r,u,v,1200,35,o)); d=ImageDraw.Draw(im)
            for q in range(-35,36,5):
                s=(q+35)/70*1199; d.line([(s,0),(s,1199)],fill=(90,60,0) if q else (255,0,0)); d.line([(0,1199-s),(1199,1199-s)],fill=(90,60,0) if q else (255,0,0)); d.text((s+2,2),str(q),fill=(255,255,0)); d.text((2,1199-s),str(q),fill=(0,255,255))
            im.save(f'grid{k}_{j}.png')
