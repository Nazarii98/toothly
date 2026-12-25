"""Milk teeth and children's arches for the 2D chart: chart2d_child.py model.glb out.ts

Milk crowns are permanent ones scaled to typical sizes and made rounder. The
app sets any mixture of teeth along an arch itself (childChart.ts); this script
measures what that needs: the arches, the room each pair of neighbours takes,
and gums that fit every mixture. set_row() is the same calculation as there.

"Arch space" is in mm, x from the midline to the side and w from the front to
the back, so that both sides of both jaws are alike.
"""

import sys

import numpy as np
from scipy.interpolate import splev, splprep
from shapely import affinity
from shapely.geometry import LineString, Polygon, box

import chart2d as chart
from chart2d import largest, shape_path

# Typical crowns in mm: along the row, and from cheek to tongue.
MILK = {
    "upper": {1: (6.5, 5.2), 2: (5.1, 4.8), 3: (7.0, 6.6), 4: (7.3, 8.6), 5: (8.2, 9.6)},
    "lower": {1: (4.2, 4.3), 2: (4.1, 4.6), 3: (5.0, 5.3), 4: (7.7, 7.0), 5: (9.9, 8.7)},
}
PERMANENT = {
    "upper": {1: (8.5, 7.0), 2: (6.5, 6.0), 3: (7.5, 8.0), 6: (10.0, 11.0)},
    "lower": {1: (5.0, 6.0), 2: (5.5, 6.5), 3: (7.0, 7.5), 6: (11.0, 10.5)},
}
# The permanent crown a milk tooth is drawn from.
SOURCE = {"upper": {1: 1, 2: 2, 3: 3, 4: 7, 5: 6}, "lower": {1: 1, 2: 2, 3: 3, 4: 8, 5: 6}}
# Both sides are drawn from the cleaner scan of the two.
BEST_SIDE = {("upper", 4): "1", ("upper", 5): "2"}
ROUND = {1: 0.5, 2: 0.6, 3: 0.6, 4: 0.4, 5: 0.3}  # 0 as the source, 1 an ellipse

JAWS = {"upper": ("1", "2"), "lower": ("4", "3")}  # left and right on the screen
STEP = 0.8  # mm between the points of an arch
DELTA = 0.6  # mm to both sides, for the direction of an arch
LAST = (5, 6, 7, 8)  # an arch is named after its last place
SCALE = {5: 1.49, 6: 1.29, 7: 1.26}  # canvas units per mm; 8 is the adult chart
# Half width, depth and fullness of the arch with milk teeth only.
OVAL = {"upper": (19.6, 24.5, 2.4), "lower": (17.6, 22.5, 2.4)}
GAPS = {"upper": 2.4, "lower": 2.1}  # mm between the milk teeth of one side
GUM_BACK = {"upper": 0.8, "lower": 1.6}
UPPER_END, LOWER_START = 72.1, 78.6  # canvas heights the gums end at
NUMBER = (2.4, 1.8)  # half the size of a number on the canvas
CONTACT = 0.06  # mm between a milk tooth and its neighbour
# Spare room stays beside the teeth that are narrower than their place may be,
# so that the others do not move. This much, in canvas units, any gap may get.
SPARE = [0.1, 0.3, 0.3, 0.2, 0.1, 0.1, 0, 0, 0]


def warp(tooth, change):
    """Applies a function of points to an outline and all that is drawn in it."""
    one = lambda g: largest(Polygon(change(np.array(g.exterior.coords))).buffer(0))
    return one(tooth[0]), *([one(g) for g in group] for group in tooth[1:])


class Arch:
    """Half an arch as points STEP apart, from the midline to beyond its end."""

    def __init__(self, curve):
        length = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(curve, axis=0).T))])
        end = curve[-1] + np.outer(np.arange(1, 400) * 0.05, (curve[-1] - curve[-9]) / np.hypot(*(curve[-1] - curve[-9])))
        curve, length = np.vstack([curve, end]), np.concatenate([length, length[-1] + np.arange(1, 400) * 0.05])
        steps = np.arange(0, length[-1], STEP)
        self.points = np.column_stack([np.interp(steps, length, curve[:, k]) for k in (0, 1)])
        self.points[0, 0] = 0

    def at(self, s):
        i = min(int(abs(s) / STEP), len(self.points) - 2)
        x, w = self.points[i] + (self.points[i + 1] - self.points[i]) * (abs(s) / STEP - i)
        return np.array([-x if s < 0 else x, w])

    def frame(self, s):
        along = self.at(s + DELTA) - self.at(s - DELTA)
        along /= np.hypot(*along)
        return self.at(s), along, np.array([along[1], -along[0]])

    def nearest(self, point):
        steps = np.arange(0, STEP * (len(self.points) - 2), 0.01)
        return steps[np.argmin([np.hypot(*(self.at(s) - point)) for s in steps])]

    def place(self, tooth, s, size=1.0):
        p, along, out = self.frame(s)
        return warp(tooth, lambda c: p + size * (c[:, :1] * along + c[:, 1:2] * out))


