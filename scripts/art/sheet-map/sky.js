// The sheets with the toys of the sky (cut/sky.js). The sun and the moon are the same paintings as those of the theme
// switch in the header (cut-toy-parts.js). toys: what lies on the sheet in reading order, each with its width in scene
// units, or null when the game does not use it. The clouds get a night picture too.
export const SKY_SHEETS = [
  {
    source: "round10/toy-switch",
    toys: [
      { name: "sun", width: 72 },
      { name: "moon", width: 70 },
    ],
  },
  {
    source: "round34/sky",
    toys: [
      { name: "cloud-wide", width: 150, isCloud: true },
      { name: "cloud-small", width: 104, isCloud: true },
      { name: "cloud-long", width: 146, isCloud: true },
      // The same clouds in felt.
      ...[null, null, null],
      { name: "star-five", width: 15 },
      { name: "star-four", width: 15 },
      { name: "star-round", width: 6 },
    ],
  },
];
// The sky stands still behind a small scene, so its toys are a little sharper than PX_PER_UNIT.
export const SKY_PX_PER_UNIT = 1.3;
