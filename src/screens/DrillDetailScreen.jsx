import React, { useState } from "react";
import { TOKENS, fontHi, fontUi } from "../components/designTokens.js";
import { Card } from "../components/Card.jsx";
import { ScreenHeader } from "../components/ScreenHeader.jsx";
import { DrillDiagram } from "../components/DrillDiagram.jsx";
import { CURRICULUM_DRILLS, CURRICULUM_CONCEPTS, LEVELS, DRILL_DIAGRAMS } from "../curriculum/index.js";
import { buildYouTubeSearchUrl } from "../utils/index.js";

export function DrillDetailScreen({ drillId, goBack }) {
  const drill = CURRICULUM_DRILLS.find((d) => d.id === drillId);
  const [showMore, setShowMore] = useState(false);
  if (!drill) return null;
  const diagram = DRILL_DIAGRAMS[drillId];
  const concept = CURRICULUM_CONCEPTS.find((c) => c.id === drill.conceptId);
  const searchUrl = buildYouTubeSearchUrl({ drill, concept });
  return (
    <div className="pb-28">
      <ScreenHeader eyebrow={LEVELS.find((l) => l.level === drill.level)?.hi} title={drill.titleHi} onBack={goBack} />
      <div className="px-5 flex flex-col gap-4">
        {diagram && (
          <Card>
            <div className="text-xs mb-2" style={{ ...fontUi, color: TOKENS.chalkDim }}>
              Setup diagram
            </div>
            <DrillDiagram diagram={diagram} />
          </Card>
        )}

        {drill.videoUrl && (
          <a
            href={drill.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block rounded-2xl p-4 text-center font-semibold"
            style={{ ...fontHi, background: TOKENS.flood, color: "#251803" }}
          >
            ▶ वीडियो देखें
          </a>
        )}

        <a
          href={searchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block rounded-2xl p-4 text-center font-semibold"
          style={
            drill.videoUrl
              ? { ...fontHi, background: TOKENS.surface, color: TOKENS.chalk, border: `1px solid ${TOKENS.line}` }
              : { ...fontHi, background: TOKENS.surface, color: TOKENS.chalk, border: `1px dashed ${TOKENS.flood}` }
          }
        >
          🔍 {drill.videoUrl ? "और वीडियो खोजें" : "YouTube पर सटीक खोज करें"}
        </a>

        <Card>
          <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
            इस drill का मकसद
          </div>
          <div style={{ ...fontHi, color: TOKENS.chalk }}>{drill.purposeHi}</div>
        </Card>

        <Card>
          <div className="text-xs mb-2" style={{ ...fontUi, color: TOKENS.chalkDim }}>
            कैसे लगाएँ
          </div>
          <ul className="list-disc pl-5 space-y-1">
            {drill.setupHi.map((s, i) => (
              <li key={i} style={{ ...fontHi, color: TOKENS.chalk }}>
                {s}
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <div className="text-xs mb-2" style={{ ...fontUi, color: TOKENS.chalkDim }}>
            कैसे कराएँ
          </div>
          <ol className="list-decimal pl-5 space-y-1">
            {drill.stepsHi.map((s, i) => (
              <li key={i} style={{ ...fontHi, color: TOKENS.chalk }}>
                {s}
              </li>
            ))}
          </ol>
        </Card>

        <div className="rounded-2xl p-4" style={{ background: TOKENS.floodDim }}>
          <div className="text-xs mb-1 font-semibold" style={{ ...fontUi, color: TOKENS.flood }}>
            आज केवल यह देखें
          </div>
          <div className="text-lg font-bold" style={{ ...fontHi, color: TOKENS.chalk }}>
            {drill.primaryObservationHi}
          </div>
        </div>

        <Card>
          <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
            Coach cue
          </div>
          <div className="italic" style={{ ...fontHi, color: TOKENS.chalk }}>
            "{drill.coachCueHi}"
          </div>
        </Card>

        <Card>
          <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
            GK से पूछें
          </div>
          {drill.coachQuestionsHi.map((q, i) => (
            <div key={i} style={{ ...fontHi, color: TOKENS.chalk }}>
              "{q}"
            </div>
          ))}
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card className="!p-3">
            <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
              आसान करें
            </div>
            <div className="text-sm" style={{ ...fontHi, color: TOKENS.chalk }}>
              {drill.easierHi}
            </div>
          </Card>
          <Card className="!p-3">
            <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
              कठिन करें
            </div>
            <div className="text-sm" style={{ ...fontHi, color: TOKENS.chalk }}>
              {drill.harderHi}
            </div>
          </Card>
        </div>

        <button
          onClick={() => setShowMore((s) => !s)}
          className="text-sm text-left px-1"
          style={{ ...fontHi, color: TOKENS.chalkDim }}
        >
          {showMore ? "कम दिखाएँ ▲" : "और क्या देख सकते हैं? ▼"}
        </button>
        {showMore && (
          <Card>
            <ul className="list-disc pl-5 space-y-1">
              {drill.observationChecklistHi.map((o, i) => (
                <li key={i} style={{ ...fontHi, color: TOKENS.chalk }}>
                  {o}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
