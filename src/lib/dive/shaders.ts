/** Screen height of the beer's surface, 0 at the bottom and 1 at the top, for rig.dive.
 *  It starts below the screen and ends above it, foam included. */
export const SURFACE = { from: -0.1, to: 1.32 };

const noise = /* glsl */ `
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }
`;

/** Three sines. `x` is in screen heights, so ripples look the same on any shape. */
const ripple = /* glsl */ `
  uniform float uTime;
  uniform float uRise;
  uniform float uChop;
  float surfaceAt(float x) {
    float wave = 0.013 * sin(x * 3.1 + uTime * 1.1)
      + 0.008 * sin(x * 6.7 - uTime * 1.7 + 1.0)
      + 0.005 * sin(x * 12.3 + uTime * 2.4 + 2.0);
    return uRise + wave * uChop;
  }
`;

/** Covers the screen whatever the camera does. `uDepth` is the depth it is drawn at. */
export const sheetVertex = /* glsl */ `
  uniform float uDepth;
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, uDepth, 1.0);
  }
`;

/** One sheet of beer. FRONT is the thin one between the can and the camera; LIGHT skips
 *  the costly details. Colours come and go in sRGB, so nothing is converted at the end. */
export const sheetFragment = /* glsl */ `
  uniform float uAspect;
  uniform float uSink;
  uniform float uAlpha;
  uniform vec3 uLiquid;
  uniform vec3 uFoam;
  uniform vec3 uDeep;
  varying vec2 vUv;
  ${noise}
  ${ripple}

  // Distance to the nearest two bubble centres: their difference is 0 along the walls.
  vec2 cells(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 nearest = vec2(8.0);
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 cell = vec2(float(x), float(y));
        vec2 id = i + cell;
        vec2 centre = cell + 0.5 + 0.38 * vec2(hash(id) - 0.5, hash(id + 17.3) - 0.5) * 2.0;
        float d = length(centre - f);
        if (d < nearest.x) nearest = vec2(d, nearest.x);
        else if (d < nearest.y) nearest.y = d;
      }
    }
    return nearest;
  }

  // Light focused by the ripples into a moving net. Tiles every 1 unit.
  float caustics(vec2 uv) {
    vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
    vec2 q = p;
    float c = 1.0;
    for (int n = 0; n < 4; n++) {
      float t = uTime * 0.6 * (1.0 - 3.5 / float(n + 1));
      q = p + vec2(cos(t - q.x) + sin(t + q.y), sin(t - q.y) + cos(t + q.x));
      c += 1.0 / length(vec2(p.x / (sin(q.x + t) * 200.0), p.y / (cos(q.y + t) * 200.0)));
    }
    c = 1.17 - pow(c / 4.0, 1.4);
    return clamp(pow(abs(c), 8.0), 0.0, 1.0);
  }

  void main() {
    vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y);
    #ifdef FRONT
      float surface = surfaceAt(p.x);
    #else
      // The far edge of the surface: a little higher, and out of step.
      float surface = surfaceAt(p.x + 4.7) + 0.035;
    #endif
    float depth = surface - p.y;
    if (depth < -0.04) discard;

    // ---- Foam head
    float ragged = noise(vec2(p.x * 16.0, uTime * 0.5)) * 0.016 + noise(vec2(p.x * 52.0, uTime * 0.7)) * 0.007;
    float top = smoothstep(0.0, 0.005, depth + ragged - 0.012);
    float hang = 0.105 + noise(vec2(p.x * 5.0, uTime * 0.16)) * 0.055 + noise(vec2(p.x * 23.0, uTime * 0.3)) * 0.022;
    float foam = top * (1.0 - smoothstep(hang - 0.035, hang, depth));

    // ---- Body: warm just under the head, darker the further down and the deeper we are
    float under = max(depth, 0.0);
    vec3 bright = mix(uLiquid * 1.12, uFoam, 0.24);
    vec3 body = mix(uLiquid, bright, exp(-under * 3.4));
    float dark = 1.0 - exp(-(under * 0.62 + uSink * 3.1));
    float lit = (1.0 - dark) * (1.0 - uSink * 0.35);

    #ifndef FRONT
      float slant = p.x + under * 0.42;
      float shafts = noise(vec2(slant * 4.2, uTime * 0.12)) * noise(vec2(slant * 11.0, uTime * 0.2 + 9.0));
      body += bright * smoothstep(0.18, 0.75, shafts) * exp(-under * 0.9) * 0.6;
      #ifndef LIGHT
        body += bright * caustics(vec2(p.x * 1.5, under * 2.4)) * exp(-under * 2.2) * 0.55;
      #endif
    #endif
    vec3 color = mix(body, uDeep * 0.55, dark);

    // Haze: specks of yeast drifting at two sizes.
    #ifndef FRONT
      for (int n = 0; n < 2; n++) {
        float scale = 26.0 + 22.0 * float(n);
        vec2 q = p * scale + vec2(sin(uTime * 0.2 + float(n)) * 1.4, uTime * (0.25 + 0.2 * float(n)) - uRise * 6.0);
        vec2 id = floor(q);
        float chance = hash(id + 31.0 * float(n));
        vec2 spot = fract(q) - 0.5 - 0.5 * vec2(hash(id + 5.1) - 0.5, hash(id + 8.7) - 0.5);
        float speck = smoothstep(0.17, 0.02, length(spot)) * step(0.8, chance);
        color += bright * speck * (0.1 + lit * 0.3);
      }
    #endif

    if (foam > 0.001) {
      vec2 wall = cells(p * 34.0 + vec2(uTime * 0.12, uRise * 3.0));
      vec2 fine = cells(p * 88.0 + vec2(3.0, uRise * 8.0));
      // Domes, not outlines: round and bright in the middle, soft where they meet. The
      // large ones only show in patches, or the head would look like cracked mud.
      float patches = smoothstep(0.35, 0.7, noise(p * 7.0 + uTime * 0.1));
      float film = mix(1.0, 1.0 - smoothstep(0.1, 0.75, wall.x), 0.25 + 0.75 * patches) * 0.5
        + (1.0 - smoothstep(0.1, 0.8, fine.x)) * 0.5;
      float shine = smoothstep(0.2, 0.04, length(vec2(wall.x, wall.x))) * patches * 0.07;
      vec3 cream = uFoam * (0.88 + 0.13 * film + shine);
      // Beer shows through where the head gets thin.
      cream = mix(cream, mix(uFoam, uLiquid, 0.55), smoothstep(hang * 0.35, hang, depth) * 0.6);
      color = mix(color, cream, foam);
    }

    #ifdef FRONT
      float body_alpha = 0.15 + 0.16 * uSink + 0.12 * exp(-under * 7.0);
      float alpha = max(foam, body_alpha * top);
    #else
      float alpha = top * 0.975;
    #endif
    gl_FragColor = vec4(color, alpha * uAlpha);
  }
`;

