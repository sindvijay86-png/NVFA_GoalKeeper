import React, { useState } from "react";
import { TOKENS, fontHi, fontUi } from "../components/designTokens.js";
import { Card } from "../components/Card.jsx";
import { ScreenHeader } from "../components/ScreenHeader.jsx";
import { LevelTrack } from "../components/LevelTrack.jsx";
import { CURRICULUM_CONCEPTS, FAILURE_SOURCES } from "../curriculum/index.js";
import { diagnosticEngine, progressionEngine, DIAGNOSTIC_FAILURE_SOURCE_HI, RECOMMENDED_ACTION_HI } from "../engines/index.js";
import { useRepositories } from "../repositories/index.js";

// --- GK PROGRESS SHELL --------------------------------------------------------
export function GKProgressScreen({ goBack }) {
  const { goalkeeperRepository, progressRepository, evidenceRepository } = useRepositories();
  const [gks, setGks] = useState([]);
  const [progress, setProgress] = useState([]);
  const [evidence, setEvidence] = useState([]);

  React.useEffect(() => {
    goalkeeperRepository.list().then(setGks);
    progressRepository.list().then(setProgress);
    evidenceRepository.list().then(setEvidence);
  }, [goalkeeperRepository, progressRepository, evidenceRepository]);

  return (
    <div className="pb-28">
      <ScreenHeader eyebrow="टीम" title="GK Progress" onBack={goBack} />
      <div className="px-5 flex flex-col gap-3">
        {gks.map((gk) => {
          const rows = progress.filter((p) => p.goalkeeperId === gk.id);
          const needsAttention = rows.some((r) => r.status === "needs_attention");
          return (
            <Card key={gk.id}>
              <div className="flex items-center justify-between mb-3">
                <div className="font-bold text-lg" style={{ ...fontHi, color: TOKENS.chalk }}>
                  {gk.nameHi}
                </div>
                <span
                  className="text-xs px-2.5 py-1 rounded-full font-semibold"
                  style={{
                    ...fontHi,
                    background: needsAttention ? TOKENS.alert : TOKENS.surfaceRaised,
                    color: needsAttention ? TOKENS.chalk : TOKENS.chalkDim,
                  }}
                >
                  {needsAttention ? "ध्यान चाहिए" : "अभी अच्छा दिख रहा है"}
                </span>
              </div>

              {rows.length === 0 && (
                <div className="text-sm" style={{ ...fontHi, color: TOKENS.chalkDim }}>
                  अभी इस Goalkeeper के लिए पर्याप्त observation नहीं हैं। Field Mode में observations रखने के बाद यहाँ coaching picture बननी शुरू होगी।
                </div>
              )}

              {rows.map((r) => {
                const concept = CURRICULUM_CONCEPTS.find((c) => c.id === r.conceptId);
                const failure = FAILURE_SOURCES.find((f) => f.key === r.dominantFailureSource);

                // Evidence-based diagnostic (Pass 3A) — separate from the
                // static progress-row failure source above. Only rendered
                // when there's actually evidence to compute from; never a
                // fabricated diagnosis.
                const conceptEvidence = evidence.filter(
                  (ev) => ev.goalkeeperId === gk.id && ev.conceptId === r.conceptId
                );
                const diagnostic =
                  conceptEvidence.length > 0
                    ? diagnosticEngine.buildConceptDiagnostic({
                        goalkeeperId: gk.id,
                        conceptId: r.conceptId,
                        evidenceList: conceptEvidence,
                        now: Date.now(),
                      })
                    : null;

                // Progression recommendation (Pass 3B) — same evidence,
                // one step further: what to do next. Still just a
                // recommendation shown to the coach; nothing here creates a
                // session or attaches a drill automatically.
                const progression =
                  conceptEvidence.length > 0
                    ? progressionEngine.buildProgressionRecommendation({
                        goalkeeperId: gk.id,
                        conceptId: r.conceptId,
                        evidenceList: conceptEvidence,
                        currentDrillId: null,
                        now: Date.now(),
                      })
                    : null;
                const suggestedDrill = progression?.recommendedDrillId
                  ? CURRICULUM_DRILLS.find((d) => d.id === progression.recommendedDrillId)
                  : null;

                return (
                  <div key={r.id} className="py-2 border-t first:border-t-0" style={{ borderColor: TOKENS.line }}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-sm font-medium" style={{ ...fontHi, color: TOKENS.chalk }}>
                        {concept?.titleHi}
                      </div>
                      <div className="text-xs" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                        स्तर {r.currentLevel}
                      </div>
                    </div>
                    <LevelTrack currentLevel={r.currentLevel} size="sm" />
                    {failure && (
                      <div className="text-xs mt-2" style={{ ...fontHi, color: TOKENS.chalkDim }}>
                        मुख्य दिक्कत: {failure.hi}
                      </div>
                    )}

                    {diagnostic && (
                      <div
                        className="mt-2 pt-2 text-xs flex flex-col gap-0.5"
                        style={{ borderTop: `1px dashed ${TOKENS.line}` }}
                      >
                        <div style={{ ...fontHi, color: TOKENS.chalkDim }}>
                          मुख्य दिक्कत:{" "}
                          <span style={{ color: TOKENS.chalk }}>
                            {diagnostic.dominantFailureSource
                              ? DIAGNOSTIC_FAILURE_SOURCE_HI[diagnostic.dominantFailureSource]
                              : "अभी साफ़ नहीं"}
                          </span>
                        </div>
                        {diagnostic.actionQualityScore !== null && (
                          <div style={{ ...fontUi, color: TOKENS.chalkDim }}>
                            Action quality:{" "}
                            <span style={{ color: TOKENS.chalk }}>
                              {Math.round(diagnostic.actionQualityScore * 100)}%
                            </span>
                          </div>
                        )}
                        {diagnostic.resultScore !== null && (
                          <div style={{ ...fontUi, color: TOKENS.chalkDim }}>
                            Result: <span style={{ color: TOKENS.chalk }}>{Math.round(diagnostic.resultScore * 100)}%</span>
                          </div>
                        )}
                      </div>
                    )}

                    {progression && (
                      <div
                        className="mt-2 pt-2 text-xs flex flex-col gap-1"
                        style={{ borderTop: `1px dashed ${TOKENS.line}` }}
                      >
                        <div style={{ ...fontHi, color: TOKENS.flood, fontWeight: 600 }}>
                          अगला कदम:{" "}
                          <span style={{ color: TOKENS.chalk }}>
                            {RECOMMENDED_ACTION_HI[progression.recommendedAction]}
                          </span>
                        </div>
                        <div style={{ ...fontHi, color: TOKENS.chalkDim }}>{progression.reasonHi}</div>
                        {suggestedDrill && (
                          <div style={{ ...fontUi, color: TOKENS.chalkDim }}>
                            Suggested drill:{" "}
                            <span style={{ ...fontHi, color: TOKENS.chalk }}>{suggestedDrill.titleHi}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
