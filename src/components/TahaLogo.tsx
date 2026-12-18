interface TahaLogoProps {
  className?: string;
}

export function TahaLogo({ className = "w-7 h-7" }: TahaLogoProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="tahaGrad" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6D28D9" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="32"
        height="32"
        rx="9"
        className="fill-[#0D1528] dark:fill-[#131C33] stroke-violet-500/30"
        strokeWidth="1.25"
      />
      <path
        d="M10.5 12.5H25.5M18 12.5V25"
        stroke="url(#tahaGrad)"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M12.5 21.5L18 16L23.5 21.5"
        stroke="#E2E8F0"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.9"
      />
    </svg>
  );
}
