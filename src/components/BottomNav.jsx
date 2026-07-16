import React from "react";
import { Home as HomeIcon, PlusCircle, BookOpen, Library, UserRound } from "lucide-react";
import { TOKENS, fontUi } from "./designTokens.js";

const TABS = [
  { key: "home", labelHi: "Home", icon: HomeIcon },
  { key: "new-session", labelHi: "Session", icon: PlusCircle },
  { key: "concepts", labelHi: "Concepts", icon: BookOpen },
  { key: "drills", labelHi: "Drills", icon: Library },
  { key: "progress", labelHi: "Progress", icon: UserRound },
];

export function BottomNav({ active, onSelect }) {
  return (
    <div
      className="fixed bottom-0 left-0 right-0 flex justify-around items-center py-2 px-2 border-t backdrop-blur"
      style={{ background: "rgba(15,43,34,0.92)", borderColor: TOKENS.line }}
    >
      {TABS.map((t) => {
        const isActive = active === t.key || (active === "concept-detail" && t.key === "concepts") || (active === "drill-detail" && t.key === "drills");
        return (
          <button
            key={t.key}
            onClick={() => onSelect(t.key)}
            className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl transition"
            style={{ background: isActive ? TOKENS.surfaceRaised : "transparent" }}
          >
            <t.icon size={20} color={isActive ? TOKENS.flood : TOKENS.chalkDim} />
            <span className="text-[10px]" style={{ ...fontUi, color: isActive ? TOKENS.flood : TOKENS.chalkDim }}>
              {t.labelHi}
            </span>
          </button>
        );
      })}
    </div>
  );
}
