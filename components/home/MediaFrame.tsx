import Image from "next/image";

type MediaFrameProps = {
  src: string;
  alt: string;
  priority?: boolean;
  variant?: "hero" | "card" | "wide" | "tile";
  className?: string;
};

const SIZES = {
  hero: { width: 520, height: 400, sizes: "(max-width: 900px) 88vw, 36vw" },
  card: { width: 520, height: 360, sizes: "(max-width: 900px) 100vw, 38vw" },
  wide: { width: 900, height: 500, sizes: "(max-width: 900px) 100vw, 50vw" },
  tile: { width: 400, height: 280, sizes: "(max-width: 600px) 100vw, 33vw" },
};

export function MediaFrame({
  src,
  alt,
  priority = false,
  variant = "card",
  className = "",
}: MediaFrameProps) {
  const dim = SIZES[variant];

  return (
    <div className={`media-frame media-frame--${variant} ${className}`.trim()}>
      <div className="media-frame-shine" aria-hidden />
      <div className="media-frame-border" aria-hidden />
      <Image
        src={src}
        alt={alt}
        width={dim.width}
        height={dim.height}
        sizes={dim.sizes}
        priority={priority}
        unoptimized
        className="media-frame-img"
      />
    </div>
  );
}
