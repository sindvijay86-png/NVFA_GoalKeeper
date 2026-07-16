/* ----------------------------------------------------------------------------
   buildYouTubeSearchUrl — precision search query builder, NOT a curated
   link. These are bespoke drills designed for this curriculum, so no
   existing video matches any single drill exactly — fabricating a direct
   "the video for this drill" link would be a guess dressed up as a fact.
   What's honest and genuinely useful instead: build the most specific
   search query the drill's own real data supports (concept's real English
   goalkeeping term + the drill's own English title + a level-appropriate
   skill qualifier), so one tap takes the coach to a well-targeted YouTube
   search rather than a generic one.
---------------------------------------------------------------------------- */

const LEVEL_SEARCH_QUALIFIER = {
  1: "beginner",
  2: "beginner",
  3: "youth",
  4: "youth",
  5: "advanced",
  6: "advanced",
};

export function buildYouTubeSearchQuery({ drill, concept }) {
  const parts = ["goalkeeper", "football"];
  if (concept?.titleEn) parts.push(concept.titleEn);
  if (drill?.titleEn && drill.titleEn !== concept?.titleEn) parts.push(drill.titleEn);
  parts.push("training drill");
  const qualifier = drill?.level ? LEVEL_SEARCH_QUALIFIER[drill.level] : null;
  if (qualifier) parts.push(qualifier);
  return parts.join(" ");
}

export function buildYouTubeSearchUrl({ drill, concept }) {
  const query = buildYouTubeSearchQuery({ drill, concept });
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}
