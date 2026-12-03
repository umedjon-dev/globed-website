export type TargetCountry = "USA" | "CHINA" | "UK" | "EUROPE" | "OTHER";
export type StudyPlan = "BACHELOR" | "MASTER" | "PHD";
export type SubscriptionTier = "FREEMIUM" | "SUBSCRIPTION";
export type Locale = "en" | "ru" | "tg";
export type UserRole = "student" | "moderator" | "content_manager" | "super_admin";

export interface UserSummary {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  role?: UserRole;
  email_verified?: boolean;
  is_verified_student?: boolean;
}

export interface TargetUniversityDetail {
  id: number;
  name: string;
  slug: string;
  country: TargetCountry;
  city: string;
  world_ranking: number | null;
  tuition_usd: number;
  min_gpa: string | number | null;
  sat_min: number | null;
  act_min: number | null;
  ielts_min: string | number | null;
  toefl_min: number | null;
  hsk_level_min: number | null;
  common_app_required: boolean;
  csc_eligible: boolean;
  study_plan_required: boolean;
  extracurricular_focus: string;
  application_deadline: string | null;
}

export interface ApplicantProfile {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  target_country: TargetCountry;
  study_plan: StudyPlan;
  desired_major: string;
  target_university: number | null;
  target_university_detail: TargetUniversityDetail | null;
  custom_target_university: string;
  budget_usd: number | null;
  gpa: string | number | null;
  sat_score: number | null;
  act_score: number | null;
  ielts_score: string | number | null;
  toefl_score: number | null;
  hsk_level: number | null;
  extracurriculars_summary: string;
  leadership_experience: boolean;
  research_interest: string;
  onboarding_completed: boolean;
  subscription_tier: SubscriptionTier;
  is_subscribed: boolean;
  subscription_updated_at: string | null;
  preferred_language: Locale;
  timezone: string;
  subscription_expires_at: string | null;
  role: UserRole;
  email_verified: boolean;
  is_verified_student: boolean;
  created_at: string;
  updated_at: string;
  /* ---- Round 2: rich profile ---- */
  handle?: string;
  display_name?: string;
  bio?: string;
  avatar_url?: string | null;
  banner_url?: string | null;
  school?: string;
  grade?: ProfileGrade;
  city?: string;
  country?: string;
  interests?: string[];
  links?: ProfileLinks;
  is_profile_public?: boolean;
  equipped_frame?: FrameRef | null;
  target_universities?: TargetUniversity[];
  target_universities_complete?: boolean;
  permissions?: Permission[];
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  first_name?: string;
  last_name?: string;
  username?: string;
}

export interface RegisterResponse {
  user: UserSummary;
  profile: ApplicantProfile;
  tokens: AuthTokens;
}

export interface OnboardingPayload {
  target_university_ids?: number[];
  target_country: TargetCountry;
  study_plan: StudyPlan;
  desired_major: string;
  target_university: number | null;
  custom_target_university: string;
  budget_usd: number | null;
  gpa: number | null;
  sat_score: number | null;
  act_score: number | null;
  ielts_score: number | null;
  toefl_score: number | null;
  hsk_level: number | null;
  extracurriculars_summary: string;
  leadership_experience: boolean;
  research_interest: string;
}

export interface OnboardingResponse {
  message: string;
  profile: ApplicantProfile;
}

