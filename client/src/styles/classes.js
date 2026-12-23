// Tailwind classes that several pages share, so every button and field looks the same. The toy-
// classes draw the painted wood: see toy.css. A new button style goes here, never in a page.

// The primary and secondary button are 52px tall. The thick lower edge is inside the
// box, so the bottom padding is bigger, and the text sits in the middle of the face. Under 19rem wide
// (a small phone with a big browser font) the sides need less room.
const bigButton =
  "toy-button toy-press inline-flex items-center justify-center gap-2 px-8 pt-[11.5px] pb-[16.5px] font-semibold max-[19rem]:px-4";

export const primaryButton = `toy-main ${bigButton}`;

export const secondaryButton = `toy-second ${bigButton}`;

// Rewind and the button to the next dilemma, as one pair in the middle. With a very big browser font Rewind stands under
// the other one.
export const nextRow =
  "flex w-full justify-center gap-3 max-sm:gap-2 short-wide:gap-2 max-[19rem]:flex-col-reverse max-[19rem]:items-center";

// As high as the button next to it, but quieter. On a phone the word is under the icon.
export const rewindButton =
  "toy-second toy-button toy-press inline-flex items-center justify-center gap-2 px-5 pt-[11.5px] pb-[16.5px] font-semibold max-sm:flex-col max-sm:gap-0 max-sm:px-2 max-sm:pt-[5px] max-sm:pb-[10px] max-sm:text-xs short-wide:flex-col short-wide:gap-0 short-wide:px-2 short-wide:pt-[5px] short-wide:pb-[10px] short-wide:text-xs";

// Bigger versions for the main choices on a screen, such as Play and Suggest on the front page.
export const largePrimaryButton = `${primaryButton} px-12 text-lg max-[19rem]:px-8`;

export const largeSecondaryButton = `${secondaryButton} text-lg`;

// The main button of the front page. Its text changes with the player's game, so it has the width of the
// longest one, and nothing moves. With a very big browser font that is the width of the screen without the page's
// edges.
export const gameButton = `${primaryButton} min-w-[min(14.5rem,100vw-2rem)] text-lg`;

// The big buttons of a page. In a row they are as wide as their words. On a phone they stand one under the other, and
// all are as wide as the widest.
export const bigButtons = "flex flex-wrap justify-center gap-3 max-sm:grid";

// The small buttons are 36px or 40px tall with their lower edge (3px, a margin in toy.css).
const smallButton =
  "toy-small toy-press inline-flex items-center justify-center text-sm font-semibold";

// A smaller version for actions inside a list, such as Cancel in a delete question.
export const smallSecondaryButton = `toy-second ${smallButton} h-[33px] px-4`;

// The red button that says yes to a delete, so it does not look like the other actions.
export const smallDangerButton = `toy-danger ${smallButton} h-[33px] px-4`;

// A button that shows only an icon from icons.jsx, such as Edit and Delete in a list row. Its word
// goes in aria-label and title.
export const iconButton = `toy-second ${smallButton} h-[37px] w-10 shrink-0`;

// A text button with the same height as iconButton, such as the Admin link in the header.
export const headerButton = `toy-second ${smallButton} h-[37px] px-4`;

// A text link for a side action that must not stand out, such as "Report a problem". A row of them is
// quietLinks.
export const quietLink =
  "py-1 text-sm text-muted underline decoration-1 underline-offset-4 hover:text-ink";

// The same look for a button. Its touch area is 44px high, 8px more than its text on both sides.
export const quietButton = `${quietLink} relative cursor-pointer after:absolute after:inset-x-0 after:-inset-y-2`;

export const quietLinks =
  "flex flex-wrap items-baseline justify-center gap-x-4 text-center text-sm text-muted";

// One of the four credits at the end of the first screen (Credits.jsx). The line between two of them is the left border
// of the second one, so no row starts or ends with a line: two in a row on a phone, four on a wide screen, and one with a very
// big browser font.
export const creditPart =
  "flex flex-col items-center justify-center px-4 min-[19rem]:even:border-l-2 min-[19rem]:even:border-line sm:px-5 sm:not-first:border-l-2 sm:not-first:border-line";

// The arrows next to the number of the dilemma (DilemmaLine.jsx): as high as that line, with a touch area of 44px that
// goes down from it, because nothing above the line can be pressed.
export const lineArrow =
  "relative flex h-5 w-[44px] cursor-pointer items-center justify-center rounded-md -outline-offset-2 hover:text-ink aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:text-muted after:absolute after:inset-x-0 after:top-0 after:h-[44px]";

// The title of a page. It takes the focus when the page opens (pageStart.js), and shows no mark then: only the page itself
// gives it the focus.
export const pageTitle = "text-4xl font-extrabold tracking-tight outline-none";

// The box of the painted scene, which fills it (PaintedScene.jsx). It gets only the height that is left
// over on the page. On a phone it uses the whole width of the screen, and on a wide screen it is wider
// than the text.
export const sceneBox =
  "scene-box relative -mx-4 min-h-28 flex-1 sm:mx-0 lg:mx-[calc(50%-min(50vw-1rem,48rem))]";

