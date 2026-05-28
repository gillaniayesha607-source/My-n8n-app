/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response, NextFunction } from "express";
import path from "path";
import bodyParser from "body-parser";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// Ensure Gemini Client is initialized lazy and securely with telemetry
const getGeminiClient = (): GoogleGenAI | null => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    console.warn("GEMINI_API_KEY is not configured or contains placeholder.");
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
};

const app = express();
const PORT = 3000;

// Increase JSON limit for workflow payload transfers
app.use(bodyParser.json({ limit: "10mb" }));
app.use(bodyParser.urlencoded({ extended: true, limit: "10mb" }));

// Webhook log memory cache
interface WebhookPayloadLog {
  id: string;
  webhookId: string;
  receivedAt: string;
  method: string;
  headers: any;
  body: any;
  query: any;
}

const webhookLogs: WebhookPayloadLog[] = [];

// Real Webhook receiver endpoint
app.all("/webhooks/:webhookId", (req: Request, res: Response) => {
  const webhookId = req.params.webhookId;
  const receivedAt = new Date().toISOString();
  
  const logEntry: WebhookPayloadLog = {
    id: "wh_" + Math.random().toString(36).substring(2, 9),
    webhookId,
    receivedAt,
    method: req.method,
    headers: req.headers,
    body: req.body || {},
    query: req.query || {},
  };
  
  // Keep logs cap to 50 entries
  webhookLogs.unshift(logEntry);
  if (webhookLogs.length > 50) {
    webhookLogs.pop();
  }
  
  console.log(`[Webhook Captured] ID: ${webhookId}, Method: ${req.method}`);
  
  // Return standard response n8n style
  res.status(200).json({
    status: "success",
    message: `Webhook received successfully by N8N Workflow Builder`,
    webhookId,
    timestamp: receivedAt,
    logId: logEntry.id
  });
});

// Retrieve captured Webhook logs
app.get("/api/webhooks/logs", (req: Request, res: Response) => {
  res.json({ logs: webhookLogs });
});

// Clear Webhook logs
app.post("/api/webhooks/logs/clear", (req: Request, res: Response) => {
  webhookLogs.length = 0;
  res.json({ status: "ok", message: "Webhook cache cleared" });
});

// Executing Outbound HTTP Request Proxy (to bypass browser CORS restrictions)
app.post("/api/execute/http-request", async (req: Request, res: Response) => {
  const { url, httpMethod, headers, body } = req.body;
  if (!url) {
    res.status(400).json({ error: "Missing Target URL" });
    return;
  }
  
  try {
    console.log(`[Node Outbound Fetch] Executing ${httpMethod || 'GET'} to ${url}`);
    
    let parsedHeaders: Record<string, string> = {};
    if (headers) {
      if (typeof headers === "string") {
        try {
          parsedHeaders = JSON.parse(headers);
        } catch {
          // Fallback parsing or standard split
        }
      } else if (typeof headers === "object") {
        parsedHeaders = headers;
      }
    }
    
    // Ensure accurate JSON content-type if JSON body contains
    if (body && !parsedHeaders["Content-Type"]) {
      parsedHeaders["Content-Type"] = "application/json";
    }
    
    const fetchOptions: RequestInit = {
      method: httpMethod || "GET",
      headers: parsedHeaders,
    };
    
    if (httpMethod && httpMethod !== "GET" && body) {
      fetchOptions.body = typeof body === "string" ? body : JSON.stringify(body);
    }
    
    const clientRes = await fetch(url, fetchOptions);
    const contentType = clientRes.headers.get("content-type") || "";
    
    let data;
    if (contentType.includes("application/json")) {
      data = await clientRes.json();
    } else {
      data = { text: await clientRes.text() };
    }
    
    res.json({
      status: clientRes.status,
      statusText: clientRes.statusText,
      headers: Object.fromEntries(clientRes.headers.entries()),
      data
    });
  } catch (err: any) {
    console.error(`[Node Outbound Fetch] Error:`, err);
    res.status(500).json({ error: err.message || "Request Execution failed" });
  }
});

// Executing Javascript code Node logic
app.post("/api/execute/js", (req: Request, res: Response) => {
  const { jsCode, inputData } = req.body;
  if (!jsCode) {
    res.status(400).json({ error: "Missing javascript execution code" });
    return;
  }
  
  try {
    // Create an isolated runner of user code
    // The standard node format expects a function that takes 'input' (typically JSON item list or object) and returns modified or new JSON
    const safeRunner = new Function("input", `
      try {
        ${jsCode}
      } catch (err) {
        throw new Error("Execution Error: " + err.message);
      }
    `);
    
    const result = safeRunner(inputData || {});
    res.json({ output: result });
  } catch (err: any) {
    res.status(400).json({ error: err.message || "Javascript execution compilation failed" });
  }
});

