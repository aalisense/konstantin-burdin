/* Мягкие 3D-формы: каждая описана функцией расстояния и один раз превращается в сетку при загрузке. */
(function () {
  'use strict';

  const { sqrt, abs, min, max, sin, cos, PI, hypot } = Math;

  // ---------- кирпичики ----------
  const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
  const sph = (x, y, z, cx, cy, cz, r) => hypot(x - cx, y - cy, z - cz) - r;
  const ell = (x, y, z, cx, cy, cz, a, b, c) => {
    const px = x - cx, py = y - cy, pz = z - cz;
    const k0 = hypot(px / a, py / b, pz / c);
    const k1 = hypot(px / (a * a), py / (b * b), pz / (c * c));
    return k1 < 1e-6 ? -min(a, b, c) : k0 * (k0 - 1) / k1;
  };
  // капсула с разными радиусами на концах
  const cap = (x, y, z, a, b, r1, r2 = r1) => {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const h = min(max((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0), 1);
    return hypot(px - bx * h, py - by * h, pz - bz * h) - (r1 + (r2 - r1) * h);
  };
  const mirror = (f) => (x, y, z) => f(abs(x), y, z);

  const petals = Array.from({ length: 6 }, (_, i) => [sin(i * PI / 3), cos(i * PI / 3)]);
  const BOLT = [[0.30, 1.06], [-0.62, -0.10], [-0.10, -0.10], [-0.30, -1.06], [0.62, 0.14], [0.10, 0.14]];
  // расстояние до контура многоугольника
  const poly = (x, y, v) => {
    let d = 1e9, s = 1;
    for (let i = 0, j = v.length - 1; i < v.length; j = i++) {
      const ex = v[j][0] - v[i][0], ey = v[j][1] - v[i][1], wx = x - v[i][0], wy = y - v[i][1];
      const t = min(max((wx * ex + wy * ey) / (ex * ex + ey * ey), 0), 1), bx = wx - ex * t, by = wy - ey * t;
      d = min(d, bx * bx + by * by);
      const a = y >= v[i][1], b = y < v[j][1], c = ex * wy > ey * wx;
      if ((a && b && c) || (!a && !b && !c)) s = -s;
    }
    return s * sqrt(d);
  };

  // ---------- формы: [функция, половина габарита, разрешение] ----------
  const FORMS = {
    ball: [(x, y, z) => hypot(x, y, z) - 1, [1, 1, 1], 34],
    donut: [(x, y, z) => hypot(hypot(x, y) - 0.64, z) - 0.38, [1.04, 1.04, 0.4], 52],
    blob: [(x, y, z) => smin(ell(x, y, z, -0.5, 0, 0, 0.85, 0.86, 0.6), ell(x, y, z, 0.62, 0.16, 0, 0.78, 0.56, 0.5), 0.55), [1.48, 0.98, 0.7], 54],

    bear: [mirror((x, y, z) => {
      let d = smin(ell(x, y, z, 0, 0.7, 0, 0.62, 0.55, 0.5), ell(x, y, z, 0, -0.32, 0, 0.66, 0.86, 0.54), 0.3);
      d = smin(d, sph(x, y, z, 0.46, 1.16, -0.02, 0.27), 0.14);
      d = smin(d, cap(x, y, z, [0.45, 0.0, 0.1], [0.86, 0.04, 0.32], 0.24, 0.23), 0.16);
      d = smin(d, cap(x, y, z, [0.3, -0.9, 0.05], [0.38, -1.22, 0.24], 0.28, 0.27), 0.16);
      return smin(d, ell(x, y, z, 0, 0.6, 0.46, 0.21, 0.15, 0.12), 0.12);
    }), [1.12, 1.52, 0.66], 66],

    // пухлая звёздочка с острыми, но мягкими лучами
    star: [(x, y, z) => {
      let d = 9;
      for (let i = 0; i < 5; i++) {
        const a = i * PI * 0.4;
        d = smin(d, cap(x, y, z * 1.25, [0, 0, 0], [sin(a) * 0.98, cos(a) * 0.98, 0], 0.5, 0.1), 0.16);
      }
      return d * 0.85;
    }, [1.1, 1.1, 0.5], 60],
    flower: [(x, y, z) => {
      let d = 9;
      for (const p of petals) d = smin(d, ell(x, y, z, p[0] * 0.62, p[1] * 0.62, 0, 0.37, 0.37, 0.27), 0.07);
      return smin(d, ell(x, y, z, 0, 0, 0.06, 0.36, 0.36, 0.36), 0.05);
    }, [1.02, 1.02, 0.44], 64],
    bolt: [(x, y, z) => {
      const a = poly(x, y, BOLT) + 0.1, b = abs(z) - 0.13;
      return min(max(a, b), 0) + hypot(max(a, 0), max(b, 0)) - 0.16;
    }, [0.8, 1.2, 0.32], 66],
    // пухлая пачка денег, чуть выгнутая, с лентой посередине
    cash: [(x, y, z) => {
      const w = z + 0.10 * x * x - 0.04, box = (a, b, c, r) => {
        const p = abs(x) - a + r, q = abs(y) - b + r, t = abs(w) - c + r;
        return hypot(max(p, 0), max(q, 0), max(t, 0)) + min(max(p, q, t), 0) - r;
      };
      return smin(box(1.04, 0.60, 0.30, 0.13), box(0.21, 0.645, 0.345, 0.10), 0.03) * 0.95;
    }, [1.08, 0.7, 0.5], 72],
    // круглая бомбочка с фитилём и искрой
    bomb: [(x, y, z) => {
      const body = sph(x, y, z, -0.06, -0.24, 0, 0.80), u = (x + 0.06) * 0.94 - (y + 0.24) * 0.34, v = (y + 0.24) * 0.94 + (x + 0.06) * 0.34;
      const p = hypot(u, z) - 0.19, q = abs(v - 0.84) - 0.09, neck = min(max(p, q), 0) + hypot(max(p, 0), max(q, 0)) - 0.06;
      const fuse = smin(cap(x, y, z, [0.24, 0.60, 0], [0.38, 0.86, 0], 0.075), cap(x, y, z, [0.38, 0.86, 0], [0.66, 0.92, 0], 0.075, 0.07), 0.08);
      let spark = sph(x, y, z, 0.76, 0.90, 0, 0.13);
      for (let i = 0; i < 6; i++) spark = smin(spark, cap(x, y, z, [0.76, 0.90, 0], [0.76 + sin(i * PI / 3 + 0.3) * 0.25, 0.90 + cos(i * PI / 3 + 0.3) * 0.25, 0], 0.09, 0.03), 0.05);
      return min(smin(body, neck, 0.05), smin(neck, fuse, 0.03), spark);
    }, [1.08, 1.2, 0.82], 84],
    // игрушечный самолётик, летит вправо
    plane: [(x, y, z) => {
      let d = smin(ell(x, y, z, 0.1, 0, 0, 0.92, 0.36, 0.34), sph(x, y, z, 0.78, -0.01, 0, 0.27), 0.2);
      d = smin(d, ell(x, y, z, 0.22, 0.27, 0, 0.3, 0.22, 0.22), 0.06);
      d = smin(d, ell(x, y, abs(z), 0.16, -0.08, 0.5, 0.28, 0.1, 0.56), 0.07);
      d = smin(d, ell(x, y, abs(z), -0.74, 0.08, 0.2, 0.17, 0.08, 0.32), 0.06);
      return smin(d, ell(x, y, z, -0.78, 0.3, 0, 0.18, 0.32, 0.085), 0.08);
    }, [1.1, 0.66, 1.1], 76],
    cloud: [(x, y, z) => {
      let d = sph(x, y, z, 0, 0.04, 0, 0.56);
      d = smin(d, sph(x, y, z, -0.62, -0.14, 0, 0.42), 0.12); d = smin(d, sph(x, y, z, 0.64, -0.12, 0, 0.44), 0.12);
      d = smin(d, sph(x, y, z, -0.34, 0.34, -0.04, 0.38), 0.12); d = smin(d, sph(x, y, z, 0.34, 0.38, -0.04, 0.42), 0.12);
      return smin(d, ell(x, y, z, 0, -0.32, 0, 0.8, 0.26, 0.42), 0.14);
    }, [1.12, 0.84, 0.62], 60],
  };

  // ---------- naive surface nets + притягивание вершин к точной поверхности ----------
  function polygonize([f, half, res]) {
    const h = max(...half) * 2 / res, pad = 2;
    const n = half.map((v) => Math.ceil(v * 2 / h) + pad * 2 + 1);
    const o = n.map((c) => -(c - 1) * h / 2);
    const [nx, ny, nz] = n, sy = nx, sz = nx * ny;
    const val = new Float32Array(nx * ny * nz);
    for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let l = 0; l < nx; l++, i++)
      val[i] = f(o[0] + l * h, o[1] + j * h, o[2] + k * h);

    const id = new Int32Array(val.length).fill(-1), pos = [], nor = [], idx = [];
    const C = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    const e = 0.004, g = [0, 0, 0];
    const grad = (x, y, z) => {
      g[0] = f(x + e, y, z) - f(x - e, y, z);
      g[1] = f(x, y + e, z) - f(x, y - e, z);
      g[2] = f(x, y, z + e) - f(x, y, z - e);
      const l = hypot(g[0], g[1], g[2]) || 1;
      g[0] /= l; g[1] /= l; g[2] /= l;
    };

    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let l = 0; l < nx - 1; l++) {
      const b = l + j * sy + k * sz;
      let mask = 0;
      for (let c = 0; c < 8; c++) if (val[b + C[c]] < 0) mask |= 1 << c;
      if (mask === 0 || mask === 255) continue;
      let x = 0, y = 0, z = 0, m = 0;
      for (const [p, q] of E) {
        if (((mask >> p) & 1) === ((mask >> q) & 1)) continue;
        const a = val[b + C[p]], t = a / (a - val[b + C[q]]);
        x += (p & 1) + ((q & 1) - (p & 1)) * t;
        y += (p >> 1 & 1) + ((q >> 1 & 1) - (p >> 1 & 1)) * t;
        z += (p >> 2) + ((q >> 2) - (p >> 2)) * t;
        m++;
      }
      x = o[0] + (l + x / m) * h; y = o[1] + (j + y / m) * h; z = o[2] + (k + z / m) * h;
      for (let s = 0; s < 2; s++) {
        const d = f(x, y, z);
        grad(x, y, z);
        x -= g[0] * d * 0.9; y -= g[1] * d * 0.9; z -= g[2] * d * 0.9;
      }
      grad(x, y, z);
      id[b] = pos.length / 3;
      pos.push(x, y, z); nor.push(g[0], g[1], g[2]);
    }

    const quad = (a, b, c, d) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      const A = a * 3, B = b * 3, D = c * 3;
      const ux = pos[B] - pos[A], uy = pos[B + 1] - pos[A + 1], uz = pos[B + 2] - pos[A + 2];
      const vx = pos[D] - pos[A], vy = pos[D + 1] - pos[A + 1], vz = pos[D + 2] - pos[A + 2];
      const s = (uy * vz - uz * vy) * nor[A] + (uz * vx - ux * vz) * nor[A + 1] + (ux * vy - uy * vx) * nor[A + 2];
      if (s > 0) idx.push(a, b, c, a, c, d); else idx.push(a, c, b, a, d, c);
    };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let l = 1; l < nx - 1; l++) {
      const b = l + j * sy + k * sz, s = val[b] < 0;
      if (s !== val[b + 1] < 0) quad(id[b], id[b - sy], id[b - sy - sz], id[b - sz]);
      if (s !== val[b + sy] < 0) quad(id[b], id[b - 1], id[b - 1 - sz], id[b - sz]);
      if (s !== val[b + sz] < 0) quad(id[b], id[b - 1], id[b - 1 - sy], id[b - sy]);
    }
    return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx) };
  }

  window.Shapes = { build: (name) => polygonize(FORMS[name]) };
})();
