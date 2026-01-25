
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Student, TutorState, TopicMastery, MasteryLevel, SyncStatus, TutorMessage, CanvasState, ActivityLog, ObjectiveEvidence, EngagementMetrics, EngagementThreshold } from '../../types';
import { MOCK_STUDENTS } from '../../data/mockData';
import { useSyncStore } from '../sync';
import { api } from '../api';
import { getPlatformStorage } from '../../core/storage/adapter';
import { useContentStore } from './contentStore'; 

// DEFAULT THRESHOLDS (The Gate)
const DEFAULT_GATE: EngagementThreshold = {
    minSeconds: 300, 
    minInteractions: 5, 
    minCoverage: 0.2 
};

interface StudentState {
    students: Student[];
    tutorState: TutorState;
    processedTransactionIds: Set<string>; 
    
    // Active Session State
    activeSessionId: string | null;
    activeSessionMessages: TutorMessage[];
    activeCanvasState: CanvasState;

    labSession: {
        sessionId: string | null;
        messages: TutorMessage[];
        canvasState: CanvasState;
    };

    pendingUpdates: Array<{ type: 'PROGRESS', payload: any }>;

    reconcileWithServer: (studentId: string, serverData: Partial<Student>) => void;
    submitEvidence: (studentId: string, topicId: string, evidence: Omit<ObjectiveEvidence, 'id' | 'timestamp'>) => void;
    markObjectivesAchieved: (studentId: string, topicId: string, objectiveIds: string[]) => void;
    processNightlyUpdates: (studentId: string) => Promise<void>;
    addCoins: (amount: number, transactionId?: string) => void;
    logEngagement: (studentId: string, durationSeconds: number, activityType: string, topic?: string) => void;
    enrollStudent: (user: any) => void;
    removeStudent: (id: string) => void;
    setActiveSession: (sessionId: string, messages: TutorMessage[], canvasState: CanvasState) => void;
    updateActiveSession: (messages?: TutorMessage[], canvasState?: CanvasState) => void;
    clearActiveSession: () => void;
    commitSessionData: () => Promise<void>; 
    setLabSession: (sessionId: string, messages: TutorMessage[], canvasState: CanvasState) => void;
    updateLabSession: (messages?: TutorMessage[], canvasState?: CanvasState) => void;
    setStudents: (students: Student[]) => void; // Added for Seeding
}

