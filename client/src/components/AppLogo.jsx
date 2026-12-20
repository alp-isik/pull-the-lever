// The app logo: the lever of the game with nothing behind it, so it stands on the page color in
// light and dark mode. Empty alt: the logo is decoration, and the app name is text next to it.
export default function AppLogo({ className }) {
  return <img src="/logo.webp" alt="" className={className} />;
}
