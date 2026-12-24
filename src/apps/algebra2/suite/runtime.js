import {
  parseNumInput,
  approxEq,
  gcd,
  normStr,
  simplifyRadicalInt,
} from './mathEval.ts';
import {
  MODULES,
  MODULE_LIST,
  escHtml,
  frac,
  rad,
  checkPracticeQuestionClient,
  checkDiagnosticStep,
  gradeAssessment,
  getSanitizedModule,
} from './grading.js';

const Curriculum = { MODULES, MODULE_LIST, getSanitizedModule, gradeAssessment, checkDiagnosticStep };

const STORAGE_KEY = 'alg2_standalone_progress_v1';
const TIER_RANK = { none: 0, bronze: 1, silver: 2, gold: 3 };
const TIER_POINTS = { none: 0, bronze: 10, silver: 20, gold: 35 };

export function createEmptySuiteState() {
  return {
    points: 0,
    practice: {},
    checklists: {},
    assessments: [],
    certificates: {},
    transactions: [],
    sourceKeys: {},
  };
}

function hydrateSuiteState(raw) {
  if (!raw || typeof raw !== 'object') return createEmptySuiteState();
  return {
    ...createEmptySuiteState(),
    ...raw,
    practice: raw.practice && typeof raw.practice === 'object' ? raw.practice : {},
    checklists: raw.checklists && typeof raw.checklists === 'object' ? raw.checklists : {},
    assessments: Array.isArray(raw.assessments) ? raw.assessments : [],
    certificates: raw.certificates && typeof raw.certificates === 'object' ? raw.certificates : {},
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    sourceKeys: raw.sourceKeys && typeof raw.sourceKeys === 'object' ? raw.sourceKeys : {},
  };
}

function computeTrophySummary(s) {
  const certs = Object.values(s.certificates || {});
  const sum = { certificates: certs.length, gold: 0, silver: 0, bronze: 0 };
  for (const c of certs) {
    if (c.trophy_tier === 'gold') sum.gold += 1;
    else if (c.trophy_tier === 'silver') sum.silver += 1;
    else if (c.trophy_tier === 'bronze') sum.bronze += 1;
  }
  return sum;
}

function cupTier(wrongCount) {
  if (wrongCount === 0) return 'gold';
  if (wrongCount === 1) return 'silver';
  if (wrongCount === 2) return 'bronze';
  return null;
}

export function summarizeSuiteForPlatform(rawState) {
  const s = hydrateSuiteState(rawState);
  let practiceSolved = 0;
  let practiceAttempts = 0;
  let assessmentCorrect = 0;
  let assessmentQuestions = 0;

  for (const a of s.assessments) {
    assessmentCorrect += Number(a.score || 0);
    assessmentQuestions += Number(a.total || 0);
  }

  const moduleSummaries = MODULE_LIST.map((m) => {
    const pMap = s.practice[m.id] || {};
    const mPracticeTotal = m.sections.reduce((acc, sec) => acc + sec.practice.length, 0);
    let mPracticeSolved = 0;
    let mPracticeAttempts = 0;
    for (const entry of Object.values(pMap)) {
      if (entry && entry.solved) mPracticeSolved += 1;
      mPracticeAttempts += Number(entry?.attempts || 0);
    }
    practiceSolved += mPracticeSolved;
    practiceAttempts += mPracticeAttempts;

    const certs = Object.values(s.certificates).filter((c) => c.module_id === m.id);
    const cups = { gold: 0, silver: 0, bronze: 0 };
    for (const c of certs) {
      if (c.trophy_tier === 'gold') cups.gold += 1;
      else if (c.trophy_tier === 'silver') cups.silver += 1;
      else if (c.trophy_tier === 'bronze') cups.bronze += 1;
    }

    const bestOf = (type) => {
      const list = s.assessments.filter((a) => a.module_id === m.id && a.assessment_type === type);
      if (!list.length) return null;
      const best = list.reduce((b, c) => (c.score > b.score ? c : b), list[0]);
      return { score: best.score, total: best.total };
    };

    return {
      id: m.id,
      number: m.number,
      shortTitle: m.shortTitle,
      practiceSolved: mPracticeSolved,
      practiceTotal: mPracticeTotal,
      certificates: certs.length,
      gold: cups.gold,
      silver: cups.silver,
      bronze: cups.bronze,
      bestDiag: bestOf('diagnostic'),
      bestTestA: bestOf('testA'),
      bestTestB: bestOf('testB'),
    };
  });

  const ts = computeTrophySummary(s);
  return {
    totalSolved: practiceSolved + assessmentCorrect,
    totalAttempts: practiceAttempts + assessmentQuestions,
    currentStreak: 0,
    bestStreak: 0,
    practiceSolved,
    practiceAttempts,
    assessmentCorrect,
    assessmentQuestions,
    points: s.points,
    certificates: ts.certificates,
    gold: ts.gold,
    silver: ts.silver,
    bronze: ts.bronze,
    moduleSummaries,
  };
}

