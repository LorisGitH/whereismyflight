/** Decorative icons: the button or text next to each one carries the meaning. */

const stroke = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

/** Seen from above, nose to the right. */
export function PlaneIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M22 12c0-.8-.7-1.5-1.5-1.5H15L9.5 3h-2l2.75 7.5H5L3.5 8H2l1 4-1 4h1.5L5 13.5h5.25L7.5 21h2l5.5-7.5h5.5c.8 0 1.5-.7 1.5-1.5z"
      />
    </svg>
  );
}

export function BackIcon() {
  return (
    <svg {...stroke}>
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

export function SettingsIcon() {
  return (
    <svg {...stroke}>
      <path d="M4 6h10M4 12h4M12 12h8M4 18h12" />
      <circle cx="17" cy="6" r="2.2" />
      <circle cx="10" cy="12" r="2.2" />
      <circle cx="19" cy="18" r="2.2" />
    </svg>
  );
}

export function RefreshIcon() {
  return (
    <svg {...stroke}>
      <path d="M20 12a8 8 0 1 1-2.35-5.65" />
      <path d="M20 4v5h-5" />
    </svg>
  );
}

export function RemoveIcon() {
  return (
    <svg {...stroke} width={20} height={20}>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  );
}
