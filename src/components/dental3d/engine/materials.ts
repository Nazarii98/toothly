import * as THREE from "three";
import {
  OVERLAY_FRAGMENT,
  OVERLAY_VERTEX,
  RING_FRAGMENT,
  RING_VERTEX,
  SURFACE_FRAGMENT,
  SURFACE_VERTEX,
} from "./shaders";

/** Lets a jaw disappear into the background without sorting its triangles. */
export interface FadeUniforms {
  uBackground: { value: THREE.Color };
  uFade: { value: number };
}

/** Per-tooth look, changed without recompiling anything. */
export interface ToothUniforms extends FadeUniforms {
  uTint: { value: THREE.Color };
  uTintAmount: { value: number };
  uHighlight: { value: THREE.Color };
  uPress: { value: number };
  /** Directions in the tooth's own space: to the other jaw and to the cheek. */
  uChewing: { value: THREE.Vector3 };
  uOutward: { value: THREE.Vector3 };
  /** How far the crown reaches along `uChewing`, in mm. */
  uTip: { value: number };
  /** 1 for incisors and canines, whose face is what one looks at. */
  uFront: { value: number };
}

export type ToothKind = "enamel" | "metal" | "ghost";

const TOOTH_DEFINES: Record<ToothKind, Record<string, string>> = {
  enamel: {},
  metal: { METAL: "" },
  ghost: { GHOST: "" },
};

/** Enamel: a glossy coat over a slightly translucent body. */
export function createToothMaterial(uniforms: ToothUniforms, kind: ToothKind) {
  const material = new THREE.ShaderMaterial({
    vertexShader: SURFACE_VERTEX,
    fragmentShader: SURFACE_FRAGMENT,
    defines: {
      SCATTER: "vec3(0.42, 0.34, 0.27)",
      COAT_ROUGHNESS: "0.09",
      COAT: "1.0",
      OPEN_AT: "0.42",
      ...TOOTH_DEFINES[kind],
    },
    vertexColors: true,
    transparent: kind === "ghost",
  });
  // Assigned rather than passed in: the constructor would copy the objects.
  material.uniforms = { ...uniforms };
  return material;
}

/** Gums: soft, wet tissue. */
export function createGumMaterial(uniforms: FadeUniforms) {
  const material = new THREE.ShaderMaterial({
    vertexShader: SURFACE_VERTEX,
    fragmentShader: SURFACE_FRAGMENT,
    defines: {
      GUM: "",
      SCATTER: "vec3(0.65, 0.30, 0.26)",
      COAT_ROUGHNESS: "0.14",
      COAT: "1.25",
      OPEN_AT: "0.22",
    },
    vertexColors: true,
  });
  material.uniforms = { ...uniforms };
  return material;
}

/**
 * A flat outline around a crown. Its layers are drawn from the inside out and
 * each one leaves out the pixels of those before it. Without a colour a layer
 * only reserves its pixels: the crown's own.
 */
export function createRingMaterial(
  uniforms: Pick<ToothUniforms, "uChewing" | "uTip" | "uFade"> & {
    uPoint: { value: THREE.Vector2 };
    uOpacity: { value: number };
  },
  /** Distance in points from the crown to the layer's outer edge. */
  width: number,
  color?: { value: THREE.Color },
) {
  const material = new THREE.ShaderMaterial({
    vertexShader: RING_VERTEX,
    fragmentShader: RING_FRAGMENT,
    transparent: true,
    depthWrite: false,
    colorWrite: color !== undefined,
    toneMapped: false,
    stencilWrite: true,
    stencilRef: 1,
    stencilFunc: THREE.NotEqualStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp,
  });
  material.uniforms = {
    ...uniforms,
    uWidth: { value: width },
    uColor: color ?? { value: new THREE.Color() },
  };
  return material;
}

/** Numbers and arrows: flat shapes placed in screen space over the model. */
export function createOverlayMaterial(colors: {
  uInk: { value: THREE.Color };
  uHalo: { value: THREE.Color };
}) {
  const material = new THREE.ShaderMaterial({
    vertexShader: OVERLAY_VERTEX,
    fragmentShader: OVERLAY_FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  material.uniforms = {
    ...colors,
    uCenter: { value: new THREE.Vector2() },
    uFrame: { value: new THREE.Matrix2() },
    uDepth: { value: 0 },
    uOpacity: { value: 1 },
  };
  return material;
}
