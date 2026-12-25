"""Draws the 2D chart from teeth.glb: chart2d.py model.glb out.ts

Every crown is seen from its chewing side. The script writes its outline, the
grooves, the raised parts and the place for its number as SVG paths on a canvas
100 units wide.
"""

import sys

import numpy as np
import trimesh
from scipy import ndimage as ndi
from shapely import affinity
from shapely.geometry import LineString, Polygon
from shapely.ops import unary_union
from skimage import measure, morphology

STEP = 0.1  # mm per pixel of the height maps
TILT = np.radians(16)  # shows a little of the front teeth's inner side
WIDTH, HEIGHT = 100.0, 150.0
SIDE_MARGIN = 10.5  # for the numbers
TOP_MARGIN = 8.8
JAW_GAP = 5.0
GUM = 1.7  # mm around the crowns, little as in the 3D model
GUM_BACK = {"upper": 0.6, "lower": 2.2}  # mm more behind the wisdom teeth
# The 3D chart is seen in perspective, which makes the arches wider, the front
# most of all: how much at the front teeth and at the wisdom teeth.
WIDEN_FRONT, WIDEN_BACK = 1.14, 1.05
NUMBER_GAP = 6.0  # units from the crown's edge to the middle of its number

UPPER = [f"1{i}" for i in range(8, 0, -1)] + [f"2{i}" for i in range(1, 9)]
LOWER = [f"4{i}" for i in range(8, 0, -1)] + [f"3{i}" for i in range(1, 9)]


def load(path):
    scene = trimesh.load(path)
    meshes = {}
    for node in scene.graph.nodes_geometry:
        matrix, name = scene.graph[node]
        mesh = scene.geometry[name].copy()
        mesh.apply_transform(matrix)
        meshes[node] = mesh
    return meshes


def to_view(mesh, upper):
    """x to the viewer's right, y down the screen, z towards the viewer."""
    x, y, z = mesh.vertices.T
    if upper:
        down, near = -z, -y
    else:
        down, near = z, y
    c, s = np.cos(TILT), np.sin(TILT)
    # Both jaws turn like an open book: the front teeth lean away.
    sign = 1 if upper else -1
    points = np.column_stack([x, c * down + sign * s * near, c * near - sign * s * down])
    return trimesh.Trimesh(points, mesh.faces, process=False)


def widen(meshes, upper):
    """Stretches a jaw sideways in place, the front more than the back."""
    points = np.vstack([m.vertices for m in meshes])
    middle = (points[:, 0].min() + points[:, 0].max()) / 2
    top, bottom = points[:, 1].min(), points[:, 1].max()
    for mesh in meshes:
        vertices = mesh.vertices.copy()
        share = (vertices[:, 1] - top) / (bottom - top)  # 0 at the top
        back = share if upper else 1 - share
        factor = WIDEN_FRONT + (WIDEN_BACK - WIDEN_FRONT) * back
        vertices[:, 0] = middle + (vertices[:, 0] - middle) * factor
        mesh.vertices = vertices


def height_map(mesh):
    lo, hi = mesh.bounds
    pad = 1.0
    xs = np.arange(lo[0] - pad, hi[0] + pad, STEP)
    ys = np.arange(lo[1] - pad, hi[1] + pad, STEP)
    gx, gy = np.meshgrid(xs, ys)
    origins = np.column_stack([gx.ravel(), gy.ravel(), np.full(gx.size, hi[2] + 5)])
    rays = np.tile([0.0, 0.0, -1.0], (len(origins), 1))
    hits, ray, _ = mesh.ray.intersects_location(origins, rays, multiple_hits=False)
    height = np.full(gx.size, np.nan)
    height[ray] = hits[:, 2]
    return height.reshape(gx.shape), xs[0], ys[0]


def polygons(field, level, x0, y0, min_area):
    found = []
    for line in measure.find_contours(np.pad(field, 1), level):
        if len(line) < 8:
            continue
        shape = Polygon(np.column_stack([line[:, 1] - 1, line[:, 0] - 1]) * STEP + [x0, y0])
        shape = shape.buffer(0)
        for part in getattr(shape, "geoms", [shape]):
            if part.area >= min_area:
                found.append(part)
    return found


def blur_inside(height, mask, sigma):
    """Gaussian blur that ignores everything outside the crown."""
    weight = ndi.gaussian_filter(mask.astype(float), sigma)
    values = ndi.gaussian_filter(np.where(mask, height, 0.0), sigma)
    return values / np.maximum(weight, 1e-6)


