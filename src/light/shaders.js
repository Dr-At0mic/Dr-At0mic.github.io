// Every pass, in the order a frame runs them:
//   aim      (once per picture) let each ray drift to where the picture needs it
//   water    ripples: the 2D wave equation, plus whatever touched it this frame
//   slope    the surface's slope, and the breeze's small waves
//   sheet    the sheet of light, drawn as a mesh: brightness is how much each cell was squeezed
//   court    the floor, the water over it and the sky in the water
//   rays     the same rays seen from the side, for when the camera leans over
//   bloom    glare, then the tone curve

const HEAD = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
`;

/* ---------- aim ---------- */
export const AIM = `${HEAD}
uniform sampler2D uField;
uniform float uCells;
uniform int uSteps;
out vec4 o;

vec2 drift(vec2 p, float t) {
  float h = 0.5 / uCells;
  float gx = texture(uField, p - vec2(h, 0.0)).x * min(1.0, p.x * uCells);
  float gy = texture(uField, p - vec2(0.0, h)).y * min(1.0, p.y * uCells);
  return -vec2(gx, gy) / mix(1.0, texture(uField, p).z, t);
}
void main() {
  vec2 u = (gl_FragCoord.xy - 0.5) / uCells;
  vec2 p = u;
  float dt = 1.0 / float(uSteps);
  for (int i = 0; i < uSteps; i++) {
    float t = float(i) * dt;
    vec2 mid = p + drift(p, t) * dt * 0.5;
    p = clamp(p + drift(mid, t + dt * 0.5) * dt, 0.0, 1.0);
  }
  o = vec4(p - u, 0.0, 1.0);
}`;

/* ---------- water ---------- */
export const WATER = `${HEAD}
uniform sampler2D uState;
uniform vec2 uCell;
uniform float uShift;      // the page scrolled: carry the ripples with the floor
uniform float uDamp;
uniform vec2 uAspect;
uniform vec4 uDrops[16];   // x, y, radius, push — in units of the viewport's height
uniform int uCount;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * uCell;
  vec2 from = uv + vec2(0.0, uShift);
  vec4 s = texture(uState, from);
  float around = texture(uState, from + vec2(uCell.x, 0.0)).r + texture(uState, from - vec2(uCell.x, 0.0)).r
               + texture(uState, from + vec2(0.0, uCell.y)).r + texture(uState, from - vec2(0.0, uCell.y)).r;
  float v = (s.g + (around * 0.25 - s.r) * 1.1) * uDamp;
  float h = (s.r + v) * 0.9993;
  vec2 q = uv * uAspect;
  for (int i = 0; i < uCount; i++) {
    vec2 d = (q - uDrops[i].xy) / uDrops[i].z;
    float r = dot(d, d);
    // a push down in the middle and up around it, so the water's level stays put
    h += uDrops[i].w * (1.0 - r) * exp(-r);
  }
  // open water beyond the edges: let waves leave instead of bouncing
  vec2 e = smoothstep(vec2(0.0), vec2(0.06), uv) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - uv);
  float edge = mix(0.93, 1.0, e.x * e.y);
  if (from.y < 0.0 || from.y > 1.0) { h = 0.0; v = 0.0; }
  o = vec4(h * edge, v * edge, 0.0, 1.0);
}`;

/* ---------- slope ---------- */
export const SLOPE = `${HEAD}
uniform sampler2D uState;
uniform vec2 uCell;
uniform vec2 uView;        // css px
uniform float uUnit;       // viewport height / 900, so waves keep their size
uniform float uTime;
uniform float uScroll;
uniform float uWind;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * uCell;
  vec2 g = vec2(texture(uState, uv + vec2(uCell.x, 0.0)).r - texture(uState, uv - vec2(uCell.x, 0.0)).r,
                texture(uState, uv + vec2(0.0, uCell.y)).r - texture(uState, uv - vec2(0.0, uCell.y)).r);

  vec2 x = ((uv - 0.5) * uView - vec2(0.0, uScroll)) / uUnit;
  x += 26.0 * sin(x.yx * 0.0061 + uTime * vec2(0.11, -0.13)) + 11.0 * sin(x.yx * vec2(0.017, 0.019) + 1.7 - uTime * 0.21);
  vec2 a = vec2(0.0);
  for (int i = 0; i < 15; i++) {
    float f = float(i);
    float ang = f * 2.39996 + 0.4;
    vec2 dir = vec2(cos(ang), sin(ang));
    float len = 62.0 + 96.0 * fract(f * 0.61803 + 0.12);
    float k = 6.28318 / len;
    a += dir * cos(dot(dir, x) * k - uTime * sqrt(k) * 3.0 + f * 1.93) * len * 0.011;
  }
  o = vec4(g, a * 0.27 * uWind);
}`;

/* ---------- where one ray lands: shared by the sheet, the rays and the re-bake ---------- */
const TRANSPORT = /* glsl */ `
uniform sampler2D uMapA;
uniform sampler2D uMapB;
uniform sampler2D uSlope;
uniform float uMapCells;
uniform float uMix;        // 0 → picture A, 1 → picture B
uniform vec2 uFrom;        // the change spreads from here, in patch units
uniform float uFocus;      // 0 → still water, 1 → the picture in focus
uniform vec4 uPatch;       // centre and size, css px from the middle of the screen, y up
uniform float uShear;
uniform vec2 uView;
uniform float uUnit;
uniform float uWeb;
uniform float uShimmer;
uniform float uDepth;

