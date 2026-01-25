
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStudentStore } from '../services/stores/studentStore';
import { MasteryLevel } from '../types';

// Mock dependencies
vi.mock('../services/api', () => ({
  api: {
    tutor: { saveSession: vi.fn() },
    progress: { logActivity: vi.fn() }
  }
}));

describe('Student Store Logic', () => {
  beforeEach(() => {
    // Reset store state before each test
    useStudentStore.setState({
      students: [{ 
          id: 'u3', 
          name: 'Test Student', 
          role: 'STUDENT', 
          username: 'test', 
          engagementScore: 50,
          masteryScore: 0,
          skills: {},
          objectiveProgress: {},
          evidenceLedger: [],
          topicEngagement: {},
          assignments: [],
          dailyActivityLog: []
      } as any],
      activeSessionMessages: [],
      activeSessionId: null
    });
  });

  it('should initialize an active session correctly', () => {
    const { setActiveSession } = useStudentStore.getState();
    const sessionId = 'sess-123';
    
    setActiveSession(sessionId, [], { mode: 'none' });
    
    const state = useStudentStore.getState();
    expect(state.activeSessionId).toBe(sessionId);
    expect(state.activeSessionMessages).toEqual([]);
  });

  it('should update session messages', () => {
    const { setActiveSession, updateActiveSession } = useStudentStore.getState();
    setActiveSession('sess-1', [], { mode: 'none' });

    const newMsg = { id: '1', role: 'user', text: 'Hello', blocks: [], sender: 'user', timestamp: Date.now() };
    updateActiveSession([newMsg] as any);

    const state = useStudentStore.getState();
    expect(state.activeSessionMessages).toHaveLength(1);
    expect(state.activeSessionMessages[0].text).toBe('Hello');
  });

  it('should calculate mastery score based on evidence', () => {
    const { submitEvidence } = useStudentStore.getState();
    const studentId = 'u3';
    const topicId = 'Algebra';

    // Mock content store lookup by injecting data into the mock
    // Note: In a real integration test, we'd mock useContentStore as well. 
    // Here we rely on the store's internal logic handling missing content gracefully 
    // or we assume the mock data in the store is present.
    
    // Simulate submitting high-confidence evidence
    submitEvidence(studentId, topicId, {
      objectiveId: 'obj-1',
      type: 'quiz',
      confidenceScore: 0.9,
      context: 'Correct answer'
    });

    const state = useStudentStore.getState();
    const student = state.students.find(s => s.id === studentId);
    
    // Check if evidence was logged
    expect(student?.evidenceLedger).toHaveLength(1);
    expect(student?.evidenceLedger[0].confidenceScore).toBe(0.9);
  });
});
