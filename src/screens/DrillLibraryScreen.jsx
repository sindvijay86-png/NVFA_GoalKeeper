import React from "react";
import { ChevronRight } from "lucide-react";
import { TOKENS, fontHi, fontUi } from "../components/designTokens.js";
import { Card } from "../components/Card.jsx";
import { ScreenHeader } from "../components/ScreenHeader.jsx";
import { CURRICULUM_CONCEPTS, CURRICULUM_DRILLS, LEVELS, DRILL_DIAGRAMS } from "../curriculum/index.js";

// --- DRILL LIBRARY SHELL -----------------------------------------------------
export function DrillLibraryScreen({ goBack, openDrill }) {
  return (
    <div className="pb-28">
      <ScreenHeader eyebrow="लाइब्रेरी" title="GK Drill Library" onBack={goBack} />
      <div className="px-5 mb-4">
        <div
          className="rounded-xl px-4 py-3 text-sm"
          style={{ ...fontHi, background: TOKENS.surface, color: TOKENS.chalkDim }}
        >
          Drill या concept खोजें
        </div>
      </div>
      <div className="px-5 flex flex-col gap-2">
        {CURRICULUM_DRILLS.map((d) => {
          const concept = CURRICULUM_CONCEPTS.find((c) => c.id === d.conceptId);
          const hasDiagram = !!DRILL_DIAGRAMS[d.id];
          return (
            <Card key={d.id} onClick={() => openDrill(d.id)} className="!flex-row items-center justify-between">
              <div>
                <div className="text-xs mb-0.5" style={{ ...fontUi, color: TOKENS.flood }}>
                  {concept?.titleHi} · {LEVELS.find((l) => l.level === d.level)?.hi}
                  {hasDiagram && " · 📐 diagram"}
                </div>
                <div className="font-semibold" style={{ ...fontHi, color: TOKENS.chalk }}>
                  {d.titleHi}
                </div>
                <div className="text-xs mt-0.5" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                  {d.duration.min}–{d.duration.max} मिनट · {d.goalkeeperCount.min}–{d.goalkeeperCount.max} GK
                </div>
              </div>
              <ChevronRight size={18} color={TOKENS.chalkDim} />
            </Card>
          );
        })}
      </div>
    </div>
  );
}
