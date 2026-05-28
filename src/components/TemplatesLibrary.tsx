/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BookOpen, ArrowRight, Zap, RefreshCw, Layers } from "lucide-react";
import { TEMPLATE_WORKFLOWS } from "../data/templates";
import { Workflow } from "../types";

interface TemplatesLibraryProps {
  onSelectTemplate: (workflow: Workflow) => void;
  currentWorkflowId: string;
}

export default function TemplatesLibrary({
  onSelectTemplate,
  currentWorkflowId,
}: TemplatesLibraryProps) {
  return (
    <div id="templates_library_panel" className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-2 mb-3">
          <BookOpen className="h-5 w-5 text-indigo-600" />
          <h2 className="text-sm font-semibold text-gray-900">
            Pre-assembled Automation Architectures
          </h2>
          <span className="text-[10px] font-mono bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full font-bold">
            {TEMPLATE_WORKFLOWS.length} Built-in Recipes
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {TEMPLATE_WORKFLOWS.map((tpl) => {
            const isActive = currentWorkflowId === tpl.id;
            
            // Generate visual badges/tags
            const tags = Array.from(new Set(tpl.nodes.map(n => n.type)));

            return (
              <div
                key={tpl.id}
                onClick={() => onSelectTemplate(tpl)}
                style={{ contentVisibility: "auto" }}
                className={`p-4 border rounded-xl flex flex-col justify-between transition-all cursor-pointer group hover:shadow-md ${
                  isActive
                    ? "border-indigo-500 bg-indigo-50/20 shadow-sm"
                    : "border-gray-200 hover:border-indigo-350 bg-white"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2.5 mb-1.5">
                    <h3 className="text-xs font-bold text-gray-900 group-hover:text-indigo-600 transition-colors">
                      {tpl.name}
                    </h3>
                    <span className="p-1 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <Zap className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-500 font-sans leading-relaxed mb-3 scroll-clamp-2">
                    {tpl.description}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {/* Visual Node pipeline chain tracker */}
                  <div className="flex flex-wrap gap-1">
                    {tags.map((tag, idx) => (
                      <span
                        key={idx}
                        className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-gray-100 hover:bg-gray-150 text-gray-500 capitalize"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t border-gray-100 pt-2.5">
                    <span className="text-[10px] text-gray-400 font-mono">
                      {tpl.nodes.length} nodes · {tpl.connections.length} links
                    </span>
                    <button
                      type="button"
                      className="text-[10.5px] font-semibold text-indigo-600 group-hover:translate-x-1 duration-200 transition-transform flex items-center gap-1 cursor-pointer pointer-events-none select-none"
                    >
                      {isActive ? "Currently Active" : "Bootstrap Recipe"}
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
