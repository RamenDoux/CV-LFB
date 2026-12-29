// Le studio : un fond sans couture, des lettres en bois laqué, une tour de daruma otoshi.
// Unités : mètres de jouet. Le sol est à y = 0, les lettres sont posées à z = 0.
(() => {
  const T = window.THREE, CV = window.CV, root = document.documentElement, $ = (s) => document.querySelector(s);
  const canvas = $("#scene"), sections = [...document.querySelectorAll("main section")];
  let gl;
  try { gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); }
  catch { return; } // sans WebGL, la page reste une page : les mots sont dans le HTML
  gl.toneMapping = T.NeutralToneMapping;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.VSMShadowMap;

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
  const rand = (a = 0, b = 1) => a + Math.random() * (b - a);

  /* ---------- Couleurs de chaque étape ---------- */

  const WOOD = ["#2a4bb8", "#f3b61f", "#1d8a63", "#f2a5b5", "#f7f4ee"]; // les cinq disques
  // fond, grand rond, encre des textes, lettres (une couleur par rangée)
  const SETS = [
    { bg: "#ecebe8", sun: "#f6f5f3", ink: "#1b1613", letters: ["#1f3388"] },
    { bg: "#a9c7e8", sun: "#c9def5", ink: "#12224f", letters: ["#f7f4ee"] },
    { bg: "#0e5c4a", sun: "#177a62", ink: "#ffffff", letters: ["#f7c21a", "#f2a5b5", "#f2a5b5"] },
    { bg: "#f2a5b5", sun: "#f9c4cf", ink: "#3d0a20", letters: ["#7a1440"] },
    { bg: "#2443a8", sun: "#3357c8", ink: "#ffffff", letters: ["#f7f4ee"] },
    { bg: "#eeeae4", sun: "#dc3a24", ink: "#161616", letters: ["#1c1c1e"], centre: true },
    { bg: "#a9c7e8", sun: "#c9def5", ink: "#12224f", letters: ["#1f3388"] },
    { bg: "#a5dbc0", sun: "#c5ecd8", ink: "#0a3a2d", letters: ["#0f6b52"] },
    { bg: "#1a2660", sun: "#2a3a86", ink: "#ffffff", letters: ["#f3b61f"] },
    { bg: "#cbb7f0", sun: "#dccdf8", ink: "#2a1650", letters: ["#1f3388"] },
  ];

  /* ---------- Lumière et décor ---------- */

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(24, 1, 1, 120), PITCH = 0.17;
  {
    // Les boîtes à lumière du studio, que la laque reflète.
    const room = new T.Scene(), box = (w, h, d, x, y, z, v) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(v, v, v) })); m.position.set(x, y, z); room.add(m); };
    const wall = new T.Mesh(new T.BoxGeometry(24, 16, 24), new T.MeshBasicMaterial({ color: new T.Color(0.85, 0.85, 0.85), side: T.BackSide })); wall.position.y = 5; room.add(wall);
    box(8, 0.2, 5, -2, 12, 3, 9); box(0.2, 7, 4, -11, 5, 4, 5); box(0.2, 6, 1.4, 11, 5, 2, 6); box(9, 0.5, 0.2, 0, 8, 11.5, 4);
    const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, 0.03).texture; pm.dispose();
    scene.environmentIntensity = 0.6;
  }
  const key = new T.DirectionalLight(0xfff4e6, 2.1);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.blurSamples = 16; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.05;
  scene.add(key, key.target, new T.HemisphereLight(0xffffff, 0xffffff, 0.4));
  { const fill = new T.DirectionalLight(0xffffff, 0.55); fill.position.set(3, 3, 14); scene.add(fill); }

  const setU = { bg: { value: new T.Color() }, sun: { value: new T.Color() }, at: { value: new T.Vector3(0, 3, 4) } };
  {
    // Sol, congé, mur : un seul profil balayé, comme un cyclorama.
    const p = [[60, 0]]; for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI / 2; p.push([-7 - Math.sin(a) * 6, 6 - Math.cos(a) * 6]); } p.push([-13, 60]);
    const geo = new T.PlaneGeometry(1, 1, 1, p.length - 1), v = geo.attributes.position;
    p.forEach(([z, y], i) => { v.setXYZ(i * 2, -90, y, z); v.setXYZ(i * 2 + 1, 90, y, z); });
    geo.setIndex(p.slice(1).flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2])); geo.computeVertexNormals();
    const cyc = new T.Mesh(geo, new T.ShaderMaterial({
      uniforms: setU, toneMapped: false,
      vertexShader: `varying vec3 w; void main(){ w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec3 w; uniform vec3 bg,sun,at; // at : centre et rayon du rond, en pixels
        float noise(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(0.06711056,0.00583715)))); }
        void main(){
          vec3 c=mix(bg,sun,smoothstep(1.0,-1.0,length(gl_FragCoord.xy-at.xy)-at.z));
          // Une nappe de lumière au sol, le haut du mur qui s'éteint.
          float pool=exp(-dot(w.xz*vec2(0.085,0.12),w.xz*vec2(0.085,0.12)))*step(w.y,5.0);
          c*=0.955+0.075*pool; c*=1.0-0.14*smoothstep(4.0,15.0,w.y); c*=1.0-0.05*smoothstep(0.0,4.0,w.y)*smoothstep(6.5,2.0,w.y);
          gl_FragColor=linearToOutputTexel(vec4(c,1.0)); gl_FragColor.rgb+=(noise(gl_FragCoord.xy)-0.5)/160.0;
        }` }));
    const under = new T.Mesh(geo, new T.ShadowMaterial({ opacity: 0.34, color: 0x000820, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    under.receiveShadow = true; cyc.frustumCulled = under.frustumCulled = false; scene.add(cyc, under);
  }

  /* ---------- Jouets ---------- */

  const paint = {};
  const lacquer = (c) => paint[c] || (paint[c] = new T.MeshPhysicalMaterial({ color: c, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22 }));
  const solid = (geo, mat) => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };

  const DEEP = 0.36, forms = {};
  const CAP = (() => { let a = 9, b = -9; for (const c of window.GLYPHS.H.d) for (let i = 2; i < c.length; i += 2) { a = Math.min(a, c[i]); b = Math.max(b, c[i]); } forms.base = a; return b - a; })();
  function form(ch) {
    if (forms[ch]) return forms[ch];
    const path = new T.ShapePath();
    for (const [k, ...v] of window.GLYPHS[ch].d) ({ M: () => path.moveTo(...v), L: () => path.lineTo(...v), Q: () => path.quadraticCurveTo(...v), C: () => path.bezierCurveTo(...v) })[k]?.();
    let geo = new T.ExtrudeGeometry(path.toShapes(), { depth: DEEP - 0.06, bevelThickness: 0.03, bevelSize: 0.022, bevelOffset: -0.022, bevelSegments: 4, curveSegments: 10 });
    geo = T.toCreasedNormals(geo, 0.6); geo.computeBoundingBox();
    // Les faces avant et arrière restent parfaitement planes ; seuls les bords sont adoucis.
    const P = geo.attributes.position, N = geo.attributes.normal, zs = [geo.boundingBox.min.z, geo.boundingBox.max.z];
    for (let i = 0; i < P.count; i += 3) zs.forEach((z, m) => { if ([0, 1, 2].every((n) => Math.abs(P.getZ(i + n) - z) < 1e-5)) for (let n = 0; n < 3; n++) N.setXYZ(i + n, 0, 0, m ? 1 : -1); });
    const b = geo.boundingBox; geo.translate(-(b.min.x + b.max.x) / 2, -forms.base - CAP / 2, -(DEEP - 0.06) / 2);
    return (forms[ch] = { geo, w: b.max.x - b.min.x });
  }

  // Le disque : un palet aux bords doux.
  const DISC_R = 1.12, DISC_H = 0.44;
  const discGeo = (() => { const p = [new T.Vector2(0, -DISC_H / 2)], r = 0.11;
    for (let k = 0; k < 2; k++) for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (k + i / 8) * (Math.PI / 2); p.push(new T.Vector2(DISC_R - r + Math.cos(a) * r, (k ? 1 : -1) * (DISC_H / 2 - r) + Math.sin(a) * r)); }
    p.push(new T.Vector2(0, DISC_H / 2)); return new T.LatheGeometry(p, 72); })();

  // Le daruma : papier mâché laqué, visage peint directement dans la matière.
  const DOLL = 0.98;
  const dollMat = new T.MeshPhysicalMaterial({ color: "#f6f6f3", roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.16 });
  const eyeU = { painted: { value: 0 } };
  dollMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, eyeU);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vToy;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvToy=position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vToy; uniform float painted;
      float ramp_(float a,float b,float x){return smoothstep(0.0,1.0,(x-a)/(b-a));}
      float stroke_(vec2 p,vec2 c,float r,float from,float to,float thick,float px){
        vec2 q=p-c; float t=(atan(q.y,q.x)-from)/(to-from); if(t<0.0||t>1.0) return 0.0;
        return ramp_(px,-px,abs(length(q)-r)-thick*pow(sin(3.14159*t),0.6)); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      { float an=atan(vToy.x,vToy.z)/0.5236, la=vToy.y/0.25, fx=fwidth(vToy.y)*0.9+0.0015; float gr=max(1.0-smoothstep(0.004,0.004+fx,abs(fract(an+0.5)-0.5)*0.5236*length(vToy.xz)),1.0-smoothstep(0.003,0.003+fx,abs(fract(la+0.5)-0.5)*0.25)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.03),gr*0.75); }
      if(vToy.z>0.0){
        vec2 p=vToy.xy, w=vec2(abs(p.x),p.y); float px=fwidth(p.y)*0.8+0.001;
        vec3 gold=vec3(0.015), inkC=vec3(0.012);
        float g=0.0; for(int i=0;i<3;i++){ float k=float(i); g=max(g,stroke_(w,vec2(0.0,0.17),0.80+k*0.125,-1.45,-0.52-k*0.12,0.026,px)); }
        diffuseColor.rgb=mix(diffuseColor.rgb,gold,g);
        float r=(length((p-vec2(0.0,0.21))/vec2(0.64,0.48))-1.0)*0.54;
        diffuseColor.rgb=mix(diffuseColor.rgb,gold,ramp_(px,-px,abs(r-0.012)-0.02));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.94),ramp_(px,-px,r));
        float e=length(w-vec2(0.245,0.24)), k=0.0;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.98),ramp_(px,-px,e-0.15));
        k=max(k,ramp_(px,-px,abs(e-0.155)-0.011));
        // L'œil gauche du daruma (à droite pour nous) se peint en premier.
        float pupil=p.x>0.0?0.088:0.088*painted; k=max(k,ramp_(px,-px,e-pupil)*step(0.002,pupil));
        k=max(k,stroke_(w,vec2(0.27,0.27),0.255,0.45,2.7,0.045,px));
        k=max(k,stroke_(w,vec2(0.355,-0.02),0.115,-2.9,0.7,0.030,px));
        k=max(k,stroke_(w,vec2(0.045,0.06),0.042,-2.8,-0.1,0.011,px));
        k=max(k,stroke_(p,vec2(0.0,-0.01),0.10,-2.5,-0.64,0.014,px));
        diffuseColor.rgb=mix(diffuseColor.rgb,inkC,k);
      }`);
  };
  const dollGeo = (() => { const p = []; for (let i = 0; i <= 72; i++) { const y = -Math.cos((i / 72) * Math.PI); p.push(new T.Vector2(Math.max(1e-4, Math.pow(Math.max(0, 1 - y * y), 0.44) * (0.985 - 0.13 * y - 0.05 * Math.cos(y * 3.4 + 0.9))), y)); } return new T.LatheGeometry(p, 96); })();

  /* ---------- Cadre ---------- */

  let vw = 1, vh = 1, k = 100, Ws = 14, tall = false, floorY = 500, towerX = 5, towerS = 1, now = 0, here = -1, seenK = 0, seenF = 0;
  // Chaque étape a son cadre, selon la longueur de son texte ; la caméra glisse de l'un à l'autre.
  function look(kk, floor) {
    seenK = kk; seenF = floor; const d = vh / kk / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.position.set(0, 1.6 + Math.sin(PITCH) * d, Math.cos(PITCH) * d); camera.lookAt(0, 1.6, 0); camera.far = d + 80; camera.near = d * 0.3;
    camera.aspect = vw / vh; camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const p = new T.Vector3(0, 0, 0).project(camera); camera.setViewOffset(vw, vh, 0, (0.5 - p.y / 2) * vh - floor, vw, vh);
  }
  function frameIt(i) {
    vw = innerWidth; vh = canvas.clientHeight || innerHeight; tall = vw / vh < 0.95;
    const el = sections[i].querySelector(".text"), high = sections[i].id === "savoir-faire" ? CV.tallest(el) : el.offsetHeight, low = parseFloat(getComputedStyle($(".text")).bottom) || 26;
    // Le sol s'arrête au-dessus du texte : rien ne se recouvre.
    floorY = vh - Math.max(high, vh * (tall ? 0.2 : 0.14)) - low - (tall ? 50 : 72);
    const need = tall ? [6.7, 5.6] : [14.6, 4.75];
    k = Math.min(vw / need[0], Math.max(60, floorY - 66) / need[1]); Ws = vw / k;
    const stage = Math.min(Ws, tall ? 7.4 : 17);
    towerS = tall ? 0.76 : 1; towerX = stage / 2 - DISC_R * towerS - (tall ? 0.42 : 0.9);
    const s = Math.max(9, Ws / 2 + 2), c = key.shadow.camera; key.position.set(-6, 13, 9); key.target.position.set(0, 0, 0);
    Object.assign(c, { left: -s, right: s, top: 10, bottom: -9, near: 1, far: 40 }); c.updateProjectionMatrix();
  }

  /* ---------- Lettres et petits mots ---------- */

  const pieces = [], G = 30; // pieces : tout ce qui se lance et revient
  function piece(text, scale, mat, x, y, z, order, high = 1) {
    const group = new T.Group(); let w = 0; const parts = [...text].map((c) => form(c));
    parts.forEach((f) => (w += f.w)); w += 0.05 * CAP * (parts.length - 1);
    let at = -w / 2; for (const f of parts) { const m = solid(f.geo, mat); m.position.x = at + f.w / 2; at += f.w + 0.05 * CAP; group.add(m); }
    group.scale.set(scale, scale * high, scale); scene.add(group);
    const h = (CAP * scale * high) / 2, o = { group, home: [x, y + h, z], h, w: w * scale, p: [x, y + h, z], v: [0, 0, 0], r: [0, 0, 0], q: [0, 0, 0], mode: "home", t: 0, wait: 0, lean: 0 };
    if (!still.matches) { o.mode = "drop"; o.wait = order * 0.045; o.p[1] = y + h + 8 + order * 0.25; o.r = [rand(-0.5, 0.5), rand(-0.3, 0.3), rand(-0.35, 0.35)]; }
    group.userData.toy = { kind: "piece", o }; pieces.push(o); return o;
  }
  // Monuments en bois, derrière ou autour du daruma.
  const LIEU = window.LIEUX(T), monuments = {}, MONU = { paris: ["#9a6a3c", 4.3, -1.75], kl: ["#b9c9d6", 3.9, -1.6], tokyo: ["#dc3a24", 4.7, -1.5], gbg: ["#e0562a", 3, 0] };
  function monumentGeo(kind) { if (!monuments[kind]) { monuments[kind] = LIEU[kind](); monuments[kind].translate(0, -0.5, 0); } return monuments[kind]; }
  function monument(kind, order) {
    const [c, size, z] = MONU[kind], s = size * (tall ? 0.8 : 1), group = new T.Group(); group.add(solid(monumentGeo(kind), lacquer(c))); group.scale.set(kind === "tokyo" ? s * 0.8 : s, s, s); scene.add(group);
    const h = s / 2, home = [towerX - (kind === "paris" ? 0.35 : 0), h, z], o = { group, home, h, w: s * 0.6, p: [...home], v: [0, 0, 0], r: [0, 0, 0], q: [0, 0, 0], mode: "home", t: 0, wait: 0, lean: 0, turn: kind === "paris" ? 0.35 : 0 };
    if (!still.matches) { o.mode = "drop"; o.wait = order * 0.045; o.p[1] = h + 9; } else o.r[1] = o.turn;
    group.userData.toy = { kind: "piece", o }; pieces.push(o);
  }
  function words(i) {
    if (sections[i].id === "bac-a-sable") return;
    const d = sections[i].dataset, en = CV.lang === "en", set = SETS[i];
    const lines = (tall ? (en && d.tallEn) || d.tall : (en && d.wordEn) || d.word).split("/");
    const GAP = 0.055 * CAP, rows = lines.map((t) => { let w = 0; const l = []; for (const c of t) { if (c === " ") { w += 0.35 * CAP; continue; } const f = form(c); l.push([c, w + f.w / 2]); w += f.w + GAP; } return { l, w: w - GAP }; });
    const wide = Math.max(...rows.map((r) => r.w)), left = -Math.min(Ws, tall ? 7.4 : 17) / 2 + (tall ? 0.42 : 0.7), right = towerX - DISC_R * towerS - (tall ? 0.18 : 0.55);
    const accent = /[ÉÈ]/.test(lines[0]) ? 0.24 : 0, top = clamp(((floorY - 78) / k) * (tall ? 0.86 : 0.93), 2, tall ? 8 : 5.4);
    // Chaque rangée remplit la largeur ; celle du bas porte les autres, pour de vrai.
    const base = Math.min((right - left) / wide, top / (CAP * (rows.length + accent)), (tall ? 2.9 : 3.7) / CAP), mid = (left + right) / 2;
    let sizes = rows.map((r) => Math.min((right - left) / r.w, base * 1.7));
    const tallness = () => sizes.reduce((a, b) => a + b * CAP, 0) + accent * sizes[0] * CAP;
    if (tallness() > top) { const f = top / tallness(); sizes = sizes.map((x) => x * f); }
    // Comme des caractères en bois : on les étire en hauteur jusqu'à remplir le plateau.
    const high = clamp(top / tallness(), 1, tall ? 2.3 : 2), s = sizes[rows.length - 1];
    let n = 0, floor = 0;
    for (let j = rows.length - 1; j >= 0; j--) {
      for (const [c, x] of rows[j].l) piece(c, sizes[j], lacquer(set.letters[Math.min(j, set.letters.length - 1)]), mid + (x - rows[j].w / 2) * sizes[j], floor, 0, n++, high);
      floor += CAP * sizes[j] * high;
    }
    if (d.extra && d.extra !== "balls") {
      const list = d.extra.split(","), many = list.length > 1, kanji = d.lieu, wood = kanji ? ["#dc3a24", "#dc3a24"] : [WOOD[4], WOOD[1], WOOD[0], WOOD[2]];
      const span = (t) => [...t].reduce((a, c) => a + form(c).w + 0.05 * CAP, 0), lines = many && tall && !kanji ? [list.slice(0, 2), list.slice(2)] : [list];
      let m = 0, floor2 = 0;
      lines.forEach((line, row) => {
        const air = (kanji ? 1.6 : 0.5) * CAP, all = line.reduce((a, t) => a + span(t) + air, -air), size = Math.min((right - left) / all, (tall ? 0.6 : 0.8) * (kanji === "kl" ? 0.85 : kanji ? 1.4 : 1) / CAP);
        let x = mid - (all * size) / 2;
        for (const t of line) {
          const w = span(t) * size, o = piece(t, size, lacquer(wood[m]), x + w / 2, floor2, (s * DEEP) / 2 + (kanji === "kl" ? 1.5 : 0.7), n++);
          o.turn = many ? (m % 2 ? -1 : 1) * 0.1 : -0.12; if (still.matches) o.r[1] = o.turn; x += w + air * size; m++;
        }
        floor2 += CAP * size;
      });
    }
    if (d.lieu) monument(d.lieu, n);
  }
  function leave(way) {
    held = null; root.classList.remove("held");
    for (const o of pieces) if (o.mode !== "gone") {
      if (still.matches) { o.mode = "gone"; o.t = 9; continue; }
      o.mode = "gone"; o.t = 0; o.v = [rand(-3, 3) - 4, rand(6, 10) * way + 2, rand(3, 8)]; o.q = [rand(-7, 7), rand(-7, 7), rand(-5, 5)];
    }
  }

  /* ---------- La tour ---------- */

  const discs = WOOD.map((c, i) => { const m = solid(discGeo, lacquer(c)), o = { m, i, p: [30, 0, 0], v: [0, 0, 0], r: 0, q: 0, on: false, out: 0, sign: 1 }; m.userData.toy = { kind: "disc", o }; scene.add(m); return o; });
  const dollMesh = solid(dollGeo, dollMat), doll = { p: [0, 0, 0], v: [0, 0, 0], r: [0, 0, 0], q: [0, 0, 0], eye: 0 };
  dollMesh.userData.toy = { kind: "doll" }; scene.add(dollMesh);
  const count = () => +sections[here].dataset.discs;
  function knock(d, dir) { if (d.out > 0) return; d.out = 1.7; d.sign = dir || 1; d.v = [d.sign * 9, 2, d.sign < 0 ? 7 : 3]; d.q = d.sign * -6; doll.q[2] += d.sign * 1.2; }

  /* ---------- 23 billes ---------- */

  const balls = [], ballGeo = new T.SphereGeometry(1, 40, 28);
  function pour() {
    for (let i = 0; i < 23; i++) { const m = solid(ballGeo, lacquer(["#f3b61f", "#f2a5b5", "#1d8a63", "#dc3a24", "#f7f4ee"][i % 5])), r = rand(0.2, 0.33) * (tall ? 0.7 : 1); m.scale.setScalar(r); scene.add(m);
      const o = { m, r, p: [rand(-0.45, 0.4) * Ws, still.matches ? r : 6 + i * 0.35, rand(1.5, 2.1)], v: [rand(-1, 1), 0, 0] }; m.userData.toy = { kind: "ball", o }; balls.push(o); }
  }

  /* ---------- Bac à sable ---------- */

  // Ici la physique est complète (cannon-es) : les jouets se cognent, s'empilent et roulent.
  const sand = (() => {
    const K = window.CANNON; let world = null, toys = [], grip = null, hand = null, roof = 5, float = false, next = 0, turn = 0; const LET = "LOUISTOKYOPARIS", tmp = new T.Vector3();
    const wall = (x, y, z, ax, an) => { const b = new K.Body({ mass: 0, shape: new K.Plane() }); b.position.set(x, y, z); if (ax) b.quaternion.setFromAxisAngle(new K.Vec3(...ax), an); world.addBody(b); };
    function start() {
      world = new K.World({ gravity: new K.Vec3(0, float ? 0 : -26, 0) }); world.allowSleep = true; world.solver.iterations = 14; world.defaultContactMaterial.friction = 0.45; world.defaultContactMaterial.restitution = 0.18;
      const e = Ws / 2 - 0.15; wall(0, 0, 0, [1, 0, 0], -Math.PI / 2); wall(-e, 0, 0, [0, 1, 0], Math.PI / 2); wall(e, 0, 0, [0, 1, 0], -Math.PI / 2); wall(0, 0, -2.6); wall(0, 0, 2.4, [0, 1, 0], Math.PI); wall(0, 11, 0, [1, 0, 0], Math.PI / 2); roof = (floorY - 70) / k;
    }
    function add(mesh, shapes, mass, x, y, z, scale) {
      if (toys.length >= 70) { const old = toys.shift(); world.removeBody(old.b); scene.remove(old.m); }
      const b = new K.Body({ mass, linearDamping: 0.05, angularDamping: 0.18, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.6 }); for (const [s, o] of shapes) b.addShape(s, o); b.position.set(x, y, z); world.addBody(b);
      if (scale) mesh.scale.set(...scale); scene.add(mesh); const t = { m: mesh, b }; mesh.traverse((q) => (q.userData.sand = t)); toys.push(t); return t;
    }
    const spot = () => [rand(-0.3, 0.3) * Math.min(Ws, 14), rand(6, 8), rand(-0.6, 0.8)], U = () => (tall ? 0.62 : 1);
    const make = {
      letter(c, at) { const ch = c || LET[next++ % LET.length], f = form(ch), s = (1.55 / CAP) * U(), y = 1.25, m = solid(f.geo, lacquer(["#16130f"][0])); const p = at || spot(), t = add(m, [[new K.Box(new K.Vec3((f.w * s) / 2, (CAP * s * y) / 2, (DEEP * s) / 2))]], 1.2, ...p, [s, s * y, s]); if (!at) t.b.angularVelocity.set(rand(-2, 2), rand(-2, 2), rand(-2, 2)); return t; },
      disc(_, at) { const r = 0.95 * U(), k = r / DISC_R; return add(solid(discGeo, lacquer(["#8c1f3d", "#d6402a", "#f07f2c", "#f7b93e", "#f08fb0"][turn++ % 5])), [[new K.Cylinder(r, r, DISC_H * k, 20)]], 1.4, ...(at || spot()), [k, k, k]); },
      ball() { for (let i = 0; i < 5; i++) { const r = rand(0.22, 0.4) * U(), [x, y, z] = spot(), t = add(solid(ballGeo, lacquer(["#f7b93e", "#f08fb0", "#f07f2c", "#d6402a", "#f7dfae"][i])), [[new K.Sphere(r)]], r * 1.6, x, y + i * 0.5, z, [r, r, r]); t.b.angularDamping = 0.35; } },
      doll(_, at) { const r = 0.8 * U(), t = add(solid(dollGeo, dollMat), [[new K.Sphere(r * 0.95), new K.Vec3(0, r * 0.42, 0)]], 2.4, ...(at || spot()), null); t.m.scale.setScalar(r); t.lift = r * 0.42; t.b.angularDamping = 0.55; return t; }, // lesté : il se relève
      lieu(_, at) { const kind = ["paris", "kl", "gbg"][turn++ % 3], s = 2.6 * U(), w = { paris: 0.24, kl: 0.33, tokyo: 0.42, gbg: 0.56 }[kind], d = { paris: 0.24, kl: 0.13, tokyo: 0.06, gbg: 0.17 }[kind], shapes = kind === "paris" ? [[new K.Box(new K.Vec3(w * s, 0.1 * s, d * s)), new K.Vec3(0, -0.4 * s, 0)], [new K.Box(new K.Vec3(0.1 * s, 0.2 * s, 0.1 * s)), new K.Vec3(0, -0.1 * s, 0)], [new K.Box(new K.Vec3(0.035 * s, 0.2 * s, 0.035 * s)), new K.Vec3(0, 0.3 * s, 0)]] : [[new K.Box(new K.Vec3(w * s, 0.5 * s, d * s))]]; return add(solid(monumentGeo(kind), lacquer(MONU[kind][0])), shapes, 2, ...(at || spot()), [s, s, s]); },
    };
    function fill() {
      const u = U(), g = Math.min(Ws * 0.8, 11) / 5; [..."LOUIS"].forEach((c, i) => make.letter(c, [(i - 2) * g, 5 + i * 0.5, -0.9]));
      for (let i = 0; i < 5; i++) make.disc(0, [Ws * 0.26, 0.3 * u + i * DISC_H * 0.86 * u, 1.1]); make.doll(0, [Ws * 0.26, 5 * DISC_H * 0.9 * u + 1.2, 1.1]); for (let i = 0; i < 3; i++) make.lieu(0, [(-0.36 + i * 0.2) * Ws, 7 + i, 1]); make.ball();
    }
    const empty = () => { grip = null; root.classList.remove("held"); toys.forEach((t) => scene.remove(t.m)); toys = []; world = null; };
    const wake = () => toys.forEach((t) => t.b.wakeUp());
    const pick = () => { const h = ray.intersectObjects(toys.map((t) => t.m), true)[0]; return h && { t: h.object.userData.sand, point: h.point.clone() }; };
    const api = {
      on: false,
      toggle(yes) { if (yes === api.on && !yes) return; if (world) empty(); api.on = yes; if (yes) { start(); fill(); } },
      under(x, y) { cast(x, y); return pick(); }, over: () => { ndc.set(mouse.x, -mouse.y); ray.setFromCamera(ndc, camera); return pick(); },
      grab() { const h = pick(); if (!h) return false; const a = at(h.point.z); const b = h.t.b, l = b.pointToLocalFrame(new K.Vec3(h.point.x, h.point.y, h.point.z)); hand ||= new K.Body({ mass: 0, type: K.Body.KINEMATIC, collisionFilterMask: 0 }); hand.position.set(h.point.x, h.point.y, h.point.z); world.addBody(hand); b.wakeUp(); b.angularDamping = 0.6; const j = new K.PointToPointConstraint(b, l, hand, new K.Vec3(0, 0, 0), b.mass * 90); world.addConstraint(j); grip = { t: h.t, z: h.point.z, j, to: [a.x, a.y] }; root.classList.add("held"); return true; },
      move() { if (!grip) return; const a = at(grip.z); grip.to = [a.x, a.y]; },
      drop() { if (grip && world) { world.removeConstraint(grip.j); world.removeBody(hand); grip.t.b.angularDamping = grip.t.damp ?? 0.18; } grip = null; root.classList.remove("held"); },
      step(dt) {
        if (!world) return;
        // On tient le jouet par le point touché : il pend, bascule et tourne autour des doigts.
        if (grip) { grip.t.b.wakeUp(); const p = hand.position; p.x += clamp(grip.to[0] - p.x, -30 * dt, 30 * dt); p.y += clamp(Math.max(0.15, grip.to[1]) - p.y, -30 * dt, 30 * dt); p.z += (0.4 - p.z) * Math.min(1, dt * 4); }
        // Apesanteur : aucune force, juste une dérive lente et des parois élastiques, plafond compris.
        if (float) for (const { b } of toys) { b.wakeUp(); const v = b.velocity, n = v.length(); if (n > 1.6) v.scale(Math.exp(-dt * 0.8), v); if (b.position.y > roof - 0.5) v.y = -Math.abs(v.y); if (b.position.y < 0.7 && v.y < 0) v.y = Math.abs(v.y) + 0.05; }
        world.step(1 / 90, dt, 6);
        for (const t of toys) { if (t.b.position.y < -3) t.b.position.set(0, 6, 0); t.m.position.copy(t.b.position); t.m.quaternion.copy(t.b.quaternion); if (t.lift) t.m.position.add(tmp.set(0, t.lift, 0).applyQuaternion(t.m.quaternion)); }
      },
      act(name, btn) {
        if (!world) return; if (make[name]) return make[name]();
        if (name === "shake") { wake(); toys.forEach(({ b }) => { b.velocity.set(rand(-7, 7), rand(6, 13), rand(-3, 3)); b.angularVelocity.set(rand(-6, 6), rand(-6, 6), rand(-6, 6)); }); }
        if (name === "float") { float = !float; btn.setAttribute("aria-pressed", float); world.gravity.set(0, float ? 0 : -26, 0); world.defaultContactMaterial.restitution = float ? 0.85 : 0.18; wake(); toys.forEach(({ b }) => { b.linearDamping = float ? 0 : 0.05; if (float) { b.position.y = Math.min(b.position.y, roof - 0.8); b.velocity.set(rand(-0.5, 0.5), rand(-0.45, 0.45), rand(-0.2, 0.2)); b.angularVelocity.set(rand(-0.6, 0.6), rand(-0.6, 0.6), rand(-0.6, 0.6)); } }); }
        if (name === "clear") { empty(); float = false; $('[data-toy="float"]').setAttribute("aria-pressed", false); start(); fill(); }
      },
      get toys() { return toys; },
    };
    document.querySelectorAll("#toys button").forEach((b) => b.addEventListener("click", () => api.act(b.dataset.toy, b)));
    addEventListener("keydown", (e) => { if (!api.on || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return; const c = e.key.toUpperCase(); if (/[A-Z0-9ÉÈ]/.test(c) && window.GLYPHS[c]) make.letter(c); });
    return api;
  })();

  /* ---------- Étapes ---------- */


  const colour = { bg: new T.Color(SETS[0].bg), sun: new T.Color(SETS[0].sun) };
  function go(i, force) {
    if (i === here && !force) return;
    const way = i >= here ? 1 : -1; leave(way); here = i; frameIt(i); if (force || still.matches) look(k, floorY);
    for (const b of balls) b.gone = true;
    sand.toggle(sections[i].id === "bac-a-sable"); words(i); if (sections[i].dataset.extra === "balls") pour();
    colour.bg.set(SETS[i].bg); colour.sun.set(SETS[i].sun);
    root.style.setProperty("--ink", SETS[i].ink); root.style.setProperty("--bg", SETS[i].bg);
    sections.forEach((s, j) => s.classList.toggle("on", j === i)); [...rail.children].forEach((a, j) => (j === i ? a.setAttribute("aria-current", "step") : a.removeAttribute("aria-current")));
    const n = count(); discs.forEach((d) => { const on = d.i < n; if (on && !d.on) { d.p = [towerX + 9 + d.i * 1.2, 0, 0]; d.v = [0, 0, 0]; } d.on = on; });
  }
  const rail = $("#rail"); rail.innerHTML = sections.map((s) => `<a href="#${s.id}" aria-label="${s.dataset.name}" title="${s.dataset.name}"></a>`).join("");
  const nearest = () => { let b = 0; sections.forEach((s, i) => { if (s.offsetTop <= scrollY + vh * 0.5) b = i; }); return b; };

  /* ---------- Gestes ---------- */

  const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 0, 1), 0), hitAt = new T.Vector3();
  const mouse = { on: false, x: 0, y: 0, floor: new T.Vector3(99, 0, 99) };
  let held = null, hover = null;
  const cast = (x, y) => { ndc.set((x / vw) * 2 - 1, 1 - (y / vh) * 2); ray.setFromCamera(ndc, camera); };
  const at = (z) => { plane.constant = -z; return ray.ray.intersectPlane(plane, hitAt) || hitAt; };
  function under(x, y) {
    cast(x, y);
    const list = [dollMesh, ...discs.filter((d) => d.on).map((d) => d.m), ...balls.map((b) => b.m), ...pieces.filter((o) => o.mode !== "gone").map((o) => o.group)];
    const h = ray.intersectObjects(list, true)[0]; if (!h) return null;
    let o = h.object; while (o && !o.userData.toy) o = o.parent; return o && { ...o.userData.toy, point: h.point.clone() };
  }
  function grab(x, y) {
    if (sand.on) return sand.grab();
    const h = under(x, y); held = null; if (!h) return false;
    held = { ...h, x0: x, y0: y, moved: 0, z: h.point.z, vx: 0, vy: 0, t: performance.now() };
    const c = h.kind === "piece" || h.kind === "ball" ? h.o.p : doll.p, a = at(held.z); held.off = [c[0] - a.x, c[1] - a.y]; held.aim = [c[0], c[1]];
    if (h.kind === "piece") h.o.mode = "held"; root.classList.add("held"); return true;
  }
  function move(x, y) {
    mouse.on = true; mouse.x = (x / vw) * 2 - 1; mouse.y = (y / vh) * 2 - 1; cast(x, y);
    const g = new T.Plane(new T.Vector3(0, 1, 0), -0.25); if (!ray.ray.intersectPlane(g, mouse.floor)) mouse.floor.set(99, 0, 99);
    if (sand.on) return sand.move();
    if (!held) return;
    held.moved = Math.max(held.moved, Math.hypot(x - held.x0, y - held.y0));
    const a = at(held.z), n = performance.now(), dt = Math.max(8, n - held.t) / 1000, nx = a.x + held.off[0], ny = a.y + held.off[1];
    held.vx = mix(held.vx, (nx - held.aim[0]) / dt, 0.4); held.vy = mix(held.vy, (ny - held.aim[1]) / dt, 0.4); held.t = n; held.aim = [nx, ny];
    if (held.kind === "disc" && held.moved > 12) { knock(held.o, Math.sign(x - held.x0) || 1); held.done = true; }
  }
  function drop(cancel) {
    if (sand.on) return sand.drop();
    if (!held) return; const h = held; held = null; root.classList.remove("held");
    const tap = h.moved < 7 && !cancel; if (performance.now() - h.t > 90) h.vx = h.vy = 0;
    if (h.kind === "piece" && h.o.mode === "held") {
      h.o.mode = "free"; h.o.t = 0;
      if (tap) { h.o.v = [rand(-1.5, 1.5), 8.5, rand(0.5, 2)]; h.o.q = [rand(-3, 3), rand(5, 9) * (Math.random() < 0.5 ? -1 : 1), rand(-2, 2)]; }
      else { h.o.v = [clamp(h.vx, -16, 16), clamp(h.vy, -8, 13), clamp(-h.vy * 0.15, -2, 2)]; h.o.q = [clamp(-h.vy * 0.4, -6, 6), clamp(h.vx * 0.5, -8, 8), clamp(-h.vx * 0.4, -6, 6)]; }
    }
    if (h.kind === "ball") h.o.v = tap ? [rand(-4, 4), 7, rand(-1, 1)] : [clamp(h.vx, -14, 14), clamp(h.vy, -6, 11), 0];
    if (h.kind === "disc" && tap && !h.done) knock(h.o, h.point.x > towerX ? -1 : 1);
    if (h.kind === "doll" && tap) { doll.q[2] += (h.point.x > doll.p[0] ? -1 : 1) * 1.8; doll.q[0] += 0.8; if (sections[here].id === "contact" && !CV.eye) CV.paint(true); }
  }
  canvas.addEventListener("pointerdown", (e) => { move(e.clientX, e.clientY); if (grab(e.clientX, e.clientY)) try { canvas.setPointerCapture(e.pointerId); } catch {} });
  addEventListener("pointermove", (e) => move(e.clientX, e.clientY));
  addEventListener("pointerup", (e) => { drop(); if (e.pointerType !== "mouse") { mouse.on = false; mouse.floor.set(99, 0, 99); } });
  addEventListener("pointercancel", () => { drop(true); mouse.on = false; });
  document.addEventListener("pointerleave", () => { mouse.on = false; mouse.floor.set(99, 0, 99); });
  // Au doigt : saisir un jouet bloque le défilement, le reste de l'écran défile.
  canvas.addEventListener("touchstart", (e) => { if (e.touches.length === 1 && (sand.on ? sand.under(e.touches[0].clientX, e.touches[0].clientY) : under(e.touches[0].clientX, e.touches[0].clientY))) e.preventDefault(); }, { passive: false });
  canvas.addEventListener("keydown", (e) => {
    const on = discs.filter((d) => d.on);
    if ((e.key === "Enter" || e.key === " ") && on.length) { e.preventDefault(); knock(on[Math.floor(rand(0, on.length))], Math.random() < 0.5 ? -1 : 1); }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); doll.q[2] += e.key === "ArrowLeft" ? 2 : -2; }
  });

  /* ---------- Mouvement ---------- */

  // Ressort amorti : c = 2√k est l'arrêt net, sans rebond.
  const pull = (o, p, v, i, to, s, c, dt) => { o[v][i] += ((to - o[p][i]) * s - o[v][i] * c) * dt; o[p][i] += o[v][i] * dt; };
  const unwind = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

  function step(dt) {
    now += dt;
    for (const o of pieces) {
      o.t += dt;
      if (o.wait > 0) { o.wait -= dt; continue; }
      const [hx, hy, hz] = o.home;
      if (held?.kind === "piece" && held.o === o) {
        o.mode = "held"; pull(o, "p", "v", 0, held.aim[0], 420, 38, dt); pull(o, "p", "v", 1, Math.max(held.aim[1], o.h * 0.8), 420, 38, dt); pull(o, "p", "v", 2, hz + 1.3, 120, 22, dt);
        pull(o, "r", "q", 0, clamp(-o.v[1] * 0.04, -0.6, 0.6), 120, 18, dt); pull(o, "r", "q", 1, clamp(o.v[0] * 0.05, -0.8, 0.8), 120, 18, dt); pull(o, "r", "q", 2, clamp(-o.v[0] * 0.04, -0.6, 0.6), 120, 18, dt);
      } else if (o.mode === "drop") {
        o.v[1] -= G * 1.5 * dt; o.p[1] += o.v[1] * dt; for (let i = 0; i < 3; i++) pull(o, "r", "q", i, i === 1 ? o.turn || 0 : 0, 90, 17, dt);
        if (o.p[1] < hy) { o.p[1] = hy; o.v[1] *= -0.16; if (Math.abs(o.v[1]) < 0.9) { o.mode = "home"; o.v = [0, 0, 0]; } }
      } else if (o.mode === "free") {
        o.v[1] -= G * dt; for (let i = 0; i < 3; i++) { o.p[i] += o.v[i] * dt; o.r[i] += o.q[i] * dt; }
        const edge = Ws / 2 - o.w / 2; if (Math.abs(o.p[0]) > edge) { o.p[0] = clamp(o.p[0], -edge, edge); o.v[0] *= -0.5; }
        if (o.p[1] < o.h * 0.8) { o.p[1] = o.h * 0.8; o.v[1] *= -0.3; o.v[0] *= 0.7; o.v[2] *= 0.5; o.q = o.q.map((q) => q * 0.55); }
        if (o.t > 1.15) { o.mode = "home"; o.r = o.r.map(unwind); }
      } else if (o.mode === "gone") {
        o.v[1] -= G * dt; for (let i = 0; i < 3; i++) { o.p[i] += o.v[i] * dt; o.r[i] += o.q[i] * dt; }
        o.shrink = clamp(1 - (o.t - 0.12) / 0.4, 0, 1);
      } else {
        const close = mouse.on && hover === o ? 1 : 0; o.lean += (close - o.lean) * Math.min(1, dt * 9);
        const far = Math.hypot(o.p[0] - hx, o.p[2] - hz), lift = Math.min(1.4, far * 0.45);
        pull(o, "p", "v", 0, hx, 70, 16.5, dt); pull(o, "p", "v", 1, hy + lift + o.lean * 0.16, 90, 19, dt); pull(o, "p", "v", 2, hz + o.lean * 0.45, 70, 16.5, dt);
        pull(o, "r", "q", 0, -o.lean * 0.1, 80, 17, dt); pull(o, "r", "q", 1, (o.turn || 0) + o.lean * 0.28, 80, 17, dt); pull(o, "r", "q", 2, 0, 80, 17, dt);
      }
    }
    for (let i = pieces.length - 1; i >= 0; i--) if (pieces[i].mode === "gone" && pieces[i].t > 0.55) { scene.remove(pieces[i].group); pieces.splice(i, 1); }

    // La tour : ce qui est au-dessus d'un disque absent tombe, et se soulève à son retour.
    let y = 0; const S = towerS, pick = here === 7 ? CV.domain : -1;
    for (const d of discs) {
      const inside = d.on && !(d.out > 0.35), h = DISC_H * S;
      if (d.out > 0) d.out -= dt;
      if (d.on && d.out > 0.35) {
        d.v[1] -= G * dt; for (let i = 0; i < 3; i++) d.p[i] += d.v[i] * dt; d.r += d.q * dt;
        if (d.p[1] < h / 2) { d.p[1] = h / 2; d.v[1] *= -0.25; d.v[0] *= 0.985; }
        const e = Ws / 2 - DISC_R * S; if (Math.abs(d.p[0]) > e) { d.p[0] = clamp(d.p[0], -e, e); d.v[0] *= -0.4; } if (d.p[2] > 2) { d.p[2] = 2; d.v[2] = 0; }
      } else if (d.on) {
        const to = y + h / 2, sel = pick === d.i ? 1 : 0;
        pull(d, "p", "v", 0, towerX - sel * (tall ? 0.45 : 0.75), 80, 17.9, dt); pull(d, "p", "v", 2, sel * 0.55, 80, 17.9, dt);
        if (d.p[1] > to + 0.004 && Math.abs(d.p[0] - towerX) < 1.5) { d.v[1] -= G * dt; d.p[1] += d.v[1] * dt; if (d.p[1] < to) { d.p[1] = to; d.v[1] *= -0.1; } } else pull(d, "p", "v", 1, to, 300, 34, dt);
        d.r *= Math.exp(-dt * 6);
      } else { pull(d, "p", "v", 0, towerX + 12, 14, 7.5, dt); }
      if (inside) y += h;
    }
    const D = DOLL * S, base = y + D * 0.985, mine = held?.kind === "doll";
    if (mine) { pull(doll, "p", "v", 0, held.aim[0], 320, 34, dt); pull(doll, "p", "v", 1, Math.max(held.aim[1], D), 320, 34, dt); pull(doll, "p", "v", 2, 0.9, 120, 22, dt); }
    else {
      pull(doll, "p", "v", 0, towerX, 60, 15.5, dt); pull(doll, "p", "v", 2, 0, 60, 15.5, dt);
      const off = Math.abs(doll.p[0] - towerX), to = base + Math.min(1.2, off * 0.3);
      if (doll.p[1] > to + 0.004 && off < 0.6) { doll.v[1] -= G * dt; doll.p[1] += doll.v[1] * dt; if (doll.p[1] < to) { doll.p[1] = to; doll.q[2] += clamp(doll.v[1] * 0.04, -0.3, 0.3); doll.v[1] = 0; } } else pull(doll, "p", "v", 1, to, 300, 34, dt);
    }
    // Culbuto bien lesté : un balancement, puis il se tient droit.
    const swing = mine ? clamp(-doll.v[0] * 0.03, -0.3, 0.3) : 0, look = mouse.on ? clamp(mouse.x - (doll.p[0] / Ws) * 2, -1.2, 1.2) * 0.42 : -0.16;
    pull(doll, "r", "q", 2, swing, 70, 10.5, dt); pull(doll, "r", "q", 0, 0, 70, 10.5, dt); pull(doll, "r", "q", 1, look, 40, 12, dt);
    doll.r[2] = clamp(doll.r[2], -0.35, 0.35); doll.r[0] = clamp(doll.r[0], -0.25, 0.25);
    doll.eye += ((CV.eye ? 1 : 0) - doll.eye) * Math.min(1, dt * 7);

    for (const b of balls) {
      if (b.gone) { b.r2 = (b.r2 ?? 1) - dt * 3.5; continue; }
      if (held?.kind === "ball" && held.o === b) { pull(b, "p", "v", 0, held.aim[0], 400, 38, dt); pull(b, "p", "v", 1, Math.max(b.r, held.aim[1]), 400, 38, dt); continue; }
      const dx = b.p[0] - mouse.floor.x, dz = b.p[2] - mouse.floor.z, d = Math.hypot(dx, dz) + 0.01; if (d < 0.9 && b.p[1] < 1) { b.v[0] += (dx / d) * (0.9 - d) * 90 * dt; b.v[2] += (dz / d) * (0.9 - d) * 60 * dt; }
      b.v[1] -= G * dt; const drag = Math.exp(-dt * (b.p[1] < b.r + 0.02 ? 1.1 : 0.1)); b.v[0] *= drag; b.v[2] *= drag;
      for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt;
      if (b.p[1] < b.r) { b.p[1] = b.r; b.v[1] *= -0.45; if (Math.abs(b.v[1]) < 0.5) b.v[1] = 0; }
      const e = Ws / 2 - b.r - 0.1; if (Math.abs(b.p[0]) > e) { b.p[0] = clamp(b.p[0], -e, e); b.v[0] *= -0.6; }
      const z0 = 1.15 + b.r, z1 = 2.2; if (b.p[2] < z0 || b.p[2] > z1) { b.p[2] = clamp(b.p[2], z0, z1); b.v[2] *= -0.5; }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j], d = [0, 1, 2].map((n) => b.p[n] - a.p[n]), l = Math.hypot(...d) || 1, over = a.r + b.r - l; if (over <= 0) continue;
      const n = d.map((x) => x / l), v = n.reduce((s, x, m) => s + x * (b.v[m] - a.v[m]), 0);
      for (let m = 0; m < 3; m++) { a.p[m] -= n[m] * over * 0.5; b.p[m] += n[m] * over * 0.5; if (v < 0) { a.v[m] += n[m] * v * 0.8; b.v[m] -= n[m] * v * 0.8; } }
    }
    for (let i = balls.length - 1; i >= 0; i--) if (balls[i].gone && balls[i].r2 <= 0) { scene.remove(balls[i].m); balls.splice(i, 1); }

    const f = 1 - Math.exp(-dt * 6); setU.bg.value.lerp(colour.bg, f); setU.sun.value.lerp(colour.sun, f);
    // Le grand rond suit la tour, sauf à Tokyo où il se lève derrière le mot.
    const big = SETS[here].centre, a = setU.at.value, q = fine, tr = (tall ? vw * 0.36 : (floorY - 84) * (big ? 0.47 : 0.41)) * q;
    const tx = (vw / 2 + (big ? (tall ? -0.6 : -1.9) : towerX) * k) * q, ty = (vh - floorY + 26) * q + tr + (tall ? 0.4 * k * q : 0);
    a.x += (tx - a.x) * f; a.y += (ty - a.y) * f; a.z += (tr - a.z) * f;
  }

  function draw() {
    for (const o of pieces) { o.group.position.set(...o.p); o.group.rotation.set(...o.r); if (o.mode === "gone") { o.s0 ??= o.group.scale.clone(); o.group.scale.copy(o.s0).multiplyScalar(Math.max(0.001, o.shrink ?? 1)); } }
    for (const d of discs) { d.m.visible = Math.abs(d.p[0]) < Ws * 0.5 + 3; d.m.position.set(...d.p); d.m.scale.setScalar(towerS); d.m.rotation.set(0, d.r, d.out > 0.35 ? clamp(-d.sign * (1.7 - d.out) * 0.5, -0.4, 0.4) : 0); }
    // Il bascule sur sa base, pas autour de son centre.
    const D = DOLL * towerS, b = D * 0.8; dollMesh.position.set(doll.p[0] - Math.sin(doll.r[2]) * b, doll.p[1] - (1 - Math.cos(doll.r[2])) * b, doll.p[2] + Math.sin(doll.r[0]) * b); dollMesh.rotation.set(doll.r[0], doll.r[1], doll.r[2]); dollMesh.scale.setScalar(D); eyeU.painted.value = doll.eye; dollMesh.visible = !sand.on;
    for (const o of balls) { o.m.position.set(...o.p); if (o.gone) o.m.scale.setScalar(Math.max(0.001, o.r * o.r2)); }
    gl.render(scene, camera);
  }

  let fine = Math.min(devicePixelRatio || 1, 2), last = 0, slow = 0, seen = 0, stopped = false;
  function fit() { frameIt(Math.max(0, here)); look(k, floorY); gl.setPixelRatio(fine); gl.setSize(vw, vh, false); }
  function refit() { fit(); const i = here; if (i >= 0) { for (const o of pieces) o.t = 9, (o.mode = "gone"); go(i, true); } }
  function advance(sec) { for (let r = sec; r > 1e-4; r -= 1 / 120) step(Math.min(r, 1 / 120)); }
  function frame(t) {
    if (stopped) return; requestAnimationFrame(frame); if (document.hidden) { last = 0; return; }
    const dt = last ? (t - last) / 1000 : 1 / 60; last = t; go(nearest());
    if (sand.on) { hover = null; if (mouse.on) canvas.style.cursor = sand.over() ? "grab" : "default"; } else if (mouse.on && !held) { const h = under(((mouse.x + 1) / 2) * vw, ((mouse.y + 1) / 2) * vh); hover = h?.kind === "piece" ? h.o : null; canvas.style.cursor = h ? "grab" : "default"; } else hover = null;
    if (Math.abs(seenF - floorY) > 0.3 || Math.abs(seenK - k) > 0.02) { const f = 1 - Math.exp(-dt * 9); look(mix(seenK, k, f), mix(seenF, floorY, f)); }
    advance(clamp(dt, 0.001, 0.05)); sand.step(clamp(dt, 0.001, 0.05)); draw();
    // Trop lent : on baisse la finesse plutôt que la fluidité.
    if (dt < 0.25) { slow += dt; if (++seen === 45) { if (slow / seen > 0.024 && fine > 0.75) { fine = Math.max(0.75, fine * 0.8); gl.setPixelRatio(fine); gl.setSize(vw, vh, false); } slow = seen = 0; } }
  }

  root.classList.add("drawn"); fit(); go(nearest(), true); setU.bg.value.copy(colour.bg); setU.sun.value.copy(colour.sun);
  discs.forEach((d) => { if (d.on) d.p = [towerX, DISC_H * towerS * (d.i + 0.5), 0]; }); doll.p = [towerX, (DISC_H * count() + DOLL) * towerS, 0];
  if (location.hash) requestAnimationFrame(() => document.getElementById(location.hash.slice(1))?.scrollIntoView());
  let size = `${vw}x${vh}`; new ResizeObserver(() => { const s = `${innerWidth}x${canvas.clientHeight}`; if (s !== size) { size = s; refit(); } }).observe(canvas);
  let lang = CV.lang; addEventListener("cv", () => { if (lang !== CV.lang) { lang = CV.lang; refit(); } });
  document.fonts?.ready.then(() => { refit(); });
  canvas.addEventListener("webglcontextlost", () => root.classList.remove("drawn"));
  step(1 / 120); draw(); requestAnimationFrame(frame);
  window.stage = { sand, settle: () => look(k, floorY), spot: (p) => { const v = new T.Vector3(...p).project(camera); return [((v.x + 1) / 2) * vw, ((1 - v.y) / 2) * vh]; }, advance, draw, go, nearest, doll, discs, pieces, knock, stop: () => (stopped = true) };
})();
