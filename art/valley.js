// Cached surface panorama. Work in a 360-unit-high space so trees, the sun and
// aerial detail keep their shape from portrait up to very wide screens.
(() => {
  'use strict';

  window.drawValley = function drawValley(ctx, w, h, seed = 0) {
    if (!(w > 0 && h > 0)) return;
    const H = 360, W = H * w / h;
    const sx = W * .656, sy = 154;
    const size = Math.min(1, Math.max(.69, W / 850));
    let state = (seed >>> 0) ^ 0x7d91ca23;
    function roll() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    }
    const range = (a, b) => a + (b - a) * roll();
    const mix = (a, b, t) => a + (b - a) * t;
    const grad = (y1, y2, stops) => {
      const g = ctx.createLinearGradient(0, y1, 0, y2);
      for (const [t, c] of stops) g.addColorStop(t, c);
      return g;
    };
    function polygon(points, color) {
      ctx.beginPath();
      for (const [x, y] of points) ctx.lineTo(x, y);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    function wash(color) {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, W, H);
    }
    function disc(x, y, r, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    function glow(x, y, r, stops) {
      const radial = ctx.createRadialGradient(x, y, 0, x, y, r);
      for (const [t, c] of stops) radial.addColorStop(t, c);
      disc(x, y, r, radial);
    }
    // Break the contour on a few progressively finer scales. X stays ordered
    // so the same contour can be used to root the trees on the hillside.
    function contour(points, roughness, step = 3) {
      const out = [points[0]];
      function join(a, b) {
        const dx = Math.abs(b[0] - a[0]);
        if (dx <= step) {
          out.push(b);
          return;
        }
        const t = range(.38, .62);
        const m = [mix(a[0], b[0], t), mix(a[1], b[1], t) +
          range(-1, 1) * roughness * Math.pow(dx, .64)];
        join(a, m);
        join(m, b);
      }
      for (let i = 1; i < points.length; i++) join(points[i - 1], points[i]);
      return out;
    }
    function skyline(points, roughness, color, step) {
      const line = contour(points.map(([x, y]) => [x * W, y]), roughness, step);
      polygon([...line, [W, H], [0, H]], color);
      return line;
    }
    ctx.save();
    ctx.scale(h / H, h / H);
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    wash(grad(0, 255, [[0, '#214765'], [.3, '#69949f'], [.56, '#e8a07b'],
      [.81, '#ffcf83'], [1, '#ffecb6']]));
    glow(sx, sy, 380 * size, [[0, '#ffd775'], [.28, '#ffb369cb'],
      [.65, '#ffac705a'], [1, '#ffc99900']]);

    // Thin lenticular clouds. The irregular, shaded tops are offset from a
    // narrow sunlit lower rim, with smaller trailing wisps along the same wind.
    function cloud(x, y, length, height, face, rim) {
      const top = contour([[0, .2], [.17, range(.2, .8)], [.27, range(.25, .6)],
        [range(.35, .50), .96], [.54, range(.3, .88)], [.58, .62],
        [.68, range(.27, 1)], [.75, .41], [1, 0]]
        .map(([u, v]) => [x + u * length, y - v * height]), .19, 3.5);
      polygon([...top, [x + length * .35, y + height * .08]], face);
      polygon([[x - .1 * length, y], [x + .42 * length, y - height * .11],
        [x + 1.1 * length, y], [x + .35 * length, y + 1.1]], rim);
      for (let j = 0; j < 5; j++) {
        const tx = x + length * range(-.28, 1.13), ty = y + range(-6, 8);
        const tw = length * range(.09, .4);
        polygon([[tx, ty], [tx + tw * .28, ty - range(.3, 1.6)],
          [tx + tw, ty]], j % 2 ? face : rim);
      }
    }
    for (let i = 0; i < W / 72; i++) {
      const y = range(16, 171);
      const thin = y > 114;
      cloud(range(-130, W), y, range(55, 240) * size,
        range(4, thin ? 9 : 18), thin ? '#fbac78a6' : '#ffc6994c',
        thin ? '#ffe4a0bf' : '#ffcc9a91');
    }
    cloud(sx - 250 * size, 103, 167 * size, 12, '#ffc89394', '#ffe1a5b0');
    glow(sx, sy, 124 * size, [[0, '#fffac6'], [.29, '#ffec87ce'],
      [.57, '#ffbe703f'], [1, '#ffce8200']]);

    skyline([[0, 147], [.25, 120], [.43, 149], [.51, 165], [.545, 154],
      [.60, 184], [.64, 190], [.68, 187], [.72, 179], [.762, 151], [.8, 159],
      [.92, 113], [1, 150]], .56, grad(113, 227, [[0, '#8e7884'], [1, '#ffb373']]));
    skyline([[0, 174], [.36, 155], [.467, 179], [.515, 166], [.607, 201],
      [.67, 210], [.748, 184], [.84, 175], [1, 149]], .55,
      grad(130, 254, [[0, '#615673'], [1, '#e7956c']]));

    // Each peak has a hand-shaped spine and a set of smaller ribs. Local +x
    // always points towards the sun. Snow accumulates on the lit shelves and
    // runs down the sides of the dark outcrops.
    function peak(x, y, width, height, distant) {
      // In portrait, let the two tall peaks spill offscreen instead of
      // squeezing the rock into spires. Keep the notch in front of the sun.
      if (!distant && W < 735) {
        const crop = (735 - W) / 735;
        width *= 1 + .83 * crop;
        x += (x < sx ? -.1 : .091) * W * crop;
        y += 42 * crop;
        height -= 34 * crop;
      }
      ctx.save();
      ctx.translate(x, y);
      ctx.scale((x < sx ? 1 : -1) * width / 220, height / 200);
      ctx.transform(1, 0, distant ? range(-.36, .14) : range(-.2, .21), 1, 0, 0);
      const ridge = contour([[-267, 155], [-177, 96], [-158, 85], [-131, 56],
        [-122, 59], [-110, 53], [-98, 56], [-83, 39], [-68, 37],
        [-43, 13], [-34, 20], [-17, 7], [0, 0], [17, 20], [25, 21],
        [27, 31], [61, 58], [71, 51], [82, 59], [90, 60], [131, 101],
        [152, 108], [163, 121], [170, 118], [188, 135], [217, 153], [262, 197]], .64, 1.9);
      polygon([...ridge, [270, 284], [-270, 284]], grad(0, 200,
        [[0, distant ? '#535771' : '#354660'], [.55, distant ? '#746377' : '#48607a'],
          [1, distant ? '#c18277' : '#9d7073']]));
      ctx.clip();
      const dawn = distant ? '#f3a277' : '#e98f62';
      const snow = distant ? '#ffc888' : '#ffcf97';
      const shade = distant ? '#a59099' : '#91a5b3';
      const crags = distant ? '#41436080' : '#172f4a8f';
      const light = grad(0, 164, [[0, dawn], [.37, distant ? '#c7806d' : '#ac7065'],
        [1, '#7059736b']]);
      const ribs = [[-131, 55, 26, 50], [-83, 38, 36, 44],
        [-43, 12, 15, 41], [0, -4, range(69, 130), range(90, 162)],
        [71, 49, 79, 82], [170, 117, 54, 51]];
      for (const [a, b, length, depth] of ribs) {
        polygon([[a, b], [a + length, b + depth], [a + length * .48, b + depth * .78],
          [a + length * .68, b + depth], [a + length * .24, b + depth * .55],
          [a + length * .36, b + depth * .78], [a - 3, b + depth * .44],
          [a - 5, b + depth * .57], [a - 10, b + depth * .34], [a - 4, b + depth * .23]],
          light);
        polygon([[a, b], [a - 5, b + depth * .21], [a - 15, b + depth * .45],
          [a - 11, b + depth * .4], [a - 47, b + depth * .81],
          [a - 26, b + depth * .44], [a - 35, b + depth * .49]], crags);
      }
      for (let i = 1; i < ridge.length - 4; i += 2) {
        const [u, v] = ridge[i];
        const lit = u > 0 && (u < 53 || u > 70);
        const dir = lit ? 1 : -1;
        const band = Math.max(0, 1 - v / 115);
        const length = range(12, 63) * band;
        const drift = length * range(.12, lit ? .68 : .91) * dir;
        for (let j = 0; j < 2; j++) {
          const X = u + dir * range(-17, 7), Y = v + range(14, 79);
          const length = range(18, 71);
          const span = length * range(.37, .88) * dir;
          polygon([[X, Y], [X + span * .48, Y + length * .35],
            [X + span * .49, Y + length * .53], [X + span, Y + length],
            [X + span * .42, Y + length * .58], [X + span * .31, Y + length * .39]],
            roll() < .54 ? '#93afc21d' : '#18243c37');
        }
        if (band <= 0) continue;
        polygon([[u, v - 1], ridge[i + 2], ridge[i + 4],
          [u + drift * .52 + 6, v + length * .39],
          [u + drift + 4, v + length], [u + drift * .38, v + length * .48]],
          lit ? snow : shade);
        if (roll() < .7) {
          polygon([[u + 1, v + length * .38], [u + drift * .75 + 2, v + length],
            [u + drift * 1.25, v + length * 1.25], [u + drift * .46, v + length * .67]],
            lit ? dawn : '#7189a2c2');
        }
        if ((u < -20 && roll() < .12) || lit) {
          const spark = length * range(.2, .6);
          polygon([[u, v], ridge[i + 2], [u + spark * .14, v + spark * .3],
            [u + spark * .29, v + spark], [u + spark * .05, v + spark * .6]],
            lit ? '#fff1be' : '#ffba7d');
        }
      }
      ctx.restore();
    }
    const span = Math.min(W, 1660);
    // At panoramic aspect ratios the extra ranges extend beyond the main group.
    for (const side of [-1, 1]) {
      for (let x = sx + side * .164 * span; x > -235 && x < W + 235; x += side * 319) {
        peak(x, range(117, 153), Math.min(.13 * W, range(123, 197)), range(130, 172), true);
      }
    }
    peak(.388 * W, 97, Math.min(218, .171 * W), 151, true);
    peak(.084 * W, 94, Math.min(238, .236 * W), 198, true);
    peak(.839 * W, 128, Math.min(162, .127 * W), 142, true);
    wash(grad(62, 217, [[0, '#ffb88314'], [1, '#ffaf8a52']]));
    peak(.252 * W, 53, Math.min(339, .237 * W), 236, false);
    peak(.911 * W, 73, Math.min(305, .211 * W), 205, false);
    glow(sx, sy, 270 * size, [[0, '#ffc86da4'], [.45, '#ffc06f62'], [1, '#ffac6500']]);
    wash(grad(133, 260, [[0, '#ffba8000'], [.83, '#ffbd825c'], [1, '#ffc47220']]));
    skyline([[0, 161], [.103, 145], [.18, 169], [.25, 184], [.287, 175],
      [.41, 195], [.54, 229], [.61, 239], [.76, 195], [.805, 182],
      [.92, 152], [1, 144]], .54,
      grad(142, 257, [[0, '#314565'], [.48, '#53657b'], [1, '#cc9180']]));
    glow(sx, sy + 47, 236 * size, [[0, '#ffc6749a'], [1, '#ffb98000']]);
    glow(sx, sy, 86 * size, [[0, '#fff9cb'], [.33, '#ffeb91af'], [1, '#ffd57300']]);
    disc(sx, sy, 30 * size, '#fff9d1');
    cloud(sx - size * 9, sy + size * 14, size * 134, 5, '#ffc576bd', '#ffecabf5');
    cloud(sx - size * 118, sy + size * 25, size * 136, 4, '#ffd077ed', '#ffe9a8');

    function pine(x, y, height, spread) {
      const slim = height < 14;
      const tiers = slim ? 1 : Math.min(22, Math.ceil(height * .22));
      const base = y + 3;
      const lean = range(-.04, .04);
      const center = k => x + lean * height * (1 - k);
      const ty = y - height;
      const boughs = [];
      for (const d of [1, -1]) {
        const side = [];
        for (let i = 1; i <= tiers; i++) {
          const f = i / tiers;
          const wing = spread * height * (.08 + .9 * f) * range(.65, 1.15) * d;
          const by = ty + height * f - (slim ? -2 : height * .08);
          side.push([center(f) + wing, by + range(0, .05) * height]);
          if (height > 30) {
            side.push([center(f) + wing * .61, by - .019 * height],
              [center(f) + wing * .8, by + .029 * height]);
          }
          side.push([center(f) + wing * .4, by - .018 * height]);
        }
        side.push([x + height * .012 * d, base]);
        boughs.push(...(d > 0 ? side : side.reverse()));
      }
      ctx.moveTo(center(0), ty);
      for (const [bx, by] of boughs) ctx.lineTo(bx, by);
      ctx.closePath();
    }
    function forest(points, roughness, top, bottom, height, density) {
      const color = grad(143, H, [[0, top], [.94, bottom]]);
      const edge = skyline(points, roughness, color);
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 1; i < edge.length; i++) {
        const [a, b] = edge[i - 1], [c, d] = edge[i];
        if (roll() > density) continue;
        const n = Math.ceil(density);
        for (let j = 0; j < n; j++) {
          const t = j / n;
          const x = mix(a, c, t);
          const layer = .52 + Math.abs(x / W - .56);
          pine(x, mix(b, d, t), height * range(.38, 1.22) * layer, range(.13, .26));
        }
      }
      ctx.fill();
    }
    forest([[0, 172], [.1, 169], [.24, 203], [.35, 213], [.5, 245],
      [.586, 260], [.71, 224], [.83, 212], [.92, 167], [1, 175]],
    .34, '#213a52', '#7b8885', 8, 1.2);
    wash(grad(205, 279, [[0, '#ffca8300'], [1, '#ffbe7843']]));
    forest([[0, 197], [.13, 207], [.26, 248], [.39, 263], [.58, 282],
      [.726, 261], [.828, 229], [.938, 205], [1, 186]],
    .34, '#123148', '#456472', 21, .97);
    wash(grad(229, 304, [[0, '#a5bfa800'], [1, '#c7bf9c40']]));
    forest([[0, 222], [.084, 242], [.12, 261], [.26, 279], [.34, 298],
      [.55, 329], [.742, 283], [.839, 278], [.97, 234], [1, 235]],
    .34, '#102636', '#1d4251', 42, .48);
    forest([[0, 295], [.13, 309], [.31, 347], [.492, 362],
      [.69, 348], [.832, 316], [1, 274]], .23, '#0f2534', '#0b202e', 64, .22);
    ctx.fillStyle = '#091b25';
    ctx.beginPath();
    for (const [x, y, length] of [[.013, 331, 168], [.041, 335, 98], [.107, 357, 151],
      [.128, 367, 111], [.17, 377, 92], [.822, 372, 96], [.87, 361, 111],
      [.921, 347, 165], [.94, 346, 103], [.984, 350, 147]]) {
      pine(x * W, y, length * size, range(.14, .21));
    }
    ctx.fill();

    for (const [dx, dy, s] of [[-1, 2, 1.2], [12, -9, 1], [31, -15, .81],
      [18, 6, .7], [-11, -7, .61]]) {
      ctx.save();
      ctx.translate(.519 * W + dx * size, 101 + dy * size);
      ctx.scale(s * size, s * size);
      ctx.rotate(range(-.35, .29));
      ctx.fillStyle = '#273444ed';
      ctx.beginPath();
      ctx.moveTo(-7, -3);
      ctx.quadraticCurveTo(-3, -3.1, 0, -.2);
      ctx.quadraticCurveTo(3, -2.7, 7, -2.7);
      ctx.quadraticCurveTo(4, -2.2, 0, 1.5);
      ctx.quadraticCurveTo(-4, -2.5, -7, -3);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };
})();
