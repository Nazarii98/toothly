import * as THREE from "three";
import type { ModelMesh } from "./glb";
import {
  createGumMaterial,
  createOverlayMaterial,
  createRingMaterial,
  createToothMaterial,
  type ToothKind,
  type ToothUniforms,
} from "./materials";
import {
  buildArrow,
  buildBadge,
  buildNumber,
  type FlatShape,
} from "./overlayShapes";
import { BADGE_HALO_RADIUS, badgeReach, NUMBER_SIZE } from "../../chartNumbers";
import { pickTooth, type PickTarget } from "./picking";
import { JAW_OPEN_ANGLE, PRESETS, clampZoom, type Pose } from "./pose";

export type ToothLook = {
  /** Status colour, or null for a tooth without a status. */
  tint: string | null;
  kind: ToothKind;
};

export interface SceneColors {
  background: string;
  text: string;
  accent: string;
}

type Jaw = ModelMesh["jaw"];

interface ToothNode {
  id: string;
  jaw: Jaw;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
  baseScale: THREE.Vector3;
  uniforms: ToothUniforms;
  materials: Partial<Record<ToothKind, THREE.Material>>;
  /** Tint being shown and the one it is fading to. */
  tint: THREE.Color;
  targetTint: THREE.Color;
  targetAmount: number;
  pressed: boolean;
  selected: boolean;
  /** How much of the selection is shown, from 0 to 1. */
  selection: { value: number };
  rings: THREE.Mesh[];
  /** In jaw space: crown centre and direction outwards. */
  center: THREE.Vector3;
  outward: THREE.Vector3;
  /** Distance in mm from the crown centre to its surface along that way. */
  reach: number;
  number: Overlay;
  /** The number as shown on a marked or selected tooth. */
  badge: Overlay;
  arrow: Overlay;
}

type Overlay = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

const FIELD_OF_VIEW = 24;
const JAW_GAP = 3;
const JAW_AWAY = 60;
/** Share of the way to the other jaw after which a jaw is gone. */
const JAW_FADE_END = 0.7;
const FADE_SPEED = 9;
/** Distance in mm from the crown surface to its number, past the gum. */
const NUMBER_GAP = 3.8;
/** In mm: more than the distance between a crown and its gum's surface. */
const OVERLAY_LIFT = 12;
/** How much numbers move towards the root when the teeth are seen side on. */
const ROOT_TILT = 0.75;
/** Points: arrow length, the room kept for it, and the travel of a nudge. */
const ARROW_LENGTH = 25;
const ARROW_ROOM = 15;
/** Points between a badge and the side of the screen. */
const EDGE_GAP = 4;
/** How far into the crown an arrow points, as a share of its half-width. */
const ARROW_DEPTH = 0.45;
const NUDGE_DISTANCE = 5;
const NUDGE_SECONDS = 1;
const PRESS_SCALE = 0.07;
/** Points from a selected crown to the ring's inner and outer edge. */
const RING_INNER = 1.5;
const RING_OUTER = 4.5;
/** Height in points of the corner buttons with some space above them. */
const CORNER_HEIGHT = 102;
/** NDC by which the model may leave the view before the edges are soft. */
const SOFT_EDGE_RANGE = 0.12;
const SIDE = { upper: 1, lower: -1 } as const;

/**
 * Owns every GL object of the chart. React never touches it directly: the
 * component feeds it statuses, colours and a pose, and asks for frames.
 */
