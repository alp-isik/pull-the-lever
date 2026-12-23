import config from "./config.js";

// httpOnly: page scripts cannot read the cookie.
// sameSite "lax": other sites cannot send it with their form posts.
export function cookieOptions(maxAge) {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProduction,
    maxAge,
  };
}
