import { BrandMark } from "./brand-mark";

export const OG_SIZE = { width: 1200, height: 630 };

interface OgCardProps {
  eyebrow: string;
  title: string;
  /** e.g. funder / host */
  subtitle?: string;
  /** e.g. "Deadline: 12 March 2026" */
  footnote?: string;
}

/** 1200x630 social card in brand v3 (plum, orange accent). Rendered by next/og, so only flexbox layout and inline styles. */
export function OgCard({ eyebrow, title, subtitle, footnote }: OgCardProps) {
  const shown = title.length > 140 ? `${title.slice(0, 137).trimEnd()}…` : title;
  const fontSize = title.length > 90 ? 52 : title.length > 55 ? 62 : 74;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#3A0B3D",
        padding: "64px 72px",
        borderLeft: "20px solid #FF6600",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <BrandMark size={64} />
        <div style={{ display: "flex", fontSize: 34, fontWeight: 700, color: "#FFFFFF" }}>ScolarNav</div>
        <div style={{ display: "flex", marginLeft: "auto", fontSize: 24, letterSpacing: 3, textTransform: "uppercase", color: "#E9D9EE" }}>
          {eyebrow}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", fontSize, fontWeight: 700, lineHeight: 1.08, color: "#FFFFFF" }}>{shown}</div>
        {subtitle ? <div style={{ display: "flex", fontSize: 36, color: "#E9D9EE" }}>{subtitle}</div> : null}
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 28 }}>
        <div style={{ display: "flex", color: "#FF6600", fontWeight: 700 }}>{footnote ?? ""}</div>
        <div style={{ display: "flex", color: "#E9D9EE" }}>www.scolarnav.com</div>
      </div>
    </div>
  );
}
