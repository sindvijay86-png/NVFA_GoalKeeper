import React from "react";
import { TOKENS, fontHi, fontUi } from "../components/designTokens.js";
import { Card } from "../components/Card.jsx";
import { ScreenHeader } from "../components/ScreenHeader.jsx";
import { CURRICULUM_CONCEPTS, CURRICULUM_DRILLS, LEVELS } from "../curriculum/index.js";

export function ConceptDetailScreen({ conceptId, goBack }) {
  const concept = CURRICULUM_CONCEPTS.find((c) => c.id === conceptId);
  const drills = CURRICULUM_DRILLS.filter((d) => d.conceptId === conceptId).sort((a, b) => a.level - b.level);
  if (!concept) return null;
  return (
    <div className="pb-28">
      <ScreenHeader eyebrow="Concept" title={concept.titleHi} onBack={goBack} />
      <div className="px-5">
        <Card className="mb-4">
          <div className="text-sm mb-3" style={{ ...fontUi, color: TOKENS.chalkDim }}>
            मुख्य सवाल
          </div>
          <div className="font-semibold text-lg mb-4" style={{ ...fontHi, color: TOKENS.chalk }}>
            {concept.mainQuestionHi}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {LEVELS.map((l) => (
              <span
                key={l.level}
                className="text-xs px-2.5 py-1 rounded-full"
                style={{ ...fontHi, background: TOKENS.surfaceRaised, color: TOKENS.chalkDim }}
              >
                {l.hi}
              </span>
            ))}
          </div>
        </Card>

        <div className="text-xs tracking-wide uppercase mb-2" style={{ ...fontUi, color: TOKENS.chalkDim }}>
          इस concept के drills
        </div>
        <div className="flex flex-col gap-2">
          {drills.map((d) => (
            <Card key={d.id} className="flex items-center justify-between !flex-row">
              <div>
                <div className="text-xs mb-0.5" style={{ ...fontUi, color: TOKENS.flood }}>
                  {LEVELS.find((l) => l.level === d.level)?.hi}
                </div>
                <div className="font-semibold" style={{ ...fontHi, color: TOKENS.chalk }}>
                  {d.titleHi}
                </div>
              </div>
              <div className="text-xs" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                {d.duration.min}–{d.duration.max} मिनट
              </div>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
