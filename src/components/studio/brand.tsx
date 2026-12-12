/** Original Studio geometry, corporate phase A by default. */
export function BrandMark({ className = 'brand-mark', animated = false }: { className?: string; animated?: boolean }) {
  return (
    <svg className={`studio-brand-mark ${animated ? "studio-brand-mark--animated " : ""}${className}`} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <path className="studio-mark-top" d="M5 6h14l-5 6H5V6Z" fill="#00c47f" />
      <path className="studio-mark-lower" d="M5 16h9l10 10h-9L5 16Z" fill="#4475f6" />
      <path className="studio-mark-tip" d="M19 14l5-6h5l-8 10-2-4Z" fill="#e7b643" />
    </svg>
  );
}
