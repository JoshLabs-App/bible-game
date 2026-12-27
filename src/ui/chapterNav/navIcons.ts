/** 章节导航用的单色内联 SVG（currentColor）。 */
const wrap = (d: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;

export const NAV_ICON_GLOBE = wrap(
  '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.6 5.2 3.6 8.5s-1 6.1-3.6 8.5c-2.6-2.4-3.6-5.2-3.6-8.5s1-6.1 3.6-8.5z"/>'
);
export const NAV_ICON_LIST = wrap('<path d="M5 7h14M5 12h14M5 17h9"/>');
export const NAV_ICON_PREV = wrap('<path d="m14.5 6-6 6 6 6"/>');
export const NAV_ICON_NEXT = wrap('<path d="m9.5 6 6 6-6 6"/>');
export const NAV_ICON_BOOK = wrap(
  '<path d="M5 5.5C7.7 4.6 10 4.8 12 6.2c2-1.4 4.3-1.6 7-.7v12.3c-2.7-.9-5-.7-7 .7-2-1.4-4.3-1.6-7-.7z"/><path d="M12 6.2v12.3"/>'
);
export const NAV_ICON_SOUND_ON = wrap(
  '<path d="M4 10v4h3.5l4.5 3.5v-11L7.5 10z"/><path d="M15.5 9.5c1.3 1.4 1.3 3.6 0 5M18 7c2.4 2.7 2.4 7.3 0 10"/>'
);
export const NAV_ICON_SOUND_OFF = wrap(
  '<path d="M4 10v4h3.5l4.5 3.5v-11L7.5 10z"/><path d="m16 9.5 4 5M20 9.5l-4 5"/>'
);
