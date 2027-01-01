// A 401 means the admin session ended, for example after 8 hours or a logout in another tab.
export function isSessionEnded(error) {
  if (error.status === 401) {
    return true;
  }
  return false;
}
