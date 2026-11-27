export function BrandMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-[6px] bg-primary ${className}`}
    >
      <svg
        viewBox="0 0 16 16"
        className="h-3.5 w-3.5 text-primary-foreground"
        fill="none"
        aria-hidden="true"
      >
        <rect
          x="2.5"
          y="3.5"
          width="11"
          height="9"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <line
          x1="2.5"
          y1="6.5"
          x2="13.5"
          y2="6.5"
          stroke="currentColor"
          strokeWidth="1.25"
        />
      </svg>
    </span>
  );
}
