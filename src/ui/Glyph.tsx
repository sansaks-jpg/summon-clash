// Simbol antarmuka standar (SVG) yang bentuknya sudah akrab bagi pengguna.
export type GlyphName = "left" | "right" | "pause" | "close" | "gear" | "help" | "home";

const PATHS: Record<GlyphName, string> = {
  left: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  pause: "M8 5v14M16 5v14",
  close: "M6 6l12 12M18 6L6 18",
  help: "M8.5 9a3.5 3.500 0 1 1 5.2 3c-1.2.7-1.7 1.4-1.7 2.8M12 19.2v.1",
  home: "M3.5 11.5L12 4l8.5 7.500M6 10v10h4.500v-5.500h3V20H18V10",
  gear: "M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM10.300 3h3.400l.5 2.400 1.700.7 2.100-1.300 2.400 2.400-1.300 2.100.7 1.700 2.200.5v3.400l-2.200.5-.7 1.700 1.300 2.100-2.400 2.400-2.100-1.300-1.700.7-.5 2.200h-3.400l-.5-2.200-1.700-.7-2.100 1.3L3.600 17.200l1.300-2.100-.7-1.700-2.200-.5V9.500L4.200 9l.7-1.700-1.300-2.100L6 2.800l2.100 1.300 1.700-.7z",
};

export function Glyph({ name, size = 20, className = "" }: { name: GlyphName; size?: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className={`inline-block shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={name === "gear" ? 2 : 3} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
