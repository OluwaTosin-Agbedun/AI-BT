import Image from "next/image";

// The logo artwork is a raster export on an opaque white ground, so it is only
// safe on white surfaces. Its intrinsic size is declared here so next/image can
// reserve the correct box and avoid layout shift; CSS controls rendered height.
const LOGO_SRC = "/aibt-logo.png";
const LOGO_WIDTH = 1119;
const LOGO_HEIGHT = 442;

interface LogoProps {
  className?: string;
  showTagline?: boolean;
  variant?: "full" | "icon" | "header";
}

export default function Logo({
  className = "",
  showTagline = true,
  variant = "header",
}: LogoProps) {
  if (variant === "icon") {
    return (
      <div className={`relative flex items-center ${className}`}>
        <Image
          src={LOGO_SRC}
          alt="AIBT Icon"
          width={LOGO_WIDTH}
          height={LOGO_HEIGHT}
          className="h-10 w-auto object-contain"
          priority
        />
      </div>
    );
  }

  return (
    <div className={`relative flex items-center gap-2 ${className}`}>
      <Image
        src={LOGO_SRC}
        alt="AIBT - Athena Institute of Business & Technology"
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        className={`w-auto object-contain ${showTagline ? "h-10 sm:h-12" : "h-9 sm:h-10"}`}
        priority
      />
    </div>
  );
}
