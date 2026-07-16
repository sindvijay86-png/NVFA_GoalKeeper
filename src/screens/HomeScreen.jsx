import React, { useState } from "react";
import { PlusCircle, ChevronRight, BookOpen, Library, UserRound } from "lucide-react";
import { TOKENS, fontHi, fontUi } from "../components/designTokens.js";
import { Card } from "../components/Card.jsx";
import { CURRICULUM_CONCEPTS, CURRICULUM_DRILLS } from "../curriculum/index.js";
import { PILOT_COACH_NAME_HI } from "../data/index.js";
import { useRepositories } from "../repositories/index.js";

export function HomeScreen({ goTo, openSavedSession }) {
  const { sessionRepository, goalkeeperRepository } = useRepositories();
  const [savedSessions, setSavedSessions] = useState([]);
  const [goalkeepers, setGoalkeepers] = useState([]);

  React.useEffect(() => {
    sessionRepository.list().then(setSavedSessions);
    goalkeeperRepository.list().then(setGoalkeepers);
  }, [sessionRepository, goalkeeperRepository]);

  return (
    <div className="pb-28">
      <div className="px-5 pt-8 pb-5">
        <div className="text-xs tracking-wide uppercase mb-1" style={{ ...fontUi, color: TOKENS.chalkDim }}>
          NVFA GK Coach
        </div>
        <h1 className="text-3xl font-extrabold leading-tight" style={{ ...fontHi, color: TOKENS.chalk }}>
          आज किस पर काम करना है?
        </h1>
        <div className="text-sm mt-1" style={{ ...fontHi, color: TOKENS.chalkDim }}>
          {PILOT_COACH_NAME_HI} के लिए GK coaching workspace
        </div>
      </div>

      <div className="px-5">
        <button
          onClick={() => goTo("new-session")}
          className="w-full rounded-2xl p-5 flex items-center justify-between active:scale-[0.99] transition"
          style={{ background: TOKENS.flood }}
        >
          <div className="text-left">
            <div className="text-sm font-semibold" style={{ ...fontUi, color: "#3A2405" }}>
              शुरू करें
            </div>
            <div className="text-xl font-bold" style={{ ...fontHi, color: "#251803" }}>
              + नया GK Session
            </div>
          </div>
          <PlusCircle size={28} color="#251803" />
        </button>
      </div>

      {savedSessions.length > 0 && (
        <div className="px-5 mt-8">
          <div className="text-xs tracking-wide uppercase mb-3" style={{ ...fontUi, color: TOKENS.chalkDim }}>
            रखे हुए Sessions
          </div>
          <div className="flex flex-col gap-2">
            {savedSessions.map((s) => {
              const gk = goalkeepers.find((g) => g.id === (s.goalkeeperIds || [])[0]);
              const titleHi = s.coachPlan?.sessionTitleHi || "GK Session";
              return (
                <Card key={s.id} onClick={() => openSavedSession(s.id)} className="!flex-row items-center justify-between">
                  <div>
                    <div className="font-semibold" style={{ ...fontHi, color: TOKENS.chalk }}>
                      {titleHi}
                    </div>
                    <div className="text-xs mt-0.5" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                      {gk?.nameHi} · {s.plannedMinutes} मिनट
                    </div>
                  </div>
                  <ChevronRight size={18} color={TOKENS.chalkDim} />
                </Card>
              );
            })}
          </div>
        </div>
      )}

      <div className="px-5 mt-8">
        <div className="text-xs tracking-wide uppercase mb-3" style={{ ...fontUi, color: TOKENS.chalkDim }}>
          टीम पर एक नज़र
        </div>
        <div className="grid grid-cols-1 gap-3">
          <Card onClick={() => goTo("progress")} className="flex items-center justify-between !flex-row">
            <div className="flex items-center gap-3">
              <div className="rounded-xl p-2" style={{ background: TOKENS.surfaceRaised }}>
                <UserRound size={20} color={TOKENS.flood} />
              </div>
              <div>
                <div className="font-semibold" style={{ ...fontHi, color: TOKENS.chalk }}>
                  GK Progress
                </div>
                <div className="text-sm" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                  हर GK, हर concept — अलग-अलग स्तर
                </div>
              </div>
            </div>
            <ChevronRight size={18} color={TOKENS.chalkDim} />
          </Card>

          <Card onClick={() => goTo("concepts")} className="flex items-center justify-between !flex-row">
            <div className="flex items-center gap-3">
              <div className="rounded-xl p-2" style={{ background: TOKENS.surfaceRaised }}>
                <BookOpen size={20} color={TOKENS.flood} />
              </div>
              <div>
                <div className="font-semibold" style={{ ...fontHi, color: TOKENS.chalk }}>
                  Concept Library
                </div>
                <div className="text-sm" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                  {CURRICULUM_CONCEPTS.length}/20 concepts अभी जुड़े हैं
                </div>
              </div>
            </div>
            <ChevronRight size={18} color={TOKENS.chalkDim} />
          </Card>

          <Card onClick={() => goTo("drills")} className="flex items-center justify-between !flex-row">
            <div className="flex items-center gap-3">
              <div className="rounded-xl p-2" style={{ background: TOKENS.surfaceRaised }}>
                <Library size={20} color={TOKENS.flood} />
              </div>
              <div>
                <div className="font-semibold" style={{ ...fontHi, color: TOKENS.chalk }}>
                  GK Drill Library
                </div>
                <div className="text-sm" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                  {CURRICULUM_DRILLS.length}/100 drills अभी जुड़े हैं
                </div>
              </div>
            </div>
            <ChevronRight size={18} color={TOKENS.chalkDim} />
          </Card>
        </div>
      </div>
    </div>
  );
}
