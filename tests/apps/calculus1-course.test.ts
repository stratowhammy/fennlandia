import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase } from '../../server/db';
import {
  CALCULUS1_CHAPTERS,
  CALCULUS1_TOTAL_SECONDS,
  CALCULUS1_UNITS,
  getChaptersByUnit,
} from '../../src/apps/calculus1-course/chapters';
import {
  applyPracticeResult,
  applyVideoTick,
  createInitialCalculus1State,
  generateChapterProblem,
  gradeProblemSubmission,
} from '../../src/apps/calculus1-course/engine';
import {
  gradeAntiderivativeAnswer,
  gradeExpressionAnswer,
  gradeNumericAnswer,
} from '../../src/apps/calculus1-course/mathParser';
import { CALC1_THUMB_MANIFEST } from '../../src/apps/calculus1-course/thumbManifest';

const TEN_LONGEST_IDS = new Set([
  'u4-ch65', 'u2-ch28', 'u3-ch42', 'u2-ch25', 'u3-ch45',
  'u1-ch12', 'u1-ch14', 'u3-ch46', 'u2-ch31', 'u1-ch10',
]);

describe('Calculus 1 Video Course — Manifest, Parser, Generators & State', () => {
  it('validates the exact 5-unit, 82-chapter manifest, timestamps, mastery goals, and local thumbnails', () => {
    expect(CALCULUS1_CHAPTERS).toHaveLength(82);
    expect(CALCULUS1_UNITS.map((u) => getChaptersByUnit(u.id).length)).toEqual([16, 16, 17, 18, 15]);
    expect(CALCULUS1_CHAPTERS[0].startSeconds).toBe(0);
    expect(CALCULUS1_CHAPTERS[81].endSeconds).toBe(CALCULUS1_TOTAL_SECONDS);

    for (let i = 0; i < CALCULUS1_CHAPTERS.length; i++) {
      const ch = CALCULUS1_CHAPTERS[i];
      expect(ch.chapterNumber).toBe(i + 1);
      expect(ch.endSeconds).toBeGreaterThan(ch.startSeconds);
      if (i > 0) {
        expect(ch.startSeconds).toBe(CALCULUS1_CHAPTERS[i - 1].endSeconds);
      }
      expect(ch.plainSummary.trim().length).toBeGreaterThan(20);
      expect(ch.conceptBreakdown.length).toBeGreaterThanOrEqual(3);
      expect(ch.workedExample.prompt.trim().length).toBeGreaterThan(5);
      expect(ch.workedExample.steps.length).toBeGreaterThanOrEqual(2);
      expect(ch.workedExample.finalAnswer.trim().length).toBeGreaterThan(0);
      expect(ch.watchOut.trim().length).toBeGreaterThan(10);

      if (ch.tier === 'intro') expect(ch.masteryGoal).toBe(2);
      else if (ch.tier === 'recap') expect(ch.masteryGoal).toBe(5);
      else if (ch.tier === 'capstone') expect(ch.masteryGoal).toBe(10);
      else if (TEN_LONGEST_IDS.has(ch.id)) expect(ch.masteryGoal).toBe(4);
      else expect(ch.masteryGoal).toBe(3);

      const entry = CALC1_THUMB_MANIFEST[ch.id];
      expect(entry).toBeDefined();
      expect(fs.existsSync(path.join(process.cwd(), 'public', entry.primary))).toBe(true);
      expect(fs.existsSync(path.join(process.cwd(), 'public', entry.fallbackSvg))).toBe(true);
    }
  });

  it('safely grades numeric, expression, antiderivative (+ C), and malformed inputs without eval', () => {
    const parserSrc = fs.readFileSync(
      path.join(process.cwd(), 'src/apps/calculus1-course/mathParser.ts'),
      'utf8'
    );
    const parserSrcNoComments = parserSrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    expect(parserSrcNoComments).not.toMatch(/\beval\s*\(/);
    expect(parserSrcNoComments).not.toMatch(/new\s+Function\s*\(/);

    expect(gradeNumericAnswer('-3/4', '-0.75').correct).toBe(true);
    expect(gradeNumericAnswer('pi/2', '1.5708').correct).toBe(true);
    expect(gradeNumericAnswer('sqrt(2)', '1.4142').correct).toBe(true);
    expect(gradeNumericAnswer('ln(2)', '0.6931').correct).toBe(true);
    expect(gradeNumericAnswer('DNE', 'dne').correct).toBe(true);
    expect(gradeNumericAnswer('+inf', 'inf').correct).toBe(true);
    expect(gradeNumericAnswer('-infinity', '-inf').correct).toBe(true);
    expect(gradeNumericAnswer('((unclosed', '5').isParseError).toBe(true);
    expect(gradeNumericAnswer('', '5').isParseError).toBe(true);

    expect(gradeExpressionAnswer('3x^2', '3*x^2').correct).toBe(true);
    expect(gradeExpressionAnswer('2sin(x)', '2*sin(x)').correct).toBe(true);
    expect(gradeExpressionAnswer('(x+1)^2', 'x^2 + 2x + 1').correct).toBe(true);
    expect(gradeExpressionAnswer('-(x^2)', 'x^2').category).toBe('sign_flip');

    const missingC = gradeAntiderivativeAnswer('x^2', 'x^2 + C');
    expect(missingC.correct).toBe(false);
    expect(missingC.category).toBe('missing_constant_c');
    expect(gradeAntiderivativeAnswer('x^2 + C', 'x^2 + C').correct).toBe(true);
    expect(gradeAntiderivativeAnswer('x^2 + c', 'x^2 + C').correct).toBe(true);
  });

  it('deterministically generates valid self-grading problems across all 82 chapters', () => {
    for (const ch of CALCULUS1_CHAPTERS) {
      const p1 = generateChapterProblem(ch.id, '100042', 0);
      const p2 = generateChapterProblem(ch.id, '100042', 0);
      expect(p1).toEqual(p2);

      const check = gradeProblemSubmission(p1, p1.canonicalAnswer);
      expect(check.correct, `Chapter ${ch.id} canonical answer "${p1.canonicalAnswer}" failed its own grader: ${check.feedback}`).toBe(true);
    }
  });

  it('tracks streaks, idempotent milestones, unit completion, and 10-entry errorHistory cap', () => {
    let st = createInitialCalculus1State();
    const watch1 = applyVideoTick(st, 'u1-ch01', 160, 188);
    expect(watch1.newlyWatched).toBe(true);
    expect(watch1.award?.ruleKey).toBe('calc1_chapter_watched');
    st = { ...watch1.nextState, awardedMilestones: { ...watch1.nextState.awardedMilestones, [watch1.award!.milestoneKey!]: true } };

    const watchAgain = applyVideoTick(st, 'u1-ch01', 10, 188);
    expect(watchAgain.newlyWatched).toBe(false);
    expect(watchAgain.award).toBeUndefined();

    // Test 10-entry errorHistory cap
    for (let i = 0; i < 14; i++) {
      const res = applyPracticeResult(st, 'u1-ch02', { isParseError: false, correct: false, category: 'sign_flip', feedback: 'flip' }, `bad-${i}`, false);
      st = res.nextState;
    }
    expect(st.skills['u1-ch02'].errorHistory?.length).toBe(10);
    expect(st.currentStreak).toBe(0);

    // Master u1-ch01 (goal = 2) and verify 5-streak across u1-ch02 (goal = 3)
    for (let i = 0; i < 2; i++) {
      const res = applyPracticeResult(st, 'u1-ch01', { isParseError: false, correct: true, feedback: 'ok' }, 'ans', false);
      st = res.nextState;
      for (const a of res.awards) {
        if (a.milestoneKey) st.awardedMilestones[a.milestoneKey] = true;
      }
    }
    expect(st.skills['u1-ch01'].mastered).toBe(true);

    let sawStreak5 = false;
    for (let i = 0; i < 3; i++) {
      const res = applyPracticeResult(st, 'u1-ch02', { isParseError: false, correct: true, feedback: 'ok' }, 'ans', false);
      if (res.awards.some((a) => a.ruleKey === 'calc1_streak_5')) sawStreak5 = true;
      st = res.nextState;
    }
    expect(sawStreak5).toBe(true);
    expect(st.skills['u1-ch02'].mastered).toBe(true);

    // Revealed answers do not increment correct count or earn points
    const beforeRev = st.totalSolved;
    const revRes = applyPracticeResult(st, 'u1-ch03', { isParseError: false, correct: true, feedback: 'ok' }, 'ans', true);
    expect(revRes.nextState.totalSolved).toBe(beforeRev);
    expect(revRes.awards).toHaveLength(0);
  });
});

describe('Calculus 1 Server API & Sigma Currency Integration', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    const db = createDatabase(':memory:');
    const app = createApp(db);
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  const api = async (urlPath: string, method = 'GET', token?: string, body?: unknown) => {
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, data: (await res.json()) as Record<string, any> };
  };

  it('registers calculus1-course with sigma currency, awards σ points, and reports progressSummary', async () => {
    const tLogin = await api('/api/auth/login', 'POST', undefined, {
      accountNumber: '800001',
      password: 'Teach2026',
    });
    const tToken = tLogin.data.token as string;
    const appMeta = (tLogin.data.apps as Array<{ id: string; currencyCode: string; currencySymbol: string }>).find(
      (a) => a.id === 'calculus1-course'
    );
    expect(appMeta?.currencyCode).toBe('sigma');
    expect(appMeta?.currencySymbol).toBe('σ');

    const cls = await api('/api/classes', 'POST', tToken, {
      name: 'AP Calc 1',
      classSize: 1,
      enabledApps: ['calculus1-course'],
    });
    const classId = cls.data.class.id as string;
    const cred = cls.data.createdAccounts[0] as { accountNumber: string; password: string };

    const sLogin = await api('/api/auth/login', 'POST', undefined, {
      accountNumber: cred.accountNumber,
      password: cred.password,
    });
    const sToken = sLogin.data.token as string;

    const award = await api('/api/apps/calculus1-course/award', 'POST', sToken, {
      ruleKey: 'calc1_chapter_mastered',
      reason: 'Mastered Chapter 1',
    });
    expect(award.status).toBe(200);
    expect(award.data.currencyCode).toBe('sigma');
    expect(award.data.currencySymbol).toBe('σ');
    expect(award.data.wallets.sigma).toBe(20);

    const state = createInitialCalculus1State();
    state.chaptersWatchedCount = 1;
    state.chaptersMasteredCount = 1;
    state.totalSolved = 2;
    state.totalAttempts = 2;
    const save = await api('/api/apps/calculus1-course/state', 'PUT', sToken, { state });
    expect(save.status).toBe(200);

    const accounts = await api(`/api/classes/${classId}/accounts`, 'GET', tToken);
    expect(accounts.data.accounts[0].progressSummary['calculus1-course'].chaptersMasteredCount).toBe(1);
    expect(accounts.data.accounts[0].progressSummary['calculus1-course'].accuracyPct).toBe(100);
  });
});
