import { describe, expect, it } from "vitest";
import { parseMatrixMarketText, SAMPLE_QUBO_MTX } from "@/lib/qubo/mtxParser";

describe("Matrix Market QUBO parser", () => {
  it("parses symmetric coordinate sample matrix accurately", () => {
    const res = parseMatrixMarketText(SAMPLE_QUBO_MTX, 12);
    expect(res.format).toBe("coordinate");
    expect(res.field).toBe("real");
    expect(res.symmetry).toBe("symmetric");
    expect(res.rows).toBe(12);
    expect(res.cols).toBe(12);
    expect(res.parsedEntries).toBe(31);
    expect(res.diagonalCount).toBe(12);
    expect(res.offDiagonalCount).toBe(19);
    expect(res.densityPct).toBeGreaterThan(30);
    expect(res.densityPct).toBeLessThan(40);
    expect(res.topDiagonal).toHaveLength(8);
    expect(res.topCouplings).toHaveLength(8);
    expect(res.histogram).toHaveLength(8);
  });

  it("throws clear error on malformed file without Matrix Market size header", () => {
    expect(() => parseMatrixMarketText("% only comments\n")).toThrow(
      /No valid Matrix Market header/i
    );
  });
});
