
import React, { useState, useEffect, useMemo } from 'react';
import { Icons } from '../common/Icons';
import { Module, Course, ModuleItem } from '../../types';
import { RichTextRenderer } from '../common/Renderers';
import { useContentStore } from '../../services/store';
import { motion, AnimatePresence } from 'framer-motion';

// Specialized Logic Imports
import { YouTubePlayer } from './player/YouTubePlayer';
import { AILessonView } from './player/AILessonView';
import { AssessmentView } from './player/AssessmentView';
import { IntuitionLabView } from './IntuitionLabView';
import { GraphingTutor } from './GraphingTutor';

// --- SAFE DATA ARCHITECTURE ---
// Ensure we never render with undefined arrays
const useSafeModuleData = (module: Module | undefined) => {
    return useMemo(() => {
        if (!module) return { safeItems: [], hasData: false, title: "" };
        const items = Array.isArray(module.items) ? module.items : [];
        return { safeItems: items, hasData: true, title: module.title };
    }, [module]);
};

export const ModulePlayer = ({ module, course, onBack }: { module: Module, course: Course, onBack: () => void }) => {
    const { hydrateModuleItem, hydratedItems } = useContentStore();
    
    // 1. Sanitize Data Immediately
    const { safeItems, hasData, title } = useSafeModuleData(module);
    
    // 2. State relies on sanitized data
    const [selectedItem, setSelectedItem] = useState<ModuleItem | null>(safeItems.length > 0 ? safeItems[0] : null);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(true);

    // 3. Immediate Fallback if data is missing (Prevents white screen)
    if (!hasData || !module) {
        return (
            <div className="fixed inset-0 bg-[#020617] flex items-center justify-center text-white z-[100]">
                 <div className="text-center">
                    <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-xs font-bold uppercase tracking-widest text-indigo-400">Loading Module...</p>
                 </div>
            </div>
        );
    }

    // Logic: Trigger lazy hydration when an item is selected
    useEffect(() => {
        if (selectedItem && !hydratedItems.has(selectedItem.id)) {
            hydrateModuleItem(course.id, module.id, selectedItem.id);
        }
        const stage = document.getElementById('cinema-stage');
        if (stage) stage.scrollTo(0, 0);
    }, [selectedItem, course.id, module.id, hydrateModuleItem, hydratedItems]);

    // Derived Item with latest hydration data
    const activeItem = safeItems.find(i => i.id === selectedItem?.id) || selectedItem;
    const isHydrating = activeItem && !hydratedItems.has(activeItem.id) && activeItem.type !== 'video';

    // RENDER STRATEGY: Switch based on content type
    const renderContent = () => {
        if (!activeItem) return <div className="text-white text-center opacity-50 mt-20">Select a topic from the sidebar</div>;

        if (activeItem.type === 'intuition_lab') {
            return <IntuitionLabView onBack={() => setSelectedItem(null)} topic={activeItem.title} />;
        }

        if (activeItem.type === 'ai_lesson') {
            if (isHydrating) return <HydrationSkeleton title={activeItem.title} />;
            
            // Safe JSON Parse
            let parsedContent: any = {};
            try {
                parsedContent = activeItem.content ? JSON.parse(activeItem.content) : {};
            } catch(e) { /* ignore */ }

            // Specialized Routing for Graphing Lab inside Lesson
            if (parsedContent.subject === 'graphing-lab') {
                return <GraphingTutor data={parsedContent} onBack={onBack} />;
            }

            return <AILessonView data={activeItem.content || ''} onBack={onBack} />;
        }
        
        if (activeItem.type === 'quiz' || activeItem.type === 'past_paper') {
            return <AssessmentView item={activeItem} course={course} onBack={() => setSelectedItem(null)} />;
        }

        if (activeItem.type === 'video') {
            return (
                <div className="w-full aspect-video rounded-[56px] overflow-hidden shadow-2xl border border-white/5 bg-black">
                    <YouTubePlayer url={activeItem.content || ''} title={activeItem.title} />
                </div>
            );
        }

        // Default: Note/File
        return (
            <div className="w-full max-w-4xl bg-white p-12 md:p-24 rounded-[64px] shadow-2xl relative border border-gray-100 paper-texture overflow-hidden">
                <div className="absolute top-0 inset-x-0 h-2.5 bg-gradient-to-r from-indigo-500 to-purple-600"></div>
                <h3 className="text-5xl md:text-7xl font-display font-black text-gray-900 mb-16 tracking-tighter leading-[0.9]">{activeItem.title}</h3>
                <div className="prose prose-xl prose-indigo max-w-none font-serif">
                    <RichTextRenderer content={activeItem.content || ''} />
                </div>
            </div>
        );
    };

    // If full-screen interactive mode (labs/quizzes), render without player shell
    if (activeItem && ['intuition_lab', 'quiz', 'past_paper', 'ai_lesson'].includes(activeItem.type)) {
        return renderContent();
    }

    return (
        <div className="fixed inset-0 bg-[#020617] flex flex-col font-sans overflow-hidden z-[100] animate-in fade-in duration-700">
            {/* HUD Header */}
            <motion.header 
                initial={{ y: -100 }} animate={{ y: 0 }}
                className="absolute top-6 inset-x-6 h-20 z-50 flex items-center justify-between px-8 bg-white/5 backdrop-blur-3xl rounded-[32px] border border-white/10 shadow-2xl"
            >
                <div className="flex items-center gap-6">
                    <button onClick={onBack} className="p-3.5 bg-white/5 hover:bg-white/10 rounded-2xl text-gray-400 hover:text-white transition-all border border-white/5 active:scale-90">
                        <Icons.ArrowLeft />
                    </button>
                    <div className="h-10 w-px bg-white/10" />
                    <div>
                        <h2 className="text-xl font-display font-black text-white leading-none uppercase tracking-tight">{course.title}</h2>
                        <div className="flex items-center gap-3 mt-2 text-[10px] text-gray-500 font-black uppercase tracking-[0.3em]">
                            <span className="text-indigo-400">{title}</span>
                            <Icons.CaretRight className="text-[8px] opacity-20" />
                            <span className="text-white/80">{activeItem?.title || 'Overview'}</span>
                        </div>
                    </div>
                </div>

                <button 
                    onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                    className={`p-3.5 rounded-2xl border transition-all ${!isSidebarCollapsed ? 'bg-indigo-600 border-indigo-500 text-white shadow-glow' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'}`}
                >
                    <Icons.List />
                </button>
            </motion.header>

            <div className="flex-1 flex overflow-hidden relative">
                <main id="cinema-stage" className="flex-1 bg-transparent overflow-y-auto relative z-10 custom-scrollbar overscroll-contain">
                    <div className="min-h-full w-full flex items-center justify-center p-6 lg:p-20 pt-32">
                        {activeItem ? (
                            <motion.div 
                                key={activeItem.id}
                                initial={{ opacity: 0, scale: 0.98, y: 20 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                className="w-full max-w-6xl h-full flex flex-col items-center justify-center"
                            >
                                {isHydrating ? <HydrationSkeleton title={activeItem.title} /> : renderContent()}
                            </motion.div>
                        ) : (
                            <div className="text-center opacity-50">
                                <Icons.Books className="text-6xl text-white mb-4 mx-auto" />
                                <h3 className="text-xl font-bold text-white">No Content Available</h3>
                            </div>
                        )}
                    </div>
                </main>

                {/* Playlist Sidebar */}
                <AnimatePresence>
                    {!isSidebarCollapsed && (
                        <motion.aside 
                            initial={{ x: 400, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 400, opacity: 0 }}
                            className="absolute right-6 top-32 bottom-8 w-[380px] z-40 bg-white/5 backdrop-blur-3xl rounded-[40px] border border-white/10 shadow-2xl flex flex-col overflow-hidden"
                        >
                            <div className="p-8 border-b border-white/5 flex items-center justify-between">
                                <span className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.4em]">Playlist</span>
                                <span className="bg-white/10 px-3 py-1 rounded-xl text-[10px] font-black text-gray-400 uppercase tracking-widest">{safeItems.length} Nodes</span>
                            </div>
                            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-3">
                                {safeItems.map((item) => (
                                    <button 
                                        key={item.id} 
                                        onClick={() => setSelectedItem(item)} 
                                        className={`w-full text-left p-6 rounded-[32px] transition-all flex items-start gap-5 relative overflow-hidden ${selectedItem?.id === item.id 
                                            ? 'bg-indigo-600 text-white shadow-xl' 
                                            : 'bg-transparent text-gray-400 hover:bg-white/5'}`}
                                    >
                                        <div className="mt-1 flex-shrink-0 text-2xl">
                                            {item.type === 'video' ? <Icons.PlayFilled className="text-lg" /> : (item.type === 'quiz' || item.type === 'past_paper') ? <Icons.Exam /> : <Icons.FileText />}
                                        </div>
                                        <div className="min-w-0">
                                            <h4 className="text-[13px] font-black leading-tight mb-1 truncate uppercase tracking-tight">{item.title}</h4>
                                            <p className="text-[9px] font-black uppercase tracking-[0.2em] opacity-50">{item.type.replace('_', ' ')}</p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </motion.aside>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

const HydrationSkeleton = ({ title }: { title: string }) => (
    <div className="flex flex-col items-center gap-8 animate-pulse text-center text-white">
        <div className="w-24 h-24 bg-indigo-500/20 rounded-[32px] flex items-center justify-center border border-indigo-500/30">
            <div className="w-12 h-12 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
        </div>
        <div>
            <h3 className="text-2xl font-display font-black opacity-40 uppercase tracking-tight mb-2">Syncing {title}</h3>
            <p className="text-[10px] font-black text-indigo-500 uppercase tracking-[0.4em]">Hydrating logic nodes...</p>
        </div>
    </div>
);
