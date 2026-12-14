import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  AnswerWritingEntry,
  BacklogItem,
  BookItem,
  CalendarEvent,
  DailyReview,
  DiaryEntry,
  GoalItem,
  MCQEntry,
  PYQItem,
  RoadmapPhase,
  ScheduleItem,
  StudyEntry,
  SubjectItem,
  TestEntry,
  TodayTask,
  UserProfile,
} from '../types';

export interface SyncStatus {
  isSyncing: boolean;
  isMigrating: boolean;
  lastSyncTime: string | null;
  error: string | null;
  migrationSuccessMessage: string | null;
  migrationErrorMessage: string | null;
}

type SyncListener = (status: SyncStatus) => void;
const syncListeners = new Set<SyncListener>();

let currentSyncStatus: SyncStatus = {
  isSyncing: false,
  isMigrating: false,
  lastSyncTime: null,
  error: null,
  migrationSuccessMessage: null,
  migrationErrorMessage: null,
};

function updateSyncStatus(partial: Partial<SyncStatus>) {
  currentSyncStatus = { ...currentSyncStatus, ...partial };
  syncListeners.forEach((fn) => fn(currentSyncStatus));
}

export function subscribeToSyncStatus(listener: SyncListener): () => void {
  syncListeners.add(listener);
  listener(currentSyncStatus);
  return () => {
    syncListeners.delete(listener);
  };
}

export function getSyncStatus(): SyncStatus {
  return currentSyncStatus;
}

// Track known cloud docs to avoid redundant existence reads on updates
const knownCloudDocs = new Set<string>();
const ensuredProfileUsers = new Set<string>();

export function clearFirebaseSyncCache() {
  knownCloudDocs.clear();
  ensuredProfileUsers.clear();
}

function sanitizeId(raw: string): string {
  const cleaned = String(raw || 'item')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned.length > 0 ? cleaned : `item_${Date.now()}`;
}

function clampStr(val: unknown, maxLen: number): string | undefined {
  if (val === undefined || val === null) return undefined;
  return String(val).slice(0, maxLen);
}

function clampReqStr(val: unknown, maxLen: number, fallback: string): string {
  const s = clampStr(val, maxLen);
  return s !== undefined ? s : fallback;
}

