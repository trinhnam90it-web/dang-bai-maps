"use client";

export default function ConfirmButton({
  message, className, children, title,
}: { message: string; className?: string; children: React.ReactNode; title?: string }) {
  return (
    <button className={className} title={title} onClick={(e) => { if (!confirm(message)) e.preventDefault(); }}>
      {children}
    </button>
  );
}
