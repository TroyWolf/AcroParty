// Minimal inline icon set (stroke icons, inherit currentColor).
const base = {
  width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none',
  stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
  'aria-hidden': true,
};

export const IconStage = (p) => (
  <svg {...base} {...p}><rect x="3" y="4" width="18" height="13" rx="3" /><path d="M8 21h8M12 17v4" /><path d="M8 10.5h2M14 10.5h2" /></svg>
);
export const IconPeople = (p) => (
  <svg {...base} {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5" /><circle cx="17" cy="9" r="2.6" /><path d="M17.5 14.6c2.2.4 3.6 2 4 4.6" /></svg>
);
export const IconPerson = (p) => (
  <svg {...base} {...p}><circle cx="12" cy="8.5" r="4" /><path d="M4.5 21c.9-4.2 3.9-6.5 7.5-6.5s6.6 2.3 7.5 6.5" /></svg>
);
export const IconChat = (p) => (
  <svg {...base} {...p}><path d="M4 5h16v11H9l-5 4z" /><path d="M8 10h8M8 13h5" /></svg>
);
export const IconMusic = (p) => (
  <svg {...base} {...p}><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></svg>
);
export const IconMusicOff = (p) => (
  <svg {...base} {...p}><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /><path d="M3 3l18 18" /></svg>
);
export const IconLink = (p) => (
  <svg {...base} {...p}><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>
);
export const IconShare = (p) => (
  <svg {...base} {...p}><path d="M12 3v12M7 8l5-5 5 5" /><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>
);
export const IconCheck = (p) => (
  <svg {...base} {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
export const IconRefresh = (p) => (
  <svg {...base} {...p}><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></svg>
);
export const IconSend = (p) => (
  <svg {...base} {...p}><path d="M4 12l16-8-6 16-3-7z" /><path d="M11 13l9-9" /></svg>
);
export const IconSmile = (p) => (
  <svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5c1.8 2 5.2 2 7 0" /><path d="M9 9.5h.01M15 9.5h.01" /></svg>
);