// The room above that box which its sky may use too (scene.css): on the front page the gap under the title, and on the
// Play page also the line with the number of the dilemma. The text then needs "relative z-1", so it stays in front.
// On an upright phone the sky goes up behind all of the text over the scene: the title, or the number and the
// question. --text-room: the land starts below it.
export const skyRoom = {
  behindTitle:
    "sm:[--sky-room:1.5rem] sm:short:[--sky-room:0.75rem] short-wide:[--sky-room:0px] max-sm:[--sky-room:var(--text-room)] max-sm:[--text-room:8.5rem] max-sm:short:[--text-room:6.5rem]",
  behindQuestion:
    "sm:[--sky-room:2.25rem] sm:short:[--sky-room:1.75rem] sm:short:[--text-room:1.25rem] max-sm:[--sky-room:var(--text-room)] max-sm:[--text-room:7.25rem]",
};

// The place of the question on an upright phone, between the number of the dilemma and the land. After the vote the
// result takes it over (Question.jsx, VoteResults.jsx).
export const questionRoom = "max-sm:min-h-20";
export const inQuestionRoom = `${questionRoom} max-sm:absolute max-sm:inset-x-0 max-sm:top-7`;

// The box of the group photo on the end screen (GroupPhoto.jsx): the whole width of a phone, and wider
// than the text on a wide screen.
export const photoBox = "-mx-4 lg:mx-[calc(50%-min(50vw-1rem,48rem))]";

// The day and night mode switch in the header (ThemeToggle.jsx).
export const themeSlide = "toy-slide toy-press shrink-0";

// The sound button next to it (SoundControl.jsx). It has the same height, rim and lower edge.
export const soundButton = "toy-key toy-press";

// The button next to it that starts the ride to the next city (RideButton.jsx).
export const rideButton = "toy-key toy-press shrink-0";

// The volume slider that comes out under the sound button.
export const volumeSlider = "toy-tray toy-slider";

// The buttons at the end of a list row, such as Edit and Delete. On a phone they are on their own
// line, no wider than the row.
export const rowActions =
  "flex max-w-full items-end justify-end gap-2 self-end sm:shrink-0 sm:self-start";

// A delete question with its two buttons, in the place of the Delete button. It wraps on a phone.
export const rowQuestion = "flex min-w-0 flex-wrap items-center justify-end gap-2 text-right";

// The same question on the end screen, over its big buttons. On a phone the two buttons come under the
// text, so the second tap of a double tap on "Play again" does not hit the red one. On a wide screen a long text takes two
// rows next to them.
export const endQuestion =
  "flex flex-wrap content-center items-center justify-center gap-x-2 gap-y-4 text-center sm:flex-nowrap sm:[&>button]:shrink-0";

// The same question on a wooden sign (DeleteMyAnswers.jsx): the text on its own line, the buttons under it.
export const signQuestion = "flex flex-wrap items-center gap-x-2 gap-y-3 [&>p]:w-full";

export const textField = "toy-field w-full px-4 py-3 text-base placeholder:text-muted";

// An icon button inside the right end of a text field, such as Show on the password field.
// It is 40px wide with 6px next to it, so the field needs pr-14.
export const inFieldButton = `${iconButton} absolute top-1.5 right-1.5`;

// The arrow inside the right end of a select, in place of the browser's own. The field needs pr-12.
export const choiceArrow = "pointer-events-none absolute inset-y-0 right-4 flex items-center";

// The line of a <details> that opens it, with the same arrow. It turns when the part is open.
// The <details> needs the class "group".
export const openingLine =
  "flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden group-open:[&>svg]:rotate-180";

// A message under a form field. Its empty line uses a part of the gaps around it.
export const fieldMessage = "-mt-1 -mb-4 min-h-5 text-sm font-semibold";

// The same, about something that the user must fix (FieldError.jsx).
export const fieldError = `${fieldMessage} text-danger-text`;

// Texts that take turns in the same place. All of them are there, one on the other, and only the one of
// the moment is not "invisible". So the place is always as big as the biggest one, and nothing moves.
export const sameSpot = "grid *:[grid-area:1/1]";

// The tabs of a page, such as the sections of the admin page: pieces in a wooden tray. The selected
// one stands up, and the others lie flat. On a phone there are two in a row (basis-[49%]).
export const tabTray = "toy-tray flex flex-wrap gap-0.5 p-0.5 sm:self-start";

const tab =
  "flex min-h-7.5 grow basis-[49%] items-center justify-center rounded-[13px] px-1.5 text-sm font-semibold whitespace-nowrap sm:basis-auto sm:px-5 sm:text-base";

export const selectedTab = `toy-small toy-second ${tab}`;

export const unselectedTab = `${tab} mb-[3px] cursor-pointer text-muted hover:text-ink`;

// A wooden sign: a part to read. The padding makes room for the painted rim and the lower edge.
export const card = "toy-board toy-sign px-[25px] pt-[23px] pb-[27px]";

// The same sign for the three numbers of the end screen, with less room around them.
export const numbersSign = "toy-board toy-sign self-start px-5 pt-[14px] pb-[20px]";

// A smaller sign for one message (Notice.jsx), and the same sign for an error.
export const messageBox = "toy-board toy-sign px-[17px] pt-[10px] pb-[16px] text-sm";

export const errorBox = `${messageBox} toy-board-error`;