export interface SubscriptionUpgradeResponse {
  message: string;
  unlocked_features: string[];
  profile: ApplicantProfile;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface University {
  id: number;
  name: string;
  slug: string;
  country: TargetCountry;
  city: string;
  world_ranking: number | null;
  tuition_usd: number;
  acceptance_rate: string | number | null;
  description: string;
  majors: string[];
  scholarships: string[];
  website_url: string;
  logo_url?: string | null;
  flag?: string;
  is_published?: boolean;
  min_gpa: string | number | null;
  sat_min: number | null;
  sat_max: number | null;
  act_min: number | null;
  ielts_min: string | number | null;
  toefl_min: number | null;
  hsk_level_min: number | null;
  common_app_required: boolean;
  csc_eligible: boolean;
  study_plan_required: boolean;
  recommendation_letters_count: number;
  extracurricular_focus: string;
  leadership_valued: boolean;
  application_deadline: string;
  extra_requirements: Record<string, unknown>;
}

export interface UniversityMatchItem {
  university: University;
  match_score: number;
  fit_category: string;
  matched_criteria: string[];
  gaps: string[];
  recommendation: string;
}

export interface UniversityMatchResponse {
  applicant_target_country: TargetCountry;
  applicant_budget_usd: number | null;
  results: UniversityMatchItem[];
}

export interface AIStrategyRequest {
  university_id?: number | null;
  university_name?: string;
  desired_major?: string;
}

export interface AIStrategyAxes {
  academics: number;
  language: number;
  extracurriculars: number;
  essays_strategy: number;
}

export interface PersonalizedRequirement {
  category: string;
  requirement: string;
  status: string;
  priority: string;
}

export interface RoadmapPhase {
  phase: string | number;
  title: string;
  timeframe: string;
  priority: string;
  tasks: string[];
}

export interface AIStrategyResponse {
  university_name: string;
  university_country: string;
  desired_major: string;
  admission_chance: number;
  fit_verdict: string;
  axes: AIStrategyAxes;
  personalized_requirements: PersonalizedRequirement[];
  roadmap: RoadmapPhase[];
  strengths: string[];
  weak_points: string[];
  next_best_action: string;
  ai_powered: boolean;
}

export type DiagnosticCategory =
  | "SAT_ACT"
  | "HSK"
  | "ENGLISH_ACADEMIC"
  | "HOLISTIC_READINESS";

export interface DiagnosticOption {
  key: string;
  text: string;
}

export interface DiagnosticQuestion {
  id: number;
  order: number;
  topic: string;
  prompt: string;
  options: DiagnosticOption[];
  weight: number;
}

export interface DiagnosticTestListItem {
  id: number;
  title: string;
  slug: string;
  category: DiagnosticCategory;
  target_country: string;
  description: string;
  duration_minutes: number;
  is_premium: boolean;
  is_locked: boolean;
  has_attempted?: boolean;
  user_attempt_id?: number | null;
  question_count: number;
}

export interface DiagnosticTestDetail extends DiagnosticTestListItem {
  questions: DiagnosticQuestion[];
}

export interface WeakAreaItem {
  topic: string;
  accuracy_percent: number;
  correct: number;
  total: number;
}

export interface StudyTopic {
  id: number;
  title: string;
  summary: string;
  content: string;
  key_takeaways: string[];
  is_read: boolean;
}

export interface CheckpointQuestion {
  id: number;
  prompt: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

export interface CheckpointQuestionResult {
  id: number;
  prompt: string;
  selected_index: number | null;
  correct_index: number;
  is_correct: boolean;
  explanation: string;
}

export interface CheckpointSubmitResponse {
  checkpoint_score: number;
  correct_count: number;
  total_questions: number;
  results: CheckpointQuestionResult[];
  attempt: DiagnosticAttempt;
  xp_awarded?: number;
}

export interface DiagnosticAttempt {
  id: number;
  test: number;
  test_title: string;
  test_category: DiagnosticCategory;
  score_percent: string | number;
  total_questions: number;
  correct_count: number;
  weak_areas: WeakAreaItem[];
  recommendations: string[];
  aborted_on_exit: boolean;
  study_topics: StudyTopic[];
  checkpoint_questions: CheckpointQuestion[];
  checkpoint_score: number | null;
  completed_at: string;
}

export interface QuestionReviewItem {
  question_id: number;
  topic: string;
  selected_option: string;
  correct_option: string;
  is_correct: boolean;
  explanation: string;
}

export interface DiagnosticSubmitResponse {
  attempt: DiagnosticAttempt;
  review: QuestionReviewItem[];
  xp_awarded?: number;
}

export type ModuleStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
export type ModuleType = "LESSON" | "PRACTICE" | "ESSAY_WORKSHOP" | "RESEARCH_PLAN";

export interface LessonQuizQuestion {
  prompt: string;
  options: string[];
  correct_index: number;
  explanation?: string;
}

export interface PrepModule {
  id: number;
  order: number;
  title: string;
  topic: string;
  module_type: ModuleType;
  content_summary: string;
  action_items: string[];
  quiz_questions?: LessonQuizQuestion[];
  estimated_minutes: number;
  user_status: ModuleStatus;
}

export interface PrepTrack {
  id: number;
  title: string;
  slug: string;
  target_country: string;
  focus_area: string;
  description: string;
  is_premium: boolean;
  modules: PrepModule[];
  is_recommended: boolean;
  is_locked: boolean;
  priority_module_ids: number[];
}

export interface PrepTracksResponse {
  target_country: string;
  weak_topics: string[];
  tracks: PrepTrack[];
}

export interface ModuleProgressResponse {
  module_id: number;
  status: ModuleStatus;
  completed_at: string | null;
  notes: string;
  xp_awarded?: number;
}

export type EssayType =
  | "COMMON_APP"
  | "SUPPLEMENTAL"
  | "CSC_STUDY_PLAN"
  | "MOTIVATION_LETTER";

export interface EssayReviewCreatePayload {
  university?: number | null;
  essay_type: EssayType;
  title: string;
  content: string;
}

export interface EssayVersionItem {
  id: number;
  version_number: number;
  content: string;
  word_count: number;
  overall_score: number;
  paragraph_feedback: { paragraph: number; word_count: number; preview: string; comment: string }[];
  created_at: string;
}

export interface EssayReview {
  id: number;
  university: number | null;
  university_name: string | null;
  essay_type: EssayType;
  title: string;
  content: string;
  word_count: number;
  overall_score: string | number;
  feedback_summary: string;
  strengths: string[];
  improvements: string[];
  structure_analysis: Record<string, unknown>;
  versions?: EssayVersionItem[];
  created_at: string;
  xp_awarded?: number;
}

export interface MentorChatMessage {
  id: number;
  university: number | null;
  university_name: string | null;
  role: "USER" | "ASSISTANT";
  message: string;
  context_snapshot: Record<string, unknown>;
  created_at: string;
}

export interface MentorChatSendResponse {
  user_message: MentorChatMessage;
  assistant_message: MentorChatMessage;
  xp_awarded?: number;
  ai_quota?: AIQuota;
}

export interface SpeakingMessage {
  id: number;
  role: "USER" | "ASSISTANT";
  text: string;
  translation: string;
  corrections: string;
  fluency_score: number | null;
  created_at: string;
}

export interface SpeakingSession {
  id: number;
  mode?: "CONVERSATION" | "INTERVIEW";
  target_university?: number | null;
  target_university_name?: string | null;
  language: string;
  scenario: string;
  level_estimate: string;
  avg_fluency_score: number;
  rubric_scores?: { argumentation?: number; structure?: number; clarity?: number; vocabulary?: number };
  pronunciation_tips?: string[];
  created_at: string;
  messages: SpeakingMessage[];
}

export interface SpeakingMessageSendResponse {
  user_message: SpeakingMessage;
  assistant_message: SpeakingMessage;
  session: SpeakingSession;
  xp_awarded?: number;
}

export type DocumentCategory = "ACADEMIC" | "LANGUAGE" | "ESSAY" | "FINANCIAL" | "VISA";
export type DocumentStatus = "NOT_STARTED" | "IN_PROGRESS" | "READY" | "SUBMITTED";
export type DocumentPriority = "HIGH" | "MEDIUM" | "LOW";

export interface DocumentVersionItem {
  id: number;
  version_number: number;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  ocr_extracted_text: string;
  extracted_fields: Record<string, unknown>;
  scanner_warnings: string[];
  uploaded_at: string;
}

export interface AdmissionDocument {
  id: number;
  title: string;
  category: DocumentCategory;
  status: DocumentStatus;
  priority: DocumentPriority;
  due_label: string;
  notes: string;
  expires_on?: string | null;
  translation_status?: string;
  versions?: DocumentVersionItem[];
  is_custom: boolean;
  created_at: string;
  updated_at: string;
}

export interface PreparationOverview {
  xp_points: number;
  level: number;
  level_title: string;
  next_level_xp: number;
  level_progress_percent: number;
  documents_ready: number;
  documents_total: number;
  diagnostics_count: number;
  speaking_count: number;
  essays_count: number;
  modules_completed: number;
}

/* =====================================================================
   NEW FEATURES — see backend/docs/API_NEW_FEATURES.md
   ===================================================================== */

export interface ApiBusinessError {
  detail: string;
  code?: string;
}

/* ---------- Auth & account ---------- */
export interface GoogleAuthResponse {
  user: UserSummary;
  profile: ApplicantProfile;
  tokens: AuthTokens;
  created: boolean;
}

export interface EmailSendCodeResponse {
  detail: string;
  email?: string;
  expires_at?: string;
  resend_available_in_seconds?: number;
  email_verified?: boolean;
}

export interface EmailVerifyResponse {
  detail: string;
  email_verified: boolean;
}

export type EmailVerifyErrorCode = "no_code" | "expired" | "invalid_code" | "too_many_attempts";

export interface AIQuota {
  is_pro: boolean;
  daily_limit: number | null;
  used_today: number;
  remaining: number | null;
  resets_at: string;
}

export interface SubscriptionPlan {
  id: number;
  code: string;
  name: string;
  months: number;
  price_usd: string;
  price_per_month_usd: string;
  discount_percent: number;
  description: string;
}

export type PurchaseStatus = "pending_payment" | "active" | "expired" | "cancelled";

export interface Purchase {
  id: number;
  plan: SubscriptionPlan;
  status: PurchaseStatus;
  price_usd: string;
  months: number;
  payment_reference: string;
  starts_at: string | null;
  expires_at: string | null;
  activated_at: string | null;
  created_at: string;
}

export type DeleteAccountPayload = { password: string } | { confirm: "DELETE" };

/* ---------- Gamification ---------- */
export type QuestMetric =
  | "xp_earned"
  | "lessons_completed"
  | "mentor_messages"
  | "quiz_high_score"
  | "essays_reviewed"
  | "speaking_messages"
  | "community_actions"
  | "book_progress";

export interface Quest {
  id: number;
  code: string;
  title: string;
  description: string;
  metric: QuestMetric;
  progress: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  reward_gems: number;
  reward_xp: number;
  date: string;
}

export interface XpSummary {
  total: number;
  today: number;
  level: number;
  current_level_xp: number;
  next_level_xp: number;
  xp_into_level: number;
  xp_needed_for_next: number;
  progress_percent: number;
  double_xp_active: boolean;
  double_xp_until: string | null;
}

export interface StreakSummary {
  current: number;
  longest: number;
  last_active_date: string | null;
  today_completed: boolean;
  at_risk: boolean;
  freezes: number;
  max_freezes: number;
}

export interface DailyGoalSummary {
  goal: number;
  earned_today: number;
  completed: boolean;
  percent: number;
  options: number[];
}

export interface LeagueSummary {
  tier: number;
  tier_name: string;
  joined: boolean;
  rank: number | null;
  group_size: number;
  weekly_xp: number;
  ends_at: string;
}

export interface EquippedFrame {
  code: string;
  name: string;
  image_url: string;
}

export interface FrameRef {
  code: string;
  name?: string;
  image_url: string;
}

export interface GamificationSummary {
  date: string;
  timezone: string;
  xp: XpSummary;
  gems: number;
  streak: StreakSummary;
  daily_goal: DailyGoalSummary;
  quests: Quest[];
  league: LeagueSummary;
  equipped_frame: EquippedFrame | null;
  notifications_unread: number;
  ai_quota: AIQuota;
}

export interface StreakMilestone {
  days: number;
  gems: number;
  achieved: boolean;
}

export interface StreakCalendarDay {
  date: string;
  xp: number;
  goal_met: boolean;
  frozen: boolean;
  is_today: boolean;
}

export interface StreakDetail {
  current: number;
  longest: number;
  last_active_date: string | null;
  freezes: number;
  max_freezes: number;
  daily_goal: number;
  today: string;
  milestones: StreakMilestone[];
  calendar: StreakCalendarDay[];
}

export interface DailyGoalResponse {
  daily_goal: number;
  current_streak: number;
}

export type XpSource =
  | "module_complete"
  | "diagnostic"
  | "checkpoint"
  | "essay"
  | "mentor"
  | "speaking"
  | "quest"
  | "daily_login"
  | "community_post"
  | "community_upvote"
  | "book"
  | "admin";

export interface XpEvent {
  id: number;
  amount: number;
  base_amount: number;
  multiplier: number;
  source: XpSource;
  meta: Record<string, unknown>;
  local_date: string;
  created_at: string;
}

export interface QuestsResponse {
  date: string;
  quests: Quest[];
}

export interface QuestClaimResponse {
  quest: Quest;
  gems: number;
  total_xp: number;
}

export type AchievementTier = "bronze" | "silver" | "gold";

export interface Achievement {
  code: string;
  group: string;
  title: string;
  description: string;
  icon: string;
  tier: AchievementTier;
  metric: string;
  threshold: number;
  progress: number;
  reward_gems: number;
  unlocked: boolean;
  unlocked_at: string | null;
}

export interface AchievementsResponse {
  unlocked_count: number;
  total_count: number;
  achievements: Achievement[];
}

export type LeagueZone = "promotion" | "safe" | "demotion";

export interface LeagueMember {
  rank: number;
  user_id: number;
  display_name: string;
  weekly_xp: number;
  frame: FrameRef | null;
  is_me: boolean;
  zone: LeagueZone;
}

export interface LeagueResponse {
  week_start: string;
  week_end: string;
  ends_at: string;
  tier: number;
  tier_name: string;
  promote_top: number;
  demote_bottom: number;
  joined: boolean;
  group_id: number | null;
  rank: number | null;
  weekly_xp: number;
  group_size: number;
  members: LeagueMember[];
}

export type ShopItemType = "streak_freeze" | "double_xp" | "profile_frame";

export interface ShopItem {
  id: number;
  code: string;
  name: string;
  description: string;
  item_type: ShopItemType;
  price_gems: number;
  duration_minutes: number | null;
  image_url: string;
  owned: boolean;
  equipped: boolean;
  can_afford: boolean;
}

export interface ShopResponse {
  gems: number;
  streak_freezes: number;
  max_freezes: number;
  items: ShopItem[];
}

export interface ShopPurchaseResponse {
  item_code: string;
  item_type: ShopItemType;
  gems: number;
  streak_freezes: number;
  double_xp_until: string | null;
}

export interface EquipFrameResponse {
  equipped_frame: string | null;
}

export type NotificationType =
  | "achievement_unlocked"
  | "streak_at_risk"
  | "streak_milestone"
  | "streak_freeze_used"
  | "streak_lost"
  | "league_promoted"
  | "league_demoted"
  | "quest_completed"
  | "post_approved"
  | "post_rejected"
  | "post_comment"
  | "verification_approved"
  | "verification_rejected";

export interface AppNotification {
  id: number;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown>;
  is_read: boolean;
  created_at: string;
}

export interface NotificationsPage extends PaginatedResponse<AppNotification> {
  unread_count: number;
}

export interface NotificationReadResponse {
  id: number;
  is_read: boolean;
  unread_count: number;
}

export interface NotificationsReadAllResponse {
  marked_read: number;
  unread_count: number;
}

/* ---------- Community ---------- */
export type PostStatus = "pending" | "published" | "rejected";
export type CommunitySort = "new" | "top" | "trending";
export type ReportReason = "spam" | "misleading" | "offensive" | "off_topic" | "other";

export interface CommunityAuthor {
  id: number;
  display_name: string;
  handle?: string;
  avatar_url?: string | null;
  is_verified_student: boolean;
  role: UserRole;
  frame: FrameRef | null;
}

export interface UniversityRef {
  id: number;
  name: string;
  slug: string;
  country: string;
}

export interface Tag {
  name: string;
  slug: string;
}

export interface Post {
  id: number;
  title: string;
  body: string;
  author: CommunityAuthor;
  university: UniversityRef | null;
  country: string;
  tags: Tag[];
  language: Locale;
  status: PostStatus;
  rejection_reason: string;
  upvotes_count: number;
  comments_count: number;
  is_upvoted: boolean;
  is_saved: boolean;
  is_mine: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PostListParams {
  university?: number;
  country?: string;
  tag?: string;
  language?: Locale;
  search?: string;
  sort?: CommunitySort;
  mine?: boolean;
  page?: number;
  page_size?: number;
}

export interface PostPayload {
  title: string;
  body: string;
  university?: number | null;
  country?: string;
  tags?: string[];
  language?: Locale;
}

export interface UpvoteResponse {
  post_id: number;
  is_upvoted: boolean;
  upvotes_count: number;
}

export interface SaveResponse {
  post_id: number;
  is_saved: boolean;
}

export interface ReportCreateResponse {
  id: number;
  post_id: number;
  detail: string;
}

export interface Comment {
  id: number;
  post: number;
  parent: number | null;
  author: CommunityAuthor;
  body: string;
  is_mine: boolean;
  created_at: string;
}

export type VerificationStatus = "pending" | "approved" | "rejected";

export interface VerificationRequest {
  id: number;
  user: { id: number; display_name: string; email: string };
  university: number | null;
  university_name: string;
  student_email: string;
  proof_text: string;
  status: VerificationStatus;
  review_note: string;
  reviewed_at: string | null;
  created_at: string;
}

export interface VerificationState {
  is_verified_student: boolean;
  latest_request: VerificationRequest | null;
}

export interface VerificationPayload {
  university: number | null;
  university_name?: string;
  student_email: string;
  proof_text: string;
}

export interface ModerationReport {
  id: number;
  post: number;
  post_title: string;
  reporter: { id: number; display_name: string };
  reason: ReportReason;
  details: string;
  is_resolved: boolean;
  created_at: string;
}

/* ---------- Library ---------- */
export type BookSubject =
  | "sat"
  | "ielts"
  | "hsk"
  | "essays"
  | "math"
  | "science"
  | "english"
  | "admissions"
  | "scholarships"
  | "other";
export type BookLevel = "beginner" | "intermediate" | "advanced";
export type BookLanguage = "en" | "ru" | "tg" | "zh";
export type BookResourceType = "book" | "article" | "video" | "course" | "practice_test";

export interface BookProgressInline {
  progress_percent: number;
  current_page: number | null;
  completed: boolean;
  last_read_at: string;
}

export interface Book {
  id: number;
  title: string;
  author: string;
  description: string;
  subject: BookSubject;
  level: BookLevel;
  language: BookLanguage;
  resource_type: BookResourceType;
  cover_url: string;
  file_url: string | null;
  external_url: string;
  pages: number | null;
  universities: UniversityRef[];
  is_published: boolean;
  is_premium: boolean;
  is_bookmarked: boolean;
  progress: BookProgressInline | null;
  created_at: string;
  updated_at: string;
}

export interface LibraryOption {
  value: string;
  label: string;
}

export interface LibraryMeta {
  subjects: LibraryOption[];
  levels: LibraryOption[];
  languages: LibraryOption[];
  resource_types: LibraryOption[];
}

export interface BookListParams {
  subject?: string;
  level?: string;
  language?: string;
  resource_type?: string;
  university?: number;
  search?: string;
  bookmarked?: boolean;
  in_progress?: boolean;
  ordering?: "created_at" | "-created_at" | "title" | "-title";
  page?: number;
  page_size?: number;
}

export interface BookmarkResponse {
  book_id: number;
  is_bookmarked: boolean;
}

export interface BookProgress {
  book: { id: number; title: string; cover_url: string };
  progress_percent: number;
  current_page: number | null;
  completed: boolean;
  started_at: string;
  last_read_at: string;
  completed_at: string | null;
  xp_awarded?: number;
}

/* =====================================================================
   Round 2 — target universities, rich & public profiles, admin
   ===================================================================== */
export type ProfileGrade = "9" | "10" | "11" | "college" | "";
export type Permission =
  | "admin.access"
  | "admin.overview"
  | "users.manage"
  | "subscriptions.manage"
  | "audit.view"
  | "universities.manage"
  | "library.manage"
  | "community.moderate"
  | "community.reports"
  | "community.verifications";

export interface ProfileLinks {
  github: string;
  portfolio: string;
  instagram: string;
  telegram: string;
  linkedin: string;
}

export interface TargetUniversity {
  id: number;
  name: string;
  slug: string;
  country: TargetCountry | string;
  city: string;
  flag: string;
  logo_url: string | null;
  priority: number | null;
}

export interface ProfileUpdatePayload {
  first_name?: string;
  last_name?: string;
  preferred_language?: Locale;
  timezone?: string;
  target_university_ids?: number[];
  handle?: string;
  display_name?: string;
  bio?: string;
  school?: string;
  grade?: ProfileGrade;
  city?: string;
  country?: string;
  interests?: string[];
  links?: Partial<ProfileLinks>;
  is_profile_public?: boolean;
  equipped_frame?: string | null;
}

export interface MeResponse {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  role: UserRole;
  permissions: Permission[];
  is_staff_role: boolean;
  email_verified: boolean;
  is_verified_student: boolean;
  is_subscribed: boolean;
  subscription_tier: SubscriptionTier;
  onboarding_completed: boolean;
}

export interface PublicAchievement {
  code: string;
  title: string;
  icon: string;
  tier: string;
  unlocked_at: string;
}

export interface PublicProfile {
  id: number;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  frame: FrameRef | null;
  is_verified_student: boolean;
  is_profile_public: boolean;
  is_me: boolean;
  is_private: boolean;
  role?: UserRole;
  banner_url?: string | null;
  bio?: string;
  school?: string;
  grade?: ProfileGrade;
  city?: string;
  country?: string;
  interests?: string[];
  links?: ProfileLinks;
  joined_at?: string;
  target_universities?: TargetUniversity[];
  stats?: {
    level: number;
    xp: number;
    streak: number;
    longest_streak: number;
    league: { tier: number; tier_name: string } | null;
    achievements_count: number;
    posts_count: number;
  };
  achievements?: PublicAchievement[];
}

export interface TargetMatch {
  match_score: number;
  fit_category: string;
  matched_criteria: string[];
  gaps: string[];
  recommendation: string;
}

export interface TargetWithRequirements extends TargetUniversity {
  is_target: boolean;
  requirements: TargetUniversityDetail;
  match: TargetMatch | null;
}

export interface TargetsResponse {
  selected_university_id: number | null;
  count: number;
  min_targets: number;
  max_targets: number;
  complete: boolean;
  targets: TargetWithRequirements[];
}

/* ---------- Admin ---------- */
export interface AdminOverview {
  generated_at: string;
  timezone: string;
  users: { total: number; new_7d: number; active_today: number; banned: number; verified_students: number };
  pro_count: number;
  pending_purchases: number;
  pending_posts: number;
  pending_verifications: number;
  open_reports: number;
  top_streaks: {
    user_id: number;
    display_name: string;
    handle: string;
    current_streak: number;
    longest_streak: number;
    total_xp: number;
  }[];
  signups_last_30_days: { date: string; count: number }[];
}

export interface AdminUser {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  role: UserRole;
  is_superuser: boolean;
  is_active: boolean;
  is_verified_student: boolean;
  email_verified: boolean;
  subscription_tier: SubscriptionTier;
  is_subscribed: boolean;
  subscription_expires_at: string | null;
  onboarding_completed: boolean;
  total_xp: number;
  level: number;
  current_streak: number;
  date_joined: string;
  last_login: string | null;
}

export interface AdminUserListParams {
  search?: string;
  role?: UserRole | "";
  tier?: "pro" | "free" | "";
  verified?: "true" | "false" | "";
  is_active?: "true" | "false" | "";
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface AdminPurchase extends Purchase {
  user: { id: number; email: string; display_name: string; handle: string };
  note: string;
  activated_by: string | null;
}

export interface AuditEntry {
  id: number;
  actor: { id: number; email: string } | null;
  action: string;
  target_type: string;
  target_id: string;
  target_repr: string;
  changes: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface UniversityDiscoveryResult {
  summary: string;
  careers: {
    field_key: string;
    track: string;
    majors: string[];
    careers: string[];
    recommended_exams: string;
  }[];
  recommendations: {
    university: University;
    score: number;
    category: "DREAM" | "TARGET" | "SAFETY" | "SCHOLARSHIP" | string;
    tier: string;
    reason: string;
    major_hit: string | null;
    has_grant: boolean;
    programs: { id: number; name: string; degree_level: string; language: string }[];
  }[];
  suggested_target_ids: number[];
}

export interface GpaConvertResponse {
  input_scale: string;
  input_value: number;
  gpa_4_0: number;
  percent_100: number;
  five_point_equiv: number;
  uk_honours: string;
  note: string;
}

export interface VirtualOpenDayItem {
  id: number;
  university_id: number;
  university_name: string;
  country: string;
  title: string;
  description: string;
  host_name: string;
  starts_at: string;
  duration_minutes: number;
  meeting_url: string;
  tags: string[];
  is_registered: boolean;
}

export interface ScholarshipItem {
  id: number;
  name: string;
  slug: string;
  provider: string;
  country: string;
  coverage_type: "FULL" | "TUITION" | "PARTIAL";
  amount_usd: number;
  eligible_countries: string[];
  fields_of_study: string[];
  min_gpa: string | null;
  min_ielts: string | null;
  deadline_date: string | null;
  official_url: string;
  description: string;
  documents_required: string[];
  is_featured: boolean;
}

export interface ScholarshipMatchRow {
  scholarship: ScholarshipItem;
  match: {
    match_score: number;
    eligible: boolean;
    met_criteria: string[];
    unmet_criteria: string[];
    uncertainty_notes: string[];
  };
  tracker: { id: number; status: string; notes: string } | null;
}

export interface UniversityApplicationItem {
  id: number;
  university: number;
  university_name: string;
  university_country: string;
  university_city: string;
  tuition_usd: number;
  program_name: string;
  intake: string;
  status: "PREP" | "READY" | "SUBMITTED" | "UNDER_REVIEW" | "ACCEPTED" | "WAITLISTED" | "REJECTED";
  deadline_date: string | null;
  application_fee_usd: number;
  offer_scholarship_usd: number;
  tuition_after_grant_usd: number | null;
  decision_letter_note: string;
  notes: string;
  history: { id: number; from_status: string; to_status: string; note: string; changed_at: string }[];
  created_at: string;
  updated_at: string;
}

export interface RoadmapTaskItem {
  id: number;
  roadmap: number;
  order: number;
  month_number: number;
  week_number: number;
  title: string;
  description: string;
  category: string;
  priority: string;
  due_date: string | null;
  estimated_hours: number;
  depends_on_task_id: number | null;
  status: "TODO" | "IN_PROGRESS" | "DONE";
  action_url: string;
  is_ai_suggested: boolean;
}

export interface AdmissionRoadmapItem {
  id: number;
  university: number | null;
  university_name: string | null;
  title: string;
  horizon_months: number;
  target_deadline: string | null;
  summary: string;
  completion_percent: number;
  tasks: RoadmapTaskItem[];
}

export interface CalendarEventItem {
  id: number;
  title: string;
  event_type: string;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  university: number | null;
  university_name: string | null;
  notes: string;
}

export interface FinancialPlanItem {
  id: number;
  university: number | null;
  university_name: string | null;
  name: string;
  country: string;
  tuition_usd: number;
  grant_percent: number;
  housing_usd: number;
  living_usd: number;
  insurance_visa_usd: number;
  flights_usd: number;
  other_usd: number;
  program_years: number;
  notes: string;
  net_tuition_usd: number;
  total_annual_usd: number;
  total_program_usd: number;
}

export interface VisaChecklistItem {
  id: number;
  country: string;
  category: "VISA" | "HOUSING" | "TRAVEL" | "ADAPTATION";
  title: string;
  official_source: string;
  source_url: string;
  is_completed: boolean;
  notes: string;
}

export interface ReadinessAnalysis {
  overall_percent: number;
  components: {
    academics: number;
    exams_and_language: number;
    essays: number;
    documents_and_vault: number;
    portfolio_and_targets: number;
  };
  modules_completed: number;
  missing_data: string[];
  next_best_action: { label: string; route: string };
  disclaimer: string;
}

export interface ExamMockListItem {
  id: number;
  title: string;
  slug: string;
  exam_type: "IELTS" | "TOEFL" | "SAT" | "GRE" | "GMAT" | "HSK" | "DET";
  section: string;
  difficulty: string;
  duration_minutes: number;
  description: string;
  is_premium: boolean;
  question_count: number;
}

export interface ExamQuestionItem {
  id: number;
  order: number;
  topic: string;
  prompt: string;
  options: { key: string; text: string }[];
}

export interface ExamAttemptItem {
  id: number;
  exam: number;
  exam_title: string;
  exam_type: string;
  score_percent: string | number;
  estimated_score_label: string;
  correct_count: number;
  total_questions: number;
  time_spent_seconds: number;
  topic_breakdown: { topic: string; accuracy_percent: number; total: number }[];
  completed_at: string;
}

export interface SkillMasteryItem {
  id: number;
  skill_name: string;
  exam_type: string;
  mastery_percent: number;
  attempts_count: number;
  last_practiced_at: string;
  next_review_at: string | null;
}

export interface MistakeRecordItem {
  id: number;
  source_type: string;
  topic: string;
  question_text: string;
  user_answer: string;
  correct_answer: string;
  explanation: string;
  mastered: boolean;
  review_count: number;
  created_at: string;
}

export interface FlashcardItem {
  id: number;
  topic: string;
  front: string;
  back: string;
  example: string;
  interval_days: number;
  reviews_count: number;
  next_review_at: string;
}

export interface PortfolioItemRow {
  id: number;
  category: string;
  title: string;
  organization: string;
  role: string;
  date_label: string;
  impact_metric: string;
  description: string;
  proof_url: string;
  highlight: boolean;
}

export interface HumanMentorItem {
  id: number;
  name: string;
  university_name: string;
  country: string;
  major: string;
  languages: string[];
  specialties: string[];
  bio: string;
  hourly_rate_usd: number;
  is_verified: boolean;
  rating: string;
  sessions_count: number;
  available_slots: string[];
}

export interface MentorBookingItem {
  id: number;
  mentor: number;
  mentor_detail: HumanMentorItem;
  topic: string;
  scheduled_slot: string;
  status: string;
  meeting_link: string;
  student_note: string;
  rating_given: number | null;
  review_text: string;
  created_at: string;
}

export interface GuardianLinkItem {
  id: number;
  guardian_email: string;
  guardian_name: string;
  invite_code: string;
  status: string;
  share_roadmap: boolean;
  share_exams: boolean;
  share_documents: boolean;
  share_financial: boolean;
}

export interface CopilotResponse {
  reply: string;
  citations: { title: string; source_url: string; excerpt: string; category: string }[];
  suggested_actions: { id: string; action_type: string; title: string; payload: Record<string, unknown> }[];
  used_fallback: boolean;
}

export interface AdminAnalyticsData {
  kpis: {
    onboarding_completion_rate: number;
    roadmap_completion_rate: number;
    avg_diagnostic_score: number;
    exam_attempts_total: number;
    applications_total: number;
    applications_accepted: number;
    scholarships_tracked: number;
  };
  ai_monitoring: {
    requests_total: number;
    fallback_count: number;
    fallback_rate_percent: number;
    tokens_estimated: number;
    rag_sources_count: number;
    research_needs_review: number;
  };
}
