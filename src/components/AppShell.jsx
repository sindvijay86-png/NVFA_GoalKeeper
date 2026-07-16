import React, { useState, useCallback } from "react";
import { TOKENS, fontUi } from "./designTokens.js";
import { BottomNav } from "./BottomNav.jsx";
import {
  HomeScreen,
  NewSessionScreen,
  SessionComposeScreen,
  SavedSessionDetailScreen,
  FieldModeScreen,
  SessionReflectionScreen,
  ConceptLibraryScreen,
  ConceptDetailScreen,
  DrillLibraryScreen,
  DrillDetailScreen,
  GKProgressScreen,
} from "../screens/index.js";

export function AppShell() {
  const [screen, setScreen] = useState("home");
  const [selectedConceptId, setSelectedConceptId] = useState(null);
  const [selectedDrillId, setSelectedDrillId] = useState(null);
  const [selectedSessionId, setSelectedSessionId] = useState(null);

  const goTo = useCallback((key) => setScreen(key), []);
  const openConcept = useCallback((id) => {
    setSelectedConceptId(id);
    setScreen("concept-detail");
  }, []);
  const openDrill = useCallback((id) => {
    setSelectedDrillId(id);
    setScreen("drill-detail");
  }, []);
  const openSavedSession = useCallback((id) => {
    setSelectedSessionId(id);
    setScreen("session-detail");
  }, []);
  const goToFieldMode = useCallback((id) => {
    setSelectedSessionId(id);
    setScreen("field-mode");
  }, []);
  const goToReflection = useCallback((id) => {
    setSelectedSessionId(id);
    setScreen("session-reflection");
  }, []);

  let body;
  if (screen === "home") body = <HomeScreen goTo={goTo} openSavedSession={openSavedSession} />;
  else if (screen === "new-session")
    body = <NewSessionScreen goBack={() => goTo("home")} goToCompose={() => goTo("session-compose")} />;
  else if (screen === "session-compose") body = <SessionComposeScreen goBack={() => goTo("new-session")} />;
  else if (screen === "session-detail")
    body = (
      <SavedSessionDetailScreen sessionId={selectedSessionId} goBack={() => goTo("home")} goToFieldMode={goToFieldMode} />
    );
  else if (screen === "field-mode")
    body = (
      <FieldModeScreen sessionId={selectedSessionId} goBack={() => goTo("session-detail")} goToReflection={goToReflection} />
    );
  else if (screen === "session-reflection")
    body = <SessionReflectionScreen sessionId={selectedSessionId} goHome={() => goTo("home")} />;
  else if (screen === "concepts") body = <ConceptLibraryScreen goBack={() => goTo("home")} openConcept={openConcept} />;
  else if (screen === "concept-detail")
    body = <ConceptDetailScreen conceptId={selectedConceptId} goBack={() => goTo("concepts")} />;
  else if (screen === "drills") body = <DrillLibraryScreen goBack={() => goTo("home")} openDrill={openDrill} />;
  else if (screen === "drill-detail")
    body = <DrillDetailScreen drillId={selectedDrillId} goBack={() => goTo("drills")} />;
  else if (screen === "progress") body = <GKProgressScreen goBack={() => goTo("home")} />;

  return (
    <div className="min-h-screen w-full" style={{ background: TOKENS.pitch, ...fontUi }}>
      <div className="max-w-md mx-auto min-h-screen relative" style={{ background: TOKENS.pitch }}>
        {body}
        <BottomNav active={screen} onSelect={goTo} />
      </div>
    </div>
  );
}
