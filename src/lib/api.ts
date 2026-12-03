import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import { en as enDict } from "@/i18n/en";
import { ru as ruDict } from "@/i18n/ru";
import { tg as tgDict } from "@/i18n/tg";
import type {
  AchievementsResponse,
  AIQuota,
  AppNotification,
  Book,
  BookListParams,
  BookmarkResponse,
  BookProgress,
  Comment,
  DailyGoalResponse,
  DeleteAccountPayload,
  EmailSendCodeResponse,
  EmailVerifyResponse,
  EquipFrameResponse,
  GamificationSummary,
  GoogleAuthResponse,
  LeagueResponse,
  LibraryMeta,
  ModerationReport,
  NotificationReadResponse,
  NotificationsPage,
  NotificationsReadAllResponse,
  Post,
  PostListParams,
  PostPayload,
  PostStatus,
  Purchase,
  QuestClaimResponse,
  QuestsResponse,
  ReportCreateResponse,
  ReportReason,
  SaveResponse,
  ShopPurchaseResponse,
  ShopResponse,
  StreakDetail,
  SubscriptionPlan,
  Tag,
  UpvoteResponse,
  VerificationPayload,
  VerificationRequest,
  VerificationState,
  VerificationStatus,
  XpEvent,
  Locale,
  AdmissionDocument,
  AIStrategyRequest,
  AIStrategyResponse,
  ApplicantProfile,
  AuthTokens,
  CheckpointSubmitResponse,
  DiagnosticAttempt,
  DiagnosticSubmitResponse,
  DiagnosticTestDetail,
  DiagnosticTestListItem,
  DocumentCategory,
  DocumentPriority,
  DocumentStatus,
  EssayReview,
  EssayReviewCreatePayload,
  MentorChatMessage,
  MentorChatSendResponse,
  ModuleProgressResponse,
  ModuleStatus,
  OnboardingPayload,
  OnboardingResponse,
  PaginatedResponse,
  PreparationOverview,
  PrepTracksResponse,
  RegisterPayload,
  RegisterResponse,
  SpeakingMessageSendResponse,
  SpeakingSession,
  SubscriptionTier,
  SubscriptionUpgradeResponse,
  University,
  UniversityMatchResponse,
  AdminAnalyticsData,
  AdminOverview,
  AdminPurchase,
  AdminUser,
  AdminUserListParams,
  AdmissionRoadmapItem,
  AuditEntry,
  CalendarEventItem,
  CopilotResponse,
  DocumentVersionItem,
  ExamAttemptItem,
  ExamMockListItem,
  ExamQuestionItem,
  FinancialPlanItem,
  FlashcardItem,
  GpaConvertResponse,
  GuardianLinkItem,
  HumanMentorItem,
  MeResponse,
  MentorBookingItem,
  MistakeRecordItem,
  PortfolioItemRow,
  ProfileUpdatePayload,
  PublicProfile,
  ReadinessAnalysis,
  RoadmapTaskItem,
  ScholarshipMatchRow,
  SkillMasteryItem,
  TargetsResponse,
  UniversityApplicationItem,
  UniversityDiscoveryResult,
  VirtualOpenDayItem,
  VisaChecklistItem,
} from "@/types/api";

/** Error strings in the UI language (dictionaries imported directly to avoid an import cycle with @/i18n). */
function apiErr() {
  const l = typeof window === "undefined" ? "ru" : window.localStorage.getItem("globed_locale");
  return (l === "en" ? enDict : l === "tg" ? tgDict : ruDict).apiErrors;
}

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8000/api";

const ACCESS_TOKEN_KEY = "globed_access_token";
const REFRESH_TOKEN_KEY = "globed_refresh_token";

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }

  /** Machine-readable business error code (`{"detail", "code"}` responses), if any. */
  get code(): string | undefined {
    if (this.data && typeof this.data === "object") {
      const c = (this.data as Record<string, unknown>).code;
      if (typeof c === "string") return c;
    }
    return undefined;
  }

  /** First validation message for a field (`{"field": ["msg"]}`), if any. */
  fieldError(field: string): string | undefined {
    if (this.data && typeof this.data === "object") {
      const v = (this.data as Record<string, unknown>)[field];
      if (Array.isArray(v) && typeof v[0] === "string") return v[0];
    }
    return undefined;
  }
}

/** Name of the window event fired whenever any API response carries `xp_awarded > 0`. */
export const XP_EVENT = "globed:xp-awarded";
export interface XpAwardedDetail {
  amount: number;
  url: string;
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(tokens: AuthTokens): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACCESS_TOKEN_KEY, tokens.access);
  localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refresh);
}

export function clearTokens(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

function extractErrorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const record = data as Record<string, unknown>;
  if (typeof record.detail === "string") return record.detail;
  if (typeof record.message === "string") return record.message;
  if (Array.isArray(record.non_field_errors) && typeof record.non_field_errors[0] === "string") {
    return record.non_field_errors[0];
  }
  for (const [field, val] of Object.entries(record)) {
    if (Array.isArray(val) && typeof val[0] === "string") {
      return `${field}: ${val[0]}`;
    }
    if (typeof val === "string") {
      return `${field}: ${val}`;
    }
  }
  return fallback;
}

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  skipAuth?: boolean;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config: RetryableRequestConfig) => {
  if (!config.skipAuth) {
    const token = getAccessToken();
    if (token) {
      config.headers.set("Authorization", `Bearer ${token}`);
    }
  }
  return config;
});

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

function processQueue(error: unknown, token: string | null = null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
}

