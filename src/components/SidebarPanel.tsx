/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  X, Check, Sparkles, Copy, Loader2, Play, Terminal, HelpCircle, AlertCircle 
} from "lucide-react";
import { WorkflowNode } from "../types";

interface SidebarPanelProps {
  node: WorkflowNode | null;
  onUpdateNode: (node: WorkflowNode) => void;
  onClose: () => void;
  onExecuteSingleNode: (nodeId: string) => Promise<void>;
  isExecutingSingle: boolean;
}

export default function SidebarPanel({
  node,
  onUpdateNode,
  onClose,
  onExecuteSingleNode,
  isExecutingSingle,
}: SidebarPanelProps) {
  const [copilotPrompt, setCopilotPrompt] = useState("");
  const [isCopilotLoading, setIsCopilotLoading] = useState(false);
  const [manualPayloadText, setManualPayloadText] = useState("");
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Parse and sync manual test payload on select
  useEffect(() => {
    if (node && node.type === 'manual') {
      const payload = node.properties.jsCode || '{\n  "name": "Jane Doe",\n  "feedbackBody": "The tool is exceptionally intuitive, clean design, and blazing fast!",\n  "amount": "15000",\n  "company": "Helix Systems"\n}';
      setManualPayloadText(payload);
    }
  }, [node]);

  if (!node) return null;

  const handlePropertyChange = (key: string, value: any) => {
    // Return updated properties
    const updatedProperties = { ...node.properties, [key]: value };
    onUpdateNode({ ...node, properties: updatedProperties });
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onUpdateNode({ ...node, name: e.target.value });
  };

  // Safe manual JSON parser
  const handleManualPayloadSave = (text: string) => {
    setManualPayloadText(text);
    try {
      JSON.parse(text);
      setValidationError(null);
      // Save it inside properties.jsCode for persistence representation
      handlePropertyChange('jsCode', text);
    } catch (err: any) {
      setValidationError("Invalid JSON syntax: " + err.message);
    }
  };

  // Call server-side Gemini system to write JS Code snippet!
  const handleAskAICode = async () => {
    if (!copilotPrompt.trim()) return;
    setIsCopilotLoading(true);
    setValidationError(null);
    try {
      const res = await fetch("/api/gemini/write-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: copilotPrompt,
          existingCode: node.properties.jsCode || ""
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed loading auto-completion snippet");
      }
      
      if (data.code) {
        handlePropertyChange('jsCode', data.code);
        setCopilotPrompt("");
      }
    } catch (err: any) {
      console.error(err);
      setValidationError(err.message || "Could not generate script.");
    } finally {
      setIsCopilotLoading(false);
    }
  };

  // Helper Webhook absolute URL constructor
  const getAbsoluteWebhookUrl = () => {
    const id = node.properties.webhookId || "lead-capture";
    return `${window.location.protocol}//${window.location.host}/webhooks/${id}`;
  };

  const handleCopyWebhookUrl = () => {
    navigator.clipboard.writeText(getAbsoluteWebhookUrl());
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  // Pretty printer utility for JSON debugger
  const formatJSONValue = (val: any) => {
    if (val === undefined) return "No data captured yet. Run workflow to stream input results.";
    try {
      return JSON.stringify(val, null, 2);
    } catch {
      return String(val);
    }
  };

  return (
    <div
      id="node_config_drawer"
      className="w-full md:w-[480px] bg-white border-l border-gray-200 h-full flex flex-col shadow-2xl z-40 relative animate-slide-in"
    >
      {/* Drawer Header */}
      <div className="px-6 py-4.5 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] uppercase font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2.0 py-0.5 rounded-full font-mono">
              {node.category}
            </span>
            <span className="text-[10px] font-mono text-gray-400 capitalize bg-gray-100 px-1.5 py-0.5 rounded">
              {node.type} node
            </span>
          </div>
          <input
            id="sidebar_node_name_input"
            type="text"
            value={node.name}
            onChange={handleNameChange}
            className="text-base font-bold text-gray-900 bg-transparent border-b border-transparent hover:border-gray-300 focus:border-indigo-500 focus:outline-none py-0.5 w-64 text-gray-800"
            title="Click to rename"
          />
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 p-1.5 hover:bg-gray-100 rounded-full transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main Forms Scroll Content */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
        {validationError && (
          <div className="p-3 bg-red-50 border border-red-150 rounded-lg text-xs text-rose-600 font-medium flex gap-2 items-start shrink-0">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
            <div>
              <p className="font-semibold">Workflow Validation Alert</p>
              <p className="mt-1 opacity-90">{validationError}</p>
            </div>
          </div>
        )}

        {/* 1. NODE PROPERTIES CONTROL PANEL */}
        <div className="space-y-4.5 bg-gray-50/40 border border-gray-100 p-4 rounded-xl">
          <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider font-sans">
            Configuration Settings
          </h3>

          {/* WEBHOOK TRIGGERS FORM */}
          {node.type === "webhook" && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Unique Webhook ID
                </label>
                <input
                  type="text"
                  value={node.properties.webhookId || "lead-capture"}
                  onChange={(e) => handlePropertyChange("webhookId", e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-800 font-mono"
                />
              </div>

              <div className="mt-4 p-3.5 bg-slate-900 rounded-lg text-slate-100 border border-slate-800 font-mono text-[11px] space-y-2">
                <div className="flex items-center justify-between text-[10px] text-indigo-400 font-bold uppercase tracking-tight">
                  <span>Absolute Webhook Path</span>
                  <button
                    onClick={handleCopyWebhookUrl}
                    className="flex items-center gap-1 hover:text-indigo-200 transition-colors pointer-events-auto cursor-pointer"
                  >
                    {copiedUrl ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copiedUrl ? "Copied" : "Copy URL"}
                  </button>
                </div>
                <div className="break-all text-slate-200 bg-slate-950 p-2 rounded border border-slate-800 select-all selection:bg-slate-700">
                  {getAbsoluteWebhookUrl()}
                </div>
                <p className="text-[10px] text-slate-400 font-sans leading-relaxed pt-1">
                  Send a POST request with headers and body parameters to this endpoint. The pipeline will trigger automatically upon capturing details!
                </p>
              </div>
            </div>
          )}

          {/* SCHEDULE TRIGGERS FORM */}
          {node.type === "schedule" && (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Interval Duration (Seconds)
              </label>
              <div className="flex items-center gap-21 border border-gray-200 bg-white rounded-lg p-1 max-w-[120px]">
                <input
                  type="number"
                  min="5"
                  max="3600"
                  value={node.properties.interval || 10}
                  onChange={(e) => handlePropertyChange("interval", Number(e.target.value))}
                  className="w-full px-2 py-1 text-xs border-0 focus:ring-0 text-gray-800 text-center font-mono focus:outline-none"
                />
                <span className="text-xs text-gray-400 pr-2 select-none">sec</span>
              </div>
              <p className="text-[10px] text-gray-400 mt-1.5 leading-relaxed">
                Applet periodically ticks an auto pulse simulating workflow operations in intervals (Min: 5s).
              </p>
            </div>
          )}

          {/* MANUAL TRIGGER PAYLOAD INPUT */}
          {node.type === "manual" && (
            <div>
              <div className="flex items-center justify-between mb-15">
                <label className="block text-xs font-semibold text-gray-700">
                  Manual Simulator Data (JSON)
                </label>
                <span className="text-[10px] font-mono text-gray-400">Ctrl-S Auto-saved</span>
              </div>
              <textarea
                value={manualPayloadText}
                onChange={(e) => handleManualPayloadSave(e.target.value)}
                rows={7}
                className="w-full p-2.5 text-[11px] bg-slate-900 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono leading-relaxed"
                placeholder='{ "key": "value" }'
              />
              <p className="text-[10px] text-gray-400 mt-1">
                This mock payload passes straight as raw input variables to subsequent actions once clicking the manually trigger play execution.
              </p>
            </div>
          )}

          {/* JAVASCRIPT EXECUTING CODE NODE */}
          {node.type === "code" && (
            <div className="space-y-4">
              {/* Gemini AI Copilot Helper */}
              <div className="bg-indigo-50/50 hover:bg-indigo-50 border border-indigo-100 p-3.5 rounded-lg space-y-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-indigo-600 animate-pulse" />
                  <span className="text-xs font-bold text-gray-950">AI JavaScript Copilot</span>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={copilotPrompt}
                    onChange={(e) => setCopilotPrompt(e.target.value)}
                    placeholder="E.g. filter input data items, sum up budget values..."
                    className="flex-1 bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-800 placeholder-gray-400 font-sans focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                  <button
                    onClick={handleAskAICode}
                    disabled={isCopilotLoading || !copilotPrompt.trim()}
                    className="bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-semibold text-[11px] rounded px-3 py-1 flex items-center gap-1.5 transition-colors disabled:opacity-40 select-none cursor-pointer"
                  >
                    {isCopilotLoading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      "Write JS"
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  JavaScript logic custom solver
                </label>
                <textarea
                  value={node.properties.jsCode || ""}
                  onChange={(e) => handlePropertyChange("jsCode", e.target.value)}
                  rows={9}
                  className="w-full p-2.5 text-[11px] bg-slate-900 text-slate-100 border border-slate-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono leading-relaxed"
                />
                <span className="text-[9px] text-gray-400 block mt-1">
                  Access incoming JSON as <code className="bg-gray-100 text-gray-600 px-1 rounded font-semibold font-mono">input</code>. Always complete execution using a <code className="bg-gray-100 text-gray-600 px-1 rounded font-semibold font-mono">return</code> statement.
                </span>
              </div>
            </div>
          )}

          {/* HTTP ACTION REQUESTS */}
          {node.type === "http-request" && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-4 gap-2">
                <div className="col-span-1">
                  <label className="block text-xs font-semibold text-gray-750 mb-1">Method</label>
                  <select
                    value={node.properties.httpMethod || "GET"}
                    onChange={(e) => handlePropertyChange("httpMethod", e.target.value)}
                    className="w-full px-2.0 py-1.5 text-xs bg-white border border-gray-300 rounded focus:outline-none text-gray-800 font-semibold"
                  >
                    <option>GET</option>
                    <option>POST</option>
                    <option>PUT</option>
                    <option>DELETE</option>
                  </select>
                </div>
                <div className="col-span-3">
                  <label className="block text-xs font-semibold text-gray-750 mb-1">Target URL</label>
                  <input
                    type="url"
                    value={node.properties.url || ""}
                    onChange={(e) => handlePropertyChange("url", e.target.value)}
                    placeholder="https://httpbin.org/post"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-800 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Headers (JSON Stringify)
                </label>
                <input
                  type="text"
                  value={node.properties.headers || ""}
                  onChange={(e) => handlePropertyChange("headers", e.target.value)}
                  placeholder='{ "Authorization": "Bearer key..." }'
                  className="w-full px-3 py-1.5 text-xs bg-white border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-800 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Body parameters (POST payload context)
                </label>
                <textarea
                  value={node.properties.body || ""}
                  onChange={(e) => handlePropertyChange("body", e.target.value)}
                  placeholder='{ "status": "active" }'
                  rows={4}
                  className="w-full p-2.5 text-[11px] bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                />
                <p className="text-[9px] text-gray-400 mt-1">
                  Interpolate values using handlebars layout e.g. <code className="bg-gray-100 text-gray-600 px-0.5 rounded font-mono font-bold">{"{{input.key}}"}</code>
                </p>
              </div>
            </div>
          )}

          {/* IN-LINE GEMINI QUERY */}
          {node.type === "gemini-query" && (
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Gemini Prompt Instructions
                </label>
                <textarea
                  value={node.properties.prompt || ""}
                  onChange={(e) => handlePropertyChange("prompt", e.target.value)}
                  placeholder="Review review details and write summary for VIP clients..."
                  rows={4}
                  className="w-full p-2.5 text-[11px] bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-800 leading-relaxed font-sans"
                />
                <span className="text-[9px] text-gray-400 block mt-1">
                  Dynamically interpolation supported: Use <code className="bg-gray-100 text-gray-650 px-0.5 rounded font-mono">{"{{input.feedbackBody}}"}</code>
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  System Guard Instructions (Optional)
                </label>
                <input
                  type="text"
                  value={node.properties.systemInstruction || ""}
                  onChange={(e) => handlePropertyChange("systemInstruction", e.target.value)}
                  placeholder="You are a professional email editor assistant..."
                  className="w-full px-3 py-1.5 text-xs bg-white border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-800"
                />
              </div>
            </div>
          )}

          {/* MOCK DATA GENERATOR NODE */}
          {node.type === "mock-data" && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Data Category Type
                </label>
                <select
                  value={node.properties.dataType || "customers"}
                  onChange={(e) => handlePropertyChange("dataType", e.target.value)}
                  className="w-full px-2.0 py-1.5 text-xs bg-white border border-gray-300 rounded focus:outline-none text-gray-800 font-medium"
                >
                  <option value="customers">Customers List</option>
                  <option value="transactions">Fintech Sales</option>
                  <option value="feedback">User Reviews</option>
                  <option value="weather">Local Forecast</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Object Count count
                </label>
                <select
                  value={node.properties.count || 5}
                  onChange={(e) => handlePropertyChange("count", Number(e.target.value))}
                  className="w-full px-2.0 py-1.5 text-xs bg-white border border-gray-300 rounded focus:outline-none text-gray-800 font-medium"
                >
                  <option value={1}>1 mock record</option>
                  <option value={5}>5 random list</option>
                  <option value={10}>10 comprehensive</option>
                </select>
              </div>
            </div>
          )}

          {/* IF CONDITION ROUTING PANEL */}
          {node.type === "if-condition" && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Value 1 comparison target (E.g. Variable)
                </label>
                <input
                  type="text"
                  value={node.properties.value1 || ""}
                  onChange={(e) => handlePropertyChange("value1", e.target.value)}
                  placeholder="{{input.netWorthUSD}}"
                  className="w-full px-3 py-1.5 text-xs bg-white border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-800 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Condition operator
                </label>
                <select
                  value={node.properties.operator || "equal"}
                  onChange={(e) => handlePropertyChange("operator", e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white border border-gray-300 rounded focus:outline-none text-gray-850 font-medium"
                >
                  <option value="equal">JSON Equals</option>
                  <option value="notEqual">Does Match Negative</option>
                  <option value="contains">Subtext contains</option>
                  <option value="greaterThan">numerical &gt; (Greater)</option>
                  <option value="lessThan">numerical &lt; (Less)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Value 2 target string / static baseline
                </label>
                <input
                  type="text"
                  value={node.properties.value2 || ""}
                  onChange={(e) => handlePropertyChange("value2", e.target.value)}
                  placeholder="e.g. true or 100"
                  className="w-full px-3 py-1.5 text-xs bg-white border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-indigo-500 text-gray-800 font-mono"
                />
              </div>
            </div>
          )}

          {/* Shared generic annotation notes annotation */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-tight mb-1">
              Developer workflow annotations
            </label>
            <input
              type="text"
              value={node.properties.notes || ""}
              onChange={(e) => handlePropertyChange("notes", e.target.value)}
              placeholder="A brief metadata note about this step..."
              className="w-full px-3 py-1.5 text-xs bg-white border border-gray-200 hover:border-gray-300 rounded focus:outline-none text-gray-600 italic placeholder-gray-400"
            />
          </div>
        </div>

        {/* 2. DYNAMIC INPUT & OUTPUT INTEGRATION CONSOLE */}
        <div className="space-y-3 border-t border-gray-100 pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider font-sans flex items-center gap-2">
              <Terminal className="h-4 w-4 text-emerald-600" />
              Runtime Debug Console
            </h3>
            {/* Quick single node trigger tester */}
            {node.category !== 'trigger' && (
              <button
                onClick={() => onExecuteSingleNode(node.id)}
                disabled={isExecutingSingle}
                className="text-[10px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 hover:border-indigo-300 px-2.5 py-1 rounded inline-flex items-center gap-1 cursor-pointer select-none disabled:opacity-40"
              >
                {isExecutingSingle ? (
                  <Loader2 className="h-3 w-3 animate-spin text-indigo-700" />
                ) : (
                  <Play className="h-2.5 w-2.5 fill-indigo-700 text-indigo-700" />
                )}
                Run step test
              </button>
            )}
          </div>

          <div className="space-y-3 font-mono text-[10.5px]">
            {/* INPUT PAYLOAD VIEWER */}
            <div>
              <span className="text-[9px] uppercase tracking-wider font-bold text-gray-450 block mb-1">
                📥 Step Input Parameter context:
              </span>
              <pre className="bg-slate-900 border border-slate-800 text-slate-350 p-2.5 rounded-lg max-h-36 overflow-y-auto whitespace-pre-wrap leading-relaxed select-all">
                {formatJSONValue(node.lastExecutionData?.input)}
              </pre>
            </div>

            {/* OUTPUT RESULT VIEWER */}
            <div>
              <span className="text-[9px] uppercase tracking-wider font-bold text-gray-450 block mb-1">
                📤 Step Result outputs:
              </span>
              <pre className={`p-2.5 border rounded-lg max-h-48 overflow-y-auto whitespace-pre-wrap leading-relaxed select-all ${
                node.status === 'error' 
                  ? "bg-rose-950/80 text-rose-200 border-rose-900/40" 
                  : "bg-slate-900 border-slate-800 text-slate-100"
              }`}>
                {node.status === 'error' && node.lastError ? (
                  `❌ ERROR ENCOUNTERED:\n${node.lastError}`
                ) : (
                  formatJSONValue(node.lastExecutionData?.output)
                )}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
