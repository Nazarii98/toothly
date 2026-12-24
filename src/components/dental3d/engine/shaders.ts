/*
 * One small physically based shader instead of three's general one: it compiles
 * faster, is light enough for low-end phones and needs no environment maps.
 *
 * All directions are in view space: the studio stays put, the jaws turn.
 */

export const SURFACE_VERTEX = `
varying vec3 vNormal;
varying vec3 vEye;
varying vec3 vAlbedo;
#ifdef GUM
varying vec3 vLocal;
#else
uniform vec3 uChewing;
uniform vec3 uOutward;
uniform float uTip;
uniform float uFront;
varying float vCover;
#endif
void main() {
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalMatrix * normal;
  vEye = -viewPosition.xyz;
  vAlbedo = color.rgb;
#ifdef GUM
  vLocal = position;
#else
  // Where a status shows: all over the chewing surface, or the face of a front
  // tooth, thinning out towards the neck so that the enamel stays visible.
  float below = uTip - dot(position, uChewing);
  float chewing = smoothstep(-0.1, 0.75, dot(normal, uChewing));
  float face = smoothstep(-0.1, 0.65, dot(normal, uOutward));
  float height = 1.0 - smoothstep(mix(0.8, 1.6, uFront), mix(6.2, 8.4, uFront), below);
  vCover = height * mix(0.42, 1.0, mix(chewing, max(chewing, face), uFront));
#endif
  gl_Position = projectionMatrix * viewPosition;
}`;

export const SURFACE_FRAGMENT = `
uniform vec3 uBackground;
uniform float uFade;
varying vec3 vNormal;
varying vec3 vEye;
varying vec3 vAlbedo;
#ifdef GUM
varying vec3 vLocal;
#else
uniform vec3 uTint;
uniform float uTintAmount;
uniform vec3 uHighlight;
uniform float uPress;
varying float vCover;
#endif

const vec3 KEY = vec3(-0.41, 0.62, 0.67);
const vec3 RIM = vec3(0.30, 0.66, -0.69);

// Brightness of a rectangular light seen in direction d; blur grows with
// roughness and spreads the same energy over a larger area.
float panel(vec3 d, vec3 center, vec3 right, vec2 halfSize, float blur) {
  float facing = dot(d, center);
  vec2 p = vec2(dot(d, right), dot(d, cross(center, right))) / max(facing, 0.05);
  vec2 edge = 1.0 - smoothstep(halfSize - blur, halfSize + blur, abs(p));
  return edge.x * edge.y * step(0.05, facing)
    * halfSize.x * halfSize.y / ((halfSize.x + blur * 0.5) * (halfSize.y + blur * 0.5));
}

vec3 studio(vec3 d, float roughness) {
  float blur = 0.03 + roughness * 0.75;
  float up = smoothstep(-0.7 - roughness, 0.8 + roughness, d.y);
  vec3 light = mix(vec3(0.30, 0.25, 0.24), vec3(0.62, 0.66, 0.72), up);
  // Key softbox, tall side strip, thin strip near the viewer.
  light += vec3(7.5, 7.3, 7.0) * panel(d, KEY, vec3(0.853, 0.0, 0.522), vec2(0.34, 0.20), blur);
  light += vec3(2.4, 2.6, 2.9) * panel(d, vec3(0.86, 0.10, 0.50), vec3(0.503, 0.0, -0.865), vec2(0.13, 0.62), blur);
  light += vec3(1.5) * panel(d, vec3(0.0, -0.45, 0.893), vec3(1.0, 0.0, 0.0), vec2(0.5, 0.06), blur);
  return light;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vEye);
  vec3 albedo = vAlbedo;

#ifdef GUM
  // Fine unevenness of living tissue: bent waves, no texture needed.
  vec3 wave = sin(vLocal.yzx * 2.3 + 1.9 * sin(vLocal.zxy * 1.35));
  N = normalize(N + 0.055 * wave);
  albedo *= vec3(0.86, 0.72, 0.73) * (1.0 + 0.06 * wave.x * wave.y);
#endif

  float NoV = clamp(dot(N, V), 0.0, 1.0);
  float edge = 1.0 - NoV;
  float shade = dot(albedo, vec3(0.2126, 0.7152, 0.0722));

#ifndef GUM
#ifdef METAL
  float stain = uTintAmount;
#else
  float stain = uTintAmount * (0.06 + 0.86 * vCover);
#endif
  // Like a glaze: the baked shading keeps the relief under the colour.
  albedo = mix(albedo, uTint * clamp(shade * 1.32, 0.16, 0.94), stain);
#endif

  // Light entering the tissue comes out around the terminator, warmer.
  float key = dot(N, KEY);
  vec3 scatter = SCATTER;
  vec3 diffuse = vec3(1.10, 1.06, 1.0) * clamp((key + scatter) / (1.0 + scatter), 0.0, 1.0);
  diffuse += mix(vec3(0.34, 0.28, 0.27), vec3(0.46, 0.48, 0.52), 0.5 + 0.5 * N.y);
  diffuse += 0.22 * vec3(0.9, 0.95, 1.0) * max(0.0, 0.7 * N.x + 0.7 * N.z);
  diffuse += 0.35 * max(0.0, dot(N, RIM));

  vec3 R = reflect(-V, N);
  float fresnel = 0.045 + 0.60 * edge * edge * edge * edge * edge;
  // Crevices, dark in the baked shading, must not mirror the lights.
  float open = smoothstep(0.02, OPEN_AT, shade);

  // Broad, soft part of the highlight.
  float sheen = max(0.0, dot(R, KEY));
  sheen *= sheen;
  sheen *= sheen;
#ifndef GUM
  // White light would wash out a status colour.
  sheen *= 1.0 - 0.7 * stain;
#endif

#if defined(METAL)
  // Polished metal lives from contrast: a dark floor under a bright room.
  vec3 metal = mix(uTint * vec3(1.30, 1.10, 0.95), vec3(1.0, 0.95, 0.86), 0.10 + 0.55 * edge * edge * edge);
  float horizon = mix(0.40, 1.30, smoothstep(-0.45, 0.35, R.y + 0.12 * R.x));
  vec3 color = albedo * diffuse * 0.20
    + metal * studio(R, 0.20) * horizon * (0.25 + 0.75 * open)
    + studio(R, 0.05) * fresnel * open;
#else
  vec3 color = albedo * diffuse
    + (studio(R, COAT_ROUGHNESS) * fresnel * COAT + sheen * vec3(0.10, 0.098, 0.094)) * open;
#endif

  float alpha = 1.0;
#ifndef GUM
  color += uHighlight * uPress * (0.10 + 0.8 * edge * edge);
#endif
#ifdef GHOST
  alpha = clamp(0.14 + 0.75 * edge * sqrt(edge) + 0.3 * uPress
    + 0.5 * dot(studio(R, 0.1) * fresnel, vec3(0.33)), 0.0, 1.0);
#endif
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uBackground, uFade);
  #include <colorspace_fragment>
}`;