function clampNum(val: unknown, fallback = 0, min?: number, max?: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : Number(val);
  let res = Number.isFinite(n) ? n : fallback;
  if (min !== undefined && res < min) res = min;
  if (max !== undefined && res > max) res = max;
  return res;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

function toIsoString(val: unknown): string | undefined {
  if (!val) return undefined;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return undefined;
}

// ==================== PROFILE SYNC ====================

function buildProfilePayload(profile: UserProfile, uid: string, email?: string | null) {
  return stripUndefined({
    ownerId: uid,
    email: clampStr(email ?? auth.currentUser?.email ?? undefined, 254),
    name: clampReqStr(profile.name, 120, 'Ravi'),
    displayName: clampReqStr(profile.displayName, 120, 'IAS Ravi Ji'),
    fullName: clampStr(profile.fullName, 120),
    role: clampStr(profile.role, 120),
    mission: clampStr(profile.mission, 200),
    tagline: clampStr(profile.tagline, 300),
    targetYear: clampNum(profile.targetYear, 2029, 2024, 2045),
    firstAttemptYear: profile.firstAttemptYear !== undefined ? clampNum(profile.firstAttemptYear, 2029) : undefined,
    jobEndDate: clampStr(profile.jobEndDate, 20),
    fullTimeStartDate: clampStr(profile.fullTimeStartDate, 20),
    dailyTargetJobHours: profile.dailyTargetJobHours !== undefined ? clampNum(profile.dailyTargetJobHours, 5.5, 0, 24) : undefined,
    dailyTargetFullTimeHours: profile.dailyTargetFullTimeHours !== undefined ? clampNum(profile.dailyTargetFullTimeHours, 12, 0, 24) : undefined,
    jobModeTargetHours: profile.jobModeTargetHours !== undefined ? clampNum(profile.jobModeTargetHours, 5.5, 0, 24) : undefined,
    fullTimeTargetHours: profile.fullTimeTargetHours !== undefined ? clampNum(profile.fullTimeTargetHours, 12, 0, 24) : undefined,
    currentMode: clampStr(profile.currentMode, 30),
    sleepTargetHours: profile.sleepTargetHours !== undefined ? clampNum(profile.sleepTargetHours, 6, 0, 24) : undefined,
    optionalSubject: clampStr(profile.optionalSubject, 120),
    profilePhoto: profile.profilePhoto ? clampStr(profile.profilePhoto, 65000) : null,
    manualModeOverride: clampStr(profile.manualModeOverride, 30),
    pwClassTiming: clampStr(profile.pwClassTiming, 100),
  });
}

export async function ensureUserProfileDoc(uid: string, profile: UserProfile): Promise<void> {
  if (!uid || !auth.currentUser) return;
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload = {
        ...buildProfilePayload(profile, uid, auth.currentUser.email),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
    }
    ensuredProfileUsers.add(uid);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function syncUpsertProfile(profile: UserProfile, uid: string): Promise<void> {
  if (!uid || !auth.currentUser) return;
  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  updateSyncStatus({ isSyncing: true, error: null });
  try {
    const base = buildProfilePayload(profile, uid, auth.currentUser.email);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { ownerId: _ignored, ...mutableFields } = base;
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...base,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    ensuredProfileUsers.add(uid);
    updateSyncStatus({
      isSyncing: false,
      lastSyncTime: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      error: null,
    });
  } catch (error) {
    updateSyncStatus({ isSyncing: false, error: 'Profile sync failed' });
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

// ==================== GENERIC SUBCOLLECTION HELPERS ====================

async function upsertSubdoc(
  uid: string,
  colName: string,
  rawId: string,
  fields: Record<string, unknown>,
  fallbackProfile?: UserProfile
): Promise<void> {
  if (!uid || !auth.currentUser) return;
  const docId = sanitizeId(rawId);
  const path = `users/${uid}/${colName}/${docId}`;
  const key = `${uid}/${colName}/${docId}`;

  updateSyncStatus({ isSyncing: true, error: null });
  try {
    if (!ensuredProfileUsers.has(uid) && fallbackProfile) {
      await ensureUserProfileDoc(uid, fallbackProfile);
    }

    const ref = doc(db, 'users', uid, colName, docId);
    const sanitized = stripUndefined({
      ...fields,
      id: docId,
      ownerId: uid,
    });

    let docExists = knownCloudDocs.has(key);
    if (!docExists) {
      const snap = await getDoc(ref);
      docExists = snap.exists();
    }

    if (docExists) {
      const { id: _id, ownerId: _ownerId, ...mutableFields } = sanitized;
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
      knownCloudDocs.add(key);
    } else {
      await setDoc(ref, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      knownCloudDocs.add(key);
    }

    updateSyncStatus({
      isSyncing: false,
      lastSyncTime: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      error: null,
    });
  } catch (error) {
    updateSyncStatus({ isSyncing: false, error: `Sync failed (${colName})` });
    try {
      handleFirestoreError(error, OperationType.WRITE, path);
    } catch {
      // Logged in handleFirestoreError; keep local UI responsive
    }
  }
}

async function deleteSubdoc(uid: string, colName: string, rawId: string): Promise<void> {
  if (!uid || !auth.currentUser) return;
  const docId = sanitizeId(rawId);
  const path = `users/${uid}/${colName}/${docId}`;
  const key = `${uid}/${colName}/${docId}`;

  updateSyncStatus({ isSyncing: true, error: null });
  try {
    await deleteDoc(doc(db, 'users', uid, colName, docId));
    knownCloudDocs.delete(key);
    updateSyncStatus({
      isSyncing: false,
      lastSyncTime: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      error: null,
    });
  } catch (error) {
    updateSyncStatus({ isSyncing: false, error: `Delete failed (${colName})` });
    try {
      handleFirestoreError(error, OperationType.DELETE, path);
    } catch {
      // Logged in handleFirestoreError
    }
  }
}

async function fetchSubcollection<T>(uid: string, colName: string): Promise<T[]> {
  const path = `users/${uid}/${colName}`;
  try {
    const q = query(
      collection(db, 'users', uid, colName),
      where('ownerId', '==', uid),
      limit(200)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      knownCloudDocs.add(`${uid}/${colName}/${d.id}`);
      const raw = d.data() as Record<string, unknown>;
      const { ownerId: _o, createdAt, updatedAt, entryCreatedAt, ...rest } = raw;
      const hydrated: Record<string, unknown> = {
        ...rest,
        id: d.id,
      };
      if (entryCreatedAt !== undefined) {
        hydrated.createdAt = entryCreatedAt;
      } else if (colName === 'diary_entries') {
        hydrated.createdAt = toIsoString(createdAt);
        hydrated.updatedAt = toIsoString(updatedAt);
      }
      return hydrated as T;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ==================== FULL USER DATA FETCH ====================

export interface CloudUserPayload {
  profile: UserProfile | null;
  schedule: ScheduleItem[];
  todayTasks: TodayTask[];
  studyEntries: StudyEntry[];
  subjects: SubjectItem[];
  books: BookItem[];
  pyqs: PYQItem[];
  mcqs: MCQEntry[];
  tests: TestEntry[];
  answers: AnswerWritingEntry[];
  diaryEntries: DiaryEntry[];
  goals: GoalItem[];
  backlog: BacklogItem[];
  roadmap: RoadmapPhase[];
  calendarEvents: CalendarEvent[];
  dailyReviews: DailyReview[];
}

export async function fetchUserDataFromFirebase(uid: string): Promise<CloudUserPayload | null> {
  if (!uid || !auth.currentUser) return null;

  updateSyncStatus({ isSyncing: true, error: null });
  try {
    const profilePath = `users/${uid}`;
    let profile: UserProfile | null = null;
    try {
      const profileSnap = await getDoc(doc(db, 'users', uid));
      if (profileSnap.exists()) {
        ensuredProfileUsers.add(uid);
        const data = profileSnap.data() as Record<string, unknown>;
        const { ownerId: _o, createdAt: _c, updatedAt: _u, email: _e, ...rest } = data;
        profile = rest as unknown as UserProfile;
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, profilePath);
    }

    const [
      schedule,
      todayTasks,
      studyEntries,
      subjects,
      books,
      pyqs,
      mcqs,
      tests,
      answers,
      diaryEntries,
      goals,
      backlog,
      roadmap,
      calendarEvents,
      dailyReviews,
    ] = await Promise.all([
      fetchSubcollection<ScheduleItem>(uid, 'schedule'),
      fetchSubcollection<TodayTask>(uid, 'today_tasks'),
      fetchSubcollection<StudyEntry>(uid, 'study_entries'),
      fetchSubcollection<SubjectItem>(uid, 'subjects'),
      fetchSubcollection<BookItem>(uid, 'books'),
      fetchSubcollection<PYQItem>(uid, 'pyqs'),
      fetchSubcollection<MCQEntry>(uid, 'mcqs'),
      fetchSubcollection<TestEntry>(uid, 'tests'),
      fetchSubcollection<AnswerWritingEntry>(uid, 'answers'),
      fetchSubcollection<DiaryEntry>(uid, 'diary_entries'),
      fetchSubcollection<GoalItem>(uid, 'goals'),
      fetchSubcollection<BacklogItem>(uid, 'backlog'),
      fetchSubcollection<RoadmapPhase>(uid, 'roadmap'),
      fetchSubcollection<CalendarEvent>(uid, 'calendar_events'),
      fetchSubcollection<DailyReview>(uid, 'daily_reviews'),
    ]);

    updateSyncStatus({
      isSyncing: false,
      lastSyncTime: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      error: null,
    });

    return {
      profile,
      schedule,
      todayTasks,
      studyEntries,
      subjects,
      books,
      pyqs,
      mcqs,
      tests,
      answers,
      diaryEntries,
      goals,
      backlog,
      roadmap,
      calendarEvents,
      dailyReviews,
    };
  } catch (error) {
    updateSyncStatus({ isSyncing: false, error: 'Failed to load data from Firebase' });
    console.error('Firebase fetch error:', error);
    return null;
  }
}

// ==================== ENTITY-SPECIFIC SYNC FUNCTIONS ====================

export async function syncUpsertScheduleItem(item: ScheduleItem, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'schedule',
    item.id,
    {
      dayOfWeek: clampReqStr(item.dayOfWeek, 10, 'all'),
      startTime: clampReqStr(item.startTime, 20, '06:00'),
      endTime: clampReqStr(item.endTime, 20, '07:00'),
      title: clampReqStr(item.title, 300, 'Study Slot'),
      durationHours: clampNum(item.durationHours, 1, 0, 24),
      category: clampReqStr(item.category, 50, 'GS'),
      isStudy: Boolean(item.isStudy),
      completed: Boolean(item.completed),
      mode: clampReqStr(item.mode, 30, 'JOB + UPSC'),
      notes: clampStr(item.notes, 2000),
    },
    profile
  );
}

export async function syncDeleteScheduleItem(id: string, uid: string) {
  await deleteSubdoc(uid, 'schedule', id);
}

export async function syncUpsertTask(task: TodayTask, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'today_tasks',
    task.id,
    {
      date: clampReqStr(task.date, 20, ''),
      title: clampReqStr(task.title, 300, 'Mission Task'),
      durationHours: clampNum(task.durationHours, 1, 0, 24),
      category: clampReqStr(task.category, 50, 'GS'),
      completed: Boolean(task.completed),
      order: clampNum(task.order, 1, 0, 1000),
      notes: clampStr(task.notes, 2000),
      subject: clampStr(task.subject, 150),
      priority: clampStr(task.priority, 20),
      startTime: clampStr(task.startTime, 20),
      endTime: clampStr(task.endTime, 20),
      description: clampStr(task.description, 2000),
    },
    profile
  );
}

export async function syncDeleteTask(id: string, uid: string) {
  await deleteSubdoc(uid, 'today_tasks', id);
}

export async function syncUpsertStudyEntry(entry: StudyEntry, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'study_entries',
    entry.id,
    {
      date: clampReqStr(entry.date, 20, ''),
      subject: clampReqStr(entry.subject, 150, 'GS'),
      topic: clampReqStr(entry.topic, 300, 'Study Session'),
      studyType: clampReqStr(entry.studyType, 50, 'GS'),
      startTime: clampStr(entry.startTime, 20),
      endTime: clampStr(entry.endTime, 20),
      durationHours: clampNum(entry.durationHours, 1, 0, 24),
      source: clampStr(entry.source, 200),
      book: clampStr(entry.book, 200),
      lecture: clampStr(entry.lecture, 200),
      revision: Boolean(entry.revision),
      mcqCount: clampNum(entry.mcqCount, 0, 0),
      pyqCount: clampNum(entry.pyqCount, 0, 0),
      answerWritingCount: clampNum(entry.answerWritingCount, 0, 0),
      testCount: clampNum(entry.testCount, 0, 0),
      status: clampReqStr(entry.status, 30, 'Completed'),
      difficulty: clampReqStr(entry.difficulty, 30, 'Moderate'),
      notes: clampStr(entry.notes, 3000),
      entryCreatedAt: clampStr(entry.createdAt, 50),
    },
    profile
  );
}

export async function syncDeleteStudyEntry(id: string, uid: string) {
  await deleteSubdoc(uid, 'study_entries', id);
}

export async function syncUpsertSubject(sub: SubjectItem, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'subjects',
    sub.id,
    {
      name: clampReqStr(sub.name, 200, 'Subject'),
      paper: clampStr(sub.paper, 80),
      category: clampReqStr(sub.category, 30, 'GS'),
      studyHours: clampNum(sub.studyHours, 0, 0),
      totalTopics: clampNum(sub.totalTopics, 0, 0),
      completedTopics: clampNum(sub.completedTopics, 0, 0),
      progressPercent: sub.progressPercent !== undefined ? clampNum(sub.progressPercent, 0, 0, 100) : undefined,
      revisionCount: clampNum(sub.revisionCount, 0, 0),
      pyqCount: clampNum(sub.pyqCount, 0, 0),
      mcqCount: clampNum(sub.mcqCount, 0, 0),
      testCount: clampNum(sub.testCount, 0, 0),
      color: clampStr(sub.color, 40),
      description: clampStr(sub.description, 1000),
    },
    profile
  );
}

export async function syncDeleteSubject(id: string, uid: string) {
  await deleteSubdoc(uid, 'subjects', id);
}

export async function syncUpsertBook(book: BookItem, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'books',
    book.id,
    {
      name: clampReqStr(book.name, 250, 'Book'),
      subject: clampReqStr(book.subject, 150, 'GS'),
      author: clampStr(book.author, 150),
      type: clampStr(book.type, 50),
      totalPages: clampNum(book.totalPages, 0, 0),
      completedPages: book.completedPages !== undefined ? clampNum(book.completedPages, 0, 0) : undefined,
      pagesRead: book.pagesRead !== undefined ? clampNum(book.pagesRead, 0, 0) : undefined,
      progressPercent: clampNum(book.progressPercent, 0, 0, 100),
      status: clampReqStr(book.status, 40, 'Reading'),
      revisionCount: book.revisionCount !== undefined ? clampNum(book.revisionCount, 0, 0) : undefined,
      notes: clampStr(book.notes, 2000),
    },
    profile
  );
}

export async function syncDeleteBook(id: string, uid: string) {
  await deleteSubdoc(uid, 'books', id);
}

export async function syncUpsertPYQ(pyq: PYQItem, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'pyqs',
    pyq.id,
    {
      year: clampNum(pyq.year, 2024, 1979, 2040),
      exam: clampReqStr(pyq.exam, 20, 'Prelims'),
      paper: clampStr(pyq.paper, 80),
      subject: clampReqStr(pyq.subject, 150, 'GS'),
      topic: clampReqStr(pyq.topic, 250, 'Topic'),
      question: clampReqStr(pyq.question, 3000, 'Question'),
      attempted: pyq.attempted !== undefined ? Boolean(pyq.attempted) : undefined,
      correct: pyq.correct !== undefined ? Boolean(pyq.correct) : undefined,
      status: clampStr(pyq.status, 30),
      difficulty: clampStr(pyq.difficulty, 30),
      explanation: clampStr(pyq.explanation, 3000),
      solutionNotes: clampStr(pyq.solutionNotes, 3000),
      revisionRequired: pyq.revisionRequired !== undefined ? Boolean(pyq.revisionRequired) : undefined,
      entryCreatedAt: clampStr(pyq.createdAt, 50),
    },
    profile
  );
}

export async function syncDeletePYQ(id: string, uid: string) {
  await deleteSubdoc(uid, 'pyqs', id);
}

export async function syncUpsertMCQ(mcq: MCQEntry, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'mcqs',
    mcq.id,
    {
      date: clampReqStr(mcq.date, 20, ''),
      subject: clampReqStr(mcq.subject, 150, 'GS'),
      topic: clampReqStr(mcq.topic, 250, 'MCQ Practice'),
      totalQuestions: clampNum(mcq.totalQuestions, 0, 0),
      correct: clampNum(mcq.correct, 0, 0),
      wrong: mcq.wrong !== undefined ? clampNum(mcq.wrong, 0, 0) : undefined,
      incorrect: mcq.incorrect !== undefined ? clampNum(mcq.incorrect, 0, 0) : undefined,
      skipped: mcq.skipped !== undefined ? clampNum(mcq.skipped, 0, 0) : undefined,
      accuracy: clampNum(mcq.accuracy, 0, 0, 100),
      source: clampStr(mcq.source, 200),
      weakAreas: clampStr(mcq.weakAreas, 1500),
      notes: clampStr(mcq.notes, 2000),
    },
    profile
  );
}

export async function syncDeleteMCQ(id: string, uid: string) {
  await deleteSubdoc(uid, 'mcqs', id);
}

export async function syncUpsertTest(test: TestEntry, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'tests',
    test.id,
    {
      testName: clampReqStr(test.testName, 250, 'Mock Test'),
      date: clampReqStr(test.date, 20, ''),
      subject: clampReqStr(test.subject, 150, 'GS'),
      testType: clampReqStr(test.testType, 50, 'Sectional'),
      totalQuestions: test.totalQuestions !== undefined ? clampNum(test.totalQuestions, 0, 0) : undefined,
      attempted: test.attempted !== undefined ? clampNum(test.attempted, 0, 0) : undefined,
      correct: test.correct !== undefined ? clampNum(test.correct, 0, 0) : undefined,
      wrong: test.wrong !== undefined ? clampNum(test.wrong, 0, 0) : undefined,
      score: clampNum(test.score, 0),
      maxScore: clampNum(test.maxScore, 100, 0),
      percentage: clampNum(test.percentage, 0),
      accuracy: test.accuracy !== undefined ? clampNum(test.accuracy, 0) : undefined,
      rank: clampStr(test.rank, 50),
      timeTakenMinutes: test.timeTakenMinutes !== undefined ? clampNum(test.timeTakenMinutes, 0, 0) : undefined,
      mistakes: clampStr(test.mistakes, 2000),
      weakAreas: clampStr(test.weakAreas, 2000),
      improvementNotes: clampStr(test.improvementNotes, 2000),
      analysisNotes: clampStr(test.analysisNotes, 2000),
    },
    profile
  );
}

