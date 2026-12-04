import Link from "next/link";

export function GunadarmaEmblem({
  size = 40,
  onDark: _onDark = false,
  className = "",
}: {
  size?: number;
  onDark?: boolean;
  className?: string;
}) {
  return (
    <img
      src="/logo-gunadarma.png"
      alt="Logo Universitas Gunadarma"
      width={size}
      height={size}
      className={`shrink-0 select-none object-contain ${className}`.trim()}
    />
  );
}

export function Logo({
  href = "/",
  subtitle = "SISTEM INFORMASI MAGANG",
  light = false,
  size = "md",
}: {
  href?: string;
  subtitle?: string;
  light?: boolean;
  size?: "sm" | "md";
}) {
  const isSm = size === "sm";
  return (
    <Link href={href} className="flex items-center gap-2.5 sm:gap-3">
      <GunadarmaEmblem
        size={isSm ? 36 : 44}
        onDark={light}
        className={isSm ? "h-8 w-8 sm:h-9 sm:w-9" : "h-10 w-10 sm:h-11 sm:w-11"}
      />
      <div>
        <p
          className={`font-editorial font-semibold leading-tight tracking-tight ${
            isSm ? "text-base" : "text-xl"
          } ${light ? "text-white" : "text-brand"}`}
        >
          SiMagang.
        </p>
        <p
          className={`font-medium ${
            isSm
              ? "text-[10px] tracking-[0.06em]"
              : "text-[11px] tracking-[0.06em]"
          } ${light ? "text-white/75" : "text-ink-muted"}`}
        >
          {subtitle}
        </p>
      </div>
    </Link>
  );
}
