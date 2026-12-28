const HEIGHT = [0, 15, 19, 24, 30, 37];

export function Flame({ level }: { level: number }) {
  const height = HEIGHT[level];
  return (
    <svg
      role="img"
      aria-label={`Fire level ${level} of 5`}
      className="lesson-flame absolute -bottom-[3px] right-0 translate-x-1/2 overflow-visible"
      width={height * 0.76}
      height={height}
      viewBox="0 0 24 32"
    >
      <path d="M12 0C13 8 22 11 22 21a10 10 0 0 1-20 0C2 15 6 13 7 8c2 2 3 4 3 7 2-3 3-9 2-15Z" fill="var(--mark)" />
      <path d="M12.500 13c.5 4 5 5.500 5 10.500a5.500 5.500 0 0 1-11 0c0-3 2-4.500 2.500-6.500 1 1 1.500 2 1.500 3.500 1.500-2 2.200-4.500 2-7.500Z" fill="var(--mark-soft)" />
    </svg>
  );
}