export async function syncDeleteTest(id: string, uid: string) {
  await deleteSubdoc(uid, 'tests', id);
}

export async function syncUpsertAnswer(ans: AnswerWritingEntry, uid: string, profile?: UserProfile) {
  const keyPoints = Array.isArray(ans.keyPointsIncluded)
    ? ans.keyPointsIncluded.slice(0, 30).map((s) => String(s).slice(0, 200))
    : undefined;
  await upsertSubdoc(
    uid,
    'answers',
    ans.id,
    {
      date: clampReqStr(ans.date, 20, ''),
      question: clampReqStr(ans.question, 3000, 'Mains Question'),
      paper: clampStr(ans.paper, 80),
      subject: clampStr(ans.subject, 150),
      topic: clampStr(ans.topic, 250),
      wordLimit: ans.wordLimit !== undefined ? clampNum(ans.wordLimit, 150, 0) : undefined,
      wordCount: ans.wordCount !== undefined ? clampNum(ans.wordCount, 0, 0) : undefined,
      wordsWritten: ans.wordsWritten !== undefined ? clampNum(ans.wordsWritten, 0, 0) : undefined,
      timeTakenMinutes: ans.timeTakenMinutes !== undefined ? clampNum(ans.timeTakenMinutes, 0, 0) : undefined,
      score: ans.score !== undefined ? clampNum(ans.score, 0) : undefined,
      selfScore: ans.selfScore !== undefined ? clampNum(ans.selfScore, 0) : undefined,
      maxScore: clampNum(ans.maxScore, 10, 0),
      modelAnswerReviewed: ans.modelAnswerReviewed !== undefined ? Boolean(ans.modelAnswerReviewed) : undefined,
      feedback: clampStr(ans.feedback, 3000),
      keyPointsIncluded: keyPoints,
      improvementNotes: clampStr(ans.improvementNotes, 2000),
    },
    profile
  );
}

