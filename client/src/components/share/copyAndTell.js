// Copies a text, and tells it to screen readers. Returns the result for ShareResult.
import { announce } from "../../browser/announce.js";
import { copyText } from "../../browser/share.js";

// message: what to say when it worked. failure: when it did not.
export async function copyAndTell(text, { message, failure }) {
  if (await copyText(text)) {
    announce(message);
    return { message };
  }
  announce(failure, true);
  return { failure };
}
