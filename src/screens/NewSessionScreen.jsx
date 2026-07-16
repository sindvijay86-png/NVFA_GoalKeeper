import React from "react";
import { Sparkles, Target, Flag } from "lucide-react";
import { TOKENS, fontHi, fontUi } from "../components/designTokens.js";
import { Card } from "../components/Card.jsx";
import { ScreenHeader } from "../components/ScreenHeader.jsx";

// --- NEW SESSION ENTRY ROUTES ------------------------------------------------
export function NewSessionScreen({ goBack, goToCompose }) {
  const routes = [
    {
      key: "app-suggests",
      titleHi: "App सुझाए",
      descHi: "पिछली training और GK progress देखकर 3 सुझाव पाएँ।",
      icon: Sparkles,
      onClick: goToCompose,
    },
    {
      key: "pick-concept",
      titleHi: "मैं concept चुनूँ",
      descHi: "आज आपको पता है किस पर काम करना है।",
      icon: Target,
      onClick: () => {},
    },
    {
      key: "match-problem",
      titleHi: "Match में समस्या दिखी",
      descHi: "जो match या training में देखा, उससे session बनाएँ।",
      icon: Flag,
      onClick: () => {},
    },
  ];
  return (
    <div className="pb-28">
      <ScreenHeader eyebrow="नया Session" title="कैसे शुरू करें?" onBack={goBack} />
      <div className="px-5 flex flex-col gap-3">
        {routes.map((r) => (
          <Card key={r.key} onClick={r.onClick} className="flex items-start gap-3 !flex-row">
            <div className="rounded-xl p-2 shrink-0" style={{ background: TOKENS.surfaceRaised }}>
              <r.icon size={20} color={TOKENS.flood} />
            </div>
            <div>
              <div className="font-bold text-lg" style={{ ...fontHi, color: TOKENS.chalk }}>
                {r.titleHi}
              </div>
              <div className="text-sm mt-0.5" style={{ ...fontUi, color: TOKENS.chalkDim }}>
                {r.descHi}
              </div>
            </div>
          </Card>
        ))}
        <div
          className="rounded-2xl p-4 border text-sm mt-2"
          style={{ ...fontHi, borderColor: TOKENS.line, color: TOKENS.chalkDim }}
        >
          अभी "App सुझाए" तैयार है — बाकी दो रास्ते जल्द जुड़ेंगे।
        </div>
      </div>
    </div>
  );
}