def draw_tooth(mesh, front):
    height, x0, y0 = height_map(mesh)
    mask = ndi.binary_fill_holes(np.isfinite(height))
    soft = ndi.gaussian_filter(mask.astype(float), 0.35 / STEP)
    outline = max(polygons(soft, 0.5, x0, y0, 1), key=lambda p: p.area)

    filled = np.where(np.isfinite(height), height, np.nanmin(height))
    depth = ndi.distance_transform_edt(mask) * STEP
    fine = blur_inside(filled, mask, 0.16 / STEP)
    wide = blur_inside(filled, mask, 0.95 / STEP)
    relief = np.where(mask, fine - wide, 0.0)
    # Near the edge the crown falls away, which is no groove.
    inner = np.clip((depth - 0.9) / 0.7, 0, 1)
    pits = [] if front else polygons(ndi.gaussian_filter(-relief * inner, 1), 0.1, x0, y0, 0.35)
    # The deepest lines of the pits, all of the same width, as if engraved.
    close = blur_inside(filled, mask, 0.7 / STEP)
    valley = ndi.gaussian_filter(np.where(mask, close - fine, 0.0) * inner, 2) > 0.07
    valley = morphology.remove_small_objects(valley, max_size=120)
    lines = ndi.gaussian_filter(morphology.skeletonize(valley).astype(float), 1.7)
    grooves = [] if front else polygons(lines, 0.11, x0, y0, 0.3)
    raised = polygons(ndi.gaussian_filter(relief * inner, 2), 0.13 if front else 0.12, x0, y0, 0.8)
    return outline, pits, grooves, raised


def resample(ring, spacing):
    line = LineString(ring.coords)
    count = max(6, int(round(line.length / spacing)))
    return np.array([line.interpolate(i / count, normalized=True).coords[0] for i in range(count)])


def smooth_path(points):
    """Closed Catmull-Rom spline as cubic curves."""
    fmt = lambda p: f"{p[0]:.2f} {p[1]:.2f}"
    count = len(points)
    path = "M" + fmt(points[0])
    for i in range(count):
        a, b, c, d = (points[(i + k) % count] for k in (-1, 0, 1, 2))
        path += f"C{fmt(b + (c - a) / 6)} {fmt(c - (d - b) / 6)} {fmt(c)}"
    return path + "Z"


def largest(shape):
    return max(getattr(shape, "geoms", [shape]), key=lambda p: p.area)


def shape_path(shape, spacing):
    return smooth_path(resample(largest(shape).exterior, spacing))


def closing(shape, radius):
    return shape.buffer(radius).buffer(-radius)


def rounded(shape, radius):
    return shape.buffer(-radius).buffer(2 * radius).buffer(-radius)


def outward_directions(ids, centers):
    """Square to the row of teeth, as in the 3D chart."""
    result = {}
    middle = np.mean(centers, axis=0)
    for i, tooth in enumerate(ids):
        row = centers[min(i + 1, len(ids) - 1)] - centers[max(i - 1, 0)]
        normal = np.array([row[1], -row[0]]) / np.hypot(*row)
        if normal @ (centers[i] - middle) < 0:
            normal = -normal
        result[tooth] = normal
    return result


def reach(shape, center, direction):
    ray = LineString([center, center + direction * 50])
    return shape.intersection(ray).length


def gum_shapes(outlines, upper, back, throat=(16, 7.5)):
    """Gum around the crowns, in order from left to right, and the palate."""
    crowns = unary_union(outlines)
    ends = [affinity.translate(outlines[i], 0, back if upper else -back) for i in (0, -1)]
    gum = rounded(closing(unary_union([crowns, *ends]).buffer(GUM), 8), 3)
    vault = None
    if upper:
        # The palate fills the arch down to a shallow curve at the back.
        left, right = outlines[0].bounds, outlines[-1].bounds
        low = min(left[3], right[3]) + 1
        middle = (left[0] + right[2]) / 2
        circle = Polygon([(middle + np.cos(a), low + 0.5 + np.sin(a)) for a in np.linspace(0, 6.28, 60)])
        behind = Polygon([(-99, low), (99, low), (99, 99), (-99, 99)])
        gum = rounded(unary_union([gum, gum.convex_hull.difference(behind)]).difference(affinity.scale(circle, *throat)), 2.5)
        vault = largest(rounded(gum.difference(closing(crowns.buffer(GUM + 0.4), 3)), 3))
    gum = largest(gum)
    return (gum if not upper else Polygon(gum.exterior)), vault


def gum_paths(gum, place):
    """Smaller and smaller copies, which make the surface look round."""
    return [shape_path(place(rounded(gum.buffer(-d), 1)), 3) for d in (0, 0.8, 1.7)]


def palate_paths(vault, place, size=1.0):
    return [shape_path(place(vault.buffer(-d * size)), 3) for d in (0, 2.5, 6, 10)]