// B-spline in four taps: brightness depends on how these change, so they have to change smoothly
vec4 smoothTap(sampler2D tex, vec2 uv) {
  vec2 size = vec2(textureSize(tex, 0));
  vec2 p = uv * size - 0.5;
  vec2 f = fract(p);
  p -= f;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 s0 = w0 + w1, s1 = 1.0 - s0;
  vec2 c0 = (p - 0.5 + w1 / s0) / size;
  vec2 c1 = (p + 1.5 + w3 / s1) / size;
  return (texture(tex, c0) * s0.x + texture(tex, vec2(c1.x, c0.y)) * s1.x) * s0.y
       + (texture(tex, vec2(c0.x, c1.y)) * s0.x + texture(tex, c1) * s1.x) * s1.y;
}
vec2 toFloor(vec2 p) {
  vec2 q = (p - 0.5) * uPatch.zw;
  q.y = -q.y;
  q.x += uShear * q.y;
  return uPatch.xy + q;
}
float localMix(vec2 u) {
  float d = length((u - uFrom) * vec2(uPatch.z / uPatch.w, 1.0)) / (1.0 + uPatch.z / uPatch.w);
  float m = clamp(uMix * 1.7 - d * 0.7, 0.0, 1.0);
  return m * m * m * (m * (m * 6.0 - 15.0) + 10.0);
}
vec2 aim(vec2 u) {
  vec2 uv = (u * uMapCells + 0.5) / (uMapCells + 1.0);
  return mix(smoothTap(uMapA, uv).xy, smoothTap(uMapB, uv).xy, localMix(u));
}
vec2 land(vec2 u, float colour) {
  vec4 s = smoothTap(uSlope, toFloor(u) / uView + 0.5);
  // the breeze bends light before it is aimed, so the web of bright lines runs through a picture
  // without moving its edges; a touch bends it after, so a touch breaks the picture
  vec2 breeze = s.zw * uWeb * uUnit;
  vec2 rim = smoothstep(vec2(0.0), vec2(0.07), u) * smoothstep(vec2(0.0), vec2(0.07), 1.0 - u);
  vec2 v = u + vec2(breeze.x, -breeze.y) / uPatch.zw * rim;
  vec2 d = aim(v) * uFocus * (1.0 + colour * 0.006);
  return toFloor(v + d) + (s.xy * uDepth + s.zw * uShimmer) * uUnit * (1.0 + colour * 0.05);
}`;

/* ---------- re-bake: freeze a half-finished change, so the next one can start from it ---------- */
export const BAKE = `${HEAD}
${TRANSPORT}
out vec4 o;
void main() {
  vec2 u = (gl_FragCoord.xy - 0.5) / uMapCells;
  o = vec4(aim(u), 0.0, 1.0);
}`;

/* ---------- sheet ---------- */
export const SHEET_VS = `${HEAD}
${TRANSPORT}
uniform int uMesh;
uniform vec2 uSpan;        // half the light map's extent, css px
uniform int uColours;
out vec2 vU;
flat out vec3 vTint;
void main() {
  int side = uMesh + 1;
  vU = vec2(gl_VertexID % side, gl_VertexID / side) / float(uMesh);
  float c = uColours == 1 ? 0.0 : float(gl_InstanceID) - 1.0;
  vTint = uColours == 1 ? vec3(1.0) : vec3(gl_InstanceID == 0, gl_InstanceID == 1, gl_InstanceID == 2);
  gl_Position = vec4(land(vU, c) / uSpan, 0.0, 1.0);
}`;
export const SHEET_FS = `${HEAD}
uniform float uArea;       // the patch's area in light-map pixels
in vec2 vU;
flat in vec3 vTint;
out vec4 o;
void main() {
  vec2 a = dFdx(vU), b = dFdy(vU);
  float squeeze = abs(a.x * b.y - a.y * b.x) * uArea;
  vec2 e = smoothstep(vec2(0.0), vec2(0.018), vU) * smoothstep(vec2(0.0), vec2(0.018), 1.0 - vU);
  o = vec4(vTint * min(squeeze, 20.0) * e.x * e.y, 1.0);
}`;

/* ---------- court ---------- */
export const COURT = `${HEAD}
uniform sampler2D uSlope;
uniform sampler2D uLight;
uniform sampler2D uGlow;
uniform sampler2D uStone;
uniform vec2 uRes;
uniform vec2 uView;
uniform vec2 uSpan;
uniform float uUnit;
uniform float uScroll;
uniform vec3 uEye;
uniform mat3 uBasis;       // right, up, forward
uniform vec2 uTan;
uniform vec3 uSun;
uniform vec3 uSky;
uniform vec3 uBounce;
uniform float uSurface;    // the water's height over the floor, css px
uniform float uLean;
uniform float uTime;
uniform vec4 uGroove;      // column width, gutter, origin x, row height
uniform sampler2D uLeaf;
uniform float uLeafiness;
uniform float uNight;
uniform vec4 uPatch;
uniform float uShear;
out vec4 o;

