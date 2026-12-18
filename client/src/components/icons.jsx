// The line icons of the app: a 24 by 24 grid, a round line of 2, no fill, drawn in the text color.
// One icon per meaning: the sun and the moon switch the color mode, the pencil edits, the trash can
// deletes, the open eye shows the password and the crossed eye hides it, the arrow goes on.
// Each icon is 20px. A button with only an icon needs its word as aria-label and title.

function LineIcon({ children }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-5 shrink-0 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
    >
      {children}
    </svg>
  );
}

export function SunIcon() {
  return (
    <LineIcon>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </LineIcon>
  );
}

export function MoonIcon() {
  return (
    <LineIcon>
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />
    </LineIcon>
  );
}

export function PencilIcon() {
  return (
    <LineIcon>
      <path d="M16.2 4.3a2.2 2.2 0 0 1 3.1 3.1L8 18.7l-4.4 1.2 1.2-4.4Z" />
      <path d="M14.3 6.2l3.1 3.1" />
    </LineIcon>
  );
}

export function TrashIcon() {
  return (
    <LineIcon>
      <path d="M4 7h16" />
      <path d="M9 7V4.5h6V7" />
      <path d="M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7" />
      <path d="M10 11v6M14 11v6" />
    </LineIcon>
  );
}

export function EyeIcon() {
  return (
    <LineIcon>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </LineIcon>
  );
}

// The open eye with a line through it.
export function EyeOffIcon() {
  return (
    <LineIcon>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      <path d="M4 4l16 16" />
    </LineIcon>
  );
}

export function ArrowRightIcon() {
  return (
    <LineIcon>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </LineIcon>
  );
}