def draw_adult(source):
    """Both jaws in mm, and how each is placed on the canvas: scale, dx, dy."""
    meshes = load(source)
    jaws = []
    for ids, upper in ((UPPER, True), (LOWER, False)):
        views = {i: to_view(meshes[f"tooth_{i}"], upper) for i in ids}
        widen(list(views.values()), upper)
        teeth = {i: draw_tooth(views[i], int(i[1]) <= 3) for i in ids}
        gum, vault = gum_shapes([teeth[i][0] for i in ids], upper, GUM_BACK["upper" if upper else "lower"])
        jaws.append((ids, teeth, gum, vault))

    sizes = [(g.bounds[2] - g.bounds[0], g.bounds[3] - g.bounds[1]) for _, _, g, _ in jaws]
    scale = min(
        (WIDTH - 2 * SIDE_MARGIN) / max(w for w, _ in sizes),
        (HEIGHT - 2 * TOP_MARGIN - JAW_GAP) / sum(h for _, h in sizes),
    )
    heights = [h * scale for _, h in sizes]
    gap = HEIGHT - 2 * TOP_MARGIN - sum(heights)
    print(f"scale {scale:.3f}, jaws {heights[0]:.1f} + {heights[1]:.1f}, gap {gap:.1f}")
    places, top = [], TOP_MARGIN
    for (_, _, gum, _), tall in zip(jaws, heights):
        bounds = gum.bounds
        places.append((scale, WIDTH / 2 - (bounds[0] + bounds[2]) / 2 * scale, top - bounds[1] * scale))
        top += tall + gap
    return jaws, places


def main(source, target):
    jaws, places = draw_adult(source)
    out = [
        "// Generated by tools/teeth-model/chart2d.py from assets/models/teeth.glb.",
        'import type { ToothId } from "../../types";',
        "",
        "/** Size of the canvas all coordinates below refer to. */",
        f"export const CHART_WIDTH = {WIDTH:g};",
        f"export const CHART_HEIGHT = {HEIGHT:g};",
        "",
        "export interface ToothShape {",
        "  id: ToothId;",
        "  outline: string;",
        "  /** Soft shade of the hollows, and the lines engraved in them. */",
        "  pits: string;",
        "  grooves: string;",
        "  raised: string;",
        "  /** Left, top, width and height of the crown. */",
        "  box: [number, number, number, number];",
        "  center: [number, number];",
        "  /** Unit vector from the crown to its number. */",
        "  outward: [number, number];",
        "  /** Distance from the centre to the crown's edge along `outward`. */",
        "  reach: number;",
        "  /** Middle of the number. */",
        "  number: [number, number];",
        "}",
        "",
    ]
    rows, gums = [], {}
    for (ids, teeth, gum, vault), (scale, dx, dy) in zip(jaws, places):
        place = lambda g: affinity.affine_transform(g, [scale, 0, 0, scale, dx, dy])
        gums["lower" if vault is None else "upper"] = gum_paths(gum, place)
        if vault is not None:
            gums["palate"] = palate_paths(vault, place)
        placed = {i: tuple(place(x) if k == 0 else [place(p) for p in x] for k, x in enumerate(t)) for i, t in teeth.items()}
        centers = [np.array(placed[i][0].centroid.coords[0]) for i in ids]
        outward = outward_directions(ids, centers)
        for i, center in zip(ids, centers):
            outline, pits, grooves, raised = placed[i]
            direction = outward[i]
            edge = reach(outline, center, direction)
            number = center + direction * (edge + NUMBER_GAP)
            b = outline.bounds
            pair = lambda v: f"[{v[0]:.2f}, {v[1]:.2f}]"
            rows.append(
                "  {\n"
                f'    id: "{i}",\n'
                f'    outline: "{shape_path(outline, 1.5)}",\n'
                f'    pits: "{"".join(shape_path(g, 0.8) for g in pits)}",\n'
                f'    grooves: "{"".join(shape_path(g, 0.55) for g in grooves)}",\n'
                f'    raised: "{"".join(shape_path(g, 0.9) for g in raised)}",\n'
                f"    box: [{b[0]:.2f}, {b[1]:.2f}, {b[2] - b[0]:.2f}, {b[3] - b[1]:.2f}],\n"
                f"    center: {pair(center)},\n"
                f"    outward: {pair(direction)},\n"
                f"    reach: {edge:.2f},\n"
                f"    number: {pair(number)},\n"
                "  },"
            )
    out.append("/** Outlines from the edge inwards. */")
    out.append("export const GUMS = {")
    for name, paths in gums.items():
        out.append(f"  {name}: [" + ", ".join(f'"{p}"' for p in paths) + "],")
    out += ["};", "", "export const TOOTH_SHAPES: ToothShape[] = [", *rows, "];", ""]
    with open(target, "w") as file:
        file.write("\n".join(out))


if __name__ == "__main__":
    main(*sys.argv[1:3])
