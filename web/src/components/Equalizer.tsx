export function Equalizer({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex h-3.5 items-end gap-[2px] ${className}`} aria-hidden>
      <i className="eq-bar" style={{ animationDelay: "0ms" }} />
      <i className="eq-bar" style={{ animationDelay: "180ms" }} />
      <i className="eq-bar" style={{ animationDelay: "90ms" }} />
    </span>
  );
}
