import { AlignHorizontalDistributeCenter, AlignVerticalDistributeCenter, CornerDownRight, FileInput, FilePenLine, Maximize2, Minimize2, Redo2, Spline, Undo2 } from "lucide-react";

const libraryIcons = { filePen: FilePenLine, fileInput: FileInput, maximize2: Maximize2, minimize2: Minimize2, curve: Spline, orthogonal: CornerDownRight, layoutHorizontal: AlignHorizontalDistributeCenter, layoutVertical: AlignVerticalDistributeCenter, undo: Undo2, redo: Redo2 };

const paths = {
  home: ["M3 10.5 12 3l9 7.5", "M5 9.5V21h14V9.5", "M9 21v-7h6v7"],
  route: [
    "M6 4v5a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v5",
    "M3 7l3-3 3 3",
    "M15 17l3 3 3-3",
  ],
  signal: [
    "M12 3a6 6 0 0 0-3.7 10.7c.7.6 1.2 1.4 1.2 2.3v.5h5v-.5c0-.9.5-1.7 1.2-2.3A6 6 0 0 0 12 3Z",
    "M9.5 19h5",
    "M10.5 21.5h3",
    "M12 7.5a3 3 0 0 0-3 3",
  ],
  task: [
    "m4 6.5 1.7 1.7L9.2 4.7",
    "M12.5 6.5H20",
    "m4 13 1.7 1.7 3.5-3.5",
    "M12.5 13H20",
    "M12.5 19.5H20",
    "M5.5 19.5h2",
  ],
  database: [
    "M4 6c0-2 3.6-3 8-3s8 1 8 3-3.6 3-8 3-8-1-8-3Z",
    "M4 6v6c0 2 3.6 3 8 3s8-1 8-3V6",
    "M4 12v6c0 2 3.6 3 8 3s8-1 8-3v-6",
  ],
  upload: [
    "M12 16V3",
    "M7 8l5-5 5 5",
    "M5 21h14a2 2 0 0 0 2-2v-3",
    "M3 16v3a2 2 0 0 0 2 2",
  ],
  search: [
    "M21 21l-4.35-4.35",
    "M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z",
  ],
  bell: ["M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9", "M10 21h4"],
  plus: ["M12 5v14", "M5 12h14"],
  minus: ["M5 12h14"],
  chevronDown: ["m6 9 6 6 6-6"],
  chevronUp: ["m18 15-6-6-6 6"],
  chevronRight: ["m9 18 6-6-6-6"],
  chevronLeft: ["m15 18-6-6 6-6"],
  close: ["M6 6l12 12", "M18 6 6 18"],
  check: ["m5 12 4 4L19 6"],
  clock: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z", "M12 6v6l4 2"],
  activity: ["M3 12h4l2.5-7 5 14 2.5-7H21"],
  lock: ["M6 10h12v11H6Z", "M8 10V7a4 4 0 0 1 8 0v3", "M12 14v3"],
  warning: [
    "M10.3 3.8 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0Z",
    "M12 9v4",
    "M12 17h.01",
  ],
  info: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z", "M12 11v6", "M12 7h.01"],
  more: ["M5 12h.01", "M12 12h.01", "M19 12h.01"],
  edit: ["M12 20h9", "M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"],
  trash: ["M3 6h18", "M8 6V4h8v2", "M19 6l-1 15H6L5 6", "M10 11v5", "M14 11v5"],
  filter: ["M4 5h16", "M7 12h10", "M10 19h4"],
  calendar: [
    "M6 2v4",
    "M18 2v4",
    "M3 9h18",
    "M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z",
  ],
  play: ["m8 5 11 7-11 7Z"],
  pause: ["M9 5v14", "M15 5v14"],
  refresh: [
    "M20 6v5h-5",
    "M4 18v-5h5",
    "M18.5 9A7 7 0 0 0 6 6l-2 5",
    "M5.5 15A7 7 0 0 0 18 18l2-5",
  ],
  send: ["m22 2-7 20-4-9-9-4Z", "M22 2 11 13"],
  file: ["M6 2h9l5 5v15H6Z", "M14 2v6h6", "M9 13h6", "M9 17h6"],
  image: [
    "M4 4h16v16H4Z",
    "M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z",
    "m4 17 4-4 3 3 3-4 6 5",
  ],
  link: [
    "M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1.2 1.2",
    "M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1.2-1.2",
  ],
  external: [
    "M14 4h6v6",
    "M20 4 11 13",
    "M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6",
  ],
  user: ["M20 21a8 8 0 0 0-16 0", "M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z"],
  users: [
    "M16 21a6 6 0 0 0-12 0",
    "M10 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
    "M20 8a3 3 0 0 1-3 3",
    "M18 15a5 5 0 0 1 4 5",
  ],
  building: [
    "M4 22V3h12v19",
    "M16 9h4v13",
    "M8 7h4",
    "M8 11h4",
    "M8 15h4",
    "M8 19h4",
  ],
  folder: [
    "M3 7.5A2.5 2.5 0 0 1 5.5 5H10l2 2h6.5A2.5 2.5 0 0 1 21 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5Z",
  ],
  briefcase: ["M9 6V4h6v2", "M3 7h18v14H3Z", "M3 12h18", "M10 12v2h4v-2"],
  message: [
    "M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z",
    "M8 9h8",
    "M8 13h5",
  ],
  mail: ["M3 5h18v14H3Z", "m3 6 9 7 9-7"],
  phone: [
    "M7 3h3l1 5-2 1a14 14 0 0 0 6 6l1-2 5 1v3c0 2-2 4-4 4C9.3 21 3 14.7 3 7a4 4 0 0 1 4-4Z",
  ],
  paper: [
    "M14.5 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7.5Z",
    "M14 3v5h5",
    "M9 13h6",
    "M9 17h4",
  ],
  patent: [
    "M6.2 9a5.8 5.8 0 1 0 11.6 0a5.8 5.8 0 1 0 -11.6 0Z",
    "M8.7 13.8 7.6 21l4.4-2.5 4.4 2.5-1.1-7.2",
  ],
  settings: [
    "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z",
    "M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2 3.5-.2-.1a1.8 1.8 0 0 0-2 .2l-1 .6a1.7 1.7 0 0 0-.9 1.6v.2h-4v-.2a1.7 1.7 0 0 0-.9-1.6l-1-.6a1.8 1.8 0 0 0-2-.2l-.2.1-2-3.5.1-.1A1.7 1.7 0 0 0 4.6 15v-1.1a1.7 1.7 0 0 0-.9-1.6l-.1-.1 2-3.5.2.1a1.8 1.8 0 0 0 2-.2l1-.6a1.7 1.7 0 0 0 .9-1.6V6h4v.2a1.7 1.7 0 0 0 .9 1.6l1 .6a1.8 1.8 0 0 0 2 .2l.2-.1 2 3.5-.1.1a1.7 1.7 0 0 0-.3 1.9Z",
  ],
  moon: ["M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"],
  sun: [
    "M12 4V2",
    "M12 22v-2",
    "M4 12H2",
    "M22 12h-2",
    "m5.6 5.6-1.4-1.4",
    "m19.8 19.8-1.4-1.4",
    "m18.4 5.6 1.4-1.4",
    "M4.2 19.8l1.4-1.4",
    "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10Z",
  ],
  copy: ["M8 8h12v12H8Z", "M4 16V4h12"],
  pin: ["M12 17v5", "M8 3h8l-1 7 3 3H6l3-3Z"],
  panelLeft: ["M3 4h18v16H3Z", "M9 4v16"],
  panelRight: ["M3 4h18v16H3Z", "M15 4v16"],
  sparkles: [
    "m12 3 1.1 3.1L16 7.2l-2.9 1.1L12 11l-1.1-2.7L8 7.2l2.9-1.1Z",
    "m18.5 13 .8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z",
    "m5.5 14 .9 2.5 2.6.9-2.6.9-.9 2.5-.9-2.5-2.6-.9 2.6-.9Z",
  ],
  maximize: ["M8 3H3v5", "M16 3h5v5", "M8 21H3v-5", "M16 21h5v-5"],
  minimize: ["M9 3v6H3", "M15 3v6h6", "M9 21v-6H3", "M15 21v-6h6"],
  download: ["M12 3v12", "m7 10 5 5 5-5", "M5 21h14"],
  menu: ["M4 7h16", "M4 12h16", "M4 17h16"],
  keyboard: [
    "M4 6h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z",
    "M6 10h.01",
    "M10 10h.01",
    "M14 10h.01",
    "M18 10h.01",
    "M7 14h10",
  ],
  logout: ["M10 17l5-5-5-5", "M15 12H3", "M21 3v18h-6"],
  monitor: ["M3 4h18v13H3Z", "M8 21h8", "M12 17v4"],
  shield: [
    "M12 3 4 6.5v5.7c0 4.8 3.2 8 8 9.8 4.8-1.8 8-5 8-9.8V6.5Z",
    "m9 12 2 2 4-4",
  ],
  creditCard: ["M3 6h18v13H3Z", "M3 10h18", "M7 15h4"],
  receipt: ["M6 3h12v18l-3-2-3 2-3-2-3 2Z", "M9 8h6", "M9 12h6", "M9 16h3"],
  /* navigation: one glyph per sidebar entry, drawn to read as the thing it opens */
  dashboard: [
    "M5.5 4h4a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1 -1.5 1.5h-4a1.5 1.5 0 0 1 -1.5 -1.5v-6a1.5 1.5 0 0 1 1.5 -1.5Z",
    "M14.5 4h4a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1 -1.5 1.5h-4a1.5 1.5 0 0 1 -1.5 -1.5v-2a1.5 1.5 0 0 1 1.5 -1.5Z",
    "M14.5 11h4a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1 -1.5 1.5h-4a1.5 1.5 0 0 1 -1.5 -1.5v-6a1.5 1.5 0 0 1 1.5 -1.5Z",
    "M5.5 15h4a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1 -1.5 1.5h-4a1.5 1.5 0 0 1 -1.5 -1.5v-2a1.5 1.5 0 0 1 1.5 -1.5Z",
  ],
  target: [
    "M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z",
    "M7 12a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z",
    "M10.8 12a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0 -2.4 0Z",
  ],
  graph: [
    "M9.9 12.5a2.6 2.6 0 1 0 5.2 0a2.6 2.6 0 1 0 -5.2 0Z",
    "M3.5 6a2 2 0 1 0 4 0a2 2 0 1 0 -4 0Z",
    "M16.5 5.5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0Z",
    "M4 19a2 2 0 1 0 4 0a2 2 0 1 0 -4 0Z",
    "M17 18.5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0Z",
    "M10.59 10.73L6.97 7.36",
    "M14.19 10.53L17.20 7.02",
    "M10.66 14.34L7.41 17.59",
    "M14.41 14.26L17.53 17.14",
    "M7.50 5.92L16.50 5.58",
  ],
  layers: [
    "M12 3 21 8l-9 5-9-5Z",
    "m3 12.5 9 5 9-5",
    "m3 17 9 5 9-5",
  ],
  moreDots: [
    "M3.9 12a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0Z",
    "M10.9 12a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0Z",
    "M17.9 12a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0Z",
  ],
  table: [
    "M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2Z",
    "M3 10h18",
    "M9 10v10",
  ],
  kanban: [
    "M5 4h2a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1 -1.5 1.5h-2a1.5 1.5 0 0 1 -1.5 -1.5v-13a1.5 1.5 0 0 1 1.5 -1.5Z",
    "M11 4h2a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1 -1.5 1.5h-2a1.5 1.5 0 0 1 -1.5 -1.5v-7a1.5 1.5 0 0 1 1.5 -1.5Z",
    "M17 4h2a1.5 1.5 0 0 1 1.5 1.5v10a1.5 1.5 0 0 1 -1.5 1.5h-2a1.5 1.5 0 0 1 -1.5 -1.5v-10a1.5 1.5 0 0 1 1.5 -1.5Z",
  ],
  school: [
    "M22 9 12 4 2 9l10 5 10-5Z",
    "M6 11.2V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.8",
    "M22 9v5.5",
  ],
  swap: ["m7 4-4 4 4 4", "M3 8h14", "m17 12 4 4-4 4", "M21 16H7"],
  qrCode: [
    "M4 4h6v6H4Z",
    "M14 4h6v6h-6Z",
    "M4 14h6v6H4Z",
    "M14 14h2v2h-2Z",
    "M18 14h2v6h-6v-2",
    "M14 18h2",
  ],
};

export function Icon({ name, size = 18, className = "", label }) {
  const LibraryIcon = libraryIcons[name];
  if (LibraryIcon) return <LibraryIcon size={size} strokeWidth={1.8} className={className} aria-hidden={label ? undefined : true} aria-label={label || undefined} role={label ? "img" : undefined} data-icon={name} />;
  const lines = paths[name] || paths.info;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={label ? undefined : true}
      aria-label={label || undefined}
      role={label ? "img" : undefined}
      data-icon={name}
    >
      {lines.map((d, index) => (
        <path d={d} key={`${name}-${index}`} />
      ))}
    </svg>
  );
}
