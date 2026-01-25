
import React, { useRef } from 'react';
import { Icons } from '../../common/Icons';
import { CurriculumStandard } from '../../../types';
import { SUBJECT_REGISTRY } from '../../../registry/index';
import { motion } from 'framer-motion';
import { toast } from '../../../services/toast';

interface CourseSettingsProps {
    title: string; setTitle: (v: string) => void;
    subjectName: string; setSubjectName: (v: string) => void;
    grade: string; setGrade: (v: string) => void;
    imgUrl: string; setImgUrl: (v: string) => void;
    standard: CurriculumStandard; setStandard: (v: CurriculumStandard) => void;
    onSave: () => void;
}

export const CourseSettings = ({ 
    title, setTitle, 
    subjectName, setSubjectName, 
    grade, setGrade, 
    imgUrl, setImgUrl, 
    standard, setStandard,
    onSave 
}: CourseSettingsProps) => {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                toast.error("File Too Large", "Max image size is 5MB");
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => {
                setImgUrl(reader.result as string);
                toast.success("Image Uploaded", "Course header updated.");
            };
            reader.readAsDataURL(file);
        }
    };

    return (
        <div className="bg-white dark:bg-[#0B1120] p-8 rounded-[40px] border border-gray-200 dark:border-white/10 shadow-2xl sticky top-28 overflow-hidden group">
            {/* Visual Profile Block */}
            <div className="relative h-40 rounded-[28px] overflow-hidden mb-10 shadow-lg border border-white/5 bg-[#0F172A]">
                <motion.img 
                    initial={{ scale: 1.1 }}
                    animate={{ scale: 1 }}
                    src={imgUrl || 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=800&auto=format'} 
                    className="w-full h-full object-cover opacity-60 transition-all duration-1000" 
                    alt="" 
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
                <div className="absolute bottom-5 left-6 right-6 z-10">
                    <span className="text-[8px] font-black text-indigo-400 uppercase tracking-[0.3em] mb-1 block">Subject Header Image</span>
                    <h3 className="text-lg font-display font-black text-white leading-tight truncate">{title || 'New Subject'}</h3>
                </div>
            </div>

            <div className="space-y-10">
                <section className="space-y-6">
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-glow"></div>
                        <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">General Information</h4>
                    </div>

                    <div className="space-y-4">
                        <div className="relative">
                            <label className="absolute left-4 top-2 text-[8px] font-black text-indigo-500 uppercase tracking-widest z-10">Subject Category</label>
                            <select 
                                value={subjectName} 
                                onChange={e => setSubjectName(e.target.value)} 
                                className="w-full bg-gray-50 dark:bg-black/40 border-2 border-transparent dark:border-white/5 p-4 pt-7 rounded-2xl text-xs font-bold focus:border-indigo-500/50 outline-none transition-all appearance-none dark:text-white"
                            >
                                {Object.values(SUBJECT_REGISTRY).map(sub => (
                                    <option key={sub.id} value={sub.name}>{sub.name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="relative">
                            <label className="absolute left-4 top-2 text-[8px] font-black text-indigo-500 uppercase tracking-widest z-10">Class Display Name</label>
                            <input 
                                value={title} 
                                onChange={e => setTitle(e.target.value)} 
                                className="w-full bg-gray-50 dark:bg-black/40 border-2 border-transparent dark:border-white/5 p-4 pt-7 rounded-2xl text-sm font-bold focus:border-indigo-500/50 outline-none transition-all dark:text-white"
                                placeholder="e.g. Grade 10 Physical Sciences (A)"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                             <div className="relative">
                                <label className="absolute left-4 top-2 text-[8px] font-black text-indigo-500 uppercase tracking-widest z-10">Target Grade</label>
                                <select 
                                    value={grade} 
                                    onChange={e => setGrade(e.target.value)} 
                                    className="w-full bg-gray-50 dark:bg-black/40 border-2 border-transparent dark:border-white/5 p-4 pt-7 rounded-2xl text-sm font-bold focus:border-indigo-500/50 outline-none appearance-none dark:text-white"
                                >
                                    {[7,8,9,10,11,12].map(g => <option key={g} value={g.toString()}>Grade {g}</option>)}
                                </select>
                            </div>
                            <div className="relative">
                                <label className="absolute left-4 top-2 text-[8px] font-black text-indigo-500 uppercase tracking-widest z-10">Curriculum</label>
                                <div className="flex bg-gray-100 dark:bg-black/60 p-1 rounded-2xl border border-gray-200 dark:border-white/10 mt-2">
                                    <button onClick={() => setStandard('CAPS')} className={`flex-1 py-3 text-[9px] font-black uppercase rounded-xl transition-all ${standard === 'CAPS' ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-md' : 'text-gray-400'}`}>CAPS</button>
                                    <button onClick={() => setStandard('IEB')} className={`flex-1 py-3 text-[9px] font-black uppercase rounded-xl transition-all ${standard === 'IEB' ? 'bg-white dark:bg-indigo-600 text-indigo-600 dark:text-white shadow-md' : 'text-gray-400'}`}>IEB</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="space-y-4">
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-glow"></div>
                        <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Appearance</h4>
                    </div>
                    <div className="relative flex gap-2">
                        <div className="flex-1 relative">
                            <label className="absolute left-4 top-2 text-[8px] font-black text-indigo-500 uppercase tracking-widest z-10">Header Image URL</label>
                            <input 
                                value={imgUrl} 
                                onChange={e => setImgUrl(e.target.value)} 
                                className="w-full bg-gray-50 dark:bg-black/40 border-2 border-transparent dark:border-white/5 p-4 pt-7 rounded-2xl text-[10px] font-mono focus:border-indigo-500/50 outline-none transition-all dark:text-white"
                                placeholder="Paste image link from Unsplash..."
                            />
                        </div>
                        <button 
                            onClick={() => fileInputRef.current?.click()}
                            className="w-16 bg-gray-100 dark:bg-white/5 border-2 border-transparent hover:border-indigo-200 dark:hover:border-white/20 rounded-2xl flex items-center justify-center text-gray-400 hover:text-indigo-500 transition-all"
                            title="Upload Image"
                        >
                            <Icons.Upload />
                        </button>
                        <input 
                            ref={fileInputRef}
                            type="file" 
                            accept="image/*" 
                            className="hidden" 
                            onChange={handleImageUpload} 
                        />
                    </div>
                </section>

                <div className="pt-8 border-t border-gray-100 dark:border-white/5">
                    <button 
                        onClick={onSave}
                        className="w-full py-5 bg-indigo-600 text-white rounded-[24px] font-black text-xs uppercase tracking-[0.2em] shadow-xl hover:bg-indigo-700 transition-all active:scale-95 flex items-center justify-center gap-3"
                    >
                        <Icons.FloppyDisk /> Save Settings
                    </button>
                </div>
            </div>
        </div>
    );
};
