import { STREET_JOBS } from './definitions.js';

export const MissionPhase = {
  IDLE: 'idle',
  RINGING: 'ringing',
  BRIEFING: 'briefing',
  ACTIVE: 'active',
  RESULTS: 'results',
};

const RING_TIMEOUT = 14;
const COOLDOWN_AFTER_JOB = 14;
const COOLDOWN_AFTER_DECLINE = 7;
const COOLDOWN_START = 6;

function cloneJob(def) {
  return {
    ...def,
    objectives: (def.objectives || []).map((o) => ({ ...o, done: false })),
    optional: (def.optional || []).map((o) => ({ ...o, done: false })),
    rewards: { ...(def.rewards || {}) },
    squad: (def.squad || []).map((p) => ({ ...p })),
    done: false,
    visited: false,
    tracked: [],
  };
}

/**
 * Reusable street-mission state machine.
 * Prevents duplicate activation and invalid transitions.
 */
export function createMissionController(jobs = STREET_JOBS) {
  let phase = MissionPhase.IDLE;
  let call = null;
  let job = null;
  let results = null;
  let callIndex = 0;
  let cooldownT = COOLDOWN_START;
  let ringT = 0;
  let jobsDone = 0;
  let lastNotice = null;

  function emit(type, payload = {}) {
    return { type, phase, ...payload };
  }

  function clearCall() {
    call = null;
    ringT = 0;
  }

  return {
    reset(initialCooldown = COOLDOWN_START) {
      phase = MissionPhase.IDLE;
      clearCall();
      job = null;
      results = null;
      callIndex = 0;
      cooldownT = initialCooldown;
      jobsDone = 0;
      lastNotice = null;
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
      return phase === MissionPhase.BRIEFING || phase === MissionPhase.RESULTS;
    },

    isRinging() {
      return phase === MissionPhase.RINGING;
    },

    /** Advance idle cooldown / ring timeout. Returns event or null. */
    tick(dt) {
      if (phase === MissionPhase.IDLE) {
        if (job || call || results) return null;
        const prev = cooldownT;
        cooldownT -= dt;
        if (prev > 3.2 && cooldownT <= 3.2 && !lastNotice) {
          lastNotice = 'contact';
          return emit('notice', {
            title: 'New contact',
            body: 'A job is about to come through. Stay ready.',
          });
        }
        if (cooldownT <= 0) {
          if (!jobs.length) return null;
          const def = jobs[callIndex % jobs.length];
          call = { ...def };
          phase = MissionPhase.RINGING;
          ringT = RING_TIMEOUT;
          lastNotice = null;
          return emit('ring', { call });
        }
        return null;
      }
      if (phase === MissionPhase.RINGING) {
        ringT -= dt;
        if (ringT <= 0) return this.declineRing('timeout');
      }
      return null;
    },

    forceRing() {
      if (phase !== MissionPhase.IDLE || job) return null;
      cooldownT = 0.05;
      return null;
    },

    /** Accept incoming call → briefing (does not activate mission). */
    acceptRing() {
      if (phase !== MissionPhase.RINGING || !call) return null;
      phase = MissionPhase.BRIEFING;
      ringT = 0;
      return emit('briefing', { call });
    },

    declineRing(reason = 'declined') {
      if (phase !== MissionPhase.RINGING) return null;
      const was = call;
      clearCall();
      phase = MissionPhase.IDLE;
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
      phase = MissionPhase.ACTIVE;
      callIndex = (callIndex + 1) % Math.max(1, jobs.length);
      return emit('activate', { job });
    },

    /** Not Now from briefing. */
    deferMission() {
      if (phase !== MissionPhase.BRIEFING || !call) return null;
      const was = call;
      clearCall();
      phase = MissionPhase.IDLE;
      callIndex = (callIndex + 1) % Math.max(1, jobs.length);
      cooldownT = COOLDOWN_AFTER_DECLINE;
      lastNotice = null;
      return emit('deferred', { call: was });
    },

    /**
     * Complete active job → results (does not end the streets session).
     * @param {string} message
     * @param {{ objectivesDone?: string[] }} [extra]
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
        outcome: 'success',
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
        performance: {
          kind: finished.kind,
          visited: !!finished.visited,
        },
      };
      job = null;
      phase = MissionPhase.RESULTS;
      return emit('results', { results, job: finished });
    },

    dismissResults() {
      if (phase !== MissionPhase.RESULTS) return null;
      const was = results;
      results = null;
      phase = MissionPhase.IDLE;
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

    snapshot() {
      return {
        phase,
        jobsDone,
        cooldownT,
        ringT,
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
            }
          : null,
        results,
      };
    },
  };
}
