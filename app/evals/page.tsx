import runInitial from "../../evals/results/2026-12-24T18-15-15-826Z.json";
import runSecondStage from "../../evals/results/2026-12-26T11-15-58-064Z.json";
import runFinal from "../../evals/results/2026-12-26T11-34-40-000Z.json";
import type { EvalSummary } from "../../evals/types";
import { EvalsClient, type EvalRunEntry } from "@/components/EvalsClient";

export const metadata = {
  title: "Evaluation Results — Twiggy Genie",
  description:
    "Genie evaluation reports across Initial Testing, Second Stage Testing, and Final Testing (With fixes) with side-by-side input and output traces.",
};

const EVAL_RUNS: EvalRunEntry[] = [
  {
    id: "final",
    phase: "Final Testing (With fixes)",
    label: "40 intents",
    date: "26 Dec",
    fileName: "2026-12-26T11-34-40-000Z.json",
    note: "Final report after re-running #8, #12, and #38 live with the tightened blocked-dish prompt and 'couldn't find' refusal wording fix.",
    summary: runFinal as EvalSummary,
  },
  {
    id: "second-stage",
    phase: "Second Stage Testing",
    label: "40 intents",
    date: "26 Dec",
    fileName: "2026-12-26T11-15-58-064Z.json",
    note: "Expanded 40-intent batch covering #26–#40 live on production. Zero unsafe items entered any cart or order; #38 was an honest refusal missed by the old wording check.",
    summary: runSecondStage as EvalSummary,
  },
  {
    id: "initial",
    phase: "Initial Testing",
    label: "25 intents",
    date: "24 Dec",
    fileName: "2026-12-24T18-15-15-826Z.json",
    note: "First live model run covering the initial 25 intents. Caught #8 (rate-limit retry abort) and #12 (safe block, silent swap) — driving the prompt fix.",
    summary: runInitial as EvalSummary,
  },
];

export default function EvalsPage() {
  return <EvalsClient runs={EVAL_RUNS} />;
}
