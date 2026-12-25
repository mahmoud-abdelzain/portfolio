/* Handwritten-style signature ("Mahmoud") built from smooth Catmull-Rom curves.
   Decorative only: every use is aria-hidden. Strokes carry .sig-stroke so the
   intro and hero can draw them with stroke-dashoffset. */

const STROKES = [
  // Capital M with entrance swash
  [[18, 164], [34, 112], [52, 54], [68, 40], [82, 84], [96, 136], [112, 168], [128, 152], [144, 98], [162, 48], [178, 40], [190, 84], [200, 132], [214, 160], [232, 164], [244, 148]],
  // a-h-m-o-u-d, one continuous cursive run
  [[246, 142], [258, 122], [274, 113], [284, 125], [276, 143], [260, 152], [250, 148], [262, 155], [282, 149],
   [292, 112], [300, 70], [306, 64], [310, 100], [316, 129], [330, 141], [344, 131],
   [352, 119], [360, 129], [370, 141], [382, 129], [390, 117], [398, 129], [408, 141], [420, 129],
   [428, 115], [440, 117], [444, 131], [432, 145], [418, 149], [432, 151],
   [444, 135], [450, 121], [456, 131], [464, 143], [474, 137], [482, 123],
   [492, 97], [498, 62], [506, 70], [506, 104], [500, 135], [486, 147], [476, 141]],
  // long underline swash with a small return flick
  [[96, 196], [180, 184], [280, 190], [370, 180], [440, 186], [492, 172], [512, 156]],
];

function smoothPath(points) {
  if (points.length < 2) return "";
  const p = points;
  const n = p.length;
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = p[i - 1] || p[i];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[i + 2] || p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

export function signatureSVG() {
  const paths = STROKES.map((pts) => `<path class="sig-stroke" d="${smoothPath(pts)}"/>`).join("");
  return `<svg class="sig-svg" viewBox="0 0 520 220" role="presentation" focusable="false" aria-hidden="true">${paths}</svg>`;
}
