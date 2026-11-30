type ModyIconProps = { className?: string };

export function ModyIcon({ className = "h-5 w-5" }: ModyIconProps) {
  return (
    <img
      src="/mody-icon.webp"
      alt=""
      aria-hidden="true"
      width={256}
      height={256}
      decoding="async"
      loading="eager"
      draggable={false}
      className={`select-none object-contain ${className}`}
    />
  );
}
