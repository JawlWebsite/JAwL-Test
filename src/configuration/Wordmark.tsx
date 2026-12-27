/**
 * Interim JAwL wordmark: connected letters with a dot above and below the
 * middle. Replace the drawing here when the Founder supplies the final logo.
 */
export function Wordmark() {
  return (
    <svg className="wordmark" viewBox="0 0 224 116" role="img" aria-label="JAwL">
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="8.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M22 28C30 21 42 22 50 22C46 40 45 62 43 80C41 102 12 106 12 92C12 80 40 80 58 68C70 58 76 36 83 22C85 42 87 62 93 71C100 80 114 72 119 50C116 66 119 76 128 76C137 76 142 67 144 58C143 67 146 76 154 76C165 76 169 62 170 50C174 58 182 53 188 42C196 26 194 14 187 15C178 17 178 38 178 56C178 74 188 77 212 72" />
        <path d="M67 56C74 53 81 53 88 55" />
      </g>
      <g fill="currentColor">
        <circle cx="104" cy="17" r="7" />
        <circle cx="104" cy="101" r="7" />
      </g>
    </svg>
  );
}
