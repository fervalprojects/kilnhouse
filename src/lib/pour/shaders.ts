import { dewFragmentHead, dewVertexHead } from "@/lib/cold/dew";
import { innerRadius } from "./glass";

// Colours here are what ends up on screen (sRGB), and the output is premultiplied: light
// can be added over the page without covering it.

/** The window is up on the left; a lamp glows behind the glass. */
const light = /* glsl */ `
  const vec3 WINDOW = vec3(-0.62, 0.55, 0.56);
`;

const surfaceVertex = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormalView;
  varying vec3 vView;
  void main() {
    vLocal = position;
    vNormalView = normalMatrix * normal;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vView = -view.xyz;
    gl_Position = projectionMatrix * view;
  }
`;

export const beerVertex = surfaceVertex;
export const beerFragment = /* glsl */ `
  ${light}
  uniform vec3 uBeer;
  uniform vec3 uFoam;
  uniform float uLevel;
  uniform float uBusy;
  uniform float uTime;
  varying vec3 vLocal;
  varying vec3 vNormalView;
  varying vec3 vView;

  float cloud(vec2 p) {
    return sin(p.x * 3.1 + sin(p.y * 2.3 + uTime * 1.7) * 1.4) * sin(p.y * 4.2 - uTime * 2.6 + p.x) * 0.5 + 0.5;
  }

  void main() {
    // The rising surface, a little restless while beer falls into it.
    float angle = atan(vLocal.x, vLocal.z);
    float wave = sin(angle * 5.0 + uTime * 9.0) * 0.0025 * uBusy;
    if (vLocal.y > uLevel + wave) discard;

    vec3 normal = normalize(vNormalView);
    float facing = max(dot(normal, normalize(vView)), 0.0);
    float depth = uLevel - vLocal.y;

    // A glass of beer is a lens: bright in the middle, dense along the edges, and a thin
    // bright line where the light slips around the side.
    vec3 dense = uBeer * uBeer * 0.62;
    vec3 glow = mix(uBeer, vec3(1.0, 0.93, 0.74), 0.24 * dot(uBeer, vec3(0.333)) * 1.6);
    vec3 colour = mix(dense, uBeer, smoothstep(0.12, 0.62, facing));
    float lamp = exp(-pow((normal.x + 0.12) * 1.9, 2.0)) * (0.55 + 0.45 * smoothstep(0.0, 0.5, vLocal.y));
    colour = mix(colour, glow, lamp * 0.75);
    colour += uBeer * smoothstep(0.3, 0.12, facing) * smoothstep(0.02, 0.14, facing) * 0.35;
    // The foam shades it from above, the counter lights it from below.
    colour *= 0.78 + 0.22 * smoothstep(0.0, 0.12, depth);
    colour += uBeer * smoothstep(0.17, 0.085, vLocal.y) * 0.22;
    // Stirred up where the stream goes in.
    float stirred = uBusy * exp(-depth * 7.0) * cloud(vec2(angle * 2.0, vLocal.y * 26.0));
    colour = mix(colour, mix(uBeer, uFoam, 0.7), stirred * 0.55);
    gl_FragColor = vec4(colour, 1.0);
  }
`;

/** uv is all this needs: x goes around, y up the side and then in to the middle. */
export const foamVertex = /* glsl */ `
  ${innerRadius}
  uniform float uLevel;
  uniform float uTop;
  varying vec2 vFoamUv;
  varying vec3 vNormalView;
  varying vec3 vAround;
  varying vec3 vOutwards;
  varying float vUp;
  void main() {
    float angle = uv.x * 6.28318;
    vec2 around = vec2(sin(angle), cos(angle));
    const float SIDE = 0.35;
    float head = uTop - uLevel;
    float dome = min(0.026, head * 0.32);
    float wall = min(uv.y / SIDE, 1.0);
    float out_ = 1.0 - max(0.0, uv.y - SIDE) / (1.0 - SIDE);
    float y = mix(uLevel - 0.012, uTop, wall) + dome * (1.0 - out_ * out_ * out_);
    float radius = (innerRadius(mix(uLevel - 0.012, uTop, wall)) - 0.003) * out_;
    float cap = step(SIDE + 0.001, uv.y);
    vec3 normal_ = normalize(mix(vec3(around.x, 0.0, around.y),
      vec3(around.x * out_ * out_ * 0.6, 1.0, around.y * out_ * out_ * 0.6), cap));
    vec3 place = vec3(around.x * radius, y, around.y * radius);
    vFoamUv = mix(vec2(uv.x * 5.0, y * 3.2), place.xz * 3.2, cap);
    vUp = wall;
    vNormalView = normalMatrix * normal_;
    vAround = normalMatrix * mix(vec3(around.y, 0.0, -around.x), vec3(1.0, 0.0, 0.0), cap);
    vOutwards = normalMatrix * mix(vec3(0.0, 1.0, 0.0), vec3(0.0, 0.0, 1.0), cap);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }
