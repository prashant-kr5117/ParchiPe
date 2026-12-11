export function Logo({ light = false, size = 32 }: { light?: boolean; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5 font-bold tracking-tight" style={{ fontSize: size * 0.62 }}>
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#1f8f99" />
        {/* a torn parchi slip with two written lines and a tick */}
        <path d="M9 6h14v17l-2 2-2-2-2 2-2-2-2 2-2-2-2 2z" fill="#fbf6e9" />
        <path d="M12 11h8M12 15h5" stroke="#13233f" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M17.5 19.5l2 2 4-4.5" stroke="#1f8f99" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={light ? "text-white" : "text-navy"}>
        Parchi<span className="text-teal">Pe</span>
      </span>
    </span>
  );
}
