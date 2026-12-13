interface PuskesmasEmblemProps {
  className?: string;
}

export function PuskesmasEmblem({ className = 'w-9 h-9' }: PuskesmasEmblemProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#0F766E" />
      <path
        d="M20 8L30 13.5V21.5C30 27.6 25.7 32.8 20 34.5C14.3 32.8 10 27.6 10 21.5V13.5L20 8Z"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M20 14.5V25.5M14.5 20H25.5"
        stroke="#FFFFFF"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
