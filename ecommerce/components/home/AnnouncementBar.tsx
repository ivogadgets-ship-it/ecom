import Link from 'next/link';

type AnnouncementBarProps = {
  text: string;
  linkLabel?: string;
  linkHref?: string;
  background: string;
  textColor: string;
};

export function AnnouncementBar({ text, linkLabel, linkHref, background, textColor }: AnnouncementBarProps) {
  if (!text.trim()) return null;

  return (
    <div
      className="px-4 py-2 text-center text-[11px] sm:text-xs font-sans tracking-wide"
      style={{ backgroundColor: background || '#0f2942', color: textColor || '#ffffff' }}
    >
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-center gap-2 md:flex-row">
        <span>{text}</span>
        {linkLabel && linkHref ? (
          <Link href={linkHref} className="underline underline-offset-4 opacity-90 hover:opacity-100 font-medium">
            {linkLabel}
          </Link>
        ) : null}
      </div>
    </div>
  );
}
