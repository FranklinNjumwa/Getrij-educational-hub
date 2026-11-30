import Link from "next/link";

export default function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? 44 : size === "sm" ? 32 : 36;
  const text = size === "lg" ? 22 : size === "sm" ? 16 : 18;
  return (
    <Link href="/" className="flex items-center gap-2.5 group" style={{ textDecoration: "none" }}>
      <div
        className="flex items-center justify-center font-black text-black shadow-lg transition-transform group-hover:scale-105"
        style={{
          width: box,
          height: box,
          borderRadius: 12,
          background: "linear-gradient(135deg, var(--green), var(--green-dark))",
          fontSize: box * 0.45,
        }}
      >
        G
      </div>
      <span className="font-display font-black text-white tracking-tight" style={{ fontSize: text }}>
        Getrij
      </span>
    </Link>
  );
}