export async function syncDeleteAnswer(id: string, uid: string) {
  await deleteSubdoc(uid, 'answers', id);
}

export async function syncUpsertDiary(entry: DiaryEntry, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'diary_entries',
    entry.id,
    {
      date: clampReqStr(entry.date, 20, ''),
      whatIStudied: clampStr(entry.whatIStudied, 4000),
      whatILearned: clampStr(entry.whatILearned, 4000),
      whatICompleted: clampStr(entry.whatICompleted, 4000),
      whatWentWell: clampStr(entry.whatWentWell, 4000),
      whatCouldBeImproved: clampStr(entry.whatCouldBeImproved, 4000),
      mistakesMade: clampStr(entry.mistakesMade, 4000),
      howToImproveTomorrow: clampStr(entry.howToImproveTomorrow, 4000),
      biggestAchievement: clampStr(entry.biggestAchievement, 2000),
      todaysLesson: clampStr(entry.todaysLesson, 4000),
      mood: clampReqStr(entry.mood, 60, 'Focused'),
      thoughtsAndFeelings: clampStr(entry.thoughtsAndFeelings, 6000),
      tomorrowsPlan: clampStr(entry.tomorrowsPlan, 3000),
      quoteForToday: clampStr(entry.quoteForToday, 500),
      overallRating: entry.overallRating !== undefined ? clampNum(entry.overallRating, 5, 1, 5) : undefined,
    },
    profile
  );
}

