export const LEVELS = [
  { level: 1, key: "understand", hi: "समझो" },
  { level: 2, key: "build_action", hi: "तरीका बनाओ" },
  { level: 3, key: "read_cues", hi: "संकेत पढ़ो" },
  { level: 4, key: "add_pressure", hi: "दबाव बढ़ाओ" },
  { level: 5, key: "decide", hi: "फैसला करो" },
  { level: 6, key: "game_test", hi: "खेल में दिखाओ" },
];

// The five real failure sources. This is the set drill.failureSources[] and
// the validator are checked against — "no major issue" is NOT one of them,
// it's a reflection-flow answer, not a property a drill can have.
export const FAILURE_SOURCES = [
  { key: "information", hi: "खेल पढ़ने में" },
  { key: "position", hi: "जगह लेने में" },
  { key: "decision", hi: "फैसला लेने में" },
  { key: "execution", hi: "तकनीक करने में" },
  { key: "communication", hi: "बात/दिशा देने में" },
];

// Reflection Question 2 offers the five real sources plus an explicit
// "no major issue" out. Deferred (reflection flow isn't built until a later
// pass) but the constant is defined now so it's ready and doesn't leak into
// FAILURE_SOURCES / curriculum validation above.
export const REFLECTION_FAILURE_OPTIONS = [
  ...FAILURE_SOURCES,
  { key: "none", hi: "कोई बड़ी दिक्कत नहीं" },
];

export const ACTION_RESULTS = [
  { key: "success", hi: "सफल" },
  { key: "partial", hi: "आंशिक" },
  { key: "failure", hi: "असफल" },
];

export const PHASES = [
  { key: "in_possession", hi: "हमारे पास गेंद" },
  { key: "defence_to_attack", hi: "गेंद जीती — हमला शुरू" },
  { key: "out_of_possession", hi: "उनके पास गेंद" },
  { key: "attack_to_defence", hi: "गेंद खोई — तुरंत बचाव" },
];

export const NEXT_ACTIONS = [
  { key: "repeat", hi: "फिर करें" },
  { key: "vary", hi: "इसी concept को नए drill में करें" },
  { key: "progress", hi: "अगले स्तर पर जाएँ" },
  { key: "regress", hi: "दिक्कत को सरल करके देखें" },
];

export const FAMILIES = [
  { id: "handling-saving", hi: "गेंद संभालना और बचाव", purposeHi: "Ball को रोकना, पकड़ना और dive करना" },
  { id: "goal-danger-space", hi: "Goal और खतरे की जगह", purposeHi: "Position, angle और Goal के आगे की space" },
  { id: "second-action-team", hi: "दूसरी Action और Team", purposeHi: "Recovery, communication और आगे बढ़कर defend करना" },
  { id: "feet-distribution", hi: "पैर और Distribution", purposeHi: "Receive, pass और attack शुरू करना" },
  { id: "transition-game", hi: "Transition और Game", purposeHi: "Ball जीतने या खोने के बाद अगली game picture पढ़ना" },
];
// All five family IDs are now canonical: handling-saving (Payload 1),
// goal-danger-space / second-action-team (Payload 2), feet-distribution
// (Payload 4), transition-game (Payload 5). No placeholders remain.
