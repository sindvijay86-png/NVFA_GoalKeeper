import React from "react";
import { ChevronLeft } from "lucide-react";
import { TOKENS, fontHi, fontUi } from "./designTokens.js";

export function ScreenHeader({ eyebrow, title, onBack }) {
  return (
    <div className="px-5 pt-6 pb-4 flex items-start gap-3">
      {onBack && (
        <button
          onClick={onBack}
          className="mt-1 rounded-full p-1.5 active:scale-95 transition"
          style={{ background: TOKENS.surface }}
          aria-label="वापस"
        >
          <ChevronLeft size={18} color={TOKENS.chalk} />
        </button>
      )}
      <div>
        {eyebrow && (
          <div className="text-xs tracking-wide uppercase mb-1" style={{ ...fontUi, color: TOKENS.flood }}>
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl font-bold leading-snug" style={{ ...fontHi, color: TOKENS.chalk }}>
          {title}
        </h1>
      </div>
    </div>
  );
}