/** Bubbles live in screen space. aSeed: x position, starting height, distance from the
 *  camera (0 near, 1 far), and a spare random number. */
export const bubbleVertex = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uAspect;
  uniform float uTravel;
  uniform float uPixels;
  uniform float uAmount;
  uniform float uSink;
  varying float vSoft;
  varying float vAlpha;
  ${ripple}

  void main() {
    float far = aSeed.z;
    // In focus around the can; blurred in front of it and far behind.
    float blur = smoothstep(0.1, 0.5, abs(far - 0.45));
    float speed = mix(1.5, 0.45, far) * (0.7 + aSeed.w * 0.6);
    float y = fract(aSeed.y + uTravel * speed) * 1.24 - 0.12;
    float x = (aSeed.x - 0.5) * 1.1 + sin(uTime * (0.8 + aSeed.w) + aSeed.y * 40.0) * 0.012 / uAspect;

    float size = mix(0.009, 0.026, aSeed.w * aSeed.w) * mix(2.3, 0.55, far) * (1.0 + blur * 0.9);
    gl_Position = vec4(x * 2.0, y * 2.0 - 1.0, far < 0.4 ? -0.9 : 0.9998, 1.0);
    gl_PointSize = size * uPixels;

    float under = surfaceAt(x * uAspect) - 0.1 - y;
    // Fewer and fainter behind the copy: the left half, or the lower half on phones.
    float copy = uAspect > 1.0 ? smoothstep(0.08, -0.05, x) : smoothstep(0.52, 0.4, y);
    float quiet = 1.0 - 0.8 * copy * smoothstep(0.2, 0.6, uSink);
    vSoft = blur;
    vAlpha = smoothstep(0.0, 0.05, under) * step(aSeed.w, uAmount * 1.01) * mix(0.85, 0.3, blur) * quiet;
  }
`;

export const bubbleFragment = /* glsl */ `
  uniform vec3 uFoam;
  uniform float uAlpha;
  varying float vSoft;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.001) discard;
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    float edge = mix(0.1, 0.75, vSoft);
    float shape = 1.0 - smoothstep(1.0 - edge, 1.0, r);
    float rim = smoothstep(0.45, 0.92, r);
    float shine = smoothstep(0.34, 0.1, length(p - vec2(-0.36, -0.4)));
    float alpha = shape * mix(0.14 + rim * 0.6 + shine * 0.9, 0.5, vSoft);
    gl_FragColor = vec4(mix(uFoam, vec3(1.0), 0.25 + shine * 0.5), min(1.0, alpha) * vAlpha * uAlpha);
  }
`;
