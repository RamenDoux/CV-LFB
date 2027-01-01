// Moteur : un canvas, un plateau par chapitre, une limite qui suit le défilement.
// Tout objet se tourne en le tirant, dans tous les sens, et garde son élan. Le daruma se relève seul, sans se presser.
(() => {
  const T = window.THREE, root = document.documentElement, $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const canvas = $("#scene"), calm = matchMedia("(prefers-reduced-motion: reduce)"), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), FLOOR = -2.62;
  // Un chapitre = un plateau. Un chapitre à volets en a plusieurs, qui se balayent de droite à gauche sans bouger la page.
  const L = $$("main section").flatMap((sec) => { const box = sec.querySelector(".in"), col = sec.querySelector(".col"), V = [...sec.querySelectorAll(".volet")], one = (el, id, v, G) => ({ sec, box, col, el, id, v, G, jeu: el.querySelector(".jeu"), make: window.MONDES[id], S: null }); if (!V.length) return [one(sec, sec.id, 0, null)]; const G = { n: V.length, pos: 0, from: 0, to: 0, want: 0, t: 1, V, tabs: [...sec.querySelectorAll(".onglets button")] }; return V.map((el, v) => one(el, el.dataset.t, v, G)); });

  /* ---------- Page : langue, repères, jeux ---------- */
  let lang = "fr"; try { if (localStorage.getItem("cv-lang") === "en") lang = "en"; } catch {}
  const pairs = $$("[data-en]").map((el) => [el, { fr: el.innerHTML, en: el.dataset.en }]), tr = (f, e) => (lang === "fr" ? f : e);
  const rail = $("#rail"); rail.innerHTML = L.map((o, i) => (o.v ? "" : `<a href="#${o.id}" data-i="${i}"><span></span></a>`)).join("");
  function speak() {
    root.lang = lang; for (const [el, t] of pairs) el.innerHTML = t[lang]; const b = $("#lang"); b.textContent = tr("EN", "FR"); b.setAttribute("aria-label", tr("Read in English", "Lire en français"));
    [...rail.children].forEach((a) => { const i = +a.dataset.i, n = L[i].sec.dataset[tr("fr", "n")]; a.setAttribute("aria-label", n); a.firstChild.textContent = n; }); $("#but").placeholder = tr("Apprendre le japonais, changer de poste…", "Learn Japanese, change jobs…"); eye(false);
  }
  function eye(flip = true) { if (flip) window.CV_EYE = !window.CV_EYE; $("#eye").textContent = window.CV_EYE ? tr("Effacer l’œil", "Erase the eye") : tr("Peindre son second œil", "Paint his second eye"); }
  window.PEINDRE = eye; $("#eye").addEventListener("click", () => eye());
  $("#but").addEventListener("input", (e) => { window.BUT = e.target.value.slice(0, 70); L.find((o) => o.id === "contact")?.S?.write?.(); });
  $("#msg").addEventListener("click", () => { if (window.BUT) try { navigator.clipboard.writeText(tr("Mon but : ", "My goal: ") + window.BUT).then(() => ($("#copie").textContent = tr("Votre but est copié, collez-le dans le message.", "Your goal is copied, paste it in the message."))).catch(() => {}); } catch {} });
  // Le défilement passe d'un chapitre à l'autre. À l'intérieur d'un chapitre à volets, seuls les boutons (ou les flèches, dans les boutons) changent de volet.
  let at = 0, trip = 0; const glide = (top) => { const from = scrollY, way = top - from, n = ++trip; if (calm.matches || Math.abs(way) < 2) return scrollTo(0, top); const long = clamp(420 + Math.abs(way) * 0.16, 500, 1100), t0 = performance.now(), go = (t) => { if (n !== trip) return; const u = clamp((t - t0) / long, 0, 1); scrollTo(0, from + way * (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(2 - 2 * u, 3) / 2)); if (u < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); };
  for (const e of ["wheel", "touchstart", "mousedown"]) addEventListener(e, () => trip++, { passive: true }); // on reprend la main quand on veut
  document.addEventListener("click", (e) => { const a = e.target.closest?.('a[href^="#"]'), sec = a && document.getElementById(a.hash.slice(1)); if (!sec) return; e.preventDefault(); jump(sec); try { history.replaceState(null, "", a.hash); } catch {} });
  const jump = (sec) => glide(sec.offsetTop), secs = $$("main section"), go = (d) => jump(secs[clamp(secs.indexOf(L[at].sec) + d, 0, secs.length - 1)]);
  L.forEach((o) => o.G?.tabs[o.v]?.addEventListener("click", () => { o.G.want = o.v; o.G.tabs[0].parentNode.classList.add("vu"); if (!wide && scrollY > o.sec.offsetTop) jump(o.sec); }));
  addEventListener("keydown", (e) => { if (e.target.matches("input") || e.altKey || e.metaKey || e.ctrlKey) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const tab = e.target.closest?.(".onglets"); if (tab) { const all = [...tab.children], n = all[(all.indexOf(e.target) + d + all.length) % all.length]; n.focus(); n.click(); } else go(d); });
  // Le menu « Projets perso » : s'ouvre au clic, se ferme avec Échap ou en cliquant ailleurs.
  const perso = $(".perso button"), fold = (on) => perso.setAttribute("aria-expanded", on); perso.addEventListener("click", () => fold(perso.getAttribute("aria-expanded") !== "true")); document.addEventListener("pointerdown", (e) => { if (!e.target.closest?.(".perso")) fold(false); }); addEventListener("keydown", (e) => { if (e.key === "Escape" && perso.getAttribute("aria-expanded") === "true") { fold(false); perso.focus(); } });
  $("#lang").addEventListener("click", () => { lang = tr("en", "fr"); try { localStorage.setItem("cv-lang", lang); } catch {} speak(); L.forEach(drop); measure(); });
  $$(".voir").forEach((b) => b.addEventListener("click", () => { b.setAttribute("aria-expanded", b.getAttribute("aria-expanded") !== "true"); settle(); }));
  const settle = () => { for (const o of L) o.box.style.top = Math.min(0, h - o.box.offsetHeight) + "px"; };
  L.forEach((o) => o.jeu?.querySelector(".jeu>button")?.addEventListener("click", () => { build(o); o.S?.replay?.(); }));

  // Un seul poste ouvert à la fois, depuis le texte ou en touchant son disque.
  const unfold = (o, n, disc) => o.sec.querySelectorAll("[data-row]").forEach((r) => { const on = +r.dataset.row === n; r.classList.toggle("ouvert", on); r.classList.toggle("tete-de-liste", on && !!disc); r.querySelector("button").setAttribute("aria-expanded", on); });
  L.forEach((o) => o.el.querySelectorAll("[data-row] button").forEach((b) => b.addEventListener("click", () => { const r = b.closest("[data-row]"), n = +r.dataset.row; if (r.classList.contains("ouvert")) return unfold(o, -1); unfold(o, n); o.S?.pick?.(n); })));

  /* ---------- 3D ---------- */
  let gl = null; try { gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }); } catch {}
  let w = 1, h = 1, wide = true, k = 90, cx = 0, cy = 0, fine = Math.min(devicePixelRatio || 1, 2), studio = null, time = 0, stopped = false, mirror = true, rear = null;
  const ray = new T.Raycaster(), ndc = new T.Vector2(), seat = new T.Vector3(2.15, -1.62, 0), front = new T.Plane(new T.Vector3(0, 0, 1), 0), v1 = new T.Vector3(), v2 = new T.Vector3(), q1 = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), pool = gl && new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType }), back = new T.PerspectiveCamera(), flip = new T.Matrix4().makeScale(-1, 1, 1), about = new T.Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * FLOOR, 0);
  back.matrixAutoUpdate = back.matrixWorldAutoUpdate = false;
  if (gl) {
    gl.toneMapping = T.NeutralToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = T.VSMShadowMap; gl.autoClear = false;
    // Studio : grande boîte à lumière au-dessus, deux bandes latérales, un mur sombre pour le contraste des reflets.
    const s = new T.Scene(), box = (x, y, z, a, b, c, v, side) => { const m = new T.Mesh(new T.BoxGeometry(x, y, z), new T.MeshBasicMaterial({ color: new T.Color(v, v, v * 0.98), side: side || T.FrontSide })); m.position.set(a, b, c); s.add(m); };
    box(26, 18, 26, 0, 5, 0, 0.55, T.BackSide); box(10, 0.2, 6, -2, 13, 2, 11); box(0.2, 9, 2.2, -12, 5, 5, 9); box(0.2, 8, 0.9, 12, 5, 3, 10); box(12, 2.4, 0.2, 0, 11, 12.5, 4); box(26, 3, 0.2, 0, -2.5, 12.6, 0.06);
    const pm = new T.PMREMGenerator(gl); studio = pm.fromScene(s, 0.015).texture; pm.dispose(); const bgs = $("#fonds"); for (const o of L) { o.bg = document.createElement("div"); o.bg.className = "bg"; o.bg.dataset.t = o.id; bgs.append(o.bg); }
  }
  function build(o) {
    if (o.S || !gl) return; const out = o.jeu?.querySelector("output"), S = (o.S = { el: o.el, go: (id) => jump(document.getElementById(id)), scene: new T.Scene(), items: [], of: new WeakMap(), point: new T.Vector3(99, 99, 0), pointer: false, env: 0.6, enter: 1, stay: 1, shake: 0, hot: null, en: lang === "en", tr, w, h, k, wide, dpr: fine, rows: [...o.el.querySelectorAll("[data-row]")].sort((a, b) => a.dataset.row - b.dataset.row),
      say(t) { if (out) { out.textContent = t; o.jeu.classList.remove("gagne"); } }, win(t) { if (out) { out.textContent = t; o.jeu.classList.add("gagne"); } } }); S.say(""); S.open = (n) => unfold(o, n, true);
    try { o.make(S); } catch (e) { console.error(o.id, e); } if (S.env) { S.scene.environment = studio; S.scene.environmentIntensity = S.env; } if (S.mir) { S.mir.mir.value = pool.texture; if (!wide) S.mir.gloss.value *= 0.45; }
    o.view = S.cam || {}; o.cam = new T.PerspectiveCamera(o.view.fov || 24, 1, 1, 900); aim(o); gl.compile(S.scene, o.cam);
  }
  function drop(o) { if (!o.S) return; o.S.dispose?.(); o.S.scene.traverse((m) => { m.geometry?.dispose(); [].concat(m.material || []).forEach((q) => { q.map?.dispose(); q.dispose(); }); m.shadow?.map?.dispose(); }); o.S = null; }
  // Chaque plateau a son angle, mais la caméra est décalée pour que le daruma tombe au même pixel.
  function aim(o, sx = 0, sy = 0) {
    if (!o.cam) return; const c = o.cam, v = v1.set(...(o.view.view || [-0.1, 0.14, 1])).normalize(), d = h / k / 2 / Math.tan((c.fov * Math.PI) / 360);
    c.aspect = w / h; c.near = Math.max(0.5, d * 0.12); c.far = d + 60; c.position.copy(v).multiplyScalar(d); c.lookAt(0, 0, 0); c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
    const p = v2.copy(seat).project(c); c.setViewOffset(w, h, ((p.x + 1) / 2) * w - (cx + seat.x * k) + sx, ((1 - p.y) / 2) * h - (cy - seat.y * k) + sy, w, h); if (!sx && !sy) Object.assign(o.S, { w, h, k, wide, dpr: fine });
  }
  function measure() {
    w = innerWidth; h = canvas.clientHeight || innerHeight; wide = w >= 860 && w / h > 1.02; const a = wide ? { x: w * 0.47, y: 70, w: w * 0.53 - 56, h: h - 70 - 44 } : { x: 6, y: 58, w: w - 46, h: Math.min(((w - 46) / 6.8) * 5.5, h * 0.47 - 58) };
    k = Math.min(a.w / 6.8, a.h / 5.8); cx = a.x + a.w / 2; cy = a.y + a.h / 2; root.style.setProperty("--stage", a.y + a.h + "px"); root.classList.toggle("wide", wide);
    for (const o of L) { if (o.G) { const c = o.el.getBoundingClientRect(); o.px = c.left; o.pw = c.width; } o.box.style.top = Math.min(0, h - o.box.offsetHeight) + "px"; if (o.S) aim(o); } if (gl) { gl.setPixelRatio(fine); gl.setSize(w, h, false); rear?.dispose(); const b = gl.getDrawingBufferSize(new T.Vector2()); rear = new T.FramebufferTexture(b.x, b.y); rear.minFilter = rear.magFilter = T.LinearFilter; rear.generateMipmaps = false; pool.setSize(Math.round(w * 0.6), Math.round(h * 0.6)); }
  }

  /* ---------- Le fil rouge : une seule ligne dans la marge, du premier titre au dernier, avec un point devant chacun ---------- */
  const NS = "http://www.w3.org/2000/svg", threads = secs.map((sec, i) => { const svg = document.createElementNS(NS, "svg"), line = svg.appendChild(document.createElementNS(NS, "path")), dot = svg.appendChild(document.createElementNS(NS, "circle")), box = sec.querySelector(".in"); svg.setAttribute("class", "fil"); svg.setAttribute("aria-hidden", "true"); box.prepend(svg); return { i, line, dot, box, title: sec.querySelector("h1,h2") }; });
  const weave = () => { for (const f of threads) { const B = f.box.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(f.title); const r = range.getClientRects()[0]; if (!r) continue; const x = wide ? Math.round((r.left - B.left) * 0.5) : 9, y = Math.round(r.top + r.height / 2 - B.top); f.line.setAttribute("d", `M${x} ${f.i ? -2 : y}V${f.i < threads.length - 1 ? Math.ceil(B.height) + 2 : y}`); f.dot.setAttribute("cx", x); f.dot.setAttribute("cy", y); f.dot.setAttribute("r", wide ? 8 : 5.5); } };
  if (window.ResizeObserver) { const ro = new ResizeObserver(weave); threads.forEach((f) => { ro.observe(f.box); ro.observe(f.box.querySelector(".col")); }); } document.fonts?.ready.then(weave); addEventListener("resize", weave);

  /* ---------- La corde : elle relie la ligne de la marge à la première marche. On la pince, on la tire, elle revient. ---------- */
  const cord = (() => {
    const o = L[0], f = threads[0], svg = document.createElementNS(NS, "svg"), add = (t, c, to = svg) => { const e = to.appendChild(document.createElementNS(NS, t)); if (c) e.setAttribute("class", c); return e; }, line = add("path"), zone = add("path", "prise"), knot = add("circle", "", f.line.parentNode), act = o.el.querySelector(".act .link");
    svg.setAttribute("class", "fil corde"); svg.setAttribute("aria-hidden", "true"); o.box.prepend(svg);
    // Attaches : la ligne de la marge, le bas du bouton, la première marche. Sur téléphone, du premier point à la marche.
    const H = 1 / 120, G = 1700, P = [], pt2 = () => ({ x: 0, y: 0, i: 0 }), A = pt2(), B = pt2(), E = pt2(), v = new T.Vector3(); let hold = [A, E], bank = 0, held = -1, hx = 0, hy = 0, key = "", quiet = 0, mx = 0, my = 0, mt = 0, fit = 0, fitted = null;
    const flat = (q) => { v.copy(q).project(o.cam); return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h]; }, span = (i) => { for (let s = 1; s < hold.length; s++) if (i <= hold[s].i) return [hold[s - 1], hold[s]]; };
    const ends = (top) => {
      const r = act.getBoundingClientRect(); A.x = +f.dot.getAttribute("cx"); A.y = wide ? r.bottom + 50 : top + +f.dot.getAttribute("cy"); B.x = r.left + r.width / 2; B.y = r.bottom; [E.x, E.y] = flat(o.S.hook); hold = wide ? [A, B, E] : [A, E]; A.i = 0; B.i = 9; E.i = wide ? 34 : 9;
      hold.forEach((c, s) => { if (s) { const a = hold[s - 1], d = Math.hypot(c.x - a.x, c.y - a.y); c.rest = Math.max(d * (!wide ? 1.012 : s === 1 ? 1.02 : 1.05), 12) / (c.i - a.i); } });
      if (fit !== k || fitted !== o.S) { fit = k; fitted = o.S; v.copy(o.S.hook); v.y += 1; v.project(o.cam); o.S.thick((wide ? 2.25 : 1.75) / Math.max(1, E.y - ((1 - v.y) / 2) * h)); }
    };
    const lay = () => { P.length = 0; for (let i = 0; i <= E.i; i++) { const [a, b] = span(Math.max(1, i)), u = (i - a.i) / (b.i - a.i), x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u; P.push({ x, y, px: x, py: y }); } bank = 0; quiet = 0; };
    // On ne tire jamais plus loin que la corde ne peut aller : le doigt reste dans la portée des deux attaches voisines.
    const reach = () => { const [a, b] = span(held), give = wide ? 1.1 : 1.9; for (let r = 0; r < 6; r++) for (const [c, n] of [[a, held - a.i], [b, b.i - held]]) { const dx = hx - c.x, dy = hy - c.y, d = Math.hypot(dx, dy), q = n * b.rest * give; if (d > q) { hx = c.x + (dx / d) * q; hy = c.y + (dy / d) * q; } } };
    const fixed = (i) => i === held || hold.some((c) => c.i === i);
    const sim = (floor) => {
      const n = E.i; for (let i = 1; i < n; i++) { const p = P[i]; let vx = (p.x - p.px) * 0.993, vy = (p.y - p.py) * 0.993; const q = Math.hypot(vx, vy); if (q > 16) { vx *= 16 / q; vy *= 16 / q; } p.px = p.x; p.py = p.y; p.x += vx; p.y += vy + G * H * H; }
      for (const c of hold) { const p = P[c.i]; p.x = p.px = c.x; p.y = p.py = c.y; } if (held > 0) { P[held].x = hx; P[held].y = hy; }
      for (let s = 1; s < hold.length; s++) for (let r = 0; r < 36; r++) { const lo = hold[s - 1].i, m = hold[s].i - lo, rest = hold[s].rest;
        for (let j = 0; j < m; j++) { const i = lo + (r & 1 ? m - 1 - j : j), a = P[i], b = P[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6, e = (d - rest) / d, fa = fixed(i) ? 0 : 1, fb = fixed(i + 1) ? 0 : 1, t = fa + fb; if (!t) continue; a.x += (dx * e * fa) / t; a.y += (dy * e * fa) / t; b.x -= (dx * e * fb) / t; b.y -= (dy * e * fb) / t; } }
      for (let i = 1; i < n; i++) { const p = P[i]; if (!fixed(i) && p.y > floor) { p.y = floor; p.px += (p.x - p.px) * 0.4; } }
    };
    const near = (x, y) => { let n = -1, b = 1e9; for (let i = 1; i < E.i; i++) { if (i !== held && fixed(i)) continue; const d = Math.hypot(P[i].x - x, P[i].y - y); if (d < b) { b = d; n = i; } } return [n, b]; };
    zone.addEventListener("pointerdown", (e) => { if (!P.length || calm.matches) return; e.preventDefault(); held = near(e.clientX, e.clientY)[0]; hx = e.clientX; hy = e.clientY; reach(); quiet = 0; root.classList.add("held"); try { zone.setPointerCapture(e.pointerId); } catch {} });
    addEventListener("pointermove", (e) => { const n = performance.now(), dt = clamp(n - mt, 4, 60), dx = e.clientX - mx, dy = e.clientY - my; mx = e.clientX; my = e.clientY; mt = n; if (held > 0) { hx = mx; hy = my; reach(); quiet = 0; } else if (e.pointerType === "mouse" && P.length && !calm.matches && o.b > 0) { const [i, d] = near(mx, my); if (d < 20) { quiet = 0; const s = 8.3 / dt; for (let j = Math.max(1, i - 2); j <= Math.min(E.i - 1, i + 2); j++) { P[j].px -= clamp(dx * s * 0.22, -3, 3); P[j].py -= clamp(dy * s * 0.22, -3, 3); } } } });
    const let_go = () => { if (held < 0) return; const [a, b] = span(held); if (b === E && Math.hypot(hx - a.x, hy - a.y) + Math.hypot(hx - b.x, hy - b.y) > b.rest * (b.i - a.i) * 1.03) o.S?.hop?.(3.2); held = -1; quiet = 0; root.classList.remove("held"); };
    addEventListener("pointerup", let_go); addEventListener("pointercancel", let_go);
    return { P, hold: () => hold, get held() { return held; }, step(dt) {
      if (!(o.on && o.S?.hook)) { P.length = 0; held = -1; if (!o.S?.hook) svg.style.display = "none"; return; }
      const C = o.box.getBoundingClientRect(); ends(C.top); const k2 = [w, h, A.x, A.y, B.x, B.y, E.x, E.y].map(Math.round).join(); if (P.length !== E.i + 1) { held = -1; lay(); } if (k2 !== key) { key = k2; quiet = 0; }
      svg.style.display = ""; svg.style.zIndex = !wide && E.y < A.y - 8 ? 2 : ""; if (quiet > 1) return;
      const floor = Math.max(C.bottom - 9, E.y + 6); if (calm.matches) { for (let i = 0; i < 500; i++) sim(floor); quiet = 2; } else for (bank = Math.min(bank + dt, 0.05); bank > H; bank -= H) sim(floor);
      let go = 0; for (const p of P) go = Math.max(go, Math.abs(p.x - p.px) + Math.abs(p.y - p.py)); quiet = go < 0.02 && held < 0 ? quiet + dt : Math.min(quiet, 1.5);
      // Le tracé passe exactement par les attaches, puis suit le dessus de la marche jusqu'au fil 3D : pas de coupure.
      const at2 = (x, y) => (x - C.left).toFixed(1) + " " + (y - C.top).toFixed(1), q = P.map((p) => [p.x, p.y]); for (const l of o.S.lead.slice(1)) q.push(flat(l)); const n = q.length - 1, pinned = wide ? B.i : -1; let d = "M" + at2(...q[0]);
      for (let i = 1; i < n; i++) { if (i === pinned) { d += "L" + at2(...q[i]); continue; } const last = i === n - 1 || i + 1 === pinned; d += "Q" + at2(...q[i]) + " " + (last ? at2(...q[i + 1]) : at2((q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2)); }
      line.setAttribute("d", d); zone.setAttribute("d", d); knot.setAttribute("cx", A.x - C.left); knot.setAttribute("cy", A.y - C.top); knot.setAttribute("r", wide ? 8 : 0);
    } };
  })();

  /* ---------- Gestes : tirer, c'est tourner ---------- */
  const m = { x: -1, y: -1, in: false }; let grip = null;
  ray.params.Line.threshold = 0; // sinon un trait voisin capte le clic
  const world = (x, y) => L.find((o) => o.a <= y && y < o.b && o.x0 <= x && x < o.x1), look = (o) => { ndc.set((m.x / w) * 2 - 1, 1 - (m.y / h) * 2); ray.setFromCamera(ndc, o.cam); ray.ray.intersectPlane(front, o.S.point); };
  const hit = (o) => { look(o); const q = ray.intersectObjects(o.S.items.filter((i) => !i.fixed).map((i) => i.g), true)[0]; return q && { it: o.S.of.get(q.object), point: q.point.clone() }; };
  const place = (e) => { m.x = e.clientX; m.y = e.clientY; m.in = true; };
  canvas.addEventListener("pointerdown", (e) => { place(e); const o = world(m.x, m.y); if (!o?.S) return; const q = hit(o); grip = { o, it: q?.it, p: q?.point, x: m.x, y: m.y, lx: m.x, ly: m.y, t: performance.now(), moved: 0, vx: 0, vy: 0, wx: 0, wy: 0 }; if (q) { root.classList.add("held"); q.it.held = !q.it.drag; q.it.grab?.(grip); try { canvas.setPointerCapture(e.pointerId); } catch {} } });
  addEventListener("pointermove", (e) => {
    place(e); if (!grip) return; const g = grip, dx = m.x - g.lx, dy = m.y - g.ly, n = performance.now(), dt = Math.max(6, n - g.t) / 1000; g.lx = m.x; g.ly = m.y; g.t = n; g.moved = Math.max(g.moved, Math.hypot(m.x - g.x, m.y - g.y)); g.vx += (dx / k / dt - g.vx) * 0.45; g.vy += (-dy / k / dt - g.vy) * 0.45; g.wx = (m.x - g.x) / k; g.wy = -(m.y - g.y) / k;
    const it = g.it; if (!it || g.moved < 4) return; if (it.drag) { if (it.drag(g) === true) { grip = null; root.classList.remove("held"); } return; }
    // La surface suit le doigt : l'axe est perpendiculaire au geste, dans le repère de la caméra.
    turnBy(g.o, it, dx, dy); const r = k * it.r; v1.setFromMatrixColumn(g.o.cam.matrixWorld, 0).multiplyScalar(dy / r / dt); v2.setFromMatrixColumn(g.o.cam.matrixWorld, 1).multiplyScalar(dx / r / dt); it.w.lerp(v1.add(v2), 0.45); it.idle = 0;
  });
  function turnBy(o, it, dx, dy) { const r = k * it.r; v1.setFromMatrixColumn(o.cam.matrixWorld, 0).multiplyScalar(dy / r).add(v2.setFromMatrixColumn(o.cam.matrixWorld, 1).multiplyScalar(dx / r)); spin(it, v1, 1); }
  function spin(it, w3, dt) { const a = w3.length() * dt; if (a < 1e-6) return; it.q.premultiply(q1.setFromAxisAngle(v2.copy(w3).normalize(), a)).normalize(); }
  const end = (e, ok) => {
    const g = grip; grip = null; root.classList.remove("held"); if (e.pointerType !== "mouse") m.in = false; if (!g) return; const it = g.it;
    if (it) { it.held = false; it.drop?.(g); if (performance.now() - g.t > 90) it.w.set(0, 0, 0); it.w.clampLength(0, 14); }
    if (ok && g.moved < 6) { g.o.S.click?.(g.o.S.point); if (it?.tap) it.tap(it, g.p); else if (it && !it.free) { const s = g.p.x > it.g.position.x ? 1 : -1; it.w.add(v1.set(-2.5, 0, -s * (it.doll ? 3.4 : 1.5))); if (!it.doll) it.w.y += s * 5; it.idle = 0; } if (it?.doll && it.tap) it.w.x -= 2; }
  };
  addEventListener("pointerup", (e) => end(e, true)); addEventListener("pointercancel", (e) => end(e, false)); document.addEventListener("pointerleave", () => (m.in = false));
  canvas.addEventListener("touchstart", (e) => { if (e.touches.length !== 1) return; m.x = e.touches[0].clientX; m.y = e.touches[0].clientY; const o = world(m.x, m.y); if (o?.S && hit(o)) e.preventDefault(); }, { passive: false });

  /* ---------- Mouvement ---------- */
  function step(o, dt) {
    const S = o.S;
    for (const it of S.items) {
      if (it.free === true) continue;
      if (!it.held) {
        it.idle += dt; spin(it, it.w, dt); it.w.multiplyScalar(Math.exp(-dt * (it.doll ? 1.5 : 1.15)));
        if (it.doll) { // culbuto : le poids est en bas, il revient en se balançant
          v1.copy(UP).applyQuaternion(it.q); const up = clamp(v1.y, -1, 1); v2.crossVectors(v1, UP); if (up < -0.98) v2.set(0.4, 0, 0.6); it.w.addScaledVector(v2, (it.stiff || 7.5) * dt); if (it.stiff) it.w.multiplyScalar(Math.exp(-dt * 2));
          v1.set(0, 0, 1).applyQuaternion(it.q); if (up > 0.75) { const gaze = m.in && S.pointer ? clamp((m.x - cx - 2.15 * k) / w, -0.6, 0.6) * 0.7 : 0; let e = gaze - Math.atan2(v1.x, v1.z); e = Math.atan2(Math.sin(e), Math.cos(e)); it.w.y += e * dt * (it.idle > 2.2 ? 4 : 0.4); if (it.idle > 2.2) it.w.y *= Math.exp(-dt * 2.2); }
        } else if (it.idle > 3) { q1.copy(it.q); if (q1.w < 0) q1.set(-q1.x, -q1.y, -q1.z, -q1.w); v1.set(q1.x, q1.y, q1.z).multiplyScalar(-2); it.w.addScaledVector(v1, dt * 7); it.w.multiplyScalar(Math.exp(-dt * 3.6)); }
      }
      if (it.doll) { v1.copy(UP).applyQuaternion(it.q); it.off.set(clamp(v1.x, -1, 1) * 0.32, 0, clamp(v1.z, -1, 1) * 0.25); }
      it.g.position.copy(it.home).add(it.off); it.g.quaternion.copy(it.q);
    }
    S.tick?.(calm.matches ? 0 : time, dt); S.glass?.step(dt);
  }
  function spread(dt = 0) {
    const y = scrollY, end = L[L.length - 1];
    for (const o of L) {
      const top = o.sec.offsetTop - y, bot = top + o.sec.offsetHeight; o.a = Math.round(clamp(top, 0, h)); o.b = Math.round(clamp(bot, 0, h)); o.x0 = 0; o.x1 = w; o.enter = clamp((h - top) / h, 0, 1); o.out = clamp(bot / h, 0, 1); o.stay = o === end ? 1 : clamp((bot - h) / Math.max(1, o.sec.offsetHeight - o.box.offsetHeight), 0, 1);
      if (o.G) { const G = o.G; if (!o.v) { const to = G.want; if (to !== G.to) { G.from = G.pos; G.to = to; G.t = 0; } if (o.b <= o.a || calm.matches) G.t = 1; G.t = Math.min(1, G.t + dt / (0.3 + 0.08 * Math.abs(G.to - G.from))); const u = G.t * G.t * (3 - 2 * G.t); G.pos = G.from + (G.to - G.from) * u; }
        o.x0 = Math.round(clamp(o.v - G.pos, 0, 1) * w); o.x1 = Math.round(clamp(o.v + 1 - G.pos, 0, 1) * w); if (o.v) o.enter = Math.min(o.enter, clamp(G.pos - o.v + 1, 0, 1)); }
      o.on = o.b > o.a && o.x1 > o.x0;
    }
  }
  function draw(dt) {
    spread(dt); time += dt; const mid = L.findIndex((o) => o.a <= h * 0.5 && o.b > h * 0.5 && o.x0 <= w * 0.25 && o.x1 > w * 0.25), head = world(w * 0.5, 34);
    if (mid >= 0 && (mid !== at || !rail.dataset.on)) { at = mid; rail.dataset.on = 1; const own = [...rail.children].filter((a) => +a.dataset.i <= at).pop(); [...rail.children].forEach((a) => (a === own ? a.setAttribute("aria-current", "step") : a.removeAttribute("aria-current"))); } if (head) $("header").dataset.t = head.id; rail.dataset.t = (world(w - 12, h * 0.5) || L[at]).id;
    for (const o of L) if (o.G && !o.v) { const G = o.G, near = Math.round(G.pos); if (G.near !== near) { G.near = near; o.col.dataset.t = G.V[near].dataset.t; G.tabs.forEach((b, i) => { b.setAttribute("aria-selected", i === near); G.V[i].classList.toggle("actif", i === near); }); o.box.style.top = Math.min(0, h - o.box.offsetHeight) + "px"; } if (!G.seen && o.enter >= 1 && o.b > h * 0.6) { G.seen = 1; G.tabs[0].parentNode.classList.add("appel"); } }
    if (!gl) return; const under = m.in && !grip ? world(m.x, m.y) : null;
    for (const o of L) { o.bg.style.visibility = o.on ? "visible" : "hidden"; if (o.S) o.S.hot = grip?.o === o ? grip.it : null; if (o.on) { o.col.style.opacity = o.enter >= 1 ? clamp((o.out - 0.55) / 0.35, 0, 1) : 1; o.bg.style.clipPath = `inset(${o.a}px ${w - o.x1}px ${h - o.b}px ${o.x0}px)`; build(o); } if (o.G) { const st = o.el.style; st.visibility = o.on ? "visible" : "hidden"; st.clipPath = o.x0 <= 0 && o.x1 >= w ? "none" : `inset(-80px ${o.x1 >= w ? -80 : Math.max(0, o.px + o.pw - o.x1)}px -80px ${o.x0 <= 0 ? -80 : Math.max(0, o.x0 - o.px)}px)`; } }
    if (under?.S) { under.S.hot = hit(under)?.it || null; canvas.style.cursor = under.S.hot ? (under.S.hot.tap ? "pointer" : "grab") : "default"; }
    gl.setScissorTest(false); gl.setClearColor(0, 0); gl.clear();
    for (const o of L) if (o.on && o.S) {
      const S = o.S, c = o.cam; S.enter = calm.matches ? 1 : o.enter; S.stay = o.stay; S.pointer = m.in && (grip ? grip.o === o : under === o); if (S.pointer) look(o); for (let r = dt; r > 1e-4; r -= 1 / 90) step(o, Math.min(r, 1 / 90));
      if (S.shake > 0.01) { S.shake *= Math.exp(-dt * 3.2); aim(o, Math.sin(time * 71) * S.shake * 9, Math.cos(time * 57) * S.shake * 12); } else if (S.shake) { S.shake = 0; aim(o); }
      if (S.mir) { gl.getDrawingBufferSize(S.mir.res.value); if (mirror) { // le reflet : la scène vue de sous le sol, retournée deux fois
        back.matrixWorld.multiplyMatrices(about, c.matrixWorld); back.matrixWorldInverse.copy(back.matrixWorld).invert(); back.projectionMatrix.multiplyMatrices(flip, c.projectionMatrix); back.projectionMatrixInverse.copy(back.projectionMatrix).invert();
        S.cyc.visible = false; if (S.glass) S.glass.low.visible = true; gl.shadowMap.autoUpdate = false; gl.setScissorTest(false); gl.setRenderTarget(pool); gl.clear(); gl.render(S.scene, back); gl.setRenderTarget(null); gl.shadowMap.autoUpdate = true; S.cyc.visible = true; if (S.glass) S.glass.low.visible = false; } }
      gl.setScissorTest(true); gl.setScissor(o.x0, h - o.b, o.x1 - o.x0, o.b - o.a); gl.clearDepth(); S.render ? S.render(gl, c) : gl.render(S.scene, c); if (S.glass) { gl.copyFramebufferToTexture(rear); S.glass.sync(c, rear, S.mir.res.value); gl.render(S.glass.scene, c); }
    }
    cord.step(dt);
  }
  let last = 0, slow = 0, seen = 0;
  function loop(t) {
    if (stopped) return; requestAnimationFrame(loop); if (document.hidden) { last = 0; return; } const dt = last ? (t - last) / 1000 : 1 / 60; last = t; draw(clamp(dt, 0.001, 0.05));
    // Trop lent : on baisse la finesse, puis on coupe les reflets, jamais la fluidité.
    if (dt < 0.25) { slow += dt; if (++seen === 45) { if (slow / seen > 0.025) { if (fine > 1) { fine = Math.max(1, fine * 0.82); measure(); } else if (mirror) { mirror = false; L.forEach((o) => o.S?.mir && (o.S.mir.gloss.value = 0)); } else if (fine > 0.75) { fine = Math.max(0.75, fine * 0.85); measure(); } } slow = seen = 0; } }
  }
  speak(); if (gl) root.classList.add("drawn"); measure(); spread(); if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); draw(1 / 60);
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 120)), next = () => { const o = L.find((q) => !q.S); if (o && gl && !stopped) { build(o); idle(next); } }; setTimeout(() => idle(next), 700);
  let size = ""; new ResizeObserver(() => { const s = innerWidth + "x" + canvas.clientHeight; if (s !== size) { size = s; measure(); } }).observe(canvas); document.fonts?.ready.then(measure);
  canvas.addEventListener("webglcontextlost", () => root.classList.remove("drawn")); requestAnimationFrame(loop);
  window.site = { cord, L, gl, draw, measure, go, stop: () => (stopped = true) };
})();