export class DentalScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1);
  private readonly root = new THREE.Group();
  private readonly jaws: Record<Jaw, THREE.Group> = {
    upper: new THREE.Group(),
    lower: new THREE.Group(),
  };
  /** 1 for a jaw that is gone because the other one is in focus. */
  private readonly fades: Record<Jaw, { value: number }> = {
    upper: { value: 0 },
    lower: { value: 0 },
  };
  private readonly teeth = new Map<string, ToothNode>();
  private readonly targets: PickTarget[] = [];
  private readonly pickMeshes: THREE.Mesh[] = [];
  private readonly textColor = { value: new THREE.Color() };
  private readonly haloColor = { value: new THREE.Color() };
  private readonly accentColor = { value: new THREE.Color() };
  /** Size of a point in NDC. */
  private readonly point = { value: new THREE.Vector2() };
  private readonly arrowShape = toGeometry(buildArrow());
  private marked = new Set<string>();
  /** Seconds since the marks changed. */
  private nudgeTime = NUDGE_SECONDS;
  private readonly highlight = { value: new THREE.Color() };
  private readonly hingeZ: number;
  private readonly archDepth: number;
  private width = 1;
  private height = 1;
  private pose: Pose = PRESETS.both;
  constructor(canvas: HTMLCanvasElement, model: ModelMesh[]) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: "high-performance",
    });
    // Neutral tone mapping keeps status colours equal to those in the cards.
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    // Asking for the compile log of every shader stalls the first frame.
    this.renderer.debug.checkShaderErrors = false;

    const depths = model
      .filter((mesh) => mesh.name.startsWith("tooth_"))
      .map((mesh) => mesh.matrix[14]);
    const back = Math.min(...depths);
    this.hingeZ = back - 5;
    this.archDepth = Math.max(...depths) - this.hingeZ;

    this.root.add(this.jaws.upper, this.jaws.lower);
    this.scene.add(this.root);
    const createGum = (jaw: Jaw) =>
      createGumMaterial({
        uBackground: this.haloColor,
        uFade: this.fades[jaw],
      });
    const gums = { upper: createGum("upper"), lower: createGum("lower") };
    const outward = getOutwardDirections(model);
    for (const part of model) {
      this.addPart(part, gums[part.jaw], outward);
    }
    if (this.teeth.size === 0) throw new Error("The model has no teeth");
  }

  /** Size in points and the number of physical pixels per point. */
  resize(width: number, height: number, pixelRatio: number) {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.point.value.set(2 / width, 2 / height);
    this.camera.aspect = width / height;
    this.fitCamera();
  }

  /** Frees the drawing buffers, by far the largest part of the memory used. The
   * model stays; `resize` brings the picture back. */
  releaseBuffers() {
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(1, 1, false);
  }

  setColors({ background, text, accent }: SceneColors) {
    this.renderer.setClearColor(background, 1);
    this.textColor.value.set(text);
    this.haloColor.value.set(background);
    this.accentColor.value.set(accent);
    this.highlight.value.set(accent).lerp(new THREE.Color("#fff"), 0.5);
  }

  /** `animate` fades to the new colours; otherwise they apply at once. */
  setTeeth(looks: Record<string, ToothLook>, animate: boolean) {
    for (const tooth of this.teeth.values()) {
      const { tint, kind } = looks[tooth.id] ?? { tint: null, kind: "enamel" };
      tooth.targetAmount = tint ? 1 : 0;
      if (tint) {
        tooth.targetTint.set(tint);
        // Fading in from no colour must not pass through an old one.
        if (tooth.uniforms.uTintAmount.value < 0.01) {
          tooth.tint.copy(tooth.targetTint);
        }
      }
      tooth.mesh.material = this.getMaterial(tooth, kind);
      tooth.mesh.renderOrder = kind === "ghost" ? 5 : 0;
      if (!animate) {
        tooth.tint.copy(tooth.targetTint);
        tooth.uniforms.uTintAmount.value = tooth.targetAmount;
      }
    }
  }

  /** Points an arrow at each of these teeth; `animate` nudges new ones. */
  setMarked(ids: string[], animate: boolean) {
    const same =
      ids.length === this.marked.size && ids.every((id) => this.marked.has(id));
    if (same) return;
    this.marked = new Set(ids);
    this.nudgeTime = animate && ids.length > 0 ? 0 : NUDGE_SECONDS;
  }

  /** Moves the arrows on by `dt` seconds; returns whether they go on. */
  stepNudge(dt: number): boolean {
    this.nudgeTime = Math.min(NUDGE_SECONDS, this.nudgeTime + dt);
    return this.nudgeTime < NUDGE_SECONDS;
  }

  setPressed(id: string | null) {
    for (const tooth of this.teeth.values()) tooth.pressed = tooth.id === id;
  }

  /** Rings one tooth; `animate` fades between the old and the new one. */
  setSelected(id: string | null, animate: boolean) {
    for (const tooth of this.teeth.values()) {
      tooth.selected = tooth.id === id;
      if (!animate) tooth.selection.value = tooth.selected ? 1 : 0;
    }
  }

  /** Whether a tooth is in the jaw that leaves the picture at this focus. */
  isAway(id: string, focus: number) {
    const tooth = this.teeth.get(id);
    return tooth !== undefined && focus * SIDE[tooth.jaw] < 0;
  }

  /** From 0 to 1: how much the model runs over the top and bottom edge. */
  getOverflow() {
    // Until it is gone, the other jaw counts too.
    const { focus } = this.pose;
    const { min, max } = this.getExtent(
      Math.abs(focus) < JAW_FADE_END ? 0 : focus,
    );
    const { y } = this.getRoom();
    const soften = (over: number) =>
      THREE.MathUtils.smoothstep(over, 0.005, SOFT_EDGE_RANGE);
    return { top: soften(max.y - y), bottom: soften(-y - min.y) };
  }

  setPose(pose: Pose) {
    this.pose = pose;
    this.applyPose();
  }

  /** The preset with the zoom and pan that make it fill the view. */
  fitPreset(preset: Pose): Pose {
    const previous = this.pose;
    this.setPose({ ...preset, zoom: 1, panX: 0, panY: 0 });
    const box = this.getExtent(preset.focus);
    this.setPose(previous);
    const { x, y } = this.getRoom();
    // The upper molars would end up under the buttons in the bottom corners.
    const raise = preset.focus > 0 ? CORNER_HEIGHT / this.height : 0;
    const zoom = clampZoom(
      Math.min(
        (2 * x) / (box.max.x - box.min.x),
        (2 * (y - raise)) / (box.max.y - box.min.y),
      ),
    );
    return {
      ...preset,
      zoom,
      panX: (-zoom * (box.min.x + box.max.x)) / 2,
      panY: (-zoom * (box.min.y + box.max.y)) / 2 + raise,
    };
  }

  /** Advances fades; returns whether they go on. */
  step(dt: number): boolean {
    const ease = 1 - Math.exp(-FADE_SPEED * dt);
    let active = false;
    for (const tooth of this.teeth.values()) {
      const { uTintAmount, uPress } = tooth.uniforms;
      const amount = tooth.targetAmount - uTintAmount.value;
      const press = (tooth.pressed ? 1 : 0) - uPress.value;
      const select = (tooth.selected ? 1 : 0) - tooth.selection.value;
      const { tint, targetTint } = tooth;
      const shift =
        Math.abs(tint.r - targetTint.r) +
        Math.abs(tint.g - targetTint.g) +
        Math.abs(tint.b - targetTint.b);
      const change =
        Math.abs(amount) + Math.abs(press) + Math.abs(select) + shift;
      if (change < 0.005) {
        uTintAmount.value = tooth.targetAmount;
        uPress.value = tooth.pressed ? 1 : 0;
        tooth.selection.value = tooth.selected ? 1 : 0;
        tint.copy(targetTint);
      } else {
        active = true;
        uTintAmount.value += amount * ease;
        // Feedback has to be visible even during a short tap.
        uPress.value += press * Math.min(1, ease * 2.5);
        tooth.selection.value += select * Math.min(1, ease * 1.5);
        tint.lerp(targetTint, ease);
      }
      tooth.mesh.scale
        .copy(tooth.baseScale)
        .multiplyScalar(1 + PRESS_SCALE * uPress.value);
      for (const ring of tooth.rings) {
        ring.visible = tooth.selection.value > 0;
      }
    }
    return active;
  }

  /** Compiles what is not on screen yet, or the first selection would stall. */
  prepareSelection() {
    const [tooth] = this.teeth.values();
    for (const ring of tooth.rings) {
      this.renderer.compile(ring, this.camera, this.scene);
    }
  }

  render() {
    this.updateOverlays();
    this.renderer.render(this.scene, this.camera);
  }

  pick(x: number, y: number): string | null {
    this.scene.updateMatrixWorld();
    const targets = this.targets.filter(
      (_, i) => this.pickMeshes[i].parent!.visible,
    );
    this.targets.forEach((target, i) => {
      target.matrix = new THREE.Matrix4().multiplyMatrices(
        this.camera.matrixWorldInverse,
        this.pickMeshes[i].matrixWorld,
      ).elements;
    });
    return pickTooth(
      targets,
      this.camera.projectionMatrix.elements,
      this.width,
      this.height,
      x,
      y,
    );
  }

  private addPart(
    part: ModelMesh,
    gum: THREE.Material,
    outward: Map<string, THREE.Vector3>,
  ) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(part.positions, 3),
    );
    geometry.setAttribute("normal", new THREE.BufferAttribute(part.normals, 3));
    geometry.setAttribute(
      "color",
      new THREE.BufferAttribute(part.colors, part.colorSize),
    );
    geometry.setIndex(new THREE.BufferAttribute(part.indices, 1));

    const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(
      geometry,
      gum,
    );
    new THREE.Matrix4()
      .fromArray(part.matrix)
      .decompose(mesh.position, mesh.quaternion, mesh.scale);
    this.jaws[part.jaw].add(mesh);

    const isTooth = part.name.startsWith("tooth_");
    const id = isTooth ? part.name.slice("tooth_".length) : part.name;
    this.targets.push({
      id,
      isTooth,
      positions: part.positions,
      normals: part.normals,
      indices: part.indices,
      matrix: mesh.matrixWorld.elements,
    });
    this.pickMeshes.push(mesh);
    if (isTooth) this.addTooth(id, part.jaw, mesh, outward.get(id)!);
  }

  private addTooth(
    id: string,
    jaw: Jaw,
    mesh: ToothNode["mesh"],
    outward: THREE.Vector3,
  ) {
    const tint = new THREE.Color("#fff");
    const center = mesh.position.clone();
    mesh.geometry.computeBoundingBox();
    const size = mesh.geometry.boundingBox!.getSize(new THREE.Vector3());
    const reach =
      (Math.abs(outward.x) * size.x + Math.abs(outward.z) * size.z) / 2;

    const shape = toGeometry(buildNumber(id));
    const badge = toGeometry(buildBadge(id));

    const selection = { value: 0 };
    const crown = describeCrown(mesh, id, jaw, outward);
    const addRing = (
      order: number,
      width: number,
      color?: { value: THREE.Color },
    ) => {
      const material = createRingMaterial(
        {
          ...crown,
          uFade: this.fades[jaw],
          uPoint: this.point,
          uOpacity: selection,
        },
        width,
        color,
      );
      const ring = new THREE.Mesh(mesh.geometry, material);
      ring.renderOrder = order;
      ring.visible = false;
      mesh.add(ring);
      return ring;
    };

    this.teeth.set(id, {
      id,
      jaw,
      mesh,
      baseScale: mesh.scale.clone(),
      uniforms: {
        uTint: { value: tint },
        uTintAmount: { value: 0 },
        uHighlight: this.highlight,
        uPress: { value: 0 },
        uBackground: this.haloColor,
        uFade: this.fades[jaw],
        ...crown,
      },
      materials: {},
      tint,
      targetTint: tint.clone(),
      targetAmount: 0,
      pressed: false,
      selected: false,
      selection,
      // The gap keeps the ring readable around a crown of the same colour.
      rings: [
        addRing(6, 0),
        addRing(7, RING_INNER, this.haloColor),
        addRing(8, RING_OUTER, this.accentColor),
      ],
      center,
      outward,
      reach,
      number: this.addOverlay(shape, this.textColor, 11),
      badge: this.addOverlay(badge, this.accentColor, 13),
      arrow: this.addOverlay(this.arrowShape, this.accentColor, 12),
    });
  }

  private addOverlay(
    shape: THREE.BufferGeometry,
    ink: { value: THREE.Color },
    order: number,
  ): Overlay {
    const material = createOverlayMaterial({
      uInk: ink,
      uHalo: this.haloColor,
    });
    const overlay = new THREE.Mesh(shape, material);
    overlay.frustumCulled = false;
    overlay.renderOrder = order;
    this.scene.add(overlay);
    return overlay;
  }

  private getMaterial(tooth: ToothNode, kind: ToothKind) {
    let material = tooth.materials[kind];
    if (!material) {
      material = createToothMaterial(tooth.uniforms, kind);
      tooth.materials[kind] = material;
    }
    return material;
  }

  private applyPose() {
    const { yaw, pitch, zoom, panX, panY, open, focus } = this.pose;
    const angle = JAW_OPEN_ANGLE * open;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (const jaw of ["upper", "lower"] as const) {
      const group = this.jaws[jaw];
      const side = SIDE[jaw];
      group.rotation.x = -side * angle;
      // Rotation about the hinge line behind the last molars.
      // With one jaw in focus the other one leaves the picture and fades out:
      // turning the model would bring it back into view.
      const distance = Math.max(0, -focus * side);
      const away = distance * JAW_AWAY;
      const fade = THREE.MathUtils.smoothstep(distance, 0, JAW_FADE_END);
      this.fades[jaw].value = fade;
      group.visible = fade < 1;
      group.position.set(
        0,
        side * (JAW_GAP * open - sin * this.hingeZ + away),
        this.hingeZ * (1 - cos),
      );
    }
    const middle = this.archDepth * 0.5;
    const pivotY = focus * (sin * middle + JAW_GAP * open);
    const pivotZ = this.hingeZ + cos * middle;
    this.root.rotation.set(pitch, yaw, 0, "XYZ");
    this.root.position.set(0, -pivotY, -pivotZ).applyEuler(this.root.rotation);

    // Zoom and pan act on the image, so the pinch point stays under the finger.
    this.camera.updateProjectionMatrix();
    const projection = this.camera.projectionMatrix;
    const e = projection.elements;
    for (let column = 0; column < 4; column++) {
      const w = e[column * 4 + 3];
      e[column * 4] = e[column * 4] * zoom + panX * w;
      e[column * 4 + 1] = e[column * 4 + 1] * zoom + panY * w;
    }
    this.camera.projectionMatrixInverse.copy(projection).invert();
    this.scene.updateMatrixWorld();
  }

  /** Moves the camera so that the default pose fills the view. */
  private fitCamera() {
    const pose = this.pose;
    const { x, y } = this.getRoom();
    for (let i = 0; i < 4; i++) {
      // Distance changes perspective too, hence a few rounds.
      const distance = i === 0 ? 300 : this.camera.position.z;
      this.camera.position.z = distance;
      this.camera.near = 10;
      this.camera.far = 3000;
      this.camera.updateMatrixWorld();
      this.setPose(PRESETS.both);
      const { min, max } = this.getExtent(0);
      const scale = Math.max(
        Math.max(-min.x, max.x) / x,
        Math.max(-min.y, max.y) / y,
      );
      this.camera.position.z = distance * scale;
    }
    this.camera.updateMatrixWorld();
    this.setPose(pose);
  }

  /** Half-size of the usable area in NDC, leaving room for the numbers. */
  private getRoom() {
    const margin = NUMBER_SIZE * 1.4;
    // An arrow at the side pushes its number further out.
    return {
      x: 1 - (2 * (margin + ARROW_ROOM)) / this.width,
      y: 1 - (2 * (margin + 4)) / this.height,
    };
  }

  /** Bounds in NDC of the numbers around the focused jaw or both jaws. */
  private getExtent(focus: number) {
    const box = new THREE.Box2();
    const point = new THREE.Vector3();
    for (const tooth of this.teeth.values()) {
      if (focus * SIDE[tooth.jaw] < 0) continue;
      point
        .copy(this.getNumberOffset(tooth, this.getFacing(tooth).chewing))
        .add(tooth.center)
        .applyMatrix4(this.jaws[tooth.jaw].matrixWorld)
        .project(this.camera);
      box.expandByPoint(new THREE.Vector2(point.x, point.y));
    }
    return box;
  }

  /** Cosines between the view and a tooth's chewing surface and cheek side. */
  private getFacing(tooth: ToothNode) {
    const jaw = this.jaws[tooth.jaw].matrixWorld;
    const center = tooth.center.clone().applyMatrix4(jaw);
    const toCamera = this.camera.position.clone().sub(center).normalize();
    const chewing = new THREE.Vector3(0, -SIDE[tooth.jaw], 0)
      .transformDirection(jaw)
      .dot(toCamera);
    const cheek = tooth.outward.clone().transformDirection(jaw).dot(toCamera);
    return { center, toCamera, chewing, cheek };
  }

  /**
   * Way from a crown to its number. Over the chewing surfaces it goes straight
   * outwards: a tilt would move the number next to the neighbouring tooth.
   * From the side it is tilted to the root, so the number sits on the gum.
   */
  private getNumberOffset(tooth: ToothNode, chewing: number) {
    const tilt =
      ROOT_TILT * (1 - THREE.MathUtils.smoothstep(chewing, 0.2, 0.7));
    const offset = tooth.outward.clone();
    offset.y += SIDE[tooth.jaw] * tilt;
    return offset.normalize().multiplyScalar(tooth.reach + NUMBER_GAP);
  }

  /**
   * Places the numbers on the visible side of their teeth: next to the cheek,
   * or next to the tongue once the view has turned past the tooth. An arrow
   * goes between a marked tooth and its number.
   */
  private updateOverlays() {
    const { smoothstep } = THREE.MathUtils;
    const enlarge = Math.min(1.5, Math.sqrt(this.pose.zoom));
    const arrowLength = ARROW_LENGTH * enlarge;
    const progress = this.nudgeTime / NUDGE_SECONDS;
    // Two gentle pulls away from the tooth, the second one weaker.
    const nudge =
      NUDGE_DISTANCE *
      Math.pow(Math.sin(progress * 2 * Math.PI), 2) *
      (1 - progress);

    for (const tooth of this.teeth.values()) {
      const jaw = this.jaws[tooth.jaw].matrixWorld;
      const { center, toCamera, chewing, cheek } = this.getFacing(tooth);
      // 1 on the cheek side, -1 on the tongue side; hidden while crossing over.
      const side = 1 - 2 * smoothstep(-cheek, 0.25, 0.6);
      const opacity =
        smoothstep(Math.max(chewing, cheek), 0.25, 0.5) *
        smoothstep(Math.abs(side), 0.5, 0.95) *
        (1 - this.fades[tooth.jaw].value);
      const marked = this.marked.has(tooth.id);
      const visible = opacity > 0.01;
      const badge = marked ? 1 : tooth.selection.value;
      tooth.number.visible = visible && badge < 1;
      tooth.badge.visible = visible && badge > 0;
      tooth.arrow.visible = visible && marked;
      if (!visible) continue;

      // Lifted towards the viewer, so its own gum never covers a number, but
      // another part of the jaws in front of it does.
      const depth = center
        .addScaledVector(toCamera, OVERLAY_LIFT)
        .project(this.camera).z;
      for (const overlay of [tooth.number, tooth.badge, tooth.arrow]) {
        overlay.material.uniforms.uDepth.value = depth;
      }

      const offset = this.getNumberOffset(tooth, chewing);
      const at = this.toScreen(tooth, jaw, offset, side);
      if (marked) {
        const share =
          ((1 - ARROW_DEPTH) * tooth.reach) / (tooth.reach + NUMBER_GAP);
        const tip = this.toScreen(tooth, jaw, offset, side * share);
        const away = at.clone().sub(tip);
        const distance = away.length();
        away.divideScalar(distance || 1);
        // The arrow starts right at the edge of the badge, which is wider than
        // it is tall.
        const edge =
          badgeReach(tooth.id) * Math.abs(away.x) + BADGE_HALO_RADIUS;
        const needed = arrowLength + edge * NUMBER_SIZE * enlarge;
        at.addScaledVector(away, Math.max(0, needed - distance));
        // At the side of the screen the badge covers the end of its arrow
        // rather than being cut off.
        const inside =
          this.width / 2 -
          (badgeReach(tooth.id) + BADGE_HALO_RADIUS) * NUMBER_SIZE * enlarge -
          EDGE_GAP;
        if (Math.abs(tip.x) < inside) {
          at.x = THREE.MathUtils.clamp(at.x, -inside, inside);
        }
        tip.addScaledVector(away, nudge);
        this.placeOverlay(
          tooth.arrow,
          tip,
          away.negate(),
          arrowLength,
          opacity,
        );
      }
      const up = new THREE.Vector2(0, 1);
      const size = NUMBER_SIZE * enlarge;
      this.placeOverlay(tooth.number, at, up, size, opacity * (1 - badge));
      this.placeOverlay(tooth.badge, at, up, size, opacity * badge);
    }
  }

  /** Point on the way from a crown to its number, in points from the centre. */
  private toScreen(
    tooth: ToothNode,
    jaw: THREE.Matrix4,
    offset: THREE.Vector3,
    share: number,
  ) {
    const point = offset
      .clone()
      .multiplyScalar(share)
      .add(tooth.center)
      .applyMatrix4(jaw)
      .project(this.camera);
    return new THREE.Vector2(
      (point.x * this.width) / 2,
      (point.y * this.height) / 2,
    );
  }

  /** `up` is where the top of the shape points on the screen. */
  private placeOverlay(
    overlay: Overlay,
    at: THREE.Vector2,
    up: THREE.Vector2,
    size: number,
    opacity: number,
  ) {
    const { uniforms } = overlay.material;
    const x = 2 / this.width;
    const y = 2 / this.height;
    uniforms.uOpacity.value = opacity;
    uniforms.uCenter.value.set(at.x * x, at.y * y);
    // prettier-ignore
    uniforms.uFrame.value.set(
      up.y * size * x, up.x * size * x,
      -up.x * size * y, up.y * size * y,
    );
  }
}

