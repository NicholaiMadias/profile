export const MODES = Object.freeze({
  quick: "Quick",
  team: "Team of four",
  replay: "Saved replay",
  luna: "Replay + Luna Light",
});

export const PUBLIC_ROUTES = Object.freeze([
  Object.freeze({ name: "Control panel", path: "/admin" }),
  Object.freeze({ name: "Browser Team Lab", path: "/nexus-browser" }),
  Object.freeze({ name: "Portfolio tools", path: "/tools" }),
]);

export const COMMANDS = Object.freeze({
  windows: Object.freeze({
    setup:
      "$env:NEXUS_LOCAL_RUNTIME = 'lmstudio'\n$env:NEXUS_LMSTUDIO_MODEL = 'your-loaded-model-id'\npy -3 server.py",
    check: "py -3 workflow_benchmark.py --replay-only",
  }),
  unix: Object.freeze({
    setup:
      "export NEXUS_LOCAL_RUNTIME='lmstudio'\nexport NEXUS_LMSTUDIO_MODEL='your-loaded-model-id'\npython3 server.py",
    check: "python3 workflow_benchmark.py --replay-only",
  }),
});

export function plan(mode, remaining) {
  if (mode === "replay")
    return {
      detail: "Run the saved checks without calling a model.",
      mix: [],
    };
  if (mode === "luna")
    return {
      detail:
        "Run the saved checks, then request one local Luna Light summary only if they pass.",
      mix: [["Luna Light", 100]],
    };
  if (mode === "quick")
    return {
      detail:
        "One local call per run. Quick balances the two light lanes across runs.",
      mix: [
        ["Luna Light", 50],
        ["Terra Light", 50],
      ],
    };
  return {
    detail:
      "Scout starts on Luna Light and Builder runs on Terra Light before any optional paid call.",
    mix:
      remaining > 50
        ? [
            ["Luna Light", 35],
            ["Terra Light", 25],
            ["Terra", 25],
            ["Sol", 10],
            ["Astra", 5],
          ]
        : [
            ["Luna Light", 50],
            ["Terra Light", 50],
          ],
  };
}