export async function syncDeleteDiary(id: string, uid: string) {
  await deleteSubdoc(uid, 'diary_entries', id);
}

export async function syncUpsertGoal(goal: GoalItem, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'goals',
    goal.id,
    {
      title: clampReqStr(goal.title, 300, 'Goal'),
      category: clampReqStr(goal.category, 60, 'Monthly'),
      targetValue: clampStr(goal.targetValue, 120),
      currentValue: clampStr(goal.currentValue, 120),
      deadline: clampReqStr(goal.deadline, 30, ''),
      progressPercent: clampNum(goal.progressPercent, 0, 0, 100),
      status: clampReqStr(goal.status, 30, 'In Progress'),
      notes: clampStr(goal.notes, 2000),
    },
    profile
  );
}

export async function syncDeleteGoal(id: string, uid: string) {
  await deleteSubdoc(uid, 'goals', id);
}

export async function syncUpsertBacklog(item: BacklogItem, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'backlog',
    item.id,
    {
      task: clampStr(item.task, 300),
      subject: clampStr(item.subject, 150),
      topic: clampStr(item.topic, 300),
      reason: clampStr(item.reason, 1000),
      category: clampStr(item.category, 60),
      priority: clampReqStr(item.priority, 20, 'High'),
      plannedDate: clampStr(item.plannedDate, 20),
      missedDate: clampStr(item.missedDate, 20),
      cleared: item.cleared !== undefined ? Boolean(item.cleared) : undefined,
      deadline: clampStr(item.deadline, 20),
      status: clampStr(item.status, 30),
      notes: clampStr(item.notes, 2000),
      originalTaskId: clampStr(item.originalTaskId, 128),
      entryCreatedAt: clampStr(item.createdAt, 50),
    },
    profile
  );
}

