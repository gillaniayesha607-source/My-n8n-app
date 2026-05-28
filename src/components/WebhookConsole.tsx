/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from "react";
import { 
  Globe, RefreshCw, Trash2, Calendar, Database, ChevronDown, ChevronUp, Copy, Check 
} from "lucide-react";
import { WebhookLog } from "../types";

interface WebhookConsoleProps {
  onInjectPayloadToTrigger: (payload: any) => void;
}

export default function WebhookConsole({ onInjectPayloadToTrigger }: WebhookConsoleProps) {
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Poll intervals or standard refresh
  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/webhooks/logs");
      const data = await res.json();
      if (data.logs) {
        setLogs(data.logs);
      }
    } catch (err) {
      console.error("Failed fetching webhook logs:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const clearLogs = async () => {
    if (!window.confirm("Do you want to empty the webhook event logs memory cache?")) return;
    try {
      const res = await fetch("/api/webhooks/logs/clear", { method: "POST" });
      if (res.ok) {
        setLogs([]);
      }
    } catch (err) {
      console.error("Failed clearing webhook parameters:", err);
    }
  };

  useEffect(() => {
    fetchLogs();
    // Auto refresh every 5s for smooth visual feedback
    const timer = setInterval(fetchLogs, 5000);
    return () => clearInterval(timer);
  }, []);

  const handleCopySampleCurl = (webhookId: string) => {
    const url = `${window.location.protocol}//${window.location.host}/webhooks/${webhookId}`;
    const curlCommand = `curl -X POST "${url}" \\\n  -H "Content-Type: application/json" \\\n  -d '{\n    "name": "Bruce Wayne",\n    "budget": 24000,\n    "company": "Wayne Enterprises",\n    "feedbackBody": "Fabulous execution on custom nodes!"\n  }'`;
    navigator.clipboard.writeText(curlCommand);
    setCopiedId(webhookId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div id="webhook_console_panel" className="bg-white border-t border-gray-200 mt-auto">
      {/* Console Header Control */}
      <div className="px-6 py-3 border-b border-gray-150 flex items-center justify-between bg-gray-50/60">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-orange-500 animate-pulse" />
          <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider font-sans">
            Real Webhook Event Receiver Logs
          </h3>
          <span className="text-[10px] font-mono text-gray-500 bg-gray-150 px-2 py-0.5 rounded-full font-bold">
            {logs.length} events caught
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchLogs}
            disabled={isLoading}
            className="text-[11px] font-semibold text-gray-600 bg-white border border-gray-300 hover:bg-gray-50/50 px-3 py-1 rounded inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            title="Reload webhooks list"
          >
            <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={clearLogs}
            disabled={logs.length === 0}
            className="text-[11px] font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100/60 border border-rose-200 px-3 py-1 rounded inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Trash2 className="h-3 w-3 text-rose-500" />
            Clear
          </button>
        </div>
      </div>

      {/* Main Events table grid */}
      <div className="max-h-64 overflow-y-auto font-sans">
        {logs.length === 0 ? (
          <div className="p-8 text-center bg-gray-50/40">
            <div className="inline-flex p-3 bg-orange-50 text-orange-600 rounded-full mb-2">
              <Globe className="h-6 w-6" />
            </div>
            <p className="text-xs font-semibold text-gray-800">No Webhook parameters captured yet</p>
            <p className="text-[11px] text-gray-400 mt-1 max-w-md mx-auto leading-relaxed">
              To capture real-time parameters, select a <strong>Webhook Trigger</strong> (copy its endpoint URL), and query it using another browser page or curl.
            </p>
            {/* Direct CURL Copy Assistant */}
            <div className="mt-4 max-w-lg mx-auto bg-slate-900 text-slate-100 p-3 rounded-lg border border-slate-800 font-mono text-[10.5px] text-left space-y-2">
              <div className="flex justify-between text-[9px] text-indigo-400 font-bold tracking-tight uppercase">
                <span>Direct Capture Curl Simulator</span>
                <button
                  onClick={() => handleCopySampleCurl("sales-lead")}
                  className="hover:text-indigo-200 flex items-center gap-1 cursor-pointer"
                >
                  {copiedId === "sales-lead" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copiedId === "sales-lead" ? "Copied" : "Copy Curl"}
                </button>
              </div>
              <pre className="text-slate-250 font-mono text-[10px] break-all whitespace-pre leading-relaxed select-all selection:bg-slate-700 bg-slate-950 p-2 border border-slate-900 rounded">
                {`curl -X POST "${window.location.protocol}//${window.location.host}/webhooks/sales-lead" \\\n  -H "Content-Type: application/json" \\\n  -d '{"name": "Bruce Wayne", "budget": 24000}'`}
              </pre>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {logs.map((log) => {
              const isExpanded = expandedLogId === log.id;
              const hasBody = log.body && Object.keys(log.body).length > 0;

              return (
                <div key={log.id} className="hover:bg-gray-50/40 transition-colors">
                  {/* Event summary row */}
                  <div 
                    onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                    className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 px-6 py-3 cursor-pointer select-none"
                  >
                    <div className="flex items-center gap-3">
                      <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded text-white ${
                        log.method === 'POST' ? 'bg-emerald-600' : 'bg-blue-600'
                      }`}>
                        {log.method}
                      </span>
                      <span className="text-[11px] font-mono font-bold text-gray-800 bg-gray-100 px-2 py-0.5 rounded-md">
                        /webhooks/{log.webhookId}
                      </span>
                      <span className="text-[10px] text-gray-400 font-mono flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(log.receivedAt).toLocaleTimeString()}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInjectPayloadToTrigger(log.body);
                        }}
                        className="text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded transition-colors"
                        title="Inject payload into manual variables"
                      >
                        Inject properties to flow
                      </button>
                      
                      <div className="text-gray-450 hover:text-gray-650 shrink-0">
                        {isExpanded ? <ChevronUp className="h-4.5 w-4.5" /> : <ChevronDown className="h-4.5 w-4.5" />}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Event details panel */}
                  {isExpanded && (
                    <div className="px-6 py-4 bg-gray-50/40 border-t border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      {/* Left: Body */}
                      <div className="flex flex-col">
                        <span className="text-[10px] text-gray-450 uppercase font-mono font-bold tracking-tight mb-1.5 flex items-center gap-1">
                          <Database className="h-3.5 w-3.5" /> Body payload content:
                        </span>
                        <pre className="bg-slate-900 text-slate-100 p-3 rounded-lg border border-slate-800 text-[10.5px] font-mono leading-relaxed max-h-48 overflow-y-auto select-all select-text">
                          {JSON.stringify(log.body, null, 2)}
                        </pre>
                      </div>

                      {/* Right: Headers */}
                      <div className="flex flex-col">
                        <span className="text-[10px] text-gray-450 uppercase font-mono font-bold tracking-tight mb-1.5 select-none">
                          🔑 HTTP metadata headers:
                        </span>
                        <pre className="bg-slate-950 text-slate-350 p-2.5 rounded-lg border border-slate-900 text-[10px] font-mono leading-relaxed max-h-48 overflow-y-auto select-all">
                          {JSON.stringify(log.headers, null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
