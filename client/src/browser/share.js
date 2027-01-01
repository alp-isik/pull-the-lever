// The two ways to send something to a friend: the share menu of the device, and the clipboard.

// data: for navigator.share. Returns "sent", or null when the browser does not open the menu. "closed": the player closed
// it, or it is still open after a double click. Both are fine.
export async function openShareMenu(data) {
  try {
    await navigator.share(data);
    return "sent";
  } catch (error) {
    return ["AbortError", "InvalidStateError"].includes(error.name) ? "closed" : null;
  }
}

// The clipboard needs a secure page (https or localhost) and the player's permission, so it can fail, for example on a
// phone that opens the game over http on the home network. Returns false then.
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