export const OVERLAY_VERTEX = `
uniform vec2 uCenter;
uniform mat2 uFrame;
uniform float uDepth;
varying float vLayer;
void main() {
  vLayer = position.z;
  gl_Position = vec4(uCenter + uFrame * position.xy, uDepth, 1.0);
}`;

export const OVERLAY_FRAGMENT = `
uniform vec3 uInk;
uniform vec3 uHalo;
uniform float uOpacity;
varying float vLayer;
void main() {
  gl_FragColor = vec4(mix(uHalo, uInk, step(0.5, vLayer)), uOpacity);
  #include <colorspace_fragment>
}`;

export const RING_VERTEX = `
uniform vec3 uChewing;
uniform float uTip;
uniform vec2 uPoint;
uniform float uWidth;
void main() {
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  // Closer to the viewer than the neighbours, which touch the crown, but not
  // so close at the root that it shows through the gum.
  float below = uTip - dot(position, uChewing);
  float lift = mix(3.0, 0.0, smoothstep(3.0, 7.0, below));
  viewPosition.xyz *= 1.0 - lift / length(viewPosition.xyz);
  gl_Position = projectionMatrix * viewPosition;
  vec2 outward = normalize(normalMatrix * normal).xy;
  gl_Position.xy += outward * uWidth * uPoint * gl_Position.w;
}`;

export const RING_FRAGMENT = `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uFade;
void main() {
  gl_FragColor = vec4(uColor, uOpacity * (1.0 - uFade));
  #include <colorspace_fragment>
}`;
