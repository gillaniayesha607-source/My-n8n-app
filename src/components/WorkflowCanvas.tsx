/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState } from "react";
import { 
  Play, Trash2, GitPullRequest, Code, Globe, 
  HelpCircle, Sparkles, Terminal, FileJson, Clock, CheckCircle, AlertTriangle 
} from "lucide-react";
import { WorkflowNode, WorkflowConnection } from "../types";

interface WorkflowCanvasProps {
  nodes: WorkflowNode[];
  connections: WorkflowConnection[];
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string) => void;
  onUpdateNodePosition: (nodeId: string, position: { x: number; y: number }) => void;
  onDeleteNode: (nodeId: string) => void;
  onDeleteConnection: (connectionId: string) => void;
  onStartConnectionDraw: (fromNodeId: string, fromPort: 'output' | 'true' | 'false') => void;
  connectionDrawing: { fromId: string; fromPort: 'output' | 'true' | 'false' } | null;
  onCompleteConnectionDraw: (toNodeId: string) => void;
  activeExecutingPath: Set<string>; // ID list of connections highlighting during simulation
}

const CARD_WIDTH = 200;
const CARD_HEIGHT = 86;

export default function WorkflowCanvas({
  nodes,
  connections,
  selectedNodeId,
  onSelectNode,
  onUpdateNodePosition,
  onDeleteNode,
  onDeleteConnection,
  onStartConnectionDraw,
  connectionDrawing,
  onCompleteConnectionDraw,
  activeExecutingPath,
}: WorkflowCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Handle workspace panning
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    // If clicking on ports or nodes, do not pan
    const target = e.target as HTMLElement;
    if (target.closest(".node-card") || target.closest(".port-anchor")) {
      return;
    }
    setIsPanning(true);
    setPanStart({ x: e.clientX - panOffset.x, y: e.clientY - panOffset.y });
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPanOffset({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
    } else if (draggedNodeId) {
      // Calculate new node position
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const rawX = e.clientX - rect.left - panOffset.x - dragOffset.x;
      const rawY = e.clientY - rect.top - panOffset.y - dragOffset.y;
      
      // Snap to grid 4px to look super modular and neat
      const gridSnapX = Math.round(rawX / 4) * 4;
      const gridSnapY = Math.round(rawY / 4) * 4;
      
      onUpdateNodePosition(draggedNodeId, { x: gridSnapX, y: gridSnapY });
    }
  };

  const handleCanvasMouseUp = () => {
    setIsPanning(false);
    setDraggedNodeId(null);
  };

  // Node Dragging Start
  const handleNodeDragStart = (e: React.MouseEvent, nodeId: string, nodePos: { x: number; y: number }) => {
    e.stopPropagation();
    onSelectNode(nodeId);
    
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left - panOffset.x;
    const clickY = e.clientY - rect.top - panOffset.y;
    
    setDraggedNodeId(nodeId);
    setDragOffset({
      x: clickX - nodePos.x,
      y: clickY - nodePos.y,
    });
  };

  // Port Locations Mapper
  const getPortCoords = (node: WorkflowNode, port: 'input' | 'output' | 'true' | 'false') => {
    const x = node.position.x;
    const y = node.position.y;
    
    if (port === 'input') {
      return { x: x, y: y + CARD_HEIGHT / 2 };
    }
    
    if (node.type === 'if-condition') {
      if (port === 'true') {
        return { x: x + CARD_WIDTH, y: y + CARD_HEIGHT / 3 };
      }
      if (port === 'false') {
        return { x: x + CARD_WIDTH, y: y + (CARD_HEIGHT * 2) / 3 };
      }
    }
    
    return { x: x + CARD_WIDTH, y: y + CARD_HEIGHT / 2 };
  };

  // Match icon with category/type
  const getNodeIcon = (type: string) => {
    switch (type) {
      case 'webhook':
        return <Globe className="h-4.5 w-4.5 text-orange-600" />;
      case 'schedule':
        return <Clock className="h-4.5 w-4.5 text-teal-600" />;
      case 'manual':
        return <Play className="h-4.5 w-4.5 text-emerald-600 fill-emerald-50" />;
      case 'code':
        return <Code className="h-4.5 w-4.5 text-blue-600" />;
      case 'http-request':
        return <Globe className="h-4.5 w-4.5 text-indigo-600" />;
      case 'gemini-query':
        return <Sparkles className="h-4.5 w-4.5 text-purple-600 animate-pulse" />;
      case 'if-condition':
        return <GitPullRequest className="h-4.5 w-4.5 text-amber-600" />;
      case 'mock-data':
        return <FileJson className="h-4.5 w-4.5 text-fuchsia-600" />;
      default:
        return <HelpCircle className="h-4.5 w-4.5 text-gray-400" />;
    }
  };

  // Node Color Accent Decorator
  const getNodeColorClass = (type: string) => {
    switch (type) {
      case 'webhook':
        return 'border-orange-200 bg-orange-50/40 text-orange-850';
      case 'schedule':
        return 'border-teal-200 bg-teal-50/40 text-teal-85%;';
      case 'manual':
        return 'border-emerald-200 bg-emerald-50/40 text-emerald-850';
      case 'code':
        return 'border-blue-200 bg-blue-50/40 text-blue-800';
      case 'http-request':
        return 'border-indigo-200 bg-indigo-50/40 text-indigo-800';
      case 'gemini-query':
        return 'border-purple-200 bg-purple-50/40 text-purple-800';
      case 'if-condition':
        return 'border-amber-200 bg-amber-50/40 text-amber-800';
      case 'mock-data':
        return 'border-fuchsia-200 bg-fuchsia-50/40 text-fuchsia-800';
      default:
        return 'border-gray-200 bg-gray-50/40 text-gray-800';
    }
  };

  return (
    <div
      ref={canvasRef}
      onMouseDown={handleCanvasMouseDown}
      onMouseMove={handleCanvasMouseMove}
      onMouseUp={handleCanvasMouseUp}
      onMouseLeave={handleCanvasMouseUp}
      className="relative flex-1 h-full select-none overflow-hidden cursor-grab active:cursor-grabbing bg-[#fafafc] bg-dot-pattern"
    >
      {/* HUD Controls */}
      <div className="absolute top-4 left-4 z-20 flex flex-col gap-1.5 pointer-events-none">
        <div className="bg-white/95 backdrop-blur shadow-sm border border-gray-200 rounded-lg p-2.5 flex items-center gap-3">
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <div className="text-xs font-medium text-gray-700">
            Infinite Workspace Panner
          </div>
          <div className="text-[10px] font-mono bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">
            Drag blank canvas space to pan
          </div>
        </div>
      </div>

      <div className="absolute bottom-4 left-4 z-25 bg-white shadow border border-gray-200 p-2 text-[11px] text-gray-500 rounded-md font-mono flex items-center gap-4.5 pointer-events-auto">
        <div>Pan X: <span className="text-gray-900 font-semibold">{Math.round(panOffset.x)}px</span></div>
        <div>Pan Y: <span className="text-gray-900 font-semibold">{Math.round(panOffset.y)}px</span></div>
        <button 
          onClick={() => setPanOffset({ x: 0, y: 0 })}
          className="text-indigo-600 hover:text-indigo-800 font-sans cursor-pointer hover:underline"
        >
          Reset View
        </button>
      </div>

      {/* SVG Canvas Lines Layer */}
      <svg
        className="absolute inset-0 z-0 pointer-events-none w-full h-full"
        style={{
          transform: `translate(${panOffset.x}px, ${panOffset.y}px)`,
        }}
      >
        <defs>
          <marker
            id="arrowhead"
            markerWidth="10"
            markerHeight="7"
            refX="6"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill="#cbd5e1" />
          </marker>
          <marker
            id="arrowhead-active"
            markerWidth="10"
            markerHeight="7"
            refX="6"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0, 10 3.5, 0 7" fill="#6366f1" />
          </marker>
        </defs>

        {/* Existing Connections */}
        {connections.map((c) => {
          const fromNode = nodes.find((n) => n.id === c.fromId);
          const toNode = nodes.find((n) => n.id === c.toId);
          if (!fromNode || !toNode) return null;

          const start = getPortCoords(fromNode, c.fromPort);
          const end = getPortCoords(toNode, c.toPort);

          // Control point formulas for beautiful Bézier curves
          const dx = Math.abs(end.x - start.x) * 0.5;
          const cp1x = start.x + Math.max(dx, 40);
          const cp1y = start.y;
          const cp2x = end.x - Math.max(dx, 40);
          const cp2y = end.y;

          const isPathActive = activeExecutingPath.has(c.id);

          return (
            <g key={c.id}>
              {/* Backing clickable hit target path */}
              <path
                d={`M ${start.x} ${start.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${end.x} ${end.y}`}
                fill="none"
                stroke="transparent"
                strokeWidth="12"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteConnection(c.id);
                }}
                className="cursor-pointer group hover:stroke-rose-100/40 pointer-events-auto"
                title="Click line to sever connection"
              />

              {/* Main curve */}
              <path
                d={`M ${start.x} ${start.y} C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${end.x} ${end.y}`}
                fill="none"
                stroke={isPathActive ? "#6366f1" : "#94a3b8"}
                strokeWidth={isPathActive ? "3.5" : "1.8"}
                markerEnd={isPathActive ? "url(#arrowhead-active)" : "url(#arrowhead)"}
                className={`transition-colors duration-200 ${isPathActive ? "connection-line-active" : ""}`}
              />

              {/* Central connection sever label */}
              <foreignObject
                x={(start.x + end.x) / 2 - 12}
                y={(start.y + end.y) / 2 - 12}
                width="24"
                height="24"
                className="pointer-events-auto"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteConnection(c.id);
                  }}
                  className="rounded-full bg-white text-gray-400 hover:text-red-500 hover:bg-red-50 hover:border-red-200 border border-gray-200 flex items-center justify-center shadow-sm w-5 h-5 transition-all text-xs cursor-pointer ml-[2px] mt-[2px]"
                  title="Sever connection"
                >
                  ×
                </button>
              </foreignObject>
            </g>
          );
        })}

        {/* Temporary curve during mouse pointer pull */}
        {connectionDrawing && (() => {
          const fromNode = nodes.find((n) => n.id === connectionDrawing.fromId);
          if (!fromNode) return null;
          const start = getPortCoords(fromNode, connectionDrawing.fromPort);
          // Let's draw standard lines as dynamic overlays
          return (
            <path
              d={`M ${start.x} ${start.y} Q ${start.x + 100} ${start.y - 30}, ${start.x + 150} ${start.y}`}
              fill="none"
              stroke="#818cf8"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          );
        })()}
      </svg>

      {/* Floating Nodes Element Grid */}
      <div
        className="absolute inset-0 z-10 pointer-events-none w-full h-full"
        style={{
          transform: `translate(${panOffset.x}px, ${panOffset.y}px)`,
        }}
      >
        {nodes.map((node) => {
          const isSelected = selectedNodeId === node.id;
          const hasError = node.status === 'error';
          const isRunning = node.status === 'running';
          const isSuccess = node.status === 'success';

          return (
            <div
              key={node.id}
              id={`node_card_${node.id}`}
              style={{
                left: `${node.position.x}px`,
                top: `${node.position.y}px`,
                width: `${CARD_WIDTH}px`,
                height: `${CARD_HEIGHT}px`,
              }}
              onMouseDown={(e) => handleNodeDragStart(e, node.id, node.position)}
              className={`node-card absolute pointer-events-auto select-none rounded-xl bg-white border border-gray-200 flex flex-col justify-between p-3 cursor-grab active:cursor-grabbing group hover:border-indigo-400 hover:shadow-md transition-shadow transition-colors bg-white/95 backdrop-blur-sm shadow-sm ${
                isSelected ? "ring-2 ring-indigo-500 border-indigo-400 shadow-md" : ""
              } ${isSuccess ? "pulse-glow-success" : ""} ${isRunning ? "pulse-glow-running" : ""}`}
            >
              {/* Card Header */}
              <div className="flex items-center justify-between pointer-events-none select-none">
                <div className="flex items-center gap-2">
                  <div className={`p-1 rounded-lg border ${getNodeColorClass(node.type)}`}>
                    {getNodeIcon(node.type)}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] font-bold text-gray-800 line-clamp-1">
                      {node.name}
                    </span>
                    <span className="text-[9px] font-mono text-gray-400 uppercase tracking-wider">
                      {node.type}
                    </span>
                  </div>
                </div>

                {/* Quick node delete trash action */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteNode(node.id);
                  }}
                  className="p-1 rounded hover:bg-rose-50 text-gray-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-auto cursor-pointer"
                  title="Delete node"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Status and dynamic description badges */}
              <div className="flex items-center justify-between text-[10px] text-gray-500 select-none pointer-events-none mt-2">
                <div className="flex items-center gap-1.5 font-sans">
                  {isRunning && (
                    <span className="flex items-center gap-1 text-blue-500 font-medium">
                      <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse" />
                      running
                    </span>
                  )}
                  {hasError && (
                    <span className="flex items-center gap-1 text-rose-500 font-semibold" title={node.lastError}>
                      <AlertTriangle className="h-3 w-3" />
                      error
                    </span>
                  )}
                  {isSuccess && (
                     <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                       <CheckCircle className="h-3 w-3 text-emerald-500" />
                       completed
                     </span>
                  )}
                  {node.status === undefined || node.status === 'idle' ? (
                    <span className="text-gray-400 flex items-center gap-1">
                       <span className="h-1.5 w-1.5 rounded-full bg-gray-300" />
                       idle
                    </span>
                  ) : null}
                </div>

                {node.properties.notes ? (
                  <span className="text-[9px] text-gray-400 italic line-clamp-1 max-w-[100px]" title={node.properties.notes}>
                    {node.properties.notes}
                  </span>
                ) : (
                  <span className="text-[9px] text-gray-400 font-mono">
                    ID: {node.id.split("_")[1] || node.id}
                  </span>
                )}
              </div>

              {/* Visual Ports Anchors */}
              {/* Input port anchor (only for Action/Logic nodes on left) */}
              {node.category !== 'trigger' && (
                <div
                  onMouseUp={(e) => {
                    e.stopPropagation();
                    onCompleteConnectionDraw(node.id);
                  }}
                  className="port-anchor absolute -left-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-gray-100 border border-gray-300 hover:border-indigo-500 hover:bg-indigo-50 flex items-center justify-center transition-all cursor-pointer pointer-events-auto active:scale-125"
                  title="Target input port"
                >
                  <div className="h-1.5 w-1.5 rounded-full bg-indigo-500 pointer-events-none" />
                </div>
              )}

              {/* Output ports anchor on right (different positions if Condition Split) */}
              {node.type === 'if-condition' ? (
                <>
                  {/* True Port */}
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      onStartConnectionDraw(node.id, 'true');
                    }}
                    className="port-anchor absolute -right-2 top-1/3 -translate-y-1/2 w-4 h-4 rounded-full bg-emerald-50 border border-emerald-300 hover:border-emerald-500 hover:bg-emerald-100 flex items-center justify-center transition-all cursor-pointer pointer-events-auto active:scale-125"
                    title="Drag to connect True branch"
                  >
                    <span className="absolute -top-4 text-[8px] font-bold text-emerald-600">T</span>
                    <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 pointer-events-none" />
                  </div>

                  {/* False Port */}
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      onStartConnectionDraw(node.id, 'false');
                    }}
                    className="port-anchor absolute -right-2 top-2/3 -translate-y-1/2 w-4 h-4 rounded-full bg-rose-50 border border-rose-300 hover:border-rose-500 hover:bg-rose-100 flex items-center justify-center transition-all cursor-pointer pointer-events-auto active:scale-125"
                    title="Drag to connect False branch"
                  >
                    <span className="absolute -bottom-4 text-[8px] font-bold text-rose-600">F</span>
                    <div className="h-1.5 w-1.5 rounded-full bg-rose-500 pointer-events-none" />
                  </div>
                </>
              ) : (
                /* Standard Output Port */
                <div
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    onStartConnectionDraw(node.id, 'output');
                  }}
                  className="port-anchor absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-gray-150 border border-gray-300 hover:border-indigo-500 hover:bg-indigo-50 flex items-center justify-center transition-all cursor-pointer pointer-events-auto active:scale-125"
                  title="Drag and link connection"
                >
                  <div className="h-1.5 w-1.5 rounded-full bg-indigo-500 pointer-events-none" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
