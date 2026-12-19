// Make an error that the error handler sends to the client with this status and message.
export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

// The message of a client error (4xx), in words for the player.
// The JSON parser (express.json) writes its messages for developers, such as "Expected property
// name or '}' in JSON at position 1" or "unsupported charset". It marks all its errors with a
// type, so every typed error gets a plain message. httpError sets no type: its message is for
// the player already.
function getClientMessage(error) {
  if (!error.type) {
    return error.message;
  }
  if (error.type === "entity.too.large") {
    return "This request is too big. Send less text and try again.";
  }
  return "The server could not read this request. Reload the page and try again.";
}

// Send client errors (4xx) with their message. Hide the details of server errors (5xx).
// Express knows an error handler by its 4 parameters, so keep "next" although it is not used.
// eslint-disable-next-line no-unused-vars
export function handleErrors(error, req, res, next) {
  const status = error.status || 500;
  if (status < 500) {
    return res.status(status).json({ error: getClientMessage(error) });
  }

  console.error(error);
  res.status(500).json({ error: "Something went wrong on the server. Try again in a moment." });
}
