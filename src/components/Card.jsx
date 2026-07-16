import React from "react";
import { TOKENS } from "./designTokens.js";

export function Card({ children, onClick, className = "", padded = true }) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      onClick={onClick}
      className={`w-full text-left rounded-2xl border transition active:scale-[0.99] ${
        padded ? "p-4" : ""
      } ${className}`}
      style={{ background: TOKENS.surface, borderColor: TOKENS.line }}
    >
      {children}
    </Comp>
  );
}
