import Image from 'next/image';

export default function Loading() {
  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-surface/95 backdrop-blur-xs"
      role="status"
      aria-live="polite"
      aria-label="Loading"
    >
      <div className="flex flex-col items-center gap-5">
        <Image
          src="/logo.png"
          alt="gadget.ivo"
          width={220}
          height={60}
          priority
          unoptimized
          className="h-12 sm:h-14 w-auto object-contain animate-pulse motion-reduce:animate-none"
        />

        <div className="h-1 w-40 overflow-hidden rounded-full bg-surface-3">
          <div className="preloader-bar h-full w-1/2 rounded-full bg-accent" />
        </div>
      </div>
    </div>
  );
}
