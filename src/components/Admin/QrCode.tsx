import { useMemo } from "react";
import { encodeQr, qrPath } from "@/src/lib/qrCode";

const QUIET_ZONE = 4;

/**
 * Renders `value` as a QR code (inline SVG, no script, no external service).
 * Colours are fixed black on white on purpose: scanners need the contrast
 * and the quiet zone regardless of the site theme.
 */
export default function QrCode({
  value,
  label,
  size = 200,
}: {
  value: string;
  label: string;
  size?: number;
}) {
  const matrix = useMemo(() => encodeQr(value, "M"), [value]);
  const side = matrix.size + QUIET_ZONE * 2;
  return (
    <svg
      role="img"
      aria-label={label}
      data-testid="qr-code"
      data-modules={matrix.size}
      width={size}
      height={size}
      viewBox={`${-QUIET_ZONE} ${-QUIET_ZONE} ${side} ${side}`}
      shapeRendering="crispEdges"
      className="rounded"
    >
      <rect x={-QUIET_ZONE} y={-QUIET_ZONE} width={side} height={side} fill="#fff" />
      <path d={qrPath(matrix)} fill="#000" />
    </svg>
  );
}
