import { createFileRoute } from "@tanstack/react-router";

import { Game } from "@/game/Game";

const TITLE = "BATTLEZONE: Last Survivor — 3D Battle Royale";
const DESCRIPTION =
  "Drop onto Ember Isle in BATTLEZONE: Last Survivor, a 3D battle royale played in the browser. Pick your trooper, your mode and your map.";

// The game draws with WebGL, which only exists in the browser, so this route skips server rendering.
export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Game,
});
