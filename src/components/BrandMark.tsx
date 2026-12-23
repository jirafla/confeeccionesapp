export default function BrandMark({
  size = "sm",
  tone = "blue",
  className = "",
}: {
  size?: "sm" | "md" | "lg" | "xl";
  tone?: "blue" | "indigo";
  className?: string;
}) {
  const sizeCls =
    size === "xl"
      ? "w-12 h-12 rounded-2xl"
      : size === "lg"
      ? "w-11 h-11 rounded-2xl"
      : size === "md"
      ? "w-9 h-9 rounded-xl"
      : "w-8 h-8 rounded-xl";

  const svgSizeCls =
    size === "xl"
      ? "w-6 h-6"
      : size === "lg"
      ? "w-6 h-6"
      : size === "md"
      ? "w-5 h-5"
      : "w-[18px] h-[18px]";

  const toneCls =
    tone === "indigo"
      ? "bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 shadow-sm shadow-indigo-600/25"
      : "bg-gradient-to-br from-blue-600 via-blue-600 to-indigo-600 shadow-sm shadow-blue-600/25";

  return (
    <div
      className={`${sizeCls} ${toneCls} inline-flex items-center justify-center text-white ring-1 ring-inset ring-white/20 shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={svgSizeCls}
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M17.2 7.6A7 7 0 1 0 17.2 16.4"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M11.5 14.5L18.5 7.5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeDasharray="1.8 2.6"
          opacity="0.92"
        />
        <circle cx="19" cy="7" r="1.35" fill="currentColor" />
      </svg>
    </div>
  );
}
