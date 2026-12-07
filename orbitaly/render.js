/* Orbitárium – WebGL2 renderer.
 * Orbitaly se nekreslí z hotových modelů: každý pixel vyšle paprsek, který
 * prochází kouli scény a v každém kroku přímo vyhodnocuje |ψ|².
 * Klidný obraz se postupně zjemňuje (časová akumulace s rozptylem vzorků). */
(function (global) {
  'use strict';
  const MAXC = 24;
  const TEMA_LAB = { top: [0.050, 0.047, 0.058], bot: [0.016, 0.017, 0.022], glow: [0.060, 0.048, 0.036], glowR: 2.2 };
  const TEMA_NOC = { top: [0.085, 0.080, 0.190], bot: [0.018, 0.018, 0.050], glow: [0.080, 0.072, 0.190], glowR: 1.6 };
  const BANKA = 20;           // řádků radiální tabulky na jednu sadu
  const TW = global.Fyzika.TW;

  /* ---------- matice (sloupcové, jako WebGL) ---------- */
  const M4 = {
    perspective(fovy, asp, near, far) {
      const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
      return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
    },
    lookAt(e, c, up) {
      let zx = e[0] - c[0], zy = e[1] - c[1], zz = e[2] - c[2];
      let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
      let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
      l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return new Float32Array([
        xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0,
        -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1,
      ]);
    },
    mul(a, b) {
      const o = new Float32Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        o[c * 4 + r] = s;
      }
      return o;
    },
    invert(m) {
      const inv = new Float32Array(16);
      inv[0] = m[5] * m[10] * m[15] - m[5] * m[11] * m[14] - m[9] * m[6] * m[15] + m[9] * m[7] * m[14] + m[13] * m[6] * m[11] - m[13] * m[7] * m[10];
      inv[4] = -m[4] * m[10] * m[15] + m[4] * m[11] * m[14] + m[8] * m[6] * m[15] - m[8] * m[7] * m[14] - m[12] * m[6] * m[11] + m[12] * m[7] * m[10];
      inv[8] = m[4] * m[9] * m[15] - m[4] * m[11] * m[13] - m[8] * m[5] * m[15] + m[8] * m[7] * m[13] + m[12] * m[5] * m[11] - m[12] * m[7] * m[9];
      inv[12] = -m[4] * m[9] * m[14] + m[4] * m[10] * m[13] + m[8] * m[5] * m[14] - m[8] * m[6] * m[13] - m[12] * m[5] * m[10] + m[12] * m[6] * m[9];
      inv[1] = -m[1] * m[10] * m[15] + m[1] * m[11] * m[14] + m[9] * m[2] * m[15] - m[9] * m[3] * m[14] - m[13] * m[2] * m[11] + m[13] * m[3] * m[10];
      inv[5] = m[0] * m[10] * m[15] - m[0] * m[11] * m[14] - m[8] * m[2] * m[15] + m[8] * m[3] * m[14] + m[12] * m[2] * m[11] - m[12] * m[3] * m[10];
      inv[9] = -m[0] * m[9] * m[15] + m[0] * m[11] * m[13] + m[8] * m[1] * m[15] - m[8] * m[3] * m[13] - m[12] * m[1] * m[11] + m[12] * m[3] * m[9];
      inv[13] = m[0] * m[9] * m[14] - m[0] * m[10] * m[13] - m[8] * m[1] * m[14] + m[8] * m[2] * m[13] + m[12] * m[1] * m[10] - m[12] * m[2] * m[9];
      inv[2] = m[1] * m[6] * m[15] - m[1] * m[7] * m[14] - m[5] * m[2] * m[15] + m[5] * m[3] * m[14] + m[13] * m[2] * m[7] - m[13] * m[3] * m[6];
      inv[6] = -m[0] * m[6] * m[15] + m[0] * m[7] * m[14] + m[4] * m[2] * m[15] - m[4] * m[3] * m[14] - m[12] * m[2] * m[7] + m[12] * m[3] * m[6];
      inv[10] = m[0] * m[5] * m[15] - m[0] * m[7] * m[13] - m[4] * m[1] * m[15] + m[4] * m[3] * m[13] + m[12] * m[1] * m[7] - m[12] * m[3] * m[5];
      inv[14] = -m[0] * m[5] * m[14] + m[0] * m[6] * m[13] + m[4] * m[1] * m[14] - m[4] * m[2] * m[13] - m[12] * m[1] * m[6] + m[12] * m[2] * m[5];
      inv[3] = -m[1] * m[6] * m[11] + m[1] * m[7] * m[10] + m[5] * m[2] * m[11] - m[5] * m[3] * m[10] - m[9] * m[2] * m[7] + m[9] * m[3] * m[6];
      inv[7] = m[0] * m[6] * m[11] - m[0] * m[7] * m[10] - m[4] * m[2] * m[11] + m[4] * m[3] * m[10] + m[8] * m[2] * m[7] - m[8] * m[3] * m[6];
      inv[11] = -m[0] * m[5] * m[11] + m[0] * m[7] * m[9] + m[4] * m[1] * m[11] - m[4] * m[3] * m[9] - m[8] * m[1] * m[7] + m[8] * m[3] * m[5];
      inv[15] = m[0] * m[5] * m[10] - m[0] * m[6] * m[9] - m[4] * m[1] * m[10] + m[4] * m[2] * m[9] + m[8] * m[1] * m[6] - m[8] * m[2] * m[5];
      let det = m[0] * inv[0] + m[1] * inv[4] + m[2] * inv[8] + m[3] * inv[12];
      det = 1 / det;
      for (let i = 0; i < 16; i++) inv[i] *= det;
      return inv;
    },
  };

  /* ---------- shadery ---------- */
  const VS_FULL = `#version 300 es
  out vec2 vUv;
  void main(){
    vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    vUv = p;
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  }`;

  const GLSL_Y = `
  float realY(int c, vec3 d){
    float x = d.x, y = d.y, z = d.z;
    if (c < 4) {
      if (c == 0) return 0.28209479;
      if (c == 1) return 0.48860251 * y;
      if (c == 2) return 0.48860251 * z;
      return 0.48860251 * x;
    }
    if (c < 9) {
      if (c == 4) return 1.09254843 * x * y;
      if (c == 5) return 1.09254843 * y * z;
      if (c == 6) return 0.31539157 * (3.0 * z * z - 1.0);
      if (c == 7) return 1.09254843 * x * z;
      return 0.54627422 * (x * x - y * y);
    }
    if (c == 9) return 0.59004359 * y * (3.0 * x * x - y * y);
    if (c == 10) return 2.89061144 * x * y * z;
    if (c == 11) return 0.45704580 * y * (5.0 * z * z - 1.0);
    if (c == 12) return 0.37317633 * z * (5.0 * z * z - 3.0);
    if (c == 13) return 0.45704580 * x * (5.0 * z * z - 1.0);
    if (c == 14) return 1.44530572 * z * (x * x - y * y);
    return 0.59004359 * x * (x * x - 3.0 * y * y);
  }`;

  const GLSL_CUT = `
  uniform int uCut;
  uniform vec2 uCutA;
  uniform vec2 uCutB;
  bool clipped(vec3 p){
    if (uCut == 0) return false;
    if (uCut == 2) return dot(p.xy, uCutA + uCutB) > 0.0;
    return dot(p.xy, uCutA) > 0.0 && dot(p.xy, uCutB) > 0.0;
  }`;

  const FS_MARCH = `#version 300 es
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  #define MAXC ${MAXC}
  #define TW ${TW}
  uniform sampler2D uTab;
  uniform int uCount;
  uniform int uRow[MAXC];
  uniform float uRmax[MAXC];
  uniform int uAng[MAXC];
  uniform float uAmp[MAXC];
  uniform vec3 uColA[MAXC];
  uniform vec3 uColB[MAXC];
  uniform int uGrp[MAXC];
  uniform float uInvIso[MAXC];
  uniform float uRScene;
  uniform float uPow;
  uniform mat4 uInvVP;
  uniform vec3 uEye;
  uniform vec3 uCamR;
  uniform vec3 uCamU;
  uniform vec2 uRes;
  uniform vec2 uJitter;
  uniform float uSeed;
  uniform int uMode;
  uniform float uGain;
  uniform float uRange;
  uniform int uSteps;
  uniform int uGlass;
  uniform int uCapLines;
  uniform float uAbsorb;
  uniform float uHot;
  uniform float uLit;
  out vec4 fragColor;
  ${GLSL_Y}
  ${GLSL_CUT}

  vec4 fetchRow(int row, float u){
    float x = u * float(TW - 1);
    int i0 = int(x);
    float f = x - float(i0);
    int i1 = min(i0 + 1, TW - 1);
    return mix(texelFetch(uTab, ivec2(i0, row), 0), texelFetch(uTab, ivec2(i1, row), 0), f);
  }

  // příspěvek jedné komponenty: hustota a barva vážená hustotou
  float komponenta(int i, float r, vec3 d, inout vec3 col){
    float u = sqrt(r / uRmax[i]);
    if (u >= 1.0) return 0.0;
    vec4 v = fetchRow(uRow[i], u);
    if (uAng[i] >= 0){
      float psi = v.r * realY(uAng[i], d) * uAmp[i];
      float dd = psi * psi;
      col += (psi >= 0.0 ? uColA[i] : uColB[i]) * dd;
      return dd;
    }
    float w = uAmp[i] * uAmp[i];
    col += v.rgb * w;
    return v.a * w;
  }

  // oblak: součet všech hustot
  float field(vec3 p, out vec3 col){
    col = vec3(0.0);
    float s = length(p);
    if (s >= 1.0) return 0.0;
    float r = uRScene * pow(s, uPow);
    vec3 d = s > 1e-6 ? p / s : vec3(0.0, 0.0, 1.0);
    float tot = 0.0;
    for (int i = 0; i < MAXC; i++){
      if (i >= uCount) break;
      tot += komponenta(i, r, d, col);
    }
    float fade = 1.0 - smoothstep(0.86, 1.0, s);
    col *= fade;
    return tot * fade;
  }

  // plocha: uvnitř skupiny součet, mezi skupinami maximum (každý orbital má vlastní práh)
  float fieldIso(vec3 p, out vec3 col){
    col = vec3(0.0);
    float s = length(p);
    if (s >= 1.0) return 0.0;
    float r = uRScene * pow(s, uPow);
    vec3 d = s > 1e-6 ? p / s : vec3(0.0, 0.0, 1.0);
    float best = 0.0, gs = 0.0, gInv = 1.0;
    vec3 gc = vec3(0.0);
    int g = -1;
    for (int i = 0; i < MAXC; i++){
      if (i >= uCount) break;
      if (uGrp[i] != g) {
        if (g >= 0 && gs * gInv > best) { best = gs * gInv; col = gc / max(gs, 1e-30); }
        g = uGrp[i]; gs = 0.0; gc = vec3(0.0); gInv = uInvIso[i];
      }
      gs += komponenta(i, r, d, gc);
    }
    if (g >= 0 && gs * gInv > best) { best = gs * gInv; col = gc / max(gs, 1e-30); }
    float fade = 1.0 - smoothstep(0.86, 1.0, s);
    return best * fade;
  }

  float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

  float isoF(vec3 p, out vec3 col){
    if (clipped(p)) { col = vec3(0.0); return -1.0; }
    return fieldIso(p, col) - 1.0;
  }

  vec3 gradient(vec3 p){
    float h = 0.0025;
    vec3 c;
    return vec3(
      fieldIso(p + vec3(h,0,0), c) - fieldIso(p - vec3(h,0,0), c),
      fieldIso(p + vec3(0,h,0), c) - fieldIso(p - vec3(0,h,0), c),
      fieldIso(p + vec3(0,0,h), c) - fieldIso(p - vec3(0,0,h), c));
  }

  vec3 shadeSurf(vec3 n, vec3 base, vec3 rd){
    vec3 L = normalize(-rd * 0.55 + uCamU * 0.75 - uCamR * 0.45);
    vec3 L2 = normalize(rd * 0.3 - uCamU * 0.4 + uCamR * 0.8);
    float wrap = clamp(dot(n, L) * 0.5 + 0.5, 0.0, 1.0);
    float back = clamp(dot(n, L2), 0.0, 1.0);
    vec3 hv = normalize(L - rd);
    float spec = pow(max(dot(n, hv), 0.0), 60.0);
    float fres = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
    vec3 c = base * (0.10 + 1.05 * wrap * wrap) + base * back * 0.18;
    c += vec3(1.0, 0.97, 0.92) * spec * 0.55;
    c += mix(base, vec3(1.0), 0.35) * fres * 0.55;
    return c;
  }

  void main(){
    vec2 ndc = (gl_FragCoord.xy + uJitter) / uRes * 2.0 - 1.0;
    vec4 a = uInvVP * vec4(ndc, -1.0, 1.0); a /= a.w;
    vec4 b = uInvVP * vec4(ndc, 1.0, 1.0); b /= b.w;
    vec3 ro = uEye;
    vec3 rd = normalize(b.xyz - a.xyz);
    float bq = dot(ro, rd);
    float cq = dot(ro, ro) - 1.0;
    float h = bq * bq - cq;
    if (h <= 0.0) { fragColor = vec4(0.0); return; }
    h = sqrt(h);
    float t0 = max(-bq - h, 0.0), t1 = -bq + h;
    float dt = 2.0 / float(uSteps);
    float t = t0 + fract(ign(gl_FragCoord.xy) + uSeed) * dt;
    const float LN10 = 2.30258509;

    if (uMode == 0) {
      vec3 Lv = normalize(-rd * 0.35 + uCamU * 0.8 - uCamR * 0.5);
      vec3 C = vec3(0.0);
      float T = 1.0;
      for (int i = 0; i < 600; i++){
        if (t > t1 || i > uSteps) break;
        vec3 p = ro + rd * t;
        if (!clipped(p)) {
          vec3 col;
          float d = field(p, col);
          if (d > 1e-14) {
            float lv = clamp(1.0 + log(d) / (uRange * LN10), 0.0, 1.0);
            float e = lv * lv * lv * lv * uGain;
            vec3 cc = col / d;
            if (uLit > 0.0 && lv > 0.02) {
              // levné nasvícení: klesá-li hustota směrem ke světlu, je místo „na povrchu“ přivrácené ke světlu
              vec3 c2;
              float d2 = field(p + Lv * 0.035, c2);
              float g = (log(d) - log(max(d2, 1e-20))) / 0.035;
              float lit = 0.42 + 0.58 * smoothstep(-12.0, 14.0, g);
              cc *= mix(1.0, lit * 1.25, uLit);
            }
            // nejhustší jádro laloků lehce do běla – dodá oblaku hloubku
            float hot = lv * lv * lv * lv * lv * lv;
            cc = mix(cc, vec3(1.0, 0.96, 0.9), hot * uHot);
            C += T * cc * e * dt;
            T *= exp(-e * uAbsorb * dt);
            if (T < 0.004) break;
          }
        }
        t += dt;
      }
      fragColor = vec4(C, 1.0 - T);
      return;
    }

    // izoplocha
    vec3 C = vec3(0.0);
    float T = 1.0;
    vec3 col;
    float fPrev = isoF(ro + rd * t, col);
    bool clipPrev = clipped(ro + rd * t);
    int hits = 0;
    for (int i = 0; i < 800; i++){
      if (t > t1 || i > uSteps) break;
      float tn = t + dt;
      vec3 pn = ro + rd * tn;
      float f = isoF(pn, col);
      bool clipN = clipped(pn);
      if ((fPrev < 0.0) != (f < 0.0)) {
        float ta = t, tb = tn, fa = fPrev;
        for (int k = 0; k < 7; k++){
          float tm = 0.5 * (ta + tb);
          float fm = isoF(ro + rd * tm, col);
          if ((fm < 0.0) == (fa < 0.0)) { ta = tm; fa = fm; } else tb = tm;
        }
        float th = 0.5 * (ta + tb);
        vec3 ph = ro + rd * th;
        float d = fieldIso(ph + rd * 0.002, col);
        vec3 base = d > 0.0 ? col : vec3(0.7);
        bool cap = clipPrev != clipN && clipped(ph - rd * 0.004) != clipped(ph + rd * 0.004);
        vec3 shaded;
        float alpha;
        if (cap) {
          // řezná plocha: mapa hustoty s vrstevnicemi
          // d je hustota v násobcích prahu plochy (1 = okraj)
          float lv = clamp(log(max(d, 1.0)) / (1.8 * LN10), 0.0, 1.0);
          vec3 nrm = uCut == 2 ? normalize(vec3(uCutA + uCutB, 0.0)) :
            (abs(dot(ph.xy, uCutA)) < abs(dot(ph.xy, uCutB)) ? vec3(uCutA, 0.0) : vec3(uCutB, 0.0));
          float lit = 0.55 + 0.45 * abs(dot(nrm, normalize(-rd * 0.6 + uCamU * 0.6)));
          shaded = base * (0.30 + 0.85 * sqrt(lv)) * lit;
          if (uCapLines == 1) {
            float x = log(max(d, 1e-14)) / LN10 * 3.0;
            float ln = abs(fract(x) - 0.5);
            shaded *= 0.72 + 0.28 * smoothstep(0.0, 0.09, 0.5 - ln);
          }
          alpha = uGlass == 1 ? 0.9 : 1.0;
        } else {
          vec3 g = gradient(ph);
          vec3 n = -normalize(g + vec3(1e-12));
          if (dot(n, rd) > 0.0) n = -n;
          shaded = shadeSurf(n, base, rd);
          float fres = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 2.0);
          alpha = uGlass == 1 ? 0.30 + 0.55 * fres : 1.0;
        }
        C += T * alpha * shaded;
        T *= 1.0 - alpha;
        hits++;
        if (T < 0.02 || hits >= 8) break;
      }
      fPrev = f;
      clipPrev = clipN;
      t = tn;
    }
    fragColor = vec4(C, 1.0 - T);
  }`;

  const FS_BG = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform vec2 uRes;
  uniform vec2 uCenter;
  uniform float uSeed;
  uniform vec3 uTop;
  uniform vec3 uBot;
  uniform vec3 uGlow;
  uniform float uGlowR;
  out vec4 fragColor;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
  void main(){
    vec2 asp = vec2(uRes.x / uRes.y, 1.0);
    vec2 p = (vUv - uCenter) * asp;
    vec3 c = mix(uBot, uTop, smoothstep(-0.2, 1.1, vUv.y));
    c += uGlow * exp(-dot(p, p) * uGlowR);
    float v = length((vUv - 0.5) * asp);
    c *= 1.0 - 0.45 * smoothstep(0.35, 1.15, v);
    c += (hash(vUv * uRes) - 0.5) / 255.0 * 1.5;
    fragColor = vec4(c, 1.0);
  }`;

  const FS_COMP = `#version 300 es
  precision highp float;
  in vec2 vUv;
  uniform sampler2D uAcc;
  uniform float uExposure;
  uniform int uTone;
  uniform vec2 uRes;
  out vec4 fragColor;
  void main(){
    vec4 a = texture(uAcc, vUv);
    vec3 c = uTone == 1 ? (1.0 - exp(-a.rgb * uExposure)) : a.rgb;
    float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    c += (n - 0.5) / 255.0;
    fragColor = vec4(c, clamp(a.a, 0.0, 1.0));
  }`;

  const VS_LINE = `#version 300 es
  in vec3 aPos;
  in vec3 aOther;
  in float aSide;
  in vec4 aCol;
  uniform mat4 uVP;
  uniform vec2 uRes;
  uniform float uWidth;
  out vec4 vCol;
  void main(){
    vec4 c0 = uVP * vec4(aPos, 1.0);
    vec4 c1 = uVP * vec4(aOther, 1.0);
    vec2 s0 = c0.xy / c0.w * uRes;
    vec2 s1 = c1.xy / c1.w * uRes;
    vec2 dir = normalize(s1 - s0 + vec2(1e-6));
    vec2 nrm = vec2(-dir.y, dir.x);
    c0.xy += nrm * aSide * uWidth / uRes * c0.w;
    gl_Position = c0;
    vCol = aCol;
  }`;
  const FS_LINE = `#version 300 es
  precision highp float;
  in vec4 vCol;
  out vec4 fragColor;
  void main(){ fragColor = vec4(vCol.rgb * vCol.a, vCol.a); }`;

  const VS_PTS = `#version 300 es
  in vec3 aPos;
  in vec3 aCol;
  uniform mat4 uVP;
  uniform float uSize;
  uniform float uTime;
  uniform float uTwinkle;
  uniform float uScale;
  ${GLSL_CUT}
  out vec3 vCol;
  out float vTw;
  void main(){
    // každý bod „bliká“ vlastním tempem – oblak vypadá jako živé měření polohy elektronu
    float id = float(gl_VertexID);
    float h1 = fract(sin(id * 12.9898) * 43758.5453);
    float h2 = fract(sin(id * 78.233 + 1.7) * 24634.6345);
    float w = 0.5 + 0.5 * sin(uTime * (0.7 + 1.9 * h2) + h1 * 6.2831853);
    vTw = mix(1.0, w * w * w * 2.6, uTwinkle);
    vec3 pos = aPos * uScale;
    gl_Position = uVP * vec4(pos, 1.0);
    gl_PointSize = uSize / gl_Position.w * mix(1.0, 0.55 + 0.9 * h2, uTwinkle);
    if (clipped(pos) || vTw < 0.004) { gl_Position = vec4(3.0, 3.0, 3.0, 1.0); gl_PointSize = 0.0; }
    vCol = aCol;
  }`;
  const FS_PTS = `#version 300 es
  precision highp float;
  in vec3 vCol;
  in float vTw;
  uniform float uInt;
  out vec4 fragColor;
  void main(){
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(q, q);
    if (r2 > 1.0) discard;
    float a = exp(-r2 * 3.2) * uInt * vTw;
    fragColor = vec4(vCol * a, a);
  }`;

  function kompiluj(gl, vs, fs) {
    const sh = (typ, src) => {
      const s = gl.createShader(typ);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n'));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      const name = info.name.replace(/\[0\]$/, '');
      u[name] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
      if (!gl) throw new Error('WebGL2 není k dispozici');
      this.gl = gl;
      this.floatRT = !!gl.getExtension('EXT_color_buffer_float');
      this.progMarch = kompiluj(gl, VS_FULL, FS_MARCH);
      this.progBg = kompiluj(gl, VS_FULL, FS_BG);
      this.progComp = kompiluj(gl, VS_FULL, FS_COMP);
      this.progLine = kompiluj(gl, VS_LINE, FS_LINE);
      this.progPts = kompiluj(gl, VS_PTS, FS_PTS);
      this.vao = gl.createVertexArray();

      // radiální tabulka: 2 banky po BANKA řádcích
      this.tab = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tab);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, TW, BANKA * 2);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      this.acc = null;
      this.accW = 0; this.accH = 0;
      this.frame = 0;

      this._initLines();
      this.pts = [this._ptsBuf(), this._ptsBuf()];
      const j = this._ptsBuf();
      gl.bindBuffer(gl.ARRAY_BUFFER, j.buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 0, 1, 0.93, 0.98]), gl.STATIC_DRAW);
      this.jadroVao = j.vao;
    }

    _ptsBuf() {
      const gl = this.gl;
      const vao = gl.createVertexArray();
      const buf = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      const lp = gl.getAttribLocation(this.progPts.p, 'aPos');
      const lc = gl.getAttribLocation(this.progPts.p, 'aCol');
      gl.enableVertexAttribArray(lp);
      gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(lc);
      gl.vertexAttribPointer(lc, 3, gl.FLOAT, false, 24, 12);
      gl.bindVertexArray(null);
      return { vao, buf, n: 0 };
    }

    nahrajBody(i, data) {
      const gl = this.gl;
      const b = this.pts[i];
      gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      b.n = data.length / 6;
    }

    _initLines() {
      const gl = this.gl;
      const seg = [];
      const L = 1.32;
      const os = [
        [[1, 0, 0], [0.95, 0.42, 0.38]],
        [[0, 1, 0], [0.50, 0.86, 0.50]],
        [[0, 0, 1], [0.45, 0.66, 1.0]],
      ];
      for (const [d, c] of os) {
        // kladná poloosa plná, záporná slabší a čárkovaná
        seg.push([[0, 0, 0], d.map((v) => v * L), [...c, 0.75]]);
        const N = 9;
        for (let i = 0; i < N; i++) {
          const a = -(i / N) * L, b = -((i + 0.55) / N) * L;
          seg.push([d.map((v) => v * a), d.map((v) => v * b), [...c, 0.32]]);
        }
        // šipka
        const tip = d.map((v) => v * (L + 0.06));
        seg.push([d.map((v) => v * L), tip, [...c, 0.8]]);
      }
      const data = [];
      const vert = (p, q, s, c) => data.push(p[0], p[1], p[2], q[0], q[1], q[2], s, c[0], c[1], c[2], c[3]);
      for (const [A, B, c] of seg) {
        // A+, B+, B-, A+, B-, A-
        vert(A, B, 1, c); vert(B, A, -1, c); vert(B, A, 1, c);
        vert(A, B, 1, c); vert(B, A, 1, c); vert(A, B, -1, c);
      }
      this.lineN = data.length / 11;
      this.lineVao = gl.createVertexArray();
      gl.bindVertexArray(this.lineVao);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      const P = this.progLine.p;
      const at = (n, s, o) => { const l = gl.getAttribLocation(P, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 44, o); };
      at('aPos', 3, 0); at('aOther', 3, 12); at('aSide', 1, 24); at('aCol', 4, 28);
      gl.bindVertexArray(null);
    }

    nahrajBanku(banka, sada) {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.tab);
      sada.radky.slice(0, BANKA).forEach((r, i) => {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, banka * BANKA + i, TW, 1, gl.RGBA, gl.FLOAT, r.rgba);
      });
    }

    _zajistiAcc(w, h) {
      const gl = this.gl;
      if (this.acc && this.accW === w && this.accH === h) return false;
      if (this.acc) { gl.deleteTexture(this.acc.tex); gl.deleteFramebuffer(this.acc.fb); }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (this.floatRT) gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
      else gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.acc = { tex, fb };
      this.accW = w; this.accH = h;
      return true;
    }

    /** Kamera: {yaw, pitch, dist, shiftY}, vrací matice a pomocné vektory. */
    kamera(cam, W, H) {
      const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
      const eye = [cam.dist * cp * Math.cos(cam.yaw), cam.dist * cp * Math.sin(cam.yaw), cam.dist * sp];
      const view = M4.lookAt(eye, [0, 0, 0], [0, 0, 1]);
      const proj = M4.perspective(cam.fov, W / H, 0.05, 50);
      // posun obrazu ve svislém směru (když je dole vysunutá tabulka)
      const shift = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, cam.shiftY || 0, 0, 1]);
      const vp = M4.mul(shift, M4.mul(proj, view));
      const camR = [view[0], view[4], view[8]];
      const camU = [view[1], view[5], view[9]];
      return { eye, vp, inv: M4.invert(vp), camR, camU };
    }

    /**
     * Vykreslí jeden snímek.
     * s: {cam, komponenty (s řádky už posunutými do bank), rScene, mocnina, rezim, iso,
     *     gain, range, rez, cutA, cutB, sklo, osy, skala, akumulace (index snímku), steps,
     *     body: [{i, alpha}], jadro}
     */
    vykresli(s) {
      const gl = this.gl;
      const W = this.canvas.width, H = this.canvas.height;
      const K = this.kamera(s.cam, W, H);
      this.posledniKamera = K;

      // 1) pozadí + osy přímo do obrazovky
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.disable(gl.BLEND);
      gl.useProgram(this.progBg.p);
      gl.uniform2f(this.progBg.u.uRes, W, H);
      gl.uniform2f(this.progBg.u.uCenter, 0.5, 0.5 + (s.cam.shiftY || 0) * 0.5);
      gl.uniform1f(this.progBg.u.uSeed, 0);
      const tema = s.tema || TEMA_LAB;
      gl.uniform3fv(this.progBg.u.uTop, tema.top);
      gl.uniform3fv(this.progBg.u.uBot, tema.bot);
      gl.uniform3fv(this.progBg.u.uGlow, tema.glow);
      gl.uniform1f(this.progBg.u.uGlowR, tema.glowR);
      gl.bindVertexArray(this.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (s.osy) {
        gl.useProgram(this.progLine.p);
        gl.uniformMatrix4fv(this.progLine.u.uVP, false, K.vp);
        gl.uniform2f(this.progLine.u.uRes, W, H);
        gl.uniform1f(this.progLine.u.uWidth, 1.6 * s.dpr);
        gl.bindVertexArray(this.lineVao);
        gl.drawArrays(gl.TRIANGLES, 0, this.lineN);
      }

      if (s.rezim === 2) {
        // body
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(this.progPts.p);
        gl.uniformMatrix4fv(this.progPts.u.uVP, false, K.vp);
        gl.uniform1i(this.progPts.u.uCut, s.rez);
        gl.uniform2fv(this.progPts.u.uCutA, s.cutA);
        gl.uniform2fv(this.progPts.u.uCutB, s.cutB);
        const base = Math.min(W, H) * 0.0062 * s.velikostBodu;
        gl.uniform1f(this.progPts.u.uSize, base * s.cam.dist);
        gl.uniform1f(this.progPts.u.uTime, s.cas || 0);
        gl.uniform1f(this.progPts.u.uTwinkle, s.trpyt || 0);
        for (const b of s.body) {
          const buf = this.pts[b.i];
          if (!buf.n || b.alpha <= 0.001) continue;
          gl.uniform1f(this.progPts.u.uInt, b.alpha * s.jasBodu);
          gl.uniform1f(this.progPts.u.uScale, b.scale || 1);
          gl.bindVertexArray(buf.vao);
          gl.drawArrays(gl.POINTS, 0, buf.n);
        }
        if (s.jadro) {
          // zářící jádro
          gl.uniform1f(this.progPts.u.uTwinkle, 0);
          gl.uniform1f(this.progPts.u.uScale, 1);
          gl.uniform1i(this.progPts.u.uCut, 0);
          gl.bindVertexArray(this.jadroVao);
          gl.uniform1f(this.progPts.u.uSize, Math.min(W, H) * 0.07 * s.cam.dist * s.jadro);
          gl.uniform1f(this.progPts.u.uInt, 0.55);
          gl.drawArrays(gl.POINTS, 0, 1);
          gl.uniform1f(this.progPts.u.uSize, Math.min(W, H) * 0.014 * s.cam.dist * s.jadro);
          gl.uniform1f(this.progPts.u.uInt, 1.6);
          gl.drawArrays(gl.POINTS, 0, 1);
        }
        gl.bindVertexArray(null);
        return { akumulovano: false };
      }

      // 2) raymarching do akumulačního bufferu
      const w = Math.max(16, Math.round(W * s.skala)), h = Math.max(16, Math.round(H * s.skala));
      const nove = this._zajistiAcc(w, h);
      let k = nove ? 0 : s.akumulace;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc.fb);
      gl.viewport(0, 0, w, h);
      if (k === 0) gl.disable(gl.BLEND);
      else {
        gl.enable(gl.BLEND);
        gl.blendColor(0, 0, 0, 1 / (k + 1));
        gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
      }
      const P = this.progMarch;
      gl.useProgram(P.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tab);
      gl.uniform1i(P.u.uTab, 0);
      const kk = s.komponenty.slice(0, MAXC);
      const n = kk.length;
      const rows = new Int32Array(MAXC), rmax = new Float32Array(MAXC), ang = new Int32Array(MAXC), amp = new Float32Array(MAXC);
      const grp = new Int32Array(MAXC), inv = new Float32Array(MAXC);
      const ca = new Float32Array(MAXC * 3), cb = new Float32Array(MAXC * 3);
      kk.forEach((c, i) => {
        rows[i] = c.row; rmax[i] = c.rmax; ang[i] = c.ang; amp[i] = c.amp;
        grp[i] = c.grp || 0; inv[i] = c.invIso || 1;
        ca.set(c.colA, i * 3); cb.set(c.colB, i * 3);
      });
      gl.uniform1i(P.u.uCount, n);
      gl.uniform1iv(P.u.uRow, rows);
      gl.uniform1fv(P.u.uRmax, rmax);
      gl.uniform1iv(P.u.uAng, ang);
      gl.uniform1fv(P.u.uAmp, amp);
      gl.uniform1iv(P.u.uGrp, grp);
      gl.uniform1fv(P.u.uInvIso, inv);
      gl.uniform3fv(P.u.uColA, ca);
      gl.uniform3fv(P.u.uColB, cb);
      gl.uniform1f(P.u.uRScene, s.rScene);
      gl.uniform1f(P.u.uPow, s.mocnina);
      gl.uniformMatrix4fv(P.u.uInvVP, false, K.inv);
      gl.uniform3fv(P.u.uEye, K.eye);
      gl.uniform3fv(P.u.uCamR, K.camR);
      gl.uniform3fv(P.u.uCamU, K.camU);
      gl.uniform2f(P.u.uRes, w, h);
      const R2 = [0.7548776662466927, 0.5698402909980532];
      const jx = k === 0 ? 0 : ((0.5 + R2[0] * k) % 1) - 0.5;
      const jy = k === 0 ? 0 : ((0.5 + R2[1] * k) % 1) - 0.5;
      gl.uniform2f(P.u.uJitter, jx, jy);
      gl.uniform1f(P.u.uSeed, (k * 0.61803398875) % 1);
      gl.uniform1i(P.u.uMode, s.rezim);
      gl.uniform1f(P.u.uGain, s.gain);
      gl.uniform1f(P.u.uRange, s.range);
      gl.uniform1i(P.u.uSteps, s.steps);
      gl.uniform1i(P.u.uGlass, s.sklo ? 1 : 0);
      gl.uniform1i(P.u.uCapLines, 1);
      gl.uniform1f(P.u.uAbsorb, s.absorb);
      gl.uniform1f(P.u.uHot, s.hot);
      gl.uniform1f(P.u.uLit, s.lit);
      gl.uniform1i(P.u.uCut, s.rez);
      gl.uniform2fv(P.u.uCutA, s.cutA);
      gl.uniform2fv(P.u.uCutB, s.cutB);
      gl.bindVertexArray(this.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      // 3) složení přes pozadí
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.progComp.p);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.acc.tex);
      gl.uniform1i(this.progComp.u.uAcc, 0);
      gl.uniform1f(this.progComp.u.uExposure, s.expozice);
      gl.uniform1i(this.progComp.u.uTone, s.rezim === 0 ? 1 : 0);
      gl.uniform2f(this.progComp.u.uRes, W, H);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return { akumulovano: true, reset: nove };
    }

    /** Projekce bodu scény na CSS pixely. */
    promitni(p, cssW, cssH) {
      const K = this.posledniKamera;
      if (!K) return null;
      const m = K.vp;
      const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
      const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
      const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      if (w <= 0) return null;
      return [(x / w * 0.5 + 0.5) * cssW, (1 - (y / w * 0.5 + 0.5)) * cssH];
    }
  }

  global.OrbRenderer = { Renderer, BANKA, MAXC, M4, TEMA_LAB, TEMA_NOC };
})(window);
