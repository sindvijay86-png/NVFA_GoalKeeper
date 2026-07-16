import React, { useState } from "react";
import { TOKENS, fontHi, fontUi } from "../components/designTokens.js";
import { Card } from "../components/Card.jsx";
import { ScreenHeader } from "../components/ScreenHeader.jsx";
import { CURRICULUM_CONCEPTS } from "../curriculum/index.js";
import { DIAGNOSTIC_FAILURE_SOURCE_HI, buildSessionReflectionDraft } from "../engines/index.js";
import { useRepositories } from "../repositories/index.js";

// --- SESSION REFLECTION SCREEN -------------------------------------------------
const ACTION_VS_RESULT_HI = {
  action_better_than_result: "Action Result से बेहतर दिखी",
  result_better_than_action: "Result Action से बेहतर दिखा",
  roughly_matched: "Action और Result लगभग साथ रहे",
  unclear: "Action और Result का pattern अभी साफ़ नहीं",
};
const TRANSFER_SEEN_OPTIONS = [
  { key: "yes", hi: "हाँ" },
  { key: "partly", hi: "थोड़ा" },
  { key: "no", hi: "नहीं" },
  { key: "not_judged", hi: "देख नहीं पाया" },
];

export function SessionReflectionScreen({ sessionId, goHome }) {
  const { sessionRepository, fieldSessionRepository, evidenceRepository, reflectionRepository } = useRepositories();
  const [draft, setDraft] = useState(null);
  const [transferSeen, setTransferSeen] = useState("not_judged");
  const [noteText, setNoteText] = useState("");
  const [saved, setSaved] = useState(false);

  React.useEffect(() => {
    (async () => {
      const sessionPlan = await sessionRepository.get(sessionId);
      const fieldSession = await fieldSessionRepository.get(sessionId);
      if (!sessionPlan || !fieldSession) return;
      const evidenceList = await evidenceRepository.listByGoalkeeper(fieldSession.goalkeeperId);
      const built = buildSessionReflectionDraft({ sessionPlan, fieldSession, evidenceList, now: Date.now() });
      setDraft(built);
    })();
  }, [sessionRepository, fieldSessionRepository, evidenceRepository, sessionId]);

  if (!draft) {
    return (
      <div className="pb-28">
        <ScreenHeader eyebrow="Reflection" title="Session खत्म" onBack={goHome} />
      </div>
    );
  }

  const hardestConcept = draft.hardestConceptId ? CURRICULUM_CONCEPTS.find((c) => c.id === draft.hardestConceptId) : null;

  const handleSave = async () => {
    const reflection = { ...draft, transferSeen, coachNoteHi: noteText || null };
    await reflectionRepository.save(reflection);
    setSaved(true);
  };

  return (
    <div className="pb-28">
      <ScreenHeader eyebrow="Reflection" title="Session खत्म" onBack={goHome} />
      <div className="px-5 flex flex-col gap-4">
        <Card>
          <div className="text-sm" style={{ ...fontHi, color: TOKENS.chalk }}>
            {draft.observationCount} observations रखी गईं
          </div>
          <div className="text-sm" style={{ ...fontHi, color: TOKENS.chalk }}>
            {draft.completedBlockCount} blocks पूरे हुए
          </div>
        </Card>

        {hardestConcept && (
          <Card>
            <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
              सबसे मुश्किल concept
            </div>
            <div className="text-sm font-semibold" style={{ ...fontHi, color: TOKENS.chalk }}>
              {hardestConcept.titleHi}
            </div>
          </Card>
        )}

        {draft.mainFailureSource && (
          <Card>
            <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
              बार-बार दिखी दिक्कत
            </div>
            <div className="text-sm font-semibold" style={{ ...fontHi, color: TOKENS.chalk }}>
              {DIAGNOSTIC_FAILURE_SOURCE_HI[draft.mainFailureSource]}
            </div>
          </Card>
        )}

        <Card>
          <div className="text-sm" style={{ ...fontHi, color: TOKENS.chalk }}>
            {ACTION_VS_RESULT_HI[draft.actionVsResult]}
          </div>
        </Card>

        <div>
          <div className="text-xs mb-2" style={{ ...fontHi, color: TOKENS.chalkDim }}>
            Game में transfer दिखा?
          </div>
          <div className="grid grid-cols-2 gap-2">
            {TRANSFER_SEEN_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                onClick={() => setTransferSeen(opt.key)}
                className="py-3 rounded-xl font-semibold text-sm"
                style={{
                  ...fontHi,
                  background: transferSeen === opt.key ? TOKENS.flood : TOKENS.surface,
                  color: transferSeen === opt.key ? "#251803" : TOKENS.chalk,
                }}
              >
                {opt.hi}
              </button>
            ))}
          </div>
        </div>

        <input
          type="text"
          value={noteText}
          onChange={(e) => setNoteText(e.target.value)}
          placeholder="Session का छोटा note"
          className="w-full px-3 py-3 rounded-xl text-sm"
          style={{ ...fontHi, background: TOKENS.surface, color: TOKENS.chalk, border: `1px solid ${TOKENS.line}` }}
        />

        {!saved ? (
          <button
            onClick={handleSave}
            className="w-full rounded-2xl p-4 font-bold text-lg"
            style={{ ...fontHi, background: TOKENS.flood, color: "#251803" }}
          >
            Reflection रखें
          </button>
        ) : (
          <>
            <div
              className="w-full rounded-2xl p-4 font-semibold text-center"
              style={{ ...fontHi, background: TOKENS.surfaceRaised, color: TOKENS.chalk }}
            >
              Session reflection रख लिया गया।
            </div>
            <button
              onClick={goHome}
              className="w-full rounded-2xl p-4 font-bold text-lg"
              style={{ ...fontHi, background: TOKENS.surface, color: TOKENS.chalk }}
            >
              Home पर जाएँ
            </button>
          </>
        )}
      </div>
    </div>
  );
}
