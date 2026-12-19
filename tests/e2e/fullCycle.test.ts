import { describe, expect, it } from 'vitest';
import { ALL_TIERS } from '../../src/curriculum';
import { evaluateSubmission } from '../../src/math/evaluator';
import {
  createExportEnvelope,
  createInitialState,
  decodeEnvelopeBase64,
  encodeEnvelopeBase64,
  simulatorReducer,
  verifyExportEnvelope,
} from '../../src/state/store';

describe('Full 6-Tier Simulation Cycle Playtest (PLAYTEST-26)', () => {
  it('completes all 54 Practice problems, 6 Live events, and Tiers 1→6 progression cleanly', async () => {
    const code = 'PLAYTEST-26';
    let state = createInitialState(code);

    expect(ALL_TIERS).toHaveLength(6);

    for (const tier of ALL_TIERS) {
      // Complete all 3 modules × 3 problems (P1 Worked Pair, P2 Backward Fade, P3 Paper Proof)
      for (const mod of tier.modules) {
        expect(mod.algebraBridge.algebra1Anchor.length).toBeGreaterThan(10);
        expect(mod.algebraBridge.algebra2Leap.length).toBeGreaterThan(10);
        expect(mod.proceduralSteps.length).toBeGreaterThanOrEqual(3);

        for (let idx = 0; idx < 3; idx++) {
          const prob = mod.generateProblem(code, idx);
          expect(prob.prompt.length).toBeGreaterThan(15);
          expect(prob.dataFacts.length).toBeGreaterThanOrEqual(2);
          expect(prob.teacherWorkedKey.exactNumeric.length).toBeGreaterThan(0);

          // Ensure Tier 2 tax module ALWAYS includes the 7-bracket 2026 IRS reference table
          if (mod.id === 'T2-M1') {
            expect(prob.referenceTable).toBeDefined();
            expect(prob.referenceTable?.rows).toHaveLength(7);
          }

          // Ensure Tier 6 Profit Vertex P3 does NOT leak P(p) in dataFacts
          if (mod.id === 'T6-M1' && idx === 2) {
            expect(prob.dataFacts.some((f) => f.label.includes('Profit Parabola'))).toBe(false);
          }

          // Verify intermediate checkpoint on Stage 2 (if required) accepts teacherWorkedKey.checkpointAnswer
          if (prob.checkpointField && prob.teacherWorkedKey.checkpointAnswer) {
            const cpRes = evaluateSubmission(
              prob.teacherWorkedKey.checkpointAnswer,
              prob.checkpointField.evaluation
            );
            expect(
              cpRes.status,
              `Checkpoint failed for ${prob.logEntryId}: ${cpRes.message}`
            ).toBe('EXACT_MATCH');
          }

          // Verify final answer exact key produces EXACT_MATCH
          const res = evaluateSubmission(prob.teacherWorkedKey.exactNumeric, prob.evaluation);
          expect(
            res.status,
            `Exact match failed for ${prob.logEntryId} (key=${prob.teacherWorkedKey.exactNumeric}): ${res.message}`
          ).toBe('EXACT_MATCH');
          expect(res.message).not.toContain('decimal.js');

          state = simulatorReducer(state, {
            type: 'RECORD_PRACTICE_WIN',
            moduleId: mod.id,
            problemIndex: idx,
            mpEarned: prob.masteryPointsReward,
            label: `Cleared ${prob.logEntryId}`,
          });
        }
      }

      // Complete all Live Simulation events in this tier
      for (const ev of tier.liveEvents) {
        const challenge = ev.generateChallenge(code);
        expect(challenge.prompt.length).toBeGreaterThan(15);
        expect(challenge.dataFacts.length).toBeGreaterThanOrEqual(2);

        const res = evaluateSubmission(challenge.teacherWorkedKey.exactNumeric, challenge.evaluation);
        expect(res.status, `Live event failed for ${ev.id}: ${res.message}`).toBe('EXACT_MATCH');

        state = simulatorReducer(state, {
          type: 'RECORD_LIVE_WIN',
          eventId: ev.id,
          mpEarned: ev.rewardMp,
          cashDeltaCents: ev.rewardCashCents,
          label: ev.title,
        });
      }

      // Verify Tier MP threshold met & advance via artifact (if tier has artifact)
      expect(
        state.masteryPoints,
        `Tier ${tier.id} MP threshold check failed (${state.masteryPoints} < ${tier.mpToComplete})`
      ).toBeGreaterThanOrEqual(tier.mpToComplete);

      if (tier.artifact) {
        const nextTier = Math.min(6, tier.id + 1);
        state = simulatorReducer(state, {
          type: 'CONFIRM_ARTIFACT',
          artifactNumber: tier.artifact.artifactNumber,
          nextTier,
        });
      } else if (tier.id === 5) {
        // Tier 5 must auto-advance to Tier 6 at 1,100 MP without an artifact gate!
        expect(state.currentTier).toBe(6);
      }
    }

    // Confirm final state after full 6-tier cycle
    expect(state.currentTier).toBe(6);
    expect(state.confirmedArtifacts).toEqual([1, 2, 3, 4, 5]);
    expect(state.completedLiveEvents).toHaveLength(6);
    expect(state.masteryPoints).toBeGreaterThanOrEqual(1400);
    expect(state.cashCents).toBeGreaterThan(150000);

    // Verify SHA-256 export -> Base64 -> decode -> verify roundtrip
    const env = await createExportEnvelope(state);
    expect(await verifyExportEnvelope(env)).toBe(true);
    const decoded = decodeEnvelopeBase64(encodeEnvelopeBase64(env));
    expect(await verifyExportEnvelope(decoded)).toBe(true);
    expect(decoded.state.masteryPoints).toBe(state.masteryPoints);
    expect(decoded.state.studentCode).toBe(code);

    // Tamper check must fail
    const tampered = { ...env, state: { ...env.state, masteryPoints: env.state.masteryPoints + 50 } };
    expect(await verifyExportEnvelope(tampered)).toBe(false);
  });

  it('routes a missed Live Simulation event to a 2-problem refresher queue and clears it after 2 wins', () => {
    let state = createInitialState('PLAYTEST-MISS');
    state = simulatorReducer(state, {
      type: 'RECORD_LIVE_MISS',
      eventId: 'T1-EV1',
      moduleId: 'T1-M1',
      penaltyCents: 4500,
      label: 'Missed normalization',
    });
    expect(state.cashCents).toBe(145500);
    expect(state.refresherQueue).toHaveLength(1);
    expect(state.refresherQueue[0].remaining).toBe(2);

    state = simulatorReducer(state, {
      type: 'RECORD_PRACTICE_WIN',
      moduleId: 'T1-M1',
      problemIndex: 0,
      mpEarned: 15,
      label: 'Refresher 1',
    });
    expect(state.refresherQueue[0].remaining).toBe(1);

    state = simulatorReducer(state, {
      type: 'RECORD_PRACTICE_WIN',
      moduleId: 'T1-M1',
      problemIndex: 1,
      mpEarned: 15,
      label: 'Refresher 2',
    });
    expect(state.refresherQueue).toHaveLength(0);
  });
});
