// Tailwind classes that several pages share, so every button and field looks the same.

// The side padding of a pill includes an optical edge. A round end cuts away part of the box,
// so the text looks closer to the end than its padding says. The part cut away has the same area
// as a strip r × (1 − π/4) wide, where r is half the pill's height. Each side padding below is
// the wanted space plus that strip, rounded to the nearest px. After a height change, redo the sum.

// 52px tall: 24 + 26 × (1 − π/4) = 30 (px-7.5). The transparent border gives it the same height
// as the secondary button.
export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full border-2 border-transparent bg-ink px-7.5 py-3 font-semibold text-paper transition hover:bg-accent hover:text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";

export const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink px-7.5 py-3 font-semibold transition hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";

// Bigger versions for the main choices on a screen, such as Play and Suggest on the front page.
// 56px tall, so the edge is 6: 40 + 6 = 46 (px-11.5), and the secondary's 24 + 6 = 30 stays.
export const largePrimaryButton = `${primaryButton} px-11.5 text-lg`;

export const largeSecondaryButton = `${secondaryButton} text-lg`;

// A smaller version for actions inside a list, such as Cancel in a delete question.
// 36px tall: 16 + 18 × (1 − π/4) = 20 (px-5).
export const smallSecondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full border-2 border-ink px-5 py-1.5 text-sm font-semibold transition hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";

// The buttons at the end of a list row, such as Edit and Delete, or a delete question.
export const rowActions =
  "flex shrink-0 flex-wrap items-center justify-end gap-2 self-end sm:self-start";

// The red button that says yes to a delete, so it does not look like the other actions.
export const smallDangerButton =
  "inline-flex items-center justify-center gap-2 rounded-full border-2 border-accent bg-accent px-5 py-1.5 text-sm font-semibold text-on-accent transition hover:border-ink hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50";

// A round button that shows only an icon from icons.jsx, such as the light and dark mode switch,
// or Edit and Delete in a list row. Its word goes in aria-label and title.
export const iconButton =
  "inline-flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-line transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-line";

// A text button with the same height and border as iconButton, so the two match side by side.
// 40px tall: 16 + 20 × (1 − π/4) = 20 (px-5).
export const headerButton =
  "inline-flex h-10 items-center justify-center rounded-full border-2 border-line px-5 text-sm font-semibold transition hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export const textField =
  "w-full rounded-xl border-2 border-field-border bg-card px-4 py-3 text-base transition placeholder:text-muted focus:border-ink focus:outline-hidden";

// An icon button inside the right end of a text field, such as Show on the password field.
// It is 48px wide (a 20px icon and 14px on each side), so the field needs pr-12.
export const inFieldButton =
  "absolute inset-y-0 right-0 flex items-center rounded-r-xl px-3.5 text-muted transition hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";

// A message under a form field that the user must fix.
export const fieldError = "text-sm font-semibold text-accent-text";

// A tab in a row of tabs, such as the sections of the admin page.
const tabBase =
  "-mb-0.5 grow rounded-t-lg border-b-4 px-1 pt-1 pb-2.5 text-center text-sm leading-tight font-semibold whitespace-nowrap max-[360px]:text-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:grow-0 sm:text-base";

export const selectedTab = `${tabBase} border-ink text-ink`;

export const unselectedTab = `${tabBase} border-transparent text-muted hover:text-ink`;

export const card = "rounded-2xl border-2 border-line bg-card p-6";
