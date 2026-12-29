// Petits monuments en bois, partagés par les styles et par le site. Socle à y = 0, hauteur 1.
window.LIEUX = (T) => {
  const PI_ = Math.PI;
  const plate = (pts, holes, depth) => {
    const s = new T.Shape(pts.map((p) => new T.Vector2(...p))); holes.forEach((h) => s.holes.push(new T.Path(h.map((p) => new T.Vector2(...p)))));
    const g = new T.ExtrudeGeometry(s, { depth, bevelThickness: 0.008, bevelSize: 0.006, bevelOffset: -0.006, bevelSegments: 2 }); g.translate(0, 0, -depth / 2); return g;
  };
  const box = (w, h, d, x, y, z) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  const all = (list) => T.mergeGeometries(list.map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute("uv"); return n; }));
  return {
    // La tour Eiffel : quatre piliers courbes, un par angle, qui se rejoignent au deuxième étage.
    paris() {
      const loft = (rows) => { // section carrée le long d'une suite [x, y, z, demi-côté]
        const p = [], ix = []; rows.forEach(([x, y, z, s]) => p.push(x - s, y, z - s, x + s, y, z - s, x + s, y, z + s, x - s, y, z + s));
        for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); ix.push(a, a + 4, b, b, a + 4, b + 4); }
        const n = (rows.length - 1) * 4; ix.push(0, 1, 2, 0, 2, 3, n, n + 2, n + 1, n, n + 3, n + 2); const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); const q = g.toNonIndexed(); q.computeVertexNormals(); q.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q;
      };
      const c = (y) => 0.205 * Math.pow(1 - y / 0.56, 1.55) + 0.012, s = (y) => 0.047 - 0.045 * y, out = [], N = 16;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const r = []; for (let i = 0; i <= N; i++) { const y = (i / N) * 0.5; r.push([sx * c(y), y, sz * c(y), s(y)]); } out.push(loft(r), box(0.13, 0.025, 0.13, sx * c(0), 0.0125, sz * c(0))); }
      const shaft = []; for (let i = 0; i <= 12; i++) { const y = 0.47 + (i / 12) * 0.46; shaft.push([0, y, 0, 0.042 * Math.pow(1 - (y - 0.47) / 0.5, 1.15) + 0.006]); } out.push(loft(shaft));
      const w = (y) => (c(y) + s(y)) * 2; out.push(box(w(0.17) + 0.045, 0.028, w(0.17) + 0.045, 0, 0.17, 0), box(w(0.17) + 0.02, 0.016, w(0.17) + 0.02, 0, 0.2, 0), box(w(0.34) + 0.035, 0.024, w(0.34) + 0.035, 0, 0.345, 0), box(0.05, 0.022, 0.05, 0, 0.87, 0), box(0.034, 0.03, 0.034, 0, 0.895, 0), box(0.006, 0.09, 0.006, 0, 0.955, 0));
      // Les quatre arches, sous le premier étage.
      for (let k = 0; k < 4; k++) { const r = c(0.02) - 0.03, pts = []; for (let i = 0; i <= 14; i++) { const a = PI_ * (i / 14); pts.push(new T.Vector3(-Math.cos(a) * r, 0.03 + Math.sin(a) * 0.12, c(0.12) + 0.028)); } const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 24, 0.0075, 6); g.rotateY((k * Math.PI) / 2); out.push(g); }
      return all(out);
    },
    // Les tours Petronas : deux flèches à gradins et leur passerelle.
    kl() {
      const p = [[0, 0], [0.13, 0], [0.13, 0.34], [0.12, 0.35], [0.12, 0.55], [0.105, 0.56], [0.105, 0.67], [0.085, 0.68], [0.085, 0.75], [0.06, 0.76], [0.06, 0.81], [0.035, 0.83], [0.022, 0.87], [0.012, 0.89], [0.006, 1], [0, 1]].map((q) => new T.Vector2(...q));
      const one = (x) => { let g = new T.LatheGeometry(p, 16); g = T.toCreasedNormals(g, 0.5); g.translate(x, 0, 0); return g; };
      const rings = []; for (const x of [-0.19, 0.19]) for (let y = 0.05; y < 0.54; y += 0.055) { const r = new T.CylinderGeometry(y < 0.34 ? 0.137 : 0.127, y < 0.34 ? 0.137 : 0.127, 0.012, 24); r.translate(x, y, 0); rings.push(r); }
      const leg = (s) => { const g = new T.CylinderGeometry(0.009, 0.009, 0.15, 6); g.rotateZ(s * 0.5); g.translate(s * -0.035, 0.36, 0); return g; };
      return all([one(-0.19), one(0.19), ...rings, box(0.16, 0.03, 0.05, 0, 0.43, 0), leg(1), leg(-1)]);
    },
    gbg() { // la grue-portique d'Eriksberg
      const beam = (x0, y0, x1, y1, z, t = 0.03) => { const n = Math.hypot(x1 - x0, y1 - y0), g = new T.BoxGeometry(t, n, t); g.rotateZ(-Math.atan2(x1 - x0, y1 - y0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, z); return g; }, out = [box(1.3, 0.075, 0.2, 0, 0.8, 0), box(0.16, 0.12, 0.16, 0.12, 0.9, 0), box(0.05, 0.12, 0.05, 0.12, 0.98, 0), box(0.16, 0.05, 0.12, 0.12, 0.42, 0)];
      for (const z of [-0.12, 0.12]) { out.push(beam(-0.52, 0, -0.4, 0.78, z, 0.055), beam(-0.28, 0, -0.4, 0.78, z, 0.055), beam(0.4, 0, 0.44, 0.78, z, 0.055), beam(0.52, 0, 0.44, 0.78, z, 0.055), beam(-0.49, 0.2, -0.31, 0.2, z), beam(-0.46, 0.42, -0.34, 0.42, z), beam(0.41, 0.25, 0.49, 0.25, z)); for (let i = 0; i < 8; i++) out.push(beam(-0.62 + i * 0.155, 0.77, -0.62 + (i + 1) * 0.155, i % 2 ? 0.83 : 0.83, z * 0.9, 0.014)); }
      for (const x of [0.07, 0.17]) out.push(beam(x, 0.42, x, 0.8, 0, 0.012)); for (const x of [-0.52, -0.28, 0.4, 0.52]) out.push(box(0.09, 0.03, 0.34, x, 0.015, 0));
      return all(out);
    },
    tokyo() { // un torii
      const post = (x) => { const g = new T.CylinderGeometry(0.035, 0.042, 0.8, 18); g.translate(x, 0.4, 0); return g; };
      const top = plate([[-0.5, 1], [-0.46, 0.86], [0.46, 0.86], [0.5, 1], [0.25, 0.95], [-0.25, 0.95]], [], 0.1);
      return all([post(-0.3), post(0.3), top, box(0.84, 0.055, 0.06, 0, 0.67, 0), box(0.05, 0.15, 0.05, 0, 0.77, 0)]);
    },
  };
};
