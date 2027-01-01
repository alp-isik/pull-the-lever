// The limits that the server checks and the forms show. The server's own limits are in
// server/src/validation.js.
export const MAX_DILEMMA_LENGTH = 200;
// What stands on a track, for example "5 people". The game draws 1 to 5 people on each track.
export const MAX_TRACK_LABEL_LENGTH = 30;
export const MIN_PEOPLE_ON_TRACK = 1;
export const MAX_PEOPLE_ON_TRACK = 5;
// What a player writes to the admin: an idea or a problem.
export const MAX_MESSAGE_LENGTH = 300;
