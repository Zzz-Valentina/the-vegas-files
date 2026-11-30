import type { ReactNode } from 'react';
const paths: Record<string, ReactNode> = {
  star: <path d="m12 2 2 7.5 7.5 2.5-7.5 2L12 22l-2.5-8-7-2 7-2.5z" />,
  ticket: (
    <>
      <path d="M3 5.5h18V10a2 2 0 0 0 0 4v4.5H3V14a2 2 0 0 0 0-4z" />
      <path d="M15.5 6v2m0 3v2m0 3v2" />
    </>
  ),
  pin: (
    <>
      <path d="M19.5 9.5c0 5.4-7.5 12-7.5 12s-7.5-6.6-7.5-12a7.5 7.5 0 1 1 15 0Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M7.5 3v4m9-4v4M3 10h18m-14 4h3m3 0h3" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20v-1.6a6.5 6.5 0 0 1 13 0V20m.2-15.5a3.5 3.5 0 0 1 0 6.8m2 2.5a5 5 0 0 1 3.8 4.7V20" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5" />
    </>
  ),
  down: <path d="m6 9 6 6 6-6" />,
  next: <path d="m9 6 6 6-6 6" />,
  back: <path d="m15 6-6 6 6 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m4 12 5 5L20 6" />,
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m16.5 7.5-3 6-6 3 3-6z" />
    </>
  ),
  file: (
    <>
      <path d="M4 5h6l2 3h8v12H4z" />
      <path d="M7 12h10" />
    </>
  ),
  plane: (
    <path d="m2 14 8 .5 7-10c.8-1 2.8-2 3.6-1.2.9.9-.2 2.8-1 3.8l-5.8 6.8 1.4 7-2 .7-3-6.1-5.7 2-1.7-1.8-1.8-.5z" />
  ),
  bag: (
    <>
      <rect x="4" y="7" width="16" height="13" rx="2.5" />
      <path d="M9 7V4h6v3m-7 4v5m8-5v5M7 20v1m10-1v1" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
    </>
  ),
  home: (
    <>
      <path d="m2 11 10-8 10 8M5 10v11h5v-6h4v6h5V10" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  heart: <path d="M12 20S2 14 2 7.5a5 5 0 0 1 10-1 5 5 0 0 1 10 1C22 14 12 20 12 20Z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 10v6m0-10v1" />
    </>
  ),
  bell: (
    <>
      <path d="M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20a2.3 2.3 0 0 0 4 0" />
    </>
  ),
  mail: (
    <>
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
      <path d="m3.5 6 8.5 7L20.5 6" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  hanger: <path d="M10 6a2 2 0 1 1 4 0c0 2-2 2-2 4l9 6v2H3v-2l9-6" />,
  bolt: <path d="m14 2-10 12h7l-1 8 10-13h-7z" />,
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M20 4l-2 2M6 18l-2 2" />
    </>
  ),
};
export function Icon({
  name,
  size = 20,
  className = '',
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={'icon ' + className}
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}
export function Spark({ size = 36 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 64 64" className="spark">
      <path
        fill="currentColor"
        d="m32 0 4 23 14-10-10 15 24 4-24 4 10 15-14-10-4 23-4-23-14 10 10-15L0 32l24-4-10-15 14 10z"
      />
    </svg>
  );
}
