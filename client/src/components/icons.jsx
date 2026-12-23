// The line icons of the app: a 24 by 24 grid, a round line of 2, no fill, drawn in the text color.
// One icon per meaning: the pencil edits, the trash can deletes, the open eye shows the password and
// the crossed eye hides it, the arrow goes on or back, the two triangles run back, the chevron opens, the arrow out of
// the box shares, the two people play against each other, the speaker shows that the sound is on, and the one with a cross that it is off, and the
// trolley rides. The sun and the moon are painted (ThemeToggle.jsx).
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

export function SpeakerIcon() {
  return (
    <LineIcon>
      <path d="M3 9.5v5h3.5l5 4.5V5l-5 4.5Z" />
      <path d="M15 9.2a4 4 0 0 1 0 5.6" />
      <path d="M18 6.2a8.2 8.2 0 0 1 0 11.6" />
    </LineIcon>
  );
}

// The speaker with a small cross in the place of the waves.
export function SpeakerOffIcon() {
  return (
    <LineIcon>
      <path d="M3 9.5v5h3.5l5 4.5V5l-5 4.5Z" />
      <path d="M15.5 9l6 6M21.5 9l-6 6" />
    </LineIcon>
  );
}

export function TrolleyIcon() {
  return (
    <LineIcon>
      <path d="M9 3h6M12 3v3" />
      <path d="M4 6h16a2 2 0 0 1 2 2v8.5H2V8a2 2 0 0 1 2-2Z" />
      <path d="M2 11.5h20M8.7 6v5.5M15.3 6v5.5" />
      <circle cx="7" cy="18.8" r="1.8" />
      <circle cx="17" cy="18.8" r="1.8" />
    </LineIcon>
  );
}

export function RewindIcon() {
  return (
    <LineIcon>
      <path d="M11.5 6v12L3.5 12Z" />
      <path d="M20.5 6v12L12.5 12Z" />
    </LineIcon>
  );
}

export function ChevronDownIcon() {
  return (
    <LineIcon>
      <path d="M6 9l6 6 6-6" />
    </LineIcon>
  );
}

export function ShareIcon() {
  return (
    <LineIcon>
      <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8" />
      <path d="M5 12.5V20h14v-7.5" />
    </LineIcon>
  );
}

export function FriendsIcon() {
  return (
    <LineIcon>
      <circle cx="8.5" cy="8" r="3.3" />
      <path d="M2.5 19.5v-.5a6 6 0 0 1 12 0v.5" />
      <path d="M15.5 4.8a3.3 3.3 0 0 1 0 6.4" />
      <path d="M18 13.6a6 6 0 0 1 3.5 5.4v.5" />
    </LineIcon>
  );
}

export function ArrowLeftIcon() {
  return (
    <LineIcon>
      <path d="M19 12H5M11 6l-6 6 6 6" />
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