vec3 stone(vec2 page) {
  vec4 a = texture(uStone, page / (1180.0 * uUnit));
  vec4 b = texture(uStone, page / (397.0 * uUnit) + 0.37);
  // red oxide, rubbed with coconut oil for a few generations
  float cloud = a.r * 0.65 + b.r * 0.35;
  vec3 c = mix(vec3(0.27, 0.050, 0.027), vec3(0.45, 0.098, 0.052), smoothstep(0.25, 0.8, cloud));
  c *= 0.93 + 0.14 * b.g;
  c = mix(c, vec3(0.16, 0.022, 0.014), a.b * 0.55);
  // the grooves it was scored with while still wet, one per column
  vec2 g = vec2(page.x - uGroove.z, page.y);
  vec2 w = vec2(fwidth(page.x), fwidth(page.y)) + 0.001;
  vec2 cell = vec2(uGroove.x, uGroove.w);
  vec2 d = abs(fract(g / cell + 0.5) - 0.5) * cell;
  vec2 line = 1.0 - smoothstep(vec2(0.35), vec2(0.35) + w * 1.1, d);
  vec2 lip = 1.0 - smoothstep(vec2(1.0), vec2(1.0) + w * 1.6, abs(fract((g - 1.2) / cell + 0.5) - 0.5) * cell);
  c *= 1.0 - 0.62 * max(line.x, line.y);
  c *= 1.0 + 0.16 * max(lip.x, lip.y);
  return c;
}