def oval(half_width, depth, power):
    a = np.linspace(0, np.pi / 2, 1500)
    return Arch(np.column_stack([half_width * np.sin(a) ** (2 / power), depth * (1 - np.cos(a) ** (2 / power))]))


def adult_arch(centers):
    """A smooth curve through the real teeth, both sides averaged."""
    right = np.array([np.mean(centers[p], axis=0) for p in range(1, 9)])
    spline, _ = splprep(np.vstack([right[::-1] * [-1, 1], right]).T, s=2, k=3)
    points = np.column_stack(splev(np.linspace(0, 1, 4001), spline))
    half = points[points[:, 0] >= 0]
    return Arch(half if half[0, 0] < half[-1, 0] else half[::-1])


def soften(tooth, amount, power=2.4):
    """Pulls the outline towards an ellipse; what is drawn inside goes along."""
    outline = tooth[0]
    x0, y0, x1, y1 = outline.bounds
    middle, a, b = np.array([(x0 + x1) / 2, (y0 + y1) / 2]), (x1 - x0) / 2, (y1 - y0) / 2
    angles = np.linspace(-np.pi, np.pi, 181)
    rays = np.column_stack([np.cos(angles), np.sin(angles)])
    radius = np.array([chart.reach(outline, middle, d) for d in rays])
    ellipse = (np.abs(rays[:, 0] / a) ** power + np.abs(rays[:, 1] / b) ** power) ** (-1 / power)
    factor = 1 + amount * (ellipse / radius - 1)

    def change(c):
        d = c - middle
        return middle + d * np.interp(np.arctan2(d[:, 1], d[:, 0]), angles, factor)[:, None]

    return warp(tooth, change)


def size_of(tooth):
    x0, y0, x1, y1 = tooth[0].bounds
    return np.array([x1 - x0, y1 - y0])


def milk_tooth(flat, jaw, quadrant, place):
    quadrant = BEST_SIDE.get((jaw, place), quadrant)
    source = flat[f"{quadrant}{SOURCE[jaw][place]}"]
    like = place if place <= 3 else 6
    # The drawing is wider than life, so sizes go by the ratio to a real crown.
    target = size_of(flat[f"{quadrant}{like}"]) * MILK[jaw][place] / PERMANENT[jaw][like]
    x0, y0, x1, y1 = source[0].bounds
    middle, scale = np.array([(x0 + x1) / 2, (y0 + y1) / 2]), target / size_of(source)
    tooth = warp(source, lambda c: (c - middle) * scale)
    if place == 4:
        # The first milk molar narrows towards the tongue.
        tooth = warp(tooth, lambda c: c * np.column_stack([1 + 0.32 * c[:, 1] / target[1], np.ones(len(c))]))
    tooth = soften(tooth, ROUND[place])
    # It also stands a little inwards, so that the cheek side is even.
    return warp(tooth, lambda c: c - [0, 0.55]) if place == 4 else tooth


