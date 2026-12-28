import { STREET_JOBS } from './definitions.js';
import { OPERATIONS, operationAsJob } from './operations.js';

export const MissionPhase = {
  IDLE: 'idle',
  NOTICE: 'notice',
  RINGING: 'ringing',
  DIALOGUE: 'dialogue',
  BRIEFING: 'briefing',
  ACTIVE: 'active',
  DEBRIEF: 'debrief',
  /** @deprecated alias for DEBRIEF */
  RESULTS: 'debrief',
};

/** Explicit legal transitions for the street / operations state machine. */
export const MISSION_TRANSITIONS = {
  [MissionPhase.IDLE]: [MissionPhase.NOTICE, MissionPhase.RINGING],
  [MissionPhase.NOTICE]: [MissionPhase.RINGING, MissionPhase.IDLE],
  [MissionPhase.RINGING]: [MissionPhase.DIALOGUE, MissionPhase.IDLE],
  [MissionPhase.DIALOGUE]: [MissionPhase.BRIEFING, MissionPhase.IDLE],
  [MissionPhase.BRIEFING]: [MissionPhase.ACTIVE, MissionPhase.IDLE],
  [MissionPhase.ACTIVE]: [MissionPhase.DEBRIEF],
  [MissionPhase.DEBRIEF]: [MissionPhase.IDLE],
};

const RING_TIMEOUT = 14;
const COOLDOWN_AFTER_JOB = 14;
const COOLDOWN_AFTER_DECLINE = 7;
const COOLDOWN_START = 6;
const NOTICE_HOLD = 2.4;

function cloneJob(def) {
  return {
    ...def,
    objectives: (def.objectives || []).map((o) => ({ ...o, done: false })),
    optional: (def.optional || []).map((o) => ({ ...o, done: false })),
    rewards: { ...(def.rewards || {}) },
    squad: (def.squad || []).map((p) => ({ ...p })),
    cluePoints: (def.cluePoints || []).map((c) => ({ ...c, found: false })),
    suspect: def.suspect
      ? {
          ...def.suspect,
          decoys: (def.suspect.decoys || []).map((d) => ({ ...d })),
          identified: false,
          detained: false,
        }
      : null,
    cluesFound: 0,
    cluesNeed: (def.cluePoints || []).length || 0,
    evidence: [],
    districtDelta: def.districtDelta || null,
    mandatory: !!def.mandatory,
    deferrable: def.deferrable !== false && !def.mandatory,
    done: false,
    visited: false,
    tracked: [],
    holdT: 0,
  };
}

/** Default street pool + playable operations that have a full job shape. */
export function defaultMissionPool() {
  const ops = OPERATIONS.filter((o) => o.status === 'playable' && o.kind)
    .map(operationAsJob)
    .filter(Boolean);
  return [...STREET_JOBS, ...ops];
}

/**
 * Reusable street / operations mission state machine.
 * IDLE → NOTICE → RINGING → DIALOGUE → BRIEFING → ACTIVE → DEBRIEF
 */
