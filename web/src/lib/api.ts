const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

function getToken(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('getrij_token') || '';
}

function getHeaders(auth = true): HeadersInit {
  const headers: HeadersInit = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

async function request<T>(path: string, options: RequestInit = {}, auth = true): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...getHeaders(auth), ...(options.headers || {}) },
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || `Request failed with status ${res.status}`);
  }

  return data as T;
}

// ── Auth ──────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }, false),

  register: (data: RegisterData) =>
    request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }, false),

  me: () => request<{ user: User }>('/api/auth/me'),

  updateProfile: (data: { name: string; phone?: string }) =>
    request<{ user: User }>('/api/auth/profile', { method: 'PUT', body: JSON.stringify(data) }),

  changePassword: (currentPassword: string, newPassword: string) =>
    request('/api/auth/change-password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};

// ── Resources ─────────────────────────────────────────────────
export const resourcesApi = {
  list: (params: ResourceFilters = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)])
    ).toString();
    return request<ResourcesResponse>(`/api/resources${qs ? '?' + qs : ''}`, {}, false);
  },

  get: (id: string) => request<{ resource: Resource; related?: Resource[] }>(`/api/resources/${id}`, {}, false),

  levels: () => request<{ levels: EducationLevel[] }>('/api/resources/meta/levels', {}, false),

  subjects: () => request<{ subjects: Subject[] }>('/api/resources/meta/subjects', {}, false),

  create: (data: Partial<Resource>) =>
    request<{ resource: Resource }>('/api/resources', { method: 'POST', body: JSON.stringify(data) }),

  update: (id: string, data: Partial<Resource>) =>
    request<{ resource: Resource }>(`/api/resources/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  delete: (id: string) =>
    request(`/api/resources/${id}`, { method: 'DELETE' }),
};

// ── Quizzes ───────────────────────────────────────────────────
export const quizzesApi = {
  list: (params: Record<string, string> = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<{ quizzes: Quiz[]; pagination: Pagination }>(`/api/quizzes${qs ? '?' + qs : ''}`, {}, false);
  },

  get: (id: string) => request<{ quiz: Quiz }>(`/api/quizzes/${id}`, {}, false),

  create: (data: CreateQuizData) =>
    request<{ quiz: Quiz }>('/api/quizzes', { method: 'POST', body: JSON.stringify(data) }),

  submit: (id: string, answers: Record<string, string>) =>
    request<QuizResult>(`/api/quizzes/${id}/attempt`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),

  myAttempts: () => request<{ attempts: QuizAttempt[] }>('/api/quizzes/my/attempts'),
};

// ── Payments ──────────────────────────────────────────────────
export const paymentsApi = {
  stkPush: (data: { phone: string; amount: number; resourceId?: string; planId?: string }) =>
    request<{ orderId: string; checkoutRequestId: string; message: string }>('/api/payments/mpesa/stk-push', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  checkStatus: (orderId: string) =>
    request<{ order: Order }>(`/api/payments/status/${orderId}`),

  orders: () => request<{ orders: Order[] }>('/api/payments/orders'),

  subscriptions: () => request<{ subscriptions: Subscription[] }>('/api/payments/subscriptions'),

  download: (resourceId: string) =>
    request<{ fileUrl: string; fileName: string }>(`/api/payments/download/${resourceId}`),
};

// ── Admin ─────────────────────────────────────────────────────
export const adminApi = {
  stats: () => request<AdminStats>('/api/admin/stats'),
  users: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<{ users: User[]; total: number }>(`/api/admin/users${qs ? '?' + qs : ''}`);
  },
  updateUserRole: (id: string, role: string) =>
    request(`/api/admin/users/${id}/role`, { method: 'PUT', body: JSON.stringify({ role }) }),
  resources: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<{ resources: Resource[]; total: number }>(`/api/admin/resources${qs ? '?' + qs : ''}`);
  },
  orders: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request<{ orders: Order[]; total: number }>(`/api/admin/orders${qs ? '?' + qs : ''}`);
  },
  seed: () => request('/api/admin/seed', { method: 'POST' }),
};

// ── Upload ────────────────────────────────────────────────────
export async function uploadFile(file: File): Promise<{ fileUrl: string; fileName: string }> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE}/api/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${getToken()}` },
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Upload failed');
  return data;
}

// ── Types ─────────────────────────────────────────────────────
export type User = {
  id: string; name: string; email: string; phone?: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT';
  isVerified: boolean; avatarUrl?: string; createdAt: string;
  _count?: { orders: number; downloads: number; subscriptions: number };
};

export type RegisterData = {
  name: string; email: string; password: string; phone?: string;
  role?: string;
};

export type Resource = {
  id: string; title: string; description?: string;
  resourceType: string; gradeSubjectId: string;
  fileUrl?: string; fileName?: string; thumbnailUrl?: string;
  priceKes: number; isFree: boolean; isActive: boolean;
  year?: number; term?: number; createdAt: string;
  gradeSubject?: { grade: Grade; subject: Subject };
  createdBy?: { name: string };
};

