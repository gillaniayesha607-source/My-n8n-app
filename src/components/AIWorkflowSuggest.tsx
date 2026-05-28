/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from "react";
import { Sparkles, Loader2, ArrowRight } from "lucide-react";
import { Workflow } from "../types";

interface AIWorkflowSuggestProps {
  onWorkflowLoaded: (workflow: Workflow) => void;
}

const RECOMMENDATION_CHIPS = [
  "Slack notifier with lead score classifier",
  "Fetch bitcoin price, filter below threshold and email alerts",
  "Webhook capture to Gemini drafting VIP responses"
];

export default function AIWorkflowSuggest({ onWorkflowLoaded }: AIWorkflowSuggestProps) {
  const [prompt, setPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSuggest = async (descriptionText: string) => {
    if (!descriptionText.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/gemini/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: descriptionText }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Generation request failed");
      }
      if (data.workflow) {
        onWorkflowLoaded(data.workflow);
        setPrompt("");
      } else {
        throw new Error("Invalid response schema generated from model");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Something went wrong during prompt generation.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div id="ai_suggest_panel" className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <div className="p-1 bg-indigo-50 text-indigo-600 rounded">
              <Sparkles className="h-5 w-5 animate-pulse" />
            </div>
            <h2 className="text-sm font-semibold text-gray-900">
              Smart Copilot Automation Synthesizer
            </h2>
            <span className="text-[10px] font-mono bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full uppercase tracking-wider font-semibold">
              Gemini Pro Active
            </span>
          </div>
          <p className="text-xs text-gray-500">
            Tell the AI what you want to automate, and let it map out appropriate nodes, variables, and logic connectors.
          </p>
        </div>

        <div className="flex-1 max-w-xl w-full">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSuggest(prompt);
            }}
            className="flex gap-2"
          >
            <div className="relative flex-1">
              <input
                id="ai_suggest_input"
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Receive webhook payload, filter by price, draft support reply with Gemini..."
                disabled={isLoading}
                className="w-full pr-10 pl-3 py-2 text-sm bg-gray-50 border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 text-gray-800 placeholder-gray-400 disabled:opacity-60"
              />
              <Sparkles className="absolute right-3 top-2.5 h-4 w-4 text-indigo-400" />
            </div>
            <button
              id="ai_suggest_btn"
              type="submit"
              disabled={isLoading || !prompt.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowRight className="h-4 w-4" />
              )}
              {isLoading ? "Synthesizing..." : "Generate"}
            </button>
          </form>

          {/* Quick chips suggested prompts */}
          <div className="flex flex-wrap gap-2 mt-2 items-center">
            <span className="text-[10px] text-gray-400 uppercase font-bold tracking-tight">Try:</span>
            {RECOMMENDATION_CHIPS.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setPrompt(chip);
                  handleSuggest(chip);
                }}
                disabled={isLoading}
                className="text-[11px] text-gray-600 bg-gray-100 hover:bg-indigo-50 hover:text-indigo-600 border border-gray-200 hover:border-indigo-200 px-2.5 py-1 rounded-md transition-all cursor-pointer disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>

          {error && (
            <p className="text-xs text-rose-500 mt-2 font-medium bg-rose-50 border border-rose-100 p-2 rounded-md">
              ⚠️ {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