void main() {
  vec2 ndc = gl_FragCoord.xy / uRes * 2.0 - 1.0;
  vec3 dir = normalize(uBasis * vec3(ndc * uTan, 1.0));
  vec3 col = vec3(0.0);
  float down = -dir.z;
  if (down > 0.001) {
    vec2 onWater = uEye.xy + dir.xy * (uEye.z - uSurface) / down;
    vec2 onFloor = uEye.xy + dir.xy * uEye.z / down;
    vec2 wuv = onWater / uView + 0.5;
    vec4 s = texture(uSlope, clamp(wuv, 0.0, 1.0));
    vec2 slope = s.xy * 1.25 + s.zw * 0.05;
    vec2 hit = onFloor + slope * 92.0 * uUnit;

    vec2 luv = hit / (2.0 * uSpan) + 0.5;
    vec2 in2 = smoothstep(vec2(0.0), vec2(0.02), luv) * smoothstep(vec2(0.0), vec2(0.02), 1.0 - luv);
    vec3 light = texture(uLight, luv).rgb * in2.x * in2.y;
    vec3 glow = texture(uGlow, luv).rgb;

    // palm fronds leaning over the courtyard, moving in the same wind
    vec2 pp = hit - uPatch.xy;
    pp.x -= uShear * pp.y;
    float span = min(max(uPatch.z, uPatch.w), 1.15 * min(uPatch.z, uPatch.w));
    vec2 lu = vec2(pp.x, -pp.y) / span;
    vec2 half2 = 0.5 * uPatch.zw / span;
    vec2 sway = vec2(sin(uTime * 0.53) + 0.5 * sin(uTime * 1.31 + 1.0), cos(uTime * 0.47) + 0.4 * sin(uTime * 1.7)) * 0.009;
    // one palm keeps to the top right corner of the light, the other to the bottom left
    float leaf = min(texture(uLeaf, clamp(vec2(1.0, 0.0) + lu - vec2(half2.x, -half2.y) + sway, vec2(0.3, 0.002), vec2(0.998, 0.7))).r,
                     texture(uLeaf, clamp(vec2(0.0, 1.0) + lu + vec2(half2.x, -half2.y) - sway * 0.7, vec2(0.002, 0.7), vec2(0.5, 0.998))).r);
    light *= mix(1.0, leaf, uLeafiness);

    vec2 page = vec2(hit.x, -hit.y + uScroll);
    vec3 albedo = stone(page);
    // eyes lose red by moonlight
    albedo = mix(albedo, dot(albedo, vec3(0.3, 0.5, 0.2)) * vec3(0.95, 1.05, 1.35), uNight * 0.72);
    float far = length(onFloor / (uView * 0.5));
    float shade = 1.0 / (1.0 + 0.16 * far * far);

    col = albedo * (uSky * shade + uBounce * glow * 0.35);
    col += albedo * uSun * light * mix(1.5, 1.0, uNight);
    // polish and a little silt: some of the light comes straight back
    col += uSun * light * (0.045 + 0.02 * light) * mix(1.0, 2.1, uNight);

    // the surface itself
    vec3 n = normalize(vec3(-slope * 1.5, 1.0));
    float fres = 0.02 + 0.98 * pow(1.0 - clamp(-dot(dir, n), 0.0, 1.0), 5.0);
    col = mix(col, uSky * 2.4, fres * smoothstep(0.05, 0.6, uLean));
    // only a touch is steep enough to catch the sun
    col += uSun * smoothstep(0.03, 0.22, dot(s.xy, normalize(vec2(0.5, 0.86)))) * 0.16;
    col *= 1.0 / (1.0 + uLean * max(far - 1.3, 0.0) * 1.1);
  }
  o = vec4(col, 1.0);
}`;

/* ---------- rays ---------- */
export const RAYS_VS = `${HEAD}
${TRANSPORT}
uniform vec3 uEye;
uniform mat3 uBasis;
uniform vec2 uTan;
uniform float uSurface;
uniform vec2 uSunLean;
uniform vec2 uGrid;
out float vDown;
out float vKeep;
void main() {
  int ray = gl_VertexID >> 1;
  int across = int(uGrid.x);
  vec2 cell = vec2(ray % across, ray / across);
  vec2 jit = fract(sin(vec2(dot(cell, vec2(12.9898, 78.233)), dot(cell, vec2(39.346, 11.135)))) * 43758.5453);
  vec2 u = (cell + 0.5 + (jit - 0.5) * 0.7) / uGrid;
  float end = float(gl_VertexID & 1);
  vec3 top = vec3(toFloor(u) + uSunLean * uSurface, uSurface);
  vec3 foot = vec3(land(u, 0.0), 0.0);
  vec3 p = mix(top, foot, end) - uEye;
  vec3 c = vec3(dot(p, uBasis[0]), dot(p, uBasis[1]), dot(p, uBasis[2]));
  gl_Position = vec4(c.xy / uTan, 0.0, c.z);
  vDown = end;
  vec2 e = smoothstep(vec2(0.0), vec2(0.03), u) * smoothstep(vec2(0.0), vec2(0.03), 1.0 - u);
  vKeep = e.x * e.y * (0.55 + 0.9 * jit.x);
}`;
export const RAYS_FS = `${HEAD}
uniform vec3 uColour;
in float vDown;
in float vKeep;
out vec4 o;
void main() {
  float a = mix(0.35, 1.0, vDown * vDown) + 0.9 * exp(-vDown * 26.0);
  o = vec4(uColour * a * vKeep, 1.0);
}`;

/* ---------- bloom ---------- */
export const DOWN = `${HEAD}
uniform sampler2D uTex;
uniform vec2 uTexel;       // of the source
uniform float uKnee;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * uTexel * 2.0;
  vec3 c = texture(uTex, uv).rgb * 4.0;
  c += texture(uTex, uv + uTexel * vec2(-1, -1)).rgb + texture(uTex, uv + uTexel * vec2(1, -1)).rgb;
  c += texture(uTex, uv + uTexel * vec2(-1, 1)).rgb + texture(uTex, uv + uTexel * vec2(1, 1)).rgb;
  c /= 8.0;
  if (uKnee > 0.0) {
    float l = max(c.r, max(c.g, c.b));
    c *= smoothstep(uKnee * 0.4, uKnee * 2.0, l);
    c /= 1.0 + l * 0.12;
  }
  o = vec4(c, 1.0);
}`;
export const UP = `${HEAD}
uniform sampler2D uTex;
uniform vec2 uTexel;       // of the source
uniform vec2 uOut;
uniform float uGain;
out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy * uOut;
  vec3 c = texture(uTex, uv).rgb * 4.0;
  c += (texture(uTex, uv + uTexel * vec2(1, 0)).rgb + texture(uTex, uv - uTexel * vec2(1, 0)).rgb
      + texture(uTex, uv + uTexel * vec2(0, 1)).rgb + texture(uTex, uv - uTexel * vec2(0, 1)).rgb) * 2.0;
  c += texture(uTex, uv + uTexel).rgb + texture(uTex, uv - uTexel).rgb
     + texture(uTex, uv + uTexel * vec2(1, -1)).rgb + texture(uTex, uv + uTexel * vec2(-1, 1)).rgb;
  o = vec4(c / 16.0 * uGain, 1.0);
}`;
export const FINISH = `${HEAD}
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uRes;
uniform float uTime;
uniform float uExposure;
uniform float uDim;        // the shade that falls on the left when a case study is open, and the load
out vec4 o;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
vec3 curve(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 c = texture(uScene, uv).rgb + texture(uBloom, uv).rgb;
  c = curve(c * uExposure * uDim);
  c = pow(c, vec3(1.0 / 2.2));
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 130.0;
  o = vec4(c, 1.0);
}`;

/* ---------- the stone, baked once into a tile that repeats ---------- */
export const STONE = `${HEAD}
uniform float uSize;
out vec4 o;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p, float per) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define H(a) hash(mod(i + a, per) + per)
  return mix(mix(H(vec2(0, 0)), H(vec2(1, 0)), f.x), mix(H(vec2(0, 1)), H(vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p, float per) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 6; i++) { s += a * noise(p, per); p *= 2.0; per *= 2.0; a *= 0.5; }
  return s;
}
void main() {
  vec2 p = gl_FragCoord.xy / uSize;
  float warp = fbm(p * 4.0, 4.0);
  float cloud = fbm(p * 5.0 + vec2(warp * 2.0, fbm(p * 4.0 + 7.0, 4.0) * 2.0), 5.0);
  float grain = fbm(p * 90.0, 90.0);
  // hairline crazing, where the ridges of a warped noise meet
  float ridge = abs(fbm(p * 7.0 + 3.1, 7.0) - 0.5);
  float craze = (1.0 - smoothstep(0.0, 0.0045, ridge)) * smoothstep(0.5, 0.62, fbm(p * 3.0 + 1.3, 3.0));
  o = vec4(smoothstep(0.2, 0.8, cloud), grain, craze, 1.0);
}`;
