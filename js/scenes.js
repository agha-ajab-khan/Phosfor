/* three.js scenes: the handheld (§2), the moth knight hologram (§3) and the hero card pixel-mosaic hover (§1).
   Every colour below mirrors a :root token. Scenes never throw: no WebGL -> the canvas stays empty and the
   section still reads. Models load as classic script tags through a tiny loader so a missing file is handled. */
(function () {
  var HEX = { cobalt: '#062FFF', pink: '#FF62A0', acid: '#F5FF00', mint: '#6CFF8E', white: '#FFFFFF', black: '#000000' };
  var REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ShaderMaterials here write gl_FragColor without colour-space conversion, so feed them raw sRGB token values
  function rawColor(hex) { var n = parseInt(hex.slice(1), 16); return new THREE.Color().setRGB((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); }

  function loadModel(name, cb) {
    if (window.LPS_MODELS && window.LPS_MODELS[name]) return cb(true);
    var s = document.createElement('script');
    s.src = (window.BB_MODEL_BASE || 'models/') + name + '.js';
    s.async = true;
    s.onload = function () { cb(!!(window.LPS_MODELS && window.LPS_MODELS[name])); };
    s.onerror = function () { s.remove(); cb(false); };
    document.head.appendChild(s);
  }

  function makeRenderer(canvas) {
    try {
      var r = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.outputColorSpace = THREE.SRGBColorSpace;
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1;
      r.setClearColor(0x000000, 0);
      return r;
    } catch (e) { return null; }
  }

  /* Visible-only render loop shared by both stages. */
  function Stage(canvas, section) {
    this.canvas = canvas; this.r = makeRenderer(canvas); this.visible = false; this.dirty = true; this.t0 = performance.now();
    if (!this.r) return;
    var self = this;
    new IntersectionObserver(function (es) { self.visible = es[0].isIntersecting; if (self.visible) self.dirty = true; }, { rootMargin: '10% 0px' }).observe(section);
    addEventListener('resize', function () { self.resize(); });
  }
  Stage.prototype.resize = function () {
    if (!this.r) return;
    var w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.r.setSize(w, h, false);
    if (this.camera) { this.camera.aspect = w / h; this.onAspect && this.onAspect(w / h); this.camera.updateProjectionMatrix(); }
    this.dirty = true;
  };
  Stage.prototype.tick = function () {
    if (!this.r || !this.visible) return;
    var animate = !REDUCED && !window.BB_STATIC;
    if (!animate && !this.dirty) return;
    var t = animate ? (performance.now() - this.t0) / 1000 : 0;
    this.update && this.update(t);
    this.r.render(this.scene, this.camera);
    this.dirty = false;
  };

  function radialTexture(color, size) {
    var c = document.createElement('canvas'); c.width = c.height = size || 256;
    var g = c.getContext('2d'), s = c.width / 2, grd = g.createRadialGradient(s, s, 0, s, s, s);
    grd.addColorStop(0, color); grd.addColorStop(.35, color); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = 1; g.fillStyle = grd; g.fillRect(0, 0, c.width, c.height);
    var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }

  /* ---------------- §2 Handheld ----------------
     Rotation estimated from frames: the object turns ~30° per 300 px wheel step at a 900 px viewport
     (0.1°/px = 90° per 100vh). Pin = 200vh, so edge-on (-90°) -> face-on (0°) at 50% -> edge-on (+90°).
     The spin axis is tilted ~22° so the edge-on silhouette reads as a diagonal sliver. */
  function Handheld(canvas, section) {
    Stage.call(this, canvas, section);
    if (!this.r) return;
    var self = this, mobile = innerWidth < 768;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    this.camera.position.set(0, 0, mobile ? 9.6 : 7.4);
    this.camera.lookAt(0, -0.35, 0);
    this.scene.environment = LPSModel.env(this.r, { top: HEX.white, bottom: HEX.mint, key: HEX.white });
    var key = new THREE.DirectionalLight(HEX.white, 1.4); key.position.set(3, 5, 5); this.scene.add(key);
    var rim = new THREE.DirectionalLight(HEX.pink, 0.8); rim.position.set(-4, 1, -3); this.scene.add(rim);
    this.tilt = new THREE.Group(); this.tilt.rotation.set(0.14, 0, -0.38); this.scene.add(this.tilt);
    this.spin = new THREE.Group(); this.tilt.add(this.spin);
    this.holder = new THREE.Group(); this.spin.add(this.holder);
    this.p = 0; this.cartK = 0; this.mx = 0; this.my = 0;
    this.standIn();
    loadModel('handheld', function (ok) { if (ok) self.useModel(); });
    addEventListener('pointermove', function (e) { self.mx = e.clientX / innerWidth - .5; self.my = e.clientY / innerHeight - .5; }, { passive: true });
    this.resize();
  }
  Handheld.prototype = Object.create(Stage.prototype);
  Handheld.prototype.standIn = function () {
    var g = new THREE.Group(), M = function (c, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .4 }, o || {})); };
    var body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.95, 0.4), M(HEX.cobalt)); body.position.y = 0.975; g.add(body);
    var scr = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.7), M(HEX.black, { emissive: HEX.mint, emissiveIntensity: .6 })); scr.position.set(0, 1.4, 0.201); g.add(scr);
    var bA = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .08, 24), M(HEX.pink)); bA.rotation.x = Math.PI / 2; bA.position.set(.42, .7, .22); g.add(bA);
    var bB = bA.clone(); bB.position.set(.2, .55, .22); g.add(bB);
    var dp = new THREE.Mesh(new THREE.BoxGeometry(.36, .12, .06), M(HEX.black)); dp.position.set(-.34, .6, .22); g.add(dp);
    var dp2 = dp.clone(); dp2.rotation.z = Math.PI / 2; g.add(dp2);
    var cart = new THREE.Group(); cart.position.set(0, 1.64, -0.035);
    var cm = new THREE.Mesh(new THREE.BoxGeometry(.9, .62, .12), M(HEX.acid)); cm.position.y = .31; cart.add(cm); g.add(cart);
    this.parts = { cart: cart }; this.screenMat = scr.material;
    this.mount(g, 1);
  };
  Handheld.prototype.mount = function (g, k) {
    while (this.holder.children.length) this.holder.remove(this.holder.children[0]);
    var wrap = new THREE.Group(); wrap.add(g);
    var s = LPSModel.fit(wrap, 2.25);
    this.holder.add(wrap);
    var box = new THREE.Box3().setFromObject(wrap);
    this.holder.position.y = -(box.max.y + box.min.y) / 2;
    this.cartY = this.parts.cart ? this.parts.cart.position.y : 0;
    this.dirty = true;
  };
  Handheld.prototype.useModel = function () {
    var g = LPSModel.build('handheld', { override: { shell: { color: HEX.cobalt }, button: { color: HEX.pink }, trim: { color: HEX.acid }, screen: { emissive: HEX.mint, emissiveIntensity: 0.6 } } });
    if (!g) return;
    this.parts = g.userData.parts; this.screenMat = g.userData.materials.screen; this.btnZ = this.btnZB = null;
    this.mount(g, 1);
  };
  Handheld.prototype.setProgress = function (p) { this.p = p; this.dirty = true; };
  Handheld.prototype.update = function (t) {
    var p = this.p;
    this.spin.rotation.y = -Math.PI / 2 + p * Math.PI;
    this.spin.position.y = Math.sin(t * 1.3) * 0.04;
    this.tilt.rotation.x = 0.14 + this.my * 0.12; this.tilt.rotation.z = -0.38 + this.mx * 0.1;
    // cartridge clicks home between 55% and 65% of the pin
    var k = Math.min(1, Math.max(0, (p - 0.55) / 0.1)); k = k * k * (3 - 2 * k);
    if (this.parts.cart) this.parts.cart.position.y = this.cartY - 0.24 * k;   // seats the cartridge (model units)
    // A/B press along -Z once as the cart clicks home
    var press = k > 0.85 && k < 1 ? Math.sin((k - 0.85) / 0.15 * Math.PI) * 0.025 : 0;
    if (this.parts.btnA) { if (this.btnZ == null) this.btnZ = this.parts.btnA.position.z; this.parts.btnA.position.z = this.btnZ - press; }
    if (this.parts.btnB) { if (this.btnZB == null) this.btnZB = this.parts.btnB.position.z; this.parts.btnB.position.z = this.btnZB - press; }
    if (this.screenMat) this.screenMat.emissiveIntensity = 0.6 + 1.4 * k + (k > .98 ? Math.sin(t * 9) * 0.08 : 0);
    if (this.onCart) this.onCart(k);
  };

  /* ---------------- §3 Moth knight hologram ----------------
     Estimated from frames: pinned ~2.5 viewports; the scan front climbs from feet to head over the second
     half (frames read 046 legs, 050 waist, 074 chest, 088 head), counter 000 -> 100 across the pin.
     Ours: 0–50% solid; 50–90% the scan plane climbs; above it solid, below it a mint wireframe + scanline pass. */
  function holoMaterial(opts) {
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: rawColor(HEX.mint) }, uH: { value: -1 }, uTime: { value: 0 }, uOpacity: { value: opts.opacity }, uFres: { value: opts.fresnel || 0 } },
      vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vY = w.y; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform vec3 uColor; uniform float uH; uniform float uTime; uniform float uOpacity; uniform float uFres; varying float vY; varying vec3 vN; varying vec3 vV;' +
        'void main(){ if (vY > uH) discard; float lines = step(0.55, fract(vY * 22.0 - uTime * 1.4)) * 0.35; float edge = smoothstep(uH - 0.14, uH, vY);' +
        'float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0) * uFres; float a = uOpacity * (0.55 + lines + edge * 1.6) + fr; gl_FragColor = vec4(min(uColor * (1.0 + edge * 0.6), vec3(1.0)), clamp(a, 0.0, 1.0)); }',
      transparent: true, wireframe: !!opts.wire, depthWrite: false, blending: opts.wire ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide
    });
  }
  function Knight(canvas, section) {
    Stage.call(this, canvas, section);
    if (!this.r) return;
    var self = this, mobile = innerWidth < 768;
    this.r.localClippingEnabled = true;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(HEX.cobalt, 9, 18);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    this.camPos = mobile ? [0, 1.5, 10.5] : [0, 1.45, 7.6];
    this.camera.position.fromArray(this.camPos);
    this.camera.lookAt(0, mobile ? 0.45 : 1.05, 0);
    this.scene.environment = LPSModel.env(this.r, { top: HEX.white, bottom: HEX.cobalt, key: HEX.white });
    var key = new THREE.DirectionalLight(HEX.white, 1.3); key.position.set(2.5, 5, 4); this.scene.add(key);
    var rim = new THREE.DirectionalLight(HEX.mint, 1.1); rim.position.set(-3, 2, -4); this.scene.add(rim);

    // floor grid, pedestal, glow and light column
    var grid = new THREE.GridHelper(16, 32, HEX.mint, HEX.mint);
    grid.material.transparent = true; grid.material.opacity = 0.16; grid.position.y = -0.08; this.scene.add(grid);
    var ped = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.16, 64), new THREE.MeshStandardMaterial({ color: HEX.black, roughness: .3, metalness: .3 }));
    this.scene.add(ped);
    var ringGeo = new THREE.TorusGeometry(0.9, 0.022, 8, 120);
    var ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: HEX.mint })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.085; this.scene.add(ring);
    var ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.012, 6, 120), new THREE.MeshBasicMaterial({ color: HEX.mint, transparent: true, opacity: .6 })); ring2.rotation.x = Math.PI / 2; ring2.position.y = -0.07; this.scene.add(ring2);
    var glow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: radialTexture('rgba(108,255,142,0.55)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.09; this.scene.add(glow); this.glow = glow;
    this.column = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.92, 2.7, 64, 1, true), new THREE.ShaderMaterial({
      uniforms: { uColor: { value: rawColor(HEX.mint) }, uA: { value: 0.15 } },
      vertexShader: 'varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uColor; uniform float uA; varying float vY; void main(){ gl_FragColor = vec4(uColor, uA * pow(1.0 - vY, 2.2)); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    }));
    this.column.position.y = 1.43; this.scene.add(this.column);
    // scan front: ring + soft sheet at the current scan height
    this.scan = new THREE.Group();
    var sr = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.012, 6, 120), new THREE.MeshBasicMaterial({ color: HEX.mint, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false })); sr.rotation.x = Math.PI / 2; this.scan.add(sr);
    var sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: radialTexture('rgba(108,255,142,0.4)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sheet.rotation.x = -Math.PI / 2; this.scan.add(sheet);
    this.scan.visible = false; this.scene.add(this.scan);

    this.figure = new THREE.Group(); this.figure.position.y = 0.08; this.scene.add(this.figure);
    this.solidPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 10);
    this.wireMat = holoMaterial({ wire: true, opacity: 0.5 });
    this.ghostMat = holoMaterial({ opacity: 0.05, fresnel: 0.5 });
    this.p = 0; this.anchors = {};
    this.standIn();
    loadModel('mothknight', function (ok) { if (ok) self.useModel(); });
    this.resize();
  }
  Knight.prototype = Object.create(Stage.prototype);
  Knight.prototype.onAspect = function (a) {
    // keep the figure framed on tall phones
    this.camera.fov = a < 0.8 ? 38 : 30;
  };
  Knight.prototype.standIn = function () {
    var g = new THREE.Group(), M = function (c, o) { return new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .35 }, o || {})); };
    var body = new THREE.Group(), head = new THREE.Group(), wingL = new THREE.Group(), wingR = new THREE.Group(), lantern = new THREE.Group();
    var torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.5, 8, 24), M(HEX.white)); torso.position.y = 0.6; body.add(torso);
    var cloak = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.8, 24, 1, true), M(HEX.pink, { side: THREE.DoubleSide })); cloak.position.y = 0.55; body.add(cloak);
    head.position.y = 1.0;
    var helm = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 24), M(HEX.white)); helm.position.y = 0.42; head.add(helm);
    var eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), M(HEX.black)); eye.position.set(0.15, 0.45, 0.36); head.add(eye);
    var eye2 = eye.clone(); eye2.position.x = -0.15; head.add(eye2);
    [-1, 1].forEach(function (s) { var a = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 8), M(HEX.black)); a.position.set(0.14 * s, 0.95, 0); a.rotation.z = -0.3 * s; head.add(a); });
    var wm = M(HEX.mint, { transparent: true, opacity: .85, side: THREE.DoubleSide });
    wingL.position.set(0.07, 0.8, -0.34); wingR.position.set(-0.07, 0.8, -0.34);
    var wl = new THREE.Mesh(new THREE.CircleGeometry(0.42, 6), wm); wl.position.set(0.38, 0.1, 0); wl.rotation.y = 0.4; wingL.add(wl);
    var wr = new THREE.Mesh(new THREE.CircleGeometry(0.42, 6), wm); wr.position.set(-0.38, 0.1, 0); wr.rotation.y = -0.4; wingR.add(wr);
    lantern.position.set(-0.79, 1.485, 0.22);
    var lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.2), M(HEX.acid, { emissive: HEX.acid, emissiveIntensity: 2 })); lamp.position.y = -0.2; lantern.add(lamp);
    var staff = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 8), M(HEX.black)); staff.position.set(0.25, -0.75, -0.05); lantern.add(staff);
    body.name = 'body'; head.name = 'head'; wingL.name = 'wingL'; wingR.name = 'wingR'; lantern.name = 'lantern';
    g.add(body, head, wingL, wingR, lantern);
    this.mount(g, { body: body, head: head, wingL: wingL, wingR: wingR, lantern: lantern }, null);
  };
  Knight.prototype.mount = function (solid, parts, wire) {
    while (this.figure.children.length) this.figure.remove(this.figure.children[0]);
    var self = this;
    var sw = new THREE.Group(); sw.add(solid); LPSModel.fit(sw, 2.0); this.figure.add(sw);
    solid.traverse(function (o) { if (o.isMesh) { o.material = o.material.clone(); o.material.clippingPlanes = [self.solidPlane]; } });
    // hologram passes: a wireframe clone and a soft additive ghost, both cut above the scan front in the shader
    var wireRoot = wire || solid.clone(true), ghostRoot = solid.clone(true);
    wireRoot.traverse(function (o) { if (o.isMesh) o.material = self.wireMat; });
    ghostRoot.traverse(function (o) { if (o.isMesh) o.material = self.ghostMat; });
    var ww = new THREE.Group(); ww.add(wireRoot); LPSModel.fit(ww, 2.0); this.figure.add(ww);
    var gw = new THREE.Group(); gw.add(ghostRoot); LPSModel.fit(gw, 2.0); this.figure.add(gw);
    function partsOf(root) { var m = {}; root.traverse(function (o) { if (parts && o.name && ['body', 'head', 'wingL', 'wingR', 'lantern'].indexOf(o.name) > -1) m[o.name] = o; }); return m; }
    this.partSets = [parts, partsOf(wireRoot), partsOf(ghostRoot)];
    this.rest = {};
    ['wingL', 'wingR', 'lantern', 'head'].forEach(function (k) { if (parts[k]) self.rest[k] = parts[k].rotation.clone(); });
    var box = new THREE.Box3().setFromObject(sw); this.top = box.max.y + 0.08; this.base = 0.08;
    this.dirty = true;
  };
  Knight.prototype.useModel = function () {
    var g = LPSModel.build('mothknight', { override: { cloak: { color: HEX.pink }, wing: { color: HEX.mint }, glow: { color: HEX.acid, emissive: HEX.acid } } });
    if (!g) return;
    var parts = g.userData.parts;
    Object.keys(parts).forEach(function (k) { parts[k].name = k; });
    this.mount(g, parts, null);
  };
  Knight.prototype.setProgress = function (p) { this.p = p; this.dirty = true; };
  Knight.prototype.update = function (t) {
    var p = this.p, self = this;
    var k = Math.min(1, Math.max(0, (p - 0.5) / 0.4));
    var h = k <= 0 ? -1 : (k >= 1 ? 10 : this.base + (this.top - this.base + 0.1) * k);
    this.solidPlane.constant = -h;           // solid keeps y > h
    this.wireMat.uniforms.uH.value = h; this.ghostMat.uniforms.uH.value = h;
    this.wireMat.uniforms.uTime.value = t; this.ghostMat.uniforms.uTime.value = t;
    this.scan.visible = k > 0 && k < 1; this.scan.position.y = h;
    this.column.material.uniforms.uA.value = 0.12 + 0.3 * Math.min(1, p * 2);
    this.glow.material.opacity = 0.7 + 0.3 * Math.sin(t * 2.2);
    this.figure.rotation.y = -0.45 + p * 0.9 + Math.sin(t * 0.6) * 0.05;
    this.figure.position.y = 0.08 + Math.sin(t * 1.6) * 0.015;
    var flap = Math.sin(t * 7) * 0.22, sway = Math.sin(t * 1.5) * 0.07;
    this.partSets.forEach(function (ps) {
      if (!ps) return;
      if (ps.wingL && self.rest.wingL) ps.wingL.rotation.y = self.rest.wingL.y + flap;
      if (ps.wingR && self.rest.wingR) ps.wingR.rotation.y = self.rest.wingR.y - flap;
      if (ps.lantern && self.rest.lantern) ps.lantern.rotation.z = self.rest.lantern.z + sway;
      if (ps.head && self.rest.head) ps.head.rotation.z = self.rest.head.z + Math.sin(t * 0.9) * 0.04;
    });
  };
  // screen-space anchors for the callout leader lines
  Knight.prototype.project = function () {
    if (!this.r || !this.partSets) return null;
    var ps = this.partSets[0], out = {}, v = new THREE.Vector3(), w = this.canvas.clientWidth, h = this.canvas.clientHeight, cam = this.camera;
    this.figure.updateMatrixWorld(true);
    function at(o, dy, dx) { if (!o) return null; o.getWorldPosition(v); v.y += dy || 0; v.x += dx || 0; v.project(cam); return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; }
    out.head = at(ps.head, 0.55); out.lantern = at(ps.lantern, -0.15); out.body = at(ps.body, 0.62); out.wing = at(ps.wingR, 0.1);
    return out;
  };

  /* ---------------- §1 hero card: pixel-mosaic hover ----------------
     The art breaks into chunky cells around the cursor (cell size eases 1 px -> 26 px inside a soft radius). */
  function HeroCard(canvas, img) {
    if (location.protocol === 'file:' || innerWidth < 768 || !matchMedia('(hover: hover) and (pointer: fine)').matches || REDUCED) return;
    var r = makeRenderer(canvas); if (!r) return;
    r.toneMapping = THREE.NoToneMapping;
    // a detached Image: a DOM <img> reports its layout size as .width, which breaks the texture upload
    var src = new Image(); src.decoding = 'async';
    var scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), tex = new THREE.Texture(src);
    tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    var u = { uTex: { value: tex }, uMouse: { value: new THREE.Vector2(.5, .5) }, uHover: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } };
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: 'uniform sampler2D uTex; uniform vec2 uMouse; uniform float uHover; uniform vec2 uRes; varying vec2 vUv;' +
        'void main(){ vec2 d = (vUv - uMouse) * vec2(uRes.x / uRes.y, 1.0); float k = smoothstep(0.42, 0.0, length(d)) * uHover;' +
        'float cell = floor(mix(1.0, 26.0, k)); vec2 px = uRes / max(cell, 1.0); vec2 uv = cell > 1.0 ? (floor(vUv * px) + 0.5) / px : vUv;' +
        'vec4 c = texture2D(uTex, uv); gl_FragColor = vec4(c.rgb, 1.0); }'
    })));
    var on = false, raf = 0, target = 0;
    function size() { var w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return; r.setSize(w, h, false); u.uRes.value.set(w, h); }
    function loop() {
      u.uHover.value += (target - u.uHover.value) * 0.12;
      r.render(scene, cam);
      if (Math.abs(target - u.uHover.value) > 0.002 || target > 0) raf = requestAnimationFrame(loop); else { raf = 0; canvas.classList.remove('is-on'); }
    }
    var ok = false;
    function ready() { ok = true; tex.needsUpdate = true; size(); }
    src.onload = ready; src.src = img.currentSrc || img.src;
    var card = canvas.parentElement;
    card.addEventListener('pointermove', function (e) {
      if (!ok || window.BB_HERO_P > 0.03) return;
      var b = canvas.getBoundingClientRect();
      // undo the card tilt so the mosaic stays under the pointer
      var cx = b.left + b.width / 2, cy = b.top + b.height / 2, a = 8 * Math.PI / 180, dx = e.clientX - cx, dy = e.clientY - cy;
      var lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      u.uMouse.value.set(.5 + lx / canvas.clientWidth, .5 - ly / canvas.clientHeight);
      target = 1; canvas.classList.add('is-on'); if (!raf) raf = requestAnimationFrame(loop);
    });
    card.addEventListener('pointerleave', function () { target = 0; if (!raf) raf = requestAnimationFrame(loop); });
    addEventListener('resize', size);
  }

  window.BBScenes = { Handheld: Handheld, Knight: Knight, HeroCard: HeroCard, loadModel: loadModel };
})();

