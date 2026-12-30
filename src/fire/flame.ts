// The flame at the end of the bar, as points, so that it can bend like one.

type Points = [number, number][]; // of its height: across from the middle, and up

let shape: { outer: Points; core: Points } | null = null;

function pointsOf(d: string): Points {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  const length = path.getTotalLength();
  return Array.from({ length: 72 }, (_, i) => {
    const { x, y } = path.getPointAtLength((length * i) / 72);
    return [(x - 12) / 32, (31 - y) / 32];
  });
}

const shapes = () =>
  (shape ??= {
    outer: pointsOf("M12 0C13 8 22 11 22 21a10 10 0 0 1-20 0C2 15 6 13 7 8c2 2 3 4 3 7 2-3 3-9 2-15Z"),
    core: pointsOf("M12.500 13c.5 4 5 5.500 5 10.500a5.500 5.500 0 0 1-11 0c0-3 2-4.500 2.500-6.500 1 1 1.500 2 1.500 3.500 1.500-2 2.200-4.500 2-7.500Z"),
  });

// Waves climb it: the foot stands still, the tip swings and stretches the most.
export function flamePath(part: "outer" | "core", x: number, y: number, height: number, t: number, wild: number): Path2D {
  const path = new Path2D();
  const o = part === "core" ? 2 : 0;
  const stretch = (0.07 * Math.sin(t * 6.3 + o) + 0.05 * Math.sin(t * 10.7 + o * 2)) * wild;
  shapes()[part].forEach(([across, up], i) => {
    const k = Math.max(0, up);
    const sway = k * k * wild * (0.15 * Math.sin(t * 5.2 - up * 4.2 + o) + 0.07 * Math.sin(t * 11.3 - up * 8 + o * 3));
    const px = x + height * (across * (1 + 0.06 * wild * Math.sin(t * 7.9 - up * 5 + o)) + sway);
    const py = y - height * up * (1 + stretch * k * 1.4);
    if (i) path.lineTo(px, py);
    else path.moveTo(px, py);
  });
  path.closePath();
  return path;
}
