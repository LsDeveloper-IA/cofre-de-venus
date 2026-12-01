const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
type P = { size?: number }

export const IconHome = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg>
)
export const IconWallet = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3 10h18M16 14.5h2" /></svg>
)
export const IconPeople = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.7.8 2.7 2.5 3 5.2" /></svg>
)
export const IconPlus = ({ size = 24 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={2}><path d="M12 5v14M5 12h14" /></svg>
)
export const IconChevron = ({ size = 18, dir = 'right' }: P & { dir?: 'left' | 'right' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} style={{ transform: dir === 'left' ? 'rotate(180deg)' : undefined }}><path d="m9 6 6 6-6 6" /></svg>
)
export const IconBell = ({ size = 20 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 20a2 2 0 0 0 3.4 0" /></svg>
)
export const IconIn = ({ size = 24 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={2.2}><path d="M7 4v16M10 7.5C10 6 8.7 5 7 5S4 6 4 7.5 5.3 9.6 7 10s3 1.5 3 3-1.3 2.5-3 2.5S4 14.5 4 13M21 12h-8m3-3-3 3 3 3" /></svg>
)
export const IconOut = ({ size = 24 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={2.2}><path d="M7 4v16M10 7.5C10 6 8.7 5 7 5S4 6 4 7.5 5.3 9.6 7 10s3 1.5 3 3-1.3 2.5-3 2.5S4 14.5 4 13M13 12h8m-3-3 3 3-3 3" /></svg>
)
export const IconMail = ({ size = 16 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 6 8.5 7 8.5-7" /></svg>
)
export const IconDots = ({ size = 20, vertical = false }: P & { vertical?: boolean }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={{ transform: vertical ? 'rotate(90deg)' : undefined }}>
    <circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" />
  </svg>
)
export const IconSplit = ({ size = 14 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={2}><circle cx="8" cy="8" r="3" /><circle cx="16" cy="16" r="3" /><path d="M19 5 5 19" /></svg>
)
export const IconList = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></svg>
)
