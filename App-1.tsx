
import React, { Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { useAuthStore, useStudentStore, useContentStore, useUiStore } from './services/store';
import { UserRole } from './types';
import { AuthScreen } from './components/AuthScreen';
import { OfflineIndicator } from './components/common/OfflineIndicator';
import { ToastContainer } from './components/common/ToastContainer';
import { OnboardingFlow } from './components/common/OnboardingFlow';
import { MotionConfig } from 'framer-motion';

const TeacherDashboard = React.lazy(() => import('./components/teacher/TeacherDashboard').then(module => ({ default: module.TeacherDashboard })));
const ParentDashboard = React.lazy(() => import('./components/parent/ParentDashboard').then(module => ({ default: module.ParentDashboard })));
const StudentDashboard = React.lazy(() => import('./components/student/StudentDashboard').then(module => ({ default: module.StudentDashboard })));
const StudentCourseView = React.lazy(() => import('./components/student/StudentCourseView').then(module => ({ default: module.StudentCourseView })));
const HeadmasterDashboard = React.lazy(() => import('./components/headmaster/HeadmasterDashboard').then(module => ({ default: module.HeadmasterDashboard })));
const HeadmasterHome = React.lazy(() => import('./components/headmaster/HeadmasterHome').then(module => ({ default: module.HeadmasterHome })));
const HeadmasterStaff = React.lazy(() => import('./components/headmaster/HeadmasterStaff').then(module => ({ default: module.HeadmasterStaff })));
const HeadmasterAnalytics = React.lazy(() => import('./components/headmaster/HeadmasterAnalytics').then(module => ({ default: module.HeadmasterAnalytics })));
const InteractiveTutor = React.lazy(() => import('./components/student/InteractiveTutor').then(module => ({ default: module.InteractiveTutor })));
const IntuitionLabView = React.lazy(() => import('./components/student/IntuitionLabView').then(module => ({ default: module.IntuitionLabView })));
const GraphingTutor = React.lazy(() => import('./components/student/GraphingTutor').then(module => ({ default: module.GraphingTutor })));
const StudyGroup = React.lazy(() => import('./components/student/StudyGroup').then(module => ({ default: module.StudyGroup }))); // Imported
const ChatWidget = React.lazy(() => import('./components/ChatWidget').then(module => ({ default: module.ChatWidget })));
const ModulePlayer = React.lazy(() => import('./components/student/ModulePlayer').then(module => ({ default: module.ModulePlayer })));

const Loading = () => (
    <div className="h-screen w-screen flex items-center justify-center bg-[#020617]">
        <div className="flex flex-col items-center gap-6">
            <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-white/20 font-black uppercase tracking-[0.6em] text-[10px] animate-pulse">Synchronizing Visual Environment</p>
        </div>
    </div>
);

const App = () => {
  const currentUser = useAuthStore(state => state.currentUser);
  const students = useStudentStore(state => state.students);
  const courses = useContentStore(state => state.courses);
  const { activeView, activeCourseId, activeIntuitionTopic, navigateTo, activePreview, setPreview, liteMode } = useUiStore();

  if (!currentUser) {
      return (
        <React.Fragment>
            <ToastContainer />
            <AuthScreen />
        </React.Fragment>
      );
  }

  // --- IMMERSIVE LAYER (High Priority) ---
  // If we are in preview mode, bypass the entire shell
  if (activePreview) {
      return (
        <MotionConfig transition={liteMode ? { duration: 0 } : undefined}>
            <Suspense fallback={<Loading />}>
                <ToastContainer />
                <ModulePlayer 
                    module={activePreview.module} 
                    course={activePreview.course} 
                    onBack={() => setPreview(null)} 
                />
            </Suspense>
        </MotionConfig>
      );
  }

  const renderDashboard = () => {
      if (currentUser.role === UserRole.HEADMASTER) {
          if (activeView === 'staff') return <HeadmasterStaff />;
          if (activeView === 'analytics') return <HeadmasterAnalytics />;
          if (activeView === 'dashboard') return <HeadmasterDashboard />;
          return <HeadmasterHome />;
      }
      if (currentUser.role === UserRole.TEACHER || currentUser.role === UserRole.ADMIN) return <TeacherDashboard />;
      if (currentUser.role === UserRole.PARENT) return <ParentDashboard />;

      const studentProfile = students.find(s => s.id === currentUser.id) || {
        id: currentUser.id,
        name: currentUser.name,
        grade: currentUser.grade || '10',
        engagementScore: 0,
        masteryScore: 0,
        skills: {},
        lo_progress: {},
        assignments: []
      };

      if (activeView === 'tutor_session') {
        return <InteractiveTutor onBack={() => navigateTo('course_view', activeCourseId)} context={{ subject: courses.find(c => c.id === activeCourseId)?.subject || 'General', topic: 'Mentorship', grade: currentUser.grade }} />;
      }

      if (activeView === 'intuition_lab') {
        return <IntuitionLabView onBack={() => navigateTo('course_view', activeCourseId)} topic={activeIntuitionTopic || undefined} />;
      }

      if (activeView === 'graphing_lab') {
        return <GraphingTutor onBack={() => navigateTo('course_view', activeCourseId)} />;
      }

      if (activeView === 'study_group') { // New Route
        return <StudyGroup />;
      }

      if (activeView === 'course_view' && activeCourseId) {
          const course = courses.find(c => c.id === activeCourseId);
          if (course) return <StudentCourseView course={course} student={studentProfile} onBack={() => navigateTo('dashboard')} />;
      }

      return <StudentDashboard onSelectCourse={(id) => navigateTo('course_view', id)} />;
  };

  return (
      <React.Fragment>
          {/* PHASE 2: Global Animation Control for Performance */}
          <MotionConfig transition={liteMode ? { duration: 0 } : undefined}>
              <ToastContainer />
              <Suspense fallback={<Loading />}>
                  {renderDashboard()}
                  {/* ✅ ChatWidget only on student dashboard homepage */}
                  {currentUser.role === UserRole.STUDENT && activeView === 'dashboard' && <ChatWidget />}
                  <OfflineIndicator />
                  <OnboardingFlow />
              </Suspense>
          </MotionConfig>
      </React.Fragment>
  );
};

export default App;