export function mountAlgebra2Suite(mountContainer, options = {}) {
  const mode = options.mode === 'platform' ? 'platform' : 'standalone';
  const accountNumber =
    mode === 'platform'
      ? String(options.accountNumber || 'Student')
      : 'Self-Study';

  const RuntimeOpts = {
    mode,
    accountNumber,
    onBack: typeof options.onBack === 'function' ? options.onBack : null,
    onSaveState: typeof options.onSaveState === 'function' ? options.onSaveState : null,
    onAwardPoints: typeof options.onAwardPoints === 'function' ? options.onAwardPoints : null,
  };

  function pointsSymbol() {
    return mode === 'platform' ? 'α' : '⭐';
  }
  function formatPointsPill(pts) {
    return mode === 'platform' ? `α${pts} pts` : `⭐ ${pts} pts`;
  }
  function formatPointsAwardToast(delta) {
    return mode === 'platform' ? `α+${delta} Alpha earned!` : `⭐ +${delta} points earned!`;
  }

  // Render isolated wrapper, modal, and toast inside mountContainer
  mountContainer.innerHTML = `
    <div class="alg2-suite-root">
      <div class="alg2-app-inner"></div>
      <div class="modal-backdrop">
        <div class="modal-box">
          <div class="card-header">
            <h3 class="card-title alg2-modal-title">Details</h3>
            <button class="btn btn-sm alg2-modal-close">✕ Close</button>
          </div>
          <div class="alg2-modal-body"></div>
        </div>
      </div>
      <div class="app-toast" role="status" aria-live="polite"></div>
    </div>
  `;

  const appRootEl = mountContainer.querySelector('.alg2-app-inner');
  const modalBackdrop = mountContainer.querySelector('.modal-backdrop');
  const modalTitle = mountContainer.querySelector('.alg2-modal-title');
  const modalBody = mountContainer.querySelector('.alg2-modal-body');
  const modalCloseBtn = mountContainer.querySelector('.alg2-modal-close');
  const toastEl = mountContainer.querySelector('.app-toast');

  let disposed = false;
  let toastTimer = null;

  function showToast(msg) {
    if (disposed || !toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (!disposed) toastEl.classList.remove('show');
    }, 4500);
  }

  function openModal(title, contentNodeOrHtml) {
    if (disposed || !modalBackdrop) return;
    modalTitle.textContent = title;
    modalBody.innerHTML = '';
    if (typeof contentNodeOrHtml === 'string') {
      modalBody.innerHTML = contentNodeOrHtml;
    } else if (contentNodeOrHtml) {
      modalBody.appendChild(contentNodeOrHtml);
    }
    modalBackdrop.classList.add('show');
  }

  function closeModal() {
    if (modalBackdrop) modalBackdrop.classList.remove('show');
  }

  modalCloseBtn.onclick = closeModal;
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });

  // =========================================================================
  // STORE ADAPTER (Server-backed in platform mode, localStorage in standalone)
  // =========================================================================
  function loadInitialSuiteState() {
    if (mode === 'platform') {
      const incoming = options.initialState;
      if (incoming && incoming.suiteState) {
        return hydrateSuiteState(incoming.suiteState);
      }
      return createEmptySuiteState();
    }
    try {
      const raw = typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(STORAGE_KEY) : null;
      if (raw) {
        return hydrateSuiteState(JSON.parse(raw));
      }
    } catch {}
    return createEmptySuiteState();
  }

  let state = loadInitialSuiteState();

  function saveState() {
    if (mode === 'platform') {
      if (RuntimeOpts.onSaveState) {
        RuntimeOpts.onSaveState({
          ...summarizeSuiteForPlatform(state),
          suiteState: state,
        });
      }
      return;
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch {}
  }

  function resetState() {
    if (mode === 'platform') return;
    state = createEmptySuiteState();
    saveState();
  }

  function awardIdempotent(delta, reason, sourceKey) {
    if (!delta || state.sourceKeys[sourceKey]) return 0;
    state.sourceKeys[sourceKey] = true;
    state.points += delta;
    state.transactions.unshift({
      id: state.transactions.length + 1,
      delta,
      reason,
      created_at: new Date().toISOString(),
    });
    if (mode === 'platform' && RuntimeOpts.onAwardPoints) {
      Promise.resolve(RuntimeOpts.onAwardPoints(delta, reason, sourceKey)).catch(() => {});
    }
    return delta;
  }

  const API = {
    async listModules() {
      const modules = Curriculum.MODULE_LIST.map((m) => {
        const pMap = state.practice[m.id] || {};
        const practiceTotal = m.sections.reduce((s, sec) => s + sec.practice.length, 0);
        const practiceSolved = Object.values(pMap).filter((x) => x && x.solved).length;
        const certs = Object.values(state.certificates).filter((c) => c.module_id === m.id);
        const cups = { gold: 0, silver: 0, bronze: 0 };
        for (const c of certs) {
          if (c.trophy_tier === 'gold') cups.gold += 1;
          else if (c.trophy_tier === 'silver') cups.silver += 1;
          else if (c.trophy_tier === 'bronze') cups.bronze += 1;
        }
        const bestOf = (type) => {
          const list = state.assessments.filter((a) => a.module_id === m.id && a.assessment_type === type);
          return list.length ? list.reduce((b, c) => (c.score > b.score ? c : b), list[0]) : null;
        };
        return {
          id: m.id,
          number: m.number,
          title: m.title,
          shortTitle: m.shortTitle,
          subtitle: m.subtitle,
          sectionCount: m.sections.length,
          practiceTotal,
          practiceSolved,
          certificatesEarned: certs.length,
          cups,
          diagnostic: bestOf('diagnostic'),
          testA: bestOf('testA'),
          testB: bestOf('testB'),
        };
      });
      return { modules, points: state.points, trophySummary: computeTrophySummary(state) };
    },

    async getModule(modId) {
      const san = Curriculum.getSanitizedModule(modId);
      if (!san) throw new Error('Module not found.');
      const practiceState = state.practice[modId] || {};
      const checklist = state.checklists[modId] || san.checklistItems.map(() => false);
      const certificates = Object.values(state.certificates).filter((c) => c.module_id === modId);
      const attempts = state.assessments.filter((a) => a.module_id === modId);
      return { module: san, practiceState, checklist, certificates, attempts };
    },

    async checkPractice({ moduleId, sectionId: _secId, questionId, draft, solved }) {
      const mod = Curriculum.MODULES[moduleId];
      if (!mod) throw new Error('Module not found.');
      state.practice[moduleId] = state.practice[moduleId] || {};
      const prev = state.practice[moduleId][questionId];
      const finalSolved = Boolean(solved) || Boolean(prev && prev.solved);
      state.practice[moduleId][questionId] = {
        solved: finalSolved,
        attempts: (prev ? prev.attempts : 0) + 1,
        draft: draft || null,
      };
      let pointsAwarded = 0;
      if (finalSolved) {
        pointsAwarded = awardIdempotent(
          5,
          'Solved practice problem ' + questionId + ' (' + mod.shortTitle + ')',
          'practice:' + moduleId + ':' + questionId
        );
      }
      saveState();
      return { ok: true, solved: finalSolved, pointsAwarded, points: state.points };
    },

    async saveChecklist(modId, checklist) {
      state.checklists[modId] = checklist;
      saveState();
      return { ok: true, checklist };
    },

    async checkDiagnosticStep({ moduleId, qKey, level, answer, confidence }) {
      const conf = Number(confidence);
      if (!Number.isInteger(conf) || conf < 0 || conf > 5) {
        throw new Error('Please select your confidence level (0 to 5) before checking your answer.');
      }
      const res = Curriculum.checkDiagnosticStep(moduleId, String(qKey), level, answer);
      return { ...res, confidence: conf };
    },

    async submitAssessment({ moduleId, assessmentType, sectionId, answers }) {
      if (assessmentType === 'diagnostic') {
        for (const q of Curriculum.MODULES[moduleId].diagnostic || []) {
          const qKey = q.id || ('q' + q.num);
          const entry = answers && answers[qKey];
          const conf = entry && typeof entry === 'object' && !Array.isArray(entry) ? Number(entry.confidence) : NaN;
          if (!Number.isInteger(conf) || conf < 0 || conf > 5) {
            throw new Error('Please rate your confidence (0–5) on Question ' + (q.num || qKey) + '.');
          }
        }
      }
      const graded = Curriculum.gradeAssessment(moduleId, assessmentType, sectionId, answers || {});
      const mod = Curriculum.MODULES[moduleId];
      const now = new Date().toISOString();
      const attemptId = state.assessments.length + 1;
      state.assessments.unshift({
        id: attemptId,
        module_id: moduleId,
        assessment_type: assessmentType,
        section_id: graded.sectionId,
        section_title: graded.sectionTitle,
        score: graded.score,
        total: graded.total,
        wrong_count: graded.wrongCount,
        sectionBreakdown: graded.sectionBreakdown,
        diagnosticAnalytics: graded.diagnosticAnalytics || null,
        results: graded.results,
        submitted_at: now,
      });

      let pointsAwarded = 0;
      let certificate = null;
      let attemptTier = null;

      if (assessmentType === 'section_quiz') {
        pointsAwarded += awardIdempotent(
          50,
          'Completed review quiz: ' + mod.shortTitle + ' · ' + graded.sectionTitle,
          'review:' + moduleId + ':' + graded.sectionId
        );
        attemptTier = cupTier(graded.wrongCount);
        const cKey = moduleId + '_' + graded.sectionId;
        const ex = state.certificates[cKey];
        if (!ex) {
          state.certificates[cKey] = {
            id: 'CERT-' + moduleId.toUpperCase() + '-' + graded.sectionId.toUpperCase(),
            module_id: moduleId,
            section_id: graded.sectionId,
            section_title: graded.sectionTitle,
            best_score: graded.score,
            total: graded.total,
            best_wrong_count: graded.wrongCount,
            trophy_tier: attemptTier,
            earned_at: now,
            updated_at: now,
          };
          if (attemptTier) {
            pointsAwarded += awardIdempotent(
              TIER_POINTS[attemptTier],
              'Earned ' + attemptTier.toUpperCase() + ' Cup on ' + mod.shortTitle,
              'cup:' + moduleId + ':' + graded.sectionId + ':' + attemptTier
            );
          }
        } else {
          ex.best_score = Math.max(ex.best_score, graded.score);
          ex.best_wrong_count = Math.min(ex.best_wrong_count, graded.wrongCount);
          const oldT = ex.trophy_tier || 'none';
          const newT = attemptTier || 'none';
          if (TIER_RANK[newT] > TIER_RANK[oldT]) {
            ex.trophy_tier = attemptTier;
            pointsAwarded += awardIdempotent(
              TIER_POINTS[newT] - TIER_POINTS[oldT],
              'Upgraded to ' + newT.toUpperCase() + ' Cup on ' + mod.shortTitle,
              'cup:' + moduleId + ':' + graded.sectionId + ':' + newT
            );
          }
          ex.updated_at = now;
        }
        certificate = state.certificates[cKey];
      } else if (assessmentType === 'diagnostic') {
        pointsAwarded += awardIdempotent(
          75,
          'Completed ' + mod.shortTitle + ' Diagnostic',
          'diag:' + moduleId
        );
      } else if (assessmentType === 'testA' || assessmentType === 'testB') {
        const label = assessmentType === 'testA' ? 'Practice Test A' : 'Practice Test B';
        pointsAwarded += awardIdempotent(
          100,
          'Completed ' + mod.shortTitle + ' ' + label,
          'test:' + moduleId + ':' + assessmentType
        );
        const pct = graded.total > 0 ? graded.score / graded.total : 0;
        if (pct >= 0.8) {
          pointsAwarded += awardIdempotent(
            25,
            '80%+ Mastery Bonus on ' + mod.shortTitle + ' ' + label,
            'test80:' + moduleId + ':' + assessmentType
          );
        }
        if (graded.wrongCount === 0) {
          pointsAwarded += awardIdempotent(
            25,
            'Perfect Score Bonus on ' + mod.shortTitle + ' ' + label,
            'test100:' + moduleId + ':' + assessmentType
          );
        }
      }

      saveState();
      return {
        attemptId,
        moduleId,
        assessmentType,
        sectionId: graded.sectionId,
        sectionTitle: graded.sectionTitle,
        score: graded.score,
        total: graded.total,
        wrongCount: graded.wrongCount,
        sectionBreakdown: graded.sectionBreakdown,
        diagnosticAnalytics: graded.diagnosticAnalytics || null,
        results: graded.results,
        pointsAwarded,
        points: state.points,
        certificate,
        attemptTier,
        trophySummary: computeTrophySummary(state),
        submittedAt: now,
      };
    },

    async getAttempt(attemptId) {
      const a = state.assessments.find((x) => x.id === Number(attemptId));
      if (!a) throw new Error('Attempt not found.');
      const mod = Curriculum.MODULES[a.module_id];
      return {
        attemptId: a.id,
        moduleId: a.module_id,
        moduleTitle: mod ? mod.title : a.module_id,
        assessmentType: a.assessment_type,
        sectionId: a.section_id,
        sectionTitle: a.section_title,
        score: a.score,
        total: a.total,
        wrongCount: a.wrong_count,
        sectionBreakdown: a.sectionBreakdown || [],
        diagnosticAnalytics: a.diagnosticAnalytics || null,
        results: a.results || [],
        submittedAt: a.submitted_at,
      };
    },

    async getProfile() {
      const certs = Object.values(state.certificates);
      const catalog = [];
      for (const mod of Curriculum.MODULE_LIST) {
        for (const sec of mod.sections) {
          const earned = state.certificates[mod.id + '_' + sec.id] || null;
          catalog.push({
            moduleId: mod.id,
            moduleNumber: mod.number,
            moduleTitle: mod.title,
            moduleShortTitle: mod.shortTitle,
            sectionId: sec.id,
            sectionTitle: sec.title,
            earned,
          });
        }
      }
      return {
        accountNumber,
        points: state.points,
        trophySummary: computeTrophySummary(state),
        certificates: certs,
        trophyCatalog: catalog,
        recentAssessments: state.assessments.slice(0, 50),
        transactions: state.transactions.slice(0, 100),
      };
    },
  };

  // =========================================================================
  // SVG GRAPHS, 33 MANIPULATIVES & TROPHY CERTIFICATES
  // =========================================================================
  const { buildCoordinateSVG, buildParabolaSVG, getGridCoordFromClick } = (() => {
// Unified SVG Coordinate Graph Renderer (Mods 1–4)
function buildParabolaSVG(opts) {
  const {
    a = 1, b = 0, c = 0,
    size = 185,
    range = 6,
    dashed = false,
    shade = null,
    points = [],
    secant = null,
    showAxis = false,
    secondCurve = null,
    interactiveId = null,
    userPoints = [],
    drawUserCurve = false
  } = opts;

  const pad = 16;
  const plotW = size - 2 * pad;
  const toPx = (x) => pad + ((x + range) / (2 * range)) * plotW;
  const toPy = (y) => pad + ((range - y) / (2 * range)) * plotW;
  const clipId = 'clip_' + Math.random().toString(36).slice(2, 9);

  let gridLines = '';
  for (let v = -range; v <= range; v++) {
    const px = toPx(v).toFixed(1);
    const py = toPy(v).toFixed(1);
    const isZero = v === 0;
    gridLines += `<line x1="${px}" y1="${pad}" x2="${px}" y2="${size - pad}" stroke="${isZero ? '#0F172A' : '#E2E8F0'}" stroke-width="${isZero ? 1.5 : 1}"/>`;
    gridLines += `<line x1="${pad}" y1="${py}" x2="${size - pad}" y2="${py}" stroke="${isZero ? '#0F172A' : '#E2E8F0'}" stroke-width="${isZero ? 1.5 : 1}"/>`;
  }

  let axisLabels = '';
  if (size >= 140) {
    const tickFont = size < 200 ? 7.5 : 9;
    const tickYOff = size < 200 ? 10 : 12;
    const tickXOff = size < 200 ? 4 : 6;
    for (let v = -range; v <= range; v++) {
      if (v === 0 || v % 2 !== 0) continue;
      axisLabels += `<text x="${toPx(v)}" y="${toPy(0) + tickYOff}" font-size="${tickFont}" fill="#64748B" text-anchor="middle">${v}</text>`;
      axisLabels += `<text x="${toPx(0) - tickXOff}" y="${toPy(v) + 3}" font-size="${tickFont}" fill="#64748B" text-anchor="end">${v}</text>`;
    }
  }
  axisLabels += `<text x="${toPx(0) - 5}" y="${toPy(0) + 11}" font-size="9" font-weight="700" fill="#334155" text-anchor="end">0</text>`;

  const fn = (x) => a * x * x + b * x + c;
  let pathD = '';
  const step = 0.15;
  for (let x = -range - 2; x <= range + 2 + 1e-6; x += step) {
    const y = fn(x);
    const px = toPx(x).toFixed(1);
    const py = toPy(y).toFixed(1);
    pathD += (pathD === '' ? `M ${px} ${py}` : ` L ${px} ${py}`);
  }

  let shadeEl = '';
  if (shade) {
    let shadePathD = '';
    let shadeA = a;
    if (interactiveId) {
      const uniquePts = [];
      const seenX = new Set();
      (userPoints || []).forEach(pt => {
        if (!seenX.has(pt.x)) {
          seenX.add(pt.x);
          uniquePts.push(pt);
        }
      });
      if (uniquePts.length >= 3) {
        const [p1, p2, p3] = uniquePts;
        const x1 = p1.x, y1 = p1.y, x2 = p2.x, y2 = p2.y, x3 = p3.x, y3 = p3.y;
        const denom = (x1 - x2) * (x1 - x3) * (x2 - x3);
        if (Math.abs(denom) > 1e-6) {
          const fa = (x3 * (y2 - y1) + x2 * (y1 - y3) + x1 * (y3 - y2)) / denom;
          const fb = (x3 * x3 * (y1 - y2) + x2 * x2 * (y3 - y1) + x1 * x1 * (y2 - y3)) / denom;
          const fc = (x2 * x3 * (x2 - x3) * y1 + x3 * x1 * (x3 - x1) * y2 + x1 * x2 * (x1 - x2) * y3) / denom;
          if (Math.abs(fa) > 1e-6) {
            shadeA = fa;
            for (let x = -range - 2; x <= range + 2 + 1e-6; x += step) {
              const y = fa * x * x + fb * x + fc;
              const px = toPx(x).toFixed(1), py = toPy(y).toFixed(1);
              shadePathD += (shadePathD === '' ? `M ${px} ${py}` : ` L ${px} ${py}`);
            }
          }
        }
      }
    } else {
      shadePathD = pathD;
    }
    if (shadePathD) {
      let geom = shade;
      if (shade === 'inside') geom = shadeA > 0 ? 'above' : 'below';
      if (shade === 'outside') geom = shadeA > 0 ? 'below' : 'above';
      const bigTop = toPy(range + 15).toFixed(1);
      const bigBot = toPy(-range - 15).toFixed(1);
      const xLeft = toPx(-range - 2).toFixed(1);
      const xRight = toPx(range + 2).toFixed(1);
      const areaPath = geom === 'above'
        ? `${shadePathD} L ${xRight} ${bigTop} L ${xLeft} ${bigTop} Z`
        : `${shadePathD} L ${xRight} ${bigBot} L ${xLeft} ${bigBot} Z`;
      shadeEl = `<path d="${areaPath}" fill="rgba(79, 70, 229, 0.22)" stroke="none"/>`;
    }
  }

  let axisLine = '';
  if (showAxis && a !== 0) {
    const h = -b / (2 * a);
    if (h >= -range && h <= range) {
      const hx = toPx(h).toFixed(1);
      axisLine = `<line x1="${hx}" y1="${pad}" x2="${hx}" y2="${size - pad}" stroke="#0D9488" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    }
  }

  let secantEl = '';
  if (secant) {
    const x1p = toPx(secant.x1), y1p = toPy(secant.y1);
    const x2p = toPx(secant.x2), y2p = toPy(secant.y2);
    secantEl = `
      <line x1="${x1p}" y1="${y1p}" x2="${x2p}" y2="${y2p}" stroke="#D97706" stroke-width="2.5"/>
      <circle cx="${x1p}" cy="${y1p}" r="4.5" fill="#D97706" stroke="#fff" stroke-width="1.5"/>
      <circle cx="${x2p}" cy="${y2p}" r="4.5" fill="#D97706" stroke="#fff" stroke-width="1.5"/>
    `;
  }

  let ptsEl = '';
  points.forEach(p => {
    ptsEl += `<circle cx="${toPx(p.x).toFixed(1)}" cy="${toPy(p.y).toFixed(1)}" r="4.5" fill="${p.color || '#0D9488'}" stroke="#fff" stroke-width="1.5"/>`;
  });

  let userEl = '';
  let userCurveEl = '';
  if (userPoints && userPoints.length) {
    userPoints.forEach(p => {
      userEl += `<circle cx="${toPx(p.x).toFixed(1)}" cy="${toPy(p.y).toFixed(1)}" r="5" fill="#4F46E5" stroke="#fff" stroke-width="1.5"/>`;
    });
    if (drawUserCurve && userPoints.length >= 3) {
      const sorted = [...userPoints].sort((p, q) => p.x - q.x);
      let d = '';
      sorted.forEach((p, idx) => {
        d += (idx === 0 ? `M ${toPx(p.x).toFixed(1)} ${toPy(p.y).toFixed(1)}` : ` L ${toPx(p.x).toFixed(1)} ${toPy(p.y).toFixed(1)}`);
      });
      userCurveEl = `<path d="${d}" fill="none" stroke="#4F46E5" stroke-width="2" ${dashed ? 'stroke-dasharray="6 4"' : ''} opacity="0.65"/>`;
    }
  }

  const showModelCurve = !interactiveId;
  const curveEl = showModelCurve
    ? `<path d="${pathD}" fill="none" stroke="#1E1B4B" stroke-width="2.4" ${dashed ? 'stroke-dasharray="6 4"' : ''}/>`
    : '';

  let secondCurveEl = '';
  if (secondCurve) {
    let d2 = '';
    for (let x = -range - 2; x <= range + 2 + 1e-6; x += step) {
      const y2 = secondCurve.a * x * x + secondCurve.b * x + secondCurve.c;
      const px2 = toPx(x).toFixed(1), py2 = toPy(y2).toFixed(1);
      d2 += (d2 === '' ? `M ${px2} ${py2}` : ` L ${px2} ${py2}`);
    }
    secondCurveEl = `<path d="${d2}" fill="none" stroke="${secondCurve.color || '#E11D48'}" stroke-width="2.2" ${secondCurve.dashed ? 'stroke-dasharray="6 4"' : ''}/>`;
  }

  const cls = interactiveId ? 'svg-grid-interactive' : 'svg-thumb';
  const idAttr = interactiveId ? `id="${interactiveId}"` : '';

  return `<svg ${idAttr} class="${cls}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" data-range="${range}" data-pad="${pad}">
    <defs><clipPath id="${clipId}"><rect x="${pad}" y="${pad}" width="${plotW}" height="${plotW}"/></clipPath></defs>
    <rect x="${pad}" y="${pad}" width="${plotW}" height="${plotW}" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1"/>
    ${gridLines}
    <g clip-path="url(#${clipId})">
      ${shadeEl}
      ${axisLine}
      ${curveEl}
      ${secondCurveEl}
      ${userCurveEl}
      ${secantEl}
      ${ptsEl}
      ${userEl}
    </g>
    ${axisLabels}
  </svg>`;
}
function getGridCoordFromClick(svgEl, ev) {
  const rect = svgEl.getBoundingClientRect();
  const range = Number(svgEl.dataset.range || 6);
  const pad = Number(svgEl.dataset.pad || 16);
  const size = Number(svgEl.getAttribute('width') || 245);
  const plotW = size - 2 * pad;
  const cx = ((ev.clientX - rect.left) / rect.width) * size;
  const cy = ((ev.clientY - rect.top) / rect.height) * size;
  const gx = Math.round(((cx - pad) / plotW) * (2 * range) - range);
  const gy = Math.round(range - ((cy - pad) / plotW) * (2 * range));
  if (gx < -range || gx > range || gy < -range || gy > range) return null;
  return { x: gx, y: gy };
}

// General Coordinate Graph Renderer (Linear, Linear Inequalities, Piecewise, Discrete, Polynomials, Abs, Systems of Inequalities)
function buildCoordinateSVG(spec, size = 185) {
  if (!spec) return '';
  if (!spec.kind || spec.kind === 'parabola') {
    return buildParabolaSVG({ ...spec, size });
  }

  const range = spec.range || 5;
  const pad = 16;
  const plotW = size - 2 * pad;
  const toPx = (x) => pad + ((x + range) / (2 * range)) * plotW;
  const toPy = (y) => pad + ((range - y) / (2 * range)) * plotW;
  const clipId = 'gclip_' + Math.random().toString(36).slice(2, 9);

  let gridLines = '';
  for (let v = -range; v <= range; v++) {
    const px = toPx(v).toFixed(1);
    const py = toPy(v).toFixed(1);
    const isZero = v === 0;
    gridLines += `<line x1="${px}" y1="${pad}" x2="${px}" y2="${size - pad}" stroke="${isZero ? '#0F172A' : '#E2E8F0'}" stroke-width="${isZero ? 1.5 : 1}"/>`;
    gridLines += `<line x1="${pad}" y1="${py}" x2="${size - pad}" y2="${py}" stroke="${isZero ? '#0F172A' : '#E2E8F0'}" stroke-width="${isZero ? 1.5 : 1}"/>`;
  }

  let axisLabels = '';
  if (size >= 140) {
    const tickFont = size < 200 ? 7.5 : 9;
    const tickYOff = size < 200 ? 10 : 12;
    const tickXOff = size < 200 ? 4 : 6;
    for (let v = -range; v <= range; v++) {
      if (v === 0 || v % 2 !== 0) continue;
      axisLabels += `<text x="${toPx(v)}" y="${toPy(0) + tickYOff}" font-size="${tickFont}" fill="#64748B" text-anchor="middle">${v}</text>`;
      axisLabels += `<text x="${toPx(0) - tickXOff}" y="${toPy(v) + 3}" font-size="${tickFont}" fill="#64748B" text-anchor="end">${v}</text>`;
    }
  }
  axisLabels += `<text x="${toPx(0) - 5}" y="${toPy(0) + 11}" font-size="9" font-weight="700" fill="#334155" text-anchor="end">0</text>`;

  let content = '';

  if (spec.kind === 'linear' || spec.kind === 'linearIneq') {
    const m = spec.m ?? 1;
    const b = spec.b ?? 0;
    const xL = -range - 1, xR = range + 1;
    const yL = m * xL + b, yR = m * xR + b;

    if (spec.kind === 'linearIneq' && spec.shade) {
      const topY = toPy(range + 10).toFixed(1);
      const botY = toPy(-range - 10).toFixed(1);
      const edgeY = spec.shade === 'above' ? topY : botY;
      const poly = `M ${toPx(xL).toFixed(1)} ${toPy(yL).toFixed(1)} L ${toPx(xR).toFixed(1)} ${toPy(yR).toFixed(1)} L ${toPx(xR).toFixed(1)} ${edgeY} L ${toPx(xL).toFixed(1)} ${edgeY} Z`;
      content += `<path d="${poly}" fill="rgba(79, 70, 229, 0.24)"/>`;
    }
    content += `<line x1="${toPx(xL).toFixed(1)}" y1="${toPy(yL).toFixed(1)}" x2="${toPx(xR).toFixed(1)}" y2="${toPy(yR).toFixed(1)}" stroke="#1E1B4B" stroke-width="2.4" ${spec.dashed ? 'stroke-dasharray="6 4"' : ''}/>`;
    (spec.points || []).forEach(pt => {
      content += `<circle cx="${toPx(pt.x).toFixed(1)}" cy="${toPy(pt.y).toFixed(1)}" r="4.5" fill="${pt.color || '#0D9488'}" stroke="#fff" stroke-width="1.5"/>`;
    });
  } else if (spec.kind === 'discrete') {
    (spec.points || []).forEach(pt => {
      const [px, py] = Array.isArray(pt) ? pt : [pt.x, pt.y];
      content += `<circle cx="${toPx(px).toFixed(1)}" cy="${toPy(py).toFixed(1)}" r="4.8" fill="#4F46E5" stroke="#fff" stroke-width="1.5"/>`;
    });
  } else if (spec.kind === 'poly') {
    const coeffs = spec.coeffs || [1, 0, 0];
    const evalPoly = (x) => {
      let sum = 0;
      for (let i = 0; i < coeffs.length; i++) {
        sum = sum * x + coeffs[i];
      }
      return sum;
    };
    let d = '';
    for (let x = -range - 1; x <= range + 1 + 1e-6; x += 0.1) {
      const px = toPx(x).toFixed(1);
      const py = toPy(evalPoly(x)).toFixed(1);
      d += (d === '' ? `M ${px} ${py}` : ` L ${px} ${py}`);
    }
    content += `<path d="${d}" fill="none" stroke="#1E1B4B" stroke-width="2.4"/>`;
  } else if (spec.kind === 'abs') {
    const { a = 1, h = 0, k = 0 } = spec;
    let d = '';
    for (let x = -range - 1; x <= range + 1 + 1e-6; x += 0.2) {
      const y = a * Math.abs(x - h) + k;
      const px = toPx(x).toFixed(1), py = toPy(y).toFixed(1);
      d += (d === '' ? `M ${px} ${py}` : ` L ${px} ${py}`);
    }
    content += `<path d="${d}" fill="none" stroke="#1E1B4B" stroke-width="2.4"/>`;
    content += `<circle cx="${toPx(h).toFixed(1)}" cy="${toPy(k).toFixed(1)}" r="4" fill="#4F46E5" stroke="#fff" stroke-width="1.2"/>`;
  } else if (spec.kind === 'piecewise') {
    for (const pc of (spec.pieces || [])) {
      const y1 = pc.m * pc.xMin + pc.b;
      const y2 = pc.m * pc.xMax + pc.b;
      content += `<line x1="${toPx(pc.xMin).toFixed(1)}" y1="${toPy(y1).toFixed(1)}" x2="${toPx(pc.xMax).toFixed(1)}" y2="${toPy(y2).toFixed(1)}" stroke="#0D9488" stroke-width="2.6"/>`;
      if (pc.openStart) {
        content += `<circle cx="${toPx(pc.xMin).toFixed(1)}" cy="${toPy(y1).toFixed(1)}" r="4.5" fill="#fff" stroke="#0D9488" stroke-width="2.2"/>`;
      } else if (pc.closedStart) {
        content += `<circle cx="${toPx(pc.xMin).toFixed(1)}" cy="${toPy(y1).toFixed(1)}" r="4.5" fill="#0D9488"/>`;
      }
      if (pc.openEnd) {
        content += `<circle cx="${toPx(pc.xMax).toFixed(1)}" cy="${toPy(y2).toFixed(1)}" r="4.5" fill="#fff" stroke="#0D9488" stroke-width="2.2"/>`;
      } else if (pc.closedEnd) {
        content += `<circle cx="${toPx(pc.xMax).toFixed(1)}" cy="${toPy(y2).toFixed(1)}" r="4.5" fill="#0D9488"/>`;
      }
    }
  } else if (spec.kind === 'sysIneq') {
    const evalLineIneq = (l, x, y) => {
      const lhs = l.a * x + l.b * y;
      if (l.op === '<=') return lhs <= l.c + 1e-6;
      if (l.op === '<') return lhs < l.c;
      if (l.op === '>=') return lhs >= l.c - 1e-6;
      return lhs > l.c;
    };
    const drawLine = (l, color) => {
      if (Math.abs(l.b) < 1e-6) {
        const xv = l.c / l.a;
        const px = toPx(xv).toFixed(1);
        return `<line x1="${px}" y1="${pad}" x2="${px}" y2="${size - pad}" stroke="${color}" stroke-width="2.2" ${l.dashed ? 'stroke-dasharray="6 4"' : ''}/>`;
      }
      const x1 = -range - 1, x2 = range + 1;
      const y1 = (l.c - l.a * x1) / l.b;
      const y2 = (l.c - l.a * x2) / l.b;
      return `<line x1="${toPx(x1).toFixed(1)}" y1="${toPy(y1).toFixed(1)}" x2="${toPx(x2).toFixed(1)}" y2="${toPy(y2).toFixed(1)}" stroke="${color}" stroke-width="2.2" ${l.dashed ? 'stroke-dasharray="6 4"' : ''}/>`;
    };
    // Rasterize overlap region crisply onto a fine grid inside plotW
    const cells = 28;
    const cellW = plotW / cells;
    for (let i = 0; i < cells; i++) {
      for (let j = 0; j < cells; j++) {
        const gx = -range + ((i + 0.5) / cells) * (2 * range);
        const gy = range - ((j + 0.5) / cells) * (2 * range);
        if (evalLineIneq(spec.l1, gx, gy) && evalLineIneq(spec.l2, gx, gy)) {
          content += `<rect x="${(pad + i * cellW).toFixed(1)}" y="${(pad + j * cellW).toFixed(1)}" width="${(cellW + 0.6).toFixed(1)}" height="${(cellW + 0.6).toFixed(1)}" fill="rgba(79, 70, 229, 0.25)"/>`;
        }
      }
    }
    content += drawLine(spec.l1, '#1E1B4B');
    content += drawLine(spec.l2, '#0D9488');
  }

  return `<svg class="svg-thumb" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <defs><clipPath id="${clipId}"><rect x="${pad}" y="${pad}" width="${plotW}" height="${plotW}"/></clipPath></defs>
    <rect x="${pad}" y="${pad}" width="${plotW}" height="${plotW}" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1"/>
    ${gridLines}
    <g clip-path="url(#${clipId})">${content}</g>
    ${axisLabels}
  </svg>`;
}

    return { buildCoordinateSVG, buildParabolaSVG, getGridCoordFromClick };
  })();

  const { renderManipulative } = (() => {


// =========================================================================
// STATE OBJECTS FOR INTERACTIVE MANIPULATIVES
// =========================================================================
const Lab3State = {
  featSub: 'curve', mode: 'vertex',
  a: 1, h: 2, k: -4,
  sa: -2, sb: 8, sc: 3,
  root1: -2, root2: 6,
  mmA: -2, mmB: 8, mmC: 3,
  formTab: 'box',
  boxA: 3, boxP: 2, boxQ: -1, boxK: 5, boxLeft: 3,
  chkKind: 'vertex', chkVA: 1, chkVH: 4, chkVK: -3, chkFA: 1, chkR1: -1, chkR2: 5, chkSA: 2, chkSB: -8, chkSC: 5,
  arocA: 1, arocB: -2, arocC: 3, x1: -1, x2: 3,
  facMode: 'presets', facPreset: 0,
  cxA: 4, cxB: 5, cxC: -6, cxM: 8, cxN: -3,
  radVal: -45, selectedSq: 9,
  ctsB: 8, ctsLeftConst: 5, ctsRight: 0,
  qfA: 2, qfB: -8, qfC: 3, qfRHS: 0, setZeroGate: true,
  eqPreset: 0, userPts: [],
  ineqOp: '<=', ineqA: -1, ineqB: 4, ineqC: -1, userLine: 'SOLID', userShade: 'Inside',
  errView: 'uncentered', errSym: '<'
};
const Lab1State = {
  linIdx: 0,
  intRate: -15, intStart: 60,
  domKind: 'parabola',
  featSub: 'parabola',
  symKind: 'even',
  ta: -2, th: 3, tk: 4,
  pwLeftOp: '<', pwRightOp: '>=',
  ineqM: -2, ineqB: 3, ineqOp: '>='
};
const Lab2State = {
  eqA: -3, eqH: 4, eqC: 15,
  litB: 4,
  absA: 2, absH: 3, absK: 4, absOp: '>',
  stdA: 3, stdB: -4, stdC: 12,
  p1x: -2, p1y: 1, p2x: 4, p2y: 5,
  sysType: 'independent',
  s3x: 1, s3y: 2, s3z: 3,
  siOp1: '<=', siOp2: '>'
};
const Lab4State = {
  deg: 3, lc: -2, terms: 2,
  ebDeg: 3, ebSign: -1,
  opMode: 'sub',
  multA: 2, multB: -3,
  synRoot: 2, synZero: true,
  ldShowRem: true
};

const FAC_PRESETS = [
  { label: '6x² + 13x - 5 = 0', gcf: '', a: 6, b: 13, c: -5, m: 15, n: -2, box: ['6x²', '15x', '-2x', '-5'], fac: '(2x + 5)(3x - 1) = 0', roots: 'x = -5/2, x = 1/3' },
  { label: '10x² - 5x - 15 = 0 (GCF)', gcf: '5(2x² - x - 3) = 0', a: 2, b: -1, c: -3, m: -3, n: 2, box: ['2x²', '-3x', '2x', '-3'], fac: '5(2x - 3)(x + 1) = 0', roots: 'x = 3/2, x = -1' },
  { label: '15x³ - 5x² - 50x (Cubic)', gcf: '5x(3x² - x - 10)', a: 3, b: -1, c: -10, m: -6, n: 5, box: ['3x²', '-6x', '5x', '-10'], fac: '5x(x - 2)(3x + 5)', roots: 'Keep 5x in front!' },
  { label: '16x³ + 24x² - 40x (Cubic)', gcf: '8x(2x² + 3x - 5)', a: 2, b: 3, c: -5, m: 5, n: -2, box: ['2x²', '5x', '-2x', '-5'], fac: '8x(2x + 5)(x - 1)', roots: 'Keep 8x in front!' }
];

const GRAPH_PRESETS = [
  { label: 'f(x) = -2(x + 1)² + 6', a: -2, b: -4, c: 4, h: -1, k: 6 },
  { label: 'f(x) = x² - 6x + 5', a: 1, b: -6, c: 5, h: 3, k: -4 },
  { label: 'f(x) = 2x² - 8x + 5', a: 2, b: -8, c: 5, h: 2, k: -3 }
];

// =========================================================================
// DISPATCHER
// =========================================================================
function renderManipulative(manipId, container, rerender) {
  const map = {
    // Module 3 (All 11 wholesale)
    m3_features: renderM3_Features,
    m3_maxmin: renderM3_MaxMin,
    m3_forms: renderM3_Forms,
    m3_aroc: renderM3_AROC,
    m3_factor: renderM3_Factor,
    m3_complex: renderM3_Complex,
    m3_cts: renderM3_CTS,
    m3_qf: renderM3_QF,
    m3_graph: renderM3_Graph,
    m3_ineq: renderM3_Ineq,
    m3_errors: renderM3_Errors,
    // Module 1
    m1_linear: renderM1_Linear,
    m1_intercepts: renderM1_Intercepts,
    m1_domrange: renderM1_DomRange,
    m1_features: renderM1_Features,
    m1_symmetry: renderM1_Symmetry,
    m1_transform: renderM1_Transform,
    m1_piecewise: renderM1_Piecewise,
    m1_ineq: renderM1_Ineq,
    // Module 2
    m2_eq: renderM2_Eq,
    m2_literal: renderM2_Literal,
    m2_abs: renderM2_Abs,
    m2_forms: renderM2_Forms,
    m2_linebuilder: renderM2_LineBuilder,
    m2_sys2: renderM2_Sys2,
    m2_sys3: renderM2_Sys3,
    m2_sysineq: renderM2_SysIneq,
    // Module 4
    m4_classify: renderM4_Classify,
    m4_endbehavior: renderM4_EndBehavior,
    m4_polyops: renderM4_PolyOps,
    m4_polymult: renderM4_PolyMult,
    m4_synth: renderM4_Synth,
    m4_longdiv: renderM4_LongDiv
  };
  const fn = map[manipId];
  if (fn) fn(container, rerender);
  else container.innerHTML = `<div class="card"><h3 class="card-title">Interactive Concept Helper</h3><p>Use the hints and worked steps to solve each question on the right.</p></div>`;
}

// =========================================================================
// MODULE 3 MANIPULATIVES (WHOLESALE)
// =========================================================================
function renderM3_Features(col, rerender) {
  const s = Lab3State;
  if (s.featSub === 'roots') {
    const mid = (s.root1 + s.root2) / 2;
    const sumR = s.root1 + s.root2;
    const prodR = s.root1 * s.root2;
    const upA = 0.25, upB = -0.25 * sumR, upC = 0.25 * prodR;
    const dnA = -0.25, dnB = 0.25 * sumR, dnC = -0.25 * prodR;
    const upVy = upA * mid * mid + upB * mid + upC;
    const dnVy = dnA * mid * mid + dnB * mid + dnC;

    col.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Roots-Midpoint &amp; Feature Explorer</h3>
          <div style="display:flex;gap:6px">
            <button class="btn btn-sm" id="m3f-curve">Features Explorer</button>
            <button class="btn btn-sm btn-teal" id="m3f-roots">Roots Midpoint</button>
          </div>
        </div>
        <div class="grid-2" style="margin-bottom:10px">
          <label style="font-size:0.82rem;font-weight:700">Root 1 (r₁)<br><input id="m3f-r1" class="compact" type="number" min="-5" max="5" value="${s.root1}"></label>
          <label style="font-size:0.82rem;font-weight:700">Root 2 (r₂)<br><input id="m3f-r2" class="compact" type="number" min="-5" max="5" value="${s.root2}"></label>
        </div>
        <div style="display:flex;justify-content:center;margin:10px 0">
          ${buildParabolaSVG({
            a: upA, b: upB, c: upC, size: 245, range: 6, showAxis: true,
            secondCurve: { a: dnA, b: dnB, c: dnC, color: '#E11D48', dashed: true },
            points: [
              { x: s.root1, y: 0, color: '#0D9488' },
              { x: s.root2, y: 0, color: '#0D9488' },
              { x: mid, y: upVy, color: '#4F46E5' },
              { x: mid, y: dnVy, color: '#E11D48' }
            ]
          })}
        </div>
        <div class="math-block" style="font-size:0.94rem">
          Axis of Symmetry: x = (${s.root1} + ${s.root2}) / 2 = <strong>${mid.toFixed(1).replace(/\.0$/, '')}</strong>
        </div>
        <div class="manip-tip">Middle of two roots = (r₁ + r₂) / 2. Both up and down curves share these roots—only the <strong>middle line</strong> is guaranteed.</div>
      </div>`;
    col.querySelector('#m3f-curve').onclick = () => { s.featSub = 'curve'; rerender(); };
    col.querySelector('#m3f-roots').onclick = () => { s.featSub = 'roots'; rerender(); };
    col.querySelector('#m3f-r1').onchange = (e) => { s.root1 = Number(e.target.value) || 0; rerender(); };
    col.querySelector('#m3f-r2').onchange = (e) => { s.root2 = Number(e.target.value) || 0; rerender(); };
    return;
  }

  const a = s.mode === 'vertex' ? s.a : s.sa;
  const b = s.mode === 'vertex' ? -2 * s.a * s.h : s.sb;
  const c = s.mode === 'vertex' ? s.a * s.h * s.h + s.k : s.sc;
  const vx = a !== 0 ? (-b / (2 * a)) : 0;
  const vy = a * vx * vx + b * vx + c;
  const disc = b * b - 4 * a * c;
  const realCount = disc > 1e-9 ? 2 : (Math.abs(disc) <= 1e-9 ? 1 : 0);
  const eqLabel = s.mode === 'vertex'
    ? `f(x) = ${s.a}(x ${s.h >= 0 ? '- ' + s.h : '+ ' + Math.abs(s.h)})² ${s.k >= 0 ? '+ ' + s.k : '- ' + Math.abs(s.k)}`
    : `f(x) = ${s.sa}x² ${s.sb >= 0 ? '+ ' + s.sb : '- ' + Math.abs(s.sb)}x ${s.sc >= 0 ? '+ ' + s.sc : '- ' + Math.abs(s.sc)}`;

  col.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Parabola Features Explorer</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-sm btn-teal" id="m3f-curve">Features Explorer</button>
          <button class="btn btn-sm" id="m3f-roots">Roots Midpoint</button>
        </div>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:10px">
        <button class="btn btn-sm ${s.mode === 'vertex' ? 'btn-primary' : ''}" id="m3f-vmode">Vertex Form</button>
        <button class="btn btn-sm ${s.mode === 'standard' ? 'btn-primary' : ''}" id="m3f-smode">Standard Signs (a, c)</button>
      </div>
      <div class="math-block">${eqLabel}</div>
      <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start;margin-top:10px">
        <div>${buildParabolaSVG({ a, b, c, size: 225, range: 6, showAxis: true, points: [{ x: vx, y: vy, color: '#4F46E5' }, { x: 0, y: c, color: '#0D9488' }] })}</div>
        <div style="flex:1;min-width:185px">
          ${s.mode === 'vertex' ? `
            <div class="slider-row"><label>a =</label><input id="m3f-sl1" type="range" min="-3" max="3" step="0.5" value="${s.a}"><span class="slider-val">${s.a}</span></div>
            <div class="slider-row"><label>h =</label><input id="m3f-sl2" type="range" min="-4" max="4" step="1" value="${s.h}"><span class="slider-val">${s.h}</span></div>
            <div class="slider-row"><label>k =</label><input id="m3f-sl3" type="range" min="-5" max="5" step="1" value="${s.k}"><span class="slider-val">${s.k}</span></div>
          ` : `
            <div class="slider-row"><label>a =</label><input id="m3f-sl1" type="range" min="-3" max="3" step="1" value="${s.sa}"><span class="slider-val">${s.sa}</span></div>
            <div class="slider-row"><label>b =</label><input id="m3f-sl2" type="range" min="-8" max="8" step="1" value="${s.sb}"><span class="slider-val">${s.sb}</span></div>
            <div class="slider-row"><label>c =</label><input id="m3f-sl3" type="range" min="-5" max="5" step="1" value="${s.sc}"><span class="slider-val">${s.sc}</span></div>
          `}
          <div style="font-size:0.85rem;line-height:1.7;margin-top:8px">
            <div>Vertex: <strong>(${vx.toFixed(1).replace(/\.0$/, '')}, ${vy.toFixed(1).replace(/\.0$/, '')})</strong></div>
            <div>Opens: <strong>${a > 0 ? 'Upward (Min)' : 'Downward (Max)'}</strong></div>
            <div>y-int (0, c): <strong>(0, ${c.toFixed(1).replace(/\.0$/, '')})</strong></div>
            <div>Real Solutions: <strong>${realCount}</strong></div>
          </div>
        </div>
      </div>
      <div class="manip-tip"><strong>c</strong> is the y-intercept. Slide <strong>a</strong>, <strong>c</strong>, and <strong>k</strong> to see how x-intercepts change.</div>
    </div>`;
  col.querySelector('#m3f-curve').onclick = () => { s.featSub = 'curve'; rerender(); };
  col.querySelector('#m3f-roots').onclick = () => { s.featSub = 'roots'; rerender(); };
  col.querySelector('#m3f-vmode').onclick = () => { s.mode = 'vertex'; rerender(); };
  col.querySelector('#m3f-smode').onclick = () => { s.mode = 'standard'; rerender(); };
  col.querySelector('#m3f-sl1').oninput = (e) => {
    const v = Number(e.target.value);
    if (v !== 0) { if (s.mode === 'vertex') s.a = v; else s.sa = v; rerender(); }
  };
  col.querySelector('#m3f-sl2').oninput = (e) => { if (s.mode === 'vertex') s.h = Number(e.target.value); else s.sb = Number(e.target.value); rerender(); };
  col.querySelector('#m3f-sl3').oninput = (e) => { if (s.mode === 'vertex') s.k = Number(e.target.value); else s.sc = Number(e.target.value); rerender(); };
}

function renderM3_MaxMin(col, rerender) {
  const s = Lab3State;
  const a = s.mmA || 1, b = s.mmB, c = s.mmC;
  const vx = -b / (2 * a);
  const vy = a * vx * vx + b * vx + c;
  col.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">Two-Step Highest / Lowest Point Tool</h3>
        <span class="badge badge-teal">X Finds Where · Y Finds Value</span>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
        <button class="btn btn-sm" id="mm-p1">y = -2x² + 8x + 3</button>
        <button class="btn btn-sm" id="mm-p2">y = x² - 8x + 11</button>
        <button class="btn btn-sm" id="mm-p3">y = 2x² - 12x + 11</button>
      </div>
      <div class="grid-3" style="margin-bottom:10px">
        <label style="font-size:0.78rem;font-weight:700">a<br><input id="mm-a" class="compact" type="number" value="${a}"></label>
        <label style="font-size:0.78rem;font-weight:700">b<br><input id="mm-b" class="compact" type="number" value="${b}"></label>
        <label style="font-size:0.78rem;font-weight:700">c<br><input id="mm-c" class="compact" type="number" value="${c}"></label>
      </div>
      <div class="math-block">y = ${a}x² ${b >= 0 ? '+ ' + b : '- ' + Math.abs(b)}x ${c >= 0 ? '+ ' + c : '- ' + Math.abs(c)}</div>
      <div style="display:flex;justify-content:center;margin:10px 0">
        ${buildParabolaSVG({ a, b, c, size: 215, range: 6, showAxis: true, points: [{ x: vx, y: vy, color: '#4F46E5' }] })}
      </div>
      <div class="two-box-grid">
        <div class="organizer-box"><div class="box-label">Where? (x = -b/2a)</div><div class="math">x = ${vx.toFixed(2).replace(/\.00$/, '')}</div></div>
        <div class="organizer-box" style="border-color:var(--teal);background:#F0FDFA"><div class="box-label">${a > 0 ? 'Minimum' : 'Maximum'} (y)</div><div class="math">${vy.toFixed(2).replace(/\.00$/, '')}</div></div>
      </div>
      <div class="manip-tip">First find <strong>x</strong>, then plug <strong>x</strong> back in for the actual <strong>${a > 0 ? 'Minimum' : 'Maximum'} (y)</strong>.</div>
    </div>`;
  col.querySelector('#mm-p1').onclick = () => { Object.assign(s, { mmA: -2, mmB: 8, mmC: 3 }); rerender(); };
  col.querySelector('#mm-p2').onclick = () => { Object.assign(s, { mmA: 1, mmB: -8, mmC: 11 }); rerender(); };
  col.querySelector('#mm-p3').onclick = () => { Object.assign(s, { mmA: 2, mmB: -12, mmC: 11 }); rerender(); };
  col.querySelector('#mm-a').onchange = (e) => { const v = Number(e.target.value); if (v !== 0) { s.mmA = v; rerender(); } };
  col.querySelector('#mm-b').onchange = (e) => { s.mmB = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#mm-c').onchange = (e) => { s.mmC = Number(e.target.value) || 0; rerender(); };
}

function renderM3_Forms(col, rerender) {
  const s = Lab3State;
  if (s.formTab === 'checker') {
    let vx = 0, vy = 0, expr = '';
    if (s.chkKind === 'vertex') {
      vx = s.chkVH; vy = s.chkVK;
      expr = `y = ${s.chkVA}(x ${vx >= 0 ? '- ' + vx : '+ ' + Math.abs(vx)})² ${vy >= 0 ? '+ ' + vy : '- ' + Math.abs(vy)}`;
    } else if (s.chkKind === 'factored') {
      vx = (s.chkR1 + s.chkR2) / 2;
      vy = s.chkFA * (vx - s.chkR1) * (vx - s.chkR2);
      expr = `y = ${s.chkFA}(x ${s.chkR1 >= 0 ? '- ' + s.chkR1 : '+ ' + Math.abs(s.chkR1)})(x ${s.chkR2 >= 0 ? '- ' + s.chkR2 : '+ ' + Math.abs(s.chkR2)})`;
    } else {
      const sa = s.chkSA || 1;
      vx = -s.chkSB / (2 * sa);
      vy = sa * vx * vx + s.chkSB * vx + s.chkSC;
      expr = `y = ${sa}x² ${s.chkSB >= 0 ? '+ ' + s.chkSB : '- ' + Math.abs(s.chkSB)}x ${s.chkSC >= 0 ? '+ ' + s.chkSC : '- ' + Math.abs(s.chkSC)}`;
    }
    col.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Form-to-Vertex Checker</h3>
          <div style="display:flex;gap:6px">
            <button class="btn btn-sm" id="m3bx-box">2×2 Area Box</button>
            <button class="btn btn-sm btn-teal" id="m3bx-chk">Vertex Checker</button>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
          <button class="btn btn-sm ${s.chkKind === 'vertex' ? 'btn-primary' : ''}" id="chk-v">Vertex Form</button>
          <button class="btn btn-sm ${s.chkKind === 'factored' ? 'btn-primary' : ''}" id="chk-f">Factored Form</button>
          <button class="btn btn-sm ${s.chkKind === 'standard' ? 'btn-primary' : ''}" id="chk-s">Standard Form</button>
        </div>
        <div class="grid-3">
          ${s.chkKind === 'vertex' ? `
            <label style="font-size:0.78rem">a<br><input id="c1" class="compact" type="number" value="${s.chkVA}"></label>
            <label style="font-size:0.78rem">h<br><input id="c2" class="compact" type="number" value="${s.chkVH}"></label>
            <label style="font-size:0.78rem">k<br><input id="c3" class="compact" type="number" value="${s.chkVK}"></label>
          ` : s.chkKind === 'factored' ? `
            <label style="font-size:0.78rem">a<br><input id="c1" class="compact" type="number" value="${s.chkFA}"></label>
            <label style="font-size:0.78rem">r₁<br><input id="c2" class="compact" type="number" value="${s.chkR1}"></label>
            <label style="font-size:0.78rem">r₂<br><input id="c3" class="compact" type="number" value="${s.chkR2}"></label>
          ` : `
            <label style="font-size:0.78rem">a<br><input id="c1" class="compact" type="number" value="${s.chkSA}"></label>
            <label style="font-size:0.78rem">b<br><input id="c2" class="compact" type="number" value="${s.chkSB}"></label>
            <label style="font-size:0.78rem">c<br><input id="c3" class="compact" type="number" value="${s.chkSC}"></label>
          `}
        </div>
        <div class="math-block" style="margin-top:10px">${expr}</div>
        <div class="two-box-grid">
          <div class="organizer-box"><div class="box-label">Axis x</div><div class="math">${vx.toFixed(2).replace(/\.00$/, '')}</div></div>
          <div class="organizer-box"><div class="box-label">Vertex (h, k)</div><div class="math">(${vx.toFixed(2).replace(/\.00$/, '')}, ${vy.toFixed(2).replace(/\.00$/, '')})</div></div>
        </div>
      </div>`;
    col.querySelector('#m3bx-box').onclick = () => { s.formTab = 'box'; rerender(); };
    col.querySelector('#m3bx-chk').onclick = () => { s.formTab = 'checker'; rerender(); };
    col.querySelector('#chk-v').onclick = () => { s.chkKind = 'vertex'; rerender(); };
    col.querySelector('#chk-f').onclick = () => { s.chkKind = 'factored'; rerender(); };
    col.querySelector('#chk-s').onclick = () => { s.chkKind = 'standard'; rerender(); };
    const i1 = col.querySelector('#c1'), i2 = col.querySelector('#c2'), i3 = col.querySelector('#c3');
    i1.onchange = () => { const v = Number(i1.value) || 1; if (s.chkKind === 'vertex') s.chkVA = v; else if (s.chkKind === 'factored') s.chkFA = v; else if (v !== 0) s.chkSA = v; rerender(); };
    i2.onchange = () => { const v = Number(i2.value) || 0; if (s.chkKind === 'vertex') s.chkVH = v; else if (s.chkKind === 'factored') s.chkR1 = v; else s.chkSB = v; rerender(); };
    i3.onchange = () => { const v = Number(i3.value) || 0; if (s.chkKind === 'vertex') s.chkVK = v; else if (s.chkKind === 'factored') s.chkR2 = v; else s.chkSC = v; rerender(); };
    return;
  }

  const p2 = s.boxP * s.boxP, pq = s.boxP * s.boxQ, q2 = s.boxQ * s.boxQ;
  const distA = s.boxA * p2, distB = s.boxA * 2 * pq, distC = s.boxA * q2;
  const finalC = distC + s.boxK - s.boxLeft;
  col.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">2×2 Multiply Box &amp; Builder</h3>
        <div style="display:flex;gap:6px">
          <button class="btn btn-sm btn-teal" id="m3bx-box">2×2 Area Box</button>
          <button class="btn btn-sm" id="m3bx-chk">Vertex Checker</button>
        </div>
      </div>
      <div class="grid-4" style="margin-bottom:8px">
        <label style="font-size:0.78rem">Left m<br><input id="bx-l" class="compact" type="number" value="${s.boxLeft}"></label>
        <label style="font-size:0.78rem">Lead a<br><input id="bx-a" class="compact" type="number" value="${s.boxA}"></label>
        <label style="font-size:0.78rem">Inner p<br><input id="bx-p" class="compact" type="number" value="${s.boxP}"></label>
        <label style="font-size:0.78rem">Inner q<br><input id="bx-q" class="compact" type="number" value="${s.boxQ}"></label>
      </div>
      <div style="margin-bottom:8px"><label style="font-size:0.78rem">Right k: <input id="bx-k" class="compact" type="number" value="${s.boxK}"></label></div>
      <div class="math-block">y ${s.boxLeft >= 0 ? '+ ' + s.boxLeft : '- ' + Math.abs(s.boxLeft)} = ${s.boxA}(${s.boxP}x ${s.boxQ >= 0 ? '+ ' + s.boxQ : '- ' + Math.abs(s.boxQ)})² ${s.boxK >= 0 ? '+ ' + s.boxK : '- ' + Math.abs(s.boxK)}</div>
      <div style="text-align:center">
        <div class="area-box-wrap">
          <div></div><div class="area-header">${s.boxP}x</div><div class="area-header">${s.boxQ >= 0 ? '+' + s.boxQ : s.boxQ}</div>
          <div class="area-header">${s.boxP}x</div><div class="area-cell">${p2}x²</div><div class="area-cell">${pq}x</div>
          <div class="area-header">${s.boxQ >= 0 ? '+' + s.boxQ : s.boxQ}</div><div class="area-cell">${pq}x</div><div class="area-cell">${q2}</div>
        </div>
      </div>
      <div style="font-size:0.83rem;background:var(--surface-2);padding:10px 12px;border-radius:8px;margin-top:8px;font-family:var(--font-mono);line-height:1.65">
        <div><strong>Box:</strong> ${p2}x² ${2 * pq >= 0 ? '+ ' + 2 * pq : '- ' + Math.abs(2 * pq)}x + ${q2}</div>
        <div><strong>× a (${s.boxA}):</strong> ${distA}x² ${distB >= 0 ? '+ ' + distB : '- ' + Math.abs(distB)}x ${distC >= 0 ? '+ ' + distC : '- ' + Math.abs(distC)}</div>
        <div style="color:var(--primary-dark)"><strong>Isolate y:</strong> y = ${distA}x² ${distB >= 0 ? '+ ' + distB : '- ' + Math.abs(distB)}x ${finalC >= 0 ? '+ ' + finalC : '- ' + Math.abs(finalC)}</div>
      </div>
    </div>`;
  col.querySelector('#m3bx-box').onclick = () => { s.formTab = 'box'; rerender(); };
  col.querySelector('#m3bx-chk').onclick = () => { s.formTab = 'checker'; rerender(); };
  col.querySelector('#bx-l').onchange = (e) => { s.boxLeft = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#bx-a').onchange = (e) => { s.boxA = Number(e.target.value) || 1; rerender(); };
  col.querySelector('#bx-p').onchange = (e) => { s.boxP = Number(e.target.value) || 1; rerender(); };
  col.querySelector('#bx-q').onchange = (e) => { s.boxQ = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#bx-k').onchange = (e) => { s.boxK = Number(e.target.value) || 0; rerender(); };
}

function renderM3_AROC(col, rerender) {
  const s = Lab3State;
  const a = s.arocA || 1, b = s.arocB, c = s.arocC;
  const fn = (x) => a * x * x + b * x + c;
  const y1 = fn(s.x1), y2 = fn(s.x2);
  const aroc = s.x2 !== s.x1 ? ((y2 - y1) / (s.x2 - s.x1)) : NaN;
  const secantObj = s.x1 !== s.x2 ? { x1: s.x1, y1, x2: s.x2, y2 } : null;

  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Average Rate of Change Between Two Points</h3><span class="badge badge-teal">Secant Slope</span></div>
      <div class="grid-3" style="margin-bottom:8px">
        <label style="font-size:0.78rem">a<br><input id="ar-a" class="compact" type="number" value="${a}"></label>
        <label style="font-size:0.78rem">b<br><input id="ar-b" class="compact" type="number" value="${b}"></label>
        <label style="font-size:0.78rem">c<br><input id="ar-c" class="compact" type="number" value="${c}"></label>
      </div>
      <div class="math-block">f(x) = ${a}x² ${b >= 0 ? '+ ' + b : '- ' + Math.abs(b)}x ${c >= 0 ? '+ ' + c : '- ' + Math.abs(c)}</div>
      <div style="display:flex;justify-content:center;margin:8px 0">${buildParabolaSVG({ a, b, c, size: 225, range: 6, secant: secantObj })}</div>
      <div class="slider-row"><label>x₁ =</label><input id="ar-x1" type="range" min="-4" max="4" step="1" value="${s.x1}"><span class="slider-val">${s.x1}</span></div>
      <div class="slider-row"><label>x₂ =</label><input id="ar-x2" type="range" min="-4" max="4" step="1" value="${s.x2}"><span class="slider-val">${s.x2}</span></div>
      <div class="math-block" style="font-size:0.9rem">[(${y2}) - (${y1})] / [(${s.x2}) - (${s.x1})] = <strong>${Number.isFinite(aroc) ? aroc.toFixed(2).replace(/\.00$/, '') : 'undefined'}</strong></div>
    </div>`;
  col.querySelector('#ar-a').onchange = (e) => { const v = Number(e.target.value); if (v !== 0) { s.arocA = v; rerender(); } };
  col.querySelector('#ar-b').onchange = (e) => { s.arocB = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#ar-c').onchange = (e) => { s.arocC = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#ar-x1').oninput = (e) => { s.x1 = Number(e.target.value); rerender(); };
  col.querySelector('#ar-x2').oninput = (e) => { s.x2 = Number(e.target.value); rerender(); };
}

function renderM3_Factor(col, rerender) {
  const s = Lab3State;
  if (s.facMode === 'custom') {
    const ac = s.cxA * s.cxC;
    const prodOk = s.cxM * s.cxN === ac;
    const sumOk = s.cxM + s.cxN === s.cxB;
    col.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Custom X-Puzzle &amp; 2×2 Box</h3>
          <div style="display:flex;gap:6px"><button class="btn btn-sm" id="fc-pre">Examples</button><button class="btn btn-sm btn-teal" id="fc-cus">Custom</button></div>
        </div>
        <div class="grid-3" style="margin-bottom:8px">
          <label style="font-size:0.78rem">a<br><input id="cx-a" class="compact" type="number" value="${s.cxA}"></label>
          <label style="font-size:0.78rem">b<br><input id="cx-b" class="compact" type="number" value="${s.cxB}"></label>
          <label style="font-size:0.78rem">c<br><input id="cx-c" class="compact" type="number" value="${s.cxC}"></label>
        </div>
        <div class="grid-2" style="margin-bottom:8px">
          <label style="font-size:0.78rem">Left m<br><input id="cx-m" class="compact" type="number" value="${s.cxM}"></label>
          <label style="font-size:0.78rem">Right n<br><input id="cx-n" class="compact" type="number" value="${s.cxN}"></label>
        </div>
        <div class="grid-2" style="align-items:center">
          <svg width="144" height="118" viewBox="0 0 136 114" style="margin:0 auto">
            <line x1="20" y1="12" x2="116" y2="102" stroke="#94A3B8" stroke-width="2.5"/>
            <line x1="116" y1="12" x2="20" y2="102" stroke="#94A3B8" stroke-width="2.5"/>
            <text x="68" y="24" text-anchor="middle" font-family="monospace" font-weight="700" font-size="13" fill="#4F46E5">a·c = ${ac}</text>
            <text x="68" y="104" text-anchor="middle" font-family="monospace" font-weight="700" font-size="13" fill="#0D9488">b = ${s.cxB}</text>
            <text x="22" y="61" text-anchor="middle" font-family="monospace" font-weight="700" font-size="14" fill="#0F172A">${s.cxM}</text>
            <text x="114" y="61" text-anchor="middle" font-family="monospace" font-weight="700" font-size="14" fill="#0F172A">${s.cxN}</text>
          </svg>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;max-width:165px;margin:0 auto">
            <div class="area-cell">${s.cxA}x²</div><div class="area-cell">${s.cxM}x</div>
            <div class="area-cell">${s.cxN}x</div><div class="area-cell">${s.cxC}</div>
          </div>
        </div>
        <div class="feedback show ${(prodOk && sumOk) ? 'ok' : 'trap'}">
          ${(prodOk && sumOk) ? `✓ Pair (${s.cxM}, ${s.cxN}) works!` : `Multiply = ${s.cxM * s.cxN} (need ${ac}) · Add = ${s.cxM + s.cxN} (need ${s.cxB})`}
        </div>
      </div>`;
    col.querySelector('#fc-pre').onclick = () => { s.facMode = 'presets'; rerender(); };
    col.querySelector('#fc-cus').onclick = () => { s.facMode = 'custom'; rerender(); };
    col.querySelector('#cx-a').onchange = (e) => { s.cxA = Number(e.target.value) || 1; rerender(); };
    col.querySelector('#cx-b').onchange = (e) => { s.cxB = Number(e.target.value) || 0; rerender(); };
    col.querySelector('#cx-c').onchange = (e) => { s.cxC = Number(e.target.value) || 0; rerender(); };
    col.querySelector('#cx-m').onchange = (e) => { s.cxM = Number(e.target.value) || 0; rerender(); };
    col.querySelector('#cx-n').onchange = (e) => { s.cxN = Number(e.target.value) || 0; rerender(); };
    return;
  }

  const fp = FAC_PRESETS[s.facPreset];
  col.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title">GCF, X-Puzzle &amp; 2×2 Box Factoring</h3>
        <div style="display:flex;gap:6px"><button class="btn btn-sm btn-teal" id="fc-pre">Examples</button><button class="btn btn-sm" id="fc-cus">Test Own</button></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
        ${FAC_PRESETS.map((p, i) => `<button class="btn btn-sm ${s.facPreset === i ? 'btn-primary' : ''}" data-fp="${i}">${p.label}</button>`).join('')}
      </div>
      <div class="math-block">${fp.label}</div>
      <div style="font-size:0.84rem;margin-bottom:8px"><strong>GCF First:</strong> ${fp.gcf ? `<span class="math">${fp.gcf}</span>` : 'None > 1'}</div>
      <div class="grid-2" style="align-items:center">
        <svg width="144" height="118" viewBox="0 0 136 114" style="margin:0 auto">
          <line x1="20" y1="12" x2="116" y2="102" stroke="#94A3B8" stroke-width="2.5"/>
          <line x1="116" y1="12" x2="20" y2="102" stroke="#94A3B8" stroke-width="2.5"/>
          <text x="68" y="24" text-anchor="middle" font-family="monospace" font-weight="700" font-size="13" fill="#4F46E5">a·c = ${fp.a * fp.c}</text>
          <text x="68" y="104" text-anchor="middle" font-family="monospace" font-weight="700" font-size="13" fill="#0D9488">b = ${fp.b}</text>
          <text x="22" y="61" text-anchor="middle" font-family="monospace" font-weight="700" font-size="14" fill="#0F172A">${fp.m}</text>
          <text x="114" y="61" text-anchor="middle" font-family="monospace" font-weight="700" font-size="14" fill="#0F172A">${fp.n}</text>
        </svg>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:5px;max-width:165px;margin:0 auto">
          <div class="area-cell">${fp.box[0]}</div><div class="area-cell">${fp.box[1]}</div>
          <div class="area-cell">${fp.box[2]}</div><div class="area-cell">${fp.box[3]}</div>
        </div>
      </div>
      <div style="background:var(--emerald-soft);padding:10px 12px;border-radius:8px;font-size:0.84rem;margin-top:10px">
        <strong>Factored:</strong> <span class="math">${fp.fac}</span> · <strong>${fp.roots}</strong>
      </div>
    </div>`;
  col.querySelector('#fc-pre').onclick = () => { s.facMode = 'presets'; rerender(); };
  col.querySelector('#fc-cus').onclick = () => { s.facMode = 'custom'; rerender(); };
  col.querySelectorAll('[data-fp]').forEach(b => b.onclick = () => { s.facPreset = Number(b.dataset.fp); rerender(); });
}

function renderM3_Complex(col, rerender) {
  const s = Lab3State;
  const n = Math.trunc(Number(s.radVal)) || -45;
  const isNeg = n < 0;
  const absN = Math.abs(n);
  const squares = [4, 9, 16, 25, 36, 49, 64, 81, 100];
  const sr = simplifyRadicalInt(absN);
  const selDivides = absN % s.selectedSq === 0;
  const selRoot = Math.round(Math.sqrt(s.selectedSq));
  const leftover = selDivides ? absN / s.selectedSq : absN;

  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Square Roots &amp; Imaginary "i" Helper</h3><span class="badge badge-teal">±√ + i</span></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:flex-end;margin-bottom:10px">
        <label style="font-size:0.8rem;font-weight:700">x² = N<br><input id="rad-n" class="compact" type="number" value="${n}"></label>
        <button class="btn btn-sm" data-rv="-20">-20</button>
        <button class="btn btn-sm" data-rv="-48">-48</button>
        <button class="btn btn-sm" data-rv="-45">-45</button>
        <button class="btn btn-sm" data-rv="40">40</button>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">
        ${squares.map(sq => `<button class="tile-btn ${s.selectedSq === sq ? 'active' : ''}" data-sq="${sq}">${sq}</button>`).join('')}
      </div>
      <div class="math-block" style="font-size:0.94rem">
        ${selDivides
          ? `√(${n}) = ${isNeg ? '√(-1)·' : ''}√(${s.selectedSq})·√(${leftover}) = <strong>${selRoot}${isNeg ? 'i' : ''}${leftover > 1 ? '√' + leftover : ''}</strong>`
          : `${s.selectedSq} does not divide ${absN} evenly — try another square!`}
      </div>
      <div class="two-box-grid">
        <div class="organizer-box"><div class="box-label">Take ±√</div><div class="math">x = ±√(${n})</div></div>
        <div class="organizer-box" style="border-color:var(--teal);background:#F0FDFA"><div class="box-label">Simplest Form</div><div class="math">±${sr.out > 1 || sr.inside === 1 ? sr.out : ''}${isNeg ? 'i' : ''}${sr.inside > 1 ? '√' + sr.inside : ''}</div></div>
      </div>
    </div>`;
  col.querySelector('#rad-n').onchange = (e) => { s.radVal = Number(e.target.value) || -45; rerender(); };
  col.querySelectorAll('[data-rv]').forEach(b => b.onclick = () => { s.radVal = Number(b.dataset.rv); rerender(); });
  col.querySelectorAll('[data-sq]').forEach(b => b.onclick = () => { s.selectedSq = Number(b.dataset.sq); rerender(); });
}

function renderM3_CTS(col, rerender) {
  const s = Lab3State;
  const cMove = s.ctsRight - s.ctsLeftConst;
  const halfB = s.ctsB / 2;
  const magic = halfB * halfB;
  const newC = cMove + magic;
  const radNewC = newC >= 0 ? simplifyRadicalInt(newC) : simplifyRadicalInt(-newC);
  const signLead = halfB >= 0 ? '+' : '-';

  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Completing the Square (Tile Model)</h3><span class="badge badge-indigo">Visual Square</span></div>
      <div class="grid-3" style="margin-bottom:10px">
        <label style="font-size:0.78rem">Even b<br><input id="cts-b" class="compact" type="number" step="2" value="${s.ctsB}"></label>
        <label style="font-size:0.78rem">Left c<br><input id="cts-l" class="compact" type="number" value="${s.ctsLeftConst}"></label>
        <label style="font-size:0.78rem">Right d<br><input id="cts-r" class="compact" type="number" value="${s.ctsRight}"></label>
      </div>
      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
        <div style="flex:1;min-width:200px;font-family:var(--font-mono);font-size:0.83rem;background:var(--surface-2);padding:10px;border-radius:8px;line-height:1.65">
          <div><strong>Isolate:</strong> x² ${s.ctsB >= 0 ? '+ ' + s.ctsB : '- ' + Math.abs(s.ctsB)}x = ${cMove}</div>
          <div><strong>Magic #:</strong> (b/2)² = (${halfB})² = <strong>${magic}</strong></div>
          <div><strong>Factored:</strong> (x ${signLead} ${Math.abs(halfB)})² = ${newC}</div>
          <div style="color:var(--primary-dark)"><strong>x =</strong> ${-halfB} ± ${newC < 0 ? (radNewC.out > 1 ? radNewC.out : '') + 'i' + (radNewC.inside > 1 ? '√' + radNewC.inside : '') : (radNewC.inside === 1 ? radNewC.out : (radNewC.out > 1 ? radNewC.out : '') + '√' + radNewC.inside)}</div>
        </div>
        <svg width="112" height="112" viewBox="0 0 112 112">
          <rect x="6" y="6" width="64" height="64" fill="#EEF2FF" stroke="#4F46E5" stroke-width="1.5"/>
          <text x="38" y="42" text-anchor="middle" font-family="monospace" font-size="13" font-weight="700">x²</text>
          <rect x="70" y="6" width="36" height="64" fill="#CCFBF1" stroke="#0D9488" stroke-width="1.5"/>
          <text x="88" y="42" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700">${halfB}x</text>
          <rect x="6" y="70" width="64" height="36" fill="#CCFBF1" stroke="#0D9488" stroke-width="1.5"/>
          <text x="38" y="92" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700">${halfB}x</text>
          <rect x="70" y="70" width="36" height="36" fill="#FEF3C7" stroke="#D97706" stroke-width="1.5" stroke-dasharray="3 2"/>
          <text x="88" y="92" text-anchor="middle" font-family="monospace" font-size="12" font-weight="800">+${magic}</text>
        </svg>
      </div>
    </div>`;
  col.querySelector('#cts-b').onchange = (e) => { s.ctsB = Number(e.target.value) || 2; rerender(); };
  col.querySelector('#cts-l').onchange = (e) => { s.ctsLeftConst = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#cts-r').onchange = (e) => { s.ctsRight = Number(e.target.value) || 0; rerender(); };
}

function renderM3_QF(col, rerender) {
  const s = Lab3State;
  const effC = s.qfC - s.qfRHS;
  const disc = s.qfB * s.qfB - 4 * s.qfA * effC;
  const sr = simplifyRadicalInt(Math.abs(disc));
  const negB = -s.qfB, twoA = 2 * s.qfA;
  const triGcd = gcd(gcd(negB, sr.out), twoA);

  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Equal-0, Discriminant &amp; Quadratic Formula</h3><span class="badge badge-amber">Triangle Rule</span></div>
      <div class="grid-4" style="margin-bottom:10px">
        <label style="font-size:0.78rem">a<br><input id="qf-a" class="compact" type="number" value="${s.qfA}"></label>
        <label style="font-size:0.78rem">b<br><input id="qf-b" class="compact" type="number" value="${s.qfB}"></label>
        <label style="font-size:0.78rem">Left c<br><input id="qf-c" class="compact" type="number" value="${s.qfC}"></label>
        <label style="font-size:0.78rem">RHS<br><input id="qf-r" class="compact" type="number" value="${s.qfRHS}"></label>
      </div>
      <div style="font-family:var(--font-mono);font-size:0.83rem;background:var(--surface-2);padding:10px;border-radius:8px;margin-bottom:10px;line-height:1.65">
        <div><strong>Equals 0:</strong> ${s.qfA}x² ${s.qfB >= 0 ? '+ ' + s.qfB : '- ' + Math.abs(s.qfB)}x ${effC >= 0 ? '+ ' + effC : '- ' + Math.abs(effC)} = 0</div>
        <div><strong>D = (${s.qfB})² - 4(${s.qfA})(${effC}) = ${disc}</strong></div>
        <div style="font-weight:700;color:${disc > 0 ? 'var(--emerald)' : disc === 0 ? 'var(--amber)' : 'var(--rose)'}">
          ${disc > 0 ? '2 real solutions' : disc === 0 ? '1 real solution' : '2 complex solutions'}
        </div>
      </div>
      <div style="font-family:var(--font-mono);font-size:0.86rem;background:var(--primary-soft);padding:10px;border-radius:8px;text-align:center">
        (${negB} ± ${sr.out}${disc < 0 ? 'i' : ''}${sr.inside > 1 ? '√' + sr.inside : ''}) / ${twoA} =
        <strong>(${negB / triGcd} ± ${sr.out / triGcd === 1 && (sr.inside > 1 || disc < 0) ? '' : sr.out / triGcd}${disc < 0 ? 'i' : ''}${sr.inside > 1 ? '√' + sr.inside : ''}) / ${twoA / triGcd}</strong>
      </div>
    </div>`;
  col.querySelector('#qf-a').onchange = (e) => { const v = Number(e.target.value); if (v !== 0) { s.qfA = v; rerender(); } };
  col.querySelector('#qf-b').onchange = (e) => { s.qfB = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#qf-c').onchange = (e) => { s.qfC = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#qf-r').onchange = (e) => { s.qfRHS = Number(e.target.value) || 0; rerender(); };
}

function renderM3_Graph(col, rerender) {
  const s = Lab3State;
  const gp = GRAPH_PRESETS[s.eqPreset];
  const rows = [-2, -1, 0, 1, 2].map(dx => {
    const x = gp.h + dx;
    return { x, y: gp.a * x * x + gp.b * x + gp.c, isVertex: dx === 0 };
  });
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">5-Point Table &amp; Mirror Graph Tool</h3><button class="btn btn-sm" id="g3-clr">Clear</button></div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
        ${GRAPH_PRESETS.map((p, i) => `<button class="btn btn-sm ${s.eqPreset === i ? 'btn-teal' : ''}" data-gp="${i}">${p.label}</button>`).join('')}
      </div>
      <table class="table-5pt" style="margin-bottom:10px">
        <thead><tr><th>x</th><th>y</th><th>Note</th></tr></thead>
        <tbody>${rows.map(r => `<tr class="${r.isVertex ? 'vertex-row' : ''}"><td>${r.x}</td><td>${r.y}</td><td>${r.isVertex ? 'VERTEX' : 'Mirror'}</td></tr>`).join('')}</tbody>
      </table>
      <div style="display:flex;flex-direction:column;align-items:center;gap:8px">
        ${buildParabolaSVG({ a: gp.a, b: gp.b, c: gp.c, size: 225, range: 6, interactiveId: 'lab3a-svg', userPoints: s.userPts, drawUserCurve: s.userPts.length >= 3 })}
        <button class="btn btn-sm btn-teal" id="g3-auto">Auto-Plot 5 Points</button>
      </div>
    </div>`;
  col.querySelector('#g3-clr').onclick = () => { s.userPts = []; rerender(); };
  col.querySelector('#g3-auto').onclick = () => { s.userPts = rows.map(r => ({ x: r.x, y: r.y })); rerender(); };
  col.querySelectorAll('[data-gp]').forEach(b => b.onclick = () => { s.eqPreset = Number(b.dataset.gp); s.userPts = []; rerender(); });
  const svgEl = col.querySelector('#lab3a-svg');
  if (svgEl) {
    svgEl.onclick = (ev) => {
      const pt = getGridCoordFromClick(svgEl, ev);
      if (!pt) return;
      const idx = s.userPts.findIndex(p => p.x === pt.x && p.y === pt.y);
      if (idx >= 0) s.userPts.splice(idx, 1);
      else s.userPts.push(pt);
      rerender();
    };
  }
}

function renderM3_Ineq(col, rerender) {
  const s = Lab3State;
  const isDashedTrue = s.ineqOp === '<' || s.ineqOp === '>';
  const tpX = 0, tpY = s.ineqC === 0 ? 1 : 0;
  const curveAtTp = s.ineqA * tpX * tpX + s.ineqB * tpX + s.ineqC;
  const testTrue = s.ineqOp === '<=' ? tpY <= curveAtTp : s.ineqOp === '>=' ? tpY >= curveAtTp : s.ineqOp === '<' ? tpY < curveAtTp : tpY > curveAtTp;
  const tpInside = (s.ineqA > 0 && tpY > curveAtTp) || (s.ineqA < 0 && tpY < curveAtTp);
  const expectedShade = (testTrue ? tpInside : !tpInside) ? 'Inside' : 'Outside';
  const expectedLine = isDashedTrue ? 'DASHED' : 'SOLID';
  const sym = s.ineqOp === '<=' ? '≤' : s.ineqOp === '>=' ? '≥' : s.ineqOp;

  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Inequality Boundary &amp; Shading</h3><span class="badge badge-indigo">Test (0,0)</span></div>
      <div class="grid-4" style="margin-bottom:8px">
        <label style="font-size:0.78rem">Op<br><select id="iq-op">
          <option value="<=" ${s.ineqOp === '<=' ? 'selected' : ''}>≤</option>
          <option value=">=" ${s.ineqOp === '>=' ? 'selected' : ''}>≥</option>
          <option value="<" ${s.ineqOp === '<' ? 'selected' : ''}>&lt;</option>
          <option value=">" ${s.ineqOp === '>' ? 'selected' : ''}>&gt;</option>
        </select></label>
        <label style="font-size:0.78rem">a<br><input id="iq-a" class="compact" type="number" value="${s.ineqA}"></label>
        <label style="font-size:0.78rem">b<br><input id="iq-b" class="compact" type="number" value="${s.ineqB}"></label>
        <label style="font-size:0.78rem">c<br><input id="iq-c" class="compact" type="number" value="${s.ineqC}"></label>
      </div>
      <div style="display:flex;justify-content:center;margin:8px 0">
        ${buildParabolaSVG({ a: s.ineqA, b: s.ineqB, c: s.ineqC, size: 215, range: 6, dashed: s.userLine === 'DASHED', shade: s.userShade.toLowerCase(), points: [{ x: tpX, y: tpY, color: testTrue ? '#059669' : '#E11D48' }] })}
      </div>
      <div style="display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;margin-bottom:8px">
        <div>
          <button class="btn btn-sm ${s.userLine === 'SOLID' ? 'btn-primary' : ''}" id="iq-sol">SOLID</button>
          <button class="btn btn-sm ${s.userLine === 'DASHED' ? 'btn-primary' : ''}" id="iq-dsh">DASHED</button>
        </div>
        <div>
          <button class="btn btn-sm ${s.userShade === 'Inside' ? 'btn-teal' : ''}" id="iq-in">Inside</button>
          <button class="btn btn-sm ${s.userShade === 'Outside' ? 'btn-teal' : ''}" id="iq-out">Outside</button>
        </div>
      </div>
      <div class="feedback show ${(s.userLine === expectedLine && s.userShade === expectedShade) ? 'ok' : 'trap'}">
        <strong>Test (${tpX}, ${tpY}):</strong> ${tpY} ${sym} ${curveAtTp} is <strong>${testTrue ? 'TRUE' : 'FALSE'}</strong> → Needs <strong>${expectedLine}</strong> + <strong>${expectedShade}</strong>.
      </div>
    </div>`;
  col.querySelector('#iq-op').onchange = (e) => { s.ineqOp = e.target.value; rerender(); };
  col.querySelector('#iq-a').onchange = (e) => { const v = Number(e.target.value); if (v !== 0) { s.ineqA = v; rerender(); } };
  col.querySelector('#iq-b').onchange = (e) => { s.ineqB = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#iq-c').onchange = (e) => { s.ineqC = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#iq-sol').onclick = () => { s.userLine = 'SOLID'; rerender(); };
  col.querySelector('#iq-dsh').onclick = () => { s.userLine = 'DASHED'; rerender(); };
  col.querySelector('#iq-in').onclick = () => { s.userShade = 'Inside'; rerender(); };
  col.querySelector('#iq-out').onclick = () => { s.userShade = 'Outside'; rerender(); };
}

function renderM3_Errors(col, rerender) {
  const s = Lab3State;
  const pts = (s.errView === 'uncentered' ? [-2, -1, 0, 1, 2] : [1, 2, 3, 4, 5])
    .map(x => ({ x, y: x * x - 6 * x + 5, color: s.errView === 'uncentered' ? '#E11D48' : '#059669' }));
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Spot the Mistake · Graphing Tool</h3><span class="badge badge-amber">Fix Errors</span></div>
      <div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap">
        <button class="btn btn-sm ${s.errView === 'uncentered' ? 'btn-primary' : ''}" id="er-u">Uncentered (-2..2)</button>
        <button class="btn btn-sm ${s.errView === 'centered' ? 'btn-teal' : ''}" id="er-c">Centered (1..5)</button>
      </div>
      <div style="display:flex;justify-content:center">${buildParabolaSVG({ a: 1, b: -6, c: 5, size: 215, range: 6, showAxis: true, points: pts })}</div>
      <div class="manip-tip">${s.errView === 'uncentered' ? 'Picking -2..2 misses the vertex at x = 3!' : 'Centering at x = 3 captures the balanced U-shape.'}</div>
    </div>`;
  col.querySelector('#er-u').onclick = () => { s.errView = 'uncentered'; rerender(); };
  col.querySelector('#er-c').onclick = () => { s.errView = 'centered'; rerender(); };
}

// =========================================================================
// MODULE 1 MANIPULATIVES
// =========================================================================
function renderM1_Linear(col, rerender) {
  const examples = [
    { eq: '4x - 7y = 21', linear: true, why: 'Standard Form Ax + By = C: both x and y have exponent 1.' },
    { eq: 'f(x) = 5x² - 3', linear: false, why: 'x² makes a parabola (degree 2 → nonlinear).' },
    { eq: 'y = 2 + √(9x)', linear: false, why: 'Square root around x makes a curved radical function (nonlinear).' },
    { eq: 'y = 8 - 3/x', linear: false, why: 'Variable x in the denominator (x⁻¹) is nonlinear.' }
  ];
  const cur = examples[Lab1State.linIdx];
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Linear vs. Nonlinear Classifier</h3><span class="badge badge-indigo">Degree Check</span></div>
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
        ${examples.map((ex, i) => `<button class="btn btn-sm ${Lab1State.linIdx === i ? 'btn-primary' : ''}" data-li="${i}">${ex.eq}</button>`).join('')}
      </div>
      <div class="math-block">${cur.eq}</div>
      <div class="feedback show ${cur.linear ? 'ok' : 'trap'}"><strong>${cur.linear ? '✓ LINEAR:' : '✗ NONLINEAR:'}</strong> ${cur.why}</div>
    </div>`;
  col.querySelectorAll('[data-li]').forEach(b => b.onclick = () => { Lab1State.linIdx = Number(b.dataset.li); rerender(); });
}

function renderM1_Intercepts(col, rerender) {
  const s = Lab1State;
  const xInt = (-s.intStart / s.intRate).toFixed(1).replace(/\.0$/, '');
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Context Intercepts Explorer</h3><span class="badge badge-teal">(x, 0) &amp; (0, y)</span></div>
      <div class="slider-row"><label>Start y =</label><input id="m1i-st" type="range" min="20" max="100" step="10" value="${s.intStart}"><span class="slider-val">${s.intStart}</span></div>
      <div class="slider-row"><label>Rate =</label><input id="m1i-rt" type="range" min="-20" max="-5" step="5" value="${s.intRate}"><span class="slider-val">${s.intRate}</span></div>
      <div class="two-box-grid">
        <div class="organizer-box"><div class="box-label">y-Intercept (x = 0)</div><div class="math">(0, ${s.intStart})</div><div style="font-size:0.78rem;margin-top:4px">Initial amount at start</div></div>
        <div class="organizer-box"><div class="box-label">x-Intercept (y = 0)</div><div class="math">(${xInt}, 0)</div><div style="font-size:0.78rem;margin-top:4px">Time until 0 remains</div></div>
      </div>
    </div>`;
  col.querySelector('#m1i-st').oninput = (e) => { s.intStart = Number(e.target.value); rerender(); };
  col.querySelector('#m1i-rt').oninput = (e) => { s.intRate = Number(e.target.value); rerender(); };
}

function renderM1_DomRange(col, rerender) {
  const s = Lab1State;
  const specs = {
    parabola: { title: 'Upward Parabola', svg: { kind: 'parabola', a: 1, b: 0, c: -3, range: 5 }, dom: '(-∞, ∞)', rng: '[-3, ∞)' },
    line: { title: 'Slanted Line', svg: { kind: 'linear', m: 1, b: -1, range: 5 }, dom: '(-∞, ∞)', rng: '(-∞, ∞)' },
    discrete: { title: 'Discrete Points', svg: { kind: 'discrete', points: [[-3,2],[-1,-2],[1,3],[4,0]], range: 5 }, dom: '{-3, -1, 1, 4}', rng: '{-2, 0, 2, 3}' }
  };
  const cur = specs[s.domKind];
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Domain, Range &amp; Discrete Lab</h3><span class="badge badge-indigo">Notation</span></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
        <button class="btn btn-sm ${s.domKind === 'parabola' ? 'btn-primary' : ''}" data-dk="parabola">Parabola</button>
        <button class="btn btn-sm ${s.domKind === 'line' ? 'btn-primary' : ''}" data-dk="line">Line</button>
        <button class="btn btn-sm ${s.domKind === 'discrete' ? 'btn-primary' : ''}" data-dk="discrete">Discrete</button>
      </div>
      <div style="display:flex;justify-content:center;margin:8px 0">${buildCoordinateSVG(cur.svg, 210)}</div>
      <div class="two-box-grid">
        <div class="organizer-box"><div class="box-label">Domain (x: Left → Right)</div><div class="math">${cur.dom}</div></div>
        <div class="organizer-box"><div class="box-label">Range (y: Bottom → Top)</div><div class="math">${cur.rng}</div></div>
      </div>
    </div>`;
  col.querySelectorAll('[data-dk]').forEach(b => b.onclick = () => { s.domKind = b.dataset.dk; rerender(); });
}

function renderM1_Features(col, rerender) {
  const s = Lab1State;
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Extrema &amp; End Behavior Explorer</h3><span class="badge badge-teal">Features</span></div>
      <div style="display:flex;gap:6px;margin-bottom:10px">
        <button class="btn btn-sm ${s.featSub === 'parabola' ? 'btn-primary' : ''}" data-fs="parabola">Upward Min</button>
        <button class="btn btn-sm ${s.featSub === 'cubic' ? 'btn-primary' : ''}" data-fs="cubic">Relative Max/Min</button>
      </div>
      <div style="display:flex;justify-content:center;margin:8px 0">
        ${s.featSub === 'parabola'
          ? buildCoordinateSVG({ kind: 'parabola', a: 1, b: -4, c: 1, range: 5, points: [{ x: 2, y: -3, color: '#4F46E5' }] }, 215)
          : buildCoordinateSVG({ kind: 'poly', coeffs: [0.35, -0.525, -2.1, 1.5], range: 5 }, 215)}
      </div>
      <div class="manip-tip">
        ${s.featSub === 'parabola'
          ? 'Vertex (2, -3) gives minimum y = -3. Decreases for x < 2, increases for x > 2.'
          : 'Relative maximum is the hilltop x (near -1); relative minimum is the valley x (near 2).'}
      </div>
    </div>`;
  col.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { s.featSub = b.dataset.fs; rerender(); });
}

function renderM1_Symmetry(col, rerender) {
  const s = Lab1State;
  const svgSpec = s.symKind === 'even'
    ? { kind: 'poly', coeffs: [0.25, 0, -2, 0, 1], range: 5 }
    : { kind: 'poly', coeffs: [0.4, 0, -1.6, 0], range: 5 };
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Even vs. Odd Symmetry</h3><span class="badge badge-indigo">Symmetry</span></div>
      <div style="display:flex;gap:8px;margin-bottom:10px">
        <button class="btn btn-sm ${s.symKind === 'even' ? 'btn-primary' : ''}" data-sk="even">Even (Line y-axis)</button>
        <button class="btn btn-sm ${s.symKind === 'odd' ? 'btn-primary' : ''}" data-sk="odd">Odd (180° Origin)</button>
      </div>
      <div style="display:flex;justify-content:center">${buildCoordinateSVG(svgSpec, 215)}</div>
      <div class="manip-tip">${s.symKind === 'even' ? 'Even: folds evenly across the vertical y-axis.' : 'Odd: rotating 180° around (0, 0) lands back on the curve.'}</div>
    </div>`;
  col.querySelectorAll('[data-sk]').forEach(b => b.onclick = () => { s.symKind = b.dataset.sk; rerender(); });
}

function renderM1_Transform(col, rerender) {
  const s = Lab1State;
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Transformation Sandbox · g(x) = a|x - h| + k</h3></div>
      <div class="math-block">g(x) = ${s.ta}|x ${s.th >= 0 ? '- ' + s.th : '+ ' + Math.abs(s.th)}| ${s.tk >= 0 ? '+ ' + s.tk : '- ' + Math.abs(s.tk)}</div>
      <div style="display:flex;justify-content:center;margin:8px 0">${buildCoordinateSVG({ kind: 'abs', a: s.ta, h: s.th, k: s.tk, range: 6 }, 215)}</div>
      <div class="slider-row"><label>a =</label><input id="t-a" type="range" min="-3" max="3" step="1" value="${s.ta}"><span class="slider-val">${s.ta}</span></div>
      <div class="slider-row"><label>h =</label><input id="t-h" type="range" min="-4" max="4" step="1" value="${s.th}"><span class="slider-val">${s.th}</span></div>
      <div class="slider-row"><label>k =</label><input id="t-k" type="range" min="-4" max="4" step="1" value="${s.tk}"><span class="slider-val">${s.tk}</span></div>
      <div class="manip-tip">${s.ta < 0 ? 'Reflected over x-axis · ' : ''}Stretch/Scale ${Math.abs(s.ta)} · ${s.th >= 0 ? 'Right ' + s.th : 'Left ' + Math.abs(s.th)} · ${s.tk >= 0 ? 'Up ' + s.tk : 'Down ' + Math.abs(s.tk)}</div>
    </div>`;
  col.querySelector('#t-a').oninput = (e) => { const v = Number(e.target.value); if (v !== 0) { s.ta = v; rerender(); } };
  col.querySelector('#t-h').oninput = (e) => { s.th = Number(e.target.value); rerender(); };
  col.querySelector('#t-k').oninput = (e) => { s.tk = Number(e.target.value); rerender(); };
}

function renderM1_Piecewise(col, rerender) {
  const s = Lab1State;
  const openL = s.pwLeftOp === '<', openR = s.pwRightOp === '>';
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Piecewise Open vs. Closed Dots</h3></div>
      <div class="grid-2" style="margin-bottom:10px">
        <label style="font-size:0.8rem;font-weight:700">Left Piece (x = 0)<br>
          <select id="pw-l"><option value="<" ${openL ? 'selected' : ''}>x &lt; 0 (Open)</option><option value="<=" ${!openL ? 'selected' : ''}>x &le; 0 (Closed)</option></select>
        </label>
        <label style="font-size:0.8rem;font-weight:700">Right Piece (x = 1)<br>
          <select id="pw-r"><option value=">=" ${!openR ? 'selected' : ''}>x &ge; 1 (Closed)</option><option value=">" ${openR ? 'selected' : ''}>x &gt; 1 (Open)</option></select>
        </label>
      </div>
      <div style="display:flex;justify-content:center">
        ${buildCoordinateSVG({ kind: 'piecewise', range: 5, pieces: [{ m: 0, b: -2, xMin: -5, xMax: 0, openEnd: openL, closedEnd: !openL }, { m: 1, b: 1, xMin: 1, xMax: 5, openStart: openR, closedStart: !openR }] }, 215)}
      </div>
    </div>`;
  col.querySelector('#pw-l').onchange = (e) => { s.pwLeftOp = e.target.value; rerender(); };
  col.querySelector('#pw-r').onchange = (e) => { s.pwRightOp = e.target.value; rerender(); };
}

function renderM1_Ineq(col, rerender) {
  const s = Lab1State;
  const dashed = s.ineqOp === '<' || s.ineqOp === '>';
  const shade = (s.ineqOp === '>' || s.ineqOp === '>=') ? 'above' : 'below';
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Linear Inequality Shade Tester</h3></div>
      <div class="grid-3" style="margin-bottom:8px">
        <label style="font-size:0.78rem">Op<br><select id="l1-op">
          <option value=">=" ${s.ineqOp === '>=' ? 'selected' : ''}>≥</option>
          <option value="<=" ${s.ineqOp === '<=' ? 'selected' : ''}>≤</option>
          <option value=">" ${s.ineqOp === '>' ? 'selected' : ''}>&gt;</option>
          <option value="<" ${s.ineqOp === '<' ? 'selected' : ''}>&lt;</option>
        </select></label>
        <label style="font-size:0.78rem">m<br><input id="l1-m" class="compact" type="number" value="${s.ineqM}"></label>
        <label style="font-size:0.78rem">b<br><input id="l1-b" class="compact" type="number" value="${s.ineqB}"></label>
      </div>
      <div style="display:flex;justify-content:center">${buildCoordinateSVG({ kind: 'linearIneq', m: s.ineqM, b: s.ineqB, dashed, shade, range: 5 }, 215)}</div>
      <div class="manip-tip">${dashed ? 'DASHED line (< or >)' : 'SOLID line (≤ or ≥)'} · shaded <strong>${shade.toUpperCase()}</strong></div>
    </div>`;
  col.querySelector('#l1-op').onchange = (e) => { s.ineqOp = e.target.value; rerender(); };
  col.querySelector('#l1-m').onchange = (e) => { s.ineqM = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#l1-b').onchange = (e) => { s.ineqB = Number(e.target.value) || 0; rerender(); };
}

// =========================================================================
// MODULE 2 MANIPULATIVES
// =========================================================================
function renderM2_Eq(col, rerender) {
  const s = Lab2State;
  const rhs = s.eqC - s.eqA * s.eqH;
  const rawSol = rhs / s.eqA;
  const flips = s.eqA < 0;
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Negative-Division Sign Flipper</h3><span class="badge badge-amber">a·(x + h) ≥ c</span></div>
      <div class="grid-3" style="margin-bottom:8px">
        <label style="font-size:0.78rem">a<br><input id="m2e-a" class="compact" type="number" value="${s.eqA}"></label>
        <label style="font-size:0.78rem">h<br><input id="m2e-h" class="compact" type="number" value="${s.eqH}"></label>
        <label style="font-size:0.78rem">c<br><input id="m2e-c" class="compact" type="number" value="${s.eqC}"></label>
      </div>
      <div class="math-block">${s.eqA}(x ${s.eqH >= 0 ? '+ ' + s.eqH : '- ' + Math.abs(s.eqH)}) ≥ ${s.eqC}</div>
      <div class="feedback show ${flips ? 'trap' : 'ok'}">
        Divide by <strong>${s.eqA}</strong> ${flips ? '(NEGATIVE → FLIP ≥ to ≤!)' : '(positive → keep ≥)'}: x ${flips ? '≤' : '≥'} <strong>${(s.eqC / s.eqA - s.eqH).toFixed(2).replace(/\.00$/, '')}</strong>
      </div>
    </div>`;
  col.querySelector('#m2e-a').onchange = (e) => { const v = Number(e.target.value); if (v !== 0) { s.eqA = v; rerender(); } };
  col.querySelector('#m2e-h').onchange = (e) => { s.eqH = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#m2e-c').onchange = (e) => { s.eqC = Number(e.target.value) || 0; rerender(); };
}

function renderM2_Literal(col, rerender) {
  const b = Lab2State.litB || 3;
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Literal Formula Solver · S = b² + 2bh</h3></div>
      <label style="font-size:0.82rem;font-weight:700">Given base b = <input id="m2l-b" class="compact" type="number" value="${b}"></label>
      <div style="font-family:var(--font-mono);font-size:0.86rem;background:var(--surface-2);padding:12px;border-radius:8px;margin-top:10px;line-height:1.7">
        <div>1. Plug b = ${b}: S = ${b * b} + ${2 * b}h</div>
        <div>2. Subtract ${b * b}: S - ${b * b} = ${2 * b}h</div>
        <div style="color:var(--primary-dark)"><strong>3. Divide by ${2 * b}: h = (S - ${b * b}) / ${2 * b}</strong></div>
      </div>
    </div>`;
  col.querySelector('#m2l-b').onchange = (e) => { const v = Number(e.target.value); if (v !== 0) { Lab2State.litB = v; rerender(); } };
}

function renderM2_Abs(col, rerender) {
  const s = Lab2State;
  const isOr = s.absOp === '>' || s.absOp === '>=';
  const r1 = (s.absK / s.absA) + s.absH;
  const r2 = (-s.absK / s.absA) + s.absH;
  const lo = Math.min(r1, r2), hi = Math.max(r1, r2);
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Absolute Value Two-Case Visualizer</h3></div>
      <div class="grid-3" style="margin-bottom:8px">
        <label style="font-size:0.78rem">Op<br><select id="ab-op">
          <option value=">" ${s.absOp === '>' ? 'selected' : ''}>&gt; (OR)</option>
          <option value="<=" ${s.absOp === '<=' ? 'selected' : ''}>≤ (AND)</option>
        </select></label>
        <label style="font-size:0.78rem">h<br><input id="ab-h" class="compact" type="number" value="${s.absH}"></label>
        <label style="font-size:0.78rem">RHS k<br><input id="ab-k" class="compact" type="number" min="2" value="${s.absK}"></label>
      </div>
      <div class="math-block">|${s.absA}(x - ${s.absH})| ${s.absOp === '<=' ? '≤' : '>'} ${s.absK}</div>
      <div class="feedback show ok">
        ${isOr ? `GreatOR (>): <strong>x &lt; ${lo} or x &gt; ${hi}</strong> (outward rays, open dots)` : `Less thAND (≤): <strong>${lo} ≤ x ≤ ${hi}</strong> (between, closed dots)`}
      </div>
    </div>`;
  col.querySelector('#ab-op').onchange = (e) => { s.absOp = e.target.value; rerender(); };
  col.querySelector('#ab-h').onchange = (e) => { s.absH = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#ab-k').onchange = (e) => { s.absK = Math.max(2, Number(e.target.value) || 4); rerender(); };
}

function renderM2_Forms(col, rerender) {
  const s = Lab2State;
  const m = (-s.stdA / s.stdB);
  const b = (s.stdC / s.stdB);
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Standard ↔ Slope-Intercept Converter</h3></div>
      <div class="grid-3" style="margin-bottom:8px">
        <label style="font-size:0.78rem">A<br><input id="f2-a" class="compact" type="number" value="${s.stdA}"></label>
        <label style="font-size:0.78rem">B<br><input id="f2-b" class="compact" type="number" value="${s.stdB}"></label>
        <label style="font-size:0.78rem">C<br><input id="f2-c" class="compact" type="number" value="${s.stdC}"></label>
      </div>
      <div class="math-block">${s.stdA}x ${s.stdB >= 0 ? '+ ' + s.stdB : '- ' + Math.abs(s.stdB)}y = ${s.stdC}</div>
      <div class="two-box-grid">
        <div class="organizer-box"><div class="box-label">Slope m = -A/B</div><div class="math">${m.toFixed(2).replace(/\.00$/, '')}</div></div>
        <div class="organizer-box"><div class="box-label">y-Int b = C/B</div><div class="math">${b.toFixed(2).replace(/\.00$/, '')}</div></div>
      </div>
    </div>`;
  col.querySelector('#f2-a').onchange = (e) => { s.stdA = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#f2-b').onchange = (e) => { const v = Number(e.target.value); if (v !== 0) { s.stdB = v; rerender(); } };
  col.querySelector('#f2-c').onchange = (e) => { s.stdC = Number(e.target.value) || 0; rerender(); };
}

function renderM2_LineBuilder(col, rerender) {
  const s = Lab2State;
  const dx = s.p2x - s.p1x, dy = s.p2y - s.p1y;
  const m = dx !== 0 ? dy / dx : NaN;
  const b = Number.isFinite(m) ? s.p1y - m * s.p1x : NaN;
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Two-Point Line Builder</h3></div>
      <div class="grid-4" style="margin-bottom:8px">
        <label style="font-size:0.78rem">x₁<br><input id="lb-x1" class="compact" type="number" value="${s.p1x}"></label>
        <label style="font-size:0.78rem">y₁<br><input id="lb-y1" class="compact" type="number" value="${s.p1y}"></label>
        <label style="font-size:0.78rem">x₂<br><input id="lb-x2" class="compact" type="number" value="${s.p2x}"></label>
        <label style="font-size:0.78rem">y₂<br><input id="lb-y2" class="compact" type="number" value="${s.p2y}"></label>
      </div>
      ${Number.isFinite(m) ? `<div style="display:flex;justify-content:center;margin:8px 0">${buildCoordinateSVG({ kind: 'linear', m, b, range: 6, points: [{ x: s.p1x, y: s.p1y }, { x: s.p2x, y: s.p2y }] }, 200)}</div>` : ''}
      <div class="math-block" style="font-size:0.88rem">m = ${dy}/${dx} = <strong>${Number.isFinite(m) ? m.toFixed(2).replace(/\.00$/, '') : 'undefined'}</strong></div>
    </div>`;
  col.querySelector('#lb-x1').onchange = (e) => { s.p1x = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#lb-y1').onchange = (e) => { s.p1y = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#lb-x2').onchange = (e) => { s.p2x = Number(e.target.value) || 0; rerender(); };
  col.querySelector('#lb-y2').onchange = (e) => { s.p2y = Number(e.target.value) || 0; rerender(); };
}

function renderM2_Sys2(col, rerender) {
  const s = Lab2State;
  const info = {
    independent: 'Crossing lines (different slopes) → Consistent & Independent (1 solution).',
    dependent: 'Same line stacked together (same slope & intercept) → Consistent & Dependent (∞ solutions).',
    inconsistent: 'Parallel lines (same slope, different intercepts) → Inconsistent (0 solutions).'
  };
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">System Classification Guide</h3></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">
        <button class="btn btn-sm ${s.sysType === 'independent' ? 'btn-primary' : ''}" data-st="independent">Consistent &amp; Indep.</button>
        <button class="btn btn-sm ${s.sysType === 'dependent' ? 'btn-primary' : ''}" data-st="dependent">Consistent &amp; Dep.</button>
        <button class="btn btn-sm ${s.sysType === 'inconsistent' ? 'btn-primary' : ''}" data-st="inconsistent">Inconsistent</button>
      </div>
      <div class="feedback show ok">${info[s.sysType]}</div>
    </div>`;
  col.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { s.sysType = b.dataset.st; rerender(); });
}

function renderM2_Sys3(col) {
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">3×3 Elimination Strategy</h3><span class="badge badge-indigo">Pair &amp; Eliminate</span></div>
      <div style="font-family:var(--font-mono);font-size:0.84rem;background:var(--surface-2);padding:12px;border-radius:8px;line-height:1.7">
        <div>1. Pick two equations where two variables match (e.g., x+y+z and x+y-z).</div>
        <div>2. Add or subtract them to solve for 1 variable right away!</div>
        <div>3. Plug that value back in to reduce it to a 2×2 system.</div>
      </div>
    </div>`;
}

function renderM2_SysIneq(col, rerender) {
  const s = Lab2State;
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Parallel Inequality Overlap Tool</h3></div>
      <div class="grid-2" style="margin-bottom:8px">
        <label style="font-size:0.78rem">Line 1: x + y ___ 2<br><select id="si-1">
          <option value="<" ${s.siOp1 === '<' ? 'selected' : ''}>&lt; 2 (Below)</option>
          <option value=">" ${s.siOp1 === '>' ? 'selected' : ''}>&gt; 2 (Above)</option>
        </select></label>
        <label style="font-size:0.78rem">Line 2: x + y ___ -2<br><select id="si-2">
          <option value=">" ${s.siOp2 === '>' ? 'selected' : ''}>&gt; -2 (Above)</option>
          <option value="<" ${s.siOp2 === '<' ? 'selected' : ''}>&lt; -2 (Below)</option>
        </select></label>
      </div>
      <div style="display:flex;justify-content:center">
        ${buildCoordinateSVG({ kind: 'sysIneq', range: 5, l1: { a: 1, b: 1, c: 2, op: s.siOp1 === '<' ? '<' : '>', dashed: true }, l2: { a: 1, b: 1, c: -2, op: s.siOp2 === '>' ? '>' : '<', dashed: true } }, 210)}
      </div>
    </div>`;
  col.querySelector('#si-1').onchange = (e) => { s.siOp1 = e.target.value; rerender(); };
  col.querySelector('#si-2').onchange = (e) => { s.siOp2 = e.target.value; rerender(); };
}

// =========================================================================
// MODULE 4 MANIPULATIVES
// =========================================================================
function renderM4_Classify(col, rerender) {
  const s = Lab4State;
  const degNames = { 0: 'constant', 1: 'linear', 2: 'quadratic', 3: 'cubic', 4: 'quartic', 5: 'quintic' };
  const termNames = { 1: 'monomial', 2: 'binomial', 3: 'trinomial', 4: 'polynomial' };
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Polynomial Name Builder</h3><span class="badge badge-indigo">Degree + Terms</span></div>
      <div class="grid-2" style="margin-bottom:10px">
        <label style="font-size:0.8rem;font-weight:700">Highest Exponent (Degree)<br>
          <select id="m4c-d">${[1, 2, 3, 4, 5].map(d => `<option value="${d}" ${s.deg === d ? 'selected' : ''}>${d} (${degNames[d]})</option>`).join('')}</select>
        </label>
        <label style="font-size:0.8rem;font-weight:700">Number of Terms<br>
          <select id="m4c-t">${[1, 2, 3].map(t => `<option value="${t}" ${s.terms === t ? 'selected' : ''}>${t} (${termNames[t]})</option>`).join('')}</select>
        </label>
      </div>
      <div class="math-block">Classification: <strong>${degNames[s.deg]} ${termNames[s.terms]}</strong></div>
      <div class="manip-tip">Always look for the HIGHEST exponent, even if the terms are written out of order!</div>
    </div>`;
  col.querySelector('#m4c-d').onchange = (e) => { s.deg = Number(e.target.value); rerender(); };
  col.querySelector('#m4c-t').onchange = (e) => { s.terms = Number(e.target.value); rerender(); };
}

function renderM4_EndBehavior(col, rerender) {
  const s = Lab4State;
  const isEven = s.ebDeg % 2 === 0;
  const left = isEven ? (s.ebSign > 0 ? 'Up (↑)' : 'Down (↓)') : (s.ebSign > 0 ? 'Down (↓)' : 'Up (↑)');
  const right = s.ebSign > 0 ? 'Up (↑)' : 'Down (↓)';
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Leading-Term End Behavior Tool</h3></div>
      <div class="grid-2" style="margin-bottom:10px">
        <label style="font-size:0.8rem;font-weight:700">Degree Parity<br>
          <select id="eb-d"><option value="3" ${!isEven ? 'selected' : ''}>Odd (3, 5...)</option><option value="4" ${isEven ? 'selected' : ''}>Even (2, 4...)</option></select>
        </label>
        <label style="font-size:0.8rem;font-weight:700">Leading Sign<br>
          <select id="eb-s"><option value="1" ${s.ebSign > 0 ? 'selected' : ''}>Positive (+)</option><option value="-1" ${s.ebSign < 0 ? 'selected' : ''}>Negative (-)</option></select>
        </label>
      </div>
      <div class="two-box-grid">
        <div class="organizer-box"><div class="box-label">Left End (x → -∞)</div><div class="math">${left}</div></div>
        <div class="organizer-box"><div class="box-label">Right End (x → +∞)</div><div class="math">${right}</div></div>
      </div>
      <div class="manip-tip">Turning points ≤ Degree - 1. Even degrees go the SAME way; Odd degrees go OPPOSITE ways.</div>
    </div>`;
  col.querySelector('#eb-d').onchange = (e) => { s.ebDeg = Number(e.target.value); rerender(); };
  col.querySelector('#eb-s').onchange = (e) => { s.ebSign = Number(e.target.value); rerender(); };
}

function renderM4_PolyOps(col, rerender) {
  const s = Lab4State;
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Distributing Minus &amp; Like Terms</h3></div>
      <div style="display:flex;gap:8px;margin-bottom:10px">
        <button class="btn btn-sm ${s.opMode === 'add' ? 'btn-primary' : ''}" id="op-add">Addition (+)</button>
        <button class="btn btn-sm ${s.opMode === 'sub' ? 'btn-primary' : ''}" id="op-sub">Subtraction (-)</button>
      </div>
      <div class="feedback show ${s.opMode === 'sub' ? 'trap' : 'ok'}">
        ${s.opMode === 'sub'
          ? '<strong>Subtraction Rule:</strong> Flip the sign of EVERY term inside the second parentheses before combining matching powers!'
          : '<strong>Addition Rule:</strong> Match exponents (x³ with x³, x² with x², x with x)—never add exponents when adding terms!'}
      </div>
    </div>`;
  col.querySelector('#op-add').onclick = () => { s.opMode = 'add'; rerender(); };
  col.querySelector('#op-sub').onclick = () => { s.opMode = 'sub'; rerender(); };
}

function renderM4_PolyMult(col, rerender) {
  const s = Lab4State;
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Area Box Multiply Helper</h3><span class="badge badge-teal">Add Exponents</span></div>
      <div class="grid-2" style="margin-bottom:8px">
        <label style="font-size:0.78rem">First coeff a<br><input id="pm-a" class="compact" type="number" value="${s.multA}"></label>
        <label style="font-size:0.78rem">Constant b<br><input id="pm-b" class="compact" type="number" value="${s.multB}"></label>
      </div>
      <div style="text-align:center">
        <div class="area-box-wrap">
          <div></div><div class="area-header">x²</div><div class="area-header">-2x</div>
          <div class="area-header">${s.multA}x</div><div class="area-cell">${s.multA}x³</div><div class="area-cell">${-2 * s.multA}x²</div>
          <div class="area-header">${s.multB >= 0 ? '+' + s.multB : s.multB}</div><div class="area-cell">${s.multB}x²</div><div class="area-cell">${-2 * s.multB}x</div>
        </div>
      </div>
      <div class="manip-tip">Multiply coefficients and <strong>add exponents</strong> (xᵃ · xᵇ = xᵃ⁺ᵇ).</div>
    </div>`;
  col.querySelector('#pm-a').onchange = (e) => { s.multA = Number(e.target.value) || 1; rerender(); };
  col.querySelector('#pm-b').onchange = (e) => { s.multB = Number(e.target.value) || 0; rerender(); };
}

function renderM4_Synth(col, rerender) {
  const s = Lab4State;
  const row = s.synZero ? [2, -3, 0, 5] : [2, -3, 5];
  const out = [row[0]];
  for (let i = 1; i < row.length; i++) out.push(row[i] + out[i - 1] * s.synRoot);
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Synthetic Division &amp; 0-Placeholder Lab</h3></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <button class="btn btn-sm ${s.synZero ? 'btn-teal' : ''}" id="sy-z">✓ Include 0x Placeholder</button>
        <button class="btn btn-sm ${!s.synZero ? 'btn-rose' : ''}" id="sy-nz">✗ Missing 0x (Trap)</button>
      </div>
      <div class="math-block">(2x³ - 3x² + 5) ÷ (x - ${s.synRoot}) · Box = +${s.synRoot}</div>
      <div style="font-family:var(--font-mono);font-size:0.86rem;background:var(--surface-2);padding:10px;border-radius:8px">
        <div>Top Row: [ ${row.join(',  ')} ]</div>
        <div>Bottom Row: [ ${out.slice(0, -1).join(',  ')} | Remainder: <strong>${out[out.length - 1]}</strong> ]</div>
      </div>
    </div>`;
  col.querySelector('#sy-z').onclick = () => { s.synZero = true; rerender(); };
  col.querySelector('#sy-nz').onclick = () => { s.synZero = false; rerender(); };
}

function renderM4_LongDiv(col) {
  col.innerHTML = `
    <div class="card">
      <div class="card-header"><h3 class="card-title">Polynomial Long Division Steps</h3><span class="badge badge-indigo">Quadratic Divisor</span></div>
      <div style="font-family:var(--font-mono);font-size:0.83rem;background:var(--surface-2);padding:12px;border-radius:8px;line-height:1.7">
        <div>1. Divide leading terms: x³ ÷ x² = x</div>
        <div>2. Multiply x by the entire divisor (x² + bx + c).</div>
        <div>3. <strong>Subtract carefully</strong> (flip every sign!).</div>
        <div>4. Repeat with the new leading term until remainder degree &lt; divisor degree.</div>
      </div>
    </div>`;
}

    return { renderManipulative };
  })();

  const { trophyCupSVG, trophyLabel, renderCertificateCanvas, downloadCertificatePNG } = (() => {
// Trophy Case SVG Cups & Canvas PNG Certificate Generator (ZERO PII)
function trophyCupSVG(tier, size = 44) {
  if (!tier) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="24" r="19" fill="#E2E8F0" stroke="#CBD5E1" stroke-width="2"/>
      <path d="M17 24l5 5 10-10" stroke="#64748B" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }
  const palette = tier === 'gold'
    ? { main: '#F59E0B', light: '#FDE68A', dark: '#B45309', rim: '#FBBF24' }
    : tier === 'silver'
    ? { main: '#94A3B8', light: '#E2E8F0', dark: '#475569', rim: '#CBD5E1' }
    : { main: '#D97706', light: '#FED7AA', dark: '#92400E', rim: '#F59E0B' };

  return `<svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none">
    <path d="M13 10h22v10c0 6.5-4.8 11.5-11 11.5S13 26.5 13 20V10z" fill="${palette.main}" stroke="${palette.dark}" stroke-width="2"/>
    <path d="M13 13H8c0 5 2 8 5 9" stroke="${palette.dark}" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M35 13h5c0 5-2 8-5 9" stroke="${palette.dark}" stroke-width="2.2" stroke-linecap="round"/>
    <rect x="21" y="31.5" width="6" height="6" fill="${palette.main}" stroke="${palette.dark}" stroke-width="1.8"/>
    <rect x="15" y="37.5" width="18" height="4.5" rx="2" fill="${palette.dark}"/>
    <path d="M17 13h14v4c0 3.5-2.5 6.5-7 7.5" stroke="${palette.light}" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}
function trophyLabel(tier) {
  if (tier === 'gold') return 'Gold Cup (0 Wrong)';
  if (tier === 'silver') return 'Silver Cup (1 Wrong)';
  if (tier === 'bronze') return 'Bronze Cup (2 Wrong)';
  return 'Certificate Earned';
}
function renderCertificateCanvas(cert, accountNumber) {
  const canvas = document.createElement('canvas');
  canvas.width = 1600;
  canvas.height = 1100;
  const ctx = canvas.getContext('2d');

  // Cream & Indigo formal background
  const grad = ctx.createLinearGradient(0, 0, 1600, 1100);
  grad.addColorStop(0, '#FFFDF7');
  grad.addColorStop(1, '#F8FAFF');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1600, 1100);

  // Outer ornate borders
  ctx.strokeStyle = '#312E81';
  ctx.lineWidth = 14;
  ctx.strokeRect(42, 42, 1516, 1016);

  ctx.strokeStyle = cert.trophy_tier === 'gold' ? '#D97706' : cert.trophy_tier === 'silver' ? '#64748B' : cert.trophy_tier === 'bronze' ? '#B45309' : '#0D9488';
  ctx.lineWidth = 5;
  ctx.strokeRect(64, 64, 1472, 972);

  // Corner diamonds
  const corners = [[64, 64], [1536, 64], [64, 1036], [1536, 1036]];
  ctx.fillStyle = '#312E81';
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx + 14, cy);
    ctx.lineTo(cx, cy + 14);
    ctx.lineTo(cx - 14, cy);
    ctx.closePath();
    ctx.fill();
  }

  // Header Badge
  ctx.fillStyle = '#4F46E5';
  ctx.fillRect(620, 118, 360, 44);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 20px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ALGEBRA 2', 800, 147);

  // Title
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 56px Georgia, serif';
  ctx.fillText('Certificate of Completion', 800, 245);

  ctx.fillStyle = '#475569';
  ctx.font = '400 24px Verdana, sans-serif';
  ctx.fillText('AWARDED FOR COMPLETION', 800, 315);

  // Numeric Account Number (ZERO PII)
  ctx.fillStyle = '#312E81';
  ctx.font = '700 58px monospace';
  ctx.fillText('Algebra 2 Study Hub', 800, 395);

  // Divider
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(420, 425);
  ctx.lineTo(1180, 425);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = '400 24px Verdana, sans-serif';
  ctx.fillText('has successfully completed the review assessment for', 800, 480);

  // Module & Section Title
  const modLabel = `Module ${String(cert.module_id || '').replace(/^mod/i, '')}`;
  ctx.fillStyle = '#0D9488';
  ctx.font = '700 32px Verdana, sans-serif';
  ctx.fillText(`${modLabel} · ${cert.section_title}`, 800, 545);

  // Score & Cup Badge Box
  const pct = cert.total > 0 ? Math.round((cert.best_score / cert.total) * 100) : 100;
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(430, 595, 740, 120);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(430, 595, 740, 120);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 30px Verdana, sans-serif';
  ctx.fillText(`Best Score: ${cert.best_score} / ${cert.total} (${pct}%)`, 800, 645);

  const cupText = cert.trophy_tier === 'gold'
    ? 'AWARDED: GOLD CUP (0 WRONG ANSWERS)'
    : cert.trophy_tier === 'silver'
    ? 'AWARDED: SILVER CUP (1 WRONG ANSWER)'
    : cert.trophy_tier === 'bronze'
    ? 'AWARDED: BRONZE CUP (2 WRONG ANSWERS)'
    : 'SECTION REVIEW COMPLETED';

  ctx.fillStyle = cert.trophy_tier === 'gold' ? '#B45309' : cert.trophy_tier === 'silver' ? '#475569' : cert.trophy_tier === 'bronze' ? '#92400E' : '#059669';
  ctx.font = '700 22px Verdana, sans-serif';
  ctx.fillText(cupText, 800, 690);

  // Trophy Seal Circle
  const sealX = 800, sealY = 825;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 64, 0, Math.PI * 2);
  ctx.fillStyle = cert.trophy_tier === 'gold' ? '#FEF3C7' : cert.trophy_tier === 'silver' ? '#F1F5F9' : cert.trophy_tier === 'bronze' ? '#FFEDD5' : '#D1FAE5';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = cert.trophy_tier === 'gold' ? '#F59E0B' : cert.trophy_tier === 'silver' ? '#94A3B8' : cert.trophy_tier === 'bronze' ? '#D97706' : '#059669';
  ctx.stroke();

  ctx.fillStyle = ctx.strokeStyle;
  ctx.font = '700 22px Verdana, sans-serif';
  ctx.fillText(cert.trophy_tier ? cert.trophy_tier.toUpperCase() : 'COMPLETED', sealX, sealY + 8);

  // Footer metadata
  const dateStr = new Date(cert.updated_at || cert.earned_at).toLocaleDateString();
  ctx.fillStyle = '#475569';
  ctx.font = '600 18px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`Date Earned: ${dateStr}`, 110, 980);

  ctx.textAlign = 'right';
  ctx.fillText('Algebra 2 · Modules 1–4', 1490, 980);

  return canvas;
}
function downloadCertificatePNG(cert, accountNumber) {
  const canvas = renderCertificateCanvas(cert, accountNumber);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `certificate-${cert.module_id}-${cert.section_id}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

    return { trophyCupSVG, trophyLabel, renderCertificateCanvas, downloadCertificatePNG };
  })();

  // =========================================================================
  // STUDENT APPLICATION UI
  // =========================================================================
const DraftInputs = {};

function formatModuleName(modId) {
  const m = String(modId || '').match(/^mod(\d+)$/i);
  return m ? `Module ${m[1]}` : String(modId || '');
}

function formatAssessmentLabel(a) {
  const type = a?.assessment_type || a?.assessmentType;
  const secId = a?.section_id || a?.sectionId;
  if (type === 'section_quiz') {
    const sm = String(secId || '').match(/^sec(\d+)$/i);
    return sm ? `Section ${sm[1]} Review` : 'Section Review';
  }
  if (type === 'diagnostic') return 'Diagnostic';
  if (type === 'testA') return 'Practice Test A';
  if (type === 'testB') return 'Practice Test B';
  return String(type || '');
}

function formatDiagLevelName(lvl) {
  if (lvl === 'high') return 'Original';
  if (lvl === 'medium') return 'Bridge';
  if (lvl === 'easy') return 'Foundation';
  return 'Needs Practice';
}
const StudentApp = {
  user: null,
  view: 'home', // 'home' | 'module' | 'profile' | 'review'
  modulesList: [],
  activeModId: 'mod3',
  activeModData: null, // { module, practiceState, checklist, certificates, attempts }
  modTab: 'roadmap',   // 'roadmap' | 'sec1' | 'sec2' | 'sec3' | 'diagnostic' | 'testA' | 'testB'
  secSubTab: {},       // modId -> { secId -> conceptId | 'quiz' }
  conceptFocus: {},    // `${modId}_${conceptId}` -> idx | 'all'
  assessmentDrafts: {}, // `${modId}_${type}_${secId}` -> { answers, flagged }
  diagnosticDrafts: {}, // `${modId}` -> { items: { qKey: state }, flagged: {} }
  activeReview: null,  // graded attempt object
  reviewMissedOnly: false,
  profileData: null,
  onLogout: null,
  showToast: null,
  openModal: null,
  closeModal: null
};
async function mountStudentApp(user, helpers) {
  StudentApp.user = user;
  StudentApp.onLogout = helpers.onLogout;
  StudentApp.showToast = helpers.showToast;
  StudentApp.openModal = helpers.openModal;
  StudentApp.closeModal = helpers.closeModal;
  StudentApp.view = 'home';
  await refreshModulesList();
  renderStudentShell();
}

async function refreshModulesList() {
  const res = await API.listModules();
  StudentApp.modulesList = res.modules || [];
  StudentApp.user.points = res.points;
  StudentApp.user.trophySummary = res.trophySummary;
}

async function openModule(modId, targetTab = 'roadmap') {
  const res = await API.getModule(modId);
  StudentApp.activeModId = modId;
  StudentApp.activeModData = res;
  StudentApp.view = 'module';
  StudentApp.modTab = targetTab;
  StudentApp.activeReview = null;
  // Hydrate saved practice drafts
  for (const [qid, ps] of Object.entries(res.practiceState || {})) {
    if (ps.draft) DraftInputs[`${modId}_${qid}`] = ps.draft;
  }
  renderStudentShell();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function openProfile(tabSection = null) {
  StudentApp.profileData = await API.getProfile();
  StudentApp.user.points = StudentApp.profileData.points;
  StudentApp.user.trophySummary = StudentApp.profileData.trophySummary;
  StudentApp.view = 'profile';
  renderStudentShell();
  if (tabSection) {
    const el = mountContainer.querySelector('#' + tabSection);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }
}

async function openAttemptReview(attemptId) {
  const data = await API.getAttempt(attemptId);
  StudentApp.activeReview = data;
  StudentApp.reviewMissedOnly = false;
  StudentApp.view = 'review';
  renderStudentShell();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// =========================================================================
// SHELL & HEADER
// =========================================================================
function renderStudentShell() {
  const root = appRootEl;
  const u = StudentApp.user;
  const ts = u.trophySummary || { certificates: 0, gold: 0, silver: 0, bronze: 0 };

  let navTabsHtml = '';
  if (StudentApp.view === 'module' && StudentApp.activeModData) {
    const mod = StudentApp.activeModData.module;
    const t = StudentApp.modTab;
    navTabsHtml = `
      <nav class="nav-tabs" role="tablist">
        <button class="nav-tab ${t === 'roadmap' ? 'active' : ''}" data-mtab="roadmap">Study Guide</button>
        ${mod.sections.map(s => `<button class="nav-tab ${t === s.id ? 'active' : ''}" data-mtab="${s.id}">${escHtml(s.title)}</button>`).join('')}
        <button class="nav-tab ${t === 'diagnostic' ? 'active' : ''}" data-mtab="diagnostic">Diagnostic</button>
        <button class="nav-tab ${t === 'testA' ? 'active' : ''}" data-mtab="testA">Practice Test A</button>
        <button class="nav-tab ${t === 'testB' ? 'active' : ''}" data-mtab="testB">Practice Test B</button>
      </nav>`;
  }

  root.innerHTML = `
    <header class="app-header">
      <div class="header-inner">
        <div class="brand-row">
          <div class="brand-title" id="btn-home-brand">
            <span class="brand-badge">${StudentApp.view === 'module' && StudentApp.activeModData ? `Module ${StudentApp.activeModData.module.number}` : 'Algebra 2'}</span>
            <h1>${StudentApp.view === 'module' && StudentApp.activeModData ? escHtml(StudentApp.activeModData.module.shortTitle) : 'Algebra 2 Study Hub'}</h1>
          </div>
          <div class="header-actions">
            ${RuntimeOpts.mode === 'platform' && RuntimeOpts.onBack ? '<button class="btn btn-sm" id="btn-back-hub">&larr; Hub</button>' : ''}
            <span class="pill-stat">${RuntimeOpts.mode === 'platform' ? 'Account #' + escHtml(u.accountNumber) : 'Open Study Mode'}</span>
            <span class="pill-stat points" id="hdr-points">${formatPointsPill(u.points)}</span>
            <span class="pill-stat">🥇 ${ts.gold} · 🥈 ${ts.silver} · 🥉 ${ts.bronze}</span>
            <button class="btn btn-sm" id="btn-nav-home">Modules Home</button>
            <button class="btn btn-sm btn-teal" id="btn-nav-profile">🏆 Trophy Case &amp; Profile</button>
            ${RuntimeOpts.mode === 'standalone' ? '<button class="btn btn-sm" id="btn-logout">Reset Progress</button>' : ''}
          </div>
        </div>
        ${navTabsHtml}
      </div>
    </header>
    <main class="main-container" id="student-main"></main>
  `;

  root.querySelector('#btn-home-brand').onclick = async () => { await refreshModulesList(); StudentApp.view = 'home'; renderStudentShell(); };
  root.querySelector('#btn-nav-home').onclick = async () => { await refreshModulesList(); StudentApp.view = 'home'; renderStudentShell(); };
  root.querySelector('#btn-nav-profile').onclick = () => openProfile();
  const backHubBtn = root.querySelector('#btn-back-hub');
  if (backHubBtn && RuntimeOpts.onBack) backHubBtn.onclick = RuntimeOpts.onBack;
  const logoutBtn = root.querySelector('#btn-logout');
  if (logoutBtn && StudentApp.onLogout) logoutBtn.onclick = StudentApp.onLogout;

  root.querySelectorAll('[data-mtab]').forEach(btn => {
    btn.onclick = () => {
      StudentApp.modTab = btn.dataset.mtab;
      StudentApp.activeReview = null;
      renderStudentShell();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  });

  const main = root.querySelector('#student-main');
  if (StudentApp.view === 'home') renderHomeView(main);
  else if (StudentApp.view === 'module') renderModuleView(main);
  else if (StudentApp.view === 'profile') renderProfileView(main);
  else if (StudentApp.view === 'review') renderStandaloneReview(main);
}

// =========================================================================
// DASHBOARD VIEW (ALL 4 MODULES)
// =========================================================================
function renderHomeView(main) {
  const ts = StudentApp.user.trophySummary || { certificates: 0, gold: 0, silver: 0, bronze: 0 };
  main.innerHTML = `
    <div class="section-hero">
      <div>
        <h2>Welcome to Algebra 2 Study Hub</h2>
        <p>Pick a module below to practice skills, earn Trophy Cups and Certificates, or take a Diagnostic or Practice Test.</p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
        <div class="organizer-box" style="background:#fff;border-style:solid;border-color:#FCD34D">
          <div class="box-label">Points</div>
          <div style="font-size:1.25rem;font-weight:800;color:#92400E">${pointsSymbol()} ${StudentApp.user.points}</div>
        </div>
        <div class="organizer-box" style="background:#fff;border-style:solid;border-color:#A5B4FC">
          <div class="box-label">Certificates</div>
          <div style="font-size:1.25rem;font-weight:800;color:var(--primary-dark)">${ts.certificates} / 12</div>
        </div>
        <button class="btn btn-teal" id="home-trophy-btn">🏆 Open Trophy Case</button>
      </div>
    </div>

    <div class="grid-2">
      ${StudentApp.modulesList.map(m => {
        const pct = m.practiceTotal > 0 ? Math.round((m.practiceSolved / m.practiceTotal) * 100) : 0;
        const badgeCls = m.number === 1 ? 'badge-indigo' : m.number === 2 ? 'badge-teal' : m.number === 3 ? 'badge-amber' : 'badge-emerald';
        return `
          <div class="card">
            <div class="card-header">
              <span class="badge ${badgeCls}">Module ${m.number}</span>
              <div style="display:flex;gap:6px;align-items:center;font-size:0.8rem;font-weight:700">
                <span>Certificates: ${m.certificatesEarned}/${m.sectionCount}</span>
                <span>· 🥇 ${m.cups.gold} · 🥈 ${m.cups.silver} · 🥉 ${m.cups.bronze}</span>
              </div>
            </div>
            <h3 class="card-title">${escHtml(m.shortTitle)}</h3>
            <p style="font-size:0.86rem;color:var(--text-muted);margin:6px 0 14px">${escHtml(m.subtitle)}</p>
            <div style="font-size:0.82rem;font-weight:700">Practice Problems: ${m.practiceSolved} / ${m.practiceTotal} (${pct}%)</div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin:12px 0 14px;font-size:0.8rem">
              <span class="pill-stat">Diagnostic: ${m.diagnostic ? `${m.diagnostic.score}/${m.diagnostic.total}` : 'Not taken'}</span>
              <span class="pill-stat">Test A: ${m.testA ? `${m.testA.score}/${m.testA.total}` : '—'}</span>
              <span class="pill-stat">Test B: ${m.testB ? `${m.testB.score}/${m.testB.total}` : '—'}</span>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button class="btn btn-sm btn-primary" data-open-mod="${m.id}" data-open-tab="roadmap">Study Guide</button>
              <button class="btn btn-sm" data-open-mod="${m.id}" data-open-tab="sec1">Review Sections</button>
              <button class="btn btn-sm btn-teal" data-open-mod="${m.id}" data-open-tab="diagnostic">Diagnostic</button>
              <button class="btn btn-sm" data-open-mod="${m.id}" data-open-tab="testA">Test A</button>
              <button class="btn btn-sm" data-open-mod="${m.id}" data-open-tab="testB">Test B</button>
            </div>
          </div>`;
      }).join('')}
    </div>
  `;

  main.querySelector('#home-trophy-btn').onclick = () => openProfile();
  main.querySelectorAll('[data-open-mod]').forEach(btn => {
    btn.onclick = () => openModule(btn.dataset.openMod, btn.dataset.openTab);
  });
}

// =========================================================================
// MODULE VIEW (STUDY GUIDE, SECTIONS, DIAGNOSTIC, TEST A, TEST B)
// =========================================================================
function renderModuleView(main) {
  const { module: mod } = StudentApp.activeModData;
  const tab = StudentApp.modTab;
  if (tab === 'roadmap') {
    renderModuleStudyGuide(main);
  } else if (tab.startsWith('sec')) {
    const sec = mod.sections.find(s => s.id === tab) || mod.sections[0];
    renderSectionView(main, mod, sec);
  } else if (tab === 'diagnostic') {
    renderDiagnosticView(main, mod, mod.diagnostic);
  } else if (tab === 'testA') {
    renderAssessmentView(main, mod, 'testA', null, mod.testA.title, mod.testA.subtitle, mod.testA.items);
  } else if (tab === 'testB') {
    renderAssessmentView(main, mod, 'testB', null, mod.testB.title, mod.testB.subtitle, mod.testB.items);
  }
}

function renderModuleStudyGuide(main) {
  const { module: mod, practiceState, checklist, certificates, attempts } = StudentApp.activeModData;
  const bestOf = (type) => {
    const list = attempts.filter(a => a.assessment_type === type);
    return list.length ? list.reduce((b, c) => (c.score > b.score ? c : b), list[0]) : null;
  };
  const dBest = bestOf('diagnostic');
  const aBest = bestOf('testA');
  const bBest = bestOf('testB');

  main.innerHTML = `
    <div class="section-hero">
      <div>
        <h2>${escHtml(mod.title)}</h2>
        <p>${escHtml(mod.subtitle)}</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-primary" id="sg-start-s1">Start Section 01 →</button>
        <button class="btn btn-teal" id="sg-diag">Diagnostic Test</button>
      </div>
    </div>

    <div class="grid-3">
      ${mod.sections.map(sec => {
        const solved = sec.practice.filter(p => practiceState[p.id]?.solved).length;
        const cert = certificates.find(c => c.section_id === sec.id);
        return `
          <div class="card">
            <div class="card-header">
              <span class="badge badge-indigo">${escHtml(sec.title.split('·')[0].trim())}</span>
              ${cert ? `<span class="badge ${cert.trophy_tier === 'gold' ? 'badge-amber' : cert.trophy_tier === 'silver' ? 'badge-indigo' : cert.trophy_tier === 'bronze' ? 'badge-amber' : 'badge-emerald'}">${trophyLabel(cert.trophy_tier)}</span>` : '<span class="badge badge-indigo">Not Yet Earned</span>'}
            </div>
            <h3 class="card-title">${escHtml(sec.title)}</h3>
            <p style="font-size:0.84rem;color:var(--text-muted);margin:6px 0 10px">${escHtml(sec.subtitle)}</p>
            <div style="font-size:0.82rem;font-weight:700">Practice: ${solved}/${sec.practice.length} · Review Quiz: ${cert ? `${cert.best_score}/${cert.total}` : '—'}</div>
            <div class="progress-track"><div class="progress-fill" style="width:${sec.practice.length ? Math.round((solved / sec.practice.length) * 100) : 0}%"></div></div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px">
              <button class="btn btn-sm btn-primary" data-jump-sec="${sec.id}">Open Practice</button>
              <button class="btn btn-sm btn-teal" data-jump-quiz="${sec.id}">Take Review Quiz</button>
            </div>
          </div>`;
      }).join('')}
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header"><h3 class="card-title">5 Things to Watch Out For</h3></div>
        ${mod.topTraps.map((t, i) => `
          <div class="trap-item">
            <div class="trap-num">${i + 1}</div>
            <div><strong>${escHtml(t.title)}</strong><br><span style="color:var(--text-muted)">${escHtml(t.desc)}</span></div>
          </div>`).join('')}
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Readiness Checklist &amp; Tests</h3></div>
        ${mod.checklistItems.map((txt, idx) => `
          <label style="display:flex;align-items:center;gap:10px;padding:9px 12px;border:1px solid var(--border);border-radius:8px;margin-bottom:8px;cursor:pointer;font-size:0.86rem;background:${checklist[idx] ? 'var(--emerald-soft)' : '#fff'}">
            <input type="checkbox" data-chk="${idx}" ${checklist[idx] ? 'checked' : ''}>
            <span>${escHtml(txt)}</span>
          </label>`).join('')}
        <div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;font-size:0.84rem">
          <div>
            <strong>Diagnostic:</strong> ${dBest ? `${dBest.score}/${dBest.total}` : '—'} ·
            <strong>Test A:</strong> ${aBest ? `${aBest.score}/${aBest.total}` : '—'} ·
            <strong>Test B:</strong> ${bBest ? `${bBest.score}/${bBest.total}` : '—'}
          </div>
          <div style="display:flex;gap:6px">
            <button class="btn btn-sm btn-teal" id="sg-tA">Test A</button>
            <button class="btn btn-sm btn-primary" id="sg-tB">Test B</button>
          </div>
        </div>
      </div>
    </div>`;

  main.querySelector('#sg-start-s1').onclick = () => { StudentApp.modTab = 'sec1'; renderStudentShell(); };
  main.querySelector('#sg-diag').onclick = () => { StudentApp.modTab = 'diagnostic'; renderStudentShell(); };
  main.querySelector('#sg-tA').onclick = () => { StudentApp.modTab = 'testA'; renderStudentShell(); };
  main.querySelector('#sg-tB').onclick = () => { StudentApp.modTab = 'testB'; renderStudentShell(); };
  main.querySelectorAll('[data-jump-sec]').forEach(b => b.onclick = () => { StudentApp.modTab = b.dataset.jumpSec; renderStudentShell(); });
  main.querySelectorAll('[data-jump-quiz]').forEach(b => b.onclick = () => {
    StudentApp.secSubTab[mod.id] = StudentApp.secSubTab[mod.id] || {};
    StudentApp.secSubTab[mod.id][b.dataset.jumpQuiz] = 'quiz';
    StudentApp.modTab = b.dataset.jumpQuiz;
    renderStudentShell();
  });
  main.querySelectorAll('[data-chk]').forEach(cb => cb.onchange = async () => {
    const idx = Number(cb.dataset.chk);
    checklist[idx] = cb.checked;
    await API.saveChecklist(mod.id, checklist);
    renderModuleStudyGuide(main);
  });
}

// =========================================================================
// SECTION CONCEPT WORKSPACE & SECTION REVIEW QUIZ
// =========================================================================
function renderSectionView(main, mod, sec) {
  if (!StudentApp.secSubTab[mod.id]) StudentApp.secSubTab[mod.id] = {};
  let sub = StudentApp.secSubTab[mod.id][sec.id];
  const validIds = [...sec.concepts.map(c => c.id), 'quiz'];
  if (!validIds.includes(sub)) {
    sub = sec.concepts[0].id;
    StudentApp.secSubTab[mod.id][sec.id] = sub;
  }

  const pState = StudentApp.activeModData.practiceState;
  const solvedCount = sec.practice.filter(q => pState[q.id]?.solved).length;
  const cert = StudentApp.activeModData.certificates.find(c => c.section_id === sec.id);

  main.innerHTML = `
    <div class="section-hero">
      <div>
        <h2>${escHtml(sec.title)}</h2>
        <p>${escHtml(sec.subtitle)}</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <span class="pill-stat">Practice: ${solvedCount}/${sec.practice.length}</span>
        <span class="pill-stat">${cert ? `Best Review: ${cert.best_score}/${cert.total} (${trophyLabel(cert.trophy_tier)})` : 'Review: Not submitted'}</span>
      </div>
    </div>
    <div class="sub-nav">
      ${sec.concepts.map(c => {
        const done = c.qIds.filter(id => pState[id]?.solved).length;
        return `<button class="sub-btn ${sub === c.id ? 'active' : ''}" data-sub="${c.id}">${escHtml(c.label)} (${done}/${c.qIds.length})</button>`;
      }).join('')}
      <button class="sub-btn ${sub === 'quiz' ? 'active' : ''}" data-sub="quiz">📝 ${sec.quiz.length}-Question Section Review</button>
    </div>
    <div id="sec-body"></div>`;

  main.querySelectorAll('[data-sub]').forEach(b => b.onclick = () => {
    StudentApp.secSubTab[mod.id][sec.id] = b.dataset.sub;
    StudentApp.activeReview = null;
    renderSectionView(main, mod, sec);
  });

  const body = main.querySelector('#sec-body');
  if (sub === 'quiz') {
    renderAssessmentView(
      body, mod, 'section_quiz', sec.id,
      `Section Review · ${sec.title}`,
      'Earn a Certificate of Completion! 0 wrong = Gold Cup, 1 wrong = Silver Cup, 2 wrong = Bronze Cup.',
      sec.quiz
    );
  } else {
    const concept = sec.concepts.find(c => c.id === sub) || sec.concepts[0];
    renderConceptWorkspace(body, mod, sec, concept);
  }
}

function renderConceptWorkspace(body, mod, sec, concept) {
  const questions = concept.qIds.map(id => sec.practice.find(q => q.id === id)).filter(Boolean);
  const focusKey = `${mod.id}_${concept.id}`;
  let focus = StudentApp.conceptFocus[focusKey];
  if (focus === undefined || (focus !== 'all' && (focus < 0 || focus >= questions.length))) {
    focus = 0;
    StudentApp.conceptFocus[focusKey] = 0;
  }
  const visibleQs = focus === 'all' ? questions : [questions[focus]];
  const pState = StudentApp.activeModData.practiceState;

  body.innerHTML = `
    <div class="concept-split">
      <div class="concept-manip-col" id="manip-col"></div>
      <div>
        <div class="q-stepper">
          <div class="q-step-pills">
            ${questions.map((q, idx) => {
              const solved = !!(pState[q.id]?.solved);
              return `<button class="q-step-pill ${focus === idx ? 'active' : ''} ${solved ? 'solved' : ''}" data-fidx="${idx}">Q${idx + 1}${solved ? ' ✓' : ''}</button>`;
            }).join('')}
            <button class="q-step-pill ${focus === 'all' ? 'active' : ''}" data-fidx="all">Show All (${questions.length})</button>
          </div>
          ${focus !== 'all' ? `
            <div style="display:flex;gap:6px">
              <button class="btn btn-sm" id="q-prev" ${focus <= 0 ? 'disabled' : ''}>← Prev</button>
              <button class="btn btn-sm btn-primary" id="q-next" ${focus >= questions.length - 1 ? 'disabled' : ''}>Next →</button>
            </div>` : ''}
        </div>
        <div id="practice-col">
          ${visibleQs.map(q => {
            const globalNum = sec.practice.findIndex(item => item.id === q.id) + 1;
            return renderPracticeCardHTML(mod.id, q, globalNum, !!(pState[q.id]?.solved));
          }).join('')}
        </div>
      </div>
    </div>`;

  const rerenderWorkspace = () => renderConceptWorkspace(body, mod, sec, concept);
  renderManipulative(concept.manipId, body.querySelector('#manip-col'), rerenderWorkspace);

  body.querySelectorAll('[data-fidx]').forEach(b => b.onclick = () => {
    StudentApp.conceptFocus[focusKey] = b.dataset.fidx === 'all' ? 'all' : Number(b.dataset.fidx);
    rerenderWorkspace();
  });
  const prevBtn = body.querySelector('#q-prev');
  const nextBtn = body.querySelector('#q-next');
  if (prevBtn) prevBtn.onclick = () => { StudentApp.conceptFocus[focusKey] = focus - 1; rerenderWorkspace(); };
  if (nextBtn) nextBtn.onclick = () => { StudentApp.conceptFocus[focusKey] = focus + 1; rerenderWorkspace(); };

  wirePracticeCardListeners(body, mod.id, sec.id, visibleQs, rerenderWorkspace);
}

function renderPracticeCardHTML(modId, q, num, solved) {
  const key = `${modId}_${q.id}`;
  const d = DraftInputs[key] || (DraftInputs[key] = {});
  let inner = '';

  if (q.type === 'multi_input') {
    inner = `
      ${q.svgPreview ? `<div style="margin-bottom:10px">${buildCoordinateSVG(q.svgPreview, 195)}</div>` : ''}
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end">
        ${q.fields.map(f => {
          const val = d[f.key] ?? '';
          if (f.kind === 'select') {
            return `<label style="font-size:0.82rem;font-weight:600">${escHtml(f.label)}<br>
              <select data-df="${key}" data-dk="${f.key}">
                ${f.options.map(op => `<option value="${escHtml(op)}" ${val === op ? 'selected' : ''}>${escHtml(op || '-- select --')}</option>`).join('')}
              </select></label>`;
          }
          return `<label style="font-size:0.82rem;font-weight:600">${escHtml(f.label)}<br>
            <input class="compact" type="text" placeholder="${escHtml(f.placeholder || '')}" value="${escHtml(val)}" data-df="${key}" data-dk="${f.key}"></label>`;
        }).join('')}
      </div>`;
  } else if (q.type === 'two_box_maxmin') {
    inner = `
      <div class="two-box-grid">
        <div class="organizer-box">
          <div class="box-label">Axis of Symmetry · x = -b / (2a)</div>
          <label style="font-size:0.82rem">x = <input class="compact" type="text" value="${escHtml(d.x || '')}" data-df="${key}" data-dk="x"></label>
        </div>
        <div class="organizer-box">
          <div class="box-label">Max / Min Value · Plug x into y</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <select data-df="${key}" data-dk="kind">
              <option value="">-- Max/Min --</option>
              <option value="Maximum" ${d.kind === 'Maximum' ? 'selected' : ''}>Maximum</option>
              <option value="Minimum" ${d.kind === 'Minimum' ? 'selected' : ''}>Minimum</option>
            </select>
            <label style="font-size:0.82rem">y = <input class="compact" type="text" value="${escHtml(d.val || '')}" data-df="${key}" data-dk="val"></label>
          </div>
        </div>
      </div>`;
  } else if (q.type === 'area_box_std') {
    inner = `
      <div style="display:flex;flex-wrap:wrap;gap:16px;align-items:center">
        <div>
          <div class="area-box-wrap">
            <div></div><div class="area-header">${q.boxLabels.top[0]}</div><div class="area-header">${q.boxLabels.top[1]}</div>
            <div class="area-header">${q.boxLabels.side[0]}</div>
            <input class="compact" placeholder="?" value="${escHtml(d.b0 || '')}" data-df="${key}" data-dk="b0">
            <input class="compact" placeholder="?" value="${escHtml(d.b1 || '')}" data-df="${key}" data-dk="b1">
            <div class="area-header">${q.boxLabels.side[1]}</div>
            <input class="compact" placeholder="?" value="${escHtml(d.b2 || '')}" data-df="${key}" data-dk="b2">
            <input class="compact" placeholder="?" value="${escHtml(d.b3 || '')}" data-df="${key}" data-dk="b3">
          </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;font-family:var(--font-mono)">
          y = <input class="compact" placeholder="a" value="${escHtml(d.a || '')}" data-df="${key}" data-dk="a">x² +
          <input class="compact" placeholder="b" value="${escHtml(d.b || '')}" data-df="${key}" data-dk="b">x +
          <input class="compact" placeholder="c" value="${escHtml(d.c || '')}" data-df="${key}" data-dk="c">
        </div>
      </div>`;
  } else if (q.type === 'choice_grid') {
    inner = `
      <table class="table-5pt" style="max-width:480px">
        <thead><tr><th>Choice</th><th>Equation</th><th>Match?</th></tr></thead>
        <tbody>${q.choices.map(ch => `
          <tr>
            <td><strong>${ch.letter}</strong></td>
            <td style="font-family:var(--font-mono)">${escHtml(ch.eq)}</td>
            <td><select data-df="${key}" data-dk="${ch.letter}">
              <option value="">--</option>
              <option value="YES" ${d[ch.letter] === 'YES' ? 'selected' : ''}>YES</option>
              <option value="NO" ${d[ch.letter] === 'NO' ? 'selected' : ''}>NO</option>
            </select></td>
          </tr>`).join('')}</tbody>
      </table>`;
  } else if (q.type === 'aroc_steps') {
    inner = `
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end">
        <label style="font-size:0.82rem;font-weight:600">f(${q.x1}) =<br><input class="compact" value="${escHtml(d.f1 || '')}" data-df="${key}" data-dk="f1"></label>
        <label style="font-size:0.82rem;font-weight:600">f(${q.x2}) =<br><input class="compact" value="${escHtml(d.f2 || '')}" data-df="${key}" data-dk="f2"></label>
        <label style="font-size:0.82rem;font-weight:600">Average Rate of Change =<br><input class="compact" value="${escHtml(d.aroc || '')}" data-df="${key}" data-dk="aroc"></label>
      </div>`;
  } else if (q.type === 'factoring_ac') {
    inner = `
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end">
        <label style="font-size:0.82rem;font-weight:600">a·c =<br><input class="compact" value="${escHtml(d.ac || '')}" data-df="${key}" data-dk="ac"></label>
        <label style="font-size:0.82rem;font-weight:600">b =<br><input class="compact" value="${escHtml(d.b || '')}" data-df="${key}" data-dk="b"></label>
        <label style="font-size:0.82rem;font-weight:600">Root 1<br><input class="compact" placeholder="-5/2" value="${escHtml(d.r1 || '')}" data-df="${key}" data-dk="r1"></label>
        <label style="font-size:0.82rem;font-weight:600">Root 2<br><input class="compact" placeholder="1/3" value="${escHtml(d.r2 || '')}" data-df="${key}" data-dk="r2"></label>
      </div>`;
  } else if (q.type === 'factoring_gcf') {
    inner = `
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end">
        <label style="font-size:0.82rem;font-weight:600">Positive GCF<br><input class="compact" value="${escHtml(d.gcf || '')}" data-df="${key}" data-dk="gcf"></label>
        <label style="font-size:0.82rem;font-weight:600">Root 1<br><input class="compact" value="${escHtml(d.r1 || '')}" data-df="${key}" data-dk="r1"></label>
        <label style="font-size:0.82rem;font-weight:600">Root 2<br><input class="compact" value="${escHtml(d.r2 || '')}" data-df="${key}" data-dk="r2"></label>
      </div>`;
  } else if (q.type === 'cubic_factor') {
    inner = `<label style="font-size:0.84rem;font-weight:600">Completely Factored Form:<br><input class="wide" type="text" placeholder="e.g., 8x(2x+5)(x-1)" value="${escHtml(d.expr || '')}" data-df="${key}" data-dk="expr"></label>`;
  } else if (q.type === 'complex_sqrt') {
    inner = `
      <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end">
        <label style="font-size:0.82rem;font-weight:600">Isolated x² =<br><input class="compact" value="${escHtml(d.x2 || '')}" data-df="${key}" data-dk="x2"></label>
        <label style="font-size:0.82rem;font-weight:600">Final Answer<br><input style="width:170px" type="text" placeholder="±2i√5" value="${escHtml(d.final || '')}" data-df="${key}" data-dk="final" id="inp-${key}-final"></label>
        <button class="btn btn-sm" data-ins="${key}" data-sym="±">±</button>
        <button class="btn btn-sm" data-ins="${key}" data-sym="√">√</button>
      </div>`;
  } else if (q.type === 'cts_5row') {
    inner = `
      <div class="grid-4">
        <label style="font-size:0.8rem;font-weight:600">b/2<br><input class="compact" value="${escHtml(d.half || '')}" data-df="${key}" data-dk="half"></label>
        <label style="font-size:0.8rem;font-weight:600">(b/2)²<br><input class="compact" value="${escHtml(d.magic || '')}" data-df="${key}" data-dk="magic"></label>
        <label style="font-size:0.8rem;font-weight:600">Right Side<br><input class="compact" value="${escHtml(d.newc || '')}" data-df="${key}" data-dk="newc"></label>
        <label style="font-size:0.8rem;font-weight:600">Solutions<br><select data-df="${key}" data-dk="roots">
          <option value="">-- select --</option>
          ${q.ansChoices.map(c => `<option value="${escHtml(c)}" ${d.roots === c ? 'selected' : ''}>${escHtml(c)}</option>`).join('')}
        </select></label>
      </div>`;
  } else if (q.type === 'disc_step') {
    inner = `
      <div class="grid-4">
        <label style="font-size:0.8rem;font-weight:600">a<br><input class="compact" value="${escHtml(d.a || '')}" data-df="${key}" data-dk="a"></label>
        <label style="font-size:0.8rem;font-weight:600">b<br><input class="compact" value="${escHtml(d.b || '')}" data-df="${key}" data-dk="b"></label>
        <label style="font-size:0.8rem;font-weight:600">c<br><input class="compact" value="${escHtml(d.c || '')}" data-df="${key}" data-dk="c"></label>
        <label style="font-size:0.8rem;font-weight:600">Discriminant =<br><input class="compact" value="${escHtml(d.d || '')}" data-df="${key}" data-dk="d"></label>
      </div>
      <div style="margin-top:8px"><label style="font-size:0.8rem;font-weight:600">Solutions:
        <select data-df="${key}" data-dk="sol">
          <option value="">-- select --</option>
          <option value="2 real solutions" ${d.sol === '2 real solutions' ? 'selected' : ''}>2 real solutions</option>
          <option value="1 real solution" ${d.sol === '1 real solution' ? 'selected' : ''}>1 real solution</option>
          <option value="2 complex solutions" ${d.sol === '2 complex solutions' ? 'selected' : ''}>2 complex solutions</option>
        </select></label></div>`;
  } else if (q.type === 'graph_eq' || q.type === 'graph_ineq') {
    inner = renderInteractiveGraphWidgetHTML(key, q, d, false);
  }

  return `
    <div class="q-card ${solved ? 'correct' : ''}" id="card-${q.id}">
      <div class="q-meta">
        <span class="q-num">Question ${num} · ${escHtml(q.tag)}</span>
        ${solved ? '<span class="badge badge-emerald">✓ Solved (+5 pts)</span>' : '<span class="badge badge-indigo">Practice (+5 pts)</span>'}
      </div>
      <div class="q-prompt">${q.prompt}</div>
      ${inner}
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
        <button class="btn btn-sm btn-primary" data-chk-p="${q.id}">Check Work</button>
        <button class="btn btn-sm" data-hint-p="${q.id}">💡 Hint</button>
      </div>
      <div class="hint-box" id="hint-${q.id}">${q.hint}</div>
      <div class="feedback" id="fb-${q.id}"></div>
    </div>`;
}

function wirePracticeCardListeners(root, modId, secId, visibleQs, rerender) {
  root.querySelectorAll('[data-df]').forEach(el => {
    const key = el.dataset.df, dk = el.dataset.dk;
    const evt = el.tagName === 'SELECT' ? 'change' : 'input';
    el.addEventListener(evt, () => {
      if (!DraftInputs[key]) DraftInputs[key] = {};
      DraftInputs[key][dk] = el.value;
    });
  });

  root.querySelectorAll('[data-ins]').forEach(btn => {
    btn.onclick = () => {
      const key = btn.dataset.ins;
      if (!DraftInputs[key]) DraftInputs[key] = {};
      DraftInputs[key].final = (DraftInputs[key].final || '') + btn.dataset.sym;
      rerender();
    };
  });

  root.querySelectorAll('[data-hint-p]').forEach(btn => {
    btn.onclick = () => {
      const h = root.querySelector(`#hint-${btn.dataset.hintP}`);
      if (h) h.classList.toggle('show');
    };
  });

  visibleQs.forEach(q => {
    if (q.type === 'graph_eq' || q.type === 'graph_ineq') {
      const key = `${modId}_${q.id}`;
      wireInteractiveGraphWidget(root, key, rerender);
    }
  });

  root.querySelectorAll('[data-chk-p]').forEach(btn => {
    btn.onclick = async () => {
      const qid = btn.dataset.chkP;
      const q = visibleQs.find(item => item.id === qid);
      const key = `${modId}_${qid}`;
      const d = DraftInputs[key] || {};
      const res = checkPracticeQuestionClient(q, d);

      const fb = root.querySelector(`#fb-${qid}`);
      fb.className = `feedback show ${res.ok ? 'ok' : res.trap ? 'trap' : 'err'}`;
      fb.innerHTML = `<strong>${res.ok ? '✓ Correct!' : res.trap ? '⚠️ Watch Out:' : '✗ Keep Trying:'}</strong> ${res.msg}`;

      try {
        const apiRes = await API.checkPractice({
          moduleId: modId,
          sectionId: secId,
          questionId: qid,
          draft: d,
          solved: res.ok
        });
        StudentApp.activeModData.practiceState[qid] = {
          solved: apiRes.solved,
          draft: d
        };
        StudentApp.user.points = apiRes.points;
        const ptsEl = appRootEl.querySelector('#hdr-points');
        if (ptsEl) ptsEl.textContent = formatPointsPill(apiRes.points);
        if (apiRes.pointsAwarded > 0) {
          StudentApp.showToast(formatPointsAwardToast(apiRes.pointsAwarded));
        }
        if (res.ok) {
          root.querySelector(`#card-${qid}`)?.classList.add('correct');
        }
      } catch (e) {
        StudentApp.showToast(e.message);
      }
    };
  });
}

// =========================================================================
// INTERACTIVE GRAPH WIDGET (MOD 3 Q18-Q20 & PRACTICE)
// =========================================================================
function renderInteractiveGraphWidgetHTML(key, q, d, disabled) {
  if (!d.table) d.table = Array.from({ length: 5 }, () => ({ x: '', y: '' }));
  if (!d.pts) d.pts = [];
  const isIneq = q.type === 'graph_ineq' || q.kind === 'graph_ineq';
  const disAttr = disabled ? 'disabled' : '';
  return `
    <div style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">
      <div style="flex:1;min-width:220px">
        <table class="table-5pt">
          <thead><tr><th>x</th><th>y</th><th>Note</th></tr></thead>
          <tbody>
            ${[0, 1, 2, 3, 4].map(r => `
              <tr class="${r === 2 ? 'vertex-row' : ''}">
                <td><input class="compact" style="width:54px" ${disAttr} value="${escHtml(d.table[r].x)}" data-gt="${key}" data-row="${r}" data-col="x"></td>
                <td><input class="compact" style="width:54px" ${disAttr} value="${escHtml(d.table[r].y)}" data-gt="${key}" data-row="${r}" data-col="y"></td>
                <td>${r === 2 ? 'VERTEX' : 'Mirror'}</td>
              </tr>`).join('')}
          </tbody>
        </table>
        ${isIneq ? `
          <div style="margin-top:10px;display:flex;flex-direction:column;gap:6px;font-size:0.82rem">
            <div><strong>Boundary:</strong>
              <select ${disAttr} data-gs="${key}" data-gk="line">
                <option value="">--</option>
                <option value="SOLID" ${d.line === 'SOLID' ? 'selected' : ''}>SOLID (≤, ≥)</option>
                <option value="DASHED" ${d.line === 'DASHED' ? 'selected' : ''}>DASHED (<, >)</option>
              </select>
            </div>
            <div><strong>Test (0, 0):</strong>
              <select ${disAttr} data-gs="${key}" data-gk="test">
                <option value="">--</option>
                <option value="TRUE" ${d.test === 'TRUE' ? 'selected' : ''}>TRUE</option>
                <option value="FALSE" ${d.test === 'FALSE' ? 'selected' : ''}>FALSE</option>
              </select>
            </div>
            <div><strong>Shade:</strong>
              <select ${disAttr} data-gs="${key}" data-gk="shade">
                <option value="">--</option>
                <option value="Inside" ${d.shade === 'Inside' ? 'selected' : ''}>Inside</option>
                <option value="Outside" ${d.shade === 'Outside' ? 'selected' : ''}>Outside</option>
              </select>
            </div>
          </div>` : ''}
      </div>
      <div class="svg-plot-wrap">
        <div style="${disabled ? 'pointer-events:none;opacity:0.92;' : ''}">
          ${buildParabolaSVG({
            a: q.a || 1, b: q.b || 0, c: q.c || 0, size: 235, range: 6,
            interactiveId: `plot-${key}`,
            userPoints: d.pts,
            drawUserCurve: d.pts.length >= 3,
            dashed: isIneq ? d.line === 'DASHED' : false,
            shade: isIneq && d.shade ? d.shade.toLowerCase() : null
          })}
        </div>
        <div style="display:flex;gap:8px;align-items:center;font-size:0.78rem;color:var(--text-muted)">
          <span>Click grid to plot (${d.pts.length}/5 pts)</span>
          <button class="btn btn-sm" ${disAttr} data-gclr="${key}">Clear</button>
        </div>
      </div>
    </div>`;
}

function wireInteractiveGraphWidget(root, key, rerender, onChange = null) {
  root.querySelectorAll(`[data-gt="${key}"]`).forEach(inp => {
    inp.addEventListener('input', () => {
      const d = DraftInputs[key] || (DraftInputs[key] = { table: Array.from({ length: 5 }, () => ({ x: '', y: '' })), pts: [] });
      d.table[Number(inp.dataset.row)][inp.dataset.col] = inp.value;
      if (onChange) onChange();
    });
  });
  root.querySelectorAll(`[data-gs="${key}"]`).forEach(sel => {
    sel.addEventListener('change', () => {
      const d = DraftInputs[key] || (DraftInputs[key] = { table: Array.from({ length: 5 }, () => ({ x: '', y: '' })), pts: [] });
      d[sel.dataset.gk] = sel.value;
      if (onChange) onChange();
      if (sel.dataset.gk === 'line' || sel.dataset.gk === 'shade') rerender();
    });
  });
  const clr = root.querySelector(`[data-gclr="${key}"]`);
  if (clr) {
    clr.onclick = () => {
      if (DraftInputs[key]) DraftInputs[key].pts = [];
      if (onChange) onChange();
      rerender();
    };
  }
  const svgEl = root.querySelector(`#plot-${key}`);
  if (svgEl) {
    svgEl.onclick = (ev) => {
      const pt = getGridCoordFromClick(svgEl, ev);
      if (!pt) return;
      const d = DraftInputs[key] || (DraftInputs[key] = { table: Array.from({ length: 5 }, () => ({ x: '', y: '' })), pts: [] });
      if (!d.pts) d.pts = [];
      const idx = d.pts.findIndex(p => p.x === pt.x && p.y === pt.y);
      if (idx >= 0) d.pts.splice(idx, 1);
      else d.pts.push(pt);
      if (onChange) onChange();
      rerender();
    };
  }
}

// =========================================================================
// ASSESSMENTS (SECTION REVIEW QUIZ, DIAGNOSTIC, TEST A, TEST B) & TEST REVIEW
// =========================================================================
const CONF_LABELS = [
  { val: 0, short: "Don't know" },
  { val: 1, short: 'Guess' },
  { val: 2, short: 'Unsure' },
  { val: 3, short: 'Somewhat' },
  { val: 4, short: 'Confident' },
  { val: 5, short: 'Know this' }
];

function createEmptyDiagItemState() {
  return {
    currentLevel: 'high',
    selections: { high: [], medium: [], easy: [] },
    confidences: { high: null, medium: null, easy: null },
    history: [],
    status: 'in_progress', // 'in_progress' | 'mastered' | 'incorrect'
    masteredLevel: null,
    lastFeedback: null
  };
}

function getDiagTargetForLevel(q, lvl) {
  if (lvl === 'high') return { ...q, level: 3, label: 'Original' };
  if (lvl === 'medium') return q.scaffolds?.medium || null;
  if (lvl === 'easy') return q.scaffolds?.easy || null;
  return null;
}

function buildDiagSubmissionEntry(q, st) {
  const activeLvl = st.masteredLevel && st.masteredLevel !== 'none' ? st.masteredLevel : st.currentLevel;
  const conf = st.confidences[activeLvl];
  const historyCopy = [...st.history];

  if (activeLvl === 'medium' || activeLvl === 'easy') {
    if (!historyCopy.some(h => h.level === 'high')) {
      historyCopy.unshift({
        level: 'high',
        skipped: true,
        confidence: st.confidences.high
      });
    }
  }
  if (activeLvl === 'easy') {
    if (!historyCopy.some(h => h.level === 'medium')) {
      const highIdx = historyCopy.findIndex(h => h.level === 'high');
      historyCopy.splice(highIdx + 1, 0, {
        level: 'medium',
        skipped: true,
        confidence: st.confidences.medium
      });
    }
  }

  const alreadyCheckedCurrent = historyCopy.some(h => h.level === st.currentLevel);
  if (!alreadyCheckedCurrent && st.status === 'in_progress') {
    const sel = st.selections[st.currentLevel] || [];
    if (sel.length > 0) {
      historyCopy.push({
        level: st.currentLevel,
        skipped: false,
        selectedAnswer: sel,
        confidence: conf
      });
    } else {
      historyCopy.push({
        level: st.currentLevel,
        skipped: true,
        confidence: conf
      });
    }
  }
  return {
    finalLevel: activeLvl,
    selectedAnswer: st.selections[activeLvl] || [],
    confidence: conf,
    gaveUp: st.masteredLevel === 'none' || st.status === 'incorrect',
    history: historyCopy
  };
}

function renderDiagnosticView(container, mod, items) {
  if (StudentApp.activeReview &&
      StudentApp.activeReview.moduleId === mod.id &&
      StudentApp.activeReview.assessmentType === 'diagnostic') {
    renderReviewResults(container, StudentApp.activeReview, mod, () => {
      StudentApp.activeReview = null;
      renderDiagnosticView(container, mod, items);
    });
    return;
  }

  const draft = StudentApp.diagnosticDrafts[mod.id] || (StudentApp.diagnosticDrafts[mod.id] = { items: {}, flagged: {} });
  const past = StudentApp.activeModData.attempts.filter(a => a.assessment_type === 'diagnostic');

  const getItemState = (qKey) => draft.items[qKey] || (draft.items[qKey] = createEmptyDiagItemState());

  const isRatedReady = (q) => {
    const st = getItemState(q.id || `q${q.num}`);
    const lvl = st.masteredLevel && st.masteredLevel !== 'none' ? st.masteredLevel : st.currentLevel;
    return st.confidences[lvl] !== null && st.confidences[lvl] !== undefined;
  };
  const ratedCount = items.filter(isRatedReady).length;

  const isLevelMissed = (st, lvl) => st.history.some(h => h.level === lvl && !h.skipped && !h.ok);
  const isLevelPassed = (st, lvl) => st.masteredLevel === lvl;

  const altPillClass = (st, lvl, baseCls) => {
    if (isLevelPassed(st, lvl)) return `alt-pill ${baseCls} passed`;
    if (isLevelMissed(st, lvl)) return `alt-pill ${baseCls} missed`;
    if (st.currentLevel === lvl) return `alt-pill ${baseCls} active`;
    return `alt-pill ${baseCls}`;
  };

  container.innerHTML = `
    <div class="section-hero">
      <div>
        <h2>Module ${mod.number} Diagnostic</h2>
        <p style="margin-top:6px"><strong>Directions: Answer the Original question if you can. If you get stuck, switch to Bridge. If that question is still too challenging, switch to Foundation. If you still cannot answer the Foundation question, mark it for review and move on. Be sure to rate how confident you feel (0&ndash;5) on every question.</strong></p>
      </div>
      ${past.length ? `
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="pill-stat">Latest: ${past[0].score}/${past[0].total} original</span>
          <button class="btn btn-sm btn-teal" id="btn-review-latest">Review Latest Attempt</button>
        </div>` : ''}
    </div>

    <div class="test-toolbar">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span class="badge badge-indigo">${items.length} Questions</span>
          <span id="diag-cnt" style="font-size:0.84rem;font-weight:700">Confidence Rated: ${ratedCount}/${items.length}</span>
          <span style="font-size:0.78rem;color:var(--text-muted)">0 = "I don't know" &rarr; 5 = "I already know this"</span>
        </div>
        <button class="btn btn-sm btn-primary" id="as-submit-top">Submit Answers</button>
      </div>
      <div class="test-nav-grid">
        ${items.map((q, idx) => {
          const qKey = q.id || `q${q.num || idx + 1}`;
          const num = q.num || idx + 1;
          const st = getItemState(qKey);
          const fl = !!draft.flagged[num];
          let cls = isRatedReady(q) ? 'answered' : '';
          if (st.masteredLevel === 'high') cls = 'resolved-high';
          else if (st.masteredLevel === 'medium') cls = 'resolved-med';
          else if (st.masteredLevel === 'easy') cls = 'resolved-easy';
          else if (st.status === 'incorrect' || st.masteredLevel === 'none') cls = 'resolved-none';
          return `<button class="nav-pill ${cls} ${fl ? 'flagged' : ''}" data-jmp="${num}">${num}</button>`;
        }).join('')}
      </div>
    </div>

    ${items.map((q, idx) => {
      const qKey = q.id || `q${q.num || idx + 1}`;
      const num = q.num || idx + 1;
      const st = getItemState(qKey);
      const fl = !!draft.flagged[num];
      const activeTarget = getDiagTargetForLevel(q, st.currentLevel) || getDiagTargetForLevel(q, 'high');
      const sel = st.selections[st.currentLevel] || [];
      const curConf = st.confidences[st.currentLevel];
      const locked = st.status !== 'in_progress';
      const hasMed = Boolean(q.scaffolds?.medium);
      const hasEasy = Boolean(q.scaffolds?.easy);

      let cardStatusCls = '';
      if (st.status === 'mastered') cardStatusCls = 'correct';
      else if (st.status === 'incorrect') cardStatusCls = 'incorrect';

      return `
        <div class="q-card ${cardStatusCls}" id="as-card-${num}">
          <div class="q-meta">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <span class="q-num">Question ${num}</span>
              <span class="badge ${activeTarget.multi ? 'badge-amber' : 'badge-teal'}">${activeTarget.multi ? 'Select All That Apply' : 'Response'}</span>
              <div class="diag-alt-pills" role="group" aria-label="Choose question version for Question ${num}">
                <button type="button" class="${altPillClass(st, 'high', 'alt-pill-orig')}" data-diag-switch="${qKey}" data-to="high" ${(locked || isLevelMissed(st, 'high')) ? 'disabled' : ''}>Original</button>
                ${hasMed ? `<button type="button" class="${altPillClass(st, 'medium', 'alt-pill-1')}" data-diag-switch="${qKey}" data-to="medium" ${(locked || isLevelMissed(st, 'medium')) ? 'disabled' : ''}>Bridge</button>` : ''}
                ${hasEasy ? `<button type="button" class="${altPillClass(st, 'easy', 'alt-pill-2')}" data-diag-switch="${qKey}" data-to="easy" ${(locked || isLevelMissed(st, 'easy')) ? 'disabled' : ''}>Foundation</button>` : ''}
              </div>
            </div>
            <button class="btn btn-sm" data-flag="${num}">${fl ? '🚩 Flagged' : '🏳 Flag'}</button>
          </div>

          ${st.currentLevel !== 'high' ? `
            <div style="margin-bottom:8px;display:flex;gap:6px;align-items:center;flex-wrap:wrap">
              <span class="badge ${st.currentLevel === 'medium' ? 'badge-teal' : 'badge-amber'}">
                ${st.currentLevel === 'medium' ? 'Bridge' : 'Foundation'}
              </span>
              ${activeTarget.skill ? `<span class="badge badge-indigo">${escHtml(activeTarget.skill)}</span>` : ''}
            </div>` : ''}

          <div class="q-prompt">${activeTarget.prompt}</div>
          ${activeTarget.svgPrompt ? `<div style="margin-bottom:12px">${buildCoordinateSVG(activeTarget.svgPrompt, 200)}</div>` : ''}

          <div class="mc-options ${activeTarget.graphOptions ? 'graph-grid' : ''}">
            ${(activeTarget.options || []).map(op => `
              <div class="mc-opt ${sel.includes(op.id) ? 'selected' : ''}" data-diag-opt="${qKey}" data-opt-id="${op.id}" data-multi="${activeTarget.multi ? '1' : '0'}" style="${locked ? 'cursor:default;opacity:0.92' : ''}">
                <span class="mc-letter">${op.id}.</span>
                <div>${op.svg ? buildCoordinateSVG(op.svg, 155) : op.html}</div>
              </div>`).join('')}
          </div>

          <div class="conf-box">
            <div class="conf-header">
              <span>How confident are you in your answer? (0–5) <span style="color:var(--rose)">*</span></span>
              <span style="color:${curConf === null ? 'var(--rose)' : 'var(--primary-dark)'}">
                ${curConf === null ? 'Please choose 0–5' : `Selected: ${curConf}/5 (${CONF_LABELS[curConf].short})`}
              </span>
            </div>
            <div class="conf-bar">
              ${CONF_LABELS.map(c => `
                <button type="button" class="conf-btn ${curConf === c.val ? 'active' : ''}" data-diag-conf="${qKey}" data-conf-val="${c.val}" ${locked ? 'disabled' : ''}>
                  <strong>${c.val}</strong>
                  <span>${escHtml(c.short)}</span>
                </button>`).join('')}
            </div>
          </div>

          ${!locked ? `
            <div class="diag-actions">
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-sm btn-primary" data-diag-check="${qKey}">✓ Check Answer</button>
                ${st.currentLevel === 'high' && hasMed ? `<button class="btn btn-sm btn-teal" data-diag-step="${qKey}" data-to="medium">Switch to Bridge</button>` : ''}
                ${st.currentLevel === 'medium' && hasEasy ? `<button class="btn btn-sm btn-amber" data-diag-step="${qKey}" data-to="easy">Switch to Foundation</button>` : ''}
                ${st.currentLevel === 'easy' ? `<button class="btn btn-sm btn-rose" data-diag-giveup="${qKey}">Skip &amp; Mark for Review</button>` : ''}
              </div>
            </div>` : ''}

          ${st.lastFeedback ? `
            <div class="feedback show ${st.lastFeedback.type}" style="margin-top:10px">
              ${st.lastFeedback.type === 'ok' ? `
                <div><strong>✓ Correct on the ${formatDiagLevelName(st.masteredLevel)} question!</strong></div>
                <div style="margin-top:4px">${st.lastFeedback.explain}</div>
              ` : `
                ${st.lastFeedback.errorPointer ? `<div style="margin-bottom:6px"><strong>💡 Tip:</strong> ${escHtml(st.lastFeedback.errorPointer)}</div>` : ''}
                ${st.lastFeedback.canRollbackTo ? `
                  <div style="margin-top:8px">
                    <button class="btn btn-sm btn-teal" data-diag-rollback="${qKey}" data-to="${st.lastFeedback.canRollbackTo}">
                      ↓ Try the ${st.lastFeedback.canRollbackTo === 'medium' ? 'Bridge' : 'Foundation'} Question
                    </button>
                  </div>` : `
                  <div style="margin-top:4px">
                    <strong>✗ Marked for Review</strong>${st.lastFeedback.correctAnswer ? ` (Correct Answer: ${escHtml(st.lastFeedback.correctAnswer.join(', '))})` : ''}.
                    ${st.lastFeedback.explain ? `<div style="margin-top:4px">${st.lastFeedback.explain}</div>` : ''}
                  </div>`}
              `}
            </div>` : ''}
        </div>`;
    }).join('')}

    <div style="text-align:center;margin-top:18px">
      <button class="btn btn-primary" style="padding:12px 30px;font-size:1rem" id="as-submit-bot">Submit Answers (${items.length} Questions)</button>
    </div>`;

  const revBtn = container.querySelector('#btn-review-latest');
  if (revBtn && past[0]) revBtn.onclick = () => openAttemptReview(past[0].id);

  container.querySelectorAll('[data-jmp]').forEach(b => b.onclick = () => {
    container.querySelector(`#as-card-${b.dataset.jmp}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  container.querySelectorAll('[data-flag]').forEach(b => b.onclick = () => {
    const n = Number(b.dataset.flag);
    draft.flagged[n] = !draft.flagged[n];
    renderDiagnosticView(container, mod, items);
  });

  container.querySelectorAll('[data-diag-switch]').forEach(btn => btn.onclick = () => {
    const qKey = btn.dataset.diagSwitch;
    const toLevel = btn.dataset.to;
    const st = getItemState(qKey);
    if (st.status !== 'in_progress' || isLevelMissed(st, toLevel)) return;
    st.currentLevel = toLevel;
    st.lastFeedback = null;
    renderDiagnosticView(container, mod, items);
  });

  container.querySelectorAll('[data-diag-opt]').forEach(el => el.onclick = () => {
    const qKey = el.dataset.diagOpt;
    const st = getItemState(qKey);
    if (st.status !== 'in_progress') return;
    const oid = el.dataset.optId;
    const multi = el.dataset.multi === '1';
    const cur = st.selections[st.currentLevel] || [];
    st.selections[st.currentLevel] = multi
      ? (cur.includes(oid) ? cur.filter(x => x !== oid) : [...cur, oid])
      : [oid];
    renderDiagnosticView(container, mod, items);
  });

  container.querySelectorAll('[data-diag-conf]').forEach(btn => btn.onclick = () => {
    const qKey = btn.dataset.diagConf;
    const st = getItemState(qKey);
    if (st.status !== 'in_progress') return;
    st.confidences[st.currentLevel] = Number(btn.dataset.confVal);
    renderDiagnosticView(container, mod, items);
  });

  const recordSkipAndAdvance = (qKey, toLevel) => {
    const st = getItemState(qKey);
    if (st.status !== 'in_progress') return;
    const fromLevel = st.currentLevel;
    if (!st.history.some(h => h.level === fromLevel)) {
      st.history.push({
        level: fromLevel,
        skipped: true,
        confidence: st.confidences[fromLevel]
      });
    }
    st.currentLevel = toLevel;
    st.lastFeedback = null;
    renderDiagnosticView(container, mod, items);
  };

  container.querySelectorAll('[data-diag-step]').forEach(btn => btn.onclick = () => {
    recordSkipAndAdvance(btn.dataset.diagStep, btn.dataset.to);
  });

  container.querySelectorAll('[data-diag-rollback]').forEach(btn => btn.onclick = () => {
    const st = getItemState(btn.dataset.diagRollback);
    st.currentLevel = btn.dataset.to;
    st.lastFeedback = null;
    renderDiagnosticView(container, mod, items);
  });

  container.querySelectorAll('[data-diag-giveup]').forEach(btn => btn.onclick = () => {
    const qKey = btn.dataset.diagGiveup;
    const st = getItemState(qKey);
    if (st.confidences[st.currentLevel] === null) {
      StudentApp.showToast('Please select a confidence rating (0–5, e.g. 0 = Don\'t know) before marking incorrect.');
      return;
    }
    if (!st.history.some(h => h.level === st.currentLevel)) {
      st.history.push({
        level: st.currentLevel,
        skipped: true,
        confidence: st.confidences[st.currentLevel]
      });
    }
    st.status = 'incorrect';
    st.masteredLevel = 'none';
    st.lastFeedback = {
      type: 'err',
      level: st.currentLevel,
      exhausted: true,
      errorPointer: 'Marked for review — check your results after submitting to practice this skill.'
    };
    renderDiagnosticView(container, mod, items);
  });

  container.querySelectorAll('[data-diag-check]').forEach(btn => btn.onclick = async () => {
    const qKey = btn.dataset.diagCheck;
    const st = getItemState(qKey);
    const lvl = st.currentLevel;
    const sel = st.selections[lvl] || [];
    const conf = st.confidences[lvl];
    if (sel.length === 0) {
      StudentApp.showToast('Pick an answer choice first, or switch to Bridge or Foundation.');
      return;
    }
    if (conf === null || conf === undefined) {
      StudentApp.showToast('Please rate your confidence (0–5) before checking your answer!');
      return;
    }
    try {
      const res = await API.checkDiagnosticStep({
        moduleId: mod.id,
        qKey,
        level: lvl,
        answer: sel,
        confidence: conf
      });
      const existingIdx = st.history.findIndex(h => h.level === lvl);
      const stepRec = {
        level: lvl,
        skipped: false,
        selectedAnswer: [...sel],
        ok: res.ok,
        confidence: conf,
        errorPointer: res.errorPointer || null,
        explain: res.explain || null,
        skill: res.skill || null
      };
      if (existingIdx >= 0) st.history[existingIdx] = stepRec;
      else st.history.push(stepRec);

      if (res.ok) {
        st.status = 'mastered';
        st.masteredLevel = lvl;
        st.lastFeedback = {
          type: 'ok',
          level: lvl,
          explain: res.explain,
          correctAnswer: res.correctAnswer
        };
      } else if (res.exhausted) {
        st.status = 'incorrect';
        st.masteredLevel = 'none';
        st.lastFeedback = {
          type: 'err',
          level: lvl,
          exhausted: true,
          errorPointer: res.errorPointer,
          explain: res.explain,
          correctAnswer: res.correctAnswer
        };
      } else {
        st.lastFeedback = {
          type: 'err',
          level: lvl,
          errorPointer: res.errorPointer,
          canRollbackTo: res.canRollbackTo
        };
      }
      renderDiagnosticView(container, mod, items);
    } catch (e) {
      StudentApp.showToast(e.message);
    }
  });

  const doSubmit = async () => {
    const payload = {};
    for (const q of items) {
      const qKey = q.id || `q${q.num}`;
      const num = q.num;
      const st = getItemState(qKey);
      const activeLvl = st.masteredLevel && st.masteredLevel !== 'none' ? st.masteredLevel : st.currentLevel;
      if (st.confidences[activeLvl] === null || st.confidences[activeLvl] === undefined) {
        StudentApp.showToast(`Please rate your confidence (0–5) on Question ${num} before submitting.`);
        container.querySelector(`#as-card-${num}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      payload[qKey] = buildDiagSubmissionEntry(q, st);
    }
    try {
      const res = await API.submitAssessment({
        moduleId: mod.id,
        assessmentType: 'diagnostic',
        sectionId: null,
        answers: payload
      });
      StudentApp.user.points = res.points;
      StudentApp.user.trophySummary = res.trophySummary;
      const ptsEl = appRootEl.querySelector('#hdr-points');
      if (ptsEl) ptsEl.textContent = formatPointsPill(res.points);

      StudentApp.activeModData = await API.getModule(mod.id);
      StudentApp.activeReview = res;
      StudentApp.reviewMissedOnly = false;
      delete StudentApp.diagnosticDrafts[mod.id];

      if (res.pointsAwarded > 0) {
        StudentApp.showToast(`⭐ +${res.pointsAwarded} points awarded!`);
      }
      renderDiagnosticView(container, StudentApp.activeModData.module, StudentApp.activeModData.module.diagnostic);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      StudentApp.showToast(e.message);
    }
  };

  container.querySelector('#as-submit-top').onclick = doSubmit;
  container.querySelector('#as-submit-bot').onclick = doSubmit;
}

function isAssessmentItemAnswered(draft, q) {
  const qKey = q.id || `q${q.num}`;
  const ans = draft.answers[qKey];
  if (q.kind === 'cubic_factor') return !!(ans && String(ans.expr || '').trim());
  if (q.kind === 'graph_eq' || q.kind === 'graph_ineq') {
    if (!ans) return false;
    return (ans.pts && ans.pts.length > 0) || (ans.table && ans.table.some(r => String(r.x || '').trim() !== '' || String(r.y || '').trim() !== '')) || !!(ans.line || ans.test || ans.shade);
  }
  return Array.isArray(ans) && ans.length > 0;
}

function renderAssessmentView(container, mod, assessmentType, sectionId, title, subtitle, items) {
  // If we have an active review matching this assessment, render the Test Review!
  if (StudentApp.activeReview &&
      StudentApp.activeReview.moduleId === mod.id &&
      StudentApp.activeReview.assessmentType === assessmentType &&
      (StudentApp.activeReview.sectionId || null) === (sectionId || null)) {
    renderReviewResults(container, StudentApp.activeReview, mod, () => {
      StudentApp.activeReview = null;
      renderAssessmentView(container, mod, assessmentType, sectionId, title, subtitle, items);
    });
    return;
  }

  const draftKey = `${mod.id}_${assessmentType}_${sectionId || 'all'}`;
  const draft = StudentApp.assessmentDrafts[draftKey] || (StudentApp.assessmentDrafts[draftKey] = { answers: {}, flagged: {} });

  // Past attempts banner
  const past = StudentApp.activeModData.attempts.filter(a => a.assessment_type === assessmentType && (a.section_id || null) === (sectionId || null));

  const answeredCount = items.filter(q => isAssessmentItemAnswered(draft, q)).length;

  container.innerHTML = `
    <div class="section-hero">
      <div>
        <h2>${escHtml(title)}</h2>
        <p>${escHtml(subtitle)}</p>
      </div>
      ${past.length ? `
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="pill-stat">Latest: ${past[0].score}/${past[0].total} (${past[0].wrong_count} wrong)</span>
          <button class="btn btn-sm btn-teal" id="btn-review-latest">Review Latest Attempt</button>
        </div>` : ''}
    </div>

    <div class="test-toolbar">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div style="display:flex;align-items:center;gap:10px">
          <span class="badge badge-indigo">${items.length} Questions</span>
          <span id="as-cnt" style="font-size:0.84rem;font-weight:700">Answered: ${answeredCount}/${items.length}</span>
        </div>
        <button class="btn btn-sm btn-primary" id="as-submit-top">Submit Answers</button>
      </div>
      <div class="test-nav-grid">
        ${items.map((q, idx) => {
          const num = q.num || idx + 1;
          const ansd = isAssessmentItemAnswered(draft, q);
          const fl = !!draft.flagged[num];
          return `<button class="nav-pill ${ansd ? 'answered' : ''} ${fl ? 'flagged' : ''}" data-jmp="${num}">${num}</button>`;
        }).join('')}
      </div>
    </div>

    ${items.map((q, idx) => {
      const qKey = q.id || `q${q.num || idx + 1}`;
      const num = q.num || idx + 1;
      const fl = !!draft.flagged[num];
      let bodyHTML = '';

      if (q.kind === 'cubic_factor') {
        const val = draft.answers[qKey]?.expr || '';
        bodyHTML = `<label style="font-size:0.84rem;font-weight:600">Completely Factored Polynomial:<br>
          <input class="wide" type="text" placeholder="e.g., 4x(4x+3)(x-1)" value="${escHtml(val)}" data-cubic="${qKey}"></label>`;
      } else if (q.kind === 'graph_eq' || q.kind === 'graph_ineq') {
        const gKey = `${draftKey}_${qKey}`;
        const gDraft = DraftInputs[gKey] || (DraftInputs[gKey] = draft.answers[qKey] || { table: Array.from({ length: 5 }, () => ({ x: '', y: '' })), pts: [] });
        draft.answers[qKey] = gDraft;
        bodyHTML = renderInteractiveGraphWidgetHTML(gKey, q, gDraft, false);
      } else {
        const sel = draft.answers[qKey] || [];
        bodyHTML = `
          ${q.svgPrompt ? `<div style="margin-bottom:12px">${buildCoordinateSVG(q.svgPrompt, 200)}</div>` : ''}
          <div class="mc-options ${q.graphOptions ? 'graph-grid' : ''}">
            ${(q.options || []).map(op => `
              <div class="mc-opt ${sel.includes(op.id) ? 'selected' : ''}" data-opt-q="${qKey}" data-opt-id="${op.id}" data-multi="${q.multi ? '1' : '0'}">
                <span class="mc-letter">${op.id}.</span>
                <div>${op.svg ? buildCoordinateSVG(op.svg, 155) : op.html}</div>
              </div>`).join('')}
          </div>`;
      }

      return `
        <div class="q-card" id="as-card-${num}">
          <div class="q-meta">
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
              <span class="q-num">Question ${num}</span>
              ${q.multi ? '<span class="badge badge-amber">Select All That Apply</span>' : '<span class="badge badge-teal">Response</span>'}
            </div>
            <button class="btn btn-sm" data-flag="${num}">${fl ? '🚩 Flagged' : '🏳 Flag'}</button>
          </div>
          <div class="q-prompt">${q.prompt}</div>
          ${bodyHTML}
        </div>`;
    }).join('')}

    <div style="text-align:center;margin-top:18px">
      <button class="btn btn-primary" style="padding:12px 30px;font-size:1rem" id="as-submit-bot">Submit Answers (${items.length} Questions)</button>
    </div>`;

  const revBtn = container.querySelector('#btn-review-latest');
  if (revBtn && past[0]) revBtn.onclick = () => openAttemptReview(past[0].id);

  container.querySelectorAll('[data-jmp]').forEach(b => b.onclick = () => {
    container.querySelector(`#as-card-${b.dataset.jmp}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  container.querySelectorAll('[data-flag]').forEach(b => b.onclick = () => {
    const n = Number(b.dataset.flag);
    draft.flagged[n] = !draft.flagged[n];
    renderAssessmentView(container, mod, assessmentType, sectionId, title, subtitle, items);
  });

  container.querySelectorAll('[data-opt-q]').forEach(el => el.onclick = () => {
    const qKey = el.dataset.optQ, oid = el.dataset.optId, multi = el.dataset.multi === '1';
    const cur = draft.answers[qKey] || [];
    if (multi) {
      draft.answers[qKey] = cur.includes(oid) ? cur.filter(x => x !== oid) : [...cur, oid];
    } else {
      draft.answers[qKey] = [oid];
    }
    renderAssessmentView(container, mod, assessmentType, sectionId, title, subtitle, items);
  });

  container.querySelectorAll('[data-cubic]').forEach(inp => inp.oninput = () => {
    draft.answers[inp.dataset.cubic] = { expr: inp.value };
    const cnt = items.filter(q => isAssessmentItemAnswered(draft, q)).length;
    const cntEl = container.querySelector('#as-cnt');
    if (cntEl) cntEl.textContent = `Answered: ${cnt}/${items.length}`;
  });

  items.forEach(q => {
    if (q.kind === 'graph_eq' || q.kind === 'graph_ineq') {
      const qKey = q.id || `q${q.num}`;
      const gKey = `${draftKey}_${qKey}`;
      wireInteractiveGraphWidget(
        container,
        gKey,
        () => renderAssessmentView(container, mod, assessmentType, sectionId, title, subtitle, items),
        () => { draft.answers[qKey] = DraftInputs[gKey]; }
      );
    }
  });

  const doSubmit = async () => {
    try {
      const res = await API.submitAssessment({
        moduleId: mod.id,
        assessmentType,
        sectionId,
        answers: draft.answers
      });
      StudentApp.user.points = res.points;
      StudentApp.user.trophySummary = res.trophySummary;
      const ptsEl = appRootEl.querySelector('#hdr-points');
      if (ptsEl) ptsEl.textContent = formatPointsPill(res.points);

      // Refresh module attempts & certificates
      StudentApp.activeModData = await API.getModule(mod.id);
      StudentApp.activeReview = res;
      StudentApp.reviewMissedOnly = false;
      // Clear draft so retake starts fresh
      delete StudentApp.assessmentDrafts[draftKey];
      items.forEach(q => {
        const qKey = q.id || `q${q.num}`;
        delete DraftInputs[`${draftKey}_${qKey}`];
      });

      if (res.pointsAwarded > 0) {
        StudentApp.showToast(`⭐ +${res.pointsAwarded} points awarded!`);
      }
      renderAssessmentView(container, StudentApp.activeModData.module, assessmentType, sectionId, title, subtitle, items);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      StudentApp.showToast(e.message);
    }
  };

  container.querySelector('#as-submit-top').onclick = doSubmit;
  container.querySelector('#as-submit-bot').onclick = doSubmit;
}

function renderStandaloneReview(main) {
  if (!StudentApp.activeReview) {
    StudentApp.view = 'profile';
    renderProfileView(main);
    return;
  }
  renderReviewResults(main, StudentApp.activeReview, null, () => openProfile());
}

function calibrationBadgeHTML(cal) {
  if (cal === 'true_strength') return '<span class="badge badge-emerald">Confident &amp; Correct</span>';
  if (cal === 'misconception_alert') return '<span class="badge badge-rose">⚠ Double-Check This Topic</span>';
  if (cal === 'fragile_mastery') return '<span class="badge badge-amber">Right — Keep Practicing</span>';
  if (cal === 'aware_of_gap') return '<span class="badge badge-indigo">Good Self-Check</span>';
  return '<span class="badge badge-teal">Growing Skill</span>';
}

function masteredTierBadgeHTML(lvl) {
  if (lvl === 'high') return '<span class="badge badge-emerald">Original ✓</span>';
  if (lvl === 'medium') return '<span class="badge badge-teal">Bridge ✓</span>';
  if (lvl === 'easy') return '<span class="badge badge-amber">Foundation ✓</span>';
  return '<span class="badge badge-rose">Needs Practice</span>';
}

function renderReviewResults(container, rev, modObj, onBackOrRetake) {
  const pct = rev.total > 0 ? Math.round((rev.score / rev.total) * 100) : 0;
  const isSectionQuiz = rev.assessmentType === 'section_quiz';
  const isDiag = rev.assessmentType === 'diagnostic' && rev.diagnosticAnalytics;
  const da = rev.diagnosticAnalytics || null;
  const showItems = StudentApp.reviewMissedOnly ? rev.results.filter(r => !r.ok) : rev.results;
  const weakSecs = (rev.sectionBreakdown || []).filter(sb => sb.correct < sb.total);

  container.innerHTML = `
    <div class="card" style="background:linear-gradient(135deg,#EEF2FF,#ECFDF5);border-color:#6EE7B7">
      <div class="card-header">
        <div>
          <span class="badge badge-emerald">${isSectionQuiz ? 'Section Review Results' : rev.assessmentType === 'diagnostic' ? 'Diagnostic Results' : 'Practice Test Results'}</span>
          <h3 class="card-title" style="font-size:1.35rem;margin-top:4px">
            ${isDiag
              ? `Readiness: ${da.readinessScore}% · Original Solved: ${rev.score}/${rev.total}${da.avgConfidence !== null ? ` · Average Confidence: ${da.avgConfidence}/5` : ''}`
              : `Score: ${rev.score} / ${rev.total} (${pct}%) · ${rev.wrongCount} Wrong`}
          </h3>
          ${rev.pointsAwarded ? `<div style="font-size:0.86rem;font-weight:700;color:#92400E;margin-top:4px">⭐ Earned +${rev.pointsAwarded} points!</div>` : ''}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${rev.certificate ? `<button class="btn btn-teal" id="rev-dl-cert">📜 Download Certificate</button>` : ''}
          <button class="btn btn-primary" id="rev-retake">${modObj ? '↻ Try Again' : '← Back to Profile'}</button>
        </div>
      </div>

      ${isDiag ? `
        <div class="grid-4" style="margin-bottom:12px">
          <div class="organizer-box" style="background:#fff">
            <div class="box-label">Original Questions</div>
            <div style="font-size:1.15rem;font-weight:800;color:#065F46">${da.masteryCounts.high} / ${rev.total}</div>
          </div>
          <div class="organizer-box" style="background:#fff">
            <div class="box-label">Bridge Questions</div>
            <div style="font-size:1.15rem;font-weight:800;color:#115E59">${da.masteryCounts.medium}</div>
          </div>
          <div class="organizer-box" style="background:#fff">
            <div class="box-label">Foundation Questions</div>
            <div style="font-size:1.15rem;font-weight:800;color:#92400E">${da.masteryCounts.easy}</div>
          </div>
          <div class="organizer-box" style="background:#fff">
            <div class="box-label">Needs Practice</div>
            <div style="font-size:1.15rem;font-weight:800;color:#9F1239">${da.masteryCounts.none}</div>
          </div>
        </div>
        <div class="grid-4" style="margin-bottom:12px">
          <div class="organizer-box" style="background:#ECFDF5">
            <div class="box-label">Confident &amp; Correct</div>
            <strong>${da.calibrationCounts.trueStrength}</strong>
          </div>
          <div class="organizer-box" style="background:#FFF1F2">
            <div class="box-label">Tricky Spots</div>
            <strong style="color:#9F1239">${da.calibrationCounts.misconceptionAlert}</strong>
          </div>
          <div class="organizer-box" style="background:#FFFBEB">
            <div class="box-label">Right (Low Confidence)</div>
            <strong style="color:#92400E">${da.calibrationCounts.fragileMastery}</strong>
          </div>
          <div class="organizer-box" style="background:#EEF2FF">
            <div class="box-label">Knew It Was Tough</div>
            <strong>${da.calibrationCounts.awareOfGap}</strong>
          </div>
        </div>
        <div class="two-box-grid" style="margin-bottom:12px">
          <div class="organizer-box" style="background:#fff">
            <div class="box-label">💪 Your Strengths (${da.strengths.length})</div>
            ${da.strengths.length === 0 ? '<p style="font-size:0.82rem;color:var(--text-muted)">Answer Original questions to build your strengths list.</p>' : `
              <ul style="margin:4px 0 0 16px;font-size:0.82rem">
                ${da.strengths.slice(0, 6).map(s => `<li>Question ${s.num} (${escHtml(s.skill)})${s.confidence !== null ? ` · Confidence ${s.confidence}/5` : ''}</li>`).join('')}
              </ul>`}
          </div>
          <div class="organizer-box" style="background:#fff">
            <div class="box-label">🎯 Topics to Review Next (${da.weaknesses.length})</div>
            ${da.weaknesses.length === 0 ? '<p style="font-size:0.82rem;color:#065F46">Great job — you are ready across all topics!</p>' : `
              <ul style="margin:4px 0 0 16px;font-size:0.82rem">
                ${da.weaknesses.slice(0, 6).map(w => `
                  <li>
                    <strong>Question ${w.num}</strong> (${escHtml(w.skill)}) · ${w.masteredLevel === 'none' ? 'Needs Foundation Review' : `Solved ${formatDiagLevelName(w.masteredLevel)}`}${w.confidence !== null ? ` · Confidence ${w.confidence}/5` : ''}
                    ${w.calibration === 'misconception_alert' ? '<span class="badge badge-rose">Double-Check</span>' : ''}
                  </li>`).join('')}
              </ul>`}
          </div>
        </div>
      ` : ''}

      ${isSectionQuiz && rev.certificate ? `
        <div style="display:flex;align-items:center;gap:14px;background:#fff;padding:12px 16px;border-radius:10px;border:1px solid var(--border);margin-bottom:14px">
          ${trophyCupSVG(rev.attemptTier || rev.certificate.trophy_tier, 48)}
          <div>
            <strong>${trophyLabel(rev.attemptTier)}</strong>
            <div style="font-size:0.84rem;color:var(--text-muted)">
              0 wrong = Gold Cup · 1 wrong = Silver Cup · 2 wrong = Bronze Cup. Added to your Trophy Case!
            </div>
          </div>
        </div>` : ''}

      ${rev.sectionBreakdown && rev.sectionBreakdown.length > 1 ? `
        <div class="grid-3" style="margin-bottom:12px">
          ${rev.sectionBreakdown.map(sb => `
            <div class="organizer-box" style="background:#fff">
              <div class="box-label">${escHtml(sb.title)}</div>
              <div style="font-size:1.05rem;font-weight:800">${sb.correct} / ${sb.total}${sb.readinessPct !== undefined ? ` <span style="font-size:0.82rem;color:var(--text-muted)">(${sb.readinessPct}% ready)</span>` : ''}</div>
            </div>`).join('')}
        </div>` : ''}

      ${weakSecs.length > 0 && modObj ? `
        <div style="font-size:0.86rem;margin-bottom:8px">
          <strong>Recommended Review Sections:</strong>
          ${weakSecs.map(sb => `<button class="btn btn-sm" style="margin:2px" data-go-sec="${sb.sectionId}">Practice ${escHtml(sb.title)}</button>`).join('')}
        </div>` : ''}

      <div style="display:flex;gap:8px;align-items:center;margin-top:10px">
        <button class="btn btn-sm ${!StudentApp.reviewMissedOnly ? 'btn-primary' : ''}" id="rev-all">Show All (${rev.results.length})</button>
        <button class="btn btn-sm ${StudentApp.reviewMissedOnly ? 'btn-rose' : ''}" id="rev-missed">${isDiag ? `Needs Review (${rev.results.filter(r => !r.ok).length})` : `Missed Only (${rev.wrongCount})`}</button>
      </div>
    </div>

    ${showItems.length === 0 ? `<div class="card"><div class="feedback show ok">Awesome! No missed questions to review!</div></div>` : ''}

    ${showItems.map(r => {
      const dispPrompt = r.activePrompt || r.prompt;
      const dispSvg = r.activeSvgPrompt || r.svgPrompt;
      const dispOpts = r.activeOptions || r.options;
      const dispGraphOpts = r.activeOptions ? !!r.activeGraphOptions : !!r.graphOptions;
      let optsHTML = '';
      if (r.kind === 'mc' && Array.isArray(dispOpts)) {
        const userSel = Array.isArray(r.userAnswer) ? r.userAnswer : [];
        const corrArr = Array.isArray(r.correctAnswer) ? r.correctAnswer : [];
        optsHTML = `
          <div class="mc-options ${dispGraphOpts ? 'graph-grid' : ''}">
            ${dispOpts.map(op => {
              let cls = '';
              if (corrArr.includes(op.id)) cls = 'opt-correct';
              else if (userSel.includes(op.id)) cls = 'opt-wrong';
              return `<div class="mc-opt ${cls}" style="cursor:default">
                <span class="mc-letter">${op.id}.</span>
                <div>${op.svg ? buildCoordinateSVG(op.svg, 150) : op.html}</div>
              </div>`;
            }).join('')}
          </div>`;
      } else if (r.kind === 'cubic_factor') {
        const expr = typeof r.userAnswer === 'object' ? r.userAnswer?.expr : r.userAnswer;
        optsHTML = `<div class="math-block" style="text-align:left;font-size:0.9rem">Your answer: <strong>${escHtml(expr || '(blank)')}</strong> · Expected: <strong>${escHtml(r.correctDisplay)}</strong></div>`;
      } else {
        optsHTML = `<div class="math-block" style="text-align:left;font-size:0.88rem">Target: <strong>${escHtml(r.correctDisplay)}</strong></div>`;
      }

      const cardCls = isDiag
        ? (r.masteredLevel === 'high' ? 'correct' : r.masteredLevel === 'none' ? 'incorrect' : '')
        : (r.ok ? 'correct' : 'incorrect');

      const trailHTML = isDiag && Array.isArray(r.history) && r.history.length
        ? `<div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:6px">
            <strong>Your Path:</strong> ${r.history.map(h => `${formatDiagLevelName(h.level)} ${h.skipped ? '⏭' : h.ok ? '✓' : '✗'}${h.confidence !== null && h.confidence !== undefined ? ` (confidence ${h.confidence}/5)` : ''}`).join(' &rarr; ')}
          </div>`
        : '';

      return `
        <div class="q-card ${cardCls}">
          <div class="q-meta">
            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
              <span class="q-num">Question ${r.num}</span>
              ${isDiag ? masteredTierBadgeHTML(r.masteredLevel) : `<span class="badge ${r.ok ? 'badge-emerald' : 'badge-rose'}">${r.ok ? '✓ Correct' : '✗ Missed'}</span>`}
              ${isDiag && r.confidence !== null && r.confidence !== undefined ? `<span class="badge badge-indigo">Confidence: ${r.confidence}/5</span>` : ''}
              ${isDiag && r.calibration ? calibrationBadgeHTML(r.calibration) : ''}
            </div>
          </div>
          ${trailHTML}
          <div class="q-prompt">${dispPrompt}</div>
          ${dispSvg ? `<div style="margin-bottom:10px">${buildCoordinateSVG(dispSvg, 190)}</div>` : ''}
          ${optsHTML}
          ${r.errorPointer ? `
            <div class="pointer-box">
              <strong>💡 What Happened:</strong> ${escHtml(r.errorPointer)}
            </div>` : ''}
          <div class="feedback show ${(isDiag ? r.masteredLevel !== 'none' : r.ok) ? 'ok' : 'err'}">
            <strong>${(isDiag ? r.masteredLevel !== 'none' : r.ok) ? `✓ Correct${r.activeSkill ? ` (${escHtml(r.activeSkill)})` : ''}!` : `Answer: ${escHtml(r.correctDisplay)}`}</strong> — ${r.explain}
          </div>
        </div>`;
    }).join('')}`;

  container.querySelector('#rev-retake').onclick = onBackOrRetake;
  container.querySelector('#rev-all').onclick = () => { StudentApp.reviewMissedOnly = false; renderReviewResults(container, rev, modObj, onBackOrRetake); };
  container.querySelector('#rev-missed').onclick = () => { StudentApp.reviewMissedOnly = true; renderReviewResults(container, rev, modObj, onBackOrRetake); };
  const dlBtn = container.querySelector('#rev-dl-cert');
  if (dlBtn && rev.certificate) dlBtn.onclick = () => downloadCertificatePNG(rev.certificate, StudentApp.user.accountNumber);
  container.querySelectorAll('[data-go-sec]').forEach(b => b.onclick = () => {
    StudentApp.activeReview = null;
    StudentApp.modTab = b.dataset.goSec;
    renderStudentShell();
  });
}

// =========================================================================
// PROFILE, TROPHY CASE & CERTIFICATE PREVIEW
// =========================================================================
function renderProfileView(main) {
  const p = StudentApp.profileData;
  const ts = p.trophySummary;

  main.innerHTML = `
    <div class="section-hero">
      <div>
        <h2>Your Progress &amp; Trophy Case</h2>
        <p>View your Trophy Case, download your Certificates, review past tests, and check your points history.</p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <div class="organizer-box" style="background:#fff;border-style:solid;border-color:#FCD34D">
          <div class="box-label">Total Points</div>
          <div style="font-size:1.3rem;font-weight:800;color:#92400E">${pointsSymbol()} ${p.points}</div>
        </div>
        <div class="organizer-box" style="background:#fff;border-style:solid;border-color:#F59E0B">
          <div class="box-label">Trophy Cups</div>
          <div style="font-size:1.05rem;font-weight:800">🥇 ${ts.gold} · 🥈 ${ts.silver} · 🥉 ${ts.bronze}</div>
        </div>
        <div class="organizer-box" style="background:#fff;border-style:solid;border-color:#A5B4FC">
          <div class="box-label">Certificates</div>
          <div style="font-size:1.3rem;font-weight:800;color:var(--primary-dark)">${ts.certificates} / 12</div>
        </div>
      </div>
    </div>

    <div class="card" id="trophy-case-section">
      <div class="card-header">
        <h3 class="card-title">🏆 Trophy Case &amp; Certificates of Completion</h3>
        <span style="font-size:0.82rem;color:var(--text-muted)">0 wrong = Gold Cup · 1 wrong = Silver Cup · 2 wrong = Bronze Cup</span>
      </div>
      <div class="trophy-grid">
        ${p.trophyCatalog.map(slot => {
          const c = slot.earned;
          if (!c) {
            return `
              <div class="trophy-card locked">
                <div style="display:flex;align-items:center;gap:10px">
                  <div style="opacity:0.35">${trophyCupSVG(null, 40)}</div>
                  <div>
                    <div class="badge badge-indigo">Module ${slot.moduleNumber}</div>
                    <div style="font-weight:700;font-size:0.88rem;margin-top:3px">${escHtml(slot.sectionTitle)}</div>
                  </div>
                </div>
                <div style="font-size:0.8rem;color:var(--text-muted)">Complete this Section Review Quiz to unlock its Certificate and Cup!</div>
                <button class="btn btn-sm" data-go-mod="${slot.moduleId}" data-go-sec="${slot.sectionId}">Go to Review →</button>
              </div>`;
          }
          const tierCls = c.trophy_tier || 'unlocked';
          return `
            <div class="trophy-card ${tierCls}">
              <div style="display:flex;align-items:center;gap:12px">
                ${trophyCupSVG(c.trophy_tier, 46)}
                <div>
                  <span class="badge ${c.trophy_tier === 'gold' ? 'badge-amber' : c.trophy_tier === 'silver' ? 'badge-indigo' : c.trophy_tier === 'bronze' ? 'badge-amber' : 'badge-emerald'}">${trophyLabel(c.trophy_tier)}</span>
                  <div style="font-weight:700;font-size:0.9rem;margin-top:3px">Module ${slot.moduleNumber} · ${escHtml(slot.sectionTitle)}</div>
                </div>
              </div>
              <div style="font-size:0.82rem;color:var(--text-muted)">
                Best Score: <strong>${c.best_score}/${c.total}</strong> (${c.best_wrong_count} wrong) · ${new Date(c.updated_at).toLocaleDateString()}
              </div>
              <div style="display:flex;gap:8px">
                <button class="btn btn-sm" data-prev-cert="${c.id}">👁 Preview</button>
                <button class="btn btn-sm btn-teal" data-dl-cert="${c.id}">⬇ Download</button>
              </div>
            </div>`;
        }).join('')}
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-header"><h3 class="card-title">📝 Past Tests &amp; Reviews</h3></div>
        ${p.recentAssessments.length === 0 ? '<p style="color:var(--text-muted);font-size:0.88rem">No tests or reviews submitted yet.</p>' : `
          <div style="overflow-x:auto">
            <table class="data-table">
              <thead><tr><th>Module</th><th>Assessment</th><th>Score</th><th>Date</th><th></th></tr></thead>
              <tbody>
                ${p.recentAssessments.map(a => `
                  <tr>
                    <td><strong>${escHtml(formatModuleName(a.module_id))}</strong></td>
                    <td>${escHtml(formatAssessmentLabel(a))}</td>
                    <td><strong>${a.score}/${a.total}</strong> (${a.wrong_count} wrong)</td>
                    <td style="font-size:0.78rem">${new Date(a.submitted_at).toLocaleDateString()}</td>
                    <td><button class="btn btn-sm btn-primary" data-rev-id="${a.id}">Review</button></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>`}
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">⭐ Points History</h3></div>
        ${p.transactions.length === 0 ? '<p style="color:var(--text-muted);font-size:0.88rem">No points earned yet.</p>' : `
          <div style="overflow-x:auto;max-height:380px;overflow-y:auto">
            <table class="data-table">
              <thead><tr><th>Points</th><th>Reason</th><th>Date</th></tr></thead>
              <tbody>
                ${p.transactions.map(t => `
                  <tr>
                    <td><span class="badge ${t.delta >= 0 ? 'badge-emerald' : 'badge-rose'}">${t.delta >= 0 ? '+' + t.delta : t.delta}</span></td>
                    <td style="font-size:0.82rem">${escHtml(t.reason)}</td>
                    <td style="font-size:0.76rem;white-space:nowrap">${new Date(t.created_at).toLocaleDateString()}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>`}
      </div>
    </div>`;

  main.querySelectorAll('[data-go-mod]').forEach(b => b.onclick = async () => {
    const modId = b.dataset.goMod, secId = b.dataset.goSec;
    StudentApp.secSubTab[modId] = StudentApp.secSubTab[modId] || {};
    StudentApp.secSubTab[modId][secId] = 'quiz';
    await openModule(modId, secId);
  });

  main.querySelectorAll('[data-dl-cert]').forEach(b => b.onclick = () => {
    const cert = p.certificates.find(c => c.id === b.dataset.dlCert);
    if (cert) downloadCertificatePNG(cert, p.accountNumber);
  });

  main.querySelectorAll('[data-prev-cert]').forEach(b => b.onclick = () => {
    const cert = p.certificates.find(c => c.id === b.dataset.prevCert);
    if (!cert) return;
    const canvas = renderCertificateCanvas(cert, p.accountNumber);
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    canvas.style.borderRadius = '8px';
    canvas.style.border = '1px solid var(--border)';
    const wrap = document.createElement('div');
    wrap.appendChild(canvas);
    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;margin-top:12px';
    const dlBtn = document.createElement('button');
    dlBtn.className = 'btn btn-teal';
    dlBtn.textContent = '⬇ Download';
    dlBtn.onclick = () => downloadCertificatePNG(cert, p.accountNumber);
    actions.appendChild(dlBtn);
    wrap.appendChild(actions);
    StudentApp.openModal(`Certificate · ${cert.section_title}`, wrap);
  });

  main.querySelectorAll('[data-rev-id]').forEach(b => b.onclick = () => openAttemptReview(Number(b.dataset.revId)));
}

  const user = {
    role: 'student',
    accountNumber,
    points: state.points,
    trophySummary: computeTrophySummary(state),
  };

  mountStudentApp(user, {
    onLogout:
      mode === 'standalone'
        ? async () => {
            if (typeof window !== 'undefined' && window.confirm('Reset all local practice progress, points, and certificates in this browser?')) {
              resetState();
              await refreshModulesList();
              StudentApp.view = 'home';
              renderStudentShell();
              showToast('Local progress reset.');
            }
          }
        : null,
    showToast,
    openModal,
    closeModal,
  });

  return () => {
    disposed = true;
    if (toastTimer) clearTimeout(toastTimer);
    mountContainer.innerHTML = '';
  };
}
