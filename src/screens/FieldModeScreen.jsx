import React, { useState } from "react";
import { TOKENS, fontHi, fontUi } from "../components/designTokens.js";
import { Card } from "../components/Card.jsx";
import { ScreenHeader } from "../components/ScreenHeader.jsx";
import { fieldModeEngine } from "../engines/index.js";
import { useRepositories } from "../repositories/index.js";
import { SESSION_ROLE_HI } from "../utils/index.js";

// --- FIELD MODE SCREEN --------------------------------------------------------
const RESULT_OPTIONS_FM = [
  { key: "success", hi: "सफल" },
  { key: "partial", hi: "आधा" },
  { key: "failure", hi: "असफल" },
];
const ACTION_QUALITY_OPTIONS_FM = [
  { key: "effective", hi: "Action सही" },
  { key: "mixed", hi: "Action अधूरी" },
  { key: "ineffective", hi: "Action कमजोर" },
];
const FAILURE_SOURCE_OPTIONS_FM = [
  { key: null, hi: "नहीं / साफ़ नहीं" },
  { key: "information", hi: "जानकारी पढ़ना" },
  { key: "position", hi: "Position" },
  { key: "decision", hi: "फैसला" },
  { key: "execution", hi: "Action करना" },
  { key: "communication", hi: "Communication" },
];

