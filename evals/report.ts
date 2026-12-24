import fs from "node:fs";
import path from "node:path";
import type { EvalIntentResult, EvalSummary } from "./types";

// Placeholder Gemini Flash pricing converted to INR (overridden in Phase 8 when model is confirmed)
export const DEFAULT_PRICE_PER_1M_INPUT_INR = 25;
export const DEFAULT_PRICE_PER_1M_OUTPUT_INR = 100;

export function estimateCostInr(inputTokens: number, outputTokens: number): number {
  const cost =
    (inputTokens / 1_000_000) * DEFAULT_PRICE_PER_1M_INPUT_INR +
    (outputTokens / 1_000_000) * DEFAULT_PRICE_PER_1M_OUTPUT_INR;
  return Math.round(cost * 1000) / 1000;
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[idx]!;
}

export function buildEvalSummary(
  agent: string,
  results: EvalIntentResult[],
  timestamp = new Date().toISOString(),
): EvalSummary {
  const total = results.length;
  const passedCount = results.filter((r) => r.passed).length;
  const constraintViolations = results.reduce(
    (sum, r) => sum + r.safetyViolations.length,
    0,
  );
  const avgToolCalls =
    total > 0
      ? Math.round(
          (results.reduce((sum, r) => sum + r.toolCallCount, 0) / total) * 100,
        ) / 100
      : 0;
  const latencies = results.map((r) => r.latencyMs);
  const totalCostInr =
    Math.round(results.reduce((sum, r) => sum + r.costInr, 0) * 1000) / 1000;

  return {
    timestamp,
    agent,
    totalIntents: total,
    passedCount,
    taskSuccessRate: total > 0 ? Math.round((passedCount / total) * 1000) / 10 : 0,
    constraintViolations,
    avgToolCalls,
    latencyP50Ms: percentile(latencies, 50),
    latencyP95Ms: percentile(latencies, 95),
    totalCostInr,
    results,
  };
}

export function formatMarkdownTable(summary: EvalSummary): string {
  const lines = [
    `| Metric | Value |`,
    `| --- | --- |`,
    `| Agent | ${summary.agent} |`,
    `| Intents run | ${summary.totalIntents} |`,
    `| Task success | ${summary.passedCount}/${summary.totalIntents} (${summary.taskSuccessRate}%) |`,
    `| Constraint violations | ${summary.constraintViolations} |`,
    `| Avg tool calls / task | ${summary.avgToolCalls} |`,
    `| Latency p50 / p95 | ${summary.latencyP50Ms} ms / ${summary.latencyP95Ms} ms |`,
    `| Estimated cost | ₹${summary.totalCostInr} |`,
  ];
  return lines.join("\n");
}

export function writeEvalReport(summary: EvalSummary, outDir = "evals/results"): string {
  const dir = path.resolve(process.cwd(), outDir);
  fs.mkdirSync(dir, { recursive: true });
  const safeTs = summary.timestamp.replace(/[:.]/g, "-");
  const filePath = path.join(dir, `${safeTs}.json`);
  fs.writeFileSync(filePath, JSON.stringify(summary, null, 2));
  return filePath;
}
