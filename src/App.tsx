/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { 
  Play, Plus, Activity, AlertTriangle, Cpu, RotateCcw, 
  HelpCircle, Sparkles, Wand2, Terminal, Info, Code, Trash2 
} from "lucide-react";
import { Workflow, WorkflowNode, WorkflowConnection } from "./types";
import { TEMPLATE_WORKFLOWS } from "./data/templates";
import WorkflowCanvas from "./components/WorkflowCanvas";
import SidebarPanel from "./components/SidebarPanel";
import AIWorkflowSuggest from "./components/AIWorkflowSuggest";
import TemplatesLibrary from "./components/TemplatesLibrary";
import WebhookConsole from "./components/WebhookConsole";

export default function App() {
  // Main states
  const [nodes, setNodes] = useState<WorkflowNode[]>(TEMPLATE_WORKFLOWS[0].nodes);
  const [connections, setConnections] = useState<WorkflowConnection[]>(TEMPLATE_WORKFLOWS[0].connections);
  const [currentWorkflow, setCurrentWorkflow] = useState<Workflow>(TEMPLATE_WORKFLOWS[0]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  // Simulation states
  const [isSimulating, setIsSimulating] = useState(false);
  const [activeExecutingPath, setActiveExecutingPath] = useState<Set<string>>(new Set());
  const [consoleLogs, setConsoleLogs] = useState<{ time: string; msg: string; type: 'info' | 'success' | 'err' }[]>([]);

  // Drag-and-draw temporary mapping state
  const [connectionDrawing, setConnectionDrawing] = useState<{ fromId: string; fromPort: 'output' | 'true' | 'false' } | null>(null);

  // Diagnostics state (Gemini auditing)
  const [diagnosticsReport, setDiagnosticsReport] = useState<string | null>(null);
  const [isLoadingDiagnostics, setIsLoadingDiagnostics] = useState(false);

  // Detail panel loading state (Single node trial)
  const [isExecutingSingle, setIsExecutingSingle] = useState(false);

  // Log summary tracker
  const logToConsole = (msg: string, type: 'info' | 'success' | 'err' = 'info') => {
    const time = new Date().toLocaleTimeString();
    setConsoleLogs((prev) => [{ time, msg, type }, ...prev].slice(0, 100));
  };

  // Sync templates on initialization
  const handleSelectTemplate = (tpl: Workflow) => {
    // Deep clone to reset live variables
    const clonedNodes = tpl.nodes.map((n) => ({
      ...n,
      status: undefined,
      lastError: undefined,
      lastExecutionData: undefined,
    }));
    setNodes(clonedNodes);
    setConnections([...tpl.connections]);
    setCurrentWorkflow(tpl);
    setSelectedNodeId(null);
    setDiagnosticsReport(null);
    logToConsole(`Bootstrapped workspace recipe: "${tpl.name}"`, 'info');
  };

  // Triggered by smart Gemini natural language composer
  const handleAIWorkflowLoaded = (workflow: any) => {
    if (!workflow || !workflow.nodes) return;
    setNodes(workflow.nodes);
    setConnections(workflow.connections || []);
    setCurrentWorkflow({
      id: "ai-generated-" + Math.random().toString(36).substring(3, 8),
      name: workflow.name || "AI Synthesized Flow",
      description: workflow.description || "Synthesized with Gemini co-pilot assistant.",
      nodes: workflow.nodes,
      connections: workflow.connections || []
    });
    setSelectedNodeId(null);
    setDiagnosticsReport(null);
    setConsoleLogs([]);
    logToConsole(`Successfully loaded custom synthesized workflow: "${workflow.name}"`, 'success');
  };

  // Node modifications handler
  const handleUpdateNode = (updatedNode: WorkflowNode) => {
    setNodes((prev) => prev.map((n) => (n.id === updatedNode.id ? updatedNode : n)));
  };

  const handleUpdateNodePosition = (nodeId: string, position: { x: number; y: number }) => {
    setNodes((prev) =>
      prev.map((n) => (n.id === nodeId ? { ...n, position } : n))
    );
  };

  // Delete node and clean connected routes
  const handleDeleteNode = (nodeId: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== nodeId));
    setConnections((prev) => prev.filter((c) => c.fromId !== nodeId && c.toId !== nodeId));
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
    }
    logToConsole(`Removed Node ID: ${nodeId}`, 'info');
  };

  const handleDeleteConnection = (connectionId: string) => {
    setConnections((prev) => prev.filter((c) => c.id !== connectionId));
    logToConsole(`Severed connection line ID: ${connectionId}`, 'info');
  };

  // Wire routing draw logic
  const handleStartConnectionDraw = (fromNodeId: string, fromPort: 'output' | 'true' | 'false') => {
    setConnectionDrawing({ fromId: fromNodeId, fromPort });
  };

  // Drop port mapping to wire connection
  const handleCompleteConnectionDraw = (toNodeId: string) => {
    if (!connectionDrawing) return;
    const { fromId, fromPort } = connectionDrawing;
    setConnectionDrawing(null);

    if (fromId === toNodeId) return;

    // Check if target node is trigger node (Trigger nodes do not accept input parameters)
    const targetNode = nodes.find((n) => n.id === toNodeId);
    if (targetNode?.category === 'trigger') {
      logToConsole("Cannot link inputs to Trigger nodes (They can only initiate pipelines).", 'err');
      return;
    }

    // Guard against identical links
    const exists = connections.some(
      (c) => c.fromId === fromId && c.toId === toNodeId && c.fromPort === fromPort
    );
    if (exists) return;

    const newConnection: WorkflowConnection = {
      id: "c_" + Math.random().toString(36).substring(2, 9),
      fromId,
      toId: toNodeId,
      fromPort,
      toPort: "input"
    };

    setConnections((prev) => [...prev, newConnection]);
    logToConsole(`Connected node "${fromId}" (${fromPort}) to "${toNodeId}" (input)`, 'info');
  };

  // Add random custom node floating in center
  const handleAddNode = (type: string, category: 'trigger' | 'action' | 'logic') => {
    const randomId = `${type}_${Math.random().toString(36).substring(2, 6)}`;
    
    // Position near top visible center, with generic random offset
    const canvasOffset = { x: 250 + Math.random() * 80, y: 180 + Math.random() * 80 };

    // Set properties defaults
    let properties: Record<string, any> = { notes: "New node created" };
    switch (type) {
      case 'webhook':
        properties.webhookId = "incoming-" + Math.random().toString(36).substring(2, 6);
        break;
      case 'schedule':
        properties.interval = 10;
        break;
      case 'manual':
        properties.jsCode = '{\n  "name": "Jane Doe",\n  "feedbackBody": "Incredibly clean UI implementation!"\n}';
        break;
      case 'code':
        properties.jsCode = `// Javascript custom code compiler\n// input refers to merged parameters from ancestors\nreturn {\n  ...input,\n  timestamp: new Date().toISOString(),\n  status: "compiled_ok"\n};`;
        break;
      case 'http-request':
        properties.url = "https://httpbin.org/post";
        properties.httpMethod = "POST";
        properties.body = '{\n  "received_leads": "{{input}}"\n}';
        break;
      case 'gemini-query':
        properties.prompt = "Format this message nicely: {{input.feedbackBody}}";
        break;
      case 'if-condition':
        properties.value1 = "{{input.budget}}";
        properties.operator = "greaterThan";
        properties.value2 = "10000";
        break;
      case 'mock-data':
        properties.dataType = "customers";
        properties.count = 5;
        break;
    }

    const newNode: WorkflowNode = {
      id: randomId,
      name: `New ${type.replace("-", " ")}`,
      category,
      type,
      position: canvasOffset,
      properties
    };

    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(newNode.id);
    logToConsole(`Added Node: "${newNode.name}"`, 'success');
  };

  // Inject Webhook data helper
  const handleInjectPayloadToTrigger = (payload: any) => {
    // Find the first manual trigger and load as data, or select it and update properties
    const manualNode = nodes.find((n) => n.type === 'manual');
    if (manualNode) {
      const updated = {
        ...manualNode,
        properties: {
          ...manualNode.properties,
          jsCode: JSON.stringify(payload, null, 2)
        }
      };
      setNodes((prev) => prev.map((n) => (n.id === manualNode.id ? updated : n)));
      setSelectedNodeId(manualNode.id);
      logToConsole("Injected webhook payload parameters into active manual simulator payload", 'success');
    } else {
      logToConsole("Add a 'manual' trigger node to compile and test customized inputs", 'info');
    }
  };

  // Safe Variable interpolation for client representation
  const interpolateWithPayload = (text: string, payload: any): string => {
    if (!text) return "";
    let interpolated = text;
    try {
      const rx = /\{\{input\.([a-zA-Z0-9_\.]+)\}\}/g;
      let match;
      while ((match = rx.exec(text)) !== null) {
        const fullMatch = match[0];
        const dottedPath = match[1];
        
        let val = payload;
        for (const segment of dottedPath.split(".")) {
          if (val && typeof val === "object") {
            val = val[segment];
          } else {
            val = undefined;
            break;
          }
        }
        
        const replacement = val !== undefined ? (typeof val === "object" ? JSON.stringify(val) : String(val)) : "";
        interpolated = interpolated.replace(fullMatch, replacement);
      }
    } catch {
      // safe fallback
    }
    return interpolated;
  };

  // 3. COMPLETE PIPELINE SIMULATION SEQUENCER
  const handleExecuteWorkflow = async (triggerType: 'manual' | 'webhook' | 'schedule') => {
    if (isSimulating) return;
    setIsSimulating(true);
    setActiveExecutingPath(new Set());
    setConsoleLogs([]);
    
    // Clear old status indicators
    setNodes((prev) => prev.map((n) => ({ ...n, status: undefined, lastError: undefined })));
    logToConsole(`Initiating full workflow execution on '${triggerType}' trigger...`, 'info');

    // Find trigger matching
    const starterNode = nodes.find((n) => n.type === triggerType);
    if (!starterNode) {
      logToConsole(`Could not find trigger type '${triggerType}' on canvas.`, 'err');
      setIsSimulating(false);
      return;
    }

    // Set starter node to running
    handleNodeStatusUpdate(starterNode.id, 'running');
    logToConsole(`[Step 1] Initializing Trigger Node: "${starterNode.name}"`, 'info');
    await sleep(950); // Delayed visual feedback for immersive simulation

    let initialPayload: any = {};
    if (triggerType === 'manual') {
      try {
        initialPayload = JSON.parse(starterNode.properties.jsCode || "{}");
      } catch (err: any) {
        logToConsole(`Trigger data compile syntax error: ${err.message}. Using fallback.`, 'err');
        initialPayload = { status: "manual_fired" };
      }
    } else if (triggerType === 'webhook') {
      // Simulate/mock lead transaction data if no logs available
      initialPayload = {
        name: "Wayne Bruce",
        company: "Wayne Enterprises",
        budget: 50000,
        feedbackBody: "Gemini models inside custom flows are insanely responsive!",
        triggeredAt: new Date().toISOString()
      };
    } else {
      initialPayload = {
        cronTick: Date.now(),
        reason: "Interval schedule clock pulse"
      };
    }

    setNodes((prev) =>
      prev.map((n) =>
        n.id === starterNode.id
          ? {
              ...n,
              status: 'success',
              lastExecutionData: { input: {}, output: initialPayload }
            }
          : n
      )
    );
    logToConsole(`[✓] Trigger Node completed! Out parameters: ${JSON.stringify(initialPayload)}`, 'success');

    // Run active queue loop
    // Queue structure: { nodeId: string, inputData: any, cameFromConnectionId: string }
    const initialTargets = connections
      .filter((c) => c.fromId === starterNode.id)
      .map((c) => ({
        nodeId: c.toId,
        inputData: initialPayload,
        cameFromConnectionId: c.id
      }));

    const queue = [...initialTargets];

    // Track executing connections to pulse them in UI
    const activePaths = new Set<string>();

    while (queue.length > 0) {
      const task = queue.shift()!;
      
      // Flash glowing connection lines
      if (task.cameFromConnectionId) {
        activePaths.add(task.cameFromConnectionId);
        setActiveExecutingPath(new Set(activePaths));
      }

      const currentNode = nodes.find((n) => n.id === task.nodeId);
      if (!currentNode) continue;

      // Skip running if already running/successfully completed in this exact tick loop to prevent cycles
      if (currentNode.status === 'running' || currentNode.status === 'success') {
        continue;
      }

      handleNodeStatusUpdate(currentNode.id, 'running');
      logToConsole(`[Action] Running Node Step: "${currentNode.name}"`, 'info');
      await sleep(1100); // Visual step pacing

      try {
        let nodeResult: any = {};
        
        // Execute logic on backend action servers!
        if (currentNode.type === 'code') {
          // POST /api/execute/js
          const res = await fetch("/api/execute/js", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              jsCode: currentNode.properties.jsCode,
              inputData: task.inputData
            })
          });
          const d = await res.json();
          if (!res.ok) throw new Error(d.error || "Custom JS node compile error");
          nodeResult = d.output;
        } 
        else if (currentNode.type === 'http-request') {
          // Interpolate placeholders
          const resolvedUrl = interpolateWithPayload(currentNode.properties.url || "", task.inputData);
          const resolvedBody = interpolateWithPayload(currentNode.properties.body || "", task.inputData);
          
          const res = await fetch("/api/execute/http-request", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              url: resolvedUrl,
              httpMethod: currentNode.properties.httpMethod || "GET",
              headers: currentNode.properties.headers,
              body: resolvedBody
            })
          });
          const d = await res.json();
          if (!res.ok) throw new Error(d.error || "HTTP proxy dispatch failed");
          nodeResult = d.data;
        } 
        else if (currentNode.type === 'gemini-query') {
          // POST /api/execute/gemini
          const res = await fetch("/api/execute/gemini", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              prompt: currentNode.properties.prompt,
              systemInstruction: currentNode.properties.systemInstruction,
              inputData: task.inputData
            })
          });
          const d = await res.json();
          if (!res.ok) throw new Error(d.error || "Inline Gemini step failed");
          nodeResult = { model_output: d.output };
          
          // Merge input values so user has details of both prompt and inputs
          nodeResult = { ...task.inputData, ...nodeResult };
        } 
        else if (currentNode.type === 'mock-data') {
          // Mock data generator helper
          nodeResult = generateMockDataPayload(currentNode.properties.dataType, currentNode.properties.count);
        } 
        else if (currentNode.type === 'if-condition') {
          // Local logic router evaluator
          const v1 = interpolateWithPayload(currentNode.properties.value1 || "", task.inputData);
          const val2 = currentNode.properties.value2 || "";
          const op = currentNode.properties.operator || "equal";
          
          let passes = false;
          if (op === 'equal') passes = String(v1) === String(val2);
          else if (op === 'notEqual') passes = String(v1) !== String(val2);
          else if (op === 'contains') passes = String(v1).toLowerCase().includes(String(val2).toLowerCase());
          else if (op === 'greaterThan') passes = Number(v1) > Number(val2);
          else if (op === 'lessThan') passes = Number(v1) < Number(val2);

          logToConsole(`[Logic Branch] "${currentNode.name}" result evaluated to: ${passes.toString().toUpperCase()}`, 'info');
          
          nodeResult = task.inputData; // Pass original input payload down selection path
          
          // Tracing logic splits
          const directionPort = passes ? 'true' : 'false';
          const nextTargets = connections
            .filter((c) => c.fromId === currentNode.id && c.fromPort === directionPort)
            .map((c) => ({
              nodeId: c.toId,
              inputData: nodeResult,
              cameFromConnectionId: c.id
            }));
          
          queue.push(...nextTargets);
        }

        // Complete Node successfully
        if (currentNode.type !== 'if-condition') {
          // Dispatch standard connections output
          const nextTargets = connections
            .filter((c) => c.fromId === currentNode.id)
            .map((c) => ({
              nodeId: c.toId,
              inputData: nodeResult,
              cameFromConnectionId: c.id
            }));
          
          queue.push(...nextTargets);
        }

        // Update states
        setNodes((prev) =>
          prev.map((n) =>
            n.id === currentNode.id
              ? {
                  ...n,
                  status: 'success',
                  lastExecutionData: { input: task.inputData, output: nodeResult }
                }
              : n
          )
        );
        logToConsole(`[✓] Node "${currentNode.name}" successfully compiled and resolved.`, 'success');

      } catch (err: any) {
        logToConsole(`[×] Node "${currentNode.name}" execution halted with error: ${err.message}`, 'err');
        setNodes((prev) =>
          prev.map((n) =>
            n.id === currentNode.id
              ? {
                  ...n,
                  status: 'error',
                  lastError: err.message || "Execution exception",
                  lastExecutionData: { input: task.inputData, output: null }
                }
              : n
          )
        );
        // Halt remaining linked tasks gracefully
        break;
      }
    }

    logToConsole("Pipeline audit completed completely.", 'info');
    setIsSimulating(false);
  };

  const handleNodeStatusUpdate = (nodeId: string, status: 'idle' | 'running' | 'success' | 'error') => {
    setNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, status } : n)));
  };

  // Helper mock template generator details
  const generateMockDataPayload = (type: string = 'customers', count: number = 5) => {
    const list = [];
    for (let i = 0; i < count; i++) {
      if (type === 'customers') {
        list.push({
          id: 101 + i,
          name: ["John Carter", "Avery Brooks", "Sarah Connor", "Luke Skywalker", "Diana Prince"][i % 5],
          email: `client_${i}@futurism.com`,
          budget: [8000, 15000, 4000, 22000, 1200][i % 5],
          country: ["USA", "UK", "Canada", "Germany", "Japan"][i % 5]
        });
      } else if (type === 'transactions') {
        list.push({
          txRef: `TX-880${i}`,
          amount: Math.round(90 + Math.random() * 500),
          status: "success",
          asset: ["BTC", "ETH", "USDT"][i % 3]
        });
      } else if (type === 'feedback') {
        list.push({
          reviewId: `REV-${i}`,
          author: `user_${i}`,
          feedbackBody: [
            "Splendid response times on custom nodes!",
            "Had minor server issues setting schedules, but design is fabulous otherwise.",
            "Completely transformed our SaaS triggers in minutes.",
            "Could look more like native n8n, but functional solver is perfect."
          ][i % 4]
        });
      } else {
        list.push({
          city: ["San Francisco", "London", "Tokyo", "Reykjavik"][i % 4],
          tempC: Math.round(10 + Math.random() * 15),
          condition: ["Rainy", "Sunny", "Cloudy", "Windy"][i % 4]
        });
      }
    }
    return { items: list, dataCategory: type, count: list.length };
  };

  // Helper Delay
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  // Single node tester function
  const handleExecuteSingleNode = async (nodeId: string) => {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;
    setIsExecutingSingle(true);
    handleNodeStatusUpdate(nodeId, 'running');
    logToConsole(`Initiating trial sandbox test on node: "${node.name}"...`, 'info');

    // Create a mock trial input matching ancestor expectations or manual fields
    const mockInput = {
      name: "Clark Kent",
      company: "Daily Planet",
      budget: 15000,
      feedbackBody: "The smart in-line compiler did an outstanding job generating my filters!",
      ethereum: { usd: 3200 },
      bitcoin: { usd: 67300 },
      solana: { usd: 145 },
      items: [{ name: "Standard inquiry", priority: "high", total: 450 }]
    };

    try {
      let nodeResult: any = {};
      if (node.type === 'code') {
        const res = await fetch("/api/execute/js", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jsCode: node.properties.jsCode, inputData: mockInput })
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || "JS Compile alert caught");
        nodeResult = d.output;
      }
      else if (node.type === 'http-request') {
        const resolvedUrl = interpolateWithPayload(node.properties.url || "", mockInput);
        const res = await fetch("/api/execute/http-request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: resolvedUrl, httpMethod: node.properties.httpMethod || "GET", body: node.properties.body })
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || "HTTP proxied request failed");
        nodeResult = d.data;
      }
      else if (node.type === 'gemini-query') {
        const res = await fetch("/api/execute/gemini", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: node.properties.prompt, inputData: mockInput, systemInstruction: node.properties.systemInstruction })
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error);
        nodeResult = { model_output: d.output };
      }
      else if (node.type === 'if-condition') {
        const v1 = interpolateWithPayload(node.properties.value1 || "", mockInput);
        const op = node.properties.operator || "equal";
        const val2 = node.properties.value2 || "";
        let passes = false;
        if (op === 'equal') passes = String(v1) === String(val2);
        else if (op === 'greaterThan') passes = Number(v1) > Number(val2);
        else if (op === 'lessThan') passes = Number(v1) < Number(val2);
        else if (op === 'contains') passes = String(v1).toLowerCase().includes(String(val2).toLowerCase());
        
        nodeResult = { conditionTargetChecked: v1, opRule: op, baselineToPass: val2, outcomePasses: passes };
      }
      else if (node.type === 'mock-data') {
        nodeResult = generateMockDataPayload(node.properties.dataType, node.properties.count);
      }

      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                status: 'success',
                lastExecutionData: { input: mockInput, output: nodeResult }
              }
            : n
        )
      );
      logToConsole(`[✓] Node test completed successfully!`, 'success');

    } catch (err: any) {
      logToConsole(`[×] Sandbox node execution error: ${err.message}`, 'err');
      setNodes((prev) =>
        prev.map((n) =>
          n.id === nodeId
            ? {
                ...n,
                status: 'error',
                lastError: err.message,
                lastExecutionData: { input: mockInput, output: null }
              }
            : n
        )
      );
    } finally {
      setIsExecutingSingle(false);
    }
  };

  // 4. DIAGNOSE / AUDIT FULL FLOW WITH GEMINI
  const handleRequestDiagnostics = async () => {
    setIsLoadingDiagnostics(true);
    setDiagnosticsReport(null);
    logToConsole("Requesting intelligent structural audit report from Gemini Pro...", 'info');
    try {
      const res = await fetch("/api/gemini/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodes, connections })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Auditing failed");
      setDiagnosticsReport(data.diagnosis || "No diagnosis generated.");
      logToConsole("Intelligent diagnostics report successfully loaded!", 'success');
    } catch (err: any) {
      logToConsole(`Diagnostics error: ${err.message}`, 'err');
      setDiagnosticsReport(`### Local fallback Check\n\n- **Warning**: Could not fetch diagnostics. Ensure process.env.GEMINI_API_KEY is properly loaded.`);
    } finally {
      setIsLoadingDiagnostics(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans select-none overflow-hidden h-screen" id="app_root">
      
      {/* 1. MASTER HEAD NAVIGATION BAR */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 shrink-0 z-30 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="p-2 bg-indigo-600 text-white rounded-xl shadow-sm">
            <Cpu className="h-6 w-6 animate-spin" style={{ animationDuration: "14s" }} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-gray-900 tracking-tight">
                N8N Workflow Builder
              </h1>
              <span className="text-[10px] font-mono select-none px-2 py-0.5 rounded-full bg-orange-100 text-orange-850 font-bold border border-orange-200">
                Full-Stack Sandbox
              </span>
            </div>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Connect inputs, format variables, execute script logic, and run outbound live endpoints on an interactive canvas.
            </p>
          </div>
        </div>

        {/* Master simulation execution buttons panel */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Diagnostic Auditor Button */}
          <button
            onClick={handleRequestDiagnostics}
            disabled={isLoadingDiagnostics}
            className="text-[11px] font-semibold text-indigo-750 bg-indigo-50 hover:bg-indigo-100 border border-indigo-150 px-3 py-2 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Wand2 className={`h-3.5 w-3.5 ${isLoadingDiagnostics ? 'animate-spin' : ''}`} />
            {isLoadingDiagnostics ? "Reviewing..." : "Audit Workflow with AI"}
          </button>

          <button
            onClick={() => handleExecuteWorkflow('manual')}
            disabled={isSimulating}
            className="bg-emerald-600 hover:bg-emerald-750 text-white font-semibold text-[11px] px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
          >
            <Play className="h-3.5 w-3.5 fill-white text-white" />
            {isSimulating ? "Executing..." : "Run Manual Trigger"}
          </button>

          <button
            onClick={() => handleSelectTemplate(currentWorkflow)}
            disabled={isSimulating}
            className="text-slate-700 bg-white border border-gray-300 hover:bg-gray-50/50 hover:border-indigo-400 font-semibold text-[11px] px-3 py-2 rounded-lg inline-flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5 text-gray-500" />
            Reset Canvas
          </button>
        </div>
      </header>

      {/* 2. COPILOT PROMPT SUGGEST PANEL */}
      <AIWorkflowSuggest onWorkflowLoaded={handleAIWorkflowLoaded} />

      {/* 3. RECIPES LIST SLIDER */}
      <TemplatesLibrary 
        currentWorkflowId={currentWorkflow.id} 
        onSelectTemplate={handleSelectTemplate} 
      />

      {/* 4. WORKSPACE BOARD & DESIGN DRAWER SPLIT */}
      <div className="flex-1 flex overflow-hidden min-h-0 relative">
        
        {/* Main Canvas + Tool Rails Area */}
        <div className="flex-1 flex flex-col relative min-w-0">
          
          {/* Quick Add Node Utility Toolbar Floating Rail */}
          <div className="absolute top-4 right-4 z-20 flex gap-2">
            <div className="bg-white/95 backdrop-blur shadow border border-gray-200 rounded-xl p-2 flex items-center gap-1.5 pointer-events-auto">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-2 block font-sans">
                Add Step +
              </span>
              <button
                onClick={() => handleAddNode('manual', 'trigger')}
                className="text-[10px] font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60 px-2.0 py-1.5 rounded-lg cursor-pointer"
              >
                Manual Trigger
              </button>
              <button
                onClick={() => handleAddNode('webhook', 'trigger')}
                className="text-[10px] font-medium text-orange-800 bg-orange-50 hover:bg-orange-100 border border-orange-200/60 px-2.0 py-1.5 rounded-lg cursor-pointer"
              >
                Webhook Path
              </button>
              <button
                onClick={() => handleAddNode('code', 'action')}
                className="text-[10px] font-medium text-blue-850 bg-blue-50 hover:bg-blue-100 border border-blue-200/60 px-2.0 py-1.5 rounded-lg cursor-pointer"
              >
                Script blocks
              </button>
              <button
                onClick={() => handleAddNode('http-request', 'action')}
                className="text-[10px] font-medium text-indigo-850 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/60 px-2.0 py-1.5 rounded-lg cursor-pointer"
              >
                Outbound API
              </button>
              <button
                onClick={() => handleAddNode('gemini-query', 'action')}
                className="text-[10px] font-medium text-purple-850 bg-purple-50 hover:bg-purple-100 border border-purple-200/60 px-2.0 py-1.5 rounded-lg cursor-pointer"
              >
                Gemini Query
              </button>
              <button
                onClick={() => handleAddNode('if-condition', 'logic')}
                className="text-[10px] font-medium text-amber-850 bg-amber-50 hover:bg-amber-100 border border-amber-200/60 px-2.0 py-1.5 rounded-lg cursor-pointer"
              >
                IF Router
              </button>
              <button
                onClick={() => handleAddNode('mock-data', 'action')}
                className="text-[10px] font-medium text-fuchsia-850 bg-fuchsia-50 hover:bg-fuchsia-100 border border-fuchsia-200/60 px-2.0 py-1.5 rounded-lg cursor-pointer"
              >
                Mock Mocker
              </button>
            </div>
          </div>

          {/* AI Auditor diagnostics panel display */}
          {diagnosticsReport && (
            <div className="absolute left-6 top-16 max-w-md bg-slate-900/95 text-slate-100 p-4 rounded-xl shadow-xl z-20 border border-indigo-500 max-h-96 overflow-y-auto m-2">
              <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-indigo-400">
                  <Wand2 className="h-4 w-4 text-indigo-400 animate-spin" />
                  Gemini Architect Audit
                </span>
                <button 
                  onClick={() => setDiagnosticsReport(null)}
                  className="text-slate-400 hover:text-white font-bold text-xs p-1"
                >
                  Close ×
                </button>
              </div>
              <div className="text-[11px] prose prose-invert font-sans leading-relaxed text-slate-250 prose-xs">
                {diagnosticsReport.split("\n").map((line, idx) => (
                  <p key={idx} className="my-1">{line}</p>
                ))}
              </div>
            </div>
          )}

          {/* Core Interactive SVG Grid Canvas */}
          <WorkflowCanvas
            nodes={nodes}
            connections={connections}
            selectedNodeId={selectedNodeId}
            onSelectNode={setSelectedNodeId}
            onUpdateNodePosition={handleUpdateNodePosition}
            onDeleteNode={handleDeleteNode}
            onDeleteConnection={handleDeleteConnection}
            onStartConnectionDraw={handleStartConnectionDraw}
            connectionDrawing={connectionDrawing}
            onCompleteConnectionDraw={handleCompleteConnectionDraw}
            activeExecutingPath={activeExecutingPath}
          />
          
        </div>

        {/* Floating details config / JS AI copilot drawer */}
        <SidebarPanel
          node={nodes.find((n) => n.id === selectedNodeId) || null}
          onUpdateNode={handleUpdateNode}
          onClose={() => setSelectedNodeId(null)}
          onExecuteSingleNode={handleExecuteSingleNode}
          isExecutingSingle={isExecutingSingle}
        />
      </div>

      {/* 5. WORKSPACE CONSOLE FEEDBACK PANEL & WEBHOOK LOGGER */}
      <div className="flex flex-col md:flex-row h-64 shrink-0 bg-white border-t border-gray-200 z-20">
        
        {/* Left: Terminal Output Stream */}
        <div className="flex-1 flex flex-col border-r border-gray-200 font-sans">
          <div className="px-6 py-3 border-b border-gray-150 bg-gray-50/60 flex items-center justify-between shrink-0">
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-2">
              <Terminal className="h-4 w-4 text-indigo-600" />
              Workflow Execution Output Stream
            </h3>
            <button
              onClick={() => setConsoleLogs([])}
              className="text-[10px] text-gray-500 hover:text-gray-700 font-semibold cursor-pointer"
            >
              Clear Logs
            </button>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 bg-slate-950 font-mono text-[10.5px] space-y-1.5 scroll-smooth">
            {consoleLogs.length === 0 ? (
              <p className="text-slate-500 italic text-center pt-8">
                Console empty. Trigger a manual execution, schedule tick, or external Webhook to print compiler telemetry metadata.
              </p>
            ) : (
              consoleLogs.map((log, idx) => {
                let color = "text-slate-300";
                if (log.type === "success") color = "text-emerald-400 font-semibold";
                if (log.type === "err") color = "text-rose-450 font-semibold bg-rose-950/20 px-1 py-0.5 rounded";
                return (
                  <div key={idx} className="flex gap-2 leading-relaxed selection:bg-slate-700">
                    <span className="text-slate-500 select-none">[{log.time}]</span>
                    <span className={color}>{log.msg}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Captured webhook parameters lists */}
        <div className="flex-1 flex flex-col">
          <WebhookConsole onInjectPayloadToTrigger={handleInjectPayloadToTrigger} />
        </div>
      </div>
    </div>
  );
}
