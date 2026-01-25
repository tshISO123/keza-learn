
import React, { useMemo, useState, useRef, useEffect } from 'react';
import { useStore, useUiStore, useAuthStore, useStudentStore } from '../../services/store';
import { Icons } from '../common/Icons';
import { ProfileEditor } from './ProfileEditor';
import { AvatarShop } from './AvatarShop';
import { AppLayout } from '../layout/AppLayout';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from '../../services/toast';
import { PastPaperLibrary } from './PastPaperLibrary';
import { MasteryLevel, Course } from '../../types';
import { MOCK_COURSES } from '../../data/mockData';
import { EmptyState, Button, Card, Typography } from '../common/DesignSystem';

interface SubjectCardProps {
    course: any;
    onSelect: (id: string) => void;
}

const SubjectCard: React.FC<SubjectCardProps> = ({ course, onSelect }) => {
    const modules = course.modules || [];
    const progress = modules.length > 0 
      ? Math.round((modules.reduce((acc: number, m: any) => acc + (m.completedCount || 0), 0) / Math.max(1, modules.reduce((acc: number, m: any) => acc + (m.totalCount || 1), 0))) * 100)
      : 0;

    return (
      <motion.div 
          whileHover={{ y: -8 }}
          onClick={() => onSelect(course.id)}
          className="group relative h-[280px] rounded-3xl overflow-hidden shadow-md hover:shadow-2xl transition-all duration-500 cursor-pointer bg-slate-900 border border-slate-200 dark:border-white/5"
      >
          <div className="absolute inset-0">
              <img 
                  src={course.imageUrl || 'https://images.unsplash.com/photo-1509062522246-37559cc792f9?w=800&auto=format&fit=crop'} 
                  alt={course.title}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/60 to-transparent opacity-90 transition-opacity duration-300 group-hover:opacity-80"></div>
          </div>
          
          <div className="absolute inset-0 p-6 flex flex-col justify-between z-10">
              <div className="flex justify-between items-start">
                  <span className="px-3 py-1 bg-white/10 backdrop-blur-md rounded-lg text-[10px] font-black uppercase tracking-widest text-white border border-white/10">
                      Grade {course.grade}
                  </span>
                  <div className="w-8 h-8 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity transform translate-y-2 group-hover:translate-y-0">
                      <Icons.CaretRight />
                  </div>
              </div>

              <div>
                  <h3 className="text-2xl font-display font-black text-white leading-tight mb-1 drop-shadow-sm">{course.title}</h3>
                  <p className="text-xs font-medium text-slate-300 mb-4 flex items-center gap-2">
                      <span>{course.teacherName}</span>
                      <span className="w-1 h-1 rounded-full bg-slate-500"></span>
                      <span>{modules.length} Modules</span>
                  </p>

                  <div className="space-y-2">
                      <div className="flex justify-between items-end text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          <span>Progress</span>
                          <span className="text-white">{progress}%</span>
                      </div>
                      <div className="w-full bg-white/20 h-1.5 rounded-full overflow-hidden backdrop-blur-sm">
                          <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${progress}%` }}
                              transition={{ duration: 1, delay: 0.2 }}
                              className="bg-indigo-500 h-full rounded-full shadow-[0_0_10px_rgba(99,102,241,0.5)]" 
                          />
                      </div>
                  </div>
              </div>
          </div>
      </motion.div>
    );
};

export const StudentDashboard = ({ onSelectCourse }: { onSelectCourse: (id: string) => void }) => {
  const { courses, schoolEvents, requestEnrollment, addCourse } = useStore();
  const { students } = useStudentStore();
  const { currentUser } = useAuthStore();
  const { theme, setTheme, navigateTo } = useUiStore();
  const { logout } = useAuthStore();
  
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [showCatalog, setShowCatalog] = useState(false);
  const [showPapers, setShowPapers] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // --- Logic ---
  const myStudent = students.find(s => s.id === currentUser?.id);
  
  const focusAreas = useMemo(() => {
      if (!myStudent?.skills) return [];
      return Object.entries(myStudent.skills)
          .filter(([_, level]) => level === MasteryLevel.RED || level === MasteryLevel.YELLOW)
          .map(([topic, level]) => ({ topic, level }))
          .slice(0, 3);
  }, [myStudent]);

  const safeCourses = courses || [];

  const resumeCourse = useMemo(() => {
      if (safeCourses.length === 0) return null;
      return safeCourses.find(c => c.enrollments?.some(e => e.studentId === currentUser?.id && e.status === 'approved'));
  }, [safeCourses, currentUser]);

  const myCourses = safeCourses.filter(c => 
    c.enrollments?.some(e => e.studentId === currentUser?.id && e.status === 'approved')
  );

  const availableCourses = safeCourses.filter(c => 
    c.grade === currentUser?.grade &&
    !c.enrollments?.some(e => e.studentId === currentUser?.id)
  );

  const handleJoin = (courseId: string, courseTitle: string) => {
      if (!currentUser) return;
      requestEnrollment(courseId, currentUser.id, currentUser.name);
      toast.success("Request Sent", `Teacher notified for ${courseTitle}.`);
  };

  const startIntervention = (topic: string) => {
      const course = safeCourses.find(c => c.modules.some(m => m.title === topic));
      navigateTo('tutor_session', course?.id, null, topic);
      toast.info("Thandi AI", `Starting focused review on ${topic}...`);
  };

  const loadDemoCourse = () => {
      if (!currentUser) return;
      const demoCourse = MOCK_COURSES[0];
      const newCourse: Course = {
          ...demoCourse,
          id: `demo-${Date.now()}`,
          enrollments: [...(demoCourse.enrollments || []), { 
              studentId: currentUser.id, 
              studentName: currentUser.name, 
              status: 'approved', 
              date: new Date().toISOString() 
          }]
      };
      addCourse(newCourse);
      toast.success("Demo Loaded", "Mathematics Grade 10 has been added to your dashboard.");
  };

  const getTimeGreeting = () => {
      const h = new Date().getHours();
      if (h < 12) return "Sawubona";
      if (h < 18) return "Wenjani";
      return "Goede Hoop";
  };

  const ProfileMenu = () => (
      <div className="relative" ref={menuRef}>
          <button 
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex items-center gap-3 p-1 pl-3 rounded-full bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-white/10 hover:border-indigo-300 dark:hover:border-indigo-500/50 transition-all shadow-sm group"
          >
              <div className="text-right hidden sm:block">
                  <p className="text-sm font-bold text-slate-900 dark:text-white leading-none">{currentUser?.name}</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5 group-hover:text-indigo-500 transition-colors">Grade {currentUser?.grade}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-slate-200 dark:bg-slate-700 border-2 border-white dark:border-slate-600 shadow-sm overflow-hidden relative">
                  {currentUser?.profilePicture ? (
                      <img src={currentUser.profilePicture} className="w-full h-full object-cover" />
                  ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-500 font-bold">{currentUser?.name.charAt(0)}</div>
                  )}
              </div>
          </button>

          <AnimatePresence>
              {menuOpen && (
                  <motion.div 
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute right-0 top-full mt-3 w-72 bg-white dark:bg-[#1E293B] rounded-3xl shadow-2xl border border-slate-100 dark:border-white/10 overflow-hidden z-50 origin-top-right"
                  >
                      <div className="p-5 border-b border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-black/20">
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mb-1">Signed in as</p>
                          <p className="font-bold text-slate-900 dark:text-white truncate">{currentUser?.username}</p>
                      </div>
                      
                      <div className="p-3 space-y-1">
                          <button 
                              onClick={() => { setShowShop(true); setMenuOpen(false); }}
                              className="w-full flex items-center justify-between p-3 rounded-2xl hover:bg-amber-50 dark:hover:bg-amber-900/10 transition-colors group"
                          >
                              <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center text-lg group-hover:scale-110 transition-transform">
                                      <Icons.Trophy />
                                  </div>
                                  <span className="text-sm font-bold text-slate-700 dark:text-slate-200">Keza Coins</span>
                              </div>
                              <span className="text-xs font-black bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 px-2 py-1 rounded-lg">
                                  {currentUser?.kezaCoins || 0}
                              </span>
                          </button>

                          <button 
                              onClick={() => { setShowProfileEditor(true); setMenuOpen(false); }}
                              className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-slate-50 dark:hover:bg-white/5 transition-colors text-slate-600 dark:text-slate-300"
                          >
                              <Icons.UserGear className="text-lg" />
                              <span className="text-sm font-bold">Edit Profile</span>
                          </button>
                      </div>

                      <div className="p-3 border-t border-slate-100 dark:border-white/5">
                          <button 
                              onClick={logout}
                              className="w-full flex items-center gap-3 p-3 rounded-2xl hover:bg-red-50 dark:hover:bg-red-900/10 text-red-600 dark:text-red-400 transition-colors"
                          >
                              <Icons.SignOut className="text-lg" />
                              <span className="text-sm font-bold">Sign Out</span>
                          </button>
                      </div>
                  </motion.div>
              )}
          </AnimatePresence>
      </div>
  );

  if (showPapers) {
      return (
          <AppLayout
            title="Resource Library"
            description="Access your past papers and study materials."
            actions={<ProfileMenu />}
          >
              <PastPaperLibrary onBack={() => setShowPapers(false)} />
          </AppLayout>
      );
  }

  return (
    <AppLayout 
        title="Student Portal" 
        description={`Academic Year ${new Date().getFullYear()} • Grade ${currentUser?.grade}`}
        actions={<ProfileMenu />}
    >
        <div className="max-w-6xl mx-auto space-y-10 pb-20 animate-in fade-in slide-in-from-bottom-4 duration-700">
            
            {/* 1. Hero Workspace */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 relative overflow-hidden rounded-[40px] bg-slate-900 text-white shadow-2xl group border border-white/10">
                    <div className="absolute inset-0">
                        <img 
                            src="https://images.unsplash.com/photo-1523240795612-9a054b0db644?q=80&w=2071&auto=format&fit=crop" 
                            className="w-full h-full object-cover opacity-60 group-hover:scale-105 transition-transform duration-[2s] ease-out" 
                            alt="Students Studying" 
                        />
                        <div className="absolute inset-0 bg-gradient-to-r from-slate-900/90 via-slate-900/60 to-transparent"></div>
                    </div>

                    <div className="relative z-10 p-10 flex flex-col h-full justify-center min-h-[320px]">
                        <div>
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-white/10 backdrop-blur-md border border-white/20 text-white text-[10px] font-black uppercase tracking-[0.2em] mb-4">
                                <Icons.Sparkle /> Welcome Back
                            </div>
                            <h2 className="text-4xl md:text-5xl font-display font-black leading-tight max-w-lg mb-4 tracking-tight">
                                {getTimeGreeting()}, <br />
                                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 to-white">
                                    {currentUser?.name.split(' ')[0]}.
                                </span>
                            </h2>
                            <p className="text-slate-300 font-medium text-base max-w-md leading-relaxed">
                                Your digital campus is ready. Dive back into your subjects or explore new topics today.
                            </p>
                        </div>

                        {resumeCourse ? (
                            <div className="flex items-center gap-4 mt-8">
                                <Button 
                                    variant="surface"
                                    size="lg"
                                    onClick={() => onSelectCourse(resumeCourse.id)}
                                    icon={<Icons.PlayFilled />}
                                >
                                    Resume: {resumeCourse.title}
                                </Button>
                            </div>
                        ) : (
                            <div className="flex items-center gap-4 mt-8">
                                <Button 
                                    variant="surface"
                                    size="lg"
                                    onClick={loadDemoCourse}
                                    icon={<Icons.Plus />}
                                >
                                    Load Demo Content
                                </Button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Column: AI Focus & Stats */}
                <div className="flex flex-col gap-6">
                    {/* NEW: AI Focus Recommendations */}
                    {focusAreas.length > 0 ? (
                        <Card className="p-6 flex flex-col flex-1">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                                    <Icons.Target className="text-indigo-500" /> Focus Areas
                                </h3>
                                <span className="text-[9px] font-black text-white bg-indigo-500 px-2 py-0.5 rounded-full animate-pulse">{focusAreas.length}</span>
                            </div>
                            <div className="space-y-3 overflow-y-auto max-h-[140px] custom-scrollbar pr-1">
                                {focusAreas.map((area, idx) => (
                                    <div key={idx} className="flex items-center justify-between p-3 bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/30 rounded-xl group">
                                        <div>
                                            <div className="text-xs font-bold text-gray-800 dark:text-white">{area.topic}</div>
                                            <div className="text-[9px] font-black text-red-500 uppercase">{(area.level as string).replace('_', ' ')}</div>
                                        </div>
                                        <button 
                                            onClick={() => startIntervention(area.topic)}
                                            className="p-2 bg-white dark:bg-black/20 rounded-lg text-indigo-600 hover:text-indigo-700 shadow-sm hover:scale-105 transition-all"
                                            title="Practice with Thandi"
                                        >
                                            <Icons.Brain />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    ) : (
                        <Card className="p-6 flex flex-col justify-center flex-1 items-center text-center">
                            <div className="w-12 h-12 bg-green-100 dark:bg-green-900/20 text-green-600 rounded-2xl flex items-center justify-center text-2xl mb-2">
                                <Icons.CheckCircle />
                            </div>
                            <p className="text-xs font-bold text-gray-600 dark:text-gray-300">All Topics Mastered</p>
                            <p className="text-[10px] text-gray-400">Great job! Keep it up.</p>
                        </Card>
                    )}

                    {/* Quick Stats Row */}
                    <div className="grid grid-cols-2 gap-4 h-24">
                        <div className="bg-emerald-50 dark:bg-emerald-900/10 rounded-[24px] border border-emerald-100 dark:border-emerald-500/20 flex flex-col items-center justify-center text-emerald-700 dark:text-emerald-400">
                            <span className="text-2xl font-black">{myStudent?.masteryScore || 0}%</span>
                            <span className="text-[9px] font-bold uppercase tracking-widest opacity-70">Avg Mastery</span>
                        </div>
                        <div className="bg-blue-50 dark:bg-blue-900/10 rounded-[24px] border border-blue-100 dark:border-blue-500/20 flex flex-col items-center justify-center text-blue-700 dark:text-blue-400">
                            <span className="text-2xl font-black">{myStudent?.engagementScore || 0}</span>
                            <span className="text-[9px] font-bold uppercase tracking-widest opacity-70">Engagement</span>
                        </div>
                    </div>
                </div>
            </section>

            {/* 2. Academic Grid & Study Group */}
            <section>
                <div className="flex justify-between items-end mb-6 px-2">
                    <div>
                        <Typography.H2>My Subjects</Typography.H2>
                        <Typography.Body className="text-xs mt-1">Enrolled Courses</Typography.Body>
                    </div>
                    <Button 
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowCatalog(true)} 
                        icon={<Icons.Plus />}
                    >
                        Manage Subjects
                    </Button>
                </div>

                {myCourses.length === 0 ? (
                     <EmptyState 
                        icon={<Icons.Books />}
                        title="No Courses Yet"
                        description="You aren't enrolled in any courses. Browse the catalog to get started."
                        action={
                            <Button onClick={() => setShowCatalog(true)} icon={<Icons.Plus />}>Browse Catalog</Button>
                        }
                     />
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {/* Add Study Group Button */}
                        <motion.button 
                            whileHover={{ y: -5 }}
                            onClick={() => navigateTo('study_group')}
                            className="group flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-indigo-200 dark:border-indigo-500/20 hover:border-indigo-300 dark:hover:border-indigo-500/50 bg-indigo-50/50 dark:bg-indigo-500/5 hover:bg-indigo-100 dark:hover:bg-indigo-500/10 transition-all h-[280px]"
                        >
                            <div className="w-16 h-16 rounded-full bg-white dark:bg-white/10 shadow-sm flex items-center justify-center text-indigo-400 group-hover:text-indigo-600 transition-colors mb-4 group-hover:scale-110 duration-300">
                                <Icons.UsersThree className="text-2xl" />
                            </div>
                            <span className="text-sm font-bold text-indigo-500 group-hover:text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">Join Study Group</span>
                            <span className="text-[9px] text-gray-400 mt-1">Peer Collaboration</span>
                        </motion.button>

                        {myCourses.map(course => <SubjectCard key={course.id} course={course} onSelect={onSelectCourse} />)}
                        
                        <motion.button 
                            whileHover={{ y: -5 }}
                            onClick={() => setShowCatalog(true)}
                            className="group flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-200 dark:border-white/10 hover:border-indigo-300 dark:hover:border-indigo-500/50 bg-slate-50/50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 transition-all h-[280px]"
                        >
                            <div className="w-16 h-16 rounded-full bg-white dark:bg-white/10 shadow-sm flex items-center justify-center text-slate-400 group-hover:text-indigo-500 transition-colors mb-4 group-hover:scale-110 duration-300">
                                <Icons.Plus className="text-2xl" />
                            </div>
                            <span className="text-sm font-bold text-slate-500 group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-white uppercase tracking-wider">Browse Catalog</span>
                        </motion.button>
                    </div>
                )}
            </section>

            {/* 3. Resource Dock */}
            <section className="bg-slate-900 text-white rounded-[40px] p-8 md:p-10 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500 rounded-full blur-[80px] opacity-20 -mr-20 -mt-20"></div>
                
                <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-8">
                    <div className="flex items-center gap-6">
                        <div className="w-16 h-16 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center text-3xl shadow-glow">
                            <Icons.Exam />
                        </div>
                        <div>
                            <h3 className="text-xl font-bold mb-1">Exam Preparation Zone</h3>
                            <p className="text-slate-400 text-sm max-w-md">Access past papers, practice quizzes, and review memorandums for your grade.</p>
                        </div>
                    </div>
                    <div className="flex gap-4 w-full md:w-auto">
                        <Button 
                            variant="outline" 
                            className="border-white/20 text-white hover:bg-white/10 hover:border-white/40"
                            onClick={() => setShowPapers(true)}
                        >
                            Past Papers
                        </Button>
                        <Button 
                            variant="primary"
                            onClick={() => setShowPapers(true)}
                        >
                            Browse Library
                        </Button>
                    </div>
                </div>
            </section>

        </div>

        {/* Catalog Modal */}
        {showCatalog && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
                <motion.div 
                    initial={{ scale: 0.95 }} animate={{ scale: 1 }} 
                    className="bg-white dark:bg-[#0B1120] w-full max-w-2xl rounded-[32px] shadow-2xl flex flex-col max-h-[80vh] overflow-hidden"
                >
                    <div className="p-6 border-b border-slate-100 dark:border-white/5 flex justify-between items-center">
                        <h3 className="font-bold text-lg text-slate-900 dark:text-white">Subject Catalog</h3>
                        <button onClick={() => setShowCatalog(false)} className="p-2 hover:bg-slate-100 dark:hover:bg-white/10 rounded-full text-slate-500"><Icons.X /></button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-6 space-y-4">
                        {availableCourses.length === 0 ? (
                            <div className="text-center py-10 text-slate-400 italic">No new subjects available for your grade.</div>
                        ) : availableCourses.map(c => (
                            <div key={c.id} className="flex items-center justify-between p-4 border border-slate-200 dark:border-white/10 rounded-2xl hover:border-indigo-500 transition-colors group">
                                <div className="flex items-center gap-4">
                                    <div className="w-12 h-12 bg-slate-100 dark:bg-white/10 rounded-xl flex items-center justify-center text-xl font-bold text-slate-500">
                                        {c.title.charAt(0)}
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-slate-900 dark:text-white">{c.title}</h4>
                                        <p className="text-xs text-slate-500">{c.subject} • Grade {c.grade}</p>
                                    </div>
                                </div>
                                <Button size="sm" onClick={() => handleJoin(c.id, c.title)}>Enroll</Button>
                            </div>
                        ))}
                    </div>
                </motion.div>
            </div>
        )}

        {showShop && <AvatarShop onClose={() => setShowShop(false)} />}
        {showProfileEditor && <ProfileEditor onClose={() => setShowProfileEditor(false)} />}
    </AppLayout>
  );
};
