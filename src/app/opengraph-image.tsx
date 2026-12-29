import { ImageResponse } from "next/og";

export const alt = "QubitForge — QMS PoUW Terminal";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#FCF9FB",
          padding: "64px",
          borderTop: "8px solid #DB2777",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 12,
              background: "#DB2777",
              color: "#FFFFFF",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            Q
          </div>
          <div style={{ fontSize: 30, fontWeight: 700, color: "#18181B" }}>
            QubitForge
          </div>
          <div
            style={{
              marginLeft: "auto",
              padding: "8px 18px",
              borderRadius: 999,
              background: "#FCE7F3",
              color: "#DB2777",
              fontSize: 18,
              fontWeight: 600,
            }}
          >
            QMS Testnet · Chain 19480
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ fontSize: 64, fontWeight: 700, color: "#18181B", lineHeight: 1.08 }}>
            QMS PoUW &amp; Finality Terminal
          </div>
          <div style={{ fontSize: 26, color: "#52525B", maxWidth: 940 }}>
            Live Casimir block difficulty, EIP-4895 reward splits, safe === finalized checks,
            client-side .mtx.gz QUBO inspector, and deterministic local optimization solvers.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #EBD4E1",
            paddingTop: 24,
            fontSize: 20,
            color: "#71717A",
          }}
        >
          <span>qubitforge.vercel.app</span>
          <span>github.com/7250786402/qubitforge</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
