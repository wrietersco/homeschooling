// Cloud Functions entry point (gen 2, ESM).
// Phase 0 ships a single health-check callable so the emulator + hosting
// rewrite (/api/agent) wire up end to end. Real agent endpoints, scheduled
// jobs, and media functions are added in their respective phases.
import { initializeApp } from "firebase-admin/app";
import { setGlobalOptions } from "firebase-functions/v2";

// Default Storage bucket for AI-generated activity images. Firebase's modern
// default bucket is `<project>.firebasestorage.app` (created when Storage is
// enabled). Overridable via STORAGE_BUCKET env.
const __projectId = process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT || "homeschooling-b3e57";
initializeApp({
  storageBucket: process.env.STORAGE_BUCKET || `${__projectId}.firebasestorage.app`,
});

setGlobalOptions({ region: "us-central1", maxInstances: 10 });

// Phase 1 — auth & onboarding.
export { createFamily } from "./auth/onboarding.js";

// Phase 2 — skills registry.
export { createGlobalSkill } from "./skills/registry.js";

// Phase 3 — AI agent runtime.
export { askGuide, clearGuideHistory } from "./agents/guide.js";

// Explore — live voice companion for a child (Gemini Live via ephemeral tokens).
export { startExploreSession, exploreTool, endExploreSession, previewExploreVoice, getExploreSettings, saveExploreSettings } from "./agents/explore.js";

// Phase 4 — Curriculum agent.
export { askCurriculum } from "./agents/curriculum.js";

// Phase 5 — Syllabus builder.
export { generateSyllabus, stopSyllabus, syllabusWorker, requestActivityTopUp, ensureDefaultSubjects } from "./agents/syllabus.js";

// Activity content — type-specific content (verses / problems / story / steps).
// Backfill runs server-side via a scheduled worker (like the syllabus builder):
// the client enqueues via requestContentBackfill and watches progress.
export { generateActivityContent, deleteActivityContent, backfillActivityContent, requestContentBackfill, stopContentBackfill, contentBackfillWorker, requestContentSample, regenerateFailedContent } from "./agents/activityContent.js";

// Content planning agent — the "plan-first" layer. Designs a coherent per-subject
// learning arc (stored at subjectPlans/{subjectId}) that every content worker
// reads as its canvas, so activities interlink instead of being generated in
// isolation. Button-triggered from the Syllabus screen.
export { requestContentPlanning } from "./agents/contentPlan.js";

// Text-to-speech — click-to-hear any word/phrase/paragraph (Gemini voices), plus the
// voice catalog the per-element voice picker uses to regenerate audio in a chosen voice.
export { synthesizeSpeech, getTtsVoiceCatalog } from "./agents/tts.js";

// Planner auto-scheduler — lays the syllabus onto a week's calendar.
export { autoSchedule } from "./agents/scheduler.js";

// Skill mapping agent — links children ↔ skills ↔ activities (time + extent) and
// repairs activity→child bindings. Button-triggered from the Skills screen.
export { requestSkillMap } from "./agents/skillMap.js";
// Agent DB-index maintenance triggers (one per tracked collection).
import { buildIndexTriggers } from "./agents/agentIndex.js";
const __indexTriggers = buildIndexTriggers();
export const idx_children = __indexTriggers.idx_children;
export const idx_guardians = __indexTriggers.idx_guardians;
export const idx_skills = __indexTriggers.idx_skills;
export const idx_curriculum = __indexTriggers.idx_curriculum;
export const idx_activities = __indexTriggers.idx_activities;
export const idx_observations = __indexTriggers.idx_observations;
export const idx_scores = __indexTriggers.idx_scores;

// Knowledge-brief grounding — triggers flag the brief stale; callables rebuild
// it and serve the per-activity parent "journey".
import { buildBriefTriggers } from "./agents/knowledgeBrief.js";
const __briefTriggers = buildBriefTriggers();
export const brief_activities = __briefTriggers.brief_activities;
export const brief_curriculum = __briefTriggers.brief_curriculum;
export const brief_blocks = __briefTriggers.brief_blocks;
export { rebuildKnowledgeBrief, getActivityJourney } from "./agents/knowledgeBrief.js";

