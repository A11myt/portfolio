import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import { encodeQr, penaltyScore, qrPath, type QrErrorCorrection, type QrMatrix } from "@/src/lib/qrCode";
import { otpauthUri } from "@/src/lib/totp";

/** Renders the matrix like a screen would (4-module quiet zone) and decodes it. */
function decode(matrix: QrMatrix, scale = 3): string | null {
  const quiet = 4;
  const side = (matrix.size + quiet * 2) * scale;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < matrix.size; y++) {
    for (let x = 0; x < matrix.size; x++) {
      if (!matrix.modules[y][x]) continue;
      for (let py = 0; py < scale; py++) {
        for (let px = 0; px < scale; px++) {
          const offset = (((y + quiet) * scale + py) * side + (x + quiet) * scale + px) * 4;
          pixels.fill(0, offset, offset + 3);
        }
      }
    }
  }
  return jsQR(pixels, side, side, { inversionAttempts: "dontInvert" })?.data ?? null;
}

describe("encodeQr", () => {
  it("encodes a short text as version 1 (21 x 21)", () => {
    const qr = encodeQr("Hello");
    expect(qr.version).toBe(1);
    expect(qr.size).toBe(21);
    expect(decode(qr)).toBe("Hello");
  });

  it("produces an otpauth link that a QR reader decodes back exactly", () => {
    const uri = otpauthUri("JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP", "admin", "Jason Johnson Portfolio");
    const qr = encodeQr(uri);
    expect(decode(qr)).toBe(uri);
  });

  it("round-trips UTF-8 text", () => {
    const text = "Grüße aus Köln – ✓";
    expect(decode(encodeQr(text))).toBe(text);
  });

  it.each(["L", "M", "Q", "H"] as QrErrorCorrection[])(
    "decodes across versions at level %s",
    (level) => {
      const seen = new Set<number>();
      for (const length of [1, 17, 40, 90, 150, 230, 320, 480, 700, 1000, 1400]) {
        const text = Array.from({ length }, (_, i) => String.fromCharCode(33 + ((i * 7) % 90))).join("");
        let qr: QrMatrix;
        try {
          qr = encodeQr(text, level);
        } catch {
          continue; // too long for this level
        }
        seen.add(qr.version);
        expect(qr.size).toBe(qr.version * 4 + 17);
        expect(decode(qr, 2), `length ${length}, version ${qr.version}`).toBe(text);
      }
      expect(seen.size).toBeGreaterThanOrEqual(8);
    },
  );

  it("picks a larger version for more data and for stronger error correction", () => {
    const text = "x".repeat(100);
    expect(encodeQr(text, "H").version).toBeGreaterThan(encodeQr(text, "L").version);
    expect(encodeQr("x".repeat(200)).version).toBeGreaterThan(encodeQr(text).version);
  });

  it("refuses text that doesn't fit into version 40", () => {
    expect(() => encodeQr("x".repeat(3000))).toThrow(RangeError);
  });

  it("is deterministic", () => {
    expect(encodeQr("otpauth://totp/x").modules).toEqual(encodeQr("otpauth://totp/x").modules);
  });
});

describe("penaltyScore", () => {
  it("penalises an all-light matrix far more than a real code", () => {
    const qr = encodeQr("Hello");
    const blank = qr.modules.map((row) => row.map(() => false));
    expect(penaltyScore(blank)).toBeGreaterThan(penaltyScore(qr.modules));
  });
});

describe("qrPath", () => {
  it("merges horizontal runs into one rectangle", () => {
    const path = qrPath({ size: 3, version: 1, modules: [
      [true, true, false],
      [false, false, false],
      [false, true, true],
    ] });
    expect(path).toBe("M0 0h2v1h-2zM1 2h2v1h-2z");
  });
});
