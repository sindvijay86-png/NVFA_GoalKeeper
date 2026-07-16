import React from "react";
import { LEVELS } from "../curriculum/index.js";
import { TOKENS } from "./designTokens.js";

// The signature visual element: the six-level progression rendered as a lit
// goal-line track.
export function LevelTrack({ currentLevel, size = "md" }) {
  const dims = size === "sm" ? { h: 4, dot: 9 } : { h: 5, dot: 12 };
  return (
    <div className="flex items-center gap-1" aria-label={`स्तर ${currentLevel} / 6`}>
      {LEVELS.map((l) => {
        const filled = l.level <= currentLevel;
        const active = l.level === currentLevel;
        return (
          <div key={l.level} className="flex flex-col items-center gap-1" style={{ width: dims.dot + 6 }}>
            <div
              className="rounded-full transition-all"
              style={{
                width: active ? dims.dot + 4 : dims.dot,
                height: active ? dims.dot + 4 : dims.dot,
                background: filled ? TOKENS.flood : TOKENS.line,
                boxShadow: active ? `0 0 0 3px ${TOKENS.floodDim}` : "none",
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
