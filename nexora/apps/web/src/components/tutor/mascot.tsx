import Image from "next/image";

/**
 * Tessa's illustration, used on the tutor welcome screen and in voice mode.
 * Decorative for screen readers when a text label is already adjacent.
 */
export function TutorMascot({ size = 140, className = "", label = "Tessa, your AI tutor" }: { size?: number; className?: string; label?: string }) {
  return (
    <span className={`relative inline-grid place-items-center ${className}`}>
      <span aria-hidden className="absolute inset-x-6 bottom-2 h-4 rounded-full bg-brand-500/25 blur-lg" />
      <Image
        src="/images/tutor-tessa.jpg"
        alt={label}
        width={size}
        height={size}
        priority
        className="relative rounded-[28px] shadow-soft ring-1 ring-black/5 dark:ring-white/10"
        style={{ width: size, height: size }}
      />
    </span>
  );
}