/**
 * Horizontal direction from every tooth to the cheek, square to the row of
 * teeth: along any other line a number ends up next to a neighbouring tooth.
 */
function getOutwardDirections(model: ModelMesh[]) {
  const centers = new Map(
    model
      .filter((mesh) => mesh.name.startsWith("tooth_"))
      .map((mesh) => [
        mesh.name.slice("tooth_".length),
        new THREE.Vector3(mesh.matrix[12], 0, mesh.matrix[14]),
      ]),
  );
  const directions = new Map<string, THREE.Vector3>();
  for (const [id, center] of centers) {
    const quadrant = Number(id[0]);
    const place = Number(id[1]);
    // The central incisors of a jaw are neighbours: 11 and 21, 31 and 41.
    const across = quadrant % 2 === 1 ? quadrant + 1 : quadrant - 1;
    const front = centers.get(
      place === 1 ? `${across}1` : `${quadrant}${place - 1}`,
    );
    const back = centers.get(`${quadrant}${place + 1}`);
    const row = (back ?? center).clone().sub(front ?? center);
    const side = Math.sign(center.x) || 1;
    const outward = new THREE.Vector3(-row.z * side, 0, row.x * side);
    if (outward.lengthSq() === 0) outward.set(side, 0, 0);
    directions.set(id, outward.normalize());
  }
  return directions;
}

/** What the shader needs to know to spread a status over the crown. */
function describeCrown(
  mesh: THREE.Mesh,
  id: string,
  jaw: Jaw,
  outward: THREE.Vector3,
) {
  const toLocal = mesh.quaternion.clone().invert();
  const chewing = new THREE.Vector3(0, -SIDE[jaw], 0).applyQuaternion(toLocal);
  const { min, max } = mesh.geometry.boundingBox!;
  const tip = Math.max(
    ...[min.x, max.x].flatMap((x) =>
      [min.y, max.y].flatMap((y) =>
        [min.z, max.z].map((z) => chewing.dot(new THREE.Vector3(x, y, z))),
      ),
    ),
  );
  return {
    uChewing: { value: chewing },
    uOutward: { value: outward.clone().applyQuaternion(toLocal) },
    uTip: { value: tip },
    uFront: { value: Number(id[1]) <= 3 ? 1 : 0 },
  };
}

function toGeometry({ positions, indices }: FlatShape) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setIndex(indices);
  return geometry;
}
