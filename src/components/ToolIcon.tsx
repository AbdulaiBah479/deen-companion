const paths: Record<string, string> = {
  '/dashboard': 'M3 10 12 3l9 7v10H3ZM9 20v-7h6v7',
  '/quran': 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6v14M6 9l2 .5M16 9.5l2-.5',
  '/prayer': 'M3 21h18M5 21v-8h14v8M10 21v-4a2 2 0 014 0v4M6 13C3 8 10 7 12 3c2 4 9 5 6 10M12 3V1',
  '/learn': 'M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7',
  '/more': 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  '/qibla': 'M21 12a9 9 0 11-18 0 9 9 0 1118 0ZM16 8l-3 6-5 2 2-5z',
  '/dhikr': 'M14 18a8 8 0 11-4-15 8 8 0 014 15ZM13 15l7 7M16 20l4-4M6 9h.5M10 6h.5M15 8h.5M6 13h.5M10 15h.5',
  '/duas': 'M11 3a9 9 0 109 12A9 9 0 0111 3ZM18 3v6M15 6h6',
  '/hadith': 'M5 4h14v13H9l-4 4zM9 9h6M9 13h4',
  '/names': 'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z',
}
export default function ToolIcon({href, size=22}: {href:string;size?:number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[href]} /></svg>
}
