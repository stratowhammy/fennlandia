// @vitest-environment node
import http from 'node:http';
import jpeg from 'jpeg-js';
import { PDFDocument } from 'pdf-lib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { createDatabase, purgeExpiredClassNotes } from '../../server/db';

function makeTestJpeg(width: number, height: number, r: number, g: number, b: number): Buffer {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height * 4; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  }
  return Buffer.from(jpeg.encode({ data, width, height }, 85).data);
}

const SAMPLE_PDF = Buffer.from(
  '%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n',
  'ascii'
);

describe('Paper Work PDF Uploads, Inline Viewer Access & Direct Feedback API', () => {
  let server: http.Server;
  let baseUrl = '';
  let db: ReturnType<typeof createDatabase>;

  beforeAll(async () => {
    db = createDatabase(':memory:');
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

  it('validates PDFs, scopes teacher access by class, serves exact bytes, and supports feedback threads', async () => {
    const adminLogin = await api('/api/auth/login', 'POST', undefined, {
      accountNumber: '900001',
      password: 'Admin2026',
    });
    const adminToken = adminLogin.data.token as string;

    // Create a second unrelated teacher
    const otherTeacher = await api('/api/admin/teachers', 'POST', adminToken, { count: 1 });
    const t2Cred = otherTeacher.data.created[0] as { accountNumber: string; password: string };
    const t2Login = await api('/api/auth/login', 'POST', undefined, {
      accountNumber: t2Cred.accountNumber,
      password: t2Cred.password,
    });
    const t2Token = t2Login.data.token as string;

    // Teacher 1 creates a class with 2 students
    const t1Login = await api('/api/auth/login', 'POST', undefined, {
      accountNumber: '800001',
      password: 'Teach2026',
    });
    const t1Token = t1Login.data.token as string;

    const cls = await api('/api/classes', 'POST', t1Token, {
      name: 'Calc Period 2',
      classSize: 2,
      enabledApps: ['calculus1-course'],
    });
    const classId = cls.data.class.id as string;
    const [s1Cred, s2Cred] = cls.data.createdAccounts as Array<{ accountNumber: string; password: string }>;

    const s1Token = (await api('/api/auth/login', 'POST', undefined, {
      accountNumber: s1Cred.accountNumber,
      password: s1Cred.password,
    })).data.token as string;
    const s2Token = (await api('/api/auth/login', 'POST', undefined, {
      accountNumber: s2Cred.accountNumber,
      password: s2Cred.password,
    })).data.token as string;

    // Reject non-PDF payload
    const bad = await api('/api/submissions/pdf', 'POST', s1Token, {
      appId: 'calculus1-course',
      sectionId: 'u1-ch06',
      sectionTitle: 'Chapter 6: Case 2: factor and cancel',
      filename: 'fake.pdf',
      dataBase64: Buffer.from('NOT A REAL PDF FILE').toString('base64'),
    });
    expect(bad.status).toBe(400);

    // Valid PDF upload succeeds
    const good = await api('/api/submissions/pdf', 'POST', s1Token, {
      appId: 'calculus1-course',
      sectionId: 'u1-ch06',
      sectionTitle: 'Chapter 6: Case 2: factor and cancel',
      filename: 'factoring-work.pdf',
      dataBase64: `data:application/pdf;base64,${SAMPLE_PDF.toString('base64')}`,
      studentNote: 'Double-checked step 2!',
    });
    expect(good.status).toBe(201);
    const subId = good.data.submission.id as string;

    // Student sees their own submission
    const mine = await api('/api/submissions/mine?appId=calculus1-course&sectionId=u1-ch06', 'GET', s1Token);
    expect(mine.status).toBe(200);
    expect(mine.data.submissions).toHaveLength(1);
    expect(mine.data.submissions[0].originalFilename).toBe('factoring-work.pdf');

    // Managing teacher sees it grouped by section
    const classSubs = await api(`/api/submissions/class/${classId}`, 'GET', t1Token);
    expect(classSubs.status).toBe(200);
    expect(classSubs.data.bySection).toHaveLength(1);
    expect(classSubs.data.bySection[0].studentAccounts).toEqual([s1Cred.accountNumber]);

    // Unrelated teacher gets 403
    const forbiddenTeacher = await api(`/api/submissions/class/${classId}`, 'GET', t2Token);
    expect(forbiddenTeacher.status).toBe(403);

    // Another student gets 403 on file download
    const s2File = await fetch(`${baseUrl}/api/submissions/${subId}/file`, {
      headers: { Authorization: `Bearer ${s2Token}` },
    });
    expect(s2File.status).toBe(403);

    // Managing teacher gets exact PDF bytes with application/pdf + nosniff
    const t1File = await fetch(`${baseUrl}/api/submissions/${subId}/file`, {
      headers: { Authorization: `Bearer ${t1Token}` },
    });
    expect(t1File.status).toBe(200);
    expect(t1File.headers.get('content-type')).toContain('application/pdf');
    expect(t1File.headers.get('x-content-type-options')).toBe('nosniff');
    const gotBytes = Buffer.from(await t1File.arrayBuffer());
    expect(gotBytes.equals(SAMPLE_PDF)).toBe(true);

    // Teacher posts feedback & student replies
    const fb = await api(`/api/submissions/${subId}/messages`, 'POST', t1Token, {
      body: 'Great factoring on step 2!',
    });
    expect(fb.status).toBe(201);

    const reply = await api(`/api/submissions/${subId}/messages`, 'POST', s1Token, {
      body: 'Thank you!',
    });
    expect(reply.status).toBe(201);

    const thread = await api(`/api/submissions/${subId}/messages`, 'GET', s1Token);
    expect(thread.data.messages).toHaveLength(2);
    expect(thread.data.messages[0].body).toBe('Great factoring on step 2!');
    expect(thread.data.messages[1].body).toBe('Thank you!');

    // Manual 90° clockwise rotation works for authorized student/teacher & blocks unrelated student
    const s2Rotate = await api(`/api/submissions/${subId}/rotate`, 'POST', s2Token, { degrees: 90 });
    expect(s2Rotate.status).toBe(403);

    const freshPdfDoc = await PDFDocument.create();
    freshPdfDoc.addPage([612, 792]);
    const freshPdfBytes = Buffer.from(await freshPdfDoc.save());
    const rotUpload = await api('/api/submissions/pdf', 'POST', s1Token, {
      appId: 'calculus1-course',
      sectionId: 'u1-ch09',
      sectionTitle: 'Chapter 9: Trig Limits',
      filename: 'rotate-me.pdf',
      dataBase64: freshPdfBytes.toString('base64'),
    });
    expect(rotUpload.status).toBe(201);
    const rotSubId = rotUpload.data.submission.id as string;
    const rotRes = await api(`/api/submissions/${rotSubId}/rotate`, 'POST', t1Token, { degrees: 90 });
    expect(rotRes.status).toBe(200);
    expect(rotRes.data.rotatedDegrees).toBe(90);
    const rotFile = await fetch(`${baseUrl}/api/submissions/${rotSubId}/file`, {
      headers: { Authorization: `Bearer ${s1Token}` },
    });
    const rotDoc = await PDFDocument.load(Buffer.from(await rotFile.arrayBuffer()));
    expect(rotDoc.getPage(0).getRotation().angle).toBe(90);
  });

  it('converts multi-JPG uploads to 150 DPI greyscale PDFs, appends to section notes, supports bulk exports, admin purge & 6-month expiration', async () => {
    const adminToken = (
      await api('/api/auth/login', 'POST', undefined, { accountNumber: '900001', password: 'Admin2026' })
    ).data.token as string;
    const t1Token = (
      await api('/api/auth/login', 'POST', undefined, { accountNumber: '800001', password: 'Teach2026' })
    ).data.token as string;

    // 1. New class defaults to ~6 months expiration with expiration enabled
    const cls = await api('/api/classes', 'POST', t1Token, {
      name: 'JPG Notes Class',
      classSize: 2,
      enabledApps: ['calculus1-course'],
    });
    expect(cls.status).toBe(201);
    const classId = cls.data.class.id as string;
    expect(cls.data.class.notesExpirationEnabled).toBe(true);
    expect(cls.data.class.archived).toBe(false);
    const createdMs = new Date(cls.data.class.createdAt as string).getTime();
    const expiresMs = new Date(cls.data.class.notesExpiresAt as string).getTime();
    const diffDays = (expiresMs - createdMs) / (1000 * 60 * 60 * 24);
    expect(diffDays).toBeGreaterThanOrEqual(175);
    expect(diffDays).toBeLessThanOrEqual(190);

    const [s1Cred, s2Cred] = cls.data.createdAccounts as Array<{ accountNumber: string; password: string }>;
    const s1Token = (
      await api('/api/auth/login', 'POST', undefined, { accountNumber: s1Cred.accountNumber, password: s1Cred.password })
    ).data.token as string;
    const s2Token = (
      await api('/api/auth/login', 'POST', undefined, { accountNumber: s2Cred.accountNumber, password: s2Cred.password })
    ).data.token as string;

    // 2. Upload 2 oversized color JPGs (1800x2400) -> converted to 2-page 150 DPI greyscale PDF
    const jpg1 = makeTestJpeg(1800, 2400, 220, 40, 40);
    const jpg2 = makeTestJpeg(1000, 1200, 40, 180, 60);
    const up1 = await api('/api/submissions/pdf', 'POST', s1Token, {
      appId: 'calculus1-course',
      sectionId: 'u1-ch01',
      sectionTitle: 'Chapter 1: Limits',
      files: [
        { filename: 'page1.jpg', dataBase64: jpg1.toString('base64') },
        { filename: 'page2.jpeg', dataBase64: jpg2.toString('base64') },
      ],
      studentNote: 'Pages 1 and 2',
    });
    expect(up1.status).toBe(201);
    expect(up1.data.appended).toBe(false);
    expect(up1.data.convertedJpgCount).toBe(2);
    const s1SubId = up1.data.submission.id as string;
    expect(up1.data.submission.originalFilename).toBe('page1.pdf');

    const firstPdfRes = await fetch(`${baseUrl}/api/submissions/${s1SubId}/file`, {
      headers: { Authorization: `Bearer ${s1Token}` },
    });
    const firstPdfBytes = Buffer.from(await firstPdfRes.arrayBuffer());
    const firstPdfDoc = await PDFDocument.load(firstPdfBytes);
    expect(firstPdfDoc.getPageCount()).toBe(2);
    // Oversized 1800x2400 must be scaled down to fit inside 150 DPI US Letter (612x792 pt)
    const p0Size = firstPdfDoc.getPage(0).getSize();
    expect(p0Size.width).toBeLessThanOrEqual(613);
    expect(p0Size.height).toBeLessThanOrEqual(793);

    // 3. Upload a 3rd JPG to same section -> appends to existing PDF (3 pages total, still 1 row!)
    const jpg3 = makeTestJpeg(900, 1100, 30, 80, 220);
    const upAppend = await api('/api/submissions/pdf', 'POST', s1Token, {
      appId: 'calculus1-course',
      sectionId: 'u1-ch01',
      sectionTitle: 'Chapter 1: Limits',
      files: [{ filename: 'page3.jpg', dataBase64: jpg3.toString('base64') }],
      studentNote: 'Page 3 appended',
    });
    expect(upAppend.status).toBe(200);
    expect(upAppend.data.appended).toBe(true);
    expect(upAppend.data.submission.id).toBe(s1SubId);

    const appendedRes = await fetch(`${baseUrl}/api/submissions/${s1SubId}/file`, {
      headers: { Authorization: `Bearer ${s1Token}` },
    });
    const appendedDoc = await PDFDocument.load(Buffer.from(await appendedRes.arrayBuffer()));
    expect(appendedDoc.getPageCount()).toBe(3);

    // Student 1 also uploads Chapter 2; Student 2 uploads Chapter 1
    await api('/api/submissions/pdf', 'POST', s1Token, {
      appId: 'calculus1-course',
      sectionId: 'u1-ch02',
      sectionTitle: 'Chapter 2: Derivatives',
      files: [{ filename: 'ch2.jpg', dataBase64: jpg2.toString('base64') }],
    });
    await api('/api/submissions/pdf', 'POST', s2Token, {
      appId: 'calculus1-course',
      sectionId: 'u1-ch01',
      sectionTitle: 'Chapter 1: Limits',
      files: [{ filename: 's2-ch1.jpg', dataBase64: jpg2.toString('base64') }],
    });

    // 4. Bulk PDF exports
    const secExport = await fetch(
      `${baseUrl}/api/submissions/export/class/${classId}/section/u1-ch01.pdf?appId=calculus1-course`,
      { headers: { Authorization: `Bearer ${t1Token}` } }
    );
    expect(secExport.status).toBe(200);
    const secDoc = await PDFDocument.load(Buffer.from(await secExport.arrayBuffer()));
    // 2 divider pages + 3 pages (s1) + 1 page (s2) = 6 pages
    expect(secDoc.getPageCount()).toBe(6);

    const studentExport = await fetch(
      `${baseUrl}/api/submissions/export/student/${s1Cred.accountNumber}.pdf`,
      { headers: { Authorization: `Bearer ${t1Token}` } }
    );
    expect(studentExport.status).toBe(200);
    const studentDoc = await PDFDocument.load(Buffer.from(await studentExport.arrayBuffer()));
    // 2 divider pages + 3 pages (ch1) + 1 page (ch2) = 6 pages
    expect(studentDoc.getPageCount()).toBe(6);

    const classAllExport = await fetch(`${baseUrl}/api/submissions/export/class/${classId}/all.pdf`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(classAllExport.status).toBe(200);
    const classAllDoc = await PDFDocument.load(Buffer.from(await classAllExport.arrayBuffer()));
    // 3 divider pages + 3 (s1 ch1) + 1 (s1 ch2) + 1 (s2 ch1) = 8 pages
    expect(classAllDoc.getPageCount()).toBe(8);

    // 5. Teacher cannot delete all class notes (403); Admin can (200)
    const teacherDel = await api(`/api/submissions/class/${classId}`, 'DELETE', t1Token);
    expect(teacherDel.status).toBe(403);

    const adminDel = await api(`/api/submissions/class/${classId}`, 'DELETE', adminToken);
    expect(adminDel.status).toBe(200);
    expect(adminDel.data.deletedCount).toBe(3);

    // 6. Expiration toggle & auto-purge/archiving
    const clsNoExp = await api('/api/classes', 'POST', t1Token, {
      name: 'No Expiration Class',
      classSize: 1,
      enabledApps: ['calculus1-course'],
    });
    const noExpClassId = clsNoExp.data.class.id as string;
    const toggleOff = await api(`/api/classes/${noExpClassId}/expiration`, 'PUT', t1Token, { enabled: false });
    expect(toggleOff.status).toBe(200);
    expect(toggleOff.data.class.notesExpirationEnabled).toBe(false);

    // Re-upload a note to classId and set expiration in the past -> purge deletes it & archives classId only
    await api('/api/submissions/pdf', 'POST', s1Token, {
      appId: 'calculus1-course',
      sectionId: 'u1-ch03',
      sectionTitle: 'Chapter 3',
      files: [{ filename: 'expire-me.jpg', dataBase64: jpg2.toString('base64') }],
    });
    const setPast = await api(`/api/classes/${classId}/expiration`, 'PUT', t1Token, {
      enabled: true,
      expiresAt: '2020-01-01',
    });
    expect(setPast.status).toBe(200);

    const purged = await purgeExpiredClassNotes(db, Date.now());
    expect(purged.archivedClassIds).toContain(classId);
    expect(purged.archivedClassIds).not.toContain(noExpClassId);
    expect(purged.deletedSubmissions).toBeGreaterThanOrEqual(1);

    const classesAfter = await api('/api/classes', 'GET', t1Token);
    const archivedCls = (classesAfter.data.classes as Array<{ id: string; archived: boolean }>).find((c) => c.id === classId);
    const keptCls = (classesAfter.data.classes as Array<{ id: string; archived: boolean }>).find((c) => c.id === noExpClassId);
    expect(archivedCls?.archived).toBe(true);
    expect(keptCls?.archived).toBe(false);
  });
});