`;
export const foamFragment = /* glsl */ `
  ${light}
  uniform sampler2D uBubbles;
  uniform vec3 uBeer;
  uniform vec3 uFoam;
  varying vec2 vFoamUv;
  varying vec3 vNormalView;
  varying vec3 vAround;
  varying vec3 vOutwards;
  varying float vUp;
  void main() {
    vec2 here = texture2D(uBubbles, vFoamUv).rg;
    const float STEP = 1.5 / 512.0;
    float slopeX = here.g - texture2D(uBubbles, vFoamUv + vec2(STEP, 0.0)).g;
    float slopeY = here.g - texture2D(uBubbles, vFoamUv + vec2(0.0, STEP)).g;
    vec3 normal = normalize(normalize(vNormalView)
      + (normalize(vAround) * slopeX + normalize(vOutwards) * slopeY) * 1.5);
    float lit = dot(normal, normalize(WINDOW)) * 0.5 + 0.5;
    vec3 colour = uFoam * mix(0.62, 1.06, lit) * mix(0.8, 1.06, here.r);
    // Beer still draining out of the bottom of it.
    colour = mix(mix(colour, uBeer, 0.5), colour, smoothstep(0.0, 0.4, vUp));
    gl_FragColor = vec4(min(colour, 1.0), 1.0);
  }
`;

/** A tube laid along the fall. uv.y goes from its tail to its front. */
export const streamVertex = /* glsl */ `
  uniform vec3 uLip;
  uniform vec3 uLanding;
  uniform float uFront;
  uniform float uTail;
  uniform float uSize;
  uniform float uTime;
  varying vec3 vNormalView;
  varying vec3 vView;
  varying float vFall;
  varying float vTurn;

  // It leaves the can slowly: the fall is mostly gravity.
  const float PUSH = 0.22;
  vec3 fallAt(float t) {
    return vec3(mix(uLip.xz, uLanding.xz, t), mix(uLip.y, uLanding.y, t * PUSH + t * t * (1.0 - PUSH))).xzy;
  }

  void main() {
    float t = mix(uTail, uFront, uv.y);
    vec3 centre = fallAt(t);
    vec3 along = normalize(fallAt(t + 0.02) - fallAt(t - 0.02));
    vec3 side = vec3(0.0, 0.0, 1.0);
    vec3 up = normalize(cross(side, along));

    // The same beer per second everywhere, so it gets thinner as it speeds up.
    float speed = PUSH + 2.0 * t * (1.0 - PUSH);
    float neck = pow(PUSH * 1.6 / (speed + PUSH * 0.6), 0.36);
    float angle = uv.x * 6.28318;
    float turn = angle + t * 5.0 - uTime * 2.0;
    float ripple = 1.0 + 0.13 * sin(turn * 2.0) + 0.07 * sin(t * 34.0 - uTime * 17.0)
      + 0.05 * sin(turn * 3.0 + t * 21.0 - uTime * 11.0);
    // Round ends while it's still falling or already over.
    float fromFront = (uFront - t) / 0.12;
    float fromTail = (t - uTail) / 0.14;
    float ends = mix(1.0, sqrt(clamp(fromFront, 0.0, 1.0)), step(uFront, 0.999))
      * mix(1.0, sqrt(clamp(fromTail, 0.0, 1.0)), step(0.001, uTail));
    // Wide and flat over the lip, round further down.
    float flat_ = 1.0 - smoothstep(0.0, 0.35, t);
    float radius = uSize * 0.031 * neck * ripple * ends;
    vec3 out_ = side * cos(angle) * (1.0 + flat_ * 0.7) + up * sin(angle) * (1.0 - flat_ * 0.35);
    // It spreads where it lands.
    radius *= 1.0 + 0.7 * smoothstep(0.93, 1.0, t);

    vec4 view = viewMatrix * vec4(centre + out_ * radius, 1.0);
    vNormalView = mat3(viewMatrix) * normalize(out_);
    vView = -view.xyz;
    vFall = t;
    vTurn = turn;
    gl_Position = projectionMatrix * view;
  }
`;
export const streamFragment = /* glsl */ `
  ${light}
  uniform vec3 uBeer;
  uniform vec3 uFoam;
  uniform float uTime;
  varying vec3 vNormalView;
  varying vec3 vView;
  varying float vFall;
  varying float vTurn;
  void main() {
    vec3 normal = normalize(vNormalView);
    vec3 view = normalize(vView);
    float facing = max(dot(normal, view), 0.0);
    vec3 thin = mix(uBeer, vec3(1.0, 0.95, 0.8), 0.2);
    vec3 colour = mix(uBeer * uBeer * 0.8, thin, smoothstep(0.05, 0.75, facing));
    // Strands of air wound around it.
    float strands = smoothstep(0.55, 1.0, sin(vTurn * 2.0 + vFall * 16.0 - uTime * 9.0));
    colour = mix(colour, uFoam, strands * (0.14 + 0.36 * vFall));
    vec3 half_ = normalize(normalize(WINDOW) + view);
    colour += vec3(1.0, 0.95, 0.85) * pow(max(dot(normal, half_), 0.0), 60.0) * 0.85;
    float alpha = 0.95;
    gl_FragColor = vec4(min(colour, 1.0) * alpha, alpha);
  }
