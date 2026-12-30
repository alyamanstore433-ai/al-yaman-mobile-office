export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="شعار مكتب اليمان للموبايل"
    >
      <rect width="64" height="64" rx="14" fill="#0B192C" />
      <rect x="3" y="3" width="58" height="58" rx="11" stroke="#C8A24A" strokeWidth="2" />
      {/* Stylized smartphone & document emblem forming a crisp crest */}
      <rect x="19" y="13" width="26" height="38" rx="5" stroke="#DFBA62" strokeWidth="2.5" />
      <path d="M27 20H37" stroke="#DFBA62" strokeWidth="2" strokeLinecap="round" />
      <path d="M25 27H39M25 33H35M25 39H32" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="32" cy="46" r="1.8" fill="#DFBA62" />
    </svg>
  );
}
