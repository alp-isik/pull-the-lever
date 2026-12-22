// The two ways to send something to a friend: the share menu of the device, and the clipboard.

// data: for navigator.share. Returns false when the browser does not open the menu. A menu that the player closed is
// fine, and so is one that is still open after a double click.
export async function openShareMenu(data) {
  try {
    await navigator.share(data);
    return true;
  } catch (error) {
    return error.name === "AbortError" || error.name === "InvalidStateError";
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
