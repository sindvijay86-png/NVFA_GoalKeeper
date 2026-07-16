import React, { useState } from "react";
import { TOKENS, fontHi, fontUi } from "../components/designTokens.js";
import { Card } from "../components/Card.jsx";
import { ScreenHeader } from "../components/ScreenHeader.jsx";
import { fieldModeEngine } from "../engines/index.js";
import { useRepositories } from "../repositories/index.js";

// --- SAVED SESSION DETAIL SCREEN ---------------------------------------------
export function SavedSessionDetailScreen({ sessionId, goBack, goToFieldMode }) {
  const { sessionRepository, fieldSessionRepository, goalkeeperRepository } = useRepositories();
  const [sessionPlan, setSessionPlan] = useState(null);
  const [goalkeepers, setGoalkeepers] = useState([]);
  const [alreadyCompleted, setAlreadyCompleted] = useState(false);
  const [starting, setStarting] = useState(false);

  React.useEffect(() => {
    sessionRepository.get(sessionId).then(setSessionPlan);
    goalkeeperRepository.list().then(setGoalkeepers);
  }, [sessionRepository, goalkeeperRepository, sessionId]);

  const handleStartFieldMode = async () => {
    if (!sessionPlan) return;
    setStarting(true);
    setAlreadyCompleted(false);

    let fs = await fieldSessionRepository.get(sessionPlan.id).catch(() => null);
    if (!fs) {
      fs = fieldModeEngine.createFieldSessionState({ sessionPlan, now: Date.now() });
      if (fs) await fieldSessionRepository.save(fs);
    }
    if (!fs) {
      setStarting(false);
      return;
    }

    if (fs.status === "completed") {
      setAlreadyCompleted(true);
      setStarting(false);
      return;
    }
    if (fs.status === "not_started") {
      fs = fieldModeEngine.startFieldSession({ fieldSession: fs, now: Date.now() });
      await fieldSessionRepository.save(fs);
    }
    // if already active, resume as-is

    setStarting(false);
    goToFieldMode(sessionPlan.id);
  };

  if (!sessionPlan) {
    return (
      <div className="pb-28">
        <ScreenHeader eyebrow="Session" title="Session खोलें" onBack={goBack} />
      </div>
    );
  }

  const gk = goalkeepers.find((g) => g.id === (sessionPlan.goalkeeperIds || [])[0]);
  const coachPlan = sessionPlan.coachPlan;
  const canFieldMode = fieldModeEngine.getFieldSessionBlocks(sessionPlan).length > 0;

  return (
    <div className="pb-28">
      <ScreenHeader eyebrow="Session" title={coachPlan?.sessionTitleHi || "GK Session"} onBack={goBack} />
      <div className="px-5 flex flex-col gap-4">
        <Card>
          <div className="text-sm" style={{ ...fontHi, color: TOKENS.chalkDim }}>
            {gk?.nameHi} · {sessionPlan.plannedMinutes} मिनट
          </div>
          {coachPlan?.sessionThreadHi && (
            <div className="text-sm font-semibold mt-1" style={{ ...fontHi, color: TOKENS.flood }}>
              {coachPlan.sessionThreadHi}
            </div>
          )}
        </Card>

        {coachPlan && (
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
        )}

        {alreadyCompleted && (
          <div className="text-sm text-center" style={{ ...fontHi, color: TOKENS.chalkDim }}>
            यह Session पूरा हो चुका है।
          </div>
        )}

        {canFieldMode && !alreadyCompleted && (
          <button
            onClick={handleStartFieldMode}
            disabled={starting}
            className="w-full rounded-2xl p-4 font-bold text-lg"
            style={{ ...fontHi, background: TOKENS.flood, color: "#251803", opacity: starting ? 0.6 : 1 }}
          >
            Field Mode शुरू करें
          </button>
        )}
      </div>
    </div>
  );
}
