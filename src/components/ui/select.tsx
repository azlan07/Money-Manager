import * as React from "react";
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Select native dengan tampilan shadcn — panah bawaan browser disembunyikan
 * (appearance-none) dan diganti ikon ChevronDown, supaya konsisten dengan
 * atom lain. Tetap <select> native agar ikut submit form & aksesibel.
 */
const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => {
  return (
    <span className="relative flex w-full items-center">
      <select
        className={cn(
          "flex h-10 w-full appearance-none rounded-control border border-zinc-200 bg-white py-2 pl-3 pr-8 text-sm text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute right-2.5 h-4 w-4 shrink-0 text-zinc-500"
      />
    </span>
  );
});
Select.displayName = "Select";

export { Select };
