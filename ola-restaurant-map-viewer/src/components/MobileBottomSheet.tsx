import { ChevronDown, ChevronUp } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect } from "react";

export function MobileBottomSheet({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onOpenChange(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onOpenChange]);

  return (
    <div className={`fixed inset-x-0 bottom-0 z-20 border-t border-line bg-slate-50 shadow-panel transition-transform lg:hidden ${open ? "translate-y-0" : "translate-y-[calc(100%-56px)]"}`}>
      <button className="flex h-14 w-full items-center justify-center gap-2 text-sm font-medium text-ink" type="button" onClick={() => onOpenChange(!open)}>
        {open ? <ChevronDown aria-hidden="true" size={18} /> : <ChevronUp aria-hidden="true" size={18} />}
        Restaurant list
      </button>
      <div className="max-h-[68vh] overflow-hidden px-4 pb-4">{children}</div>
    </div>
  );
}
