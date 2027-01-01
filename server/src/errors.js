// Make an error that the error handler sends to the client with this status and message.
export function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  error.isForClient = true;
  return error;
}

// The message of a client error (4xx), in words for the player.
// Express and its packages write their messages for developers, such as "Expected property name or
// '}' in JSON at position 1", or "ENOENT: no such file" with a path on the server. So only the
// messages of httpError go out.
function getClientMessage(error) {
  if (error.isForClient) {
    return error.message;
  }
  if (error.status === 413) {
    return "This request is too big. Send less text and try again.";
  }
  if (error.status === 404) {
    return "The server could not find this.";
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