apiClient.interceptors.response.use(
  (response) => {
    const data = response.data as unknown;
    if (typeof window !== "undefined" && data && typeof data === "object" && !Array.isArray(data)) {
      const amount = (data as Record<string, unknown>).xp_awarded;
      if (typeof amount === "number" && amount > 0) {
        window.dispatchEvent(
          new CustomEvent<XpAwardedDetail>(XP_EVENT, {
            detail: { amount, url: response.config.url ?? "" },
          })
        );
      }
    }
    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;
    const status = error.response?.status ?? 0;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.skipAuth
    ) {
      const refresh = getRefreshToken();
      if (!refresh) {
        clearTokens();
        return Promise.reject(
          new ApiError(
            extractErrorMessage(error.response?.data, apiErr().authRequired),
            401,
            error.response?.data
          )
        );
      }

      if (isRefreshing) {
        return new Promise<string>((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((newToken) => {
          originalRequest.headers.set("Authorization", `Bearer ${newToken}`);
          return apiClient(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshRes = await axios.post<{ access?: string; refresh?: string }>(
          `${API_BASE_URL}/auth/token/refresh/`,
          { refresh }
        );
        const newAccess = refreshRes.data.access;
        if (!newAccess) {
          throw new Error("Refresh response missing access token");
        }
        localStorage.setItem(ACCESS_TOKEN_KEY, newAccess);
        if (refreshRes.data.refresh) {
          localStorage.setItem(REFRESH_TOKEN_KEY, refreshRes.data.refresh);
        }
        processQueue(null, newAccess);
        originalRequest.headers.set("Authorization", `Bearer ${newAccess}`);
        return apiClient(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        clearTokens();
        return Promise.reject(
          new ApiError(apiErr().sessionExpired, 401, error.response?.data)
        );
      } finally {
        isRefreshing = false;
      }
    }

    const message = extractErrorMessage(
      error.response?.data,
      error.message || apiErr().requestFailed.replace("{status}", String(status || "network"))
    );
    return Promise.reject(new ApiError(message, status, error.response?.data));
  }
);

export const authApi = {
  async register(payload: RegisterPayload): Promise<RegisterResponse> {
    const { data } = await apiClient.post<RegisterResponse>("/auth/register/", payload, {
      skipAuth: true,
    } as RetryableRequestConfig);
    setTokens(data.tokens);
    return data;
  },

  async login(email: string, password: string): Promise<AuthTokens> {
    const { data } = await apiClient.post<AuthTokens>(
      "/auth/login/",
      { email: email.trim().toLowerCase(), password },
      { skipAuth: true } as RetryableRequestConfig
    );
    setTokens(data);
    return data;
  },

  async getProfile(): Promise<ApplicantProfile> {
    const { data } = await apiClient.get<ApplicantProfile>("/auth/profile/");
    return data;
  },

  async updateProfile(
    payload: Partial<
      OnboardingPayload & {
        first_name: string;
        last_name: string;
        preferred_language: Locale;
        timezone: string;
      }
    >
  ): Promise<ApplicantProfile> {
    const { data } = await apiClient.patch<ApplicantProfile>("/auth/profile/", payload);
    return data;
  },

  async completeOnboarding(payload: Partial<OnboardingPayload>): Promise<OnboardingResponse> {
    const { data } = await apiClient.post<OnboardingResponse>("/auth/onboarding/", payload);
    return data;
  },

  async googleConfig(): Promise<{ enabled: boolean; client_id: string }> {
    const { data } = await apiClient.get<{ enabled: boolean; client_id: string }>(
      "/auth/google/config/",
      { skipAuth: true } as RetryableRequestConfig
    );
    return data;
  },

  /** §1.1 Sign in / sign up with a Google Identity Services credential. Stores tokens. */
  async google(idToken: string): Promise<GoogleAuthResponse> {
    const { data } = await apiClient.post<GoogleAuthResponse>(
      "/auth/google/",
      { id_token: idToken },
      { skipAuth: true } as RetryableRequestConfig
    );
    setTokens(data.tokens);
    return data;
  },

  /** §1.2 */
  async sendEmailCode(): Promise<EmailSendCodeResponse> {
    const { data } = await apiClient.post<EmailSendCodeResponse>("/auth/email/send-code/");
    return data;
  },

  /** §1.3 */
  async verifyEmail(code: string): Promise<EmailVerifyResponse> {
    const { data } = await apiClient.post<EmailVerifyResponse>("/auth/email/verify/", { code });
    return data;
  },

  /** §1.4 Permanently delete the account, then clear tokens. */
  async deleteAccount(payload: DeleteAccountPayload): Promise<void> {
    await apiClient.delete("/auth/account/", { data: payload });
    clearTokens();
  },

  /** §1.5 */
  async getAiQuota(): Promise<AIQuota> {
    const { data } = await apiClient.get<AIQuota>("/auth/ai-quota/");
    return data;
  },

  /** §1.6 (public) */
  async getPlans(): Promise<SubscriptionPlan[]> {
    const { data } = await apiClient.get<SubscriptionPlan[]>("/auth/subscription/plans/", {
      skipAuth: true,
    } as RetryableRequestConfig);
    return data;
  },

  /** §1.7 */
  async listPurchases(): Promise<Purchase[]> {
    const { data } = await apiClient.get<Purchase[]>("/auth/subscription/purchases/");
    return data;
  },

  async createPurchase(plan_code: string): Promise<Purchase> {
    const { data } = await apiClient.post<Purchase>("/auth/subscription/purchases/", { plan_code });
    return data;
  },

  async cancelPurchase(id: number): Promise<Purchase> {
    const { data } = await apiClient.post<Purchase>(`/auth/subscription/purchases/${id}/cancel/`);
    return data;
  },

  /** super_admin only */
  async activatePurchase(id: number): Promise<Purchase> {
    const { data } = await apiClient.post<Purchase>(`/auth/subscription/purchases/${id}/activate/`);
    return data;
  },

  /** Legacy demo endpoint: grants Pro for free only when the backend runs with DEBUG=True (or for staff). Real upgrades use createPurchase(). */
  async upgradeSubscription(
    subscription_tier: SubscriptionTier = "SUBSCRIPTION"
  ): Promise<SubscriptionUpgradeResponse> {
    const { data } = await apiClient.post<SubscriptionUpgradeResponse>(
      "/auth/subscription/upgrade/",
      { subscription_tier }
    );
    return data;
  },
};

export interface UniversityListParams {
  country?: string;
  csc_eligible?: boolean;
  search?: string;
  max_tuition?: number;
  ordering?: string;
  page?: number;
}

export const universitiesApi = {
  async list(params: UniversityListParams = {}): Promise<PaginatedResponse<University>> {
    const { data } = await apiClient.get<PaginatedResponse<University>>("/universities/", {
      params: {
        ...(params.country && params.country !== "ALL" ? { country: params.country } : {}),
        ...(params.csc_eligible !== undefined ? { csc_eligible: params.csc_eligible } : {}),
        ...(params.search ? { search: params.search } : {}),
        ...(params.max_tuition ? { max_tuition: params.max_tuition } : {}),
        ...(params.ordering ? { ordering: params.ordering } : {}),
        ...(params.page ? { page: params.page } : {}),
      },
      skipAuth: true,
    } as RetryableRequestConfig);
    return data;
  },

  async get(id: number): Promise<University> {
    const { data } = await apiClient.get<University>(`/universities/${id}/`, {
      skipAuth: true,
    } as RetryableRequestConfig);
    return data;
  },

  async match(params: { country?: string; limit?: number } = {}): Promise<UniversityMatchResponse> {
    const { data } = await apiClient.get<UniversityMatchResponse>("/universities/match/", {
      params: {
        ...(params.country && params.country !== "ALL" ? { country: params.country } : {}),
        ...(params.limit ? { limit: params.limit } : {}),
      },
    });
    return data;
  },

  async getAiStrategy(payload: AIStrategyRequest): Promise<AIStrategyResponse> {
    const { data } = await apiClient.post<AIStrategyResponse>(
      "/universities/ai-strategy/",
      payload
    );
    return data;
  },

  async discover(payload: {
    interests?: string[];
    goal?: string;
    budget_level?: string;
    country_preference?: string;
    study_plan?: string;
    gpa?: number | null;
    ielts?: number | null;
  }): Promise<UniversityDiscoveryResult> {
    const { data } = await apiClient.post<UniversityDiscoveryResult>("/universities/discover/", payload);
    return data;
  },

  async convertGpa(scale: string, value: number): Promise<GpaConvertResponse> {
    const { data } = await apiClient.post<GpaConvertResponse>("/universities/gpa-convert/", { scale, value });
    return data;
  },

  async openDays(): Promise<VirtualOpenDayItem[]> {
    const { data } = await apiClient.get<VirtualOpenDayItem[] | PaginatedResponse<VirtualOpenDayItem>>(
      "/universities/open-days/"
    );
    return Array.isArray(data) ? data : data.results ?? [];
  },

  async toggleOpenDayRegistration(
    dayId: number,
    register: boolean
  ): Promise<{ registered: boolean; participants_count?: number }> {
    if (register) {
      const { data } = await apiClient.post<{ registered: boolean; participants_count?: number }>(
        `/universities/open-days/${dayId}/register/`
      );
      return data;
    }
    const { data } = await apiClient.delete<{ registered: boolean; participants_count?: number }>(
      `/universities/open-days/${dayId}/register/`
    );
    return data;
  },
};

export const diagnosticsApi = {
  async listTests(category?: string): Promise<DiagnosticTestListItem[]> {
    const { data } = await apiClient.get<
      PaginatedResponse<DiagnosticTestListItem> | DiagnosticTestListItem[]
    >("/diagnostics/tests/", {
      params: category && category !== "ALL" ? { category } : undefined,
    });
    return Array.isArray(data) ? data : data.results;
  },

  async getTest(id: number): Promise<DiagnosticTestDetail> {
    const { data } = await apiClient.get<DiagnosticTestDetail>(`/diagnostics/tests/${id}/`);
    return data;
  },

  async submitTest(
    id: number,
    answers: Record<string, string>,
    aborted = false
  ): Promise<DiagnosticSubmitResponse> {
    const { data } = await apiClient.post<DiagnosticSubmitResponse>(
      `/diagnostics/tests/${id}/submit/`,
      { answers, aborted }
    );
    return data;
  },

  abortTestBeacon(testId: number): void {
    if (typeof window === "undefined") return;
    const token = getAccessToken();
    fetch(`${API_BASE_URL}/diagnostics/tests/${testId}/submit/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ answers: {}, aborted: true }),
      keepalive: true,
    })
      .then((res) => {
        if (res.status === 401 && getRefreshToken()) {
          return apiClient.post(`/diagnostics/tests/${testId}/submit/`, { answers: {}, aborted: true });
        }
        return undefined;
      })
      .catch(() => {});
  },

  async markTopicRead(attemptId: number, topicId: number): Promise<DiagnosticAttempt> {
    const { data } = await apiClient.post<DiagnosticAttempt>(
      `/diagnostics/attempts/${attemptId}/read-topic/`,
      { topic_id: topicId }
    );
    return data;
  },

  async submitCheckpoint(
    attemptId: number,
    answers: Record<string, number>
  ): Promise<CheckpointSubmitResponse> {
    const { data } = await apiClient.post<CheckpointSubmitResponse>(
      `/diagnostics/attempts/${attemptId}/checkpoint/`,
      { answers }
    );
    return data;
  },

  async listAttempts(): Promise<DiagnosticAttempt[]> {
    const { data } = await apiClient.get<
      PaginatedResponse<DiagnosticAttempt> | DiagnosticAttempt[]
    >("/diagnostics/attempts/");
    return Array.isArray(data) ? data : data.results;
  },

  async aiGenerate(): Promise<DiagnosticTestDetail> {
    const { data } = await apiClient.post<DiagnosticTestDetail>("/diagnostics/ai-generate/");
    return data;
  },
};

export const preparationApi = {
  async getTracks(): Promise<PrepTracksResponse> {
    const { data } = await apiClient.get<PrepTracksResponse>("/preparation/tracks/");
    return data;
  },

  async updateModuleProgress(
    moduleId: number,
    status: ModuleStatus,
    notes = ""
  ): Promise<ModuleProgressResponse> {
    const { data } = await apiClient.post<ModuleProgressResponse>(
      `/preparation/modules/${moduleId}/progress/`,
      { status, notes }
    );
    return data;
  },

  async listEssays(): Promise<EssayReview[]> {
    const { data } = await apiClient.get<PaginatedResponse<EssayReview> | EssayReview[]>(
      "/preparation/essays/"
    );
    return Array.isArray(data) ? data : data.results;
  },

  async submitEssay(payload: EssayReviewCreatePayload): Promise<EssayReview> {
    const { data } = await apiClient.post<EssayReview>("/preparation/essays/", payload);
    return data;
  },

  async deleteEssay(id: number): Promise<void> {
    await apiClient.delete(`/preparation/essays/${id}/`);
  },

  async reviseEssay(id: number, content: string, title?: string): Promise<EssayReview> {
    const { data } = await apiClient.post<EssayReview>(`/preparation/essays/${id}/revise/`, {
      content,
      ...(title ? { title } : {}),
    });
    return data;
  },

  async getMentorMessages(): Promise<MentorChatMessage[]> {
    const { data } = await apiClient.get<MentorChatMessage[]>("/preparation/mentor/");
    return data;
  },

  async sendMentorMessage(
    message: string,
    university?: number | null
  ): Promise<MentorChatSendResponse> {
    const { data } = await apiClient.post<MentorChatSendResponse>("/preparation/mentor/", {
      message,
      university: university ?? null,
    });
    return data;
  },
};

export const speakingApi = {
  async listSessions(): Promise<SpeakingSession[]> {
    const { data } = await apiClient.get<
      PaginatedResponse<SpeakingSession> | SpeakingSession[]
    >("/preparation/speaking/sessions/");
    return Array.isArray(data) ? data : data.results;
  },

  async startSession(
    language: string,
    scenario: string,
    mode: "CONVERSATION" | "INTERVIEW" = "CONVERSATION",
    target_university?: number | null
  ): Promise<SpeakingSession> {
    const { data } = await apiClient.post<SpeakingSession>("/preparation/speaking/start/", {
      language,
      scenario,
      mode,
      ...(target_university ? { target_university } : {}),
    });
    return data;
  },

  async sendMessage(session_id: number, text: string): Promise<SpeakingMessageSendResponse> {
    const { data } = await apiClient.post<SpeakingMessageSendResponse>(
      "/preparation/speaking/message/",
      { session_id, text }
    );
    return data;
  },
};

export const documentsApi = {
  async list(): Promise<AdmissionDocument[]> {
    const { data } = await apiClient.get<
      PaginatedResponse<AdmissionDocument> | AdmissionDocument[]
    >("/preparation/documents/");
    return Array.isArray(data) ? data : data.results;
  },

  async create(payload: {
    title: string;
    category: DocumentCategory;
    priority: DocumentPriority;
    due_label?: string;
    notes?: string;
  }): Promise<AdmissionDocument> {
    const { data } = await apiClient.post<AdmissionDocument>("/preparation/documents/", payload);
    return data;
  },

  async update(
    id: number,
    payload: Partial<{
      title: string;
      category: DocumentCategory;
      status: DocumentStatus;
      due_label: string;
      notes: string;
      priority: DocumentPriority;
    }>
  ): Promise<AdmissionDocument> {
    const { data } = await apiClient.patch<AdmissionDocument>(
      `/preparation/documents/${id}/`,
      payload
    );
    return data;
  },

  async remove(id: number): Promise<void> {
    await apiClient.delete(`/preparation/documents/${id}/`);
  },

  async resetTemplate(): Promise<AdmissionDocument[]> {
    const { data } = await apiClient.post<AdmissionDocument[]>(
      "/preparation/documents/reset-template/"
    );
    return data;
  },

  async getOverview(): Promise<PreparationOverview> {
    const { data } = await apiClient.get<PreparationOverview>("/preparation/overview/");
    return data;
  },

  async uploadVersion(
    docId: number,
    file: File,
    textHint = ""
  ): Promise<{ version: DocumentVersionItem; scan: { extracted_fields: Record<string, unknown>; warnings: string[] } }> {
    const fd = new FormData();
    fd.append("file", file);
    if (textHint) fd.append("text_hint", textHint);
    const { data } = await apiClient.post(`/preparation/documents/${docId}/upload-version/`, fd, MP);
    return data;
  },

  async scanDocument(
    docId: number,
    textHint = ""
  ): Promise<{ version: DocumentVersionItem; scan: { extracted_fields: Record<string, unknown>; warnings: string[] } }> {
    const { data } = await apiClient.post(`/preparation/documents/${docId}/scan/`, { text_hint: textHint });
    return data;
  },

  async applyScanToProfile(docId: number, fields: Record<string, unknown>) {
    const { data } = await apiClient.post(`/preparation/documents/${docId}/apply-scan/`, { fields });
    return data;
  },
};

export const copilotApi = {
  async ask(message: string, university?: number | null, mode: "copilot" | "support" = "copilot"): Promise<CopilotResponse> {
    const { data } = await apiClient.post<CopilotResponse>("/preparation/copilot/", {
      message,
      university: university ?? null,
      mode,
    });
    return data;
  },
  async execute(action_type: string, payload: Record<string, unknown>) {
    const { data } = await apiClient.post("/preparation/copilot/execute/", { action_type, payload });
    return data;
  },
  async studyPlanner(hours_per_week = 8) {
    const { data } = await apiClient.post("/preparation/study-planner/", { hours_per_week });
    return data;
  },
  async progressReport() {
    const { data } = await apiClient.get("/preparation/progress-report/");
    return data;
  },
  async knowledgeSearch(q: string, country = "") {
    const { data } = await apiClient.get("/preparation/knowledge/search/", {
      params: cleanParams({ q, country }),
    });
    return data;
  },
  async translateDraft(text: string, target_language = "English") {
    const { data } = await apiClient.post("/preparation/translate-draft/", { text, target_language });
    return data;
  },
};

export const admissionsApi = {
  async readiness(): Promise<ReadinessAnalysis> {
    const { data } = await apiClient.get<ReadinessAnalysis>("/admissions/readiness/");
    return data;
  },
  async scholarships(params: { country?: string; coverage?: string; search?: string } = {}): Promise<{ results: ScholarshipMatchRow[] }> {
    const { data } = await apiClient.get("/admissions/scholarships/", {
      params: { personalized: 1, ...cleanParams(params as Record<string, unknown>) },
    });
    return data;
  },
  async trackScholarship(scholarship: number, status = "SAVED", notes = "") {
    const { data } = await apiClient.post("/admissions/scholarship-tracker/", { scholarship, status, notes });
    return data;
  },
  async updateTrackedScholarship(id: number, payload: { status?: string; notes?: string }) {
    const { data } = await apiClient.patch(`/admissions/scholarship-tracker/${id}/`, payload);
    return data;
  },
  async listApplications(): Promise<UniversityApplicationItem[]> {
    const { data } = await apiClient.get<UniversityApplicationItem[]>("/admissions/applications/");
    return data;
  },
  async createApplication(payload: { university: number; program_name?: string; intake?: string; status?: string }) {
    const { data } = await apiClient.post<UniversityApplicationItem>("/admissions/applications/", payload);
    return data;
  },
  async updateApplication(id: number, payload: Partial<UniversityApplicationItem> & { status_note?: string }) {
    const { data } = await apiClient.patch<UniversityApplicationItem>(`/admissions/applications/${id}/`, payload);
    return data;
  },
  async deleteApplication(id: number): Promise<void> {
    await apiClient.delete(`/admissions/applications/${id}/`);
  },
  async listRoadmaps(): Promise<AdmissionRoadmapItem[]> {
    const { data } = await apiClient.get<AdmissionRoadmapItem[]>("/admissions/roadmaps/");
    return data;
  },
  async generateRoadmap(horizon_months = 6, university_id?: number | null): Promise<AdmissionRoadmapItem> {
    const { data } = await apiClient.post<AdmissionRoadmapItem>("/admissions/roadmaps/generate/", {
      horizon_months,
      ...(university_id ? { university_id } : {}),
    });
    return data;
  },
  async updateTask(id: number, payload: Partial<RoadmapTaskItem>): Promise<RoadmapTaskItem> {
    const { data } = await apiClient.patch<RoadmapTaskItem>(`/admissions/roadmaps/tasks/${id}/`, payload);
    return data;
  },
  async listCalendar(sync = false): Promise<CalendarEventItem[]> {
    const { data } = await apiClient.get<CalendarEventItem[]>("/admissions/calendar/", {
      params: sync ? { sync: 1 } : undefined,
    });
    return data;
  },
  async createCalendarEvent(payload: { title: string; event_type: string; start_at: string; notes?: string }) {
    const { data } = await apiClient.post<CalendarEventItem>("/admissions/calendar/", payload);
    return data;
  },
  async syncCalendar(): Promise<CalendarEventItem[]> {
    const { data } = await apiClient.post<CalendarEventItem[]>("/admissions/calendar/sync/");
    return data;
  },
  async listFinancialPlans(): Promise<FinancialPlanItem[]> {
    const { data } = await apiClient.get<FinancialPlanItem[]>("/admissions/financial-plans/");
    return data;
  },
  async createFinancialPlan(payload: Partial<FinancialPlanItem>): Promise<FinancialPlanItem> {
    const { data } = await apiClient.post<FinancialPlanItem>("/admissions/financial-plans/", payload);
    return data;
  },
  async deleteFinancialPlan(id: number): Promise<void> {
    await apiClient.delete(`/admissions/financial-plans/${id}/`);
  },
  async visaChecklist(country?: string): Promise<{ country: string; items: VisaChecklistItem[] }> {
    const { data } = await apiClient.get("/admissions/visa-checklist/", { params: cleanParams({ country }) });
    return data;
  },
  async toggleVisaItem(id: number, is_completed: boolean): Promise<VisaChecklistItem> {
    const { data } = await apiClient.patch<VisaChecklistItem>(`/admissions/visa-checklist/${id}/`, { is_completed });
    return data;
  },
};

export const assessmentsApi = {
  async listExams(exam_type = "ALL"): Promise<{ exams: ExamMockListItem[]; attempts: ExamAttemptItem[] }> {
    const { data } = await apiClient.get("/assessments/exams/", {
      params: exam_type && exam_type !== "ALL" ? { exam_type } : undefined,
    });
    return data;
  },
  async getExam(id: number): Promise<ExamMockListItem & { questions: ExamQuestionItem[] }> {
    const { data } = await apiClient.get(`/assessments/exams/${id}/`);
    return data;
  },
  async submitExam(id: number, answers: Record<string, string>, time_spent_seconds: number) {
    const { data } = await apiClient.post(`/assessments/exams/${id}/submit/`, { answers, time_spent_seconds });
    return data;
  },
  async skills(): Promise<SkillMasteryItem[]> {
    const { data } = await apiClient.get<SkillMasteryItem[]>("/assessments/skills/");
    return data;
  },
  async mistakes(): Promise<MistakeRecordItem[]> {
    const { data } = await apiClient.get<MistakeRecordItem[]>("/assessments/mistakes/");
    return data;
  },
  async resolveMistake(id: number, mastered = true): Promise<MistakeRecordItem> {
    const { data } = await apiClient.post<MistakeRecordItem>(`/assessments/mistakes/${id}/resolve/`, { mastered });
    return data;
  },
  async flashcards(): Promise<FlashcardItem[]> {
    const { data } = await apiClient.get<FlashcardItem[]>("/assessments/flashcards/");
    return data;
  },
  async generateFlashcards(topic: string, count = 3): Promise<FlashcardItem[]> {
    const { data } = await apiClient.post<FlashcardItem[]>("/assessments/flashcards/generate/", { topic, count });
    return data;
  },
  async reviewFlashcard(id: number, quality: number): Promise<FlashcardItem> {
    const { data } = await apiClient.post<FlashcardItem>(`/assessments/flashcards/${id}/review/`, { quality });
    return data;
  },
  async portfolio(): Promise<{ settings: { headline: string; summary: string; public_slug: string; is_public: boolean }; items: PortfolioItemRow[] }> {
    const { data } = await apiClient.get("/assessments/portfolio/");
    return data;
  },
  async addPortfolioItem(payload: Partial<PortfolioItemRow>): Promise<PortfolioItemRow> {
    const { data } = await apiClient.post<PortfolioItemRow>("/assessments/portfolio/", payload);
    return data;
  },
  async deletePortfolioItem(id: number): Promise<void> {
    await apiClient.delete(`/assessments/portfolio/${id}/`);
  },
  async updatePortfolioSettings(payload: { headline?: string; summary?: string; public_slug?: string; is_public?: boolean }) {
    const { data } = await apiClient.patch("/assessments/portfolio/settings/", payload);
    return data;
  },
  async portfolioCv(): Promise<{ markdown_cv: string; public_slug: string; is_public: boolean }> {
    const { data } = await apiClient.get("/assessments/portfolio/cv/");
    return data;
  },
};

export const mentorshipApi = {
  async mentors(params: { country?: string; search?: string } = {}): Promise<HumanMentorItem[]> {
    const { data } = await apiClient.get<HumanMentorItem[]>("/mentorship/mentors/", {
      params: cleanParams(params as Record<string, unknown>),
    });
    return data;
  },
  async bookings(): Promise<MentorBookingItem[]> {
    const { data } = await apiClient.get<MentorBookingItem[]>("/mentorship/bookings/");
    return data;
  },
  async book(payload: { mentor: number; topic: string; scheduled_slot: string; student_note?: string }): Promise<MentorBookingItem> {
    const { data } = await apiClient.post<MentorBookingItem>("/mentorship/bookings/", payload);
    return data;
  },
  async reportSafety(payload: { mentor: number; booking?: number; reason: string; details: string }) {
    const { data } = await apiClient.post("/mentorship/safety-reports/", payload);
    return data;
  },
  async guardianLinks(): Promise<GuardianLinkItem[]> {
    const { data } = await apiClient.get<GuardianLinkItem[]>("/mentorship/guardian-links/");
    return data;
  },
  async addGuardianLink(payload: { guardian_email: string; guardian_name?: string; share_roadmap?: boolean; share_exams?: boolean; share_documents?: boolean; share_financial?: boolean }): Promise<GuardianLinkItem> {
    const { data } = await apiClient.post<GuardianLinkItem>("/mentorship/guardian-links/", payload);
    return data;
  },
  async updateGuardianLink(id: number, payload: Partial<GuardianLinkItem>): Promise<GuardianLinkItem> {
    const { data } = await apiClient.patch<GuardianLinkItem>(`/mentorship/guardian-links/${id}/`, payload);
    return data;
  },
  async deleteGuardianLink(id: number): Promise<void> {
    await apiClient.delete(`/mentorship/guardian-links/${id}/`);
  },
  async parentSnapshot(code: string) {
    const { data } = await apiClient.get("/mentorship/parent-view/", {
      params: { code },
      skipAuth: true,
    } as RetryableRequestConfig);
    return data;
  },
};

/* =====================================================================
   Gamification (§2)
   ===================================================================== */
export const gamificationApi = {
  async summary(): Promise<GamificationSummary> {
    const { data } = await apiClient.get<GamificationSummary>("/gamification/summary/");
    return data;
  },

  async streak(days = 7): Promise<StreakDetail> {
    const { data } = await apiClient.get<StreakDetail>("/gamification/streak/", { params: { days } });
    return data;
  },

  async setDailyGoal(daily_goal: number): Promise<DailyGoalResponse> {
    const { data } = await apiClient.post<DailyGoalResponse>("/gamification/daily-goal/", { daily_goal });
    return data;
  },

  async xpHistory(page = 1): Promise<PaginatedResponse<XpEvent>> {
    const { data } = await apiClient.get<PaginatedResponse<XpEvent>>("/gamification/xp/history/", {
      params: { page },
    });
    return data;
  },

  async quests(): Promise<QuestsResponse> {
    const { data } = await apiClient.get<QuestsResponse>("/gamification/quests/");
    return data;
  },

  async claimQuest(id: number): Promise<QuestClaimResponse> {
    const { data } = await apiClient.post<QuestClaimResponse>(`/gamification/quests/${id}/claim/`);
    return data;
  },

  async achievements(): Promise<AchievementsResponse> {
    const { data } = await apiClient.get<AchievementsResponse>("/gamification/achievements/");
    return data;
  },

  async league(): Promise<LeagueResponse> {
    const { data } = await apiClient.get<LeagueResponse>("/gamification/league/");
    return data;
  },

  async shop(): Promise<ShopResponse> {
    const { data } = await apiClient.get<ShopResponse>("/gamification/shop/");
    return data;
  },

  async purchase(item_code: string): Promise<ShopPurchaseResponse> {
    const { data } = await apiClient.post<ShopPurchaseResponse>("/gamification/shop/purchase/", { item_code });
    return data;
  },

  async equipFrame(item_code: string | null): Promise<EquipFrameResponse> {
    const { data } = await apiClient.post<EquipFrameResponse>("/gamification/shop/equip-frame/", { item_code });
    return data;
  },

  async notifications(params: { unread?: boolean; page?: number } = {}): Promise<NotificationsPage> {
    const { data } = await apiClient.get<NotificationsPage>("/gamification/notifications/", {
      params: {
        ...(params.unread ? { unread: "true" } : {}),
        ...(params.page ? { page: params.page } : {}),
      },
    });
    return data;
  },

  async readNotification(id: number): Promise<NotificationReadResponse> {
    const { data } = await apiClient.post<NotificationReadResponse>(`/gamification/notifications/${id}/read/`);
    return data;
  },

  async readAllNotifications(): Promise<NotificationsReadAllResponse> {
    const { data } = await apiClient.post<NotificationsReadAllResponse>("/gamification/notifications/read-all/");
    return data;
  },

  async activateRestMode(days = 2): Promise<{ rest_mode_until: string | null; current_streak: number }> {
    const { data } = await apiClient.post<{ rest_mode_until: string | null; current_streak: number }>(
      "/gamification/rest-mode/",
      { days }
    );
    return data;
  },
};

export type { AppNotification };

/* =====================================================================
   Community (§3)
   ===================================================================== */
function cleanParams(params: object): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "" || v === false) continue;
    out[k] = v as string | number | boolean;
  }
  return out;
}

export const communityApi = {
  async listPosts(params: PostListParams = {}): Promise<PaginatedResponse<Post>> {
    const authed = Boolean(getAccessToken());
    const { data } = await apiClient.get<PaginatedResponse<Post>>("/community/posts/", {
      params: cleanParams(params),
      skipAuth: !authed,
    } as RetryableRequestConfig);
    return data;
  },

  async getPost(id: number): Promise<Post> {
    const { data } = await apiClient.get<Post>(`/community/posts/${id}/`);
    return data;
  },

  async createPost(payload: PostPayload): Promise<Post> {
    const { data } = await apiClient.post<Post>("/community/posts/", payload);
    return data;
  },

  async updatePost(id: number, payload: Partial<PostPayload>): Promise<Post> {
    const { data } = await apiClient.patch<Post>(`/community/posts/${id}/`, payload);
    return data;
  },

  async deletePost(id: number): Promise<void> {
    await apiClient.delete(`/community/posts/${id}/`);
  },

  async upvote(id: number, on: boolean): Promise<UpvoteResponse> {
    const { data } = on
      ? await apiClient.post<UpvoteResponse>(`/community/posts/${id}/upvote/`)
      : await apiClient.delete<UpvoteResponse>(`/community/posts/${id}/upvote/`);
    return data;
  },

  async save(id: number, on: boolean): Promise<SaveResponse> {
    const { data } = on
      ? await apiClient.post<SaveResponse>(`/community/posts/${id}/save/`)
      : await apiClient.delete<SaveResponse>(`/community/posts/${id}/save/`);
    return data;
  },

  async saved(page = 1): Promise<PaginatedResponse<Post>> {
    const { data } = await apiClient.get<PaginatedResponse<Post>>("/community/saved/", { params: { page } });
    return data;
  },

  async report(id: number, reason: ReportReason, details = ""): Promise<ReportCreateResponse> {
    const { data } = await apiClient.post<ReportCreateResponse>(`/community/posts/${id}/report/`, {
      reason,
      details,
    });
    return data;
  },

  async comments(postId: number, page = 1): Promise<PaginatedResponse<Comment>> {
    const { data } = await apiClient.get<PaginatedResponse<Comment>>(`/community/posts/${postId}/comments/`, {
      params: { page },
    });
    return data;
  },

  async addComment(postId: number, body: string, parent?: number | null): Promise<Comment> {
    const { data } = await apiClient.post<Comment>(`/community/posts/${postId}/comments/`, {
      body,
      ...(parent ? { parent } : {}),
    });
    return data;
  },

  async deleteComment(commentId: number): Promise<void> {
    await apiClient.delete(`/community/comments/${commentId}/`);
  },

  async tags(): Promise<Tag[]> {
    const { data } = await apiClient.get<Tag[]>("/community/tags/", { skipAuth: true } as RetryableRequestConfig);
    return data;
  },

  async verification(): Promise<VerificationState> {
    const { data } = await apiClient.get<VerificationState>("/community/verification/");
    return data;
  },

  async requestVerification(payload: VerificationPayload): Promise<VerificationRequest> {
    const { data } = await apiClient.post<VerificationRequest>("/community/verification/", payload);
    return data;
  },

  /* ----- moderation (moderator / super_admin) ----- */
  async modPosts(status: PostStatus = "pending", page = 1): Promise<PaginatedResponse<Post>> {
    const { data } = await apiClient.get<PaginatedResponse<Post>>("/community/moderation/posts/", {
      params: { status, page },
    });
    return data;
  },

  async approvePost(id: number): Promise<Post> {
    const { data } = await apiClient.post<Post>(`/community/moderation/posts/${id}/approve/`);
    return data;
  },

  async rejectPost(id: number, reason: string): Promise<Post> {
    const { data } = await apiClient.post<Post>(`/community/moderation/posts/${id}/reject/`, { reason });
    return data;
  },

  async modReports(resolved = false, page = 1): Promise<PaginatedResponse<ModerationReport>> {
    const { data } = await apiClient.get<PaginatedResponse<ModerationReport>>("/community/moderation/reports/", {
      params: { resolved, page },
    });
    return data;
  },

  async resolveReport(id: number): Promise<ModerationReport> {
    const { data } = await apiClient.post<ModerationReport>(`/community/moderation/reports/${id}/resolve/`);
    return data;
  },

  async modVerifications(status: VerificationStatus = "pending", page = 1): Promise<PaginatedResponse<VerificationRequest>> {
    const { data } = await apiClient.get<PaginatedResponse<VerificationRequest>>(
      "/community/moderation/verifications/",
      { params: { status, page } }
    );
    return data;
  },

  async approveVerification(id: number, note = ""): Promise<VerificationRequest> {
    const { data } = await apiClient.post<VerificationRequest>(
      `/community/moderation/verifications/${id}/approve/`,
      { note }
    );
    return data;
  },

  async rejectVerification(id: number, note: string): Promise<VerificationRequest> {
    const { data } = await apiClient.post<VerificationRequest>(
      `/community/moderation/verifications/${id}/reject/`,
      { note }
    );
    return data;
  },
};

/* =====================================================================
   Library (§4)
   ===================================================================== */
export const libraryApi = {
  async meta(): Promise<LibraryMeta> {
    const { data } = await apiClient.get<LibraryMeta>("/library/meta/");
    return data;
  },

  async books(params: BookListParams = {}): Promise<PaginatedResponse<Book>> {
    const { data } = await apiClient.get<PaginatedResponse<Book>>("/library/books/", {
      params: cleanParams(params),
    });
    return data;
  },

  async book(id: number): Promise<Book> {
    const { data } = await apiClient.get<Book>(`/library/books/${id}/`);
    return data;
  },

  async bookmark(id: number, on: boolean): Promise<BookmarkResponse> {
    const { data } = on
      ? await apiClient.post<BookmarkResponse>(`/library/books/${id}/bookmark/`)
      : await apiClient.delete<BookmarkResponse>(`/library/books/${id}/bookmark/`);
    return data;
  },

  async setProgress(
    id: number,
    payload: { progress_percent?: number; current_page?: number }
  ): Promise<BookProgress> {
    const { data } = await apiClient.post<BookProgress>(`/library/books/${id}/progress/`, payload);
    return data;
  },

  async myProgress(): Promise<BookProgress[]> {
    const { data } = await apiClient.get<BookProgress[]>("/library/my-progress/");
    return data;
  },
};

/* =====================================================================
   Round 2 — profile media, public profiles, targets, admin
   ===================================================================== */

const MP = { headers: { "Content-Type": "multipart/form-data" } };

function multipart(field: string, file: Blob, filename = "upload.png"): FormData {
  const fd = new FormData();
  fd.append(field, file, filename);
  return fd;
}

export const profileApi = {
  async me(): Promise<MeResponse> {
    const { data } = await apiClient.get<MeResponse>("/auth/me/");
    return data;
  },
  async update(payload: ProfileUpdatePayload): Promise<ApplicantProfile> {
    const { data } = await apiClient.patch<ApplicantProfile>("/auth/profile/", payload);
    return data;
  },
  async uploadAvatar(file: Blob, filename?: string): Promise<{ avatar_url: string; profile: ApplicantProfile }> {
    const { data } = await apiClient.post("/auth/profile/avatar/", multipart("avatar", file, filename), MP);
    return data;
  },
  async deleteAvatar(): Promise<{ avatar_url: null; profile: ApplicantProfile }> {
    const { data } = await apiClient.delete("/auth/profile/avatar/");
    return data;
  },
  async uploadBanner(file: Blob, filename?: string): Promise<{ banner_url: string; profile: ApplicantProfile }> {
    const { data } = await apiClient.post("/auth/profile/banner/", multipart("banner", file, filename), MP);
    return data;
  },
  async deleteBanner(): Promise<{ banner_url: null; profile: ApplicantProfile }> {
    const { data } = await apiClient.delete("/auth/profile/banner/");
    return data;
  },
  async publicProfile(handle: string): Promise<PublicProfile> {
    const { data } = await apiClient.get<PublicProfile>(`/users/${encodeURIComponent(handle)}/`);
    return data;
  },
};

export const targetsApi = {
  async get(universityId?: number | null): Promise<TargetsResponse> {
    const { data } = await apiClient.get<TargetsResponse>("/universities/targets/", {
      params: universityId ? { university_id: universityId } : {},
    });
    return data;
  },
  /** Whole catalogue (small: tens of rows) for pickers. */
  async catalogue(): Promise<University[]> {
    const out: University[] = [];
    let page = 1;
    for (;;) {
      const res = await universitiesApi.list({ page });
      out.push(...res.results);
      if (!res.next || page > 20) break;
      page += 1;
    }
    return out;
  },
};

export type UniversityPayload = Partial<Omit<University, "id" | "logo_url" | "flag">>;
export type BookPayload = Partial<
  Pick<
    Book,
    | "title"
    | "author"
    | "description"
    | "subject"
    | "level"
    | "language"
    | "resource_type"
    | "cover_url"
    | "external_url"
    | "pages"
    | "is_published"
    | "is_premium"
  >
>;

export const adminApi = {
  async overview(): Promise<AdminOverview> {
    const { data } = await apiClient.get<AdminOverview>("/admin/overview/");
    return data;
  },
  async users(params: AdminUserListParams = {}): Promise<PaginatedResponse<AdminUser>> {
    const { data } = await apiClient.get<PaginatedResponse<AdminUser>>("/admin/users/", {
      params: cleanParams(params as Record<string, unknown>),
    });
    return data;
  },
  async updateUser(
    id: number,
    payload: Partial<Pick<AdminUser, "role" | "is_active" | "is_verified_student">>
  ): Promise<AdminUser> {
    const { data } = await apiClient.patch<AdminUser>(`/admin/users/${id}/`, payload);
    return data;
  },
  async grantPro(id: number, months: number | null, note = ""): Promise<AdminUser> {
    const { data } = await apiClient.post<AdminUser>(`/admin/users/${id}/grant-pro/`, { months, note });
    return data;
  },
  async revokePro(id: number): Promise<AdminUser> {
    const { data } = await apiClient.post<AdminUser>(`/admin/users/${id}/revoke-pro/`);
    return data;
  },
  async purchases(
    params: { status?: string; search?: string; page?: number; page_size?: number } = {}
  ): Promise<PaginatedResponse<AdminPurchase>> {
    const { data } = await apiClient.get<PaginatedResponse<AdminPurchase>>("/admin/subscriptions/purchases/", {
      params: cleanParams(params as Record<string, unknown>),
    });
    return data;
  },
  async activatePurchase(id: number): Promise<AdminPurchase> {
    const { data } = await apiClient.post<AdminPurchase>(`/admin/subscriptions/purchases/${id}/activate/`);
    return data;
  },
  async rejectPurchase(id: number, reason = ""): Promise<AdminPurchase> {
    const { data } = await apiClient.post<AdminPurchase>(`/admin/subscriptions/purchases/${id}/reject/`, { reason });
    return data;
  },
  async auditLog(
    params: { action?: string; actor?: number; target_type?: string; page?: number; page_size?: number } = {}
  ): Promise<PaginatedResponse<AuditEntry>> {
    const { data } = await apiClient.get<PaginatedResponse<AuditEntry>>("/admin/audit-log/", {
      params: cleanParams(params as Record<string, unknown>),
    });
    return data;
  },
  /* universities (content_manager) */
  async createUniversity(payload: UniversityPayload): Promise<University> {
    const { data } = await apiClient.post<University>("/universities/", payload);
    return data;
  },
  async updateUniversity(id: number, payload: UniversityPayload): Promise<University> {
    const { data } = await apiClient.patch<University>(`/universities/${id}/`, payload);
    return data;
  },
  async deleteUniversity(id: number): Promise<void> {
    await apiClient.delete(`/universities/${id}/`);
  },
  async uploadUniversityLogo(id: number, file: Blob, filename?: string): Promise<University> {
    const { data } = await apiClient.post<University>(`/universities/${id}/logo/`, multipart("logo", file, filename), MP);
    return data;
  },
  async deleteUniversityLogo(id: number): Promise<University> {
    const { data } = await apiClient.delete<University>(`/universities/${id}/logo/`);
    return data;
  },
  /* books (content_manager) */
  async books(params: { search?: string; page?: number } = {}): Promise<PaginatedResponse<Book>> {
    const { data } = await apiClient.get<PaginatedResponse<Book>>("/library/books/", {
      params: cleanParams(params as Record<string, unknown>),
    });
    return data;
  },
  async createBook(payload: BookPayload): Promise<Book> {
    const { data } = await apiClient.post<Book>("/library/books/", payload);
    return data;
  },
  async updateBook(id: number, payload: BookPayload): Promise<Book> {
    const { data } = await apiClient.patch<Book>(`/library/books/${id}/`, payload);
    return data;
  },
  async deleteBook(id: number): Promise<void> {
    await apiClient.delete(`/library/books/${id}/`);
  },
  async uploadBookCover(id: number, file: Blob, filename?: string): Promise<Book> {
    const { data } = await apiClient.post<Book>(`/library/books/${id}/cover/`, multipart("cover", file, filename), MP);
    return data;
  },
  async deleteBookCover(id: number): Promise<Book> {
    const { data } = await apiClient.delete<Book>(`/library/books/${id}/cover/`);
    return data;
  },
  async analytics(): Promise<AdminAnalyticsData> {
    const { data } = await apiClient.get<AdminAnalyticsData>("/admin/analytics/");
    return data;
  },
};
