/** 骰子团子 */
export function Mascot() {
  return (
    <svg className="mascot" viewBox="0 0 58 58" width="58" height="58" aria-hidden="true">
      <rect x="6" y="10" width="44" height="42" rx="15" className="m-body" />
      <circle cx="28" cy="18" r="3" className="m-pip" />
      <circle cx="20" cy="31" r="2.6" className="m-eye" />
      <circle cx="36" cy="31" r="2.6" className="m-eye" />
      <path d="M24 38q4 3 8 0" className="m-mouth" />
      <ellipse cx="14" cy="37" rx="4" ry="2.4" className="m-cheek" />
      <ellipse cx="42" cy="37" rx="4" ry="2.4" className="m-cheek" />
      <path d="M50 30q6-4 4-10" className="m-arm" />
    </svg>
  );
}
