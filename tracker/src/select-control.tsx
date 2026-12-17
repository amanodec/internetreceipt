import { ChevronDown } from "lucide-react";
import type { SelectHTMLAttributes } from "react";

// Phase 1B SelectControl, carried into the independent private build.
export function SelectControl(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className="select-control">
      <select {...props} />
      <ChevronDown className="select-chevron" size={18} aria-hidden="true" />
    </span>
  );
}
