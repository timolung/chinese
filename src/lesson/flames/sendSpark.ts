// A spark that flies from where the finger was to the flame. Returns whether it does:
// not after an answer with the keyboard.

const DOTS = 7;
const FLIGHT_MS = 380;
const COLORS = ["fire", "fire", "fire", "beam", "star"]; // by stage

let tap = { x: 0, y: 0, at: -Infinity };
if (typeof window !== "undefined")
  window.addEventListener("pointerup", (e) => (tap = { x: e.clientX, y: e.clientY, at: performance.now() }), true);

export function sendSpark(x: number, y: number, stage: number, onArrive: () => void): boolean {
  if (performance.now() - tap.at > 1000) return false;
  const from = tap;
  // Up in a curve, faster and faster.
  const path = Array.from({ length: 13 }, (_, i) => {
    const q = (i / 12) ** 2;
    const mx = (from.x + x) / 2 + 50;
    const at = (a: number, b: number, c: number) => (1 - q) ** 2 * a + 2 * q * (1 - q) * b + q * q * c;
    return `translate(${at(from.x, mx, x)}px, ${at(from.y, Math.min(from.y, y) - 10, y)}px)`;
  });
  for (let i = 0; i < DOTS; i++) {
    const dot = document.createElement("i");
    const size = 8 - i;
    dot.style.cssText = `position:fixed;left:${-size / 2}px;top:${-size / 2}px;width:${size}px;height:${size}px;border-radius:50%;pointer-events:none;z-index:50;opacity:${1 - i / DOTS};background:var(--${COLORS[stage]}-${Math.max(2, 4 - (i >> 1))})`;
    document.body.append(dot);
    const flight = dot.animate({ transform: path }, { duration: FLIGHT_MS, delay: i * 14, fill: "both" });
    flight.onfinish = () => {
      dot.remove();
      if (i === 0) onArrive();
    };
    flight.oncancel = () => dot.remove();
  }
  return true;
}
