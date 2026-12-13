// Press-and-hold wrapper. Fires `onHoldStart` after ~500ms of a
// continuous pointer press, `onHoldEnd` on pointer up / cancel /
// leave. Suppresses the synthetic click after a successful hold so
// the surrounding popup backdrop does not dismiss.

import { useCallback, useRef, type ReactNode } from "react";

const HOLD_MS = 500;

type Props = {
  onHoldStart: () => void;
  onHoldEnd: () => void;
  className?: string;
  children: ReactNode;
};

export function HoldToDrillDown({
  onHoldStart,
  onHoldEnd,
  className,
  children,
}: Props) {
  const timerRef = useRef<number | null>(null);
  const firedRef = useRef(false);

  const clearTimer = () => {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLSpanElement>) => {
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* ignore — not all browsers support capture on span */
      }
      firedRef.current = false;
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        firedRef.current = true;
        onHoldStart();
      }, HOLD_MS);
    },
    [onHoldStart],
  );

  const release = useCallback(() => {
    clearTimer();
    if (firedRef.current) {
      firedRef.current = false;
      onHoldEnd();
    }
  }, [onHoldEnd]);

  const onPointerUp = useCallback(
    (e: React.PointerEvent<HTMLSpanElement>) => {
      e.stopPropagation();
      release();
    },
    [release],
  );

  const onClick = useCallback(
    (e: React.MouseEvent<HTMLSpanElement>) => {
      // Always stop propagation so the primary popup's backdrop-
      // click-to-close never fires from this target.
      e.stopPropagation();
      e.preventDefault();
    },
    [],
  );

  return (
    <span
      className={className}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={release}
      onClick={onClick}
      style={{ touchAction: "none", userSelect: "none" }}
    >
      {children}
    </span>
  );
}