// Phase 8 — Super Admin callables.
export { listFamilies, setFamilyStatus, listFamilyMembers, setMemberRole, removeMember, deleteFamily, getLlmConfig, setLlmConfig } from "./platform/admin.js";
export { getSubscriptionAdmin, setPricingPlans, setFamilySubscription, getMySubscription, getFamilyGrants, setFamilyGrants } from "./platform/subscriptions.js";
export { requestPlanChange, reviewPlanRequest } from "./platform/planRequests.js";
export { listPlatformUsers, createPlatformUser, updatePlatformUser, setPlatformUserSuspended, setPlatformUserPassword, getPlatformPasswordResetLink } from "./platform/userAdmin.js";

// Cost reporting (superadmin) — platform/per-family cost overview + deep event log.
export { getCostOverview, getFamilyCostDetail } from "./platform/costReport.js";

// Usage dashboard (superadmin) — plain-language usage/limits/health + alerts.
export { getUsageDashboard } from "./platform/usageDashboard.js";

// Multi-tenant TTS quota — global pool split into platform reserve + per-family
// budgets (superadmin-tunable). Enforced fail-open on the TTS paths.
export { getQuotaConfig, setQuotaConfig } from "./platform/quota.js";

// Phase 10 — Demo data seeder (superadmin-only).
export { seedDemoFamily } from "./platform/seeder.js";

// Invite system — family owner creates shareable links; invited users accept.
export { createInvite, acceptInvite } from "./platform/invites.js";

// Lifecycle deletes — family admins + superadmin remove curriculum / syllabus.
export { deleteCurriculum, deleteSyllabus } from "./platform/lifecycle.js";

// Full-Quran import (superadmin) — populates the shared quran/* collection.
export { importQuran, getQuranStatus } from "./platform/quranImport.js";

// Noorani Qaida platform library (superadmin) — populates the shared
// nooraniQaida/* collection with the standard lessons + deterministic spell-out
// scripts, generates/caches their TTS audio, and supports per-word regenerate.
export { importQaida, getQaidaStatus, requestQaidaAudio, stopQaidaAudio, qaidaAudioWorker, regenerateQaidaWord, deleteQaidaLibrary, deleteQaidaAudio } from "./platform/qaidaImport.js";

// Superadmin model tooling — catalog, live preview, and a test-all health check.
export { getModelCatalog, previewModel, testAllModels } from "./platform/modelTools.js";

// Wikido Studio (superadmin) — generate immersive picture-encyclopedia topics
// on any subject, grow them layer by layer, curate, and publish. Topics live in
// the wikidoTopics collection; artwork in Storage under wikido/. Globe worlds
// (view: "globe") open on a 3D Earth whose spots are doorways to place scenes.
export {
  generateWikidoTopic,
  createWikidoGlobeTopic,
  generateWikidoGlobeScene,
  addWikidoChildScene,
  suggestWikidoScenes,
  planWikidoOutline,
  generateWikidoSceneImage,
  generateWikidoImages,
  adjustWikidoSpots,
  adjustWikidoAllSpots,
  saveWikidoTopic,
  setWikidoTopicStatus,
  deleteWikidoTopic,
  attachWikidoAudio,
  generateWikidoAudios,
  generateWikidoKokoroAudios,
  generateWikidoSpotDetails,
  planWikidoDepth,
  planWikidoRelinks,
  reorderWikidoTopics,
} from "./agents/wikido.js";

// Wikido Perspectives — write one lens (History, Culture…) of a scene; the
// studio paints and voices it through the ordinary scene pipelines.
export { writeWikidoPerspective } from "./agents/wikidoPerspectives.js";

// Wikido world music — generate (Lyria) and remove a world's own tracks.
export { generateWikidoMusic, removeWikidoMusic } from "./agents/wikidoMusic.js";

// Wikido Kokoro audio job — fire-and-forget queue for the free premium voice.
// The studio enqueues and can close the tab; the scheduled worker drains the
// queue clip by clip (same shape as the Qaida audio job).
export {
  requestWikidoKokoroJob,
  stopWikidoKokoroJob,
  getWikidoKokoroJob,
  wikidoKokoroWorker,
} from "./agents/wikidoAudioJob.js";

// Scheduled maintenance — reap stale queue claims, delete expired player tokens,
// and reconcile agent-index counts. (audit #6, #15)
export { maintenanceWorker } from "./platform/maintenance.js";

// Read-only activity differentiation audit — flags skill-paced activities that
// are clubbed across children of differing levels (e.g. Noorani Qaida). Produces
// a restructure plan; mutates nothing.
export { auditActivityDifferentiation } from "./platform/activityAudit.js";

// Differentiation apply — generates per-child content variants (content.byChild)
// for clubbed skill-paced activities, leveled per child. Pilot: Noorani Qaida.
export { differentiateActivities } from "./platform/differentiate.js";