export type ResourceFilters = {
  level?: string; grade?: string; subject?: string; type?: string;
  search?: string; page?: number; limit?: number;
  sortBy?: string; order?: string;
};

export type ResourcesResponse = {
  resources: Resource[];
  pagination: Pagination;
};

export type Pagination = {
  total: number; page: number; limit: number; totalPages: number;
};

export type EducationLevel = {
  id: string; name: string; slug: string; grades: Grade[];
};

export type Grade = {
  id: string; name: string; slug: string;
  educationLevel?: EducationLevel;
};

export type Subject = {
  id: string; name: string; slug: string; colorCode?: string;
};

export type GradeSubject = {
  id: string; grade: Grade; subject: Subject;
};

export type Quiz = {
  id: string; title: string; description?: string;
  gradeSubject?: GradeSubject; durationMins: number;
  createdBy?: { name: string }; isActive: boolean;
  questions?: Question[];
  _count?: { questions: number; attempts: number };
  createdAt: string;
};

export type Question = {
  id: string; text: string;
  optionA: string; optionB: string; optionC: string; optionD: string;
  correctOption?: string; explanation?: string; order: number;
};

export type CreateQuizData = {
  title: string; description?: string; gradeSubjectId: string;
  durationMins?: number;
  questions: Omit<Question, 'id' | 'order'>[];
};

export type QuizResult = {
  score: number; totalQ: number; percentage: number;
  results: { questionId: string; text: string; selected: string; correct: string; isCorrect: boolean; explanation?: string }[];
};

export type QuizAttempt = {
  id: string; score: number; totalQ: number; completedAt: string;
  quiz: { title: string; gradeSubject?: { subject: Subject } };
};

export type Order = {
  id: string; amount: number; currency: string;
  paymentMethod: string; paymentStatus: string;
  mpesaReceipt?: string; createdAt: string;
  resource?: { id: string; title: string; resourceType?: string; fileUrl?: string };
  plan?: { name: string };
  user?: { name: string; email: string };
};

export type Subscription = {
  id: string; status: string; startsAt: string; expiresAt: string;
  plan: { name: string; planType: string; priceKes: number };
};

export type AdminStats = {
  stats: {
    totalUsers: number; totalResources: number; totalOrders: number;
    completedOrders: number; activeSubscriptions: number; totalRevenue: number;
  };
  recentUsers: User[];
  recentOrders: Order[];
};

// ── Academy Types ─────────────────────────────────────────────
export type AcademyTier = 'FREE' | 'BASIC' | 'TEACHER' | 'PREMIUM';

export type CurriculumStrand = {
  id: string; name: string; gradeSubjectId: string; isActive: boolean;
  subStrands?: CurriculumSubStrand[];
  createdAt?: string;
};

export type CurriculumSubStrand = {
  id: string; name: string; strandId: string;
  learningOutcome?: string; isActive: boolean; createdAt?: string;
};

export type ResourcePack = {
  id: string; title: string; packType: 'REVISION_PACK' | 'TEACHER_PACK';
  gradeSubjectId: string; gradeSubject?: GradeSubject;
  term: 1 | 2 | 3; minTier: AcademyTier; isActive: boolean;
  items?: ResourcePackItem[];
  createdAt?: string;
};

export type ResourcePackItem = {
  id: string; packId: string; resourceId: string;
  componentType: string; resource?: Resource;
};

export type LessonPlan = {
  id: string; teacherId: string; grade: string; subject: string;
  topic: string; durationMins: number;
  lastModifiedAt: string; createdAt: string;
  content: LessonPlanContent;
};

export type LessonPlanContent = {
  learningOutcomes: string[];
  introduction: string;
  mainActivities: string[];
  resources: string[];
  differentiation: string;
  assessment: string;
  reflection: string;
};

export type ProgressEntry = {
  subject: string; percentage: number; scored: number; total: number;
};

export type ParentLink = {
  id: string; studentId: string; linkedAt: string;
  student: { id: string; name: string; email: string };
};

export type AcademyTierInfo = {
  academyTier: AcademyTier;
  academyTierExpiresAt: string | null;
};

// ── Academy Subscription ──────────────────────────────────────
export const academyApi = {
  myTier: () => request<AcademyTierInfo>('/api/academy/subscribe/my-tier'),

  upgrade: (data: { tierId: string; phone: string }) =>
    request<{ orderId: string; checkoutRequestId: string; message: string }>(
      '/api/academy/subscribe/upgrade',
      { method: 'POST', body: JSON.stringify(data) }
    ),
};