export function createMissionController(jobs = defaultMissionPool()) {
  let phase = MissionPhase.IDLE;
  let call = null;
  let job = null;
  let results = null;
  let callIndex = 0;
  let cooldownT = COOLDOWN_START;
  let ringT = 0;
  let noticeT = 0;
  let jobsDone = 0;
  let lastNotice = null;
  let pendingForced = null;
  /** @type {{ from: string, to: string, at: number, reason: string }[]} */
  const phaseLog = [];

  function setPhase(next, reason = '') {
    if (next === phase) return;
    const allowed = MISSION_TRANSITIONS[phase] || [];
    if (!allowed.includes(next)) {
      console.warn(`[missionController] illegal transition ${phase} → ${next} (${reason})`);
    }
    phaseLog.push({ from: phase, to: next, at: performance.now?.() || Date.now(), reason });
    if (phaseLog.length > 24) phaseLog.shift();
    phase = next;
  }

  function emit(type, payload = {}) {
    return { type, phase, ...payload };
  }

  function clearCall() {
    call = null;
    ringT = 0;
  }

  function nextDef() {
    if (pendingForced) {
      const forced = pendingForced;
      pendingForced = null;
      return forced;
    }
    if (!jobs.length) return null;
    return jobs[callIndex % jobs.length];
  }

  return {
    reset(initialCooldown = COOLDOWN_START) {
      phase = MissionPhase.IDLE;
      clearCall();
      job = null;
      results = null;
      callIndex = 0;
      cooldownT = initialCooldown;
      noticeT = 0;
      jobsDone = 0;
      lastNotice = null;
      pendingForced = null;
      phaseLog.length = 0;
    },

    /** Whether a named phase is a legal next step from the current phase. */
    canTransition(to) {
      return (MISSION_TRANSITIONS[phase] || []).includes(to);
    },

    getPhaseLog() {
      return phaseLog.slice();
    },

    getStateMachine() {
      return {
        phase,
        transitions: MISSION_TRANSITIONS,
        recent: phaseLog.slice(-8),
      };
    },

    /** Queue a specific operation / job to ring next (Operations panel deploy). */
    queueJob(def, { immediate = false } = {}) {
      if (!def) return;
      pendingForced = { ...def };
      if (immediate && phase === MissionPhase.IDLE && !job) {
        cooldownT = Math.min(cooldownT, 0.8);
      }
    },

    getPhase() {
      return phase;
    },

    getCall() {
      return call;
    },

    getJob() {
      return job;
    },

    getResults() {
      return results;
    },

    getJobsDone() {
      return jobsDone;
    },

    isUiBlocking() {
      return (
        phase === MissionPhase.DIALOGUE ||
        phase === MissionPhase.BRIEFING ||
        phase === MissionPhase.DEBRIEF
      );
    },

    isRinging() {
      return phase === MissionPhase.RINGING;
    },

    /** Advance idle cooldown / notice / ring timeout. Returns event or null. */
    tick(dt) {
      if (phase === MissionPhase.IDLE) {
        if (job || call || results) return null;
        const prev = cooldownT;
        cooldownT -= dt;
        if (prev > 3.2 && cooldownT <= 3.2 && !lastNotice) {
          lastNotice = 'contact';
          setPhase(MissionPhase.NOTICE, 'notice');
          noticeT = NOTICE_HOLD;
          return emit('notice', {
            title: 'NEW INTELLIGENCE AVAILABLE',
            body: 'A contact is about to come through. Stay ready.',
          });
        }
        if (cooldownT <= 0) {
          const def = nextDef();
          if (!def) return null;
          call = { ...def };
          setPhase(MissionPhase.RINGING, 'cooldown-elapsed');
          ringT = RING_TIMEOUT;
          lastNotice = null;
          return emit('ring', { call });
        }
        return null;
      }
      if (phase === MissionPhase.NOTICE) {
        noticeT -= dt;
        if (noticeT <= 0) {
          const def = nextDef();
          if (!def) {
            setPhase(MissionPhase.IDLE, 'notice-empty');
            cooldownT = COOLDOWN_AFTER_DECLINE;
            return null;
          }
          call = { ...def };
          setPhase(MissionPhase.RINGING, 'notice-hold');
          ringT = RING_TIMEOUT;
          lastNotice = null;
          return emit('ring', { call });
        }
        return null;
      }
      if (phase === MissionPhase.RINGING) {
        ringT -= dt;
        if (ringT <= 0) {
          if (call?.mandatory) {
            // Mandatory calls re-queue quickly rather than vanishing forever.
            clearCall();
            setPhase(MissionPhase.IDLE, 'mandatory-timeout');
            cooldownT = 4;
            lastNotice = null;
            return emit('declined', { reason: 'timeout', call: null, mandatory: true });
          }
          return this.declineRing('timeout');
        }
      }
      return null;
    },

    forceRing() {
      if (phase !== MissionPhase.IDLE || job) return null;
      cooldownT = 0.05;
      return null;
    },

    /** Accept incoming call → dialogue (does not activate mission). */
    acceptRing() {
      if (phase !== MissionPhase.RINGING || !call) return null;
      setPhase(MissionPhase.DIALOGUE, 'accept-ring');
      ringT = 0;
      return emit('dialogue', { call });
    },

    /** Continue from dialogue → mission briefing card. */
    continueDialogue() {
      if (phase !== MissionPhase.DIALOGUE || !call) return null;
      setPhase(MissionPhase.BRIEFING, 'continue-dialogue');
      return emit('briefing', { call });
    },

    declineRing(reason = 'declined') {
      if (phase !== MissionPhase.RINGING && phase !== MissionPhase.DIALOGUE) return null;
      if (call?.mandatory && reason === 'declined') {
        return emit('notice', {
          title: 'PRIORITY LINE',
          body: 'This call is campaign-critical. Decline is unavailable.',
        });
      }
      const was = call;
      clearCall();
      setPhase(MissionPhase.IDLE, reason);
      callIndex = (callIndex + 1) % Math.max(1, jobs.length);
      cooldownT = COOLDOWN_AFTER_DECLINE;
      lastNotice = null;
      return emit('declined', { reason, call: was });
    },

    /** Accept mission from briefing → active. */
    acceptMission() {
      if (phase !== MissionPhase.BRIEFING || !call) return null;
      job = cloneJob(call);
      clearCall();
      setPhase(MissionPhase.ACTIVE, 'accept-mission');
      callIndex = (callIndex + 1) % Math.max(1, jobs.length);
      return emit('activate', { job });
    },

    /** Not Now from briefing. */
    deferMission() {
      if (phase !== MissionPhase.BRIEFING || !call) return null;
      if (call.mandatory || call.deferrable === false) {
        return emit('notice', {
          title: 'PRIORITY ASSIGNMENT',
          body: 'This assignment cannot be deferred.',
        });
      }
      const was = call;
      clearCall();
      setPhase(MissionPhase.IDLE, 'defer');
      callIndex = (callIndex + 1) % Math.max(1, jobs.length);
      cooldownT = COOLDOWN_AFTER_DECLINE;
      lastNotice = null;
      return emit('deferred', { call: was });
    },

    /**
     * Complete active job → debrief.
     * @param {string} message
     * @param {{ objectivesDone?: string[], evidence?: string[], outcome?: string, districtDelta?: object }} [extra]
     */
    completeJob(message, extra = {}) {
      if (phase !== MissionPhase.ACTIVE || !job || job.done) return null;
      job.done = true;
      jobsDone += 1;
      const finished = job;
      const objDone = new Set(extra.objectivesDone || finished.objectives.filter((o) => o.done).map((o) => o.id));
      finished.objectives.forEach((o) => {
        if (objDone.has(o.id) || o.type === finished.kind) o.done = true;
      });
      results = {
        id: finished.id,
        name: finished.name,
        type: finished.type,
        outcome: extra.outcome || 'success',
        message,
        location: finished.location,
        difficulty: finished.difficulty,
        objectives: finished.objectives.map((o) => ({
          text: o.text,
          done: !!o.done,
          required: o.required !== false,
        })),
        optional: (finished.optional || []).map((o) => ({ text: o.text, done: !!o.done })),
        rewards: { ...finished.rewards },
        evidence: extra.evidence || finished.evidence || [],
        districtDelta: extra.districtDelta || finished.districtDelta || null,
        performance: {
          kind: finished.kind,
          visited: !!finished.visited,
          cluesFound: finished.cluesFound || 0,
        },
      };
      job = null;
      setPhase(MissionPhase.DEBRIEF, 'complete');
      return emit('results', { results, job: finished });
    },

    /** Fail active job → debrief with failure outcome. */
    failJob(message, extra = {}) {
      if (phase !== MissionPhase.ACTIVE || !job || job.done) return null;
      job.done = true;
      const finished = job;
      results = {
        id: finished.id,
        name: finished.name,
        type: finished.type,
        outcome: 'fail',
        message,
        location: finished.location,
        difficulty: finished.difficulty,
        objectives: finished.objectives.map((o) => ({
          text: o.text,
          done: !!o.done,
          required: o.required !== false,
        })),
        optional: (finished.optional || []).map((o) => ({ text: o.text, done: !!o.done })),
        rewards: { xp: Math.floor((finished.rewards?.xp || 0) * 0.15), cash: 0, cp: 0 },
        evidence: extra.evidence || [],
        districtDelta: extra.districtDelta || { security: -1 },
        performance: {
          kind: finished.kind,
          visited: !!finished.visited,
          cluesFound: finished.cluesFound || 0,
        },
      };
      job = null;
      setPhase(MissionPhase.DEBRIEF, 'fail');
      return emit('results', { results, job: finished });
    },

    dismissResults() {
      if (phase !== MissionPhase.DEBRIEF) return null;
      const was = results;
      results = null;
      setPhase(MissionPhase.IDLE, 'dismiss-debrief');
      cooldownT = COOLDOWN_AFTER_JOB;
      lastNotice = null;
      return emit('explore', { results: was });
    },

    markVisited() {
      if (job) job.visited = true;
    },

    setTracked(ids) {
      if (job) job.tracked = ids;
    },

    markObjective(id) {
      if (!job) return;
      const o = job.objectives.find((x) => x.id === id);
      if (o) o.done = true;
    },

    addEvidence(label) {
      if (!job) return;
      if (!job.evidence) job.evidence = [];
      if (!job.evidence.includes(label)) job.evidence.push(label);
    },

    findClue(clueId) {
      if (!job?.cluePoints) return false;
      const c = job.cluePoints.find((x) => x.id === clueId);
      if (!c || c.found) return false;
      c.found = true;
      job.cluesFound = (job.cluesFound || 0) + 1;
      this.addEvidence(c.label || clueId);
      this.markObjective('search');
      if (job.cluesNeed && job.cluesFound >= Math.min(2, job.cluesNeed)) {
        this.markObjective('identify');
        if (job.suspect) job.suspect.identified = true;
      }
      return true;
    },

    snapshot() {
      return {
        phase,
        jobsDone,
        cooldownT,
        ringT,
        noticeT,
        call: call
          ? {
              id: call.id,
              caller: call.caller,
              line: call.line,
              dialogue: call.dialogue,
              portrait: call.portrait,
              name: call.name,
              location: call.location,
              difficulty: call.difficulty,
              briefing: call.briefing,
              objectives: call.objectives,
              optional: call.optional,
              rewards: call.rewards,
              mandatory: !!call.mandatory,
              deferrable: call.deferrable !== false,
              ringT,
            }
          : null,
        job: job
          ? {
              id: job.id,
              name: job.name,
              line: job.line,
              kind: job.kind,
              x: job.x,
              z: job.z,
              radius: job.radius,
              done: job.done,
              visited: job.visited,
              tracked: [...(job.tracked || [])],
              cluesFound: job.cluesFound || 0,
              cluesNeed: job.cluesNeed || 0,
              suspect: job.suspect
                ? {
                    identified: !!job.suspect.identified,
                    detained: !!job.suspect.detained,
                    name: job.suspect.name,
                  }
                : null,
            }
          : null,
        results,
      };
    },
  };
}