export async function syncDeleteBacklog(id: string, uid: string) {
  await deleteSubdoc(uid, 'backlog', id);
}

export async function syncUpsertRoadmapPhase(phase: RoadmapPhase, uid: string, profile?: UserProfile) {
  const phaseId = phase.id || `phase-${phase.year}`;
  await upsertSubdoc(
    uid,
    'roadmap',
    phaseId,
    {
      year: clampNum(phase.year, 2026, 2024, 2045),
      title: clampStr(phase.title, 200),
      phaseName: clampReqStr(phase.phaseName, 200, `Phase ${phase.year}`),
      subtitle: clampStr(phase.subtitle, 300),
      focus: clampStr(phase.focus, 300),
      focusPoints: Array.isArray(phase.focusPoints)
        ? phase.focusPoints.slice(0, 30).map((s) => String(s).slice(0, 200))
        : [],
      timeframe: clampStr(phase.timeframe, 100),
      status: clampStr(phase.status, 40),
      progressPercent: clampNum(phase.progressPercent, 0, 0, 100),
      isCurrent: Boolean(phase.isCurrent),
      goals: Array.isArray(phase.goals) ? phase.goals.slice(0, 30).map((s) => String(s).slice(0, 200)) : undefined,
      keyBooks: Array.isArray(phase.keyBooks)
        ? phase.keyBooks.slice(0, 30).map((s) => String(s).slice(0, 200))
        : undefined,
      milestones: Array.isArray(phase.milestones)
        ? phase.milestones.slice(0, 50).map((m) => ({
            id: sanitizeId(m.id),
            title: clampReqStr(m.title, 200, 'Milestone'),
            completed: Boolean(m.completed),
          }))
        : [],
      notes: clampStr(phase.notes, 2000),
    },
    profile
  );
}

