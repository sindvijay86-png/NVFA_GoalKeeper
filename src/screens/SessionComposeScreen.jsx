import React, { useState } from "react";
import { TOKENS, fontHi, fontUi } from "../components/designTokens.js";
import { Card } from "../components/Card.jsx";
import { ScreenHeader } from "../components/ScreenHeader.jsx";
import { CURRICULUM_CONCEPTS } from "../curriculum/index.js";
import { sessionComposer, coachSessionPlanner } from "../engines/index.js";
import { useRepositories } from "../repositories/index.js";
import { SESSION_ROLE_HI } from "../utils/index.js";

// --- SESSION COMPOSE SCREEN (Route A — "App सुझाए") ---------------------------
// NOTE: COMPOSITION_CONFIDENCE_HI below is unused by current UI (a leftover
// from before Pass 3D replaced the raw-composition view with the coach-plan
// view). Preserved as-is — this migration moves code, it doesn't prune
// dead code that predates it.
const COMPOSITION_CONFIDENCE_HI = {
  high: "मजबूत evidence",
  medium: "ठीक evidence",
  low: "कम evidence",
};
const DURATION_OPTIONS = [30, 45, 60, 75, 90];

export function SessionComposeScreen({ goBack }) {
  const { goalkeeperRepository, evidenceRepository, sessionRepository } = useRepositories();
  const [goalkeepers, setGoalkeepers] = useState([]);
  const [selectedGkId, setSelectedGkId] = useState(null);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [primaryConceptId, setPrimaryConceptId] = useState("");
  const [composition, setComposition] = useState(null);
  const [coachPlan, setCoachPlan] = useState(null);
  const [saved, setSaved] = useState(false);
  const [generating, setGenerating] = useState(false);

  React.useEffect(() => {
    goalkeeperRepository.list().then((list) => {
      setGoalkeepers(list);
      if (list.length > 0) setSelectedGkId(list[0].id);
    });
  }, [goalkeeperRepository]);

  const handleGenerate = async () => {
    if (!selectedGkId) return;
    setGenerating(true);
    setSaved(false);
    const evidence = await evidenceRepository.listByGoalkeeper(selectedGkId);
    const now = Date.now();
    const resultComposition = sessionComposer.buildSessionComposition({
      request: {
        goalkeeperId: selectedGkId,
        durationMinutes,
        primaryConceptId: primaryConceptId || null,
      },
      evidenceList: evidence,
      now,
    });
    const resultPlan = coachSessionPlanner.buildCoachSessionPlan({ composition: resultComposition, now });
    setComposition(resultComposition);
    setCoachPlan(resultPlan);
    setGenerating(false);
  };

  const handleSave = async () => {
    if (!composition || !coachPlan) return;
    const nowIso = new Date().toISOString();
    const sessionPlan = {
      id: composition.id,
      date: nowIso,
      coachId: null,
      goalkeeperIds: [composition.goalkeeperId],
      conceptId: composition.primaryConceptId,
      learningQuestionHi: null,
      plannedMinutes: composition.durationMinutes,
      constraints: { space: null, coachCount: null },
      drills: composition.blocks.map((b) => ({ drillId: b.drillId, plannedMinutes: b.durationMinutes })),
      status: "planned",
      preparationNote: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      composition, // backward-compatible optional field — full SessionComposition preserved
      coachPlan, // backward-compatible optional field — full CoachSessionPlan preserved
    };
    await sessionRepository.save(sessionPlan);
    setSaved(true);
  };

  const selectedGk = goalkeepers.find((g) => g.id === selectedGkId);

  return (
    <div className="pb-28">
      <ScreenHeader eyebrow="App सुझाए" title="Session सुझाएँ" onBack={goBack} />

      {!composition && (
        <div className="px-5 flex flex-col gap-4">
          <div>
            <div className="text-xs mb-2" style={{ ...fontHi, color: TOKENS.chalkDim }}>
              Goalkeeper
            </div>
            <div className="flex flex-wrap gap-2">
              {goalkeepers.map((gk) => (
                <button
                  key={gk.id}
                  onClick={() => setSelectedGkId(gk.id)}
                  className="px-3 py-2 rounded-xl text-sm"
                  style={{
                    ...fontHi,
                    background: gk.id === selectedGkId ? TOKENS.flood : TOKENS.surface,
                    color: gk.id === selectedGkId ? "#251803" : TOKENS.chalk,
                    fontWeight: gk.id === selectedGkId ? 700 : 400,
                  }}
                >
                  {gk.nameHi}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs mb-2" style={{ ...fontHi, color: TOKENS.chalkDim }}>
              Session duration
            </div>
            <div className="flex flex-wrap gap-2">
              {DURATION_OPTIONS.map((mins) => (
                <button
                  key={mins}
                  onClick={() => setDurationMinutes(mins)}
                  className="px-3 py-2 rounded-xl text-sm"
                  style={{
                    ...fontUi,
                    background: mins === durationMinutes ? TOKENS.flood : TOKENS.surface,
                    color: mins === durationMinutes ? "#251803" : TOKENS.chalk,
                    fontWeight: mins === durationMinutes ? 700 : 400,
                  }}
                >
                  {mins} मिनट
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs mb-2" style={{ ...fontHi, color: TOKENS.chalkDim }}>
              Primary concept (optional)
            </div>
            <select
              value={primaryConceptId}
              onChange={(e) => setPrimaryConceptId(e.target.value)}
              className="w-full px-3 py-3 rounded-xl text-sm"
              style={{ ...fontHi, background: TOKENS.surface, color: TOKENS.chalk, border: `1px solid ${TOKENS.line}` }}
            >
              <option value="">App चुने</option>
              {CURRICULUM_CONCEPTS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titleHi}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={handleGenerate}
            disabled={!selectedGkId || generating}
            className="w-full rounded-2xl p-4 font-bold text-lg mt-2"
            style={{ ...fontHi, background: TOKENS.flood, color: "#251803", opacity: !selectedGkId || generating ? 0.6 : 1 }}
          >
            {generating ? "बन रहा है..." : "Session सुझाएँ"}
          </button>
        </div>
      )}

      {composition && coachPlan && (
        <div className="px-5 flex flex-col gap-4">
          <Card>
            <div className="font-bold text-lg mb-1" style={{ ...fontHi, color: TOKENS.chalk }}>
              {coachPlan.sessionTitleHi}
            </div>
            <div className="text-xs mb-2" style={{ ...fontUi, color: TOKENS.chalkDim }}>
              {selectedGk?.nameHi} · {coachPlan.durationMinutes} मिनट
            </div>
            <div className="text-sm font-semibold" style={{ ...fontHi, color: TOKENS.flood }}>
              {coachPlan.sessionThreadHi}
            </div>
          </Card>

          <Card>
            <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
              आज का उद्देश्य
            </div>
            <div className="text-sm mb-3" style={{ ...fontHi, color: TOKENS.chalk }}>
              {coachPlan.sessionObjectiveHi}
            </div>
            <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
              Coach का focus
            </div>
            <div className="text-sm" style={{ ...fontHi, color: TOKENS.chalk }}>
              {coachPlan.coachFocusHi}
            </div>
          </Card>

          <Card>
            <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
              Session शुरू करने से पहले
            </div>
            <div className="text-sm" style={{ ...fontHi, color: TOKENS.chalk }}>
              {coachPlan.openingBriefHi}
            </div>
          </Card>

          {coachPlan.blocks.length === 0 && (
            <div className="text-sm" style={{ ...fontHi, color: TOKENS.chalkDim }}>
              इस समय के लिए कोई drill नहीं मिली।
            </div>
          )}

          {coachPlan.blocks.map((block) => (
            <Card key={block.order}>
              <div className="flex items-center justify-between mb-1">
                <div className="text-xs" style={{ ...fontUi, color: TOKENS.flood }}>
                  {block.order}. {SESSION_ROLE_HI[block.role] || block.role}
                </div>
                <div className="text-xs" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                  {block.durationMinutes} मिनट
                </div>
              </div>
              <div className="font-bold text-base mb-2" style={{ ...fontHi, color: TOKENS.chalk }}>
                {block.titleHi}
              </div>

              <div className="text-sm mb-3" style={{ ...fontHi, color: TOKENS.chalk }}>
                {block.learningAimHi}
              </div>

              <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                क्या देखें
              </div>
              <div className="text-sm mb-3" style={{ ...fontHi, color: TOKENS.chalk }}>
                {block.watchForHi}
              </div>

              <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                कब बोलें
              </div>
              <div className="text-sm mb-3" style={{ ...fontHi, color: TOKENS.chalk }}>
                {block.interventionGuideHi}
              </div>

              <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                Coach cue
              </div>
              <div className="text-sm italic mb-3" style={{ ...fontHi, color: TOKENS.chalk }}>
                "{block.coachCueHi}"
              </div>

              {block.coachQuestionsHi.length > 0 && (
                <>
                  <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                    पूछें
                  </div>
                  <ul className="mb-3 pl-4 list-disc">
                    {block.coachQuestionsHi.map((q, i) => (
                      <li key={i} className="text-sm" style={{ ...fontHi, color: TOKENS.chalk }}>
                        {q}
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <div className="text-xs mb-0.5" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                    आसान करना हो
                  </div>
                  <div className="text-xs" style={{ ...fontHi, color: TOKENS.chalk }}>
                    {block.easierHi}
                  </div>
                </div>
                <div>
                  <div className="text-xs mb-0.5" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                    मुश्किल करना हो
                  </div>
                  <div className="text-xs" style={{ ...fontHi, color: TOKENS.chalk }}>
                    {block.harderHi}
                  </div>
                </div>
              </div>

              {block.progressionGateHi && (
                <>
                  <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                    आगे बढ़ने का संकेत
                  </div>
                  <div className="text-xs" style={{ ...fontHi, color: TOKENS.chalkDim }}>
                    {block.progressionGateHi}
                  </div>
                </>
              )}
            </Card>
          ))}

          <Card>
            <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
              Session के अंत में पूछें
            </div>
            <ul className="pl-4 list-disc">
              {coachPlan.closingQuestionsHi.map((q, i) => (
                <li key={i} className="text-sm" style={{ ...fontHi, color: TOKENS.chalk }}>
                  {q}
                </li>
              ))}
            </ul>
          </Card>

          {coachPlan.planWarnings.length > 0 && (
            <div className="rounded-2xl p-4 border flex flex-col gap-1" style={{ borderColor: TOKENS.line }}>
              {coachPlan.planWarnings.map((w, i) => (
                <div key={i} className="text-xs" style={{ ...fontHi, color: TOKENS.chalkDim }}>
                  {w}
                </div>
              ))}
            </div>
          )}

          {!saved ? (
            <button
              onClick={handleSave}
              className="w-full rounded-2xl p-4 font-bold text-lg"
              style={{ ...fontHi, background: TOKENS.flood, color: "#251803" }}
            >
              इस Session को रखें
            </button>
          ) : (
            <div
              className="w-full rounded-2xl p-4 font-semibold text-center"
              style={{ ...fontHi, background: TOKENS.surfaceRaised, color: TOKENS.chalk }}
            >
              Session रख लिया गया।
            </div>
          )}

          <button
            onClick={() => {
              setComposition(null);
              setCoachPlan(null);
              setSaved(false);
            }}
            className="text-sm text-center px-1"
            style={{ ...fontHi, color: TOKENS.chalkDim }}
          >
            नया सुझाव बनाएँ
          </button>
        </div>
      )}
    </div>
  );
}
