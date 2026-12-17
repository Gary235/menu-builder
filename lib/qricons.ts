import type { QrIconId } from "./qrstyle.ts";
// Simple built-in illustrations, 24x24 viewBox, drawn in one colour (CUR is replaced by the code colour).
export const ICON_SVG: Record<QrIconId, string> = {
  cubiertos: `<path d="M5.5 2v7a2.5 2.5 0 0 0 1.8 2.4V22h2V11.4A2.5 2.5 0 0 0 11 9V2H9.6v6H8.7V2H7.3v6h-.9V2z" fill="CUR"/><path d="M17.5 2c-2.2 1.6-3.2 4-3.2 7 0 2 1 3.2 2.2 3.5V22h2z" fill="CUR"/>`,
  cafe: `<path d="M3.5 9h12.5v5.5a5 5 0 0 1-5 5H8.5a5 5 0 0 1-5-5z" fill="CUR"/><path d="M16 10h1.8a2.8 2.8 0 0 1 0 5.6H16" fill="none" stroke="CUR" stroke-width="1.8"/><path d="M7 2.5c1 1 1 2.2 0 3.2M11 2.5c1 1 1 2.2 0 3.2" fill="none" stroke="CUR" stroke-width="1.6" stroke-linecap="round"/><rect x="3" y="20.5" width="14" height="1.6" rx=".8" fill="CUR"/>`,
  pizza: `<path fill-rule="evenodd" fill="CUR" d="M12 22.5 2.5 5.5C7.5 2 16.5 2 21.5 5.5zM9 8.5a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0zM13 12.5a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0zM9.5 14.5a1.4 1.4 0 1 0 2.8 0 1.4 1.4 0 1 0-2.8 0z"/>`,
  aji: `<path fill="CUR" d="M15.5 2.5c1.4 0 2.5.8 3 1.9-1.1-.3-2 0-2.6.9 3 1.7 4.8 5.2 3.4 9.6-1.4 4.2-6 6.8-12.8 5.9 3.2-1.6 5.6-4.4 6.4-8.4.4-2 .2-3.8-.6-5.3.3-2.6 1.2-4.6 3.2-4.600z"/>`,
  vino: `<path fill="CUR" d="M6.8 2h10.400c.4 5.4-.6 9.4-5.2 10.800C7.4 11.4 6.4 7.4 6.8 2z"/><path fill="CUR" d="M11 12.500h2V19h3.500v2.200h-9V19H11z"/>`,
  hamburguesa: `<path fill="CUR" d="M3 11.500a9 7.5 0 0 1 18 0z"/><rect x="2.5" y="12.8" width="19" height="3" rx="1.5" fill="CUR"/><path fill="CUR" d="M3 17.200h18v.8a3.2 3.2 0 0 1-3.2 3.200H6.200A3.2 3.2 0 0 1 3 18z"/>`,
  cerveza: `<path fill="CUR" d="M4.5 7h10.500v13.500a1 1 0 0 1-1 1H5.500a1 1 0 0 1-1-1z"/><path d="M15 9.500h2.500a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H15" fill="none" stroke="CUR" stroke-width="1.8"/><circle cx="6.5" cy="5.5" r="2.3" fill="CUR"/><circle cx="10" cy="4.6" r="2.7" fill="CUR"/><circle cx="13.3" cy="5.6" r="2.2" fill="CUR"/>`,
  helado: `<path fill="CUR" d="M6.8 12.500h10.400L12 23z"/><circle cx="12" cy="8" r="5.2" fill="CUR"/>`,
};
