// How big and how sharp the pictures get that cut-sprites.js makes.

// Image pixels per scene unit. A scene unit is one pixel of a painted panorama tile (2172 x 724).
// The scene on a laptop shows up to about 0.45 CSS px per unit, so 0.9 is 2x for sharp screens.
export const PX_PER_UNIT = 0.9;
// The same for the dolls in the group photo of the end screen. They stand still and are looked at for
// longer, and a small group is bigger than in the scene.
export const STANDING_PX_PER_UNIT = 1.6;

export const BACKDROP_QUALITY = 0.78;
export const SPRITE_QUALITY = 0.85;
// For the dolls and the player: a question loads up to 10 dolls with 4 pictures each. This looks the
// same as SPRITE_QUALITY, also on a phone screen at 3x density, and is almost a quarter smaller.
export const DOLL_QUALITY = 0.65;

// The edge of a sprite is its outline on one side: one x for each band of this many rows. With the
// edges, the drive finds when the tram touches a doll or a thing (tramPose.js).
export const EDGE_BAND = 2;