`;

/** Strings of bubbles. aSite: angle, distance from the axis (0 to 1), height it starts at.
 *  aBubble: place in its string, size. */
export const stringsVertex = /* glsl */ `
  ${innerRadius}
  attribute vec3 aSite;
  attribute vec2 aBubble;
  uniform float uTime;
  uniform float uLevel;
  uniform float uPixels;
  varying float vAlpha;
  void main() {
    float life = fract(aBubble.x + uTime * 0.16);
    // They grow on the way up, and so they speed up.
    float y = aSite.z + (0.9 - aSite.z) * life * (0.55 + 0.45 * life);
    float angle = aSite.x + sin(y * 30.0 + aSite.x * 9.0 + uTime) * 0.016;
    float radius = innerRadius(y) * aSite.y;
    vec4 view = modelViewMatrix * vec4(sin(angle) * radius, y, cos(angle) * radius, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = (0.0045 + 0.007 * life) * aBubble.y * uPixels * (10.0 / -view.z);
    vAlpha = smoothstep(uLevel, uLevel - 0.02, y) * smoothstep(0.0, 0.05, life);
  }
`;
export const stringsFragment = /* glsl */ `
  uniform vec3 uFoam;
  varying float vAlpha;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0 || vAlpha < 0.01) discard;
    float rim = smoothstep(0.35, 0.8, r) * smoothstep(1.0, 0.85, r);
    float shine = smoothstep(0.5, 0.0, length(p - vec2(-0.3, -0.35)));
    float alpha = min(1.0, 0.18 + rim * 0.6 + shine * 0.8) * vAlpha;
    gl_FragColor = vec4(uFoam * alpha, alpha);
  }
`;

/** Condensation on the outside, up to the level of the cold beer. Uses the can's maps. */
export const beadsVertex = /* glsl */ `
  ${dewVertexHead}
  varying vec3 vNormalView;
  varying vec3 vView;
  varying float vHeight;
  void main() {
    vDewUv = vec2(uv.x, 1.0 - position.y);
    vDewRight = normalMatrix * vec3(position.z, 0.0, -position.x);
    vNormalView = normalMatrix * normal;
    vHeight = position.y;
    vec4 view = modelViewMatrix * vec4(position + normal * 0.001, 1.0);
    vView = -view.xyz;
    gl_Position = projectionMatrix * view;
  }
`;
export const beadsFragment = /* glsl */ `
  ${dewFragmentHead}
  ${light}
  uniform float uLevel;
  uniform vec3 uBeer;
  varying vec3 vNormalView;
  varying vec3 vView;
  varying float vHeight;
  void main() {
    float cold = smoothstep(uLevel + 0.015, uLevel - 0.05, vHeight) * smoothstep(0.05, 0.1, vHeight);
    if (cold < 0.01 || uFrost < 0.01) discard;
    Dew dew = readDew();
    vec3 surface = normalize(vNormalView);
    vec3 normal = dewNormal(surface, dew.normal);
    vec3 half_ = normalize(normalize(WINDOW) + normalize(vView));
    float glint = pow(max(dot(normal, half_), 0.0), 140.0) * dew.bead;
    // Dark at the top of each bead, the beer's own light at the bottom: it's upside down.
    float shade = dew.wall * 0.3;
    vec3 caustic = (uBeer * 0.6 + 0.14) * dew.lower * 0.6;
    float mist = dew.mist * 0.12;
    float alpha = clamp(shade + mist + glint, 0.0, 1.0);
    gl_FragColor = vec4(caustic + vec3(0.93, 0.95, 0.97) * mist + vec3(glint), alpha) * cold;
  }
`;

/** On the counter: the shadow the glass stands in, and the light that comes through it. */
export const poolVertex = /* glsl */ `
  varying vec2 vPlace;
  void main() {
    vPlace = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
export const poolFragment = /* glsl */ `
  uniform vec3 uBeer;
  uniform float uFill;
  uniform float uTime;
  varying vec2 vPlace;
  void main() {
    float r = length(vPlace);
    float shadow = 0.62 * (1.0 - smoothstep(0.12, 0.34, r));
    // The window is on the left, so the light falls to the right.
    vec2 p = vPlace - vec2(0.2 * uFill, -0.05);
    float spread = mix(0.16, 0.46, uFill);
    float pool = exp(-dot(p, p) / (spread * spread));
    float angle = atan(p.y, p.x);
    float ring = length(p * vec2(0.8, 1.0)) - spread * (0.62 + 0.05 * sin(angle * 3.0 + uTime * 0.7));
    float caustic = exp(-ring * ring * 900.0) * (0.5 + 0.5 * sin(angle * 2.0 + 0.6));
    vec3 colour = uBeer * (pool * 0.62 + caustic * 0.3) * uFill;
    gl_FragColor = vec4(colour, shadow * (1.0 - 0.35 * uFill));
  }
`;
