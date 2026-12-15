/** Ko-fi page for tips. */
export const KOFI_URL = 'https://ko-fi.com/majjekforever';

/** compact: smaller pill; short: just "Ko-fi" (phone header). */
export function SupportLink({ compact, short }: { compact?: boolean; short?: boolean }) {
  return (
    <a className={`kofi ${compact ? 'compact' : ''}`} aria-label="Support Forever Opener on Ko-fi" href={KOFI_URL} target="_blank" rel="noopener noreferrer" title="Support Forever Opener on Ko-fi">
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 8h14v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z" fill="#fff" />
        <path d="M17 9h1.5a2.5 2.5 0 0 1 0 5H17" fill="none" stroke="#fff" strokeWidth="2" />
        <path d="M10 15.2l-2.6-2.4a1.5 1.5 0 0 1 2.1-2.2l.5.5.5-.5a1.5 1.5 0 0 1 2.1 2.2z" fill="#ff5e5b" />
      </svg>
      <span className="kofi-text">{short ? 'Ko-fi' : 'Support with Ko-fi'}</span>
    </a>
  );
}
