"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

// Reserves space for the skeleton until the real aspect ratio is known.
const PLACEHOLDER_ASPECT = "1031 / 1208";

type Props = {
  src: string;
  alt?: string;
  className?: string;
};

export default function DynamicProfileImage({ src, alt = "Profile image", className = "" }: Props) {
  const [aspect, setAspect] = useState<number | null>(null);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");

  useEffect(() => {
    let mounted = true;
    setStatus("loading");
    const img = new window.Image();
    img.src = src;
    img.onload = () => {
      if (!mounted) return;
      if (img.naturalWidth && img.naturalHeight) {
        setAspect(img.naturalWidth / img.naturalHeight);
      }
    };
    img.onerror = () => {
      if (!mounted) return;
      setAspect(null);
      setStatus("error");
    };

    return () => {
      mounted = false;
    };
  }, [src]);

  const isLoading = status === "loading";
  const aspectRatio = aspect ? `${aspect}` : isLoading ? PLACEHOLDER_ASPECT : undefined;

  return (
    <div className={`w-full rounded-lg overflow-hidden relative ${className}`} style={{ aspectRatio }}>
      {isLoading && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse motion-reduce:animate-none bg-slate-500/25"
        />
      )}
      <Image
        src={src}
        alt={alt}
        fill
        className={`object-cover transition-opacity duration-300 ${isLoading ? "opacity-0" : "opacity-100"}`}
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
      />
    </div>
  );
}
