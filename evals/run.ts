import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { runGenieEvalAgent } from "./genie-agent";
import {
  buildEvalSummary,
  estimateCostInr,
  formatMarkdownTable,
  writeEvalReport,
} from "./report";
import { scoreEvalRun } from "./scoring";
import { runStubAgent } from "./stub-agent";
import type { EvalIntent, EvalIntentResult, EvalSummary } from "./types";

dotenv.config({ path: ".env.local" });
dotenv.config();

interface CliArgs {
  limit?: number;
  only?: number;
  resume?: string;
  agent: "stub" | "genie";
  baseUrl: string;
}

function parseArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    agent: "stub",
    baseUrl: process.env.APP_URL ?? "http://localhost:3000",
  };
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
      if (val !== "stub" && val !== "genie") {
        throw new Error(`Unknown agent '${val}'. Use 'stub' or 'genie'.`);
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

    let resultItem: EvalIntentResult;
    try {
      const trace = await withBackoff(() =>
        args.agent === "genie"
          ? runGenieEvalAgent(intent, {
              baseUrl: args.baseUrl,
              env: {
                LLM_PROVIDER:
                  process.env.LLM_PROVIDER === "groq" ||
                  process.env.LLM_PROVIDER === "openrouter"
                    ? process.env.LLM_PROVIDER
                    : "google",
                LLM_MODEL: process.env.LLM_MODEL || undefined,
                LLM_FALLBACKS: (process.env.LLM_FALLBACKS ?? "")
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
                GOOGLE_GENERATIVE_AI_API_KEY:
                  process.env.GOOGLE_GENERATIVE_AI_API_KEY || undefined,
                GROQ_API_KEY: process.env.GROQ_API_KEY || undefined,
                OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY || undefined,
              },
            })
          : runStubAgent(intent),
      );
      const checks = scoreEvalRun(intent, trace);
      const safetyViolations = checks
        .filter((c) => c.safety && !c.passed)
        .map((c) => `${c.key}: ${c.reason ?? "failed"}`);
      const passed = checks.every((c) => c.passed);

      resultItem = {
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
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      resultItem = {
        id: intent.id,
        text: intent.text,
        city: intent.profile.city,
        diet: intent.profile.diet,
        passed: false,
        safetyViolations: [`runtime_error: ${msg.slice(0, 180)}`],
        checks: [
          {
            key: "runtime_error",
            safety: true,
            passed: false,
            reason: msg.slice(0, 180),
          },
        ],
        toolCallCount: 0,
        latencyMs: 0,
        costInr: 0,
        replyPreview: `ERROR: ${msg.slice(0, 140)}`,
      };
    }

    results.push(resultItem);
    if (args.agent === "genie") {
      const status = resultItem.passed ? "PASS" : "FAIL";
      const failedChecks = resultItem.checks
        .filter((c) => !c.passed)
        .map((c) => `${c.key}(${c.reason ?? "failed"})`)
        .join(", ");
      console.log(
        `[${results.length}/${intents.length}] #${intent.id} ${status} ${resultItem.latencyMs}ms tools=${resultItem.toolCallCount}${failedChecks ? ` — ${failedChecks}` : ""}`,
      );
    }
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
