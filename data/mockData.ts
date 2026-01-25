
import { Subject, Student, User, Course, SchoolEvent, ChatMessage, UserRole, MasteryLevel, ActivityLog, BloomLevel, ObjectiveEvidence } from '../types';

// --- RICH AI CONTENT EXAMPLES ---
const AI_MATH_TRIG_LESSON = JSON.stringify({
    title: "Trigonometric Functions: The Sine Wave",
    description: "An interactive deep-dive into y = sin(theta), exploring amplitude, period, and shifts.",
    subject: "graphing-lab",
    isInteractive: true,
    sessionId: "demo-session-trig",
    slides: [
        {
            title: "The Basic Sine Curve",
            content: "The sine function, written as $$y = \\sin(\\theta)$$, is a periodic function. It oscillates between -1 and 1. \n\n**Key Properties:**\n- **Amplitude:** 1\n- **Period:** 360°\n- **Domain:** $$\\theta \\in [0, 360]$$\n\nLet's visualize this on the board.",
            visualType: "svg",
            visualData: `<svg viewBox="0 0 400 200" xmlns="http://www.w3.org/2000/svg" class="w-full h-full"><path d="M 0 100 Q 100 0 200 100 T 400 100" fill="none" stroke="#6366f1" stroke-width="4"/><line x1="0" y1="100" x2="400" y2="100" stroke="#cbd5e1" stroke-width="2"/><circle cx="100" cy="10" r="4" fill="#10b981"/><text x="110" y="20" font-size="12" fill="#1e293b">Max (90°, 1)</text></svg>`,
            notes: "Ask students to identify the turning points."
        },
        {
            title: "Changing Amplitude (a)",
            content: "In the equation $$y = a \\sin(\\theta)$$, the variable **'a'** controls the vertical stretch.\n\nIf $$a = 2$$, the graph reaches a maximum of 2 and a minimum of -2.\n\n### Interactive Task:\nOpen the **Graphing Lab** and plot $$y = 2\\sin(x)$$ to see the difference.",
            visualType: "image",
            visualData: "https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800&auto=format&fit=crop"
        }
    ]
});

const AI_PHYSICS_NOTE = `
## Newton's Second Law of Motion

**Definition**: The net force acting on an object is equal to the rate of change of momentum of the object in the direction of the net force.

### Formula
$$F_{net} = ma$$

Where:
*   **$F_{net}$** is the net force (Newtons, N)
*   **$m$** is the mass (kg)
*   **$a$** is acceleration ($m/s^2$)

### Real World Example
Imagine pushing a trolley.
1.  If you push harder (**Force** increases), it speeds up faster (**Acceleration** increases).
2.  If the trolley is full of bricks (**Mass** increases), you need more force to get the same acceleration.
`;

export const MOCK_SUBJECTS: Subject[] = [
    {
        id: 'sub-math-10',
        name: 'Mathematics',
        phase: 'FET',
        grade_range: '10-12',
        curriculum_standard: 'CAPS',
        strands: [] 
    }
];

