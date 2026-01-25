
import React from 'react';
import { Icons } from '../../common/Icons';
import { Module } from '../../../types';
import { motion } from 'framer-motion';

interface BuilderSidebarProps {
    courseTitle: string;
    modules: Module[];
    activeModuleId: string | null;
    onSelectModule: (id: string | null) => void;
    onAddModule: () => void;
}

export const BuilderSidebar = ({ courseTitle, modules, activeModuleId, onSelectModule, onAddModule }: BuilderSidebarProps) => {
    return (
        <div className="w-full h-full flex flex-col bg-white dark:bg-[#0B1120] border-r border-gray-200 dark:border-white/5">
            <div className="p-6 border-b border-gray-100 dark:border-white/5">
                <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-1">Structure</h3>
                <p className="text-[9px] text-gray-400 mb-4">Each module becomes a Mastery Topic.</p>
                
                {/* Course Root Item */}
                <button 
                    onClick={() => onSelectModule(null)}
                    className={`w-full text-left p-3 rounded-xl flex items-center gap-3 transition-all ${
                        activeModuleId === null 
                            ? 'bg-indigo-600 text-white shadow-md' 
                            : 'bg-gray-50 dark:bg-white/5 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10'
                    }`}
                >
                    <Icons.Layout className="text-lg shrink-0" />
                    <span className="font-bold text-sm truncate">{courseTitle || 'Untitled Course'}</span>
                </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
                {modules.map((mod, idx) => (
                    <button 
                        key={mod.id}
                        onClick={() => onSelectModule(mod.id)}
                        className={`w-full text-left p-3 rounded-xl flex items-start gap-3 transition-all border ${
                            activeModuleId === mod.id 
                                ? 'bg-indigo-50 dark:bg-indigo-500/20 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-200' 
                                : 'bg-transparent border-transparent hover:bg-gray-50 dark:hover:bg-white/5 text-gray-500 dark:text-gray-400'
                        }`}
                    >
                        <div className={`mt-0.5 w-5 h-5 rounded flex items-center justify-center text-[10px] font-black shrink-0 ${
                            activeModuleId === mod.id ? 'bg-indigo-200 dark:bg-indigo-500/40' : 'bg-gray-100 dark:bg-white/10'
                        }`}>
                            {idx + 1}
                        </div>
                        <div className="min-w-0">
                            <p className={`text-sm font-bold truncate leading-tight ${activeModuleId === mod.id ? 'text-indigo-900 dark:text-white' : ''}`}>
                                {mod.title || 'Untitled Module'}
                            </p>
                            <p className="text-[10px] opacity-70 mt-0.5">{(mod.items || []).length} items</p>
                        </div>
                    </button>
                ))}
            </div>

            <div className="p-4 border-t border-gray-100 dark:border-white/5">
                <button 
                    onClick={onAddModule}
                    className="w-full py-3 border-2 border-dashed border-gray-200 dark:border-white/10 rounded-xl flex items-center justify-center gap-2 text-gray-400 hover:text-indigo-500 hover:border-indigo-200 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 transition-all font-bold text-xs uppercase tracking-wide"
                >
                    <Icons.Plus /> Add Module
                </button>
            </div>
        </div>
    );
};
