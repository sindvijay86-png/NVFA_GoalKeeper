import React from "react";
import { TOKENS, fontHi, fontUi } from "../components/designTokens.js";
import { Card } from "../components/Card.jsx";
import { ScreenHeader } from "../components/ScreenHeader.jsx";
import { LevelTrack } from "../components/LevelTrack.jsx";
import { CURRICULUM_CONCEPTS, FAMILIES } from "../curriculum/index.js";

// --- CONCEPT LIBRARY SHELL ---------------------------------------------------
export function ConceptLibraryScreen({ goBack, openConcept }) {
  return (
    <div className="pb-28">
      <ScreenHeader eyebrow="लाइब्रेरी" title="Concept Library" onBack={goBack} />
      <div className="px-5 flex flex-col gap-3">
        {CURRICULUM_CONCEPTS.map((c) => {
          const family = FAMILIES.find((f) => f.id === c.familyId);
          return (
            <Card key={c.id} onClick={() => openConcept(c.id)}>
              <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                {family?.hi}
              </div>
              <div className="font-bold text-lg" style={{ ...fontHi, color: TOKENS.chalk }}>
                {c.titleHi}
              </div>
              <div className="text-sm mt-1 mb-3" style={{ ...fontHi, color: TOKENS.chalkDim }}>
                {c.mainQuestionHi}
              </div>
              <LevelTrack currentLevel={0} size="sm" />
            </Card>
          );
        })}
      </div>
    </div>
  );
}
