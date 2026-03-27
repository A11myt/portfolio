import { useEffect, useRef } from "react";

export default function MouseGlow() {
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;

    const handleMouseMove = (e: MouseEvent) => {
      overlay.style.background = `radial-gradient(circle 250px at ${e.clientX}px ${e.clientY}px, rgba(155, 155, 155, 0.07), transparent 100%)`;
    };

    const handleMouseLeave = () => {
      overlay.style.background = "";
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseleave", handleMouseLeave);

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
    };
  }, []);

  return (
    <div
      ref={overlayRef}
      style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 1 }}
    />
  );
}
