// The app logo: the day tile in light mode, the night tile in dark mode. index.css hides the one
// that does not fit the app's theme, so it switches with the theme toggle, not only the system.
// Empty alt: the logo is decoration, and the app name is text next to it.
export default function AppLogo({ className }) {
  return (
    <>
      <img src="/logo.png" alt="" className={`logo-light ${className}`} />
      <img src="/logo-dark.png" alt="" className={`logo-dark ${className}`} />
    </>
  );
}
