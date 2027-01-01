// The screens that the browser tests play on. A test of more sizes has a list of its own.
export const LAPTOP = { width: 1280, height: 800 };
export const WIDE_LAPTOP = { width: 1440, height: 900 };
export const DESKTOP = { width: 1600, height: 900 };
export const PHONE = { width: 390, height: 844 };
export const SMALL_PHONE = { width: 320, height: 568 };
export const PHONE_ON_ITS_SIDE = { width: 844, height: 390 };
// A phone as the options of a browser context: a finger instead of a mouse.
export const TOUCH_PHONE = { viewport: PHONE, hasTouch: true, isMobile: true };
