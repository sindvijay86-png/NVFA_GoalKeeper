/* ----------------------------------------------------------------------------
   DRILL_DIAGRAMS — pilot batch (10 drills).

   Keyed by drillId. Each diagram is an original visual synthesis of that
   drill's own existing setupHi/equipment/stepsHi text (see drills.js) — it
   describes the SAME setup already approved in the curriculum, just drawn
   instead of only written. Nothing here invents new drill mechanics.

   Coordinate system: x 0-100 (left-right), y 0-100 (0 = goal line, 100 = far
   from goal). Not every drill has an entry yet — DrillDiagram renders
   nothing for drills without one, same graceful-absence pattern as
   videoUrl.
---------------------------------------------------------------------------- */
export const DRILL_DIAGRAMS = {
  // Stand and Set — GK in goal, coach 5-8m out with ball, no shot yet.
  "gk-ready-01": {
    elements: [
      { type: "goal", x: 50, y: 6 },
      { type: "gk", x: 50, y: 18 },
      { type: "coach", x: 50, y: 62 },
      { type: "ball", x: 50, y: 58 },
      { type: "arrow", from: { x: 35, y: 62 }, to: { x: 65, y: 62 }, style: "movement" },
    ],
    noteHi: "Coach गेंद के साथ सामने खड़ा — शुरुआत में shot नहीं, सिर्फ़ position।",
  },

  // Recognise Ball Height — coach serves at three different heights.
  "gk-handling-01": {
    elements: [
      { type: "goal", x: 50, y: 6 },
      { type: "gk", x: 50, y: 22 },
      { type: "coach", x: 50, y: 55 },
      { type: "ball", x: 50, y: 48, label: "ऊँची" },
      { type: "ball", x: 42, y: 50, label: "मध्यम" },
      { type: "ball", x: 58, y: 52, label: "नीची" },
    ],
    noteHi: "Coach 4–6 मीटर से तीन अलग heights पर गेंद देता है।",
  },

  // Low Ball Line — two cone lanes, coach rolls the ball on the ground.
  "gk-lowball-01": {
    elements: [
      { type: "goal", x: 50, y: 6 },
      { type: "gk", x: 50, y: 20 },
      { type: "cone", x: 35, y: 35 },
      { type: "cone", x: 35, y: 50 },
      { type: "cone", x: 65, y: 35 },
      { type: "cone", x: 65, y: 50 },
      { type: "coach", x: 50, y: 60 },
      { type: "ball", x: 50, y: 55 },
      { type: "arrow", from: { x: 50, y: 55 }, to: { x: 50, y: 22 }, style: "roll" },
    ],
    noteHi: "दो cone lanes (left/right) के बीच से coach गेंद ground roll करता है।",
  },

  // Approach and Control — GK vs attacker dribbling in from distance.
  "gk-1v1-01": {
    elements: [
      { type: "goal", x: 50, y: 6 },
      { type: "gk", x: 50, y: 20 },
      { type: "attacker", x: 50, y: 80 },
      { type: "ball", x: 50, y: 84 },
      { type: "arrow", from: { x: 50, y: 78 }, to: { x: 50, y: 35 }, style: "movement" },
    ],
    noteHi: "Attacker 12–18 मीटर से controlled dribble करता है — शुरुआत में shot नहीं।",
  },

  // Ball Goal Me — coach places the ball at central and wide static spots.
  "gk-position-01": {
    elements: [
      { type: "goal", x: 50, y: 6 },
      { type: "gk", x: 50, y: 20 },
      { type: "ball", x: 50, y: 60, label: "central" },
      { type: "ball", x: 25, y: 55, label: "wide-left" },
      { type: "ball", x: 75, y: 55, label: "wide-right" },
    ],
    noteHi: "गेंद हर बार एक अलग static position पर — GK हर बार नई angle पर Set होता है।",
  },

  // What After the Save? — two ball positions either side of the GK.
  "gk-recovery-01": {
    elements: [
      { type: "goal", x: 50, y: 6 },
      { type: "gk", x: 50, y: 22 },
      { type: "coach", x: 50, y: 55 },
      { type: "ball", x: 30, y: 48, label: "left" },
      { type: "ball", x: 70, y: 48, label: "right" },
    ],
    noteHi: "Save के बाद GK को तुरंत अगली ball-side picture में Set होना है।",
  },

  // Name and One Message — GK behind, small group in front.
  "gk-comm-01": {
    elements: [
      { type: "goal", x: 50, y: 6 },
      { type: "gk", x: 50, y: 20 },
      { type: "player", x: 35, y: 45, team: "a" },
      { type: "player", x: 50, y: 50, team: "a" },
      { type: "player", x: 65, y: 45, team: "a" },
    ],
    noteHi: "GK central position से एक player का नाम लेकर एक साफ़ message देता है।",
  },

  // Where Does the Ball Need to Arrive? — left/central/right pass targets.
  "gk-pass-01": {
    elements: [
      { type: "goal", x: 50, y: 6 },
      { type: "gk", x: 50, y: 22 },
      { type: "ball", x: 50, y: 22 },
      { type: "target", x: 20, y: 65, label: "left" },
      { type: "target", x: 50, y: 70, label: "central" },
      { type: "target", x: 80, y: 65, label: "right" },
      { type: "arrow", from: { x: 50, y: 25 }, to: { x: 20, y: 62 }, style: "pass" },
      { type: "arrow", from: { x: 50, y: 25 }, to: { x: 50, y: 67 }, style: "pass" },
      { type: "arrow", from: { x: 50, y: 25 }, to: { x: 80, y: 62 }, style: "pass" },
    ],
    noteHi: "GK को तीन options में से सही, useful receiving space चुननी है।",
  },

  // Where Should the Throw Arrive? — same target picture, thrown not passed.
  "gk-throw-01": {
    elements: [
      { type: "goal", x: 50, y: 6 },
      { type: "gk", x: 50, y: 22, label: "GK" },
      { type: "ball", x: 53, y: 20 },
      { type: "target", x: 20, y: 60, label: "left" },
      { type: "target", x: 50, y: 65, label: "central" },
      { type: "target", x: 80, y: 60, label: "right" },
      { type: "arrow", from: { x: 50, y: 25 }, to: { x: 80, y: 57 }, style: "pass" },
    ],
    noteHi: "गेंद हाथ में — throw के लिए भी वही सवाल: कहाँ पहुँचना useful है?",
  },

  // Whose Ball Is It? — small possession area, GK outside/behind one team.
  "gk-transition-01": {
    elements: [
      { type: "goal", x: 50, y: 6 },
      { type: "gk", x: 50, y: 22 },
      { type: "zone", x: 25, y: 40, width: 50, height: 40 },
      { type: "player", x: 38, y: 50, team: "a" },
      { type: "player", x: 55, y: 55, team: "a" },
      { type: "player", x: 45, y: 65, team: "b" },
      { type: "player", x: 62, y: 48, team: "b" },
    ],
    noteHi: "छोटे possession area में दो टीमें — GK बाहर/पीछे से देखता है कि गेंद किसकी है।",
  },
};
