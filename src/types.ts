/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type NodeTypeCategory = 'trigger' | 'action' | 'logic';

export interface WorkflowNode {
  id: string;
  name: string;
  category: NodeTypeCategory;
  type: string; // e.g., 'manual', 'webhook', 'schedule', 'http-request', 'gemini-query', 'code', 'if-condition', 'mock-data'
  position: { x: number; y: number };
  properties: {
    // Shared Node Settings
    notes?: string;
    
    // Webhook specific
    webhookId?: string;
    method?: 'GET' | 'POST';
    
    // HTTP Request specific
    url?: string;
    httpMethod?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    headers?: string; // stringified JSON
    body?: string;
    
    // Code specific
    jsCode?: string;
    
    // Gemini specific
    prompt?: string;
    systemInstruction?: string;
    temperature?: number;
    
    // IF condition specific
    value1?: string; // e.g. "{{ $json.body.priority }}"
    operator?: 'equal' | 'notEqual' | 'contains' | 'greaterThan' | 'lessThan';
    value2?: string;
    
    // Mock data specific
    dataType?: 'customers' | 'transactions' | 'feedback' | 'weather';
    count?: number;

    // Schedule specific
    interval?: number; // in seconds
  };
  // UI states
  status?: 'idle' | 'running' | 'success' | 'error';
  lastError?: string;
  lastExecutionData?: any; // Inputs & Outputs stored
}

export interface WorkflowConnection {
  id: string;
  fromId: string;
  toId: string;
  fromPort: 'output' | 'true' | 'false'; // IF nodes have 'true'/'false' output ports
  toPort: 'input';
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  nodes: WorkflowNode[];
  connections: WorkflowConnection[];
}

export interface WebhookLog {
  id: string;
  webhookId: string;
  receivedAt: string;
  method: string;
  headers: any;
  body: any;
}

export interface NodeExecutionResult {
  nodeId: string;
  success: boolean;
  input: any;
  output: any;
  error?: string;
  executionTimeMs: number;
}

export interface WorkflowRunResult {
  runId: string;
  status: 'success' | 'failed' | 'running';
  startedAt: string;
  endedAt?: string;
  results: Record<string, NodeExecutionResult>;
}
