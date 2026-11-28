import { claudeAnalyzer } from "@datadeal/ai";
import { siteConfig } from "@datadeal/config";
import { runWorker } from "./run";

const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
const { claudeModel, claudeEffort } = siteConfig().worker;
// Without an API key the worker keeps doing maintenance but claims no scans:
// queued scans wait until a key is configured.
await runWorker(
  apiKey ? claudeAnalyzer(apiKey, claudeModel, claudeEffort) : null,
  { requireBrowser: true },
);