// ── Curriculum Map ────────────────────────────────────────────
export const curriculumApi = {
  strands: (gradeSubjectId?: string) => {
    const qs = gradeSubjectId ? `?gradeSubjectId=${gradeSubjectId}` : '';
    return request<{ strands: CurriculumStrand[] }>(`/api/curriculum/strands${qs}`, {}, false);
  },

  subStrands: (strandId: string) =>
    request<{ subStrands: CurriculumSubStrand[] }>(`/api/curriculum/sub-strands?strandId=${strandId}`, {}, false),

  createStrand: (data: { name: string; gradeSubjectId: string }) =>
    request<{ strand: CurriculumStrand }>('/api/curriculum/strands', {
      method: 'POST', body: JSON.stringify(data)
    }),

  createSubStrand: (data: { name: string; strandId: string; learningOutcome?: string }) =>
    request<{ subStrand: CurriculumSubStrand }>('/api/curriculum/sub-strands', {
      method: 'POST', body: JSON.stringify(data)
    }),

  updateStrand: (id: string, data: Partial<CurriculumStrand>) =>
    request(`/api/curriculum/strands/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  updateSubStrand: (id: string, data: Partial<CurriculumSubStrand>) =>
    request(`/api/curriculum/sub-strands/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
};

// ── Resource Packs ────────────────────────────────────────────
export const packsApi = {
  list: (params: { packType?: string; gradeSubjectId?: string; term?: number } = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)])
    ).toString();
    return request<{ packs: ResourcePack[] }>(`/api/packs${qs ? '?' + qs : ''}`);
  },

  get: (id: string) => request<{ pack: ResourcePack }>(`/api/packs/${id}`),

  create: (data: Partial<ResourcePack> & { resourceIds?: string[] }) =>
    request<{ pack: ResourcePack }>('/api/packs', { method: 'POST', body: JSON.stringify(data) }),

  update: (id: string, data: Partial<ResourcePack>) =>
    request(`/api/packs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  addItem: (packId: string, data: { resourceId: string; componentType: string }) =>
    request(`/api/packs/${packId}/items`, { method: 'POST', body: JSON.stringify(data) }),

  removeItem: (packId: string, itemId: string) =>
    request(`/api/packs/${packId}/items/${itemId}`, { method: 'DELETE' }),
};

// ── Teacher Hub ───────────────────────────────────────────────
export const teacherApi = {
  packs: (params: { grade?: string; subject?: string } = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)])
    ).toString();
    return request<{ packs: ResourcePack[] }>(`/api/teacher/packs${qs ? '?' + qs : ''}`);
  },

  schemes: (params: { grade?: string; subject?: string; term?: number } = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)])
    ).toString();
    return request<{ resources: Resource[] }>(`/api/teacher/schemes${qs ? '?' + qs : ''}`);
  },

  assessments: (params: { grade?: string; subject?: string; type?: string; term?: number } = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)])
    ).toString();
    return request<{ resources: Resource[] }>(`/api/teacher/assessments${qs ? '?' + qs : ''}`);
  },
};

// ── Lesson Plans ──────────────────────────────────────────────
export const lessonPlansApi = {
  list: () => request<{ plans: LessonPlan[] }>('/api/lesson-plans'),

  get: (id: string) => request<{ plan: LessonPlan }>(`/api/lesson-plans/${id}`),

  create: (data: Omit<LessonPlan, 'id' | 'teacherId' | 'createdAt' | 'lastModifiedAt'>) =>
    request<{ plan: LessonPlan }>('/api/lesson-plans', {
      method: 'POST', body: JSON.stringify(data)
    }),

  update: (id: string, data: Partial<LessonPlan>) =>
    request<{ plan: LessonPlan }>(`/api/lesson-plans/${id}`, {
      method: 'PUT', body: JSON.stringify(data)
    }),

  delete: (id: string) => request(`/api/lesson-plans/${id}`, { method: 'DELETE' }),

  generate: (data: { grade: string; subject: string; topic: string; durationMins: number }) =>
    request<{ plan: LessonPlanContent }>('/api/lesson-plan', {
      method: 'POST', body: JSON.stringify(data)
    }, false),
};

// ── Parent Hub ────────────────────────────────────────────────
export const parentApi = {
  linkedStudents: () => request<{ students: ParentLink[] }>('/api/parent/students'),

  linkStudent: (studentEmail: string) =>
    request<{ link: ParentLink }>('/api/parent/students/link', {
      method: 'POST', body: JSON.stringify({ studentEmail })
    }),

  unlinkStudent: (studentId: string) =>
    request(`/api/parent/students/${studentId}`, { method: 'DELETE' }),

  studentProgress: (studentId: string) =>
    request<{ progress: ProgressEntry[]; downloads: UserDownload[] }>(
      `/api/parent/students/${studentId}/progress`
    ),

  resources: (params: { grade?: string; subject?: string } = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v != null && v !== '').map(([k, v]) => [k, String(v)])
    ).toString();
    return request<{ resources: Resource[] }>(`/api/parent/resources${qs ? '?' + qs : ''}`);
  },
};

// ── Progress ──────────────────────────────────────────────────
export const progressApi = {
  get: (userId?: string) => {
    const path = userId ? `/api/progress/${userId}` : '/api/progress/me';
    return request<{ progress: ProgressEntry[] }>(path);
  },
};

// ── UserDownload type (used in parent hub) ────────────────────
export type UserDownload = {
  id: string; resourceId: string; downloadedAt: string;
  resource?: { title: string; resourceType: string };
};
