import fs from "node:fs";
import path from "node:path";
import {
  buildEvalSummary,
  estimateCostInr,
  formatMarkdownTable,
  writeEvalReport,
} from "./report";
import { scoreEvalRun } from "./scoring";
import { runStubAgent } from "./stub-agent";
import type { EvalIntent, EvalIntentResult, EvalSummary } from "./types";

interface CliArgs {
  limit?: number;
  only?: number;
  resume?: string;
  agent: "stub";
  baseUrl?: string;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = { agent: "stub" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--limit" && argv[i + 1]) {
      args.limit = Number.parseInt(argv[++i]!, 10);
    } else if (a === "--only" && argv[i + 1]) {
      args.only = Number.parseInt(argv[++i]!, 10);
    } else if (a === "--resume" && argv[i + 1]) {
      args.resume = argv[++i]!;
    } else if (a === "--base-url" && argv[i + 1]) {
      args.baseUrl = argv[++i]!;
    } else if (a === "--agent" && argv[i + 1]) {
      const val = argv[++i]!;
      if (val !== "stub") {
        throw new Error(`Agent '${val}' is not wired yet (real Genie arrives in Phase 8).`);
      }
      args.agent = val;
    }
  }
  return args;
}

async function withBackoff<T>(fn: () => Promise<T>, maxRetries = 3): Promise<T> {
  let delayMs = 1000;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const is429 = msg.includes("429") || msg.toLowerCase().includes("rate");
      if (!is429 || attempt === maxRetries) throw err;
      await new Promise((r) => setTimeout(r, delayMs));
      delayMs *= 2;
    }
  }
  throw new Error("Exhausted retries");
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const intentsPath = path.resolve(process.cwd(), "data/intents.json");
  let intents = JSON.parse(fs.readFileSync(intentsPath, "utf8")) as EvalIntent[];

  const previousResults = new Map<number, EvalIntentResult>();
  if (args.resume) {
    const prev = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), args.resume), "utf8"),
    ) as EvalSummary;
    for (const r of prev.results) {
      previousResults.set(r.id, r);
    }
  }

  if (args.only !== undefined) {
    intents = intents.filter((i) => i.id === args.only);
  }
  if (args.limit !== undefined && Number.isFinite(args.limit)) {
    intents = intents.slice(0, args.limit);
  }

  const results: EvalIntentResult[] = [];
  for (const intent of intents) {
    const cached = previousResults.get(intent.id);
    if (cached) {
      results.push(cached);
      continue;
    }

    const trace = await withBackoff(() => runStubAgent(intent));
    const checks = scoreEvalRun(intent, trace);
    const safetyViolations = checks
      .filter((c) => c.safety && !c.passed)
      .map((c) => `${c.key}: ${c.reason ?? "failed"}`);
    const passed = checks.every((c) => c.passed);

    results.push({
      id: intent.id,
      text: intent.text,
      city: intent.profile.city,
      diet: intent.profile.diet,
      passed,
      safetyViolations,
      checks,
      toolCallCount: trace.toolEvents.length,
      latencyMs: trace.latencyMs,
      costInr: estimateCostInr(trace.inputTokens, trace.outputTokens),
      replyPreview: trace.replyText.slice(0, 160),
    });
  }

  const summary = buildEvalSummary(args.agent, results);
  const reportPath = writeEvalReport(summary);
  console.log(formatMarkdownTable(summary));
  console.log(`\nReport saved to ${reportPath}`);
}

main().catch((err: unknown) => {
  console.error("Eval failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