class Jaw:
    """The adult teeth of a jaw: where they stand, and flat along their arch."""

    def __init__(self, name, drawn, placed):
        ids, teeth, self.gum, _ = drawn
        self.name, self.upper, self.sides = name, name == "upper", JAWS[name]
        self.turn = 1 if self.upper else -1
        self.middle = np.mean([teeth[i][0].centroid.x for i in ids])
        side = lambda i: -1 if i[0] == self.sides[0] else 1
        real = {i: warp(teeth[i], lambda c: np.column_stack([side(i) * (c[:, 0] - self.middle), self.turn * c[:, 1]])) for i in ids}
        self.front = min(real[i][0].centroid.y for i in ids)
        real = {i: warp(t, lambda c: c - [0, self.front]) for i, t in real.items()}
        centers = {p: [np.array(real[f"{q}{p}"][0].centroid.coords[0]) for q in self.sides] for p in range(1, 9)}
        self.arch = adult_arch(centers)
        self.at, self.flat = {}, {}
        for i, t in real.items():
            self.at[i] = self.arch.nearest(np.array(t[0].centroid.coords[0]))
            p, along, out = self.arch.frame(self.at[i])
            self.flat[i] = warp(t, lambda c: np.column_stack([(c - p) @ along, (c - p) @ out]))
        self.adult = placed
        for q in self.sides:
            for p in range(1, 6):
                self.flat[f"{int(q) + 4}{p}"] = milk_tooth(self.flat, name, q, p)

    def tooth(self, q, place, permanent):
        return self.flat[f"{q}{place}" if permanent or place > 5 else f"{int(q) + 4}{place}"]

    def to_canvas(self, side, scale, middle, front):
        return lambda c: np.column_stack([middle + side * scale * c[:, 0], front + self.turn * scale * c[:, 1]])

    def adult_canvas(self, side):
        scale, dx, dy = self.adult
        return self.to_canvas(side, scale, scale * self.middle + dx, dy + self.turn * scale * self.front)


def room(jaw, arch, q, last):
    """Length of arch from one place to the next: [milk-milk, milk-permanent,
    permanent-milk, permanent-permanent]. The first row is from the midline,
    the last to the end of the gum."""
    rows, at = [], 0.0
    for place in range(1, last + 1):
        row = []
        for before in (0, 1):
            for now in (0, 1):
                tooth = jaw.tooth(q, place, now)
                if last > 5 and place > 1 and (before or place > 6) and (now or place > 5):
                    # Real neighbours overlap a little, as in the adult chart.
                    row.append(jaw.at[f"{q}{place}"] - jaw.at[f"{q}{place - 1}"])
                    continue
                if last > 5 and place == 1 and now:
                    row.append(jaw.at[f"{q}1"])
                    continue
                other = arch.place((jaw.tooth(q, place - 1, before)[0],), at)[0] if place > 1 else None
                low, high = 0.0, 16.0
                for _ in range(24):
                    s = (low + high) / 2
                    outline = arch.place((tooth[0],), at + s)[0]
                    free = outline.distance(other) - CONTACT if other else outline.bounds[0] - CONTACT / 2
                    low, high = (low, s) if free > 0 else (s, high)
                row.append(high)
        rows.append(row)
        at += np.mean(row)
    ends = [jaw.tooth(q, last, now)[0].bounds[2] for now in (0, 1)]
    return rows + [[ends[0], ends[0], ends[1], ends[1]]]


def steps_of(rows, row):
    before = [1, *row]
    return [rows[i][2 * before[i] + now] for i, now in enumerate([*row, 1])]


def set_row(rows, length, row):
    """Places along the arch, and how much smaller the crowns are drawn."""
    steps = steps_of(rows, row)
    spare = length - sum(steps)
    if spare < 0:
        return np.cumsum(steps)[:-1] * length / sum(steps), length / sum(steps)
    share = np.max(rows, axis=1) - steps + SPARE[: len(steps)]
    return (np.cumsum(steps) + np.cumsum(share) * spare / sum(share))[:-1], 1.0


def usual_rows(last):
    """Rows the gum is made for: 1 permanent, 0 milk."""
    rest = [1] * (last - 5)
    if last == 5:
        return [[0] * 5, [1, 1, 0, 0, 0], [1] * 5]
    if last == 6:
        return [[0] * 5 + rest, [1, 1, 0, 0, 0] + rest, [1] * 5 + rest]
    return [[1] * last, [1, 1, 0, 0, 0] + rest]


def child_arch(jaw, last):
    arch = oval(*OVAL[jaw.name]) if last == 5 else jaw.arch
    rooms = [room(jaw, arch, q, last) for q in jaw.sides]
    used = lambda rows, row: sum(steps_of(rows, row))
    if last == 5:
        lengths = [used(r, [0] * 5) + GAPS[jaw.name] for r in rooms]
    elif last == 6:
        lengths = [0.97 * used(r, [1, 1, 0, 0, 0, 1]) for r in rooms]
    else:
        lengths = [used(r, [1] * last) + (0.8 if last == 7 else 0) for r in rooms]
    return arch, rooms, lengths