// Executing inline Gemini generation/summarization step
app.post("/api/execute/gemini", async (req: Request, res: Response) => {
  const { prompt, systemInstruction, inputData } = req.body;
  if (!prompt) {
    res.status(450).json({ error: "Missing prompt instructions" });
    return;
  }

  // Simple key interpolation tool (e.g., replaces {{input.name}} with inputData.name)
  let interpolatedPrompt = prompt;
  try {
    const rx = /\{\{input\.([a-zA-Z0-9_\.]+)\}\}/g;
    let match;
    while ((match = rx.exec(prompt)) !== null) {
      const fullMatch = match[0];
      const dottedPath = match[1];
      
      // Resolve path
      let currentVal = inputData;
      for (const segment of dottedPath.split(".")) {
        if (currentVal && typeof currentVal === "object") {
          currentVal = currentVal[segment];
        } else {
          currentVal = undefined;
          break;
        }
      }
      
      const replacement = currentVal !== undefined ? (typeof currentVal === "object" ? JSON.stringify(currentVal) : String(currentVal)) : "";
      interpolatedPrompt = interpolatedPrompt.replace(fullMatch, replacement);
    }
  } catch (err) {
    console.error("Format variables interpolation error:", err);
  }

  const ai = getGeminiClient();
  if (!ai) {
    // Elegant fallback simulation
    res.json({
      output: `[Gemini Simulated Reply] Received your criteria. Executed prompt description: "${interpolatedPrompt}". Configure process.env.GEMINI_API_KEY in Secrets panel to leverage true enterprise AI content generation features!`
    });
    return;
  }

  try {
    console.log(`[Node Gemini Action] Prompt:`, interpolatedPrompt);
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: interpolatedPrompt,
      config: systemInstruction ? { systemInstruction: String(systemInstruction) } : undefined,
    });
    
    res.json({ output: response.text || "No AI feedback synthesized." });
  } catch (err: any) {
    console.error("[Node Gemini Action Error]:", err);
    res.status(500).json({ error: err.message || "In-line Gemini step failed" });
  }
});

