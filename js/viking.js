// Viking mascot: spring physics, gravity jumps, follow-through and moods.
// Usage: const v = createViking(containerElement); v.celebrate(); v.cheer(); v.wave(); v.sadness(); v.worried(); v.giggle();
(() => {
  const TEMPLATE = `<svg viewBox="0 0 220 220" class="vk-svg" aria-hidden="true" focusable="false">
  <ellipse data-vk="shadow" cx="110" cy="206" rx="46" ry="6" fill="rgba(60,30,0,.14)"/>
  <ellipse class="vk-puff" cx="72" cy="200" rx="13" ry="7" fill="#e9dcc6" opacity="0"/>
  <ellipse class="vk-puff" cx="148" cy="200" rx="13" ry="7" fill="#e9dcc6" opacity="0"/>

  <g data-vk="hero">
    <!-- legs & boots -->
    <rect x="86" y="170" width="18" height="24" rx="6" fill="#2f3350"/>
    <rect x="116" y="170" width="18" height="24" rx="6" fill="#2f3350"/>
    <rect x="76" y="188" width="31" height="16" rx="8" fill="#5e3518"/>
    <rect x="76" y="186" width="29" height="14" rx="7" fill="#7a4a26"/>
    <rect x="113" y="188" width="31" height="16" rx="8" fill="#5e3518"/>
    <rect x="115" y="186" width="29" height="14" rx="7" fill="#7a4a26"/>
    <rect x="80" y="182" width="27" height="8" rx="4" fill="#efe1c6"/>
    <rect x="113" y="182" width="27" height="8" rx="4" fill="#efe1c6"/>

    <!-- body (jiggles) -->
    <g data-vk="belly">
      <ellipse cx="110" cy="151" rx="42" ry="38" fill="#2a66d9"/>
      <ellipse cx="107" cy="147" rx="38" ry="34" fill="#3a86ff"/>
      <ellipse cx="94" cy="134" rx="10" ry="6" fill="#fff" opacity=".18"/>
      <rect x="70" y="160" width="80" height="11" rx="5.5" fill="#8a4b20"/>
      <rect x="100" y="157" width="20" height="17" rx="6" fill="#e0a800"/>
      <rect x="101" y="157" width="18" height="15" rx="5" fill="#ffc800"/>
      <rect x="106" y="161" width="8" height="7" rx="2" fill="#8a4b20"/>
    </g>

    <!-- left arm -->
    <g data-vk="uaL">
      <g data-vk="faL">
        <line x1="46" y1="118" x2="48" y2="90" stroke="#f2a46b" stroke-width="18" stroke-linecap="round"/>
        <line x1="45" y1="117" x2="47" y2="89" stroke="#ffc48c" stroke-width="14" stroke-linecap="round"/>
        <line x1="47.2" y1="100" x2="47.6" y2="94" stroke="#8a4b20" stroke-width="19"/>
        <circle cx="48" cy="84" r="12" fill="#f2a46b"/>
        <circle cx="46.5" cy="82.5" r="10.5" fill="#ffc48c"/>
        <path d="M41 80 h11 M41 85 h11" stroke="#f2a46b" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <line x1="74" y1="130" x2="46" y2="118" stroke="#f2a46b" stroke-width="19" stroke-linecap="round"/>
      <g data-vk="biL"><circle cx="58" cy="119" r="10" fill="#ffc48c"/><circle cx="56" cy="116" r="4" fill="#fff" opacity=".35"/></g>
      <line x1="73" y1="128" x2="46" y2="116.5" stroke="#ffc48c" stroke-width="14" stroke-linecap="round"/>
      <line x1="76" y1="131" x2="68" y2="127.5" stroke="#2a66d9" stroke-width="22" stroke-linecap="round"/>
    </g>

    <!-- right arm -->
    <g data-vk="uaR">
      <g data-vk="faR">
        <line x1="174" y1="118" x2="172" y2="90" stroke="#f2a46b" stroke-width="18" stroke-linecap="round"/>
        <line x1="173" y1="117" x2="171" y2="89" stroke="#ffc48c" stroke-width="14" stroke-linecap="round"/>
        <line x1="172.8" y1="100" x2="172.4" y2="94" stroke="#8a4b20" stroke-width="19"/>
        <circle cx="172" cy="84" r="12" fill="#f2a46b"/>
        <circle cx="170.5" cy="82.5" r="10.5" fill="#ffc48c"/>
        <path d="M166 80 h11 M166 85 h11" stroke="#f2a46b" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <line x1="146" y1="130" x2="174" y2="118" stroke="#f2a46b" stroke-width="19" stroke-linecap="round"/>
      <g data-vk="biR"><circle cx="162" cy="119" r="10" fill="#ffc48c"/><circle cx="160" cy="116" r="4" fill="#fff" opacity=".35"/></g>
      <line x1="145" y1="128" x2="172" y2="116.5" stroke="#ffc48c" stroke-width="14" stroke-linecap="round"/>
      <line x1="144" y1="131" x2="152" y2="127.5" stroke="#2a66d9" stroke-width="22" stroke-linecap="round"/>
    </g>

    <g fill="#b08b63">
      <circle cx="80" cy="120" r="10"/><circle cx="94" cy="124" r="10"/><circle cx="126" cy="124" r="10"/><circle cx="140" cy="120" r="10"/>
    </g>

    <g data-vk="head">
      <g data-vk="horns">
        <path d="M74 66 C56 62 46 46 50 24 C58 38 68 44 82 46 Z" fill="#e8cfa0"/>
        <path d="M75 63 C60 58 52 46 53 30 C60 41 69 45 81 47 Z" fill="#fff1d6"/>
        <path d="M146 66 C164 62 174 46 170 24 C162 38 152 44 138 46 Z" fill="#e8cfa0"/>
        <path d="M145 63 C160 58 168 46 167 30 C160 41 151 45 139 47 Z" fill="#fff1d6"/>
      </g>
      <circle cx="110" cy="84" r="40" fill="#f2a46b"/>
      <circle cx="108" cy="82" r="38" fill="#ffc48c"/>
      <circle data-vk="blushL" cx="84" cy="98" r="6" fill="#ff8b8b" opacity=".45"/>
      <circle data-vk="blushR" cx="136" cy="98" r="6" fill="#ff8b8b" opacity=".45"/>

      <path d="M68 76 C68 44 88 34 110 34 C132 34 152 44 152 76 Z" fill="#7d8999"/>
      <path d="M71 73 C71 46 89 37 108 37 C128 37 146 46 147 73 Z" fill="#a9b4c2"/>
      <path d="M86 52 C92 44 100 41 108 41" stroke="#eef2f6" stroke-width="5" fill="none" stroke-linecap="round"/>
      <rect x="66" y="68" width="88" height="12" rx="6" fill="#7d8999"/>
      <rect x="66" y="67" width="86" height="10" rx="5" fill="#94a0b0"/>
      <circle cx="78" cy="72" r="2.2" fill="#dfe6ee"/><circle cx="142" cy="72" r="2.2" fill="#dfe6ee"/>

      <g data-vk="eyeL">
        <g class="vk-open">
          <ellipse cx="95" cy="89" rx="11" ry="12.5" fill="#fff"/>
          <g class="vk-pup"><circle cx="96.5" cy="90" r="6.8" fill="#2b1b12"/><circle cx="99" cy="87" r="2.4" fill="#fff"/><circle cx="94.5" cy="93" r="1.1" fill="#fff"/></g>
          <rect class="vk-lid" x="83" y="76" width="24" height="26" rx="11" fill="#ffc48c"/>
        </g>
        <path class="vk-happy" d="M85 92 Q95 80 105 92" stroke="#2b1b12" stroke-width="4.5" fill="none" stroke-linecap="round" opacity="0"/>
      </g>
      <g data-vk="eyeR">
        <g class="vk-open">
          <ellipse cx="125" cy="89" rx="11" ry="12.5" fill="#fff"/>
          <g class="vk-pup"><circle cx="123.5" cy="90" r="6.8" fill="#2b1b12"/><circle cx="126" cy="87" r="2.4" fill="#fff"/><circle cx="121.5" cy="93" r="1.1" fill="#fff"/></g>
          <rect class="vk-lid" x="113" y="76" width="24" height="26" rx="11" fill="#ffc48c"/>
        </g>
        <path class="vk-happy" d="M115 92 Q125 80 135 92" stroke="#2b1b12" stroke-width="4.5" fill="none" stroke-linecap="round" opacity="0"/>
      </g>
      <rect data-vk="browL" x="84" y="71" width="20" height="6" rx="3" fill="#c4560d"/>
      <rect data-vk="browR" x="116" y="71" width="20" height="6" rx="3" fill="#c4560d"/>

      <path data-vk="sweat" d="M146 62 q-5 8 0 11 q5 -3 0 -11 z" fill="#8fd3ff" opacity="0"/>
        <g data-vk="beard">
        <g fill="#e06a10"><circle cx="80" cy="106" r="14"/><circle cx="91" cy="121" r="16"/><circle cx="110" cy="128" r="18"/><circle cx="129" cy="121" r="16"/><circle cx="140" cy="106" r="14"/></g>
        <g fill="#ff8a1f"><circle cx="80" cy="104" r="12.5"/><circle cx="91" cy="119" r="14.5"/><circle cx="110" cy="125" r="16.5"/><circle cx="129" cy="119" r="14.5"/><circle cx="140" cy="104" r="12.5"/></g>
        <g data-vk="braids">
          <path d="M101 138 q-3 5 0 10 M119 138 q3 5 0 10" stroke="#e06a10" stroke-width="7" fill="none" stroke-linecap="round"/>
          <path d="M101 138 q-3 5 0 10 M119 138 q3 5 0 10" stroke="#ff8a1f" stroke-width="4.5" fill="none" stroke-linecap="round"/>
          <circle cx="101" cy="150" r="3.6" fill="#ffc800"/><circle cx="119" cy="150" r="3.6" fill="#ffc800"/>
        </g>
        <path data-vk="smile" d="M102 116 Q110 122 118 116" stroke="#8a3a10" stroke-width="3.5" fill="none" stroke-linecap="round"/>
        <path data-vk="frown" d="M102 120 Q110 113 118 120" stroke="#8a3a10" stroke-width="3.5" fill="none" stroke-linecap="round" opacity="0"/>
        <g data-vk="grin" opacity="0">
          <path d="M97 112 Q110 136 123 112 Z" fill="#7a2410"/>
          <path d="M100 113 h20 l-2 4 h-16 z" fill="#fff"/>
          <ellipse cx="110" cy="125" rx="6" ry="3.5" fill="#ff6b7a"/>
        </g>
        <g data-vk="stache">
          <ellipse cx="101" cy="110" rx="10" ry="6" fill="#e06a10"/><ellipse cx="119" cy="110" rx="10" ry="6" fill="#e06a10"/>
          <ellipse cx="101" cy="109" rx="9" ry="5" fill="#ff9c3a"/><ellipse cx="119" cy="109" rx="9" ry="5" fill="#ff9c3a"/>
        </g>
        <ellipse cx="110" cy="102" rx="8" ry="7" fill="#f2a46b"/>
        <ellipse cx="108.5" cy="100.5" rx="6.5" ry="5.5" fill="#ffb27a"/>
        <circle cx="106.5" cy="99" r="1.8" fill="#fff" opacity=".7"/>
      </g>
    </g>
  </g>
</svg>`;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const REST = { uaL: -80, faL: -100, uaR: 80, faR: 100 };
  const COLORS = ["#ff4b4b", "#ffc21a", "#3fc35b", "#2f80ed", "#a46bff", "#ff7a1a"];

  function createViking(mount, opts = {}) {
    mount.insertAdjacentHTML("beforeend", TEMPLATE);
    const svg = mount.querySelector("svg.vk-svg");
    const part = (n) => svg.querySelector(`[data-vk="${n}"]`);
    const S = {};
    const def = (name, x, k = 170, d = 16) => (S[name] = { x, v: 0, t: x, k, d, k0: k, d0: d });
    def("crouch", 0, 260, 22); def("sx", 1, 320, 11); def("sy", 1, 320, 11); def("lean", 0, 120, 14);
    def("spin", 1, 280, 20); def("headRot", 0, 140, 12); def("headY", 0, 180, 14);
    def("uaL", REST.uaL, 190, 17); def("faL", REST.faL, 210, 16);
    def("uaR", REST.uaR, 190, 17); def("faR", REST.faR, 210, 16);
    def("bicep", 1, 380, 12); def("belly", 1, 260, 7);
    def("beardRot", 0, 90, 6); def("beardS", 1, 200, 7);
    def("eye", 1, 400, 18); def("squint", 0, 400, 26); def("blink", 0, 1400, 60);
    def("brow", 0, 260, 18); def("sad", 0, 140, 20); def("grin", 0, 300, 24); def("happy", 0, 500, 40);
    def("px", 0, 260, 24); def("py", 0, 260, 24); def("sweat", 0, 120, 18); def("shake", 0, 900, 8);
    const set = (o, k, d) => { for (const n in o) { const s = S[n]; s.t = o[n]; s.k = k ?? s.k0; s.d = d ?? s.d0; } };
    const kick = (o) => { for (const n in o) S[n].v += o[n]; };

    let y = 0, vy = 0, air = false;
    const G = 1500;
    const jump = (v) => { vy = -v; air = true; };

    let timers = [], busy = false;
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    const seq = (steps, total) => {
      if (reduced) return;
      clear(); busy = true;
      steps.forEach(([t, fn]) => timers.push(setTimeout(fn, t)));
      timers.push(setTimeout(() => (busy = false), total));
    };
    const rest = () => set({ ...REST, crouch: 0, sx: 1, sy: 1, lean: 0, headRot: 0, headY: 0, eye: 1, squint: 0, brow: 0, sad: 0, grin: 0, happy: 0, px: 0, py: 0, bicep: 1, sweat: 0 });

    const puffs = [...svg.querySelectorAll(".vk-puff")];
    const dust = (p) => puffs.forEach((el, i) => el.animate([
      { opacity: .9, transform: "translate(0,0) scale(.3)" },
      { opacity: 0, transform: `translate(${i ? 14 : -14}px,-6px) scale(${1.2 + p})` }
    ], { duration: 520, easing: "ease-out" }));

    function burst(n = 40) {
      const host = opts.confettiHost || mount;
      const r = mount.getBoundingClientRect(), hr = host.getBoundingClientRect();
      const ox = r.left - hr.left + r.width / 2, oy = r.top - hr.top + r.height * .4;
      const size = Math.max(.6, r.width / 340);
      for (let i = 0; i < n; i++) {
        const el = document.createElement("span");
        el.className = "vk-bit";
        el.style.left = ox + "px"; el.style.top = oy + "px";
        const star = i % 6 === 0;
        el.style.cssText += star ? ";font-size:18px;line-height:0;color:#ffc21a"
          : `;width:${5 + Math.random() * 6}px;height:${7 + Math.random() * 8}px;border-radius:${Math.random() < .4 ? "50%" : "3px"};background:${COLORS[i % COLORS.length]}`;
        if (star) el.textContent = "\u2605";
        host.append(el);
        const a = Math.random() * Math.PI * 2, d = (100 + Math.random() * 100) * size;
        const x = Math.cos(a) * d, yy = Math.sin(a) * d - 70 * size, spin = (Math.random() - .5) * 1000;
        el.animate([
          { transform: "translate(-50%,-50%) scale(.3)", opacity: 1 },
          { transform: `translate(${x}px,${yy}px) rotate(${spin / 2}deg)`, opacity: 1, offset: .4 },
          { transform: `translate(${x * 1.15}px,${yy + 180 * size}px) rotate(${spin}deg) scale(.8)`, opacity: 0 }
        ], { duration: 1700 + Math.random() * 800, easing: "cubic-bezier(.15,.75,.3,1)" }).onfinish = () => el.remove();
      }
    }
    function land(speed) {
      const p = Math.min(1, speed / 450);
      kick({ sy: -3.2 * p, sx: 3.2 * p, belly: -2.6 * p, beardS: -3 * p, headY: 70 * p });
      if (p > .3) dust(p);
    }

    const api = {
      celebrate() {
        seq([
          [0, () => set({ crouch: 7, sy: .82, sx: 1.12, uaL: -66, faL: -116, uaR: 66, faR: 116, squint: .5, brow: 2, sad: 0, grin: 0, headRot: 0, sweat: 0 })],
          [400, () => { set({ crouch: 0, sy: 1, sx: 1, uaL: -14, faL: -40, uaR: 14, faR: 40, squint: 0, eye: 1.25, brow: -5, grin: 1 }); jump(430); }],
          [520, () => set({ spin: -1 })],
          [760, () => set({ spin: 1 })],
          [1060, () => { set({ uaL: 0, faL: 0, uaR: 0, faR: 0, eye: 1, happy: 1 }); burst(); }],
          [1320, () => set({ bicep: 1.4, faL: -18, faR: 18 }, 420, 14)],
          [1520, () => set({ bicep: 1, faL: 0, faR: 0 })],
          [1720, () => set({ bicep: 1.4, faL: -18, faR: 18 }, 420, 14)],
          [1920, () => set({ bicep: 1, faL: 0, faR: 0, headRot: 7 })],
          [2120, () => set({ headRot: -7 })],
          [2320, () => { set({ headRot: 0, uaR: -30, faR: -10 }); jump(170); }],
          [2700, () => set({ uaR: 0, faR: 0 })],
          [3000, rest]
        ], 3300);
      },
      cheer() {
        seq([
          [0, () => { set({ uaR: -8, faR: -6, grin: .9, eye: 1.12, brow: -3, crouch: 3, sweat: 0, sad: 0 }); }],
          [140, () => { set({ crouch: 0 }); jump(190); }],
          [420, () => set({ uaR: 10, faR: 30 }, 420, 16)],
          [560, () => set({ uaR: -8, faR: -6 }, 420, 16)],
          [900, rest]
        ], 1000);
      },
      wave() {
        const steps = [[0, () => set({ uaR: -6, faR: 22, headRot: -6, grin: .55, eye: 1.08, lean: -3 })]];
        for (let i = 0; i < 6; i++) steps.push([260 + i * 190, () => set({ faR: i % 2 ? 22 : -18 }, 520, 20)]);
        steps.push([1500, rest]);
        seq(steps, 1800);
      },
      sadness() {
        seq([
          [0, () => set({ uaL: -88, faL: -94, uaR: 88, faR: 94, headY: 5, headRot: 4, sad: 1, brow: 1, eye: .92, py: 3.5, px: -1, sy: .95, sx: 1.03, lean: 2 }, 70, 14)],
          [1300, () => set({ headRot: -2, px: 1 }, 50, 12)],
          [2000, () => kick({ sy: .9, headY: -14 })],
          [2600, () => set({ sad: .4, headY: 2, py: 0, brow: -1 }, 90, 14)],
          [3300, () => { set({ grin: .4, sad: 0 }); kick({ sy: 1.4 }); }],
          [3700, rest]
        ], 3900);
      },
      worried() {
        seq([
          [0, () => set({ sweat: 1, brow: -4, sad: .55, eye: 1.15, uaL: -70, faL: -150, uaR: 70, faR: 150, crouch: 2 }, 160, 16)],
          [300, () => set({ px: -3 })], [700, () => set({ px: 3 })], [1100, () => set({ px: -3 })],
          [1300, () => kick({ shake: 60 })],
          [1500, () => set({ px: 0, py: -1 })],
          [2300, rest]
        ], 2500);
      },
      giggle() {
        seq([
          [0, () => { kick({ sy: -2.4, sx: 2.2, belly: 3, beardS: 2 }); set({ happy: 1, grin: .8, brow: -3 }); jump(200); }],
          [160, () => set({ headRot: 5 })], [320, () => set({ headRot: -5 })], [480, () => set({ headRot: 3 })],
          [800, rest]
        ], 900);
      },
      burst,
      get busy() { return busy; }
    };

    // idle life
    let lastPointer = -1e9, pointer = { x: 0, y: 0 }, visible = true;
    const idles = [
      () => { set({ px: -2.8 }); timers.push(setTimeout(() => set({ px: 2.8 }), 900), setTimeout(() => set({ px: 0 }), 1800)); },
      () => { set({ headRot: -7 }); timers.push(setTimeout(() => set({ headRot: 0 }), 1300)); },
      () => { kick({ sy: -1.2, sx: 1 }); timers.push(setTimeout(() => jump(140), 160)); },
      () => { set({ uaL: -40, faL: -150, uaR: 40, faR: 150, grin: .3, squint: .7, headY: -2 }, 90, 14);
              timers.push(setTimeout(() => set({ ...REST, grin: 0, squint: 0, headY: 0 }, 120, 15), 1500)); }
    ];
    const idleLoop = () => setTimeout(() => {
      if (visible && !busy && performance.now() - lastPointer > 2500 && opts.idle !== false) idles[Math.floor(Math.random() * idles.length)]();
      idleLoop();
    }, 4200 + Math.random() * 4000);
    const blinkLoop = () => setTimeout(() => {
      if (S.happy.t < .5) {
        set({ blink: 1 }); setTimeout(() => set({ blink: 0 }), 110);
        if (Math.random() < .25) setTimeout(() => { set({ blink: 1 }); setTimeout(() => set({ blink: 0 }), 100); }, 260);
      }
      blinkLoop();
    }, 2200 + Math.random() * 3200);

    const el = {};
    ["hero", "head", "uaL", "faL", "uaR", "faR", "biL", "biR", "belly", "beard", "eyeL", "eyeR", "browL", "browR", "grin", "smile", "frown", "shadow", "braids", "blushL", "blushR", "sweat"].forEach((n) => (el[n] = part(n)));
    const lids = [...svg.querySelectorAll(".vk-lid")], opens = [...svg.querySelectorAll(".vk-open")], happies = [...svg.querySelectorAll(".vk-happy")], pups = [...svg.querySelectorAll(".vk-pup")];
    const T = (e, v) => e.setAttribute("transform", v);
    const f = (n) => n.toFixed(3);
    const clamp01 = (n) => Math.min(1, Math.max(0, n));

    function render(time) {
      const v = (n) => S[n].x;
      const breathe = Math.sin(time / 520) * (busy ? .004 : .012);
      const stretch = air ? Math.min(1.16, 1 + Math.abs(vy) / 2600) : 1;
      const sy = v("sy") * stretch + breathe, sx = v("sx") / stretch - breathe * .5;
      const shake = Math.sin(time / 18) * v("shake") * .02;
      T(el.hero, `translate(${f(shake)} ${f(y + v("crouch"))}) rotate(${f(v("lean"))} 110 204) translate(110 204) scale(${f(sx * v("spin"))} ${f(sy)}) translate(-110 -204)`);
      const lift = Math.min(1, -y / 120);
      T(el.shadow, `translate(110 206) scale(${f(1 - lift * .5)}) translate(-110 -206)`);
      el.shadow.setAttribute("opacity", f(1 - lift * .6));
      T(el.belly, `translate(110 189) scale(${f(2 - v("belly"))} ${f(v("belly"))}) translate(-110 -189)`);
      T(el.head, `translate(0 ${f(v("headY") + Math.sin(time / 520 + .6) * (busy ? .3 : 1))}) rotate(${f(v("headRot"))} 110 120)`);
      T(el.uaL, `rotate(${f(v("uaL"))} 74 130)`); T(el.faL, `rotate(${f(v("faL"))} 46 118)`);
      T(el.uaR, `rotate(${f(v("uaR"))} 146 130)`); T(el.faR, `rotate(${f(v("faR"))} 174 118)`);
      T(el.biL, `translate(58 119) scale(${f(v("bicep"))}) translate(-58 -119)`);
      T(el.biR, `translate(162 119) scale(${f(v("bicep"))}) translate(-162 -119)`);
      T(el.beard, `rotate(${f(v("beardRot"))} 110 100) translate(110 100) scale(${f(2 - v("beardS"))} ${f(v("beardS"))}) translate(-110 -100)`);
      T(el.braids, `rotate(${f(-v("beardRot") * 1.6 - S.headRot.v * .04)} 110 138)`);
      const e = v("eye"), sq = Math.max(.08, 1 - v("squint"));
      T(el.eyeL, `translate(95 89) scale(${f(e)} ${f(e * sq)}) translate(-95 -89)`);
      T(el.eyeR, `translate(125 89) scale(${f(e)} ${f(e * sq)}) translate(-125 -89)`);
      const h = clamp01(v("happy"));
      opens.forEach((o) => o.setAttribute("opacity", f(1 - h)));
      happies.forEach((o) => o.setAttribute("opacity", f(h)));
      const b = clamp01(v("blink"));
      lids.forEach((l) => T(l, `translate(0 76) scale(1 ${f(b)}) translate(0 -76)`));
      pups.forEach((p) => T(p, `translate(${f(v("px"))} ${f(v("py"))})`));
      const sad = clamp01(v("sad"));
      T(el.browL, `translate(0 ${f(v("brow"))}) rotate(${f(-6 + sad * 20)} 94 74)`);
      T(el.browR, `translate(0 ${f(v("brow"))}) rotate(${f(6 - sad * 20)} 126 74)`);
      const g = Math.min(1.1, Math.max(0, v("grin")));
      el.grin.setAttribute("opacity", g > .04 ? 1 : 0);
      T(el.grin, `translate(110 112) scale(${f(.7 + g * .3)} ${f(g)}) translate(-110 -112)`);
      el.smile.setAttribute("opacity", f(Math.max(0, 1 - g * 3 - sad * 2)));
      el.frown.setAttribute("opacity", f(sad));
      const blush = .45 + h * .35 - sad * .3;
      el.blushL.setAttribute("opacity", f(blush)); el.blushR.setAttribute("opacity", f(blush));
      const sw = clamp01(v("sweat"));
      el.sweat.setAttribute("opacity", f(sw));
      T(el.sweat, `translate(0 ${f((time / 40) % 14 * sw)})`);
    }

    let prev = performance.now(), acc = 0;
    const STEP = 1 / 120;
    function frame(now) {
      acc += Math.min(.05, (now - prev) / 1000); prev = now;
      while (acc >= STEP) {
        acc -= STEP;
        if (air) { vy += G * STEP; y += vy * STEP; if (y >= 0) { y = 0; air = false; land(vy); vy = 0; } }
        S.beardRot.v += (-S.headRot.v * 0.9 - S.lean.v * .6) * STEP * 6;
        if (air) S.beardS.v += (vy > 0 ? -.8 : .5) * STEP * 6;
        if (!busy && now - lastPointer < 2500) set({ px: pointer.x * 3, py: pointer.y * 2.4, headRot: pointer.x * 5 });
        for (const n in S) { const s = S[n]; s.v += (s.k * (s.t - s.x) - s.d * s.v) * STEP; s.x += s.v * STEP; }
      }
      if (visible) render(now);
      requestAnimationFrame(frame);
    }

    document.addEventListener("pointermove", (ev) => {
      const r = svg.getBoundingClientRect();
      const dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height * .4);
      const len = Math.hypot(dx, dy) || 1, k = Math.min(1, len / 260);
      pointer = { x: (dx / len) * k, y: (dy / len) * k };
      lastPointer = performance.now();
    });
    if (opts.tap !== false) mount.addEventListener("click", () => { if (!busy) api.giggle(); });
    new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; }).observe(mount);

    render(0);
    if (!reduced) { requestAnimationFrame(frame); idleLoop(); blinkLoop(); }
    return api;
  }

  window.createViking = createViking;
})();