export async function syncUpsertCalendarEvent(ev: CalendarEvent, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'calendar_events',
    ev.id,
    {
      title: clampReqStr(ev.title, 300, 'Event'),
      date: clampReqStr(ev.date, 20, ''),
      startTime: clampReqStr(ev.startTime, 20, '09:00'),
      endTime: clampReqStr(ev.endTime, 20, '10:00'),
      category: clampReqStr(ev.category, 50, 'Study'),
      description: clampStr(ev.description, 2000),
      status: clampReqStr(ev.status, 30, 'Scheduled'),
    },
    profile
  );
}

export async function syncDeleteCalendarEvent(id: string, uid: string) {
  await deleteSubdoc(uid, 'calendar_events', id);
}

export async function syncUpsertDailyReview(review: DailyReview, uid: string, profile?: UserProfile) {
  await upsertSubdoc(
    uid,
    'daily_reviews',
    review.id,
    {
      date: clampReqStr(review.date, 20, ''),
      targetHours: clampNum(review.targetHours, 5.5, 0, 24),
      actualHours: clampNum(review.actualHours, 0, 0, 24),
      achievementPercent: clampNum(review.achievementPercent, 0, 0, 200),
      tasksCompleted: clampNum(review.tasksCompleted, 0, 0),
      tasksTotal: clampNum(review.tasksTotal, 0, 0),
      whatWentWell: clampStr(review.whatWentWell, 2000),
      whatWentWrong: clampStr(review.whatWentWrong, 2000),
      improvementsTomorrow: clampStr(review.improvementsTomorrow, 2000),
      submittedAt: clampStr(review.submittedAt, 50),
    },
    profile
  );
}

