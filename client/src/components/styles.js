// Tailwind classes that several pages share, so every button and field looks the same.

export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-ink px-6 py-3 font-semibold text-paper transition hover:bg-accent hover:text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";

export const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink px-6 py-3 font-semibold transition hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";

// Bigger versions for the main choices on a screen, such as Play and Suggest on the front page.
export const largePrimaryButton = `${primaryButton} px-10 text-lg`;

export const largeSecondaryButton = `${secondaryButton} text-lg`;

// A smaller version for actions inside a list, such as Delete on the admin page.
export const smallSecondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink px-4 py-1.5 text-sm font-semibold transition hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";

// The red button that says yes to a delete, so it does not look like the other actions.
export const smallDangerButton =
  "inline-flex items-center justify-center gap-2 rounded-full border-2 border-accent bg-accent px-4 py-1.5 text-sm font-semibold text-on-accent transition hover:border-ink hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";

// A round button that shows only an icon, such as the light and dark mode switch.
export const iconButton =
  "inline-flex size-10 items-center justify-center rounded-full border-2 border-line transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export const textField =
  "w-full rounded-xl border-2 border-field-border bg-card px-4 py-3 text-base transition placeholder:text-muted focus:border-ink focus:outline-none";

// A text button inside the right end of a text field, such as Show on the password field.
// The field needs room for it, for example pr-20.
export const inFieldButton =
  "absolute inset-y-0 right-0 rounded-r-xl px-4 text-sm font-semibold text-muted transition hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";

// A message under a form field that the user must fix.
export const fieldError = "text-sm font-semibold text-accent-text";

// A tab in a row of tabs, such as the sections of the admin page.
const tabBase =
  "-mb-0.5 grow rounded-t-lg border-b-4 px-1 pt-1 pb-2.5 text-center text-sm leading-tight font-semibold whitespace-nowrap max-[360px]:text-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:grow-0 sm:text-base";

export const selectedTab = `${tabBase} border-ink text-ink`;

export const unselectedTab = `${tabBase} border-transparent text-muted hover:text-ink`;

export const card = "rounded-2xl border-2 border-line bg-card p-6";
