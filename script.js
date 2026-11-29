/* ============================================================
   PAVAN KALYAN — COMPLETE DYNAMIC 3D ANIMATION
   RED + BLACK · genuine WebGL 3D image animation · GSAP master timeline
   - real 3D portrait (custom shader: depth displacement, fresnel, chromatic,
     scanline, reveal, float, orbit, mouse-tilt, 3D body + frame + ring)
   - one-by-one technical skills (12), 3D kinetic typography, cinematic cuts
   - complete details, high-level typography, dynamic lighting + particles
   - in-page video recording (MediaRecorder) + deterministic render mode
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- error capture ---------------- */
  var CINEMA = { tl: null, duration: 64, done: false, errors: [], renderMode: false };
  window.__CINEMA = CINEMA;
  window.addEventListener('error', function (e) { CINEMA.errors.push(String(e.message || e)); });

  var hasGSAP = typeof window.gsap !== 'undefined';
  var hasTHREE = typeof window.THREE !== 'undefined';
  var THREE = window.THREE;

  function $(s) { return document.querySelector(s); }
  function $$(s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* ---------------- render mode (deterministic video) ---------------- */
  var PARAMS = new URLSearchParams(window.location.search);
  var RENDER = PARAMS.has('render');
  var RENDER_T = 0;
  if (RENDER) { CINEMA.renderMode = true; document.body.classList.add('render'); }

  /* ============================================================
     KINETIC TYPOGRAPHY — Unicode-safe, nested-markup-safe
     ============================================================ */
  function kinetic(el) {
    if (!el || el.dataset.kineticDone === '1') return;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null, false);
    var nodes = [], node;
    while ((node = walker.nextNode())) { if (node.nodeValue && node.nodeValue.replace(/\s/g, '') !== '') nodes.push(node); }
    nodes.forEach(function (tn) {
      var parts = tn.nodeValue.split(/(\s+)/), frag = document.createDocumentFragment();
      parts.forEach(function (part) {
        if (part === '') return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        var w = document.createElement('span'); w.className = 'word';
        Array.from(part).forEach(function (c) { var s = document.createElement('span'); s.className = 'char'; s.textContent = c; w.appendChild(s); });
        frag.appendChild(w);
      });
      tn.parentNode.replaceChild(frag, tn);
    });
    el.dataset.kineticDone = '1';
  }
  $$('.kinetic').forEach(kinetic);

  /* ============================================================
     DATA — verified complete details
     ============================================================ */
  var SKILLS = ['Python', 'Django', 'HTML', 'CSS', 'JavaScript', 'React', 'SQL', 'MySQL', 'PostgreSQL', 'Excel', 'Power BI', 'Git'];

  (function buildSkillGrid() {
    var grid = $('#skill-grid'); if (!grid) return;
    SKILLS.forEach(function (s, i) {
      var card = document.createElement('div'); card.className = 'skill-card'; card.dataset.i = String(i);
      var num = document.createElement('span'); num.className = 'sc-num'; num.textContent = (i + 1 < 10 ? '0' : '') + (i + 1);
      var name = document.createElement('span'); name.className = 'sc-name'; name.textContent = s;
      card.appendChild(num); card.appendChild(name); grid.appendChild(card);
    });
  })();

  /* ============================================================
     THREE.JS — GENUINE 3D WORLD + 3D ANIMATED PORTRAIT IMAGE
     ============================================================ */
  var renderer, scene, camera, clock;
  var pointsSystems = [], shards, shardData = [], flares = [], keyRed, rimRed;
  var canvas = $('#gl');
  var W = window.innerWidth || 1280, H = window.innerHeight || 720;
  var cam = { x: 0, y: 0, z: 14, tx: 0, ty: 0, tz: 0, fov: 55 };
  var fx = { intro: 0, glitch: 0, distort: 0, mb: 0, chroma: 0.004, shake: 0, dim: 0 };

  var portraitRig = null, portraitPose = null, portraitMat = null, portraitRing = null, portraitTex = null;
  var bgPlane = null, bgMat = null;
  var mouse = { nx: 0, ny: 0, tnx: 0, tny: 0, active: false };
  var PORTRAIT_BASE_X = 2.55, PORTRAIT_BASE_Y = 0.05;

  /* ---- portrait custom shader ---- */
  var PORT_VERT = [
    'uniform sampler2D uDisp;',
    'uniform float uTime; uniform float uDepth;',
    'varying vec2 vUv; varying vec3 vNormal; varying vec3 vView; varying float vDisp;',
    'void main(){',
    '  vUv = uv; vec3 n = normalize(normal);',
    '  float lum = dot(texture2D(uDisp, uv).rgb, vec3(0.299,0.587,0.114));',
    '  float wave = sin(uv.x*7.0 + uTime*1.1)*sin(uv.y*7.0 + uTime*0.9)*0.010;',
    '  float d = (lum-0.5)*uDepth + wave; vDisp = d;',
    '  vec3 p = position + n*d; vec4 worldPos = modelMatrix * vec4(p,1.0);',
    '  vNormal = normalize(normalMatrix * n); vView = normalize(cameraPosition - worldPos.xyz);',
    '  gl_Position = projectionMatrix * viewMatrix * worldPos;',
    '}'
  ].join('\n');

  var PORT_FRAG = [
    'uniform sampler2D uMap;',
    'uniform float uTime; uniform float uReveal; uniform float uScan; uniform float uGlow; uniform float uHover;',
    'varying vec2 vUv; varying vec3 vNormal; varying vec3 vView; varying float vDisp;',
    'void main(){',
    '  float ca = 0.0014 + uHover*0.005 + uScan*0.004;',
    '  float r = texture2D(uMap, vUv + ca*vec2(1.0,0.0)).r;',
    '  float g = texture2D(uMap, vUv).g;',
    '  float b = texture2D(uMap, vUv - ca*vec2(1.0,0.0)).b;',
    '  float a = texture2D(uMap, vUv).a; vec3 col = vec3(r,g,b);',
    '  float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)),0.0), 2.0);',
    '  col += vec3(1.0,0.10,0.16) * fres * (0.55 + uGlow*0.7);',
    '  col += vec3(0.6,0.02,0.05) * smoothstep(0.0,0.18,abs(vDisp)) * 0.25;',
    '  col *= 0.965 + 0.035*sin(vUv.y*700.0 + uTime*9.0);',
    '  float sweep = smoothstep(0.0,0.06, abs(fract(uTime*0.25 + vUv.y*0.2)-0.5));',
    '  col += vec3(1.0,0.12,0.18) * (1.0-sweep) * 0.06 * uScan;',
    '  float rev = smoothstep(uReveal-0.14, uReveal, vUv.x*0.82 + (1.0-vUv.y)*0.18); col *= rev;',
    '  float vig = smoothstep(1.05,0.25, length(vUv-0.5)); col *= mix(0.82,1.0,vig);',
    '  gl_FragColor = vec4(col, a * rev);',
    '}'
  ].join('\n');

  /* ---- particle shader ---- */
  var POINT_VERT = [
    'attribute float aSeed;',
    'uniform float uTime; uniform float uSize; uniform float uSpeed; uniform float uIntro; uniform float uPixelRatio;',
    'varying float vAlpha;',
    'void main(){',
    '  vec3 p = position; float t = uTime*uSpeed + aSeed*6.2831;',
    '  p.x += sin(t + aSeed*10.0)*0.35; p.y += cos(t*0.8 + aSeed*7.0)*0.35; p.z += sin(t*1.1 + aSeed*5.0)*0.35;',
    '  p.y = mod(p.y + uTime*0.04*uSpeed + aSeed*4.0 + 6.0, 12.0) - 6.0;',
    '  vec4 mv = modelViewMatrix * vec4(p,1.0);',
    '  gl_PointSize = uSize * uPixelRatio * (300.0 / max(1.0,-mv.z)); gl_Position = projectionMatrix * mv;',
    '  float pulse = 0.45 + 0.55*sin(t*1.7 + aSeed*12.0); vAlpha = smoothstep(0.0,1.0,uIntro) * pulse;',
    '}'
  ].join('\n');
  var POINT_FRAG = 'uniform vec3 uColor; varying float vAlpha; void main(){ vec2 c=gl_PointCoord-0.5; float d=length(c); float a=smoothstep(0.5,0.0,d); gl_FragColor=vec4(uColor, a*vAlpha*0.85); }';

  function makeFlareTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    var gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,240,240,1)'); gr.addColorStop(0.2, 'rgba(255,90,90,.85)'); gr.addColorStop(0.5, 'rgba(255,30,46,.35)'); gr.addColorStop(1, 'rgba(255,30,46,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 128, 128); var t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
  }

  function makePoints(count, color, size, spreadY, speed, sizeSpread) {
    var geo = new THREE.BufferGeometry(); var pos = new Float32Array(count * 3); var seed = new Float32Array(count);
    for (var i = 0; i < count; i++) { pos[i * 3] = (Math.random() - 0.5) * 24; pos[i * 3 + 1] = (Math.random() - 0.5) * spreadY; pos[i * 3 + 2] = (Math.random() - 0.5) * 18 - 4; seed[i] = Math.random(); }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    var mat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uSize: { value: size + (sizeSpread || 0) }, uSpeed: { value: speed }, uIntro: { value: 0 }, uPixelRatio: { value: 1 } }, vertexShader: POINT_VERT, fragmentShader: POINT_FRAG, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending });
    var p = new THREE.Points(geo, mat); pointsSystems.push(p); return p;
  }

  /* ---- build hero 3D portrait from real image ---- */
  function buildPortrait(tex, aspect) {
    portraitTex = tex;
    var HEIGHT = 5.0, PW = HEIGHT * (aspect || 0.755), PH = HEIGHT;
    var rig = new THREE.Group(); rig.name = 'portraitRig';          // GSAP target
    var pose = new THREE.Group(); pose.name = 'portraitPose';        // procedural idle target
    rig.add(pose);

    var geo = new THREE.PlaneGeometry(PW, PH, 170, 170);
    portraitMat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: tex }, uDisp: { value: tex }, uTime: { value: 0 }, uDepth: { value: 0.07 }, uReveal: { value: 0 }, uScan: { value: 1 }, uGlow: { value: 0 }, uHover: { value: 0 } },
      vertexShader: PORT_VERT, fragmentShader: PORT_FRAG, transparent: true, side: THREE.DoubleSide, depthWrite: true
    });
    var img = new THREE.Mesh(geo, portraitMat); img.position.z = 0.02; img.renderOrder = 3; pose.add(img);

    // 3D body behind image (thickness -> real 3D)
    var body = new THREE.Mesh(new THREE.BoxGeometry(PW * 1.02, PH * 1.02, 0.10), new THREE.MeshStandardMaterial({ color: 0x140407, metalness: 0.7, roughness: 0.35, emissive: 0x6b000c, emissiveIntensity: 0.4 })); body.position.z = -0.06; pose.add(body);

    // emissive red frame (backside)
    var frame = new THREE.Mesh(new THREE.BoxGeometry(PW * 1.06, PH * 1.06, 0.05), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, metalness: 0.8, roughness: 0.3, emissive: 0xff1e2e, emissiveIntensity: 0.5, side: THREE.BackSide })); frame.position.z = -0.09; pose.add(frame);

    // thin red back panel
    var back = new THREE.Mesh(new THREE.PlaneGeometry(PW * 1.04, PH * 1.04), new THREE.MeshBasicMaterial({ color: 0x1a0004 })); back.position.z = -0.13; back.rotation.y = Math.PI; pose.add(back);

    // orbiting red ring
    portraitRing = new THREE.Mesh(new THREE.TorusGeometry(PW * 0.62, 0.022, 16, 140), new THREE.MeshStandardMaterial({ color: 0xff1e2e, emissive: 0xff1e2e, emissiveIntensity: 1.1, metalness: 0.5, roughness: 0.3 }));
    portraitRing.rotation.x = Math.PI / 2.2; pose.add(portraitRing);

    rig.position.set(PORTRAIT_BASE_X, PORTRAIT_BASE_Y, 0); rig.scale.setScalar(0.0001);
    scene.add(rig); portraitRig = rig; portraitPose = pose;

    // 3D background image plane (dark ken-burns)
    bgMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.10, depthWrite: false });
    bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(PW * 3.2, PH * 3.2, 1, 1), bgMat); bgPlane.position.set(0, 0, -7); scene.add(bgPlane);
  }

  function initThree() {
    if (!hasTHREE || !canvas) return;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance', alpha: false, preserveDrawingBuffer: true });
      renderer.setClearColor(0x000000, 1); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, RENDER ? 1 : 1.5)); renderer.setSize(W, H, false);
      scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x000000, 0.03);
      camera = new THREE.PerspectiveCamera(cam.fov, W / H, 0.1, 200); camera.position.set(cam.x, cam.y, cam.z); clock = new THREE.Clock();

      scene.add(new THREE.AmbientLight(0x3a060c, 0.7));
      keyRed = new THREE.PointLight(0xff1e2e, 3.4, 110, 2); keyRed.position.set(6, 4, 9); scene.add(keyRed);
      rimRed = new THREE.PointLight(0xff2a40, 2.4, 90, 2); rimRed.position.set(-9, -2, 7); scene.add(rimRed);
      var fill = new THREE.DirectionalLight(0xffffff, 0.6); fill.position.set(3, 7, 9); scene.add(fill); scene.add(new THREE.HemisphereLight(0x330608, 0x000000, 0.5));

      scene.add(makePoints(220, 0xff2a40, 2.4, 12, 0.18, 1.4));
      scene.add(makePoints(360, 0xff5566, 1.0, 12, 0.55, 0.5));
      scene.add(makePoints(260, 0xffd9dd, 0.5, 14, 0.12, 0.3));
      scene.add(makePoints(120, 0xff1e2e, 3.6, 10, 0.08, 2.0));

      var N = 36, shardGeo = new THREE.TetrahedronGeometry(0.30, 0);
      var shardMat = new THREE.MeshStandardMaterial({ color: 0x140407, metalness: 0.75, roughness: 0.32, emissive: 0x6b000c, emissiveIntensity: 0.5 });
      shards = new THREE.InstancedMesh(shardGeo, shardMat, N); var m = new THREE.Matrix4();
      for (var i = 0; i < N; i++) { shardData.push({ x: (Math.random() - 0.5) * 22, y: (Math.random() - 0.5) * 13, z: (Math.random() - 0.5) * 15 - 7, rx: Math.random() * 6.28, ry: Math.random() * 6.28, rz: Math.random() * 6.28, sx: 0.5 + Math.random() * 1.5, vr: 0.2 + Math.random() * 0.8, ph: Math.random() * 6.28 }); m.makeScale(0.001, 0.001, 0.001); shards.setMatrixAt(i, m); }
      shards.instanceMatrix.needsUpdate = true; scene.add(shards);

      var flareTex = makeFlareTexture();
      var spriteMat = new THREE.SpriteMaterial({ map: flareTex, color: 0xffffff, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
      var sun = new THREE.Sprite(spriteMat.clone()); sun.scale.set(14, 14, 1); sun.position.set(7, 3, -10); scene.add(sun); flares.push(sun);
      var sun2 = new THREE.Sprite(spriteMat.clone()); sun2.scale.set(5, 5, 1); sun2.position.set(-6, -2, -8); scene.add(sun2); flares.push(sun2);

      var loader = new THREE.TextureLoader();
      var PK_SRC = window.__PK_IMAGE_DATA || 'images/pk_images.png';
      loader.load(PK_SRC, function (tex) {
        try {
          if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace; else tex.encoding = THREE.sRGBEncoding;
          tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); tex.needsUpdate = true;
          var img = tex.image || {}; var aspect = (img.width && img.height) ? img.width / img.height : 0.755;
          buildPortrait(tex, aspect);
          if (hasGSAP && !RENDER) { window.gsap.to(portraitRig.scale, { x: 1, y: 1, z: 1, duration: 1.2, ease: 'back.out(1.4)' }); window.gsap.to(portraitMat.uniforms.uReveal, { value: 1, duration: 1.3, ease: 'power2.out', delay: 0.2 }); }
          else { if (portraitRig) portraitRig.scale.setScalar(1); if (portraitMat) portraitMat.uniforms.uReveal.value = 1; }
        } catch (e) { CINEMA.errors.push('portrait:' + (e && e.message)); }
      }, undefined, function () {
        // robust fallback: try plain file path if data-URI failed
        loader.load('images/pk_images.png', function (tex2) {
          try { if ('colorSpace' in tex2) tex2.colorSpace = THREE.SRGBColorSpace; tex2.needsUpdate = true; var im = tex2.image || {}; buildPortrait(tex2, (im.width && im.height) ? im.width / im.height : 0.755); if (portraitRig) portraitRig.scale.setScalar(1); if (portraitMat) portraitMat.uniforms.uReveal.value = 1; }
          catch (e) { CINEMA.errors.push('portrait-fallback:' + (e && e.message)); }
        }, undefined, function () { CINEMA.errors.push('portrait:texture-load-failed'); });
      });

      if (hasGSAP) window.gsap.ticker.lagSmoothing(0);
      window.__renderer = renderer; window.__scene = scene; window.__camera = camera; window.__cam = cam; window.__fx = fx; window.__portraitRig = null; window.__portraitPose = null;
    } catch (err) { CINEMA.errors.push('three:' + (err && err.message)); renderer = null; }
  }

  function onResize() { W = window.innerWidth || 1280; H = window.innerHeight || 720; if (!renderer) return; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
  window.addEventListener('resize', onResize);

  window.addEventListener('mousemove', function (e) { if (RENDER) return; mouse.tnx = (e.clientX / (window.innerWidth || 1) - 0.5) * 2; mouse.tny = (e.clientY / (window.innerHeight || 1) - 0.5) * 2; mouse.active = true; });

  /* ============================================================
     RENDER LOOP
     ============================================================ */
  function currentTime() { if (RENDER) return RENDER_T; if (CINEMA.tl) return CINEMA.tl.time(); return clock ? clock.getElapsedTime() : 0; }

  function renderOnce(t) {
    if (!renderer || !scene || !camera) return;
    t = (t == null) ? currentTime() : t;
    try {
      pointsSystems.forEach(function (p) { p.material.uniforms.uTime.value = t; p.material.uniforms.uIntro.value = fx.intro; });

      if (shards) {
        var m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler(), introS = clamp(fx.intro, 0, 1);
        for (var i = 0; i < shardData.length; i++) { var d = shardData[i]; d.rx += 0.004 * d.vr; d.ry += 0.005 * d.vr; d.rz += 0.003 * d.vr; var sc = d.sx * introS; e.set(d.rx, d.ry, d.rz); q.setFromEuler(e); v.set(d.x, d.y + Math.sin(t * 0.4 + d.ph) * 0.5, d.z); s.set(sc, sc, sc); m.compose(v, q, s); shards.setMatrixAt(i, m); }
        shards.instanceMatrix.needsUpdate = true;
      }

      if (keyRed) { keyRed.position.set(6 + Math.sin(t * 0.6) * 2, 4 + Math.cos(t * 0.5) * 1.5, 9 + Math.sin(t * 0.4) * 2); keyRed.intensity = 3.4 + Math.sin(t * 1.3) * 0.8; }
      if (rimRed) rimRed.position.set(-9 + Math.cos(t * 0.5) * 2, -2 + Math.sin(t * 0.6) * 1.5, 7);
      if (flares.length) { var op = (0.25 + 0.25 * Math.sin(t * 0.8)) * clamp(fx.intro, 0, 1); flares[0].material.opacity = op; if (flares[1]) flares[1].material.opacity = op * 0.5; }

      /* ---- hero 3D portrait: idle float + orbit + mouse tilt + depth pulse ---- */
      mouse.nx += (mouse.tnx - mouse.nx) * 0.06; mouse.ny += (mouse.tny - mouse.ny) * 0.06;
      var mx = RENDER ? 0 : mouse.nx, my = RENDER ? 0 : mouse.ny;
      if (portraitPose) {
        portraitPose.position.set(Math.cos(t * 0.45) * 0.05, Math.sin(t * 0.6) * 0.09, 0);
        portraitPose.rotation.set((Math.cos(t * 0.28) * 0.05) - my * 0.18, (Math.sin(t * 0.35) * 0.10) + mx * 0.22, 0);
        portraitPose.scale.setScalar(1 + 0.012 * Math.sin(t * 0.8));
      }
      if (portraitRing) { portraitRing.rotation.z = t * 0.4; portraitRing.rotation.x = Math.PI / 2.2 + Math.sin(t * 0.5) * 0.12; }
      if (portraitMat) {
        portraitMat.uniforms.uTime.value = t;
        portraitMat.uniforms.uDepth.value = 0.06 + 0.045 * Math.sin(t * 0.7) + mx * 0.01;
        portraitMat.uniforms.uGlow.value = 0.5 + 0.5 * Math.sin(t * 1.1);
        portraitMat.uniforms.uScan.value = 1;
        portraitMat.uniforms.uHover.value = RENDER ? 0 : Math.min(1, Math.abs(mx) + Math.abs(my)) * 0.6;
      }
      if (portraitRig) { window.__portraitRig = portraitRig; window.__portraitPose = portraitPose; }
      if (bgPlane) { bgPlane.rotation.z = Math.sin(t * 0.05) * 0.02; bgPlane.scale.setScalar(1 + 0.04 * (0.5 + 0.5 * Math.sin(t * 0.04))); }

      /* camera continuous + shake + parallax */
      var sh = fx.shake || 0, driftX = Math.sin(t * 0.18) * 0.18 + Math.sin(t * 0.07) * 0.12, driftY = Math.cos(t * 0.15) * 0.12;
      var shx = (Math.sin(t * 47.0) + Math.sin(t * 23.3)) * 0.5 * sh, shy = (Math.cos(t * 41.0) + Math.sin(t * 29.7)) * 0.5 * sh, shz = Math.sin(t * 33.0) * 0.5 * sh;
      var px = cam.x + driftX + shx + mx * 0.25, py = cam.y + driftY + shy - my * 0.18, pz = cam.z + shz;
      camera.position.set(px, py, pz); camera.lookAt(cam.tx + shx * 0.3 + mx * 0.1, cam.ty + shy * 0.3 - my * 0.08, cam.tz);
      if (Math.abs(camera.fov - cam.fov) > 0.001) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }

      renderer.render(scene, camera);
    } catch (err) { CINEMA.errors.push('render:' + (err && err.message)); }
  }

  function renderLoop() { requestAnimationFrame(renderLoop); renderOnce(); }
  renderLoop();

  /* ============================================================
     GSAP MASTER TIMELINE — COMPLETE DYNAMIC 3D (64s)
     ============================================================ */
  var T = { S1: 0, S2: 6, S3: 11, S4: 31, S5: 46, S6: 54, END: 64 };
  var STEP = 1.25;

  function revealChars(tl, sel, at, opts) {
    opts = opts || {}; var targets = typeof sel === 'string' ? $$(sel) : (Array.isArray(sel) ? sel : [sel]); var chars = [];
    targets.forEach(function (t) { if (t.classList && t.classList.contains('char')) chars.push(t); else Array.prototype.push.apply(chars, $$('.char', t)); });
    if (!chars.length) return tl;
    tl.fromTo(chars, { opacity: 0, yPercent: opts.yPercent != null ? opts.yPercent : 115, rotationX: opts.rotationX != null ? opts.rotationX : -78, rotationY: 0, scale: opts.scale != null ? opts.scale : 0.7, filter: 'blur(9px)', transformOrigin: '50% 100%' },
      { opacity: 1, yPercent: 0, rotationX: 0, rotationY: 0, scale: 1, filter: 'blur(0px)', duration: opts.duration || 0.55, stagger: opts.stagger != null ? opts.stagger : 0.028, ease: opts.ease || 'back.out(1.6)', overwrite: 'auto' }, at);
    return tl;
  }

  function cut(tl, at, fromSel, toSel, whip) {
    var w = whip == null ? 1 : whip;
    tl.to(fx, { glitch: 1, distort: 0.4 * w, mb: 0.9, chroma: 0.02, shake: 0.22 * w, duration: 0.09, ease: 'none' }, at - 0.09);
    tl.to('#flash', { opacity: 0.85, duration: 0.05, ease: 'none' }, at - 0.05);
    if (fromSel) { tl.to(fromSel, { opacity: 0, scale: 1.06, duration: 0.1, ease: 'power2.in' }, at - 0.08); tl.set(fromSel, { visibility: 'hidden' }, at); }
    if (toSel) { tl.set(toSel, { visibility: 'visible', opacity: 0, scale: 1.06 }, at); tl.to(toSel, { opacity: 1, scale: 1, duration: 0.42, ease: 'power3.out' }, at); }
    tl.to(fx, { glitch: 0, distort: 0, mb: 0, chroma: 0.004, shake: 0.05, duration: 0.28, ease: 'power2.out' }, at);
    tl.to('#flash', { opacity: 0, duration: 0.22, ease: 'power2.out' }, at);
    return tl;
  }

  // systematic: every card stays visible; reveal one-by-one; mark lit + current
  function setSkill(i) {
    $$('#skill-grid .skill-card').forEach(function (c, idx) { c.classList.toggle('lit', idx <= i); c.classList.toggle('current', idx === i); });
  }

  function showProject(tl, sel, at) { tl.set(sel, { visibility: 'visible' }, at); tl.fromTo(sel, { opacity: 0, scale: 1.12, rotationY: -8 }, { opacity: 1, scale: 1, rotationY: 0, duration: 0.45, ease: 'power3.out' }, at); revealChars(tl, sel + ' .kinetic', at + 0.12, { stagger: 0.02, duration: 0.5 }); }
  function hideProject(tl, sel, at) { tl.to(sel, { opacity: 0, scale: 0.92, rotationY: 6, duration: 0.18, ease: 'power2.in' }, at); tl.set(sel, { visibility: 'hidden' }, at + 0.18); }

  function fmtTime(s) { s = Math.max(0, s || 0); var m = Math.floor(s / 60), r = Math.floor(s % 60); return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r; }
  function onDone() { CINEMA.done = true; document.body.setAttribute('data-cinema', 'done'); }

  function buildTimeline() {
    if (!hasGSAP) return null;
    var gsap = window.gsap;
    var bar = $('#progress-bar'), timeEl = $('#hud-time');
    function hud() { if (bar) bar.style.width = (tl.progress() * 100).toFixed(2) + '%'; if (timeEl) timeEl.textContent = fmtTime(tl.time()); }
    var tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' }, onComplete: onDone, onUpdate: hud }); CINEMA.tl = tl; window.__tl = tl;

    gsap.set('.scene', { opacity: 0, visibility: 'hidden', scale: 1.05 });
    gsap.set('.project', { opacity: 0, visibility: 'hidden' });
    gsap.set('.kinetic .char', { opacity: 0, yPercent: 115, rotationX: -78, scale: 0.7, filter: 'blur(9px)' });
    gsap.set('#skill-grid .skill-card', { opacity: 0 });
    gsap.set('#blackout', { opacity: 1 }); gsap.set('#flash', { opacity: 0 });
    var durEl = $('#hud-dur'); if (durEl) durEl.textContent = fmtTime(T.END);

    /* ============ SCENE 1 — INTRO (0-6) ============ */
    tl.set('#scene-1', { visibility: 'visible' }, 0);
    tl.to('#scene-1', { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 0.9, ease: 'power2.out' }, 0.1);
    tl.to('#blackout', { opacity: 0, duration: 1.1, ease: 'power2.out' }, 0.12);
    tl.to(fx, { intro: 1, duration: 2.0, ease: 'power1.out' }, 0.2);
    tl.to(cam, { z: 9.4, duration: 5.0, ease: 'power2.out' }, 0.2); tl.to(cam, { tx: 0.4, duration: 5.0, ease: 'sine.inOut' }, 0.4);
    tl.to(fx, { shake: 0.06, duration: 1.2, ease: 'power1.out' }, 0.2); tl.to(fx, { shake: 0.0, duration: 1.4, ease: 'power1.in' }, 1.5);
    tl.call(function () { if (portraitMat) gsap.to(portraitMat.uniforms.uReveal, { value: 1, duration: 1.4, ease: 'power2.out' }); }, null, 0.95);
    tl.fromTo('#s1-kicker', { opacity: 0, letterSpacing: '0.6em' }, { opacity: 1, letterSpacing: '0.34em', duration: 0.8 }, 0.9);
    revealChars(tl, '#s1-name', 1.15, { stagger: 0.045, duration: 0.7 });
    tl.to('#s1-name', { textShadow: '0 0 60px rgba(255,30,46,.6),0 14px 54px rgba(0,0,0,.92)', duration: 1.2 }, 1.6);
    revealChars(tl, '#s1-role', 2.7, { stagger: 0.035, duration: 0.5, yPercent: 100, rotationX: -50 });
    revealChars(tl, '#s1-loc', 3.5, { stagger: 0.02, duration: 0.45, yPercent: 100 });
    cut(tl, T.S2, '#scene-1', '#scene-2', 1.1); tl.to(cam, { x: -1.2, z: 10.5, tx: 0, duration: 1.2, ease: 'power2.inOut' }, T.S2 - 0.4);

    /* ============ SCENE 2 — ABOUT (6-11) ============ */
    tl.fromTo('#s2-kicker', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.4 }, T.S2 + 0.15);
    revealChars(tl, '#s2-title', T.S2 + 0.25, { stagger: 0.03, duration: 0.5 });
    revealChars(tl, '#s2-about', T.S2 + 0.7, { stagger: 0.012, duration: 0.4, yPercent: 60, rotationX: -30, scale: 1 });
    var facts = $$('#s2-facts .fact');
    if (facts.length) tl.fromTo(facts, { opacity: 0, y: 22, scale: 0.7, rotationX: -50 }, { opacity: 1, y: 0, scale: 1, rotationX: 0, duration: 0.45, stagger: 0.09, ease: 'back.out(1.8)' }, T.S2 + 2.6);
    tl.to(cam, { x: 0.8, z: 11.0, tx: -0.4, duration: (T.S3 - T.S2), ease: 'sine.inOut' }, T.S2);
    cut(tl, T.S3, '#scene-2', '#scene-3', 1.2); tl.to(cam, { x: 1.0, z: 11.2, tx: 0.2, duration: 1.0, ease: 'power2.inOut' }, T.S3 - 0.4);

    /* ============ SCENE 3 — TECHNICAL SKILLS, SYSTEMATIC + ONE BY ONE (11-31) ============ */
    tl.fromTo('#s3-kicker', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.4 }, T.S3 + 0.15);
    revealChars(tl, '#s3-title', T.S3 + 0.3, { stagger: 0.03, duration: 0.5 });
    var cards = $$('#skill-grid .skill-card'), startSkills = T.S3 + 1.2;
    // each skill card revealed ONE BY ONE in order, then all remain visible systematically
    cards.forEach(function (card, i) {
      var at = startSkills + i * STEP;
      tl.call(setSkill, [i], at);
      tl.fromTo(card, { opacity: 0, yPercent: 60, rotationX: -75, rotationY: -25, scale: 0.55, filter: 'blur(8px)', z: -120 }, { opacity: 1, yPercent: 0, rotationX: 0, rotationY: 0, scale: 1, filter: 'blur(0px)', z: 0, duration: 0.5, ease: 'back.out(1.9)' }, at);
    });
    // clear "current" after last, keep all lit
    tl.call(function () { $$('#skill-grid .skill-card').forEach(function (c) { c.classList.add('lit'); c.classList.remove('current'); }); }, null, startSkills + cards.length * STEP);
    revealChars(tl, '#s3-count', startSkills + cards.length * STEP + 0.3, { stagger: 0.01, duration: 0.4, yPercent: 60, scale: 1, rotationX: -20 });
    tl.to(cam, { x: 1.3, z: 10.6, tx: 0.3, duration: (T.S4 - T.S3), ease: 'sine.inOut' }, T.S3);
    cut(tl, T.S4, '#scene-3', '#scene-4', 1.2); tl.to(cam, { x: 1.2, z: 9.6, tx: 0.4, duration: 1.0, ease: 'power2.inOut' }, T.S4 - 0.4);

    /* ============ SCENE 4 — PROJECTS (31-46) ============ */
    var pSpan = (T.S5 - T.S4) / 3;
    tl.fromTo('#scene-4 .proj-kicker', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.4 }, T.S4 + 0.15);
    showProject(tl, '#project-1', T.S4 + 0.4); tl.to(cam, { z: 8.8, tx: 0.6, duration: pSpan, ease: 'sine.inOut' }, T.S4); hideProject(tl, '#project-1', T.S4 + pSpan - 0.22);
    tl.to(fx, { glitch: 1, distort: 0.35, mb: 0.85, duration: 0.08, ease: 'none' }, T.S4 + pSpan - 0.09); tl.to(fx, { glitch: 0, distort: 0, mb: 0, duration: 0.22, ease: 'power2.out' }, T.S4 + pSpan); tl.to('#flash', { opacity: 0.7, duration: 0.05, ease: 'none' }, T.S4 + pSpan - 0.05); tl.to('#flash', { opacity: 0, duration: 0.2 }, T.S4 + pSpan);
    showProject(tl, '#project-2', T.S4 + pSpan + 0.4); tl.to(cam, { x: -1.0, z: 9.4, tx: -0.4, duration: pSpan, ease: 'sine.inOut' }, T.S4 + pSpan); hideProject(tl, '#project-2', T.S4 + 2 * pSpan - 0.22);
    tl.to(fx, { glitch: 1, distort: 0.35, mb: 0.85, duration: 0.08, ease: 'none' }, T.S4 + 2 * pSpan - 0.09); tl.to(fx, { glitch: 0, distort: 0, mb: 0, duration: 0.22, ease: 'power2.out' }, T.S4 + 2 * pSpan); tl.to('#flash', { opacity: 0.7, duration: 0.05, ease: 'none' }, T.S4 + 2 * pSpan - 0.05); tl.to('#flash', { opacity: 0, duration: 0.2 }, T.S4 + 2 * pSpan);
    showProject(tl, '#project-3', T.S4 + 2 * pSpan + 0.4); tl.to(cam, { x: 0.3, z: 8.4, tx: 0.2, duration: pSpan, ease: 'sine.inOut' }, T.S4 + 2 * pSpan);
    cut(tl, T.S5, '#scene-4', '#scene-5', 1.2); tl.to(cam, { x: 0, z: 10.2, tx: 0, duration: 1.2, ease: 'power2.inOut' }, T.S5 - 0.4);

    /* ============ SCENE 5 — EDUCATION + CERTIFICATIONS (46-54) ============ */
    tl.fromTo('#edu-block .kicker', { opacity: 0, y: 16, letterSpacing: '0.6em' }, { opacity: 1, y: 0, letterSpacing: '0.34em', duration: 0.45 }, T.S5 + 0.15);
    $$('#edu-block .edu').forEach(function (el, i) { revealChars(tl, el, T.S5 + 0.35 + i * 0.5, { stagger: 0.018, duration: 0.45, yPercent: 110 }); });
    tl.fromTo('#cert-block .kicker', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.4 }, T.S5 + 2.4);
    var chips = $$('#chips .chip'); if (chips.length) tl.fromTo(chips, { opacity: 0, scale: 0.4, rotationX: -70, y: 24, filter: 'blur(7px)' }, { opacity: 1, scale: 1, rotationX: 0, y: 0, filter: 'blur(0px)', duration: 0.45, stagger: 0.14, ease: 'back.out(1.8)' }, T.S5 + 2.65);
    tl.to(cam, { z: 9.4, duration: (T.S6 - T.S5) / 2, ease: 'sine.inOut' }, T.S5); tl.to(cam, { z: 10.4, tx: 0.4, duration: (T.S6 - T.S5) / 2, ease: 'sine.inOut' }, T.S5 + (T.S6 - T.S5) / 2);
    tl.to(fx, { glitch: 0.5, distort: 0.18, duration: 0.07, ease: 'none' }, T.S5 + 2.5); tl.to(fx, { glitch: 0, distort: 0, duration: 0.2, ease: 'power2.out' }, T.S5 + 2.58);
    cut(tl, T.S6, '#scene-5', '#scene-6', 1.3); tl.to(cam, { x: 0.5, z: 8.8, tx: 0.4, duration: 1.2, ease: 'power2.inOut' }, T.S6 - 0.4);

    /* ============ SCENE 6 — FINAL (54-64) ============ */
    tl.to(fx, { intro: 1.2, duration: 1.2 }, T.S6); tl.to(fx, { shake: 0.05, duration: 0.3 }, T.S6 + 0.1); tl.to(fx, { shake: 0.0, duration: 0.8 }, T.S6 + 0.5);
    tl.to(cam, { x: 0.3, z: 8.0, tx: 0.3, duration: (T.END - T.S6), ease: 'sine.inOut' }, T.S6);
    tl.fromTo('#s6-kicker', { opacity: 0, letterSpacing: '0.6em' }, { opacity: 1, letterSpacing: '0.34em', duration: 0.6 }, T.S6 + 0.15);
    revealChars(tl, '#s6-name', T.S6 + 0.3, { stagger: 0.05, duration: 0.6 });
    revealChars(tl, '#s6-tag', T.S6 + 1.4, { stagger: 0.03, duration: 0.5, yPercent: 110 });
    revealChars(tl, '#s6-github', T.S6 + 2.6, { stagger: 0.018, duration: 0.45, yPercent: 60, rotationX: -30 });
    revealChars(tl, '#s6-loc', T.S6 + 3.8, { stagger: 0.02, duration: 0.45, yPercent: 100 });
    tl.to(fx, { glitch: 0.4, distort: 0.14, duration: 0.07, ease: 'none' }, T.S6 + 1.3); tl.to(fx, { glitch: 0, distort: 0, duration: 0.2, ease: 'power2.out' }, T.S6 + 1.38);
    tl.to('#blackout', { opacity: 1, duration: 1.5, ease: 'power1.inOut' }, T.END - 1.5);

    var d = tl.totalDuration(); if (d < T.END) tl.to({}, { duration: T.END - d }, d); CINEMA.duration = tl.totalDuration();
    buildStreaks(); return tl;
  }

  function buildStreaks() { var host = $('#streaks'); if (!host) return; host.textContent = ''; for (var i = 0; i < 11; i++) { var s = document.createElement('i'); s.style.setProperty('--y', (8 + Math.random() * 84).toFixed(1) + '%'); s.style.setProperty('--d', (3.5 + Math.random() * 4).toFixed(2) + 's'); s.style.setProperty('--delay', (-Math.random() * 5).toFixed(2) + 's'); host.appendChild(s); } }

  /* ============================================================
     IN-PAGE VIDEO RECORDING (MediaRecorder) — RED + BLACK
     ============================================================ */
  var recorder = null, recChunks = [], recStream = null;
  function setupRecording() {
    var btn = $('#recBtn'); if (!btn) return;
    btn.addEventListener('click', function () {
      if (!renderer) return;
      if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
      try {
        recStream = renderer.domElement.captureStream(60);
        var mime = (window.MediaRecorder && MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) ? 'video/webm;codecs=vp9' : 'video/webm';
        recorder = new MediaRecorder(recStream, { mimeType: mime, videoBitsPerSecond: 12000000 }); recChunks = [];
        recorder.ondataavailable = function (e) { if (e.data && e.data.size) recChunks.push(e.data); };
        recorder.onstop = function () { var blob = new Blob(recChunks, { type: 'video/webm' }); var url = URL.createObjectURL(blob); var a = document.createElement('a'); a.href = url; a.download = 'pavan-kalyan-red-black-3d.webm'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1500); btn.classList.remove('recording'); btn.textContent = '● RECORD VIDEO'; };
        if (CINEMA.tl) { CINEMA.tl.pause(0); CINEMA.tl.play(0); }
        recorder.start(); btn.classList.add('recording'); btn.textContent = '■ STOP + SAVE';
        setTimeout(function () { if (recorder && recorder.state === 'recording') recorder.stop(); }, (CINEMA.duration + 0.5) * 1000);
      } catch (err) { CINEMA.errors.push('record:' + (err && err.message)); }
    });
  }

  function setupReplay() { var b = $('#replayBtn'); if (!b) return; b.addEventListener('click', function () { if (CINEMA.tl) { CINEMA.tl.pause(0); CINEMA.tl.play(0); CINEMA.done = false; document.body.removeAttribute('data-cinema'); } }); }

  /* ============================================================
     RENDER-MODE HOOKS for deterministic video export
     ============================================================ */
  var readyResolve; window.__ready = new Promise(function (res) { readyResolve = res; });
  window.__renderBegin = function () { if (CINEMA.tl) CINEMA.tl.pause(); };
  window.__renderFrame = function (t) { return new Promise(function (resolve) { RENDER_T = t; if (CINEMA.tl) { CINEMA.tl.pause(); CINEMA.tl.seek(t); } requestAnimationFrame(function () { renderOnce(t); requestAnimationFrame(function () { renderOnce(t); resolve(); }); }); }); };
  window.__duration = function () { return CINEMA.duration; };

  /* ============================================================
     BOOT
     ============================================================ */
  function start() {
    initThree();
    var imgReady = new Promise(function (resolve) { var im = new Image(); im.onload = resolve; im.onerror = resolve; im.src = 'images/pk_images.png'; });
    var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready.catch(function () {}) : Promise.resolve();
    Promise.all([imgReady, fontsReady]).then(function () {
      try { var tl = buildTimeline(); setupRecording(); setupReplay(); if (readyResolve) readyResolve(); if (RENDER) { if (tl) tl.pause(0); } else if (tl) tl.play(0); else onDone(); }
      catch (err) { CINEMA.errors.push('timeline:' + (err && err.message)); onDone(); if (readyResolve) readyResolve(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
})();
