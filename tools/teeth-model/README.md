# Teeth model

Builds `assets/models/teeth.glb` from two real dental casts. Source, licence and changes: `assets/models/LICENSE.md`.

```sh
python3.13 -m venv /tmp/teeth/venv
/tmp/teeth/venv/bin/pip install numpy scipy trimesh pillow scikit-image embreex rtree networkx matplotlib pymeshlab
tools/teeth-model/build.sh /tmp/teeth /tmp/teeth/venv/bin/python
```

| Step               | What it does                                                                                                                                                                                                                                          |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fetch.py`         | downloads four STL scans, checks licence field and SHA-256                                                                                                                                                                                            |
| `canon.py`         | puts both jaws in the app frame (Y up, +Z front, patient's right at -X)                                                                                                                                                                               |
| `seg.py`           | separates crowns from gum along the concave creases; hand-placed seeds in `seeds.py`                                                                                                                                                                  |
| `teeth.py`         | closes every crown into a solid with a short hidden root                                                                                                                                                                                              |
| `gum.py`           | adds the third molars, removes overlaps, builds the gums with sockets                                                                                                                                                                                 |
| `finish.py`        | reduces triangles, bakes colour and ambient occlusion, writes the GLB                                                                                                                                                                                 |
| `render.py`        | preview renders, needs `pip install bpy`: `render.py model.glb out-folder`                                                                                                                                                                            |
| `validate.mjs`     | contract check: `node tools/teeth-model/validate.mjs`                                                                                                                                                                                                 |
| `check_gums.py`    | looks for spikes and slivers in the gums                                                                                                                                                                                                              |
| `chart2d.py`       | draws the 2D chart from the finished model: `chart2d.py assets/models/teeth.glb src/components/chart2d/shapes.ts` (also needs `pip install shapely`), then run prettier on the result                                                                 |
| `chart2d_child.py` | milk teeth and children's arches for the 2D chart: `chart2d_child.py assets/models/teeth.glb src/components/chart2d/childShapes.ts`, then prettier; run it again whenever `shapes.ts` was rebuilt, because it relies on the places of the adult teeth |

`childShapes.ts` holds the 20 milk crowns, and for rows that end at place 5, 6, 7 or 8 the arch, the gum and the room each pair of neighbours takes. `chartModel.ts` puts any mixture of teeth together from that. Sizes, arches and the scale of each row are constants at the top of the script.
