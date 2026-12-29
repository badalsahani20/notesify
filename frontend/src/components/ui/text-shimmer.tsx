import { cn } from "@/lib/utils";

export type TextShimmerProps = {
  as?: string;
  duration?: number;
  spread?: number;
  children: React.ReactNode;
} & React.HTMLAttributes<HTMLElement>;

export function TextShimmer({
  as = "span",
  className,
  duration = 2.5,
  spread = 20,
  children,
  style,
  ...props
}: TextShimmerProps) {
  const dynamicSpread = Math.min(Math.max(spread, 5), 45);
  const Component = as as React.ElementType;

  return (
    <Component
      className={cn(
        "inline-block [background-size:200%_auto] bg-clip-text font-medium text-transparent",
        "animate-[shimmer_2.5s_infinite_linear]",
        className
      )}
      style={{
        backgroundImage: `linear-gradient(to right, color-mix(in srgb, var(--text-strong) 55%, transparent) ${50 - dynamicSpread}%, var(--text-strong) 50%, color-mix(in srgb, var(--text-strong) 55%, transparent) ${50 + dynamicSpread}%)`,
        backgroundSize: "200% auto",
        animationDuration: `${duration}s`,
        ...style,
      }}
      {...props}
    >
      {children}
    </Component>
  );
}