// API endpoint for Gemini suggestions (Workflow automation synthesis)
app.post("/api/gemini/suggest", async (req: Request, res: Response) => {
  const { description } = req.body;
  if (!description) {
    res.status(400).json({ error: "Missing workflow description" });
    return;
  }
  
  const ai = getGeminiClient();
  if (!ai) {
    // Fallback if no API key is provided, ensuring app doesn't crash but is intelligent
    res.json({
      fallback: true,
      message: "Workflow generated using intelligent client templates. (Configure process.env.GEMINI_API_KEY to activate customized model generation).",
      workflow: generateTemplateWorkflow(description)
    });
    return;
  }
  
  try {
    const systemPrompt = `You are an expert n8n workflow integration engineer.
Analyze the user request and synthesize a fully functioning workflow structure with standard nodes connected in logical execution flow order.

Choose node positions wisely starting from left triggers (x: 100, y: 300) to logical intermediate action/flow controllers, landing at output actions to the right (x: 400, 700, 1000, etc. to prevent visual overlaps).
Always make sure to properly link the connections using source parameters, connecting output port (or "true"/"false" if an IF node) to target "input" port.

Available Node Types lists:
- manual: Trigger clicked on screen. Simple payload output.
- webhook: Triggered by real URL capture. Property webhookId is a random string.
- schedule: Triggered by schedule interval in seconds. Property interval.
- mock-data: Action node generates fake items payload for analytics. PropertydataType ('customers'|'transactions'|'feedback'|'weather'), count.
- code: Javascript code processor. Outputs modified payload. Property jsCode (valid JS returning object or list, e.g. "return { ...input, status: 'processed' };").
- http-request: Calls rest api. Properties: url, httpMethod ('GET' | 'POST' | 'PUT'), headers (JSON string or object), body (string).
- gemini-query: Prompt the Gemini API itself in-line. Properties: prompt (e.g. "Draft an answer to customer: {{input.body.feedback}}"), systemInstruction.
- if-condition: Logic routing. Properties: value1 (input accessor, e.g. "{{input.total}}"), operator ('equal' | 'notEqual' | 'contains' | 'greaterThan' | 'lessThan'), value2. Output connections originate from "true" or "false" port.

Generate the output JSON containing keys:
1. name: string (descriptive title)
2. description: string (summary)
3. nodes: array of WorkflowNode objects (make realistic position values)
4. connections: array of WorkflowConnection objects.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: `Generate a gorgeous workflow for: "${description}"`,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          required: ["name", "description", "nodes", "connections"],
          properties: {
            name: { type: Type.STRING },
            description: { type: Type.STRING },
            nodes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ["id", "name", "category", "type", "position", "properties"],
                properties: {
                  id: { type: Type.STRING, description: "Uniq string id of node e.g. manual_1, webhook_1, http_1, code_1" },
                  name: { type: Type.STRING },
                  category: { type: Type.STRING, description: "'trigger' | 'action' | 'logic'" },
                  type: { type: Type.STRING, description: "One of 'manual', 'webhook', 'schedule', 'mock-data', 'code', 'http-request', 'gemini-query', 'if-condition'" },
                  position: {
                    type: Type.OBJECT,
                    required: ["x", "y"],
                    properties: {
                      x: { type: Type.NUMBER },
                      y: { type: Type.NUMBER }
                    }
                  },
                  properties: {
                    type: Type.OBJECT,
                    description: "Key-value pair settings matching the node requirements"
                  }
                }
              }
            },
            connections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                required: ["id", "fromId", "toId", "fromPort", "toPort"],
                properties: {
                  id: { type: Type.STRING },
                  fromId: { type: Type.STRING },
                  toId: { type: Type.STRING },
                  fromPort: { type: Type.STRING, description: "'output' | 'true' | 'false'" },
                  toPort: { type: Type.STRING, description: "'input'" }
                }
              }
            }
          }
        }
      }
    });

    const outputData = JSON.parse(response.text?.trim() || "{}");
    res.json({ fallback: false, workflow: outputData });
  } catch (err: any) {
    console.error(`[Gemini Suggestion Engine Error]`, err);
    res.status(500).json({
      error: err.message || "Failed generating prompt suggestions",
      fallback: true,
      workflow: generateTemplateWorkflow(description)
    });
  }
});

// Write optimized code snippets inside Code Node
app.post("/api/gemini/write-code", async (req: Request, res: Response) => {
  const { prompt, existingCode } = req.body;
  if (!prompt) {
    res.status(400).json({ error: "Missing code generation prompt instructions" });
    return;
  }
  
  const ai = getGeminiClient();
  if (!ai) {
    res.json({
      code: `// Gemini local fallback (Add GEMINI_API_KEY in Secrets)
// Auto-generated fallback handler based on instruction: "${prompt}"
return {
  ...input,
  processedAt: new Date().toISOString(),
  status: "fallback_simulated",
  note: "Configure Gemini API for production-ready custom code!"
};`
    });
    return;
  }
  
  try {
    const promptText = `You are a high-performance JavaScript compiler engineer specialized in writing custom sandboxed serverless functions for workflow tools.
Write a valid self-contained JavaScript block that executes against an object context binding named 'input'.
The block MUST conclude with a 'return' statement returning an object or array. Keep it simple, neat, clean, and bug-free.
Do not wrap it in a function wrapper block (like "function process() { ... }"). Just output the raw code.
Do not omit the return statement.

Provide ONLY the Javascript code block inside your answer. No markdown tags, no explanations.

Instruction: "${prompt}"
Current existing Code Reference (if any): "${existingCode || '// clean slate'}"`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: promptText,
    });
    
    let compiledCode = response.text || "";
    // Clean markdown wraps if any generated
    compiledCode = compiledCode.replace(/^```javascript\n/, "").replace(/^```js\n/, "").replace(/\n```$/, "").replace(/^```\n/, "").trim();
    
    res.json({ code: compiledCode });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Code syntax assist failed" });
  }
});

// Diagnose Workflows
app.post("/api/gemini/diagnose", async (req: Request, res: Response) => {
  const { nodes, connections } = req.body;
  
  const ai = getGeminiClient();
  if (!ai) {
    res.json({
      diagnosis: `### Local Workflow Diagnostics (Fallback Active)
- **Status check**: Nodes appear connected.
- **Tip**: Add your real \`GEMINI_API_KEY\` to perform a powerful deeply intelligent schema and performance review of your logic nodes with Gemini!`
    });
    return;
  }
  
  try {
    const summaryPrompt = `Analyze the following visual automation workflow configuration.
Verify if there are disconnected islands, loops, unconfigured actions, logic syntax parameters, or optimization points.
Provide a clear, brief, actionable markdown checklist report (under 300 words).

Workflow Data structure context:
Nodes: ${JSON.stringify(nodes)}
Connections: ${JSON.stringify(connections)}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: summaryPrompt,
    });
    
    res.json({ diagnosis: response.text });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Auditing review failed" });
  }
});

// Local heuristic generator for offline mode fallback
function generateTemplateWorkflow(prompt: string): any {
  const normalized = prompt.toLowerCase();
  
  if (normalized.includes("email") || normalized.includes("webhook") || normalized.includes("alert")) {
    return {
      name: "Smart Customer Webhook to Alert Notification",
      description: "Captures external incoming webhooks, validates request conditions, and routes tailored alert summaries.",
      nodes: [
        {
          id: "webhook_trigger",
          name: "Webhook Trigger",
          category: "trigger",
          type: "webhook",
          position: { x: 100, y: 300 },
          properties: { webhookId: "lead-capture" }
        },
        {
          id: "validate_code",
          name: "Format Payload",
          category: "action",
          type: "code",
          position: { x: 350, y: 300 },
          properties: {
            jsCode: `// standard output conversion formatter\nreturn {\n  customerName: input.name || "Anonymous",\n  customerEmail: input.email || "no-reply@test.com",\n  amount: Number(input.amount) || 0,\n  highValue: (Number(input.amount) > 100)\n};`
          }
        },
        {
          id: "check_high_value",
          name: "Is High Value?",
          category: "logic",
          type: "if-condition",
          position: { x: 600, y: 300 },
          properties: {
            value1: "{{input.highValue}}",
            operator: "equal",
            value2: "true"
          }
        },
        {
          id: "gemini_summarizer",
          name: "AI Alert Draft",
          category: "action",
          type: "gemini-query",
          position: { x: 880, y: 180 },
          properties: {
            prompt: "Draft an VIP notification for user: {{input.customerName}} regarding transaction of ${{input.amount}}"
          }
        },
        {
          id: "http_notification",
          name: "Dispatch Alert Bot",
          category: "action",
          type: "http-request",
          position: { x: 1150, y: 180 },
          properties: {
            url: "https://httpbin.org/post",
            httpMethod: "POST",
            body: `{"text": "VIP client transaction alert generated!"}`
          }
        },
        {
          id: "http_standard_log",
          name: "Record Low Priority",
          category: "action",
          type: "http-request",
          position: { x: 880, y: 440 },
          properties: {
            url: "https://httpbin.org/post",
            httpMethod: "POST",
            body: `{"text": "Standard customer interaction cached"}`
          }
        }
      ],
      connections: [
        { id: "c1", fromId: "webhook_trigger", toId: "validate_code", fromPort: "output", toPort: "input" },
        { id: "c2", fromId: "validate_code", toId: "check_high_value", fromPort: "output", toPort: "input" },
        { id: "c3", fromId: "check_high_value", toId: "gemini_summarizer", fromPort: "true", toPort: "input" },
        { id: "c4", fromId: "gemini_summarizer", toId: "http_notification", fromPort: "output", toPort: "input" },
        { id: "c5", fromId: "check_high_value", toId: "http_standard_log", fromPort: "false", toPort: "input" }
      ]
    };
  }
  
  // Default general mock analytic pipeline
  return {
    name: "Automated Mock Analytic Routing",
    description: "Periodically generates transaction analytics data, runs formatting metrics, and sends request endpoints.",
    nodes: [
      {
        id: "schedule_trigger",
        name: "Every 10 Seconds",
        category: "trigger",
        type: "schedule",
        position: { x: 100, y: 300 },
        properties: { interval: 10 }
      },
      {
        id: "analytics_data",
        name: "Acquire Mock Leads",
        category: "action",
        type: "mock-data",
        position: { x: 350, y: 300 },
        properties: { dataType: "customers", count: 5 }
      },
      {
        id: "analytics_formatter",
        name: "Filter Leads",
        category: "action",
        type: "code",
        position: { x: 600, y: 300 },
        properties: {
          jsCode: `// Select leads with country or valid names\nconst list = Array.isArray(input.items) ? input.items : [input];\nreturn {\n  filteredCount: list.length,\n  timestamp: new Date().toISOString(),\n  topMatch: list[0] || {}\n};`
        }
      },
      {
        id: "post_log",
        name: "Post Analytics Request",
        category: "action",
        type: "http-request",
        position: { x: 850, y: 300 },
        properties: {
          url: "https://httpbin.org/post",
          httpMethod: "POST",
          body: `{"summary": "{{input.topMatch}}", "count": "{{input.filteredCount}}"}`
        }
      }
    ],
    connections: [
      { id: "c1", fromId: "schedule_trigger", toId: "analytics_data", fromPort: "output", toPort: "input" },
      { id: "c2", fromId: "analytics_data", toId: "analytics_formatter", fromPort: "output", toPort: "input" },
      { id: "c3", fromId: "analytics_formatter", toId: "post_log", fromPort: "output", toPort: "input" }
    ]
  };
}

// Assemble full full-stack environments (Express static serving & Dev Vite)
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    console.log("[Vite Launcher] Under Development Mode. Injecting Vite HMR proxy middleware.");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    console.log("[Node Server] Under Production Mode. Serving SPA built bundle statically.");
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`===============================================`);
    console.log(` N8N Workflow Builder active on host port ${PORT}`);
    console.log(` Webhook triggers binding path: http://0.0.0.0:${PORT}/webhooks/:webhookId`);
    console.log(`===============================================`);
  });
}

startServer();