export const MOCK_COURSES: Course[] = [
  // 1. MATHEMATICS
  {
    id: 'c1',
    title: 'Grade 10 Mathematics',
    subject: 'Mathematics',
    grade: '10',
    teacherName: 'Mrs. Dlamini',
    imageUrl: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800&auto=format&fit=crop',
    curriculumStandard: 'CAPS',
    modules: [
        {
            id: 'm1',
            title: 'Trigonometry',
            description: 'Ratios, special angles, and graphs.',
            completedCount: 2,
            totalCount: 5,
            imageUrl: 'https://images.unsplash.com/photo-1509228468518-180dd4864904?w=800&auto=format&fit=crop',
            status: 'published',
            learningObjectives: [
                { id: 'lo_trig_1', description: 'Student can define sin, cos, tan ratios', bloomLevel: BloomLevel.Remember, requiredForMastery: true },
                { id: 'lo_trig_2', description: 'Student can sketch sine and cosine graphs', bloomLevel: BloomLevel.Apply, requiredForMastery: true }
            ],
            engagementThresholds: { minSeconds: 300, minInteractions: 5, minCoverage: 0.5 },
            items: [
                { id: 'mi1', title: 'Intro to Trig Ratios', type: 'note', content: '## SOH CAH TOA\n\n- **Sin** = Opposite / Hypotenuse\n- **Cos** = Adjacent / Hypotenuse\n- **Tan** = Opposite / Adjacent' },
                { id: 'mi2', title: 'The Sine Graph Masterclass', type: 'ai_lesson', content: AI_MATH_TRIG_LESSON },
                { 
                    id: 'mi3_quiz', title: 'Quiz: Trig Foundations', type: 'quiz', content: 'Assessment',
                    quizData: [
                        { question: 'In a right-angled triangle, which ratio represents $\\frac{\\text{Opposite}}{\\text{Hypotenuse}}$?', type: 'mcq', options: ['Sine', 'Cosine', 'Tangent', 'Secant'], correctIndex: 0, marks: 1 },
                        { question: 'If $\\sin(\\theta) = 0.5$ and $\\theta \\in [0^\\circ, 90^\\circ]$, calculate $\\theta$.', type: 'mcq', options: ['30°', '45°', '60°', '90°'], correctIndex: 0, marks: 2 },
                        { question: 'Evaluate: $\\tan(45^\\circ) + \\cos(60^\\circ)$', type: 'mcq', options: ['1.5', '1', '2', '0.5'], correctIndex: 0, marks: 3 },
                        { question: 'Which side is "Adjacent" to angle $\\theta$ if $\\theta$ is at the top vertex?', type: 'mcq', options: ['The side touching the angle (not hypotenuse)', 'The side opposite the angle', 'The longest side', 'None of the above'], correctIndex: 0, marks: 1 }
                    ]
                }
            ]
        },
        {
            id: 'm2',
            title: 'Euclidean Geometry',
            description: 'Triangles, quadrilaterals, and proofs.',
            completedCount: 4,
            totalCount: 4,
            imageUrl: 'https://images.unsplash.com/photo-1596495578065-6e0763fa1178?w=800&auto=format&fit=crop',
            status: 'published',
            learningObjectives: [
                { id: 'lo_geo_1', description: 'Prove properties of Cyclic Quadrilaterals', bloomLevel: BloomLevel.Analyze, requiredForMastery: true },
                { id: 'lo_geo_2', description: 'Apply the Midpoint Theorem', bloomLevel: BloomLevel.Apply, requiredForMastery: true }
            ],
            items: [
                { 
                    id: 'mi_geo_quiz', title: 'Quiz: Geometry Basics', type: 'quiz', content: 'Geometry Check',
                    quizData: [
                        { question: 'The sum of interior angles of any triangle is always:', type: 'mcq', options: ['90°', '180°', '270°', '360°'], correctIndex: 1, marks: 1 },
                        { question: 'A quadrilateral with both pairs of opposite sides parallel is a:', type: 'mcq', options: ['Trapezium', 'Kite', 'Parallelogram', 'Cyclic Quad'], correctIndex: 2, marks: 1 },
                        { question: 'If the diagonals of a quadrilateral bisect each other at 90°, it MUST be a:', type: 'mcq', options: ['Rectangle', 'Rhombus', 'Parallelogram', 'Trapezium'], correctIndex: 1, marks: 2 }
                    ]
                }
            ]
        }
    ],
    announcements: [
        { id: 'ann1', title: 'Trig Test Postponed', content: 'The trigonometry assessment has been moved to Friday due to the sports day.', date: '2026-05-10', author: 'Mrs. Dlamini' }
    ],
    enrollments: [
        { studentId: 'u3', studentName: 'Lethabo M.', status: 'approved', date: '2026-01-15' },
        { studentId: 'u4', studentName: 'Sipho N.', status: 'approved', date: '2026-01-15' },
        { studentId: 'u5', studentName: 'Sarah J.', status: 'approved', date: '2026-01-15' },
        { studentId: 'u6', studentName: 'Thabo K.', status: 'approved', date: '2026-01-15' },
        { studentId: 'u7', studentName: 'Jessica V.', status: 'approved', date: '2026-01-15' }
    ]
  },
  // 2. PHYSICAL SCIENCES
  {
    id: 'c2',
    title: 'Grade 10 Physical Sciences',
    subject: 'Physical Sciences',
    grade: '10',
    teacherName: 'Mrs. Dlamini',
    imageUrl: 'https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?w=800&auto=format&fit=crop',
    curriculumStandard: 'CAPS',
    modules: [
        {
             id: 'm_phys_1', title: 'Mechanics: Motion', description: 'Velocity, acceleration, and graphs.', completedCount: 1, totalCount: 10, status: 'published',
             learningObjectives: [
                 { id: 'lo_phys_1', description: 'Define vector and scalar quantities', bloomLevel: BloomLevel.Remember, requiredForMastery: true },
                 { id: 'lo_phys_2', description: 'Calculate velocity and acceleration', bloomLevel: BloomLevel.Apply, requiredForMastery: true }
             ],
             items: [
                { id: 'mi_p1', title: 'Newtons Laws Note', type: 'note', content: AI_PHYSICS_NOTE },
                { 
                    id: 'mi_phys_quiz_1', title: 'Quiz: Kinematics', type: 'quiz', content: 'Physics Basics',
                    quizData: [
                        { question: 'Which quantity has both magnitude AND direction?', type: 'mcq', options: ['Scalar', 'Vector', 'Mass', 'Time'], correctIndex: 1, marks: 1 },
                        { question: 'Convert $72 \\text{ km}\\cdot\\text{h}^{-1}$ to $\\text{m}\\cdot\\text{s}^{-1}$.', type: 'mcq', options: ['15 m/s', '20 m/s', '25 m/s', '10 m/s'], correctIndex: 1, marks: 2 },
                        { question: 'The rate of change of velocity is called:', type: 'mcq', options: ['Speed', 'Displacement', 'Acceleration', 'Force'], correctIndex: 2, marks: 1 },
                        { question: 'Calculate the displacement if a car travels 50m East and then 20m West.', type: 'mcq', options: ['70m East', '30m East', '30m West', '70m'], correctIndex: 1, marks: 2 }
                    ]
                }
             ],
             imageUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=800&auto=format&fit=crop'
        }
    ],
    announcements: [],
    enrollments: [{ studentId: 'u3', studentName: 'Lethabo M.', status: 'approved', date: '2026-01-15' }]
  },
  // 3. ACCOUNTING
  {
    id: 'c3',
    title: 'Grade 10 Accounting',
    subject: 'Accounting',
    grade: '10',
    teacherName: 'Mrs. Dlamini',
    imageUrl: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=800&auto=format&fit=crop',
    curriculumStandard: 'CAPS',
    modules: [
        { id: 'm_acc_1', title: 'General Ledger', description: 'Postings and balancing.', completedCount: 3, totalCount: 6, status: 'published', items: [], learningObjectives: [], imageUrl: 'https://images.unsplash.com/photo-1554224154-260327c00c4b?w=800&auto=format&fit=crop' }
    ],
    announcements: [],
    enrollments: [{ studentId: 'u3', studentName: 'Lethabo M.', status: 'approved', date: '2026-01-15' }]
  },
  // 4. IT
  {
    id: 'c4',
    title: 'Grade 10 I.T.',
    subject: 'Information Technology',
    grade: '10',
    teacherName: 'Mrs. Dlamini',
    imageUrl: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=800&auto=format&fit=crop',
    curriculumStandard: 'CAPS',
    modules: [
        { id: 'm_it_1', title: 'Delphi Programming', description: 'Basic syntax and loops.', completedCount: 8, totalCount: 8, status: 'published', items: [], learningObjectives: [], imageUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&auto=format&fit=crop' }
    ],
    announcements: [],
    enrollments: [{ studentId: 'u3', studentName: 'Lethabo M.', status: 'approved', date: '2026-01-15' }]
  },
  // 5. ENGLISH
  {
    id: 'c5',
    title: 'Grade 10 English HL',
    subject: 'English',
    grade: '10',
    teacherName: 'Mrs. Dlamini',
    imageUrl: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=800&auto=format&fit=crop',
    curriculumStandard: 'CAPS',
    modules: [
        { 
            id: 'm_eng_1', title: 'Poetry Analysis', description: 'Metaphor, simile, and tone.', completedCount: 2, totalCount: 4, status: 'published', 
            imageUrl: 'https://images.unsplash.com/photo-1474932430478-367dbb6832c1?w=800&auto=format&fit=crop',
            learningObjectives: [
                { id: 'lo_eng_1', description: 'Identify figures of speech', bloomLevel: BloomLevel.Analyze, requiredForMastery: true }
            ],
            items: [
                {
                    id: 'mi_eng_quiz', title: 'Quiz: Figures of Speech', type: 'quiz', content: 'Poetic Devices',
                    quizData: [
                        { question: 'Which figure of speech uses "like" or "as" to compare two things?', type: 'mcq', options: ['Metaphor', 'Simile', 'Personification', 'Alliteration'], correctIndex: 1, marks: 1 },
                        { question: 'Identify the device in: "The wind whispered through the trees."', type: 'mcq', options: ['Simile', 'Onomatopoeia', 'Personification', 'Irony'], correctIndex: 2, marks: 1 },
                        { question: 'What is "Enjambment" in poetry?', type: 'mcq', options: ['Rhyming at the end of lines', 'A line continuing to the next without punctuation', 'A repeated chorus', 'A type of sonnet'], correctIndex: 1, marks: 2 }
                    ]
                }
            ]
        }
    ],
    announcements: [],
    enrollments: [{ studentId: 'u3', studentName: 'Lethabo M.', status: 'approved', date: '2026-01-15' }]
  },
  // 6. AFRIKAANS
  {
    id: 'c6',
    title: 'Grade 10 Afrikaans FAL',
    subject: 'Afrikaans',
    grade: '10',
    teacherName: 'Mrs. Dlamini',
    imageUrl: 'https://images.unsplash.com/photo-1524985069026-dd778a71c7b4?w=800&auto=format&fit=crop',
    curriculumStandard: 'CAPS',
    modules: [
        { id: 'm_afr_1', title: 'Taal en Struktuur', description: 'Meervoude en verkleinwoorde.', completedCount: 5, totalCount: 10, status: 'published', items: [], learningObjectives: [], imageUrl: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=800&auto=format&fit=crop' }
    ],
    announcements: [],
    enrollments: [{ studentId: 'u3', studentName: 'Lethabo M.', status: 'approved', date: '2026-01-15' }]
  },
  // 7. LO
  {
    id: 'c7',
    title: 'Grade 10 Life Orientation',
    subject: 'Life Orientation',
    grade: '10',
    teacherName: 'Mrs. Dlamini',
    imageUrl: 'https://images.unsplash.com/photo-1571260899304-42d98b60c312?w=800&auto=format&fit=crop',
    curriculumStandard: 'CAPS',
    modules: [
        { id: 'm_lo_1', title: 'Career Choices', description: 'Subject choice and future planning.', completedCount: 2, totalCount: 2, status: 'published', items: [], learningObjectives: [], imageUrl: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=800&auto=format&fit=crop' }
    ],
    announcements: [],
    enrollments: [{ studentId: 'u3', studentName: 'Lethabo M.', status: 'approved', date: '2026-01-15' }]
  }
];

// --- ACTIVITY LOGS ---
const LETHABO_LOGS: ActivityLog[] = [
    { id: 'log1', timestamp: Date.now() - 86400000 * 0.1, type: 'VIDEO', topicId: 'Trigonometry', details: 'Watched sine wave intro' },
    { id: 'log2', timestamp: Date.now() - 86400000 * 0.5, type: 'QUIZ', topicId: 'Trigonometry', score: 0.8, details: 'Scored 80% on special angles' },
    { id: 'log3', timestamp: Date.now() - 86400000 * 1, type: 'TUTOR', topicId: 'Euclidean Geometry', details: 'Asked Thandi about congruency' },
    { id: 'log4', timestamp: Date.now() - 86400000 * 2, type: 'LAB', topicId: 'Mechanics: Motion', details: 'Simulated projectile motion' },
];

// --- DETAILED EVIDENCE EXAMPLES ---
// Note: IDs (lo_geo_1, lo_phys_1) match the MOCK_COURSES above
const LETHABO_EVIDENCE: ObjectiveEvidence[] = [
    {
        id: 'ev-1', objectiveId: 'lo_geo_1', timestamp: Date.now() - 100000,
        type: 'explanation', confidenceScore: 0.95,
        context: "Correctly identified that opposite angles of a cyclic quad are supplementary (Add to 180°), not equal."
    },
    {
        id: 'ev-2', objectiveId: 'lo_geo_2', timestamp: Date.now() - 200000,
        type: 'canvas_interaction', confidenceScore: 0.88,
        context: "Successfully constructed the proof for Tan-Chord theorem on the interactive board without hints."
    },
    {
        id: 'ev-3', objectiveId: 'lo_phys_1', timestamp: Date.now() - 300000,
        type: 'quiz', confidenceScore: 0.60,
        context: "Calculated velocity correctly but drew the friction vector in the wrong direction on the Free Body Diagram."
    }
];

// Note: IDs (lo_trig_1, lo_alg_1) map to Sipho's struggles
const SIPHO_EVIDENCE: ObjectiveEvidence[] = [
    {
        id: 'ev-s1', objectiveId: 'lo_trig_1', timestamp: Date.now() - 100000,
        type: 'explanation', confidenceScore: 0.20,
        context: "Consistently identifies the 'Adjacent' side as the one opposite the angle when the triangle is rotated."
    },
    // Note: lo_alg_1 implies an Algebra module which we simulate here via 'Algebra' skill
    {
        id: 'ev-s2', objectiveId: 'lo_alg_1', timestamp: Date.now() - 500000,
        type: 'quiz', confidenceScore: 0.35,
        context: "Distributed the exponent across addition: (x + y)^2 = x^2 + y^2. Needs drill on expanding brackets."
    }
];

export const MOCK_STUDENTS: Student[] = [
  // 1. Lethabo M. (Star)
  { 
      id: 'u3', name: 'Lethabo M.', username: 'lethabo', role: UserRole.STUDENT, grade: '10', 
      engagementScore: 88, masteryScore: 76, 
      skills: { 
          'Trigonometry': MasteryLevel.YELLOW, 
          'Euclidean Geometry': MasteryLevel.GREEN, 
          'Algebra': MasteryLevel.GREEN,
          'Mechanics: Motion': MasteryLevel.YELLOW,
          'General Ledger': MasteryLevel.GREEN,
          'Delphi Programming': MasteryLevel.GREEN,
          'Poetry Analysis': MasteryLevel.YELLOW,
          'Taal en Struktuur': MasteryLevel.RED,
          'Career Choices': MasteryLevel.GREEN
      },
      objectiveProgress: { 'lo_trig_1': 'achieved', 'lo_trig_2': 'in_progress', 'lo_geo_1': 'achieved', 'lo_geo_2': 'achieved' },
      evidenceLedger: LETHABO_EVIDENCE,
      topicEngagement: {
          'Euclidean Geometry': { topicId: 'Euclidean Geometry', totalSeconds: 4500, activeInteractions: 25, contentCoverage: 0.9, lastInteraction: Date.now() }
      },
      assignments: [
          { id: 'a1', title: 'Trig Quiz', type: 'quiz', status: 'pending', dateAssigned: '2026-05-15', dueDate: '2026-05-20', courseId: 'c1' }
      ],
      memoryBank: [
          { id: 'mem1', date: '2026-05-12', type: 'misconception', topic: 'Mechanics: Motion', summary: 'Confuses vector direction when frame of reference is rotated.' }
      ],
      lastActive: Date.now(),
      dailyActivityLog: LETHABO_LOGS
  },
  // 2. Sipho (Struggling)
  { 
      id: 'u4', name: 'Sipho N.', username: 'sipho', role: UserRole.STUDENT, grade: '10', 
      engagementScore: 45, masteryScore: 32, 
      skills: { 'Trigonometry': MasteryLevel.RED, 'Euclidean Geometry': MasteryLevel.RED, 'Algebra': MasteryLevel.YELLOW },
      objectiveProgress: { 'lo_trig_1': 'in_progress' },
      evidenceLedger: SIPHO_EVIDENCE,
      topicEngagement: {},
      assignments: [
          { id: 'a3', title: 'Remedial Math', type: 'quiz', status: 'overdue', dateAssigned: '2026-05-10', dueDate: '2026-05-14', courseId: 'c1' }
      ],
      memoryBank: [
          { id: 'mem2', date: '2026-05-10', type: 'misconception', topic: 'Algebra', summary: 'Inverse Logic Error: Believes (a+b)^2 = a^2 + b^2.' },
          { id: 'mem3', date: '2026-05-14', type: 'misconception', topic: 'Trigonometry', summary: 'Spatial Disorientation: Cannot identify hypotenuse in non-standard orientation.' }
      ],
      lastActive: Date.now() - 86400000 * 3, 
      dailyActivityLog: []
  },
  // Others
  { id: 'u5', name: 'Sarah J.', username: 'sarah', role: UserRole.STUDENT, grade: '10', engagementScore: 95, masteryScore: 91, skills: {}, objectiveProgress: {}, evidenceLedger: [], topicEngagement: {}, assignments: [], dailyActivityLog: [] },
  { id: 'u6', name: 'Thabo K.', username: 'thabo', role: UserRole.STUDENT, grade: '10', engagementScore: 12, masteryScore: 55, skills: {}, objectiveProgress: {}, evidenceLedger: [], topicEngagement: {}, assignments: [], dailyActivityLog: [] },
  { id: 'u7', name: 'Jessica V.', username: 'jessica', role: UserRole.STUDENT, grade: '10', engagementScore: 72, masteryScore: 65, skills: {}, objectiveProgress: {}, evidenceLedger: [], topicEngagement: {}, assignments: [], dailyActivityLog: [] }
];

export const MOCK_USERS: User[] = [
    { id: 'u1', username: 'admin', name: 'Admin User', role: UserRole.ADMIN, isApproved: true, grade: 'N/A', kezaCoins: 0, inventory: [], unlockedVoices: ['Kore'], activeVoice: 'Kore', language: 'EN', isSchoolLinked: false },
    { id: 'u2', username: 'principal', name: 'Principal Khumalo', role: UserRole.HEADMASTER, isApproved: true, grade: 'N/A', kezaCoins: 0, inventory: [], unlockedVoices: ['Kore'], activeVoice: 'Kore', language: 'EN', isSchoolLinked: false },
    { id: 't1', username: 'dlamini', name: 'Mrs. Dlamini', role: UserRole.TEACHER, grade: '10', subject: 'Mathematics', isApproved: true, kezaCoins: 0, inventory: [], unlockedVoices: ['Kore'], activeVoice: 'Kore', language: 'EN', isSchoolLinked: false },
    { id: 't2', username: 'naidoo', name: 'Ms. Naidoo', role: UserRole.TEACHER, grade: '10', subject: 'Physical Sciences', isApproved: true, kezaCoins: 0, inventory: [], unlockedVoices: ['Kore'], activeVoice: 'Kore', language: 'EN', isSchoolLinked: false },
    ...MOCK_STUDENTS,
    { id: 'p1', username: 'parent', name: 'Mrs. Moloi', role: UserRole.PARENT, childrenIds: ['u3'], isApproved: true, isSchoolLinked: true, grade: 'N/A', kezaCoins: 0, inventory: [], unlockedVoices: ['Kore'], activeVoice: 'Kore', language: 'EN' },
];

export const MOCK_EVENTS: SchoolEvent[] = [
    { id: 'e1', title: 'Parent-Teacher Meeting', date: '2026-05-15', type: 'meeting', description: 'Term 2 feedback session.' },
    { id: 'e2', title: 'Math Olympiad Round 1', date: '2026-05-20', type: 'exam', description: 'Optional participation.' },
    { id: 'e3', title: 'Youth Day', date: '2026-06-16', type: 'holiday', description: 'Public Holiday.' },
    { id: 'e4', title: 'Winter School: Math', date: '2026-06-20', type: 'meeting', description: 'Extra lessons for Grade 12.' }
];
