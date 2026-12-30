// How a town is laid out: where its five buildings stand, and the road past them. Every road comes in
// and goes out down the middle, so any two towns join. Each can also be mirrored (route.ts).

export const WIDTH = 360;
export const HEIGHT = 468;
export type Point = readonly [number, number];
type Layout = {
  buildings: Point[]; // the middle of each one's base, in the order of the parts
  road: Point[]; // what it bends through
  trees: Point[];
  pond: Point;
};

export const LAYOUTS: Layout[] = [
  // Winds down between them.
  {
    buildings: [[84, 168], [276, 228], [84, 282], [276, 348], [84, 424]],
    road: [[222, 172], [146, 232], [194, 294], [160, 348], [210, 408]],
    trees: [[346, 170], [14, 238], [346, 268], [14, 340], [346, 420], [318, 446]],
    pond: [276, 412],
  },
  // Two and two along a street, the last one across its end.
  {
    buildings: [[80, 172], [280, 184], [80, 282], [280, 298], [112, 424]],
    road: [[182, 180], [176, 290], [232, 360], [234, 410]],
    trees: [[16, 224], [344, 236], [14, 346], [346, 356], [330, 440]],
    pond: [300, 392],
  },
  // Around one side of the first two, then around the other side of the rest.
  {
    buildings: [[122, 164], [76, 249], [224, 316], [134, 388], [282, 428]],
    road: [[258, 142], [298, 188], [212, 226], [92, 296], [42, 350], [54, 404], [122, 434]],
    trees: [[20, 170], [342, 160], [344, 254], [332, 306], [14, 300], [16, 446]],
    pond: [312, 268],
  },
  // A wide bend along the edge, with all of them on the inside.
  {
    buildings: [[266, 164], [156, 226], [284, 262], [160, 332], [280, 408]],
    road: [[116, 146], [58, 204], [44, 280], [62, 358], [122, 414]],
    trees: [[22, 168], [346, 196], [14, 236], [346, 318], [16, 396], [40, 440]],
    pond: [48, 126],
  },
];

const START: Point[] = [[180, -14], [180, 96]];
const END: Point[] = [[180, HEIGHT - 12], [180, HEIGHT + 1]];

// The road as smooth curves through its points.
export function roadOf(layout: number): { from: Point; c1: Point; c2: Point; to: Point }[] {
  const p = [...START, ...LAYOUTS[layout].road, ...END];
  const straight = (i: number) => i <= 1 || i >= p.length - 2;
  // Which way it goes at a point: straight down at both ends.
  const way = (i: number): Point => {
    const [a, b] = [p[Math.max(0, i - 1)], p[Math.min(p.length - 1, i + 1)]];
    return straight(i) ? [0, 1] : unit([b[0] - a[0], b[1] - a[1]]);
  };
  return p.slice(1).map((to, i) => {
    const from = p[i];
    const far = Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.38;
    const [a, b] = [way(i), way(i + 1)];
    return { from, to, c1: [from[0] + a[0] * far, from[1] + a[1] * far], c2: [to[0] - b[0] * far, to[1] - b[1] * far] };
  });
}
const unit = ([x, y]: Point): Point => [x / Math.hypot(x, y), y / Math.hypot(x, y)];

// Points along the road, close together.
export const alongRoad = (layout: number): Point[] =>
  roadOf(layout).flatMap(({ from, c1, c2, to }) =>
    Array.from({ length: 20 }, (_, i) => {
      const t = i / 20;
      const at = (k: 0 | 1) =>
        (1 - t) ** 3 * from[k] + 3 * (1 - t) ** 2 * t * c1[k] + 3 * (1 - t) * t ** 2 * c2[k] + t ** 3 * to[k];
      return [at(0), at(1)] as const;
    }),
  );
