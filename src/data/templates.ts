/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Workflow } from "../types";

export const TEMPLATE_WORKFLOWS: Workflow[] = [
  {
    id: "crm-ai-agent",
    name: "VIP Customer CRM Route & AI Digest",
    description: "Accepts raw external customer leads, runs JavaScript formatting, splits VIP contracts, and queries Gemini to draft custom outreach pitches.",
    nodes: [
      {
        id: "webhook_trigger",
        name: "Webhook Trigger",
        category: "trigger",
        type: "webhook",
        position: { x: 80, y: 220 },
        properties: {
          webhookId: "sales-lead",
          notes: "Real-time incoming customer lead capturing endpoint"
        }
      },
      {
        id: "js_formatter",
        name: "Format Lead Payload",
        category: "action",
        type: "code",
        position: { x: 300, y: 220 },
        properties: {
          jsCode: `// Extract and format customer transaction levels\nconst name = input.name || "Alex Mercer";\nconst company = input.company || "Futurism Labs";\nconst budget = Number(input.budget) || 12000;\n\nreturn {\n  leadName: name,\n  leadCompany: company,\n  leadBudget: budget,\n  requiresVIPCare: (budget >= 10000),\n  processedDate: new Date().toLocaleDateString()\n};`
        }
      },
      {
        id: "vip_condition",
        name: "Is VIP Budget?",
        category: "logic",
        type: "if-condition",
        position: { x: 540, y: 220 },
        properties: {
          value1: "{{input.leadBudget}}",
          operator: "greaterThan",
          value2: "9999",
          notes: "Evaluates whether the lead budget crosses the contract line ($10,000)"
        }
      },
      {
        id: "gemini_pitch",
        name: "Gemini AI Sales Writer",
        category: "action",
        type: "gemini-query",
        position: { x: 800, y: 110 },
        properties: {
          prompt: "Draft an exciting 2-sentence sales proposal pitch for VIP client {{input.leadName}} at company {{input.leadCompany}} who has a budget of ${{input.leadBudget}}.",
          systemInstruction: "You are an elite enterprise B2B sales broker. Be persuasive, brief, and highly direct.",
          notes: "Uses Gemini Pro to auto-synthesize premium marketing communication scripts."
        }
      },
      {
        id: "dispatch_bot_vip",
        name: "Dispatch Premium Webhook",
        category: "action",
        type: "http-request",
        position: { x: 1040, y: 110 },
        properties: {
          url: "https://httpbin.org/post",
          httpMethod: "POST",
          body: `{\n  "status": "alert",\n  "message": "Enthusiastic enterprise lead registered!",\n  "proposal": "{{input.model_output}}"\n}`,
          notes: "Calls REST API to dispatch Slack alert bots"
        }
      },
      {
        id: "crm_low_value",
        name: "Standard CRM Record Logs",
        category: "action",
        type: "http-request",
        position: { x: 800, y: 350 },
        properties: {
          url: "https://httpbin.org/post",
          httpMethod: "POST",
          body: `{\n  "crm": "standard",\n  "leadName": "{{input.leadName}}",\n  "status": "archived-inbox"\n}`,
          notes: "Files low budget inquiries straight to standard pipeline logs."
        }
      }
    ],
    connections: [
      { id: "c1", fromId: "webhook_trigger", toId: "js_formatter", fromPort: "output", toPort: "input" },
      { id: "c2", fromId: "js_formatter", toId: "vip_condition", fromPort: "output", toPort: "input" },
      { id: "c3", fromId: "vip_condition", toId: "gemini_pitch", fromPort: "true", toPort: "input" },
      { id: "c4", fromId: "gemini_pitch", toId: "dispatch_bot_vip", fromPort: "output", toPort: "input" },
      { id: "c5", fromId: "vip_condition", toId: "crm_low_value", fromPort: "false", toPort: "input" }
    ]
  },
  {
    id: "analytics-cron",
    name: "Live Crypto Price Feed & Transform Scheduler",
    description: "Periodically executes an automated cron, pulls genuine coin rates from public REST services, performs JS scaling metrics, and logs updates.",
    nodes: [
      {
        id: "schedule_trigger",
        name: "Schedule (Interval: 12s)",
        category: "trigger",
        type: "schedule",
        position: { x: 100, y: 250 },
        properties: {
          interval: 12,
          notes: "Simulates automated clock crons pulsing transactions periodically."
        }
      },
      {
        id: "coin_fetch",
        name: "Fetch Live Prices",
        category: "action",
        type: "http-request",
        position: { x: 340, y: 250 },
        properties: {
          url: "https://api.coingecko.com/api/v3/simple/price?ids=ethereum,bitcoin,solana&vs_currencies=usd",
          httpMethod: "GET",
          notes: "Calls safe server-side API proxy to read true crypto rates data."
        }
      },
      {
        id: "price_transform",
        name: "Calculate Portfolios",
        category: "action",
        type: "code",
        position: { x: 580, y: 250 },
        properties: {
          jsCode: `// Calculate absolute asset balances against real crypto prices\nconst ethPrice = input?.ethereum?.usd || 3200;\nconst btcPrice = input?.bitcoin?.usd || 65000;\nconst solPrice = input?.solana?.usd || 140;\n\n// Portfolio sizes\nconst holdings = {\n  btc: 0.15,\n  eth: 2.5,\n  sol: 24\n};\n\nconst totalUSD = (holdings.btc * btcPrice) + (holdings.eth * ethPrice) + (holdings.sol * solPrice);\n\nreturn {\n  prices: { btcPrice, ethPrice, solPrice },\n  portfolio: holdings,\n  netWorthUSD: Math.round(totalUSD * 100) / 100,\n  updatedAt: new Date().toLocaleTimeString()\n};`
        }
      },
      {
        id: "log_metrics",
        name: "Post Analytics Database",
        category: "action",
        type: "http-request",
        position: { x: 820, y: 250 },
        properties: {
          url: "https://httpbin.org/post",
          httpMethod: "POST",
          body: `{\n  "metric": "financial_portfolio",\n  "netWorth": "{{input.netWorthUSD}}",\n  "bitcoin": "{{input.prices.btcPrice}}"\n}`,
          notes: "Relays configured data payload straight to endpoint log."
        }
      }
    ],
    connections: [
      { id: "c1", fromId: "schedule_trigger", toId: "coin_fetch", fromPort: "output", toPort: "input" },
      { id: "c2", fromId: "coin_fetch", toId: "price_transform", fromPort: "output", toPort: "input" },
      { id: "c3", fromId: "price_transform", toId: "log_metrics", fromPort: "output", toPort: "input" }
    ]
  },
  {
    id: "manual-ai-assistant",
    name: "Customer Feedback Sentiment AI Router",
    description: "Accepts manual review inputs, utilizes the Gemini API to detect customer sentiment (negative/positive), and routes support response structures.",
    nodes: [
      {
        id: "manual_trigger",
        name: "Manual Input Trigger",
        category: "trigger",
        type: "manual",
        position: { x: 80, y: 250 },
        properties: {
          notes: "Triggers on demand by supplying manual mock reviews to test workflow logic."
        }
      },
      {
        id: "gemini_sentiment",
        name: "AI Sentiment Detector",
        category: "action",
        type: "gemini-query",
        position: { x: 320, y: 250 },
        properties: {
          prompt: "Analyze the sentiment of this user concern: \"{{input.feedbackBody}}\". Reply with exactly one word in lowercase, either 'positive' or 'negative'. Do not include formatting.",
          systemInstruction: "You are a text classifiers system. Return exactly 'positive' or 'negative'.",
          notes: "Leverages Gemini to instantly extract semantic sentiments of unstructured text inputs."
        }
      },
      {
        id: "sentiment_checker",
        name: "Is Sentiment Positive?",
        category: "logic",
        type: "if-condition",
        position: { x: 560, y: 250 },
        properties: {
          value1: "{{input.model_output}}",
          operator: "contains",
          value2: "positive",
          notes: "Directs logic execution stream conditional on AI analysis results."
        }
      },
      {
        id: "http_thank_you",
        name: "Draft High Five Message",
        category: "action",
        type: "http-request",
        position: { x: 820, y: 150 },
        properties: {
          url: "https://httpbin.org/post",
          httpMethod: "POST",
          body: `{"text": "Thank you so much! Our team is thrilled to hear your review: {{input.feedbackBody}}"}`
        }
      },
      {
        id: "gemini_apology_bot",
        name: "Gemini APology Draft",
        category: "action",
        type: "gemini-query",
        position: { x: 820, y: 360 },
        properties: {
          prompt: "Draft a polite and empathetic customer support apology email for: \"{{input.feedbackBody}}\". Offer a free month coupon code."
        }
      }
    ],
    connections: [
      { id: "c1", fromId: "manual_trigger", toId: "gemini_sentiment", fromPort: "output", toPort: "input" },
      { id: "c2", fromId: "gemini_sentiment", toId: "sentiment_checker", fromPort: "output", toPort: "input" },
      { id: "c3", fromId: "sentiment_checker", toId: "http_thank_you", fromPort: "true", toPort: "input" },
      { id: "c4", fromId: "sentiment_checker", toId: "gemini_apology_bot", fromPort: "false", toPort: "input" }
    ]
  }
];