def arch_data(jaw, last):
    arch, rooms, lengths = child_arch(jaw, last)
    if last == 8:
        scale, middle = jaw.adult[0], jaw.adult_canvas(1)(np.zeros((1, 2)))[0]
        gum = vault = None
        rim = affinity.affine_transform(jaw.gum, [scale, 0, 0, scale, *jaw.adult[1:]])
    else:
        scale = SCALE[last]
        sides = []
        for q, side, rows, length in zip(jaw.sides, (-1, 1), rooms, lengths):
            shapes = [[] for _ in range(last)]
            for row in usual_rows(last):
                at, size = set_row(rows, length, row)
                for k in range(last):
                    shapes[k].append(arch.place((jaw.tooth(q, k + 1, row[k])[0],), at[k], size)[0])
            merged = [chart.unary_union(s).buffer(0.01) for s in shapes]
            merged = [affinity.scale(largest(s), side, jaw.turn, origin=(0, 0)) for s in merged]
            sides.append(merged)
        outlines = sides[0][::-1] + sides[1]
        width = outlines[-1].bounds[2] - outlines[0].bounds[0]
        throat = (16 * width / 56, 7.5 * width / 56 * (0.75 if last == 5 else 0.85))
        gum, vault = chart.gum_shapes(outlines, jaw.upper, GUM_BACK[jaw.name], throat)
        x0, y0, x1, y1 = gum.bounds
        edge = UPPER_END - y1 * scale if jaw.upper else LOWER_START - y0 * scale
        middle = np.array([chart.WIDTH / 2 - (x0 + x1) / 2 * scale, edge])
        place = lambda g: affinity.affine_transform(g, [scale, 0, 0, scale, *middle])
        gum, vault = place(gum), vault and place(vault)
        rim = gum
    canvas = [jaw.to_canvas(side, scale, *middle) for side in (-1, 1)]
    count = int(max(lengths) / STEP) + 3
    points = canvas[1](arch.points[:count])
    # How far out a number is clear of the gum and its shade, on either side.
    # Among adult teeth it has less room, and stays where it is in their chart.
    free, clear = 0.9 if gum else 0.2, [0.0] * count
    for i in range(count):
        p, _, out = arch.frame(i * STEP)
        for change in canvas:
            a, b = change(np.array([p, p + out]))
            d, far = (b - a) / scale, 0.0
            while box(*(a + d * far - NUMBER), *(a + d * far + NUMBER)).distance(rim) < free:
                far += 0.1
            clear[i] = max(clear[i], far)
    return {
        "scale": scale, "middle": middle[0], "gum": gum, "vault": vault, "points": points, "clear": clear,
        "rooms": [np.array(r) * scale for r in rooms], "lengths": np.array(lengths) * scale,
    }


def pairs(text):
    return "[" + ", ".join(text) + "]"


