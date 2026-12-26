// The device is set to reduce motion.
export const lessMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;