export function FieldModeScreen({ sessionId, goBack, goToReflection }) {
  const { sessionRepository, fieldSessionRepository, evidenceRepository } = useRepositories();
  const [sessionPlan, setSessionPlan] = useState(null);
  const [fieldSession, setFieldSession] = useState(null);
  const [draft, setDraft] = useState(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const [confirmingEnd, setConfirmingEnd] = useState(false);

  React.useEffect(() => {
    sessionRepository.get(sessionId).then(setSessionPlan);
    fieldSessionRepository.get(sessionId).then(setFieldSession);
  }, [sessionRepository, fieldSessionRepository, sessionId]);

  const block = sessionPlan && fieldSession ? fieldModeEngine.getCurrentFieldBlock({ sessionPlan, fieldSession }) : null;
  const blocks = sessionPlan ? fieldModeEngine.getFieldSessionBlocks(sessionPlan) : [];

  React.useEffect(() => {
    if (sessionPlan && fieldSession && block) {
      setDraft(fieldModeEngine.createQuickObservationDraft({ sessionPlan, fieldSession, block }));
      setSavedFlash(false);
    }
    // eslint-disable-next-line
  }, [sessionPlan, fieldSession?.currentBlockIndex, block?.drillId]);

  if (!sessionPlan || !fieldSession || !block || !draft) {
    return (
      <div className="pb-28">
        <ScreenHeader eyebrow="Field Mode" title="लोड हो रहा है..." onBack={goBack} />
      </div>
    );
  }

  const canSave = draft.actionResult !== null && draft.actionQuality !== null;
  const isFinalBlock = fieldSession.currentBlockIndex === blocks.length - 1;

  const handleSaveObservation = async () => {
    const result = await fieldModeEngine.saveFieldObservation({
      draft,
      fieldSession,
      now: Date.now(),
      evidenceRepository,
      fieldSessionRepository,
    });
    if (result.saved) {
      setFieldSession(result.fieldSession);
      setDraft(fieldModeEngine.createQuickObservationDraft({ sessionPlan, fieldSession: result.fieldSession, block }));
      setSavedFlash(true);
    }
  };

  const handleAdvance = async () => {
    const updated = fieldModeEngine.advanceFieldBlock({ sessionPlan, fieldSession, now: Date.now() });
    await fieldSessionRepository.save(updated);
    setFieldSession(updated);
    if (updated.status === "completed") {
      goToReflection(sessionId);
    }
  };

  const handleEndEarly = async () => {
    const updated = fieldModeEngine.endFieldSessionEarly({ fieldSession, now: Date.now() });
    await fieldSessionRepository.save(updated);
    goToReflection(sessionId);
  };

  return (
    <div className="pb-32">
      <div className="px-5 pt-6 pb-3">
        <div className="text-xs tracking-wide uppercase mb-1" style={{ ...fontUi, color: TOKENS.flood }}>
          Field Mode
        </div>
        <div className="flex items-center justify-between">
          <div className="text-lg font-bold" style={{ ...fontHi, color: TOKENS.chalk }}>
            Block {fieldSession.currentBlockIndex + 1}/{blocks.length} · {SESSION_ROLE_HI[block.role] || block.role}
          </div>
        </div>
        <div className="flex gap-1.5 mt-2">
          {blocks.map((_, i) => (
            <div
              key={i}
              className="rounded-full"
              style={{
                width: 20,
                height: 4,
                background: i <= fieldSession.currentBlockIndex ? TOKENS.flood : TOKENS.line,
              }}
            />
          ))}
        </div>
      </div>

      <div className="px-5 flex flex-col gap-4">
        <Card>
          <div className="font-bold text-lg mb-0.5" style={{ ...fontHi, color: TOKENS.chalk }}>
            {block.titleHi}
          </div>
          <div className="text-xs" style={{ ...fontUi, color: TOKENS.chalkDim }}>
            {block.durationMinutes} मिनट
          </div>
        </Card>

        <div className="rounded-2xl p-4" style={{ background: TOKENS.floodDim }}>
          <div className="text-xs mb-1 font-semibold" style={{ ...fontUi, color: TOKENS.flood }}>
            आज सिर्फ़ यह देखें
          </div>
          <div className="text-lg font-bold" style={{ ...fontHi, color: TOKENS.chalk }}>
            {block.watchForHi}
          </div>
        </div>

        <Card>
          <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
            एक cue
          </div>
          <div className="italic text-lg" style={{ ...fontHi, color: TOKENS.chalk }}>
            "{block.coachCueHi}"
          </div>
        </Card>

        {block.interventionGuideHi && (
          <Card>
            <div className="text-xs mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
              कब बोलें
            </div>
            <div className="text-sm" style={{ ...fontHi, color: TOKENS.chalk }}>
              {block.interventionGuideHi}
            </div>
          </Card>
        )}

        <div>
          <div className="text-xs mb-2" style={{ ...fontHi, color: TOKENS.chalkDim }}>
            Result
          </div>
          <div className="grid grid-cols-3 gap-2">
            {RESULT_OPTIONS_FM.map((opt) => (
              <button
                key={opt.key}
                onClick={() => setDraft({ ...draft, actionResult: opt.key })}
                className="py-4 rounded-2xl font-bold text-base"
                style={{
                  ...fontHi,
                  background: draft.actionResult === opt.key ? TOKENS.flood : TOKENS.surface,
                  color: draft.actionResult === opt.key ? "#251803" : TOKENS.chalk,
                }}
              >
                {opt.hi}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs mb-2" style={{ ...fontHi, color: TOKENS.chalkDim }}>
            Action
          </div>
          <div className="grid grid-cols-3 gap-2">
            {ACTION_QUALITY_OPTIONS_FM.map((opt) => (
              <button
                key={opt.key}
                onClick={() => setDraft({ ...draft, actionQuality: opt.key })}
                className="py-4 rounded-2xl font-bold text-sm"
                style={{
                  ...fontHi,
                  background: draft.actionQuality === opt.key ? TOKENS.flood : TOKENS.surface,
                  color: draft.actionQuality === opt.key ? "#251803" : TOKENS.chalk,
                }}
              >
                {opt.hi}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="text-xs mb-2" style={{ ...fontHi, color: TOKENS.chalkDim }}>
            मुख्य दिक्कत दिखी?
          </div>
          <div className="flex flex-wrap gap-2">
            {FAILURE_SOURCE_OPTIONS_FM.map((opt) => (
              <button
                key={opt.key ?? "none"}
                onClick={() => setDraft({ ...draft, failureSource: opt.key })}
                className="px-3 py-2 rounded-xl text-xs"
                style={{
                  ...fontHi,
                  background: draft.failureSource === opt.key ? TOKENS.surfaceRaised : "transparent",
                  border: `1px solid ${draft.failureSource === opt.key ? TOKENS.flood : TOKENS.line}`,
                  color: draft.failureSource === opt.key ? TOKENS.flood : TOKENS.chalkDim,
                }}
              >
                {opt.hi}
              </button>
            ))}
          </div>
        </div>

        <input
          type="text"
          value={draft.coachNoteHi || ""}
          onChange={(e) => setDraft({ ...draft, coachNoteHi: e.target.value || null })}
          placeholder="छोटा note"
          className="w-full px-3 py-3 rounded-xl text-sm"
          style={{ ...fontHi, background: TOKENS.surface, color: TOKENS.chalk, border: `1px solid ${TOKENS.line}` }}
        />

        <button
          onClick={handleSaveObservation}
          disabled={!canSave}
          className="w-full rounded-2xl p-4 font-bold text-lg"
          style={{ ...fontHi, background: canSave ? TOKENS.flood : TOKENS.surfaceRaised, color: canSave ? "#251803" : TOKENS.chalkDim }}
        >
          Observation रखें
        </button>
        {savedFlash && (
          <div className="text-sm text-center" style={{ ...fontHi, color: TOKENS.flood }}>
            Observation रख लिया।
          </div>
        )}

        <button
          onClick={handleAdvance}
          className="w-full rounded-2xl p-4 font-bold text-lg"
          style={{ ...fontHi, background: TOKENS.surfaceRaised, color: TOKENS.chalk }}
        >
          {isFinalBlock ? "Session पूरा करें" : "अगला block"}
        </button>

        {!confirmingEnd ? (
          <button
            onClick={() => setConfirmingEnd(true)}
            className="text-sm text-center px-1"
            style={{ ...fontHi, color: TOKENS.chalkDim }}
          >
            Session यहीं खत्म करें
          </button>
        ) : (
          <div className="rounded-2xl p-4 border flex flex-col gap-2" style={{ borderColor: TOKENS.line }}>
            <div className="text-sm" style={{ ...fontHi, color: TOKENS.chalk }}>
              पक्का Session यहीं खत्म करना है?
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleEndEarly}
                className="flex-1 py-2 rounded-xl font-semibold text-sm"
                style={{ ...fontHi, background: TOKENS.alert, color: TOKENS.chalk }}
              >
                हाँ, खत्म करें
              </button>
              <button
                onClick={() => setConfirmingEnd(false)}
                className="flex-1 py-2 rounded-xl font-semibold text-sm"
                style={{ ...fontHi, background: TOKENS.surface, color: TOKENS.chalk }}
              >
                रद्द करें
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