export const useStudentStore = create(
    persist<StudentState>(
        (set, get) => ({
            students: MOCK_STUDENTS,
            tutorState: { studentId: 'u3', mastery: {} },
            processedTransactionIds: new Set(),
            pendingUpdates: [],
            activeSessionId: null,
            activeSessionMessages: [],
            activeCanvasState: { mode: 'none' },

            labSession: {
                sessionId: null,
                messages: [],
                canvasState: { mode: 'scientific' }
            },

            setStudents: (students) => set({ students }), // Implementation

            reconcileWithServer: (studentId, serverData) => set(state => ({
                students: state.students.map(s => {
                    if (s.id !== studentId) return s;
                    const localIsDirty = s.sync?.status === 'pending';
                    if (localIsDirty && (serverData.sync?.version || 0) <= (s.sync?.version || 0)) {
                        return s; 
                    }
                    return { ...s, ...serverData, sync: { ...serverData.sync, status: 'synced', lastSyncedAt: Date.now() } } as Student;
                })
            })),

            submitEvidence: (studentId, topicId, evidenceInput) => {
                const contentStore = useContentStore.getState();

                set(state => {
                    let totalObjectives = 0;
                    let topicObjectives: string[] = [];
                    let objectiveExists = false;
                    let thresholds = DEFAULT_GATE;

                    for (const c of contentStore.courses) {
                         const mod = c.modules.find(m => m.title === topicId || m.id === topicId); 
                         if (mod) {
                             topicObjectives = mod.learningObjectives?.map(lo => lo.id) || [];
                             totalObjectives = topicObjectives.length;
                             objectiveExists = topicObjectives.includes(evidenceInput.objectiveId);
                             if (mod.engagementThresholds) thresholds = mod.engagementThresholds;
                             break;
                         }
                    }

                    if (totalObjectives === 0 || !objectiveExists) return state; 

                    const updatedStudents = state.students.map(s => {
                        if (s.id === studentId) {
                            const topicMetrics = s.topicEngagement?.[topicId] || { 
                                topicId, totalSeconds: 0, activeInteractions: 0, contentCoverage: 0, lastInteraction: 0 
                            };

                            const isTimeMet = topicMetrics.totalSeconds >= thresholds.minSeconds;
                            const isInteractionMet = topicMetrics.activeInteractions >= thresholds.minInteractions;
                            
                            let effectiveConfidence = evidenceInput.confidenceScore;
                            let rejectionReason = null;

                            if (!isTimeMet) {
                                effectiveConfidence *= 0.1;
                                rejectionReason = "Insufficient Time";
                            } else if (!isInteractionMet) {
                                effectiveConfidence *= 0.5;
                            }

                            const isEvidenceValid = effectiveConfidence >= 0.3;

                            const newEvidence: ObjectiveEvidence = {
                                ...evidenceInput,
                                id: crypto.randomUUID(),
                                timestamp: Date.now(),
                                confidenceScore: effectiveConfidence,
                                engagementSnapshot: topicMetrics,
                                context: rejectionReason ? `[GATED: ${rejectionReason}] ${evidenceInput.context}` : evidenceInput.context
                            };

                            const currentLedger = [...(s.evidenceLedger || []), newEvidence];
                            const currentProgress = { ...s.objectiveProgress };

                            if (isEvidenceValid) {
                                const objectiveEvidence = currentLedger.filter(e => e.objectiveId === evidenceInput.objectiveId && e.confidenceScore >= 0.3);
                                const validEvidence = objectiveEvidence.filter(e => e.confidenceScore > 0.7);
                                const distinctTypes = new Set(validEvidence.map(e => e.type));
                                
                                let status: 'not_started' | 'in_progress' | 'achieved' = 'not_started';
                                if (objectiveEvidence.length > 0) status = 'in_progress';
                                if (validEvidence.length >= 2 && distinctTypes.size >= 2) status = 'achieved';
                                
                                currentProgress[evidenceInput.objectiveId] = status;
                            }

                            const achievedCount = topicObjectives.filter(oid => currentProgress[oid] === 'achieved').length;
                            const newScore = Math.min(100, Math.round((achievedCount / totalObjectives) * 100));

                            let newLevel = MasteryLevel.NOT_STARTED;
                            if (newScore > 0) newLevel = MasteryLevel.RED;
                            if (newScore >= 40) newLevel = MasteryLevel.YELLOW;
                            if (newScore >= 80) newLevel = MasteryLevel.GREEN;

                            const newSkills = { ...s.skills, [topicId]: newLevel };

                            return {
                                ...s,
                                evidenceLedger: currentLedger,
                                objectiveProgress: currentProgress,
                                masteryScore: newScore, 
                                skills: newSkills,
                                lastActive: Date.now(),
                                sync: {
                                    status: 'pending',
                                    version: (s.sync?.version || 0) + 1,
                                    lastSyncedAt: s.sync?.lastSyncedAt || 0
                                }
                            } as Student;
                        }
                        return s;
                    });

                    return { students: updatedStudents };
                });
            },

            markObjectivesAchieved: (studentId, topicId, objectiveIds) => {
                const state = get();
                objectiveIds.forEach(objId => {
                    state.submitEvidence(studentId, topicId, {
                        objectiveId: objId,
                        type: 'explanation',
                        confidenceScore: 0.9,
                        context: 'Verified by Thandi AI conversation analysis'
                    });
                });
            },

            logEngagement: (studentId, duration, type, topic) => {
                set(state => ({
                    students: state.students.map(s => {
                        if (s.id !== studentId) return s;
                        
                        const newLog: ActivityLog = {
                            id: crypto.randomUUID(),
                            timestamp: Date.now(),
                            type: type.toUpperCase() as any,
                            topicId: topic || 'General',
                            details: `Engaged for ${Math.round(duration)}s`
                        };

                        const currentMetrics = s.topicEngagement?.[topic || 'General'] || {
                            topicId: topic || 'General',
                            totalSeconds: 0,
                            activeInteractions: 0,
                            contentCoverage: 0,
                            lastInteraction: 0
                        };

                        const updatedMetrics: EngagementMetrics = {
                            ...currentMetrics,
                            totalSeconds: currentMetrics.totalSeconds + duration,
                            activeInteractions: currentMetrics.activeInteractions + 1,
                            lastInteraction: Date.now()
                        };

                        const newTopicEngagement = {
                            ...(s.topicEngagement || {}),
                            [topic || 'General']: updatedMetrics
                        };
                        
                        return { 
                            ...s, 
                            dailyActivityLog: [...(s.dailyActivityLog || []), newLog],
                            engagementScore: Math.min(100, s.engagementScore + 1),
                            topicEngagement: newTopicEngagement
                        };
                    })
                }));
            },

            processNightlyUpdates: async (studentId: string) => { },

            addCoins: (amount, transactionId) => {
                const state = get();
                if (transactionId && state.processedTransactionIds.has(transactionId)) return;
            },

            commitSessionData: async () => {
                const { activeSessionId, activeSessionMessages } = get();
                if (activeSessionId && activeSessionMessages.length > 0) {
                     try {
                         await api.tutor.saveSession(activeSessionId, activeSessionMessages);
                     } catch(e) {}
                }
            },

            enrollStudent: (user) => set(state => ({
                students: [...state.students, {
                    ...user,
                    engagementScore: 0,
                    masteryScore: 0,
                    skills: {},
                    objectiveProgress: {}, 
                    evidenceLedger: [], 
                    topicEngagement: {}, 
                    assignments: [],
                    lastActive: Date.now(),
                    sync: { version: 1, status: 'synced', lastSyncedAt: Date.now() },
                    dailyActivityLog: []
                }]
            })),

            removeStudent: (id) => set(state => ({
                students: state.students.filter(s => s.id !== id)
            })),

            setActiveSession: (sessionId, messages, canvasState) => set({
                activeSessionId: sessionId,
                activeSessionMessages: messages,
                activeCanvasState: canvasState
            }),

            updateActiveSession: (messages, canvasState) => set(state => ({
                activeSessionMessages: messages || state.activeSessionMessages,
                activeCanvasState: canvasState || state.activeCanvasState
            })),

            clearActiveSession: () => set({
                activeSessionId: null,
                activeSessionMessages: [],
                activeCanvasState: { mode: 'none' }
            }),

            setLabSession: (sessionId, messages, canvasState) => set({
                labSession: { sessionId, messages, canvasState }
            }),

            updateLabSession: (messages, canvasState) => set(state => ({
                labSession: {
                    ...state.labSession,
                    messages: messages || state.labSession.messages,
                    canvasState: canvasState || state.labSession.canvasState
                }
            })),
        }),
        {
            name: 'keza_student_v100_final', 
            storage: createJSONStorage(() => getPlatformStorage('large')),
            partialize: (state) => ({ 
                activeSessionId: state.activeSessionId,
                activeSessionMessages: state.activeSessionMessages,
                activeCanvasState: state.activeCanvasState,
                labSession: state.labSession,
                tutorState: state.tutorState,
                students: state.students.map(s => ({ ...s, dailyActivityLog: s.dailyActivityLog || [] }))
            }) as any,
        }
    )
);
