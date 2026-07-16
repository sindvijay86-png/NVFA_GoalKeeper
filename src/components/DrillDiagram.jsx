import React from "react";
import { TOKENS } from "./designTokens.js";

/* ----------------------------------------------------------------------------
   DrillDiagram — a simple top-down schematic renderer.

   Takes a `diagram` object (see curriculum/drillDiagrams.js) describing
   positions on a normalised 0-100 x 0-100 field (goal end is always at the
   top, y=0..100 running away from goal) and draws it as an SVG. This is an
   original visual synthesis of each drill's own existing setupHi/equipment
   text — it does not invent new drill mechanics, only renders what the text
   already describes.

   diagram shape:
   {
     elements: [
       { type: "goal" | "gk" | "coach" | "attacker" | "player" | "cone" |
                "ball" | "target" | "zone", x, y, label?, width?, height?, team? },
       { type: "arrow", from: {x,y}, to: {x,y}, style: "pass"|"shot"|"movement"|"roll" },
     ],
     noteHi?: string, // one-line caption shown under the diagram
   }

   Renders nothing (returns null) if diagram is null/undefined — callers
   should treat the diagram as an optional enhancement, same as videoUrl.
---------------------------------------------------------------------------- */

const TEAM_COLORS = {
  a: "#5B9BD5",
  b: "#E4572E",
};

function toSvgXY(x, y, w, h) {
  return { sx: (x / 100) * w, sy: (y / 100) * h };
}

export function DrillDiagram({ diagram, width = 320, height = 220 }) {
  if (!diagram || !diagram.elements) return null;

  const arrowElements = diagram.elements.filter((e) => e.type === "arrow");
  const pointElements = diagram.elements.filter((e) => e.type !== "arrow");

  return (
    <div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        style={{ background: "#0F3D26", borderRadius: 16 }}
      >
        {/* pitch guide lines */}
        <rect x={8} y={8} width={width - 16} height={height - 16} fill="none" stroke="#2E5C43" strokeWidth={1.5} rx={8} />

        {pointElements.map((el, i) => {
          const { sx, sy } = toSvgXY(el.x, el.y, width, height);

          if (el.type === "zone") {
            const { sx: sx2, sy: sy2 } = toSvgXY(el.x + (el.width || 20), el.y + (el.height || 20), width, height);
            return (
              <rect
                key={i}
                x={Math.min(sx, sx2)}
                y={Math.min(sy, sy2)}
                width={Math.abs(sx2 - sx)}
                height={Math.abs(sy2 - sy)}
                fill="rgba(255,178,56,0.08)"
                stroke={TOKENS.flood}
                strokeDasharray="4 3"
                strokeWidth={1}
                rx={6}
              />
            );
          }

          if (el.type === "goal") {
            const goalWidth = width * 0.28;
            return (
              <rect
                key={i}
                x={sx - goalWidth / 2}
                y={sy - 6}
                width={goalWidth}
                height={12}
                fill="none"
                stroke={TOKENS.chalk}
                strokeWidth={2.5}
                rx={2}
              />
            );
          }

          if (el.type === "cone") {
            return <polygon key={i} points={`${sx},${sy - 6} ${sx - 5},${sy + 5} ${sx + 5},${sy + 5}`} fill="#FF7A3D" />;
          }

          if (el.type === "ball") {
            return <circle key={i} cx={sx} cy={sy} r={4} fill="#FFFFFF" stroke="#00000033" strokeWidth={1} />;
          }

          if (el.type === "target") {
            return (
              <g key={i}>
                <circle cx={sx} cy={sy} r={9} fill="none" stroke={TOKENS.flood} strokeWidth={1.5} strokeDasharray="3 2" />
                {el.label && (
                  <text x={sx} y={sy + 22} textAnchor="middle" fontSize={9} fill={TOKENS.chalkDim}>
                    {el.label}
                  </text>
                )}
              </g>
            );
          }

          // gk / coach / attacker / player — all rendered as a labelled dot
          const fill =
            el.type === "gk" ? TOKENS.flood : el.type === "coach" ? "#8CC7A1" : el.team ? TEAM_COLORS[el.team] : "#C6D6CC";
          return (
            <g key={i}>
              <circle cx={sx} cy={sy} r={el.type === "gk" ? 9 : 7} fill={fill} stroke="#0F2B22" strokeWidth={1.5} />
              <text x={sx} y={sy + 3.5} textAnchor="middle" fontSize={el.type === "gk" ? 9 : 8} fontWeight="bold" fill="#0F2B22">
                {el.label || (el.type === "gk" ? "GK" : el.type === "coach" ? "C" : el.type === "attacker" ? "A" : "")}
              </text>
            </g>
          );
        })}

        {arrowElements.map((el, i) => {
          const from = toSvgXY(el.from.x, el.from.y, width, height);
          const to = toSvgXY(el.to.x, el.to.y, width, height);
          const dashed = el.style === "movement";
          const color = el.style === "shot" ? TOKENS.alert : el.style === "roll" ? "#8CC7A1" : TOKENS.flood;
          const markerId = `arrowhead-${i}`;
          return (
            <g key={`arrow-${i}`}>
              <defs>
                <marker id={markerId} markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill={color} />
                </marker>
              </defs>
              <line
                x1={from.sx}
                y1={from.sy}
                x2={to.sx}
                y2={to.sy}
                stroke={color}
                strokeWidth={2}
                strokeDasharray={dashed ? "5 4" : undefined}
                markerEnd={`url(#${markerId})`}
              />
            </g>
          );
        })}
      </svg>
      {diagram.noteHi && (
        <div className="text-xs mt-2 text-center" style={{ color: TOKENS.chalkDim }}>
          {diagram.noteHi}
        </div>
      )}
    </div>
  );
}
