/**
 * Three outline icons from Tabler Icons (https://tabler.io/icons, MIT licence), inlined so the pricing page
 * does not need a second icon package. Same 24px grid and 2px round stroke as lucide-react, so they sit
 * comfortably beside the lucide icons used everywhere else.
 */
type IconProps = { size?: number; className?: string };

function Svg({ size = 24, className, children }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {children}
    </svg>
  );
}

/** tabler: stairs-up */
export function StairsUpIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M22 6h-5v5h-5v5h-5v5h-5" />
      <path d="M6 10v-7" />
      <path d="M3 6l3 -3l3 3" />
    </Svg>
  );
}

/** tabler: clock-bolt */
export function ClockBoltIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M20.984 12.53a9 9 0 1 0 -7.552 8.355" />
      <path d="M12 7v5l3 3" />
      <path d="M19 16l-2 3h4l-2 3" />
    </Svg>
  );
}

/** tabler: trending-up */
export function TrendingUpIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 17l6 -6l4 4l8 -8" />
      <path d="M14 7l7 0l0 7" />
    </Svg>
  );
}