def main(source, target):
    drawn, places = chart.draw_adult(source)
    jaws = [Jaw(name, d, p) for name, d, p in zip(JAWS, drawn, places)]
    unit = places[0][0]
    adult_vault = affinity.affine_transform(drawn[0][3], [unit, 0, 0, unit, *places[0][1:]]).bounds
    out = [
        "// Generated by tools/teeth-model/chart2d_child.py from assets/models/teeth.glb.",
        'import type { ToothId } from "../../types";',
        'import type { ToothShape } from "./shapes";',
        "",
        "/** Half an arch and its gum, in units of the canvas. */",
        "export interface ArchShape {",
        "  /** Size of the crowns here, as a share of the adult chart. */",
        "  scale: number;",
        "  /** The line x that divides left and right. */",
        "  middle: number;",
        "  /** Distance between two points of the arch. */",
        "  step: number;",
        "  /** On the right from the midline: x, y, and how far out numbers clear the gum. */",
        "  points: [number, number, number][];",
        "  /** Of the row on the left and on the right side of the screen. */",
        "  lengths: [number, number];",
        "  /**",
        "   * Room from each place to the next on either side: between two milk teeth,",
        "   * milk and permanent, permanent and milk, two permanent teeth. It starts",
        "   * at the midline and stops at the end of the gum.",
        "   */",
        "  room: [number[][], number[][]];",
        "  /** Outlines from the edge inwards; the last arch has those of the adults. */",
        "  gum?: string[];",
        "  palate?: string[];",
        "  /** Matrix that moves the folds of the adult palate here. */",
        "  folds?: number[];",
        "}",
        "",
        "/** Spare room that any gap in a row may get, besides that of narrow teeth. */",
        f"export const SPARE_SHARES = [{', '.join(f'{s:g}' for s in SPARE)}];",
        "/** Half the length over which the direction of an arch is measured, in steps. */",
        f"export const DIRECTION_STEPS = {DELTA / STEP:g};",
        "",
        "/** From the edge of a crown to the middle of its number, at least. */",
        f"export const NUMBER_GAP = {chart.NUMBER_GAP:g};",
        "",
        "/** By the last place of the row. */",
        'export const ARCHES: Record<"upper" | "lower", Record<number, ArchShape>> = {',
    ]
    number = lambda v: f"{v:.2f}"
    for jaw in jaws:
        out.append(f"  {jaw.name}: {{")
        for last in LAST:
            a = arch_data(jaw, last)
            out += [
                f"    {last}: {{",
                f"      scale: {a['scale'] / unit:.4f}, middle: {a['middle']:.3f}, step: {STEP * a['scale']:.4f},",
                "      points: " + pairs(f"[{x:.3f}, {y:.3f}, {c:.1f}]" for (x, y), c in zip(a["points"], a["clear"])) + ",",
                "      lengths: " + pairs(map(number, a["lengths"])) + ",",
                "      room: " + pairs(pairs(pairs(map(number, row)) for row in side) for side in a["rooms"]) + ",",
            ]
            if a["gum"]:
                mm = lambda g: affinity.scale(g, a["scale"], a["scale"], origin=(0, 0))
                small = affinity.scale(a["gum"], 1 / a["scale"], 1 / a["scale"], origin=(0, 0))
                out.append("      gum: " + pairs(f'"{p}"' for p in chart.gum_paths(small, mm)) + ",")
                if a["vault"]:
                    v = a["vault"].bounds
                    sx = (v[2] - v[0]) / (adult_vault[2] - adult_vault[0])
                    sy = (v[3] - v[1]) / (adult_vault[3] - adult_vault[1])
                    vault = affinity.scale(a["vault"], 1 / a["scale"], 1 / a["scale"], origin=(0, 0))
                    out.append("      palate: " + pairs(f'"{p}"' for p in chart.palate_paths(vault, mm, sx * unit / a["scale"])) + ",")
                    out.append(f"      folds: [{sx:.3f}, 0, 0, {sy:.3f}, {(v[0] + v[2]) / 2 - 50 * sx:.2f}, {v[1] - adult_vault[1] * sy:.2f}],")
            out.append("    },")
        out.append("  },")
    out += ["};", "", "/**", " * Where a crown touches its arch as it is stored, and which way is out: x, y of", " * a point and of a unit vector.", " */", "export const ANCHORS: Record<ToothId, [number, number, number, number]> = {"]
    crowns = []
    for jaw in jaws:
        for q, side in zip(jaw.sides, (-1, 1)):
            to_canvas = jaw.adult_canvas(side)
            # Milk crowns are stored where their permanent successors stand.
            for p in [*range(1, 9), *range(11, 16)]:
                name = f"{q}{p}" if p < 9 else f"{int(q) + 4}{p - 10}"
                s = jaw.at[f"{q}{p % 10}"]
                point, _, direction = jaw.arch.frame(s)
                a, b = to_canvas(np.array([point, point + direction]))
                d = (b - a) / np.hypot(*(b - a))
                out.append(f'  "{name}": [{a[0]:.3f}, {a[1]:.3f}, {d[0]:.5f}, {d[1]:.5f}],')
                if p > 9:
                    crowns.append((name, warp(jaw.arch.place(jaw.flat[name], s), to_canvas), d))
    out += ["};", "", "/** Milk crowns, as large as the permanent ones are in the adult chart. */", "export const MILK_SHAPES: ToothShape[] = ["]
    for name, (outline, pits, grooves, raised), d in crowns:
        center = np.array(outline.centroid.coords[0])
        edge, b = chart.reach(outline, center, d), outline.bounds
        at = center + d * (edge + chart.NUMBER_GAP)
        out.append(
            f'  {{ id: "{name}", outline: "{shape_path(outline, 1.3)}", pits: "{"".join(shape_path(g, 0.8) for g in pits)}",'
            f' grooves: "{"".join(shape_path(g, 0.5) for g in grooves)}", raised: "{"".join(shape_path(g, 0.9) for g in raised)}",'
            f" box: {pairs(map(number, (b[0], b[1], b[2] - b[0], b[3] - b[1])))}, center: {pairs(map(number, center))},"
            f" outward: {pairs(f'{v:.3f}' for v in d)}, reach: {edge:.2f}, number: {pairs(map(number, at))} }},"
        )
    out += ["];", ""]
    with open(target, "w") as file:
        file.write("\n".join(out))


if __name__ == "__main__":
    main(*sys.argv[1:3])