// Explicit user-triggered backup of local records into Firebase
export async function backupLocalDataToFirebase(
  uid: string,
  payload: CloudUserPayload
): Promise<{ success: boolean; count: number }> {
  if (!uid || !auth.currentUser) return { success: false, count: 0 };

  updateSyncStatus({
    isMigrating: true,
    error: null,
    migrationSuccessMessage: null,
    migrationErrorMessage: null,
  });

  let count = 0;
  try {
    if (payload.profile) {
      await syncUpsertProfile(payload.profile, uid);
      count++;
    }
    const p = payload.profile || undefined;

    await Promise.all([
      ...payload.todayTasks.map((t) => syncUpsertTask(t, uid, p).then(() => count++)),
      ...payload.studyEntries.map((e) => syncUpsertStudyEntry(e, uid, p).then(() => count++)),
      ...payload.diaryEntries.map((d) => syncUpsertDiary(d, uid, p).then(() => count++)),
      ...payload.backlog.map((b) => syncUpsertBacklog(b, uid, p).then(() => count++)),
      ...payload.goals.map((g) => syncUpsertGoal(g, uid, p).then(() => count++)),
      ...payload.calendarEvents.map((c) => syncUpsertCalendarEvent(c, uid, p).then(() => count++)),
      ...payload.schedule.map((s) => syncUpsertScheduleItem(s, uid, p).then(() => count++)),
      ...payload.subjects.map((s) => syncUpsertSubject(s, uid, p).then(() => count++)),
      ...payload.books.map((b) => syncUpsertBook(b, uid, p).then(() => count++)),
      ...payload.pyqs.map((q) => syncUpsertPYQ(q, uid, p).then(() => count++)),
      ...payload.mcqs.map((m) => syncUpsertMCQ(m, uid, p).then(() => count++)),
      ...payload.tests.map((t) => syncUpsertTest(t, uid, p).then(() => count++)),
      ...payload.answers.map((a) => syncUpsertAnswer(a, uid, p).then(() => count++)),
      ...payload.roadmap.map((r) => syncUpsertRoadmapPhase(r, uid, p).then(() => count++)),
      ...payload.dailyReviews.map((r) => syncUpsertDailyReview(r, uid, p).then(() => count++)),
    ]);

    updateSyncStatus({
      isMigrating: false,
      lastSyncTime: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      migrationSuccessMessage: `${count} records synced safely to Firebase.`,
    });
    return { success: true, count };
  } catch (error) {
    updateSyncStatus({
      isMigrating: false,
      migrationErrorMessage: 'Could not complete full Firebase backup. Please retry.',
    });
    console.error('Firebase backup error:', error);
    return { success: false, count };
  }
}
